// Gameplay primer. Frame the actual HUD, with a bilingual instruction
// strip below it. The camera, animation and effects stay in game space.
const {spawn}=await import('node:child_process');
const {once}=await import('node:events');
const opts=await js('window.primer||{}');
const board=opts.board||0;
const width=await js('innerWidth'),height=width*9/16;
if(width%32)throw Error('Use a 16:9 viewport with width divisible by 32.');
const source=await readFile('tools/motion.js','utf8');
const scenarios=eval(source.slice(source.indexOf('['),source.indexOf('];')+1));
const list=[
 [0,'pass',6,'','带迷路的小象回家','Guide a lost calf back to its herd.'],
 [75,'start',1,'Q','回应母象，出发寻找幼象','Answer the mother’s call to begin.'],
 [177,'deer',18,'W Shift','循着脚印，沿山谷往下跑','Follow the tracks down the valley.'],
 [283,'rescue',6,'E','按住互动键，把绳结解开','Hold to loosen the frozen knot.'],
 [410,'pack',122,'Q','等红色提示出现，按 Q 举火','When the red prompt appears, press Q to raise the torch.'],
 [531,'lake',6,'Q W R','用回声探路，沿亮色厚冰转弯','Call out, then hold W and R to follow the pale ice.'],
 [665,'chimes',2,'Q E','听清三声回音，按顺序回应岩画','Listen, then touch the carvings in the same order.'],
 [843,'guide',10,'Q','点亮两处火塘，呼唤幼象带路','Light two fires, then call the calf to lead you.'],
 [930,'guide',575,'E','等它拨开雪，再点燃最后一处火塘','Let it clear the snow, then light the last fire.'],
 [1064,'book',0,'M','集齐六件遗物，通关后解锁星河迁徙','Find all six relics to unlock Starlit Passage after the story.'],
 [1157,'flight',116,'W A S D','通关后，化身渡鸦飞过金环','After the story, fly through the rings as a raven.'],
 [1322,'aurora',19,'P','停下来，拍下属于你们的极光','Pause for a photo under the northern lights.'],
 [1440,'stop']
];
const init=source.slice(source.indexOf('await js('),source.indexOf('   const masked='))
 .replace("e?.miss>0&&e?.cta==='now'&&e.t>.41","e?.cta==='now'&&e.t>1.04")
 .replace('g.yaw=I.angle(g.yaw,atan2(I.safeX(g.d+5.4)-g.x,5.4),9.72,dt)','g.keys.add("KeyR")')
 .replace("if(name==='gate'&&j===35)","if(name==='gate'&&j===54)")
 .replace('if(j>218&&g.stage','if(j>160&&g.stage')
 .replace('else if(j>218)','else if(j>160)');
