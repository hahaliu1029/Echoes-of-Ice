'use strict';
window.Ice = (() => {
const T=THREE, {sin,cos,pow,sqrt,abs,min,max,floor,PI,atan2,exp,round,hypot}=Math,TAU=PI*2;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),rgb=c=>new T.Color(c);
const clamp=(x,a=0,b=1)=>min(b,max(a,x)), mix=(a,b,x)=>a*(1-x)+b*x,
  sm=(a,b,t)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)},
  dtmix=(a,b,s,dt)=>mix(a,b,1-exp(-s*dt)),
  angle=(a,b,s,dt)=>a+atan2(sin(b-a),cos(b-a))*(1-exp(-s*dt)),
  span=(x,a,b,edge)=>sm(a-edge,a,x)*sm(b+edge,b,x),
  rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const rand=rng(7352648),tab=Float32Array.from({length:65536},rand);
function noise(x,z,mask=255){
  const i=floor(x),j=floor(z),r=(j&mask)<<8,k=((j+1)&mask)<<8,l=i&mask,m=(i+1)&mask;
  x-=i;z-=j;x=x*x*(3-2*x);z=z*z*(3-2*z);
  return mix(mix(tab[r+l],tab[r+m],x),mix(tab[k+l],tab[k+m],x),z);
}
function fb(x,z,n=5){
 let a=.54,b=0;for(let i=0;i<n;i++){b+=a*noise(x,z);let q=x;x=1.62*x-1.26*z+9;z=1.26*q+1.62*z+7;a*=.49}return b
}
function ridge(x,z,n=6){let a=.6,b=0,weight=1;for(let i=0;i<n;i++){const m=1-abs(2*noise(x,z)-1);b+=m*m*a*weight;weight=clamp(.32+m);let q=x;x=x*1.88-z*.79+3.14;z=q*.79+z*1.88+11.4;a*=.52}return b}
function curve(points,at,channel=1){
 let i=0;while(i<points.length-2&&points[i+1][0]<at)i++;
 const p=points[max(0,i-1)],a=points[i],b=points[i+1],q=points[min(i+2,points.length-1)];
 const gap=b[0]-a[0],u=clamp((at-a[0])/gap),u2=u*u;
 return mix(a[channel],b[channel],u2*(3-2*u))+gap*u*((1-u)*(1-u)*(b[channel]-p[channel])/(b[0]-p[0])+u*(u-1)*(q[channel]-a[channel])/(q[0]-a[0]));
}
// World coordinates: metres, x east and d north. Three.js Z = -d.
const profile=[
 [-60,0,37,12],[-20,-4,29,16],[-4,0,28,20],[7,1,27.95,22],[19,7,25,21],[38,12,19.2,23],[56,-4,15,28],[72,-9,13.5,26],[90,2,8.6,22],[106,-6,2.5,22],[116,-9,.32,28],
 [122,-8,0,37],[148,2,0,45],[180,-3,0,41],[196,0,0,36],[204,5,.4,28],[217,10,3.6,16],
 [229,14,5.8,9],[246,1,7,10],[260,-5,7.3,15],[274,-2,7.4,17],[286,7,8.4,10],[303,13,12.6,9],
 [312,10,14,16],[330,-1,17,22],[348,-15,21.6,19],[369,-3,24,20],[385,9,25,16],[406,4,29,17],[419,0,28.4,20],
 [441,-5,20.4,27],[470,0,14.3,42],[487,5,14,46],[525,2,16.4,60],[600,0,34,35]];
const road=d=>curve(profile,d),alt=d=>curve(profile,d,2),width=d=>curve(profile,d,3);
const nearLake=d=>span(d,123,196,16),inCave=d=>span(d,233,298,13);
function height(x,d){
 let cx=road(d),w=width(d),a=abs(x-cx),t=a/w;
 let under=alt(d), lake=nearLake(d), ice=inCave(d), start=sm(4,13,hypot(x,d));
 let wall=max(0,a-w*(.83+noise(x*.034,d*.043)*.42));
 let base=fb(x*.057,d*.045,4)-.503, b=fb(x*.19,d*.185,4)-.50;
 let rough=start*(.20+.8*sm(0,1,t));
 under+=rough*(base*5+b*.49+.33*sin(x*.22+d*.054))*(1-ice*.43)+start*b*.19;
 under=mix(under,-.35+sm(.69,1.2,t)*1.68+.42*base,lake);
 const spine=mix(.39*ridge(x*.045,d*.04,4),.28*ridge(x*.014,d*.012,4),sm(6,50,wall));
 const edge=22+38*(1-exp(-max(0,wall-22)*.026));
 under+=(min(wall,edge)*(.27+spine)+.7*ice*min(wall,16)*sm(61,18,wall))*sm(0,7,wall);
 under-=sm(82,176,abs(x))*42;
 under+=sm(.83,1.7,t)*(3+7*base+2*b)*(.66+ice*.7);
 return under
}
const lakeY=.055, isLake=(x,d)=>d>108&&d<212&&height(x,d)<lakeY;
const floorY=(x,d)=>max(height(x,d),lakeY);
function uniform(value){return {value}}
const world = new T.Scene(), camera=new T.PerspectiveCamera(58,1,.112,6700),
 renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),context:window.iceContext,antialias:true,alpha:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.03;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;
