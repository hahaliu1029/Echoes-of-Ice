'use strict';
(()=>{
const I=Ice,{T,v,clamp,sm,PI,sin,dtmix,angle}=I;
const hidden=I.std(0x273943,{side:T.DoubleSide,roughness:.67,emissive:0x04121d});
let R,C,scene,stage,item,miniature,drag,holder,dom,frame=0,t=0,yaw=.39,tilt=.06,zoom=1,last=0;
function init(){
 if(R)return;
 R=new T.WebGLRenderer({alpha:true,powerPreference:'low-power',antialias:true});
 R.setPixelRatio(Math.min(2.1,Math.max(1.65,devicePixelRatio)));R.setClearColor(0,0);
 R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.06;
 C=new T.PerspectiveCamera(35,1,.095,90);
 C.position.set(0,0,3.79);
 scene=new T.Scene();stage=new T.Group();scene.add(stage);
 scene.add(new T.HemisphereLight(0xd5eaff,0x9a99a5,1.49));
 function sun(c,k,x,y,z){
   let s=new T.DirectionalLight(c,k);s.position.set(x,y,z);scene.add(s)
 }
 sun(0xffdab0,3.27,-3,5,4);sun(0xffb26b,2.72,2,2,-4);sun(0xb0dfff,1.01,3,.33,1.2);
 dom=R.domElement;dom.ariaLabel='拖动旋转查看遗物';dom.className='artifact';
 dom.addEventListener('pointerdown',e=>{
   if(drag){
      if(drag.second||e.pointerType!=='touch')return;
      e.stopPropagation();dom.setPointerCapture(e.pointerId);
      drag.travel=99;drag.second={x:e.clientX,y:e.clientY,id:e.pointerId};
      drag.sep=Math.hypot(drag.x-e.clientX,drag.y-e.clientY);return
   }
   e.stopPropagation();dom.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,travel:0};last=t
 });
 dom.addEventListener('pointermove',e=>{
   if(!drag){
      if(atlas){const i=hit(e);highlight(i);dom.style.cursor=i>=0?'pointer':'grab'}
      return
   }
   if(drag.second){
      const p=drag.id===e.pointerId?drag:drag.second;
      if(p.id!==e.pointerId)return;
      p.x=e.clientX;p.y=e.clientY;
      let q=Math.hypot(drag.x-drag.second.x,drag.y-drag.second.y);
      if(drag.sep>12&&q>12)zoom=clamp(zoom*q/drag.sep,.74,1.62);
      drag.sep=q;last=t;return
   }
   if(drag.id!==e.pointerId)return;
   let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   drag.travel+=Math.hypot(dx,dy);
   if(atlas&&drag.travel>5){highlight(-1);dom.style.cursor='grabbing'}
   yaw+=(atlas?.012:.016)*dx;tilt=clamp(tilt+(atlas?.01:.016)*dy,-1.54,1.54);
   drag.x=e.clientX;drag.y=e.clientY;last=t
 });
 dom.onpointerleave=()=>{if(!drag)highlight(-1)};
 const pinchUp=e=>{
    if(!drag?.second)return false;
    if(drag.id===e.pointerId)Object.assign(drag,drag.second);
    else if(drag.second.id!==e.pointerId)return true;
    drag.second=null;last=t;return true
 };
 dom.onpointercancel=dom.onlostpointercapture=e=>{if(!pinchUp(e)&&drag?.id===e.pointerId){drag=null;last=t}};
 dom.onpointerup=e=>{
   if(pinchUp(e)||drag?.id!==e.pointerId)return;
   const go=atlas&&drag.travel<6?hit(e):-1;
   drag=null;last=t;dom.style.cursor='grab';
   if(go>=0)atlas.controls.choose(go)
 };
 dom.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.001,.74,1.62);last=t},{passive:false});
}
let atlas=null;
function highlight(i){if(atlas){atlas.hover=i;last=t}}
function select(i){if(atlas)atlas.chosen=i}
function hit(e){
 if(!atlas)return -1;
 const rect=dom.getBoundingClientRect(),x=e.clientX-rect.x,y=e.clientY-rect.y;
 let best=e.pointerType==='touch'?23:17,found=-1;
 atlas.labels.forEach(({px,py,x1,y1},i)=>{
    let dist=Math.min(Math.hypot(x-x1,y-y1),Math.hypot(x-px,y-py)*1.08);
    if(dist<best){best=dist;found=i}
 });
 return found
}
const pinPoint=v();
function tag(controls){
 const labels=item.pins.map(({flag},i)=>{
    const label=document.createElement('span');label.className='mapTag';label.innerHTML='<i></i><b>0'+(i+1)+'</b>';
    label.ariaHidden='true';holder.appendChild(label);
    return {flag,label,x1:0,y1:0,px:0,py:0,line:label.firstElementChild}
 });
 atlas={labels,controls,hover:-1,chosen:-1,prior:-3}
}
function placeTags(s,w,h,hot){
 const {labels,controls}=atlas;
 const radius=w<212?10:h<285?11:13,placed=[];
 labels.forEach((p,i)=>{
   const {flag,label,line}=p;
   flag.getWorldPosition(pinPoint).project(C);
   let x=p.px=w*.5*(pinPoint.x+1),y=p.py=h*.5*(1-pinPoint.y);
   let side=i%2?1:-1;
   const within=x>1&&y>2&&x<w-1&&y<h-1;
   label.hidden=!within;
   if(!within)return;
   const len=clamp(w*.185,23,79),limit=radius+3;
   let best=Infinity;
   for(let turn=0;turn<2;turn++)for(let k=0;k<=6;k++){
     const gap=len*side*(turn?-1:1);
     let x1=clamp(x+gap,limit,w-limit);
     let y1=clamp(y+(k%2?1:-1)*Math.ceil(k*.5)*radius*1.27,limit,h-limit);
     let score=turn*44+k*2+Math.max(0,len*.72-Math.abs(x1-x));
     for(let pt of placed)score+=16*Math.max(0,radius*2.65-Math.hypot(x1-pt.x1,y1-pt.y1));
     if(score<best){best=score;p.x1=x1;p.y1=y1}
   }
   placed.push(p);
   let dx=x-p.x1,dy=y-p.y1;
   line.style.width=Math.hypot(dx,dy)+'px';line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
   label.style.transform='translate3d('+p.x1+'px,'+p.y1+'px,0)';
   if(hot!==atlas.prior){
      label.classList.toggle('selected',i===hot);
      label.classList.toggle('lit',i<s.stage||i===controls.current);
      controls.list[i].classList.toggle('highlight',i===hot)
   }
 });
 atlas.prior=hot
}
function stop(){
 cancelAnimationFrame(frame);frame=0;
 if(item){stage.remove(item);item=null}
 holder=null;drag=null;atlas=null
}
function reveal(id,element,locked=false,save=null,controls=null){
 const map=!!save;
 stop();init();holder=element;holder.prepend(dom);
 item=map?(miniature??=I.miniature()):I.artifacts[id].clone();
 dom.ariaLabel=map?'拖动旋转查看冰原地形':'拖动旋转查看遗物';
 if(locked)item.traverse(child=>{if(child.isMesh)child.material=hidden});
 stage.add(item);dom.style.cursor='grab';
 stage.position.y=map?.047:0;
 if(map)tag(controls);
 yaw=map?-.24:[-.18,.28,-.37,.25,.48,.26][id];tilt=map?.982:.08;zoom=1;stage.rotation.set(tilt+.15,yaw+.34,0);last=-7;t=0;
 let previous=performance.now();
 function show(now){
   if(!holder?.isConnected){stop();return}
   const dt=Math.min(.08,(now-previous)*.001);previous=now;t+=dt;
   let w=holder.clientWidth,h=holder.clientHeight;
   if(!w||!h)return;
   if(dom.width!==Math.floor(w*R.getPixelRatio())||dom.height!==Math.floor(h*R.getPixelRatio())){
     R.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix()
   }
   const idle=drag?0:sm(2.5,3.6,t-last)*(map?.22:1);
   const hot=atlas?(atlas.hover>=0?atlas.hover:atlas.chosen):-1;
   if(map){item.refresh(save,t,hot);tilt=clamp(tilt,.4,1.44)}
   stage.rotation.y=dtmix(stage.rotation.y,yaw+sin(t*.617)*.33*idle,13,dt);
   stage.rotation.x=dtmix(stage.rotation.x,tilt+sin(t*.67)*.067*idle,13,dt);
   stage.scale.setScalar(zoom*(.86+.14*sm(0,.41,t))*(map?Math.min(.917,1.214*C.aspect):Math.min(1,C.aspect*1.1)));
   R.render(scene,C);if(map)placeTags(save,w,h,hot);frame=requestAnimationFrame(show)
 }
 show(previous)
}
I.cabinet={reveal,stop,highlight,select,route:(el,save,controls)=>reveal(0,el,false,save,controls)}
})();