const excerpt=init+`
   g.paused=true
 }
 const pipeline=I.optics;
 window.guideTick=(start,stop,index)=>{
    for(let j=start;j<stop;j++){
       I.optics=j===stop-1||name==='chimes'&&(j===14||j===15)||name==='gate'&&(j===53||j===54)?pipeline:()=>{};
       window.cueClock=index+(j-stop+1)*.5;
       tick(j)
    }
    I.optics=pipeline;
    const h=I.headwind.data;
    return [g.scene,g.stage,g.d,g.hold,g.ending,g.encounter?.state,g.encounter?.cta,g.encounter?.count,g.encounter?.miss,h.dig,g.uncovered,g.near?.tag,g.lead,...C.position.toArray(),old.getError()]
 };
 return true
});`;
await (new Function('js','return (async()=>{'+excerpt+'})()'))(js);
await js('('+function(board){
 const I=Ice,g=I.game;
 I.settings.quality=board?'auto':'high';
 const H=innerHeight,bar=Math.round(H*154/1080),ratio=innerWidth/1920;
 Object.defineProperty(window,'innerHeight',{value:H-bar,configurable:true});
 I.resize();g.paused=true;I.settings.guide=true;
 const style=document.createElement('style');
 style.textContent=`#home,#view,#edge,#hud,#airHUD,#curtain,#modal,#load,#photograph{height:${H-bar}px!important;bottom:auto}
 #line{bottom:24.56%!important} #toast{top:14.57%!important} #sheet{max-height:80dvh!important}
 *{transition:none!important}
 #primer{--amber:#ffc777;position:fixed;pointer-events:none;bottom:0;z-index:9999;left:0;height:154px;width:1920px;transform:scale(${ratio});transform-origin:left bottom;display:flex;align-items:center;padding:0 66px;color:#f9f3e4;background:radial-gradient(ellipse at 48% 25%,#132e40,#061421 87%);box-shadow:inset 0 1px #aecae72b;font-family:var(--sans)}
 #primer .count{height:82px;min-width:246px;display:flex;align-items:center;gap:25px;border-right:1px solid #85c0e453}
 #primer svg{height:41px;width:78px;color:var(--amber);stroke:none}
 #primer .count b{color:var(--amber);font:italic bold 45px Georgia,serif}
 #primer .count small{font:normal 21px Georgia,serif;padding-left:10px;color:#9fb4c0}
 #primer .lines{padding-left:62px;margin-top:-4px}
 #primer strong{font:700 39px var(--serif);letter-spacing:.085em}
 #primer .lines div{font-size:25px;letter-spacing:.022em;color:#bdcfda;margin-top:6px}
 #primer aside{margin-left:auto;display:flex;align-items:center;gap:11px}
 #primer aside b{font:600 25px Georgia,serif;letter-spacing:.18em;color:var(--amber)}
 #primer kbd{font:500 31px var(--sans);min-width:65px;padding:8px 13px;text-align:center;border-radius:10px;color:#ffe0a3;background:#1a2d39;border:1.6px solid #eabd77;box-shadow:0 4px #76654c}
 #primer .time{position:absolute;left:0;top:0;height:4px;width:100%;background:linear-gradient(to right,#af7442,#ffdf98);transform-origin:left center}
 `;
 document.head.append(style);
 const panel=document.createElement('div');panel.id='primer';document.body.append(panel);
 window.timeTrack=(k,keys,zh,en)=>{
   panel.innerHTML=`<div class="count"><svg viewBox="0 0 78 40"><use href="#i-peak"/></svg><b>${String(k+1).padStart(2,'0')}<small>/ 12</small></b></div><div class="lines"><strong>${zh}</strong><div>${en}</div></div><aside>${keys?keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join(''):'<b>ECHOES OF ICE</b>'}</aside><div class="time"></div>`;
   return panel.querySelector('aside').getBoundingClientRect().left-panel.querySelector('.lines').getBoundingClientRect().right
 };
 window.ruler=n=>{document.querySelector('#primer .time').style.transform='scaleX('+n/1440+')'};
 window.cueClock=-1;window.currentShot='pass';window.actions=[];
 I.audio.cue=(name,pan=0,gain=1)=>{
   if(window.cueClock>=window.takeIn)actions.push([currentShot,window.cueClock/30,name,pan,gain])
 };
 g.save=null;g.ever=false;g.discovered=[];I.ui.titleUpdate();g.paused=true
 }+')('+Number(!!board)+')');
