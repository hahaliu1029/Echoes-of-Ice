// Clearance at all 19 joint centres, including the inside of the curl.
// Interpolate the exact two triangles in each cell of the deformed snow.
const name=await js('window.channelLabel||"channel"');
const shots=await js('window.channelShots||[]');
const [rows,images]=await js('('+function(shots){
 const I=Ice,g=I.game,C=I.camera,p=I.camps[6],c=g.cub;
 const {sin,cos,abs,PI,atan2,max,min,hypot,tan,pow}=Math;
 const dt=1/60,rows=[],images=[];
 const q=I.v(),tip=I.v(),ref=I.v(),bed=I.snowdrift.bank;
 const fix=n=>+n.toFixed(4),old=I.optics;
 const arm=[];
 let node=c.model.trunk;for(let i=0;i<=18;i++){arm.push(node);node=node.parent}
 const N=59,field=bed.geometry.attributes.position;
 const at=(i,j)=>field.getY(i+j*(N+1));
 const height=(x,z)=>{
   const a=(x/3.6+.5)*N,b=(.5-z/3.6)*N;
   const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
   if(i<0||i>=N||j<0||j>=N)return -100;
   const A=at(i,j),B=at(i+1,j),D=at(i,j+1),E=at(i+1,j+1);
   const common=bed.geometry.index.getX(0)===bed.geometry.index.getX(3)||bed.geometry.index.getX(0)===bed.geometry.index.getX(5);
   const h=common?(u>v?A+(B-A)*u+(E-B)*v:A+(D-A)*v+(E-D)*u):(u+v<1?A+(B-A)*u+(D-A)*v:E+(B-E)*(1-v)+(D-E)*(1-u));
   return h
 };
 for(let j=-1;j<12;j++){
   let r=j<0?1.31:3.24,yaw=j<0?.41:j*PI/6;
   let x=j<0?-6.47:p.x-r*sin(yaw),d=j<0?363.72:p.d-r*cos(yaw);
   I.reset({x,d,yaw,pitch:.2,facing:PI-yaw,guarded:true,order:[0,1,2],song:[0,1,2],fires:[4,5],checkpoint:366,stage:5});
   I.scene("play");p.root.visible=true;g.t=22.668;g.target=I.goal();g.sceneTime=0;I.optics=()=>{};
   let stop=j>=0,enter=0,off=0;
   const row={j,pose:{},inside:0,depth:0,k:[],peak:0,sum:0,missing:0,frames:0,core:0,marks:[],sight:[],step:0,release:0,spikes:0};
   let last=null;const past=arm.map(()=>I.v()),gap=I.v();
   row.deltas=[];row.history=[];row.max=0;
   for(let tick=0;tick<1100;tick++){
     g.paused=false;
     if(tick===53)I.echo();
     if(tick>156&&!stop){
       if(I.dist(p)<r||I.headwind.data.dig>.387){g.keys.clear();stop=true}
       else {g.keys.add('KeyR');g.keys.add('KeyW');g.keys.add('ShiftLeft')}
     }
     I.update(dt);
     const t=I.headwind.data.dig||0;
     if(t&&!enter)enter=tick;
     if(!enter){
         I.followCamera(dt);if(tick%12===0||I.dist(c)<10&&Math.hypot(c.x-p.x,c.d-p.d)<4)I.updateBodies(g.t,dt);continue
     }
     const k=tick-enter,photo=j===-1&&shots.includes(k);
     if(photo){I.optics=old;I.render(dt);images.push([j,k,I.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]]);I.optics=()=>{}}
     else {I.followCamera(dt);I.updateBodies(g.t,dt);I.snowdrift.render()}
     if(t>0){
       c.model.trunk.updateWorldMatrix(true,false);bed.updateWorldMatrix(true,false);
       let m=0,peak=0,v=0,pos=[];
       for(let i=0;i<=18;i++){
          q.setFromMatrixPosition(arm[i].matrixWorld);
          const speed=q.distanceTo(past[i])*60;
          if(k&&speed>m){m=speed;peak=i}if(i===0&&k)v=speed;
          past[i].copy(q);if(j===-1&&!(i%3))pos.push([fix(q.x-p.x),fix(q.y-p.y),fix(q.z+p.d)])
       }
       if(!row.top||m>row.max)row.top=[k,fix(m),peak,fix(v)];
       row.max=Math.max(m,row.max);
       if(m>4.4)row.deltas.push([k,fix(m),peak,fix(v)]);if(j===-1)row.history.push([k,fix(m),peak,fix(v),pos]);
     }
     if(t>0&&t<2.81){
       if(!bed.visible)row.missing++;
       if(last){
          for(let i=0;i<field.count;i++){
            const z=field.getY(i)-last[3*i+1];
            row.step=max(row.step,abs(z));row.release=max(row.release,z);if(abs(z)>.1)row.spikes++
          }
       }
       last=field.array.slice();
       if(t>.016&&t<2.73){
          let deep=0,pair=[];
          row.frames++;
          c.model.trunk.updateWorldMatrix(true,false);bed.updateWorldMatrix(true,false);
          for(let i=0;i<=18;i++){
             q.setFromMatrixPosition(arm[i].matrixWorld);
             bed.worldToLocal(q);
             const radius=(18.6-13*pow(1-i/18,.89))*.00675;
             const h=height(q.x,q.z)-q.y;
             if(j===-1&&[1,20,32,45,50,57,62,81,116,138].includes(k)&&i%2===0)(row.pose[k]??=[]).push([q.x,q.z,q.y,-h,radius].map(fix));
             if(h>0)row.core++;
             if(h+radius>deep){deep=h+radius;pair=[k,i,fix(t),fix(h),fix(q.y)]}
             if(i===0&&(k===62||k===116||k===84))row.marks.push(fix(-h));
          }
          row.sum+=deep;if(deep>.027)row.inside++;
          if(deep>row.depth){row.depth=deep;row.k=pair}
       }
     }
     if(g.uncovered)break
   }
   for(let k in row)if(typeof row[k]==='number')row[k]=fix(row[k]);rows.push(row)
 }
 g.paused=true;I.optics=old;
 return [rows,images]
 }+')('+JSON.stringify(shots)+')');
for(let [j,n,shot] of images)await writeFile('qa/'+name+'-'+n+'.jpg',Buffer.from(shot,'base64'));
await writeFile('qa/'+name+'.json',JSON.stringify(rows,null,1));
console.log(name,rows.map(t=>[t.j,t.inside,t.depth,t.core,t.k.slice(0,2).join('/'),t.step,t.release,t.marks.join('/')].join(' ')).join('\n'))
