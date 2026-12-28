'use strict';
(()=>{
const I=Ice,{T,v,rgb,uni,world,camera:C,renderer:R,game:g,settings:cfg,sm,mix,dtmix,abs,hypot,min,max,sin,cos,PI,clamp,floorY,ui}=I;
const rim=new T.DirectionalLight(0xffe4bd,1.29);rim.position.set(-.74,.85,.51);world.add(rim);
const size=new T.Vector2(),tmp=v(),cp=v(),look=v(),pp=v(),q=new T.Quaternion(),q1=new T.Quaternion();
let distance=4.42,posY=28,ratio=1,renderHeight=0,redraw=false;
// A long frame during shader warm-up, page switches or saving a photo
// should not keep the player at a low resolution. Adjust only after two
// sustained bad windows and require a longer stable spell for recovery.
let level=0,quality=cfg.quality,slow=0,stable=0,cool=1.7;
const scales=[1,.855,.73,.642],sampleFrames=[];
I.autoScale=1;I.lightPass=false;
function resize(preserve=false){
 if(quality!==cfg.quality){quality=cfg.quality;level=0}
 if(preserve!==true){slow=stable=0;cool=1.7;sampleFrames.length=0}
 I.autoScale=quality==='auto'?scales[level]:1;
 I.lightPass=quality==='auto'&&level>=2;
 let w=innerWidth,h=innerHeight;
 if(I.photo?.active)[w,h]=I.photo.viewport(w,h);
 C.aspect=w/h;
 ratio=cfg.quality==='high'?min(2.2,3100/w,1900/h):cfg.quality==='medium'?min(max(1,devicePixelRatio),1.32,1650/w,1050/h):cfg.quality==='low'?min(1,1152/w,820/h):min(max(devicePixelRatio,1.1),2080/w,1320/h)*I.autoScale;
 R.setDrawingBufferSize(w,h,ratio);R.getDrawingBufferSize(size);C.updateProjectionMatrix();renderHeight=size.y;redraw=true;if(I.photo?.active)I.photo.refresh();
}
I.resize=resize;window.addEventListener('resize',resize);resize();
function adapt(elapsed){
 if(quality!=='auto'||g.paused||document.hidden||elapsed>.35||elapsed<.001)return;
 if(cool>0){cool-=elapsed;return}
 sampleFrames.push(elapsed);
 if(sampleFrames.length<53)return;
 sampleFrames.sort((a,b)=>a-b);
 const bad=sampleFrames[26]>.026||sampleFrames[41]>.038;
 const good=sampleFrames[40]<.0195&&sampleFrames[48]<.024;
 sampleFrames.length=0;
 slow=bad?slow+1:0;stable=good?stable+1:0;
 const levelTo=slow>=2?min(level+1,scales.length-1):stable>=6?max(level-1,0):level;
 if(level!==levelTo&&g.scene!=='ending'&&g.scene!=='vision'&&!g.gateFlash&&!g.encounter&&!g.hold){
   level=levelTo;cool=level>=2?5:3.2;slow=stable=0;resize(true)
 }
}
function menu(t){
 const ar=C.aspect,portrait=ar<=1;
 let f=portrait?clamp(2*Math.atan(.371/Math.max(.32,ar))*180/PI,58,96):sm(1.58,1.1,ar)*8+53.75;
 let extra=sm(1.9,1.04,ar);
 let drift=.102*sin(t*.149);
 if(portrait){
  cp.set(-1.8+drift*.44,29.30+.023*cos(t*.21),7+1.36*sm(.47,.87,ar));
  look.set(2.37,29.66,-1.21)
 }else{
  cp.set(-.84+drift,28.77+.028*cos(t*.21),4.91+extra*1.61);
  look.set(-.48+drift*.12,29.43+.14*extra,-.27)
 }
 C.position.copy(cp);C.lookAt(look);
 if(portrait)C.setViewOffset(innerWidth,innerHeight,0,innerHeight*.184,innerWidth,innerHeight);
 else if(C.view?.enabled)C.clearViewOffset();
 C.fov=f;C.updateProjectionMatrix()
}
let packLift=0,arMo=0,followRise=0,followRange=0;
let openingHold=0,welcome=0,shoulder=.63,along=0,rescueMix=0,knotView=0,autoAngle=0,camLift=0,findMix=0,findAngle=0,etchView=0,etchYaw=0,panorama=0;
const relicAim=v(),relicEye=v(),relicLine=v(),relicStone=v();
let relicPose=null,findLift=0;
function chooseFind(p,yaw,portrait){
 const {x,d}=g,dx=p.x-x,dd=p.d-d;
 const alpha=Math.atan2(dx,dd),candidates=[];
 const diam=portrait?4.76:3.27;
 const cub=g.cub;
 // Try each shoulder. The view should clear the torch and the calf's
 // shoulders before we choose which way to pan, then stay put.
 relicAim.set((x+p.x)*.5,(g.y+p.y)*.5+1.046,-(d+p.d)*.5);
 relicStone.set(p.x,p.y+.948,-p.d);
 for(let s of [-1,1])for(let off of [1.217,.954,1.46,1.72,.78,1.97]){
    const a=alpha+s*off,S=sin(a),D=cos(a),flat=diam*.956;
    const ax=relicAim.x-flat*S,ad=-relicAim.z-flat*D;
    const turn=abs(Math.atan2(sin(a-yaw),cos(a-yaw)));
    const dt=hypot(ax-p.x,ad-p.d);
    let score=turn*.658+(s>0?.145:0)+.734*abs(off-1.217);
    const gap=(u,w,r)=>{
       const L=hypot(u-ax,w-ad);
       const k=clamp(((u-ax)*(p.x-ax)+(w-ad)*(p.d-ad))/(dt*dt));
       return min(hypot(u-ax-(p.x-ax)*k,w-ad-(p.d-ad)*k)-r,L-1.24*r)
    };
    const girth=gap(x,d,.45);
    score+=max(0,.42-girth)*12.;
    // The raised torch sits to the scout's right when facing a find.
    score+=max(0,.295-gap(x-.48*cos(alpha)+.42*sin(alpha),d+.48*sin(alpha)+.42*cos(alpha),.16))*10.1;
    if(g.stage>=2&&g.stage<7&&I.dist(cub)<6.59){
       const cx=cub.x,cd=cub.d;
       const dist=gap(cx,cd,.91);
       const u=(cx-ax)*D-(cd-ad)*S,j=(cx-ax)*S+(cd-ad)*D;
       score+=max(0,.33-dist)*18.86;
       const front=sm(flat-.13,flat-1.27,j);
       const blocked=abs(u)*.89-.58*max(0,j);
       score+=front*max(0,1.63-blocked)*1.64;
    }
    const y=relicAim.y+1.04;
    const cliff=max(0,floorY(ax,ad)+.39-y);
    score+=8.42*cliff;
    for(let wall of I.barriers[Math.floor(ad/10)+6]||[]){
       if(wall.top<.47||wall.y+wall.top+.11<y||wall.r<.28)continue;
       score+=max(0,.57-gap(wall.x,wall.d,wall.r))*7.17;
    }
    candidates.push({a,ax,ad,y,score})
 }
 candidates.sort((a,b)=>a.score-b.score);
 let winner=Infinity,view=alpha-1.217;
 for(let o of candidates){
   if(o.score>winner)break;
   relicEye.set(o.ax,o.y,-o.ad);
   const range=relicLine.subVectors(relicEye,relicStone).length();
   const available=I.photoRoom.cast(relicStone,relicLine.normalize(),range,.092);
   const penalty=(range-available)*6.87;
   if(o.score+penalty<winner){view=o.a;winner=o.score+penalty}
 }
 findAngle=view;relicPose=p
}
// Settle at a three-quarter view where the painted face is legible.
// Compose in the horizontal camera plane and keep the chosen shoulder
// until the scout steps away. The reverse also carries the animal mark.
const etchAim=v(),drawingEye=v(),drawingOrigin=v(),drawingRay=v();
let etchRange=6,etchPitch=.22,etched=null;
function chooseGlyph(p,yaw,portrait){
 const {x,d,cub}=g,dx=x-p.x,dd=d-p.d,rot=p.root.rotation.y;
 const face=Math.atan2(-dx,dd);
 const tx=dx+.512*sin(face)-.498*cos(face);
 const td=dd-.512*cos(face)-.498*sin(face);
 const list=[];
 const spread=Math.tan((portrait?69:55)*PI/360)*C.aspect;
 for(let side of [1,-1])for(let j=-10;j<=10;j++){
   const a=-rot+(side===1?0:PI)+j*.089;
   const c=cos(a),s=sin(a);
   const u=c*dx-s*dd,z=s*dx+c*dd;
   const l=c*tx-s*td,h=s*tx+c*td;
   const f=c*(cub.x-p.x)-s*(cub.d-p.d),b=s*(cub.x-p.x)+c*(cub.d-p.d);
   const shift=u*(portrait?.358:.439);
   const pitch=portrait?.251:.212;
   const L=max(5.6,4.12-z,(abs(shift)+1.37)/spread,(abs(u-shift)+.77)/spread-z,(abs(l-shift)+.36)/spread-h);
   const range=L/cos(pitch);
   const X=p.x+shift*c,D=p.d-shift*s,Y=p.y+1.462;
   const ex=X-L*s,ed=D-L*c,ey=Y+range*sin(pitch);
   const deviation=abs(Math.atan2(sin(a-yaw),cos(a-yaw)));
   const normal=side*((ex-p.x)*sin(rot)-(ed-p.d)*cos(rot))/hypot(ex-p.x,ed-p.d);
   const px=shift*1/(L-.54);
   const projected=(x,z)=>((x-shift)/(L+z)+px)*(L-.54);
   const portraitGap=max(0,1.61-abs(projected(u,z)));
   let score=.77*deviation+.49*abs(j)*.089+.683*max(0,1.85-abs(u));
   score+=15*max(0,.774-normal)**1.44;
   score+=9.45*portraitGap+16*max(0,1.31-abs(projected(l,h)));
   score+=1.45*abs(max(0,abs(projected(u,z))-3.33));
   score+=.52*max(0,L-6.68);
   if(b>-.9-L&&b<.63){
      const clear=abs(projected(f,b));
      score+=min(9.1,max(0,1.84-clear)*3.51);
      if(b<z-.53)score+=5.21*max(0,1.34-abs(projected(u,z)-projected(f,b)))
   }
   score+=6.24*max(0,floorY(ex,ed)+.61-ey);
   if((dx*sin(rot)-dd*cos(rot))*side<-.18)score+=22;
   list.push({a,side,ex,ey,ed,X,Y,D,pitch,range,score})
 }
 list.sort((a,b)=>a.score-b.score);
 let cost=1e4,best=list[0];
 for(const m of list){
   if(m.score>=cost)break;
   drawingEye.set(m.ex,m.ey,-m.ed);
   const barrier=(sx,sy,sd)=>{
     drawingOrigin.set(sx,sy,-sd);
     const length=drawingRay.subVectors(drawingEye,drawingOrigin).length();
     return length-I.photoRoom.cast(drawingOrigin,drawingRay.normalize(),length,.077)
   };
   let bonus=8.41*barrier(x,g.y+1.18,d)+5.17*barrier(p.x+tx,g.y+1.92,p.d+td);
   if(m.score+bonus<cost){
     bonus+=6.2*barrier(p.x+.81*sin(rot)*m.side,p.y+1.76,p.d-.81*cos(rot)*m.side);
     if(m.score+bonus<cost){cost=m.score+bonus;best=m}
   }
 }
 etchAim.set(best.X,best.Y,-best.D);etchRange=best.range;etchPitch=best.pitch;
 etchYaw=best.a;etched=p
}
function cameraArm(dt){
 const d=g.d,x=g.x,y=g.y,portrait=C.aspect<1;
 if(C.view?.enabled)C.clearViewOffset();
 // Keep both characters visible in narrow viewports until the first reply.
 if(g.sceneTime<.05)openingHold=welcome=0;
 const invitation=portrait&&g.stage===0&&g.walkDist<.12&&g.manual<=0&&abs(g.yaw)<.1;
 openingHold=invitation?.877:max(0,openingHold-dt*1.06);
 const intro=sm(0,1,max(g.transition,openingHold));
 let startFov=53.75;
 if(intro){menu(g.t);q.copy(C.quaternion);pp.copy(C.position);startFov=C.fov;
   if(C.view?.enabled)C.setViewOffset(innerWidth,innerHeight,0,innerHeight*.184*intro,innerWidth,innerHeight)
 }
 let yaw=g.yaw,pitch=g.pitch;
 // When the mother trumpets, leave breathing room over the raised tip.
 const answer=g.stage===0&&!portrait&&g.manual<=0&&g.walkDist<.11&&abs(g.yaw)<.21;
 welcome=dtmix(welcome,+answer,answer?5.6:3.08,dt);
 const firstLook=sm(0,1,welcome);
 pitch-=.143*firstLook;
 let rescue=g.stage===1&&I.dist(I.bond)<4.4||g.bondTime>.01;
 const active=rescue&&(g.move<.26||g.hold>.001)&&!(g.manual>0);
 if(active&&rescueMix<.011){
   let alpha=Math.atan2(g.cub.x-x,g.cub.d-d);
   let delta=Math.atan2(sin(alpha-yaw),cos(alpha-yaw));
   autoAngle=alpha+((alpha>-.79&&alpha<.78)?1:delta>0?-1:1)*1.21;
 }
 if(g.sceneTime<.08){rescueMix=knotView=0;along=0;camLift=0;findMix=findLift=0;etchView=panorama=0;distance=g.dist+.28}
 knotView=dtmix(knotView,g.near?.tag==='free'?sm(.16,.42,g.hold):0,7.28,dt);
 if(active&&(g.hold>.01&&(g.move<.31||I.dist(I.rescueSpot)<.48)||g.bondTime>0))autoAngle=I.angle(autoAngle,1.791+.397*knotView,3.92,dt);
 rescueMix=dtmix(rescueMix,+active,active?3.55:6.17,dt);
 const focus=sm(0,1,rescueMix);
 yaw+=Math.atan2(sin(autoAngle-yaw),cos(autoAngle-yaw))*focus;
 // Frame the find next to the scout. A torch held directly in front of
 // the camera would otherwise mask small objects at arm's length.
 const item=g.near?.tag==='item'&&g.scene==='play'&&g.near.h>.68&&g.move<.29&&g.jump<.04&&g.manual<3.43;
 if(item&&(findMix<.045||relicPose!==g.near.obj))chooseFind(g.near.obj,yaw,portrait);
 findMix=dtmix(findMix,+item,item?4.15:8.32,dt);
 const find=sm(0,1,findMix);
 yaw+=Math.atan2(sin(findAngle-yaw),cos(findAngle-yaw))*find;
 let liftFind=0;
 if(find>.003&&g.stage>=2&&g.stage<7){
    // The calf may walk across our first choice of lens while settling
    // beside us on safe ice. Rise gently rather than changing shoulders.
    const cx=g.cub.x-relicAim.x,cd=g.cub.d+relicAim.z;
    const along=-cx*sin(yaw)-cd*cos(yaw);
    const cross=abs(cx*cos(yaw)-cd*sin(yaw));
    const clear=floorY(g.cub.x,g.cub.d)+1.674-relicAim.y;
    const angle=Math.atan2(clear,max(.56,along));
    liftFind=sm(.1,.764,along)*sm(2.07,.68,cross)*sm(portrait?5.22:3.96,portrait?4.1:3.16,along)*clamp(angle-.184,0,.441);
 }
 findLift=dtmix(findLift,liftFind,4.68,dt);
 pitch=mix(pitch,.292+findLift,find);
 const slope=(1-find)*clamp((floorY(x+3.55*sin(yaw),d+3.55*cos(yaw))-floorY(x,d))*.117,-.14,.15);
 along=dtmix(along,slope,2.7,dt);pitch=mix(pitch-along,.223+.14*knotView,focus);
 const icefall=I.calving.slope(g);pitch=mix(pitch,.037,.82*icefall);
 // In single file the calf can fill the foreground, especially when the
 // glacier tilts the view skyward. Lift the camera along an arc and ease
 // back gradually. Preserve manual composition and collectible closeups.
 const friend=g.stage>=2&&g.stage<7&&!g.encounter;
 const bx=g.cub.x-x,bd=g.cub.d-d;
 const rear=-bx*sin(yaw)-bd*cos(yaw),edge=abs(bx*cos(yaw)-bd*sin(yaw));
 const onIce=sm(112,123,d)*sm(201,192,d);
 const regular=(1.-find)*(1.-focus)*(1.-panorama)*sm(1.62,0,g.manual);
 const block=friend?sm(.28,1.25,rear)*sm(6.79,4.12,rear)*sm(1.96,.59,edge):0;
 const heightAim=regular*block*max(0,.344-.045*icefall-pitch);
 const armAim=friend?regular*(onIce*(portrait?.471:.84)+block*(.52+sm(1.8,4.2,rear)*1.37)):0;
 const riseGoal=g.sceneTime<.04?heightAim:dtmix(followRise,heightAim,heightAim>followRise?6.8:2.84,dt);
 followRise=g.sceneTime<.04?riseGoal:followRise+clamp(riseGoal-followRise,-.48*dt,.81*dt);
 followRange=g.sceneTime<.04?armAim:dtmix(followRange,armAim,3.99,dt);
 pitch+=followRise;
 const splash=g.loss===1?sm(.016,.72,2.1-g.freeze):0;
 if(splash) pitch=mix(pitch,max(pitch,.622+.31*block),splash);
 // On approach, keep the paint, the torch and the scout on separate sightlines.
 const tablet=g.near?.tag==='glyph'&&g.near?.obj;
 const inspect=!!tablet&&g.move<.33&&g.jump<.04&&g.manual<3.43;
 if(inspect&&(etchView<.051||etched!==tablet))chooseGlyph(tablet,yaw,portrait);
 etchView=dtmix(etchView,+inspect,inspect?3.7:5.84,dt);
 const accent=sm(0,1,etchView);
 yaw+=Math.atan2(sin(etchYaw-yaw),cos(etchYaw-yaw))*accent;
 pitch=mix(pitch,etchPitch,accent);
 const towards=sm(.54,.95,cos(yaw)),gentle=1-sm(.08,.28,abs(g.pitch-.193));
 const nearHerd=sm(397,417,d)*sm(473,462,d)*towards*gentle*(g.stage>=6?1:0)*(1-find);
 panorama=dtmix(panorama,nearHerd,2.31,dt);
 pitch=mix(pitch,-.071,panorama);
 // Move the mother out from behind the torch on the last few steps.
 const viewSide=panorama*sm(441,456,d)*(1-find);
 yaw-=viewSide*.281;
 // Look past the throwing hand and down the arc of the falling tinder.
 const nudge=I.headwind.focus();
 const windView=I.headwind.data.tilt*regular;
 if(windView>.001){
    const a=Math.atan2(bx,bd);
    const wait=sm(.05,.84,I.headwind.data.wait);
    const diff=Math.atan2(sin(a-yaw),cos(a-yaw));
    const n=sm(1.46,.57,abs(diff))*sm(1.43,2.87,hypot(bx,bd));
    yaw+=windView*n*mix(-.189,min(-.13,clamp(diff-.391,-.778,.77)),wait);
    pitch+=windView*.048
 }
 if(nudge){
    yaw+=Math.atan2(sin(nudge.dir-yaw),cos(nudge.dir-yaw))*nudge.weight;
    pitch=mix(pitch,.349,nudge.weight)
 }
 const kindle=I.kindleView(g),aim=I.castAngle();
 if(kindle){
   yaw+=aim.dir*kindle*((portrait?.591:.763)+aim.near*.165);
   pitch=mix(pitch,(portrait?.421:.356)+.213*aim.near+.255*aim.down,kindle);
 }
 let ray=tmp.set(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
 if(abs(y-posY)>2||g.sceneTime<.04)posY=y;
 posY=dtmix(posY,y-g.jump*.48,12.9,dt);
 let offset=(g.stage>=2?.76:.48)*(portrait?.58:1);
 if(g.stage===0)offset=portrait?1.13:.43;
 if(friend&&portrait){
    const lateral=bx*cos(yaw)-bd*sin(yaw);
    const frame=onIce*regular*sm(4.91,2.71,I.dist(g.cub));
    offset=mix(offset,clamp(lateral*.417,-.87,.87),frame)
 }
 offset+=firstLook*.42;

 offset=mix(offset,portrait?.47:.75,accent);
 offset+=panorama*(portrait?.25:.47);
 shoulder=dtmix(shoulder,offset,4,dt);
 const companionView=g.stage>=2&&g.stage<7;
 let det=mix(g.dist+(companionView?.78:.28),portrait?4.86+.92*sm(1,3,I.dist(g.cub)):3.1+sm(1.15,3.,I.dist(g.cub))*.57,focus);
 let lift=(companionView?.158:.09)*clamp(g.dist/4.)+.33*panorama+.21*accent-.276*kindle-1.074*splash;
 det=mix(det,portrait?5.97:4.39,kindle);
 det+=followRange*(1.-kindle)*(1.-find)*sm(1.7,3.88,g.dist)*(1.-.82*splash);
 det+=.73*panorama+firstLook*(.81+.85*sm(1.65,1.12,C.aspect));
 look.set(mix(x+cos(yaw)*shoulder,(g.cub.x+x)*.5,focus),mix(posY+1.18+lift,(posY+floorY(g.cub.x,g.cub.d))*.5+.81,focus),mix(-d+sin(yaw)*shoulder,-(g.cub.d+d)*.5,focus));
 if(kindle){
    const reach=.344+.086*aim.near;
    look.x=mix(look.x,mix(x,aim.pit.x,reach),kindle);
    look.z=mix(look.z,-mix(d,aim.pit.d,reach),kindle);
    look.y=mix(look.y,mix(posY+.968,aim.pit.y+.711,reach),kindle)
 }
 if(nudge){
    const k=nudge.weight;
    look.x=mix(look.x,nudge.x,k);
    look.z=mix(look.z,-nudge.d,k);
    look.y=mix(look.y,nudge.y,k);
    det=mix(det,nudge.range,k)
 }
 if(accent>0){look.lerp(etchAim,accent);det=mix(det,etchRange,accent)}
 if(find>0){look.lerp(relicAim,find);det=mix(det,portrait?4.76:3.27,find)}
 if(g.encounter){
   const e=g.encounter;
   const big=C.aspect>1.04;
   const active=g.move<.27&&g.manual<=0&&g.jump<=.02&&e.elapsed>.64;
   if(!active&&g.move>.45)e.frameTurn=-1;
   e.zoom=dtmix(e.zoom||0,+active,active?2.66:5.5,dt);
   const base=e.k*sm(8.7,3.8,I.dist(g.cub)),z=base*sm(0,1,e.zoom);
   if(active&&e.frameTurn!==e.turn){
     // Choose a three-quarter angle where no pair of silhouettes overlaps.
     const w=I.pack[e.turn],wx=e.x+w.side*3.35,wd=e.d+1.85;
     let points=[[x,d,.62],[e.x,e.d,.74],[wx,wd,1.02]];
     let best=1e3;
     for(let k=-11;k<=11;k++){
       let a=yaw+k*.098,r=cos(a),s=sin(a);
       let us=points.map(([X,D])=>r*(X-x)-s*(D-d)),vs=points.map(([X,D])=>s*(X-x)+r*(D-d));
       let L=min(...us),H=max(...us),avg=(L+H)/2;
       let dist=3.28,score=abs(k)*.056;
       for(let i=0;i<3;i++){
         dist=max(dist,(abs(us[i]-avg)+points[i][2]+.29)/(.51*C.aspect)-vs[i],3.34-vs[i]);
         for(let j=0;j<i;j++){
           let close=abs(us[j]-us[i]);
           score+=4.94*max(0,1.44-close)**2
         }
       }
       score+=dist*.52+abs(vs[2])*.21+max(0,Math.abs(avg)-2.08)*2.17;
       if(score<best){best=score;e.auxYaw=a;e.auxDist=min(9.1,dist);e.auxLateral=avg}
     }
     e.frameTurn=e.turn
   }
   const aim=e.auxYaw??yaw;
   e.pan=I.angle(e.pan??yaw,aim,3.07,dt);
   e.range=dtmix(e.range??det,e.auxDist??det,3.84,dt);
   e.shift=dtmix(e.shift??0,e.auxLateral??0,3.95,dt);
   yaw+=Math.atan2(sin(e.pan-yaw),cos(e.pan-yaw))*z;
   det=mix(det+base*(portrait?2.8:.33),e.range,z);
   pitch=mix(pitch,portrait?.256:.137,z);
   ray.set(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
   look.x=mix(look.x,x+cos(yaw)*e.shift,z);look.z=mix(look.z,-d+sin(yaw)*e.shift,z);
   look.y=mix(look.y,posY+1.,z)
 }
 let minPitch=pitch;
 // Find the smallest angle that clears the snow. For vertical walls retreat
 // along the same sightline instead of pitching the entire shot overhead.
 for(let n=0;n<2;n++){
   for(let i=.55;i<det+.12;i+=.18){
    let a=look.x-ray.x*i,b=-look.z+ray.z*i,h=look.y-ray.y*i;
    let surface=floorY(a,b)+.32;
    let edge=0;
    for(let wall of I.barriers[Math.floor(b/10)+6]||[]){
      if(wall.r<.61)continue;
      // The focus point may lie on the carving. The final sweep still
      // checks the actual slab from the scout to the camera.
      if(accent>.01&&etched&&wall.x===etched.x&&wall.d===etched.d)continue;
      if(nudge&&nudge.weight>.04&&wall.x===I.camps[6].x&&wall.d===I.camps[6].d)continue;
      let rr=wall.r+.192+Math.min(.33,wall.top*.031);
      if(h<wall.y+wall.top+.168&&(a-wall.x)**2+(b-wall.d)**2<rr*rr){
       if(wall.top>3.9&&i<1.3)continue;
       edge=max(edge,wall.y+wall.top+.168)
      }
    }
    if(h<surface||edge>0){
       let trial=Math.asin(clamp((max(surface,edge)-look.y)/i,-1,1));
       if(n===0){
         if(trial<.66)minPitch=max(minPitch,trial+.025);
       }else if(h<surface-.08||edge>0){det=max(1.32,i-.18);break}
    }
   }
   if(!n){
    camLift=dtmix(camLift,minPitch-pitch,minPitch>pitch?12.7:4.27,dt);
    let p=pitch+camLift;
    ray.set(sin(yaw)*cos(p),-sin(p),-cos(yaw)*cos(p));
   }
 }
 // Swing over a large animal behind the player without crossing its
 // silhouette. Keep the optical axis near the player at high angles.
 let rise=0,center=0;
 if(g.d<23||g.d>443){
   const u=sin(yaw),w=cos(yaw);
   const offsetX=look.x-x,offsetD=-look.z-d;
   for(const o of g.animals){
     if(!o.adult||I.dist(o)>det+6.18)continue;
     const ground=floorY(o.x,o.d);
     const reach=(o.s*4.26+ground+.12)-look.y;
     for(let i=.14;i<det+.38;i+=.22){
       const ax=x-i*u,ad=d-i*w;
       const gap=I.mammothGap(o,ax,ad);
       const edge=I.mammothGap(o,ax+offsetX,ad+offsetD);
       center=max(center,sm(1.3,-.19,min(gap,edge))*sm(.015,.47,i));
       if(gap>=.968)continue;
       const theta=Math.atan2(reach,i);
       rise=max(rise,(theta-pitch-camLift)*sm(.968,-.087,gap)*sm(.08,.44,i));
     }
   }
 }
 if(g.sceneTime<.061){arMo=center;packLift=rise}
 arMo=dtmix(arMo,center,center>arMo?12.18:5.41,dt);
 const retreat=g.steer>0||g.manual>3.4?4.48:2.72;
 const advance=dtmix(packLift,rise,rise>packLift?11.36:4.85,dt);
 packLift+=clamp(advance-packLift,-2.06*dt,retreat*dt);
 if(arMo>.002||packLift>.002){
    look.x=mix(look.x,x,arMo);look.z=mix(look.z,-d,arMo);
    const p=min(1.423,pitch+camLift+packLift);
    ray.set(sin(yaw)*cos(p),-sin(p),-cos(yaw)*cos(p));
    det=mix(det,max(4.1,det*.876),arMo)
 }
 const lensDelta=dtmix(distance,det,det<distance?18.9:5.25,dt)-distance;
 distance+=clamp(lensDelta,-dt*10.4,dt*7.32);
 C.position.copy(look).addScaledVector(ray,-distance);
 C.position.y=max(C.position.y,floorY(C.position.x,-C.position.z)+.235);
 if(cfg.shake&&g.shake>0)C.position.y+=.179*sin(g.t*51)*g.shake;
 if(!intro)C.position.copy(I.stoneWalls.view(x,y,d,C.position));
 const widen=intro?0:I.vaultView(C.position,look,dt,find);
 C.lookAt(look);
 if(!intro&&d>=205&&d<=325)I.vaultAim(C,dt,accent);
 // Aim only the lens up the face of the far peaks. The camera stays above
 // the rising ground immediately behind the traveller on the downslope.
 C.rotateX(panorama*mix(.127,.046,sm(442,456,d)));
 I.focusMoment={d:C.position.distanceTo(look),k:max(.29*focus,.38*find)};
 C.fov=mix(58+widen+4.6*icefall+2.25*g.run-3*focus-5*find-2.9*accent+6.35*panorama+(portrait?14:0),startFov,intro);
 if(intro){C.position.lerp(pp,intro);C.quaternion.slerp(q,intro)}
 C.updateProjectionMatrix()
}
// The listener sees a single broad composition of the three actual slabs.
 // A gentle push precedes the last reply. The player camera continues
 // following input underneath, so walking out of the shot is seamless.
function listen(){
 let p=sm(0,4.11,4.4-g.puzzle),a=C.aspect;
 let wide=sm(1.2,1.8,a),k=sm(1.25,.64,a);
 let d=253.63+p*1.04-3.48*k;
 C.position.set(-4.37+.36*p,12.45-.21*p+1.82*k,-d);
 C.lookAt(-4.12,8.26+wide*.47,-267.86);
 let aperture=11.23/(265.-d+.19*k);
 C.fov=clamp(Math.atan(aperture/a)*360/PI,43,139);C.updateProjectionMatrix();
 I.focusMoment=null
}
function render(dt){
 I.beforeShot(g);
 const menuScene=g.scene==='title';
 if(menuScene)menu(g.t);else if(g.scene==='flight')I.flight.render(dt);else if(g.scene==='vision')I.migration.render();else if(g.scene==='ending')I.family.camera(g.ending);else cameraArm(dt);
 if(g.scene==='ending'&&I.ui.kind==='end')I.keepsake.layout();
 if(g.listen&&g.scene==='play')listen();
 if(g.gateFlash)I.threshold.lens();
 C.updateMatrixWorld();
 const fromSky=g.scene==='flight'?sm(.17,2.21,I.flight.state.tail):0;
 const lx=mix(g.x,.31,fromSky),ly=mix(g.y,15.23,fromSky),ld=mix(g.d,463.2,fromSky);
 I.light(g.t,lx,ly,ld,dt,menuScene);
 rim.intensity=.94-.42*uni.night.value-.97*uni.cave.value;
 I.groundVisibility(ld);I.refreshBatches(lx,ld);
 I.updateLandmarks(g);I.calving.render(g);I.threshold.render();I.family.keyLight();I.flight.beacon();I.squalls(g);I.updateBodies(g.t,dt);I.snowdrift.render();I.wolves(dt);I.wildRender();
 I.effects(g.t,dt,g.x,g.d,g.hero,I.camps);
 I.readIce(g,dt);I.optics(g);ui.hud()
}
I.render=render;I.followCamera=cameraArm;
let last=0,first=true;
const durations=[];I.durations=durations;
function frame(ts){
 let elapsed=(ts-last)*.001;last=ts;
 if(elapsed<.15&&elapsed>0){durations.push(elapsed);if(durations.length>300)durations.shift()}
 adapt(elapsed);
 let dt=max(.0005,min(elapsed,.071));
 if(I.photo?.active&&!document.hidden){I.photo.frame()}
 else if(!g.paused&&!document.hidden){
    let n=Math.ceil(dt/.018);for(let i=0;i<n;i++)I.update(dt/n);render(dt)
 }
 else if(g.scene==='ending'&&I.ui.kind==='end'&&!document.hidden){I.keepsake.animate(dt,redraw)}
 else if(redraw&&!document.hidden){C.updateMatrixWorld();I.optics(g)}
 redraw=false;I.audio.tick(g,g.paused,cfg);
 if(first){first=false;I.frameReady=true;document.getElementById('load').style.opacity=0}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
})();
