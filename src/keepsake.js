'use strict';
// The last page keeps the live tableau. Shift the optical centre, never
// move the lens through the herd. The export uses the same GL camera and
// lighting at a fixed print size, independent of the device viewport.
(()=>{
const I=Ice,{game:g,renderer:R,camera:C,sm,mix,clamp,min,max,round}=I;
const W=2560,H=1440;
let accumulator=0,printing=false,beginning=0;
let lastScene='',resting=null,postcard=null;
const {sin,cos,abs,PI,hypot,tan,atan2}=Math;
const up=I.v(0,1,0),goal=I.v(),radial=I.v(),q=I.v();
const modal=document.getElementById('modal');
function exposePage(){
 // Fade the ink in after the characters have cleared the text column.
 modal.style.setProperty('--codaShade',sm(.16,1.1,beginning).toFixed(3));
 modal.style.setProperty('--codaInk',sm(.68,1.28,beginning).toFixed(3))
}
function begin(){
 beginning=g.codaT>0||matchMedia('(prefers-reduced-motion: reduce)').matches?1.86:0;
 exposePage();
 accumulator=0;lastScene='';resting=postcard=null
}
// The photograph can be earned from either bank. Estimate the occupied
// area (including soles, torch and calf's arched back) in each possible
// composition, then settle on a single lens for the whole end scene.
function compose(w,h,portrait){
 const m=g.matriarch,b=g.cub,a=g.familyYaw??.623;
 const mx=m.x,mz=-m.d,my=I.floorY(m.x,m.d),by=I.floorY(b.x,b.d),hy=I.floorY(g.x,g.d);
 const points=[];
 const point=(x,z,y,r=0)=>points.push([x,z,y,r]);
 const beast=(distance,dy,r)=>point(mx+distance*sin(a),mz+distance*cos(a),my+dy,r);
 point(g.x,-g.d,hy,.29);point(g.x,-g.d,hy+1.66,.444);
 point(g.x+.52*sin(g.facing)-.49*cos(g.facing),-g.d+.52*cos(g.facing)+.49*sin(g.facing),hy+2.15,.253);
 beast(-1.68,2.04,.951);beast(1.1,2.41,.968);
 beast(-.36,4.21,.195);beast(-1,0,.29);beast(1.1,0,.251);
 point(b.x,b.d*-1,by,.315);point(b.x,b.d*-1,by+1.16,.826);
 point(b.x+.76*sin(a),-b.d+.76*cos(a),by+.73,.457);
 // Allow for two strips of cloth blowing behind the hunter. Include
 // the frayed ends, not only the torso, when fitting the image.
 const cf=cos(g.facing),sf=sin(g.facing);
 for(let [x,z,r] of [[1.29,-1.36,.171],[.664,-1.21,.149]])
   point(g.x+x*cf+z*sf,-g.d-x*sf+z*cf,hy+1.44,r);
 const aspect=w/h,sw=printing?.361:(document.getElementById('sheet').getBoundingClientRect().right/w);
 const lo=portrait?.041:max(.385,sw+.019),hi=portrait?.959:.959;
 const ceiling=portrait?.036:.173;
 const limit=portrait?clamp(document.querySelector('.lastChapter').getBoundingClientRect().top/h-.042,.296,.552):(printing?.856:.911);
 const fill=portrait?.929:.946;
 goal.copy(C.position).addScaledVector(C.getWorldDirection(q),I.family.focus);
 radial.subVectors(C.position,goal);
 const base=atan2(radial.x,radial.z),distance=hypot(radial.x,radial.z);
 const lens=2*tan(C.fov*PI/360);
 let cost=Infinity,match;
 const bounds=[];
 for(let add of [0,1.47,3.46,5.43])for(let j=-20;j<=20;j++){
   const r=.037*j,radius=distance+add;
   const s=sin(base+r),c=cos(base+r);
   const x=goal.x+radius*s,z=goal.z+radius*c;
   const y=max(I.floorY(x,-z)+.63,C.position.y+(portrait?.19:.439));
   const rise=y-goal.y,len=hypot(radius,rise);
   const ca=radius/len,sa=rise/len;
   let l=1e3,u=-1e3,t=1e3,d=-1e3;
   for(let i=0;i<points.length;i++){
     const [px,pz,py,rr]=points[i],dx=px-x,dz=pz-z,dy=py-y;
     const along=-dx*s-dz*c;
     const depth=max(.1,ca*along-sa*dy);
     const sx=(dx*c-dz*s)/(depth*aspect),sy=-(sa*along+ca*dy)/depth;
     const a=rr/max(.19,depth-rr*.19),rx=a/aspect;
     l=min(l,sx-rx);u=max(u,sx+rx);
     t=min(t,sy-(i===0?.023:a));d=max(d,sy+min(a,i===0||i===8||i===6||i===7?.014:.085));
     bounds[i]=[sx,sy,rx,depth]
   }
   let needed=max((u-l)/(hi-lo),(d-t)/(limit-ceiling));
   const angle=clamp(needed/fill,lens*(portrait?.706:.835),lens*(portrait?1.74:1.75));
   const cx=(lo+hi)*.5-(l+u)*.5/angle;
   const cy=limit-d/angle;
   let penalty=abs(r)*.91+4.42*r*r+max(0,y-C.position.y-.51)*1.39+add*.476;
   penalty+=5.21*abs(Math.log(angle/lens))+5.7*max(0,angle-lens*1.25)+242*max(0,needed/angle-1);
   const dx=(a,b)=>abs(bounds[a][0]-bounds[b][0]);
   const cover=(a,b)=>max(0,bounds[a][2]+bounds[b][2]-dx(a,b))*aspect;
   penalty+=81*cover(1,4)+44*cover(1,3)+121*cover(1,9)+48*cover(2,4)+65*cover(2,9);
   penalty+=16*max(0,.264-dx(4,9)*aspect);
   penalty+=13*cover(1,5)+71*cover(1,10)+21*cover(2,3);
   penalty+=31*max(0,.876-(u-l)/((hi-lo)*angle))**2;
   // No part of the torch or scarf should cross the tender point at
   // the forehead. Score the projected cloth span, not just its tip.
   const near=Math.min(bounds[1][0],bounds[11][0],bounds[12][0])-.14/(bounds[1][3]*aspect);
   const far=Math.max(bounds[1][0],bounds[11][0],bounds[12][0])+.14/(bounds[1][3]*aspect);
   const cmin=min(bounds[4][0],bounds[9][0]),cmax=max(bounds[4][0],bounds[9][0]);
   const cross=max(0,min(far,cmax+.068/aspect)-max(near,cmin-.068/aspect));
   penalty+=cross*aspect*(bounds[1][3]<bounds[9][3]?162:63);
   penalty+=17*sm(.456,.219,dx(3,9)*aspect);
   // A broadside or a slight three-quarter front view leaves daylight
   // between the ivory and the little forehead, particularly in print.
   const brow=((x-mx)*sin(a)+(z-mz)*cos(a))/hypot(x-mx,z-mz);
   penalty+=36*max(0,.166-brow)**2+19*max(0,brow-.56)**2;
   const edge=Math.sign(bounds[4][0]-bounds[3][0]);
   const uHero=(bounds[1][0]-bounds[4][0])*edge*aspect;
   const outHero=uHero>0?(uHero-dx(4,9)*aspect):(-uHero-dx(4,3)*aspect);
   penalty+=21*max(0,.145-outHero);
   penalty+=6.4*sm(.16,.015,outHero);
   // Keep the viewer close enough to distinguish both animals, even
   // if perspective foreshortens a shot from the other side of the pass.
   penalty+=44*max(0,.126-(dx(4,9)+bounds[9][2])/angle);
   
   // Maintain a conservative ground clearance along the short orbit.
   for(let n=1;n<=4;n++){
     const off=base+r*n*.2,arm=distance+add*n*.2;
     const bed=I.floorY(goal.x+arm*sin(off),-goal.z-arm*cos(off));
     penalty+=56*max(0,bed+.48-mix(C.position.y,y,n*.2))
   }
   if(penalty<cost){
     cost=penalty;match={r,add,y,x:.5-cx,offset:.5-cy,fov:Math.atan(angle*.5)*360/PI,need:needed/angle,overlap:cross*aspect}
   }
 }
 return match
}
function layout(){
 const w=printing?W:innerWidth,h=printing?H:innerHeight;
 if(abs(C.aspect-w/h)>.001){C.aspect=w/h;I.family.camera(g.ending)}
 const k=printing?1:sm(.015,1.16,beginning);
 const name=w+'x'+h+'@'+C.aspect.toFixed(3);
 if(name!==lastScene&&!printing){resting=null;lastScene=name}
 const a=printing?(postcard??=compose(w,h,false)):(resting??=compose(w,h,w/h<1.05));
 goal.copy(C.position).addScaledVector(C.getWorldDirection(q),I.family.focus);
 radial.subVectors(C.position,goal).applyAxisAngle(up,a.r*k);
 const dolly=1+a.add*k/hypot(radial.x,radial.z);radial.x*=dolly;radial.z*=dolly;
 C.position.copy(goal).add(radial);C.position.y=mix(C.position.y,a.y,k);
 C.position.y=max(C.position.y,I.floorY(C.position.x,-C.position.z)+.43);
 C.lookAt(goal);
 C.setViewOffset(w,h,k*a.x*w,k*a.offset*h,w,h);
 C.fov=mix(C.fov,a.fov,k);C.updateProjectionMatrix()
}
function animate(dt,force){
 accumulator+=dt;
 if(!force&&accumulator<1/31.12)return;
 const a=accumulator;accumulator=0;
 const recent=beginning<1.3;beginning+=a;
 if(recent)exposePage();
 g.t+=a;g.codaT=(g.codaT||0)+a;
 I.family.wander(a);
 I.render(a)
}
function print(){
 const el=document.createElement('canvas');el.width=W;el.height=H;
 const ctx=el.getContext('2d',{alpha:false}),logo=document.querySelector('#home h1 img');
 printing=true;
 try{
   R.setDrawingBufferSize(W,H,1);C.aspect=W/H;
   I.render(0);ctx.drawImage(R.domElement,0,0);
 }finally{
   printing=false;I.resize();I.render(0)
 }
 const gold='#ffce87',paper='#fef9eb';
 const strip=ctx.createLinearGradient(0,0,1522,0);
 strip.addColorStop(0,'#041428ee');strip.addColorStop(.36,'#061a2ebc');
 strip.addColorStop(.68,'#071a325e');strip.addColorStop(1,'#05112700');
 ctx.fillStyle=strip;ctx.fillRect(0,0,1522,H);
 const ground=ctx.createLinearGradient(0,H*.784,0,H);
 ground.addColorStop(0,'#020a2000');ground.addColorStop(.78,'#060e21ac');ground.addColorStop(1,'#050f24e5');
 ctx.fillStyle=ground;ctx.fillRect(0,0,W,H);
 const text=(str,x,y,font,space=0,tint=paper,side='left')=>{
   ctx.fillStyle=tint;ctx.textAlign=side;ctx.letterSpacing=space+'px';ctx.font=font;
   ctx.fillText(str,x,y)
 };
 const line=(x,y,a,b,color=gold,lw=2)=>{
   ctx.lineWidth=lw;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
 };
 const diamond=(x,y,r,filled=true)=>{
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI*.25);
   if(filled){ctx.fillStyle=gold;ctx.fillRect(-r,-r,r*2,r*2)}
   else{ctx.strokeStyle='#f4d5aaad';ctx.lineWidth=2.45;ctx.strokeRect(-r,-r,r*2,r*2)}
   ctx.restore()
 };
 const song='"Songti SC", "STSong", "SimSun", serif';
 const mask='#f6cf9073';
 ctx.lineCap='round';ctx.lineJoin='round';
 line(140,126,1194,126,mask,1.6);diamond(1224,126,6);
 diamond(1336,126,6);line(1366,126,2420,126,mask,1.6);
 for(let j=-1;j<=1;j++)line(1280+j*9,95+Math.abs(j)*13,1280+j*9,157-Math.abs(j)*13,gold,2);
 for(let j=-1;j<=1;j+=2){line(1280+j*24,126,1280,111);line(1280+j*24,126,1280,141)}
 if(logo?.naturalWidth)ctx.drawImage(logo,110,333,914,914/3);
 text('ECHOES OF ICE',574,708,'600 32px Georgia, serif',14,gold,'center');
 text('这一次，山谷里响起了两声回答。',574,827,'600 42px '+song,5,paper,'center');
 const total=Math.floor(g.playTime),minutes=Math.floor(total/60),seconds=String(total%60).padStart(2,'0');
 const values=[[276,minutes+'′'+seconds+'″','旅程用时'],[577,round(g.walkDist)+' m','步行距离']];
 for(const [x,value,name] of values){
   text(value,x,1048,'italic 58px Georgia, serif',1.6,paper,'center');
   text(name,x,1118,'600 28px '+song,6.4,gold,'center')
 }
 for(let j=0;j<6;j++)diamond(872+(j-2.5)*37.7,1026,9.3,g.found.includes(j));
 text(g.found.length===6?'遗物 · 全集齐':'遗物 · '+g.found.length+' / 6',872,1118,'600 28px '+song,4.6,gold,'center');
 for(let x of [426,720])line(x,995,x,1122,mask,1.5);
 text('冰原纪行   /   极光谷地',144,1317,'600 29px '+song,6.33,paper);
 text('THE  HERD  RETURNS',2417,1317,'600 24px Georgia, serif',8.73,gold,'right');
 line(674,1304,1923,1304,mask,1.5);
 return el
}
function save(btn){
 if(printing||btn.disabled)return;
 const thumb=btn.innerHTML;
 const end=str=>{
  if(!btn.isConnected)return;
  btn.textContent=str;
  setTimeout(()=>{btn.innerHTML=thumb;btn.disabled=false},2480)
 };
 btn.disabled=true;btn.textContent='正在冲印…';
 try{
    const el=print();
    el.toBlob(blob=>{
     el.width=el.height=1;
     if(!blob)return end('请重试');
     const link=document.createElement('a'),url=URL.createObjectURL(blob);
     link.href=url;link.download='冰原回响-团聚-'+round(g.walkDist)+'米.png';link.click();
     setTimeout(()=>URL.revokeObjectURL(url),30000);
     end('已生成纪念照')
    },'image/png')
 }catch(err){console.warn('keepsake',err);end('请重试')}
}
I.keepsake={layout,begin,animate,save,get lens(){return resting}};
})();
