'use strict';
// At the last crossing the calf takes the lead. It still uses the normal
// foot solver and the same local pathfinder as it did on the way uphill.
(()=>{
const I=Ice,{game:g,T,v,sm,span,clamp,mix,dtmix,hypot,sin,cos,PI,TAU,atan2,min,max,abs,dist,floorY,road,curve}=I;
const c=g.cub,pit=I.camps[6],rest=I.camps[5],tip=v();
const path=[[355,-9.5],[362,-6.71],[365,-3.116],[368,-2.58],[373,1.479],[377,2.95],[381,6.206],[385,8.84],[388,9.06],[391,10]];
const track=d=>curve(path,d);
const heading=d=>atan2(track(d+.61)-track(d-.61),1.22);
const angle=(x,d)=>atan2(x-c.x,c.d-d);
const each=(x,d)=>hypot(x-c.x,d-c.d);
const ready=()=>g.stage===5&&g.fires.includes(4)&&g.fires.includes(5)&&!g.fires.includes(6);
const waiting=()=>ready()&&!g.uncovered&&g.pin!==4&&g.d>356.4;
const snowed=()=>g.stage===5&&!g.fires.includes(6)&&!g.uncovered;
const forward=()=>waiting()&&g.leading&&!g.freeze;
const uncover=()=>forward()&&h.dig>0;
const close=()=>dist(pit)<4.3;
let h={};
function reset(){
 h={trail:g.trail,time:0,rest:false,watch:0,dig:0,guard:null,returning:false,wait:0,target:null,spot:null,wake:0,tilt:0,view:0,eye:null};
 g.uncovered=!!(g.uncovered||g.fires.includes(6));
 g.leading=!!(g.leading&&ready()&&!g.uncovered);
 if(g.leading)h.time=.76;
}
function request(){
 if(!waiting())return false;
 if(!g.leading){
   g.leading=true;h.time=0;h.spot=null;g.heatReady=3.85;
   g.heart=3.11;g.warmth=min(100,g.warmth+18);
   I.log('它抬起了鼻子。这一回，换我跟着它走。',3.68);I.notify('',0);
   if(!g.manual&&!close())g.steer=1.08;
   I.save()
 }else if(!h.dig){
   if(g.heatReady<=.01){g.warmth=min(100,g.warmth+11);g.heatReady=5.54;g.heart=1.99}
   if(dist(c)>5.61)I.notify(h.returning?'它听见了':'它在等我',1.53)
 }
 return true
}
// A ring of viable work sites around the fire. Avoid turning the calf
// through a player who reached the snowdrift before it did.
function choose(){
 let best=1e6,winner;
 const q=atan2(g.x-pit.x,g.d-pit.d);
 for(let j=0;j<26;j++){
   const a=q+TAU*j/26,x=pit.x+sin(a)*1.51,d=pit.d+cos(a)*1.51;
   const room=I.calfRoom(x,d),reach=dist({x,d});
   const cost=each(x,d)*.64+max(0,.667-room)*51+
     7.91*max(0,1.91-reach)+2.74*(1-abs(sin(a-q)))+
     max(0,floorY(x,d)-pit.y-.06)*.84;
   if(cost<best){best=cost;winner={x,d,a}}
 }
 return winner
}
function tick(dt){
 if(h.trail!==g.trail)reset();
 if(g.scene!=='play')return;
 if(h.guard){
    const u=h.guard;
    const moved=hypot(g.x-u.x,g.d-u.d);
    // Give the sparks space to fall. Let the calf watch the traveller
    // from across the pit instead of circling through the throwing arm.
    if(!u.left&&(moved>.77||dist(c)<1.13||g.t-u.since>4.25||dist(pit)>5.66||
        (g.stage>5&&g.t-u.since>1.85&&g.t-u.fired>.72)))u.left=g.t;
    if(g.stage>5&&!u.fired)u.fired=g.t;
    if(u.left&&g.t-u.left>2.18)h.guard=null;
    else if(!u.left){
       const a=angle(g.x,g.d)-u.face;
       u.target.face=u.face+clamp(atan2(sin(a),cos(a)),-.72,.72)*sm(.21,1.49,g.t-u.since)
    }
 }
 const covered=snowed();
 const live=forward();
 const wish=covered?sm(357.3,370.5,g.d)*sm(405,395,g.d)*(g.pin===4?.53:1):0;
 h.wake=dtmix(h.wake,wish,2.77,dt);
 h.tilt=dtmix(h.tilt,live&&!h.dig?1:0,3.15,dt);
 const lens=uncover()&&dist(pit)<6.2&&g.manual<3.72&&!g.jump;
 h.view=lens?clamp(h.view+dt*1.101):max(0,h.view-.964*dt);
 if(!live){
    h.target=null;h.dig=0;h.rest=h.returning=false;h.spot=null;
    return
 }
 const gap=dist(c),from=dist(pit),to=each(pit.x,pit.d);
 h.time+=dt;
 const vector=heading(c.d);
 const along=(c.x-g.x)*sin(vector)+(c.d-g.d)*cos(vector);
 // An unexpected retreat in the whiteout calls the calf back.
 // Its ordinary follower path can also find a way around the flagpoles.
 if(!h.dig&&!h.returning&&gap>7.23&&to<from-.71&&from>6.3){
    h.returning=true;h.rest=false;h.spot=null
 }
 if(h.returning){
    if(gap>2.66&&to<from+1.2){
       h.target=null;h.wait=0;h.watch=dtmix(h.watch,.5,4.55,dt);return
    }
    h.returning=false;h.time=.493;g.heart=max(g.heart,1.87)
 }
 // Only wait if we are in front. If the player sprints ahead the calf
 // catches up first. Allow short lateral detours around the flags.
 if(!h.rest&&gap>5.24&&to<from-.59&&from>5.02)h.rest=true;
 if(h.rest&&(gap<3.51||to>=from-.3||from<4.74))h.rest=false;
 h.wait=h.rest?h.wait+dt:0;
 h.watch=dtmix(h.watch,h.rest&&!h.dig?1:0,4.55,dt);
 if(!h.dig&&to<6.62&&(!h.spot||dist(h.spot)<1.08))h.spot=choose();
 if(h.spot&&!h.dig&&to>8.42)h.spot=null;
 const final=!!h.spot,arrival=final&&each(h.spot.x,h.spot.d)<.262;
 if(arrival&&from<5.35&&abs(Math.cos(angle(pit.x,pit.d)-c.yaw)-1)<.026&&c.move<.28&&!h.dig){
    h.dig=.001;h.wait=0;
    h.eye=digAngle();
    I.notify('',0);I.log('',0)
 }
 if(h.dig){
    const t=h.dig;h.dig+=dt;
    for(let mark of [1.038,1.928]){
      if(t<mark&&h.dig>=mark){
        I.audio.cue('step',.09,.85);
        I.snowdrift.sweep(mark,c,pit,h.dig)
      }
    }
    if(h.dig>=2.98){
      g.uncovered=true;g.leading=false;g.heart=2.12;
      h.guard={since:g.t,x:g.x,d:g.d,face:c.yaw,left:0,fired:0,
          target:{x:c.x,d:c.d,halt:true,face:c.yaw,cap:0}};
      g.warmth=min(100,g.warmth+24);
      I.notify('雪下的火塘',2.36);I.audio.cue('charm',.08,.64);g.story.push([.32,'baby']);
      g.hold=0;I.save();return
    }
 }
 const sniff=h.time<.73&&to>1.89;
 let nx,nd;
 if(h.rest||sniff||arrival||h.dig){
    const watching=h.rest&&h.wait>.215;
    const a=arrival||h.dig?angle(pit.x,pit.d):watching?angle(g.x,g.d):PI-vector;
    h.target={x:c.x,d:c.d,halt:true,face:a,cap:0};
    return
 }
 if(final){
   nx=h.spot.x;nd=h.spot.d
 }else{
   const aheadD=clamp(c.d+min(3.51,max(1.97,3.97-abs(track(c.d)-c.x)*.28)),361.71,388.8);
   const off=abs(track(c.d)-c.x);
   if(off>4.18&&from>8.33&&gap>3.69&&along>-.46){
     // Return to travelling distance on a lateral approach.
     nd=max(360.81,min(388.92,g.d+2.26));nx=mix(g.x,track(nd),.17)
   }else if(to>6.44&&c.d>389.36){
     nx=pit.x;nd=pit.d-2.
   }else {nx=track(aheadD);nd=aheadD}
 }
 let speed=hypot(g.vx,g.vd);
 let pace=clamp(3.36+g.run*2.62+.76*sm(3,6,gap)*sm(1,-1,along),2.31,7.17);
 if(along>2.23&&!final)pace=min(pace,1.21+speed+max(0,3.48-along));
 if(gap>4.27&&to<from-.7&&from>5.2)pace*=mix(1,.387,sm(4.45,5.21,gap));
 h.target={x:nx,d:nd,face:0,cap:pace,halt:false}
}
function beacon(){
 if(!waiting())return null;
 if(!g.leading)return {x:pit.x,d:pit.d,wind:true,mark:null};
 if(h.dig||dist(pit)<5.65)return {x:pit.x,d:pit.d,wind:true,mark:null};
 const d=clamp(max(g.d+.4,min(c.d,g.d+2.33))+3.49,359.37,389.56);
 const a=h.returning||dist(c)>5&&h.rest?c:{x:track(d),d};
 return {x:a.x,d:a.d,wind:true,mark:null}
}
function guide(){return forward()?h.target:h.guard&&!h.guard.left?h.guard.target:null}
function handover(){
 if(!h.guard?.left)return 0;
 return sm(2.12,.98,g.t-h.guard.left)*sm(5.26,2.72,dist(c))
}
// Insulation falls off gradually behind the calf. A slower walk at
// the margin must not alternate between freezing and warming every frame.
function insulation(){
 if(!forward())return 0;
 if(h.dig||h.time<1.24)return 1;
 return sm(5.37,3.44,dist(c))
}
function shelter(){return insulation()>.79}
function status(){
 if(!waiting())return '';
 if(!g.leading)return '风雪埋住了最后的火塘';
 if(h.dig)return '它正在拨开积雪';
 if(h.returning)return '幼象正回来找你';
 if(h.rest&&h.wait>.34)return '它在等你　跟上它的脚印';
 if(dist(pit)<4.18)return '等幼象找到火塘';
 return '跟着幼象，靠近它能取暖'
}
function task(){
 if(!waiting()||g.leading||g.freeze||g.actionT>.17||g.callLeft>.36)return null;
 return {tag:'lead',text:'请幼象带路',time:0,obj:c,h:dist(c)}
}
function gust(){return h.trail===g.trail&&g.scene==='play'?h.wake:0}
function gesture(pose){
 if(h.guard){
    const t=g.t-h.guard.since;
    pose.call*=1.-.47*sm(.13,.4,t)*sm(2.1,1.56,t);
    return
 }
 if(!forward())return;
 const t=h.dig;
 const greeting=max(.87*sm(.036,.613,h.time)*sm(1.62,.87,h.time),h.watch*(.41+.18*sin(h.time*2.8)));
 // Carry the trunk above the drift during the approach. The snout
 // then descends into the first stroke instead of lifting through snow.
 const high=.636*sm(5.49,2.36,each(pit.x,pit.d))*sm(.861,.035,t);
 pose.call=max(greeting,high);pose.look*=1+.31*h.watch;
 if(!t)return;
 const motion=I.snowdrift.nose(t,c,pit,tip);
 pose.call=max(greeting*sm(.57,.01,t),high)+.217*sm(2.21,2.61,t)*sm(2.975,2.61,t);
 pose.settle=.73*sm(.12,.61,t)*sm(2.64,2.16,t);
 pose.look*=1.-.73*sm(.01,.7,t)*sm(2.94,2.42,t);pose.touch=motion;pose.point=tip;pose.sweep=1
}
// Aim across the line between the tip and the snow. Rank camera arcs by
// projected silhouette clearance. Prefer a partial shoulder at the edge,
// while never looking through the traveller, the mitten or the flame.
function digAngle(){
 const portrait=I.camera.aspect<1;
 const x=mix(pit.x,c.x,.558),d=mix(pit.d,c.d,.558);
 const y=pit.y+.665+.31*(floorY(c.x,c.d)-pit.y);
 const range=portrait?5.162:3.316;
 let ideal=Infinity,dir=g.yaw;
 const f=sin(g.facing),z=cos(g.facing);
 const player=[
    [g.x,g.d,.37,.377],[g.x,g.d,1.04,.509],[g.x,g.d,1.625,.369],
    [g.x+.45*f-.476*z,g.d-.45*z-.476*f,1.43,.228],
    [g.x+.55*f-.521*z,g.d-.55*z-.521*f,2.04,.416]
 ];
 // Start the dolly as the calf bends down. The traveller may still
 // be sprinting into the frame. Protect the line to the snout for
 // the swept silhouette up to the last possible braking point.
 const speed=hypot(g.vx,g.vd);
 if(speed>.24){
   const ux=g.vx/speed,ud=g.vd/speed;
   const remaining=max(0,(pit.x-g.x)*ux+(pit.d-g.d)*ud-1.047);
   const travel=min(speed*.56,remaining);
   if(travel>.03){
      const body=player.slice();
      for(const t of [.5,1])for(const [x,d,y,r] of body){
         player.push([x+ux*travel*t,d+ud*travel*t,y,r])
      }
   }
 }
 // Sample both strokes, including their extremes and the exact contact
 // phases. Test the forehead separately from the moving tip.
 const vital=[[x,d,pit.y+1.04,.265],[mix(c.x,pit.x,.33),mix(c.d,pit.d,.33),pit.y+.83,.247]];
 for(let t of [.83,1.038,1.45,1.928,2.23,2.41]){
    I.snowdrift.nose(t,c,pit,tip);
    vital.push([tip.x,-tip.z,tip.y,.134])
 }
 for(let j=-31;j<=31;j++){
    const shift=.087*j,a=g.yaw+shift,s=sin(a),w=cos(a);
    const side=(X,D)=>(X-x)*w-(D-d)*s;
    const along=(X,D)=>(X-x)*s+(D-d)*w;
    const u=side(pit.x,pit.d),b=side(c.x,c.d);
    let score=.46*abs(shift)+.2*shift**2+6.32*(1.51-abs(b-u))**2;
    const nose=along(c.x,c.d)-along(pit.x,pit.d);
    // Keep the snout in profile. An end-on view can clear the traveller
    // but hide both snow sweeps behind the calf's shoulders.
    score+=.493*max(0,-nose)+37.1*max(0,-nose-.57)**2+
       15.*max(0,1.02-abs(b-u))**2;
    let obstruction=0;
    const points=vital.map(([X,D,Y,R])=>{
       const k=along(X,D),v=Y-y,depth=range+.9397*k-.342*v;
       return [side(X,D)/depth,(.9397*v+.342*k)/depth,depth,R/depth]
    });
    for(const [px,pd,py,r] of player){
       const a0=side(px,pd),k=along(px,pd),height=g.y+py-y;
       const depth=range+k*.9397-height*.342;
       if(depth<-r||k>1.64)continue;
       const vertical=.9397*height+.342*k;
       obstruction=max(obstruction,23*max(0,.88-depth)*sm(1.38,.49,abs(a0)));
       for(const [X,Y,Z,R] of points){
          if(depth>Z+r*.38)continue;
          const gap=hypot(a0-X*depth,vertical-Y*depth)-r-R*depth;
          obstruction=max(obstruction,51*max(0,.159-gap)*sm(Z+r*.38,Z,depth))
       }
    }
    score+=obstruction;
    if(score<ideal){ideal=score;dir=a}
 }
 return {x,d,y,range,dir}
}
function focus(){
 const weight=sm(.018,1,h.view);
 if(!weight||!h.eye)return null;
 return {weight,...h.eye}
}
I.headwind={reset,tick,guide,handover,beacon,task,status,wait:waiting,forward,snowed,request,insulation,shelter,gesture,focus,gust,get data(){return h}};
reset();
})();
