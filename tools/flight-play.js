// Drive the course using actual CDP key events and the course coordinates.
// The only change ahead of the run is unlocking the entry for the test.
const {act,tap,until,verify}=eval(await readFile('tools/path.js','utf8'));
const pre=await act('g.ever=true;I.ui.titleUpdate();return JSON.stringify(g.save)');
const meta=await js('window.flightMethod||"keyboard"');
const touch=meta==='touch'||meta==='portrait';
if(touch){
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 if(meta==='portrait')await size(390,844,2,true);else await size(844,390,2,true);
 await wait(480);
}
const choose=async(sel)=>{
 await js('document.querySelector('+JSON.stringify(sel)+').scrollIntoView({block:"nearest"})');
 if(!touch)return click(sel);
 await wait(105);
 const p=await js('(()=>{let b=document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2,id:1}})()');
 await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});await wait(36);
 await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(185)
}
const log={mode:meta,steps:[],check:[],samples:0,success:false};
const save=async()=>writeFile('qa/air-'+meta+'.json',JSON.stringify(log,null,1));
const test=async(label,value)=>{if(!value){await save();throw Error(label)}log.check.push(label)};
await choose('#flightMenu');await wait(346);await shot('raven-invite.jpg');
await choose('#takeWing');await wait(950);await until('g.scene==="flight"&&I.flight.state.clock>.31');
await shot('raven-launch.jpg');if(touch)await choose('#flightPause');else await tap('Escape');await wait(175);
await test('Pause',await act('return g.paused&&I.ui.kind==="airPause"'));
let before=await act('return I.flight.state.clock');
await choose('#flyStill');await wait(330);
await test('Pause to photo',await act('return I.photo.active'));
await shot('raven-photo.jpg');await tap('Escape');await wait(206);
await test('Photo returns to pause',await act('return g.paused&&I.ui.kind==="airPause"&&I.flight.state.clock==='+before));
await choose('#flyResume');
let lastX='',lastY='',fast=false,n=0,mark=0,observe=[],begin=Date.now(),lastTime=0,pt=null;
const read=()=>act(`const f=I.flight.state,t=I.flight.course[f.gate];return {clock:f.clock,gate:f.gate,ui:I.ui.kind,d:g.d,x:g.x,y:g.y,off:f.offset,lift:f.lift,target:t&&[t.d,t.h,t.z,t.r],vel:[f.vx,f.vy],speed:f.speed,score:f.score,hits:f.hits,combo:f.combo,long:f.longest,perfect:f.perfect,fast:f.fast,finish:f.closing,range:I.flight.limit(g.d,3),maxY:I.flight.limit(g.d,5)}`);
const direction=async(s,t,k)=>{
 if(t===s)return s;
 if(s)await key(s,false);
 if(t)await key(t,true);return t
};
while(Date.now()-begin<109000){
 let v=await read();n++;
 if(v.ui==='landing')break;
 if(v.gate!==mark){
   log.steps.push([v.gate,v.hits,v.score,v.combo,v.d,v.off,v.lift].map(x=>+x.toFixed(2)));mark=v.gate;
   if([2,7,12,17,22,26].includes(mark)){console.log(meta,mark,v.hits,v.score);await save();await shot('air-'+meta+'-'+mark+'.jpg')}
 }
 if(v.target&&!v.finish){
   let [d,h,z,r]=v.target;
   const dx=h-v.off-v.vel[0]*.159,dy=z-v.lift-v.vel[1]*.164;
   const Y=v.maxY,stick=touch,boost=meta==='fast'||touch&&v.gate>3&&v.gate<10;
   if(meta==='idle'){}
   else if(stick){
     pt=pt||await js('["flightStick","rush"].map(id=>{let p=document.getElementById(id).getBoundingClientRect();return [p.x+p.width/2,p.y+p.height/2,p.width]})');
     if(pt.some(i=>i[2]<35))throw Error('Missing input '+JSON.stringify(pt));const [p,q]=pt,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
     const t=Math.max(.38,(d-v.d)/v.speed-.32);
     let sx=clamp(dx/(6.4*t),-.78,.78),sy=clamp(dy/(3.61*t),-.62,.62);
     const first={x:p[0]+p[2]*.36*sx,y:p[1]-p[2]*.36*sy,id:1};
     if(boost!==fast&&n>1)await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     const points=boost?[first,{x:q[0],y:q[1],id:2}]:[first];
     await cmd('Input.dispatchTouchEvent',{type:n===1||boost!==fast?'touchStart':'touchMove',touchPoints:points});fast=boost;
   }else{
     if(boost!==fast){fast=boost;await key('Space',fast)}
     const x=dx<-.39?'KeyA':dx>.39?'KeyD':'',y=dy<-.29?'KeyS':dy>.29?'KeyW':'';
     lastX=await direction(lastX,x);lastY=await direction(lastY,y)
   }
 }else if(v.finish){
   if(lastX){await key(lastX,false);lastX=''}if(lastY){await key(lastY,false);lastY=''}
   if(fast){await key('Space',false);fast=false}
   if(pt){await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});pt=null}
   if(v.d>474&&v.d<476&&lastTime===0){await shot('return-'+meta+'.jpg');lastTime=1}
 }
 await wait(53)
}
log.samples=n;log.final=await read();await shot('land-'+meta+'.jpg');console.log('final',log.final);
await test('Completed course',log.final.ui==='landing'&&log.final.gate===26);
await test('Main save intact',pre===await act('return JSON.stringify(g.save)'));
await test('Clock stopped',await act('return g.paused'));
await test('Score bounded',log.final.score<12000&&log.final.score>=log.final.hits*100);
await test('Record stored',await act('return I.flight.best?.line.length===467&&I.flight.best.score>=I.flight.state.score'));
await test('Mode is playable',meta==='idle'?log.final.hits<19:log.final.hits>=20);
await choose('#flyAgain');await wait(646);
await test('Replay cleared score',await act('return I.flight.state.hits===0&&g.scene==="flight"&&!g.paused'));
await tap('Escape');await wait(286);await choose('#flyExit');await wait(644);
await test('Back at same title',await act('return g.scene==="title"&&!g.paused')&&pre===await act('return JSON.stringify(g.save)'));
await test('Audio and video clean',await act('return !I.audio.errors.length&&!I.renderer.getContext().getError()'));
if(touch)await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});log.success=true;await save();console.log(log.check.length,'checks passed');
