'use strict';
(()=>{
const I=Ice,{T,PI,TAU,uniform,uni,v,sm,mix,world,mesh,add,clamp,sin,cos,abs,atan2,hypot,rng,min,max,floorY,lakeY}=I;
const random=rng(902713),dir=atan2(I.safeX(178)-I.safeX(172),6),dx=sin(dir),dd=cos(dir);
const D=175,X=I.safeX(D);
const place=(k,u)=>({x:X+k*dd+u*dx,d:D-k*dx+u*dd});
const local=(x,d)=>({along:(x-X)*dx+(d-D)*dd,side:(x-X)*dd-(d-D)*dx});
const guide=place(-2.196,.71),clear=place(-2.04,3.22);
const pieces=[],group=new T.Group();world.add(group);
const fallen=[],collide=(x,d,r,h)=>{
 I.block(x,d,r,h);
 I.blockers[I.blockers.length-1].raised=true
};
const rise=[];
for(let j=0;j<10;j++){
 const k=-.665+.479*j;
 const {x,d}=place(k,random()*.078-.04);
 const h=.38+.24*random();
 collide(x,d,.32,.395);
 for(let n=0;n<5;n++){
    let o=mesh(I.crag(249+n*5+j,true,n===0?13:7,6),I.ice,group,false);
    let scale=n?.11+.17*random():.36+random()*.16,y=n?scale*(.19+.81*random()):h;
    let a=n?random()*TAU:0,b=n?random()*.56:0;
    let s=place(k+b*sin(a),b*cos(a));
    o.position.set(s.x,lakeY-y,-s.d);
    o.scale.set(scale,y,scale*.75);
    o.rotation.set(.52*(random()-.5),TAU*random(),random()-.5);
    rise.push({o,h:y,k,rot:o.rotation.z})
 }
}
// The final collision surface includes the sloped faces of the small shards
// between two large blocks. Bake from the exact settled transform.
for(const b of I.blockers)if(b.raised){
  const treads=[];
  for(const p of rise){
    const o=p.o;
    if(hypot(o.position.x-b.x,o.position.z+b.d)>1.29)continue;
    const matrix=new T.Matrix4().compose(v(o.position.x,lakeY-p.h*.1,o.position.z),o.quaternion,o.scale);
    treads.push({mesh:o.geometry,matrix})
  }
  I.rockCaps.set(b,{treads})
}
const pressure=new T.Group();group.add(pressure);
pressure.add(...rise.map(a=>a.o));
const timer=uni.failureClock=uniform(-1);
// A hard ice face resting on a buttress. Detached slabs rotate about their
// lower edge. The toe stays on the bed throughout the topple and rebound.
function serac(j,x,d,h,w,depth,rear,delay){
 const geo=I.crag(751+j,true,26,12);
 geo.computeBoundingBox();
 let low=geo.boundingBox.min.y,high=geo.boundingBox.max.y;
 geo.translate(0,-low,0);geo.scale(w,h/(high-low),depth);
 const o=mesh(geo,I.ice,group,!rear);
 o.position.set(x,lakeY-.17,-d);
 o.rotation.y=.19*random()-.095;
 if(rear){o.position.y-=h*.162;return}
 o.rotation.order='YXZ';
 const yaw=(random()-.5)*.415;
 o.rotation.y=yaw;
 const tilt=.09*random()-.055,fall=.48*PI-.25*random();
 const time=1.87+random()*.48;
 pieces.push({o,x,d,h,w,depth,yaw,delay,time,tilt,fall});
 for(let i=0;i<4;i++){
   const u=i/3;
   collide(x-cos(yaw)*u*h,d-sin(yaw)*u*h,w*.91,2*w+.8)
 }
}
for(let j=0;j<6;j++){
  let x=35.54+sin(j*3.1+3)*1.61+(j===0?2.64:0),d=153+j*4.29;
  let h=12.59+7.92*random(),w=1.94+1.3*random();
  serac(j,x,d,h,w,2.36,false,(abs(j-2.9)*.36+.23*random()));
  serac(j+20,x+5.03,d+2.69,11.46+random()*7.93,4.64,4.88,true,0);
  I.block(x,d,w*.84,h)
}
const count=253,falling=new T.InstancedMesh(I.crag(67,true,9,6),I.rimeMat,count);
falling.frustumCulled=false;group.add(falling);const tmp=new T.Object3D();
for(let j=0;j<count;j++){
 let plate=pieces[j%6],flung=j<173;
 let x=plate.x-(flung?plate.h*(.5+.4*random()):plate.w),d=plate.d+(random()-.5)*5.41;
 let k=.067+random()**2*.53;
 const start=plate.delay+(flung?plate.time+random()*.45:.23*random());
 const y=flung?plate.w:4.+random()*9.3;
 let vx=-.45-random()*(flung?6.35:2.83),vd=4.56*(random()-.5),vy=flung?1.54+7.92*random():.41;
 let flight=(vy+Math.sqrt(vy*vy+19.62*y))/9.81;
 if(x+vx*flight<13.32)vx=(13.32-x)/flight;
 fallen.push({x,d,y,k,start,vx,vd,vy,flight,sp:2.4+random()*4.97,roll:TAU*random()})
}
const puffs=new T.BufferGeometry(),particles=193;
const bound=new Float32Array(particles*3),seeds=new Float32Array(particles*4);
for(let i=0;i<particles;i++){
 const p=pieces[i%6],a=random(),b=random();
 bound.set([p.x-p.h*(.38+random()*.57),.61+.31*a,-p.d+5.3*(b-.5)],i*3);
 seeds.set([p.delay+p.time-.217+random()*.81,a,b,random()],i*4)
}
puffs.setAttribute('position',new T.BufferAttribute(bound,3));
puffs.setAttribute('seed',new T.BufferAttribute(seeds,4));
const veil=new T.Points(puffs,new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{...uni,lensHeight:uniform(600)},
 vertexShader:`
   attribute vec4 seed;uniform float failureClock,lensHeight;
   varying float alpha,spin,life,bright;
   void main(){
     float t=failureClock-seed.x;
     float age=clamp(t/(2.5+seed.w*3.),0.,1.);
     float travel=1.-exp(-age*5.62);
     vec3 p=position;
     p.x-=travel*(1.6+7.91*seed.z)+t*.97;
     p.y+=travel*(2.31+7.71*seed.y)*(1.-age*.87);
     p.z+=(seed.w-.5)*10.*travel;
     vec4 mv=viewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     alpha=smoothstep(0.,.092,age)*(1.-smoothstep(.17,.94,age))*.43;
     spin=seed.w*6.28+t*.37;life=age;bright=seed.y;
     gl_PointSize=clamp(lensHeight*.73*(.6+age)*(2.47+seed.z*6.94)/max(1.,-mv.z),1.,437.);
   }`,
 fragmentShader:`uniform sampler2D detail;
   varying float alpha,spin,life,bright;
   void main(){
     if(alpha<.002)discard;
     vec2 p=gl_PointCoord-.5;float s=sin(spin),c=cos(spin);
     vec2 uv=mat2(c,s,-s,c)*p+vec2(spin*.72,life*.27);
     vec4 tex=texture2D(detail,uv*.36);
     float d=length(p);
     float mask=1.-smoothstep(.25,.54,d+.25*(tex.g-.54));
     mask*=smoothstep(.24,.71,tex.r+.2*tex.b+.31-d*.64);
     vec3 hue=mix(vec3(.25,.54,.89),vec3(1.17,1.38,1.53),clamp(.31*tex.g+.79*bright-.47*p.y,0.,1.));
     gl_FragColor=vec4(hue,mask*alpha*(1.-smoothstep(.405,.5,d)));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
}));
veil.frustumCulled=false;veil.renderOrder=3;group.add(veil);
function step(g,dt){
 if(g.stage===3&&g.d>125.6&&g.iceT<0){
   g.iceT=0;g.collapsed=true;I.audio.cue('crack',.51,.84);g.shake=.079;
   I.notify('冰川在响',2.07)
 }
 if(g.iceT>=0&&g.iceT<14){
   let last=g.iceT,t=g.iceT+=dt;
   if(last<1.365&&t>=1.365)I.audio.cue('break',.49,1.07);
   if(last<2.43&&t>=2.43)g.shake=.44;
   if(last<3.24&&t>=3.24){g.shake=.19;I.audio.cue('crack',.1,.64)}
 }
 if(g.stage===3&&g.d>158&&g.d<171&&g.iceT>3.55&&!g.sawRidge){
   I.log('湖面上拱起一道冰脊。小家伙能从左边绕过去。',4.17);
   g.sawRidge=true
 }
}
function render(g){
 const t=timer.value=g.iceT;
 group.visible=g.d>34&&g.d<267;if(!group.visible)return;
 for(const p of pieces){
   let age=t-p.delay;
   let tilt=clamp(age/p.time);
   let hit=max(0,age-p.time);
   let bounce=.127*sin(hit*8.46)*Math.exp(-hit*3.28);
   let a=p.tilt+p.fall*(tilt**2.58-bounce);
   p.o.rotation.z=a;
   p.o.position.y=(p.w*.73)*sin(a)-.052;
 }
 pressure.visible=t>3.09;
 if(pressure.visible)for(let p of rise){
    let k=sm(3.11-.028*p.k,3.52-.028*p.k,t);
    p.o.position.y=lakeY+p.h*(k-1.1);p.o.rotation.z=p.rot-.28*(1-k)
 }
 veil.visible=t>1.39&&t<9.32;
 veil.material.uniforms.lensHeight.value=I.renderer.domElement.height;
 falling.visible=t>.0&&t<9.36;
 if(falling.visible){
   let n=0;
   for(let p of fallen){
     let age=t-p.start;if(age<0||age>p.flight+2.43)continue;
     const hit=max(0,age-p.flight),a=min(p.flight,age);
     let off=a+hit*.127;
     let x=p.x+p.vx*off,d=p.d+p.vd*off,y=p.k*.39+lakeY+p.y+p.vy*a-4.905*a*a+.42*abs(sin(6.7*hit))*Math.exp(-3.*hit);
     let size=p.k*sm(2.43,1.55,hit);
     tmp.position.set(x,y,-d);
     tmp.rotation.set(off*p.sp,p.roll+.35*p.sp*off,p.roll-1.47*off);
     tmp.scale.set(size,size*1.19,size*.81);tmp.updateMatrix();falling.setMatrixAt(n++,tmp.matrix)
   }
   falling.count=n;falling.instanceMatrix.needsUpdate=true
 }
}
function target(g){
 if(g.iceT<3.1||g.d<165.7||g.d>179.8)return null;
 const q=local(g.x,g.d);
 if(q.along>1.12)return null;
 if(q.along>-.51&&q.side<-1.27||q.along>.48)return clear;
 return guide
}
const nearSide=place(-2.45,1.51),back=place(-2.24,-3.19);
function reverse(g){
 if(g.iceT<3.22||g.d<169||g.d>185.4)return null;
 const q=local(g.x,g.d);
 if(q.along<-.82||q.along>11.48)return null;
 return q.along<2.48&&q.side<-1.51?back:nearSide
}
function slope(g){
 return sm(-.01,1.08,g.iceT)*sm(6.43,3.7,g.iceT)*sm(1.8,0.,g.manual)
}
function close(g){const p=local(g.x,g.d);return g.iceT>3.38&&g.d>166&&g.d<180&&p.along<.24}
I.calving={step,render,target,reverse,slope,close,local,guide,pieces,place};
})();
