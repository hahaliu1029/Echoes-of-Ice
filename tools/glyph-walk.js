// Stand, invoke, then leave a carving. No gate cut should mask the
// return of the free camera at the first two stones.
const id=await js('window.glyphMotion||"press"');
await js('window.scoutPillar='+function(j,k,asp,wait=78){
 const I=Ice,g=I.game,p=I.keys[j],C=I.camera,{abs,min,max,cos,sin,atan2,PI,hypot}=Math;
 const R=I.v(),L=I.v(),P=I.v(),H=I.v(),V=I.v();
 const angle=p.root.rotation.y+k*PI/6;
 const x=p.x+sin(angle)*3.73,d=p.d-3.73*cos(angle);
 const order=[j,...[0,1,2].filter(i=>i!==j)];
 I.reset({x,d,guarded:true,stage:4,yaw:-angle,pitch:.18,facing:PI+angle,order,song:[],heard:true});I.scene('play');g.paused=true;
 const dt=1/60;g.t=5.04;g.target=I.goal();C.aspect=asp;g.keys.add('KeyW');
 I.update(dt);I.render(.016);g.sceneTime=.33;
 const stats={j,k,asp,wait,x,d,lost:0,angle:0,step:0,accel:0,near:99,hidden:0,crop:0,stop:0,approach:0,success:false};
 const events=[];
 const round=x=>+x.toFixed(3),q=C.quaternion.clone();
 P.copy(C.position);
 let time=0;
 function high(key,v){if(v>stats[key]){stats[key]=round(v);stats[key+'At']=time}}
 for(;time<wait+110;time++){
    if(time===23)g.keys.clear();
    if(time===23+wait){g.paused=false;I.use();g.paused=true;stats.success=g.song.includes(j);stats.stop=round(I.dist(p))}
    if(time===43+wait){g.steer=.68;g.keys.add('KeyR')}
    if(time===71+wait)g.keys.add('KeyW');
    I.update(dt);
    const t=performance.now();I.followCamera(dt);
    high('approach',performance.now()-t);
    C.updateMatrixWorld();
    const inc=q.angleTo(C.quaternion)*180/PI;
    R.subVectors(C.position,P);
    const jump=R.distanceTo(L),step=R.length();
    H.set(g.x,g.y+1.06,-g.d);
    V.subVectors(C.position,H);
    const len=V.length(),r=I.photoRoom.cast(H,V.normalize(),len,.02,true);
    const hidden=r<len-.086;if(hidden)stats.hidden++;
    const o=H.project(C),outside=max(abs(o.x),abs(o.y))>.86||o.z>=1;
    if(outside)stats.crop++;
    if(time>4){
       high('angle',inc);high('step',step);high('accel',jump);stats.near=min(stats.near,round(len));
       if(inc>5.3||len<1.2||outside||step>.51||hidden||jump>.4){
         stats.lost++;if(events.length<8)events.push([time,g.x,g.d,len,o.x,o.y,step,jump,inc,r].map(round))
       }
    }
    P.copy(C.position);L.copy(R);q.copy(C.quaternion)
 }
 g.keys.clear();
 return {stats,events}
});
let out=[];
for(let asp of [1.667,.462]){
 for(let j=0;j<3;j++)for(let k=0;k<12;k++){
   const t=await js('scoutPillar('+j+','+k+','+asp+','+(k%3===1?17:76)+')');out.push(t);
 }
}
await writeFile('qa/'+id+'.json',JSON.stringify(out,null,1));
console.log('successful',out.filter(r=>r.stats.success).length,'of',out.length);
for(let k of ['lost','step','accel','angle','near','hidden','crop','approach'])console.log(k,Math.min(...out.map(o=>o.stats[k])),Math.max(...out.map(o=>o.stats[k])),out.reduce((s,t)=>s+t.stats[k],0))
