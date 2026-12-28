'use strict';
// Small archaeological still lifes. All dimensions in metres, positive z
// towards the start of the valley. The land is sampled below each object.
(()=>{
const I=Ice,{T,v,mesh,group,rgb,clamp,mix,sm,TAU,PI,floorY,noise,rng,abs,pow,min,max,sin,cos,exp,atan2,hypot,Solid,std,materialShader}=I;

// Merge only rigid, opaque parts sharing a material, preserving each
// normal and UV. In particular the 132 seed heads take two draw calls.
function combine(parent){
 const sets=new Map(),vert=v(),normal=v(),norms=new T.Matrix3(),mat=new T.Matrix4(),inverse=new T.Matrix4();
 parent.updateWorldMatrix(true,true);inverse.copy(parent.matrixWorld).invert();
 parent.traverse(m=>{
    if(m.isMesh&&!m.isSkinnedMesh){
      const list=sets.get(m.material)||[];list.push(m);sets.set(m.material,list)
    }
 });
 for(let [paint,list] of sets){
    if(list.length<2)continue;
    const p=[],n=[],uv=[],index=[];
    for(let m of list){
       mat.multiplyMatrices(inverse,m.matrixWorld);norms.getNormalMatrix(mat);
       const g=m.geometry,a=g.attributes,k=p.length/3;
       for(let i=0;i<a.position.count;i++){
          vert.fromBufferAttribute(a.position,i).applyMatrix4(mat);
          normal.fromBufferAttribute(a.normal,i).applyNormalMatrix(norms);
          p.push(vert.x,vert.y,vert.z);n.push(normal.x,normal.y,normal.z);
          uv.push(a.uv?.getX(i)||0,a.uv?.getY(i)||0)
       }
       if(g.index){for(let i of g.index.array)index.push(k+i)}
       else for(let i=0;i<a.position.count;i++)index.push(k+i);
       m.removeFromParent();m.geometry.dispose()
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);mesh(g,paint,parent)
 }
}
for(let o of I.artifacts)combine(o);

// Vertical contact against actual triangles. Index the few triangles
// covering each cell so a curved seam can follow the exact cloth surface.
function skin(p,index,from=0){
 const pages=new Map(),key=(x,z)=>Math.floor(x*15)+Math.floor(z*15)*128;
 for(let j=from;j<index.length;j+=3){
   const a=index[j]*3,b=index[j+1]*3,c=index[j+2]*3;
   const x=p[a],z=p[a+2],s=p[b]-x,t=p[b+2]-z,u=p[c]-x,w=p[c+2]-z;
   const den=s*w-t*u;
   if(abs(den)<1e-8)continue;
   let o={x,z,y:p[a+1],b:p[b+1]-p[a+1],c:p[c+1]-p[a+1],sw:s/den,tw:t/den,uw:u/den,ww:w/den};
   for(let i=Math.floor(min(x,p[b],p[c])*15);i<=Math.floor(max(x,p[b],p[c])*15);i++){
     for(let l=Math.floor(min(z,p[b+2],p[c+2])*15);l<=Math.floor(max(z,p[b+2],p[c+2])*15);l++){
       let k=i+128*l;
       if(!pages.has(k))pages.set(k,[]);
       pages.get(k).push(o)
     }
   }
 }
 return (x,z)=>{
   let best=-Infinity;
   for(let t of pages.get(key(x,z))||[]){
      let dx=x-t.x,dz=z-t.z;
      let f=dx*t.ww-dz*t.uw,h=dz*t.sw-dx*t.tw;
      if(f>=-1e-6&&h>=-1e-6&&f+h<1.000001)best=max(best,t.y+t.b*f+t.c*h)
   }
   return best
 }
}
const toolMat=materialShader(std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:.87}),'toolwork',
 s=>'varying vec3 here;\n'+s.replace('#include <begin_vertex>','#include <begin_vertex>\nhere=(modelMatrix*vec4(position,1.)).xyz;'),
 s=>I.defs+'varying vec3 here;\n'+s.replace('#include <color_fragment>',`
  clipForView(here);
  #include <color_fragment>
  vec2 q=here.xz+here.y*vec2(.81,.42);
  vec3 grain=texture2D(detail,q*vec2(1.67,5.73)).rgb;
  vec3 fiber=texture2D(detail,q*vec2(.26,8.82)+here.y*.53).rgb;
  diffuseColor.rgb*=(.62+.39*grain.z+.43*fiber.r);
  totalEmissiveRadiance+=.054*diffuseColor.rgb;
 `).replace('#include <normal_fragment_maps>',`
   normal=normalize(normal+(grain-.5)*.21+(fiber-.5)*.12);
 `));
