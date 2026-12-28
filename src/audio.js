'use strict';
(()=>{
const I=Ice, {abs,clamp,sm,mix,min,max,span,hypot,cos,sin}=I;
let ctx,master,bus,limiter,started=false,lastStep=0;
let bank={},loops={},errors=[];
const loopIn={},targets=new WeakMap();
let sceneBefore='';
// Crossfade the tail onto the head once, then let the audio clock wrap. No
// timing callbacks or allocations at the seam, even when a frame is dropped.
const overlaps={thaw:[0,3.41],memory:[0,.55],ridge:[0,3.46],air:[0,1.85],hearth:[0,.81],cavern:[1.08,.92]};
function join(name,b){
 if(!(name in overlaps))return;
 const [head,t]=overlaps[name],skip=Math.round(b.sampleRate*head),n=Math.round(b.sampleRate*t);
 if(n*2+skip>b.length)return;
 for(let c=0;c<b.numberOfChannels;c++){
   const a=b.getChannelData(c);
   for(let j=0;j<n;j++){
     const u=j/(n-1)*Math.PI*.5,i=a.length-n+j;
     a[i]=Math.cos(u)*a[i]+Math.sin(u)*a[skip+j]
   }
 }
 loopIn[name]=(n+skip)/b.sampleRate
}
const load=async ([name,url])=>{
 try{
   const raw=await(await fetch(url)).arrayBuffer();
   bank[name]=await ctx.decodeAudioData(raw);join(name,bank[name])
 }catch(e){errors.push(name);console.warn('无法载入原声',name)}
};
function sample(name,vol=1,rate=1,from=0,duration=0,pan=0,delay=0,loop=false){
 if(!ctx||!bank[name])return;
 const b=bank[name],source=ctx.createBufferSource(),level=ctx.createGain(),pos=ctx.createStereoPanner();
 source.buffer=b;source.playbackRate.value=rate;pos.pan.value=clamp(pan,-1,1);
 source.connect(level);level.connect(pos);pos.connect(bus);
 const start=ctx.currentTime+delay;
 level.gain.value=vol;
 if(loop){source.loop=true;source.loopStart=loopIn[name]||0;source.start(start,from);return {source,level,pos}}
 const dur=min(b.duration-from,duration||999);
 level.gain.setValueAtTime(0,start);level.gain.linearRampToValueAtTime(vol,start+.009);
 level.gain.setValueAtTime(vol,start+max(.011,dur/rate-.069));
 level.gain.linearRampToValueAtTime(.00001,start+dur/rate);
 source.start(start,from,dur);return source
}
function target(n,x,t=.15){
 if(abs(x-(targets.get(n)??-10))<.0001)return;
 n.setTargetAtTime(x,ctx.currentTime,t);targets.set(n,x)
}
function scoreAt(name,offset){
 if(!loops[name])return;
 const old=loops[name];
 target(old.level.gain,0,.31);old.source.stop(ctx.currentTime+2.3);
 loops[name]=sample(name,0,1,offset,0,0,0,true)
}
async function init(){
 if(!window.AudioContext)return;
 if(ctx){if(ctx.state==='suspended'&&!I.photo?.active)ctx.resume();return}
 ctx=new AudioContext();
 bus=ctx.createGain();limiter=ctx.createDynamicsCompressor();master=ctx.createGain();
 limiter.threshold.value=-12;limiter.knee.value=7;limiter.ratio.value=6;limiter.attack.value=.002;limiter.release.value=.21;
 bus.connect(limiter);limiter.connect(master);master.connect(ctx.destination);master.gain.value=0;
 await Promise.all(Object.entries(iceAudio).map(load));
 for(let name of ['thaw','ridge','memory','air','hearth','cavern'])loops[name]=sample(name,0,1,name==='cavern'?1.15:0,0,0,0,true);
 started=true;
}
function tick(g,paused,cfg){
 if(!started)return;
 const {d,x,yaw,scene}=g,{cave,storm}=I.uni;
 if(scene!==sceneBefore){
   if(scene==='flight')scoreAt('thaw',22.64);
   if(scene==='ending')scoreAt('thaw',39.18);
   if(scene==='vision')scoreAt('thaw',50.24);
   sceneBefore=scene
 }
 const s=storm.value,k=cave.value,m=cfg.music,fx=cfg.sfx;
 let camp=null,near=999;
 for(let c of I.camps)if(c.lit){let z=hypot(c.x-x,c.d-d);if(z<near){camp=c;near=z}}
 target(master.gain,cfg.mute||document.hidden?0:cfg.volume*(paused?.31:1),.077);
 const vol=(key,v,t=.24)=>{if(loops[key])target(loops[key].level.gain,v,t)};
 const flying=scene==='flight';
 const tension=flying?.23*s:max(s,g.encounter?.k||0,span(d,133,179,22)*.65),dream=flying?.19*k:max(k,span(d,205,304,25));
 const rush=I.flight?.state?.fast||0;
 const wind=flying?mix(6.74+3.19*rush,9.46+4.72*I.uni.gust.value,s):mix(6.28,17.3+11*I.uni.gust.value,s);
 vol('air',fx*(1.-k)*wind);
 vol('cavern',fx*k*8.63);
 vol('hearth',flying?0:fx*(.048+.89*(1-sm(1,10,near))));
 if(camp&&loops.hearth)target(loops.hearth.pos.pan,clamp(((camp.x-x)*cos(yaw)-(camp.d-d)*sin(yaw))*.13,-1,1)*.74);
 vol('thaw',m*(1.-max(dream,tension))*(scene==='ending'?1.12:flying?1.02:scene==='vision'?1.19:.73),scene==='ending'||scene==='vision'?.42:.85);
 vol('memory',m*dream*(g.puzzle>0?1.43:4.49),g.puzzle>0?.12:.66);
 vol('ridge',m*tension*.32,.73)
}
// Start a few milliseconds before the recorded contact. Each footfall
// has its own gain since the crunch of the first step is much softer.
const snowSteps=[[.219,6.71],[1.18,1.91],[2.158,3.91],[3.144,4.18],[4.22,3.16],[5.184,3.31]];
function cue(name,pan=0,volume=1){
 const vol=volume*(I.settings?.sfx??.85),jitter=.95+Math.random()*.12;
 switch(name){
 case 'step':case 'ice':{
   const [start,k]=snowSteps[(lastStep++)%snowSteps.length],ice=name==='ice';
   sample('step',vol*k*(ice?.42:.78),jitter*(ice?1.12:1),start,.463,pan);
   if(ice)sample('step',vol*.094,1.11*jitter,6.056,.293,pan);
   break;
 }
 case 'crack': sample('step',vol*.51,.84,7.262,.61,pan);break;
 case 'break': sample('step',vol*5.38,.716,8.632,2.83,pan);break;
 case 'mother': sample('calls',vol*.303,jitter*.861,.217,3.19,pan);break;
 case 'baby': sample('calls',vol*.66,jitter*.836,5.611,1.83,pan);break;
 case 'rumble': sample('calls',vol*.34,jitter,10.113,2.84,pan);break;
 case 'answer':sample('cavern',vol*.39,.742,0,1.34,pan);break;
 case 'pulse': sample('memory',vol*5.61,.79,.731,2.87,pan);sample('cavern',vol*.64,.696,0,1.78,pan);break;
 case 'select': sample('memory',vol*3.32,1.38,.752,.633,pan);break;
 case 'error':sample('calls',vol*.245,.81,10.46,1.38,pan);break;
 case 'charm':sample('memory',vol*5.38,1.14,.731,3.84,pan);break;
 case 'bird':case 'deer':case 'bull':sample('memory',vol*6.3,[1.41,1,.633][['bird','deer','bull'].indexOf(name)],1.673,1.97,pan);break;
 // Cut two close attacks from the game's own harp recording. The second
 // answers the first only if the raven crossed the centre of the gate.
 case 'passBy':sample('cavern',vol*.82,.76,.066,.734,pan);break;
 case 'quill':case 'bullseye':
   {const boost=I.flight?.state?.fast||0,center=name==='bullseye';
    sample('memory',vol*(center?4.71:4.18),1.18,1.676,1.15+.14*boost,pan);
    if(center)sample('memory',vol*3.14,1.77,1.674,1.21,pan*.36,.118-.047*boost);
   }
   break;
 case 'lit':sample('hearth',vol*.72,1.13,1.47,1.78,pan);sample('memory',vol*4.22,.87,1.673,2.1,pan);break;
 }
}
function still(frozen){
 if(!ctx)return;
 if(frozen)ctx.suspend().catch(()=>{});
 else ctx.resume().catch(()=>{})
}
I.audio={init,tick,cue,still,sync:()=>{sceneBefore=''},errors,get active(){return started},get context(){return ctx}};
})();
