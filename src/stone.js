'use strict';
(()=>{
const I=Ice,{T,v,rgb,clamp,mix,sm,span,rng,noise,fb,ridge,road,alt,width,inCave,height,floorY,isLake,lakeY,world,uni,add,group,mesh,std,flat,geometry,surface,block,sin,cos,pow,sqrt,abs,min,max,floor,PI,TAU,atan2,exp,round,hypot,Batch,Solid}=I;
const rand=rng(730287);
// Erode the edges of a sheared block. End caps have their own row of vertices,
// so the top catches snow and the blue side stays translucent in grazing light.
function crag(seed,ice,n,m){
 const r=rng(seed+741),sx=r()*.32-.16,sz=r()*.41-.21;
 const ax=(r()-.5)*.76,az=(r()-.5)*.47,taper=.03+r()*.39;
 const sheer=.17+r()*.22,roll=r()*.64-.32,corner=.18+r()*.24;
 const g=surface(n,m,(u,w,i,j)=>{
   const a=u*TAU,s=sin(a),c=cos(a);
   let x=s,z=c,warp=noise(x*2+seed,z*2+w*.31);
   let radius=(.78+.26*warp+.125*noise(x*4-w,z*3-w)+.05*noise(x*11+w,z*13+w*.5));
   if(ice){
     let tw=a+roll+sin(a*2+seed)*.07;
     const px=sin(tw),pz=cos(tw),f=1/pow(pow(abs(px),9)+pow(abs(pz),9),1/9);
     x=px*f;z=pz*f;
     let u=clamp((j-1)/(m-3));
     radius*=(1-u*taper)*(.94+.13*noise(x*6.2+seed,z*4.7+w*.9));
     if(j===m-1)radius*=1-corner;
     const slope=.92+ax*x+az*z+sheer*(noise(x*1.7+seed,z*1.6)-.47);
     let y=mix(-.87,slope,u)+(j===m-2?-.083:j===m-1?.008:0);
     if(j===m){y=.935;radius=.0}
     if(!j){y=-.91;radius=0}
     x=x*radius+sx*y+.031*sin(5.*y);z=z*radius+sz*y-.036*sin(4.*y);
     return [x,y,z]
   }
   radius*=pow(max(.000001,1-pow(abs(2*w-1),2.22)),.42);
   if(j===m||!j)radius=0;
   z*=radius;x*=radius;
   const y=w*1.57-.57+radius*(warp-.47)*.29+x*.133+z*.089;
   return [x+sx*y,y,z+sz*y]
 });
 const normal=g.attributes.normal;
 for(let j=0;j<=m;j++){
   let a=(n+1)*j,b=a+n;
   const k=v().fromBufferAttribute(normal,a).add(v().fromBufferAttribute(normal,b)).normalize();
   normal.setXYZ(a,k.x,k.y,k.z);normal.setXYZ(b,k.x,k.y,k.z)
 }
 return g
}
// Shattered blocks from a glacial moraine. Intersect a common set of bedding
// and fracture planes with geodesic rays. The three resolutions share the
// same cut planes, rocky overhangs and deep vertical joints.
const corners=new WeakMap();
function boulder(seed,detail){
 const r=rng(seed*281+50796),planes=[];
 const ax=(r()-.5)*.56,az=(r()-.5)*.61,tilt=r()*.16+.05,shear=(r()-.5)*.31;
 planes.push(v(ax,1.,az),v(.03,-1.13,.04));
 const facets=5+floor(r()*4);
 for(let i=0;i<facets;i++){
  const t=(i+(r()-.5)*.56)*TAU/facets,s=sin(t),c=cos(t);
  planes.push(v(s,tilt*(r()-.4)*3.4,c).multiplyScalar(.97+.22*r()));
  if(r()>.07){
    const cut=.48+.74*r(),a=t+(r()-.5)*.51;
    planes.push(v(sin(a),cut,cos(a)).normalize().multiplyScalar(.77+.27*r()))
  }
 }
 const crystal=new T.IcosahedronGeometry(1,detail),p=crystal.attributes.position;
 const lambda=r()*1.84+.44,split=r()-.53,angle=r()*PI,sp=sin(angle),cp=cos(angle);
 const ox=r()*101,oz=r()*34;
 const vert=[],norm=[],smooth=new Map(),key=[],roots=detail===9?[]:null;
 let direction=v();
 for(let i=0;i<p.count;i++){
   direction.fromBufferAttribute(p,i);
   const code=round(direction.x*1000)+','+round(direction.y*1000)+','+round(direction.z*1000);
   let h=0;
   for(const n of planes)h=max(h,n.dot(direction));
   const {x,y,z}=direction.multiplyScalar(1/h);
   let u=sp*x+cp*z,w=cp*x-sp*z;
   let broad=fb(.93*u+.14*w+ox,.89*y-.37*w+oz,4)-.475;
   let detail=fb(x*3.6-z*1.77+oz,y*4.84+z*1.37+ox,4)-.47;
   let field=.187*broad+.121*detail;
   let cut=abs(u+.36*y+.031*w+.083*detail-split);
   let crack=sm(.089,.0,cut)*.092;
   field+=.045*sm(.014,.041,cut)-crack;
   let ledge=sin((y-.071*u+detail*.037)*lambda*18.);
   let scale=.943+field+.021*ledge;
   vert.push((x+shear*y)*scale,.058+y*(.958+field)+.079*broad-.054*crack,z*scale);
   key.push(code);if(!smooth.has(code)){smooth.set(code,v());if(roots)roots.push(i)}
 }
 const A=v(),B=v(),C=v();
 for(let i=0;i<p.count;i+=3){
   A.fromArray(vert,i*3);B.fromArray(vert,i*3+3).sub(A);C.fromArray(vert,i*3+6).sub(A);B.cross(C).normalize();
   for(let k=0;k<3;k++){smooth.get(key[i+k]).add(B);norm.push(B.x,B.y,B.z)}
 }
 for(let i=0;i<p.count;i++){
   A.fromArray(norm,i*3).lerp(smooth.get(key[i]).normalize(),.713).normalize();A.toArray(norm,i*3)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vert,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
 if(roots)corners.set(geo,new Uint16Array(roots));
 crystal.dispose();
 return geo
}
let rocks=[],columns=[],chips=[];
for(let i=0;i<7;i++){
 rocks.push(new Batch([[boulder(100+i,9),18],[boulder(100+i,4),51],[boulder(100+i,2)]],I.rock,180,27));
 if(i<4){
   chips.push(new Batch([[boulder(280+i,3),12],[boulder(280+i,1)]],I.rock,62,13));
   columns.push(new Batch([[crag(i*27,true,32,9),57],[crag(i*27,true,16,6)]],I.ice,255,24))
 }
}
I.crag=crag;
// The circular blockers still serve foot placement, animal navigation and
// ambient occlusion. Tall fractured faces need the actual rotated profile.
const walls=new Map(),normals=[];
for(let k=0;k<32;k++)normals.push([cos(k*TAU/32),sin(k*TAU/32)]);
const cell=(x,d)=>floor(x/6)+256*floor(d/6);
function registerWall(geo,m){
 if(!geo.boundingBox)geo.computeBoundingBox();
 const box=geo.boundingBox.clone().applyMatrix4(m);
 if(box.min.z>17||box.max.z< -507)return;
 const obj={geo,m,box,profile:null};
 for(let i=floor((box.min.x-1)/6);i<=floor((box.max.x+1)/6);i++){
  for(let j=floor((-box.max.z-1)/6);j<=floor((-box.min.z+1)/6);j++){
   const key=i+256*j;
   if(!walls.has(key))walls.set(key,[]);
   walls.get(key).push(obj)
  }
 }
}
// Project each close mesh onto vertical planes. The outer chain in each
// plane gives its true convex support at any elevation, without expanding
// the walking footprint to include a submerged base or a high overhang.
function wallProfile(obj){
 const {geo,m}=obj;
 const pos=geo.attributes.position,idx=corners.get(geo);
 const points=Array.from({length:idx?idx.length:pos.count},(_,i)=>
   v().fromBufferAttribute(pos,idx?idx[i]:i).applyMatrix4(m)).sort((a,b)=>a.y-b.y);
 const line=new Float64Array(points.length*2);
 obj.box.setFromPoints(points);
 obj.profile=normals.map(([u,w])=>{
   let length=0;
   for(const p of points){
     const y=p.y,r=p.x*u-p.z*w;
     let i=length-2;
     if(i>=0&&y===line[i]){
       if(r<=line[i+1])continue;
       i-=2
     }
     while(i>0&&(line[i+1]-line[i-1])*(y-line[i])<=(r-line[i+1])*(line[i]-line[i-2]))i-=2;
     line[i+2]=y;line[i+3]=r;length=i+4
   }
   let peak=0;
   for(let i=2;i<length;i+=2)if(line[i+1]>line[peak+1])peak=i;
   return {line:line.slice(0,length),peak}
 })
}
function support({line,peak},bottom,top){
 if(line[peak]>=bottom&&line[peak]<=top)return line[peak+1];
 const y=line[peak]<bottom?bottom:top;
 let i=0,j=line.length-2;
 while(j-i>2){const k=((i+j)>>2)*2;if(y>line[k])i=k;else j=k}
 return mix(line[i+1],line[j+1],(y-line[i])/(line[j]-line[i]))
}
const contact={x:0,d:0};
function gap(x,d,bottom,top=bottom,limit=1,out=null,smooth=false){
 const list=walls.get(cell(x,d));
 let clearance=limit;
 if(!list)return clearance;
 for(const o of list){
   const box=o.box;
   if(x+limit<box.min.x||x-limit>box.max.x||-d+limit<box.min.z||-d-limit>box.max.z||
      top<box.min.y||bottom>box.max.y)continue;
   if(!o.profile){
     wallProfile(o);
     if(top<box.min.y||bottom>box.max.y)continue
   }
   let best=-Infinity,axis=0,sx=0,sd=0;
   for(let i=0;i<normals.length;i++){
     const n=normals[i],s=x*n[0]+d*n[1]-support(o.profile[i],bottom,top);
     if(s>=clearance){best=s;break}
     // Use the exact separating plane for feet. Blend directions for
     // the lens so it can round a corner without snapping between axes.
     if(smooth&&s>best-2.54){
       const weight=exp(-abs(s-best)*2.9);
       if(s>best){sx=sx*weight+n[0];sd=sd*weight+n[1]}
       else{sx+=n[0]*weight;sd+=n[1]*weight}
     }
     if(s>best){best=s;axis=i}
   }
   if(best<clearance){
     clearance=best;
     if(out){
       const l=smooth?hypot(sx,sd):0;
       out.x=l>.02?sx/l:normals[axis][0];out.d=l>.02?sd/l:normals[axis][1]
     }
   }
 }
 return clearance
}
// Do not force a step through a flagpole, tree or low foothold just to
// make room for the torch. Existing jump/ledge contacts stay untouched.
function moveTorch(x,d,px,pd){
 for(const b of I.barriers?.[floor(d/10)+6]||[]){
   const r=b.r+.285;
   if(b.raised||abs(px-b.x)>r||abs(pd-b.d)>r)continue;
   const dx=x-b.x,dd=d-b.d,l2=dx*dx+dd*dd;
   if((px-b.x)**2+(pd-b.d)**2>=r*r||l2<(r-.002)**2)continue;
   const push=(r*sqrt(l2)-dx*(px-b.x)-dd*(pd-b.d))/l2;
   px+=push*dx;pd+=push*dd
 }
 contact.x=px;contact.d=pd
}
function resolve(x,d,y,facing){
 // The torch normally extends 0.5 m forward and to the scout's right.
 // Keep the grip and flame clear without widening the whole body.
 const torch=facing!=null,s=torch?sin(facing):0,c=torch?cos(facing):0;
 const tx=.512*s-.498*c,td=-.512*c-.498*s;
 for(let i=0;i<5;i++){
   let moved=false;
   if(torch&&i<3){
     const room=gap(x+tx,d+td,y+1.34,y+1.93,.142,contact);
     if(room<.14199){
       moveTorch(x,d,x+contact.x*(.142-room),d+contact.d*(.142-room));
       x=contact.x;d=contact.d;moved=true
     }
   }
   const room=gap(x,d,y+.078,y+1.82,.439,contact);
   if(room<.43899){x+=contact.x*(.439-room);d+=contact.d*(.439-room)}
   else if(!moved)break
 }
 return [x,d]
}
// Sweep the line from the explorer's chest to the requested eye. Project
// the far end against each contact plane, retaining the tangential motion.
const adjusted=v();
function view(x,y,d,eye){
 const chest=y+1.04;
 // A legacy save may start inside a wall before the first physics step.
 // Its sightline has no valid solution until the scout has moved out.
 if(gap(x,d,chest-.694,chest+.694,.35)<.35)return eye;
 let dx=eye.x-x,dd=-eye.z-d,dy=eye.y-chest;
 const reach=hypot(dx,dd,dy),minimum=min(reach,2.17),steps=Math.ceil(reach/.173);
 let changed=false;
 for(let pass=0;pass<4;pass++){
   let corrected=false;
   for(let i=1;i<=steps;i++){
     const t=i/steps,h=chest+t*dy,a=.694-.535*t,r=.36-.153*t;
     const room=gap(x+t*dx,d+t*dd,h-a,h+a,r,contact,true);
     if(room>=r-.0001)continue;
     const slide=(r-room)/t;
     dx+=contact.x*slide;dd+=contact.d*slide;corrected=changed=true
   }
   if(!corrected)break;
   dy=max(dy,sqrt(max(0,minimum*minimum-dx*dx-dd*dd)),floorY(x+dx,d+dd)+.235-chest)
 }
 return changed?adjusted.set(x+dx,chest+dy,-d-dd):eye
}
// Distance d is forward (-Z). Pass the scout's yaw to also test the torch.
// The conservative horizontal gap to the slab [bottom,top] in world Y is
// signed and capped at the one-metre grid margin. Copy the adjusted eye.
I.stoneWalls={registerWall,gap:(x,d,bottom,top=bottom,limit=1)=>gap(x,d,bottom,top,clamp(limit)),resolve,view};
const caps=I.rockCaps=new WeakMap();
function stone(x,d,w,h,dep=w,icy=false,hit=true,tilt=0,ground=height(x,d),treads=null){
 // Keep broad, flat fracture faces out of the low sun behind the clearing.
 if(d>68.7&&d<68.79&&x>7.21&&x<7.32){w*=.93;h*=.842;tilt=-.234;x+=2.2;ground=height(x,d)}
 // Keep paths to the herb bundle and both hide dwellings free of boulders.
 if(d>20&&d<33&&x<-6&&x>-13.8&&h>.4){x=-14.27-abs(sin(x*2.41))*1.15;ground=height(x,d)}
 if(d>73&&d<81&&x>1&&x<11&&h>.5){x+=2.26;ground=height(x,d)}
 // Leave a broad sightline between the last unlit hearth and the pendant.
 // The cliff still frames the view when approaching from the west.
 if(d>410&&d<419&&x>=10&&x<16.1&&h>.43){x+=h>1?5.27:3.95;ground=height(x,d)}
 if(d>436&&d<455&&x>=19&&x<30&&h>.5){x+=8.85;ground=height(x,d)}
 if(d>450&&d<475&&Math.abs(x+1)<9.43&&h<1){x+=(x>0?1:-1)*10.41;ground=height(x,d)}
 const a=rand()*TAU;
 const group=icy?columns:h<.57&&w<.68?chips:rocks;
 if(!icy&&h>=.57){
   const foot=min(height(x-w*.69,d),height(x+w*.69,d),height(x,d+dep*.67),height(x,d-dep*.67));
   ground-=clamp(ground-foot-h*.37,0,h*.33)
 }
 const batch=group[floor(rand()*group.length)];
 batch.push(x,ground-(icy?.06:.087)*h,d,w,h,dep,tilt,a,icy?.33*(rand()-.5):rand()*.27-.135);
 if(h>=1.83||icy&&d>=213&&d<=319&&h>1.035)registerWall(batch.options[0][0],batch.items.at(-1).m);
 if(treads)treads.push({mesh:batch.options[0][0],matrix:batch.items.at(-1).m});
 if(hit&&h>.48){
    block(x,d,min(w,dep)*.86,h*.93);
    if(h<1.83)caps.set(I.blockers.at(-1),{mesh:batch.options[0][0],matrix:batch.items.at(-1).m})
 }
}
I.stone=stone;
for(let i=0;i<1150;i++){
 let d=rand()*555-22,side=rand()>.5?1:-1,w=width(d),a=6+rand()*(w*1.5+9),x=road(d)+a*side;
 if(inCave(d)>.01||a<11&&rand()>.17||d<13&&abs(x)<11||d>425&&a<25)continue;
 let ice=d>85&&d<339&&rand()>.34, h=mix(.38,4.6,rand()**2);
 if(a>w*.91&&d<424)h*=mix(1,5,rand());
 if(a>w*.66&&d>185&&d<226){h*=1.68;ice=true}
 let k=min(h*(ice?.29+rand()*.54:.57+rand()*.98),ice?4.72:5,a*.26);h=min(h,ice?18:6.7);
 if(isLake(x,d)&&abs(x)<27||d>194&&d<227&&a<18||d>315&&d<321&&a<8)continue;
 stone(x,d,k,h,k*.92,ice,true);
}
for(let i=0;i<1300;i++){
 let d=rand()*540-12,x=road(d)+(rand()-.5)*width(d)*2.2;
 if(isLake(x,d)||abs(x-road(d))<1.15||d<7&&abs(x)<5)continue;
 let s=rand()**2*.34+.07;
 stone(x,d,s,s*rand()*.96+.05,s*.76,false,false)
}
for(let [x,d,w,h,s,i] of [[-6.7,4.4,3.1,2.1,2.3,0],[-9,5,3.4,7,2.2,0],[-7.4,12,2,4.5,2.2,1],[-8,16,4,9,4,1],[14,16,3,8,2.7,1],[17,22,3,9.4,4.5,1],[11,11,2.6,3.5,3.5,0],[8,10,2,1.1,1.4,0],[-2.7,4,.96,.82,.75],[-1.8,3,.38,.27,.39],[-3,-2.8,1.05,.66,.91],[-2.36,-2.4,.63,.37,.42],[2.75,-2,.96,.48,.45],[3.6,-1.8,1.7,.64,1.19],[2.2,-1,.25,.18,.24],[4.6,-1.2,.73,.38,.84],[-3.6,8,2,1.5,2],[-1,11,2.6,1,2],[1,15,1.3,.8,1.5],[-8,48,1.53,3,1.54,1],[-12,53,2.31,6,2.28,1],[-17.07,68.55,2,4,2,1],[17,208,3,7,3,1]])stone(x,d,w,h,s,i);
// One continuous ribbon runs from each foot of the tunnel over the ceiling.
// The same section feeds the outer wall and the roots of the drip ice.
const cavernWidth=d=>width(d)*.94;
I.cavernWidth=cavernWidth;
const spanX=112,perimeter=112,sections=198;
// Two vaulted galleries where the drip ice forms. Keep the contour and
// every icicle rooted in the same chart all the way to the exit.
const loft=(u,d)=>sm(.17,.73,cos((u-.5)*PI*1.27))*(1.83*span(d,247,257,10)+4.26*span(d,288,302,8));
function inside(u,d){
 const a=(u-.5)*PI*1.27,axis=road(d);
 const r=cavernWidth(d),t=u*23+sin(d*.19)*.41;
 const meander=.55*sin(a*2.+d*.31)+.3*cos(a*6-d*.23);
 const gouge=fb(t*1.3,d*.31,4),vein=noise(t*.32,d*.119);
 const fin=pow(1-abs(2*vein-1),5);
 const size=r*(1.021+.173*(vein-.5)+.125*(gouge-.5));
 // The outside of the final bend has a wider scallop at shoulder
 // height. Match its runout before the thicker ice at the entrance.
 const hollow=1.46*sm(.735,.851,u)*span(d,292,298,5.5);
 const x=axis+sin(a)*size+.43*meander+hollow;
 const y=alt(d)+cos(a)*(size*(.888+.167*sin(d*.145))+.49*meander+.67*gouge-.64*fin);
 return [x,y+loft(u,d),-d,gouge,fin,0]
}
function outside(u,d){
 const x=road(d)+(u-.5)*spanX;
 let p=x+2*sin(d*.12)+3.4*noise(x*.053+19,d*.051);
 const s=fb(p*.095,d*.116,4),b=fb(p*.34,d*.344);
 const v=pow(1-abs(noise(p*.111,d*.086)*2-1),3);
 const y=alt(d)+mix(-11,19+.48*width(d)+s*19+6*b+7*v,sm(0,.18,min(u,1-u)));
 return [x,y,-d,s,v,1]
}
const inner=surface(perimeter,sections,(u,w)=>inside(u,220+w*90),true);
const vault=mesh(inner,I.caveMat,world,false);
const crest=surface(perimeter,125,(u,w)=>outside(u,220+w*90));
const outerWall=mesh(crest,I.ice,world,false);
const tunnelFaces=[];
for(let d of [220,310]){
 const lip=surface(perimeter,58,(u,w)=>{
    const start=inside(u,d),top=outside(u,d);
    const x=mix(start[0],top[0],w),y=mix(start[1],top[1],w);
    const r=x-y*.167+1.71*noise(x*.042,y*.084);
    const line=noise(r*.134,y*.034+41),n=fb(r*.27,y*.127,4),vein=pow(1-abs(2*line-1),4);
    const wave=sin(PI*pow(w,.73));
    const z=wave*(1.13+7.6*n+3.7*ridge(r*.27,y*.105,4)-6.2*vein)+.47*wave*noise(r*.72,y*.59);
    return [x+.39*wave*(n-.51),y,-d+(d===220?1:-1)*z,n,vein,w]
 },d===310);
 tunnelFaces.push(mesh(lip,I.frontMat,world,false))
}
for(let side of [-1,1]){
 for(let d=221;d<310;d+=.84+rand()*2.4){
  const r=cavernWidth(d),hollow=side>0?1.19*span(d,292,300.7,3.9):0;
  const x=road(d)+side*(r+hollow+rand()*2-.89),h=.71+rand()**2*3.11;
  stone(x,d,1.49,h,1.61,true,true,.24*rand()-.12,alt(d)-.59);
  if(rand()<.39)stone(x-side*1.21,d+1.62,.94,.48,.61,false,false);
 }
 for(let d of [220,310]){
   const mid=road(d);
   for(let i=0;i<48;i++){
    let gap=rand()*27,x=mid+side*(cavernWidth(d)*.92+gap),k=rand()*12+4+gap*.47;
    let depth=d+(d===220?-1:1)*(1+rand()*8+gap*.32);
    let w=1.81+rand()*3.5;
    stone(x,depth,w,k,w*.91,true,true,.06,alt(d)+1.3)
   }
 }
 for(let i=0;i<12;i++){
    const d=121+rand()*72,x=road(d)+side*(width(d)*.81+rand()*9);
    for(let j=0;j<5;j++){
      const size=.66+rand()**1.8*7.7;
      stone(x+rand()*8-4,d+rand()*5-2.5,size*.68,size*(1+rand()),.76*size,true,true,.18*rand()-.09)
    }
 }
}
const spike=surface(10,9,(u,w)=>{
 const a=TAU*u,r=pow(w+.00015,.65)*(1+.14*sin(a*3+.28)+.21*sin(10.3*w+a));
 return [cos(a)*r,w-.5,sin(a)*r]
},true);
const frost=new Batch([[spike]],I.rimeMat,84,0);
// Attach to the actual triangulated ceiling, including its little hollows.
const roof=inner.attributes.position;
function dripAnchor(u,d){
 const U=u*perimeter,V=(d-220)*sections/90;
 const i=Math.floor(U),j=Math.floor(V),fu=U-i,fv=V-j,n=i+j*(perimeter+1);
 const pick=k=>v().fromBufferAttribute(roof,n+k);
 const row=perimeter+1;
 return fu+fv<=1
 ?pick(0).multiplyScalar(1-fu-fv).addScaledVector(pick(1),fu).addScaledVector(pick(row),fv)
 :pick(row+1).multiplyScalar(fu+fv-1).addScaledVector(pick(row),1-fu).addScaledVector(pick(1),1-fv)
}
for(let i=0;i<144;i++){
 const dm=221+rand()*88,um=.21+rand()*.58;
 let size=.37+rand()**2*2.64;
 for(let j=0;j<3+rand()*8;j++){
   const u=clamp(um+(rand()-.5)*.04),d=dm+(rand()-.5)*1.41;
   const {x,y}=dripAnchor(u,d);
   let l=size*(.35+rand()*.87),q=.031+l*.087;
   if(y-l-loft(u,d)<floorY(x,d)+3.16)continue;
   const tilt=(.5-u)*.29;
   frost.push(x+(u-.5)*l*.13,y-l*.5+.13,d,q,l+.58,q,rand()*.022,rand()*6,tilt*.15)
 }
}
// A single glacier descends from the head of the valley. The bottom edge
// follows the lateral moraines. Worn ledges merge into steeper blue fractures.
const terminus=x=>519+4.7*sin(x*.12)+7.05*cos(.162*x+1.78)+3.37*noise(x*.086,8.73)+sm(27,56,abs(x))*9.28;
const iceRelief=x=>6+4.66*noise(x*.065,-6.48)+3.2*cos(.106*x-2.7)+sm(8,48,abs(x))*10;
const field=surface(272,58,(u,t)=>{
 const center=141*(u-.5);
 const j=sm(0,.51,t),cap=sm(.421,1,t),lip=sm(.36,.51,t);
 const x=center+sm(0,.8,t)*(4.43*sin(.085*center+t*5.)+.68*cos(center*.4+t*1.34))-cap*16.;
 const face=x+2.6*cos(t*4.2)+.6*sin(7*t+.55*x);
 const edge=fb(.126*face,3.08*t,5);
 const n=fb(.49*face+1.2,2.8*t,4);
 const fluting=pow(1.-abs(2.*noise(face*.268,t*1.93)-1.),4.4);
 const depression=sm(.18,.8,edge*1.32+n*.289)*.84;
 const d=terminus(center)+t*2.9+cap*61.+(edge-.5)*7.11+1.81*(n-.42)+fluting*1.62;
 const fall=sm(42,70,abs(center));
 const rubble=fb(.256*x+.062*d,.292*d,4),crevasse=pow(1.-abs(2*noise(.108*x,.243*d)-1.),4);
 const rough=(4.*edge+3.6*n-3.8-2.48*fluting);
 const back=sm(.472,1.,t);
 const y=13+j*(iceRelief(x)*(.41+depression*.58)+rough)+cap*13.46+2*sin(1.83*t+center*.097)-28*fall
     +back*((rubble-.52)*12.-5.17*crevasse)+back*4.1*sin(x*.073+3.41)+.074*back*(x-9);
 return [x,y,-d,edge,fluting*.61,.57+.41*lip]
});
const headWall=mesh(field,I.frontMat,world,false);
const nearGround=I.groundVisibility;
I.groundVisibility=d=>{
 nearGround(d);headWall.visible=d>307;
 vault.visible=d>77&&d<400;
 outerWall.visible=d<248||d>285;
 tunnelFaces[0].visible=d<256;
 tunnelFaces[1].visible=d>267
};
for(let i=0;i<54;i++){
 const x=-47+i*1.86+rand()*2,depth=terminus(x)-rand()*3.7;
 const size=1.8*rand()+.7;
 const h=(.23+.61*rand())*iceRelief(x);
 stone(x,depth,size,Math.max(1.6,h),size*1.37,true,false,.44*rand()-.17)
}
for(let i=0;i<45;i++){
 const side=i%2?1:-1,depth=506+rand()*15.2,size=.42+2.76*rand()**2;
 const x=(5.6+rand()*33.9)*side+3;
 stone(x,depth,size,size*(.84+.73*rand()),size*.93,false,false)
}
I.vault=vault;I.glacierWalls=[...tunnelFaces,outerWall,headWall];
})();
