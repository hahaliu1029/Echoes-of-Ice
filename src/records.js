'use strict';
// Save slots contain progress only. Do not copy renderer state, user input,
// temporary scene objects or device settings when moving a journey.
(()=>{
const I=Ice,{clamp}=I;
const prefix='ice.echo.3.',format='ICE-ECHOES';
let writable=true,broken=false;
const list=(v,lo,hi)=>Array.isArray(v)&&v.length<=hi-lo+1&&v.every(n=>Number.isInteger(n)&&n>=lo&&n<=hi)&&new Set(v).size===v.length;
const num=(n,a,b)=>Number.isFinite(n)&&a<=n&&n<=b;
function validate(p){
 if(!p||typeof p!=='object'||!num(p.x,-73,73)||!num(p.d,-14.01,504.01)||!Number.isInteger(p.stage)||p.stage<0||p.stage>7)return null;
 if(!list(p.found,0,5)||!list(p.fires,4,6)||!list(p.song,0,2)||!list(p.order,0,2)||p.order.length!==3)return null;
 if(p.stage===4&&(p.song.length===3||p.song.some((j,i)=>p.order[i]!==j))||p.stage>=5&&p.song.length!==3||p.stage>=6&&p.fires.length!==3)return null;
 if(p.stage===0&&p.d>12||p.stage===1&&p.d>111||p.stage<5&&p.d>283||p.stage===5&&p.d>415)return null;
 const q={x:p.x,d:p.d,stage:p.stage,found:p.found.slice(),fires:p.fires.slice(),order:p.order.slice(),song:p.song.slice(),won:p.stage===7};
 for(let k of ['sawRidge','collapsed','guarded','heard','uncovered','leading'])q[k]=p[k]===true;
 if(q.stage>=3)q.guarded=true;
 if(q.song.length)q.heard=true;
 for(let k of ['playTime','wrong','steps','walkDist','fail','checkpoint'])q[k]=num(p[k],0,1e10)?p[k]:0;
 for(let k of ['yaw','facing','familyYaw'])q[k]=num(p[k],-1e7,1e7)?p[k]:k==='familyYaw'?.623:0;
 q.pitch=Number.isFinite(p.pitch)?clamp(p.pitch,-.49,1.02):.193;
 if(Number.isInteger(p.pin)&&num(p.pin,0,5)&&!q.found.includes(p.pin))q.pin=p.pin;
 const pose=p.arrivalPose;
 if(q.stage===7&&Array.isArray(pose)&&pose.length===6&&pose.every(Number.isFinite)&&
    Math.hypot(pose[0]+1,pose[1]-465)<9.3&&Math.hypot(pose[3]-pose[0],pose[4]-pose[1])<9.3&&
    Math.abs(pose[2])<1e7&&Math.abs(pose[5])<1e7)q.arrivalPose=pose.slice();
 const f=p.friend;
 if(num(f?.x,-73,73)&&num(f?.d,-14.1,504.1)&&num(f?.yaw,-1e7,1e7))q.friend={x:f.x,d:f.d,yaw:f.yaw};
 return q
}
function read(k,def){
 try{
   const raw=localStorage.getItem(prefix+k);
   if(!raw)return def;
   const data=JSON.parse(raw);
   if(k==='journey'){
      const result=validate(data);
      if(!result)broken=true;
      return result
   }
   if(k==='book')return list(data,0,5)?data:[];
   if(k==='config'){
     for(let field of Object.keys(def)){
       let a=data?.[field];
       if(typeof def[field]==='number'&&Number.isFinite(a))def[field]=field==='sensitivity'?clamp(a,.35,2.3):clamp(a);
       else if(typeof a==='boolean'&&typeof def[field]==='boolean')def[field]=a;
       else if(field==='quality'&&['auto','high','medium','low'].includes(a))def[field]=a
     }
     return def
   }
   if(k==='complete')return data===true;
   if(k==='flight')return flightLog(data);
   return def
 }catch(e){
   if(e instanceof SyntaxError)broken=true;
   else writable=false;
   return def
 }
}
function write(k,data){
 try{localStorage.setItem(prefix+k,JSON.stringify(data));if(k==='journey')broken=false;return true}
 catch{writable=false;return false}
}
function flightLog(a){
 if(!a||!Number.isInteger(a.score)||a.score<1||a.score>30000||!num(a.time,18,170)||!Array.isArray(a.line)||a.line.length!==467)return null;
 if(a.line.some(p=>!Array.isArray(p)||p.length!==3||!num(p[0],-80,80)||!num(p[1],-6,120)||!num(p[2],0,171)))return null;
 return {score:a.score,time:a.time,line:a.line}
}
function pack(){
 const g=I.game;
 if(!g.save)return null;
 return JSON.stringify({format,version:1,progress:g.save,book:g.discovered,complete:g.ever,flight:I.flight?.best||undefined})
}
function unpack(text){
 try{
   const a=JSON.parse(text);
   if(a?.format!==format||a.version!==1||!list(a.book,0,5))return null;
   const save=validate(a.progress);if(!save)return null;
   return {save,book:a.book,complete:a.complete===true||save.stage===7,flight:flightLog(a.flight)}
 }catch{return null}
}
function restore(record){
 const g=I.game;
 g.save=record.save;g.ever=g.ever||record.complete;
 g.discovered=[...new Set([...g.discovered,...record.book,...record.save.found])];
 if(record.flight)I.flight?.remember(record.flight);
 write('book',g.discovered);write('complete',g.ever);write('journey',g.save);
 I.start(true);I.notify(writable?'旅程已恢复':'已读入本次游戏 · 退出前请导出存档',4.5)
}
I.records={read,write,pack,unpack,restore,get writable(){return writable},get broken(){return broken}};
})();
