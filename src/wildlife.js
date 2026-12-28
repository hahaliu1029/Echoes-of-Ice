'use strict';
(()=>{
const I=Ice,{TAU,PI,game:g,world,sm,dtmix,hypot,min,max,abs,atan2,sin,cos,clamp,mix,floor,floorY,uni,dist}=I;
const terrain=(x,z)=>floorY(x,-z);
const herd=[
 [4.13,33.17,1.76,1.07,18.82,33.87],
 [1.73,29.16,2.073,.96,17.31,29.48],
 [6.78,36.1,1.18,.91,15.42,36.93],
 [1.79,32.43,1.39,.76,13.91,31.71]
].map(([x,d,yaw,s,X,D],id)=>{
 let model=createCaribou(431+id,id>0);
 world.add(model.root);model.root.scale.setScalar(s);
 let shadow=I.shade(x,d,1.68*s,2.96*s,yaw,.63);
 return {x0:x,d0:d,id,X,D,turn:yaw,s,model,shadow}
});
I.deer=herd;
let crossing=0;
function reset(){
 // Restoring on the crossing must not put a deer under the traveller.
 const already=g.d>22.3||g.stage>1;
 crossing=already?12:0;
 const east=already&&(g.d>44.3||g.x<10.48);
 for(let a of herd){
   const x=east?a.X:a.x0,d=east?a.D:a.d0;
   Object.assign(a,{x,d,yaw:a.turn,phase:1.773*a.id,move:0,run:0,grazing:a.id===0?.08:.6,
     alert:0,fear:0,look:0,velocity:0,goalX:already?x:a.X,goalD:already?d:a.D,fleeing:0,arrived:already,
     omega:0,wait:0,vx:0,vd:0,fx:sin(a.turn),fd:-cos(a.turn)});
 }
}
reset();
// Capsule from the rump to the shoulder. The muzzle turns away first.
function gap2(a,x,d){
 let dx=x-a.x,dd=d-a.d;
 const h=clamp(dx*a.fx+dd*a.fd,-.593*a.s,.809*a.s);
 dx-=h*a.fx;dd-=h*a.fd;
 return dx*dx+dd*dd
}
function fits(a){
 if(g.scene==='play'&&gap2(a,g.x,g.d)<(.345*a.s+.32)**2)return false;
 for(const b of herd)if(b!==a&&abs(a.x-b.x)<2.72&&abs(a.d-b.d)<2.72){
   const r=(.345*(a.s+b.s)+.033)**2;
   const near=(z)=>gap2(a,b.x+z*b.fx*b.s,b.d+z*b.fd*b.s)<r||gap2(b,a.x+z*a.fx*a.s,a.d+z*a.fd*a.s)<r;
   if(near(-.59)||near(.12)||near(.809))return false
 }
 for(const p of I.barriers[floor(a.d/10)+6]){
   if(p.top<.47||abs(p.x-a.x)>p.r+1.6||abs(p.d-a.d)>p.r+1.6)continue;
   if(gap2(a,p.x,p.d)<(p.r+a.s*.346)**2)return false
 }
 return true
}
// A deer normally moves aside first. If a player keeps deliberately aiming
// at it, slide around the flank instead of walking through the torso.
I.passHerd=(x,d)=>{
  for(let k=0;k<3;k++)for(let a of herd){
    let dx=x-a.x,dd=d-a.d;
    const h=clamp(dx*a.fx+dd*a.fd,-.593*a.s,.809*a.s);
    dx-=h*a.fx;dd-=h*a.fd;
    const r=.345*a.s+.319,len=dx*dx+dd*dd;
    if(len<r*r&&len>.000001){const push=r/Math.sqrt(len)-1;x+=dx*push;d+=dd*push}
  }
  return [x,d]
};
const nearest=(dx,dd,vx,vd,horizon)=>{
  const t=clamp(-(dx*vx+dd*vd)/max(.01,vx*vx+vd*vd),0,horizon);
  return hypot(dx+t*vx,dd+t*vd)
};
function escape(a){
 const away=atan2(a.x-g.x,g.d-a.d);
 let best=-1e4,x1=a.x,d1=a.d;
 // Look for a clear lane across the slope. Include the approaching hunter
 // and the predicted positions of the other animals, not just the target.
 for(let j=0;j<20;j++){
    const theta=away+(j%2?1:-1)*((j+1)>>1)*.314159;
    const x=clamp(a.x+8.13*sin(theta),1.44,20.11),d=clamp(a.d-8.13*cos(theta),26.85,37.1);
    let dx=x-a.x,dd=d-a.d,l=hypot(dx,dd);if(l<3.4)continue;
    dx/=l;dd/=l;
    const vx=dx*5.8,vd=dd*5.8;
    const front=a.fx*dx+a.fd*dd;
    const lead=nearest(g.x-a.x,g.d-a.d,g.vx-vx,g.vd-vd,1.04);
    let score=.44*l+.46*hypot(x-g.x,d-g.d)+front*2.53+min(3.8,lead)*1.6;
    score-=max(0,1.94-lead)*5;
    for(const b of herd)if(b!==a){
       const pass=nearest(b.x-a.x,b.d-a.d,b.vx-vx,b.vd-vd,1.22);
       score-=max(0,2.46-pass)*4.84+max(0,2.24-hypot(x-b.goalX,d-b.goalD))*2.46;
    }
    if(score>best){best=score;x1=x;d1=d}
 }
 a.goalX=x1;a.goalD=d1;a.fleeing=.73;a.arrived=false;a.wait=0;
}
function steer(a,target,speed){
 let merit=0,yaw=target;
 for(let i=0;i<13;i++){
    const test=target+(i%2?1:-1)*((i+1)>>1)*.311;
    const fx=sin(test),fd=-cos(test);
    let cost=(1-cos(test-target))*1.83+(1-fx*a.fx-fd*a.fd)*.86;
    const vx=fx*speed,vd=fd*speed;
    const close=nearest(g.x-a.x,g.d-a.d,g.vx-vx,g.vd-vd,.724);
    const increase=(a.x-g.x)*(vx-g.vx)+(a.d-g.d)*(vd-g.vd);
    cost+=max(0,2.02-close)*(increase<0?4.42:1.12);
    for(let b of herd)if(b!==a){
       const dx=b.x-a.x,dd=b.d-a.d;
       const gap=nearest(dx,dd,b.vx-vx,b.vd-vd,.598);
       const parallel=a.fx*b.fx+a.fd*b.fd;
       const margin=1.93-.41*max(0,parallel);
       cost+=max(0,margin-gap)*3.37;
       if(gap<1.9)cost+=max(0,2.67-hypot(dx+(b.vx-vx)*.44,dd+(b.vd-vd)*.44))*2.76
    }
    let x=a.x+.47*vx,d=a.d+.47*vd;
    cost+=max(0,1.01-x,x-20.61)*3.41+max(0,26.05-d,d-37.6)*3.41;
    if(!i||cost<merit){merit=cost;yaw=test}
    if(cost<.07)break
 }
 return yaw
}
function pace(a,cap){
 // Predict a crossing before either shoulder reaches its neighbour. Use
 // the stopping distance of each animal to start braking, then let it
 // follow the one ahead once the two headings agree.
 for(let b of herd)if(a!==b){
    let x=b.x-a.x,d=b.d-a.d;
    const gap=hypot(x,d);
    if(gap>6.04)continue;
    const f=(x*a.fx+d*a.fd)/gap;
    if(f<.099)continue;
    const u=(x*b.fx+d*b.fd)/gap;
    const close=nearest(x,d,b.vx-a.fx*max(cap,a.velocity),b.vd-a.fd*max(cap,a.velocity),.65);
    const r=.337*(a.s+b.s)+.815*f*a.s+(u>0?.587*u:-.813*u)*b.s;
    const free=sm(1.6,2.26,close);
    const limit=min(cap,max(0,Math.sqrt(14.3*max(0,gap-r-.29))+b.velocity*u*.56));
    cap=mix(limit,cap,free)
 }
 // Leave space to swing the head before reaching the rocks below camp.
 for(const p of I.barriers[floor(a.d/10)+6]){
    if(p.top<.47||abs(p.x-a.x)>p.r+4||abs(p.d-a.d)>p.r+4)continue;
    const x=p.x-a.x,d=p.d-a.d,l=hypot(x,d)||.001;
    const face=(x*a.fx+d*a.fd)/l;
    if(face<.115)continue;
    const r=p.r+.371*a.s+.837*a.s*face;
    const near=nearest(x,d,-a.fx*max(cap,a.velocity),-a.fd*max(cap,a.velocity),.61);
    cap=mix(min(cap,Math.sqrt(15.2*max(0,l-r-.15))),cap,sm(r-.04,r+.42,near))
 }
 const dx=g.x-a.x,dd=g.d-a.d,h=hypot(dx,dd)||.001;
 if(h<7.25){
   const f=(dx*a.fx+dd*a.fd)/h;
   if(f>.086){
     const approach=(g.vx*dx+g.vd*dd)/h;
     const close=nearest(dx,dd,g.vx-a.fx*max(cap,a.velocity),g.vd-a.fd*max(cap,a.velocity),.68);
     const r=.373*a.s+.354+.813*f*a.s;
     const limit=min(cap,max(0,Math.sqrt(16.4*max(0,h-r-.14))+.84*approach));
     cap=mix(limit,cap,sm(1.21,2.11,close))
   }
 }
 return cap
}
function travel(a,target,cap,dt,active){
 const x=a.x,d=a.d,old=a.yaw;
 const aim=active?steer(a,target,max(1.51,min(6.3,cap))):old;
 const speed=mix(4.36,2.17,sm(1.6,6.16,a.velocity));
 const error=atan2(sin(aim-old),cos(aim-old));
 const want=clamp(5.74*error,-speed,speed);
 a.omega+=clamp(dtmix(a.omega,want,15.06,dt)-a.omega,-22.1*dt,22.1*dt);
 const next=old+a.omega*dt;
 cap=pace(a,cap)*sm(-.13,.873,cos(aim-next));
 a.velocity+=clamp(dtmix(a.velocity,cap,10.4,dt)-a.velocity,-12.6*dt,10.44*dt);
 const wanted=dt*a.velocity;
 let m=0;
 function attempt(k,theta=next){
   a.yaw=mix(old,theta,k);
   a.fx=sin(a.yaw);a.fd=-cos(a.yaw);
   m=wanted*k;a.x=x+m*a.fx;a.d=d+m*a.fd;
   return fits(a)
 }
 if(!attempt(1)){
    let lo=0,hi=1;
    for(let i=0;i<6;i++){let f=(lo+hi)*.5;if(attempt(f))lo=f;else hi=f}
    attempt(lo);a.velocity*=lo;a.omega*=lo;
    a.wait+=dt;
 }else a.wait=max(0,a.wait-dt);
 a.vx=(a.x-x)/dt;a.vd=(a.d-d)/dt;
 return m
}
function tick(dt){
 if(abs(g.d-32)>97)return;
 if(crossing||g.stage>0&&(g.d>18.68||g.d>12.31&&g.run>.5||g.d>9&&g.call>.3))crossing+=dt;
 for(let a of herd){
   const range=dist(a),observer=g.scene==='title'||!g.stage;
   const hear=range<9.68+g.run*4.66||range<19&&g.call>.61;
   const quick=range<6.34+g.run*2.13||range<14&&g.call>.62;
   a.fear=dtmix(a.fear,quick?1:0,quick?4.8:1.37,dt);
   const alarm=!observer&&hear;
   const migration=crossing>.42+.285*a.id;
   a.fleeing=max(0,a.fleeing-dt);
   const near=nearest(g.x-a.x,g.d-a.d,g.vx-a.vx,g.vd-a.vd,.842);
   const da=hypot(a.goalX-a.x,a.goalD-a.d);
   if(!a.arrived&&(da<.49+.086*a.velocity||a.wait>.146&&!quick))a.arrived=true;
   if(quick&&migration&&((!a.fleeing&&((a.arrived&&range<5.52)||near<1.95||range<2.61))||a.wait>.14))escape(a);
   const aware=alarm||crossing>0&&crossing<1.21+a.id*.19;
   a.alert=dtmix(a.alert,aware?1:.09,4.87,dt);
   let dx=a.goalX-a.x,dd=a.goalD-a.d,l=hypot(dx,dd),target=atan2(dx,-dd);
   const travelling=migration&&!a.arrived&&l>.21;
   let feed=!aware&&!travelling&&sin(g.t*.683+.85+a.id*2.62)<(a.id?.52:-.179);
   a.grazing=dtmix(a.grazing,feed?1:0,feed?1.97:5.58,dt);
   const rush=sm(0,.66,a.fear);
   let cap=travelling?min(1.77+1.46*sm(22,10,range)+3.33*rush,Math.sqrt(16.02*max(0,l-.13))):0;
   const m=travelling||a.velocity>.001?travel(a,target,cap,dt,travelling):0;
   if(!m){a.vx=a.vd=0;if(!travelling){a.omega=0;a.wait=0}}
   a.move=dtmix(a.move,sm(.037,.62,a.velocity),14.2,dt);
   a.run=dtmix(a.run,sm(1.53,5.12,a.velocity),7.31,dt);
   const prev=a.phase;
   a.phase+=m*TAU/(a.s*a.model.stride(a.run));
   if(range<14&&floor(prev/PI)!==floor(a.phase/PI)){
     I.audio.cue('step',clamp((a.x-g.x)*.12,-1,1),.27)
   }
   const delta=atan2(g.x-a.x,a.d-g.d)-a.yaw;
   let turn=clamp(atan2(sin(delta),cos(delta)),-.65,.65);
   a.look=dtmix(a.look,turn*(aware?.95:.58)*(1.-a.run)+.047*sin(g.t*2.5+3.1*a.id),4.48,dt)
 }
}
function draw(){
 for(let a of herd){
   let on=g.scene!=='title'&&dist(a)<96;
   let {model,shadow}=a;
   model.root.visible=shadow.m.visible=on;
   if(!on)continue;
   model.root.position.set(a.x,floorY(a.x,a.d),-a.d);
   model.root.rotation.y=a.yaw;
   shadow.at(a.x,a.d,a.yaw);
   model.update({time:g.t+.23*a.id,phase:a.phase,move:a.move,run:a.run,grazing:a.grazing,alert:a.alert,look:a.look,wind:uni.wind.value,floorY:terrain});
   if(dist(a)<13)I.pads(a,.218);
 }
}
I.wildReset=reset;I.wildStep=tick;I.wildRender=draw;
})();

