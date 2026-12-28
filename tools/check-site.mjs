// Validate links and subtitle timing without network requests, after the builds.
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const docs=['README.md','README.en.md','CHANGELOG.md','NOTICE.md','CONTRIBUTING.md',
            'docs/BUILD.md','docs/TESTING.md','docs/VALIDATION.md','docs/CREDITS.md','tools/language-tests/README.md'];
let links=0;
for(const path of docs) {
  for(const [,url] of read(path).matchAll(/\]\(([^\s)]+)\)/g)){
    if(/^(?:https?:|#)/.test(url))continue;
    const out=resolve(root,dirname(path),decodeURIComponent(url.split('#')[0]));
    assert.ok(existsSync(out),path+' links to missing '+url);
    links++
  }
}
console.log('OK ',links,'local documentation links');
for(const [name,duration] of [['trailer',56],['guide',48]]) {
  const parse=stamp=>stamp.split(':').reduce((s,x)=>s*60+Number(x),0);
  const marks=[];
  for(const lang of ['zh','en']){
    const file='web/captions/'+name+'.'+lang+'.vtt';
    const [header,...rows]=read(file).trim().split(/\r?\n\r?\n/);
    assert.equal(header,'WEBVTT',file);
    assert.ok(rows.length>0,file);
    const cues=rows.map(block=>{
      const [stamp,...lines]=block.split(/\r?\n/);
      assert.match(stamp,/^\d\d:\d\d:\d\d\.\d{3} --> \d\d:\d\d:\d\d\.\d{3}(?: line:\d{1,2}%)?$/,file);
      assert.ok(lines.join('').trim(),file);
      const [start,stop]=stamp.split(' --> ');
      return [parse(start),parse(stop.split(' ')[0])]
    });
    let last=0;
    for(const [from,to] of cues){
      assert.ok(last<=from&&from<to&&to<=duration,file+' at '+from);
      last=to
    }
    marks.push(cues)
  }
  assert.deepEqual(marks[0],marks[1],name+' translations are out of sync');
  console.log('OK ',name,marks[0].length,'cues in each language')
}
for(const [path,original] of [['LICENSE.txt','LICENSE'],['NOTICE.txt','NOTICE'],['three-LICENSE.txt','vendor/three-LICENSE.txt']]){
  assert.equal(read('public/'+path),read(original));
}
for(const [path,lang,alt] of [['public/index.html','zh-CN','en/'],['public/en/index.html','en','../']]){
  const page=read(path);
  assert.ok(page.includes('<html lang="'+lang+'"'),path+' language');
  assert.ok(page.includes('class="disc choose"')&&page.includes('href="'+alt+'"'),path+' switch');
  assert.equal((page.match(/data:audio\/mpeg;base64,/g)||[]).length,8,path+' audio');
  if(page.includes('class="disc clips"')){
    for(const file of ['index.html','logo.webp','trailer.mp4','trailer.jpg','guide.mp4','guide.jpg',...readdirSync(resolve(root,'web/captions'))]){
      assert.ok(existsSync(resolve(root,'public/watch',file)),file)
    }
  }
}
console.log('OK  Online entry points');
