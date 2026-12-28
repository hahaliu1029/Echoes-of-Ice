'use strict';
(()=>{
const I=Ice,{T,v,rng,mesh,world,sm,mix,clamp,hypot,floorY,PI,sin,cos,min,max}=I;
const rand=rng(3847),tmp=new T.Object3D(),shards=[],count=126;
const pieces=new T.InstancedMesh(I.crag(401,true,12,6),I.rimeMat,count);
pieces.frustumCulled=false;world.add(pieces);pieces.count=0;pieces.visible=false;
// Keep the separate wall avalanche and its random sequence unchanged.
I.gateEffect=()=>{
 const x=I.road(285),d=283.08,spread=7.05;
 pieces.visible=true;
 for(let i=0;i<count;i++){
   rand();rand();
   const k=.031+.156*rand()**2;
   const hx=x+spread*(2*rand()-1),hd=d-1.72*rand();
   const y=floorY(hx,hd)+(1.8+5.3*rand());
   shards[i]={x:hx,d:hd,y,vx:(rand()-.5)*(1.5+rand()*2.89),
     vd:-2.8*rand(),vy:1+rand()*3.9,a:rand()*8,b:rand()*6,c:rand()*4,
     omega:4.61*(rand()-.34),k:1.26*k,age:-rand()*.65,life:2.43};
   if(i%3===0)I.mist(hx,y,-hd,v((rand()-.5)*1.45,.093,1.89),4.4,.48,2.41)
 }
};

 // A single fracture graph supplies the warning, the hole and the edges of the
 // falling plates. XZ is local to the impact, Y is measured from the lake.
 const {lake,uniform,uni,TAU}=I;
 const a2=p=>new T.Vector2(p.x,p.z),rad=(a,r)=>v(cos(a)*r,0,sin(a)*r);
 const age=uniform(0),graphSeed=(x,d)=>Math.round(x*61)*8191+Math.round(d*128)*3109;
 let crack=null,trail=null,fall=null;
 function graph(x,d){
   const random=rng(graphSeed(x,d)),n=10+Math.floor(random()*4);
   const inner=[],rim=[],divider=[],spine=[],boundary=[],slabs=[];
   const phase=TAU*random(),shear=.46*(random()-.5),cub=I.game.cub;
   const dir=v(cub.x-x,0,d-cub.d),dist=dir.length();dir.normalize();
   const up=v(0,1,0);
   for(let j=0;j<n;j++){
     const a=phase+TAU*(j+.58*(random()-.5))/n;
     const p=rad(a,1.36+.54*random()+.14*cos(3*a+.68));
     p.x+=p.z*shear;
     // If the calf is close, leave the stronger shelf at its feet intact.
     const side=sm(.46,.96,dir.dot(p)/p.length());
     const length=p.length(),limit=max(1.02,dist-.61);
     p.setLength(length-side*max(0,length-limit));
     rim.push(p);
     inner.push(p.clone().setLength(min(p.length()*.65,.415+.34*random()+.057*sin(3*a))))
   }
   function path(a,b,n,rough){
     const out=[a];
     for(let i=1;i<n;i++){
       const u=(i+.54*(random()-.5))/n,p=a.clone().lerp(b,u);
       const kick=(2*random()-1)*rough*sin(PI*u);
       // Keep the angular ordering of neighbouring cuts, even in narrow sectors.
       if(rough>0)p.setLength(p.length()+kick);
       else p.applyAxisAngle(up,kick);
       out.push(p)
     }
     out.push(b);return out
   }
   for(let i=0;i<n;i++){
     const j=(i+1)%n;
     divider.push(path(inner[i],rim[i],2+Math.floor(random()*3),-.046));
     spine.push(path(inner[i],inner[j],2,.026));
     boundary.push(path(rim[i],rim[j],2+Math.ceil(rim[i].distanceTo(rim[j])/.17),.067));
   }
   const ring=arcs=>arcs.flatMap(a=>a.slice(0,-1));
   const origin=v(),p=[];
   for(let i=0;i<n;i+=2)p.push([i,path(origin,inner[i],3,-.063)]);
   for(let i=0;i<n;i++){
     const j=(i+1)%n;
     const shape=ring([divider[i],boundary[i],[...divider[j]].reverse(),[...spine[i]].reverse()]);
     slabs.push({shape,hinge:[rim[i],rim[j]]});
   }
   for(let k=0;k<p.length;k++){
     const [i,a]=p[k],[j,b]=p[(k+1)%p.length];
     const shape=ring([a,...spine.slice(i,j||n),[...b].reverse()]);
     slabs.push({shape,hinge:[inner[i],inner[j]],core:true})
   }
   return {rim,slabs,outer:ring(boundary),divider,spine,boundary,radials:p.map(pair=>pair[1])}
 }
 const warnVertex=`
 varying vec3 line;
 void main(){
   line=color;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
 const warningFragment=`
 varying vec3 line;
 uniform float load,fade,opened;
 void main(){
   if(opened>.5&&line.z<0.)discard;
   float k=fade*smoothstep(line.y-.113,line.y+.019,load);
   if(k<.007)discard;
   float pixel=clamp(fwidth(line.x)*.42,0.,1.);
   float a=line.x;
   float d=abs(a);
   float rim=1.-smoothstep(.05,.61+pixel*.37,abs(a+.28));
   float dark=1.-smoothstep(.02,.36+.15*pixel,abs(a-.066));
   vec3 ice=mix(vec3(.088,.315,.49),vec3(1.19,2.23,2.49),rim);
   vec3 col=mix(ice,vec3(.003,.017,.044),dark*(1.-.72*pixel));
   float w=(1.-smoothstep(.25,1.-pixel*.13,d))*.66+.22*rim+.31*dark;
   gl_FragColor=vec4(col,min(.988,w*k*(.87+.21*load)*abs(line.z)*(1.-.28*pixel)));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`;
 function warning(x,d){
   const net=graph(x,d),r=rng(graphSeed(x,d)+543),pos=[],style=[],idx=[];
   // Split at small changes in direction, with a narrower secondary fracture.
   function vein(points,w,start,end,weight,twigs){
     let sum=0;
     const lengths=points.map((p,i)=>i?sum+=p.distanceTo(points[i-1]):0);
     const first=pos.length/3;
     for(let i=0;i<points.length;i++){
       const a=points[max(0,i-1)],b=points[min(points.length-1,i+1)],p=points[i];
       const f=lengths[i]/sum,T=mix(start,end,f);
       const h=w*(.74+.58*r())*(twigs?1-.72*f:1-.19*f);
       const dir=v(a.z-b.z,0,b.x-a.x).normalize();
       for(let side of [-1,1]){
         pos.push(p.x+dir.x*h*side,.003,p.z+dir.z*h*side);
         style.push(side,T,weight)
       }
       if(i){const k=first+2*i;idx.push(k-2,k-1,k,k,k-1,k+1)}
     }
   }
   function branch(from,angle,len,w,time,life,depth,out){
     const points=[from],n=Math.ceil(len*6.2)+1;
     for(let i=1;i<=n;i++){
       angle+=.66*(r()-.5);
       points.push(points[i-1].clone().add(rad(angle,len/n*(.67+.62*r()))));
       if(depth>0&&i<n*.82&&r()<.43)branch(points[i],angle+(r()>.5?1:-1)*(.41+.68*r()),len*(.19+.36*r()),w*.47,time+i*life/n,life*.7,depth-1,out)
     }
     vein(points,w+.007,time,time+life,(out?1:-1)*(.74+depth*.19),true)
   }
   for(const a of net.radials)vein(a,.042,.06,.368,-1.03,false);
   for(let i=0;i<net.rim.length;i++){
     const p=net.rim[i],a=Math.atan2(p.z,p.x),t=.04+.34*r(),len=.6+1.48*r();
     const rib=net.divider[i];
     vein(rib,.026+.021*r(),t+.044,t+.38,-1.17,false);
     vein(net.spine[i],.024+.011*r(),.44+.21*r(),.622+.12*r(),-1.11,false);
     vein(net.boundary[i],.018+.021*r(),.637+.245*r(),.923+.057*r(),-.97,false);
     branch(p,a+.64*(r()-.5),len,.019+.021*r(),t+.35,.22+.149*r(),2,true);
     branch(rib[1],a+(r()-.5)*2.14,.31+.62*r(),.016,t+.27,.29,1,false)
   }
   const root=new T.Group();
   // Local Y is up. Parent to the lake so the planar reflection never samples itself.
   root.rotation.x=PI/2;root.position.set(x-lake.position.x,d+lake.position.z,0);lake.add(root);
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(style,3));geo.setIndex(idx);
   const uniforms={load:uniform(0),opened:uniform(0),fade:uniform(1)};
   const mat=new T.ShaderMaterial({vertexShader:warnVertex,fragmentShader:warningFragment,
     uniforms,extensions:{derivatives:true},vertexColors:true,depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true});
   mesh(geo,mat,root,false);
   return {root,x,d,net,uniforms,dispose(){lake.remove(root);geo.dispose();mat.dispose()}}
 }
 // Punch out exactly the perimeter triangulated above. The surrounding lake keeps
 // its original material, light, reflections and world-space texture coordinates.
 function puncture({x,d,net}){
   const intact=lake.geometry;
   uni.lakeCut.value.set(x,-d,1);
   const {width,height}=intact.parameters,w=width/2,h=height/2;
   const make=(a,b)=>new T.Vector2(a,b);
   const bounds=[make(-w,-h),make(w,-h),make(w,h),make(-w,h)];
   const edge=net.outer.map(p=>make(p.x+x-lake.position.x,d+lake.position.z-p.z));
   const tri=T.ShapeUtils.triangulateShape(bounds,[edge]).flat();
   const pos=[],uv=[];
   for(const {x,y} of [...bounds,...edge]){pos.push(x,y,0);uv.push(.5+x/width,.5+y/height)}
   lake.geometry=I.geometry(pos,tri,null,uv);
   return ()=>{lake.geometry.dispose();lake.geometry=intact;uni.lakeCut.value.z=0}
 }

 const shared=I.defs+`
 uniform sampler2D iceMap,fissures;
 uniform mat4 iceMatrix;
 uniform float age,mirror;
 varying vec3 vp,wp;
 vec3 sky(vec3 N,vec3 V,float wide){
   vec3 R=reflect(-V,N);
   vec3 c=horizon(R)*(.35+.43*max(0.,R.y));
   if(mirror>.5){
     vec4 proj=iceMatrix*vec4(wp,1.);
     vec2 q=.5+.5*proj.xy/proj.w+N.xz*wide;
     float rim=smoothstep(.35,.52,max(abs(q.x-.5),abs(q.y-.5)));
     c=mix(min(vec3(1.74),texture2D(iceMap,clamp(q,.001,.999)).rgb),c,rim);
   }
   return c+vec3(2.1,1.63,.84)*pow(max(0.,dot(R,sunDir)),88.);
 }
 void paint(vec3 c,float a){
    gl_FragColor=vec4(air(c,wp),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
 }`;
 const iceVert=`
 varying vec3 vp,wp,tint;
 void main(){
   tint=color;
   vp=vec3(uv,0.);
   wp=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`;
 const iceFrag=shared+`
 varying vec3 tint;
 void main(){
   vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));
   vec3 V=normalize(cameraPosition-wp);
   vec4 grit=texture2D(detail,vp.xy*.59);
   vec4 streak=texture2D(fissures,vp.xy*.147+.006*grit.xy);
   N=normalize(N+.032*(grit.rgb-.5));
   float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
   vec3 icy=vec3(.018,.085,.129)*(.64+.8*grit.g);
   float frost=tint.y*(.2+1.12*grit.r);
   vec4 fracture=texture2D(detail,vp.xy*2.49);
   frost*=.31+.89*fracture.g;
   float edge=clamp(tint.x*.985,0.,1.);
   float pocket=smoothstep(.633,.83,grit.r+.34*streak.b);
   float lines=dot(streak.rgb,vec3(.62,.51,.37));
   float stripe=.35+.65*abs(sin(tint.z*12.+grit.g*.57));
   vec3 quartz=mix(vec3(.027,.193,.276),vec3(.289,.77,.97),stripe*(.28+.64*fracture.a)*grit.g);
   vec3 c=mix(icy,quartz,edge);
   c+=vec3(.35,.73,.88)*(lines*.84+.18*pocket);
   c=mix(c,vec3(.74,.925,1.13),min(.98,frost+.23*pocket*edge));
   c*=.64+.56*max(0.,dot(N,sunDir))+.18*N.y;
   c+=vec3(.25,.52,.58)*smoothstep(.44,.83,fracture.r+.18*grit.r)*edge;
   c+=sky(N,V,.052)*(.065+.32*fres+.054*edge)*(1.-.34*frost);
   c+=vec3(.42,.74,.87)*fres*edge*.21;
   paint(c,1.);
 }`;
 function dynamic(geo,mat,root){
   const obj=mesh(geo,mat,root,false);
   obj.frustumCulled=false;return obj
 }
 function shader(vertexShader,fragmentShader,opt={}){
   return new T.ShaderMaterial({uniforms:{...uni,age},vertexShader,fragmentShader,
     side:T.DoubleSide,forceSinglePass:true,extensions:{derivatives:true},...opt})
 }
 function plates({root,net},r){
   // The chips and all the hinged prisms share one dynamic vertex buffer. Their polished upper faces reuse the lake shader.
   const positions=[],attr=[],uv=[],idx=[],tops=[],motions=[];
   function vertex(p,y,edge,frost,z){
     positions.push(p.x,y,p.z);attr.push(edge,frost,z);uv.push(p.x,p.z+y*.19);
     return positions.length/3-1
   }
   function strip(a,b,c,d){
     idx.push(a,b,c,b,d,c)
   }
   function plate(shape,thick,tint,motion,small=false){
     const start=positions.length/3;
     const center=shape.reduce((m,p)=>m.add(p),v()).divideScalar(shape.length);
     const inset=small?.18:.037;
     const cap=shape.map(p=>p.clone().lerp(center,inset));
     const n=shape.length,s=shape.map(()=>.79+.32*r());
     for(let i=0;i<n;i++)vertex(cap[i],0,tint,tint*.22+.024*r(),0);
     const tris=T.ShapeUtils.triangulateShape(cap.map(a2),[]);
     for(const [a,b,c] of tris)(small?idx:tops).push(start+a,start+c,start+b);
     for(let i=0;i<n;i++)vertex(cap[i],-thick,.83,.19,1);
     for(const tri of tris)idx.push(...tri.map(k=>start+n+k));
     for(let i=0;i<n;i++){
       const j=(i+1)%n;
       const a=vertex(cap[i],0,.62,.48,.06),b=vertex(cap[j],0,.62,.57,.06);
       const c=vertex(shape[i],-.13*thick*s[i],1,.78,.14),d=vertex(shape[j],-.13*thick*s[j],1,.65,.14);
       const e=vertex(shape[i],-.9*thick*s[i],1,.17,.88),f=vertex(shape[j],-.9*thick*s[j],1,.092,.88);
       strip(a,b,c,d);strip(c,d,e,f);strip(e,f,start+n+i,start+n+j)
     }
     motions.push({start,end:positions.length/3,cap:small?0:n,motion})
   }
   const axis=v(),q=new T.Quaternion(),shift=v(),origin=v(),pt=v();
   // A rotating plate pivots about the outer fracture at first. Only a few
   // remain wedged there, the rest slip under the water with a little rebound.
   for(let i=0;i<net.slabs.length;i++){
     const {shape,hinge:[a,b],core}=net.slabs[i];
     const anchor=a.clone().lerp(b,.5),ax=b.clone().sub(a).normalize();
     const loose=core||r()<.37;
     const delay=core?.014*r():.024+.078*r();
     const tilt=core?.47+1.21*r():loose?.33+.61*r():.15+.44*r();
     const raise=loose?0:.054+.167*r();
     const drift=(loose?.14:.04)*r(),spin=(r()-.5)*.27;
     const sink=core?.96:loose?.245+.24*r():0;
     plate(shape,.085+.06*r(),.11+.34*r(),t=>{
       const time=max(0,t-delay),k=sm(0,core?.286:.39,time);
       const free=sm(core?0:.11,core?.35:.46,time);
       const roll=tilt*k*(1.09+.14*sin(time*12));
       origin.copy(anchor);axis.copy(ax);axis.y+=spin*free;axis.normalize();
       q.setFromAxisAngle(axis,roll);
       shift.copy(anchor).multiplyScalar(1-drift*k);
       shift.y=k*(raise+.023*sin(time*15+i))+.052*sin(PI*k)-free*sink;
       return shift.y>-.63
     })
   }
   // Exposed cross section, from the sunlit, chipped rim down into the water.
   const edge=net.outer,base=positions.length/3;
   for(let i=0;i<edge.length;i++){
     const p=edge[i],a=p.clone().multiplyScalar(.975+.023*r());
     vertex(p,.0005,.95,.19+.61*r(),0);vertex(a,-.028*r()-.003,1,.18+.73*r(),.19);
     vertex(a,-.108-.056*r(),1,.08,1)
   }
   for(let i=0;i<edge.length;i++){
     const a=base+i*3,b=base+(i+1)%edge.length*3;
     strip(a,b,a+1,b+1);strip(a+1,b+1,a+2,b+2)
   }
   // Broad flat splinters launch from the break and land either on ice or in
   // the hole. Slow floating pieces stay low and pitch with the impact wave.
   for(let i=0;i<83;i++){
     const a=TAU*r(),b=a+(r()-.5)*.96,n=4+Math.floor(3*r());
     const onWater=i<23;
     const w=onWater?.045+.162*r()**2:.012+.077*r()**2;
     const face=Array.from({length:n},(_,j)=>{
       const p=rad(TAU*(j+.49*(r()-.5))/n,w*(.76+.64*r()));
       p.z*=.48;return p
     });
     const ray=rad(a,onWater?.76+.59*r():.21+.78*r());
     const vel=rad(b,onWater?.36*r():.31+2.36*r());
     const up=onWater?.21+.83*r():1.29+2.39*r();
     const start=.023+r()*(onWater?.265:.205);
     const ax=rad(b+1.2,1),spin=1+13*r(),phase=TAU*r();
     const yaw=new T.Quaternion().setFromAxisAngle(v(0,1,0),phase);
     const time=2*up/11.7;
     const outside=ray.clone().addScaledVector(vel,time).length()>1.55;
     const t0=w*(.23+.24*r());
     plate(face,t0,.48+.52*r(),t=>{
       if(t<start)return false;
       const u=t-start,fly=min(time,u);
       const bob=outside?.006:-.039+.018*sin(18*u+phase);
       const lift=fly*(up-5.85*fly);
       const spinAngle=sin(PI*fly/time)*spin*fly+.21*sin(u*8+phase);
       origin.set(0,0,0);q.setFromAxisAngle(ax,spinAngle).multiply(yaw);
       shift.copy(ray).addScaledVector(vel,fly+.23*max(0,u-time));
       shift.y=bob+lift+t0*.65;
       return true
     },true)
   }
   // Slivers of the crust left along the lip in irregular clusters.
   for(let i=0;i<15;i++){
     const originEdge=edge[Math.floor(r()*edge.length)];
     const yaw=Math.atan2(originEdge.z,originEdge.x);
     for(let j=0;j<3+4*r();j++){
       const w=.012+.073*r()**2,n=3+Math.floor(4*r());
       const spall=Array.from({length:n},(_,i)=>{
         const p=rad(TAU*(i+.53*(r()-.5))/n,w*(.74+.47*r()));
         p.z*=.62;return p
       });
       const offset=originEdge.clone().add(rad(yaw+PI/2,(r()-.5)*.22));
       const pitch=.06+.38*r(),fallIn=r()<.43,up=w*(.02+.42*r());
       offset.add(rad(yaw,fallIn?-.055-.17*r():.078*r()));
       const ax=rad(yaw,1);
       const spin=new T.Quaternion().setFromAxisAngle(v(0,1,0),TAU*r());
       plate(spall,w*.43,.85,t=>{
         if(t<.063)return false;
         origin.set(0,0,0);
         q.setFromAxisAngle(ax,pitch+sin(17*t+w)*.11).multiply(spin);
         shift.copy(offset);shift.y=up+(fallIn?-.046+.014*cos(15*t+j):0);
         return true
       },true)
     }
   }
   const geo=new T.BufferGeometry();
   const attrP=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
   geo.setAttribute('position',attrP);
   geo.setAttribute('color',new T.Float32BufferAttribute(attr,3));
   const normalData=new Float32Array(positions.length),N=v();
   for(let k=1;k<normalData.length;k+=3)normalData[k]=1;
   const normals=new T.BufferAttribute(normalData,3).setUsage(T.DynamicDrawUsage);
   geo.setAttribute('normal',normals);
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx.concat(tops));
   geo.addGroup(0,idx.length,0);geo.addGroup(idx.length,tops.length,1);
   dynamic(geo,[shader(iceVert,iceFrag,{vertexColors:true}),lake.material],root);
   return t=>{
     for(const {start,end,cap,motion} of motions){
       if(!motion(t)){
         origin.set(0,0,0);q.identity();shift.set(0,-2,0)
       }
       if(cap){
         N.set(0,1,0).applyQuaternion(q);
         for(let i=start;i<start+cap;i++)normals.setXYZ(i,N.x,N.y,N.z)
       }
       for(let i=start;i<end;i++){
         pt.fromArray(positions,3*i).sub(origin).applyQuaternion(q).add(shift);
         attrP.setXYZ(i,pt.x,pt.y,pt.z)
       }
     }
     normals.needsUpdate=attrP.needsUpdate=true
   }
 }

 const waterVert=`
   varying vec3 vp,wp;
   varying vec2 gradient;
   uniform float age;
   float wave(vec2 p){
     float r=length(p);
     float d=r+.029*sin(p.x*9.+p.y*7.)+.017*sin(p.y*15.);
     float a=d-2.78*(age-.105);
     float b=d-3.05*(age-.328);
     float c=length(p+vec2(.17,-.13))-2.32*(age-.486);
     float f=.048*cos(a*18.)*exp(-abs(a)*3.3)
       +.083*cos(b*14.)*exp(-abs(b)*3.1)
       +.043*cos(c*25.)*exp(-abs(c)*4.1);
     return -.053+(1.-smoothstep(.85,1.33,r))*f;
   }
   void main(){
     vp=position;
     vp.y=wave(vp.xz);
     gradient=(vec2(wave(vp.xz+vec2(.013,0.)),wave(vp.xz+vec2(0.,.013)))-vp.y)/.013;
     wp=(modelMatrix*vec4(vp,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`;
 const waterFrag=shared+`
   varying vec2 gradient;
   void main(){
     vec3 V=normalize(cameraPosition-wp);
     float r=length(vp.xz);
     vec2 p=vp.xz+.15*age*vp.xz/(r+.1);
     vec4 drift=texture2D(detail,.68*p+vec2(.09,.063)*age);
     vec4 chop=texture2D(detail,1.24*vp.xz+.012*drift.xy-vec2(.11,.025)*age);
     vec4 micro=texture2D(detail,2.63*vp.xz+.011*chop.xy+vec2(.072,-.127)*age);
     vec2 slope=gradient+.39*(drift.rg-.5)+.39*(chop.gb-.5)+.28*(micro.rb-.5);
     vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
     float k=pow(1.-clamp(dot(N,V),0.,1.),3.);
     float scatter=.051+.083*drift.g+.096*smoothstep(.67,1.64,r);
     vec3 base=mix(vec3(.0015,.019,.029),vec3(.014,.184,.19),scatter);
     vec3 reflection=sky(N,V,.156);
     vec3 c=base+reflection*(.071+.62*k+.115*max(0.,slope.y));
     vec3 R=reflect(-V,N);
     c+=vec3(.078,.112,.118)*smoothstep(.67,1.,R.y)+vec3(.13,.26,.28)*smoothstep(.58,.89,max(0.,-slope.y));
     float crest=smoothstep(-.055,.019,vp.y);
     float wake=crest*smoothstep(.54,.87,micro.g+.34*(drift.b-.48));
     float foam=smoothstep(.67,.87,micro.r+chop.g*.24)*smoothstep(.06,.37,age)
         *(1.-smoothstep(.3,1.28,r))*(1.-smoothstep(.67,1.28,age));
     c+=vec3(.31,.73,.76)*(wake*.49+foam*.38);
     c+=vec3(.011,.052,.059)*crest;
     paint(c,1.);
   }`;
 const sprayVert=`
   varying vec3 vp,wp;
   varying vec2 edge;
   uniform float age;
   attribute vec4 flight;
   void main(){
     float t=max(0.,age-flight.w);
     vp=position+t*flight.xyz;
     vp.y-=5.73*t*t;
     edge=uv;
     wp=(modelMatrix*vec4(vp,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`;
 const sprayFrag=shared+`
   varying vec2 edge;
   void main(){
     vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));
     vec3 V=normalize(cameraPosition-wp);
     float grazing=pow(1.-clamp(dot(N,V),0.,1.),2.);
     vec4 tex=texture2D(detail,vp.xz*.95+vp.y*vec2(.17,-.29)-age*vec2(.12,.15));
     float drop=step(edge.x,-.01);
     float thread=max(drop,smoothstep(.64,1.,edge.y+.24*(tex.g-.5)));
     float tip=smoothstep(.048,.68,vp.y);
     float haze=.074+.39*thread+.42*grazing+.17*tip;
     vec3 c=mix(vec3(.035,.211,.293),vec3(.74,1.18,1.39),haze);
     c+=sky(N,V,.083)*(.28+.48*grazing);
     float alpha=mix(.168,.85,drop)+.33*grazing+.24*thread;
     float mist=texture2D(detail,2.7*vp.xz+vp.y*vec2(.6,.91)-.45*age).b;
     alpha*=mix(.34,1.,max(drop,smoothstep(.32,.61,mist+.16*tex.g-.13*edge.y)));
     alpha*=smoothstep(-.057,.036,vp.y);
     paint(c,min(1.,alpha));
   }`;
 function water(root,r){
   const low=I.settings.quality==='low',res=low?49:79;
   const grid=I.surface(res,res,(u,w)=>[(u-.5)*4.6,0,(w-.5)*4.6],true);
   dynamic(grid,shader(waterVert,waterFrag),root);
   const P=[],F=[],uv=[],indices=[],jets=[];
   function add(p,vel,delay,u,h){
     P.push(p.x,p.y,p.z);F.push(vel.x,vel.y,vel.z,delay);uv.push(u,h);
     return P.length/3-1
   }
   function drop(p,vel,delay,size){
     const n=P.length/3;
     const s=v(size,0,0),f=v(0,0,size),dy=v(0,size*(1.07+1.21*r()),0);
     for(const d of [s,f,s.clone().negate(),f.clone().negate(),dy,dy.clone().negate()]){
       add(p.clone().add(d),vel,delay,-1,1)
     }
     for(let j=0;j<4;j++)indices.push(n+j,n+(j+1)%4,n+4,n+(j+1)%4,n+j,n+5)
   }
   // Discrete curved sheets rise between the plates. Their crests separate into
   // ballistic beads. The second impact follows the character's descent.
   for(let i=0;i<(low?26:38);i++){
     const pass=i<(low?10:14),delay=(pass?.089:.279)+r()*(pass?.16:.21);
     const a=TAU*r(),radius=.29+.44*r(),span=.125+.43*r();
     const h=pass?.96+1.41*r():1.65+1.75*r(),speed=.41+1.33*r(),tilt=(r()-.5)*.79;
     const rows=6,cols=10+Math.floor(5*r());
     for(let j=0;j<=cols;j++){
       const t=j/cols,b=a+span*(t-.5),p=rad(b,radius+.053*r());
       p.y=-.105;
       const height=h*(.42+.56*sin(PI*t)+.078*sin(TAU*t*3)+.096*(r()-.5));
       for(let k=0;k<=rows;k++){
         const s=k/rows,vel=rad(b+tilt*s+.021*sin(s*6.2+5*t),speed*(.25+.84*s*s+.157*sin(PI*s)));
         vel.y=height*s;
         const q=add(p,vel,delay,t,s);
         if(k&&j)indices.push(q,q-1,q-rows-1,q-rows-1,q-1,q-rows-2)
       }
       if(r()>.74)continue;
       const vel=rad(b+tilt+(r()-.5)*.96,speed*(.88+.71*r()));
       vel.y=height*(1.07+.33*r());
       // Add drops after the entire sheet so its indices stay contiguous.
       jets.push([p,vel,delay,.004+.012*r()**2]);
       if(r()>.67)jets.push([p,vel.clone().multiplyScalar(1.18),delay+.036,.0019+.0063*r()]);
     }
   }
   for(const jet of jets)drop(...jet);
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
   geo.setAttribute('flight',new T.Float32BufferAttribute(F,4));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
   dynamic(geo,shader(sprayVert,sprayFrag,{transparent:true,depthWrite:false}),root)
 }

 function release(){
   if(fall){
     fall.restore();
     for(const o of fall.root.children){
       o.geometry.dispose();
       for(const m of [].concat(o.material))if(m!==lake.material)m.dispose()
     }
     fall=null
   }
   crack?.dispose();trail?.dispose();crack=trail=null
 }
 function newCrack(x,d){
   trail?.dispose();trail=crack;
   crack=warning(x,d);crack.uniforms.fade.value=0
 }
 I.iceBreak=(x,d)=>{
   if(fall)release();
   if(!crack||hypot(crack.x-x,crack.d-d)>.54)newCrack(x,d);
   trail?.dispose();trail=null;
   crack.uniforms.fade.value=crack.uniforms.opened.value=crack.uniforms.load.value=1;
   age.value=0;
   const root=new T.Group(),random=rng(graphSeed(x,d)+337);
   crack.root.add(root);
   const restore=puncture(crack),update=plates({root,net:crack.net},random);
   water(root,random);update(0);
   fall={root,restore,update}
 };
 function strain(dt){
   if(fall){age.value+=dt;fall.update(age.value);return}
   const g=I.game;
   if(!g||g.danger<=0||g.loss){
     if(crack)release();
     return
   }
   // Leave cracked footprints fixed to the lake even if the player keeps moving.
   if((!crack||hypot(g.x-crack.x,g.d-crack.d)>.435)&&I.isLake(g.x,g.d)&&I.safeGap(g.x,g.d)>0){
     const step=min(.099,.335/max(.1,hypot(g.vx,g.vd)));
     newCrack(g.x+g.vx*step,g.d+g.vd*step)
   }
   if(crack){
     crack.uniforms.load.value=clamp(g.danger);
     crack.uniforms.fade.value=min(1,crack.uniforms.fade.value+dt*8.44)
   }
   if(trail&&(trail.uniforms.fade.value-=dt*3.8)<=0){trail.dispose();trail=null}
 }

I.clearShards=()=>{release();pieces.visible=false;pieces.count=0;shards.length=0};
I.fallShards=dt=>{
 strain(dt);
 if(!pieces.visible)return;
 let n=0;
 for(let s of shards){
   s.age+=dt;
   if(s.age<0||s.age>s.life)continue;
   s.vy-=dt*15;s.y+=s.vy*dt;s.x+=s.vx*dt;s.d+=s.vd*dt;
   let h=floorY(s.x,s.d)+.55*s.k;
   if(s.y<h&&s.vy<0){
      s.y=h;s.vy*=-.21;s.vx*=.55;s.vd*=.55;s.omega*=.51
   }
   let q=s.k*(1-sm(s.life-.49,s.life,s.age));
   tmp.position.set(s.x,s.y,-s.d);tmp.rotation.set(s.a+=s.omega*dt,s.b+=s.omega*dt*.59,s.c+=s.omega*dt*.267);
   tmp.scale.set(q*.74,q*1.31,q);tmp.updateMatrix();pieces.setMatrixAt(n++,tmp.matrix)
 }
 pieces.count=n;pieces.visible=n>0||shards.some(p=>p.age<0);pieces.instanceMatrix.needsUpdate=true
}
})();

