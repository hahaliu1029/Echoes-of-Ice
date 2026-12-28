// Capture the same gameplay cameras as the deterministic scans. Simulate
// all the intervening ticks and rasterize the selected instants only.
const source=await readFile('tools/motion.js','utf8');
const scenarios=eval(source.slice(source.indexOf('['),source.indexOf('];')+1));
const label=await js('window.albumLabel||"still"'), picks=await js('window.albumShots||null');
const init=source.slice(source.indexOf('await js('),source.indexOf('   const masked='));
const excerpt=init+`
   g.paused=true
 }
 const pipeline=I.optics;
 window.keyframe=(start,stop)=>{
   try{
     I.optics=()=>{};
     for(let j=start;j<stop;j++){
       if(j>=stop-2||name==='gate'&&[34,35].includes(j)||name==='chimes'&&[14,15].includes(j))I.optics=pipeline;
       else I.optics=()=>{};
       tick(j)
     }
     return [g.scene,g.t,g.stage,g.d,C.position.toArray(),C.fov,I.counters.triangles,R.domElement.width,R.domElement.height,old.getError()]
   }finally{I.optics=pipeline}
 };
 return true
});`;
await (new Function('js','return (async()=>{'+excerpt+'})()'))(js);
const gallery=picks||{pass:[28,121],start:[85,124],deer:[85,157,228,267],rescue:[112,134,195,232],pack:[201,541],lake:[62,144,220,494],chimes:[74,138,212],gate:[194,254],ridge:[81,124],guide:[390,691,743],aurora:[66,243],reunion:[167,321,418,777],migration:[412,490,611],flight:[190,317,535,996,1537,1731,1837,1964,2116,2207,3171]};
const frames=[];
const high=await js('window.fullRes??false'),clean=await js('window.clearFrame??false');
if(clean)await js('(()=>{const s=document.createElement("style");s.textContent="#home,#hud,#line,#toast,#airHUD,#modal,#curtain,#leaveStars{visibility:hidden!important}";document.head.append(s);return true})()')
await js('Ice.settings.quality='+(high?'"high"':'"auto"')+';Ice.game.ever=false;Ice.game.save=null;Ice.ui.titleUpdate();Ice.resize();Ice.game.paused=true');
for(let [tag,list] of Object.entries(gallery)){
 const data=scenarios.find(t=>t[0]===tag);
 await js('if(Ice.game.scene==="vision")Ice.migration.exit();if(Ice.game.scene==="flight")Ice.flight.exit();frameSetup('+JSON.stringify(data)+')');
 let at=0;
 for(let index of list){
    const name=label+'-'+tag+index;
    let info=await js('keyframe('+at+','+(index+1)+')');
    await wait(at===0?548:170);
    await shot(name+'.jpg');
    frames.push({tag,index,name,info});
    if(info.at(-1)!==0)throw Error('GL '+name);
    at=index+1
 }
 console.log(tag,list.length,'last',frames.at(-1).info.slice(-4));
 await writeFile('qa/'+label+'.json',JSON.stringify(frames,null,1))
}
