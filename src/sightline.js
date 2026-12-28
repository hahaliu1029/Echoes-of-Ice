'use strict';
// Collision tests for the still camera. Keep lightweight world bounds in
// depth buckets and test the actual double-sided triangles only on a hit.
// In particular the cloth between the supports of a dwelling is solid.
(()=>{
const I=Ice,{T,v,max,min,abs,clamp,floor,sqrt,game:g}=I;
const dummy=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({side:T.DoubleSide}));
const buckets=Array.from({length:72},()=>[]);
const deferred=[];
const cell=d=>clamp(floor(d/10)+6,0,buckets.length-1);
const add=(o)=>{
  const b=o.box;
  for(let j=cell(-b.max.z);j<=cell(-b.min.z);j++)buckets[j].push(o)
};
const ray=new T.Raycaster(),hits=[],reach=new T.Box3(),start=v(),last=v(),side=v(),lift=v(),up=v(0,1,0);
let initialized=false,serial=0;
function addShape(geometry,matrix,type,root){
 if(!geometry.boundingBox)geometry.computeBoundingBox();
 const box=geometry.boundingBox.clone().applyMatrix4(matrix).expandByScalar(.003);
 add({box,geometry,matrix,type,root})
}
function register(part,type){
 part.updateWorldMatrix(true,true);
 part.traverse(o=>{
   if(!o.isMesh||o.material.transparent)return;
   addShape(o.geometry,o.matrixWorld.clone(),type,part)
 })
}
function glacier(o){
 // The vault runs for ninety metres. Divide its index into short strips,
 // keeping a shared position buffer, for repeated low-angle orbits.
 o.updateWorldMatrix(true,false);
 const geo=o.geometry,p=geo.attributes.position,index=geo.index;
 if(!index)return register(o,'vault');
 const windows=new Map(),pt=v();
 for(let i=0;i<index.count;i+=3){
   const key=floor(p.getX(index.getX(i))/6)+256*floor(p.getZ(index.getX(i))/6);
   let page=windows.get(key);
   if(!page){page={index:[],bound:new T.Box3()};windows.set(key,page)}
   for(let j=0;j<3;j++){
     const k=index.getX(i+j);page.index.push(k);
     page.bound.expandByPoint(pt.fromBufferAttribute(p,k))
   }
 }
 for(let page of windows.values()){
   const part=new T.BufferGeometry();part.setAttribute('position',p);part.setIndex(page.index);
   part.boundingBox=page.bound;part.boundingSphere=page.bound.getBoundingSphere(new T.Sphere());
   addShape(part,o.matrixWorld.clone(),'vault',o)
 }
}
function init(){
 if(initialized)return;
 initialized=true;
 for(const b of I.batches){
   const type=b.mat===I.ice?'ice':b.mat===I.rock?'rock':b.mat===I.rimeMat?'drip':b.mat===I.firMaterial?'fir':'';
   if(!type)continue;
   let canopy;
   if(type==='fir'){
      // Fit one tapered hull per tree variant. A smooth envelope keeps the
      // arm from darting back and forth between individual sprays of needles.
      const p=b.options[0][0].attributes.position;
      let r=.15;
      for(let k=0;k<p.count;k++){
         const t=clamp((p.getY(k)+.031)/1.125);
         if(t>.823)continue;
         r=max(r,(Math.hypot(p.getX(k),p.getZ(k))-.029*t)/(1-t))
      }
      canopy=new T.CylinderGeometry(.03,r*1.037,1.125,16).translate(0,.5315,0);
   }
   for(const o of b.items){
     if(o.h<.255&&o.r<.28)continue;
     if(type==='fir'){
        addShape(canopy,o.m,type)
     }else addShape(b.options[0][0],o.m,type)
   }
 }
 for(const o of I.shelters)register(o.root,'hide');
 for(const o of I.racks)register(o.root,'rack');
 for(const o of I.keys)register(o.sigil,'stone');
 for(const o of I.relics){
   o.root.updateWorldMatrix(true,true);
   for(const a of o.root.children)if(a.isMesh&&a!==o.site&&!a.material.transparent)addShape(a.geometry,a.matrixWorld.clone(),'plinth')
 }
 for(const o of [I.vault,...I.glacierWalls])glacier(o);
 // The dynamic gate and calving meshes do not go into static buckets.
 for(const o of I.gate.children)if(o.isMesh)deferred.push(o)
}
const candidates=[],centred=v(),point=v(),delta=v();
const info={object:'',limit:0,actual:0};
function cast(origin,dir,length,pad=.18,report=false){
 init();
 const end=last.copy(origin).addScaledVector(dir,length+pad);
 reach.makeEmpty().expandByPoint(origin).expandByPoint(end).expandByScalar(pad+.1);
 const lo=cell(-reach.max.z),hi=cell(-reach.min.z);
 candidates.length=0;serial++;
 for(let k=lo;k<=hi;k++){
   for(const obj of buckets[k]){
     if(obj.done===serial||obj.root&&!obj.root.visible)continue;
     if(!reach.intersectsBox(obj.box))continue;
     obj.done=serial;candidates.push(obj)
   }
 }
 side.crossVectors(dir,up);
 if(side.lengthSq()<1e-8)side.set(1,0,0);
 side.normalize();lift.crossVectors(side,dir);
 let d=length+.001,limit='';
 function evaluate(geometry,matrix,type){
    dummy.geometry=geometry;dummy.matrixWorld.copy(matrix);
    hits.length=0;dummy.raycast(ray,hits);
    for(const h of hits){
       const r=h.distance-pad-.052;
       if(r<d){d=r;limit=type;ray.far=d+pad+.052}
    }
 }
 const probe=(a,b)=>{
   start.copy(origin).addScaledVector(side,a*pad).addScaledVector(lift,b*pad);
   ray.set(start,dir);ray.near=.012;ray.far=d+pad+.052;
   for(const obj of candidates){
     if(!ray.ray.intersectBox(obj.box,point))continue;
     evaluate(obj.geometry,obj.matrix,obj.type)
   }
   if(I.gate.visible&&hi>=cell(279)&&lo<=cell(286)){
     I.gate.updateWorldMatrix(true,true);
     for(let panel of deferred)if(panel.visible)evaluate(panel.geometry,panel.matrixWorld,'gate')
   }
 };
 probe(0,0);
 if(pad>.1){probe(1,.51);probe(-1,.51);probe(1,-.61);probe(-1,-.61)}
 if(report){info.object=limit;info.limit=d}
 return min(length,max(.035,d))
}
const root=v(),safe=v(),optical=v(),body=v(),head=v();
function bind(point){
 root.copy(point);info.object='';info.limit=info.actual=0
}
// Find the smallest lift clearing the whole line of sight. Raising just
// the endpoint on sloping ground could hide the subject behind the crest.
function clearSlope(eye,dir,extent,pad){
 const h=Math.hypot(dir.x,dir.z);
 if(h<.001)return;
 const a=dir.x/h,b=-dir.z/h;
 const run=extent*h;
 let slope=dir.y/h;
 for(let i=.19;i<run+.19;i+=.19){
    const u=min(run,i);
    const surface=I.floorY(eye.x+u*a,-eye.z+u*b);
    slope=max(slope,(surface+pad-eye.y)/max(.01,u))
 }
 dir.set(a,slope,-b).normalize()
}
function solve(eye,sight,wanted){
 optical.copy(sight).negate();
 // Recheck the floor at the limited radius, including the near plane.
 const pad=.287;
 let r=cast(eye,optical,wanted,.185,true);
 for(let pass=0;pass<7;pass++){
   const old=optical.y;
   clearSlope(eye,optical,r,pad);
   if(abs(optical.y-old)<.00001)break;
   r=cast(eye,optical,pass===6?r:wanted,.185,true)
 }
 return r
}
function fit(eye,sight,wanted){
 eye.y=max(eye.y,I.floorY(eye.x,-eye.z)+.31);
 // Bound a pan before the subject point can get lost inside a wall.
 delta.subVectors(eye,root);let displacement=delta.length();
 if(displacement>.05){
    delta.normalize();
    const h=cast(root,delta,displacement,.085);
    if(h<displacement)eye.copy(root).addScaledVector(delta,h)
 }
 eye.y=max(eye.y,I.floorY(eye.x,-eye.z)+.31);
 let r=solve(eye,sight,wanted);
 const lower=min(wanted,1.18);
 if(r<lower){
   // Keep the subject close to the original aim if the pan sinks into a
   // relic stand. Try lifting over it, then retreat towards the source.
   body.copy(eye);safe.copy(optical);
   let limit=info.object;
   for(let i=1;i<=9&&r<lower;i++){
     head.copy(body);
     if(i<=6)head.y+=i*.199;
     else head.lerp(root,(i-6)/3);
     head.y=max(head.y,I.floorY(head.x,-head.z)+.31);
     let test=solve(head,sight,wanted);
     if(test>r){r=test;eye.copy(head);safe.copy(optical);limit=info.object}
   }
   optical.copy(safe);info.object=limit;info.limit=r
 }
 centred.copy(eye).addScaledVector(optical,max(.036,r));
 info.actual=eye.distanceTo(centred);
 return centred
}
// Slide the play camera under the vaulted ceiling. The pillar contacts
// leave gaps where the continuous surface of the cave curves overhead.
const chest=v(),along=v(),arm=v();
const slowArm=v(),tested=v(),orientation=new T.Quaternion(),inverse=new T.Quaternion();
const original=v();
let weight=1,boom=99,journey=null,roll=0,settled=false;
I.vaultAim=(C,dt,carving)=>{
 if(C.aspect<1&&carving>.003){
   // The camera arm travels further than its centre of interest.
   // Catch up gradually on a tall display before the scout hits the edge.
   const v=tested.subVectors(chest,C.position).applyQuaternion(inverse.copy(C.quaternion).invert());
   const a=Math.atan2(v.x,-v.z),extent=Math.atan(.399*C.aspect);
   const occlusion=abs(a)-extent,soft=extent*.173;
   if(occlusion>-soft)C.rotateY(-Math.sign(a)*I.sm(0,.14,carving)*
     (occlusion>soft?occlusion:(occlusion+soft)**2/(4*soft)))
 }
 if(settled&&weight>.998){
   const a=orientation.angleTo(C.quaternion);
   if(a>dt*4.77)C.quaternion.slerp(orientation,1-dt*4.77/a)
 }
 orientation.copy(C.quaternion)
};
I.vaultView=(pos,look,dt,focus)=>{
 if(g.d<205||g.d>325){boom=99;return 0}
 const {sm,dtmix}=I;
 weight=sm(205,213,g.d)*sm(325,318,g.d);
 original.copy(pos);
 chest.set(g.x,g.y+1.27,-g.d);
 along.subVectors(pos,chest);
 const desired=along.length();
 if(desired<.12)return 0;
 along.multiplyScalar(1/desired);
 const snap=g.trail!==journey||g.sceneTime<.065||boom===99||dt>.185;
 journey=g.trail;
 settled=!snap;
 if(snap){arm.copy(along);boom=desired}
 else{
   // Limit angular speed during a bearing change. Interpolate on the
   // sphere so the camera never takes a short cut across the shoulders.
   const angle=arm.angleTo(along);
   const speed=g.steer>0?3.78:g.manual>0?6.18:4.8;
   if(angle>.00003&&angle<3.14){
     const step=min(speed*dt,angle*(1-Math.exp(-dt*(g.steer>0?13.4:22.74))));
     arm.multiplyScalar(Math.sin(angle-step)).addScaledVector(along,Math.sin(step)).normalize()
   }else arm.copy(along)
 }
 const room=cast(chest,arm,desired,.206,true);
 const available=min(desired,max(.52,room));
 boom=min(available,boom+dt*5.77);
 const squeeze=sm(3.92,1.32,boom)*(1-focus);
 if(snap)roll=squeeze;
 else roll=dtmix(roll,squeeze,squeeze>roll?19.34:11.37,dt);
 const centre=max(sm(1.74,.93,boom),roll);
 look.lerp(chest,centre*weight);
 pos.copy(chest).addScaledVector(arm,boom);
 // Lateral and radial corrections can disagree at a corner. Filter
 // the whole camera arm; a second, narrow sweep guards the eased path.
 tested.subVectors(pos,chest);
 if(snap)slowArm.copy(tested);
 else{
   const maxStep=dt*(g.manual>0?16.1:12.2);
   const delta=slowArm.distanceTo(tested);
   const t=min(1-Math.exp(-dt*(g.manual>0?35:23)),maxStep/max(.0001,delta));
   slowArm.lerp(tested,t);
   if(delta>.09||available<desired-.01){
     const length=slowArm.length();
     const r=cast(chest,tested.copy(slowArm).normalize(),length,.083);
     if(length>r)slowArm.setLength(max(min(length,.54),r))
   }
 }
 pos.copy(chest).add(slowArm);
 pos.y=max(pos.y,I.floorY(pos.x,-pos.z)+.224);
 pos.lerp(original,1-weight);
 return 18.1*roll*weight
};
I.photoRoom={fit,cast,bind,info};
})();

