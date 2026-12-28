'use strict';
(()=>{
const I=Ice,{T,game:g,camera:C,renderer:R,settings:cfg,clamp,min,max,hypot,cos,sin,atan2,v}=I;
const $=id=>document.getElementById(id),view=$('view'),box=$('photograph');
const aim=v(),eye=v(),up=v(0,1,0),right=v(),forward=v(),cameraUp=v();
const pointers=new Map(),frameBefore=C.clone();
let active=false,dirty=false,fromPause=false,pitch=0,yaw=0,previousZoom=0;
let tipTimer=0,busy=false,previousCursor='',onReturn=null;
let travel=0,constrained=false,lastTime=0;
const settings={focus:5,ev:0,blur:.23},fields=['viewAngle','orbitDistance','orbitY','aperture','expose'];
const field=id=>+$(id).value;
function label(id){
 let val=field(id);
 const signed=value=>(value>0?'+':'')+value.toFixed(1);
 $(id).nextElementSibling.textContent=id==='viewAngle'?val+'°':id==='orbitDistance'?val.toFixed(1)+' m':id==='orbitY'?signed(val)+' m':id==='aperture'?Math.round(val/1.55*100)+'%':signed(val)
}
function set(id,n){$(id).value=n;label(id);dirty=true}
for(const id of fields)$(id).oninput=()=>{label(id);dirty=true};
const refresh=()=>{dirty=true};
// Compose the live world through the selected gate. The preview and the
// print share the projection. Even tall prints use a full-resolution render.
const formats=[['原幅'],['9∶16',1440,2560],['4∶5',1920,2400],['1∶1',2160,2160],['16∶9',2560,1440],['宽银幕',2560,1080]];
let format=0,frameHeight=0;
function viewport(w,h){
 const [caption,a,b]=formats[format];
 if(a){
    const k=min(w/a,h/b);w=k*a;h=k*b;
    C.clearViewOffset()
 }
 frameHeight=h;
 for(let [key,n] of [['--glassW',w],['--glassH',h]]){
   if(a)document.body.style.setProperty(key,n+'px');
   else document.body.style.removeProperty(key)
 }
 $('photoFormat').lastElementChild.textContent=caption;
 $('photoFormat').ariaLabel='切换画幅 · '+caption;
 return [w,h]
}
function changeFormat(){
 format=(format+1)%formats.length;
 if(!format&&frameBefore.view?.enabled)C.view={...frameBefore.view};
 $('photoFormat').blur();I.resize(true)
}
$('photoFormat').onclick=changeFormat;
function toast(str){
 clearTimeout(tipTimer);$('photoTip').textContent=str;
 tipTimer=setTimeout(()=>$('photoTip').textContent='',2320)
}
function restore(){
 if(format){format=0;I.resize(true)}
 C.copy(frameBefore);C.aspect=innerWidth/innerHeight;
 C.updateProjectionMatrix();C.updateMatrixWorld();
 C.getWorldDirection(forward);
 pitch=Math.asin(-clamp(forward.y,-1,1));yaw=atan2(forward.x,-forward.z);
 const emotional=g.scene==='ending';
 const f=clamp(g.scene==='flight'?C.position.distanceTo(v(g.x,g.y,-g.d)):emotional?I.family.focus:C.position.distanceTo(v(g.x,g.y+1.21,-g.d)),1.3,14);
 aim.copy(C.position).addScaledVector(forward,f);I.photoRoom.bind(aim);
 travel=0;constrained=false;lastTime=0;
 set('orbitY',0);set('orbitDistance',f);
 set('viewAngle',C.fov);set('aperture',g.scene==='vision'||g.scene==='flight'?0:emotional?.68:.25);set('expose',0);
 C.updateProjectionMatrix();dirty=true;
}
function draw(){
 const d=field('orbitDistance');
 eye.copy(aim).addScaledVector(up,field('orbitY'));
 const sight=v(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
 C.position.copy(I.photoRoom.fit(eye,sight,d));
 const now=performance.now(),delta=clamp((now-lastTime)*.001,0,.038);
 let reach=C.position.distanceTo(eye),settle=false;
 // Give the orbit a short, critically damped release when a foreground
 // object leaves the frame. Never smooth into a solid surface.
 if(travel&&constrained&&reach>travel+.016&&now-lastTime<690&&!busy){
    travel+=(reach-travel)*(1-Math.exp(-delta*13.15));
    C.position.lerp(eye,1-travel/reach);settle=true
 }else travel=reach;
 lastTime=now;constrained=travel<d-.073||settle;
 if(travel<.25)eye.y-=.33;
 C.up.set(0,1,0);C.lookAt(eye);C.fov=field('viewAngle');C.aspect=format?formats[format][1]/formats[format][2]:innerWidth/innerHeight;
 C.updateProjectionMatrix();C.updateMatrixWorld();
 settings.focus=C.position.distanceTo(eye);
 const avoided=settings.focus<d-.08;
 const range=$('orbitDistance').nextElementSibling;
 range.textContent=avoided?settings.focus.toFixed(1)+' m':d.toFixed(1)+' m';
 range.classList.toggle('limited',avoided);range.title=avoided?'镜头已前移，避开遮挡物':'';
 settings.blur=field('aperture');settings.ev=field('expose');
 I.light(g.t,g.x,g.y,g.d,0,false);
 I.groundVisibility(g.d);I.updateLandmarks(g);
 I.refreshBatches(g.x,g.d,true);
 I.snow.material.uniforms.ratio.value=R.domElement.height/810;
 if(g.scene==='vision')I.migration.scalePoints();
 I.optics(g);dirty=settle
}
function frame(){if(active&&dirty)draw()}
function open(viaMenu=false,back=null){
 if(active||g.paused||g.scene==='title'||g.arrival>1.08)return;
 format=0;frameHeight=innerHeight;viewport(innerWidth,innerHeight);
 frameBefore.copy(C);active=true;fromPause=viaMenu;onReturn=back;I.audio.still(true);
 previousCursor=view.style.cursor;view.style.cursor='grab';I.clearKeys();
 g.paused=true;document.body.classList.add('takingPhoto');box.hidden=false;
 box.classList.remove('hiddenControls');$('photoHide').ariaLabel='隐藏面板';$('guides').hidden=true;$('photoGrid').ariaPressed='false';
 $('photoTip').textContent='';
 lensDrawer(!onReturn);
 const touch=I.ui.touch;
 $('photoHelp').textContent=touch?'拖动环绕 · 双指缩放平移 · 点眼睛隐藏面板':'拖动环绕　右键平移　滚轮变焦　B 画幅　H 隐藏面板';
 for(let id of ['expose','aperture'])$(id).parentElement.hidden=!I.useHDR;
 $('hud').inert=true;document.activeElement?.blur();restore();draw()
}
function close(){
 if(!active)return;
 active=false;
 if(format){format=0;viewport(innerWidth,innerHeight);I.resize(true)}
 I.audio.still(false);box.hidden=true;document.body.classList.remove('takingPhoto');
 $('hud').inert=false;
 view.style.cursor=previousCursor==='grabbing'?'':previousCursor;pointers.clear();
 g.paused=false;I.clearKeys();C.copy(frameBefore);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix();C.updateMatrixWorld();
 I.refreshBatches(g.x,g.d,true);I.light(g.t,g.x,g.y,g.d,0,false);
 const back=onReturn;onReturn=null;
 if(back)back();
 else if(fromPause){I.render(0);I.ui.pause()}
}
function save(){
 if(!active||busy)return;
 busy=true;$('shutter').disabled=true;
 const moment=g.scene==='vision'?'星河迁徙':g.scene==='flight'?'渡鸦飞越':g.scene==='ending'?'终于团聚':g.stage===7?'象群故乡':g.chapter[g.stage];
 const w=formats[format][1]||innerWidth,h=formats[format][2]||innerHeight,scale=format?1:min(2560/max(w,h),Math.sqrt(4700000/w/h));
 try{
   R.setDrawingBufferSize(w,h,scale);draw();
   view.toBlob(blob=>{
     busy=false;$('shutter').disabled=false;
     if(!blob){toast('图片保存失败，请用系统截屏');return}
     const url=URL.createObjectURL(blob),a=document.createElement('a');
     a.href=url;a.download='冰原回响-'+moment+'-'+new Date().toISOString().slice(0,19).replace(/[-:T]/g,'')+'.png';
     a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
     toast('已生成照片 · '+Math.floor(w*scale)+' × '+Math.floor(h*scale));
   },'image/png')
 }catch(e){busy=false;$('shutter').disabled=false;toast('请用系统截屏保存')}
 finally{I.resize();draw()}
}
function lensDrawer(expanded){
 box.classList.toggle('compact',!expanded);
 $('photoLens').ariaExpanded=String(expanded);
 $('photoLens').ariaLabel=expanded?'收起镜头参数':'展开镜头参数'
}
$('photoLens').onclick=()=>lensDrawer(box.classList.contains('compact'));
function grid(){
 $('guides').hidden=!$('guides').hidden;
 $('photoGrid').ariaPressed=String(!$('guides').hidden)
}
function hide(){
 const hidden=box.classList.toggle('hiddenControls');
 $('photoHide').ariaLabel=hidden?'显示面板':'隐藏面板'
}
$('framePic').onclick=()=>open();$('photoExit').onclick=close;$('photoGrid').onclick=grid;$('photoReset').onclick=restore;$('photoHide').onclick=hide;$('shutter').onclick=save;
document.addEventListener('keydown',e=>{
 if(!active||e.altKey||e.ctrlKey||e.metaKey)return;
 const act={KeyP:close,Escape:close,KeyH:hide,KeyG:grid,KeyB:changeFormat,KeyR:restore,Enter:save,Space:save}[e.code];
 if(!act)return;
 if(['Enter','Space'].includes(e.code)&&document.activeElement?.tagName==='BUTTON'&&document.activeElement!==$('shutter'))return;
 e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)act()
},true);
function pan(dx,dy){
 right.setFromMatrixColumn(C.matrixWorld,0);cameraUp.setFromMatrixColumn(C.matrixWorld,1);
 const scale=2*Math.tan(C.fov*Math.PI/360)*settings.focus/frameHeight;
 aim.addScaledVector(right,-dx*scale).addScaledVector(cameraUp,dy*scale);
 aim.x=clamp(aim.x,g.x-7.3,g.x+7.3);aim.z=clamp(aim.z,-g.d-8.7,-g.d+8.7);
 aim.y=clamp(aim.y,I.floorY(aim.x,-aim.z)+.14,g.y+8);
 dirty=true
}
const sep=()=>{const [a,b]=pointers.values();return a&&b?hypot(b.x-a.x,b.y-a.y):0};
view.addEventListener('pointerdown',e=>{
 if(!active)return;
 e.preventDefault();view.style.cursor='grabbing';view.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey});
 previousZoom=sep()
});
view.addEventListener('pointermove',e=>{
 const point=pointers.get(e.pointerId);
 if(!active||!point)return;
 let dx=e.clientX-point.x,dy=e.clientY-point.y;
 point.x=e.clientX;point.y=e.clientY;
 if(pointers.size>1){
    const now=sep();
    if(previousZoom>12&&now>12)set('orbitDistance',field('orbitDistance')*(previousZoom/now));
    previousZoom=now;pan(dx*.5,dy*.5)
 }else if(point.pan)pan(dx,dy);
 else {
    let k=cfg.sensitivity*(e.pointerType==='touch'?.0068:.0047);
    yaw+=dx*k;pitch=clamp(pitch+dy*k*.81,-1.28,1.42);dirty=true
 }
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,e=>{
 pointers.delete(e.pointerId);if(active&&!pointers.size)view.style.cursor='grab'
});
view.addEventListener('wheel',e=>{
 if(!active)return;
 e.preventDefault();set('viewAngle',field('viewAngle')+Math.sign(e.deltaY)*max(1,Math.abs(e.deltaY)*.063))
},{passive:false});
I.photo={open,close,frame,refresh,viewport,settings,get active(){return active}};
})();
