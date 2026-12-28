// Regenerate the small online assets after changing the recordings or images.
// Offline exports always use the original game assets.
import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
mkdirSync('web/initial',{recursive:true});
const run=(name,options)=>execFileSync(name,options.map(String),{stdio:'inherit'});

for(const [name,input,width,height,q,alpha] of [
  ['title','assets/art/logotype.webp',1512,504,90,96],
  ['mark','assets/art/logotype.webp',612,204,83,95],
  ['trailer','docs/山口.jpg',944,531,82],
  ['guide','docs/飞越.jpg',944,531,82]
]){
  run('cwebp',['-quiet','-resize',width,height,'-m',6,'-q',q,
    ...(alpha?['-alpha_q',alpha]:[]),input,'-o','web/initial/'+name+'.webp'])
}
for(const [name,seconds] of [['memory',6.9],['cavern',4.35]]){
  run('ffmpeg',['-v','error','-y','-i','assets/sound/'+name+'.mp3','-map','0:a','-t',seconds,
    '-c:a','copy','-map_metadata','-1','web/initial/'+name+'.mp3'])
}
