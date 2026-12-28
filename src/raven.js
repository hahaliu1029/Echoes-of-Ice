'use strict';
(()=>{
const I=Ice,{T,PI,TAU,v,sm,mix,sin,cos,min,max,atan2,hypot,clamp,rgb,world,signs,game:g,rng,dist,dtmix,angle}=I;
const r=rng(774239);
const geom=new I.Solid(),zones=[];
const body=rgb(0x192031),sheen=rgb(0x283347),ink=rgb(0x100e15),bill=rgb(0x2c2728),eye=rgb(0xb17939);
let zone=0;
function finish(k){while(zones.length<geom.n)zones.push(k)}
function ellipsoid(base,x,y,z,color,lean=0,k=zone){
 const nx=10,ny=7,start=geom.n;
 for(let i=0;i<=ny;i++){
  let t=(i/ny-.5)*PI;
  for(let j=0;j<nx;j++){
   let a=TAU*j/nx,u=x*cos(a)*cos(t),p=y*sin(a)*cos(t),q=z*sin(t);
   let col=color.clone().lerp(sheen,(.5+.5*sin(a))*.33);
   let n=geom.pt(base.x+u,base.y+cos(lean)*p+sin(lean)*q,base.z+cos(lean)*q-sin(lean)*p,col,.68+.27*sin(a));
   if(i>0){let l=start+i*nx+(j+1)%nx;geom.quad(n-nx,l-nx,l,n)}
  }
 }
 finish(k)
}
function feather(root,end,w,norm,col,k){
 const R=geom.n;
 for(let i=0;i<=5;i++){
   const u=i/5,wid=w*(.21+.79*sin(PI*pow58(u)))*(i===5?.17:1);
   const p=root.clone().lerp(end,u);p.y+=w*.36*sin(PI*u);
   let a=geom.pt(p.x-wid*norm.x,p.y,p.z-wid*norm.z,col,.61);
   geom.pt(p.x,p.y+.22*wid,p.z,col,.95);geom.pt(p.x+wid*norm.x,p.y,p.z+wid*norm.z,col,.76);
   if(i){geom.quad(a-3,a-2,a+1,a);geom.quad(a-2,a-1,a+2,a+1)}
 }
 finish(k)
}
function pow58(x){return x**.8}
ellipsoid(v(0,0,-.02),.087,.091,.194,body,.255);
ellipsoid(v(0,.078,.101),.067,.068,.094,body,.72,1);
ellipsoid(v(0,.123,.174),.065,.065,.081,body,.03,1);
geom.rod(v(0,.123,.216),v(0,.117,.292),.035,.018,bill,ink,7);
geom.rod(v(0,.117,.292),v(0,.097,.322),.018,.001,ink,ink,6);finish(1);
for(let s of [-1,1]){
 ellipsoid(v(s*.053,.129,.201),.011,.013,.013,eye,0,1);
 ellipsoid(v(s*.063,.129,.202),.005,.008,.008,ink,0,1);
 let ankle=v(.031*s,-.109,-.01),foot=v(.037*s,-.177,.011);
 geom.rod(v(.032*s,-.049,.033),ankle,.012,.007,body,bill,5);
 geom.rod(ankle,foot,.0068,.005,bill,ink,5);
 for(let i=-1;i<=1;i++)geom.rod(foot,v(.039*s+.016*i,-.179,.055),.005,.002,ink,ink,4);finish(3);
 for(let j=0;j<12;j++){
   const a=j/11;
   let x=.409+.25*sin(.26+a*2.3),z=.179-.427*a;
   let root=v(s*(.274-.041*a),.036,.095-.087*a);
   feather(root,v(s*x,.027-.027*a,z),.038,v(s*(.53-.82*a),0,-.81),j%3?body:sheen,4)
 }
 for(let j=0;j<12;j++){
   const a=j/11;
   feather(v(s*.058,.037,.092-.038*a),v(s*(.122+.314*a),.012,-.192+.042*a),.053,v(s,0,.1),a<.4?body:sheen,4)
 }
 for(let j=0;j<10;j++){
   const a=j/9;
   feather(v(s*.045,.057,.099),v(s*(.139+.325*a),.041,.156-.254*a),.041,v(s,0,-1),r()<.5?body:sheen,4)
 }
}
for(let j=-6;j<=6;j++){
 const a=j/6;
 feather(v(.03*a,-.004,-.126),v(.121*a,-.047,-.424+.082*Math.abs(a)),.022,v(1,0,a*.32),r()<.5?ink:body,2)
}
const geo=geom.geo();geo.setAttribute('joint',new T.Float32BufferAttribute(zones,1));
const flight=new T.InstancedBufferAttribute(new Float32Array(16*4),4);
geo.setAttribute('flight',flight);
function bend(shader){
 shader.vertexShader='attribute float joint;attribute vec4 flight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
  vec3 p=position;
  float t=flight.x,open=flight.y,power=flight.z;
  float s=sign(p.x),r=abs(p.x);
  if(joint>3.5){
    float q=smoothstep(.241,.498,r);
    float a=.086+.73*power*sin(t)-q*.45*power*cos(t);
    float span=open*(r-.059);
    vec3 spread=vec3(s*(.059+span*cos(a)),p.y+sin(a)*span,p.z-.08*q*power*cos(t+.49));
    vec3 folded=vec3(s*(.071+.053*(p.z+.12)-.029*r),.035+p.z*.24-.095*r,-.61*r+.143+p.z*.29);
    p=mix(folded,spread,open);
  }else if(joint>2.5){p.z-=.114*open;p.y+=.081*open;
  }else if(joint>1.5){p.x*=.57+.43*open;p.y+=(1.-open)*.35*(p.z+.11);
  }else if(joint>.5){
     float u=flight.w;
     vec2 r=p.xz-vec2(0.,.119);
     p.xz=vec2(cos(u)*r.x+sin(u)*r.y,cos(u)*r.y-sin(u)*r.x)+vec2(0.,.119);
     p.y-=.062*open;
  }
  vec3 transformed=p;
 `)
}
const mat=I.std(0xffffff,{vertexColors:true,roughness:.73,side:T.DoubleSide});
mat.onBeforeCompile=bend;
const flock=new T.InstancedMesh(geo,mat,16);flock.frustumCulled=false;flock.castShadow=true;flock.receiveShadow=true;
const depth=flock.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});depth.onBeforeCompile=bend;
world.add(flock);
const list=[];
for(let idx of [0,3,8,14]){
 const p=signs[idx];if(!p)continue;
 let start=p.root.localToWorld(v(-.427,2.036,.118));list.push({start,x:start.x,d:-start.z,launch:-1})
}
const tmp=new T.Object3D();
const reset=I.wildReset,tick=I.wildStep,draw=I.wildRender;
I.wildReset=()=>{reset();for(let bird of list)bird.launch=-1};
I.wildStep=dt=>{
 tick(dt);
 for(let o of list){
   if(o.launch<0){if(g.scene!=='flight'&&g.stage>0&&(dist(o)<8.67||dist(o)<20&&g.call>.62))o.launch=0}
   else o.launch+=dt
 }
};
I.wildRender=()=>{
 draw();let n=0;
 function one(x,y,z,yaw,roll,pitch,t,power,spread,look,s=1){
   tmp.position.set(x,y,z);tmp.rotation.set(-pitch,yaw,roll,'YXZ');tmp.scale.setScalar(s);
   tmp.updateMatrix();flock.setMatrixAt(n,tmp.matrix);flight.setXYZW(n++,t,spread,power,look)
 }
 for(let o of list){
   if(dist(o)>101||o.launch>14)continue;
   let a=max(0,o.launch),k=sm(0,.41,a),f=sm(0,.238,a);
   let t=a*23.4,u=max(0,a-.34);
   let x=o.start.x-u*4.54*sm(0,.95,a),z=o.start.z-u*6.34*sm(0,.93,a);
   let y=o.start.y-.058*sm(0,.149,a)*(1-k)+k*.69+2.64*u+.076*k*cos(t);
   one(x,y,z,-1.73-k*.83,.07*sin(a*3)*k,.35*(1.-sm(.4,1.16,a))+.13*f,k?t:0,mix(.97,.39,sm(.9,4.5,a)),f,.59*sin(g.t*2.31)*(1.-k))
 }
 for(let i=0;i<10;i++){
   const d0=i<4?51:i<7?165:461;
   if(Math.abs(d0-g.d)>169)continue;
   const t=g.t+i*3.94;
   let q=i%3*.159+.171*g.t+.00138*i*i+(i<4?.24:1.5);
   let x=sin(q)*23-3,z=cos(q)*22-d0;
   let y=(i<4?32.31:i<7?18.43:39.15)+.8*(i%3)+1.21*sin(.44*t);
   // The circling flock stays above the playable air lane.
   if(g.scene==='flight')y+=i<4?9.25:i<7?5.1:12.18;
   one(x,y,z,PI*.5+q,.18+.09*sin(g.t),.1*sin(t*.44),t*17.87,sm(-.18,.39,sin(t*1.5))*.77,1,0,.88+sin(i*7)*.139)
 }
 flock.count=n;flock.visible=n>0;flight.needsUpdate=true;flock.instanceMatrix.needsUpdate=true
}
})();
