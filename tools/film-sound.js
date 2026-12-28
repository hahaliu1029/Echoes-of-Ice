const script=await readFile('tools/screenplay.js','utf8');
await js('window.take=('+script+')({fps:30,width:320}); true');
const takes=await js('take.takes');
for(let i=0;i<takes.length-1;i++){
 await js('for(let t='+takes[i][0]+';t<'+takes[i+1][0]+';t+=5){take.frame(t)}take.frame('+(takes[i+1][0]-1)+'); true')
}
const cues=await js('take.cues');
console.log(cues.length,'events');
await writeFile('qa/scene-cues.json',JSON.stringify(cues));
