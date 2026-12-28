'use strict';
(()=>{
const I=Ice,{T,v,rgb,TAU,PI,sin,cos,min,max,rng,noise,mix,pow,abs,sm,geometry,mesh,group,std,surface}=I;
const rand=rng(6089),double=T.DoubleSide;
function relicMaterial(code,color,k=.73){
 const m=std(color,{roughness:k,side:double});
 I.materialShader(m,'handmade'+code,s=>'varying vec3 obj;\n'+s.replace('#include <begin_vertex>',`#include <begin_vertex>
 obj=position;`),s=>'varying vec3 obj;uniform sampler2D detail;\n'+s.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec2 face=vec2(obj.x+.57*obj.z,obj.y+.13*obj.z);
 vec4 a=texture2D(detail,face*.38);
 vec4 b=texture2D(detail,face*1.8+.063*a.rb);
 vec4 patina=texture2D(detail,face*vec2(.12,2.88)+a.bg*.055);
 vec4 fine=texture2D(detail,face*vec2(9.84,.79)+b.r*.09);
 diffuseColor.rgb*=.75+.23*b.g+.13*fine.b+.092*a.a;
 `+(code==='bone'?`
   float dark=smoothstep(.51,.75,.5*a.r+.3*patina.g+.2*patina.r);
   diffuseColor.rgb*=1.-dark*vec3(.28,.49,.63);
   diffuseColor.rgb*=.81+.39*patina.r;
   diffuseColor.rgb+=vec3(.06,.055,.03)*smoothstep(.8,.99,b.a);
 `:code==='flint'?`
   diffuseColor.rgb*=mix(vec3(.47,.59,.73),vec3(1.91,1.87,1.71),a.r);
   diffuseColor.rgb+=vec3(.14,.1,.06)*pow(1.-abs(b.r*.18+a.g-.61),32.);
 `:`
   diffuseColor.rgb*=.52+.64*a.r+.25*patina.r;
 `)+`
 totalEmissiveRadiance+=.12*diffuseColor.rgb;
 `).replace('#include <normal_fragment_maps>',`normal=normalize(normal+.146*(b.rgb-.5)+.072*(fine.rgb-.5));`))
 return m
}
const ivory=relicMaterial('bone',0xe0b87c,.59),sinew=relicMaterial('hide',0x8a4d2a);
const amber=relicMaterial('hide',0xce8531),pale=relicMaterial('hide',0xe7ce7c);
const flint=relicMaterial('flint',0x586770,.4);
const black=relicMaterial('hide',0x2d231b);
function spline(parent,points,radius,mat,n=32,steps=9){
 const curve=new T.CatmullRomCurve3(points.map(p=>v(...p))),f=curve.computeFrenetFrames(n,false);
 const g=surface(steps,n,(u,w,j,i)=>{
   let p=curve.getPointAt(w),r=typeof radius==='number'?radius:radius(w);
   p.addScaledVector(f.normals[i],cos(TAU*u)*r);p.addScaledVector(f.binormals[i],sin(TAU*u)*r);
   return [p.x,p.y,p.z]
 });
 return mesh(g,mat,parent,true)
}
function shape(list,thick,bevel,holes=[]){
 const p=new T.Shape(list.map(a=>new T.Vector2(...a)));p.holes.push(...holes);
 const g=new T.ExtrudeGeometry(p,{depth:thick,bevelEnabled:true,bevelSegments:3,curveSegments:20,steps:1,bevelThickness:bevel,bevelSize:bevel});
 g.translate(0,0,-thick*.5);
 return g
}
function handprint(){
 const root=new T.Group();
 const tex=I.canvasTexture(512,(c,n)=>{
   c.fillStyle='#d4b490';c.fillRect(0,0,n,n);
   for(let i=0;i<3;i++){
     const s=[.92,.74,.47][i];c.save();c.translate([149,314,348][i],[287,192,348][i]);
     c.rotate([-.32,.28,.53][i]);c.scale(s,s);c.lineCap='round';
     c.strokeStyle=c.fillStyle=['#97350f','#ae4121','#943317'][i];
     c.beginPath();c.ellipse(0,1,60,64,-.1,0,TAU);c.fill();
     const len=[77,104,124,112,81];
     for(let j=0;j<5;j++){
       let x=-44+29*(j-1),y=-20;
       if(!j){x=-42;y=8}
       c.lineWidth=j===4?21:27;c.beginPath();c.moveTo(x,y);
       let px=x+(j-2.55)*12-(j?0:24),py=y-len[j];
       c.quadraticCurveTo((x+px)/2,y-len[j]*.5-3,px,py);c.stroke();
     }
     c.globalAlpha=.69;c.beginPath();c.moveTo(-38,36);c.lineTo(34,36);c.lineTo(29,113);c.lineTo(-29,105);c.fill();
     c.restore()
   }
   for(let i=0;i<18596;i++){
     c.fillStyle=rand()<.6?'#dfbe9130':'#260f051d';
     c.fillRect(rand()*n,rand()*n,rand()*4.6,rand()*3.33)
   }
 });
 const slab=relicMaterial('ochre',0xffffff);
 slab.map=tex;
 const geo=shape([[-.86,-.24],[-.73,-.51],[-.45,-.68],[.39,-.72],[.83,-.41],[.87,-.07],[.65,.52],[.04,.714],[-.36,.69],[-.79,.39]],.165,.077);
 const p=geo.attributes.position,uv=geo.attributes.uv;
 for(let j=0;j<p.count;j++){
   let x=p.getX(j),y=p.getY(j),z=p.getZ(j);
   uv.setXY(j,.5+x*.499,.5+y*.558);
   p.setXYZ(j,x+.04*noise(y*11,z*4.2),y+.08*noise(x*7,z*6),z+.107*(noise(x*3.8,y*4.5)-.52))
 }
 geo.computeVertexNormals();mesh(geo,slab,root);return root
}
function bundle(){
 const root=new T.Group();
 for(let i=0;i<24;i++){
   const x=.39*(rand()-.5),z=.326*(rand()-.5),l=.61+.45*rand(),bend=(rand()-.58)*.97;
   let X=x+bend;
   spline(root,[[x*1.93,-.74-.21*rand(),z*1.42],[.71*x,-.18,.58*z],[x,.42,z],[X,l,z*1.31]],w=>.016*(1.-.52*w),rand()>.5?amber:pale,15,5);
   if(i%2)for(let j=0;j<11;j++){
     let a=j*2.42+i,u=X+.035*sin(a),t=z*1.31+.04*cos(a);
     const p=mesh(new T.SphereGeometry(.027,7,5),j%3?pale:amber,root);
     p.position.set(u+(j-4)*.024*bend,l+(j-5)*.021,t);p.scale.y=2.71;p.rotation.z=-bend*.86+.35*sin(a);p.rotation.x=.48*cos(a)
   }
 }
 let ring=[];for(let i=0;i<81;i++){let a=i*.38;ring.push([.177*sin(a),-.24+i*.0028,.141*cos(a)])}
 spline(root,ring,.023,sinew,93,7);spline(root,[[0,-.14,.145],[.11,-.23,.154],[.28,-.39,.174],[.36,-.65,.253]],.014,sinew);
 root.rotation.z=-.43;return root
}
function tusk(){
 const root=new T.Group();
 const c=new T.CatmullRomCurve3([v(-1,.19,-.16),v(-.58,-.14,-.079),v(0,-.33,.029),v(.63,-.17,.12),v(1.02,.3,.21)]);
 const n=72,h=40,b=c.computeFrenetFrames(n,false);
 const tube=surface(h,n,(u,w,j,i)=>{
   let t=u*TAU,dist=mix(.296,.019,pow(w,1.34));
   let cut=pow(1-w,18)*(.041+.088*noise(cos(t)*8,sin(t)*8));
   const p=c.getPointAt(w).addScaledVector(b.tangents[i],cut);
   p.addScaledVector(b.normals[i],cos(t)*dist);p.addScaledVector(b.binormals[i],sin(t)*dist);
   return [p.x,p.y,p.z]
 });
 mesh(tube,ivory,root);
 const pos=tube.attributes.position;
 let cap=surface(h,12,(u,w,j,i)=>{
   const q=v().fromBufferAttribute(pos,j);
   const a=q.lerp(c.getPointAt(.045),w*.999);
   return [a.x,a.y,a.z];
 });
 mesh(cap,relicMaterial('bone',0xc39056),root);
 for(let j=0;j<6;j++){
   let line=[];
   for(let k=0;k<=32-4*j;k++){
     let q=v().fromBufferAttribute(pos,k*(h+1)+(j*7+2+Math.floor(k*.16))%h);
     line.push([q.x,q.y,q.z])
   }
   spline(root,line,u=>.0043*(1.-.97*u),sinew,24,6)
 }
 root.rotation.z=.24;return root
}
function needle(){
 const root=new T.Group(),hole=new T.Path();
 hole.absellipse(0,.824,.026,.096,0,TAU,false,0);
 const geo=shape([[-.002,-1.12],[-.046,-.14],[-.065,.756],[-.054,.961],[0,1.008],[.047,.978],[.066,.78],[.045,-.1]],.018,.013,[hole]);
 mesh(geo,ivory,root);
 spline(root,[[.33,.086,.138],[.24,.52,.225],[.17,.75,.219],[0,.842,0],[-.12,.89,-.16],[-.389,.635,-.18],[-.277,.212,-.032],[.41,-.18,.136],[.61,-.43,.12]],.012,sinew,69,7);
 root.rotation.z=-.936;return root
}
function flake(){
 const root=new T.Group(),n=24;
 let p=[.007,.103,.257,-.042,.12,-.129],ix=[],ring=[];
 for(let i=0;i<n;i++){
   let a=TAU*i/n,t=cos(a),u=sin(a);
   const x=(.69-.22*t)*u*(.88+rand()*.157),y=.96*t+.035*rand(),z=(rand()-.6)*.061;
   ring.push(p.length/3);
   p.push(x,y,z,x*.725,y*.806,.054+.115*rand(),x*.76,y*.778,-.058-.066*rand())
 }
 for(let j=0;j<n;j++){
   let l=ring[j],k=ring[(j+1)%n];
   ix.push(l,l+1,k+1,k+1,k,l,l+1,0,k+1,l,k,k+2,k+2,l+2,l,l+2,k+2,1)
 }
 let geo=geometry(p,ix).toNonIndexed();geo.computeVertexNormals();mesh(geo,flint,root);
 root.rotation.z=-.53;return root
}
function charm(){
 const root=new T.Group(),hole=new T.Path();
 hole.absarc(-.18,.47,.097,0,TAU,false);
 const rock=shape([[-1,-.27],[-.942,.13],[-.71,.422],[-.242,.662],[.16,.68],[.42,.54],[.66,.52],[.85,.37],[.91,.16],[.87,-.36],[.972,-.467],[1.05,-.43],[.98,-.63],[.77,-.626],[.666,-.44],[.589,-.07],[.461,-.12],[.431,-.668],[.152,-.668],[.161,-.202],[-.19,-.257],[-.523,-.203],[-.573,-.653],[-.854,-.648],[-.77,-.116]],.246,.038,[hole]);
 mesh(rock,ivory,root);
 for(let s of [-1,1]){
   spline(root,[[-.68,.134,.16*s],[-.51,-.019,.16*s],[-.18,-.08,.16*s],[-.053,.062,.16*s],[-.146,.189,.16*s],[-.29,.143,.16*s],[-.251,.06,.16*s]],.0135,sinew,32,5);
   const eye=mesh(new T.SphereGeometry(.045,12,8),black,root);eye.position.set(.648,.242,s*.157);
   spline(root,[[.372,.379,.152*s],[.146,.353,.162*s],[.09,.106,s*.162],[.225,-.018,s*.162],[.372,.079,s*.162]],.016,sinew,16,5);
   spline(root,[[.58,.082,s*.153],[.764,-.08,s*.196],[1.064,-.131,s*.2],[1.27,.034,s*.181]],w=>.061*(1.-.946*w),ivory,23,9)
 }
 const strap=[[-.18,.47,-.226],[-.18,.47,0],[-.18,.47,.226],[-.164,.76,.246],[-.121,.938,.136],[-.074,.993,.0],[-.09,.918,-.143],[-.143,.745,-.239],[-.18,.47,-.226]];
 spline(root,strap,.027,sinew,52,8);
 return root
}
I.artifacts=[handprint,bundle,tusk,needle,flake,charm].map((create,j)=>{
 let shape=create(),obj=new T.Group();obj.add(shape);
 const box=new T.Box3().setFromObject(shape),ctr=box.getCenter(v());shape.position.sub(ctr);
 obj.scale.setScalar(1.93/max(...box.getSize(v()).toArray()));
 obj.name='Field object '+j;return obj
});
})();
