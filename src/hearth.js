'use strict';
(()=>{
const I=Ice,{T,Solid,v,rgb,rng,TAU,PI,sin,cos,max,min,abs,mix,sm,mesh,std,flat,materialShader}=I;
const stone=0,ash=1,grain=2,cut=3,cord=4;
const soot=rgb(0x251e20),coal=rgb(0x393032),dust=rgb(0x786f6a),bark=rgb(0x57301f);
const oak=rgb(0x8f5531),raw=rgb(0xd0975c),sinew=rgb(0xa2693e),buff=rgb(0xd5a572);
const stoneColors=[0x615552,0x544949,0x80756c,0x827972,0x706860,0x55525a].map(rgb);
const up=v(0,1,0),east=v(1,0,0),polar=a=>v(sin(a),0,cos(a));
const paint=materialShader(std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:.94}),'hearth-bed',
 s=>'attribute vec4 sampleAt; varying vec4 surfaceAt; varying vec3 wp, axisN;\n'+s.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    wp=(modelMatrix*vec4(transformed,1.)).xyz;surfaceAt=sampleAt;axisN=normal;`),
 s=>I.defs+`varying vec4 surfaceAt; varying vec3 wp,axisN;
   vec4 flint(vec3 p,vec3 n){
    return texture2D(detail,p.zy)*n.x+texture2D(detail,p.xz)*n.y+texture2D(detail,p.xy)*n.z;
   }\n`+s.replace('#include <color_fragment>',`
    #include <color_fragment>
    clipForView(wp);
    float kind=surfaceAt.z;
    vec2 p=surfaceAt.xy;
    vec3 facet=abs(axisN);
    facet*=facet;
    facet/=max(.0001,facet.x+facet.y+facet.z);
    vec4 a=flint(wp*.46,facet);
    vec4 b=flint(wp*1.76+(a.rgb-.5)*.061,facet);
    float streak=smoothstep(.59,.78,b.r+.33*(a.g-.49));
    if(kind<1.5){
      float veins=abs(a.g-.41+.23*(b.g-.5));
      float varnish=1.-smoothstep(.006,.036,veins);
      float crust=.49+1.04*a.r+.81*(b.b-.49)+.69*(b.g-.48);
      diffuseColor.rgb*=max(.27,crust+streak*.16+varnish*.34);
      if(kind>.5)diffuseColor.rgb+=vec3(.072,.069,.065)*streak;
      else {
       float frost=smoothstep(.651,.794,surfaceAt.w+.122*(a.r-.48)+.13*(b.b-.5));
       frost*=smoothstep(.34,.86,axisN.y+.46*(b.g-.5)+.42*(a.b-.5));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.65,.81)*(.79+.23*b.g),frost*.65);
      }
    }else if(kind<2.5){
      vec4 wood=texture2D(detail,p*vec2(1.49,.22)+.017*a.rg);
      float crack=smoothstep(.58,.79,wood.g+.17*(b.g-.5));
      float split=smoothstep(.61,.81,wood.b+.26*wood.r);
      float charred=surfaceAt.w;
      float sliver=texture2D(detail,p*vec2(4.8,.42)+a.gb*.028).g;
      diffuseColor.rgb*=max(.21,.34+1.32*wood.r+.86*(b.g-.5)-.52*crack);
      diffuseColor.rgb*=.59+.83*sliver-split*.26;
      float grey=smoothstep(.47,.74,a.g+.38*(b.g-.45)-.22*crack);
      diffuseColor.rgb+=vec3(.131,.111,.098)*charred*grey*(.31+.71*split);
      diffuseColor.rgb*=1.-.67*charred*smoothstep(.53,.68,wood.g+sliver*.13-.066);
    }else if(kind<3.5){
      float rings=length(p*vec2(1.,.91))+.151*a.g+.112*b.g;
      float split=abs(sin(atan(p.y,p.x)*2.+3.6*surfaceAt.w+.42*a.g+.16*(b.b-.5)));
      float splitEdge=smoothstep(.42,.81,rings)*(1.-smoothstep(.024,.092,split));
      diffuseColor.rgb*=(.49+.68*b.g+.126*cos(rings*29.))*(1.-.57*smoothstep(.69,1.01,rings));
      diffuseColor.rgb*=1.-.87*splitEdge;
    }else{
      float twist=.103*sin(p.y*721.+p.x*104.);
      diffuseColor.rgb*=.71+.51*b.r+.21*(a.r-.28)+twist;
    }`)
 .replace('#include <normal_fragment_maps>',`
    float rough=kind<1.5?.224:.134;
    vec3 delta=(b.rgb-.5)*rough;
    normal=normalize(normal+mat3(viewMatrix)*delta);
    #include <normal_fragment_maps>`)
 .replace('#include <opaque_fragment>',`outgoingLight=air(outgoingLight,wp);
    #include <opaque_fragment>`).replace('#include <fog_fragment>',''));
