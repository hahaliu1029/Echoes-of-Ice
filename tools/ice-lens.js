// Settled views at the gallery edges, including the shoulder opposite
// an upcoming bend. Cast against real double-sided triangles to measure
// foreground obstruction before the emergency dither runs.
const label=await js('window.lensTag||"arch"');
await js('window.lensTrial='+function(){
 const I=Ice,g=I.game,C=I.camera,V=I.v,{abs,cos,sin,PI,min,max,hypot,atan2}=Math;
 const round=x=>+x.toFixed(3),ray=V(),P=V(),N=V();
 I.reset({x:12,d:297,yaw:0,stage:5,guarded:true,pitch:.18,song:[0,1,2],order:[0,1,2],heard:true});
 I.scene('play');C.aspect=window.innerWidth/window.innerHeight;g.t=7.04;g.paused=true;I.render(.06);
 function settle(p,yaw=0,pitch=.18,range=4.43){
   const [d,k]=p,x=I.road(d)+k*I.width(d);
   if(yaw==='aim'){
     let dest=d<249?min(256,d+9.88):d>281?min(316,d+9.26):265.6;
     yaw=atan2(I.road(dest)-x,dest-d)
   }
   Object.assign(g,{x,d,y:I.floorY(x,d),yaw,pitch,dist:range,facing:PI-yaw,stage:d<282?4:5,manual:0,steer:0});
   g.song=d<282?[0,1]:[0,1,2];g.open=d<282?0:1;g.gateFlash=0;
   I.gate.visible=false;
   for(let j=0;j<10;j++)I.update(1/60);
   g.x=+g.x;g.d=+g.d;g.sceneTime=0;g.target=I.goal();g.vx=g.vd=0;
   g.cub.x=g.x-1.81*cos(yaw)*Math.sign(k);g.cub.d=g.d+.09;
   I.groundVisibility(g.d);I.followCamera(.03);g.sceneTime=2;
   for(let i=0;i<5;i++)I.followCamera(.25);
   C.updateMatrixWorld();return yaw
 }
 function check(full=false){
   const o=C.position,types={};let count=0,eye=0;
   for(let i of full?[-1,0,1]:[0])for(let h of full?[.24,1.02,1.74]:[1.04]){
     P.set(g.x+.335*i*cos(g.yaw),g.y+h,-g.d+.335*i*sin(g.yaw));
     ray.subVectors(o,P);
     const len=ray.length();if(i===0&&h>.8&&h<1.3)eye=len;
     const hit=I.photoRoom.cast(P,ray.normalize(),len,0,true);
     if(hit<len-.066){count++;let type=I.photoRoom.info.object;types[type]=(types[type]||0)+1}
   }
   const aim=N.set(g.x,g.y+1.04,-g.d).project(C);
   return {hit:count,types,eye:round(eye),ax:round(aim.x),ay:round(aim.y)}
 }
 const view=(p,yaw,pitch,range)=>{let a=settle(p,yaw,pitch,range);const clip=check(true);
   if(yaw==='aim'){
     I.updateBodies(g.t,.034);const h=g.hero.torch.getWorldPosition(P);
     ray.subVectors(C.position,h);const length=ray.length();
     const free=I.photoRoom.cast(h,ray.normalize(),length,.04,true);
     if(free<length-.09)clip.torch=I.photoRoom.info.object;
     if(I.stoneWalls.gap(h.x,-h.z,h.y)<0)clip.touch=true
   }
   return {...clip,p,yaw:round(a),facing:yaw,pitch,range,x:round(g.x),d:round(g.d),cam:C.position.toArray().map(round),target:round(I.dist(I.camps[4]))}};
 window.iceGrid=(a,b)=>{
   let data=[];
   for(let d=a;d<b;d+=1){
     for(let k of [-.69,-.54,.0,.54,.69]){
       for(let [yaw,pitch,range] of [['aim',.185,4.43],['aim',.31,6.81],[0,.188,4.43],[-Math.sign(k)*1.49,.23,5.44],[2.87,.07,4.4]]){
         const r=view([d,k],yaw,pitch,range);data.push(r)
       }
     }
   }
   return data
 };
 window.icePose=(p,yaw='aim',pitch=.185,range=4.43)=>{
   const obj=view(p,yaw,pitch,range);I.render(.18);return obj
 };
 window.iceCheck=check
});
await js('lensTrial()');
let rows=[];
for(let i=216;i<316;i+=10)rows.push(...await js('iceGrid('+i+','+(i+10)+')'));
function brief(items){
 const types={};let major=0,short=0,miss=0;
 for(let r of items){
   if(r.hit>=4)major++;
   if(r.eye<1)short++;if(Math.max(Math.abs(r.ax),Math.abs(r.ay))>.83)miss++;
   for(let [t,n] of Object.entries(r.types))types[t]=(types[t]||0)+n
 }
 return {n:items.length,flameHidden:items.filter(o=>o.torch).length,intersections:items.filter(o=>o.touch).length,major,short,miss,obstructed:items.filter(t=>t.hit>0).length,types}
}
const all=brief(rows),aim=brief(rows.filter(r=>r.facing==='aim'&&r.range<5)),exit=brief(rows.filter(r=>r.p[0]>=289&&r.facing==='aim'));
const match=rows.filter(r=>r.facing==='aim'&&r.p[1]>.49&&r.range<5&&r.p[0]>=294).sort((a,b)=>b.hit-a.hit||Math.abs(a.target-44)-Math.abs(b.target-44));
console.log(all,aim,exit,match[0]);
await writeFile('qa/'+label+'.json',JSON.stringify({all,aim,exit,match:match.slice(0,5),flagged:rows.filter(r=>r.torch||r.touch||r.hit>0||r.eye<1||Math.max(Math.abs(r.ax),Math.abs(r.ay))>.83)},null,1));
for(let [i,p] of [[6,[231,.69]],[7,[303,-.69]],[8,[315,-.69]],[9,[217,-.69]],[10,[264,.54]],[11,[274,0]],[0,[307,.69]],[1,[305,.69]],[2,[306,.54]],[3,[299,.69]],[4,[301,-.69]],[5,[236,-.69]]]){
 await js('icePose('+JSON.stringify(p)+')');await wait(105);await shot(label+'-'+i+'.jpg')
}
