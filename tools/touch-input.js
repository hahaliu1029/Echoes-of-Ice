// Real Chrome touch event stream, independent of native keyboard/mouse inputs.
// Scenario changes after the first camp park the characters at a specific puzzle.
const {act,state,verify,until}=eval(await readFile('tools/path.js','utf8'));
const read=(sel)=>js('(()=>{let b=document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect();return [b.x+b.width*.5,b.y+b.height*.5]})()');
const event=(type,...list)=>cmd('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:list.map(([x,y,id])=>({x,y,id:id||1,force:.79,radiusX:5,radiusY:5}))});
const begin=async(sel,id=1)=>{let p=await read(sel);await event('Start',[...p,id]);return p};
const done=()=>event('End');
const tapEl=async(sel,hold=61)=>{await begin(sel);await wait(hold);await done();await wait(144)};
const check=async(expr)=>{await verify(expr);log.checks.push(expr)};
const log={checks:[],screens:[],notes:[]};
const cap=async n=>{await shot('touch-'+n+'.jpg');log.screens.push(n)};
const point=(a,b,t)=>a+(b-a)*t;
const slide=async(x,y,X,Y,n=14)=>{await event('Start',[x,y]);for(let i=1;i<=n;i++){await event('Move',[point(x,X,i/n),point(y,Y,i/n)]);await wait(19)}await done();await wait(260)};
try{
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});await size(390,844,2,true);
 await act('if(I.photo.active)I.photo.close();if(I.ui.kind)I.ui.close();I.reset();I.scene("title");g.save=null;I.ui.titleUpdate()');await wait(1100);
 await tapEl('#options');await check('I.ui.kind==="settings"');
 await slide(246,673,249,175);
 await check('document.getElementById("sheet").scrollTop>55');await cap('options');
 await tapEl('#apply');await check('!I.ui.kind');
 await tapEl('#start');await wait(1714);await check('g.stage===0&&g.scene==="play"');
 await tapEl('#use');await check('g.stage===1');await cap('first');
 let y1=(await state()).yaw;
 await slide(122,391,252,365);await check('g.yaw>'+y1+'+.48');
 await tapEl('#bearing');await wait(764);await check('Math.abs(g.yaw-Math.atan2(g.target.x-g.x,g.target.d-g.d))<.05');
 const [x,y]=await begin('#joystick');await event('Move',[x,y-61]);await wait(836);
 const j=await read('#touchJump');await event('Start',[x,y-61],[...j,2]);await wait(239);await check('g.jump>.2&&g.d>2.4&&g.run>.6');
 await cap('air');await done();await wait(736);await check('g.jump===0&&g.move<.14&&g.stick.y===0');
 await tapEl('#album');await check('I.ui.kind==="journal"');
 await tapEl('#journeyMap');await check('!!document.getElementById("relief")');await cap('map');
 await tapEl('#close');await tapEl('#pause');await check('I.ui.kind==="pause"');
 await tapEl('#photomenu');await check('I.photo.active');
 let initial=await js('+document.getElementById("orbitDistance").value');
 await event('Start',[125,362]);await event('Start',[125,362],[265,362,2]);
 for(let k=1;k<=12;k++){await event('Move',[125-k*5,362+k*2],[265+k*5,362+k*2,2]);await wait(27)}
 await done();await wait(90);await check('+document.getElementById("orbitDistance").value<'+initial+'*.67');
 await tapEl('#photoGrid');await check('!document.getElementById("guides").hidden');await cap('grid');
 await tapEl('#photoExit');await check('!I.photo.active&&I.ui.kind==="pause"');await tapEl('#resume');await check('!g.paused');
 await act('I.reset({x:-3.73,d:53.86,stage:1});I.scene("play")');await wait(926);
 await begin('#use');await until('g.hold>=.51');await cap('rescue');await until('g.stage===2');await done();await check('!g.press&&g.stage===2');
 await size(844,390,2,true);
 await act('I.reset({x:-8.13,d:69.64,stage:2});I.scene("play");I.wolfBegin()');
 for(let i=0;i<2;i++){
  await until('e?.cta==="now"');await cap('wolf'+i);
  await tapEl(i?'#touchQ':'#standFast')
 }
 await until('g.guarded');await check('g.fail===0&&g.guarded');
 await act('I.reset({x:-8.96,d:338.3,stage:5,warmth:47,guarded:true});I.scene("play")');
 await wait(448);await tapEl('#touchQ');await check('g.heart>0&&g.warmth>50');
 await tapEl('#use',1210);await check('g.fires.includes(4)');
 await cap('warm');await tapEl('#pause');await tapEl('#setting');await slide(237,288,241,89);
 await check('document.getElementById("sheet").scrollTop>48');
 console.log('Touch checks passed:',log.checks.length)
} catch(error){log.error=error.message;await cap('problem');console.log(error.message)}
finally{
 await done().catch(()=>{});await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});
 await writeFile('qa/touch-input.json',JSON.stringify(log,null,1))
}
