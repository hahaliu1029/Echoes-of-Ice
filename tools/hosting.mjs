// Only the web build uses this adapter. The release files are self-contained.
import {copyFileSync, mkdirSync, readFileSync} from 'node:fs';
import {Script} from 'node:vm';

const uri = (path,type) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64');
const initial = name => uri('web/initial/'+name+'.webp','image/webp');
const insert = (html,from,until,value) => {
  const a=html.indexOf(from);
  const b=html.indexOf(until,a+from.length);
  if(a<0 || b<0 || html.indexOf(from,a+1)>=0) throw Error('Unexpected web template at '+from);
  return html.slice(0,a)+value+html.slice(b);
};

// Fetch only same-origin recordings and leave the HTML download at high priority.
// A missing recording must never prevent someone from entering the valley.
function stream(paths) {
  return Object.entries(paths).map(async ([name,url])=>{
    for(let attempt=0;attempt<2;attempt++){
      try {
        const res=await fetch(url,{priority:'low',signal:globalThis.AbortSignal?.timeout?.(60000)});
        if(res.ok)return [name,await res.arrayBuffer()];
      } catch {}
      await new Promise(resolve=>setTimeout(resolve,800));
    }
    return [name,null]
  })
}

// This function is compiled in the scope of src/audio.js by the web packager.
// Keep the exact opening effects available on the first click. Initial harp
// and cave samples are short cuts of the same recordings. The full loops
// only enter the mixer once the browser has decoded them.
const hostedInit=`
 await Promise.all(Object.entries(iceAudio).map(load));
 loops.air=sample('air',0,1,0,0,0,0,true);
 started=true;
 window.iceMusicReady=Promise.all(window.iceStreams.map(async entry=>{
   const [name,bytes]=await entry;
   try {
     if(!bytes)throw Error(name);
     const sound=await ctx.decodeAudioData(bytes);
     join(name,sound);
     bank[name]=sound;
     const scene=I.game.scene;
     const offset=name==='cavern'?1.15:name==='thaw'?({flight:22.64,ending:39.18,vision:50.24}[scene]||0):0;
     loops[name]=sample(name,0,1,offset,0,0,0,true);
     return name
   } catch {
     errors.push(name);console.warn('Audio unavailable',name);return null
   }
 }));
`;

export function prepareGame(html,en) {
  const media={};
  for(const name of ['air','step','calls','memory','cavern']){
    const folder=['memory','cavern'].includes(name)?'web/initial/':'assets/sound/';
    media[name]=uri(folder+name+'.mp3','audio/mpeg')
  }
  mkdirSync('public/sound',{recursive:true});
  const paths={};
  for(const name of ['thaw','memory','hearth','cavern','ridge']){
    paths[name]=(en?'../':'')+'sound/'+name+'.mp3';
    copyFileSync('assets/sound/'+name+'.mp3','public/sound/'+name+'.mp3');
  }
  const init='window.iceAudio='+JSON.stringify(media)+';\nwindow.iceStreams=('+stream.toString()+')('+JSON.stringify(paths)+');';
  html=insert(html,'window.iceAudio={','\n}\n</script>',init);
  html=insert(html,' await Promise.all(Object.entries(iceAudio).map(load));','\n}\nfunction tick(g,paused,cfg)',hostedInit);
  html=insert(html,'data:image/webp;base64,','"',initial('title'));
  for(const item of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(item[1]);
  return html
}

export function preparePlayer() {
  const stills={},tracks={};
  for(const film of ['trailer','guide']){
    stills[film]=initial(film);
    for(const lang of ['zh','en']){
      const id=film+'.'+lang;
      tracks[id]=uri('web/captions/'+id+'.vtt','text/vtt;charset=utf-8')
    }
  }
  // The cold, no-cache screening must show a poster and the first subtitle
  // even when the first media segment arrives before the separate VTT.
  const page=readFileSync('web/watch/index.html','utf8')
    .replace('src="./logo.webp"',()=> 'src="'+initial('mark')+'"')
    .replace('const captions = byId',()=> 'const firstStills='+JSON.stringify(stills)+';\n  const cueSources='+JSON.stringify(tracks)+';\n  const captions = byId')
    .replace("const poster = './' + film + '.jpg';","const poster = firstStills[film];")
    .replace("track.src = './' + film + '.' + track.srclang + '.vtt'","track.src = cueSources[film + '.' + track.srclang]");
  if(!page.includes('const poster = firstStills[film]')||!page.includes('track.src = cueSources['))throw Error('Unexpected video template');
  for(const item of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(item[1]);
  return page
}
