// Hold the heading while pushing uphill from the first camp and the
// lake. Do not use any position writes after setting the initial pose.
const tag=await js('window.corridorLabel||"passage"');
const results=await js('('+function(){
 const I=Ice,g=I.game,{PI,abs,max,min}=Math;
 const runs=[];
 for(let [stage,x,d,yaw] of [[1,-6,24,0],[1,-7.36,23,.58],[1,0,3,0],[1,1.7,33,-.19],[4,4.63,200,0],[4,1.77,202,0],[4,6,209,0],[4,2.7,218,0],[4,4.95,245,0],[5,-3.38,271,.2],[5,-8.4,279,1.22],[5,1.76,282,0]]){
   for(let hz of [30,60,120])for(let stick of [true,false]){
     I.reset({stage,x,d,yaw,guarded:stage>3,heard:stage>4,song:stage>4?[1,0,2]:[],order:[1,0,2],facing:PI-yaw});
     I.scene('play');g.target=I.goal();g.paused=true;
     const dt=1/hz,row={stage,x,d,yaw,hz,stick,peak:0,done:false,end:[]};
     for(let j=0;j<18*hz;j++){
       if(!j){g.steer=.66;I.crossing.start(g,stick);if(!stick)g.keys.add('KeyR')}
       if(j===Math.floor(.733*hz)){if(stick)g.stick.y=1;else {g.keys.add('KeyW');g.keys.add('ShiftLeft')}}
       const past=g.yaw;
       I.update(dt);
       if(j>hz)row.peak=Math.max(row.peak,Math.abs(g.yaw-past)*hz);
       row.done=stage===1?I.dist(I.bond)<2.07:stage===4?g.d>252.82:g.d>312;
       if(row.done||g.fail)break;
     }
     row.end=[g.x,g.d,g.yaw,g.target?.d].map(n=>n==null?null:+n.toFixed(2));runs.push(row)
   }
 }
 return runs
}+')()');
await writeFile('qa/'+tag+'.json',JSON.stringify(results));
console.log(tag,results.length,'finished',results.filter(r=>r.done).length,'missed',results.filter(r=>!r.done&&r.hz===60).map(r=>[r.stage,r.d,r.stick,...r.end]))
