'use strict';
(()=>{
const I=Ice,{T,v,game:g,settings:cfg,camera,sin,cos,atan2,abs,hypot,PI,clamp,sm,round,min,max,audio,relics,dist}=I;
const $=id=>document.getElementById(id),modal=$('modal'),panel=$('inside'),view=$('view');
const icon=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const isTouch=()=>matchMedia('(pointer:coarse),(max-width:780px)').matches;
function setText(id,str){let el=$(id);if(el.textContent!==str)el.textContent=str}
const labels=['飞鸟','驯鹿','猛犸'];
let prevFocus=null,kind='',returnTo=null,manual=null;
const controls=()=>'<p class="help">'+(isTouch()?'左侧摇杆移动，推到外圈奔跑。拖动画面转向，点顶部金箭头对准目标。过湖或幼象带路时，长按箭头并向前推摇杆。点声波呼唤，点上箭头跳跃。靠近后按提示互动。':'<kbd>W A S D</kbd> 移动　 <kbd>Shift</kbd> 奔跑　 <kbd>空格</kbd> 跳跃<br>拖动鼠标或 <kbd>Z</kbd> <kbd>X</kbd> 转向　 滚轮拉近或拉远<br><kbd>Q</kbd> 呼唤　 <kbd>E</kbd> 互动　 <kbd>R</kbd> 面向目标<br>按住 <kbd>W</kbd> + <kbd>R</kbd> 沿厚冰前进或跟随带路的幼象<br><kbd>M</kbd> 手记　 <kbd>P</kbd> 拍照　 <kbd>F</kbd> 全屏　 <kbd>Esc</kbd> 暂停')+'</p>';
function titleUpdate(){
 $('start').querySelector('span').textContent=g.save?'继续旅程':'踏入冰原';$('newGame').hidden=!g.save;$('flightMenu').hidden=!g.ever;
 $('audio').innerHTML=icon(cfg.mute?'mute':'volume');$('audio').title=cfg.mute?'打开声音':'静音';$('audio').ariaLabel=$('audio').title;
 $('full').innerHTML=icon(document.fullscreenElement?'exit':'full');
}
function show(name,html,wide=false,back=null){
 I.cabinet.stop();
 if(modal.hidden)prevFocus=document.activeElement;
 kind=name;returnTo=back;
 I.clearKeys();g.paused=true;modal.hidden=false;$('sheet').className=wide?'wide':'';
 panel.innerHTML=html;$('sheet').scrollTop=0;
 $('close').hidden=name==='end';$('sheet').dataset.page=name;
 (name==='end'?$('sky')||$('continue'):$('close')).focus({preventScroll:true})
}
function close(){
 I.cabinet.stop();
 g.paused=false;modal.hidden=true;kind='';returnTo=null;I.clearKeys();titleUpdate();
 if(g.scene==='title')prevFocus?.focus({preventScroll:true});else document.activeElement?.blur()
}
function back(){if(returnTo)returnTo();else if(kind==='end')explore();else close()}
function pause(){
 if(g.scene==='flight')return I.flight.pause();
 if(g.scene==='title'||g.scene==='ending'||g.scene==='vision')return;
 I.save();show('pause','<small>PAUSED</small><h2>旅途暂歇</h2><div class="actions"><button class="primary" id="resume">继续旅程</button><button id="notebook">旅途手记</button><button id="photomenu">拍照模式</button><button id="setting">游戏设置</button><button id="title">返回主菜单</button></div>'+controls());
 $('photomenu').onclick=()=>{close();I.photo.open(true)};$('resume').onclick=close;$('notebook').onclick=()=>journal(-1,pause);$('setting').onclick=()=>options(pause);$('title').onclick=()=>{close();I.home();titleUpdate()}
}
function options(backTo=null){
 const slider=(key,title,a=0,b=1)=>'<label class="option">'+title+'<input type="range" aria-label="'+title+'" data-key="'+key+'" min="'+a+'" max="'+b+'" step=".01" value="'+cfg[key]+'"></label>';
 const choose=(k,title,values)=>'<label class="option">'+title+'<select data-key="'+k+'">'+Object.entries(values).map(([v,text])=>'<option value="'+v+'" '+(String(cfg[k])===v?'selected':'')+'>'+text+'</option>').join('')+'</select></label>';
 const toggle=(k,n)=>choose(k,n,{true:'开启',false:'关闭'});
 show('settings','<small>OPTIONS</small><h2>游戏设置</h2>'+
 choose('quality','画面精度',{auto:'自动',high:'精细',medium:'均衡',low:'流畅'})+
 slider('sensitivity','镜头灵敏度',.35,2.3)+slider('volume','主音量')+slider('music','配乐')+slider('sfx','环境与音效')+
 toggle('guide','方向指引')+toggle('shake','镜头震动')+toggle('comfort','轻松模式')+
 '<button id="archive" class="option archive">旅程存档<span>'+(I.records.writable?'导出 / 导入':'仅本次游戏')+'　→</span></button><p class="help">轻松模式会延长防守、薄冰承重和保温时间，幼象受惊后可以继续防守。'+(I.records.writable?'进度自动保存在本机。':'本机无法自动保存，退出前可导出旅程。')+'</p>'+controls()+
 '<div class="actions"><button id="apply" class="primary">完成</button></div>',false,backTo);
 panel.querySelectorAll('[data-key]').forEach(e=>e.oninput=()=>{
   let k=e.dataset.key;cfg[k]=e.type==='range'?+e.value:k==='quality'?e.value:e.value==='true';
   if(['volume','music','sfx'].includes(k))cfg.mute=false;
   I.saveSettings();titleUpdate();if(k==='quality')I.resize()
 });$('apply').onclick=back;$('archive').onclick=()=>archive(backTo)
}
function archive(parent){
 const r=I.records;
 const summary=q=>'<div class="journeySummary"><h3>'+g.chapter[q.stage]+'</h3><p>'+Math.floor(q.playTime/60)+' 分 '+Math.floor(q.playTime%60)+' 秒　·　遗物 '+q.found.length+' / 6</p></div>';
 const fileState=r.broken?'无法读取旧进度，可以从备份导入。':r.writable?'进度保存在当前浏览器。移动游戏或更换设备前，可以导出备份。':'浏览器禁止了本地保存。离开前请导出本次旅程，回来时再导入。';
 show('archive','<small>JOURNEY SAVE</small><h2>旅程存档</h2>'+(g.save?summary(g.save):'<p>尚未开始旅程</p>')+
 '<p class="help">'+fileState+'</p><div class="actions">'+(g.save?'<button id="backup" class="primary">导出到本机</button>':'')+'<button id="recover">导入已有存档</button><button id="returnOptions">返回设置</button></div><p class="fileStatus" role="status"></p><input type="file" id="pickSlot" accept=".json,application/json" hidden>',false,()=>options(parent));
 const entry=$('pickSlot'),status=panel.querySelector('.fileStatus');
 $('returnOptions').onclick=back;
 if(g.save)$('backup').onclick=()=>{
   const a=document.createElement('a');
   const uri=URL.createObjectURL(new Blob([r.pack()],{type:'application/json'}));
   a.href=uri;a.download='冰原回响-'+(g.save.stage===7?'自由探索':g.chapter[g.save.stage])+'-'+Math.floor(g.save.playTime)+'s.json';
   document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(uri),32000);
   status.textContent='请在浏览器的下载记录中确认存档。'
 };
 $('recover').onclick=()=>entry.click();
 entry.onchange=async()=>{
   const file=entry.files[0];entry.value='';if(!file)return;
   let data=null;
   try{if(file.size<32768)data=r.unpack(await file.text())}catch{}
   if(!entry.isConnected||kind!=='archive')return;
   if(!data){status.textContent='无法读取这份存档，请选择游戏导出的 JSON 文件。';return}
   show('loadSlot','<small>IMPORT</small><h2>回到这里？</h2>'+summary(data.save)+
     '<p class="help">'+(g.save?'导入会替换当前旅程，已有的手记发现会保留。':'导入后将从这段旅程继续。')+'</p><div class="actions"><button class="primary" id="restore">确认导入</button><button id="keep">取消</button></div>',false,()=>archive(parent));
   $('keep').onclick=back;$('restore').onclick=()=>{close();r.restore(data);titleUpdate()}
 }
}
const clues=[
 ['旧营地','第一处火塘向西几步，橙红的石头在帐篷旁露出一角。'],
 ['驯鹿道','过了狼群出没的雪坡，往东找一束枯黄的草。'],
 ['湖心支路','渡湖时留意左边的浅色岔路。有一段弯曲的白影埋在湖心。'],
 ['蓝冰入口','听到岩画的回声之前，看看冰洞右边的石堆。'],
 ['山脊背风处','走过第二座山脊火塘，往西靠近避风的岩石。'],
 ['象群营地','看见极光后，从象群右侧的帐篷往西走一小段。']
];
function journal(id=-1,backTo=null){
 const title=g.scene==='title',seen=title?g.discovered:g.found;
 if(id<0)id=g.pin>=0?g.pin:seen.at(-1)??0;
 const p=relics[id],known=seen.includes(id),complete=seen.length===6;
 const active=g.scene==='play'&&(!g.encounter||g.encounter.won);
 const canAim=(g.stage===7||g.stage===id+1||id===0&&g.stage===2&&g.d<65);
 const depart=g.scene==='ending'&&g.stage===7;
 const action=known?'':depart?'<button id="revisit" class="smallpick">前往'+I.campNames[id]+'并标记<span>→</span></button>':active&&canAim?'<button id="pin" class="smallpick">'+(g.pin===id?'取消标记':I.needsHearth(id)?'标记路线 · 先点亮前两座火塘':'在冰原上标记')+'<span>→</span></button>':'<p class="field">'+(title?'踏入冰原，收集这件遗物。':g.stage<id+1?'继续旅程，抵达这片区域。':'团聚后可以从营地返回这里。')+'</p>';
 const description=known?p.text:clues[id][1];
 const nav='<div class="chapter-links"><span class="selected">冰原遗物</span><button id="journeyMap">旅途路线</button></div>';
 const name=known?p.title:clues[id][0];
 const unlock=complete&&(title?g.ever:g.stage===7);
 const reward=unlock?'<button id="viewSky" class="reward">星河迁徙 <span>→</span></button>':'<div class="starHint">与母象团聚，集齐六件遗物后解锁「星河迁徙」</div>';
 const extra=complete?'<div class="seal">六件遗物已集齐</div>':'';
 const itemList=relics.map((q,i)=>'<button data-page="'+i+'" class="'+(i===id?'on ':'')+(seen.includes(i)?'collected':'unseen')+'"><i>0'+(i+1)+'</i>'+ (seen.includes(i)?q.title:clues[i][0])+'<b></b></button>').join('');
 show('journal','<header class="booktop"><div><small>FIELD NOTES</small><h2>旅途手记</h2></div>'+nav+'</header>'+
 '<div class="notes"><div class="bind"><div class="items">'+itemList+'</div><div class="counter">已收集　'+seen.length+' / 6</div>'+reward+'</div>'+
 '<article><div id="display"><sup>0'+(id+1)+'</sup>'+extra+'<em>拖动旋转 · '+(isTouch()?'双指':'滚轮')+'缩放</em></div>'+
 '<div class="objectText"><h3>'+name+'</h3><p>'+description+'</p>'+(known?'<p class="field">'+p.note+'</p>':action)+'</div></article></div>',true,backTo);
 I.cabinet.reveal(id,$('display'),!known);
 if($('viewSky'))$('viewSky').onclick=I.migration.start;
 panel.querySelectorAll('[data-page]').forEach(el=>el.onclick=()=>journal(+el.dataset.page,backTo));
 $('journeyMap').onclick=()=>routeBook(backTo);
 if($('revisit'))$('revisit').onclick=()=>{close();I.scene('play');g.pin=id;I.travel(id)};
 if($('pin'))$('pin').onclick=()=>{g.pin=g.pin===id?-1:id;close();g.reveal=10;g.manual=0;g.target=I.goal();g.steer=g.target?.66:0;I.save();I.notify(g.pin===id?(I.needsHearth()?'已标记背风处 · 先点亮前两座火塘':'已标记 · '+clues[id][0]):'已回到旅程指引')}
}
function routeBook(backTo){
 const s=g.scene==='title'?(g.save||{stage:0,d:0}):g;
 const sites=I.campNames;
 const done=s.stage===7,trip=done&&(g.scene==='play'||g.scene==='ending');
 const nav='<div class="chapter-links"><button id="fieldList">冰原遗物</button><span class="selected">旅途路线</span></div>';
 const current=done?I.campPoints.map(([x,d])=>Math.hypot(x-s.x,d-s.d)).reduce((best,r,i)=>r<best[1]?[i,r]:best,[-1,1e3])[0]:max(0,s.stage-1);
 const tip=trip?'点选营地，重访走过的冰原。':done?'继续旅程后，可从这里重访营地。':'与象群团聚后，可在各个营地间往返。';
 show('journal','<header class="booktop"><div><small>TRAIL MAP</small><h2>旅途手记</h2></div>'+nav+'</header>'+
 '<div class="route"><div class="routeList">'+sites.map((name,i)=>'<button data-camp="'+i+'" class="'+(current===i?'now ':'')+(s.stage>i?'known':'far')+'"><i>0'+(i+1)+'</i>'+name+'<span>'+(trip?'→':current===i?'当前':s.stage<=i?icon('peak'):icon('fire'))+'</span></button>').join('')+'</div><div id="relief"></div></div>'+
 '<div class="atlasEnd"><span class="keyStone"><b></b>你的位置</span><span class="routeInfo" aria-live="polite">'+tip+'</span><span class="turnNote">'+(isTouch()?'拖动旋转 · 双指缩放':'拖动旋转　滚轮缩放')+'</span></div>',true,backTo);
 $('fieldList').onclick=()=>journal(-1,backTo);
 const list=[...panel.querySelectorAll('[data-camp]')];
 const choose=i=>{
   if(trip){close();if(g.scene==='ending')I.scene('play');I.travel(i);return}
   I.cabinet.select(i);
   panel.querySelector('.routeInfo').textContent=sites[i]+'　·　'+(i===current?'当前所在区域':i<s.stage?'曾经到访':'尚未到达')
 };
 list.forEach((el,i)=>{
   el.onclick=()=>choose(i);
   el.onfocus=el.onpointerenter=()=>I.cabinet.highlight(i);
   el.onblur=el.onpointerleave=()=>I.cabinet.highlight(-1)
 });
 I.cabinet.route($('relief'),s,{list,choose,current,trip})
}
function explore(){close();I.scene('play');I.save();I.notify(g.found.length===6?'六件遗物已集齐 · 可从手记重访营地':'打开手记，从旅途路线重访各处营地',4.52)}
function end(){
 if(g.scene!=='ending'){I.scene('ending');g.ending=I.family.length}
 const lost=relics.findIndex(q=>!g.found.includes(q.id)),total=Math.floor(g.playTime);
 const time=Math.floor(total/60)+'′'+String(total%60).padStart(2,'0')+'″';
 const tally=(value,label)=>'<div><b>'+value+'</b><span>'+label+'</span></div>';
 const line=lost<0?'六件遗物，拼成一条悬在夜空的迁徙之路。':'还差'+['','一','两','三','四','五','六'][6-g.found.length]+'件遗物，便能看见星河里的象群。';
 const next=lost<0?'<button id="sky" class="primary">星河迁徙 '+icon('arrow')+'</button><button id="continue">继续探索</button>':
    '<button id="continue" class="primary">继续探索 '+icon('arrow')+'</button>';
 const piece=()=>
   '<header class="lastChapter"><small>THE HERD RETURNS</small><h2>终于，团聚</h2>'+
   '<p>这一次，山谷里响起了两声回答。</p></header>'+
   '<div class="returnTally">'+tally(time,'旅程用时')+tally(round(g.walkDist)+'<i> m</i>','步行距离')+tally(g.found.length+'<i> / 6</i>','冰原遗物')+'</div>'+
   '<p class="codaHint">'+line+'</p>'+
   '<div class="actions returnChoices">'+next+'<button id="soar">'+icon('quill')+'渡鸦飞越</button><button id="records">'+icon('book')+(g.found.length===5?'最后一件遗物':'旅途手记')+'</button><button id="memento">'+icon('photo')+'保存纪念照</button><button id="endTitle">返回主菜单</button></div>';
 show('end',piece());
 I.keepsake.begin();
 if($('sky'))$('sky').onclick=I.migration.start;
 $('soar').onclick=I.flight.invite;
 $('memento').onclick=()=>I.keepsake.save($('memento'));
 $('continue').onclick=explore;$('records').onclick=()=>journal(lost,end);
 $('endTitle').onclick=()=>{close();I.home();titleUpdate()}
}
function visionEnd(){
 show('stars','<small>ECHOES OF ICE</small><h2>星河迁徙</h2><p>天上的那头小象，<br>也终于跟上了母亲的脚步。</p><div class="actions"><button id="keepStars" class="primary">定格星河合影</button><button id="replayVision">再看一次</button><button id="exitVision">返回</button></div>',false,I.migration.exit);
 $('keepStars').onclick=I.migration.portrait;
 $('exitVision').onclick=I.migration.exit;$('replayVision').onclick=I.migration.replay
}
function pressStart(){
 if(g.scene!=='title'||g.paused)return;
 $('start').blur();I.start(!!g.save)
}
function fresh(){
 show('restart','<small>NEW JOURNEY</small><h2>新的旅程</h2><p>从山口重新出发？当前旅程会被替换。<br>已经发现的手记会永久保留在主菜单。</p><div class="actions"><button class="primary" id="confirm">重新出发</button><button id="cancel">取消</button></div>');
 $('confirm').onclick=()=>{close();I.start()};$('cancel').onclick=close
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch(e){I.notify('当前窗口无法进入全屏')}
}
$('flightMenu').onclick=()=>I.flight.invite();
$('start').onclick=pressStart;$('newGame').onclick=fresh;$('journalTitle').onclick=$('album').onclick=()=>journal();
$('pause').onclick=pause;$('options').onclick=()=>options();
$('audio').onclick=()=>{cfg.mute=!cfg.mute;audio.init();I.saveSettings();titleUpdate()};
$('full').onclick=fullscreen;document.addEventListener('fullscreenchange',titleUpdate);
$('close').onclick=back;modal.addEventListener('click',e=>{if(e.target===modal&&kind!=='end')back()});
document.addEventListener('pointerdown',()=>audio.init(),{passive:true});
document.addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('#use,#touch'))audio.cue('select',0,.58)});
$('lovePhoto').onclick=()=>I.photo.open();
$('leaveReplay').onclick=I.family.returnToHerd;
let delayTools;
const cinemaTools=()=>{
 if(g.scene!=='ending'||g.paused)return;
 $('storyTools').classList.add('show');clearTimeout(delayTools);
 delayTools=setTimeout(()=>$('storyTools').classList.remove('show'),1630)
};
document.addEventListener('pointermove',cinemaTools,{passive:true});
function jump(){g.jumpBuffer=.15}
function orient(held=false){
 if(g.target&&g.scene==='play'&&!g.paused){
   g.steer=.66;g.manual=0;I.crossing.start(g,held);if(held&&I.headwind.forward())g.followTouch=true
 }
}
const compass=$('bearing');
compass.onpointerdown=e=>{
 if(e.button!==0||!(I.crossing.on(g)||I.headwind.forward()))return;
 compass.setPointerCapture(e.pointerId);orient(true)
};
compass.onpointerup=compass.onpointercancel=compass.onlostpointercapture=()=>{g.followTouch=false};
compass.onclick=e=>{if(!I.crossing.on(g)||e.detail===0)orient();compass.blur()};
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 let code=e.code;
 if(!e.repeat)audio.init();
 if(I.photo?.active)return;
 if(!e.repeat&&!g.paused&&code==='KeyP'&&g.scene!=='title'){e.preventDefault();I.photo.open();return}
 if(code==='Escape'){if(e.repeat)return;if(g.scene==='vision')I.migration.exit();else if(g.rewind)I.family.returnToHerd();else if(!modal.hidden)back();else pause();return}
 if(g.paused){
   if(code==='KeyM'&&kind==='journal'&&!e.repeat)back();
   if(code==='Tab'){
    const focus=[...modal.querySelectorAll('button:not([hidden]):not(:disabled),input:not([hidden]),select')];
    const curr=focus.indexOf(document.activeElement);focus[(curr+(e.shiftKey?-1:1)+focus.length)%focus.length]?.focus();e.preventDefault()
   }
   return
 }
 if(code==='KeyF'&&!e.repeat){fullscreen();return}
 if(g.scene==='title'){
   if((code==='Enter'||code==='Space')&&!e.repeat&&!document.activeElement.closest('button')){e.preventDefault();pressStart()}
   return
 }
 if(g.scene==='flight'){
   if(code==='Space'||code.startsWith('Arrow'))e.preventDefault();
   g.keys.add(code);return
 }
 if(g.scene!=='play')return;
 if(code==='Tab'||code==='Space'||code.startsWith('Arrow'))e.preventDefault();
 g.keys.add(code);if(e.repeat)return;
 if(code==='KeyQ')I.echo();
 if(code==='KeyE')I.use();
 if(code==='Space')jump();
 if(code==='KeyM'||code==='Tab')journal();
 if(code==='KeyR')orient()
});
document.addEventListener('keyup',e=>{g.keys.delete(e.code);if(e.code==='KeyE')g.press=false});
let drag=null;
view.addEventListener('pointerdown',e=>{
 if(g.scene!=='play'||g.paused||drag)return;
 drag={x:e.clientX,y:e.clientY,id:e.pointerId};view.setPointerCapture(e.pointerId);view.style.cursor='grabbing'
});
view.addEventListener('contextmenu',e=>e.preventDefault());
view.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId||g.paused)return;
 const k=cfg.sensitivity*(e.pointerType==='touch'?.0067:.0047);
 g.manual=3.7;g.steer=g.guideMeters=0;g.followTouch=false;g.yaw+=(e.clientX-drag.x)*k;g.pitch=clamp(g.pitch+(e.clientY-drag.y)*k*.75,-.49,1.02);
 drag.x=e.clientX;drag.y=e.clientY;
});
function stop(e){if(!e||drag?.id===e.pointerId){drag=null;view.style.cursor=''}}
view.onpointerup=view.onpointercancel=view.onlostpointercapture=stop;
view.addEventListener('wheel',e=>{if(!g.paused&&g.scene==='play'){e.preventDefault();g.dist=clamp(g.dist+e.deltaY*.006,2.15,7.25)}},{passive:false});
let joy=$('joystick'),knob=joy.firstElementChild;
function moveStick(e){
 let box=joy.getBoundingClientRect(),r=box.width*.36,dx=e.clientX-box.x-box.width*.5,dy=e.clientY-box.y-box.height*.5;
 let m=max(r,hypot(dx,dy));
 g.stick.x=dx/m;g.stick.y=-dy/m;
 knob.style.transform='translate('+dx/m*r+'px,'+dy/m*r+'px)'
}
joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);moveStick(e)};
joy.onpointermove=e=>{if(joy.hasPointerCapture(e.pointerId))moveStick(e)};
joy.onpointerup=joy.onpointercancel=joy.onlostpointercapture=()=>{g.stick.x=g.stick.y=0;knob.style.transform=''};
$('touchQ').onpointerdown=I.echo;$('touchJump').onpointerdown=jump;
$('use').onpointerdown=e=>{e.preventDefault();$('use').setPointerCapture(e.pointerId);I.use()};
$('use').onpointerup=$('use').onpointercancel=$('use').onlostpointercapture=()=>g.press=false;
function blur(){
 stop();I.clearKeys();if(!g.paused&&(g.scene==='play'||g.scene==='flight'))pause()
}
window.addEventListener('blur',blur);
window.addEventListener('pagehide',I.save);
document.addEventListener('visibilitychange',()=>{if(document.hidden){blur();audio.still(true)}else if(!I.photo?.active)audio.still(false)});
let lastTut=-1,lastNear='',lastMode='';
const hints=['','<span><kbd>Q</kbd>呼唤</span>','<span><kbd>W A S D</kbd>移动</span><span>拖动鼠标转向</span><span><kbd>Shift</kbd>奔跑</span>','<span><kbd>Q</kbd>呼唤幼象，照亮前路</span>','<span><kbd>空格</kbd>跳跃</span><span><kbd>R</kbd>面向目标</span><span><kbd>M</kbd>手记</span>','<span><kbd>Q</kbd>探冰</span><span>按住 <kbd>W</kbd> + <kbd>R</kbd> 沿厚冰前进</span>','<span>按住 <kbd>W</kbd> + <kbd>R</kbd> 跟随幼象</span>'];
const objPos=v(),testPos=v();
function clearView(p,mark){
 const w=innerWidth,h=innerHeight,focal=h/(2*Math.tan(camera.fov*PI/360));
 let visibility=1;
 function shield(center,r){
   const px=11+focal*r/max(.02,center.distanceTo(camera.position));
   center.project(camera);
   if(center.z>1||center.z< -1)return;
   const ex=(center.x-p.x)*w*.5,ey=(center.y-p.y)*h*.5;
   visibility=min(visibility,sm(px,px+21,hypot(ex,ey)))
 }
 const torch=g.hero.torch.getWorldPosition(testPos);torch.y+=.241;
 shield(torch,.326);
 shield(testPos.set(g.x,g.y+1.66,-g.d),.43);
 shield(testPos.set(g.x,g.y+.94,-g.d),.61);
 if(mark!==g.matriarch&&dist(g.matriarch)<11.5){
   const m=g.matriarch,y=I.floorY(m.x,m.d);
   shield(testPos.set(m.x,y+2.26,-m.d),2.36);
   for(const side of [-1,1])shield(testPos.set(m.x+Math.sin(m.yaw)*3+side*.85*Math.cos(m.yaw),y+1.94,-m.d+Math.cos(m.yaw)*3-side*.85*Math.sin(m.yaw)),1.29);
 }
 if(mark!==g.cub&&g.stage>=1&&dist(g.cub)<8.5)shield(testPos.set(g.cub.x,I.floorY(g.cub.x,g.cub.d)+.996,-g.cub.d),.875);
 if(g.toast&&abs(p.x)*w<min(w*.83,433))visibility*=sm(.03,.117,abs(p.y-.619));
 return visibility*sm(56,95,(1.-p.y)*h*.5)*sm(14,42,(1.-abs(p.x))*w*.5)
}
function caption(id,value,on){
 const el=$(id);
 if(value)setText(id,value);
 el.style.opacity=on?'1':'0'
}
for(let id of ['line','toast']){
 const el=$(id);
 el.addEventListener('transitionend',()=>{
    if(el.style.opacity==='0')el.textContent=''
 })
}
function hud(){
 const playing=g.scene==='play';
 if(g.scene==='ending')$('leaveReplay').hidden=!g.rewind;
 const risk=playing&&!!g.refuge&&g.danger>.011&&!g.freeze;
 if(playing)I.wolfHUD();
 $('line').hidden=!!risk||playing&&!$('standFast').hidden;
 caption('line',g.line,!risk&&g.line&&(!g.encounter||g.encounter.won||!['join','now'].includes(g.encounter.cta)));
 caption('toast',g.toast,!!g.toast);
 const closing=g.loss===1?sm(.716,1.172,2.1-g.freeze):sm(0,.56,1.65-g.freeze);
 $('curtain').style.opacity=g.arrival?String(sm(0,1,g.arrival)):g.freeze?String(Math.min(closing,sm(0,.56,g.freeze))):'0';
 if(!playing)return;
 const lake=I.crossing.on(g);
 const guideWind=I.headwind.forward()&&!I.headwind.data.dig&&!g.near&&dist(I.camps[6])>5.43;
 const hint=g.near?.tag==='say'||risk?0:guideWind&&(g.move<.15||I.headwind.data.rest)&&!g.keys.has('KeyR')?6:lake&&g.d<169&&!g.behind&&!g.near?5:g.tutorial;
 let m=g.task[g.stage];
 if(g.stage===2&&!g.guarded)m=g.encounter?'守护幼象　'+g.encounter.turn+'/2':'跟幼象走向前方雪坡';
 if(g.stage===4)m=g.d<241?'沿着冰洞深入回廊':g.puzzle>0?'记住三次回声的顺序':!g.heard?'呼唤，听岩画的回声':m+'　'+g.song.length+'/3';
 if(g.stage===5)m=g.gateFlash>1.58?'回声正在破开冰墙':g.d<311?'穿过冰墙，登上山脊':m+'　'+g.fires.length+'/3';
 if(g.stage===5&&I.headwind.status())m=I.headwind.status();
 if(g.stage===6&&dist(g.matriarch)<9)m='呼唤母象';
 if(g.pin>=0&&g.target===relics[g.pin])m=g.stage===5?'背风处遗物 · 火塘 '+g.fires.length+'/3':'寻找遗物 · '+clues[g.pin][0];
 if(g.stage===7&&g.found.length===6)m='六件遗物已集齐';
 if(lake&&g.pin!==2&&isTouch()&&cfg.guide)m=g.followTouch?(g.stick.y>.1?'沿厚冰前进':'向前推摇杆'):'按住箭头，前推摇杆';
 if(guideWind&&isTouch()&&cfg.guide&&(!g.followTouch||g.stick.y<.1))m=g.followTouch?'向前推摇杆':'按住箭头，前推摇杆';
 if(g.stage===3&&g.behind)m='幼象在绕行　相距 '+round(dist(g.cub))+' 米';
 if(g.stage===3&&I.calving.close(g))m=isTouch()?'跳过冰脊或往左绕行':'空格跳过冰脊，或向左绕行';
 if(risk)m=cfg.guide?(isTouch()?'点箭头转向浅色厚冰':'按 R 转向浅色厚冰'):'回到浅色的厚冰上';
 setText('chapter',g.encounter&&!g.encounter.won?'狼影逼近':g.chapter[g.stage]);setText('task',m);
 let a=g.target,guide=!g.listen&&(cfg.guide||g.pin>=0)&&a&&g.gateWeight<.23;
 $('bearing').hidden=!guide;
 if(guide){
   const guidePoint=I.lead(a),yaw=atan2(guidePoint.x-g.x,guidePoint.d-g.d)-g.yaw;
   const end=a.destination||a,r=dist(end);
   $('needle').style.transform='rotate('+yaw+'rad)';
   const stop=lake?(a.ice?'厚冰 ':g.pin===2?'遗物 ':'对岸 '):'';
   setText('range',a.wind?(I.headwind.forward()?'幼象 '+max(1,round(dist(g.cub)))+' m':'风口'):stop+Math.max(stop?1:0,round(r))+' m');
   const mark=lake?guidePoint:'mark'in a?a.mark:a;
   let show=!!mark&&g.stage!==0&&(!a.trail||g.reveal>0)&&(!g.near||g.near.obj!==a)&&!g.encounter;
   if(show){
      const range=dist(mark);
      const h=lake?.535:a.trail&&mark!==I.bond?.42:mark.ice?.69:mark===g.matriarch?4.37:mark===I.bond?2.35:g.stage===4?3.49:g.stage===3&&mark!==end?1.56:2.06;
      objPos.set(mark.x,I.floorY(mark.x,mark.d)+h,-mark.d).project(camera);
      show=range>3.01&&range<(g.reveal>0?64:26)&&objPos.z<1&&objPos.z>-1&&abs(objPos.x)<.978&&abs(objPos.y)<.71;
      if(show){
        let alpha=clearView(objPos,mark)*sm(3.01,4.62,range)*sm(.71,.57,abs(objPos.y));
        show=alpha>.01;
        const s=$('target').style;
        if(show){s.opacity=alpha;s.left=(50+50*objPos.x)+'%';s.top=(50-50*objPos.y)+'%'}
      }
   }
   $('target').hidden=!show;
 }else $('target').hidden=true;
 if(lastTut!==hint){$('tutorial').innerHTML=hints[hint]||'';lastTut=hint}
 $('echoHint').hidden=hint===1||hint===3||hint===5||hint===6||g.near?.tag==='lead'||g.encounter&&!g.encounter.won||g.near?.tag==='say'||g.near?.tag==='reunion'||isTouch();
 $('echoHint').style.opacity=g.callLeft>.05?'.48':'1';
 $('interaction').classList.toggle('lower',g.near?.tag==='free'&&!isTouch());
 let q=g.near,txt=q?((q.time?'按住 ':'')+(isTouch()?'':q.tag==='lead'||q.tag==='say'||q.tag==='reunion'?'<kbd>Q</kbd> ':'<kbd>E</kbd> ')+q.text):'';
 if(txt!==lastNear){$('use').innerHTML=txt;lastNear=txt}
 $('use').style.setProperty('--pct',round(100*g.hold*(q?.tag==='free'?.42+.58*sm(.31,.62,g.hold):1))+'%');
 $('touchQ').style.setProperty('--rest',Math.min(100,g.callLeft/(g.puzzle>0?4.4:2.25)*100)+'%');
 const thin=risk,cold=g.stage===5&&g.d>317&&!g.freeze;
 $('meters').classList.toggle('fragile',thin);
 $('meters').hidden=!thin&&!cold;
 if(thin||cold){
  let el=$('meters'),c=thin?1.-g.danger:g.warmth/100;
  const resting=cold&&I.camps.some(a=>a.lit&&dist(a)<4.4);
  const help=resting?'炉火取暖':I.headwind.shelter()?'依偎取暖':g.heart>0?'相互取暖':c<.59&&!g.heatReady?(isTouch()?'呼唤取暖':'Q 呼唤取暖'):'体温';
  el.querySelector('b').textContent=thin?'薄冰正在开裂':help+'　'+round(c*100)+'%';
  el.style.setProperty('--val',round(clamp(c)*100)+'%');el.style.color=thin?(c<.37?'#ff9e77':'#ffdfab'):c<.37?'#ff7656':'#ffdf9a'
 }
}
I.ui={show,get touch(){return isTouch()},hud,visionEnd,journal,pause,titleUpdate,end,close,get kind(){return kind}};
titleUpdate()
})();
