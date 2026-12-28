// Run on the local Chrome CDP tool with window.reel set to {board:4}, {}, or {final:true}.
const {spawn}=await import('node:child_process');
const {once}=await import('node:events');
const opts=await js('window.reel||{}');
await js('window.take=('+await readFile('tools/screenplay.js','utf8')+')('+JSON.stringify(opts)+'); true');
const {w,h,fps,total,takes}=await js('(({w,h,fps,total,takes})=>({w,h,fps,total,takes}))(take)');
const queue=opts.ranges?opts.ranges.flatMap(([a,b])=>Array.from({length:b-a+1},(_,j)=>j+a)):opts.board?await js('take.storyboard('+opts.board+')'):Array.from({length:total},(_,i)=>i);
const dst=opts.file||(opts.board?'qa/board.mp4':opts.final?'冰原回响 · 实机预告.mp4':'qa/rough.mp4');
const preset=opts.final?'slow':'veryfast';
const args=['-hide_banner','-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0'];
if(opts.sound)args.push('-i','qa/reel.m4a','-map','0:v:0','-map','1:a:0','-c:a','copy');
args.push('-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset',preset,'-crf',opts.final?'16':'17','-g',String(fps*2),'-threads',opts.final?'8':'4');
if(opts.final)args.push('-maxrate','8500k','-bufsize','13M');
args.push('-movflags','+faststart','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-metadata','title=冰原回响 · Echoes of Ice',dst);
const proc=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']});
const done=once(proc,'close');let broken=false;
proc.stdin.on('error',err=>{broken=err});proc.on('error',err=>{broken=err});
const stamp=Date.now(),monitor=[];
console.log(w,h,fps,queue.length,dst);
let prev='',end=0;
try{
 const chunk=opts.final?3:opts.board?opts.board:6;
 for(let j=0;j<queue.length;j+=chunk){
    const frames=await js('('+JSON.stringify(queue.slice(j,j+chunk))+').map(v=>take.frame(v))');
    for(let f of frames){
       if(broken)throw broken;
       if(prev!==f.shot){
           console.log(f.shot,end,((Date.now()-stamp)/1000).toFixed(1));prev=f.shot
       }
       monitor.push(f.pos.map(a=>typeof a==='number'?+a.toFixed(5):a));
       const frame=Buffer.from(f.data,'base64');
       if(!proc.stdin.write(frame))await once(proc.stdin,'drain');
       end++
    }
    if(logs.some(x=>x.includes('ERROR:')||x.includes('Uncaught')))throw Error(logs.slice(-4).join(' '));
 }
}finally{
 proc.stdin.end();
 const [code]=await done;
 if(code)throw Error('Encoding '+code)
}
console.log(end,'frames',(Date.now()-stamp)/1000,'seconds');
await writeFile('qa/'+(opts.board||opts.ranges?'board':opts.final?'cinema':'assembly')+'.json',JSON.stringify({takes,w,h,fps,total,options:opts,monitor,cues:await js('take.cues')}));
