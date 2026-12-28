'use strict';
(()=>{
const I=Ice,{T,v,rgb,TAU,PI,noise,fb,clamp,rng,sm,mix,abs,min,max,road,alt,width,sin,cos,height,floorY,group,mesh,surface,std,flat,Solid}=I;
const camps=[[-3.32,24.22],[-6.81,62.32],[-8.44,109.1],[5.24,207.58],[9.51,316.3],[3.5,415.76]];
I.travel=id=>{
 const g=I.game;
 if(g.scene!=='play'||g.stage!==7||g.paused||!camps[id])return;
 I.save();
 const [x,d]=camps[id],pin=g.pin;
 I.reset({...g.save,x,d,yaw:0,pitch:.202,facing:PI});
 I.scene('play');g.pin=pin;g.ending=10.2;g.reveal=5;g.target=I.goal();if(pin>=0&&g.target)g.steer=.49;
 g.arrival=1.2;
 I.notify('已抵达营地 · '+I.campNames[id],3.36);
 I.save()
};
I.campPoints=camps;
I.campNames=['雪谷旧营地','狼踪雪坡','湖畔火塘','蓝冰回廊','风雪山脊','极光谷地'];
// A 3D field model of the same valley. The transverse scale and mountain
// relief are exaggerated so both sides of the lake remain legible at 300 px.
function relief(){
 const ar=new T.Group(),seed=rng(5271);
 const slate=rgb(0x19394e),shade=rgb(0x436279),white=rgb(0xe6f7fe),ice=rgb(0x54c7dd),water=rgb(0x055879),dark=rgb(0x142735),deep=rgb(0x071b2d),stone=rgb(0x234557),gold=rgb(0xc09353);
 const rough=std(0xffffff,{vertexColors:true,side:T.DoubleSide,flatShading:true,roughness:.83});
 const scaleX=.01034,scaleD=.00454,X=75,nx=112,nz=163;
 const pos=(x,d,offset=0)=>{
   const gap=abs(x-road(d)),u=gap/width(d);
   let k=sm(13.2,60,gap),r=I.ridge(x*.039,d*.023,4);
   let brim=sm(.29,1.14,u)*sm(90,48,gap),mountain=sm(16,51,gap+.18*abs(alt(d)-23));
   const basin=I.span(d,115,197,7)*sm(40,29,gap);
   let y=(alt(d)-18)*.00638+.043*(noise(x*.081,d*.053)-.48);
   const strata=(.50+sin(.05*d+x*.026)*.19+.32*noise(x*.074,.043*d));
   y+=(.18*brim+.27*k)*(.31+.76*r*r)*strata*mountain;
   y+=.11*mountain*(.47+noise(x*.16,d*.069))*(.24+.86*r)*brim;
   return v(x*scaleX,mix(y,-.096,basin)+offset,-(d-230)*scaleD)
 };
 const deform=(u,w)=>{
   let d=mix(-11,486,w),x=mix(-X,X,u);
   x+=8.2*(noise(d*.029,u*6.8)-.54)+road(d)*.28;
   return [x,d+11.4*(noise(x*.11,d*.064)-.5)]
 };
 const map=[];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const [x,d]=deform(i/nx,j/nz);map.push({p:pos(x,d),x,d})
 }
 const sample=(i,j)=>map[min(nx,max(0,i))+min(nz,max(0,j))*(nx+1)].p;
 const top=surface(nx,nz,(u,w,i,j)=>{
   const {x,d,p}=map[i+j*(nx+1)];
   const crag=Math.hypot(sample(i+1,j).y-sample(i-1,j).y,sample(i,j+1).y-sample(i,j-1).y);
   let gap=abs(x-road(d));
   const n=noise(x*.147,d*.081),k=clamp(.5+.29*n-.21*noise(x*.19,d*.16)+.79*p.y);
   const c=shade.clone().lerp(white,k);
   if(d>=112&&d<201&&gap<34+5*n){
     const path=I.safeGap(x,d);
     c.copy(water).lerp(ice,.28*n+.52*sm(8,-3,path));
     c.lerp(white,.26*sm(.9,-2.7,path)+.5*sm(28,37,gap));
   }else{
     c.lerp(slate,.97*sm(.03,.114,crag+.031*(n-.5)));
     if(d>204&&d<316&&gap<26)c.lerp(ice,.37);
     if(gap>34)c.lerp(white,sm(.114,.265,p.y)*sm(.14,.038,crag)*.79)
   }
   // Bake the topography's occlusion, including ridges cast into the pass.
   let cover=0;
   for(let l=1;l<=13;l++)cover=max(cover,(sample(i-l,j-l).y-p.y)/(l*.03));
   c.multiplyScalar((.83+.23*n)*mix(1.,.43,sm(.26,1.41,cover)));
   return [p.x,p.y,p.z,c.r,c.g,c.b]
 });
 mesh(top,rough,ar,false);
 // Basalt under snow, a compressed layer of blue ice and a bronze-coloured rim.
 const tiers=[0,.079,.13,.42,.59,.612,.733,.764,.87,.918,1];
 for(let s=0;s<4;s++){
   let horizontal=s<2;
   const skirt=surface(horizontal?nx:nz,tiers.length-1,(u,w,i,j)=>{
     const [x,d]=horizontal?deform(u,s):deform(s-2,u),p=pos(x,d);
     const h=tiers[j];
     const dyes=[white,shade,slate,stone,water,ice,slate,dark,dark,gold,deep];
     const c=dyes[j].clone().multiplyScalar(.64+.48*noise(u*52,w*13));
     let width=1.-.033*h-.02*sm(.918,1,h);
     return [p.x*width,mix(p.y,-.278,h),p.z*width,c.r,c.g,c.b]
   });
   mesh(skirt,rough,ar,false);
 }
 const props=new Solid(),wood=rgb(0x48201a),bark=rgb(0x321c1c),spruce=rgb(0x173b41);
 const shadow=(p,r,depth)=>{
   props.rod(p.clone().add(v(0,-depth,0)),p.clone().add(v(0,.009,0)),r*1.08,r,slate,shade,9)
 };
 // Curtain of crushed glacier fragments with jagged crowns.
 for(let side of [-1,1])for(let i=0;i<58;i++){
   const d=95+i*3.85,x=road(d)+side*(d<209?39+seed()*12:13+19*seed());
   const p=pos(x,d),h=.066+seed()**2*.17;
   const r=.024+.019*seed();
   const q=p.clone().add(v((seed()-.5)*.046,h*.78,.014*seed()));
   props.rod(p.add(v(0,-.029,0)),q,r*1.2,r,slate,ice,6);
   props.rod(q,q.clone().add(v(.02*seed(),.24*h,0)),r,.012,ice,white,6)
 }
 for(let i=0;i<492;i++){
   const d=-1+seed()*469,x=road(d)+(seed()-.5)*117;
   if(abs(x-road(d))<8||d>110&&d<309||d>326&&d<399||noise(x*.062,d*.044)<.44)continue;
   if(camps.some(([a,b])=>Math.hypot(x-a,(d-b)*.47)<6))continue;
   const p=pos(x,d),h=.043+seed()*.095;
   props.rod(p.clone().add(v(0,-.013,0)),p.clone().add(v(0,h*.52,0)),h*.068,h*.04,bark,wood,5);
   for(let j=0;j<3;j++){
     const r=h*(.277-.045*j);
     props.rod(p.clone().add(v(0,h*(.12+j*.227),0)),p.clone().add(v(0,h*(.69+j*.213),0)),r,.0002,spruce,j===2?white:shade,6)
   }
 }
 // Small tents, with darker doorways and crossed sticks on the ridge.
 for(let [x,d,h] of [[-10,24,1],[-15,28,.77],[15,207,.73],[18,443,1.1],[26,450,.91]]){
   const p=pos(x,d);shadow(p,.072*h,.009);
   let q=p.clone().add(v(0,h*.132,0));
   props.rod(p,q,.063*h,.009*h,rgb(0x6d3826),rgb(0xe7bf7f),9);
   props.rod(p.clone().add(v(0,0,.054*h)),p.clone().add(v(0,h*.079,.024*h)),.02*h,.006,bark,wood,5);
   for(let s of [-1,1])props.rod(q,q.clone().add(v(s*.013,.03,.002)),.003,.002,wood,wood,4)
 }
 // Tiny profiles cut like ivory carvings. They share the life-size herd's
 // sloped haunch, high shoulders and two rising tusks.
 const animal=(x,d,s,dir)=>{
   const p=pos(x,d,.006);
   const point=(u,h,b=0)=>p.clone().add(v(dir*u*s,h*s,b*s));
   const amber=rgb(0x6b3824),wool=rgb(0x34191b),bone=rgb(0xffebb7);
   for(let a of [-1,1]){
      for(let b of [-1,1])props.rod(point(.024*a,0,.014*b),point(.024*a,.042,.014*b),.01*s,.012*s,wool,amber,5);
      let tip=point(.073,.031,.01*a);
      props.rod(point(.05,.047,.009*a),tip,.004*s,.0026*s,bone,bone,5);
      props.rod(tip,point(.079,.054,.011*a),.003*s,.0002,bone,bone,5)
   }
   props.rod(point(-.04,.045),point(.023,.058),.024*s,.031*s,wool,amber,8);
   props.rod(point(.03,.059),point(.053,.047),.022*s,.014*s,amber,wool,8);
   props.rod(point(.055,.047),point(.057,.012),.009*s,.005*s,wool,wool,6);
   props.rod(point(.057,.012),point(.068,.016),.005*s,.003*s,wool,amber,6)
 };
 animal(-16,451,1.27,1);animal(-4,445,.68,-1);animal(24,31,1.33,-1);
 mesh(props.geo(),rough,ar,false);
 const thread=(xAt,d0,d1,w)=>{
    const trail=[];
    for(let d=d0;d<=d1;d+=1.5)trail.push(pos(xAt(d),d,.022));
    const path=new T.CatmullRomCurve3(trail);
    const line=new T.TubeGeometry(path,trail.length,w,6,false);
    const material=flat(0xffd489,{toneMapped:false});
    mesh(line,material,ar,false)
 };
 thread(d=>d<56?I.trackAt(d):d>115&&d<204?I.safeX(d):road(d),0,465,.0074);
 thread(I.spurX,128,170,.0041);
 const pins=[];
 for(let [x,d] of camps){
   const p=group(0,0,0,ar);p.position.copy(pos(x,d,.025));
   const pole=mesh(new T.CylinderGeometry(.004,.007,.102,6),flat(0xffddad),p,false);pole.position.y=.049;
   const flag=mesh(new T.OctahedronGeometry(.034),flat(0xffb75a,{toneMapped:false}),p,false);flag.position.y=.115;
   const aura=I.glow(p,0,.115,0,.219,0xffbc68,.81);
   pins.push({flag,pole,aura})
 }
 const marker=group(0,0,0,ar);
 const pin=mesh(new T.OctahedronGeometry(.046),flat(0xff5432,{toneMapped:false}),marker,false);pin.scale.y=1.66;
 const glow=I.glow(marker,0,0,0,.237,0xff541d,.85);
 const ring=mesh(new T.TorusGeometry(.069,.007,6,32),flat(0xffd097,{toneMapped:false}),marker,false);ring.rotation.x=PI/2;ring.position.y=-.081;
 ar.pins=pins;
 ar.refresh=(s,t,hot)=>{
   marker.position.copy(pos(s.x??0,s.d??0,.133+.012*Math.sin(t*3)));
   pin.rotation.y=t;
   pins.forEach(({flag,pole,aura},i)=>{
     const active=hot===i;
     aura.visible=s.stage>i||active;
     aura.material.opacity=active?1:.62+.11*sin(t*2.2+.53*i);
     flag.scale.setScalar(active?1.57:1);
     flag.material.color.set(active?0xfff7da:s.stage>i?0xffc064:0x526782);
     pole.material.color.set(s.stage>i?0xffddb0:0x41536b)
   })
 };
 return ar
}
I.miniature=relief;
})();
