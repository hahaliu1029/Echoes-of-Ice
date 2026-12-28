// Check the actual downloaded JSON from the release, including refusal of
// incomplete files, cancellation, silent resume, and storage denied by a browser.
const {act,tap,verify,state,until}=eval(await readFile('tools/path.js','utf8'));
const dir=process.cwd()+'/qa/saves',result={checks:[]};
const best=await act('return I.flight.best');
const fs=await import('node:fs/promises');
const file='冰原回响-蓝冰回廊-117s.json';
await fs.mkdir(dir,{recursive:true});
await fs.unlink(dir+'/'+file).catch(e=>{if(e.code!=='ENOENT')throw e});
const check=async(name,expr)=>{await verify(expr,name);console.log(name);result.checks.push(name)};
const load=async file=>{
 const doc=await cmd('DOM.getDocument',{depth:0});
 const {nodeId}=await cmd('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#pickSlot'});
 await cmd('DOM.setFileInputFiles',{files:[dir+'/'+file],nodeId});await wait(183)
};
const choose=async id=>{
 await js('document.getElementById('+JSON.stringify(id)+').scrollIntoView({block:"center"})');await wait(112);await click('#'+id);await wait(172)
};
const refresh=async()=>{await cmd('Page.reload',{ignoreCache:true});await wait(4167);await until('I.frameReady')};
await cmd('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
let hook;
try{
 await act('I.reset({stage:4,x:-3.1,d:262.44,pin:3,order:[1,0,2],song:[1,0],heard:true,playTime:117.14,guarded:true,found:[0,1]});I.scene("play");g.discovered=[0,1,4];I.ui.pause();');
 await choose('setting');await shot('settings-save.jpg');await choose('archive');await shot('archive.jpg');
 await choose('backup');await wait(663);
 const data=JSON.parse(await readFile(dir+'/'+file,'utf8'));result.bytes=JSON.stringify(data).length;
 if(data.progress?.pin!==3||data.progress?.song?.join("")!=="10")throw Error('bad backup');
 if(best){
   if(JSON.stringify(best)!==JSON.stringify(data.flight))throw Error('personal record not included in file');
   result.wingRecord=best.score;result.trackLength=data.flight.line.length;result.checks.push('flight score and complete line included')
 }
 await check('actual local download','g.save.stage===4&&g.paused&&g.save.found.length===2');
 await writeFile(dir+'/wrong.json',JSON.stringify({...data,progress:{...data.progress,stage:4,song:[0,8]}}));
 await load('wrong.json');
 await check('invalid order stays on screen','I.ui.kind==="archive"&&document.querySelector(".fileStatus").textContent.includes("无法")');
 await tap('Escape');await tap('Escape');await click('#title');
 await act('I.start();I.ui.pause()');
 await choose('setting');await choose('archive');await load(file);
 await check('preview with current progress intact','I.ui.kind==="loadSlot"&&g.stage===0&&g.save.stage===0');
 await click('#keep');await wait(291);await check('cancel leaves current progress intact','I.ui.kind==="archive"&&g.save.stage===0');
 await load(file);await click('#restore');await wait(390);
 await check('resume, partial puzzle and pin','!g.paused&&g.stage===4&&g.pin===3&&g.heard&&g.song.join("")==="10"&&g.found.join("")==="01"&&g.discovered.includes(4)');
 await refresh();await click('#start');await wait(451);
 await check('after page reload','g.stage===4&&g.pin===3&&g.heard&&g.song.join("")==="10"&&g.found.join("")==="01"');
 await tap('Escape');await click('#title');
 hook=(await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(window,"localStorage",{get(){throw new Error("Storage disabled for this profile")}})'})).identifier;
 await refresh();
 await check('storage denied in title','!I.records.writable&&!g.save&&g.scene==="title"');
 await click('#start');await wait(764);await shot('blocked.jpg');await tap('Escape');
 await choose('setting');await choose('archive');await shot('archive-blocked.jpg');await load(file);await wait(113);await click('#restore');await wait(257);
 await check('readable backup in memory','!g.paused&&g.save.stage===4&&g.discovered.includes(4)&&!I.records.writable');
 if(best)await check('personal best recovered without local storage','JSON.stringify(I.flight.best)==='+JSON.stringify(JSON.stringify(best)));
 await writeFile('qa/save-checks.json',JSON.stringify(result,null,1))
}finally{
 if(hook)await cmd('Page.removeScriptToEvaluateOnNewDocument',{identifier:hook});
 await cmd('Page.setDownloadBehavior',{behavior:'default'})
}