if(!board&&opts.only)throw Error('Use board for selecting takes');
const out=opts.out||(board?'qa/primer-board.mp4':'qa/primer-video.mp4');
const args=['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p'+(board?'':',fade=t=out:st=47.116:d=0.83'),'-c:v','libx264','-preset',board?'veryfast':'slow','-crf',board?'18':'16','-g','60','-maxrate','7500k','-bufsize','11M','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',out];
const proc=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']});
const done=once(proc,'close');let broken=false;
proc.stdin.on('error',err=>{broken=err});proc.on('error',err=>{broken=err});
const stamp=Date.now(),frames=[];
try{
 for(let i=0;i+1<list.length;i++){
    if(opts.only&&!opts.only.includes(i))continue;
    const [pos,name,skip,keys,zh,en]=list[i],end=list[i+1][0];
    const times=board?Array.from({length:board},(_,k)=>Math.min(end-1,pos+Math.floor((end-pos)*(k+.22)/board))):Array.from({length:end-pos},(_,k)=>pos+k);
    const data=scenarios.find(s=>s[0]===(name==='book'?'aurora':name));
    const space=await js('(()=>{let I=Ice,g=I.game;g.paused=true;if(g.scene==="flight")I.flight.exit();if(I.ui.kind)I.ui.close();window.cueClock=-1;window.takeIn='+pos+';window.currentShot="'+name+'";frameSetup('+JSON.stringify(data)+');return timeTrack('+[i,keys,zh,en].map(x=>JSON.stringify(x)).join(',')+')})()');
    if(space<9)throw Error('instruction overlap: '+name+' '+space);
    let at=0,status='',codes=[];
    if(name==='book')await js('('+function(){
       const fn=window.requestAnimationFrame.bind(window);
       const pick=fn2=>fn2.name==='show'?(window.bookShow=fn2,0):fn(fn2);
       window.requestAnimationFrame=pick;
       Ice.game.stage=7;Ice.game.found=[0,1,2,3,4,5];Ice.ui.journal(5);
       const base=performance.now();window.requestAnimationFrame=fn;
       window.bookPose=n=>{
         window.requestAnimationFrame=pick;bookShow(base+.5+n*1000/30);window.requestAnimationFrame=fn;
         return ["book",0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
       };return true
    }+')()');
    await wait(213);
    let switched=false,freeze=false,still,windowDragging=false;
    for(const f of times){
       if(f>=783&&name==='chimes'&&!switched){
          const gate=scenarios.find(t=>t[0]==='gate');
          switched=true;at=0;
          await js('window.cueClock=-1;window.takeIn=783;window.currentShot="gate";frameSetup('+JSON.stringify(gate)+');true');
       }
       const stop=switched?6+(f-783)*2+2:skip+(f-pos)*2+2;
       if(name==='aurora'&&f>=1363&&!freeze){
          freeze=true;
          still=await js('(()=>{let s=guideTick('+[at,103,1363].join(',')+');Ice.game.paused=false;Ice.photo.open();if(!Ice.photo.active)throw Error("photo failed");return s})()')
       }
       if(freeze){
          const t=Math.max(0,Math.min(1,(f-1371)/41)),k=t*t*(3-2*t),x=width*.5,y=height*.372;
          if(!windowDragging){
             await cmd('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});windowDragging=true
          }
          await cmd('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+47*k,y:y-51*k,button:'left',buttons:1});
       }
       const state=freeze?await js('('+function(f){
          ruler(f+1);
          if(f>=1373&&!window.overlaid){document.getElementById('photoGrid').click();window.overlaid=true}
          if(f>=1406&&!window.noPanel){document.getElementById('photoHide').click();window.noPanel=true}
          Ice.photo.frame();return Ice.camera.position.toArray()
        }+')('+f+')').then(pos=>[...still.slice(0,-4),...pos,0]):await js('ruler('+(f+1)+');'+(name==='book'?'bookPose('+(f-pos)+')':'guideTick('+[at,stop,f].join(',')+')'));
       at=stop;
       if(state.at(-1))throw Error('WebGL error '+f+' '+JSON.stringify(state));
       let key=name==='pack'?state[5]+'/'+state[6]+'/'+state[8]:state[1]+'/'+state[10]+'/'+state[11];
       if(key!==status){status=key;codes.push([f,key])}
       const r=await cmd('Page.captureScreenshot',{format:'jpeg',quality:board?91:97,fromSurface:true});
       if(broken)throw broken;
       if(!proc.stdin.write(Buffer.from(r.data,'base64')))await Promise.race([once(proc.stdin,'drain'),done.then(()=>false)]);
       frames.push([f,switched?'gate':freeze?'photo':name,...state.map(x=>typeof x==='number'?+x.toFixed(4):x)])
    }
    if(windowDragging)await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',x:width*.5+47,y:height*.372-51,button:'left',buttons:0,clickCount:1});
    console.log(name,frames.length,Math.round((Date.now()-stamp)/1000),codes.slice(-7))
 }
}finally{
 proc.stdin.end();const [code]=await done;if(code)throw Error('ffmpeg '+code);
}
let actions=await js('window.actions');
await writeFile(board?'qa/primer-board.json':'qa/primer.json',JSON.stringify({width,height,frames,list,actions}));
console.log(frames.length,actions.length)
