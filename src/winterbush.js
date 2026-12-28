'use strict';
(()=>{
const I=Ice,{T,v,rgb,rng,clamp,mix,sin,cos,abs,min,max,PI,TAU}=I;
const up=v(0,1,0),east=v(1,0,0);
const polar=a=>v(cos(a),0,sin(a));
const wood=rgb(0x60443d),russet=rgb(0x9d4d32),gold=rgb(0xb87342),bark=rgb(0x855140);
const scarlet=rgb(0xe73510),vermilion=rgb(0xff5d17),ruby=rgb(0xbe1512);
const sepal=rgb(0x5d3528),seed=rgb(0x33201e),ochre=rgb(0xcf873a),bronze=rgb(0x9c4825);
const blue=rgb(0x96b4d0),white=rgb(0xf4f8ff);
const STEM=0,HIP=1,LEAF=2,SNOW=3,CALYX=4;

// Each cane is a continuous tapered tube. Rotate the ring with the bend so
// that its bark and its lighting flow uninterrupted through the internodes.
class Bramble{
 constructor(){this.p=[];this.c=[];this.uv=[];this.i=[]}
 point(p,c,k,kind,t=0){
  const idx=this.p.length/3;
  this.p.push(p.x,p.y,p.z);
  this.c.push(Math.round(clamp(c.r*k)*255),Math.round(clamp(c.g*k)*255),Math.round(clamp(c.b*k)*255));
  this.uv.push(kind,t);
  return idx
 }
 join(a,b,n){
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   this.i.push(a+i,a+j,b+i,b+i,a+j,b+j)
  }
 }
 close(a,tip,n,start=false){
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   if(start)this.i.push(a+j,a+i,tip);
   else this.i.push(a+i,a+j,tip)
  }
 }
 tube(points,r0,r1,n,c,d){
  const steps=points.length-1,spire=steps===1&&n===3;
  let tangent=v(),side=v(),normal=v(),last;
  for(let i=0;i<=steps;i++){
   const t=i/steps,p=points[i];
   tangent.subVectors(points[min(i+1,steps)],points[max(0,i-1)]).normalize();
   if(!i)side.crossVectors(tangent,abs(tangent.y)>.8?east:up).normalize();
   else side.addScaledVector(tangent,-side.dot(tangent)).normalize();
   normal.crossVectors(tangent,side);
   const radius=mix(r0,r1,t)*(1+.097*sin(13*t))*(spire?1.17:1),col=c.clone().lerp(d,t);
   const row=this.p.length/3;
   for(let j=0;j<n;j++){
    const a=TAU*j/n;
    const p0=p.clone().addScaledVector(side,cos(a)*radius).addScaledVector(normal,sin(a)*radius*.93);
    this.point(p0,col,.81+.17*t+.105*sin(11*a+2*t),STEM,t)
   }
   if(i)this.join(last,row,n);
   last=row;
   if(spire)break
  }
  this.close(last,this.point(points[steps].clone().addScaledVector(tangent,r1*1.45),d,.93,STEM,1),n)
 }
 // Interpolate on the rendered centre line, even at a reduced level of
 // detail. Buds, fruit stalks and daughter branches cannot float off it.
 cane(p,d,h,bend,arch,steps,r0,r1,sides,c,end){
  const s=v(-d.z,0,d.x).normalize(),path=[];
  for(let i=0;i<=steps;i++){
   const t=i/steps,q=p.clone().addScaledVector(d,t*(.34+.87*t-.21*t*t));
   q.addScaledVector(s,bend*sin(PI*t)*(.8+.46*cos(PI*t)));
   q.y+=t*h+arch*sin(PI*t)*(.5+.8*t);
   path.push(q)
  }
  this.tube(path,r0,r1,sides,c,end);
  return t=>{
   const i=min(steps-1,Math.floor(t*steps));
   return path[i].clone().lerp(path[i+1],t*steps-i)
  }
 }
 fruit(base,dir,width,length,color,level){
  const n=level===0?10:level===1?5:4,rows=level===0?5:level===1?2:1;
  const u=v().crossVectors(dir,abs(dir.y)>.9?east:up).normalize(),w=v().crossVectors(dir,u);
  const A=this.point(base,ruby,.54,HIP);
  let last;
  for(let i=1;i<=rows;i++){
   const a=PI*i/(rows+1),t=.5-.5*cos(a),r=width*Math.pow(sin(a),.89)*(.90+.24*t);
   const row=this.p.length/3,p=base.clone().addScaledVector(dir,length*t);
   for(let j=0;j<n;j++){
    const q=TAU*j/n;
    const radial=u.clone().multiplyScalar(cos(q)).addScaledVector(w,sin(q));
    const pt=p.clone().addScaledVector(radial,r);
    this.point(pt,color,.77+.20*radial.y+.15*sin(a),HIP,t)
   }
   if(i===1)this.close(row,A,n,true);
   else this.join(last,row,n);
   last=row
  }
  const end=base.clone().addScaledVector(dir,length);
  this.close(last,this.point(end,ruby,.68,HIP,1),n);
  if(level)return;
  // The dark, curled remains of the flower crown the distal end of each hip.
  const centre=this.point(end.clone().addScaledVector(dir,width*.12),seed,.83,CALYX);
  const row=this.p.length/3;
  for(let j=0;j<5;j++){
   const q=TAU*j/5,m=u.clone().multiplyScalar(cos(q)).addScaledVector(w,sin(q));
   const root=end.clone().addScaledVector(dir,-width*.082).addScaledVector(m,width*.305);
   this.point(root,sepal,.96,CALYX)
  }
  for(let j=0;j<5;j++){
   const q=TAU*(j+.44)/5,m=u.clone().multiplyScalar(cos(q)).addScaledVector(w,sin(q));
   const rim=this.point(end.clone().addScaledVector(m,width*.32).addScaledVector(dir,width*.09),sepal,1.11,CALYX);
   const t=this.point(end.clone().addScaledVector(m,width*(.39+.118*cos(q*3))).addScaledVector(dir,width*(.29+.14*sin(q))),seed,.83,CALYX);
   const i0=row+j,i1=row+(j+1)%5;
   this.i.push(i0,i1,centre,i0,rim,i1,rim,t,i1)
  }
 }
 drift(p,axis,radius,halfWidth,rise,level){
  const n=level?4:6,rows=level?1:3;
  const d=axis.clone().normalize(),z=v().crossVectors(up,d).normalize(),u=v().crossVectors(d,z);
  const a=this.point(p.clone().addScaledVector(d,-radius),blue,.86,SNOW);
  let last;
  for(let j=1;j<=rows;j++){
   const f=PI*j/(rows+1),row=this.p.length/3;
   for(let i=0;i<n;i++){
    const q=TAU*i/n+PI*.5,k=sin(f)*(1+.21*sin(7*f+2*q+radius*95));
    const s=p.clone().addScaledVector(d,-cos(f)*radius).addScaledVector(z,k*halfWidth*cos(q));
    s.addScaledVector(u,k*rise*sin(q)*(sin(q)>0?1:.56));
    this.point(s,sin(q)>.01?white:blue,.92+.08*sin(q),SNOW)
   }
   if(j===1)this.close(row,a,n,true);
   else this.join(last,row,n);
   last=row
  }
  this.close(last,this.point(p.clone().addScaledVector(d,radius),white,.95,SNOW),n)
 }
 leaf(p,a,len,droop,twist,level){
  const dir=polar(a),side=polar(a+PI*.5);
  const n=level?2:6;
  let last=this.point(p,bronze,.73,LEAF);
  for(let j=1;j<n;j++){
   const t=j/n,row=this.p.length/3;
   const q=p.clone().addScaledVector(dir,len*(t-.24*t*t)).addScaledVector(side,len*.12*twist*sin(PI*t));
   q.y+=len*(.17*sin(PI*t)-droop*t);
   for(let k=-1;k<=1;k++){
    const w=len*.238*sin(PI*t)*(1+.15*sin(j*3.8+k));
    const s=q.clone().addScaledVector(side,k*w);
    s.y+=w*(1.5*twist*k*(t-.3)-.42*abs(k));
    this.point(s,k===0?ochre:bronze,.81+.17*t+.15*k,LEAF+.25*k,t)
   }
   for(let k=0;k<2;k++){
    if(j===1)this.i.push(last,row+k,row+k+1);
    else this.i.push(last+k,row+k,row+k+1,last+k,row+k+1,last+k+1)
   }
   last=row
  }
  const tip=p.clone().addScaledVector(dir,len*.82);
  tip.y-=len*(droop+.04);
  const end=this.point(tip,bronze,.56,LEAF,1);
  this.i.push(last,end,last+1,last+1,end,last+2)
 }
 thorn(p,a,len){
  const u=polar(a),z=polar(a+PI*.5);
  const b=p.clone().addScaledVector(u,len*.38);
  const i=this.point(p.clone().addScaledVector(up,len*.27),bark,.85,CALYX);
  const j=this.point(b.clone().addScaledVector(z,len*.12),gold,.91,CALYX);
  const k=this.point(b.clone().addScaledVector(z,-len*.12),gold,.72,CALYX);
  const l=this.point(p.clone().addScaledVector(u,len).addScaledVector(up,-len*.55),russet,.8,CALYX);
  this.i.push(i,j,l,i,l,k,j,k,l)
 }
 geo(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Uint8BufferAttribute(this.c,3,true));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g
 }
}
I.shrub=function shrub(seed,level=0){
 const b=new Bramble(),r=rng(seed),detail=level===0,far=level===2;
 const rot=r()*TAU;
 function cluster(p,a,seed){
  const f=rng(seed),powder=rng(seed*421+77),total=f()<.3?3:2;
  for(let i=0;i<(far?1:total);i++){
   const yaw=a+1.45*(i-(total-1)*.5)+.35*(f()-.5);
   const spread=polar(yaw),base=p.clone().addScaledVector(spread,.022+.016*f());
   base.y+=.011+.028*f();
   const dir=spread.clone().multiplyScalar(.47+.45*f());dir.y=f()*1.24-.64;dir.normalize();
   const w=(.0115+.005*f())*(far?1.49:1),length=w*(2.18+.52*f());
   const mid=p.clone().lerp(base,.56);mid.y+=.004;
   if(!far)b.tube(detail?[p,mid,base]:[p,base],.0024,.0018,3,russet,gold);
   const hue=scarlet.clone().lerp(f()>.52?vermilion:ruby,.64*f());
   b.fruit(far?p:base,dir,w,length,hue,level);
   if(detail&&powder()<.24){
    const top=base.clone().addScaledVector(dir,.49*length);top.y+=w*.81;
    b.drift(top,spread,w*(.92+.26*powder()),(.84+.23*powder())*w,w*(.55+.27*powder()),0)
   }
  }
 }
 for(let i=0;i<7;i++){
  const a=rot+2.4*i+.49*(r()-.5),l=i<2?.12+.12*r():.25+.23*r();
  const h=.54+.36*r()-.45*l,root=polar(a).multiplyScalar(.019+.09*r());root.y=-.132;
  const arm=b.cane(root,polar(a).multiplyScalar(l),h+.132,.12*(r()-.5),.093+.093*r(),
   detail?12:far?3:6,.009+.004*r(),.002,detail?6:far?3:4,wood,russet);
  const s=seed*9013+i*7919;
  const f=rng(s);
  if(f()>.31)cluster(arm(1),a,s+39);
  for(let k=0;k<3;k++){
   const t=.28+.21*k+.099*f(),angle=a+(k%2?-1:1)*(.66+1.05*f());
   const reach=.093+.12*f(),rise=.055+.124*f()-.05*k;
   const fork=b.cane(arm(t),polar(angle).multiplyScalar(reach),rise,.045*(f()-.5),
    .026+.043*f(),detail?7:far?1:3,.0042+.0016*f(),.00155,detail?4:3,bark,russet);
   if(f()<.43)cluster(fork(1),angle,s+239+37*k);
   const forkSeed=s+1597*k+1071;
   const leaf=rng(forkSeed);
   if(!far&&leaf()<.65)b.leaf(fork(.69),angle-.93,.052+.047*leaf(),.4+.46*leaf(),1.8*leaf()-1,level);
   if(!far&&leaf()<.3){
    const axis=fork(.72).sub(fork(.35)).normalize();
    const top=up.clone().addScaledVector(axis,-axis.y).normalize();
    const centre=fork(.52).addScaledVector(top,.005);
    b.drift(centre,axis,reach*(.18+.13*leaf()),.011+.007*leaf(),.01+.009*leaf(),level)
   }
   for(let m=0;m<(k===2?1:2);m++){
    const g=rng(forkSeed+m*523);
    if(far||(!detail&&m))continue;
    const a1=angle+(m?1:-1)*(.61+.86*g());
    const offshoot=b.cane(fork(.32+.33*m+.086*g()),polar(a1).multiplyScalar(.041+.068*g()),
     .022+.074*g(),(g()-.5)*.029,.007+.019*g(),detail?4:1,.0021,.00045,3,russet,gold);
    if(detail&&g()<.21)b.leaf(offshoot(.84),a1+.46,.04+.04*g(),.38+.53*g(),g()-.5,level)
   }
   if(detail)b.thorn(arm(t-.082),angle+PI,.014+.011*leaf())
  }
 }
 const geo=b.geo();geo.name='Wild rose '+seed+' L'+level;return geo
};

