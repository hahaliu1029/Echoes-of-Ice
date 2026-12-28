'use strict';
(()=>{
const I=Ice,{T,v,sm,span,mix,clamp,min,max,abs,sin,cos,angle,dtmix,hypot,atan2,PI,TAU,game:g,dist,floorY,herd,camera:C,drive}=I;
const m=g.matriarch,b=g.cub;
const q=new T.Quaternion(),eye=v(),look=v(),crown=v(),contact=v();
const sideways=(o,a=m.yaw)=>(o.x-m.x)*cos(a)+(o.d-m.d)*sin(a);
const forward=(o,a=m.yaw)=>(o.x-m.x)*sin(a)-(o.d-m.d)*cos(a);
const zone=(a,s,f)=>({x:m.x+sin(a)*f+cos(a)*s,d:m.d-cos(a)*f+sin(a)*s});
const length=13.55;
const standard=.623;
function reset(){
 g.greeting=null;g.codaT=0;g.familyYaw=g.familyYaw??standard;
 if(g.stage===7){
   const h=g.familyYaw;
   m.yaw=h;
   Object.assign(b,zone(h,.0,4.81),{yaw:h-PI+.08});g.ending=length
 }
 for(let [j,o] of herd.entries()){
   o.x=o.x0;o.d=o.d0;o.yaw=o.baseYaw;o.phase=j*1.42;o.move=o.run=0;o.wait=1.27+j*1.77;o.side=1;o.travel=0
 }
}
for(let o of herd)o.baseYaw=o.yaw;
function wander(dt){
 if(g.d<362)return;
 for(let [j,o] of herd.entries()){
   const calm=dist(o)>5.83,delay=max(0,o.wait-dt);
   o.wait=delay;
   // Each family member travels along an independent gently curved lane.
   // They slow down and turn on the spot before starting the return leg.
   const berth=[[-8.5,-3.2],[-12.2,6.2],[-10.7,-1.3],[-5.1,-5.4],[-13.4,-.56],[-11.61,6.41]][j];
   let q=o.side===1?1:0,r=hypot(...berth),dx=berth[0]/r,dd=berth[1]/r;
   const arc=.56*sin(o.travel*PI);
   if(!delay&&calm){
     let speed=o.adult?.735+.167*sin(j*4.61):.85;
     let gap=abs(q-o.travel)*r;
     let dst=atan2(o.side*dx,-o.side*dd)-o.side*.143*cos(o.travel*PI);
     o.yaw+=clamp(angle(o.yaw,dst,1.49,dt)-o.yaw,-.906*dt,.906*dt);
     speed*=sm(.28,.917,cos(dst-o.yaw))*sm(.0,1.29,gap+.24);
     let block=false;
     for(let k=0;k<j;k++){
       let p=herd[k],h=hypot(o.x-p.x,o.d-p.d);
       if(h>4.88)continue;
       if((p.x-o.x)*sin(o.yaw)-(p.d-o.d)*cos(o.yaw)>.07&&h<(o.adult&&p.adult?4.8:2.72))block=true
     }
     if(block)speed=0;
     o.travel=clamp(o.travel+speed*dt*o.side/r);
     if(gap<.084){o.side*=-1;o.wait=5.12+j*.83}
   }
   const ox=o.x,od=o.d;
   o.x=o.x0+o.travel*berth[0]+arc*dd;o.d=o.d0+o.travel*berth[1]-arc*dx;
   const step=hypot(o.x-ox,o.d-od);
   o.move=dtmix(o.move,sm(.022,.74,step/dt),9,dt);
   o.phase+=TAU*step/(o.model.stride(0)*o.s);
 }
}
function returnToHerd(){
 if(!g.rewind)return;
 if(I.photo.active)I.photo.close();
 I.reset(g.save);I.scene('play');g.arrival=1.02
}
function begin(){
 const replay=g.stage===7;
 if(replay){
   // The animals are already together in free exploration. Recreate their
   // original approach, then return to exactly where the visitor stood.
   I.save();
   const [x,d,facing,bx,bd,yaw]=g.arrivalPose||[-1.18,457.68,PI,.562,457.77,-PI];
   g.rewind=true;g.arrival=1.12;
   Object.assign(g,{x,d,facing,y:floorY(x,d),jump:0,vy:0,move:0,run:0});
   Object.assign(b,{x:bx,d:bd,yaw,move:0,run:0});
   m.yaw=.44;g.familyYaw=standard;
   C.position.set(-7.96,18.16,-451.89);
   C.lookAt(.03,16.59,-461.8);
   C.updateMatrixWorld();C.fov=C.aspect<1?73:51;
 }else{
   g.arrivalPose=[g.x,g.d,g.facing,b.x,b.d,b.yaw]
 }
 let best=Infinity,h=standard,sign=-1,lensBias=0;
 // Project the scout's shoulders, torch, and trailing cloth through the
 // moving lens. Keep the space under the trunk clear, even of distant
 // silhouettes. The last, wider shot can include all three.
 const portrait=C.aspect<1.05;
 const sideScale=portrait?1+.55*max(0,1.32/C.aspect-1):1;
 const beats=[[8.06,5.97,2.15,.33,44.1],[7.04,5.86,2.64,.43,40.5],
   [6.18,5.47,3.06,.92,35.74],[5.96,5.22,3.11,1.04,34.89],
   [5.96,4.92,3.11,1.25,34.89],[6.27,4.69,3.09,.65,35.6]];
 const startX=C.position.x-m.x,startZ=C.position.z+m.d;
 for(let j=-14;j<=15;j++){
  const a=standard+j*.155,arrive=zone(a,0,4.81);
  const s=sideways(g,a),f=forward(g,a),walk=dist(arrive,b.x,b.d);
  const pass=hypot(max(0,abs(f-3.02)-1.89),s);
  const nearPath=max(0,2.11-pass)*19.68;
  const gap=dist(arrive);
  const trail=floorY(arrive.x,arrive.d)-floorY(m.x,m.d);
  const route=walk*.19+abs(a-standard)*4.48+nearPath+max(0,2.24-gap)*18.82+
    max(0,.4-trail)*17.8+max(0,abs(a-.44)-.79)*12.33;
  if(route>best)continue;
  for(const side of [-1,1]){
   const first=zone(a,side*8.61,5.68);
   const ex=first.x-m.x,ez=m.d-first.d;
   const arc=abs(atan2(startX*ez-startZ*ex,startX*ex+startZ*ez));
   const sweep=.295*arc+max(0,arc-1.53)*.69;
   for(const bias of [0,-.39,.42,-.79,.83,-1.19,1.23]){
     const d=s*side;let obstruction=0;
     for(const [radius,offset,t,w,view] of beats){
       const u=radius*sideScale,z=offset+bias;
       const len=hypot(u,z-t);
       const depth=((u-d)*u+(z-f)*(z-t))/len;
       const axis=((f-z)*u-(d-u)*(z-t))/len;
       const lateral=abs(axis);
       const span=Math.tan((view+(portrait?15:0))*PI/360)*C.aspect;
       const edge=lateral-span*max(.0,depth);
       const interfering=sm(-1.95,-.51,depth);
       const overlap=sm(1.93,.58,edge)*interfering;
       const near=sm(len+1.23,len-.53,depth);
       const critical=max(0,2.48-hypot(u-d,z-f));
       const projected=axis/(span*max(.1,depth));
       const distance=sm(len-.15,len+1.22,depth);
       const between=sm(-.68,-.35,projected)*sm(.67,.32,projected);
       const underTrunk=interfering*distance*between;
       const clutter=sm(.83,.1,edge);
       obstruction+=w*(overlap*(.32+1.94*sm(1.08,3.86,f)+near*11.6)+5.56*critical+
            5.46*underTrunk+1.47*clutter*interfering*distance*sm(-.74,-.43,projected))
     }
     const score=route+(side===1?.84:0)+sweep+abs(bias)*1.47+2.15*bias*bias+obstruction;
     if(score<best){best=score;h=a;sign=side;lensBias=bias}
   }
  }
 }
 g.greeting={h,pushOff:clamp(.085+.52*b.move+.395*b.run),turnFrom:m.yaw,turn:atan2(sin(h-m.yaw),cos(h-m.yaw)),side:sign,bias:lensBias,initial:C.position.clone(),rotation:C.quaternion.clone(),fov:C.fov,done:false};
 g.familyYaw=h;
 I.scene('ending');g.ending=0;g.won=true;g.story=[];
 g.story.push([.69,'baby'],[2.44,'rumble'],[8.97,'mother']);
 I.log('这一次，有了回音。',3.44);I.notify('',0);
 g.stage=7;g.near=null;g.warmth=100;g.tutorial=0;
 g.vx=g.vd=0;I.save()
}
function follow(dt){
 const h=g.familyYaw??standard,t=g.ending;
 const ending=g.scene==='ending';
 if(ending&&g.greeting?.turn!=null){
   const {turnFrom,turn}=g.greeting;
   const duration=clamp(abs(turn)*1.68,1.13,3.12);
   m.yaw=turnFrom+turn*sm(.113,.113+duration,t)
 }else m.yaw=angle(m.yaw,h,1.91,dt);
 const dest=zone(h,0,4.81),remaining=dist(dest,b.x,b.d);
 if(remaining>.045){
    let tx=dest.x,td=dest.d;
    let da=hypot(b.x-m.x,b.d-m.d);
    let a=atan2(b.x-m.x,m.d-b.d);
    let arc=atan2(sin(h-a),cos(h-a));
    if(abs(arc)>.81&&da<8.4){
      let intercept=zone(a+Math.sign(arc)*.69,0,4.89);
      tx=intercept.x;td=intercept.d
    }
    // Tangent detour when the player called from between the two animals.
    const bx=b.x-g.x,bd=b.d-g.d,rx=tx-b.x,rd=td-b.d,l=hypot(bx,bd),len=hypot(rx,rd);
    const along=-(bx*rx+bd*rd)/max(.01,len);
    const cross=(bx*rd-bd*rx)/max(.01,len);
    if(along>0&&along<len+.12&&l<3.87&&abs(cross)<1.39){
       const turn=atan2(bx,bd)-(cross>0?1:-1)*min(.746,.23+Math.acos(clamp(1.51/l,0,1)));
       tx=g.x+1.53*sin(turn);td=g.d+1.53*cos(turn)
    }
    // Push off into a run, keeping yaw and gait interpolation on the original clock.
    const push=ending?mix(g.greeting?.pushOff??.085,1,sm(0,.26,t)):1;
    drive(b,dt*(.89+.105*sm(1,6,remaining)),tx,td,remaining>3.45&&t<3.65,remaining<.64,push);
    const gap=dist(b);
    if(gap>0&&gap<1.18&&l>=1.18){b.x=g.x+(b.x-g.x)/gap*1.18;b.d=g.d+(b.d-g.d)/gap*1.18}
 }else drive(b,dt,b.x,b.d);
 const close=sm(1.12,.42,remaining);
 b.yaw+=clamp(angle(b.yaw,h-PI+.12-.094*sm(2.9,6.,t),7.58*close,dt)-b.yaw,-2.54*dt,2.54*dt);
 if(!ending)return;
 g.vy-=dt*14.2;g.jump=max(0,g.jump+g.vy*dt);
 g.air=dtmix(g.air,0,11,dt);g.move=dtmix(g.move,0,8,dt);g.run=dtmix(g.run,0,11,dt);g.y=floorY(g.x,g.d)+g.jump;
 g.facing=angle(g.facing,atan2(dest.x-g.x,g.d-dest.d),4.5,dt);
 if(g.rewind&&t>length-.41)g.arrival=sm(length-.41,length,t);
 if(t>=length&&!g.paused){
    if(g.rewind)returnToHerd();else I.ui.end()
 }
}
// The last golden quill meets the matriarch's raised trunk. Mother
// lowers it to the calf in the same motion as their earlier greeting.
function offering(out,s){
 return out.set(.992+.115*sin((s-3.1)*2.28),floorY(.44,462.99)+2.49+.105*cos((s-3.14)*2.2),-461.704)
}
const receive=v();
function pose(o,t,base,look){
 if(g.stage!==7||o!==m&&o!==b)return {call:base,look};
 const ending=g.scene==='ending';
 const a=g.familyYaw??standard,q=zone(a,0,4.81);
 let k=sm(.49,.085,dist(q,b.x,b.d))*sm(.71,.99,cos(a-b.yaw-PI));
 const time=g.ending;
 const drop=g.scene==='flight'&&I.flight.state.hits>0?I.flight.state.tail:0;
 const pet=ending&&g.codaT?sm(.11,2.47,g.codaT)*(.71+.29*sin(g.codaT*1.236)):drop?sm(1.11,2.89,drop):ending?span(time,4.55,7.63,1.44):sm(.04,.88,sin(g.t*.73+1.25));
 const touch=k*pet;
 const settle=touch*(drop?sm(3.75,4.85,drop):1)*mix(.67,1.,.5-.5*cos((time-4.86)*2.77));
 if(o===b){
   const call=ending?.32*span(time,1.15,1.52,.81)+.36*span(time,8.79,9.34,.8):base;
   return {settle,call,look:.059+.053*sin(t*1.4)}
 }
 const stroke=.5+.43*sin((ending?time-4.66+(g.codaT||0)*.67:t)*2.116);
 b.model.forehead(crown,stroke);
 contact.copy(crown);contact.x-=.091*sin(a);contact.z+=.091*cos(a);
 if(drop)contact.lerp(offering(receive,drop),sm(4.98,3.58,drop));
 const call=ending?.346*span(time,2.07,2.46,1.43)+.66*span(time,9.93,10.36,1.86):max(.157+.075*sin(t),base);
 return {settle,point:contact,touch,call:call*(1.-touch),look:.039*cos(t*.69)*(1-touch)}
}
function keyLight(){
 const k=sm(438,458,g.d)*sm(495,475,g.d);
 if(k<=0)return;
 const a=g.familyYaw??standard,sgn=g.greeting?.side??-1;
 const light=I.artifactLight;
 const p=zone(a,sgn*3.066,3.81);
 light.position.set(p.x,floorY(m.x,m.d)+3.14,-p.d);light.color.set(0xffad69);
 light.intensity=k*(g.scene==='ending'?11.2*sm(0,2.97,g.ending)+4.4:5.89)
}
// Ease over snow ridges during the dolly. A hard max here showed a 
// vertical hitch when the camera skimmed the lip of the basin.
function clearRidge(y,minY){
 const k=max(.24-Math.abs(y-minY),0);
 return max(y,minY)+k*k/.96
}
function camera(t){
 const st=g.greeting||{h:g.familyYaw??standard,side:-1,initial:g.endCam||C.position,rotation:g.endRot||C.quaternion,fov:58};
 const {h,side}=st,portrait=C.aspect<1.05,p=start=>floorY(m.x,m.d)+start;
 const pos=(v,s,y,f)=>{
   v.set(m.x+sin(h)*f+cos(h)*side*s,p(y),-m.d+cos(h)*f-sin(h)*side*s);
 };
 const intro=sm(0,3.17,t),inset=sm(2.13,5.87,t),lift=sm(8.04,13.57,t);
 const v=sin(.45*t);
 let eyeSide=mix(mix(8.96,5.96,inset),11.79,lift);
 let eyeF=mix(mix(5.81,5.07,inset),3.81,lift)+.34*v+(st.bias||0)*sm(.84,3.55,t)*(1-lift);
 let eyeHeight=mix(mix(1.87,1.74,inset),1.13,lift);
 let aimHeight=mix(mix(2.04,2.08,inset),3.69,lift);
 let aimF=mix(mix(1.78,3.11,inset),2.69,lift);
 const view=max(1,1.32/C.aspect);
 if(portrait)eyeSide*=1+.55*(view-1);
 pos(eye,eyeSide,eyeHeight,eyeF);pos(look,0,aimHeight,aimF);
 eye.y=clearRidge(eye.y,floorY(eye.x,-eye.z)+1.04);
 let wrap=false;
 C.position.copy(eye);C.lookAt(look);
 q.copy(C.quaternion);C.position.lerp(st.initial,1-intro);
 if(intro<1){
   const dx=st.initial.x-m.x,dz=st.initial.z+m.d;
   const ex=eye.x-m.x,ez=eye.z+m.d;
   const angle1=atan2(dx,dz),angle2=atan2(ex,ez),delta=atan2(sin(angle2-angle1),cos(angle2-angle1));
   if((st.sweep??=abs(delta)>1.21)){
     wrap=true;
     let a=angle1+intro*delta;
     let r=mix(hypot(dx,dz),hypot(ex,ez),intro);
     C.position.x=m.x+sin(a)*r;C.position.z=-m.d+cos(a)*r;
     C.position.y+=sin(PI*intro)*min(2.74,max(0,abs(delta)-1.21)*1.57);
     C.lookAt(look);q.copy(C.quaternion);
   }
 }
 C.position.y=clearRidge(C.position.y,floorY(C.position.x,-C.position.z)+mix(.36,1.01,sm(0,.6,t)));
 C.quaternion.copy(st.rotation).slerp(q,wrap?sm(0,1.71,t):intro);
 I.family.focus=C.position.distanceTo(look);
 C.fov=mix(st.fov,mix(mix(48.1,34.89,inset),48.89,lift)+(portrait?15:0),intro);
 C.updateProjectionMatrix()
}
I.family={offering,reset,begin,returnToHerd,pose,follow,camera,keyLight,wander,contact,crown,length};
})();
