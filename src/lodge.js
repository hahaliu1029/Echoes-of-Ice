'use strict';
(()=>{
const I=Ice,{T,Solid,rgb,v,rng,floorY,sin,cos,TAU,PI,sm,mix,noise,abs,min,max,mesh,std,materialShader}=I;
const bark=rgb(0x553229),cambium=rgb(0xaf794c),lash=rgb(0xae7649),oxhide=rgb(0x603325);
const ivory=rgb(0xf2cd8d),red=rgb(0x923821),shade=rgb(0x514048),snow=rgb(0xe3edfc);
const welting=rgb(0xa6643d),oak=rgb(0x8c5835),pelt=rgb(0xdeaf7a);
const radial=a=>v(sin(a),0,cos(a));

// A single opaque, double-sided skin. Each piece has its own metric UVs for
// the turned seam and sinew stitches. The two tents at the last hearth carry
// a faint amber glow through the thin parts of their hides after dark.
function finish(hide){
 const mat=std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:hide?.93:.86});
 const axis=hide?'varying vec4 seam;varying vec2 warmth;':'';
 return materialShader(mat,'lodge-'+(hide?'pelts':'poles'),
 s=>axis+'varying vec3 wp;\n'+(hide?'attribute vec4 panel;\n':'')+s.replace('#include <begin_vertex>',`#include <begin_vertex>
    wp=(modelMatrix*vec4(transformed,1.)).xyz;
    ${hide?'seam=vec4(uv,panel.xy);warmth=panel.zw;':''}`),
 s=>I.defs+axis+'varying vec3 wp;\n'+s.replace('#include <color_fragment>',`
    clipForView(wp);
    #include <color_fragment>
    vec2 uvw=vec2(wp.x+.49*wp.z,wp.y-.36*wp.z);
    vec4 nap=texture2D(detail,uvw*.43);
    vec4 mottle=texture2D(detail,uvw*.107+nap.rr*.019);
    ${hide?`
    vec2 q=seam.xy*seam.zw;
    vec2 edge=min(seam.xy,1.-seam.xy)*seam.zw;
    float rim=min(edge.x,edge.y);
    float px=max(.0002,fwidth(rim));
    float groove=1.-smoothstep(.003,.008+px,rim);
    float turn=1.-smoothstep(.011,.029+px,rim);
    vec2 run=mix(q.xy,q.yx,step(edge.x,edge.y));
    float thread=abs(fract((run.x+.63*run.y+.006*mottle.r)/.057)-.5);
    float stitch=(1.-smoothstep(.221,.32+px*9.,thread))*
        (1.-smoothstep(.002,.004+px,abs(rim-.017)));
    stitch*=1.-smoothstep(.004,.022,px);
    vec2 local=vec2(wp.z-.62*wp.x+.25*wp.y,wp.y+.21*wp.x-.09*wp.z);
    local+=vec2(seam.x*seam.z,.69*seam.y*seam.w)*.61;
    local+=.074*vec2(sin(local.y*9.1),sin(local.x*7.8))+.081*(mottle.rg-.5);
    vec4 hairs=texture2D(detail,local*vec2(2.38,.56)+.13*nap.rg);
    vec4 patina=texture2D(detail,.248*local+.14*nap.rg);
    float worn=.49*(mottle.r-.5)+.93*(patina.g-.5)+.41*(nap.b-.5)+.5*(hairs.g-.5);
    float wear=clamp(.25-.93*worn,.0,.9);
    diffuseColor.rgb*=max(.31,1.+worn)*mix(vec3(1.),vec3(.98,.78,.67),wear);
    float water=warmth.x+.06*(patina.r-.5)+.042*(mottle.g-.5)+.024*(nap.b-.5);
    float damp=1.-smoothstep(.075,.209,water);
    float border=1.-smoothstep(.021,.056,abs(water-.186));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.43,.33,.34),damp);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.44,.39),border*.75);
    diffuseColor.rgb*=1.-.23*turn-.36*groove;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.46,.224),stitch*.72);
    float flow=.94+.035*sin(clock*3.43+wp.z)+.019*sin(clock*7.11);
    float inner=warmth.y*flow*night*smoothstep(.008,.24,warmth.x)*(1.-smoothstep(.38,.87,warmth.x));
    totalEmissiveRadiance+=vec3(.19,.049,.009)*inner*(.09+diffuseColor.r*1.42)*(1.-.61*turn);
    if(!gl_FrontFacing)diffuseColor.rgb*=vec3(.27,.19,.16);
    `:`
    vec4 fibre=texture2D(detail,vec2(wp.x+.61*wp.z,wp.y)*vec2(2.72,.16));
    float wood=1.-smoothstep(.29,.55,vColor.b);
    diffuseColor.rgb*=1.+(.5*nap.g+.61*mottle.r+.62*fibre.g-.865)*mix(.28,1.,wood);
    `}`)
    .replace('#include <opaque_fragment>',`outgoingLight=air(outgoingLight,wp);
      #include <opaque_fragment>`).replace('#include <fog_fragment>',''))
}
const hides=finish(true),hard=finish(false);

