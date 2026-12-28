'use strict';
// Fine snow cells replace individual pairs of triangles of the level.
// Nothing is overdrawn: retiring a cell restores those two indices in place.
(()=>{
const I=Ice,{T,world,sm,clamp,round,abs,sin,cos,min,max,floor,noise,mesh,exp}=I;
const {chunks,material}=I.pressSurface;
const N=26,A=N+1,L=N+3,C=A*A,H=N*N*6,M=194,DX=114/165,DZ=.6;
const geo=new T.BufferGeometry();
const attr=(n,size)=>{
 let b=new T.BufferAttribute(new Float32Array(M*C*size),size).setUsage(T.DynamicDrawUsage);
 geo.setAttribute(n,b);return b
};
const p=attr('position',3),n=attr('normal',3),ink=attr('imprint',4),pad=attr('padSense',4);
const index=new T.BufferAttribute(new Uint32Array(M*H),1).setUsage(T.DynamicDrawUsage);
geo.setIndex(index);geo.setDrawRange(0,0);
const fine=mesh(geo,material,world,false);
fine.frustumCulled=false;fine.name='Tracked snow';
const elements=new Uint32Array(H);
for(let j=0,u=0;j<N;j++)for(let i=0;i<N;i++){
 const a=i+j*A;
 elements.set([a,a+1,a+A,a+A,a+1,a+A+1],u);u+=6
}
let x0=1000,d0=1000,dirty=true,token=0,active=new Map();
const visits=[],route=[],pool=Array.from({length:M},(_,i)=>M-i-1);
const storage=new Float32Array(L*L),guide=new Float32Array(L*L);
function press(x,d,rot,kind,size,old=false){
 if(!Number.isFinite(x+d+rot)||abs(x)>=56.29)return;
 const b=kind==='boot',t=kind==='mammoth';
 const span=(t?.59*size:b?.19:.119)+.111;
 const q={x,d,s:sin(rot),c:cos(rot),kind,size,span,old,lead:t&&!old&&I.headwind?.forward(),token:++token};
 if(old)route.push(q);
 else {
   const prev=visits[visits.length-1];
   if(prev&&prev.kind===kind&&abs(prev.x-x)+abs(prev.d-d)<.083)return;
   visits.push(q);if(visits.length>186)visits.shift()
 }
 dirty=true
}
for(let [x,d,rot] of I.approach)press(x,d,rot,'mammoth',.344,true);
const ellipse=(x,y,a,b)=>(Math.sqrt((x/a)**2+(y/b)**2)-1)*min(a,b);
function stamp(o,x,d){
 const rx=x-o.x,rd=d-o.d;
 if(abs(rx)>o.span||abs(rd)>o.span)return 0;
 const u=rx*o.c+rd*o.s,w=rx*o.s-rd*o.c,s=abs(u);
 let dist,depth,wall,lip,pad=0;
 if(o.kind==='mammoth'){
   // Broad round cushion and short nail scallops at the front.
   const a=o.size*.393,b=o.size*.432;
   dist=ellipse(u,w,a,b);
   if(w>0)dist=min(dist,ellipse(u,w-b*.922,.23*a,.163*b),ellipse(s-a*.516,w-b*.784,.202*a,.201*b));
   depth=(o.old?.043:.039)*min(1.34,o.size/.377);wall=.066;lip=.049;
   pad=sm(0,.088,-dist)*.0056
 }else if(o.kind==='boot'){
   dist=min(ellipse(u,w-.061,.079,.105),ellipse(u,w+.083,.064,.082),ellipse(u,w+.011,.056,.091));
   depth=.033;wall=.041;lip=.035;
   pad=.004*sm(.025,.033,-w)*sm(.073,.035,-w)
 }else if(o.kind==='deer'){
   dist=min(ellipse(s-.031+.065*w,w-.011,.024,.077),ellipse(s-.036,w+.085,.014,.016));
   depth=.032;wall=.016;lip=.023
 }else{
   dist=min(ellipse(s-.021,w-.057,.016,.023),ellipse(s-.053,w-.028,.016,.022),ellipse(u,w+.028,.045,.029));
   depth=.025;wall=.014;lip=.018
 }
 const grit=noise(x*31,d*31)-.5,crumb=noise(x*62,d*62);
 dist+=grit*wall*.314;
 const dish=1.-sm(-wall,.41*wall,dist);
 const bank=sm(-.17*wall,lip*.33,dist)*sm(lip*1.34,lip*.33,dist);
 return -dish*(depth-pad+grit*.006)+bank*depth*(.114+.355*crumb+grit*.28)
}
const mark=(attr,a,b)=>{attr.addUpdateRange(a,b);attr.needsUpdate=true};
function original(c,restore){
 const {base,i,j}=c,idx=base.index,u=(i+j*165)*6,a=i+j*166;
 if(restore)idx.array.set([a,a+1,a+166,a+166,a+1,a+167],u);
 else idx.array.fill(a,u,u+6);
 mark(idx,u,6)
}
function rebuild(c){
 const {base,slot,i,j,mask,list}=c;
 const P=base.attributes.position,B=base.attributes.normal;
 const a=i+j*166;
 const X=P.getX(a),D=-P.getZ(a);
 const sx=P.getX(a+1)-X,sd=-P.getZ(a+166)-D;
 for(let z=-1,h=0;z<=N+1;z++)for(let x=-1;x<=N+1;x++,h++){
   let lowest=0,crest=0,glow=0;
   for(const o of list){
     const y=stamp(o,X+sx*x/N,D+sd*z/N);
     if(o.old)glow=max(glow,sm(.0005,.016,-y));
     else if(o.lead)glow=min(glow,-sm(.002,.028,-y));
     lowest=min(y,lowest);crest=max(y,crest)
   }
   storage[h]=lowest+crest*sm(-.013,-.0001,lowest);guide[h]=glow
 }
 const off=slot*C;
 for(let z=0,k=off;z<=N;z++)for(let x=0;x<=N;x++,k++){
   let l=x,r=z;
   // Collapse a fine outer border to its original endpoints. Neighbouring
   // fine cells keep their whole edge; the exposed edges have no T-junctions.
   if((x===0&&!(mask&1))||(x===N&&!(mask&2)))r=z<=N/2?0:N;
   if((z===0&&!(mask&4))||(z===N&&!(mask&8)))l=x<=N/2?0:N;
   const t=(r+1)*L+l+1;
   const u=l/N,v=r/N,b=l+r<=N?a:a+167;
   const rx=b===a?u:1-u,rz=b===a?v:1-v;
   const h=b===a?a+1:a+166,f=b===a?a+166:a+1;
   const height=P.getY(b)*(1-rx-rz)+rx*P.getY(h)+rz*P.getY(f);
   p.setXYZ(k,X+sx*u,height,-D-sd*v);
   n.setXYZ(k,
    B.getX(b)*(1-rx-rz)+rx*B.getX(h)+rz*B.getX(f),
    B.getY(b)*(1-rx-rz)+rx*B.getY(h)+rz*B.getY(f),
    B.getZ(b)*(1-rx-rz)+rx*B.getZ(h)+rz*B.getZ(f));
   // Preserve a local footprint frame for small paired hooves and toes,
   // whose individual pads can be narrower than a snow triangle.
   let aFoot=0,xFoot=0,zFoot=0,dist=.045;
   for(let o of list){
     if(o.kind!=='wolf'&&o.kind!=='deer')continue;
     const rx=X+sx*u-o.x,rd=D+sd*v-o.d;
     let h=rx*rx+rd*rd;
     if(h<dist){dist=h;xFoot=rx*o.c+rd*o.s;zFoot=rx*o.s-rd*o.c;aFoot=o.kind==='wolf'?1:-1}
   }
   pad.setXYZW(k,xFoot,zFoot,aFoot,Math.sqrt(dist));
   ink.setXYZW(k,storage[t],guide[t],(storage[t-1]-storage[t+1])*.5*N/sx,(storage[t+L]-storage[t-L])*.5*N/sd)
 }
 mark(p,off*3,C*3);mark(n,off*3,C*3);mark(ink,off*4,C*4);mark(pad,off*4,C*4)
}
function tread(x,d){
 if(!dirty&&abs(x-x0)+abs(d-d0)<.481)return;
 x0=x;d0=d;dirty=false;
 const cells=new Map(),stamps=[];
 for(let a of [route,visits])for(let o of a){
   let h=(o.x-x)**2+(o.d-d)**2;
   if(h>(8.32+o.span)**2)continue;
   o.h=h;stamps.push(o)
 }
 stamps.sort((a,b)=>a.h-b.h);
 for(let o of stamps){
   const x1=floor((o.x+57-o.span)/DX),x2=floor((o.x+57+o.span)/DX),d1=floor((o.d-o.span)/DZ),d2=floor((o.d+o.span)/DZ);
   if(cells.size+(x2-x1+1)*(d2-d1+1)>M)break;
   for(let i=x1;i<=x2;i++)for(let j=d1;j<=d2;j++){
     let k=j*165+i,cell=cells.get(k);
     if(!cell){
       const row=floor(j/90),base=chunks[row+1].geometry;
       cell={i,j:j-row*90,base,list:[],tag:0};cells.set(k,cell)
     }
     cell.list.push(o);cell.tag+=o.token
   }
 }
 for(let [k,c] of active)if(!cells.has(k)){
   original(c,true);
   pool.push(c.slot);index.array.fill(0,c.slot*H,c.slot*H+H);mark(index,c.slot*H,H)
 }
 let last=-1;
 for(let [k,c] of cells){
   const prev=active.get(k);
   c.mask=+cells.has(k-1)+2*cells.has(k+1)+4*cells.has(k-165)+8*cells.has(k+165);
   if(!prev){
     c.slot=pool.pop();original(c,false);
     const v=c.slot*C,m=c.slot*H;
     for(let i=0;i<H;i++)index.array[m+i]=elements[i]+v;
     mark(index,m,H)
   }else c.slot=prev.slot;
   last=max(last,c.slot);
   if(!prev||prev.tag!==c.tag||prev.mask!==c.mask||prev.list.length!==c.list.length)rebuild(c)
 }
 active=cells;geo.setDrawRange(0,(last+1)*H);fine.visible=last>=0
}
// Match the marks to the world-space contact of each ankle, not the animal's centre.
const padPoint=I.v();
let steps=new WeakMap();
I.pads=(o,size)=>{
 for(const p of o.model.pads){
    const cycle=o.phase/I.TAU-p.delay(o.run),prev=steps.get(p);
    steps.set(p,cycle);
    if(prev===undefined||floor(cycle)<=floor(prev)||cycle-prev>.57||o.leap>.01||o.move<.07)continue;
    p.joint.localToWorld(padPoint.set(0,-p.below,0));
    const {x,z}=padPoint;
    if(abs(padPoint.y-I.floorY(x,-z))<.098)I.foot(x,-z,o.yaw,true,size>.25||I.dist(o)<7,size)
 }
};
I.press=press;I.tread=tread;I.clearPressed=()=>{steps=new WeakMap();visits.length=0;dirty=true};
I.pressSurface.query=()=>({fine,active,route,visits,pool,N,stamp});
})();
