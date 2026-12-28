// Full PNG export through the shutter, including portrait on a wide
// screen, landscape on a handset, a resize, and a second round trip.
const {mkdir,mkdtemp,readdir,unlink,rmdir}=await import('node:fs/promises');
const {execFileSync}=await import('node:child_process');
const {act,until,verify,tap}=eval(await readFile('tools/path.js','utf8'));
const label=await js('window.filmbackLabel||"filmback"');
const dir=await mkdtemp(process.cwd()+'/qa/proof-');
const check=[],errors=[];
const say=(s,ok)=>{if(!ok)errors.push(s)};
const input=async(sel,touch)=>{
 if(!touch)return click(sel);
 const p=await js('(()=>{let b=document.querySelector('+JSON.stringify(sel)+').getBoundingClientRect();return {x:b.left+.5*b.width,y:b.top+.5*b.height,id:1,radiusX:7,radiusY:7,force:.85}})()');
 await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});await wait(63);
 await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(111)
};
const states=()=>act('return [g.scene,g.x,g.d,g.y,g.yaw,g.pitch,g.found.join(""),I.camera.aspect,I.renderer.domElement.width,I.renderer.domElement.height]');
try{
 await cmd('Page.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
 for(let [w,h,touch,save] of [[1280,720,0,1],[390,844,1,1],[320,568,1,0],[844,390,1,0],[568,320,1,0],[1024,768,0,0],[1536,864,0,0]]){
    await cmd('Emulation.setTouchEmulationEnabled',{enabled:!!touch,maxTouchPoints:5});
    await size(w,h,1,touch);await wait(220);
    await act('if(I.ui.kind)I.ui.close();I.reset({stage:6,x:-2.5,d:454,yaw:.064,pitch:.045,guarded:true,song:[0,1,2],fires:[4,5,6]});I.scene("play");g.sceneTime=.01;I.render(.01);g.sceneTime=1;I.render(1)');
    await wait(412);
    const before=await states();
    await tap('KeyP');await verify('I.photo.active&&g.paused');await input('#photoGrid',touch);
    const frozen=await act('return g.t');
    const dims=[[w,h],[1440,2560],[1920,2400],[2160,2160],[2560,1440],[2560,1080],[w,h]];
    for(let j=0;j<7;j++){
       const [p,q]=dims[j];
       if(j){if(!touch&&j%2===0)await tap('KeyB');else await input('#photoFormat',touch)}
       await wait(j?144:275);
       let r=await act(`let b=s=>document.querySelector(s).getBoundingClientRect(),box=b("#view"),f=b("#guides"),L=b("#lenses"),u=b("#photoFormat"),v=b("#photograph .tools"),tt=b("#photograph header");
        const over=[...document.querySelectorAll("#lenses input,#lenses output,#lenses span,#lenses b,#lenses label,#shutter")].filter(o=>o.checkVisibility({checkOpacity:true})).some(o=>{let a=o.getBoundingClientRect();return a.left<0||a.right>innerWidth+1||a.top<0||a.bottom>innerHeight+1});
        return {w:innerWidth,h:innerHeight,name:document.querySelector("#photoFormat b").textContent,dt:g.t,aspect:I.camera.aspect,frame:[box.x,box.y,box.width,box.height],grid:[f.x,f.y,f.width,f.height],gl:I.renderer.getContext().getError(),over:over||u.left<L.left-.5||u.right>L.right+.5||u.top<v.bottom-1||tt.right>v.left,render:[I.renderer.domElement.width,I.renderer.domElement.height]}`);
       let id=w+'-'+j;
       say(id+' time',r.dt===frozen);say(id+' GL',!r.gl);
       say(id+' projection',Math.abs(r.aspect-p/q)<.0001&&Math.abs(r.frame[2]/r.frame[3]-p/q)<.0006);
       say(id+' guides',r.frame.every((a,i)=>Math.abs(a-r.grid[i])<1));
       say(id+' controls',!r.over);
       say(id+' centre',Math.abs(r.frame[0]*2+r.frame[2]-w)<.1&&Math.abs(r.frame[1]*2+r.frame[3]-h)<.1);
       if(j===1||j===5&&w===390||j===0&&w===1280)await shot(label+'-'+id+'.jpg');
       if(save&&j>0&&j<6&&(w>400||j===4)){
          await input('#shutter',touch);await until('!document.getElementById("shutter").disabled',8500);
          let f;
          for(let k=0;k<36&&!f;k++){await wait(128);f=(await readdir(dir)).find(a=>a.endsWith('.png'))}
          if(!f)throw Error('missing PNG '+id);
          const path=dir+'/'+f,bytes=await readFile(path);
          r.download=[bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes.length];say(id+' size',r.download[0]===p&&r.download[1]===q);
          execFileSync('ffmpeg',['-loglevel','error','-y','-i',path,'-vf','scale='+((p/q)<.8?'360:-2':'640:-2'),'-frames:v','1','-q:v','2','qa/'+label+'-'+id+'-print.jpg']);
          await unlink(path)
       }
       check.push(r)
    }
    await input('#photoFormat',touch);await size(h,w,1,touch);await wait(292);await verify('Math.abs(I.camera.aspect-9/16)<.0001');
    await size(w,h,1,touch);await wait(246);await input('#photoReset',touch);await wait(152);await verify('Math.abs(I.camera.aspect-innerWidth/innerHeight)<.0001');
    await input('#photoFormat',touch);await wait(135);await input('#photoExit',touch);await wait(213);
    const after=await states();say(w+' exit',JSON.stringify(before)===JSON.stringify(after));if(JSON.stringify(before)!==JSON.stringify(after))console.log(w,before,after);
    console.log(w,check.length,errors.length);
 }
}finally{
 await cmd('Page.setDownloadBehavior',{behavior:'default'});
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});
 await writeFile('qa/'+label+'.json',JSON.stringify({errors,check},null,1));
 if(!(await readdir(dir)).length)await rmdir(dir);
 console.log('Failures',errors)
}
