'use strict';
(()=>{
const I=Ice,{T,v,world,game:g,PI,TAU,floorY,road,camera,dist,mix,sm,clamp,dtmix,angle,sin,cos,atan2,min,max,abs,floor,hypot,uni,audio,notify,log}=I;
const {cub}=g,clearing={x:-6.7,d:70.7};
const pack=[1,-1].map((side,j)=>{
 const model=createWolf(1+j);world.add(model.root);
 const shade=I.shade(0,0,.92,2.01,0,.6);
 model.root.visible=shade.m.visible=false;
 return {model,side,j,shade}
});
const terrain=(x,z)=>floorY(x,-z),canHelp=()=>dist(cub)<4.18;
const lookAt=(a,b)=>atan2(b.x-a.x,a.d-b.d);
const icon=document.getElementById('warning'),cta=document.getElementById('standFast');
const pos=v(),safe=0xdbeeff;
const torch=I.fire(g.hero.torch,1.22);torch.base.visible=false;
const arc=new T.Mesh(new T.RingGeometry(.65,1,96,3),new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 uniforms:{...uni,charge:{value:0}},vertexShader:`varying vec2 plane;
 void main(){plane=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float clock,charge;uniform sampler2D detail;varying vec2 plane;
 void main(){
  vec4 n=texture2D(detail,plane*.43+.06*clock);
  float r=length(plane);
  float l=exp(-abs(r-.849-.11*(n.g-.54))*46.);
  float v=(1.-smoothstep(.91,1.,r))*smoothstep(.65,.86,r)*n.r;
  gl_FragColor=vec4(vec3(2.61,1.17,.21),(.76*l+.51*v)*charge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}));
arc.frustumCulled=false;arc.visible=false;world.add(arc);
const burst=I.glow(g.hero.torch,0,.43,0,5.58,0xff8d31,.64);
burst.visible=false;
const spray=new T.BufferGeometry(),buf=new Float32Array(360);
spray.setAttribute('position',new T.BufferAttribute(buf,3));
const sparks=new T.Points(spray,new T.PointsMaterial({map:I.dot,transparent:true,size:.074,color:0xffb02e,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
sparks.visible=false;sparks.frustumCulled=false;world.add(sparks);
function wolfBegin(){
 if(g.encounter||g.guarded||g.stage!==2)return;
 const x=clamp(g.x+1.54,-7.26,-4.68),d=clearing.d;
 g.encounter={x,d,turn:0,elapsed:0,t:0,state:'arrive',miss:0,k:0,won:false,cta:'',drive:0,lower:0,early:0};
 for(let w of pack){
   const a=w.side;
   Object.assign(w,{x:x+a*(8.4+.77*w.j),d:d+10.56-3.75*w.j,phase:0,move:.1,run:0,leap:0,brace:0,fear:0,threat:0,leaving:false,airAtCall:0,out:false,wait:0});
   w.yaw=lookAt(w,g.encounter)
 }
 g.steer=0;g.callLeft=0;g.tutorial=0;g.reveal=0;g.manual=0;
 log('狼在绕向幼象。靠近它，等狼压低身体。',3.38);notify('',0);g.waiting=0;
}
function to(w,x,d,limit,dt){
 const dx=x-w.x,dd=d-w.d,h=hypot(dx,dd),bearing=atan2(dx,-dd);
 let speed=min(h*3.37,limit);
 if(h>.08)w.yaw+=clamp(angle(w.yaw,bearing,10.77,dt)-w.yaw,-7.93*dt,7.93*dt);
 else if(!w.leaving)w.yaw=angle(w.yaw,lookAt(w,cub),7.6,dt);
 speed*=sm(-.17,.89,cos(w.yaw-bearing));
 w.move=dtmix(w.move,sm(.05,.86,speed),14,dt);
 w.run=dtmix(w.run,sm(1.6,4.62,speed),11.3,dt);
 const dl=min(h,dt*speed);
 if(h>.0001){w.x+=dx*dl/h;w.d+=dd*dl/h}
 let phase=w.phase;w.phase+=TAU*dl/w.model.stride(w.run);
 if(floor(w.phase/PI)>floor(phase/PI)&&!w.leap&&dist(w)<13){
   audio.cue('step',clamp((w.x-g.x)*.14,-1,1),.32)
 }
}
function step(e,state){e.state=state;e.t=0}
function wolfFollow(dt,drive){
 if(g.stage!==2)return false;
 if(!g.guarded&&!g.encounter&&g.d>=66&&dist(clearing)<9.3)wolfBegin();
 const e=g.encounter;if(!e)return false;
 e.t+=dt;e.elapsed+=dt;
 e.k=sm(0,1.15,e.elapsed)*(e.won?1-sm(.84,2.68,e.t):1);
 e.drive=max(0,e.drive-dt);e.lower=max(0,e.lower-dt);
 if(!e.won){
   let near=canHelp();
   if(g.manual<=0&&g.move<.48||e.elapsed<1.1&&!g.manual){
    const desired=atan2(e.x-g.x-.16,e.d+3.74-g.d);
    if(hypot(e.x-g.x,e.d+3.74-g.d)>.81&&g.steer<=0)
      g.yaw=angle(g.yaw,desired,2.38,dt)
   }
   if(e.state==='arrive'&&e.t>2.77)step(e,'watch');
   // The second wolf tests the traveller before committing. An early
   // swing costs one recovery, never the cub's health. No penalty for
   // the first wolf, for an assisted encounter, or for a held key.
   const prep=e.turn&&!I.settings.comfort?1.07:.57;
   if(e.turn===1&&e.state==='watch'&&e.lower>.26)e.t=0;
   if(e.state==='watch'&&near&&e.t>prep&&g.callLeft<.32&&!e.lower){
      step(e,'threat');e.window=(e.turn?1.29:1.83)*(I.settings.comfort?1.82:1)*(1+min(.9,e.miss*.2));
      audio.cue('step',pack[e.turn].side*.79,.65)
   }else if(e.state==='threat'&&e.t>=e.window)step(e,'pounce');
   else if(e.state==='pounce'&&e.t>.67){
     e.miss++;step(e,'recover');cub.call=1;
     g.shake=.276;audio.cue('baby',-.1,.63);
     if(e.miss>=3&&!I.settings.comfort){
       I.fail('wolf');return true
     }
     notify('幼象受惊 · 靠近它，等红圈出现再举火',2.21)
   }else if(e.state==='recover'&&e.t>1.71)step(e,'watch');
   else if(e.state==='between'&&e.t>1.42)step(e,'watch');
   e.cta=!near?'join':e.lower>.035?'lower':e.state==='threat'||e.state==='pounce'&&e.t<.42?'now':e.state==='between'?'second':e.state==='watch'||e.state==='arrive'?'wait':'';
   if(!near&&e.state==='watch')e.t=0;
   if(g.jump===0&&g.move>.1&&dist(cub)<2.17&&e.elapsed>1.1&&e.elapsed<2.3&&e.state==='arrive')g.vd*=.72;
   const flinch=e.state==='recover'?sin(sm(0,1.62,e.t)*PI):0;
   drive(cub,dt,e.x-.59*flinch*pack[e.turn].side,e.d-flinch*.76,dist(cub,e.x,e.d)>2.4);
   if(dist(cub,e.x,e.d)<.29)cub.yaw+=clamp(angle(cub.yaw,lookAt(cub,pack[e.turn]),3.94,dt)-cub.yaw,-4.1*dt,4.1*dt)
 }else{
    e.cta='';
    if(e.t>4.58){g.encounter=null;return false}
 }
 for(let w of pack){
   if(w.out)continue;
   const s=w.side,k=e.turn===w.j&& !w.leaving;
   const alert=k&&(e.state==='threat'||e.state==='pounce');
   const test=k&&e.turn===1&&e.state==='watch'&&e.lower<=.26;
   w.brace=dtmix(w.brace,(test?sm(.17,.83,e.t):alert?.89:0)*(e.turn===1?1:0),test?7.48:9.21,dt);
   w.threat=dtmix(w.threat,alert?.98:w.leaving?0:.34+.39*w.brace,7.95,dt);
   w.fear=dtmix(w.fear,w.leaving?.97:0,6.44,dt);
   w.leap=0;
   if(w.leaving){
     w.wait+=dt;
     w.leap=(w.airAtCall||0)*(1-sm(0,.247,w.wait));
     if(w.wait<.27)to(w,w.x,w.d,0,dt);
     else to(w,e.x+29*s,e.d+16,7.24,dt);
     if(w.wait>5.4)w.out=true;
   }else if(k&&e.state==='pounce'){
     w.leap=sin(clamp(e.t/.612)*PI);
     // Leave space for the full reach of the calf's trunk and the wolf's
     // muzzle. The lunge ends just short of contact, even on a late repulse.
     to(w,cub.x+s*1.88,cub.d+1.12,5.92,dt)
   }else{
     let dx=s*(k?3.71:4.77),dd=k?2.97:4.52;
     if(test){
       const shift=sm(.013,.644,e.t);
       dx=s*mix(3.71,3.36,shift);dd=mix(2.97,1.86,shift)
     }
     if(alert){dx=s*3.35;dd=1.85}
     if(!k){dx+=s*.62*sin(e.elapsed*.91);dd+=.89*sin(e.elapsed*.84)}
     if(e.state==='recover'&&k){dx*=1.1;dd+=.27}
     to(w,e.x+dx,e.d+dd,alert?1.25:4.37,dt);
     if(!w.leaving&&(w.move<.18||w.brace>.59))w.yaw=angle(w.yaw,lookAt(w,cub),7,dt)
   }
 }
 return !e.won||e.t<.71
}
function wolfCall(){
 const e=g.encounter;
 if(!e||e.won)return false;
 if(g.callLeft>0||g.freeze>0)return true;
 if(!canHelp()){notify('离得太远了 · 先回到幼象身旁',1.4);return true}
 if(e.state!=='threat'&&(e.state!=='pounce'||e.t>.42)){
   if(e.turn&&!I.settings.comfort&&(e.state==='watch'||e.state==='between')){
     e.early++;e.lower=1.03;g.callLeft=.438;g.call=.451;g.actionT=.27;
     if(e.state==='watch')e.t=0;
     notify('',0);audio.cue('step',-.42,.41);return true
   }
   g.callLeft=.62;notify('再等等 · 狼压低身体时举火',1.27);return true
 }
 const w=pack[e.turn];w.leaving=true;w.wait=0;w.airAtCall=w.leap;
 g.facing=angle(g.facing,lookAt(g,w),14,.083);
 g.shake=.18;g.call=1;g.callLeft=1.38;g.echo=2.3;e.drive=1.26;
 uni.echoOrigin.value.set(g.x,g.y,-g.d);uni.echoRad.value=0;
 audio.cue('lit',w.side*.48,1.17);audio.cue('pulse',0,.69);
 if(!e.turn){step(e,'between');e.turn=1;notify('还剩一只 · 留在幼象身旁',1.5)}
 else{
   e.won=g.guarded=true;step(e,'clear');g.reveal=7;g.trail=[];
   notify('狼群退去了',2.6);log('小家伙贴了过来。它认得我的声音了。',3.74);g.story.push([.81,'baby']);I.save()
 }
 return true
}
function wolves(dt){
 const e=g.encounter;
 const k=e?e.drive:0;
 torch.base.visible=burst.visible=arc.visible=sparks.visible=k>0;
 if(k>0){
   const a=1-k/1.26,r=.39+7.19*(1-(1-a)**2);
   torch.base.scale.setScalar(k*.91);
   burst.material.opacity=.68*k;
   arc.material.uniforms.charge.value=.72*sm(0,.32,k);
   arc.position.copy(uni.echoOrigin.value);arc.position.y+=.24;
   arc.rotation.set(-PI*.5-.057,0,.03);
   arc.scale.set(r,r,1);
   for(let i=0;i<120;i++){
     let u=i*2.4,d=r*(.64+.36*sin(7.24*i));
     let x=arc.position.x+d*cos(u),z=arc.position.z+d*sin(u);
     buf[i*3]=x;buf[i*3+1]=floorY(x,-z)+.14+(.73+.57*cos(i*17.87))*sin(PI*a);buf[i*3+2]=z
   }
   spray.attributes.position.needsUpdate=true;sparks.material.opacity=k
 }
 for(let w of pack){
   const m=w.model;
   m.root.visible=w.shade.m.visible=!!e&&!w.out;
   if(!e||w.out)continue;
   m.root.position.set(w.x,floorY(w.x,w.d)+w.leap*.376,-w.d);m.root.rotation.y=w.yaw;
   let a=lookAt(w,g)-w.yaw;
   m.update({time:g.t+.15*w.j,phase:w.phase,run:w.run,move:w.move,look:clamp(atan2(sin(a),cos(a)),-.56,.56)*.69,threat:w.threat,brace:w.brace,fear:w.fear,leap:w.leap,warm:sm(8,2,dist(w)),floorY:terrain});
   if(dist(w)<13)I.pads(w,.167);
   w.shade.at(w.x,w.d,w.yaw);w.shade.m.material.opacity=.65-.3*w.leap;
 }
}
function wolfHUD(){
 const e=g.encounter;
 const show=e&&!e.won&&g.scene==='play'&&g.freeze<=0;
 icon.hidden=true;cta.hidden=true;
 document.body.classList.toggle('charge',!!(show&&e.cta==='now'));
 if(!show)return;
 let w=pack[e.turn];
 if(e.state==='threat'||e.state==='pounce'){
    pos.set(w.x,floorY(w.x,w.d)+1.64+w.leap*.38,-w.d).project(camera);
    icon.hidden=pos.z>1||abs(pos.y)>.81||abs(pos.x)>.9;
    icon.style.left=(50+50*pos.x)+'%';icon.style.top=(50-50*pos.y)+'%';
    icon.style.setProperty('--f',String(e.state==='pounce'?.167*sm(.42,0,e.t):1-.833*sm(0,e.window,e.t)))
 }
 cta.hidden=!e.cta||e.cta==='second'||e.cta==='wait'&&!!g.line;
 if(!cta.hidden){
    let text=e.cta==='lower'?'先收手，等红圈亮起':e.cta==='join'?'回到幼象身边':e.cta==='wait'?'红圈亮起时举火':'举火驱狼';
    if(cta.dataset.mode!==e.cta){
      cta.innerHTML=e.cta==='now'?'<kbd>Q</kbd> '+text:text;
      cta.dataset.mode=e.cta
    }
 }
}
cta.onpointerdown=()=>{if(g.encounter?.cta==='now')I.echo()};
Object.assign(I,{wolfBegin,wolfFollow,wolfCall,wolves,wolfHUD,pack,clearing})
})();
