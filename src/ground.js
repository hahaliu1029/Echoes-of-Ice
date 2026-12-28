'use strict';
(()=>{
const {T,world,uni,v,TAU,sin,cos,fb,ridge,noise,rng,height,road,width,alt,inCave,lakeY,sm,mix,min,max,abs,sqrt,pow,clamp,exp,span,geometry,surface,std,mesh,materialShader,defs,uniform}=Ice;
const vertex=s=>`varying vec3 wp,wn;\n`+s.replace('#include <project_vertex>',`#include <project_vertex>
vec4 wLocation=vec4(transformed,1.);
#ifdef USE_INSTANCING
wLocation=instanceMatrix*wLocation;
#endif
wp=(modelMatrix*wLocation).xyz;
wn=inverseTransformDirection(transformedNormal,viewMatrix);`);
const header=defs+`
varying vec3 wp,wn;
uniform sampler2D ambientMask,cracks;
uniform vec3 echoes;
vec4 stone(vec3 p){
 vec3 w=abs(normalize(wn));
 w*=w;w*=w;w/=max(.001,w.x+w.y+w.z);
 return texture2D(detail,p.yz)*w.x+texture2D(detail,p.zx)*w.y+texture2D(detail,p.xy)*w.z;
}
float ring(vec3 p){
 float d=abs(distance(echoOrigin.xz,p.xz)-echoRad);
 return exp(-d*2.)*(1.-smoothstep(28.,46.,echoRad));
}
`;
const end=s=>s.replace('#include <shadowmap_pars_fragment>',soften)
 .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap','iceShadow( directionalShadowMap'))
 .replace('#include <opaque_fragment>',`
outgoingLight+=ring(wp)*vec3(.88,.56,.22);
outgoingLight=air(outgoingLight,wp);
#include <opaque_fragment>`).replace('#include <fog_fragment>','');
// Filter directional shadows on the snow. Deep occluders get a larger
// penumbra, while feet, tusks and stones touching the snow keep a crisp edge.
uni.shadowQuality=uniform(1);
const soften=`
 #include <shadowmap_pars_fragment>
 uniform float shadowQuality;
 #ifdef USE_SHADOWMAP
 float iceShadow(sampler2D map, vec2 size, float bias, float radius, vec4 coord){
  if(shadowQuality<.5)return getShadow(map,size,bias,radius,coord);
  vec3 p=coord.xyz/coord.w;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>=.5||p.z>1.)return 1.;
  p.z+=bias;
  vec2 stepSize=1./size;
  float block=0.,wt=0.;
  vec2 v=vec2(.00314,.001668);
  mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
  for(int i=0;i<9;i++){
    float sampleZ=unpackRGBAToDepth(texture2D(map,p.xy+v*sqrt(float(i)*.125)));
    float d=clamp((p.z-sampleZ)*199.,0.,23.);
    float a=smoothstep(.008,.119,d);
    block+=a*d;wt+=a;
    v=spin*v;
  }
  float gap=block/max(.063,wt),extent=clamp(gap*.01263,.021,.216);
  float visibility=0.;
  v=vec2(.967,.253);
  for(int j=0;j<21;j++){
    vec2 d=v*(extent/52.)*sqrt((float(j)+.23)/21.);
    visibility+=texture2DCompare(map,p.xy+d,p.z);
    v=spin*v;
  }
  return mix(visibility/21.,1.,smoothstep(.413,.496,edge));
 }
 #endif
`;
// A shallow snow shelf must not cover the water in a new hole. Only the
// displayed bed bends down, leaving height queries and movement unchanged.
uni.lakeCut=uniform(v());
function earth(type){
 const rock=type==='rock',ice=type==='ice',pressed=type==='pressed';
 const mat=std(0xffffff,{roughness:ice?.22:.85});
 const terrainV=pressed?s=>'attribute vec4 imprint,padSense;uniform vec3 actor;varying vec2 pressed;varying vec4 stampFrame;\n'+vertex(s)
 .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
   float influence=1.-smoothstep(5.36,7.51,distance(position.xz,actor.xz));
   objectNormal+=influence*vec3(imprint.z,0.,imprint.w)*objectNormal.y;`)
 .replace('#include <begin_vertex>',`#include <begin_vertex>
   pressed=influence*imprint.xy;stampFrame=padSense;
   transformed.y+=pressed.x;`):vertex;
 const trackHead=pressed?`varying vec2 pressed;
 varying vec4 stampFrame;
 float slot(vec2 p,vec4 e){
    return (length((p-e.xy)/e.zw)-1.)*min(e.z,e.w);
 }
 float microFoot(vec2 p,float kind){
   p.x=abs(p.x);
   if(kind>0.){
     float toe=min(slot(p,vec4(.021,.057,.0155,.021)),slot(p,vec4(.051,.032,.015,.021)));
     float heel=min(slot(p,vec4(0.,-.022,.045,.021)),slot(p,vec4(.025,-.042,.017,.015)));
     float tip=slot(p,vec4(.020,.086,.003,.009));
     return min(min(heel,toe),tip);
   }
   return min(slot(vec2(p.x+.071*p.y,p.y),vec4(.033,.011,.023,.072)),slot(p,vec4(.039,-.083,.0115,.017)));
 }
 `:'';
 const trackFrag=pressed?`
   float cavity=smoothstep(.001,.047,-pressed.x),edge=smoothstep(.001,.022,pressed.x);
   diffuseColor.rgb*=vec3(1.)+edge*.089-cavity*vec3(.587,.474,.27);
   float range=length(stampFrame.xy);
   if(abs(stampFrame.z)>.95&&stampFrame.w<.132&&stampFrame.w-range<.012){
      float close=(1.-smoothstep(3.04,6.155,length(wp-cameraPosition)))*(1.-smoothstep(.089,.121,stampFrame.w));
      float notch=microFoot(stampFrame.xy,stampFrame.z);
      float rim=exp(-abs(notch-.003)*402.);
      float k=1.-smoothstep(-.006,.002,notch);
      diffuseColor.rgb*=1.+close*(.18*rim-vec3(.485,.422,.313)*k+.163*(1.-k)*cavity);
   }
   float reach=1.-smoothstep(0.,5.42,abs(distance(wp,echoOrigin)-echoRad+.9));
   totalEmissiveRadiance+=reach*max(0.,pressed.y)*vec3(2.84,1.16,.211);
   totalEmissiveRadiance+=max(0.,-pressed.y)*storm*vec3(1.11,.411,.057)*(.58+reach*.57);
 `:'';
 const terrainCut=rock||ice?terrainV:s=>'uniform vec3 lakeCut;\n'+terrainV(s).replace('#include <project_vertex>',`
   if(lakeCut.z>.5){
     float w=1.-smoothstep(1.22,2.24,distance(transformed.xz,lakeCut.xy));
     transformed.y=mix(transformed.y,min(transformed.y,-.172),w);
   }
   #include <project_vertex>`);
 return materialShader(mat,type,terrainCut,s=>trackHead+header+end(s).replace('#include <color_fragment>',`
 `+(rock?'clipForView(wp);':'')+`
 vec3 n=normalize(wn);
 vec3 V=normalize(cameraPosition-wp);
 vec2 u=wp.xz;
 vec4 l=texture2D(detail,u*.022);
 vec4 b=texture2D(detail,u*.114);
 vec4 a=texture2D(detail,u*.647);
 vec4 flakes=texture2D(detail,u*1.09);
 vec4 st=stone(wp*vec3(.16,.32,.16)+b.r*.026);
 float rim=pow(1.-max(0.,dot(n,V)),3.);
 float drift=smoothstep(.31,.76,b.r*.52+.26*l.g+.22*l.r);
 float snow=smoothstep(`+(rock?'.37,.59':'.58,.86')+`,n.y+.32*(st.r-.5)+.16*(st.b-.5)+.17*(b.g-.5)+.23*(l.r-.5));
 float veins=texture2D(detail,vec2(wp.x*.018+wp.z*.013,wp.y*.83+wp.x*.043+st.r*.26)).r;
 vec3 rockC=mix(vec3(.026,.044,.069),vec3(.239,.258,.285),smoothstep(.12,.94,st.r*.62+st.b*.24+.14*l.g));
 rockC*=.6+.28*veins+st.g*.49+.18*st.a;
 `+(rock?`
 vec4 strata=stone(wp*vec3(.58,1.02,.41)+st.rgb*.037);
 float joint=fract((wp.y+.15*wp.z-.25*wp.x)*1.08+.17*st.r+.18*strata.r+.04*strata.b);
 float fissure=(1.-smoothstep(.01,.085,min(joint,1.-joint)))*smoothstep(.25,.63,st.g);
 float quartz=smoothstep(.57,.76,strata.g+.087*veins);
 rockC*=.62+strata.r*.69+.29*strata.b;
 rockC+=vec3(.078,.049,.024)*quartz+vec3(.018,.022,.029)*smoothstep(.66,.79,strata.b);
 rockC*=1.-.62*fissure;
 rockC=mix(rockC,vec3(.41,.52,.67),.47*smoothstep(.57,.82,strata.r*st.g+.22*n.y));
 `:'')+`
 vec3 snowC=mix(vec3(.274,.473,.693),vec3(.91,.951,1.),.19+.67*drift+.3*(b.g-.45));
 snowC*=.87+.14*b.b+.089*a.g+.057*a.a;
 // Wind-carved snow. Elongated lobes have a sharper lip on the lee side.
 // Displace the ridges with two spatial frequencies so they split and fade.
 vec2 crust=vec2(.035*u.x-.0071*u.y,.095*u.y+.015*u.x);
 crust+=.118*(l.gb-.5)+.014*(b.gr-.5);
 vec2 swerve=crust*1.68+.044*texture2D(detail,crust*.54).rg;
 vec3 ripple=texture2D(detail,swerve).rgb;
 float g=ripple.g*.68+ripple.r*.32;
 float scud=texture2D(detail,vec2(u.x*.17+.034*u.y,.384*u.y-.029*u.x)+.057*b.gr+.057*l.r).g;
 float furrow=mix(g,scud,.34);
 float bank=smoothstep(.28,.70,l.r+.17*b.g-.08)*(.68+.32*drift);
 float lip=smoothstep(.455,.61,g+.027*scud);
 float next=texture2D(detail,swerve+vec2(.003,.007)).g;
 float relief=clamp((next-ripple.g)*1.78,-.27,.24);
 snowC*=.94+.116*furrow+bank*((lip-.57)*.174+relief*.48);
 snowC+=bank*vec3(.014,.021,.032)*smoothstep(.44,.64,ripple.b-.21*g);
 float dirt=texture2D(ambientMask,(vec2(wp.x,-wp.z)+vec2(78.,58.))/vec2(156.,624.)).r;
 float gravel=smoothstep(.71,.87,b.g+.13*a.b+.18*(1.-dirt))*(1.-dirt);
 snowC=mix(snowC,vec3(.16,.15,.14)+.19*a.b,gravel);
 snowC*=mix(vec3(.18,.275,.438),vec3(1.),dirt);
 `+(ice?`
 float axial=dot(n,V);
 float cracks=pow(1.-abs(veins-.49),19.)*.42;
 vec3 blue=mix(vec3(.008,.14,.24), vec3(.05,.56,.71),st.r*.82+.24*st.b);
 blue*=.85+st.g*.39;
 rockC=blue+vec3(.15,.36,.42)*(rim+cracks+pow(st.b,4.));
 totalEmissiveRadiance=blue*(.13+rim+cracks*.36+st.r*.24)*(1.-snow);
 `:'')+`
 `+(pressed?'snow=max(snow,.986*smoothstep(.0005,.008,abs(pressed.x)));':'')+`
 diffuseColor.rgb=mix(rockC,snowC,snow);
 float sheen=0.;
 float iceRoom=roof(wp);
 // Keep the meltwater under the actual ceiling, independently of the eye.
 if(iceRoom>.001){
   // Snow survives on the higher parts of the irregular floor. Pool ice reflects
   // the broad openings overhead, with thin, displaced fractures underneath.
   vec4 varve=texture2D(detail,wp.xz*.068+vec2(.16*l.g,.057*l.r));
   float bed=varve.r*.63+l.g*.31+.16*a.r+.32*(1.-n.y);
   sheen=iceRoom*(1.-smoothstep(.493,.669,bed))*dirt;
   vec3 ref=reflect(-V,normalize(n+.052*(varve.rgb-.5)+.056*(a.gbr-.52)));
   vec2 q=wp.xz+ref.xz*8./(.16+max(ref.y,0.));
   vec3 ore=mix(vec3(.003,.026,.052),vec3(.023,.083,.146),varve.g);
   float veins2=texture2D(cracks,fract(wp.xz*.011+.54)).r;
   diffuseColor.rgb=mix(diffuseColor.rgb,ore+vec3(.17,.43,.71)*veins2,sheen);
   float ripples=texture2D(detail,q*.028+.025*varve.rg).r;
   float windowRay=smoothstep(295.,312.,-q.y)+1.-smoothstep(218.,231.,-q.y);
   totalEmissiveRadiance+=vec3(.564,.841,.96)*windowRay*sheen*(.047+.76*rim)*(.41+ripples);
   float bay=exp(-.023*dot(q-vec2(-3.,-269.),q-vec2(-3.,-269.)));
   bay+=.86*exp(-.032*dot(q-vec2(7.,-254.),q-vec2(7.,-254.)));
   totalEmissiveRadiance+=sheen*(.21+.79*rim)*vec3(.038,.47,.741)*(.52*pow(ripples*1.8,2.)+bay);
   float shaft=exp(-.226*pow(abs(wp.x+6.2),2.)-.058*pow(abs(wp.z+268.),2.))+
     exp(-.201*pow(abs(wp.x-7.67),2.)-.087*pow(abs(wp.z+259.),2.));
   totalEmissiveRadiance+=iceRoom*vec3(.103,.64,.91)*shaft*(.42+.47*varve.g);
   vec2 rA=u-vec2(4.2,-265.),rB=u-vec2(-12.3,-264.),rC=u-vec2(-3.3,-274.1);
   vec3 reach=vec3(dot(rA,rA),dot(rB,rB),dot(rC,rC));
   vec3 lights=exp(-reach*.09);
   totalEmissiveRadiance+=iceRoom*(vec3(.012,.174,.243)*dot(lights,vec3(.84))+
     vec3(1.14,.43,.082)*dot(lights,echoes))*(.52+.41*varve.g)*(.68+.32*dirt);
 }
`+trackFrag).replace('#include <normal_fragment_maps>',`
 vec3 pert=vec3(a.g-.49,0.,a.r-.49)*.054+vec3(b.g-.5,0.,b.r-.5)*.117+vec3(st.gb-.5,st.r-.5)*(.35-.3*snow);
 pert+=snow*bank*vec3(.185*relief,.0,-.387*relief);
 normal=normalize(normal+mat3(viewMatrix)*pert);
`).replace('#include <lights_physical_fragment>',`
 float glint=smoothstep(.896,.992,flakes.a)*snow*(.33+.67*pow(max(0.,dot(reflect(-V,n),sunDir)),3.));
 glint+=smoothstep(.968,1.,texture2D(detail,wp.xz*.324).a)*snow*.91;
 totalEmissiveRadiance+=glint*vec3(2.85,2.36,1.75)*(1.-iceRoom)*(1.-storm)*(1.-night*.8);
 roughnessFactor=mix(mix(roughnessFactor,.76,snow),.19,sheen);
 #include <lights_physical_fragment>`))
}
Ice.rock=earth('rock');
uni.echoes=uniform(v());
const ground=earth('snow');
const chunks=[];
for(let k=-1;k<=10;k++){
 let d0=k*54;
 for(let side=-1;side<=1;side++){
 const res=side===0?165:24,g=surface(res,90,(u,w)=>{
  const x=side===0?(u-.5)*114:side*57+(side>0?u:u-1)*128,d=d0+w*54;
  let y=height(x,d);
  return [x,y,-d]
 });
 const m=mesh(g,ground,world,false);
 chunks.push({m,d:d0+27});
 }
}
Ice.pressSurface={chunks:chunks.filter((_,i)=>i%3===1).map(c=>c.m),material:earth('pressed')};
// Share edge normals between independently culled strips of snow.
{
 const edges=new Map();
 for(const {m} of chunks){
   const p=m.geometry.attributes.position,n=m.geometry.attributes.normal,cols=p.count/91;
   for(let j=0;j<91;j++)for(let i=0;i<cols;i++){
     if(i!==0&&i!==cols-1&&j!==0&&j!==90)continue;
     let idx=j*cols+i;
     const k=p.getX(idx).toFixed(3)+':'+p.getZ(idx).toFixed(3);
     if(!edges.has(k))edges.set(k,[]);
     edges.get(k).push([n,idx])
   }
 }
 const normal=v(),tmp=v();
 for(let group of edges.values())if(group.length>1){
   normal.set(0,0,0);
   for(let [buf,i] of group)normal.add(tmp.fromBufferAttribute(buf,i));
   normal.normalize();
   for(let [buf,i] of group)buf.setXYZ(i,normal.x,normal.y,normal.z)
 }
}
// Interpolate the exact two rendered triangles, including the frozen lake plane.
const bed=(x,d)=>{
 if(x<=-57||x>=57||d<=-54||d>=594)return floorFallback(x,d);
 const u=(x+57)*165/114,w=d*90/54,row=Math.floor(w),i=Math.floor(u),k=Math.floor(row/90);
 const a=u-i,b=w-row,q=(row-k*90)*166+i,p=chunks[(k+1)*3+1].m.geometry.attributes.position;
 const y=a+b<=1?p.getY(q)*(1-a-b)+p.getY(q+1)*a+p.getY(q+166)*b:p.getY(q+167)*(a+b-1)+p.getY(q+1)*(1-b)+p.getY(q+166)*(1-a);
 return y
};
Ice.floorY=(x,d)=>Math.max(lakeY,bed(x,d));
// Bake the actual bed of the lake from the exact collision triangles.
// A shallow shelf turns white and breaks into frosted islands near shore.
{
 const n=384,data=new Uint8Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   data[x+n*y]=255*clamp(.89+(bed(((x+.5)/n-.5)*115,157+((y+.5)/n-.5)*115)-lakeY)*2.29);
 }
 const t=new T.DataTexture(data,n,n,T.RedFormat);
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 uni.shallowness=uniform(t)
}
function floorFallback(x,d){return Math.max(height(x,d),lakeY)}
Ice.groundVisibility=d=>{
 const focus=Ice.photo?.active||Ice.settings.quality==='high';
 uni.shadowQuality.value=(Ice.settings.quality==='low'||Ice.lightPass)&&!focus?0:1;
 for(let c of chunks)c.m.visible=abs(d-c.d)<(uni.storm.value>.9?112:220);
 for(let m of terrainTiles){
  const {fine,low,keep}=m.userData.mountain;
  m.geometry.setIndex(focus||keep?fine:low)
 }
};
const mountMat=new T.ShaderMaterial({side:T.FrontSide,uniforms:uni,
 vertexShader:`varying vec3 wp,wn;void main(){wp=position;wn=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:header+`
 void main(){
  vec3 n=normalize(wn);
  if(n.y<0.)n*=-1.;
  vec3 p=wp*vec3(.014,.033,.014);
  vec4 a=stone(p);
  vec4 b=stone(p*3.2);
  vec4 c=stone(p*.24);
  n=normalize(n+(a.rgb-.46)*.66+(b.rgb-.5)*.36);
  float sun=dot(sunDir,n);
  float snow=smoothstep(.45,.78,n.y+.20*(a.g-.5)+.22*(b.g-.4)+.23*(c.g-.6)+.25*smoothstep(59.,200.,wp.y));
  float lit=smoothstep(-.02,.12,sun)*(.47+.43*sun+.15*a.g);
  vec3 base=mix(vec3(.049,.095,.154)*(.45+a.g),vec3(.63,.77,.95),snow);
  vec3 color=base*(mix(vec3(.17,.30,.52),vec3(.058,.107,.235),night)+mix(vec3(2.16,1.08,.53),vec3(.16,.26,.42),night)*lit);
  float dist=length(cameraPosition-wp);
  vec3 rd=normalize(wp-cameraPosition);
  float mist=smoothstep(30.,690.,dist)*.71+.54*exp(-max(0.,wp.y-25.)*.021);
  float glow=pow(max(0.,dot(rd,sunDir)),12.)*(1.-night);
  vec3 sky=mix(vec3(.26,.51,.78),vec3(.043,.117,.215),night)+glow*vec3(.65,.28,.12);
  color=mix(color,sky,min(.9,mist));
  color+=vec3(1.35,.63,.18)*pow(max(0.,dot(rd,sunDir)),83.)*(1.-night);
  gl_FragColor=vec4(throughPortal(mix(color,vec3(.31,.44,.58),storm)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
function peak(x,d){
 let w=noise(x*.014,d*.018),u=x+37*(fb(x*.008,d*.008,4)-.5),z=d+30*(w-.45);
 let f=fb(u*.006,z*.006),rr=ridge(u*.007,z*.006,7);
 let deep=max(abs(x)/1.21,abs(d-235)-239);
 let base=sm(53,154,deep), high=sm(132,360,deep);
 let shape=41+47*f+49*rr;
 let s=(.41+fb(u*.004-15,z*.004)*.71+rr*.21);
 let val=(1-.65*exp(-pow((x-138)/80,2))*sm(450,600,d));
 return (-13+base*(shape*.84)*s+high*(shape*.80+61*(f-.42))*s)*val
}
const terrainTiles=[];
for(let j=0;j<8;j++)for(let i=0;i<6;i++){
 const north=j*200-550,east=i*200-600;
 const res=(i===0||i===5||j===0||j===7)?49:103;
 const g=surface(res,res,(u,w)=>{
   let x=east+200*u,d=north+200*w;
   return [x,peak(x,d),-d]
 });
 // Retain *all* shared boundary vertices. The interior can be drawn
 // with fewer indices without opening cracks between mountain tiles.
 const coarse=[];
 const K=res+1,N=res,step=res>50?2:3;
 const add=(a,b,c)=>coarse.push(a,b,c);
 for(let j=0;j<N;j+=step)for(let i=0;i<N;i+=step){
   const right=min(N,i+step),top=min(N,j+step);
   const a=j*K+i,b=j*K+right,c=top*K+right,d=top*K+i;
   if(i===0||right===N||j===0||top===N){
     if(right-i<2||top-j<2){
       for(let z=j;z<top;z++)for(let x=i;x<right;x++){let t=z*K+x;add(t,t+1,t+K);add(t+K,t+1,t+K+1)}
     }else{
       let mid=(j+1)*K+i+1;
       if(!j)for(let k=a;k<b;k++)add(k,k+1,mid);else add(a,b,mid);
       if(right===N)for(let k=b;k<c;k+=K)add(k,k+K,mid);else add(b,c,mid);
       if(top===N)for(let k=c;k>d;k--)add(k,k-1,mid);else add(c,d,mid);
       if(!i)for(let k=d;k>a;k-=K)add(k,k-K,mid);else add(d,a,mid)
     }
   }else{add(a,b,d);add(d,b,c)}
 }
 const geo=mesh(g,mountMat,world,false);geo.renderOrder=500;
 const fine=g.index,low=new T.Uint16BufferAttribute(coarse,1);
 // The outermost summits dominate the skyline. Retain their fine ridges
 // in precise photographs and on the highest quality setting.
 const keep=res<50&&north>349;
 if(!keep)g.setIndex(low);
 geo.userData.mountain={fine,low,keep};
 terrainTiles.push(geo);
}
// Fractures are drawn once at startup. They remain locked to world coordinates at every mip level.
const lakeMat=std(0xaddfff,{roughness:.43,metalness:0});
const random=rng(20251);
const veins=Ice.canvasTexture(2048,(ctx,N)=>{
 ctx.fillStyle='#000';ctx.fillRect(0,0,N,N);
 ctx.lineCap='round';ctx.lineJoin='round';
 function crack(x,y,a,width,steps,depth){
   let pts=[[x,y]],heading=a;
   for(let i=1;i<=steps;i++){
      const d=(.64+random()*.55)*(depth?34:16);
      a=mix(a,heading,.27)+(random()-.5)*.29;
      if(depth&&random()<.089){heading+=(random()-.5)*1.34;a=heading}
      x+=sin(a)*d;y+=cos(a)*d;
      pts.push([x+(random()-.5)*3,y+(random()-.5)*3]);
      if(depth&&random()<.175)crack(x,y,a+(random()>.5?1:-1)*(.58+.52*random()),width*.5,3+17*random(),depth-1);
      if(x<-210||y<-210||x>N+210||y>N+210)break;
   }
   const k=.45+.55*random();
   function stroke(w,alpha,rough){
    ctx.strokeStyle='rgba(255,255,255,'+alpha*k+')';
    for(let j=1;j<pts.length;j++){
      const [u,v]=pts[j],[l,m]=pts[j-1];
      ctx.beginPath();ctx.moveTo(l,m);ctx.lineTo(.5*(l+u)+rough*(random()-.5),.5*(v+m)+rough*(random()-.5));ctx.lineTo(u,v);
      const edge=depth?min(j,pts.length-j):pts.length-j;
      ctx.lineWidth=w*(.11+.89*sm(0,4.67,edge));ctx.stroke()
    }
   }
   stroke(width*5,.092,4.4);stroke(width*1.32,.57,1.43);stroke(max(.45,width*.47),.98,.79)
 }
 for(let i=0;i<105;i++){
    let a=random()*6.28,l=.78+random()*2.57;
    crack(N*random(),N*random(),a,l,11+random()*32,1)
 }
 for(let i=0;i<510;i++){
  const x=N*random(),y=N*random();
  let r=1.2+random()*7;
  for(let n=0;n<12;n++){
   ctx.fillStyle='rgba(255,255,255,'+(.07+random()*.25)+')';ctx.beginPath();ctx.ellipse(x+r*(random()-.5)*4,y+r*(random()-.5)*3,r,r*.97,0,0,6.29);ctx.fill();r*=.82
  }
 }
});
veins.colorSpace=T.NoColorSpace;veins.anisotropy=4;
uni.cracks=uniform(veins);uni.iceMap=uniform(null);uni.iceMatrix=uniform(new T.Matrix4());uni.mirror=uniform(0);
uni.breaking=uniform(new T.Vector3(0,0,0));
materialShader(lakeMat,'lake',vertex,s=>header+`uniform sampler2D iceMap,shallowness,fissures;uniform mat4 iceMatrix;uniform float mirror,failureClock;\n`+end(s)
 .replace('#include <color_fragment>',`
  vec3 V=normalize(cameraPosition-wp);
  vec4 a=texture2D(detail,wp.xz*.044),b=texture2D(detail,wp.xz*.46);
  vec2 q=vec2(wp.x,-wp.z-157.)/115.+.5;
  vec2 slope=vec2(-V.x,V.z)*inversesqrt(1.71-dot(V.xz,V.xz));
  vec4 milk=texture2D(detail,wp.xz*.124+vec2(.033,-.026)*a.r);
  float near=1.-smoothstep(14.,44.,distance(cameraPosition,wp));
  vec2 faultUV=q+.00053*(milk.rg-.53);
  float shallow=texture2D(cracks,faultUV).r;
  float lower=texture2D(cracks,faultUV+slope*.00278+b.rg*.00019).r;
  float strata=texture2D(cracks,faultUV+slope*.00137+b.gb*.00026).r;
  float seams=shallow*.81+.31*lower+.39*strata;
  float lipGlint=0.,cut=0.,bubbles=0.,grain=0.;
  if(near>.001){
    vec2 wuv=vec2(wp.x,-wp.z);
    vec2 lip=wuv*.087+.013*(a.gr-.5)+.0016*(b.rg-.5);
    vec2 bending=slope*.0117;
    vec3 rimA=texture2D(fissures,lip).rgb;
    vec3 rimB=texture2D(fissures,lip+bending*.54).rgb;
    vec3 rimC=texture2D(fissures,lip+bending*1.02).rgb;
    vec3 face=texture2D(fissures,lip+bending*.2).rgb;
    vec3 frag=texture2D(fissures,mat2(.6,-.8,.8,.6)*wuv*.29+vec2(.06,-.11)*slope).rgb;
    float k=smoothstep(.29,.69,a.g+.4*(b.g-.5));
    grain=near*(texture2D(detail,wuv*.685).a-.5);
    lipGlint=(rimA.r*.78+rimB.r*.33+frag.r*.24)*near;
    cut=(.91*rimB.g+.46*rimC.g+.83*face.g+.47*rimA.g+.195*frag.g)*near;
    // Bubbles get farther apart as the line of sight becomes oblique.
    vec2 pocket=lip+vec2(.216,-.331)+bending*.96;
    vec2 vent=mat2(.6,-.8,.8,.6)*(wuv*.117+slope*.018);
    vec2 stream=texture2D(detail,lip*6.4).rg-.5;
    float ca=texture2D(fissures,vent).b;
    float cb=texture2D(fissures,pocket+stream*.009).b;
    float cluster=texture2D(fissures,vent*1.019+vec2(.019,0.)+stream*.0072).b;
    bubbles=near*(.16+k)*(.74*rimA.b+.21*face.b+.52*ca+.41*cb+.32*cluster+.49*frag.b);
    seams*=.71+.43*b.g;
  }
  float rim=pow(1.-max(0.,V.y),2.32);
  vec2 offsets=abs(vec2(wp.x)-texture2D(safe,vec2((-wp.z+.5)/256.,.5)).rg*60.+30.);
  float gap=min(offsets.x-5.11,offsets.y-2.92+9.*(1.-smoothstep(125.,128.,-wp.z)*smoothstep(0.,3.,173.+wp.z)));
  float shoal=smoothstep(115.,122.,-wp.z)*(1.-smoothstep(191.,198.,-wp.z));
  float edge=gap+1.62*(a.g-.51)+.96*(milk.r-.55)+.55*(b.r-.5)+.28*grain;
  float thin=smoothstep(-.67,.68,edge)*shoal;
  float bank=exp(-abs(edge+.82)*2.)*shoal;
  float frost=smoothstep(.275,.83,texture2D(shallowness,q).r+.74*(milk.r-.52)+.48*(b.g-.5)+.28*grain);
  float crust=smoothstep(.592,.789,a.r+.184*(b.r-.5)+.246*(a.b-.45)+.16*bank+.093*grain)*(1.-.87*thin);
  crust=max(crust,frost);
  vec3 base=mix(vec3(.025,.23,.327),vec3(.197,.526,.675),a.g);
  base=mix(base,mix(vec3(.001,.012,.041),vec3(.018,.05,.086),b.r),thin);
  base+=vec3(.325,.76,.915)*seams*(.145+.48*thin);
  float shards=.7*lipGlint+.49*cut;
  base+=vec3(.54,.88,1.)*shards*(.145+.435*thin+.26*shallow);
  base+=vec3(.74,.88,1.)*bubbles*(.77-.32*bank);
  base*=.94+.12*milk.g+grain*.266;
  base-=vec3(.0,.046,.071)*(1.-thin)*smoothstep(.53,.72,milk.g);
  vec3 powder=vec3(.664,.808,.985)*(.81+.16*b.g+.09*milk.r+.11*grain);
  diffuseColor.rgb=mix(base,powder,crust);
  vec4 proj=iceMatrix*vec4(wp,1.);vec2 uvR=.5+.5*proj.xy/proj.w;
  vec3 R=reflect(-V,vec3(0.,1.,0.));
  float stripe=texture2D(detail,vec2(R.x*.367+R.z*.52,R.y*.08+.023*a.r)).g;
  vec3 proxy=mix(vec3(.013,.048,.098),vec3(.041,.25,.432),.76*stripe+.24*a.g);
  proxy=mix(proxy,horizon(R)*.41,smoothstep(.17,.86,R.y));
  proxy+=vec3(.57,.32,.18)*pow(max(0.,dot(R,sunDir)),82.);
  vec3 refl=proxy;
  if(mirror>.5)refl=texture2D(iceMap,uvR+.0037*(a.gb-.48)+.0027*(b.rg-.5)).rgb;
  totalEmissiveRadiance+=min(refl,vec3(1.65))*(.083+rim*.55)*(1.-crust*.93)*(.61-.16*thin);
  totalEmissiveRadiance+=vec3(.038,.231,.235)*(1.-thin)*(.66+.64*b.g+.35*seams)*shoal+bank*vec3(.142,.294,.318);
  totalEmissiveRadiance+=seams*vec3(.038,.14,.216)*thin;
  totalEmissiveRadiance+=(1.-crust)*vec3(.31,.62,.81)*((.43+.38*thin)*lipGlint+(.17+.096*thin)*cut+.64*bubbles);
  totalEmissiveRadiance+=vec3(.22,.35,.52)*max(0.,grain-.263)*(.43+.29*a.g);
  if(failureClock>1.67&&failureClock<5.82){
    vec2 center=wp.xz-vec2(15.,-164.);
    float t=failureClock-2.07;
    float radius=max(0.,t)*17.7;
    float line=length(center)-radius;
    float force=smoothstep(-.12,.28,t)*(1.-smoothstep(.57,3.59,t));
    float wave=exp(-abs(line)*.57);
    vec2 distortUV=uvR+.011*wave*sin(4.*line)*normalize(center+vec2(.0001));
    vec3 reflection=texture2D(iceMap,distortUV).rgb;
    totalEmissiveRadiance+=force*(.064+.83*seams+.39*abs(line)*wave)*wave*vec3(.57,1.64,2.31);
    totalEmissiveRadiance+=mirror*force*wave*.21*min(vec3(1.42),reflection);
  }
  if(echoRad>0.){
    float pulse=1.-smoothstep(0.,12.,abs(distance(wp,echoOrigin)-echoRad+5.));
    totalEmissiveRadiance+=vec3(.32,1.16,1.46)*(1.-thin)*pulse*(.62+seams);
  }
 `).replace('#include <normal_fragment_maps>','normal=normalize(normal+mat3(viewMatrix)*vec3(a.r-.5,0.,b.r-.5)*.091);').replace('outgoingLight+=ring(wp)','outgoingLight-=reflectedLight.directSpecular*.88;outgoingLight+=ring(wp)'));
const lake=mesh(new T.PlaneGeometry(115,115),lakeMat,world,false);
lake.rotation.x=-Math.PI/2;lake.position.set(0,lakeY,-157);
Ice.lake=lake;
})();
