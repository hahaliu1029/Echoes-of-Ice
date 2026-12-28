const {act,tap,state,verify,until}=eval(await readFile('tools/path.js','utf8'));
const point=sel=>js('(()=>{let b=document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect();return [b.x+b.width*.5,b.y+b.height*.5]})()');
const e=(type,...list)=>cmd('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:list.map(([x,y,id])=>({x,y,id:id||1,force:.9,radiusX:5,radiusY:5}))});
const finger=async(sel)=>{await e('Start',await point(sel));await wait(73);await e('End');await wait(228)};
let checks=[];
const log=async(name,expr)=>{await verify(expr,name);checks.push(name);await writeFile('qa/atlas.json',JSON.stringify(checks,null,1))};
await act('I.reset({x:6,d:438,stage:7,won:true,guarded:true,fires:[4,5,6],found:[5],song:[0,1,2]});I.scene("play")');await wait(412);
const node=i=>'#relief .mapTag:nth-of-type('+(i+1)+') b';
try{
 for(let [w,h,coarse] of [[1410,821,false],[390,844,true]]){
   await cmd('Emulation.setTouchEmulationEnabled',{enabled:coarse,maxTouchPoints:5});await size(w,h,1,coarse);await wait(266);
   for(let i=0;i<6;i++){
     if(coarse)await finger('#album');else await tap('KeyM');
     await until('I.ui.kind==="journal"');if(coarse)await finger('#journeyMap');else await click('#journeyMap');
     await wait(553);
     let [x,y]=await point('#relief');
     if(i===0){
       if(coarse){
         await e('Start',[x-18,y,1],[x+18,y,2]);await wait(50);
         for(let j=0;j<6;j++){await e('Move',[x-18-1.4*j,y,1],[x+18+1.4*j,y,2]);await wait(19)}await e('End');
       }else{
         await cmd('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY:-164})
       }
       await wait(289);await shot('atlas-zoom'+w+'.jpg');await log('zoom '+w,'I.ui.kind==="journal"&&!!document.getElementById("relief")')
     }
     if(coarse){
       await e('Start',[x-19,y]);await wait(34);for(let m=1;m<=9;m++){await e('Move',[x-19+m*(i%2?-4:4.2),y+m*1.7]);await wait(16)}
       await e('End')
     }else await drag(x,y,44*(i%2?-1:1),-26,9);
     await wait(329);
     await log('drag '+w+' camp '+i,'I.ui.kind==="journal"&&!!document.getElementById("relief")');
     await shot('camp-'+w+'-'+i+'.jpg');
     let [u,v]=await point(node(i));
     if(!u||!v)throw Error('Unreachable tag '+i);
     if(coarse)await finger(node(i));else await click(u,v);
     await wait(478);
     await log('tag '+w+' camp '+i,'!g.paused&&g.stage===7&&Math.hypot(g.x-I.campPoints['+i+'][0],g.d-I.campPoints['+i+'][1])<.24')
   }
 }
 await act('I.reset({stage:3,x:-10,d:109,guarded:true});I.scene("play")');
 await size(320,568,1,true);await wait(358);
 await finger('#album');await finger('#journeyMap');await wait(433);await shot('atlas-locked.jpg');
 await finger(node(4));await wait(145);
 await log('locked preview','g.paused&&g.stage===3&&document.querySelector(".routeInfo").textContent.includes("尚未到达")');
 console.log('checks',checks.length)
}finally{await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});await size(1440,810)}
