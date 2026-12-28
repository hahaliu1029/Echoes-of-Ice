// Single-file export keeps the game playable offline without a localhost server.
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
const read=f=>readFileSync(f,'utf8');
const notice=read('NOTICE')+'\n'+read('LICENSE');
if(notice.includes('--'))throw Error('Unsafe HTML comment in NOTICE or LICENSE');
const owners=read('vendor/three-LICENSE.txt').replaceAll('--','—');
const audio=Object.fromEntries(readdirSync('assets/sound').sort().filter(n=>n.endsWith('.mp3')).map(n=>[n.replace('.mp3',''),'data:audio/mpeg;base64,'+readFileSync('assets/sound/'+n).toString('base64')]));
const assets='window.iceAudio='+JSON.stringify(audio)+';';
let html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
.replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>{
 let src=f==='src/assets.js'?assets:read(f);
 if(f==='vendor/three.min.js')src='!'+src.slice(src.indexOf('/**'));
 if(f!=='src/boot.js'&&f.startsWith('src/'))src="'use strict'; if(window.iceContext){\n"+src+'\n}';
 return '<script>\n'+src.replace(/<\/script/gi,'<\\/script')+'\n</script>';
}).replace('assets/art/logotype.webp','data:image/webp;base64,'+readFileSync('assets/art/logotype.webp').toString('base64'))
.replace('</body>',()=> '<!-- Echoes of Ice\n'+notice+'-->\n<!-- Three.js license\n'+owners+'-->\n</body>');
const file='冰原回响.html';writeFileSync(file,html);
console.log(file,(Buffer.byteLength(html)/1048576).toFixed(2),'MiB')
