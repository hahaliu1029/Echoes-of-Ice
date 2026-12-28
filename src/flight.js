'use strict';
(()=>{
const I=Ice,{T,game:g,settings:cfg,camera:C,world,v,cos,sin,PI,TAU,atan2,hypot,sm,clamp,mix,dtmix,min,max,abs,round,floor,curve,floorY,alt,road}=I;
const $=id=>document.getElementById(id);
const set=(el,t)=>{if(el.textContent!==t)el.textContent=t};
// d, x, altitude of the supporting current, breadth, descent and lift.
// Ravens are free to bank, climb or dive within a stream of rising air. The
// current follows the pass and narrows at the roof of the glacier.
const path=[
 [-10,-2,37.6,4,2.5,3],[0,1,36.9,5.6,2.7,4],[11,3.14,35.42,4.59,2.3,4.48],
 [22,6.22,32.48,4.64,3.7,4.65],[35,8.63,27.1,5.27,3.49,4.2],[44,5.69,25.37,5.18,3.29,5.13],
 [54,-1.93,22.7,4.84,3.32,5.6],[68,-7.41,20.46,4.62,3.48,4.4],
 [85,-3.33,16.45,6.35,3.06,4.57],[100,-3.59,11.53,5.96,3.25,4.71],
 [115,-7.94,7.53,6.13,3.07,5.17],[128,-7.36,4.14,8.64,2.24,5.09],
 [147,.68,4.01,10.13,1.93,5.32],[165,-2.81,5.36,9.91,3.42,5.46],
 [179,-.81,4.11,7.81,2.22,4.12],[193,3.3,4.63,7.12,3.15,4.08],
 [204,4.64,6.21,4.17,3.1,3.47],[212,7.09,8.43,3.08,2.63,2.92],
 [220,11.39,8.61,3.38,2.05,1.54],[228,13.67,8.74,3.05,1.57,1.08],
 [237,9.22,9.63,3.06,1.82,1.47],[247,1.11,10.51,3.44,1.96,2.06],
 [257,-3.33,11.64,4.26,2.55,2.7],[266,-4.49,12.74,4.12,1.42,2.87],
 [274,-1.96,13.51,4.91,1.23,2.5],[286,6.36,11.9,3.7,1.93,1.69],
 [296,11.53,14.65,3.38,1.59,1.44],[304,12.12,15.95,3.11,1.83,1.63],
 [313,10.07,18.63,3.02,1.74,2.31],[325,3.83,22.42,4.42,2.83,3.43],
 [340,-9.14,26.49,5.23,3.01,3.71],[355,-11.64,29.05,4.43,2.16,3.69],
 [374,.34,31.4,5.47,3.77,5.31],[389,7.68,34.04,5.94,3.77,5.36],
 [404,5.65,36.42,6.3,3.19,5.17],[418,.93,37.7,7.2,4.12,5.08],
 [431,-3.67,34.51,7.36,4.32,4.91],[443,-5.81,29.51,7.39,4.38,6.24],
 [460,-1.82,22.71,8.32,2.31,5.62],[469,1.3,22.35,8.08,2.33,7],
 [491,2.91,32.7,11,4,7],[514,1.42,42,11,4,7]
];
const cx=d=>curve(path,d),cy=d=>curve(path,d,2);
const limit=(d,k)=>curve(path,d,k);
const bearing=d=>atan2(cx(d+3.4)-cx(d-3.4),6.8);
const incline=d=>atan2(cy(d+3.4)-cy(d-3.4),6.8);
const end=466;
const gates=[
  [19,.32,.13,2.21],[36,2.68,-.18,2.17],[52,-1.58,1.56,2.12],[69,-3.37,-.51,2.17],
  [86,1.83,-1.57,2.05],[103,3.23,.87,2.04],[121,1.21,2.29,2.14],[138,-4.03,-.75,2.19],
  [158,2.26,-1.49,2.14],[177,4.09,.75,2.12],[195,-2.15,1.21,2.12],[213,-1.67,.73,1.94],
  [229,1.82,-.47,1.55],[245,-1.31,-.49,1.62],[262,-2.61,-1.28,1.71],[279,2.33,.88,1.68],
  [296,1.56,-.92,1.61],[313,-1.87,.99,1.86],[331,-2.71,1.34,2.08],[349,1.96,-1.24,2],
  [367,2.82,1.14,2.01],[386,-1.85,1.52,2.04],[405,-3.44,-.65,2.09],[422,1.53,-2.02,2.21],
  [441,3.36,1.65,2.26],[460,-1.36,.93,2.18]
].map(([d,h,z,r],index)=>({d,h,z,x:cx(d)+h,y:cy(d)+z,r,index,yaw:bearing(d),tilt:incline(d)}));
let bird,effects,origin,drag=null,best=I.records.read('flight',null),f={};
const total=gates.length;
function remember(record){
 if(!record||!record.score||best&&record.score<=best.score)return false;
 best=record;I.records.write('flight',record);return true
}
const control=()=>'<p class="help flyKeys">'+(I.ui.touch?'左侧摇杆控制升降和转向　按住右侧箭头加速':'<kbd>A</kbd> <kbd>D</kbd> 左右转向　<kbd>W</kbd> 上升　<kbd>S</kbd> 下降<br>按住 <kbd>空格</kbd> 加速　<kbd>P</kbd> 拍照　<kbd>Esc</kbd> 暂停')+'</p>';
const caption=()=>best?'<p class="flyRecord">最高分　'+best.score.toLocaleString('en-US')+'　·　'+best.time.toFixed(2)+' 秒</p>':'';
function invite(){
 if(!g.ever&&g.stage<7)return;
 origin=g.scene==='title'?'title':g.scene==='ending'||I.ui.kind==='end'?'end':'play';
 const leave=()=>{I.ui.close();if(origin==='end')I.ui.end()};
 I.ui.show('ready','<small>RAVEN FLIGHT</small><h2>渡鸦飞越</h2><p>把一缕火带回象群。<br>顺风滑翔，穿过金环，收集 '+total+' 根火羽。<br>越靠近圆心、连续穿环越多，得分越高。</p>'+control()+caption()+
 '<div class="actions"><button class="primary" id="takeWing">振翅出发</button><button id="leaveAir">返回</button></div>',false,leave);
 $('takeWing').onclick=start;$('leaveAir').onclick=leave;$('takeWing').focus({preventScroll:true})
}
function start(){
 I.audio.init();
 if(I.ui.kind)I.ui.close();
 if(!bird){
    bird=I.createCourier();
    world.add(bird.root);effects=I.createAirCourse(gates)
 }
 I.reset({stage:7,x:cx(0),d:0,won:true,guarded:true,found:[0,1,2,3,4,5],fires:[4,5,6],song:[0,1,2]});I.scene('flight');
 f={clock:0,elapsed:0,phase:0,power:.62,fast:0,thrust:0,vy:0,vx:0,sx:0,sy:0,qx:0,qy:0,bank:0,angle:bearing(0),pitch:incline(0),speed:8.64,offset:0,lift:0,ready:2.16,
    hits:0,score:0,combo:0,longest:0,perfect:0,gate:0,stamp:-10,miss:-10,gap:0,points:0,tail:0,line:[],closing:false,newRecord:false,progress:0,previous:null};
 g.x=cx(0);g.y=cy(0);g.t=4.22;g.arrival=1.09;g.yaw=f.angle;
 for(const a of gates){a.hit=false;a.t=-10}
 bird.root.visible=true;effects.start(best);I.audio.sync();resetInput();hud()
}
function pause(){
 if(g.scene!=='flight'||g.paused)return;
 resetInput();
 I.ui.show('airPause','<small>RAVEN FLIGHT</small><h2>暂歇</h2>'+control()+
 '<div class="actions"><button class="primary" id="flyResume">继续飞行</button><button id="flyAgain">重新出发</button><button id="flyStill">拍照模式</button><button id="flyExit">结束飞行</button></div>');
 $('flyResume').onclick=I.ui.close;$('flyAgain').onclick=start;$('flyExit').onclick=exit;
 $('flyStill').onclick=()=>{I.ui.close();I.photo.open(true)}
}
function exit(){
 if(g.scene!=='flight')return;
 if(I.photo.active)I.photo.close();
 if(I.ui.kind)I.ui.close();
 bird.root.visible=false;effects.stop();resetInput();
 const title=origin==='title';
 I.reset(title?null:g.save);I.scene(title?'title':'play');
 I.ui.titleUpdate();g.arrival=origin==='end'?0:.96;
 if(origin==='end'){I.render(0);I.ui.end()}
}
function finish(){
 const bonus=Math.max(0,Math.round((76-f.elapsed)*f.hits*.68));
 f.score+=bonus;
 f.newRecord=remember({score:f.score,time:+f.elapsed.toFixed(3),line:f.line});
 const rank=f.hits===total?'逐日之翼':f.hits>=20?'乘风者':f.hits>=12?'驭风者':'展翼练习';
 I.ui.show('landing','<small>'+(f.newRecord?'NEW RECORD':'RAVEN FLIGHT')+'</small><h2>'+rank+'</h2><div class="wingScore">'+f.score.toLocaleString('en-US')+'</div>'+
 '<p>火羽　'+f.hits+' / '+total+'　·　最长连击　'+f.longest+'<br>穿心　'+f.perfect+'　·　用时　'+f.elapsed.toFixed(2)+' 秒</p><p class="flyRecord">'+(f.newRecord?'新纪录　·　蓝线回放个人最佳，瞄准金环超越它':best?'个人纪录　'+best.score.toLocaleString('en-US')+'　·　蓝线回放最佳航迹':'继续试飞，收集第一根火羽')+'</p>'+
 '<div class="actions"><button class="primary" id="flyAgain">再飞一次</button><button id="flyExit">返回</button></div>',false,exit);
 $('flyAgain').onclick=start;$('flyExit').onclick=exit
}
function plane(a,x,y,d){
 return ((x-a.x)*sin(a.yaw)+(d-a.d)*cos(a.yaw))*cos(a.tilt)+(y-a.y)*sin(a.tilt)
}
function award(a,x,y,d){
 const u=x-a.x;
 const ratio=hypot(u,y-a.y,d-a.d)/a.r;
 a.t=f.clock;
 if(ratio>1){
   const horiz=u*cos(a.yaw)-(d-a.d)*sin(a.yaw);
   const vertical=(y-a.y)*cos(a.tilt)-(u*sin(a.yaw)+(d-a.d)*cos(a.yaw))*sin(a.tilt);
   const across=abs(horiz)>.515*abs(vertical)?(horiz>0?'右':'左'):'';
   const elevation=abs(vertical)>.515*abs(horiz)?(vertical>0?'上':'下'):'';
   f.offCourse=across+elevation;
   f.broken=f.combo;f.combo=0;f.miss=f.clock;f.gap=max(.1,round((ratio-1)*a.r*10)/10);
   I.audio.cue('passBy',clamp(-u*.37,-.86,.86),f.broken>2?.84:.54);
   return
 }
 a.hit=true;
 f.hits++;f.combo++;f.longest=max(f.longest,f.combo);
 const centre=ratio<.39;
 if(centre)f.perfect++;
 f.points=100+round(60*(1.-ratio))+min(12,f.combo-1)*13;
 f.score+=f.points;f.stamp=f.clock;f.perfectHit=centre;
 I.audio.cue(centre?'bullseye':'quill',clamp(-u*.46,-.79,.79))
}
// Ease to the edges with zero lateral speed at full extension. In the
// middle the response is linear, so small taps remain predictable.
const reach= .48+.52*PI*.5;
function roundOff(n){
   let t=abs(n);return t<.48?n:Math.sign(n)*(.48+.52*sin((t-.48)/.52))
}
function update(dt){
 f.clock+=dt;
 const ready=f.ready>0;
 if(ready)f.ready=max(0,f.ready-dt);
 const key=g.keys;
 const touch=g.stick;
 const left=key.has('KeyA')||key.has('ArrowLeft'),right=key.has('KeyD')||key.has('ArrowRight');
 const up=key.has('KeyW')||key.has('ArrowUp'),down=key.has('KeyS')||key.has('ArrowDown');
 let ax=clamp(+right-left+touch.x,-1,1),ay=clamp(+up-down+touch.y,-1,1);
 const drive=key.has('Space')||key.has('ShiftLeft')||key.has('ShiftRight')||f.thrust;
 if(f.closing)ax=ay=0;
 const d=g.d,w=limit(d,3),hi=limit(d,5),lo=limit(d,4);
 const use=ready?0:1.;
 f.fast=dtmix(f.fast,drive&&!f.closing?use:0,3.17,dt);
 let breeze=sm(306,329,d)*sm(396,372,d);
 const push=(sin(f.clock*2.16)*.64+sin(f.clock*.817)*1.32)*breeze;
 const slide=sm(1.,.18,f.ready);
 const cap=9.3-.77*I.inCave(d)+5.26*f.fast+clamp(-f.pitch*3.,-.65,1.93);
 const air=clamp(fastComfort(),.75,1.);
 f.speed=dtmix(f.speed,f.closing?7.45:cap*air,2.39,dt);
 let run=slide*slide;
 const lateral=4.56+2.66*sm(3.1,7.17,w);
 f.sx=dtmix(f.sx,(ax*lateral+push)*run,6.38,dt);
 f.sy=dtmix(f.sy,ay*(2.52+1.77*sm(1.64,4.5,hi))*run,6.21,dt);
 const slope=incline(d),head=bearing(d);
 if(!f.closing)f.elapsed+=dt*run;
 const dd=f.speed*dt*run*cos(head)*cos(slope*.96);
 const next=d+dd,oldX=g.x,oldY=g.y,oldOffset=f.offset,oldLift=f.lift;
 const h=f.qy>0||(!f.qy&&f.sy>=0)?hi:lo;
 f.qx=clamp(f.qx+f.sx*dt/w,-reach,reach);
 f.qy=clamp(f.qy+f.sy*dt/h,-reach,reach);
 if(f.closing){
   const relax=sm(0,.82,f.tail);
   f.qx=dtmix(f.qx,0,relax*1.56,dt);
   f.qy=dtmix(f.qy,0,relax*1.73,dt)
 }
 f.offset=roundOff(f.qx)*limit(next,3);
 f.lift=roundOff(f.qy)*limit(next,f.qy>0?5:4);
 g.x=cx(next)+f.offset;g.y=max(cy(next)+f.lift,floorY(g.x,next)+1.04);g.d=next;
 f.vx=(f.offset-oldOffset)/dt;f.vy=(f.lift-oldLift)/dt;
 const face=dd>.0001?atan2(g.x-oldX,dd):head;
 const rise=dd>.0001?atan2(g.y-oldY,hypot(dd,g.x-oldX)):slope;
 const swing=clamp((face-f.angle)*1.13,-.46,.46);
 f.angle=I.angle(f.angle,face,13.56,dt);
 f.pitch=dtmix(f.pitch,clamp(rise,-.726,.719),10.95,dt);
 const open=clamp(1.-sm(.68,reach,abs(f.qx))*(ax*f.qx>0?1:0));
 const turn=clamp(.47*ax*open+.82*(bearing(next+4.9)-head)+swing+.042*f.vx,-1,1);
 f.bank=dtmix(f.bank,turn,6.31,dt);
 f.power=dtmix(f.power,clamp(.029+.66*f.fast+max(0.,f.pitch)*1.24+.56*sm(-.57,.78,sin(f.clock*1.72))*max(.11,.44+slope)+.86*(1-run)),3.82,dt);
 f.phase+=TAU*dt*(2.95+.83*f.fast+.52*f.power);
 f.progress=clamp(g.d/end);g.yaw=head;
 while(f.line.length<=end&&f.line.length<=next){
    const m=dd>.0001?clamp((f.line.length-d)/dd):0;
    f.line.push([+mix(oldX,g.x,m).toFixed(2),+mix(oldY,g.y,m).toFixed(2),+f.elapsed.toFixed(2)])
 }
 if(!f.closing&&f.gate<total){
   const a=gates[f.gate],to=plane(a,g.x,g.y,next);
   if(to>=0||next>a.d+6.25){
      const from=plane(a,oldX,oldY,d);
      const k=clamp(-from/max(.00001,to-from));
      award(a,mix(oldX,g.x,k),mix(oldY,g.y,k),mix(d,next,k));
      f.gate++
   }
 }
 if(next>=end)f.closing=true;
 if(f.closing){
   if(!f.tail)g.story.push([1.12,'mother'],[3.76,'baby']);
   if(f.tail<2.46&&f.tail+dt>=2.46&&f.hits)I.audio.cue('charm',0,.73);
   f.tail+=dt;
   if(f.tail>5.49&&!g.paused)finish()
 }
 effects.tick(f,dt)
}
function fastComfort(){return cfg.comfort?.78:1}

const aim=v(),behind=v(),screen=v(),destination=v(),dolly=v(),giftY=floorY(.44,462.99);
function delivery(body){
   const t=f.tail;
   if(!f.cut){
     f.cut={source:behind.clone(),dir:aim.clone().sub(behind)};
     f.cut.dir.normalize().multiplyScalar(6.25)
   }
   // Ease away from the raven while the feathers fall, without cutting
   // through the bird or the herd as the camera descends.
   const {source,dir}=f.cut;
   const drift=1.-Math.exp(-4.68*t);
   const wide=sm(1.27,.38,C.aspect);
   const transfer=sm(.028,2.82,t);
   const settle=sm(1.45,5.69,t);
   const side=1.+.65*wide;
   // Portrait lenses pull the dolly several metres uphill. Sample the end
   // mark once per aspect, preserving a smooth push over the uneven snow.
   if(f.cut.aspect!==C.aspect){
     f.cut.aspect=C.aspect;
     f.cut.rest=floorY(.288-3.41*side,462.93-8.78*side)+.85
   }
   dolly.set(.288-(5.71-2.3*settle)*side,f.cut.rest+1.37*(1.-settle),-462.93+(9.31-.53*settle)*side);
   C.position.copy(source).addScaledVector(dir,.287*drift).lerp(dolly,transfer);
   const lock=sm(.17,1.63,t);
   aim.lerp(body.position,.82*sm(0,1.34,t));
   const fall=sm(.83,3.62,t);
   destination.set(.14,giftY+8.03-5.84*fall,-470.4+7.44*fall);
   aim.lerp(destination,lock);
}
function beacon(){
  if(g.scene!=='flight'||!f.tail||!f.hits)return;
  const a=I.artifactLight,t=f.tail;
  const energy=sm(.74,3.22,t)*sm(5.99,4.17,t);
  a.position.set(-.916,giftY+3.51-.76*sm(3.4,5.22,t),-461.28);
  a.color.set(0xffb55d);a.intensity=6.93+energy*(27.+f.hits*.57)
}


function render(dt){
 if(C.view?.enabled)C.clearViewOffset();
 const d=g.d,ascend=sm(2.13,0.,f.ready);
 const swell=sm(1.68,4.88,f.tail);
 const lead=5.83+1.33*f.fast;
 const range=3.11+1.13*sm(1.13,.47,C.aspect)+.28*f.fast;
 const body=bird.root;
 body.position.set(g.x,g.y+.023*f.power*cos(f.phase),-d);
 body.rotation.set(-f.pitch,PI-f.angle,f.bank*.91,'YXZ');
 bird.animate({t:f.clock,phase:f.phase,power:f.power,dt,bank:f.bank,pitch:f.pitch,speed:f.speed,spread:1});
 const slope=incline(d-1.3);
 const lookD=bearing(d+2.65);
 const soft=sm(.91,.37,C.aspect);
 const headShift=clamp(f.vx*.029,-.29,.29);
 const tailUp=.54+.13*f.fast;
 let delta=range*cos(slope);
 behind.set(g.x-delta*sin(lookD+headShift),g.y+tailUp-range*sin(slope)-.133*f.vy,-d+delta*cos(lookD+headShift));
 const camY=floorY(behind.x,-behind.z)+.54;
 behind.y=max(behind.y,camY);
 
 let p=d+lead;
 aim.set(g.x+cx(p)-cx(d)+headShift*.5,g.y+(cy(p)-cy(d))*.68+.17*f.vy+1.17+.18*soft,-p);
 C.position.copy(behind);
 C.up.set(0,1,0);
 if(f.closing)delivery(body);
 if(ascend<1){
   const arc=1.-ascend;
   C.position.x-=arc*1.99;C.position.z-=arc*.79;C.position.y-=arc*.61;
   aim.lerp(body.position,.713*arc)
 }
 C.lookAt(aim);
 C.rotateZ(.098*f.bank*(1.-sm(0,.75,f.tail)));
 C.fov=60.3+6.31*f.fast+13.31*soft-(8.34+2.68*(1.-soft))*swell;C.updateProjectionMatrix();C.updateMatrixWorld();
 effects.draw(f,bird);hud()
}
function hud(){
 const n=gates[f.gate];
 const missed=f.miss>f.stamp;
 const gap=f.clock-(missed?f.miss:f.stamp);
 const txt=$('harvest');
 set($('flightCount'),f.hits+' / '+total);
 set($('flightPoints'),f.score.toLocaleString('en-US')+' 分');
 $('flightArc').style.setProperty('--range',100*f.progress+'%');
 const intro=f.ready>0?1:C.aspect<.97?sm(1.66,1.28,f.elapsed)*(f.gate?0:1):sm(5.36,3.32,f.elapsed);
 let hit=f.ready>0?'':gap<1.32?(f.perfectHit?'穿心　':'')+'+'+f.points+(f.combo>1?'　'+f.combo+' 连击':''):'';
 if(missed&&gap<1.32)hit=(f.broken>2?'连击中断　':'')+'偏'+f.offCourse+' '+f.gap.toFixed(1)+' 米';
 txt.classList.toggle('missed',missed);
 set(txt,hit);txt.style.opacity=sm(1.26,.87,gap)*sm(0,.08,gap);
 txt.style.transform='translate(-50%,'+(-12*sm(0,1.26,gap))+'px)';
 const h=$('flightHelp');
 $('airHUD').classList.toggle('returning',f.closing);
 const replay=!f.closing&&best&&f.ready>.64;
 h.classList.toggle('echoLine',!!replay);
 set(h,f.closing?(f.hits?'送回 '+f.hits+' 根火羽':'飞抵象群'):replay?'个人最佳航迹':f.ready>1?'渡鸦飞越':I.ui.touch?'左侧摇杆升降、转向　按住右侧加速':'W / S 升降　 A / D 转向　 空格加速');
 h.style.opacity=f.closing?sm(3.12,3.78,f.tail):intro;
 const guide=$('flightGuide');
 guide.hidden=!n||f.closing;
 if(n){
   screen.set(n.x,n.y,-n.d).project(C);
   const z=Math.max(.01,(n.d-g.d));
   const far=Math.max(Math.abs(screen.x)/.82,Math.abs(screen.y)/.69);
   const k=sm(10.2,19,z)+.93*sm(.83,1.11,far);
   guide.hidden=k<.013||screen.z>1;
   if(guide.hidden)return;
   const edge=far>1;
   guide.classList.toggle('turn',edge);
   const guard=max(far,1);
   const skew=edge?Math.atan2(screen.x*innerWidth,screen.y*innerHeight):PI;
   guide.style.left=(50+50*screen.x/guard)+'%';
   guide.style.top=(50-50*screen.y/guard)+'%';
   guide.style.opacity=clamp(k);
   guide.style.setProperty('--turn',skew+'rad');
   set(guide.lastElementChild,edge?round(z)+' m':'')
 }
}
const stick=$('flightStick'),nub=stick.firstElementChild;
function resetInput(){
 g.stick.x=g.stick.y=0;
 f.thrust=0;drag=null;
 nub.style.transform='';$('rush').classList.remove('held')
}
function move(e){
 if(g.paused||g.scene!=='flight'||drag?.id!==e.pointerId)return;
 const w=e.currentTarget===stick?stick.offsetWidth*.36:clamp(innerHeight*.136,48,160),dx=e.clientX-drag.x,dy=drag.y-e.clientY;
 let r=max(w,hypot(dx,dy));
 g.stick.x=dx/r;g.stick.y=dy/r;
 nub.style.transform='translate('+g.stick.x*36+'%,'+(-g.stick.y*36)+'%)'
}
for(let el of [stick,$('view')]){
 el.addEventListener('pointerdown',e=>{
   if(g.scene!=='flight'||g.paused||drag||e.button!=0)return;
   e.preventDefault();el.setPointerCapture(e.pointerId);let b=el.getBoundingClientRect();
   drag={id:e.pointerId,x:el===stick?b.x+b.width*.5:e.clientX,y:el===stick?b.y+b.height*.5:e.clientY};move(e)
 });
 el.addEventListener('pointermove',move);
 for(let ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{
   if(e.pointerId!==drag?.id)return;
   drag=null;g.stick.x=g.stick.y=0;nub.style.transform=''
 })
}
const rush=$('rush');
rush.onpointerdown=e=>{e.preventDefault();rush.setPointerCapture(e.pointerId);f.thrust=1;rush.classList.add('held')};
rush.onpointerup=rush.onpointercancel=rush.onlostpointercapture=()=>{f.thrust=0;rush.classList.remove('held')};
$('flightPhoto').onclick=()=>I.photo.open();$('flightPause').onclick=pause;
I.flight={beacon,invite,start,pause,exit,update,render,remember,course:gates,cx,cy,limit,get state(){return f},get best(){return best},get bird(){return bird}}
})();
