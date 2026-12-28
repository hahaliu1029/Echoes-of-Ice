// Offline mix of this game's own Sound recordings. No external music, TTS or samples.
// Input cue positions are collected from the same simulated footsteps and trigger events.
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
const exact=process.argv.includes('--master'),guide=process.argv.includes('--guide');
const timing=guide?JSON.parse(await readFile('qa/primer.json','utf8')).actions:exact?JSON.parse(await readFile('qa/cinema.json','utf8')).cues:JSON.parse(await readFile('qa/scene-cues.json','utf8'));
const E=[];
function layer(src,t,from,len,vol,speed=1,pan=0,attack=.012,release=.145){
 E.push({src,t,from,len,vol,speed,pan,attack,release})
}
if(guide){
  // Leave the carved notes unobstructed as the music falls back in the grotto.
  layer('thaw',0,1.04,23.65,1.084,1,0,.372,2.09);
  layer('air',0,3.15,18.8,6.17,.945,0,.4,2.74);
  layer('calls',.37,.209,3.5,.245,.937,.18,.21,.99);
  layer('hearth',8.76,2.69,4.84,.257,1.03,-.19,.65,.78);
  layer('air',15.1,21.82,6.83,9.2,.86,.1,.818,.79);
  layer('cavern',21.64,3.33,5.62,15.41,1,.21,.622,.92);
  layer('air',26.02,9.47,11.4,11.3,.818,.17,.43,2.58);
  layer('thaw',25.773,56.11,22.227,1.038,1,0,2.73,2.23);
  layer('hearth',34.03,2.33,2.83,.418,1,-.19,.24,.99);
  layer('memory',35.11,44.4,3.75,1.86,1,-.076,.304,1.02);
  layer('air',38.52,4.3,5.7,6.26,1,0,.66,1.033);
  layer('calls',45.1,10.54,2.24,.264,.91,.26,.34,.824);
}else{
// The first low pulse of the opening cue marks the start of the descent.
layer('thaw',0,18.6,56,1.36,1,0,1.29,2.72);
layer('air',0,1.2,16.71,9.4,.94,0,.91,1.08);
layer('calls',.246,.217,3.19,.297,.861,.17,.16,.71);
layer('hearth',2.48,3.98,1.97,.303,1.06,-.11,.46,.54);
layer('air',15.31,2.47,6.18,8.57,.948,.07,.6,.72);
layer('calls',18.41,10.113,2.84,.422,.789,.263,.62,.62);
layer('step',19.95,8.633,2.83,4.86,1.21,-.13,.07,.73);
layer('cavern',21.67,1.5,8.01,11.41,.87,.02,1,.71);
layer('air',28.2,.16,8.91,10.5,1.16,-.1,.47,1.32);
layer('air',31.41,4.2,4.32,13.82,.77,.087,.94,1.47);
layer('hearth',34.35,4.81,2.34,.585,.924,.337,.045,.44);
layer('air',36.16,10.17,16.56,6.56,.942,0,.97,1.21);
layer('calls',44.39,10.23,2.78,.285,1.02,.007,.41,.87);
layer('memory',47.023,.731,4.63,5.01,1.14,-.04,.187,.88);
layer('memory',51.34,1.67,4.2,5.04,.74,.17,.12,1.72);
layer('hearth',52.11,11.52,3.88,.19,1,.025,.62,.93);
}
const steps=[[.219,6.71],[1.18,1.91],[2.158,3.91],[3.144,4.18],[4.22,3.16],[5.184,3.31]];
let index=0,hoof=0;
for(let [scene,t,name,pan,v] of timing){
 const here=(n,p,d,k,r=1,a=.008,z=.14,shift=0)=>layer(n,t+shift,p,d,k*v,r,pan*.59,a,z);
 if(guide&&name==='answer'){here('cavern',1.15,2.31,1.84,.81);continue}
 if(guide&&name==='charm'){here('memory',1.67,1.64,4.1,1.16);continue}
 if(name==='step'||name==='ice'){
   if(scene==='herd'&&v<.5&&(t-hoof<.112))continue;
   if(scene==='herd'&&v<.5)hoof=t;
   let k=(index++)%6,[at,scale]=steps[k];
   const weight=({lake:.48,guide:.63,start:.67,deer:.86,aurora:.43,pack:.95,pass:index%2?.71:.43,herd:v<.5?1.75:.24,rope:1.04,fang:1.45,flame:1.36,break:.39,fall:.072,bound:.61,vault:.74,storm:.91,north:.42})[scene]??.48;
   here('step',at,.421,scale*weight,(name==='ice'?1.021:.923)+(k%3)*.047,.005,.19,-.034);
   if(name==='ice'&&scene!=='fall')here('step',6.056,.293,.094,1.095+k*.02,.006,.12);
 }else if(name==='pulse'){
   here('memory',.731,2.87,scene==='answer'?5.44:4.34,.79);
   here('cavern',0,1.78,.61,.696);
   if(scene==='flame')here('air',.04,.98,14,1.13,.067,.4)
 }else if(name==='baby'){
   if(scene!=='break'&&scene!=='call'&&scene!=='vault')here('calls',5.611,1.83,scene==='answer'?.181:scene==='trust'?.601:.267,scene==='trust'?.82:.874,.038,.17);
 }else if(name==='mother')here('calls',.217,3.19,.168,.882,.23,1.07);
 else if(name==='rumble')here('calls',10.113,2.84,.199,1.074,.6,.75);
 else if(name==='lit'){
   here('hearth',1.47,1.61,scene==='flame'?.516:.39,1.08,.02,.396);
   here('memory',1.673,2.1,4.11,.87)
 }else if(name==='crack')here('step',7.262,.61,.639,.84);
 else if(name==='break'){
   here('step',8.632,2.83,scene==='gate'?4.83:guide?2.92:5.87,scene==='gate'?.865:.716,.013,.63);
   if(scene==='gate'){
      here('step',7.262,.61,.48,.76);
      here('calls',10.46,1.76,.21,.82,.3,.48)
   }
 }else if(['bird','deer','bull'].includes(name))here('memory',1.673,1.97,6.73,({bird:1.41,deer:1,bull:.633})[name],.008,.47);
 else if(name==='bullseye'){
   here('memory',1.676,1.15,6.01,1.18);here('memory',1.674,1.21,4.73,1.77,.006,.13,.118);
   here('cavern',.066,.734,.49,.76)
 }
}
const files=[...new Set(E.map(o=>o.src))];
// Public checkouts use the identical edits on the game's compressed
// stems. Use the lossless studio copies only if the entire set is present.
const studio=!process.argv.includes('--game-audio')&&files.every(name=>existsSync('production/sound/'+name+'.wav'));
const inputs=files.flatMap(name=>['-i',studio?'production/sound/'+name+'.wav':'assets/sound/'+name+'.mp3']);
console.log(studio?'Recording masters':'In-game audio');
const r=x=>+x.toFixed(6);
const graph=[];
for(let [i,file] of files.entries()){
 const refs=E.map((o,j)=>o.src===file?'[e'+j+']':'').filter(Boolean);
 graph.push('['+i+':a]aresample=48000,asplit='+refs.length+refs.join(''))
}
E.forEach(({src,t,from,len,vol,speed,pan,attack,release},i)=>{
 const left=r(Math.sqrt(1-pan)),right=r(Math.sqrt(1+pan));
 const rate=Math.round(48000*speed);
 graph.push('[e'+i+']atrim=start='+from+':duration='+len+',asetpts=PTS-STARTPTS,asetrate='+rate+',aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,pan=stereo|c0='+left+'*c0|c1='+right+'*c1,volume='+r(vol)+',afade=t=in:st=0:d='+attack+',afade=t=out:st='+r(len*48000/rate-release)+':d='+release+',adelay='+Math.round(t*48000)+'S:all=1[out'+i+']')
});
graph.push(E.map((o,i)=>'[out'+i+']').join('')+'amix=inputs='+E.length+':normalize=0,volume='+(guide?'2.76':'1.98')+',alimiter=limit=.806:attack=5:release=120:level=0:latency=1,atrim=duration='+(guide?'48,afade=t=out:st=46.46':'56,afade=t=out:st=54.51')+':d=1.47[full]');
const mix=guide?'qa/primer.m4a':'qa/reel.m4a';
const result=spawnSync('ffmpeg',['-y','-v','error',...inputs,'-filter_complex',graph.join(';'),'-map','[full]','-ar','48000','-c:a','aac','-b:a','224k',mix],{stdio:'inherit'});
console.log(E.length,'layers',files.length,'game recordings');
process.exitCode=result.status;
if(guide&&!result.status){
   const mux=spawnSync('ffmpeg',['-v','error','-y','-i','qa/primer-video.mp4','-i',mix,'-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart','-metadata','title=冰原回响 · How to play Echoes of Ice','冰原回响 · 玩法介绍.mp4'],{stdio:'inherit'});
   if(mux.status)throw Error('Failed to write gameplay video');
}else if(exact&&!result.status){
   // The final shutter has more simulation samples. Recut e.g. the wolf
   // stride to its true contact in that render, keeping the video bitstream.
   const {rename,stat}=await import('node:fs/promises');
   const video='冰原回响 · 实机预告.mp4',remix='qa/aligned.mp4';
   const before=await stat(video);
   const sync=spawnSync('ffmpeg',['-v','error','-y','-i',video,'-i','qa/reel.m4a','-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',remix],{stdio:'inherit'});
   if(sync.status||Math.abs((await stat(remix)).size-before.size)>1e6)throw Error('sync');
   await rename(remix,video)
}
