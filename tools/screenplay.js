function(opts){
 // An in-engine short. Each cut starts from a real level and runs the ordinary
 // simulation. The virtual dolly only changes the lens before the light pass.
 const I=Ice,g=I.game,C=I.camera,R=I.renderer;
 const {sin,cos,PI,atan2,min,max,hypot,round}=Math;
 const {v,mix,clamp,sm,floorY}=I;
 let dt=1/60;const hi=opts.final,fps=opts.fps||(hi?30:15);
 const w=opts.width||(hi?1920:736),h=w*9/16;
 const ss=opts.scale||(hi?1.5:1);
 const quietShots=new Set(['amber','title','home','stars']);
 // Start and elapsed ticks at 30 Hz. The last number is the source playback speed.
 const takes=[
   [   0,'amber',0,.77],
   [  42,'lost',3,.87],
   [  70,'answer',0,.91],
   [ 140,'pass',13,1],
   [ 224,'herd',48,.82],
   [ 290,'rope',25,1],
   [ 343,'trust',78,.82],
   [ 431,'fang',120,.83],
   [ 467,'flame',148,.89],
   [ 519,'break',28,1],
   [ 569,'fall',78,1],
   [ 624,'bound',14,.78],
   [ 667,'vault',8,1],
   [ 737,'song',14,1.62],
   [ 791,'gate',37,1.16],
   [ 858,'dive',0,1],
   [ 960,'storm',17,1],
   [1010,'light',18,.85],
   [1087,'north',7,1],
   [1186,'call',2,1],
   [1247,'home',50,1],
   [1423,'stars',135,1],
   [1550,'title',45,.86],
   [1680,'stop']
 ];
 const stage={
   amber:[0,0,0],lost:[1,-1.58,48.8,.17,.18],title:[0,0,0],answer:[0,0,0],
   pass:[1,.12,2,.462,.158],herd:[1,7.6,15.9,.12,.153],
   rope:[1,-3.56,53.71,-.23,.2],trust:[1,-3.56,53.71,-.23,.2],
   fang:[2,-7.97,69.6,0,.21],flame:[2,-7.97,69.6,0,.21],
   break:[3,-9.68,120.1,.03,.24],fall:[3,-9.68,120.1,.03,.24],bound:[3,0,172,0,.21],
   vault:[4,11.78,228.23,-.17,.1],song:[4,-3.32,256,.1,.19],
   gate:[4,-3.21,271.58,.31,.14],dive:[7,0,0],
   storm:[5,2.24,323,-.61,.165],light:[5,-8.89,337.69,-.05,.19],
   north:[6,-2,426,.16,.19],call:[6,-2,445,0,.19],
   home:[6,-1.18,457.68,0,.205],stars:[7,-2.43,457.34,0,.061]
 };
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const out=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';
 const logo=document.querySelector('h1 img'),p=v();
 const c=R.getContext(),view=R.domElement;
 I.settings.quality=hi?'high':'medium';I.settings.comfort=false;
 I.settings.shake=false;I.settings.mute=true;
 I.resize();R.setDrawingBufferSize(w,h,ss);C.aspect=w/h;C.updateProjectionMatrix();
 const original=I.optics,lit=I.light;
 let first=true,minGround=1e3;let clip=-1,id='',u=0,time=0,step=0,paint=false,action='',sourceOffset=0;
 const cues=[];
 I.audio.cue=(name,pan=0,gain=1)=>{
    if(clip<0)return;
    const [start,shot,lead,speed]=takes[clip];
    const sec=(step-sourceOffset-2*lead)/(60*speed);
    if(sec<-.003||sec*30>=takes[clip+1][0]-start)return;
    cues.push([shot,+(start/30+sec).toFixed(5),name,+pan.toFixed(4),+gain.toFixed(3)])
 };
 I.optics=s=>{
   if(!paint)return;
   if(first){
     // Seed the camera dissolve with this scene, never with the previous shot.
     s.t-=.83;original(s);s.t+=.83;first=false
   }
   minGround=min(minGround,C.position.y-floorY(C.position.x,-C.position.z));
   original(s)
 };
 const native=new Set(['song','gate','dive','home','stars']);
 // Leave both obstacle testing and animation active for the travelling shots.
 function lens(pos,target,f,scale=0,dist=0){
   C.position.set(pos[0],max(pos[1],floorY(pos[0],pos[2])+.35),-pos[2]);
   p.set(target[0],target[1],-target[2]);C.lookAt(p);
   C.fov=f;C.updateProjectionMatrix();C.updateMatrixWorld();
   I.focusMoment={d:dist||p.distanceTo(C.position),k:scale};
 }

 function expose(){
   const {x,y,d}=g;
   const t=sm(-.4,1.37,u);
   if(id==='amber'){
     lens([3.12-.314*u,30.676+.047*u,.26-.753*u],[3.74-.038*u,30.835,1.26],30+.44*u,.69);
   }else if(id==='lost'){
     lens([-1.86-.211*u,15.79+.11*u,54.42-.07*u],[-3.77,15.81-.02*u,55.681],42.5,.49)
   }else if(id==='answer'){
     lens([-1.93+1.16*t,28.54+.59*t,-3.21-1.92*t],[1.08+.29*t,29.61,1.17],52.4);
   }else if(id==='pass'){
     lens([x-.88-.39*u,y+.89+3.56*t,d-3.07-2.72*t],[x+1.66,y+1.64-.87*t,d+3.83],54.5);
   }else if(id==='herd'){
     let a=I.deer[0];
     lens([a.x+3.97-1.33*u,21.19-.48*u,35.82+1.26*u],[a.x+.22,22.04-.09*u+.104*u*u,a.d],52,.29);
   }else if(id==='rope'){
     lens([-2.49-.13*t,15.892-.145*t,54.652+.515*t],[-3.91+.119*t,15.624-.34*t,55.30+.045*u],40.5,.25)
   }else if(id==='trust'){
     lens([-6.44+.32*u,16.24+.22*u,56.84+.12*u],[-3.91,16.136+.35*sm(0,.47,u),55.13],46.5-6.*t,.42)
   }else if(id==='fang'){
     const a=I.pack[0];
     lens([a.x-.94-.6*u,a.model.root.position.y+.622,a.d-2.3+.32*u],[a.x,a.model.root.position.y+.62,a.d],31.25,.39)
   }else if(id==='flame'){
     lens([-4.26+.55*t,y+.93-.09*u,66.6-.58*u],[-5.62,y+1.1,70.86],52.4,.17)
   }else if(id==='break'){
     lens([x+3.52+1.23*u,y+.74+1.14*u,d-4.61-.47*u],[x+.86+1.13*t,y+1.54+.58*u,d+1.98+1.07*u],53.8+4.1*u)
   }else if(id==='fall'){
     lens([x-3.76+4.92*u,2.64-1.91*u,d+4.1+7.22*u],[31.25-6.11*t,9.37-4.12*t,163.99],38.2+4.7*u)
   }else if(id==='bound'){

     lens([x+4.18-.31*u,1.06-.31*t,d-1.6+2.88*u],[x,1.19+.61*g.jump,d+.11],49,.18)
   }else if(id==='vault'){
     lens([x+1.47-u,y+1.12-.76*t,d-4.04],[x-1.24,y+2.04+1.03*t,d+5.3],63)
   }else if(id==='storm'){
     lens([x+1.73,y+1.14,d-3.02],[x-.29,y+1.35,d+3.2],58)
   }else if(id==='light'){
     lens([-5.86-.48*u,20.59+.1*t,340.03+.81*u],[-8.64,20.37+.27*t,338.74],46,.21)
   }else if(id==='north'){
     lens([x-1.43+.91*u,y+3.4-1.19*t,d-5.63+1.57*t],[x+.73,y+1.92+1.42*t,d+5.49],64)
   }else if(id==='call'){
     lens([x-2.32+.83*u,y+1.36-.32*u,d+3.4-.42*u],[x+.39,y+1.45,d-.19],35.3,.34)
   }else if(id==='title'){
     lens([-.82+.24*t,28.73+.162*t,-5.06-.32*t],[-.37+.14*t,29.46,.23],54.44)
   }
 }
 I.light=function(...a){
   if(paint&&!native.has(id))expose();
   lit(...a);
   if(paint)I.uni.photo.value=1
 };
 function begin(i){
   if(I.ui.kind)I.ui.close();
   if(g.scene==='flight')I.flight.exit();
   if(g.scene==='vision')I.migration.exit();
   if(I.ui.kind)I.ui.close();
   first=true;minGround=1e3;dt=1/60;clip=i;id=takes[i][1];step=0;action='';time=u=0;sourceOffset=0;paint=false;
   let [s,x,d,yaw=0,pitch=.195]=stage[id];
   if(id==='bound'){
     const a=I.calving.place(0,-5.23),b=I.calving.place(0,3);
     x=a.x;d=a.d;yaw=atan2(b.x-x,b.d-d);
   }
   const menu=id==='amber'||id==='title';
   I.reset({x,d,stage:s,guarded:s>2,yaw,pitch,order:[0,1,2],facing:menu?2.29:PI-yaw,
      heard:id==='gate',song:id==='gate'?[0,1]:s>4?[0,1,2]:[],fires:s>5?[4,5,6]:[]});
   I.scene(menu?'title':'play');
   g.t=id==='amber'?4.379:menu?6.2:id==='trust'||id==='rope'?7.192:6.143;
   if(s>=2)Object.assign(g.cub,{x:x+1.54,d:d-.46,yaw:PI-yaw});
   if(id==='dive')I.flight.start();
   if(id==='stars')I.migration.start();
   g.paused=true;g.sceneTime=0;g.target=I.goal();I.render(dt);
   g.sceneTime=1.071;I.render(.974);
   if(id==='dive'){
     while(g.d<208.3&&step<2500){tick();if(!(step%5))I.render(5*dt)}
     sourceOffset=step;
   }
   g.paused=true
 }
 function tick(){
    g.paused=false;let j=step;step+=dt*60;
    const at=q=>j<=q+1e-5&&step>q+1e-5;
    const run=()=>{g.keys.add('KeyW');g.keys.add('ShiftLeft')};
    if(id==='answer'&&at(34))I.echo();
    if(id==='pass'||id==='herd'||id==='break'||id==='fall'||id==='bound'||id==='vault'||id==='storm'||id==='north'){
       run();
       if(id==='pass')g.yaw=I.angle(g.yaw,atan2(I.trackAt(g.d+4.8)-g.x,4.8),6.4,dt);
       if(id==='herd'&&j>126)g.yaw=I.angle(g.yaw,-.43,2.62,dt);
       if(id==='break'||id==='fall'){
         g.yaw=I.angle(g.yaw,atan2(I.safeX(g.d+5.4)-g.x,5.4),9.72,dt);
         if(at(35))I.echo();
       }
       if(id==='bound'&&I.calving.local(g.x,g.d).along>-2.042&&!action){g.jumpBuffer=.15;action='jump'}
       if(id==='north')g.yaw=I.angle(g.yaw,-.13,1.02,dt)
    }
    if(id==='rope'||id==='trust'||id==='light'){
      if(at(22)){I.use();g.keys.add('KeyE')}
    }
    if(id==='fang'||id==='flame'){
       const e=g.encounter;if(e?.state==='pounce'&&e.t>.26&&e.cta==='now')I.echo()
    }
    if(id==='vault'&&at(49))I.echo();
    if(id==='song'&&at(1))I.echo();
    if(id==='gate'&&at(2))I.use();
    if(id==='call'&&at(26))I.echo();
    if(id==='home'&&at(0))I.echo();
    if(id==='dive'){
       const f=I.flight.state,a=I.flight.course[f.gate];
       if(a){
         const r=max(.21,(a.d-g.d)/f.speed-.18);
         g.stick.x=clamp((a.h-f.offset-f.vx*.146)/(7.13*r),-1,1);
         g.stick.y=clamp((a.z-f.lift-f.vy*.155)/(3.93*r),-1,1)
       }
    }
    I.update(dt);g.paused=true;
 }
 function title(f){
    if(id!=='title')return;
    const a=sm(0,19,f-takes[clip][0]);
    out.save();
    let bg=out.createLinearGradient(0,0,w*.52,0);
    bg.addColorStop(0,'rgba(2,17,37,.85)');bg.addColorStop(.64,'rgba(2,17,37,.6)');bg.addColorStop(1,'rgba(2,17,37,0)');
    out.globalAlpha=a;out.fillStyle=bg;out.fillRect(0,0,w,h);
    out.globalAlpha=sm(2,24,f-takes[clip][0]);
    const ww=w*(.355+.018*takes[clip][3]*u),xx=w*.239,yy=.411*h;
    out.shadowColor='rgba(12,20,43,.53)';out.shadowBlur=w*.013;out.shadowOffsetY=h*.008;
    out.drawImage(logo,xx-ww*.5,yy-ww/6,ww,ww/3);
    out.font='600 '+w*.011+'px Georgia,serif';out.fillStyle='#fcd69a';out.textAlign='center';
    let letters='ECHOES OF ICE';for(let j=0;j<letters.length;j++){let r=(j-6);out.fillText(letters[j],xx+r*w*.01482,yy+.147*h)}
    out.restore()
 }
 function frame(n){
   const frame=n*30/fps,i=takes.findIndex(o=>o[0]>frame)-1;
   if(i<0)throw Error('frame '+n);
   if(i!==clip)begin(i);
   const [start,tag,lead,speed]=takes[i];
   // A short shutter keeps the whiskers sharp and integrates real 3-D movement,
   // including the occlusions, dynamic shadows and lake reflection at each sample.
   const samples=opts.samples??(hi?(quietShots.has(tag)?2:tag==='dive'?6:4):1);
   const shutter=opts.shutter??(tag==='dive'?.283:.358);
   for(let j=0;j<samples;j++){
      let local=max(0,frame-start+shutter*((j+.5)/samples-.5));
      time=local/30;u=local/(takes[i+1][0]-start);
      const at=2*lead+time*60*speed+sourceOffset;
      paint=false;
      let count=max(1,Math.ceil(at-step-1e-6));
      dt=(at-step)/(60*count);
      while(count--){
        if(dt>0)tick();
        if(count>0)I.render(dt)
      }
      paint=true;
      I.render(max(.00001,dt));
      out.globalAlpha=1/(j+1);out.drawImage(view,0,0,w,h);paint=false
   }
   out.globalAlpha=1;
   title(frame);
   const alpha=1-sm(0,12,frame)*sm(takes.at(-1)[0]-1,takes.at(-1)[0]-17,frame);
   if(alpha>.001){out.fillStyle='rgba(4,12,23,'+alpha+')';out.fillRect(0,0,w,h)}
   const err=c.getError();
   if(err||g.fail||!Number.isFinite(C.position.y))throw Error([id,n,g.fail,err,C.position.y]);
   let data=canvas.toDataURL('image/jpeg',hi?.975:.906);
   if(!data.startsWith('data:image/jpeg'))throw Error('readback');
   let source=[n,tag,step,g.x,g.d,g.y,...C.position.toArray(),g.stage,g.hold,g.encounter?.state??'',g.jump,g.iceT,g.ending,g.visionClock,minGround];
   g.paused=true;
   return {shot:tag,data:data.slice(data.indexOf(',')+1),pos:source}
 }
 function storyboard(samples=4){
    const a=[];for(let i=0;i<takes.length-1;i++){
      if(opts.only&&!opts.only.includes(takes[i][1]))continue;
      let from=takes[i][0],end=takes[i+1][0];
      for(let j=0;j<samples;j++)a.push(Math.floor(mix(from,end,(j+.35)/(samples-.21))*fps/30))
    }
    return a
 }
 return {frame,storyboard,takes,cues,fps,w,h,total:takes.at(-1)[0]/30*fps}
}
