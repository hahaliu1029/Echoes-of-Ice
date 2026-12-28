// Exercise late braking, both initial approaches and a run from the last fire.
// A fixed set of camera subjects can miss occlusions by a moving character.
const label=await js('window.closeLabel||"brake"'), images=await js('window.closeShots||[]');
const dims=await js('window.closeDims||[[1072,616],[390,844]]');
const all=[];
for(let [width,height] of dims){
 await size(width,height,1,width<700);await wait(131);
 const [rows,stills]=await js('('+function(images){
 const I=Ice,g=I.game,C=I.camera,p=I.camps[6],c=g.cub;
 const {sin,cos,abs,PI,atan2,max,min,hypot,tan}=Math;
 const dt=1/60,rows=[],stills=[];
 const q=I.v(),tip=I.v(),head=I.v(),tor=I.v(),ref=I.v(),a=I.v(),b=I.v(),hero=I.v(),last=I.v(),rot=C.quaternion.clone();
 const fix=n=>+n.toFixed(3);
 const setups=[];
 for(const wait of [45,103,179]){
   for(const r of [.6,1.31,1.75,2.18,2.87,3.41,4.29])setups.push([-6.47,363.72,.41,r,wait,true]);
 }
 for(let i=0;i<12;i++){
   let yaw=i*PI/6;
   for(const run of [false,true])
   for(const r of [1.43,2.89]){
     setups.push([p.x-6.63*sin(yaw),p.d-6.63*cos(yaw),yaw,r,36,run])
   }
 }
 const old=I.optics;
 for(const [j,[x,d,yaw,r,wait,run]] of setups.entries()){
   I.reset({x,d,yaw,pitch:.2,facing:PI-yaw,guarded:true,order:[0,1,2],song:[0,1,2],fires:[4,5],checkpoint:366,stage:5});
   I.scene("play");g.t=22.668;g.target=I.goal();g.sceneTime=0;
   I.optics=()=>{};
   let stop=false,enter=0,off=0;
   let row={j,r,x,d,yaw,wait,run,frames:0,turn:0,step:0,lost:0,blocked:0,nose:0,head:0,dist:99,margin:99,endOn:0,dot:1,end:null,a:[],p:[],finish:0,near:99};
   for(let tick=0;tick<1090;tick++){
     g.paused=false;
     if(tick===53)I.echo();
     if(tick>53+wait&&!stop){
       if(I.dist(p)<r||I.headwind.data.dig>.387){g.keys.clear();stop=true}
       else {if(d<365)g.keys.add('KeyR');g.keys.add('KeyW');if(run)g.keys.add('ShiftLeft')}
     }
     I.update(dt);
     const t=I.headwind.data.dig||0;
     if(t&&!enter){
       enter=tick;row.a=[g.x,g.d,g.vx,g.vd,c.x,c.d,g.yaw,I.headwind.data.eye.dir].map(fix)
     }
     if(!enter){I.followCamera(dt);if(tick%12===0)I.updateBodies(g.t,12*dt);continue}
     const k=tick-enter,photo=images.includes(j)&&[31,65,82,116,139,173].includes(k);
     if(photo){I.optics=old;I.render(dt);stills.push([j,k,I.renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1]]);I.optics=()=>{}}
     else {I.followCamera(dt);I.updateBodies(g.t,dt)}
     C.updateMatrixWorld();
     if(k>0){row.turn=max(row.turn,rot.angleTo(C.quaternion)*180/PI);row.step=max(row.step,last.distanceTo(C.position))}
     rot.copy(C.quaternion);last.copy(C.position);
     if(t>.81&&t<2.438){
        row.frames++;row.dist=min(row.dist,I.dist(c));
        c.model.trunk.getWorldPosition(tip);c.model.forehead(head);g.hero.torch.getWorldPosition(tor);
        const length=tan(C.fov*PI/360),test=(v,rad)=>{
          const Z=ref.copy(v).applyMatrix4(C.matrixWorldInverse).z;
          a.copy(v).project(C);
          if(abs(a.x)>.965||abs(a.y)>.924||a.z<0||a.z>1)off=1;
          const pt=(o,r)=>{
            const z=ref.copy(o).applyMatrix4(C.matrixWorldInverse).z;
            if(z<Z-r*.19||z>0)return 99;
            b.copy(o).project(C);
            return hypot((a.x-b.x)*C.aspect,a.y-b.y)*(-z)*length-r-rad*z/Z
          };
          hero.set(g.x,g.y+.37,-g.d);
          return min(pt(tor,.248),pt(hero,.377),pt(hero.setY(g.y+1.04),.496),pt(hero.setY(g.y+1.625),.358))
        };
        off=0;const low=test(tip,.099),high=test(head,.204);
        const v=(ref.copy(head).applyMatrix4(C.matrixWorldInverse).z);
        const al=((p.x-c.x)*(C.position.x-c.x)+(p.d-c.d)*(-C.position.z-c.d))/(hypot(p.x-c.x,p.d-c.d)*hypot(C.position.x-c.x,-C.position.z-c.d));
        if(al<-.769)row.endOn++;row.dot=min(row.dot,al);
        row.margin=min(row.margin,low,high);row.near=min(row.near,C.position.distanceTo(head));
        if(low<0)row.nose++;if(high<0)row.head++;
        if(low<0||high<0)row.blocked++;if(off)row.lost++;
        if(k===65||k===116)row.p.push([k,g.x,g.d,g.facing,I.headwind.data.eye.dir,low,high].map(fix))
     }
     if(g.uncovered&&!I.headwind.focus()){row.finish=tick;break}
   }
   row.end=[g.x,g.d,g.yaw,c.x,c.d].map(fix);for(let k in row)if(typeof row[k]==='number')row[k]=fix(row[k]);
   rows.push(row)
 }
 g.paused=true;I.optics=old;
 return [rows,stills]
 }+')('+JSON.stringify(images)+')');
 for(let [j,n,shot] of stills)await writeFile('qa/'+label+'-'+width+'-'+j+'-'+n+'.jpg',Buffer.from(shot,'base64'));
 console.log(width, rows.length);
 for(let key of ['frames','blocked','endOn','dot','lost','turn','step','margin']){
   const v=rows.map(a=>a[key]);console.log(key,v.filter(a=>a>0).length,+v.reduce((a,b)=>a+b,0).toFixed(3),Math.min(...v),Math.max(...v))
 }
 console.log('failed',rows.filter(t=>!t.finish).map(t=>t.j),'blocked',rows.filter(t=>t.blocked).map(t=>[t.j,t.blocked]));
 all.push({width,height,rows});await writeFile('qa/'+label+'.json',JSON.stringify(all,null,1))
}
