// Visibility, motion and trunk measurements through the entire gesture.
// Shoots every pose in the same world space as the game, no adjustment to AI.
const tag=await js('window.galeLabel||"gale"');
const result=await js('('+function(){
 const I=Ice,g=I.game,C=I.camera,c=g.cub,p=I.camps[6],{sin,cos,hypot,PI,min,max,abs,round}=Math,base=C.aspect;
 const data=[];
 for(const ratio of [16/9,390/844]){
    C.aspect=ratio;
    for(const r of [1.27,2.602,3.44])for(let j=0;j<16;j++){
      const a=j*PI/8,x=p.x+r*sin(a),d=p.d+r*cos(a),yaw=PI+a;
      I.reset({x,d,yaw,facing:PI-yaw,stage:5,fires:[4,5],checkpoint:366,guarded:true,song:[0,1,2],order:[0,1,2]});
      I.scene("play");g.target=I.goal();
      const dt=1/60,prev=C.position.clone(),rot=C.quaternion.clone(),tip=I.v(),q=I.v(),v=I.v(),head=I.v(),front=I.v(),last=I.v(),fire=I.v();
      const row={ratio,r,j,turn:0,step:0,zoom:0,frames:0,wrong:0,off:0,blocked:0,close:100,velocity:0,clearance:100,lowest:100,contact:[],trace:[]};
      for(let k=0;k<48;k++){I.update(dt);I.followCamera(dt)}
      g.paused=false;I.echo();g.paused=true;
      const center=I.v(p.x,p.y+.52,-p.d);
      let first=false;
      for(let tick=0;tick<480;tick++){
        I.update(dt);
        let t=I.headwind.data.dig;
        I.followCamera(dt);C.updateMatrixWorld();
        if(t>0||first){
          const delta=prev.distanceTo(C.position),angle=rot.angleTo(C.quaternion)*180/PI;
          if(delta>row.step){row.step=delta;row.frame=[tick,t]}
          row.turn=max(row.turn,angle);
          row.lowest=min(row.lowest,C.position.y-I.floorY(C.position.x,-C.position.z));
          if(t>0){
           I.updateBodies(g.t,dt);c.model.trunk.getWorldPosition(tip);
           if(first)row.velocity=max(row.velocity,60*last.distanceTo(tip));
           last.copy(tip);
           if(t>.82&&t<2.42){
              row.frames++;
              I.snowdrift.nose(t,c,p,q);
              row.wrong=max(row.wrong,tip.distanceTo(q));row.clearance=min(row.clearance,tip.y-I.floorY(tip.x,-tip.z));
              if(abs(t-1.038)<.0085||abs(t-1.928)<.0085)row.contact.push(+tip.distanceTo(q).toFixed(3));
              const bottle=g.hero.torch.getWorldPosition(fire),hero=front.set(g.x,g.y+1.13,-g.d);
              c.model.forehead(head);
              const radius=1.12/Math.tan(C.fov*Math.PI/360);
              const aim=tip.clone().project(C);
              const probe=(o,k)=>{
                 const z=C.position.distanceTo(o);
                 if(z>C.position.distanceTo(tip))return 999;
                 const a=v.copy(o).project(C);
                 return hypot((a.x-aim.x)*ratio,a.y-aim.y)*z/radius-k
              };
              const gap=min(probe(bottle,.23),probe(hero,.49),probe(hero.setY(g.y+1.62),.36));
              row.close=min(row.close,gap);if(gap<=0)row.blocked++;
              if(abs(aim.x)>.943||abs(aim.y)>.87||aim.z>1||aim.z<0)row.off++;
           }
           if(ratio>1&&j===1&&r===2.602&&t<1.38)row.trace.push([t,delta,C.position.distanceTo(center),...C.position.toArray()].map(n=>+n.toFixed(3)));
          }
          first=true;
        }
        prev.copy(C.position);rot.copy(C.quaternion);
        if(g.uncovered&&!I.headwind.focus())break
      }
      for(let key in row)if(typeof row[key]==='number')row[key]=+row[key].toFixed(5);
      data.push(row)
    }
 }
 C.aspect=base;return data;
}+')()');
await writeFile('qa/'+tag+'.json',JSON.stringify(result));
for(let key of ['frames','step','turn','blocked','off','wrong','velocity','clearance','lowest']){
 const a=result.map(r=>r[key]);
 console.log(key,'total',+a.reduce((x,y)=>x+y,0).toFixed(2),'range',Math.min(...a),Math.max(...a),'n',a.filter(x=>x>0).length);
}
console.log('largest step',result.sort((a,b)=>b.step-a.step).slice(0,3).map(q=>[q.r,q.j,q.ratio,q.frame,q.step]));
