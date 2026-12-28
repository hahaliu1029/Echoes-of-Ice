'use strict';
(()=>{
 const layer=document.getElementById('load'),canvas=document.getElementById('view');
 let failed=false;
 const show=(title,detail)=>{
   if(failed)return;
   failed=true;
   layer.classList.add('unavailable');
   layer.innerHTML='<svg><use href="#i-peak"/></svg><span>'+title+'</span><p>'+detail+'</p><button class="primary">重新载入</button>';
   layer.querySelector('button').onclick=()=>location.reload()
 };
 // A lost context also invalidates the reflection and post-process targets.
 canvas.addEventListener('webglcontextlost',()=>{
   const i=window.Ice;
   if(i?.game){i.save?.();i.game.paused=true}
   show('图形连接已中断','关闭部分占用显存的应用，重新载入后可从最近的存档继续。')
 });
 // Require WebGL 2 before allocating the world. A WebGL 1 fallback can
 // present a black screen with the skinning and depth shaders active.
 try{
   window.iceContext=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 }catch{window.iceContext=null}
 if(!window.iceContext)show('无法启动 3D 画面','请启用浏览器的硬件加速，再用支持 WebGL 2 的新版 Chrome 打开游戏。');
 window.addEventListener('error',event=>{
   if(event.message&&!window.Ice?.frameReady)setTimeout(()=>{
      if(!window.Ice?.frameReady)show('冰原载入失败','请确认游戏文件完整，关闭其他 3D 应用后，用新版 Chrome 再试一次。')
   },580)
 });
})();
