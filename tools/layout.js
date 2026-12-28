const {act,tap,verify}=eval(await readFile('tools/path.js','utf8'));
const dims=await js('window.layoutList||[[390,844,1],[844,390,1],[1024,768,1],[1440,900,0],[2560,1080,0]]');
let list=[];
const record=async name=>{
 await wait(374);
 let r=await act(`const items=['#mission','#bearing','#hud .tools','#toast','#line','#standFast','#tutorial','#use','#meters','#joystick','#touch','#echoHint','.titlebox','#home .tools','#photoControls','#photograph header','#photograph .tools','#sheet','#airHUD .tools','.flockScore','#flightHelp','#flightArc','#harvest','#rush','#flightStick'];
 const vis=s=>{const o=document.querySelector(s),st=getComputedStyle(o),bb=o.getBoundingClientRect();return st.opacity>.09&&o.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})&&bb.width*bb.height>8};
 const seen=items.filter(vis).map(selector=>{let b=document.querySelector(selector).getBoundingClientRect();return {s:selector,x:b.x,y:b.y,r:b.right,b:b.bottom}});
 let clashes=[];
 for(let i=0;i<seen.length;i++){
   const a=seen[i];
   if(a.r>innerWidth+1||a.x< -1||a.b>innerHeight+1||a.y< -1)clashes.push(a.s+' edge');
   for(let b of seen.slice(i+1)){
    if(b.s==='#sheet'||a.s==='#sheet')continue;
    let dx=Math.min(a.r,b.r)-Math.max(a.x,b.x),dy=Math.min(a.b,b.b)-Math.max(a.y,b.y);
    if(dx>3&&dy>3)clashes.push([a.s,b.s,Math.round(dx),Math.round(dy)])
   }
 }
 return {viewport:[innerWidth,innerHeight],clashes,scroll:document.getElementById('sheet').scrollHeight-document.getElementById('sheet').clientHeight}`);
 list.push({name,...r});if(r.clashes.length)console.log(name,r.clashes);
 await shot(name+'.jpg')
};
for(const [w,h,touch] of dims){
 const k='port'+w;
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:!!touch,maxTouchPoints:5});await size(w,h,1,!!touch);
 await js('(()=>{let I=Ice,g=I.game;if(I.photo.active)I.photo.close();if(I.ui.kind)I.ui.close();I.reset();I.scene("title");g.ever=true;g.save={stage:5,d:320,x:4};I.ui.titleUpdate()})()');
 await wait(557);await record(k+'-title');
 await act('I.start()');await wait(1110);await record(k+'-intro');
 await act('I.reset({stage:1,d:53.86,x:-3.72});I.scene("play");I.log("它被断枝上的绳圈困住了。",4);I.notify("循足印寻找走失的幼象",3)');
 await wait(648);await record(k+'-bond');
 await act('I.reset({stage:5,d:338.3,x:-8.9,warmth:33,guarded:true,song:[0,1,2]});I.scene("play");I.log("风越刮越紧。呼唤幼象，靠在一起取暖。",4)');
 await record(k+'-blizzard');
 await act('I.reset({stage:2,d:69.86,x:-8.1,pitch:.1});I.scene("play");I.wolfBegin();Object.assign(g.encounter,{state:"threat",window:14.4,elapsed:4.4,t:.68});Object.assign(g.cub,{x:-6.3,d:70.74});I.log("狼在绕向幼象。靠近它，等狼压低身体。",4)');
 await wait(622);await record(k+'-defense');
 await tap('Escape');await record(k+'-pause');await click('#setting');await record(k+'-settings');await tap('Escape');await tap('Escape');
 await tap('KeyM');await record(k+'-book');await click('#journeyMap');await record(k+'-map');await tap('Escape');
 await tap('KeyP');await record(k+'-pic');await tap('Escape');
 await act('I.reset({x:-1,d:458,stage:7,guarded:true,fires:[4,5,6],song:[0,1,2],found:[0,1,2,3,4,5],won:true});I.scene("play");I.ui.end()');
 await record(k+'-final');
 await act('I.flight.invite()');await record(k+'-invite');
 await act('I.flight.start()');await wait(553);await record(k+'-fly');
 await act('I.flight.pause()');await record(k+'-skyhold');
 await act('I.flight.exit();if(I.ui.kind)I.ui.close()');
 await writeFile('qa/layout.json',JSON.stringify(list,null,1))
}
await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});
