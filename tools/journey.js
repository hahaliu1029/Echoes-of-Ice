// End-to-end test using a fresh title menu, real input and read-only telemetry.
// No stage setters, fast-forward, time mocking, or player repositioning.
const {act,tap,state,verify,until,turn,go,route}=eval(await readFile('tools/path.js','utf8'));
let trace={method:"Chrome, CDP keyboard and mouse, release HTML, no in-game state writes",steps:[],maxGap:0,maxThin:0,minWarmth:100,misses:0,stale:0};
let exit=false;
const monitor=(async()=>{
 while(!exit){
   let p=await act('return [g.stage,g.d,g.cub?I.dist(g.cub):0,g.guarded,g.danger,g.warmth,e?.miss||0,g.fail,g.freeze,g.scene,g.encounter?.state]').catch(()=>null);
   if(p){
     let [s,d,gap,guard,thin,warm,miss,fail]=p;
     if(s>1&&s<7&&!p[10]&&gap>trace.maxGap){trace.maxGap=gap;trace.gapAt=d}
     if(s===3||s===4&&d<=218)trace.lakeGap=Math.max(trace.lakeGap||0,gap);
     trace.maxThin=Math.max(trace.maxThin,thin);trace.minWarmth=Math.min(trace.minWarmth,warm);
     trace.misses=Math.max(trace.misses,miss);trace.fail=fail
   }
   await wait(95)
 }
})();
const save=async()=>await writeFile('qa/journey.json',JSON.stringify(trace,null,1));
async function mark(label,shotIt=true){
 const s=await state();let note=await act('return [g.line,g.toast,g.chapter[g.stage],I.audio.active,I.audio.errors]');
 let gap=Math.hypot(s.subject[0]-s.x,s.subject[1]-s.d);
 trace.steps.push({label,...s,note});
 console.log(label,s.st,s.d.toFixed(1),s.time.toFixed(1),s.st>1&&s.st<7?gap.toFixed(2):'');
 await save();if(shotIt)await shot('play-'+label+'.jpg')
}
const echo=async()=>{await until('g.callLeft<.001');await tap('KeyQ')};
async function road(){
 await verify('g.scene==="title"&&!g.paused');
 if(await act('return !!g.save')){
  await click('#newGame');await wait(283);await click('#confirm')
 }else await click('#start');
 await wait(1961);await mark('answer');
 await echo();await verify('g.stage===1');
 await tap('KeyR');await wait(660);await mark('prints');
 await go(4.3,14,1.21);
 await go(8.85,29,1.4);await mark('overlook');
 await go(5,40,1.61);await go(-3.74,56,2.23);await wait(852);
 await verify('g.near?.tag==="free"');
 await mark('lost');
 await key('KeyE',true);await until('g.hold>.57',7600);await mark('knot');await until('g.stage===2');await key('KeyE',false);
 await wait(1012);await mark('pair');
 await go(-8.05,69.74,1.39);
 for(let i=0;i<2;i++){
   await until('e?.cta==="now"',9000);await wait(327);await mark('hold'+i);
   await tap('KeyQ');await wait(236);await mark('fire'+i)
 }
 await until('g.guarded');await wait(1790);
 await go(-2.3,83);await go(-.3,92);await mark('herd');
 await go(-8,107);await verify('g.stage===3');await mark('lake');
 await echo();await go(-9,118);await go(-10,128);
 await wait(864);await mark('calving');
 await go(5,139);await go(10,149);await mark('blue');
 await echo();await go(-4,163);await go(-6,170,.96);
 const edge=await act('return [I.calving.place(0,-3.52),I.calving.place(0,5.8)]');
 await go(edge[0].x,edge[0].d,.61,false);
 await turn(edge[1].x,edge[1].d);await mark('ridge');
 await key('ShiftLeft',true);await key('KeyW',true);
 await until('I.calving.local(g.x,g.d).along>-1.86',3300,13);
 await tap('Space');await wait(262);await mark('jump');
 await until('I.calving.local(g.x,g.d).along>2.9',3000,24);
 await key('KeyW',false);await key('ShiftLeft',false);await wait(330);
 await go(5,183);await go(7,193);await go(4.8,205);await mark('bank');
 await verify('g.stage===4&&g.fail===0&&I.dist(g.cub)<7');
 await route([[10.3,216],[14,229],[10,237]]);
 await mark('tunnel');
 await go(1,246);await go(-4.1,258.5);
 await turn(-3.3,274);await echo();
 const order=[];
 for(let i=0;i<3;i++){
   await until('g.line?.startsWith("第'+['一','二','三'][i]+'声")',2600,37);await wait(359);
   let label=await act('return document.getElementById("line").textContent.trim().slice(-2)');
   let slot=['飞鸟','驯鹿','猛犸'].indexOf(label);
   if(slot<0)throw Error('unreadable echo: '+label);
   order.push(slot);await mark('song'+slot)
 }
 await until('!g.puzzle');trace.order=order;
 for(let i=0;i<3;i++){
   const slot=order[i];if(i)await go(-3.28,263.44,1.83);
   let [x,d]=[[4.2,265],[-12.3,264],[-3.3,274.1]][slot];
   await go(x,d,2.97);
   await verify('g.near?.tag==="glyph"&&g.near.obj.id==='+slot);
   await mark('glyph'+slot);await tap('KeyE');await until('g.song.length==='+(i+1))
 }
 await wait(2334);await mark('door');
 await until('g.open===1&&!g.gateFlash');await verify('g.stage===5');
 let from=await state();
 if(from.x< -7)await go(-2,269.8);
 if(from.d<271)await go(1.29,275.6);
 await route([[5.34,283],[10,291],[12.8,303],[10.97,313.57]]);
 await mark('whiteout');await go(1.8,326);
 await echo();await wait(415);await mark('heart');
 for(let [idx,x,d] of [[4,-9,340],[5,-5,366],[6,10,391]]){
   if(idx===5)await go(-12.16,351);
   if(idx===6){
     await verify('I.headwind.wait()&&!g.leading');
     await echo();await until('g.leading');await wait(1916);await mark('scout');
     await key('KeyR',true);await key('ShiftLeft',true);await key('KeyW',true);
     await until('g.d>=377',12500);await mark('tracks');
     await until('I.dist(I.camps[6])<3.39',11500);
     for(let k of ['KeyW','ShiftLeft','KeyR'])await key(k,false);
     await until('I.headwind.data.dig>1.092',7500);await mark('sweep');
     await until('g.uncovered');await wait(599);await mark('found');
   }
   if(!await act('return g.near?.tag==="fire"'))await go(x,d,2.83);
   await verify('g.near?.tag==="fire"');await key('KeyE',true);
   await until('g.fires.includes('+idx+')');await key('KeyE',false);
   await wait(713);await mark('hearth'+idx)
 }
 await verify('g.stage===6');
 await route([[5.64,404],[2.44,415],[-2.63,431],[-5,441]]);
 await mark('north');
 await go(-1.1,465,7.54);await wait(556);await mark('mother');
 await verify('g.near?.tag==="reunion"&&I.dist(g.cub)<9');
 await echo();await verify('g.scene==="ending"');await wait(5678);await mark('welcome');
 await until('g.ending>12.6',17500);await mark('lights');await until('I.ui.kind==="end"&&g.codaT>1.33');await mark('end');
 await click('#continue');await wait(702);
 await verify('g.scene==="play"&&g.stage===7&&g.won&&!g.paused');
 await tap('KeyM');await click('#journeyMap');await wait(472);await mark('relief');
 await click('[data-camp="0"]');await wait(999);await mark('home');
 await tap('Escape');await click('#title');await wait(610);
 await verify('g.save?.stage===7&&g.save.d<47');
 await cmd('Page.reload',{ignoreCache:true});await wait(4400);await until('I.frameReady');
 await click('#start');await wait(829);
 await verify('g.won&&g.stage===7&&g.d<47&&g.fires.length===3&&g.song.length===3');
 await mark('reloaded');await verify('I.audio.active&&I.audio.errors.length===0');
 trace.success=true
}
try{await road()}catch(error){
 trace.error=error.message;console.log('FAILED',error.message);await shot('journey-error.jpg').catch(()=>{})
}finally{
 exit=true;await monitor;
 for(let keyName of ['ShiftLeft','KeyW','KeyE','KeyR'])await key(keyName,false).catch(()=>{});
 trace.browserLogs=logs.slice(-12);await save();
 console.log({...trace,steps:trace.steps.length})
}