// A patch can be cut from any part of the tent. Separate boundary vertices
// leave the small crease of the two stitched edges in the surface normals.
class Pelts extends Solid{
 constructor(){super();this.uv=[];this.panel=[]}
 piece(cols,rows,colour,width,length,make){
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,t=j/rows,[p,h,k,glow]=make(u,t);
   const n=this.pt(p.x,p.y,p.z,colour,k);
   this.uv.push(u,t);
   this.panel.push(width*(1-.83*h),length,h,glow);
   if(j<rows&&i<cols)this.quad(n,n+1,n+cols+2,n+cols+1)
  }
 }
 geo(){
  const g=super.geo();
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  g.setAttribute('panel',new T.Float32BufferAttribute(this.panel,4));
  return g
 }
}

// Sweep a continuous binding around a stay or group of poles.
function cord(b,steps,route,w,col,n=5){
 let last,across=v(),up=v(),dir=v();
 for(let i=0;i<=steps;i++){
  const p=route(i/steps),next=route(min(1,(i+1)/steps));
  dir.subVectors(next,last||p).normalize();
  if(!i)across.crossVectors(dir,abs(dir.y)>.84?v(1,0,0):v(0,1,0)).normalize();
  else across.addScaledVector(dir,-across.dot(dir)).normalize();
  up.crossVectors(dir,across);
  const a=b.n;
  for(let j=0;j<n;j++){
   const q=p.clone().addScaledVector(across,w*cos(j*TAU/n)).addScaledVector(up,w*sin(j*TAU/n));
   b.pt(q.x,q.y,q.z,col,.88+.1*cos(j*TAU/n));
   const m=a+j,l=a+(j+1)%n;
   if(i)b.quad(m-n,l-n,l,m)
  }
  last=p
 }
}

