(()=>{
// The only values read from the game are telemetry. Movement, yaw, interaction,
// and menu operations all use standard Chrome input events.
const act=src=>js('(()=>{let I=Ice,g=I.game,e=g.encounter;'+src+'})()');
const tap=async(code,t=48)=>{await key(code,true);await wait(t);await key(code,false)};
const state=()=>act('return {x:g.x,d:g.d,st:g.stage,yaw:g.yaw,time:g.playTime,near:g.near?.tag,slot:g.near?.obj?.id,freeze:g.freeze,miss:g.fail,angle:I.settings.sensitivity,modal:I.ui.kind,screen:[innerWidth,innerHeight],subject:[g.cub.x,g.cub.d]}');
const verify=async(expr,msg=expr)=>{if(!await act('return !!('+expr+')'))throw Error(msg+' '+JSON.stringify(await state()))};
const until=async(expr,millis=13000,poll=55)=>{let since=Date.now();while(Date.now()-since<millis){if(await act('return !!('+expr+')'))return;await wait(poll)}throw Error('Timeout '+expr+': '+JSON.stringify(await state()))};
const turn=async(x,d,s=null)=>{
 s=s||await state();
 let delta=Math.atan2(x-s.x,d-s.d)-s.yaw;
 let pixels=Math.atan2(Math.sin(delta),Math.cos(delta))/.0047/s.angle;
 let [w,h]=s.screen;
 if(Math.abs(pixels)<1.15)return;
 let moves=Math.ceil(Math.abs(pixels)/(w*.73));
 for(let i=0;i<moves;i++){
   let dx=pixels/moves,xx=(w-dx)/2,yy=.455*h;
   await cmd('Input.dispatchMouseEvent',{type:'mousePressed',x:xx,y:yy,button:'left',buttons:1,clickCount:1});
   let n=Math.ceil(Math.abs(dx)/114);
   for(let j=0;j<n;j++){
    await cmd('Input.dispatchMouseEvent',{type:'mouseMoved',x:xx+dx*(j+1)/n,y:yy,buttons:1,button:'left'});
   }
   await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',x:xx+dx,y:yy,button:'left',buttons:0})
 }
};
const go=async(x,d,stop=1.5,run=true)=>{
 let s=await state(),dis=s=>Math.hypot(x-s.x,d-s.d);
 let upper=Date.now()+6000+dis(s)*650,was=s,tm=Date.now();
 if(dis(s)<=stop)return s;
 await turn(x,d,s);
 if(run)await key('ShiftLeft',true);
 await key('KeyW',true);
 try{while(Date.now()<upper){
   s=await state();
   if(s.freeze||s.modal)throw Error('interrupted '+JSON.stringify(s));
   if(dis(s)<stop)break;
   if(Math.hypot(s.x-was.x,s.d-was.d)>.45){was=s;tm=Date.now()}
   else if(Date.now()-tm>1350)break;
   let delta=Math.atan2(x-s.x,d-s.d)-s.yaw;
   if(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))>.062)await turn(x,d,s);
   await wait(Math.max(16,Math.min(104,(dis(s)-stop)*91)));
 }}finally{
   await key('KeyW',false);
   if(run)await key('ShiftLeft',false);
 }
 await wait(202);
 s=await state();
 if(dis(s)>stop+.16){
   await shot('stopped.jpg');
   let near=await act('return I.blockers.filter(b=>I.dist(b)<b.r+1.19).map(b=>[b.x,b.d,b.r])');
   throw Error('stopped going to '+[x,d]+' '+JSON.stringify({s,near}));
 }
 return s
};
const route=async(list)=>{for(const p of list)await go(...p)};
return {act,tap,state,verify,until,turn,go,route}
})()
