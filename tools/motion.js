// Deterministic renderer sweep. Figures and physical constraints run at 60 Hz.
// Comparisons are against consecutive WebGL frames, before DOM overlays.
const scenarios=[
 ['pass',135,0,0,0,0,.19],
 ['start',221,0,0,0,0,.192],
 ['deer',303,1,7.6,15.9,.12,.153],
 ['rescue',308,1,-3.56,53.71,-.23,.2],
 ['pack',934,2,-7.97,69.6,0,.21],
 ['lake',591,3,-9.68,120.1,.03,.24],
 ['fracture',277,3,-2,143.3,.02,.36],
 ['chimes',302,4,-3.32,256,.1,.19],
 ['gate',393,4,-3.21,271.58,.31,.14],
 ['ridge',345,5,-8.89,337.69,-.05,.19],
 ['guide',967,5,-6.47,363.72,.44,.192],
 ['aurora',285,6,-2,430,.19,.06],
 ['reunion',1028,6,-1.18,457.68,0,.205],
 ['migration',1116,7,-2.43,457.34,0,.061],
 ['flight',3760,7,0,0,0,0]
];
await js('window.frameSetup='+function([name,count,stage,x,d,yaw,pitch]){
 const I=Ice,g=I.game,{min,max,abs,sin,cos,hypot,atan2,sqrt,round}=Math;
 if(I.ui.kind)I.ui.close();
 I.reset({x,d,yaw,pitch,stage,guarded:stage>2,facing:Math.PI-yaw,heard:name==='gate',song:name==='gate'?[0,1]:stage>4?[0,1,2]:[],fires:stage>5?[4,5,6]:name==='guide'?[4,5]:[]});
 const menu=name==='pass'||name==='start';
 I.scene(menu?'title':'play');if(menu)g.facing=2.29;g.paused=true;g.t=7.192;
 if(stage>=2&&name!=='guide')Object.assign(g.cub,{x:x+1.54,d:d-.46,yaw:Math.PI-yaw});
 if(name==='migration'){I.migration.start();g.paused=true}
 if(name==='flight'){I.flight.start();g.paused=true}
 g.sceneTime=0;g.target=I.goal();I.render(1/60);
 if(!menu)g.sceneTime=1.071;I.render(1.18);
 const C=I.camera,R=I.renderer,canvas=R.domElement;
 const animate=I.keepsake.animate;
 if(name==='reunion')I.keepsake.animate=()=>{};
 const sw=192,sh=108,B=sw*sh,w=228,h=128;
 const buffer=document.createElement('canvas');buffer.width=sw;buffer.height=sh;
 const c=buffer.getContext('2d',{willReadFrequently:true,alpha:false});
 const strip=document.createElement('canvas');strip.width=w*5;strip.height=h*3;
 const grid=strip.getContext('2d',{alpha:false});
 const out={name,frames:count,camera:0,angle:0,scout:0,calf:0,turn:0,calfTurn:0,dark:0,bad:0,white:0,distance:1000,dropped:0,peaks:[]};
 const a=new Uint8Array(B),p=new Uint8Array(B),q=new Uint8Array(B);
 let last=C.position.clone(),rot=C.quaternion.clone(),prev=[g.x,g.d,g.facing,g.cub.x,g.cub.d,g.cub.yaw];
 const signals=[],trace=[],dt=1/60;
 const old=I.renderer.getContext(),rad=180/Math.PI;
 const delta=(a,b)=>abs(atan2(sin(a-b),cos(a-b)))*rad;
 const record=(tag,value,j)=>{
   if(!Number.isFinite(value)){out.bad++;return}
   if(value>out[tag]){out[tag]=+value.toFixed(5);out[tag+'At']=j}
 };
 let stoppedAtDrift=false,previousMean=0,lastStage=g.stage;
 function tick(j){
   g.paused=false;
   const f=j/60;
   if(name==='start'){
     if(j===1)I.start();
     if(j===95)I.echo();
     if(j===132){g.keys.add('KeyW');g.keys.add('ShiftLeft')}
   }
   if(name==='deer'){
     g.keys.add('ShiftLeft');g.keys.add('KeyW');
     if(j===46)g.jumpBuffer=.15;
     if(j>126)g.yaw=I.angle(g.yaw,-.43,2.62,dt)
   }
   if(name==='rescue'&&j===42){g.keys.add('KeyE');I.use()}
   if(name==='pack'){
     const e=g.encounter;
     if(e?.miss>0&&e?.cta==='now'&&e.t>.41&&e.state==='threat')I.echo()
   }
   if(name==='lake'){
     g.keys.add('ShiftLeft');g.keys.add('KeyW');
     if(j===21||j===284)I.echo();
     g.yaw=I.angle(g.yaw,atan2(I.safeX(g.d+5.4)-g.x,5.4),9.72,dt)
   }
   if(name==='fracture'&&j===33)I.echo();
   if(name==='chimes'&&j===15)I.echo();
   if(name==='gate'&&j===35)I.use();
   if(name==='ridge'){
     if(j===51){I.use();g.keys.add('KeyE')}
     if(j===135){g.keys.delete('KeyE');g.keys.add('KeyW');g.keys.add('ShiftLeft')}
     if(j===166)I.echo()
   }
   if(name==='guide'){
     if(j===25)I.echo();
     if(j>218&&g.stage===5&&I.dist(I.camps[6])>3.41&&!stoppedAtDrift){
       g.keys.add('ShiftLeft');g.keys.add('KeyR');g.keys.add('KeyW')
     }else if(j>218){
       if(!stoppedAtDrift){signals.push([j,'stop',I.dist(I.camps[6])]);stoppedAtDrift=true}
       g.keys.clear();
       if(g.uncovered&&g.stage===5){
         if(g.near?.tag==='fire'){g.keys.add('KeyE');if(g.hold===0)I.use()}
         else if(I.dist(I.camps[6])>3.38){g.steer=.41;g.keys.add('KeyW')}
       }
     }
   }
   if(name==='aurora'){g.keys.add('KeyW');g.keys.add('ShiftLeft');g.yaw=I.angle(g.yaw,-.13,1.02,dt)}
   if(name==='reunion'&&j===0)I.echo();
   if(name==='flight'){
     const q=I.flight.state,a=I.flight.course[q.gate],clamp=x=>min(1,max(-1,x));
     if(a){
       const t=max(.21,(a.d-g.d)/q.speed-.18);
       g.stick.x=clamp((a.h-q.offset-q.vx*.146)/(7.13*t));
       g.stick.y=clamp((a.z-q.lift-q.vy*.155)/(3.93*t))
     }
   }
   if(g.scene==='ending'&&I.ui.kind==='end'){g.paused=true;animate(dt,true)}else {I.update(dt);I.render(dt)}
   if(g.stage!==lastStage){signals.push([j,'stage',g.stage]);lastStage=g.stage}
   const masked=+document.getElementById('curtain').style.opacity>.98;
   c.drawImage(canvas,0,0,sw,sh);
   const data=c.getImageData(0,0,sw,sh).data;
   let luma=0,black=0,white=0,diff=0,twinkle=0,largest=0,run=0;
   for(let n=0;n<B;n++){
     let index=n*4;
     const y=(data[index]*54+data[index+1]*183+data[index+2]*19)>>8;
     a[n]=y;luma+=y;
     if(y<2){black++;run++;if(run>largest)largest=run}else run=0;
     if(y>252)white++;
     diff+=abs(y-p[n]);
     if(abs(y-p[n])>44&&abs(y-q[n])<10)twinkle++;
   }
   if(j&& !masked){
      const angle=rot.angleTo(C.quaternion)*rad;
      const shift=last.distanceTo(C.position);
      record('camera',shift,j);record('angle',angle,j);
      record('scout',hypot(g.x-prev[0],g.d-prev[1]),j);
      record('calf',hypot(g.cub.x-prev[3],g.cub.d-prev[4]),j);
      record('calfTurn',delta(g.cub.yaw,prev[5]),j);record('turn',delta(g.facing,prev[2]),j);
      record('dark',black/B,j);record('white',white/B,j);
      const pulse=abs(previousMean-luma/B);
      if(largest>13||pulse>19||angle>8||shift>.5||!Number.isFinite(g.y)||black>1024){
        out.dropped++;
        if(signals.length<17)signals.push([j,'inspect',+angle.toFixed(2),+shift.toFixed(2),+pulse.toFixed(2),largest])
      }
      trace.push([j,+((diff/B).toFixed(2)),twinkle,+pulse.toFixed(3)]);
   }
   if(masked)out.masked=(out.masked||0)+1;
   if(g.stage>=2)out.distance=min(out.distance,I.dist(g.cub));
   const index=round(j*14/(count-1));
   if(j===round(index*(count-1)/14)){
      let x=index%5*w,y=Math.floor(index/5)*h;grid.drawImage(canvas,x,y,w,h);
      grid.fillStyle='#0009';grid.fillRect(x,y,42,15);grid.font='11px monospace';grid.fillStyle='#eee';grid.fillText('#'+j,x+4,y+11)
   }
   previousMean=luma/B;q.set(p);p.set(a);
   prev=[g.x,g.d,g.facing,g.cub.x,g.cub.d,g.cub.yaw];
   rot.copy(C.quaternion);last.copy(C.position);g.paused=true;
 }
 window.sweep=(start,stop)=>{
   for(let j=start;j<stop;j++)tick(j);
   if(stop<count)return;
   I.keepsake.animate=animate;
   out.distance=+out.distance.toFixed(3);
   out.peaks=trace.slice().sort((a,b)=>b[1]-a[1]).slice(0,4);
   out.flicker=trace.slice().sort((a,b)=>b[2]-a[2]).slice(0,3);
   out.median=trace.sort((a,b)=>a[1]-b[1])[Math.floor(trace.length*.5)][1];
   out.p95=trace[Math.floor(trace.length*.95)][1];out.gl=old.getError();out.events=signals;
   if(name==='flight'){
     const f=I.flight.state;
     out.flight={gates:f.gate,hits:f.hits,perfect:f.perfect,time:+f.elapsed.toFixed(2),tail:+f.tail.toFixed(2)};
   }
   out.result={stage:g.stage,scene:g.scene,miss:g.fail,guarded:g.guarded,x:+g.x.toFixed(2),d:+g.d.toFixed(2)};
   return [out,strip.toDataURL('image/jpeg',.9).split(',')[1]]
 }
 return true
});
let stats=[];
const selected=await js('window.onlyTests??null');
for(let scenario of scenarios){
 const [name,count]=scenario;
 if(selected&&!selected.includes(name))continue;
 await js('frameSetup('+JSON.stringify(scenario)+')');
 let result;
 for(let j=0;j<count;j+=38)result=await js('sweep('+j+','+Math.min(count,j+38)+')');
 let [row,image]=result;
 console.log(name,'frames',count,'angle',row.angle,'displacement',row.scout,row.calf,'flicker',row.flicker[0],'p95',row.p95,'flags',row.dropped,'state',row.result.stage);
 await writeFile('qa/frames-'+name+'.jpg',Buffer.from(image,'base64'));
 stats.push(row);await writeFile('qa/'+(selected?'motion-small':'motion')+'.json',JSON.stringify(stats,null,1));
}
