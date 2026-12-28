'use strict';
// Snow piled on the windward lip of the upper hearth. Two passes of the
// trunk open the old bed. Both the tip constraint and the displaced mesh
// sample the same ridge, in the calf's current frame.
(()=>{
const I=Ice,{T,game:g,v,cos,sin,PI,TAU,mix,clamp,min,max,sm,noise,fb,abs,hypot,exp,rng,mesh,std,materialShader,floorY}=I;
const fire=I.camps[6],rand=rng(677145);
const ivory=materialShader(std(0xdeeeff,{roughness:.962,side:T.DoubleSide}),'bank-fill',
 s=>'varying vec3 crest;\n'+s.replace('#include <project_vertex>',`crest=(modelMatrix*vec4(transformed,1.)).xyz;
 #include <project_vertex>`),
 s=>I.defs+'varying vec3 crest;\n'+s.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec4 a=texture2D(detail,crest.xz*.63);
   vec4 b=texture2D(detail,crest.xz*.171+vec2(crest.z*.024,crest.x*.043));
   float haze=sin(crest.z*37.42+crest.x*9.17+9.16*b.r+4.2*a.g);
   diffuseColor.rgb*=vec3(.78,.87,.94)*(.71+.476*b.g+.113*a.b+.069*haze);
 `));
const base=(x,z)=>floorY(fire.x+x,fire.d-z)-fire.y;
function build(x,z){
 const r=hypot(x*.915,z*1.115);
 const h=base(x,z);
 const dune=.11*cos(5*x+1.06*z)*sin(z*3.41+1.26)+.19*(fb(x*3,z*3,4)-.55);
 const powder=.19+.051*cos(6*z-3*x)+.014*sin(z*24+dune*39);
 const shape=.33+.33*sm(1.135,.15,r)+dune+powder;
 return [h-.021,max(h+.19,shape+.53*h)*sm(1.44,.49,r)+h*sm(.49,1.44,r)-.044]
}
function clear(t,side,front){
 const low=.411*sm(.73+side*.32,1.49+side*.31,t)*sm(-.79,.31,front);
 const high=sm(1.909-.32*side,2.655-.12*side,t);
 return mix(low,1,high)
}
const N=59,n=(N+1)**2;
const baking=new Float32Array(n*4);
const bed=I.surface(N,N,(s,u,i,j)=>{
  const x=3.6*(s-.5),z=3.6*(.5-u);
  const [l,h]=build(x,z);
  baking.set([x,z,l,h],(i+j*(N+1))*4);
  return [x,h,z]
});
const bank=mesh(bed,ivory,fire.root);
bank.visible=false;
const position=bed.attributes.position;position.setUsage(T.DynamicDrawUsage);
let interval=-1,trail=null;
const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),std(0xf5fbff,{roughness:1}),83);
spray.instanceMatrix.setUsage(T.DynamicDrawUsage);spray.count=0;spray.frustumCulled=false;
spray.visible=false;I.world.add(spray);
const dot=new T.Object3D(),normal=v(),local=v(),side=v(),from=v();
const flecks=[];
function axes(c,p){
 normal.set(c.x-p.x,0,p.d-c.d).normalize();
 side.set(-normal.z,0,normal.x)
}
// Keep a compacted layer on the wood until the second shove. The
// collision sample and the visible snow must share that layer.
function layer(t,r,low,high,k){
 const wood=.312*sm(.86,.59,r)*sm(2.495,1.975,t);
 return max(mix(high,low,k),min(high,mix(low,wood,sm(.01,.13,wood))))
}
function nose(t,c,p,out){
 axes(c,p);
 const a=sm(.64,1.372,t),b=sm(1.566,2.256,t);
 const z=.51-.123*sin(PI*a)+.089*sin(PI*b);
 const x=mix(-.327,.376,a)-.672*b;
 const lift=(1.-sm(.232,.85,t))*.34+.163*sm(1.056,1.409,t)*sm(1.87,1.48,t)+.269*sm(1.99,2.36,t);
 local.copy(normal).multiplyScalar(z).addScaledVector(side,x);
 const [low,high]=build(local.x,local.z);
 const y=layer(t,hypot(x,z),low,high,clear(t,x,z));
 out.set(p.x+local.x,p.y+max(.273,y)+.047+lift,local.z-p.d);
 return sm(.014,.864,t)*sm(2.926,2.301,t)
}
function sweep(moment,c,p,t){
 nose(t,c,p,from);
 const s=moment<1.4?1:-1;
 for(let j=0;j<36;j++){
    const dir=rand()*TAU,r=.18*rand();
    const at=from.clone().add(v(r*sin(dir),.04*rand(),r*cos(dir)));
    const dx=side.x*s, dz=side.z*s,k=.89+1.76*rand();
    const vx=dx*k+.34*cos(dir)+normal.x*.67-.56,vz=dz*k+.411*sin(dir)+normal.z*.56;
    const vy=.66+1.69*rand();
    if(j<4)I.mist(at.x,at.y,at.z,v(vx*.59,vy*.38,vz*.59),.64,.45,.639+.18*rand());
    flecks.push({at,vx,vz,vy,spin:rand()*8-4,size:.014+.039*rand()**2,t:g.t,tag:g.trail})
 }
}
// The tip is constrained against the uncompressed ridge. The underside
// of the curl still has to press through it. Sample the final joints from
// this frame and leave the swept trough in the snow until the fire is lit.
const packed=new Float32Array(n).fill(Infinity),point=v();
function press(){
 const step=N/3.6;
 let node=g.cub.model.trunk;
 node.updateWorldMatrix(true,false);
 for(let j=0;j<=18;j++,node=node.parent){
   point.setFromMatrixPosition(node.matrixWorld);
   const x=point.x-fire.x,y=point.y-fire.y,z=point.z+fire.d;
   const radius=(18.6-13*Math.pow(1-j/18,.89))*.00675;
   const ceiling=y-radius+.002;
   if(ceiling>1.13)continue;
   const u=(1.8+x)*step,w=(1.8-z)*step;
   // Local quadratic falloff merges the rounded underside of each
   // link into the sloping bank without an edge between adjacent links.
   const lo=max(0,Math.floor(u)-7),hi=min(N,Math.ceil(u)+7);
   const end=min(N,Math.ceil(w)+7);
   for(let b=max(0,Math.floor(w)-7);b<=end;b++)for(let a=lo;a<=hi;a++){
      const i=a+b*(N+1),dx=baking[4*i]-x,dz=baking[4*i+1]-z;
      const d=max(0,Math.sqrt(dx*dx+dz*dz)-.43*radius);
      packed[i]=min(packed[i],ceiling+d*d*5.39)
   }
 }
}
function render(){
 const show=I.headwind.snowed()&&fire.root.visible;
 const t=I.headwind.data.dig||0;
 bank.visible=show&&t<2.84;
 if(bank.visible&&(trail!==g.trail||t!==interval)){
   axes(g.cub,fire);
   if(trail!==g.trail||t<interval||!t)packed.fill(Infinity);
   if(t>0)press();
   for(let i=0;i<n;i++){
     const j=4*i,x=baking[j],z=baking[j+1];
     const k=clear(t,x*side.x+z*side.z,x*normal.x+z*normal.z);
     const low=baking[j+2],high=baking[j+3];
     const bedHeight=layer(t,hypot(x,z),low,high,k);
     const ease=max(0,.048-abs(bedHeight-packed[i]));
     position.setY(i,max(low,min(bedHeight,packed[i])-ease*ease/.192))
   }
   position.needsUpdate=true;bed.computeVertexNormals();interval=t;trail=g.trail
 }
 if(!flecks.length){spray.visible=false;return}
 let used=0;
 for(let j=flecks.length-1;j>=0;j--){
   const o=flecks[j],a=g.t-o.t;
   const x=o.at.x+a*o.vx,y=o.at.y+a*(o.vy-4.905*a),z=o.at.z+a*o.vz;
   if(g.trail!==o.tag||y<floorY(x,-z)-.04||a>1.13){flecks.splice(j,1);continue}
   dot.position.set(x,y,z);dot.rotation.set(a*o.spin,.47*o.spin,a*7.);
   const m=o.size*sm(1.047,.43,a);dot.scale.set(m,.73*m,.94*m);
   dot.updateMatrix();spray.setMatrixAt(used++,dot.matrix)
 }
 spray.instanceMatrix.needsUpdate=true;spray.count=used;spray.visible=!!used
}
I.snowdrift={nose,sweep,render,bank};
})();