// Use wood, waxy hips and chalky snow in one instanced draw. World-aligned
// wind bends every part of a spray together, including calyces and leaf tips.
I.shrubMaterial=I.materialShader(I.std(0xffffff,{roughness:.88,vertexColors:true,side:T.DoubleSide}),
 'winter-rose',s=>`
 uniform float clock,wind;
 uniform vec3 actor;
 varying vec3 localBark;
 varying vec2 tissue;
 `+s.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 mat4 root=modelMatrix;
 #ifdef USE_INSTANCING
 root=modelMatrix*instanceMatrix;
 #endif
 vec3 airDir=vec3(-.92,0.,.39);
 vec3 gustDir=vec3(dot(normalize(root[0].xyz),airDir),0.,dot(normalize(root[2].xyz),airDir));
 float f=clock*2.19+root[3].x*.24+root[3].z*.16;
 float h=max(0.,position.y);
 transformed+=gustDir*wind*h*h*(.022+.021*sin(f)+.012*sin(f*2.3+position.x*5.+position.z*3.));
 // Bow the whole cane when the follow camera enters it. The rigid upper
 // part carries the fruit, with no per-fragment holes in a stem or a berry.
 vec3 centre=root[3].xyz+.54*root[1].xyz;
 float contact=1.-smoothstep(.49,1.13,distance(cameraPosition,centre));
 vec3 forward=actor-cameraPosition;
 forward/=max(.01,length(forward));
 vec2 impulse=vec2(dot(normalize(root[0].xyz),forward),dot(normalize(root[2].xyz),forward));
 float bend=contact*smoothstep(-.03,.50,h);
 transformed.xz+=.24*bend*impulse;
 transformed.y-=.61*bend;
 localBark=position;
 tissue=uv;
 `),s=>I.defs+`
 varying vec3 localBark;
 varying vec2 tissue;
 `+s.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec2 p=vec2(localBark.x+.71*localBark.z,localBark.y-.57*localBark.z);
 vec4 grain=texture2D(detail,p*vec2(5.15,.79));
 vec4 cracks=texture2D(detail,p*vec2(17.,1.21)+.035*grain.r);
 vec4 specks=texture2D(detail,p*vec2(6.1,18.7));
 vec4 wax=texture2D(detail,p*27.+grain.r*.062);
 float flesh=1.-step(.4,abs(tissue.x-1.));
 float timber=1.-step(.5,tissue.x);
 diffuseColor.rgb*=1.+.24*(wax.r-.48)*flesh;
 diffuseColor.rgb+=vec3(.093,.046,.014)*flesh*smoothstep(.72,.91,wax.g+.16*wax.b);
 float ridges=.37+.78*cracks.r+.67*grain.b+.18*cracks.g;
 float scale=smoothstep(.73,.87,specks.g+.26*cracks.b);
 diffuseColor.rgb*=mix(.88+.38*grain.b,ridges,timber);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.51,.36,.21),.17*scale*timber);
 float leaflet=1.-step(.32,abs(tissue.x-2.));
 float side=abs(tissue.x-2.)*4.;
 float ribs=abs(fract((tissue.y-.113*side)*6.)-.5);
 float veins=.32*(1.-smoothstep(.02,.079,side))+.2*(1.-smoothstep(.01,.09,ribs));
 diffuseColor.rgb*=mix(1.,.75+.62*specks.b+veins,leaflet);
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 normal=normalize(normal+mat3(viewMatrix)*(cracks.gbr-vec3(.46,.24,.49))*.35*timber+mat3(viewMatrix)*(wax.rbg-vec3(.48,.24,.46))*.068*flesh);
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,.31+.15*wax.g,flesh);
 `).replace('#include <emissivemap_fragment>',`
 #include <emissivemap_fragment>
 totalEmissiveRadiance+=diffuseColor.rgb*(.14*flesh+.042*timber);
 `));
})();
