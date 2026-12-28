// Exercise full-width turns, including the fork, and advancing with a key or stick.
const label=await js('window.routesLabel||"routes"');
const runs=await js('('+function(){
 const I=Ice,g=I.game,arr=[];
 for(let hz of [30,60,120])for(let mode of ['tap','stick','hold','walk']){
   for(let [x,d,yaw,pin=-1] of [[-9.7,122.54,0],[-13.4,121,1.1],[-5.71,116,-1.7],[-9,108.81,-.3],[-9,109,0,2],[7,191,3,2],[10,149,3,2],[-17,150,.1],[4,139,-1],[2,158,2],[-9.41,163,.31],[6,147,2.61],[.12,176,1.74],[6,186,-.6],[1,158,2,2],[-6,165,.17,2]]){
    if(d>122&&I.safeGap(x,d)>=0)continue;
    I.reset({x,d,stage:3,pin,guarded:true,yaw,facing:Math.PI-yaw,collapsed:d>126});
    I.scene('play');g.paused=true;g.target=I.goal();
    const press=()=>{I.crossing.start(g,mode==='stick');g.steer=.66};
    press();
    if(mode==='walk'||mode==='hold')g.keys.add('KeyR');
    const a={x,d,pin,hz,mode,steps:0,peak:0,gap:0,hit:false,fail:0};
    const stop=pin===2?35:mode==='walk'?48:31;
    let last;
    for(let j=0;j<hz*stop;j++){
      if(j===Math.floor(hz*.81)){
         if(mode==='stick')g.stick.y=1;
         else {g.keys.add('KeyW');if(mode!=='walk')g.keys.add('ShiftLeft')}
      }
      if(mode==='tap'&&j%Math.round(hz*2.71)===0)press();
      I.update(1/hz);a.steps++;
      if(!last||g.x!==last[0]||g.d!==last[1])last=[g.x,g.d];
      if(g.danger>a.peak){a.peak=+g.danger.toFixed(4);a.dAt=+g.d.toFixed(2)}
      if(g.stage===3)a.gap=+Math.max(a.gap,I.dist(g.cub)).toFixed(3);
      if(g.fail){a.fail=g.fail;break}
      if(pin===-1?g.stage===4:g.near?.tag==='item'&&g.near.obj.id===2){a.hit=true;break}
    }
    a.end=last.map(t=>+t.toFixed(1));arr.push(a)
   }
 }
 I.clearKeys();return arr
}+')()');
console.log('reached',runs.filter(t=>t.hit).length,'/',runs.length,'peak',Math.max(...runs.map(t=>t.peak)),'gap',Math.max(...runs.map(t=>t.gap)));
console.log('failed',runs.filter(t=>!t.hit).slice(0,4));
await writeFile('qa/'+label+'.json',JSON.stringify(runs))