world.fog=new T.FogExp2(0xa6c5dc,.0040);
const sun=new T.DirectionalLight(0xffd292,3.45),hemi=new T.HemisphereLight(0xcfe9ff,0x8a92b5,1.72),sunDir=v(.34,.24,-1).normalize();
world.add(sun,sun.target,hemi);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-26,right:26,bottom:-26,top:26,near:1,far:200});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00018;sun.shadow.normalBias=.029;
const uni={clock:uniform(0),sunDir:uniform(sunDir),night:uniform(0),cave:uniform(0),storm:uniform(0),echoOrigin:uniform(v()),echoRad:uniform(-10),wind:uniform(.18)};
function add(obj,x=0,y=0,d=0,parent=world){obj.position.set(x,y,-d);parent.add(obj);return obj}
function group(...a){return add(new T.Group(),...a)}
function mesh(geo,mat,parent=world,sh=true){let m=new T.Mesh(geo,mat);m.castShadow=sh;m.receiveShadow=true;parent.add(m);return m}
function std(color,more={}){return new T.MeshStandardMaterial({color,roughness:.88,...more})}
function flat(color,more={}){return new T.MeshBasicMaterial({color,...more})}
function geometry(positions,indices,colors,uvs){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 if(indices)g.setIndex(indices);
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 if(uvs)g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
 g.computeVertexNormals();return g
}
function surface(nx,nz,make,reverse=false){
 let p=[],c=[],ii=[],uv=[];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const u=i/nx,w=j/nz,pt=make(u,w,i,j);
   p.push(pt[0],pt[1],pt[2]);if(pt.length>3)c.push(pt[3],pt[4],pt[5]);uv.push(u,w);
   if(j<nz&&i<nx){let a=i+j*(nx+1),b=a+nx+1;if(reverse)ii.push(a,b,a+1,b,b+1,a+1);else ii.push(a,a+1,b,b,a+1,b+1)}
 }
 return geometry(p,ii,c.length?c:null,uv)
}
function materialShader(mat,tag,vs,fs,uniforms={}){
 mat.onBeforeCompile=s=>{Object.assign(s.uniforms,uni,uniforms);s.vertexShader=vs(s.vertexShader);s.fragmentShader=fs(s.fragmentShader)};
 mat.customProgramCacheKey=()=>tag;return mat
}
function canvasTexture(n,draw,w=n){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=n;draw(canvas.getContext('2d'),w,n);
 let t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t
}
function radial(stops){
 return canvasTexture(128,(ctx,w)=>{let g=ctx.createRadialGradient(64,64,0,64,64,64);for(const [pos,a] of stops)g.addColorStop(pos,'rgba(255,255,255,'+a+')');ctx.fillStyle=g;ctx.fillRect(0,0,w,w)})
}
const dot=radial([[0,1],[.3,.86],[.8,.16],[1,0]]),haze=radial([[0,1],[.08,.8],[.25,.35],[.5,.1],[1,0]]);
function glow(parent,x,y,z,size,color,opacity=.6,tex=haze){
 let m=new T.Sprite(new T.SpriteMaterial({color,map:tex,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}));
 m.position.set(x,y,z);m.scale.setScalar(size);parent.add(m);return m
}
const blockers=[];
function block(x,d,r,top=10,bottom=-1){blockers.push({x,d,r,top,bottom})}
return {T,sin,cos,pow,sqrt,abs,min,max,floor,PI,TAU,atan2,exp,round,hypot,v,rgb,clamp,mix,sm,dtmix,angle,span,rng,noise,fb,ridge,curve,road,alt,width,nearLake,inCave,height,floorY,isLake,lakeY,uniform,world,camera,renderer,sun,hemi,sunDir,uni,add,group,mesh,std,flat,geometry,surface,materialShader,canvasTexture,radial,dot,haze,glow,block,blockers};
})();