// The hot fragments are the only switchable layer. There is no light or
// sprite here. Lighting and moving sparks belong to the existing fire FX.
const hot=materialShader(flat(0xffffff,{vertexColors:true,side:T.DoubleSide}),'hearth-cinders',
 s=>'varying vec3 wp;\n'+s.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    wp=(modelMatrix*vec4(transformed,1.)).xyz;`),
 s=>I.defs+'varying vec3 wp;\n'+s.replace('#include <color_fragment>',`
    clipForView(wp);
    #include <color_fragment>
    float glow=.83+.153*sin(clock*3.8+wp.x*61.+wp.z*29.)+.12*sin(clock*5.11-wp.z*52.);
    diffuseColor.rgb*=vec3(glow,glow*glow,.71*glow);`)
 .replace('#include <opaque_fragment>',`outgoingLight=air(outgoingLight,wp);
    #include <opaque_fragment>`).replace('#include <fog_fragment>',''));
class Batch extends Solid{
 constructor(){super();this.samples=[]}
 add(p,c,k=1,kind=stone,u=0,w=0,h=0){
  this.samples.push(u,w,kind,h);
  return this.pt(p.x,p.y,p.z,c,k)
 }
 geo(){
  let g=super.geo();
  if(this.samples.length===4*this.n)g.setAttribute('sampleAt',new T.Float32BufferAttribute(this.samples,4));
  return g
 }
}
// Two closed triangulations, shared by the river stones, shale and charcoal.
function shape(detail){
 const raw=new T.IcosahedronGeometry(1,detail),p=raw.attributes.position,keys=new Map(),faces=[],points=[];
 for(let i=0;i<p.count;i++){
  const q=v().fromBufferAttribute(p,i),id=q.toArray().join(',');
  if(!keys.has(id)){keys.set(id,points.length);points.push(q)}
  faces.push(keys.get(id))
 }
 raw.dispose();return {points,faces}
}
const pebble=shape(0),rock=shape(1);
I.createHearth=(item,large,seed=0)=>{
 const earth=new Batch(),wood=new Batch(),embers=new Batch();
 const rand=rng(39561+seed*7903),pick=(lo,hi)=>mix(lo,hi,rand());
 const terrain=p=>I.floorY(item.x+p.x,item.d-p.z)-item.y;
 const floor=(p,h=0)=>{p.y=terrain(p)+h;return p};
 const color=()=>stoneColors[Math.floor(rand()*stoneColors.length)];
 function chunk(b,p,a,rx,ry,rz,c,kind=stone,full=false){
  const {points,faces}=full?rock:pebble;
  const i=b.n,fore=polar(a),side=polar(a+PI*.5),yaw=pick(-PI,PI),lean=pick(-.22,.22),slope=pick(-.26,.26);
  const chisel=pick(.58,.87),cap=pick(.52,.87);
  for(let q of points){
   const h=pick(.88,1.16),x=h*(q.x*cos(yaw)+q.z*sin(yaw)),z=h*(q.z*cos(yaw)-q.x*sin(yaw));
   const y=min(cap+.16*q.y,min(h*q.y,chisel+.31*x+.19*z))+.18*lean*x;
   const at=p.clone().addScaledVector(side,rx*(x+.16*y)).addScaledVector(fore,rz*(z+slope*y));
   at.y+=ry*(y+lean*x+slope*z);
   if(full)at.y+=.37*(terrain(at)-terrain(p));
   const light=(.74+.24*q.y)*pick(.83,1.21)*(full?(.67+.33*sm(-.92,.39,z))*(.53+.47*sm(-.01,.067,at.y-terrain(at))):1);
   b.add(at,c,light,kind,0,0,Math.hypot(at.x,at.z))
  }
  for(let k of faces)b.i.push(i+k)
 }
 // Half-buried, hand-selected stones. Larger stones get proportionally
 // more space in the ring. The heights come from the local slope.
 const n=10+Math.floor(4*rand()),weights=Array.from({length:n},()=>pick(.69,1.37));
 const total=weights.reduce((a,b)=>a+b,0);
 let start=TAU*rand();
 for(let j=0;j<n;j++){
  const w=TAU*weights[j]/total,a=start+w*.5;
  start+=w;
  const r=pick(.559,.633),p=floor(polar(a).multiplyScalar(r),pick(.009,.043));
  const rx=pick(.49,.581)*w*r,ry=pick(.119,.249),rz=pick(.126,.197);
  chunk(earth,p,a+pick(-.25,.25),rx,ry,rz,color(),stone,true);
  if(j%2===0||rand()<.44){
   const q=floor(polar(start).multiplyScalar(pick(.598,.74)),.009);
   chunk(earth,q,a,pick(.039,.109),pick(.047,.093),pick(.043,.096),color())
  }
 }
 for(let i=0;i<48;i++){
  const a=TAU*rand(),p=floor(polar(a).multiplyScalar(pick(.647,.839)),-.002);
  const w=pick(.01,.051);
  chunk(earth,p,a,w,w*pick(.49,.92),w*pick(.55,1.34),color())
 }
 // The bed slopes with the snow. A slightly raised centre supports the
 // charred pieces. All outer edges disappear under stone or snow.
 const bed=p=>.057+.029*(1-sm(0,.45,p.length()))-.08*sm(.435,.606,p.length());
 const count=35;
 const center=earth.add(v(0,.086,0),coal,.84,ash);
 for(let j=0;j<4;j++)for(let k=0;k<count;k++){
  const a=TAU*k/count,r=[.162,.348,.48,.652][j]*pick(.944,1.073);
  const p=polar(a).multiplyScalar(r),h=j===3?-.073:bed(p)+pick(-.008,.013);
  const m=earth.add(floor(p,h),j===2?soot:dust,pick(.32,.96),ash),l=m+(k===count-1?1-count:1);
  if(j===0)earth.tri(center,m,l);else earth.quad(m-count,m,l,l-count)
 }
 const fireColor=new T.Color(1.45,.039,.003),heart=new T.Color(3.37,.43,.021);
 for(let j=0;j<86;j++){
  const a=rand()*TAU,p=polar(a).multiplyScalar(Math.sqrt(rand())*.471),h=pick(.018,.061);
  const w=pick(.018,.062),l=pick(.026,.091);
  floor(p,bed(p)+.18*h);
   chunk(earth,p,a,w,h,l,rand()<.16?dust:coal,ash);
  if(j%2===0||rand()<.39){
   const q=p.clone().add(v(.22*w,.32*h,.11*l));
   chunk(embers,q,a,.73*w,.598*h,.69*l,fireColor.clone().lerp(heart,rand()**2.3))
  }
 }
 // Cross sections follow the changing tangent. A separate end face keeps
 // the broken wood grain distinct from the bark along the sides.
 function branch(path,r0,r1,c0,c1,n=8,kind=grain,burn=0){
  let ex=v(),ey=v(),axis=v(),start=wood.n,last=null,dist=0;
  const ridges=Array.from({length:n},()=>kind===cord?1:pick(.86,1.13));
  const phase=rand()*4,split=burn>.37?pick(.42,.79):1.3;
  for(let j=0;j<path.length;j++){
   const t=j/(path.length-1),p=path[j],next=path[min(j+1,path.length-1)];
   if(last)dist+=p.distanceTo(last);
   axis.subVectors(next,last||p).normalize();
   if(j===0)ex.crossVectors(axis,abs(axis.y)>.88?east:up).normalize();
   else ex.addScaledVector(axis,-ex.dot(axis)).normalize();
   ey.crossVectors(axis,ex);
   const r=mix(r0,r1,t),c=c0.clone().lerp(c1,t),base=wood.n;
   for(let i=0;i<n;i++){
    const a=TAU*i/n,rad=r*ridges[i]*min(1,split/max(.03,cos(a+phase)));
    const q=p.clone().addScaledVector(ex,rad*cos(a)).addScaledVector(ey,rad*sin(a));
    if(kind!==cord&&(j===0||j===path.length-1)){
     const cutAngle=.24*cos(a+phase)+pick(-.24,.24);
     q.addScaledVector(axis,cutAngle*r*(burn?.99:1.42))
    }
    const k=wood.add(q,c,.83+.23*cos(3*a+phase),kind,phase+TAU*r0*i/n,dist,burn);
    const l=base+(i+1)%n;
    if(j)wood.quad(k-n,l-n,l,k)
   }
   last=p
  }
  if(kind===cord)return;
  for(let end=0;end<2;end++){
   const point=path[end?path.length-1:0],offset=end?start+n*(path.length-1):start;
   const heartColor=(burn?raw:buff).clone().lerp(soot,min(.965,burn*pick(.68,1.21)));
   const root=wood.add(point,heartColor,.96,cut,.048,-.056,phase);
   for(let i=0;i<n;i++){
    const a=TAU*i/n,q=v().fromArray(wood.p,(offset+i)*3);
    const k=wood.add(q,heartColor,pick(.58,1.03),cut,cos(a),sin(a),phase);
    const l=root+1+(i+1)%n;
    if(end)wood.tri(root,k,l);else wood.tri(root,l,k)
   }
  }
 }
 // Large split billets support a loose second course. Thin, dry twigs
 // bridge the charred gap in the middle of the fire.
 const skew=pick(-1.48,1.48);
 function billet(a,shift,h0,h1,r,length,black){
  const dir=polar(a),side=polar(a+PI*.5);
  const point=(t,h)=>floor(dir.clone().multiplyScalar(t*length).addScaledVector(side,shift),h);
  const a0=point(-1,h0),a1=point(1,h1);
  const path=[a0,a0.clone().lerp(a1,.34).addScaledVector(side,r*.142),a0.clone().lerp(a1,.71).add(v(0,r*.15,0)),a1];
  const tint=bark.clone().lerp(soot,black);
  const first=wood.n,around=r<.038?6:10;
  branch(path,r,r*pick(.69,.98),tint,tint.clone().lerp(dust,rand()*.24),around,grain,black);
  if(r<.036)return;
  // Small upturned splits expose hot edges on the charred side.
  for(let k=0;k<18;k++){
   const s=Math.floor(rand()*3),index=first+around*s+Math.floor(rand()*around);
   const p=v().fromArray(wood.p,index*3),q=v().fromArray(wood.p,(index+around)*3);
   const t=pick(.04,.74);
   const x=p.clone().lerp(q,t),y=p.clone().lerp(q,min(.97,t+pick(.12,.61)));
   embers.rod(x,y,pick(.002,.007),.001,fireColor,k%4===1?heart:fireColor,4)
  }
 }
 billet(skew,-.161,.118,.112,.086,.391,.76);
 billet(skew+.144,.134,.115,.121,.081,.357,.91);
 billet(skew+.38,.004,.106,.123,.059,.36,.95);
 billet(skew+1.24,-.107,.194,.23,.075,.375,.58);
 billet(skew+1.79,.11,.231,.177,.077,.327,.86);
 for(let j=0;j<8;j++){
  const a=skew+pick(-.96,.94),h=pick(.125,.184);
  billet(a,pick(-.188,.178),h,h+pick(-.03,.09),pick(.009,.024),pick(.186,.356),.16)
 }
 billet(skew-.35,.075,.16,.341,.037,.364,.39);
 // The spit rests in real forked branches, lashed outside the cooking area.
 if(large){
  const beam=t=>v(mix(-1.19,1.18,t),1.29+.028*sin(t*TAU+.27),.019*sin(t*PI));
  branch(Array.from({length:11},(_,i)=>beam(i/10)),.058,.044,bark,oak,10);
  for(const sign of [-1,1]){
   const x=sign*.802,foot=floor(v(x,0,pick(-.038,.065)),-.216);
   const seat=beam((x+1.19)/2.37),joint=seat.clone().add(v(0,-.167,0));
   const head=seat.clone().add(v(.065*sign,pick(.244,.322),.131));
   const fork=seat.clone().add(v(-.184*sign,pick(.15,.297),-.199));
   branch([foot,foot.clone().lerp(joint,.3).add(v(.024,.012,.04)),
    foot.clone().lerp(joint,.74).add(v(-.034,0,.01)),joint,seat.clone().add(v(.029*sign,.0,.088)),head],.073,.041,bark,oak,10);
   branch([joint,seat.clone().add(v(-.072*sign,0,-.083)),fork],.051,.028,bark,raw,8);
   branch([head.clone().lerp(joint,.36),head.clone().add(v(.091*sign,-.041,.005))],.022,.008,oak,raw,6);
   // Turn the ties through the crotch. The second winding captures the
   // first against the grain and keeps the crossbar seated on both forks.
   for(let turn of [-1,1]){
    const wrap=[];
    for(let i=0;i<=42;i++){
     const u=i/42,a=u*TAU*2.82-.96,drift=(u-.5)*.066;
     wrap.push(seat.clone().add(v(
       (.088*cos(a)+drift-.014)*sign,
       turn*(.083*cos(a)-drift*.71)-.023,
       (.136+.009*turn)*sin(a)+.01*cos(a))))
    }
    branch(wrap,.0105,.011,turn>0?sinew:oak,turn>0?buff:sinew,5,cord)
   }
   const band=[];
   for(let i=0;i<=37;i++){
    const t=i/37;
    band.push(joint.clone().addScaledVector(polar(t*TAU*3.11),.054).add(v(0,.057*t-.064,0)))
   }
   branch(band,.012,.011,oak,sinew,5,cord);
   const tip=band[band.length-1],tail=[tip];
   for(let j=1;j<=7;j++){
    const t=j/7;
    tail.push(tip.clone().add(v(.074*sign*sin(PI*.65*t),-.18*t,.077*sm(0,.43,t)+.018*sin(t*7))))
   }
   branch(tail,.012,.007,sinew,oak,5,cord);
   // Worn sling outside the flame. The tied ends and short bone peg
   // belong to the spit and stay out of the player's sightline.
   if(sign===(seed===2?1:-1)){
    const knot=beam(sign>0?.738:.255),loop=[];
    for(let j=0;j<=40;j++){
     const t=j/40,a=t*TAU*2.33;
     loop.push(knot.clone().add(v(.058*(t-.5),.057*cos(a),.063*sin(a))))
    }
    branch(loop,.013,.012,oak,sinew,5,cord);
    const sling=[];
    for(let j=0;j<=18;j++){
     const a=j/18*PI;
     sling.push(knot.clone().add(v(.046*cos(a),-.025-.218*sin(a),.018+.029*cos(a)+.027*sin(a*3))))
    }
    branch(sling,.009,.008,sinew,buff,5,cord);
    const p=sling[9];
    branch([p.clone().add(v(-.088,-.009,.008)),p,p.clone().add(v(.075,.016,-.012))],.015,.009,oak,raw,7)
   }
  }
 }
 for(const [kind,b,mat] of [['stone',earth,paint],['timber',wood,paint],['coals',embers,hot]]){
  const g=b.geo(),m=mesh(g,mat,item.root,b!==embers);
  m.name=g.name='hearth-'+kind;
  if(b===embers){m.receiveShadow=false;m.visible=!!item.lit;item.coals=m}
 }
};
})();
