'use strict';
(()=>{
const I=Ice,{T,v,world,height,floorY,blockers,sm,span,road,width,noise,rng,fb,exp,abs,min,max,floor,clamp,cos,sin,PI,uniform,uni}=I;
// Low frequency ambient visibility from the actual placement radii. Used beneath the sun shadow.
const W=512,H=2048,S=W/156,occ=new Uint8Array(W*H);occ.fill(255);
function contact(x,d,r,b){
 let px=(x+78)*S,pz=(d+58)*S,R=Math.max(1.7,r*S);
 for(let j=max(0,floor(pz-R));j<=min(H-1,pz+R);j++)for(let i=max(0,floor(px-R));i<=min(W-1,px+R);i++){
   const f=1-((i-px)**2+(j-pz)**2)/(R*R);
   if(f<=0)continue;
   let n=i+j*W;
   occ[n]=max(55,occ[n]*(1.-b*f*f))
 }
}
for(let b of blockers){
 let tree=b.top===10&&b.r<.5;
 if(tree)contact(b.x,b.d,1+b.r*4.9,.44);
 contact(b.x,b.d,tree?b.r*3.4:b.r*1.97+.22,tree?.45:.83);
}
for(let o of I.relics.concat(I.lakes))contact(o.x,o.d,1.46,.67);
const tex=new T.DataTexture(occ,W,H,T.RedFormat);
tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
uni.ambientMask=uniform(tex);
// Distinct, shallow depressions for calf tracks leading down from the pass.
const track=I.canvasTexture(128,c=>{
 const g=c.createRadialGradient(64,64,18,64,64,61);
 for(let [k,a] of [[0,.72],[.35,.85],[.54,.84],[.73,.3],[1,0]])g.addColorStop(k,'rgba(244,244,244,'+a+')');
 c.fillStyle=g;c.fillRect(0,0,128,128);
 for(let i=0;i<3;i++){
  c.beginPath();c.ellipse(40+24*i,20+5*Math.abs(i-1),10,7,0,0,PI*2);c.fillStyle='#ffffffb0';c.fill()
 }
});
const base=new T.PlaneGeometry(1,1);base.rotateX(-PI/2);
const marks=new T.InstancedMesh(base,new T.MeshBasicMaterial({map:track,transparent:true,opacity:.41,color:0x264c79,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1.3}),148);
let map=[[2.12,1.7],[6,2.3],[10,4.48],[16,6.4],[24,9.13],[30,9.6],[35,7.37],[40,5.5],[47,2.47],[55,-3.7]];
I.trackAt=d=>I.curve(map,d);
I.approach=[];let i=0;
const scatter=rng(21309);
for(let d=2.24;d<55;){
 const X=I.trackAt(d),slope=(I.trackAt(d+.39)-I.trackAt(d-.39))/.78;
 const length=Math.hypot(1,slope),grade=abs(floorY(I.trackAt(d+.36),d+.36)-floorY(I.trackAt(d-.36),d-.36))/.72;
 const side=(i%2?1:-1)*(.151+.054*scatter())/length;
 const x=X+side,depth=d-side*slope;
 const yaw=PI-Math.atan(slope)+(scatter()-.5)*.21-side*.271;
 I.approach.push([x,depth,yaw]);
 const mat=I.contact(x,depth,.358,.39,yaw,.018);
 marks.setMatrixAt(i++,mat);
 d+=(.545+.139*scatter())/(length+.28*grade+.19*abs(I.trackAt(d+.8)+I.trackAt(d-.8)-2*X))
}
marks.count=i;marks.renderOrder=1;world.add(marks);
I.track=marks;
const mf=marks.material;
I.materialShader(mf,'tracks',s=>'varying vec3 wp;\n'+s.replace('#include <project_vertex>',`#include <project_vertex>
 wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`),s=>'uniform vec3 echoOrigin,actor;uniform float echoRad;varying vec3 wp;\n'+s.replace('#include <color_fragment>',`
 float k=1.-smoothstep(0.,6.,abs(distance(wp,echoOrigin)-echoRad+.9));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(2.,.91,.24),k);
 diffuseColor.a*=smoothstep(5.36,7.51,distance(actor.xz,wp.xz))*(1.-smoothstep(15.,32.,length(wp-cameraPosition)))*(1.+1.3*k);`));
})();
