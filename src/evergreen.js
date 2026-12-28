'use strict';
(()=>{
const I=Ice,{T,v,rgb,rng,clamp,mix,sin,cos,pow,abs,min,PI,TAU}=I;

// The needle sprays share a single tree-local atlas. Each little twig is drawn
// from its own rachis outwards. The left margin is white for wood and snow.
function needles(){
 const tex=I.canvasTexture(512,ctx=>{
  const r=rng(43158);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,112,512);
  ctx.lineCap='round';
  function line(x,y,x1,y1,w,col){
   ctx.lineWidth=w;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke()
  }
  for(let j=0;j<3;j++){
   ctx.save();ctx.translate(128+208*j+104,502);
   ctx.beginPath();ctx.rect(-95,-498,190,498);ctx.clip();
   const turn=14*(r()-.5);
   function shoot(x,y,dx,dy,pale){
    let m=Math.hypot(dx,dy),u=dx/m,w=dy/m;
    line(x,y,x+dx,y+dy,3.2,'#b29d86');
    for(let i=0;i<m*.51;i++){
     let t=i/(m*.51),a=x+dx*t,b=y+dy*t;
     let l=(16+17*r())*(1-.34*t),s=i%2?1:-1;
     let d=l*(.53+r()*.37),e=l*s*(.27+r()*.62);
     let shade=102+84*r()+34*t+29*pale;
     line(a,b,a+d*u-w*e,b+d*w+u*e,1.7+2.2*r(),
       'rgb('+shade+','+(shade+11)+','+(shade+6)+')')
    }
   }
   line(0,0,turn,-465,5,'#947964');
   for(let i=0;i<19;i++){
    const t=i/19,s=i%2?1:-1,k=(.64+r()*.37)*(1-.79*t*t);
    shoot(turn*t,-450*t,s*(58+19*r())*k,-min(463-450*t,(47+53*r())*k),r())
   }
   shoot(.62*turn,-315,.38*turn,-146,1);
   ctx.restore()
  }
  // A matching composite spray for the smaller *volumetric* branch tips.
  // The snow boundary and trailing shoots break up at different scales.
  const original=ctx,layer=document.createElement('canvas');
  layer.width=256;layer.height=512;ctx=layer.getContext('2d');
  ctx.translate(128,0);
  ctx.beginPath();ctx.rect(-126,0,252,512);ctx.clip();
  ctx.fillStyle='#294847';ctx.beginPath();ctx.moveTo(-96,0);
  ctx.lineTo(-105,235);ctx.lineTo(0,394);ctx.lineTo(105,235);ctx.lineTo(96,0);ctx.fill();
  for(let i=0;i<22;i++){
   const j=i%2?-1:1,t=i/22;
   const x=(14+68*(1-t))*j,y=45+240*t;
   ctx.save();ctx.translate(x,y);ctx.rotate(.12*j+.19*(r()-.5));
   ctx.scale(1,-1);ctx.globalAlpha=.86;
   ctx.drawImage(original.canvas,128+(i%3)*208,0,208,512,-52,-218,104,239);
   ctx.restore()
  }
  for(let j=0;j<15;j++){
   const x=(j/14-.5)*241,y=188+76*r();
   ctx.save();ctx.translate(x,y);ctx.rotate(-.0015*x);
   ctx.scale(1,-1);
   ctx.drawImage(original.canvas,128+(j%3)*208,0,208,512,-47,-238,94,257);
   ctx.restore()
  }
  ctx.save();ctx.globalCompositeOperation='source-atop';
  const shade=ctx.createLinearGradient(0,256,0,512);
  shade.addColorStop(0,'rgba(18,46,43,.94)');
  shade.addColorStop(1,'rgba(58,97,90,.83)');
  ctx.fillStyle=shade;ctx.fillRect(-128,0,256,512);ctx.restore();
  function drift(x,y,w,h,angle){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   const gleam=ctx.createLinearGradient(0,-h,0,h);
   gleam.addColorStop(0,'#89a3bc');gleam.addColorStop(.56,'#eef6ff');
   gleam.addColorStop(.90,'#b0c9e8');gleam.addColorStop(1,'#738caa');
   ctx.fillStyle=gleam;ctx.beginPath();ctx.ellipse(0,0,w,h,0,0,TAU);ctx.fill();ctx.restore()
  }
  for(let j=0;j<12;j++){
   const s=j%2?1:-1,c=j/12;
   drift((63-32*c)*s,63+c*201,31+16*r(),104+40*r(),-s*(.12+.21*r()))
  }
  drift(0,141,61,233,.02);
  original.drawImage(layer,768,0)
 },1024);
 tex.name='Balsam • needle clusters';tex.anisotropy=2;return tex
}
const mat=I.std(0xffffff,{map:needles(),alphaTest:.27,vertexColors:true,side:T.DoubleSide,roughness:.93});
I.firMaterial=I.materialShader(mat,'fir-snow-1',s=>`
 uniform float clock,wind;
 varying vec3 wp,firP;
 `+s.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 mat4 root=modelMatrix;
 #ifdef USE_INSTANCING
  root=modelMatrix*instanceMatrix;
 #endif
 vec3 base=root[3].xyz;
 float h=max(0.,position.y), r=length(position.xz), height=length(root[1].xyz);
 float phase=clock*1.64+base.x*.148+base.z*.087;
 float wave=sin(phase)+.49*sin(2.17*phase-2.8*h);
 vec3 breeze=vec3(-.92,0.,.39);
 vec3 bend=vec3(dot(normalize(root[0].xyz),breeze),0.,dot(normalize(root[2].xyz),breeze));
 float flutter=sin(phase*2.46+position.x*27.+position.z*31.+19.*h);
 transformed+=bend*(.016+.009*wave)*wind*h*h;
 transformed.y+=wind*r*r*(.11*flutter+.051*wave);
 firP=position*height;
 wp=(root*vec4(transformed,1.)).xyz;
 `),s=>I.defs+`
 varying vec3 wp,firP;
 `+s.replace('#include <alphatest_fragment>',`
 // Bound the needle tips even when an edge-on triangle samples a coarse mip.
 if(vMapUv.x>.12 && vMapUv.x<.74){
  float tip=abs(fract((vMapUv.x-.125)*(1024./208.))-.5)*2.;
  float stalk=1.-smoothstep(.0,.21,vMapUv.y);
  diffuseColor.a*=1.-smoothstep(.89,.97,tip+.72*vMapUv.y*vMapUv.y+.78*stalk);
 }
 #include <alphatest_fragment>
 clipForView(wp);
 vec2 grain=vec2(firP.x+firP.z*.59,firP.y-.53*firP.z);
 vec4 fine=texture2D(detail,grain*.61);
 vec4 bark=texture2D(detail,grain*vec2(.98,.138)+.031*fine.r);
 float snow=1.-step(.05,vMapUv.x);
 float wood=step(.05,vMapUv.x)*(1.-step(.12,vMapUv.x));
 float fleck=.71+.38*fine.r+.21*fine.b;
 diffuseColor.rgb*=mix(mix(fleck,.45+.86*bark.g+.31*bark.b,wood),.81+.21*fine.r+.27*fine.g+.104*fine.b,snow);
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 normal=normalize(normal+mat3(viewMatrix)*(fine.rbg-vec3(.51,.22,.46))*.24*snow);
 `));

const heart=rgb(0x423337),bark=rgb(0x795442),wood=rgb(0x654337);
const pine=rgb(0x244043),spruce=rgb(0x3e6660),bud=rgb(0x7d9a84),hoar=rgb(0x9eb8b2);
const frost=rgb(0xf2f7ff),rim=rgb(0xcbdff5),under=rgb(0x7693b1);
const up=v(0,1,0),xAxis=v(1,0,0);
const axis=a=>v(cos(a),0,sin(a));
const side=a=>v(-sin(a),0,cos(a));

// Branches, snow and needle sprays share an indexed mesh and one draw call.
// Vertex colours bake the skylight lost to neighbouring branches.
class Boughs{
 constructor(){this.p=[];this.c=[];this.uv=[];this.i=[];this.parts=[];this.limbRank=[];this.rank=.5}
 // The root height and direction identify the same spray at both resolutions.
 part(key,rows,stride){this.parts.push({key,rows,stride,at:this.p.length/3})}
 point(p,col,k=1,u=.023,w=.5){
  const j=this.p.length/3;this.p.push(p.x,p.y,p.z);this.limbRank.push(Math.round(this.rank*255));
  this.c.push(Math.round(clamp(col.r*k)*255),Math.round(clamp(col.g*k)*255),Math.round(clamp(col.b*k)*255));
  this.uv.push(Math.round(65535*u),Math.round(65535*w));return j
 }
 tri(a,b,c){this.i.push(a,b,c)}
 quad(a,b,c,d){this.i.push(a,b,c,c,d,a)}
 // Close each snow mass at both ends. The axis runs from the trunk out
 // along the curved limb. Rounded shoulders overhang its dark underside.
 loft(path,a,start,end,width,height,n,m,ao,phase,crown=false){
  const root=path(start);
  this.part('snow:'+a+':'+root.y,n,m);
  const transverse=crown?xAxis:side(a),along=axis(a);
  let last=this.point(root,rim,ao);
  for(let j=0;j<n;j++){
   const t=.5-.5*cos(PI*(j+1)/(n+1)),p=path(mix(start,end,t));
   const taper=pow(sin(PI*t),.50)*(.96+.15*sin(1.44*PI*t+.3));
   const w=width*taper*(1+.13*sin(14*t+phase)),h=height*taper*(1+.19*cos(13*t+phase));
   let row=this.p.length/3;
   for(let k=0;k<m;k++){
    const q=TAU*k/m+PI/2,z=cos(q),y=sin(q);
    const shoulder=z*w*(1+.17*taper*sin(19*t+phase+2*z)-.08*y);
    const dy=h*(y>0?pow(y,.72):.61*y)-.22*h*z*z;
    const b=p.clone().addScaledVector(transverse,shoulder);
    b[crown?'z':'y']+=dy+.15*h*taper*sin(15*t+phase+z*2);
    if(!crown)b.addScaledVector(along,dy*.26);
    const c=y>.1?frost:y<-.55?under:rim;
    const k0=mix(ao,1,t*.85)*(.95+.06*y);
    this.point(b,c,k0)
   }
   for(let k=0;k<m;k++){
    const l=(k+1)%m;
    if(j)this.quad(last+k,row+k,row+l,last+l);
    else this.tri(last,row+k,row+l)
   }
   last=row
  }
  const tip=this.point(path(end),rim,.95);
  for(let k=0;k<m;k++)this.tri(last+k,tip,last+(k+1)%m)
 }
 stem(p,q,r,s,n,c=wood){
  this.part('stem',n,2);
  const d=q.clone().sub(p).normalize(),u=v().crossVectors(d,abs(d.y)>.9?xAxis:up).normalize(),w=v().crossVectors(d,u);
  const k=this.p.length/3;
  for(let i=0;i<n;i++){
   const a=TAU*i/n,o=u.clone().multiplyScalar(cos(a)).addScaledVector(w,sin(a));
   this.point(p.clone().addScaledVector(o,r),c,.62,.08);
   this.point(q.clone().addScaledVector(o,s),c,.93,.08);
   let j=k+i*2,l=k+(i+1)%n*2;this.quad(j,l,l+1,j+1)
  }
 }
 // A folded spray bends and twists around its central woody shoot. Its side
 // edges curl below the shoot, opening a fan rather than facing the camera.
 spray(p,a,len,fall,w,tilt,phase,slices,k,ice){
  this.part('spray:'+a+':'+p.y,slices+1,3);
  const dir=axis(a),right=side(a),row=this.p.length/3;
  const variant=Math.floor(phase*3);
  for(let i=0;i<=slices;i++){
   const t=i/slices,mid=p.clone().addScaledVector(dir,t*len);
   mid.y+=t*fall-(len+.36*abs(fall))*.12*sin(t*PI);
   for(let j=-1;j<=1;j++){
    const s=mid.clone().addScaledVector(right,w*j);
    s.y+=w*(j*(tilt+.32*t)-.34*abs(j));
    let c=i===slices?(ice?hoar:bud):i===0?pine:spruce;
    this.point(s,c,k*(.9+.16*t+.07*j),.125+(variant+.5+.461*j)*.203125,.005+.99*t)
   }
   if(i)for(let j=0;j<2;j++){
    let s=row+i*3+j;this.quad(s-3,s-2,s+1,s)
   }
  }
 }
 mesh(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Uint8BufferAttribute(this.c,3,true));
  g.setAttribute('uv',new T.Uint16BufferAttribute(this.uv,2,true));
  g.setAttribute('lodLimb',new T.Uint8BufferAttribute(this.limbRank,1,true));
  g.userData.lodParts=this.parts;
  g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g
 }
}

// Higher detail levels add side shoots and subdivisions. No draw on the
// detail random stream can change a trunk, whorl, limb angle or tip.
I.fir=function fir(seed,level=0){
 const r=rng(seed),b=new Boughs(),tw=.0115+.005*r(),width=.164+.056*r();
 const load=.44+.51*r(),lean=axis(r()*TAU).multiplyScalar(.011+.024*r());
 const sway=side(r()*TAU).multiplyScalar(.008),skirt=.162+.07*r();
 function bole(h){
  const p=lean.clone().multiplyScalar(h*h).addScaledVector(sway,sin(5*h));
  p.y=h;return p
 }
 const steps=[10,6,2,1][level],sides=[11,7,4,3][level];
 for(let j=0;j<=steps;j++){
  const t=j/steps,h=j?pow(t,1.33):-.106,p=bole(h);
  const radius=tw*(1.18-1.09*h)*(.99+.15*(j===0));
  for(let i=0;i<sides;i++){
   const a=i*TAU/sides,z=.94+.095*cos(3*a)+.056*sin(9*a+2*t);
   b.point(p.clone().addScaledVector(axis(a),z*radius),j%3===0?wood:bark,
    (.66+.2*cos(32*a)+.07*cos(17*a+t*7))*(.7+.31*t),.08);
   if(j){const l=j*sides+i,k=j*sides+(i+1)%sides;b.quad(l-sides,l,k,k-sides)}
  }
 }
 // A matching order across levels keeps each branch and its snow together.
 const layerRank=rng(seed*19+7);
 const layers=15;
 for(let i=0;i<layers;i++){
  const f=i/(layers-1),hh=mix(skirt,.964,1-pow(1-f,1.15)),n=i<5?6:i<12?5:4;
  const angle=i*2.4+r()*.81;
  for(let j=0;j<n;j++){
   b.rank=layerRank();
   const a=angle+TAU*(j+.36*r())/n,h=hh+(r()-.5)*.048*(1-.61*f);
   const L=width*(.082+.918*pow(1-f,.91))*(.74+.36*r());
   const drop=min(h*.72,L*(.48+.27*r()+.48*f)+.013*f);
   const bend=(r()-.5)*L*.32,curl=L*(.04+.085*r());
   const cover=clamp(.42*load+.64*r()+.34*f-.17*(i<2));
   const snow=cover>.24,ao=.36+.14*cover+.21*f;
   const p=bole(h),dir=axis(a),right=side(a);
   const uRand=rng((seed*1097+i*379+j+1)*179);
   const path=u=>{
    const q=p.clone().addScaledVector(dir,u*L).addScaledVector(right,bend*u*u);
    q.y+=-drop*u-.085*L*sin(PI*u)+curl*pow(u,6);
    return q
   };
   const w=(L*.22+.006)*(1-.36*f),th=(L*.107+.008)*(1-.28*f)*(.75+.5*cover);
   const end=.68+.26*cover;
   const pillow=u=>{const s=path(u);s.y+=.42*th;return s};
   if(level>=2){
    const far=level===3;
    if(far&&Math.floor((j+1)*4/n)===Math.floor(j*4/n))continue;
    const z=w*(far?2.65:1.59),mask=snow?frost:hoar,shade=snow?.96:.4;
    const snowLine=(cover-.69)*.21+.021*sin(8*a);
    const pt=(p,t,y,k)=>b.point(p,mask,k*shade,.875+.118*t,.004+.88*y+snowLine*y*(1-y)*3.4);
    const base=path(far?-.093:-.016);base.y=i===layers-1?1:base.y+th*.78;
    const A=pt(base,0,1,ao+.04);
    const tip=path(far?1.20:1.10);tip.y-=th*(far?1.62:1.08);
    const E=pt(tip,0,.048,1);
    const wing=(s,u,reach,fall)=>{
     const p=path(u).addScaledVector(right,s*z*reach);
     p.y-=th*fall;return p
    };
    if(far){
     const C=pt(wing(1,.83,1,2.31),.97,.18,.81);
     const D=pt(wing(-1,.75,1,2.4),-.97,.19,.85);
     b.tri(A,C,E);b.tri(A,E,D)
    }else{
     const crown=pillow(.51);crown.y+=th;
     const B=pt(crown,0,.62,ao+.26);
     const F=pt(wing(0,.55,0,2.35),0,.32,.46);
     for(let s of [-1,1]){
      const C=pt(wing(s,.39,.69,1.18),s*.88,.61,.74);
      const D=pt(wing(s,.75,1,1.64),s*.91,.34,.86);
      const G=pt(wing(s,.91,.67,2.36),s*.89,.016,1);
      if(s>0){b.tri(A,C,B);b.tri(C,D,B);b.tri(D,E,B);b.tri(D,G,E);b.tri(F,G,C)}
      else{b.tri(A,B,C);b.tri(C,B,D);b.tri(D,B,E);b.tri(D,E,G);b.tri(F,C,G)}
     }
    }
    continue
   }
   if(!level){
    const elbow=path(.46);
    b.stem(p,elbow,.002+.014*L,.001+.009*L,4,heart);
    b.stem(elbow,path(.79),.001+.009*L,.0006,3)
   }
   const phase=TAU*uRand();
   if(snow)b.loft(pillow,a,.015,end,w,th,level?3:7,6,ao,phase);
   for(let sign of [-1,1]){
    const count=5;
    for(let m=0;m<count;m++){
     if(level&&m%2)continue;
     const shoot=rng(seed*923071+i*317+j*859+m*11797+423*sign);
     const t=.085+.77*(m+.38*shoot())/count;
     const angle=a+sign*(.69+.5*shoot()-.29*t);
     const here=path(t),scale=(L+.028)*(1-.59*t);
     const len=scale*(.34+.18*shoot());
     const fall=-len*(.69+.66*shoot())*(level?1.055:1);
     const spread=scale*(level?.361:.19);
     const tilt=.48*(shoot()-.5)+sign*.51;
     b.spray(here,angle,len,fall,spread,tilt,shoot(),level?1:2,.68+.47*t+.19*shoot(),cover>.63);
     if(!level){
      const middle=here.clone().addScaledVector(axis(angle),len*.5);
      middle.y+=fall*.5-(len+.36*abs(fall))*.12;
      const fork=angle+sign*(.4+shoot()*.65);
      b.spray(middle,fork,len*.46,fall*.63,spread*.54,-tilt,shoot(),1,.86+.38*shoot(),shoot()>.68);
      if(snow&&m===2&&shoot()<cover+.24){
       const tip=axis(angle);
       b.loft(u=>{
        const v=here.clone().addScaledVector(tip,u*len);
        v.y+=fall*u*.81+.35*th;return v
       },angle,.08,.82,spread*.82,th*.78,3,5,ao+.23,phase+m)
      }
     }
    }
   }
   for(let s of [-1,1]){
    const tip=path(.59);
    b.spray(tip,a+s*.24,L*.52,(curl-drop*.46)*.98-.38*th,w*.73,s*.57,uRand(),level?1:2,1.17,true)
   }
  }
 }
 b.rank=.59;
 // The upright terminal leader fills the space between the last whorls.
 if(level<2){
  for(let j=0;j<6;j++){
   const a=j*2.4,p=bole(.93+.008*j);
   b.spray(p,a,.016-.0015*j,.014,.009,j%2?.4:-.4,r(),level?1:2,1.1,true)
  }
  b.loft(h=>bole(.938+.062*h),.52,0,1,.009,.01,4,5,.81,0,true)
 }
 if(!level){
  const m=rng(seed*197);
  for(let i=0;i<14;i++){
   const h=.05+m()*.23,start=bole(h),a=i*2.4+.56*m(),l=.018+.043*m();
   const q=start.clone().addScaledVector(axis(a),l);q.y-=l*(.13+.74*m());
   b.stem(start,q,.004,.0015,5);
   const t=q.clone().addScaledVector(axis(a+1.7*(m()-.5)),.005+.017*m());t.y+=.012*(m()-.68);
   b.stem(q,t,.0015,.00061,4)
  }
 }
 const g=b.mesh();g.name='Snow fir '+seed+' L'+level;return g
};
})();
