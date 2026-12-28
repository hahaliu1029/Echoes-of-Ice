// Test driver for an isolated local Google Chrome. Raw Chrome DevTools Protocol.
import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createInterface} from 'node:readline';
const page=(await(await fetch('http://127.0.0.1:9463/json/list')).json()).find(p=>p.type==='page' && (p.url==='about:blank'||p.url.startsWith(pathToFileURL(process.cwd()+'/').href)));
if(!page) throw Error('Open the dedicated IceEchoes Chrome profile first');
await mkdir('qa',{recursive:true});
const ws=new WebSocket(page.webSocketDebuggerUrl);let seq=0;
const pending=new Map();const logs=[];
ws.onmessage=({data})=>{
  const {id,method,params:p,result,error}=JSON.parse(data);
  if(id){let [ok,fail]=pending.get(id);pending.delete(id);error?fail(error):ok(result);return}
  if(method==='Runtime.exceptionThrown') logs.push(p.exceptionDetails.exception?.description||p.exceptionDetails.text);
  if(method==='Runtime.consoleAPICalled'&&p.type!=='debug') logs.push(p.type+': '+p.args.map(a=>a.value||a.description).join(' '));
  if(method==='Log.entryAdded')logs.push(p.entry.text);
};
await new Promise(ok=>ws.onopen=ok);
const cmd=(method,params={})=>new Promise((ok,fail)=>{pending.set(++seq,[ok,fail]);ws.send(JSON.stringify({id:seq,method,params}))});
const wait=ms=>new Promise(ok=>setTimeout(ok,+ms));
const js=async expression=>{const v=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(v.exceptionDetails) throw Error(v.exceptionDetails.exception?.description);return v.result.value};
const nav=async(file='index.html')=>{const [f,q]=file.split('?');await cmd('Page.navigate',{url:pathToFileURL(resolve(f)).href+(q?'?'+q:'')})};
const size=(width,height,scale=1,mobile=false)=>cmd('Emulation.setDeviceMetricsOverride',{width:+width,height:+height,deviceScaleFactor:+scale,mobile:!!mobile});
const shot=async file=>{const jpeg=file.includes('.jpg');const r=await cmd('Page.captureScreenshot',{format:jpeg?'jpeg':'png',quality:jpeg?94:undefined,fromSurface:true});await writeFile('qa/'+file,Buffer.from(r.data,'base64'))};
const keys={Space:' ',ShiftLeft:'Shift',Escape:'Escape',Enter:'Enter'};
const key=async(code,down)=>cmd('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',key:keys[code]||code.replace('Key','').toLowerCase(),code,windowsVirtualKeyCode:code==='Space'?32:code==='Enter'?13:code==='Escape'?27:code==='ShiftLeft'?16:code.at(-1).charCodeAt(0)});
const click=async(x,y)=>{if(y==null){[x,y]=await js('(()=>{let b=document.querySelector('+JSON.stringify(x)+').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()')};for(const type of ['mouseMoved','mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,x:+x,y:+y,button:'left',clickCount:1,buttons:type==='mousePressed'?1:0})};
const drag=async(x,y,dx,dy,n=16)=>{await cmd('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});for(let i=1;i<=n;i++){await cmd('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+i*dx/n,y:y+i*dy/n,buttons:1,button:'left'});await wait(18)};await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+dx,y:y+dy,button:'left',buttons:0})};
await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Log.enable');await cmd('Page.bringToFront');logs.length=0;
async function applyArgs(args){for(const arg of args){
 const [op,...rest]=arg.split(':'),val=rest.join(':'),a=val.split(',');
 if(op==='nav') await nav(val||'index.html');
 else if(op==='size')await size(...a.map(Number));
 else if(op==='snap')await shot(val);
 else if(op==='wait')await wait(val);
 else if(op==='key'){await key(a[0],true);await wait(a[1]||80);await key(a[0],false)}
 else if(op==='down'||op==='up')await key(val,op==='down');
 else if(op==='click')await click(...a);
 else if(op==='drag')await drag(...a.map(Number));
 else if(op==='js')console.log(await js(val));
 else if(op==='run'){const fn=new Function('tools','return (async({cmd,js,click,drag,key,wait,size,shot,nav,writeFile,readFile,logs})=>{'+await readFile('tools/'+val,'utf8')+'})(tools)');await fn({cmd,js,click,drag,key,wait,size,shot,nav,writeFile,readFile,logs})}
 else if(op==='log')console.log(logs.splice(0))
 else throw Error(op);
}}
try{
 const input=process.argv.slice(2);
 if(input.includes('--live')){
   const run=createInterface({input:process.stdin,terminal:false});
   await applyArgs(input.filter(s=>s!=='--live'&&s!=='--air'&&s!=='--walk'));
   let log=[];
   console.log('Live ready.');
   for await(const line of run){
     if(line==='exit'){run.close();process.stdin.pause();break}
     const args=line.trim().split(/ +/g);
     try{
       if(!args.every(a=>/^(snap|down|up|key|click|drag|wait|log|size):/.test(a)))throw Error('input events only');
       await applyArgs(args);
       log.push({at:new Date().toISOString(),input:args,issues:logs.splice(0)});
       await writeFile(input.includes('--air')?'qa/hands-flight.json':input.includes('--walk')?'qa/hands-final.json':'qa/hands-on.json',JSON.stringify(log,null,1))
     }catch(e){console.log(e.message)}
     console.log('Frame ready.')
   }
 }else await applyArgs(input);
}finally{if(logs.length)console.log(logs.slice(-12));ws.close()}
