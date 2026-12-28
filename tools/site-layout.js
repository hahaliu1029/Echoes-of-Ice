const results=[];
for(const [slug,file] of [['zh','public/index.html'],['en','public/en/index.html']]){
  await size(1280,720);
  await nav(file);await wait(4570);
  for(const unlock of [false,true]){
    await js('Ice.game.ever='+unlock+';Ice.ui.titleUpdate();true')
    for(const [w,h] of [[1366,768],[844,390],[667,375],[568,320],[533,350],[514,354],[480,340],[320,568],[348,557],[360,640],[390,844],[401,850],[414,896],[768,1024],[1536,864]]){
      await size(w,h);await wait(249)
      const r=await js('('+function(){
        const list=[...document.querySelectorAll('#home .tools > *,#home nav>*,#home h1,#home .crest,#home .eng')].map(e=>{
          let {top:t,bottom:b,left:l,right:r,width:w,height:h}=e.getBoundingClientRect();
          return [e.id||e.className||e.tagName,l,t,r,b,w,h, (e.closest('.tools')||e.closest('nav'))&&w>0?e.contains(document.elementFromPoint(l+w/2,t+h/2)):true]
        }).filter(a=>a[5]>0&&a[6]>0);
        const bad=[];
        for(let [name,l,t,r,b,w,h,focus] of list){
          if(l<0||t<0||r>innerWidth+1||b>innerHeight+1||!focus)bad.push([name,Math.round(l),Math.round(t),focus]);
          for(let [name2,l2,t2,r2,b2] of list)if(name<name2&&l<r2&&r>l2&&t<b2&&b>t2)bad.push([name,name2])
        }
        return {bad,players:list.map(a=>a[0]),error:Ice.renderer.getContext().getError()};
      }+')()');
      results.push({slug,unlock,w,h,...r});
      if(r.bad.length||r.error)console.log(w,h,slug,unlock,r.bad,r.error);
      if((unlock&&[1366,390,568,348,401,320].includes(w))||(!unlock&&[1366,390,844].includes(w)))await shot('web-'+slug+'-'+w+'-'+Number(unlock)+'.jpg')
    }
  }
}
console.log('cases',results.length);
await writeFile('qa/site-layout.json',JSON.stringify(results,null,1));
await size(1440,810);await nav('冰原回响.html')