const cord=rgb(0xa66e44),oak=rgb(0x67412c),weft=rgb(0xd4a669),carmine=rgb(0xb7260e);
const chalk=rgb(0xe9c891),silk=rgb(0xf8d78c),base=rgb(0x564a45),leather=rgb(0x935028);
const ochre=rgb(0x9b3217),coal=rgb(0x342827),polished=rgb(0x65798b),snow=rgb(0xd8eafe);
I.createCache=(o,i)=>{
 const seed=579+i,rand=rng(9291+147*i),s=new Solid(),root=o.root;
 const ground=(x,z)=>floorY(x+o.x,o.d-z)-o.y;
 const spec=[
    [.74,.428,.604,.19], [.67,.248,.548,-.59], [.69,.351,.556,-.14],
    [.694,.411,.468,.362], [.625,.362,.608,-.651], [.67,.419,.594,.41]
 ][i];
 const [W,H,D,A]=spec,X=cos(A),Z=sin(A);
 const bed=i===2?I.ice:I.rock;
 const top=(x,z)=>{
   const a=(X*x+Z*z)/W,b=(X*z-Z*x)/D;
   const shape=pow(abs(a),2.84)+pow(abs(b),2.32);
   const face=H*(.94+.076*a-.061*b-.127*shape);
   return face+.061*(noise(x*3+seed,z*3+.14)-.5)+.024*noise(x*11,z*8)
 };
 // Wind-eroded, squared-off stone with a gently irregular top, not a
 // rounded pebble repeated at each find. Join the rim to the actual slope.
 const n=52,steps=13,bedGeo=I.surface(n,steps,(u,w,a,j)=>{
   const r=TAU*u,lo=cos(r),hi=sin(r);
   let edge=pow(pow(abs(hi),2.84)+pow(abs(lo),2.32),-.392);
   edge*=.805+.218*noise(hi*2+seed,lo*2)+.126*noise(hi*8+seed,lo*8)+.054*cos(r*6.0+seed);
   let k=[.06,.82,.97,1,.978,.896,.786,.668,.561,.444,.333,.222,.111,0][j];
   const x=(X*hi*W-Z*lo*D)*k*edge+.046*max(0,4-j),z=(Z*hi*W+X*lo*D)*k*edge-.021*max(0,4-j);
   let y=top(x,z);
   if(j<5){
     const base=min(-.12,ground(x,z)-.115);
     y=mix(base,y,[0,.025,.36,.705,.914][j])+.04*(noise(x*5+seed,j+z*4)-.5);
   }
   return [x,y,z]
 });
 mesh(bedGeo,bed,root);
 const stone=skin(bedGeo.attributes.position.array,bedGeo.index.array);
 // Coalesce shading normals along the circular seam and at the pole.
 const normals=bedGeo.attributes.normal,q=v();
 for(let j=0;j<steps;j++){
   const a=j*(n+1),b=a+n;
   q.fromBufferAttribute(normals,a).add(v().fromBufferAttribute(normals,b)).normalize();
   for(let id of [a,b])normals.setXYZ(id,q.x,q.y,q.z)
 }
 for(let j=0;j<=n;j++)normals.setXYZ(steps*(n+1)+j,0,1,0);
 const place=(x,z)=>max(ground(x,z),stone(x,z));
 // Irregular chips, chips of pigment, beads, knots and snow clumps.
 function chip(x,y,z,rx,ry,rz,color,scale=.33,turn=0,n=8){
    const start=s.n,tw=rand()*6.28,co=cos(turn),si=sin(turn),lean=rand()-.5;
    const seed=rand()*21;
    for(let a=0;a<5;a++)for(let j=0;j<n;j++){
       const t=j/n*TAU+tw;
       const u=cos(t),w=sin(t),py=[-.93,-.64,.016,.66,.902][a];
       const h=[.051,.68,1,.805,.217][a]*(1+scale*(noise(u*2+seed,w*2.9+py*.5)-.5));
       const px=rx*u*h,pz=rz*w*h;
       s.pt(x+co*px+si*pz,y+ry*(py+lean*u*.38+scale*(rand()-.5)),z+co*pz-si*px,color,.71+py*.29+rand()*.15);
       const b=start+a*n+j,c=start+a*n+(j+1)%n;
       if(a)s.quad(b-n,b,c,c-n);
    }
    for(let a=1;a<n-1;a++){
      s.tri(start,start+a,start+a+1);
      const p=start+4*n;s.tri(p,p+a+1,p+a)
    }
 }
 function strand(fn,col,r,n,twist=0){
    let a=fn(0);
    for(let j=1;j<=n;j++){
       const b=fn(j/n);
       const size=typeof r==='function'?r(j/n):r;
       s.rod(a,b,size,size,twist&&j%3===0?twist:col,col,6);a=b
    }
 }
 function fabric(w,h,angle,col,ragged){
   const nx=46,nz=27,edgeStart=s.i.length,co=cos(angle),si=sin(angle);
   const pd=(a,b)=>place(a*co-b*si,b*co+a*si);
   const bed=(a,b)=>ground(a*co-b*si,b*co+a*si);
   const curve=[];
   // Build each longitudinal section against the last exposed stone
   // triangle. Curl over the shoulder before hanging free at its edge.
   for(let j=0;j<=nz;j++){
      const z=j/nz,b=(z*2-1.)*h;
      let left=.32,right=w*1.81;
      for(let n=0;n<11;n++){
         const a=(left+right)*.5;
         if(stone(a*co-b*si,b*co+a*si)>-.48)left=a;else right=a
      }
      const hinge=left-.147;
      const y0=pd(hinge,b);
      const points=[];
      for(let k=0;k<=nx;k++){
         const u=k/nx,fiber=.012*sin(b*32+u*5)+.009*sin(b*63-u*3);
         const start=-w*(.81+.06*cos(z*8)+.045*sin(z*38));
         let a=mix(start,hinge,min(1,u/.705));
         let y=pd(a,b)+.036+fiber+.008*cos(41*a-7*b);
         const round=clamp((u-.705)/.188)*PI*.5;
         if(u>.705){
            a=hinge+(.199+fiber*.64)*sin(round);
            const fold=y0+.035-.157*(1-cos(round))+.38*fiber;
            y=max(fold,pd(a,b)+.016+.5*fiber);
            if(u>.893){
              let r=clamp((u-.893)/.107);
              a+=.026*r;
              y=max(bed(a,b)+.061,fold-r*(.097+rand()*.038))
            }
         }
         const x=a*co-b*si,d=b*co+a*si,ix=s.n;
         let dist=min(k,nx-k,j,nz-j);
         const color=dist===1?cord:dist===3&&ragged?ochre:col;
         s.pt(x,y,d,color,.742+rand()*.235);
         if(j&&k)s.quad(ix-nx-2,ix-1,ix,ix-nx-1);
         points.push(v(x,y,d))
      }
      curve.push(points)
   }
   const fabric=skin(s.p,s.i,edgeStart);
   const on=(u,z)=>{
      const x=clamp(u)*nx,y=clamp(z)*nz;
      const i=min(nx-1,Math.floor(x)),j=min(nz-1,Math.floor(y));
      return curve[j][i].clone().lerp(curve[j][i+1],x-i)
         .lerp(curve[j+1][i].clone().lerp(curve[j+1][i+1],x-i),y-j)
   };
   for(let z of [.065,.931]){
      for(let j=1;j<35;j++){
        const a=on(j/36,z),b=on((j+.52)/36,z+.016);
        a.y+=.003;b.y+=.003;
        if(j>26){a.x+=.004;b.x+=.004}
        s.rod(a,b,.005,.0045,j%5===0?coal:chalk,chalk,5)
      }
   }
   if(ragged)for(let j=0;j<29;j++){
     const p=on(.982,(j+1)/30),t=rand();
     const q=p.clone().add(v(.019,-.039,j%2?.011:-.003));
     const end=p.clone().add(v(t*.072+.031,-.121-.097*t,.052*t-.006));
     end.y=max(end.y,ground(end.x,end.z)+.006);
     if(end.y>q.y)q.y=end.y;
     s.rod(p,q,.011,.009,j%4?col:weft,col);s.rod(q,end,.009,.004,col,col)
   }
   return (x,z)=>max(fabric(x,z),place(x,z))
 }
 for(let j=0;j<13;j++){
   const a=j*2.38+.41*kseed(j),r=.63+.43*rand(),x=r*cos(a),z=r*.871*sin(a);
   const k=.027+.109*rand()**2,ice=i===2;
   chip(x,ground(x,z)+k*.031,z,k*1.31,k*.72,k,ice?rgb(0x79b8d6):j%3?snow:polished,.44,a)
 }
 function kseed(n){return sin(n*32+seed*3.26)}
 if(i===0){
    // Smears of red pigment and a worn grinding stone.
    for(let j=0;j<101;j++){
       const a=rand()*TAU,r=rand()**.72,l=.011+.034*(1-r)*rand(),x=.09+.399*r*sin(a),z=-.017+.285*r*cos(a);
       chip(x,place(x,z)+.011,z,l*1.63,l*.46,l*(1.18+rand()),j%3===0?ochre:rgb(0xc14f25),.65,a,5)
    }
    chip(-.21,place(-.21,-.042)+.052,-.042,.169,.094,.104,base,.18,-.32,12);
    for(let j=0;j<4;j++){
       const x=.177+rand()*.151,z=-.193+rand()*.26;
       chip(x,place(x,z)+.032,z,.074,.057,.039,ochre,.91,j,6)
    }
 }else if(i===1){
    // Broken stems along the raised bank. A loop of sinew was left behind.
    for(let j=0;j<33;j++){
       let start=-.12+rand()*.17,end=.22-rand()*.32;
       strand(u=>{
          const x=mix(-.346,.416,u)+.017*j*.32-.063;
          const z=mix(start,end,u)+.054*cos(4*u+j);
          return v(x,place(x,z)+.011+.009*sin(3*u+j),z)
       },j%3?weft:silk,.005,5)
    }
    strand(u=>{const x=.219*sin(8*u)-.141,z=.185*cos(8*u)+.053;return v(x,place(x,z)+.034,z)},oak,.013,29,cord)
 }else if(i===2){
    // Fragments of white dentine and specks of air below the glass rim.
    for(let j=0;j<8;j++){
       const a=TAU*j/8+.21,x=.48*cos(a),z=.379*sin(a);
       const p=mesh(I.crag(622+j,true,14,7),I.ice,root);
       p.position.set(x,.08,z);p.rotation.set(.51*sin(a),a,-.45*cos(a));
       p.scale.set(.069+.068*rand(),.215+.145*rand(),.131)
    }
    for(let j=0;j<29;j++){
       const t=(rand()-.5)*2,x=t*.413,z=.142*t*t+rand()*.128-.155;
       chip(x,top(x,z)+.011,z,.029+.073*rand(),.029,.036,j%4?chalk:snow,.671,t,5);
    }
 }else if(i===3){
    // Two hand sewn hems. The coil casts a real shadow on the hide.
    const cloth=fabric(.554,.266,-.29,leather,false);
    strand(w=>{
        const r=.092+.043*w,a=w*19.05;
        const x=-.106+r*cos(a),z=r*sin(a);
        return v(x,cloth(x,z)+.011+.014*w,z)
    },coal,.0094,52,oak);
    strand(w=>{const x=.003+.446*w,z=.13*sin(5.3*w);return v(x,cloth(x,z)+.009,z)},oak,.007,16);
 }else if(i===4){
    const turn=.72;
    for(let k=0;k<45;k++){
       const a=rand()*TAU,l=rand()**.63,x=.42*l*sin(a)-.041,z=.37*l*cos(a);
       const r=.057*rand()+.016;
       chip(x,place(x,z)+.016,z,r*1.23,r*.412,r*.62,k%3?polished:coal,.91,rand()*3.142,5)
    }
    chip(.153,place(.153,-.07)+.052,-.07,.126,.094,.084,base,.26,turn,10);
    const from=v(-.111,.396,.019),to=v(-.444,.347,.163);
    s.rod(from,to,.029,.036,oak,cord,10);
    chip(-.12,.433,.018,.114,.061,.073,polished,.44,turn,7)
 }else{
    // A red woven strip and an unfinished cord of ivory beads match
    // the colour of the scarf and the shape of the little charm.
    const cloth=fabric(.632,.272,.287,carmine,true);
    const bead=t=>{
       const a=t*5.64-.12,x=.21*cos(a)-.018,z=.182*sin(a);
       return v(x,cloth(x,z)+.019,z)
    };
    strand(bead,oak,.009,36);
    for(let j=0;j<21;j++){
       const p=bead(j/21),h=j%4?.024:.029;
       chip(p.x,p.y,p.z,h,h*.97,h,j%4?chalk:cord,.061,j,7)
    }
 }
 o.site=mesh(s.geo(),toolMat,root);
 // All the glacier splinters share the same material and stay rigid.
 if(i===2)combine(root)
};
})();
