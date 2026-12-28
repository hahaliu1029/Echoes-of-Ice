'use strict';
(()=>{
const I=Ice,{T,v,rgb,sin,cos,atan2,hypot,rng,sm,span,dtmix,angle,mix,clamp,exp,abs,min,max,floor,PI,TAU,round,road,width,alt,height,floorY,isLake,world,camera,renderer,uni,add,group,mesh,std,flat,glow,blockers,audio,camps,relics,keys,bond}=I;
const {read,write}=I.records;
I.settings=read('config',{volume:.77,music:.76,sfx:.92,mute:false,quality:'auto',sensitivity:1,guide:true,shake:true,comfort:false});
I.saveSettings=()=>write('config',I.settings);
const hero=createHunter(),mother=createMammoth(true,65),baby=createMammoth(false,54);
world.add(hero.root,mother.root,baby.root);
I.fire(hero.torch,.515,true);
const knotPos=v(I.knotWorld.x,floorY(I.knotWorld.x,I.knotWorld.d)+.17,-I.knotWorld.d);
const personShadow=I.shade(0,0,1.25,.92,0,.61);
const groundAt=(x,z)=>floorY(x,-z);
const animals=[];
function animal(model,x,d,yaw,adult,s=1){
 let o={model,x,d,yaw,adult,s,phase:0,move:0,run:0,call:0,sad:0,warm:.2,turn:0,
 shade:I.shade(x,d,(adult?4.27:1.8)*s,(adult?5.58:2.27)*s,yaw,.74)};
 model.root.scale.multiplyScalar(s);animals.push(o);return o
}
const matriarch=animal(mother,5.64,2.52,-1.23,true),cub=animal(baby,bond.x,bond.d,.46,false);
let herd=[];
for(let [x,d,a,s] of [[-19,480,.65,.94],[-10,481,-1.34,1.11],[13,486,-1.71,.93],[19,482,-1.03,.82],[5,492,-1.32,.94],[-12,484,-1.07,.45]]){
 let model=createMammoth(s>.5,herd.length+3,true);world.add(model.root);const a1=animal(model,x,d,a,s>.5,s<.5?1.17:s);a1.x0=x;a1.d0=d;herd.push(a1)
}
const chapters=['失散的象群','雪地足印','两双脚印','冰湖之上','蓝冰回廊','风雪山脊','长夜尽头','冰原回响'];
const messages=['回应母象的长鸣','循足印寻找走失的幼象','带幼象前往湖畔的火塘','沿着浅色厚冰穿过冻湖','依次唤醒三座岩画','点亮风口的三座火塘','带幼象回到母亲身边','自由探索冰原'];
const player={};
const g=I.game={t:0,scene:'title',paused:false,phase:0,move:0,run:0,air:0,action:0,call:0,actionT:0,chapter:chapters,task:messages,story:[],target:null,save:read('journey',null),discovered:read('book',[]),hero,mother,baby,animals,cub,matriarch,keys:new Set(),stick:{x:0,y:0},press:false,steps:0};
g.ever=read('complete',false)||g.save?.stage===7;
g.discovered=[...new Set([...g.discovered,...(g.save?.found||[])])];
const fresh=()=>({uncovered:false,leading:false,bendRate:0,followTouch:false,guideMeters:0,rewind:false,arrivalPose:null,footfall:null,landMark:false,visionClock:0,calmTime:6.8,iceT:-1,collapsed:false,sawRidge:false,familyYaw:.623,arrival:0,pin:-1,guarded:false,encounter:null,snowTravel:0,heart:0,heatReady:0,bondTime:0,manual:0,steer:0,side:1,following:false,stuck:0,x:0,d:0,y:floorY(0,0),facing:2.29,yaw:0,pitch:.193,dist:4.43,vx:0,vd:0,vy:0,jump:0,stage:0,found:[],fires:[],song:[],order:[0,1,2],heard:false,wrong:0,open:0,warmth:100,danger:0,refuge:null,hold:0,near:null,timer:0,playTime:0,callLeft:0,echo:0,loss:0,ending:0,reveal:0,traces:[],trail:[],story:[],steps:0,tutorial:0,checkpoint:0,shake:0,freeze:0,fail:0,safeTime:0,gateFlash:0,gateWeight:0,behind:0,puzzle:0,listen:false,combo:0,breath:0,waiting:0,firstStep:false,walkDist:0,transition:0,sceneTime:0,won:false});
Object.assign(g,fresh());
let message='',ttl=0,toast='',toastT=0;
const log=(text,t=4)=>{message=text;ttl=t};
const notify=(text,t=2.8)=>{toast=text;toastT=t};
const dist=(p,x=g.x,d=g.d)=>hypot(x-p.x,d-p.d);
const pan=o=>clamp(((o.x-g.x)*cos(g.yaw)-(o.d-g.d)*sin(g.yaw))/max(7,dist(o)),-.95,.95);
const cue=(...args)=>audio.cue(...args);
function save(){
 if(g.rewind||g.scene!=='play'&&g.scene!=='ending'||g.freeze>0)return;
 let x=g.x,d=g.d;
 if(g.encounter&&!g.guarded){x=-7.65;d=64}
 if(g.stage<7&&(I.isLake(x,d)&&I.safeGap(x,d)>-.62||g.danger>.1)){d=111;x=-9}
 const slot={x,d,uncovered:g.uncovered,leading:g.leading,pin:g.pin,collapsed:g.collapsed,sawRidge:g.sawRidge,yaw:g.yaw,pitch:g.pitch,facing:g.facing,stage:g.stage,familyYaw:g.familyYaw,guarded:g.guarded,playTime:g.playTime,found:[...g.found],fires:[...g.fires],song:[...g.song],order:[...g.order],heard:g.heard,wrong:g.wrong,won:g.won,checkpoint:g.checkpoint,steps:g.steps,fail:g.fail,walkDist:g.walkDist};
 if(g.stage===7&&g.arrivalPose)slot.arrivalPose=g.arrivalPose.slice();
 if(g.stage>=2&&g.stage<7&&(!g.encounter||g.guarded))slot.friend={x:cub.x,d:cub.d,yaw:cub.yaw};
 const couldSave=I.records.writable;
 if(g.won&&!g.ever){g.ever=true;write('complete',true)}
 g.save=slot;write('journey',slot);
 if(!I.records.writable&&(couldSave||g.sceneTime<.11))notify('进度仅保留在本次游戏 · 可在设置里导出存档',5.45)
}
function clearKeys(){g.keys.clear();g.stick.x=g.stick.y=0;g.press=false;g.hold=0;g.jumpBuffer=0;g.guideMeters=0;g.followTouch=false}
function placeFriend(saved=null){
 if(g.stage<2||g.stage===7)return;
 let best=-Infinity,spot=null;
 const candidate=(x,d,yaw,rank)=>{
   const gap=dist({x,d});
   if(gap<1.17||gap>3.14)return;
   let room=safeFollow(x,d),rise=abs(g.y-floorY(x,d));
   if(d>122&&d<193&&I.safeGap(x,d)>-.12)return;
   let score=rank-36*max(0,.69-room)-.51*rise;
   if(score>best){best=score;spot={x,d,yaw}}
 };
 if(saved&&safeFollow(saved.x,saved.d)>.664)candidate(saved.x,saved.d,saved.yaw,11);
 if(best<4)for(let j=0;j<22;j++){
   let k=(j%2?-1:1)*((j>>1)*.278+1.59)+g.yaw;
   for(let r of [1.54,1.32,1.76,2.26,2.93]){
     candidate(g.x+sin(k)*r,g.d+cos(k)*r,PI-g.yaw,2-j*.039-.28*abs(r-1.54))
   }
 }
 if(spot)Object.assign(cub,spot);
 cub.nav=null;cub.move=cub.run=0;
}
function reset(data){
 clearKeys();I.clearShards();I.clearEffects?.();
 let f=fresh();
 if(data)Object.assign(f,JSON.parse(JSON.stringify(data)));
 Object.assign(g,f,{paused:false,target:null,move:0,run:0,phase:0,air:0,call:0,action:0,actionT:0});
 I.wildReset?.();if(g.collapsed||g.stage>3||g.d>145){g.iceT=14;g.collapsed=true}
 I.footing.reset(g,barriers[floor(g.d/10)+6]);g.open=g.stage>4?1:0;
 Object.assign(matriarch,g.stage<2?{x:5.64,d:2.52,yaw:-1.23}:{x:-1,d:465,yaw:.44},{move:0,run:0,phase:0,turn:0,sad:0,call:0,look:0});
 Object.assign(cub,g.stage===7?{x:.94,d:462.47,yaw:-2.13}:g.stage<2?{x:bond.x,d:bond.d,yaw:.46}:{x:g.x-.84,d:g.d-1.49,yaw:PI},{move:0,run:0,phase:0,turn:0,sad:0,call:0,look:0});
 I.family?.reset();placeFriend(data?.friend);I.headwind?.reset();
 for(let j=4;j<=6;j++)camps[j].lit=g.fires.includes(j);
 message=toast=g.line=g.toast='';ttl=toastT=0;
 uni.echoRad.value=-10;
}
function scene(s){g.scene=s;document.body.dataset.scene=s;document.getElementById('home').inert=s!=='title';g.sceneTime=0;clearKeys()}
function start(saved=false){
 audio.init();reset(saved?g.save:null);scene('play');g.transition=saved?0:1;
 if(!saved){g.tutorial=1;log('她在等一声回答。可山谷里，只有风。',5.2);g.story.push([1,'mother']);g.reveal=3}
 else {notify('回到 · '+chapters[g.stage]);g.reveal=4}
 save()
}
const home=()=>{save();reset();scene('title')};
function advance(stage,line){
 g.stage=stage;g.pin=-1;g.reveal=6;g.hold=0;
 if(stage===2){matriarch.x=-1;matriarch.d=465;matriarch.yaw=.44}
 if(stage===4){
   g.checkpoint=205;
   const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
   g.order=permutations[(g.steps+g.found.length)%6].slice();g.heard=false
 }
 if(stage===5)I.threshold.begin();
 if(stage===6){g.checkpoint=389;g.calmTime=0;g.story.push([1.86,'mother'])}
 if(line)log(line,stage===5?2.76:5.1);notify(stage===5?'':'◇　'+chapters[stage]+'　◇',3.35);save()
}
const goalLake={x:-9,d:109},goalFar={x:4.8,d:204},goalCave={x:-3.8,d:260};
const echoTrail=[7,16,24,32,42,51].map(d=>({x:I.trackAt(d),d}));
// On ice, the compass and the world marker share one point on the shelf.
function lead(a=g.target){
 if(!a)return a;
 if(a.ice)return a;
 if(a.d<169&&I.calving.reverse(g))return I.calving.reverse(g);
 if(a.d>185&&g.stage===7&&I.calving.target(g))return I.calving.target(g);
 if(a===relics[2]&&g.d>109&&g.d<185){
    if(g.d>129&&g.d<168&&abs(g.x-I.spurX(g.d))>abs(g.x-I.safeX(g.d))+.8){
       const d=g.d<150?max(127,g.d-5.95):min(170,g.d+5.95);
       return {x:I.safeX(d),d}
    }
    if(abs(a.d-g.d)<6.82)return a;
    const d=g.d+Math.sign(a.d-g.d)*5.66;
    return {x:I.spurX(d),d}
 }
 if(a.id>=0&&a===relics[a.id]&&abs(a.d-g.d)>13.5&&(g.d>174&&g.d<324||g.stage===7)){
    const d=g.d+Math.sign(a.d-g.d)*8.9;
    const x=d>119&&d<201?I.safeX(d):road(d);
    return {x,d}
 }
 return a
}
I.lead=lead;
// When the ice starts to give, point at the nearest reachable part of the
// broad shelf, including a short step onto the far bank if it is closer.
// Keep that point until both feet have crossed the pale margin.
function findRefuge(){
 let best=Infinity, refuge=null;
 const test=(x,d,r)=>{
   const reach=max(0,r-1.64);
   x=clamp(g.x,x-reach,x+reach);
   const l=hypot(x-g.x,d-g.d);
   if(l>=best)return;
   best=l;refuge={x,d,ice:true}
 };
 for(let i=-20;i<=20;i++){
   const d=g.d+i*.57;
   test(I.safeX(d),d,5.03);
   if(d>=129&&d<=169)test(I.spurX(d),d,2.83)
 }
 test(g.x,120.87,0);test(g.x,194.11,0);
 return refuge
}
// Record a pin immediately, but route through the two warm stops
// before the windward detour. This also handles imported partial saves.
I.needsHearth=(id=g.pin)=>id===4&&g.stage===5&&(!g.fires.includes(4)||!g.fires.includes(5));
function goal(){
 if(g.refuge)return g.refuge;
 if(g.pin>=0&&!I.needsHearth()&&relics[g.pin]&&!g.found.includes(g.pin)&&(!g.encounter||g.guarded))return relics[g.pin];
 if(g.stage===0)return matriarch;
 if(g.stage===1){
   if(g.d>42||dist(bond)<18)return bond;
   let d=min(46,max(6,g.d+12.8));
   return {x:I.trackAt(d),d,trail:true,destination:bond,mark:echoTrail.find(p=>p.d>g.d+5.27)||bond}
 }
 if(g.stage===2)return g.guarded?goalLake:g.encounter?dist(cub)>4?cub:null:I.clearing;
 if(g.stage===3&&I.calving.target(g))return {...I.calving.target(g),destination:goalFar};
 if(g.stage===3&&g.d>129&&g.d<169&&abs(g.x-I.spurX(g.d))<abs(g.x-I.safeX(g.d))){
   const d=g.d+5.88;
   return {x:I.spurX(d),d,destination:goalFar,spur:true}
 }
 if(g.stage===3)return g.d<194?{x:I.safeX(min(g.d+7,201)),d:min(g.d+7,201),destination:goalFar}:goalFar;
 if(g.stage===4&&g.d<249){let d=min(256,g.d+9.88);return {x:road(d),d,destination:goalCave,mark:g.d>232?goalCave:null}}
 if(g.stage===5&&g.d<311){let d=min(316,g.d+9.26);return {x:road(d),d,destination:camps[4],mark:null}}
 if(g.stage===4){
   if(g.d<253||!g.heard&&dist(goalCave)>4.75)return goalCave;
   if(!g.heard||g.puzzle>0)return null;
   if(I.settings.comfort||g.wrong>=2)return keys[g.order[g.song.length]];
   return null
 }
 if(g.stage===5&&I.headwind.wait())return I.headwind.beacon();
 if(g.stage===5)return camps[[4,5,6].find(i=>!g.fires.includes(i))??7];
 if(g.stage===6)return matriarch;
 let order=relics.filter(p=>!g.found.includes(p.id)).sort((a,b)=>dist(a)-dist(b));
 return order[0]||null
}
function echo(){
 if(g.callLeft>.01||g.scene!=='play'||g.paused||g.freeze)return;
 if(I.wolfCall?.())return;
 g.callLeft=2.25;g.echo=2.3;g.reveal=8;g.call=1;
 uni.echoOrigin.value.set(g.x,g.y,-g.d);uni.echoRad.value=0;cue(g.stage===4&&g.d>240&&g.d<288?'answer':'pulse');
 if(g.stage===0){advance(1,'山口下传来一声短鸣。那是她的孩子。');g.story.push([1.13,'baby']);g.tutorial=2;return}
 if(g.stage===1)g.story.push([.95,'baby']);
 if(g.stage>=2&&g.stage<7&&(g.stage!==4||g.d<=240)){
   const greeting=g.stage===2&&g.bondTime>0;
   if(!greeting)cub.call=1;
   g.story.push([.68,'baby',greeting?'nuzzle':null])
 }
 if(g.stage===4&&g.d>240&&g.d<288){
   g.puzzle=4.4;g.callLeft=4.4;g.heard=true;
   g.listen=true;g.steer=g.manual=0;
   g.order.forEach((n,i)=>g.story.push([.51+i*1.25,['bird','deer','bull'][n]]));
   log('',0);notify('',0);save();return
 }
 if(I.headwind.request())return;
 if(g.stage===5&&g.d>316&&g.heatReady<=0&&dist(cub)<5.5){
   g.heart=2.74;g.heatReady=7.8;g.warmth=min(100,g.warmth+16);
   notify('幼象靠近了 · 一起取暖',2.34);
 }
 if(g.stage===6&&dist(matriarch)<9){
    if(dist(cub)>9){log('等等它。小家伙还没跟上来。');return}
    I.family.begin();
 }else if(g.stage===6)g.story.push([1.34,'mother']);
}
let detected=null;
function available(){
 let out=null;
 function check(obj,r,tag,text,time=0){
  let h=dist(obj);
  if(h<r&&(!out||out.h>h))out={obj,h,tag,text,time}
 }
 if(g.stage===1)check(bond,2.87,'free','解开冻住的绳结',1.83);
 if(g.stage===4&&g.puzzle<=0&&g.heard)for(let p of keys)if(!g.song.includes(p.id))check(p,3.81,'glyph','触碰'+['飞鸟','驯鹿','猛犸'][p.id]+'岩画');
 if(g.stage===5)for(let i=4;i<7;i++)if(!g.fires.includes(i)&&(i!==6||g.uncovered))check(camps[i],3.49,'fire','点燃火塘',.81);
 for(let p of relics)if(!g.found.includes(p.id))check(p,2.59,'item','拾起'+p.title);
 if(g.stage===6)check(matriarch,8.4,'reunion','呼唤母象');
 if(g.stage===7)check(matriarch,7.72,'replay','重温团聚');
 if(g.stage===0)check(matriarch,9,'say','回应母象');
 return out||I.headwind.task()
}
function interact(a){
 if(!a)return;
 const p=a.obj;g.hold=0;g.actionT=.57;
 switch(a.tag){
  case 'free':
   for(let j=0;j<8;j++)I.mist(I.knotWorld.x,g.y+.14,-I.knotWorld.d,v(.53*sin(j),.24+.35*sin(j*2)**2,.37*cos(j)),.95,.54,.72+j*.058);
   cue('lit');advance(2,'绳结松了。它把鼻尖凑到火边，又轻轻碰了碰我的手。');
   cub.call=0;g.story.push([.73,'baby','nuzzle']);g.bondTime=3.2;g.actionT=.692;g.tutorial=3;
   g.offer={start:g.t,trail:g.trail,stop:null,point:v(),rest:v()};break;
  case 'glyph':
   if(p.id===g.order[g.song.length]){
     g.song.push(p.id);cue(['bird','deer','bull'][p.id]);g.puzzle=0;
     if(g.song.length===3)advance(5,'三声回音汇在一起，冰层深处传来一阵闷响。');
     else {notify('回声　'+g.song.length+' / 3');save()}
   }else{g.song=[];g.wrong++;g.shake=.18;cue('error');notify(g.wrong>1?'跟随金色路标，重新触碰岩画':'回声断了 · 再呼唤一次，记住顺序');save()}
   break;
  case 'fire':
   camps[camps.indexOf(p)].lit=true;I.kindleLit?.(p,g.t);g.fires.push(camps.indexOf(p));g.warmth=100;cue('lit');
   g.checkpoint=max(g.checkpoint,p.d);
   if(g.fires.length===3)advance(6,'第三座火塘亮了。听，风里传来一声长鸣。');
   else {
     if(g.fires.length===2&&I.headwind.wait()){g.callLeft=0;log('雪一下漫过了路标。小家伙却朝风里抬起了鼻子。',3.66)}
     notify(g.pin===4&&!I.needsHearth()?'火塘　2 / 3　·　接着去背风处':'山脊火塘　'+g.fires.length+' / 3');save()}
   break;
  case 'item':
   g.pin=-1;g.found.push(p.id);g.discovered=[...new Set([...g.discovered,p.id])];write('book',g.discovered);
   cue('charm');save();I.ui.journal(p.id);break;
  case 'replay': I.family.begin();break;
  case 'lead':case 'say':case 'reunion':echo();break
 }
}
function use(){
 if(g.scene!=='play'||g.paused||g.freeze>0)return;
 let a=available();if(a&&!a.time){interact(a);return}
 if(a?.time)g.press=true;
 else if(g.stage===4&&g.d>248&&!g.gateFlash&&!g.puzzle){
    let close=keys.filter(p=>!g.song.includes(p.id)).sort((a,b)=>dist(a)-dist(b))[0];
    if(!g.heard)notify(I.ui.touch?'先点声波，听三次回声':'先按 Q，听三次回声',2.3);
    else if(close&&dist(close)<7.3)notify('再往'+['飞鸟','驯鹿','猛犸'][close.id]+'岩画走几步',1.53)
 }
}
const barriers=Array.from({length:64},()=>[]);
function indexWalls(){
 for(let b of blockers){
   b.y=floorY(b.x,b.d);
   for(let i=max(0,floor((b.d-b.r-2)/10)+6);i<=min(63,floor((b.d+b.r+2)/10)+6);i++)barriers[i].push(b)
 }
}
indexWalls();
function resolve(x,d,r){
 for(const b of barriers[floor(d/10)+6]||[]){
   if(b.raised&&g.iceT<3.28)continue;
   let k=b.r+r;
   if(abs(x-b.x)>k||abs(d-b.d)>k)continue;
   let dx=x-b.x,dz=d-b.d,l=hypot(dx,dz);
   if(l<k&&!I.footing.clears(g,b)){let m=(k-l)/(l||1);x+=dx*m;d+=dz*m}
 }
 let c=road(d),w=width(d)*mix(1.19,.702,span(d,222,307,11));
 w*=1-.31*sm(487,505,d);
 return [clamp(x,c-w,c+w),clamp(d,-14,504)]
}
function fail(reason){
 if(g.freeze>0)return;g.freeze=reason==='ice'?2.1:1.65;g.fail++;g.loss=1;g.shake=.49;notify('',0);g.behind=0;
 if(reason==='wolf'){g.loss=3;log('幼象躲回了雪坡。守在它身旁，等红圈出现。',4.43);cue('baby')}
 else if(reason==='cold'){g.loss=2;log('风雪遮住了路。回到最后一处火塘。',3.12);cue('error')}
 else {I.iceBreak(g.x,g.d);cue('break');log('薄冰塌了。浅色的厚冰能承住你们。',3.15)}
}
function respawn(){
 let d=g.loss===2?max(314,g.checkpoint):g.loss===3?64:111;
 if(g.loss===3){g.encounter=null;g.callLeft=0;g.manual=g.steer=0;g.reveal=4}
 I.clearShards();I.clearEffects();
 g.x=d===111?-9:(camps.find(c=>c.d===d)?.x??road(d));g.d=d-1.58;g.y=floorY(g.x,g.d);
 g.vx=g.vd=g.vy=g.jump=g.air=g.move=g.run=0;I.footing.reset(g);g.yaw=0;g.facing=PI;g.pitch=.225;
 g.warmth=100;g.danger=0;g.refuge=null;g.reveal=7;g.trail=[];g.guideMeters=0;g.followTouch=false;g.leading=false;I.headwind.reset();
 g.near=null;g.hold=0;g.actionT=0;g.loss=0;g.manual=0;g.steer=0;
 placeFriend();
}
// Two joined capsules. The second follows the skull, so a sideways
// sweep of the tusks keeps the same clearance as a straight approach.
const dodgePoint={x:0,d:0};
function mammothGap(o,x,d){
 const a=o.yaw,s=o.s,u=sin(a),w=cos(a);
 const mid=clamp((x-o.x)*u+(o.d-d)*w,-.943*s,.985*s);
 const ax=o.x+u*mid,ad=o.d-w*mid;
 const r=hypot(x-ax,d-ad)-1.218*s;
 const b=a+(o===matriarch&&g.stage===7?0:o.look||0),vx=sin(b),vd=cos(b);
 const cx=o.x+u*.885*s,cd=o.d-w*.885*s;
 const head=clamp((x-cx)*vx+(cd-d)*vd,0,2.327*s);
 const bx=cx+vx*head,bd=cd-vd*head;
 const t=hypot(x-bx,d-bd)-1.297*s;
 dodgePoint.x=t<r?bx:ax;dodgePoint.d=t<r?bd:ad;
 return min(r,t)
}
I.mammothGap=mammothGap;
function updateHero(dt){
 const k=g.keys,previousFacing=g.facing;
 g.manual=max(0,g.manual-dt);
 I.crossing.steer(g,k);
 if(I.headwind.forward()&&!I.headwind.data.dig&&dist(camps[6])>4.85&&g.manual<=0&&(k.has('KeyR')||g.followTouch)&&!k.has('KeyA')&&!k.has('KeyD')&&abs(g.stick.x)<.41)g.steer=max(g.steer,.034);
 if(g.steer>0&&g.target){
   const hint=lead();
   const delta=angle(g.yaw,atan2(hint.x-g.x,hint.d-g.d),10.14,dt)-g.yaw;
   if((g.stage===3&&g.guideMeters<16.6||g.target.wind||I.crossing.pass(g))&&!g.refuge&&g.move>.36){
      // Rotate into the next bend instead of snapping to the next point.
      g.bendRate=dtmix(g.bendRate,clamp(delta/dt,-2.78,2.78),19.11,dt);
      g.yaw+=dt*g.bendRate
   }else{
      g.bendRate=0;g.yaw+=clamp(delta,-7.6*dt,7.6*dt)
   }
   g.steer=max(0,g.steer-dt)
 }else g.bendRate=0
 let sx=(k.has('KeyD')||k.has('ArrowRight')?1:0)-(k.has('KeyA')||k.has('ArrowLeft')?1:0)+g.stick.x;
 let f=(k.has('KeyW')||k.has('ArrowUp')?1:0)-(k.has('KeyS')||k.has('ArrowDown')?1:0)+g.stick.y;
 let m=hypot(sx,f),run=k.has('ShiftLeft')||k.has('ShiftRight')||hypot(g.stick.x,g.stick.y)>.85;
 if(k.has('KeyZ')||k.has('KeyX'))g.yaw+=dt*(k.has('KeyX')?1.85:-1.85);
 if(g.listen){
   if(g.puzzle<=.39||g.manual>0||g.steer>0||g.jumpBuffer>0||k.has('KeyZ')||k.has('KeyX')||(m>.14&&g.puzzle<3.93))g.listen=false;
   else sx=f=m=0
 }
 if(g.hold>0||g.transition>.48){sx=f=m=0}
 // When the rescue is held, take the last step into arm's reach.
 if(g.near?.tag==='free'&&g.hold>0&&g.hold<.68){
   const c=I.rescueSpot;
   let a=atan2(g.x-bond.x,bond.d-g.d),base=atan2(c.x-bond.x,bond.d-c.d);
   let off=atan2(sin(base-a),cos(base-a));
   let turn=a+clamp(off,-.865,.865),radius=abs(off)>.865?1.255:1.453;
   let fwdX=bond.x+radius*sin(turn)-g.x,fwdD=bond.d-radius*cos(turn)-g.d;
   let reach=hypot(fwdX,fwdD);let step=clamp(reach*2.68,0,.874);
   sx=step*(fwdX*cos(g.yaw)-fwdD*sin(g.yaw))/max(.001,reach);
   f=step*(fwdX*sin(g.yaw)+fwdD*cos(g.yaw))/max(.001,reach);m=step;run=false
 }
 if(m>1){sx/=m;f/=m;m=1}
 let lake=isLake(g.x,g.d),spd=run?5.43:3.18;
 if(lake)spd*=1.08;
 if(g.stage===5&&!I.settings.comfort)spd*=1-.17*uni.gust.value;
 if(g.encounter&&!g.encounter.won)spd*=.51+.27*sm(1.6,3.4,g.encounter.elapsed);
 const targetX=(sx*cos(g.yaw)+f*sin(g.yaw))*spd,targetD=(-sx*sin(g.yaw)+f*cos(g.yaw))*spd;
 const accel=g.jump>.06?6:lake?6.38:15.2;
 g.vx=dtmix(g.vx,targetX,accel,dt);g.vd=dtmix(g.vd,targetD,accel,dt);
 I.footing.launch(g,dt);
 let x=g.x+dt*g.vx,d=g.d+dt*g.vd;
 if(g.stage===2&&!g.guarded&&d>79){d=79;notify('狼群正在靠近，守住幼象',1)}
 if(g.stage<2&&d>110||g.stage===0&&d>11){d=g.stage===0?11:110;notify(g.stage===0?'先呼唤母象':'不能把幼象留在身后',1)}
 if((g.stage<5||g.open<.91)&&d>282.16){d=282.16;if(g.stage===4)notify('三座岩画能打开冰墙',1)}
 if(g.stage===5&&d>414){d=414;notify('先点亮三座火塘',1)}
 ;[x,d]=resolve(x,d,.285);
 if(d>21&&d<46)[x,d]=I.passHerd(x,d);
 for(let p of animals){
   if(abs(p.d-d)>5.92||abs(p.x-x)>5.92)continue;
   if(p.adult){
     const margin=.51;
     const gap=mammothGap(p,x,d);
     if(gap<margin){
       const dx=x-dodgePoint.x,dd=d-dodgePoint.d,h=hypot(dx,dd);
       const push=min(margin-gap,dt*7.1);
       if(h>.0001){x+=dx*push/h;d+=dd*push/h}
     }
     continue
   }
   let r=(p===cub&&g.stage===3?.879:.74)*p.s,h=hypot(x-p.x,d-p.d);
   if(p===cub&&g.offer?.trail===g.trail&&g.stage===2&&m>.05){
     // Slide around the extended trunk until the calf has turned aside.
     const front=((x-p.x)*sin(p.yaw)+(p.d-d)*cos(p.yaw))/max(.01,h);
     r=max(r,min(1.449,dist(p))*sm(-.12,.29,front));
     g.bondTime=0
   }
   if(h<r&&h>.001){x=p.x+(x-p.x)*r/h;d=p.d+(d-p.d)*r/h}
 }
 ;[x,d]=I.stoneWalls.resolve(x,d,g.y,g.facing);
 const dx=x-g.x,dd=d-g.d,ll=hypot(dx,dd),speed=ll/dt;
 if(g.near?.tag==='free'&&g.hold>0){
   const a=atan2(I.knotWorld.x-x,d-I.knotWorld.d);
   const stepYaw=atan2(targetX,-targetD);
   const delta=atan2(sin(stepYaw-a),cos(stepYaw-a));
   const arrive=sm(.32,1.35,dist(I.rescueSpot,x,d))*sm(.04,.51,m);
   g.facing=angle(g.facing,a+arrive*clamp(delta,-1.25,1.25),12.,dt)
 }else if(m>.05)g.facing=angle(g.facing,atan2(targetX,-targetD),18.4,dt);
 else if(g.encounter&&!g.encounter.won&&speed<.24){
    const threat=I.pack[g.encounter.turn];g.facing=angle(g.facing,atan2(threat.x-g.x,g.d-threat.d),5.73,dt)
 }
 else if(g.near&&speed<.12){let p=g.near.tag==='free'&&g.hold>.08?I.knotWorld:g.near.obj;g.facing=angle(g.facing,atan2(p.x-g.x,g.d-p.d),7,dt)}
 const spin=(g.hold>0?6.52:9.67)*dt;
 g.facing=previousFacing+clamp(g.facing-previousFacing,-spin,spin);
 g.x=x;g.d=d;g.walkDist+=ll;g.guideMeters=max(0,g.guideMeters-ll);
 const landing=I.footing.settle(g,x,d,dt);
 if(landing){cue(isLake(x,d)?'ice':'step');g.shake=.065;g.landMark=g.over<.055}
 g.move=dtmix(g.move,sm(.09,1.49,speed),22,dt);g.run=dtmix(g.run,sm(1.35,4.6,speed),11,dt);
 g.air=dtmix(g.air,sm(0,.29,g.jump),22,dt);
 if(!g.jump&&!landing){
   let old=g.phase;g.phase+=TAU*ll/(1.32+1.16*g.run);
   if(floor(g.phase/PI)>floor(old/PI)){
     g.steps++;let foot=floor(g.phase/PI)%2;
     cue(lake?'ice':'step',foot?-.11:.11,.84+g.run*.2);if(g.over<.055)g.footfall=foot;
   }
 }
 if(g.walkDist>3.3&&!g.firstStep){g.firstStep=true;if(g.tutorial===2)g.tutorial=4}
 if(g.walkDist>29&&g.tutorial===4)g.tutorial=0;
 if(g.stage===1&&dist(bond)<7)g.tutorial=0;
 if(g.stage===2&&dist(bond)>18)g.tutorial=0;
 if(g.stage>=2&&g.stage<7&&(!g.trail.length||dist(g.trail[g.trail.length-1])>.36)){
   g.trail.push({x,d});if(g.trail.length>94)g.trail.shift()
 }
}
function drive(o,dt,tx,td,fast=false,settling=false,speedFactor=1){
 const dx=tx-o.x,dd=td-o.d,l=hypot(dx,dd),tier=fast?5.96:o.adult?1.31:3.5;
 let spd=min(l*4,tier)*speedFactor;
 if(l>.05&&!settling){
   const maxTurn=(o.adult?1.22:4.61)*dt;
   o.yaw+=clamp(angle(o.yaw,atan2(dx,-dd),o.adult?2.1:9.4,dt)-o.yaw,-maxTurn,maxTurn)
 }
 spd*=settling?1:sm(-.13,.83,cos(atan2(dx,-dd)-o.yaw));let len=min(l,spd*dt);
 if(l>.001){o.x+=dx*len/l;o.d+=dd*len/l}
 o.move=dtmix(o.move,sm(.01,.77,spd),16,dt);o.run=dtmix(o.run,sm(1.6,4.18,spd),9,dt);
 o.phase+=TAU*len/(o.model.stride(o.run)*o.s);
}
function safeFollow(x,d){
 // Signed room for a calf at this position. On the steepest bend of the
 // lake, a metre across the map is only half a metre across the ice path.
 let edge=width(d)*mix(1.19,.702,span(d,222,307,11));
 let room=min(1,edge-abs(x-road(d)),d+14,504-d);
 if(g.stage<5||g.open<.91)room=min(room,282.48-d);
 if(d>120&&d<195)room=min(room,max((122-d)*.82,(d-193)*.82,-I.safeGap(x,d)*.39));
 if(abs(d-matriarch.d)<6.16)room=min(room,mammothGap(matriarch,x,d)-.188);
 for(const b of barriers[floor(d/10)+6]||[]){
   const dx=b.x-x,dd=b.d-d;
   if(abs(dx)<b.r+room&&abs(dd)<b.r+room)room=min(room,hypot(dx,dd)-b.r)
 }
 if(room>.0){
   const h=floorY(x,d);
   room=min(room,I.stoneWalls.gap(x,d,h+.065,h+1.58,min(1,room+.066))-.066)
 }
 return room
}
function companion(dt){
 if(g.scene==='ending'||g.stage===7)return I.family.follow(dt);
 if(g.stage<2){
    if(g.stage===1&&g.d>6)drive(matriarch,dt,10.24,3.36);
    return
 }
 if(I.wolfFollow?.(dt,drive))return;
 const c=cub,l=dist(c),space=safeFollow(c.x,c.d);
 // A fresh trail also marks a restore, respawn or handoff from the wolves.
 let n=c.nav;
 if(!n||n.trail!==g.trail){
   n=c.nav={trail:g.trail,x:g.x,d:g.d,yaw:g.yaw,turn:0,speed:0,lock:0,line:0,path:[],plan:0,stall:0,escape:0};
   g.following=false
 }
 const vx=(g.x-n.x)/dt,vd=(g.d-n.d)/dt,speed=min(6,hypot(vx,vd));
 // A dead end behind two touching rocks can require the first few
 // steps to go away from the scout. Widen that search only if movement stalls.
 n.stall=l>2.69&&n.speed<.57?n.stall+dt:0;
 n.escape=max(0,n.escape-dt);
 if(n.stall>.34&&!n.escape){n.escape=2.67;n.plan=0}
 n.x=g.x;n.d=g.d;n.lock=max(0,n.lock-dt);n.line=max(0,n.line-dt);n.plan=max(0,n.plan-dt);
 if(g.bondTime>0)g.bondTime=speed>.42?0:max(0,g.bondTime-dt);
 // Give both strands enough time to clear the calf's foreleg.
 if(g.stage===2&&g.offer?.trail===g.trail&&g.t-g.offer.start<.305)return;
 // Track the traveller, not the camera. Reverse the formation on a U-turn
 // so the calf keeps its physical lane instead of cutting across the player.
 if(speed>.42){
   const a=hypot(g.vx,g.vd)>.36?atan2(g.vx,g.vd):atan2(vx,vd);
   if(cos(a-n.yaw)<-.61){n.yaw+=PI;g.side*=-1;n.lock=.6}
   n.yaw=angle(n.yaw,a,8.4,dt)
 }
 const fx=sin(n.yaw),fd=cos(n.yaw),side=(c.x-g.x)*fd-(c.d-g.d)*fx;
 const wide=1.54+.18*sm(1,5,speed)-.32*sm(0,.74,g.heart);
 if(!n.lock&&speed>.6&&l<2.7&&side*g.side<-.71){g.side*=-1;n.lock=1.4}
 const moving=speed>.19||g.heart>0&&l>1.64;
 let active=g.bondTime<=0&&g.sceneTime>.17&&(moving||l>2.1||l<1.02||space<.52||g.following&&l>1.76);
 const pilot=I.headwind.guide();
 if(pilot)active=!pilot.halt;
 let tx=c.x,td=c.d;
 const personal=min(.98,l-.005);
 // Test the whole segment, including narrow obstacles between two open ends.
 function clear(x,d){
   const dx=x-c.x,dd=d-c.d,k=max(1,Math.ceil(hypot(dx,dd)/.28));
   for(let j=1;j<=k;j++){
     const a=c.x+dx*j/k,b=c.d+dd*j/k;
     if(safeFollow(a,b)<.54||hypot(a-g.x,b-g.d)<personal)return false
   }
   return true
 }
 // A bounded local search runs only when both the formation and recent
 // footsteps are occluded. Keep the bend until a shorter segment opens.
 function route(){
   const cell=n.escape?.289:l<8?.192:.354;
   const start={x:c.x,d:c.d,i:0,j:0,cost:0,score:0},open=[start],seen=new Set([0]);
   let best=start,near=dist(c,tx,td);
   for(let count=0;count<(n.escape?2976:630)&&open.length;count++){
     let k=0;
     for(let j=1;j<open.length;j++)if(open[j].score<open[k].score)k=j;
     const p=open[k];open[k]=open[open.length-1];open.pop();
     const h=dist(p,tx,td);
     if(h<near){near=h;best=p;if(h<.51)break}
     for(let i=p.i-1;i<=p.i+1;i++)for(let j=p.j-1;j<=p.j+1;j++){
       const id=i*128+j;if(seen.has(id)||abs(i)>54||abs(j)>54)continue;
       const x=c.x+i*cell,d=c.d+j*cell,room=safeFollow(x,d);
       if(room<.545||hypot(x-g.x,d-g.d)<1.04){seen.add(id);continue}
       if(safeFollow((p.x+x)*.5,(p.d+d)*.5)<.53)continue;
       seen.add(id);
       const cost=p.cost+cell*((i===p.i||j===p.j?1:1.414)+.49*(1-room));
       open.push({i,j,x,d,cost,score:cost+1.16*hypot(tx-x,td-d),prev:p})
     }
   }
   for(let p=best;p.prev;p=p.prev)n.path.push(p);
   n.aimX=tx;n.aimD=td;n.plan=.32
 }
 if(active){
   const lead=.092*speed-.17;
   function slot(s,z,need=.76){
     const x=g.x+fd*s+fx*z,d=g.d-fx*s+fd*z;
     if(safeFollow(x,d)<need||safeFollow(x+.14*speed*fx,d+.14*speed*fd)<need-.04)return false;
     tx=x;td=d;return true
   }
   let picked=!n.line&&slot(g.side*wide,lead);
   // Leave room for the scout on the narrow ice shelf. In the bends
   // try a tighter shoulder before falling directly into their tracks.
   if(!picked&&g.stage===3&&g.d>117&&g.d<198){
     picked=slot(g.side*1.4,lead-.06,.628)||slot(g.side*1.155,lead-.233,.607)
       ||slot(g.side*1.084,-.73,.612)||slot(g.side*.77,-1.07,.61)
   }
   if(!picked){
     if(!n.line)n.line=.32;
     picked=slot(g.side*1.08,-.56)||slot(g.side*.49,-1.17)||slot(0,-1.36);
     if(!picked&&slot(-g.side*wide,lead)){picked=true;g.side*=-1;n.lock=1;n.line=0}
   }
   const lane=pilot||I.crossing.leadCalf(g,c,l);
   if(lane){tx=lane.x;td=lane.d;picked=true}
   // Walk back along actual safe footprints when the scout steps onto thin ice.
   if(!lane&&(!picked||l>12)){
     for(let j=g.trail.length-1;j>=0;j--){
       const p=g.trail[j];
       if(dist(p)<1.08||safeFollow(p.x,p.d)<.73)continue;
       if(picked&&(dist(p,c.x,c.d)>8||dist(p)>l-1.5))continue;
       tx=p.x;td=p.d;picked=true;break
     }
   }
   if(!picked){tx=g.x;td=g.d}
   if(space<.53){
     // A saved game can place the calf against a wall. Walk out along
     // increasing clearance, without snapping the root to a new position.
     let best=-Infinity;
     const dir=atan2(tx-c.x,c.d-td);
     for(let j=0;j<20;j++){
       const a=TAU*j/20,x=c.x+sin(a)*.46,d=c.d-cos(a)*.46;
       const score=safeFollow(x,d)+.13*cos(dir-a)-max(0,personal-hypot(x-g.x,d-g.d));
       if(score>best){tx=x;td=d;best=score}
     }
   }else if(clear(tx,td)){n.path.length=0;n.plan=0}
   else{
     let found=false;
     for(let j=g.trail.length-1;!lane&&j>=max(0,g.trail.length-18);j--){
       const p=g.trail[j];
       if(dist(p)<1.1||dist(p,c.x,c.d)<1.1||dist(p)>l-.37||!clear(p.x,p.d))continue;
       tx=p.x;td=p.d;found=true;break
     }
     if(!found){
       // Keep a viable detour until the destination moves. Re-planning
       // on a timer in a symmetrical pass can swap sides every few steps.
       const replace=!n.path.length||hypot(n.aimX-tx,n.aimD-td)>1.48||n.stall>.47;
       if(!n.plan&&replace){n.path.length=0;route()}
       found=n.path.some((p,i)=>{
         if(dist(p,c.x,c.d)<.23||!clear(p.x,p.d))return false;
         tx=p.x;td=p.d;n.path.length=i+1;return true
       });
       if(!found&&!n.plan)n.path.length=0;
     }
     if(!found)active=false
   }
 }else{n.path.length=0;n.plan=0}
 const delta=dist(c,tx,td);
 if(delta<.115)active=false;
 // Wait for the scout to clear the snare before turning across their knees.
 let dest=active?atan2(tx-c.x,c.d-td):n.speed>.3||g.bondTime>2.91?c.yaw:atan2(g.x-c.x,c.d-g.d);
 if(pilot?.halt)dest=pilot.face;
 if(active&&abs(cos(dest-c.yaw))>.14){
   const reach=min(delta,.23+.075*n.speed);
   for(const turn of [0,.24,-.24,.48,-.48,.72,-.72,1.02,-1.02,1.36,-1.36]){
     const a=dest+turn;
     if(safeFollow(c.x+reach*sin(a),c.d-reach*cos(a))>=min(.56,space+.02)){
       dest=a;break
     }
   }
 }
 let err=atan2(sin(dest-c.yaw),cos(dest-c.yaw));
 if(abs(err)>2.74&&err*n.turn<-.7)err-=Math.sign(err)*TAU;
 const leaving=I.headwind.handover();
 const cap=active?mix(5.1,2.13,leaving):pilot?.halt?3.17:g.bondTime>0?1.85:2.77;
 n.turn=dtmix(n.turn,clamp(err*(active?8:3.73),-cap,cap),17,dt);
 c.yaw+=n.turn*dt;
 const wish=active?min(delta*4.45,pilot?.cap??mix(6.51+.87*sm(2.8,5,l),2.61,leaving))*sm(.04,.87,cos(err)):0;
 n.speed+=clamp(wish-n.speed,-19*dt,14.8*dt);
 const step=dt*n.speed,a=c.yaw+clamp(err-n.turn*dt,-.32,.32);
 let dx=step*sin(a),dd=-step*cos(a);
 if(step>0&&safeFollow(c.x+dx,c.d+dd)<min(.53,space)){
   for(const shift of [.22,-.22,.44,-.44,.68,-.68]){
     const u=sin(a+shift),w=-cos(a+shift);
     if(safeFollow(c.x+u*.13,c.d+w*.13)>=.535){
       dx=u*step;dd=w*step;break
     }
   }
 }
 // A short sidestep when the scout runs across the calf's path. Use the
 // closest approach over the next third of a second, before bodies overlap.
 if(speed>.73&&l<2.65){
   const u=vx/speed,w=vd/speed;
   const along=(c.x-g.x)*u+(c.d-g.d)*w,across=(c.x-g.x)*w-(c.d-g.d)*u;
   if(along>-.35&&along<.37*speed+.95&&abs(across)<1.22){
     const dodge=(abs(across)>.07?Math.sign(across):g.side)*dt*min(2.62,5.5*(1.22-abs(across)))*sm(.39*speed+.95,.85,along);
     if(safeFollow(c.x+dx+dodge*w,c.d+dd-dodge*u)>=.56){dx+=dodge*w;dd-=dodge*u}
   }
 }
 let moved=hypot(dx,dd);
 if(moved>7.38*dt){dx*=7.38*dt/moved;dd*=7.38*dt/moved;moved=7.38*dt}
 const personalStep=g.stage===2&&g.offer?.trail===g.trail?1.445:.94;
 if(moved>0&&safeFollow(c.x+dx,c.d+dd)>=min(.53,space)&&hypot(c.x+dx-g.x,c.d+dd-g.d)>=min(personalStep,l)){
   c.x+=dx;c.d+=dd
 }else{n.speed=0;moved=0}
 const rate=moved/dt;
 c.move=dtmix(c.move,sm(.01,.77,rate),16,dt);c.run=dtmix(c.run,sm(1.6,4.18,rate),9,dt);
 c.phase+=TAU*moved/(c.model.stride(c.run)*c.s);
 g.following=active
}
function play(dt){
 g.playTime+=dt;
 if(g.freeze>0){
  g.freeze=max(0,g.freeze-dt);
  g.move=dtmix(g.move,0,22,dt);g.run=dtmix(g.run,0,21,dt);if(g.freeze<.8&&g.loss)respawn();
  return
 }
 I.headwind.tick(dt);
 updateHero(dt);
 g.near=available();
 if(g.near?.time>0&&(g.press||g.keys.has('KeyE'))&&g.jump===0){
    if(g.near.tag!=='free'||g.hold<.25||dist(I.rescueSpot)<.23)g.hold+=dt/g.near.time;
    if(g.hold>=1){interact(g.near);g.press=false;g.near=null}
 }else g.hold=0;
 if(g.stage===2&&g.guarded&&g.d>103)advance(3,'深蓝的裂隙下是急流。呼唤它，让回声照出厚冰。');
 if(g.stage===3&&g.d>201)advance(4,'冰洞里有三种声音。走到岩画之间，再呼唤一次。');
 if(g.stage===4&&g.d>244&&!g.heard&&g.waiting===0){g.waiting=1;notify('呼唤，记住岩画亮起的顺序',5)}
 if(g.stage>=2&&g.stage<7&&g.d>122&&g.d<193){
    const margin=I.safeGap(g.x,g.d);
    let thin=margin>0&&isLake(g.x,g.d);
    if(thin&&(!g.refuge||dist(g.refuge)>margin+3.34))g.refuge=findRefuge();
    if(g.refuge&&(margin<-.34||!isLake(g.x,g.d)))g.refuge=null;
    if(thin&&g.jump<.05){
      if(g.danger<=0)cue('crack');
      g.danger+=dt*(I.settings.comfort?.115:.37);if(g.danger>1)fail('ice')
    }else if(!thin)g.danger=max(0,g.danger-dt*.85)
 }else {g.refuge=null;g.danger=max(0,g.danger-dt)}
 if(g.stage===5&&g.d>317&&g.waiting!==2){g.waiting=2;log('风越刮越紧。呼唤幼象，靠在一起取暖。',4.3)}
 if(g.stage===5&&g.d>319){
   let safe=camps.some(c=>c.lit&&dist(c)<4.4);
   let rate=I.settings.comfort?1.55:6.08;
   const exposed=rate*(.66+.19*uni.storm.value+.56*uni.gust.value+.53*I.headwind.gust());
   const change=mix(-exposed,3.31,I.headwind.insulation());
   g.warmth=clamp(g.warmth+dt*(safe?27:g.heart>0?max(0,change):change),0,100);
   if(!g.warmth)fail('cold')
 }else g.warmth=min(100,g.warmth+dt*14);
 g.safeTime+=dt;
 if(g.safeTime>5){save();g.safeTime=0}
}
// Animate the calf before its mother so the moving forehead anchor is current.
const bodyOrder=[cub,matriarch,...herd];
function updateBodies(t,dt){
 hero.root.visible=personShadow.m.visible=g.scene!=='flight'&&!g.listen;
 const fall=g.loss===1?2.1-g.freeze:0;
 let y=g.y-sm(.083,.838,fall)*1.52;
 // The mitten is the moving contact surface. On early departure, carry
 // the last reachable point with the calf so the arm cannot pull its nose.
 let offer=g.offer;
 if(offer&&(g.stage!==2||g.trail!==offer.trail||(offer.stop==null&&t-offer.start>=3.2)))offer=g.offer=null;
 if(offer&&offer.stop==null&&(!g.bondTime||g.call>.05||g.jump>.01)){
   if(t-offer.start>=3.12)offer=g.offer=null;
   else offer.stop=t
 }
 if(offer){
   const age=(offer.stop??t)-offer.start;
   const release=offer.stop==null?1:sm(.4,0,t-offer.stop);
   offer.release=release;
   offer.age=age;
   offer.weight=sm(3.12,2.36,age)*release;
   offer.lift=sm(.19,.96,age)*offer.weight;
   offer.stroke=sm(1.3,1.82,age)*sm(2.47,1.83,age);
   offer.touch=sm(.29,1.01,age)*sm(3.02,2.33,age)*release;
   if(!release&&t-offer.stop>.87)offer=g.offer=null
 }
 const untie=g.stage===1&&g.near?.tag==='free'?sm(.31,.69,g.hold):offer?sm(.57,.035,offer.age)*offer.weight:0;
 const action=offer?mix(g.action,.992*sm(.635,.095,offer.age),offer.weight):g.action;
 const pose={untie,knotPos,offer,rescue:g.stage===1&&g.near?.tag==='free'?g.hold:0,kindle:I.kindlePose?.(g),time:t,move:g.move,phase:g.phase,run:g.run,air:fall?sm(.07,.34,fall)*.83:g.air,vy:fall?-4.4:g.vy,call:g.call,wind:uni.wind.value,warm:.85,flurry:uni.gust.value,action,perch:I.footing.perched,baseHeight:g.y,clearance:g.jump,floorY:I.footing.heel};
 hero.root.position.set(g.x,y,-g.d);hero.root.rotation.y=g.facing;
 hero.update(pose);personShadow.at(g.x,g.d,g.facing);personShadow.m.material.opacity=.64-.32*clamp(g.jump);
 if(offer&&offer.stop==null){
   const palm=hero.hand.localToWorld(v(-4.25,-1.96,0));
   const warm=hero.hand.parent.localToWorld(v(-23,124.5,49));
   offer.point.lerpVectors(warm,palm,sm(.77,1.39,offer.age));
   offer.point.y-=.115*sm(2.29,2.73,offer.age)
 }
 if(g.footfall!=null||g.landMark){
    for(let [i,bone] of hero.feet.entries())if(g.landMark||i===g.footfall){
       const p=bone.getWorldPosition(v()),f=bone.getWorldDirection(v());
       I.foot(p.x,-p.z,atan2(f.x,f.z))
    }
    g.footfall=null;g.landMark=false
 }
 if(g.scene!=='flight'&&floor(g.breath*5)!==floor((g.breath-dt)*5)&&g.breath%3<.52){
   let p=hero.mouth.getWorldPosition(v());I.mist(p.x,p.y,p.z,v(.33*sin(g.facing)-.18,.20,.34*cos(g.facing)),.83,.51,1.18)
 }
 for(let o of bodyOrder){
   const on=dist(o)<105&&!g.listen&&(g.scene!=='title'||o===matriarch);
   o.shade.m.visible=o.model.root.visible=on;if(!on)continue;
   const model=o.model;
   o.call=max(0,o.call-dt*.63);
   o.sad=dtmix(o.sad,o===cub&&g.stage<2?.99:0,4,dt);
   model.root.position.set(o.x,floorY(o.x,o.d),-o.d);
   model.root.rotation.y=o.yaw;
   let a=atan2(g.x-o.x,o.d-g.d)-o.yaw;
   const call=g.scene==='title'&&o===matriarch?.207+.093*sin(t*.871)+.034*sin(t*1.71):sin(o.call*PI);
   o.look=dtmix(o.look||0,clamp(atan2(sin(a),cos(a)),-.48,.48)*sm(10,3,dist(o))*.68,7,dt);
   const pose=I.family.pose(o,t,call,o.look);
   if(o===cub)I.headwind.gesture(pose);
   if(o===cub&&offer){
     if(offer.stop==null)model.root.worldToLocal(offer.rest.copy(offer.point));
     else model.root.localToWorld(offer.point.copy(offer.rest));
     o.call=0;
     pose.call=.31*sm(.29,.97,offer.age)*sm(2.74,1.36,offer.age)*offer.release;
     pose.look+=offer.touch*mix(.11,-.093,sm(.84,1.43,offer.age));
     const back=.16*sm(2.29,2.77,offer.age);
     const leave=offer.stop==null?0:t-offer.stop;
     // Let the trunk hang closer to the chin when the traveller steps
     // across its path or draws a knee up on the way out of the greeting.
     pose.tuck=.228*sm(.045,.21,leave)*sm(.86,.61,leave)*sm(2.1,1.52,dist(cub));
     const aside=.09*sm(2.34,2.69,offer.age)*sm(3.17,2.78,offer.age)*offer.release
       +(.43-pose.look)*sm(.03,.71,g.move)*sm(0,.19,leave)*sm(.7,.36,leave);
     pose.look+=aside;
     offer.point.x+=.79*aside*cos(o.yaw)-back*sin(o.yaw);
     offer.point.z-=.79*aside*sin(o.yaw)+back*cos(o.yaw);
     pose.settle=.29*offer.stroke*offer.touch;
     pose.touch=offer.touch;pose.point=offer.point
   }
   model.update({motionId:g.trail,time:t+o.s*.1,phase:o.phase,run:o.run,move:o.move,wind:uni.wind.value,sad:o.sad,...pose,warm:sm(5,1,dist(o)),floorY:groundAt});
   if(dist(o)<13)I.pads(o,(o.adult?.72:.324)*o.s);
   o.shade.at(o.x,o.d,o.yaw);
   if(dist(o)<17&&floor(t*6)!==floor((t-dt)*6)&&(t+.81)%4<.61){
      let p=model.trunk.getWorldPosition(v());I.mist(p.x,p.y,p.z,v(.28*sin(o.yaw)-.23,.22,.34*cos(o.yaw)),o.adult?1.51:.64,.52,1.35)
   }
 }
}
function update(dt){
 if(!(dt>0))return;
 I.fallShards(dt);g.t+=dt;g.sceneTime+=dt;g.arrival=max(0,g.arrival-1.81*dt);g.breath+=dt;
 g.calmTime=min(6.8,g.calmTime+dt);g.heart=max(0,g.heart-dt);g.heatReady=max(0,g.heatReady-dt);
 g.snowTravel+=dt*(3.26*uni.storm.value+5.43*uni.gust.value);
 I.wildStep?.(dt);I.family.wander(dt);I.calving.step(g,dt);
 g.transition=max(0,g.transition-dt*.573);g.shake=max(0,g.shake-dt*.82);
 g.reveal=max(0,g.reveal-dt);if(g.stage===4&&g.puzzle>0&&g.puzzle<=dt)notify('按回声的顺序，靠近并触碰岩画',3.55);
 g.puzzle=max(0,g.puzzle-dt);
 ttl-=dt;toastT-=dt;g.actionT=max(0,g.actionT-dt);
 g.callLeft=max(0,g.callLeft-dt);g.call=max(0,g.call-dt*1.32);
 g.echo=max(0,g.echo-dt);uni.echoRad.value=g.echo?(2.3-g.echo)*20:-15;
 if(g.scene==='play')play(dt);
 if(g.scene==='vision')I.migration.update(dt);
 if(g.scene==='flight')I.flight.update(dt);
 if(g.scene==='ending'){
   g.ending+=dt;
 }
 if(g.scene!=='title'){
  if(!g.freeze&&g.scene!=='flight')companion(dt);
  if(g.stage>4&&!g.gateFlash)g.open=1;
  if(!g.freeze&&g.stage===3&&dist(cub)>8.62&&g.d>129){
    if(!g.behind)notify("幼象正在沿厚冰绕行",3.4);g.behind=1
  }else if(g.behind&&dist(cub)<3.36){g.behind=0;notify("它跟上来了",2.02)}
  g.action=dtmix(g.action,g.actionT>.3?.92:g.near?.tag==='free'?sm(.21,.57,g.hold):g.hold>0?.92:0,12,dt)
 }
 for(let event of g.story){
   event[0]-=dt;if(event[0]<=0&&event[1]){let o=event[1]==='baby'?cub:matriarch;
    const signal=['bird','deer','bull'].indexOf(event[1]);
    cue(event[1],signal>=0&&g.listen?[.71,-.71,.04][signal]:pan(signal<0?o:keys[signal]));
    if(event[2]!=='nuzzle'&&(event[1]==='baby'||event[1]==='mother'))o.call=.97;
    event[1]=null}
 }
 g.story=g.story.filter(e=>e[1]);
 if(g.gateFlash>0)I.threshold.step(dt);
 g.target=goal();g.line=ttl>0?message:'';g.toast=toastT>0&&!(g.freeze||g.refuge)?toast:'';
 if(g.puzzle>0){
   const t=4.4-g.puzzle,idx=floor((t-.404)/1.25);
   g.line=idx<0||idx>2?'':['第一声　','第二声　','第三声　'][idx]+['飞鸟','驯鹿','猛犸'][g.order[idx]]
 }
}
Object.assign(I,{calfRoom:safeFollow,drive,start,home,save,fail,clearKeys,scene,notify,log,echo,use,interact,update,updateBodies,dist,goal,respawn,barriers,reset,advance,herd});
})();
