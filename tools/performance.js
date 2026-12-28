const {act,state}=eval(await readFile('tools/path.js','utf8'));
const info=await act(`let gl=I.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'',version:gl.getParameter(gl.VERSION),hdr:I.useHDR,screen:[innerWidth,innerHeight,devicePixelRatio],load:performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd}`);
const target=await js('window.perfLabel||"performance"');
if(!/^[a-zA-Z0-9_-]+$/.test(target))throw Error("Invalid performance label");
const series=(await js("window.profileSettings||null"))||["auto","medium","high","low"];
let sampleN=await js('window.nFrames||101'),stats={info,sampleN,tests:[]};console.log(info);
const cases=await js("window.profilePlaces||null")||[
  ['title',0,0,0],['chase',-8.05,69.46,2],['lake',8.4,145.6,3],['cave',-3.5,258,4],['storm',-9.1,337.4,5],['herd',-3.83,442,6]
];
for(let quality of series){
 for(let [label,x,d,st] of cases){
  await act(`if(I.photo.active)I.photo.close();if(I.ui.kind)I.ui.close();I.reset({stage:${st},x:${x},d:${d},facing:${st?3.14159:2.29},guarded:${st>2},fires:${st>5?'[4,5,6]':'[]'},song:${st>4?'[0,1,2]':'[]'}});I.settings.quality='${quality}';I.resize();I.scene('${st?'play':'title'}');g.t=9.19;${st===2?'I.wolfBegin()':''}`);
  await wait(743);
  let result=await js('('+function(n){return new Promise(resolve=>{
   const I=Ice,a=[],start=performance.now(),gl=I.renderer.getContext();
   let prev=start,frame=()=>{let cur=performance.now();a.push(cur-prev);prev=cur;
    if(a.length<n+1)requestAnimationFrame(frame);else{
      a.shift();a.sort((a,b)=>a-b);
      let avg=a.reduce((s,p)=>s+p,0)/n;
      const ms=e=>+e.toFixed(2),rank=t=>ms(a[Math.floor((n-1)*t)]);
      resolve({screen:[gl.drawingBufferWidth,gl.drawingBufferHeight],meanMs:ms(avg),fps:ms(1e3/avg),medianMs:rank(.5),p95Ms:rank(.95),p99Ms:rank(.99),maxMs:rank(1),over50:a.filter(t=>t>50).length,calls:I.counters.calls,tris:I.counters.triangles,mem:I.renderer.info.memory,error:gl.getError(),state:I.ui.kind,scale:I.autoScale||1})
    }
   };
   requestAnimationFrame(frame)
 })}+')('+sampleN+')');
  stats.tests.push({quality,label,...result});console.log(quality,label,result.fps,result.p95Ms,result.maxMs,result.over50,result.screen);
  if(['lake','title','herd'].includes(label))await shot('perf-'+quality+'-'+label+'.jpg');
  await writeFile('qa/'+target+'.json',JSON.stringify(stats,null,1))
 }
}
await act('I.settings.quality="auto";I.resize();I.reset();I.scene("title")');