I.createLodge=(o,r,seed=0)=>{
 const rand=rng(72013+seed*333),pick=(a,b)=>mix(a,b,rand());
 const ground=p=>floorY(o.x+p.x,o.d-p.z)-o.y;
 const angles=[.87,-1.27,-.38],yaw=angles[seed],count=[10,11,10][seed];
 const top=v(pick(-.14,.14),r*[1.56,1.58,1.48][seed],pick(-.11,.1));
 const skin=new Pelts(),frame=new Solid(),trim=new Solid(),bank=new Solid();
 const roots=[],heights=[],directions=[];
 const mouth=.314,door=.495,smoke=.903;
 const colours=[[0xb77446,0xc79263,0xb68056,0xb9855c],[0xb07450,0xc9956c,0xb6855a,0xc58d5a],[0xcc9963,0xa77753,0xb77c4d,0xb7855e]][seed].map(rgb);
 const corner=i=>(i+1)%count;
 // All anchors sample the actual terrain triangles. This matters most where
 // opposite sides of a shelter differ in height by more than two metres.
 for(let i=0;i<count;i++){
  const a=yaw+(i?mouth+(TAU-2*mouth)*(i-1)/(count-1)+(i===1?0:pick(-.071,.071)):-mouth);
  const dir=radial(a),foot=dir.clone().multiplyScalar(r*pick(.92,.989));
  foot.y=ground(foot)-.166;
  roots.push(foot);directions.push(dir);
  heights.push([0,i<2?door:pick(.252,.433),pick(.63,.769),1]);
  const base=foot.clone().addScaledVector(dir,-.078);
  base.y=ground(base)-.242;
  const knot=top.clone().addScaledVector(radial(a+PI*.5),.066);
  const tip=base.clone().lerp(knot,pick(1.10,1.32));
  const c=bark.clone().lerp(cambium,rand()*.49);
  const rad=pick(.054,.073),end=pick(.027,.044),baseOfTip=tip.clone().lerp(base,.018);
  frame.rod(base,baseOfTip,rad,end,c,c.clone().lerp(cambium,.34),8);
  tip.addScaledVector(radial(a+1.77),.017);
  frame.rod(baseOfTip.clone().lerp(base,.005),tip,end*1.015,end*(i%2?.53:.87),c,cambium,7);
  if(i%3===1){
   const p=base.clone().lerp(tip,.921);
   frame.rod(p,p.clone().addScaledVector(dir,-.134).add(v(.064,.182,.047)),.023,.011,c,cambium)
  }
 }
 // u spans one pair of stays, t rises from the snow to the smoke hole.
 // The membrane hollows between its stays and bunches at the snow line.
 function sheet(i,u,t,lift=0){
  const j=corner(i),s=smoke*t,n=i+u,a=n*TAU/count;
  const p=roots[i].clone().lerp(roots[j],u);
  const dir=directions[i].clone().lerp(directions[j],u).normalize();
  const y0=ground(p);
  p.y=y0-.166;
  p.lerp(top,s);
  const edge=sin(u*PI),low=1-sm(0,.47,t);
  const ripple=.029*sin(29*a+8*t)+.021*cos(42*a-13*t)+.012*sin(64*a+12*t);
  const fold=(1.-s)*(.035*sin(17*a+5*t)+ripple*(.32+low));
  const lip=sm(.8,1,t);
  p.y+=lip*(.044*sin(a*5)+.055*cos(a*3))-.048*edge*sin(PI*t);
  p.addScaledVector(dir,lift+.039+.054*sin(t*PI)-.059*edge*sin(t*PI)+fold+.036*lip);
  if(t<.19)p.y+=(ground(p)-y0)*(1-sm(.0,.19,t));
  return p
 }
 function tuft(i,u,t,length,colour,drift=.03){
  const a=sheet(i,u,t,.025),b=sheet(i,u+.024,t,.025);
  const tip=sheet(i,u+drift,t-length,.031+rand()*.017);
  const n=trim.pt(a.x,a.y,a.z,colour,.74);
  trim.pt(b.x,b.y,b.z,colour,.91);
  trim.pt(tip.x,tip.y,tip.z,colour,1.18);
  trim.tri(n,n+2,n+1)
 }
 const line=(i,u,q)=>mix(heights[i][q],heights[corner(i)][q],u)-
   (q===0||q===3?0:sin(PI*u)*(.014+.009*sin(i+q*3)+.009*cos(u*7+i)));
 for(let i=0;i<count;i++){
  const j=corner(i),a=roots[i],b=roots[j],width=a.distanceTo(b);
  const weight=pick(.67,1.09);
  for(let row=i?0:1;row<3;row++){
   const c=colours[Math.floor(rand()*colours.length)].clone().multiplyScalar([.79,1,.86][row]);
   const h=(u,q)=>line(i,u,q);
   const length=(h(.5,row+1)-h(.5,row))*top.distanceTo(a);
   skin.piece(10,row===2?6:7,c,width,length,(u,w)=>{
    const t=mix(h(u,row),h(u,row+1),w);
    const k=(.46+.54*sm(0,.205,t))*(1.-.62*sm(.79,1,t))*(.87+.23*noise(4*i+u*3,t*7));
    return [sheet(i,u,t),t,k,weight*(.75+.24*sin(PI*u))]
   })
  }
  // The rolled-over ridge of each hide sits above a wooden support.
  cord(trim,16,t=>sheet(i,0,t,.002),.009,welting,4);
  cord(trim,9,u=>sheet(i,u,1),.022,lash,5);
  for(let row=1;row<=2;row++){
   cord(trim,10,u=>sheet(i,u,line(i,u,row),.004),.009,welting,4)
  }
 }
 // The repair hides are cut and shifted independently. On the free bottom
 // edges a few strips of winter undercoat survive scraping.
 for(let i=1;i<count;i++){
  if((i+seed)%3!==1||seed===2&&i===8)continue;
  const x=pick(.29,.63),q=pick(.215,.395),w=pick(.28,.49),h=pick(.082,.136);
  const colour=seed===1?oak:oxhide.clone().lerp(welting,pick(.37,.87));
  const edge=u=>q+.009*sin(u*6+i)+.006*sin(14*u+i);
  skin.piece(7,5,colour,w*1.42,h*4.13,(u,t)=>{
   const z=edge(u)+t*(h+.009*sin(u*6)),s=x+w*(u-.5)+.025*sin(i+t*6);
   return [sheet(i,s,z,.026+.013*(1-t)),z,.86+.27*noise(i+u*2,t*3),.21]
  });
  for(let j=0;j<35;j++){
   const u=rand();
   tuft(i,x+w*(u-.5)+.025*sin(i),edge(u),pick(.005,.024),colour,pick(-.008,.035))
  }
 }
 // Crossing poles and a tight, slightly skewed coil of rawhide.
 cord(trim,90,t=>{
  const a=t*TAU*5.25;
  return top.clone().addScaledVector(radial(a),.133+.019*cos(a*2)+.036*abs(2*t-1))
      .add(v(0,mix(-.115,.1,t)+.029*sin(a),0))
 },.024,lash);
 for(let i=0;i<2;i++){
  const p=top.clone().addScaledVector(radial(yaw),.126);
  const q=p.clone().add(v((i?1:-1)*.09,-.39-i*.21,.093));
  trim.rod(p,q,.017,.011,i?oxhide:lash)
 }
 // A second, smoke-darkened hide behind the real opening catches a little
 // reflected firelight. The split door is tied back at uneven heights.
 const inside=rgb(0x542d23),flap=rgb(seed===1?0x9f5a37:0xb87546);
 const forward=radial(yaw),across=radial(yaw+PI*.5);
 skin.piece(22,11,inside,1.79,1.98,(u,w)=>{
  const t=w*(door+.105),p=sheet(0,u*1.33-.165,t,-.408);
  // Allow the lower edges to wrap around the door posts. Higher up the
  // fabric must tuck under the narrowing front panel, clear of its seams.
  const wrap=mix(.266,.071,sm(.41,.89,w))*(1-sm(.0,.22,min(u,1-u)));
  p.addScaledVector(forward,.069*sin(u*25+6*w)+wrap);
  p.y-=.3*(1-w);
  return [p,t,.57+.18*cos(w*7),.39+.55*sin(PI*u)]
 });
 const sockets=[];
 for(let side of [-1,1]){
  const ip=side===1?1:0,lift=side===1?.51:.39;
  function curtain(f,w){
   const tie=Math.exp(-15*(w-lift)*(w-lift));
   const spread=mix(side===1?.39:.229,side===1?.632:.495,w*w);
   const u=ip-side*(spread*(1-tie*.89)*f-.055*tie);
   const t=door*w;
   const p=sheet(0,u,t,.09+.024*(1-tie)+.056*sin(f*15+1.7*w)*(1-tie*.88)*(1-w*.77));
   p.y+=.218*(1-w)*f+.063*(1-w)*sin(15*f)-.03*sin(PI*f);
   p.addScaledVector(across,side*(.02+.022*sin(w*15)*f));
   if(side===1)p.addScaledVector(forward,.049*sm(.64,1,w));
   return p
  }
  skin.piece(12,18,flap,.65,1.84,(u,w)=>[curtain(side<0?u:1-u,w),door*w,.79+.16*sin(w*PI),.36]);
  cord(trim,18,t=>curtain(1,t),.018,oxhide);
  for(let j=0;j<204;j++){
   const u=(j+.94*rand())/206,t=pick(.003,.009);
   const a=curtain(1,u),b=curtain(1,u+t);
   const c=a.clone().lerp(b,pick(.18,.84)).addScaledVector(across,-side*pick(.007,.038));
   a.addScaledVector(forward,.013);b.addScaledVector(forward,.013);
   c.addScaledVector(forward,pick(.009,.041));c.y-=pick(.013,.05);
   const fur=oxhide.clone().lerp(pelt,rand()*.33),n=trim.pt(a.x,a.y,a.z,fur,.72);
   trim.pt(b.x,b.y,b.z,fur,.82);
   trim.pt(c.x,c.y,c.z,fur,1.23);
   trim.tri(n,n+1,n+2)
  }
  const pivot=curtain(.5,lift);
  cord(trim,28,t=>pivot.clone().addScaledVector(radial(TAU*2.23*t),.071).add(v(0,.05*t-.021,0)),.017,red,5);
  const end=pivot.clone().addScaledVector(forward,.16).addScaledVector(across,-side*.094);
  end.y-=.25;
  trim.rod(pivot,end,.018,.009,red);
  trim.rod(end,end.clone().add(v(-side*.021,-.117,.009)),.026,.009,ivory,lash);
  const p=sheet(0,ip,0,.043),q=sheet(0,ip,door+.035,.125);
  p.y=ground(p)-.23;
  frame.rod(p,q,.056,.041,bark,cambium,8);
  sockets.push(q.clone().lerp(p,.058))
 }
 const left=sockets[0].clone().lerp(sockets[1],-.16).addScaledVector(forward,.047);
 const right=sockets[0].clone().lerp(sockets[1],1.21).addScaledVector(forward,.047);
 frame.rod(left,right,.039,.047,bark,cambium,8);
 // Small lee-side patches of powder on the flat upper side of the beam.
 for(let [lo,hi] of [[.016,.087],[.18,.29],[.34,.68],[.704,.796]]){
  cord(trim,7,t=>{
   const p=left.clone().lerp(right,mix(lo,hi,t));
   p.y+=.017+.023*sin(PI*t);
   return p
  },.023,snow,6)
 }
 for(let i=0;i<2;i++){
  const x=sockets[i];cord(trim,37,t=>{
   const a=3.33*TAU*t;
   return x.clone().addScaledVector(across,.066*cos(a)+.041*t-.023).addScaledVector(forward,.024+.078*sin(a)).add(v(0,.058*cos(a),0))
  },.013,lash)
 }
 // A few drilled bone pieces hang beneath the threshold beam.
 for(let j=0;j<5;j++){
  const a=left.clone().lerp(right,.18+j*.148+pick(-.03,.03));
  const b=a.clone().addScaledVector(forward,.028).add(v(.019,-pick(.08,.21),0));
  const c=b.clone().add(v(.024,-pick(.049,.116),.015));
  trim.rod(a,b,.009,.007,red);
  trim.rod(b,b.clone().lerp(a,.21),.016,.014,oxhide,lash,7);
  trim.rod(b,c,.022,.006,j===2?red:ivory,cambium)
 }
 // A shallow, scalloped bank is built from measured ground points, with
 // its inner and outer edges under the terrain. Leave the threshold clear.
 for(let i=1;i<count;i++){
  const cols=11,rows=8;
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
   const u=k/cols,w=j/rows,a=TAU*(i+u)/count;
   const dir=directions[i].clone().lerp(directions[corner(i)],u).normalize();
   const fade=sm(1,1.29,i+u)*sm(count,count-.34,i+u);
   const width=1.013+.125*sin(a*5)+.096*cos(a*13);
   const p=sheet(i,u,0).addScaledVector(dir,width*w-.315);
   const rise=fade*(.088+.108*noise(6*cos(a),6*sin(a))+.049*cos(6*a));
   const shape=sm(0,.324,w)*sm(.94,.324,w);
   p.y=ground(p)+rise*shape-.057*(1-shape)*(1-shape);
   const n=bank.pt(p.x,p.y,p.z,snow);
   if(j<rows&&k<cols)bank.quad(n,n+cols+1,n+cols+2,n+1)
  }
 }
 // Flat stones weight the windward edge. Their lower vertices are buried.
 function stone(pos,breadth,depth){
  pos.y=ground(pos);
  const c=shade.clone().lerp(rgb(0x8d8280),rand()*.72);
  const n=7,h=pick(.13,.25);
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){
   const a=TAU*i/n+.12*j,f=[.86,1,.59][j]*pick(.8,1.17);
   const k=trim.n,l=k+(i===n-1?1-n:1);
   trim.pt(pos.x+breadth*sin(a)*f,pos.y+[-.209,h*.49,h][j]+pick(-.027,.021),pos.z+depth*cos(a)*f,c,j*.28+.53);
   if(j<2)trim.quad(k,l,l+n,k+n);
   else if(i>1)trim.tri(k-i,k-1,k)
  }
 }
 for(let i=1;i<count;i++){
  const u=pick(.26,.76),dir=directions[i].clone().lerp(directions[corner(i)],u).normalize();
  const p=sheet(i,u,0).addScaledVector(dir,pick(.148,.279));
  stone(p,pick(.133,.261),pick(.14,.235));
  if(i%3===1)stone(p.clone().add(v(-.18,0,.14)),.152,.145)
 }
 // Short bark-on billets stacked at the lee side of the entrance.
 if(seed!==2){
  const angle=yaw+(seed?-.67:.692),deep=radial(angle),span=radial(angle+PI*.5);
  const site=deep.clone().multiplyScalar(r+.287);
  for(let row=0;row<3;row++)for(let j=0;j<4-row;j++){
   const pos=site.clone().addScaledVector(span,.141*(j+.5*row-1.5));
   const a=pos.clone().addScaledVector(deep,pick(-.37,-.298)),b=pos.clone().addScaledVector(deep,pick(.286,.412));
   const k=pick(.062,.079);
   a.y=ground(a)+.081+row*.107;
   b.y=ground(b)+.043+row*.107;
   frame.rod(a,b,k,k*.906,bark,bark.clone().lerp(cambium,pick(.14,.51)),8);
   const end=b.clone().addScaledVector(deep,.012);
   end.y+=.006;
   frame.rod(b.clone().lerp(a,.008),end,k*.74,k*.733,cambium,pelt,8)
  }
 }
 for(let i=1;i<count;i++){
  const d=directions[i],near=seed===1?d.x*.83-d.z*.56:seed===2?-d.x*.83+d.z*.56:0;
  if(near>.63||i%2===0||seed===2&&d.x>.62)continue;
  const a=sheet(i,0,pick(.23,.39),.012);
  const p=roots[i].clone().addScaledVector(d,pick(.51,.83));
  p.y=ground(p)-.229;
  const tip=p.clone().addScaledVector(d,.157).add(v(0,.581,0)),knot=p.clone().lerp(tip,.86);
  frame.rod(p,tip,.042,.033,bark,cambium,7);
  cord(trim,7,u=>a.clone().lerp(knot,u).add(v(0,-.028*sin(u*PI),0)),.014,lash);
  cord(trim,19,u=>knot.clone().addScaledVector(radial(TAU*u*2),.038).add(v(0,.044*u-.023,0)),.014,red);
 }
 const powder=I.pressSurface.chunks[0].material;
 for(const [part,b,mat,sh] of [['hides',skin,hides,true],['frame',frame,hard,true],['ties',trim,hard,false],['drift',bank,powder,false]]){
  const g=b.geo();g.name='lodge-'+part;
  mesh(g,mat,o.root,sh).name=g.name
 }
};
})();
