// Record the tab's own Web Audio output from after its master volume.
// The test doesn't request an input device, or change system sound settings.
const {act,tap,verify,until}=eval(await readFile('tools/path.js','utf8'));
await js('('+function(){
 const connect=AudioNode.prototype.connect;
 window.recorder={};
 AudioNode.prototype.connect=function(dest,...args){
  if(dest instanceof AudioDestinationNode){
   AudioNode.prototype.connect=connect;
   let out=this.context.createMediaStreamDestination(),scope=this.context.createAnalyser();
   scope.fftSize=2048;this.connect(out);this.connect(scope);
   let type='audio/webm;codecs=opus',data=[];
   const capture=new MediaRecorder(out.stream,{mimeType:type,audioBitsPerSecond:160000});
   const a=new Float32Array(scope.fftSize);
   let peak=0,n=0,sum=0,channels=[];
   const id=setInterval(()=>{scope.getFloatTimeDomainData(a);for(let x of a){n++;sum+=x*x;peak=Math.max(peak,Math.abs(x))}},24);
   const mark=label=>{
    channels.push([label,+this.context.currentTime.toFixed(2),+(20*Math.log10(.00001+peak)).toFixed(1),+(10*Math.log10(.0000001+sum/Math.max(n,1))).toFixed(1)]);
    peak=n=sum=0
   };
   capture.ondataavailable=e=>data.push(e.data);
   capture.start(650);
   recorder.mark=mark;
   recorder.export=()=>new Promise(resolve=>{
    capture.onstop=()=>{
       clearInterval(id);mark('tail');
       const r=new FileReader();r.onload=()=>resolve({base64:r.result.split(',')[1],channels});
       r.readAsDataURL(new Blob(data,{type}));
    };
    capture.stop()
   })
  }
  return connect.call(this,dest,...args)
 }
}+')()');
if(await act('return !!g.save')){await click('#newGame');await wait(519);await click('#confirm')}else await click('#start');
await until('I.audio.active');await wait(4280);await js('recorder.mark("opening")');
await tap('KeyQ');await key('ShiftLeft',true);await tap('KeyW',4100);await key('ShiftLeft',false);await js('recorder.mark("calls & running")');
await act('I.reset({x:-10.34,d:124.41,stage:3,guarded:true});I.scene("play")');await tap('KeyW',3260);await wait(1700);await js('recorder.mark("lake")');
await act('I.reset({x:-4,d:258,stage:4,guarded:true});I.scene("play")');await wait(1400);await tap('KeyQ');await wait(5080);await js('recorder.mark("cave")');
await act('I.reset({x:-1.18,d:457.72,stage:6,guarded:true,fires:[4,5,6],song:[0,1,2]});I.scene("play")');await wait(830);
await tap('KeyQ');await until('I.ui.kind==="end"',30000);await js('recorder.mark("ending")');
await wait(565);
await click('#soar');await wait(218);await click('#takeWing');await until('g.scene==="flight"');
await key('Space',true);
let stage=0;
const startWing=Date.now();
while(Date.now()-startWing<63500){
 let report=await act(`const F=I.flight,f=F.state,a=F.course[f.gate],clamp=n=>Math.max(-1,Math.min(1,n));
  if(a){let t=Math.max(.22,(a.d-g.d)/f.speed-.25);g.stick.x=clamp((a.h-f.offset-f.vx*.147)/(7.09*t));g.stick.y=clamp((a.z-f.lift-f.vy*.155)/(3.91*t))}
  const i=g.d<106?0:g.d<220?1:g.d<310?2:g.d<443?3:g.d<466?4:5;
  return [i,I.ui.kind==="landing",f.hits]`);
 if(report[0]!==stage||report[1]){await js('recorder.mark('+JSON.stringify(['airspeed','dive','cave','updraft','arrival','delivery'][stage])+')');stage=report[0]}
 if(report[1]){console.log('flight hits',report[2]);break}
 await wait(54)
}
await key('Space',false);await verify('I.ui.kind==="landing"');
await wait(777);let {base64,channels}=await js('recorder.export()');
await writeFile('qa/mix.webm',Buffer.from(base64,'base64'));
const stats={channels,errors:await js('Ice.audio.errors')};console.log(stats);await writeFile('qa/sound.json',JSON.stringify(stats,null,1))
