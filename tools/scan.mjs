// Per-frame QC on encoded footage. Read decoded luminance in a bounded stream
// and retain only the adjacent frames. Hard cuts are provided by the edit list.
import {spawn} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
const final=process.argv.includes('--master'),guide=process.argv.includes('--guide');
const file=guide?'冰原回响 · 玩法介绍.mp4':final?'冰原回响 · 实机预告.mp4':'qa/rough.mp4';
const data=JSON.parse(await readFile('qa/'+(guide?'primer':final?'cinema':'assembly')+'.json','utf8'));
if(guide){
  data.w=data.width;data.h=data.height;data.total=data.list.at(-1)[0];data.fps=30;
  data.monitor=data.frames.map(rec=>{
    const [n,name,scene,stage,d]=rec;
    const take=data.list.findLastIndex(t=>n>=t[0]);
    if(rec.at(-1)!==0)throw Error('WebGL error at '+n);
    return [n,take+'-'+name,scene,0,d,0,...rec.slice(-4,-1)]
  });
}
let W=320,H=180,count=W*H;
const ff=spawn('ffmpeg',['-v','error','-i',file,'-an','-vf','scale='+W+':'+H+':flags=area,format=gray','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit']});
const done=once(ff,'close');
let tail=Buffer.alloc(0),p,q,pNum,n=0,s='',index=-1;
const report={file,width:data.w,height:data.h,fps:data.fps,frames:0,sampling:[W,H],unexpected:[],shots:[]};
const round=v=>Math.round(v*1e4)/1e4;
function check(frame){
 const [frameId,id,,x,d,y,cx,cy,cz]=data.monitor[n];
 if(frameId!==n)throw Error('missing frame '+n);
 const begin=s!==id;
 if(begin){
   p=q=pNum=null;s=id;index++;
   report.shots.push({name:s,at:n,frames:0,min:255,max:0,peakDifference:0,exposureChange:0,flash:0,peakBlock:0,repeat:0,cameraSpeed:0,acceleration:0})
 }
 const a=report.shots[index];a.frames++;
 let b=0,delta=0,flashes=0,same=0,blocks=new Uint16Array(20*12);
 const stamp=(k,v,f=n)=>{if(v>a[k]){a[k]=round(v);a[k+'At']=f}};
 for(let j=0;j<count;j++){
   const v=frame[j];b+=v;
   if(p){
     const dv=Math.abs(v-p[j]);delta+=dv;
     if(dv<2)same++;
     if(q&&Math.abs(v-q[j])<11&&dv>34&&Math.abs(p[j]-q[j])>34){
       flashes++;blocks[(((j/W)|0)>>4)*20+((j%W)>>4)]++
     }
   }
 }
 b/=count;
 a.min=Math.min(a.min,round(b));a.max=Math.max(a.max,round(b));
 if(p){
   stamp('peakDifference',delta/count);
   stamp('exposureChange',Math.abs(b-pNum));
   stamp('repeat',same/count);
   let c=[cx,cy,cz],prev=data.monitor[n-1].slice(6,9);
   stamp('cameraSpeed',Math.hypot(...c.map((v,j)=>v-prev[j])));
   if(q){
     let old=data.monitor[n-2].slice(6,9);
     stamp('acceleration',Math.hypot(...c.map((v,j)=>v+old[j]-2*prev[j])),n-1);
     stamp('flash',flashes,n-1);stamp('peakBlock',Math.max(...blocks),n-1);
   }
   if(same===count||Math.abs(b-pNum)>15||flashes>count*.018||Math.max(...blocks)>96||delta/count>38){
     report.unexpected.push([n,s,round(delta/count),round(b-pNum),flashes,Math.max(...blocks)])
   }
 }
 pNum=b;q=p;p=Buffer.from(frame);n++
}
for await(const chunk of ff.stdout){
 const a=Buffer.concat([tail,chunk]);let j=0;
 while(j+count<=a.length){check(a.subarray(j,j+count));j+=count}
 tail=a.subarray(j)
}
const [code]=await done;
if(code||tail.length||n!==data.total)throw Error('decode failed or incomplete '+n);
report.frames=n;
await writeFile('qa/'+(guide?'primer-scan':final?'master-scan':'rough-scan')+'.json',JSON.stringify(report,null,2));
console.log(n,'frames',report.shots.length,'shots',report.unexpected.length,'flags',report.unexpected.slice(0,8));
for(let a of report.shots)console.log(a.name,a.peakDifference+'@'+a.peakDifferenceAt,a.exposureChange+'@'+a.exposureChangeAt,a.peakBlock+'@'+a.peakBlockAt,a.flash+'@'+a.flashAt,a.acceleration+'@'+a.accelerationAt)
