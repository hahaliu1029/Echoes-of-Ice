'use strict';
(()=>{
const I=Ice,{T,v,rgb,clamp,mix,sm,span,rng,noise,fb,ridge,curve,road,alt,width,inCave,height,floorY,isLake,lakeY,world,camera,uni,add,group,mesh,std,flat,geometry,surface,materialShader,block,sin,cos,pow,sqrt,abs,min,max,floor,PI,TAU,atan2,exp,round,hypot,Batch,Solid}=I;
const rand=rng(9304),earth=rgb(0x654636),bark=rgb(0x2b1c19),tip=rgb(0xd38749),oak=rgb(0x926647),bone=rgb(0xd5bc88),red=rgb(0xb92915),black=rgb(0x2c2025),stone=rgb(0x434961),ivory=rgb(0xebddae);
const paint=std(0xffffff,{side:T.DoubleSide,vertexColors:true});
function foreground(mat,tag,wave=false){
 return materialShader(mat,tag,
   s=>'varying vec3 wp;uniform float clock,wind;\n'+s.replace('#include <begin_vertex>',`#include <begin_vertex>
    `+(wave?`
    float a=clock*4.+modelMatrix[3].z*.63;
    float q=uv.x;
    float gust=wind*(.86+.14*sin(3.76*a));
    float b=q*7.8-a*1.83;
    transformed.z+=q*(.134+.14*gust)*sin(b)+q*.056*sin(2.*b+.46*a);
    transformed.y+=q*(.124*sin(b*.63)+.38*gust+.042*sin(1.31*b+uv.y*2.));
    transformed.x-=q*(.117-.08*gust)*sin(3.7*q);
    `:'')+`
    wp=(modelMatrix*vec4(transformed,1.)).xyz;`),
   s=>I.defs+'varying vec3 wp;\n'+s.replace('#include <color_fragment>',`
    clipForView(wp);
    #include <color_fragment>
    vec4 grain=texture2D(detail,vec2(wp.y*.111,wp.z*.97+wp.x*.63));
    diffuseColor.rgb*=.8+.38*grain.g;
    `))
}
foreground(paint,'paraphernalia');
function stand(x,d,rad=0,top=10){
 let y=floorY(x,d);const root=group(x,y,d);let s={root,x,d,y,r:rad};
 if(rad)block(x,d,rad,top);return s
}
function strap(s,a,b,r=.024,col=tip){s.rod(a,b,r,r*.91,col,col,7)}
let hearthIndex=0;
function hearth(x,d,lit=false,large=false){
 const item=stand(x,d,.81,large?1.65:.67);
 for(let i=0;i<44;i++)rand();
 I.createHearth(item,large,hearthIndex++);
 item.coals.visible=lit;
 I.shade(x,d,2.29,2.29,0,.69);
 item.fx=I.fire(item.root,1.13);
 item.fx.base.position.y=.24;item.fx.base.visible=item.lit=lit;
 return item
}
const camps=[hearth(-5.4,26,true,true),hearth(-10,108,true),hearth(5.5,210,true,true),hearth(9.7,314,true),hearth(-9,340),hearth(-5,366),hearth(10,391),hearth(8.85,412,true),hearth(21.4,440,true,true)];
I.camps=camps;
const shelters=I.shelters=[],racks=I.racks=[];
function rack(x,d,angle,scl){
 const o=stand(x,d,.4),s=new Solid();o.root.rotation.y=angle;o.root.scale.setScalar(scl);racks.push(o);
 for(let i of [-1,1]){
   s.rod(v(i*1.33,-.39,.3),v(i*.64,2.56,.06),.094,.055,bark,oak,8);
   s.rod(v(i*.74,-.32,-.9),v(i*.96,1.9,.2),.074,.04,earth,tip,7)
 }
 s.rod(v(-1.55,2.03,.1),v(1.52,2.08,.08),.068,.053,bark,oak,9);
 for(let i=0;i<11;i++){
   let a=rand()*1.48-.74;strap(s,v(a,2.08,.1),v(a+.03,1.64,.04),.017,bone)
 }
 const hide=surface(20,18,(u,w)=>[(u-.5)*1.58*(.86+.21*cos(w*7.2)),.32+w*1.44+.14*sin(21*u)*pow(1-w,6),.085*sin(w*9.+u*12.)+.11]);
 const tex=I.canvasTexture(384,(c,n)=>{
  c.fillStyle='#b27c49';c.fillRect(0,0,n,n);
  for(let i=0;i<6000;i++){c.fillStyle=rand()>.47?'#29170719':'#ffc16927';c.fillRect(rand()*n,rand()*n,rand()*4,rand()*6)}
  c.strokeStyle='#732619';c.lineWidth=8;
  for(let y of [25,349]){c.beginPath();for(let i=0;i<=14;i++)c.lineTo(27*i,y+(i%2)*22);c.stroke()}
  glyph(c,2,194,187,1.48,'#642419')
 });
 mesh(hide,std(0xffffff,{map:tex,side:T.DoubleSide}),o.root);mesh(s.geo(),paint,o.root)
}
function tent(x,d,r=2.4){
 const o=stand(x,d,r*.891,r*1.44),seed=shelters.length;
 shelters.push(o);
 // Preserve the placement of the other decorations.
 for(let i=0;i<13;i++)rand();
 I.createLodge(o,r,seed);
 I.shade(x,d,2.3*r,2.3*r,0,.91)
}
tent(-7.4,30);tent(21.9,445);tent(26.3,448,2.83);
rack(-3.16,29,-.54,.93);rack(7.7,213,.11,.92);
function sign(x,d,angle=0){
 const s=new Solid(),o=stand(x,d,.16,2.46);
 const stick=v(.076,1.22,.048),cap=v(.014,2.316,.117);
 const post=std(0xffffff,{side:T.DoubleSide,vertexColors:true,transparent:true});
 const rag=foreground(std(0xc52513,{side:T.DoubleSide,transparent:true}),'windflag',true);
 const sine=sin(d*3.68);
 s.rod(v(0,-.36,0),stick,.087,.063,bark,oak,9);
 s.rod(stick,cap,.068,.045,oak,earth,9);
 s.rod(cap,v(.019,2.35,.13),.047,.03,oak,bone,9);
 // A forked stick, a lashed crossbar and two suspended bone points.
 const start=v(-.52,1.82,.136),end=v(.61,1.88+.085*sine,.14);
 s.rod(start,end,.039,.028,bark,oak,8);
 const brown=rgb(0x42221b);
 for(let i=0;i<12;i++){
   const y=1.734+.023*i,xx=.055-(i*.0016);
   s.rod(v(xx,y,.103),v(xx-.003,y+.021,.103),.077,.076,i===2||i===7?red:i%3?oak:bone,brown,10)
 }
 for(let sign of [-1,1]){
   const u=sign<0?.125:.84,a=start.clone().lerp(end,u);
   const b=a.clone().add(v(.02*sign,-.226-.055*sign*sine,.023));
   const c=b.clone().add(v(-.034*sign,-.108,0));
   strap(s,a,b,.011,oak);
   for(let j=0;j<4;j++){
    const k=(j-1.5)*.014;
    s.rod(a.clone().add(v(k,0,0)),a.clone().add(v(k+.012,.001,0)),.047,.047,bone,earth,8)
   }
   s.rod(b,c,.037,.061,bone,ivory,7);
   s.rod(c,b.clone().add(v(-.016*sign,-.27,.01)),.061,.006,ivory,oak,7);
   s.rod(b.clone().add(v(.006*sign,.016,0)),b.clone().add(v(-.009*sign,-.027,0)),.034,.044,red,earth,8)
 }
 for(let i=0;i<6;i++)s.rod(v(.021,2.066+.036*i,.11),v(.019,2.105+.036*i,.11),.063,.066,i%2?red:oak,bark,10);
 o.post=mesh(s.geo(),post,o.root);o.root.rotation.y=angle;
 o.cloth=mesh(surface(41,10,(u,w)=>[u*(1.21+.196*sine)+.013-.241*pow(u,8)*sin(w*PI)+.032*u*sin(w*33.7+d),2.074+.205*w-.447*u+.04*sin(u*7.)+.014*u*sin(u*42+w*5.),.12+.058*sin(u*12)+.029*u*cos(w*9)]),rag,o.root,false);
 o.cloth.scale.x=-1;I.shade(x,d,.42,.47,0,.52);
 return o
}
const signs=[];
for(const [d,delta] of [[23,4.89],[40,4.31],[87,5.16],[112,-5.44],[201,-5.56],[218,4.91],[310,-4.96],[325,5.49],[349,4.67],[355,-4.88],[375,4.86],[383,-5.22],[402,-4.86]]){
 const x=road(d)+delta;signs.push(sign(x,d,rand()*.3-.15))
}
// Keep the random stream for the ice shelves and the cave independent of the route.
rand();rand();
I.signs=signs;
const pathIce=[[106,-6],[118,-9],[128,-10],[139,5],[149,10],[163,-4],[170,-6],[183,5],[193,7],[207,4]];
I.safeX=d=>curve(pathIce,d);
// A thinner spur of old ice reaches the tusk, then rejoins the main crossing.
const shelf=[[118,-9],[128,-10],[138,-14.7],[150,-17],[159,-15.4],[170,-6],[183,5]];
I.spurX=d=>curve(shelf,d);
I.safeGap=(x,d)=>min(abs(x-I.safeX(d))-5.11,d<128||d>170?1e3:abs(x-I.spurX(d))-2.92);
const lakes=[];
for(let [d,x] of [...pathIce.slice(2,-1),shelf[2],shelf[4]]){
 // Keep a clear lane for two travellers and the return side of the fork.
 const edge=[-3.95,-3.78,-3.74,-3.96,4.07,4.14,-3.79,-2.36,-2.34][lakes.length];
 const p=stand(x+edge,d);
 I.block(x+edge+.05,d,.39,.558);I.blockers.at(-1).marker=true;
 const treads=[];I.rockCaps.set(I.blockers.at(-1),{treads});
 for(let j=0;j<4;j++){
   const a=rand()*.13;I.stone(x+edge+a,d,.47-j*.085,.199,.376-j*.062,false,false,sin(j)*.12,lakeY+.178*j,treads)
 }
 p.fx=I.glow(p.root,0,.94,0,1.46,0x8bfaff,.86);
 const shard=mesh(new T.OctahedronGeometry(.076),flat(0xb6faff),p.root,false);
 shard.scale.y=1.9;shard.position.y=.94;
 lakes.push(p)
}
I.lakes=lakes;
const pathTexture=new Uint8Array(256*4);
for(let i=0;i<256;i++){pathTexture[i*4]=round((I.safeX(i)+30)/60*255);pathTexture[i*4+1]=round((I.spurX(i)+30)/60*255);pathTexture[4*i+3]=255}
const map=new T.DataTexture(pathTexture,256,1);map.minFilter=T.LinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
uni.safe=I.uniform(map);
const hot=I.lake.material.onBeforeCompile;
I.lake.material.onBeforeCompile=s=>{
 hot(s);
 s.fragmentShader='uniform sampler2D safe;\n'+s.fragmentShader;
};
function glyph(c,t,x,y,s,color){
 c.save();c.translate(x,y);c.scale(s,s);c.strokeStyle=c.fillStyle=color;c.lineJoin=c.lineCap='round';c.lineWidth=6;
 function path(p,fill=false){let g=new Path2D(p);if(fill)c.fill(g);else c.stroke(g)}
 if(t===0){
  path('M-79 -37L-54 -8L-57 -2L-26 1L-30 8L-4 14L-13 42L0 37L15 42L6 12L32 7L26 2L53 -5L45 -10L80 -37L48 -34L12 -19L0 -10L9 -28L0 -39L-9 -30L-3 -10L-44 -31Z',true)
 }else if(t===1){
   path('M-16 -7L-34 -19L-18 8L-12 36L0 45L12 36L18 8L34 -19L16 -7L0 2Z',true);
   for(let i of [-1,1]){c.save();c.scale(i,1);path('M9 0L21 -20L16 -51M21 -20L43 -28L46 -52M43 -28L62 -42');c.restore()}
 }else{
  path('M-62 29L-61 -4Q-67 -37 -36 -39L-14 -44L9 -33L26 -34Q47 -36 50 -10L53 23Q55 39 68 28M-61 0L-56 36L-44 36L-40 10L-19 16L-8 12L-6 36L10 36L14 6L36 0M26 -2Q65 18 75 -7');path('M-62 -8L-74 11')
 }
 c.restore()
}
I.glyph=glyph;
const keys=[],shale=rgb(0x77655c);
const paths=[
 [[-1.07,-.51],[-1.32,.62],[-1.18,1.1],[-1.33,2.1],[-.92,2.91],[-.21,3.23],[.48,2.98],[1.11,2.74],[1.33,1.85],[1.19,.57],[1.04,-.41]],
 [[-.94,-.46],[-1.27,1.58],[-1.24,2.45],[-.63,3.21],[.06,3.12],[.38,3.36],[.96,2.95],[1.05,2.4],[1.31,1.99],[1.09,.43],[1.13,-.52]],
 [[-1.26,-.59],[-1.37,.69],[-1.24,1.41],[-1.3,2.51],[-.67,2.98],[.12,3.17],[.81,3.13],[1.37,2.49],[1.29,1.25],[1.36,.12],[1.17,-.64]]
];
// Carving, mineral structure and the ochre outline share the same stone surface.
function carvedFace(i){
 const rr=rng(391+i),etch=I.canvasTexture(512,(c,N)=>{
   c.strokeStyle=c.fillStyle='#fff';c.lineCap='round';
   c.fillStyle='black';c.fillRect(0,0,N,N);
   for(let n=0;n<2;n++){
    c.lineWidth=n?2:4;
    for(let j=0;j<4;j++){
      c.beginPath();let r=145+n*19;
      for(let k=0;k<=40;k++){
       let a=(j*.5+.012+.46*k/40)*PI;let z=r+sin(7*a+i)*2+rr()*2;
       c.lineTo(256+cos(a)*z,256+sin(a)*z)
      }
      c.stroke()
    }
   }
   for(let j=0;j<32;j++){
     let a=j*PI/16,l=j%4?154:173;
     c.beginPath();c.moveTo(256+sin(a)*149,256+cos(a)*149);c.lineTo(256+sin(a)*l,256+cos(a)*l);
     c.lineWidth=j%4?2:6;c.stroke()
   }
   c.lineWidth=4;c.fillStyle='#fff';
   for(let j=-2;j<=2;j++){
     c.beginPath();c.moveTo(256+j*23-7,444);c.lineTo(256+j*23,454);c.lineTo(256+j*23+7,444);c.stroke()
   }
   glyph(c,i,256,256,1.36,'#ffffff');
   for(let n=0;n<1873;n++){
     let x=rr()*335+89,y=rr()*340+86;c.fillStyle='rgba(0,0,0,'+rr()*.83+')';c.fillRect(x,y,rr()*4,1+rr()*4)
   }
 });etch.anisotropy=4;etch.colorSpace=T.NoColorSpace;
 const material=std(0x4c4648,{roughness:.82});const pulse=I.uniform(0);
 I.materialShader(material,'petroglyph'+i,s=>'varying vec3 localP,slope;\n'+s.replace('#include <begin_vertex>',`#include <begin_vertex>
 localP=position;slope=normal;`),s=>'varying vec3 localP,slope;uniform sampler2D etch,detail;uniform float pulse;\n'+s.replace('#include <color_fragment>',`
   vec2 coat=localP.xy+localP.zz*vec2(.61,.18);
   vec4 brush=texture2D(detail,coat*.17);
   vec4 fine=texture2D(detail,coat*1.47);
   float seam=texture2D(detail,vec2(coat.x*.021,.46*(coat.y+.43*coat.x+.083*brush.b))).r;
   vec2 letter=(localP.xy-vec2(0.,1.72))/3.49+.5;
   letter+=.006*(fine.rg-.52)+.015*(brush.gr-.46);
   float ink=texture2D(etch,letter).r*smoothstep(.5,.85,abs(slope.z));
   float band=texture2D(etch,letter+vec2(.005,.008)).r;
   vec3 ochre=mix(vec3(.035,.028,.041),vec3(.26,.234,.225),smoothstep(.19,.77,brush.r+.36*(fine.b-.52)));
   ochre*=.63+.74*seam;
   float lining=1.-smoothstep(.008,.044,abs(length(letter-.5)-.302));
   diffuseColor.rgb=mix(ochre,vec3(.39,.073,.025),lining*.62+ink*.36);
   diffuseColor.rgb*=1.-.45*band;
   vec3 glow=mix(vec3(.33,.895,1.14),vec3(2.38,.79,.12),min(1.,pulse*1.79));
   totalEmissiveRadiance+=glow*ink*(.57+2.01*pulse)*(.84+.34*fine.b);
   totalEmissiveRadiance+=ochre*.26+vec3(.071,.025,.011)*lining;
 `).replace('#include <normal_fragment_maps>',`normal=normalize(normal+vec3(fine.rg-.5,0.)*.27+.34*vec3(brush.rg-.5,0.));`),{etch:I.uniform(etch),pulse});
 return {material,pulse}
}
for(let [i,x,d] of [[0,4.2,265],[1,-12.3,264],[2,-3.3,274.1]]){
 const s=new Solid(),p=stand(x,d,1.21,3.39);p.id=i;p.root.rotation.y=atan2(-4-x,d-261);
 const shape=new T.Shape(paths[i].map(k=>new T.Vector2(...k)));
 const geo=new T.ExtrudeGeometry(shape,{depth:.73,bevelEnabled:true,bevelThickness:.16,bevelSize:.18,bevelSegments:3});
 geo.translate(0,0,-.39);
 const pos=geo.attributes.position;
 for(let j=0;j<pos.count;j++){
   let u=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
   pos.setXYZ(j,u+.11*noise(y*4,z*7)+.04*sin(2.3*y),y+.13*noise(u*6.33,z*7),z+.077*sin(u*3.2+y*1.77)+.17*noise(u*3.78,y*3.24)-y*.079)
 }
 geo.computeVertexNormals();
 const {material,pulse}=carvedFace(i);p.sigil=mesh(geo,material,p.root);p.pulse=pulse;
 p.sigil.updateWorldMatrix(true,false);I.stoneWalls.registerWall(geo,p.sigil.matrixWorld.clone());
 for(let j=0;j<15;j++){
   let t=j*TAU/15+.12*rand(),a=1.22+rand()*.42,z=.67+rand()*.39,k=.17+rand()*.36;
   let c=mesh(I.crag(170+j,false,11,8),I.rock,p.root);c.position.set(sin(t)*a,.028,cos(t)*z);c.scale.set(k,k*(.43+rand()*.78),k*.77);
 }
 p.fx=I.glow(p.root,.04,1.7,.62,4.99,0x33c5ff,.31);
 p.light=I.fire(p.root,.97);p.light.base.position.set(.07,3.16,-.16);p.light.base.visible=false;
 keys.push(p)
}
I.keys=keys;
const gate=group(road(285),floorY(road(285),285),285);
const plates=[];
for(let i=-9;i<=9;i++){
 const p=mesh(I.crag(54+abs(3*i+1),true,26,9),I.ice,gate,false);
 const h=7.38+rand()*2.53;
 p.scale.set(1.41+rand()*.44,h,1.32+rand());p.rotation.z=(rand()-.48)*.12;
 p.rotation.y=rand()*.411;
 p.position.set(i*1.13,4.31,-abs(i)*.061+rand()*.71);p.rotation.z+=.063*sin(3.77*i);
 p.userData.phase=rand();p.userData.start=p.position.clone();plates.push(p)
}
I.gate=gate;
function gateUpdate(g){
 gate.visible=g.open<1&&abs(g.d-285)<77;
 if(!gate.visible)return;
 for(const p of plates){
   let r=p.userData.start,k=p.userData.phase;
   let u=sm(.055*abs(r.x)+.12*k,.86+.14*k,g.open);
   p.position.y=r.y-17.51*u*u;p.position.x=r.x+Math.sign(r.x||1)*u*1.94;
   p.rotation.x=.55*u*(k-.46);p.rotation.y=.43*k+.25*u*(k-.5)
 }
}
const relicInfo=[
 ['赭石手印','在第一处火塘旁，有一块染着赭石的扁石。上面三只手印，一只小得只能盖住我的掌心。','人们用赭石给器物和岩壁着色。',-7.12,24.34],
 ['弯曲的草茎','石缝里有一束用筋线扎好的草。草穗上沾着雪，旁边两行足印，一大一小，从这里分开了。','猛犸的臼齿有宽阔的磨面，适于研磨草本植物。',4.75,78.7],
 ['断裂的长牙','冰里露出一截长牙，弯得像一钩月亮。透过冰层，我仿佛看见了更古老的迁徙路。','与乳齿象相比，猛犸往往有更长、更弯曲的象牙。',-17,150],
 ['穿孔骨针','针眼里留着半截筋线。有人曾在这片冰下缝补衣服，和我一样，等风过去。','史前人类用骨针缝制兽皮衣物。',5.34,248.1],
 ['打制石片','敲击留下的凹痕还很清楚。我试着将它握在手里，拇指正好落进一处磨亮的浅窝。','制作石器时会留下有特征的石片。',-12.53,372.01],
 ['小小的象','一枚小象吊坠刚好能躺在手心。腹部那道弯线，像是幼象蜷起的鼻子。','这件象形吊坠是旅途中的虚构纪念物。',13,448]
];
const relics=relicInfo.map(([title,text,note,x,d],i)=>{
 let o=stand(x,d);o.title=title;o.text=text;o.note=note;o.id=i;
 I.createCache(o,i);
 const s=group(0,0,0,o.root);o.charm=s;s.position.y=.95;
 s.add(I.artifacts[i]);s.scale.setScalar(i===3?.46:.373);
 o.fx=I.glow(o.root,0,.91,0,3.7,0xffb84e,.82);
 o.pillar=I.glow(o.root,0,1.58,0,3.2,0xffa53b,.47);
 o.pillar.scale.set(1.71,4.22,1);
 if(i===1)for(let n=0;n<17;n++)I.tuft(x+1.17*sin(n*1.47),d+.89*cos(n*1.47),1.15+.64*sin(n));
 o.halo=I.glow(o.root,0,.84,0,1.16,0xffb23f,.49);
 const dust=new T.BufferGeometry(),buf=new Float32Array(54);
 dust.setAttribute('position',new T.BufferAttribute(buf,3));o.twinkle=new T.Points(dust,new T.PointsMaterial({map:I.dot,color:0xffc657,transparent:true,depthWrite:false,size:.037,blending:T.AdditiveBlending}));
 o.twinkle.frustumCulled=false;s.add(o.twinkle);
 return o
});
I.relics=relics;
const bond=stand(-3.7,56);
const snare=group(0,0,0,bond.root);
const trapWood=new Solid(),woodUV=[],seams=[];
const local=(x,z,h=0)=>v(x,floorY(bond.x+x,bond.d-z)-bond.y+h,z);
// Torn willow in the foreground. The flutes track the branch as it bends
// and continue through the lip of each split. Keep the hitch true to size.
const stub=local(-.92,.57,.175);
{
 const S=trapWood,grain=rng(228756),sap=rgb(0xa57a4d),shade=rgb(0x382e2b),light=rgb(0x786554),rime=rgb(0xacb4bc);
 const emit=(p,c,k=1,s=.52,t=.38)=>{woodUV.push(s,t);return S.pt(p.x,p.y,p.z,c,k)};
 function limb(path,radii,breakage=1,n=24,m=15){
   const rail=new T.CatmullRomCurve3(path);
   const flutes=Array.from({length:n},(_,i)=>({r:grain(),b:grain(),f:grain(),cut:grain()**2}));
   const phase=grain()*6,repeat=rail.getLength()*2.52;
   let u,last,top=[];
   for(let j=0;j<=m;j++){
     const a=j/m,p=rail.getPoint(a),d=rail.getTangent(a);
     if(!u)u=v().crossVectors(d,abs(d.y)<.78?v(0,1,0):v(1,0,0)).normalize();
     u.addScaledVector(d,-d.dot(u)).normalize();
     const w=v().crossVectors(d,u),curve=a*(radii.length-1),slot=min(floor(curve),radii.length-2);
     const r=mix(radii[slot],radii[slot+1],curve-slot);
     let start=S.n;
     for(let i=0;i<n;i++){
       const t=TAU*(i+.36*sin(phase+3*a)+.18*sin(a*11+i*.68))/n,flute=flutes[i];
       const dir=u.clone().multiplyScalar(cos(t)).addScaledVector(w,sin(t));
       const h=sin(5.4*a+2*t+phase)*.072+sin(13*a+3*t)*.039;
       const base=r*(.884+.164*flute.r+.057*grain()+h);
       const lip=breakage*(.46*cos(t+.56)+.81*flute.cut);
       const vtx=p.clone().addScaledVector(dir,base).addScaledVector(d,r*lip*sm(.78,1,a));
       const sun=clamp(.64*flute.b+.16*grain()+h+.13*cos(3*t-a*13));
       const col=shade.clone().lerp(light,sun);
       const frost=sm(.55,.97,dir.y)*sm(.53,.9,.45*flute.f+.43*sin(8*a+1.03*t+phase)+.27*grain());
       col.lerp(rime,.56*frost);
       const split=breakage*sm(.79,1,a)*sm(.48,.89,flute.r);
       col.lerp(sap,split*.65);
       const k=.72+.23*dir.y+.34*grain();
       emit(vtx,col,k*1.28,i/n,phase+a*repeat);
       if(j===m)top.push(vtx);
     }
     let point=start*3;
     S.pt(S.p[point],S.p[point+1],S.p[point+2],{r:S.c[point],g:S.c[point+1],b:S.c[point+2]});
     woodUV.push(1,phase+a*repeat);seams.push([start,start+n]);
     if(j)for(let i=0;i<n;i++)S.quad(last+i,last+i+1,start+i+1,start+i);
     last=start
   }
   const tip=path.at(-1),tipR=radii.at(-1),N=rail.getTangent(1);
   const centre=emit(tip.clone().addScaledVector(N,-.17*tipR),oak),lip=S.n;
   for(let i=0;i<n;i++)emit(top[i],i%5===2?oak:sap,.73+grain()*.55);
   for(let i=0;i<n;i++)S.tri(lip+i,lip+(i+1)%n,centre);
   for(let i=0;i<n;i+=4){
     let a=top[i],s=a.clone().lerp(tip,.26),b=a.clone().lerp(top[(i+1)%n],.54);
     let q=a.clone().lerp(tip,.02+.09*grain()).addScaledVector(N,tipR*breakage*(.28+1.25*grain()));
     S.tri(emit(s,earth),emit(a,oak),emit(q,bone));S.tri(emit(q,bone),emit(a,sap),emit(b,oak))
   }
 }
 limb([local(-1.46,.18,-.084),local(-1.17,.386,.086),stub,local(-.64,.64,.141),local(-.405,.68,.091)],[.145,.113,.095,.072,.045],.38,36,27);
 limb([local(-1.088,.447,.081),local(-1.14,.526,.196),local(-1.133,.581,.296),local(-1.21,.588,.352)],[.075,.069,.048,.035],1.06,22,14);
 limb([local(-1.136,.548,.25),local(-1.229,.523,.286),local(-1.321,.48,.343)],[.031,.021,.013],.66,14,8);
 limb([local(-.561,.65,.117),local(-.598,.698,.168),local(-.596,.737,.218)],[.036,.025,.018],.85,16,9);
 limb([local(-1.31,.271,.016),local(-1.421,-.032,.122),local(-1.439,-.14,.115),local(-1.57,-.21,.138)],[.067,.044,.035,.017],.83,20,14);
}
// Silver-grey flakes and lengthwise fissures on mature wood. Small pale
// lenticels catch the skylight on the smoother segments. All fields tile.
{
 const geo=trapWood.geo(),normal=geo.attributes.normal,w=256,texels=new Uint8Array(w*w*4),rand=rng(16772);
 for(const [a,b] of seams){
   const N=v().fromBufferAttribute(normal,a).add(v().fromBufferAttribute(normal,b)).normalize();
   for(const i of [a,b])normal.setXYZ(i,N.x,N.y,N.z)
 }
 geo.setAttribute('uv',new T.Float32BufferAttribute(woodUV,2));
 for(let i=0;i<w*w;i++){
   const u=(i%w)/w,z=floor(i/w)/w;
   const warp=noise(u*8,z*8,7)*.016+noise(u*16,z*16,15)*.007+noise(u*32,z*32,31)*.004;
   const x=u+warp;
   const bed=noise(x*32,z*8,7),rind=noise(x*64,z*16,15),vein=noise(x*128,z*32,31);
   const groove=sm(.51,.28,.54*bed+.3*rind+.16*vein);
   const spots=sm(.68,.9,noise(u*32+1.9,z*32,31)*.85+.15*vein);
   const pore=sm(.79,.95,noise(x*64,z*128,63))*sm(.64,.85,rind);
   const value=clamp(.44+.22*bed+.18*rind+.14*vein-.43*groove+.28*spots+.33*pore+.147*(rand()-.5));
   texels[i*4]=value*255;texels[i*4+1]=clamp(value+.051*spots)*255;
   texels[i*4+2]=clamp(value+.097*spots)*255;texels[i*4+3]=255
 }
 const relief=new T.DataTexture(texels,w,w);
 relief.wrapS=relief.wrapT=T.RepeatWrapping;relief.generateMipmaps=true;relief.minFilter=T.LinearMipmapLinearFilter;relief.magFilter=T.LinearFilter;
 relief.anisotropy=2;relief.needsUpdate=true;
 mesh(geo,foreground(std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:.96,map:relief,bumpMap:relief,bumpScale:.0038}),'snag'),snare)
}
// Short fibres run along each ply. Sampling in material coordinates
// lets the nap follow the twist through a moving bend.
const cordPaint=(()=>{
 const n=128,data=new Uint8Array(n*n*4),grain=rng(27142);
 for(let i=0;i<n*n;i++){
   const u=i%n/n,w=floor(i/n)*TAU/n;
   const a=TAU*6*u+3*w+1.48*sin(2*w+.58*u)+.45*sin(w*4+16*u);
   const fibre=clamp(.797+.108*sin(a)+.084*sin(3*a+2*w)+.215*(grain()-.51));
   data[i*4]=data[i*4+1]=data[i*4+2]=fibre*255;
   data[i*4+3]=255
 }
 const map=new T.DataTexture(data,n,n);
 map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 return foreground(std(0xffffff,{map,roughness:.99,vertexColors:true,side:T.DoubleSide}),'cord')
})();
// Each line is a continuous three-ply cord. The frame follows the cord
// from its fixed end so a moving bend cannot flip the lay of the strands.
function twine(points,turns,radius,split=false,length=0){
 const n=turns*11,sides=6,ring=sides*3,verts=ring*(n+1);
 const g=new T.BufferGeometry(),index=[];
 function attribute(name,size=3){
   const a=new T.BufferAttribute(new Float32Array(verts*size),size);
   g.setAttribute(name,a);return a
 }
 const pos=attribute('position'),norm=attribute('normal'),color=attribute('color'),uv=attribute('uv',2);
 const shades=[0xb88149,0x9c6237,0xd4a46e].map(rgb);
 const terms=[];
 for(let j=0;j<=n;j++){
   let s=j/n,f=split?sm(.974,1,s):0;
   for(let k=0;k<3;k++){
     const tint=shades[k],a=TAU*(k/3+turns*s);
     for(let i=0;i<sides;i++){
       const b=i*TAU/sides,idx=j*ring+k*sides+i;
       let c=.966+.29*cos(b)+.069*sin(idx*41.32)+.051*cos(j*1.82+k*2.1);
       uv.setXY(idx,.5+.46*sin(b),j*.061+k*.303);
       if(split)c*=1-.65*sm(.938,.946,s)*sm(.981,.97,s);
       color.setXYZ(idx,c*tint.r,c*tint.g,c*tint.b);
       let core=radius*(.438+.338*f*(.55+.45*cos(k*2)));
       let tape=radius*(.565-.482*f);
       let x=cos(a+b),y=sin(a+b);
       terms.push([core*cos(a)+x*tape,core*sin(a)+y*tape,x,y,-.29*sin(b)]);
       if(j<n){
         const q=idx+((i+1)%sides-i);
         index.push(idx,q,idx+ring,q,q+ring,idx+ring)
       }
     }
   }
 }
 g.setIndex(index);
 const path=new T.CatmullRomCurve3(points);
 path.arcLengthDivisions=n*2;
 const centre=Array.from({length:n+1},()=>v()),right=v(),up=v(),axis=v(),normal=v();
 function weave(){
   path.updateArcLengths();
   const span=length?min(1,length/path.getLength()):1;
   for(let j=0;j<=n;j++){
     const p=path.getPointAt(span*j/n,centre[j]);
     if(split)p.y=max(p.y,floorY(bond.x+p.x,bond.d-p.z)-bond.y+radius*.966);
   }
   up.set(0,1,0);
   for(let j=0;j<=n;j++){
     let p=centre[j];
     axis.subVectors(centre[min(j+1,n)],centre[max(0,j-1)]).normalize();
     right.crossVectors(up,axis).normalize();
     up.crossVectors(axis,right);
     for(let i=j*ring;i<(j+1)*ring;i++){
       const [x,y,a,b,c]=terms[i];
       pos.setXYZ(i,p.x+right.x*x+up.x*y,p.y+right.y*x+up.y*y,p.z+right.z*x+up.z*y);
       normal.copy(right).multiplyScalar(a).addScaledVector(up,b).addScaledVector(axis,c).normalize();
       norm.setXYZ(i,normal.x,normal.y,normal.z)
     }
   }
   pos.needsUpdate=norm.needsUpdate=true
 }
 g.boundingSphere=new T.Sphere(v(-.33,.21,.56),1.15);
 mesh(g,cordPaint,snare);
 return weave
}
// The binding around the broken branch remains in the snow.
const binding=[];
for(let j=0;j<=40;j++){
 let u=j/40,a=TAU*u*2.8;
 binding.push(stub.clone().add(v((u-.5)*.118+.019*sin(a),.106*cos(a),.114*sin(a))))
}
twine(binding,14,.018)();
const knot=local(-.336,.594,.146);
const knotFX=I.glow(snare,-.33,knot.y+.048,.61,.68,0xffa450,0);
const shards=[];
for(let j=0;j<9;j++){
 const x=j<3?-.94+.32*rand():-.21+.45*rand(),z=j<3?.46+rand()*.23:.36+rand()*.16;
 let icy=mesh(I.crag(23+j,true,13,6),I.ice,snare);
 icy.position.copy(local(x,z));icy.scale.set(.064+rand()*.051,.09+.112*rand(),.074+rand()*.04);
 icy.rotation.set(.46*rand(),rand()*5,.32-.64*rand());
 if(j>=3)shards.push(icy);
 else if(j===2)icy.position.copy(local(-.618,.269,-.015));
 else if(j===0)icy.position.z+=.091
}
const loosen=(()=>{
 // Two turns of the same size pass in front of the ankle. After the
 // slipped bight is pulled out, the free ends unwind around the far side.
 // Each row starts with seconds from release, followed by the local
 // horizontal coordinates of the curve from the hitch to the free end.
 const guides=[
  [-.68,-.333,.61,-.171,.564,.007,.539,.107,.493,.147,.393,.104,.284,.002,.244,-.106,.29,-.184,.398,-.26,.52,-.333,.60,-.402,.692,-.48,.741],
  [-.25,-.335,.629,-.158,.58,.017,.55,.117,.509,.156,.389,.112,.278,.006,.236,-.111,.277,-.184,.383,-.26,.492,-.307,.562,-.374,.644,-.433,.722],
  [-.134,-.327,.61,-.148,.609,.042,.595,.172,.508,.17,.421,.138,.311,.075,.223,-.05,.209,-.162,.256,-.222,.353,-.245,.451,-.273,.54,-.351,.626],
  [-.047,-.333,.616,-.175,.634,-.06,.649,.057,.638,.164,.562,.212,.477,.198,.389,.15,.316,.107,.219,.003,.183,-.121,.199,-.202,.272,-.245,.367,-.281,.44],
  [.043,-.323,.58,-.217,.69,-.09,.715,.049,.701,.164,.617,.272,.539,.234,.422,.163,.329,.132,.215,.033,.153,-.075,.164,-.139,.199,-.22,.252],
  [.096,-.321,.568,-.222,.687,-.089,.75,.051,.739,.171,.663,.297,.599,.302,.482,.232,.427,.171,.36,.142,.262,.089,.189,-.034,.147,-.12,.196],
  [.16,-.31,.565,-.217,.71,-.061,.793,.066,.785,.184,.704,.317,.657,.369,.542,.294,.472,.209,.457,.18,.404,.171,.368,.132,.248,.062,.155,-.071,.148],
  [.246,-.31,.56,-.217,.724,-.07,.813,.067,.82,.22,.73,.34,.69,.389,.54,.322,.474,.231,.466,.195,.47,.181,.442,.17,.378,.167,.305],
  [.339,-.31,.56,-.217,.731,-.07,.82,.073,.848,.256,.771,.377,.742,.398,.607,.327,.513,.218,.515,.131,.566,.08,.62,.045,.686],
  [.48,-.31,.56,-.217,.733,-.07,.84,.073,.855,.246,.793,.357,.75,.39,.607,.317,.523,.203,.528,.116,.576,.076,.634,.03,.692]
 ];
 const steps=45;
 const turns=[-1,1].map(side=>{
   const nodes=Array.from({length:steps+1},()=>v()),keys=nodes.map(()=>[]);
   const write=twine(nodes,16,.018,true);
   // Track material points at fixed intervals along the yarn so the
   // end can roll around the inside ankle without snapping ahead.
   for(const [t,...line] of guides){
     const roll=sm(-.174,.132,t),pull=sm(-.68,-.31,t)*sm(.16,-.033,t);
     const slide=sm(-.065,.175,t);
     let pts=[
       local(-.892+.018*side,.481,.212+.022*side),
       local(-.734,.451+.022*side,mix(.147+.017*side,.028,slide)),
       local(-.513,.488+.021*side,mix(.119+.021*side,.019,slide)+.021*pull)
     ];
     const rail=[];
     for(let i=0;i<line.length;i+=2)rail.push(v(line[i],0,line[i+1]));
     const track=new T.CatmullRomCurve3(rail);
     for(let i=0;i<=34;i++){
       const u=i/34,p=track.getPointAt(u),a=track.getTangentAt(u);
       const shift=side*(.021+.005*slide)*sin(PI*.5*roll);
       const x=p.x-a.z*shift,z=p.z+a.x*shift;
       const h=mix(.164+.022*side*cos(PI*.5*roll)+.021*pull*sm(.21,0,u),.018,slide);
       pts.push(local(x,z,h))
     }
     const path=new T.CatmullRomCurve3(pts),f=min(1,(1.957+.005*side)/path.getLength());
     for(let i=0;i<=steps;i++){
       let p=path.getPointAt(f*i/steps);
       keys[i].push([t,p.x,p.z,p.y-floorY(bond.x+p.x,bond.d-p.z)+bond.y])
     }
   }
   return (t,pull)=>{
     const roll=sm(-.174,.132,t);
     for(let i=0;i<=steps;i++){
       const c=keys[i],u=clamp((i-14)/(steps-14));
       let x=curve(c,t),z=curve(c,t,2),h=curve(c,t,3);
       const rise=.164+.022*side*cos(PI*.5*roll)+pull*(.018*sm(.21,0,u)+.008*sin(u*8));
       const drop=t+.056*cos(5.93*u-1)-.012*side;
       const fall=.018+(rise-.018)*sm(.195,-.021,drop)+.014*sm(.18,.25,drop)*sm(.32,.25,drop);
       h=mix(h,fall,sm(8,15,i));
       if(side===1)h+=sm(.58,.83,u)*(.032*sm(.047,.121,t)*sm(.187,.141,t)+.008*sm(-.076,0,t)*sm(.043,0,t));
       if(side<0){
         x+=.016*sm(.249,.279,t)*sm(.328,.29,t)*sm(.76,.94,u)*sm(1,.934,u);
         z+=.021*sm(.263,.321,t)*sm(.423,.33,t)*sm(.80,.97,u)
       }
       // Guide the two plies past the sloping toes of both forefeet.
       const r=max(.145,.178-.26*h),dz=z-.408+.159*h,q=r/max(.075,hypot(x,dz));
       if(q>1){x*=q;z+=dz*(q-1)}
       const dx=x-.326,du=z-.245+.159*h,a=r/max(.075,hypot(dx,du));
       if(a>1){x+=dx*(a-1);z+=du*(a-1)}
       nodes[i].set(x,floorY(bond.x+x,bond.d-z)-bond.y+h,z)
     }
     write()
   }
 });
 // A hand-sized slipped bight flattens into a separate length of slack.
 const loop=[
  [-.41,.549,.152,-.371,.52],[-.384,.617,.187,-.327,.652],[-.328,.658,.193,-.313,.767],
  [-.265,.623,.172,-.299,.854],[-.307,.565,.136,-.338,.887],[-.37,.616,.124,-.418,.868],
  [-.31,.677,.157,-.50,.868],[-.284,.704,.115,-.521,.916],[-.296,.735,.052,-.48,.995],
  [-.332,.807,.024,-.49,1.04],[-.385,.862,.017,-.547,1.092],[-.429,.857,.018,-.635,1.059],
  [-.514,.85,.018,-.717,1.045],[-.601,.89,.018,-.797,1.01]
 ];
 const eye=loop.map(()=>v()),weave=twine(eye,7,.017,true,.84);
 const chips=[
  [.202,.44,.256,-.044],[-.195,.362,-.045,-.057],[-.11,.227,-.026,-.052],
  [-.187,.503,-.032,-.032],[-.236,.51,-.041,-.069],[.154,.534,.335,-.031]
 ];
 shards.forEach((m,j)=>m.scale.multiplyScalar([.645,.58,.475,.605,.522,.47][j]));
 let prior,trail,last;
 return g=>{
   const active=g.stage===1&&g.near?.tag==='free',start=g.offer?.trail===g.trail?g.offer?.start:null;
   let t;
   if(g.stage<2)t=active?max(-.68,(g.hold-1)*(g.near.time||1.83)):-.68;
   else t=g.stage===2&&start!=null?clamp(g.t-start,0,.56):.56;
   // Cancelling the hold lets tension draw the pin back into the bight.
   if(g.stage<2&&g.trail===trail&&prior<0&&t<prior&&g.t>=last)t=max(t,prior-(g.t-last)*mix(1.08,2.18,sm(-.045,-.3,prior)));
   trail=g.trail;last=g.t;
   if(prior===t)return;
   prior=t;
   const pull=sm(-.68,-.31,t)*sm(.16,-.033,t),twitch=pull*sin(g.t*17);
   knotFX.material.opacity=.58*pull;
   for(const line of turns)line(t,pull);
   for(let j=0;j<eye.length;j++){
     const [x,z,h,X,Z]=loop[j],weight=sm(0,2,j)*sm(10,5,j);
     const opening=sm(-.42,.017,t)*sm(.26,.018,t)*weight;
     const kick=t-.005*j,s=sm(-.061,.282,kick);
     const lift=sm(0,2,j)*sm(5,2,j)*(.005*pull+.006*twitch);
     const y=mix(h+lift+.006*opening,.016,sm(-.031,.221,kick));
     eye[j].copy(local(mix(x,X,s)+.041*opening,mix(z,Z,s)+.061*opening,y))
   }
   weave();
   shards.forEach((m,j)=>{
     const [x,z,X,Z]=chips[j],u=sm(-.143+j*.007,.169+j*.011,t);
     const h=(.022+.009*(j%3))*sin(PI*u)-u*.014;
     m.position.copy(local(x+X*u,z+Z*u,h));
     m.rotation.x=.07*j+u*(j%2?.79:-.83);
     m.rotation.z=.18*(j%3-1)+u*(j%2?-.57:.531)
   })
 }
})();
I.knotWorld={x:bond.x+knot.x,d:bond.d-knot.z};
I.rescueSpot={x:bond.x-.622,d:bond.d-1.314};
I.snare=snare;
I.bond=bond;
I.updateLandmarks=(g)=>{
 const {t,x,d}=g;uni.breaking.value.set(x,-d,g.danger);
 for(const o of shelters)o.root.visible=abs(o.d-d)<148;
 for(let p of signs){
   p.cloth.rotation.y=sin(t*2.84+p.d*.3)*(.099+uni.wind.value*.2);
   p.root.visible=abs(d-p.d)<122;
   if(!p.root.visible)continue;
   const cam=camera.position,dx=cam.x-x,dd=-cam.z-d,h=dx*dx+dd*dd;
   let a=clamp(((p.x-x)*dx+(p.d-d)*dd)/max(.01,h));
   const clearance=hypot(p.x-x-a*dx,p.d-d-a*dd);
   const near=hypot(cam.x-p.x,cam.z+p.d,max(0,cam.y-p.y-2.35));
   const fade=I.photo?.active?1:sm(.57,1.79,near)*(1-sm(.09,.59,a)*(1-sm(.61,1.77,clearance)));
   p.post.material.opacity=p.cloth.material.opacity=fade;
   if(fade<.008)p.root.visible=false;
 }
 for(let p of camps){
   p.lit=p.lit||g.fires.includes(camps.indexOf(p));p.fx.base.visible=p.lit&&abs(d-p.d)<83;p.coals.visible=p.lit;p.root.visible=abs(d-p.d)<116;
 }
 for(let p of relics){
   p.root.visible=abs(d-p.d)<81;
   // Slow a turning object as the traveller approaches. Preserve the real
   // pose when freezing a photograph so every side can still be studied.
   if(!I.photo?.active){
     const delta=t-(p.lastSeen??-1e4);
     const facing=atan2(camera.position.x-p.x,camera.position.z+p.d);
     const target=facing+.237+.138*sin(t*1.34+p.id);
     const stop=sm(5.65,2.72,hypot(x-p.x,d-p.d));
     let a=p.charm.rotation.y;
     if(p.trip!==g.trail||delta<0||delta>1.72)a=stop>.5?target:.37*t+p.id*.625;
     else if(delta>0){
       a+=(1-stop)*delta*.37;
       const diff=atan2(sin(target-a),cos(target-a));
       a+=clamp(diff*stop*(1-exp(-delta*6.88)),-4.67*delta,4.67*delta)
     }
     p.trip=g.trail;p.lastSeen=t;
     p.charm.rotation.y=a;
     p.charm.position.y=.967+.055*sin(t*2.43);
   }
   if(p.root.visible){
     const close=sm(5.2,2.59,hypot(x-p.x,d-p.d));
     p.fx.material.opacity=(.77+.21*sin(t*2.12))*(1.-.49*close);
     p.pillar.material.opacity=.54-.33*close;
     p.halo.material.opacity=.63-.44*close;
     p.charm.scale.setScalar((p.id===3?.46:.40)*(1+.22*close));
     const b=p.twinkle.geometry.attributes.position;
     for(let j=0;j<18;j++){
       let h=(j*.2954+t*.39)%1,a=2.767*j-.38*t,r=.7+.74*sin(h*PI);
       b.setXYZ(j,sin(a)*r,-1.12+h*3.28,cos(a)*r)
     }b.needsUpdate=true
   }
   p.pillar.visible=p.halo.visible=p.fx.visible=p.charm.visible=!g.found.includes(p.id);
 }
 for(let p of keys){
   let lit=g.song.includes(p.id);p.root.visible=abs(p.d-d)<82;
   const tick=4.4-g.puzzle-(.51+g.order.indexOf(p.id)*1.25);
   const ring=g.puzzle>0?span(tick,.07,.55,.28):0;
   const echo=p.pulse.value=ring*1.52+(lit?g.puzzle>0?.096:.71+.065*sin(t*3.1+p.id):0);
   p.fx.material.color.set(echo>.17?0xff8a2e:0x35bdff);
   p.light.base.visible=lit&&p.root.visible;p.fx.material.opacity=.24+.053*sin(t*2+p.id)+echo*.75;
   uni.echoes.value.setComponent(p.id,echo)
 }
 const signal=keys.reduce((p,q)=>p.pulse.value>=q.pulse.value?p:q);
 const beam=I.artifactLight;beam.intensity=0;
 if(d>228&&d<305){
   beam.color.set(signal.pulse.value>.17?0xff912e:0x53cfff);
   if(signal.pulse.value>.17){
      beam.position.set(signal.x+sin(signal.root.rotation.y)*1.08,signal.y+1.92,-signal.d+cos(signal.root.rotation.y)*1.08);
      beam.intensity=signal.pulse.value*14
   }else{
      beam.position.set(-6.2,11.14,-268.);beam.intensity=12.4
   }
 }
 gateUpdate(g);
 snare.visible=abs(d-bond.d)<56;
 if(snare.visible)loosen(g);
};
})();
