// Assemble static hosting from the two standalone editions. No server code or
// network access is involved. This command only writes to ./public.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,cpSync,existsSync} from 'node:fs';
import {prepareGame,preparePlayer} from './hosting.mjs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const withVideo=!process.argv.includes('--game-only');
for(const dir of ['public','public/en','public/watch'])mkdirSync(dir,{recursive:true});
writeFileSync('public/.nojekyll','');
copyFileSync('LICENSE','public/LICENSE.txt');
copyFileSync('NOTICE','public/NOTICE.txt');
copyFileSync('vendor/three-LICENSE.txt','public/three-LICENSE.txt');
for(const en of [false,true]){
 const html=readFileSync(en?'Echoes-of-Ice-en.html':'冰原回响.html','utf8');
 const name=en?'Echoes of Ice':'冰原回响';
 const text=en?'Find a lost mammoth calf and cross a frozen valley together.':'循着雪地上的脚印，送一头迷路的小猛犸象回家。';
 const sw=en?'../':'en/',watch=(en?'../watch/?lang=en':'watch/');
 const extra=`
<meta name="description" content="${text}">
<link rel="license" href="${en?'../':''}LICENSE.txt">
<meta property="og:title" content="${name}">
<meta property="og:description" content="${text}">
<meta property="og:image" content="https://hahaliu1029.github.io/Echoes-of-Ice/watch/trailer.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" hreflang="${en?'zh-Hans':'en'}" href="${sw}">
<style>
#home .tools{align-items:center}#home a.disc{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;color:#fff5da}
#home .tools .choose{font-family:var(--sans);font-size:clamp(13px,1.86vmin,23px);font-weight:600}
#home a.disc:focus-visible{outline:2px solid #ffd89b;outline-offset:4px}
@media(max-width:410px),(max-width:635px) and (orientation:landscape){
 #home .tools{gap:6px;right:max(14px,env(safe-area-inset-right))}
 #home .disc{width:35px;height:35px}#home #flightMenu{padding:0 10px}
 #home .tools .choose{font-size:13px}
}
@media(max-width:347px),(max-width:635px) and (orientation:landscape){
 #home #flightMenu svg{display:none}
}
@media(max-width:530px) and (orientation:landscape){
 #home #flightMenu{font-size:0;gap:0;padding:0;width:35px;height:35px}
 #home #flightMenu svg{display:block;width:18px;height:18px}
}
</style>`;
 const links=`<a class="disc choose" lang="${en?'zh-CN':'en'}" href="${sw}" title="${en?'简体中文':'English'}" aria-label="${en?'简体中文':'English'}">${en?'中':'EN'}</a>`+
 (withVideo?`<a class="disc clips" href="${watch}" title="${en?'Watch videos':'观看影片'}" aria-label="${en?'Watch videos':'观看影片'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 4 13 8-13 8Z" fill="currentColor" stroke-linejoin="round"/></svg></a>`:'');
 const marker='<button class="disc" id="audio"';
 if(!html.includes(marker))throw Error('Title toolbar missing');
 const output=prepareGame(html,en).replace('</head>',()=>extra+'</head>').replace(marker,()=>links+marker);
 writeFileSync(en?'public/en/index.html':'public/index.html',output);
 console.log(name,Buffer.byteLength(output))
}
if(withVideo){
 writeFileSync('public/watch/index.html',preparePlayer());
 cpSync('web/captions','public/watch',{recursive:true});
 copyFileSync('assets/art/logotype.webp','public/watch/logo.webp');
 for(const [slug,photo,video] of [
   ['trailer','山口','实机预告'],['guide','飞越','玩法介绍']
 ]){
   copyFileSync('docs/'+photo+'.jpg','public/watch/'+slug+'.jpg');
   const src='冰原回响 · '+video+'.mp4',dst='public/watch/'+slug+'.mp4';
   if(process.argv.includes('--reuse-video')&&existsSync(dst))continue;
   if(!existsSync(src))throw Error('Missing local render: '+src);
   const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',src,
      '-map','0:v:0','-map','0:a:0','-vf','scale=1280:720:flags=lanczos,format=yuv420p',
      '-c:v','libx264','-preset','slow','-crf','20','-g','60','-maxrate','1710k','-bufsize','2980k',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','144k','-ar','48000',
      '-movflags','+faststart',dst],{stdio:'inherit'});
   if(result.status!==0)throw Error('Video encoding failed for '+slug)
 }
}
