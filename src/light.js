'use strict';
(()=> {
const {T,world,camera,renderer,sunDir,sun,hemi,uni,uniform,dtmix,sm,span,v,clamp,mix,sin,cos,round,rgb,rng,noise}=Ice;
// Four independent seamless noise channels shared by the snow, sky, rock, and ice shaders.
const N=512, pixels=new Uint8Array(N*N*4);
const r=rng(3406);
function pack(x,z,k){
 let s=0,a=.50;
 for(let o=k;o<9;o++){let m=1<<o;s+=noise(x*m,z*m,m-1)*a;a*=.525}
 return 255*clamp(s)
}
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 let n=(i+j*N)*4,x=i/N,z=j/N;
 pixels[n]=pack(x,z,3);pixels[n+1]=pack(z+.312,x+.57,4);pixels[n+2]=pack(x+.375,z+.1875,6);pixels[n+3]=r()*255;
}
const tx=new T.DataTexture(pixels,N,N,T.RGBAFormat);
tx.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());tx.generateMipmaps=true;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.minFilter=T.LinearMipmapLinearFilter;tx.magFilter=T.LinearFilter;tx.needsUpdate=true;
uni.detail=uniform(tx);uni.photo=uniform(0);uni.gateLight=uniform(0);
uni.actor=uniform(v());uni.gust=uniform(0);uni.snowTravel=uniform(0);
const defs=`
 uniform sampler2D detail;uniform float photo;
 uniform float clock,night,cave,storm,echoRad,wind,gust;uniform float snowTravel;
 uniform vec3 sunDir,echoOrigin,actor;
 void clipForView(vec3 wp){
   vec3 eye=cameraPosition-actor,ray=wp-actor;
   float d=dot(eye,eye);
   if(d<.05||d>1800.||photo>.5)return;
   float t=clamp(dot(ray,eye)/d,0.,1.);
   float radius=length(ray-eye*t);
   float r=(1.-t)*.73+.16;
   float limit=(1.-smoothstep(.57*r,r,radius))*smoothstep(.02,.26,t);
   limit=max(limit,1.-smoothstep(.139,.455,distance(cameraPosition,wp)));
   if(limit>.01&&limit>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
 }
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float hazeAmt(vec3 wp){
    float dist=length(cameraPosition-wp);
    return 1.-exp(-max(0.,dist-4.)*(.0048+storm*.035+gust*.052+cave*.019)*exp(-max(0.,wp.y-30.)*.005));
 }
 vec3 horizon(vec3 rd){
   float n=max(0.,dot(sunDir,rd));
   vec3 h=mix(vec3(.29,.516,.815),vec3(1.24,.412,.195),pow(n,3.8)) + vec3(1.48,.38,.082)*pow(n,32.);
   h=mix(h,vec3(.065,.15,.29)+vec3(.04,.12,.11)*max(0.,rd.y),night);
   h=mix(h,vec3(.31,.44,.58),storm);
   return h;
 }
 // Exposure is set by the camera in the vault. The sky and the ridges
 // glimpsed through either mouth stay sunlit even in the darkest room.
 vec3 throughPortal(vec3 col){
   return col*(1.+1.77*cave)+cave*vec3(.13,.265,.413);
 }
 float roof(vec3 wp){
   return smoothstep(215.,233.,-wp.z)*(1.-smoothstep(292.,316.,-wp.z));
 }
 vec3 air(vec3 c,vec3 wp){
   vec3 rd=normalize(wp-cameraPosition);float n=max(0.,dot(rd,sunDir)),d=distance(cameraPosition,wp);
   float mist=hazeAmt(wp);
   float cavern=roof(wp);
   float within=cave*cavern;
   vec3 h=mix(horizon(rd),vec3(.013,.141,.236),within)*(.45+.55*smoothstep(0.,280.,d));
   float exitSun=(1.-cavern)*cave;
   c+=exitSun*(c*vec3(2.41,1.82,.91)+vec3(.024,.062,.091));
   mist*=1.-.38*exitSun;
   c=mix(c,h,mist);
   c+=vec3(1.,.47,.19)*(pow(n,96.)*.48+pow(n,8.)*.06)*(1.-exp(-.04*d))*(1.-night)*(1.-within)*(1.-storm);
   return c;
 }
`;
Ice.defs=defs;
// Camera-centred skydome. All frequencies are anchored to world directions.
const sky=new T.Mesh(new T.SphereGeometry(5200,42,26),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:uni,
 vertexShader:`varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
 fragmentShader:defs+`
 varying vec3 dir;
 float fbSky(vec2 p){
  return texture2D(detail,p).r*.61+texture2D(detail,mat2(.85,.53,-.53,.85)*p*2.37).g*.29+texture2D(detail,p*5.2).r*.10;
 }
 float star(vec2 t){
   vec2 st=floor(t);
   float n=fract(sin(dot(st,vec2(93.123,31.71)))*4183.28);
   vec2 p=fract(t)-.26-.48*fract(n*vec2(53.12,9.158));
   return smoothstep(.94,.998,n)*exp(-dot(p,p)*55.);
 }
 void main(){
   vec3 rd=normalize(dir);
   float ct=max(0.,dot(rd,sunDir)),h=max(0.,rd.y);
   float t=clock*.0017;
   vec3 c=mix(horizon(rd),mix(vec3(.021,.112,.339),vec3(.004,.013,.045),night),smoothstep(.015,.735,pow(h,.72)));
   c+=vec3(.45,.13,.055)*pow(ct,10.)*pow(1.-h,1.5)*(1.-night);
   vec2 uv=rd.xz/(.16+max(0.,rd.y));
   if(night>.01){
     vec2 st=rd.xz/(rd.y+1.15);
     float stars=star(st*151.)+star(st*326.)*.43;
     float hSky=smoothstep(.03,.33,h);
     vec2 galaxy=vec2(dot(rd,vec3(.52,.25,.87)),dot(rd,vec3(-.63,.89,-.13)));
     float milky=exp(-26.*pow(abs(galaxy.x-.45),2.))*pow(fbSky(galaxy*.29),2.);
     c+=night*hSky*(stars*vec3(1.36,1.51,1.82)+vec3(.035,.032,.084)*milky);
     // Two auroral sheets bend around the sky. All folds are sampled on the
     // circle in world space to keep them continuous across the southern seam.
     float u=atan(rd.x,-rd.z);
     vec3 curtain=vec3(0.);
     for(int i=0;i<8;i++){
       float fi=float(i)/8.;
       float a=u+.052*sin(u*5.+t*8.+fi)+.138*fi;
       float drift=clock*.052;
       float wave=.334+.089*sin(4.*a+.6+t*3.)+.091*sin(a*7.+fi*1.82+t*5.)+.177*fi;
       wave+=.024*sin(18.*a+drift+fi)+.016*sin(11.*a-drift*1.9);
       float d=rd.y-wave;
       vec2 arc=vec2(sin(a),cos(a))*.38+.094;
       float b=texture2D(detail,arc+vec2(drift*.074,.31+fi*.019)).r;
       float fold=texture2D(detail,arc*2.72+vec2(.11*drift+fi*.053,.16)).g;
       float pillar=texture2D(detail,arc*6.84+vec2(.172*drift,.08)).b;
       float f=smoothstep(-.023,.025,d)*exp(-abs(d)*9.2)*b*b*(.28+1.86*fold)*(.57+.88*pillar);
       float l=smoothstep(.012,.198,d);
       float ray=smoothstep(.36,.65,fold+.16*b);
       vec3 edgeColor=mix(vec3(.037,.53,.51),vec3(.034,.87,.422),ray);
       curtain+=f*mix(edgeColor,vec3(.31,.115,.526),l);
       curtain+=vec3(.103,.023,.122)*exp(-abs(d+.011)*78.)*smoothstep(.45,.72,b);
     }
     c+=night*curtain*smoothstep(.08,.294,h)*(1.-smoothstep(.8,.983,h));
   }
   vec2 p=(uv+vec2(t*1.9,-.25*t))*vec2(.125,.465);
   p+=.044*vec2(texture2D(detail,p*.74).g,texture2D(detail,p*.47).r);
   float cc=fbSky(p);
   float edge=fbSky(p+normalize(sunDir.xz)*.008);
   // Blend in a second, crosswind projection at the sides of the dome.
   float side=smoothstep(.38,.95,abs(rd.x))*(1.-smoothstep(.34,.96,h));
   if(side>0.){
     vec2 q=vec2(atan(rd.z,.22+abs(rd.x))*.21+t,rd.y*.986+rd.x*.054+t*.12);
     q.y+=.015*sin(q.x*31.)+.035*cos(q.x*6.);
     q+=.065*texture2D(detail,q*.486).rg;
     cc=mix(cc,fbSky(q),side);
     edge=mix(edge,fbSky(q+vec2(-.002,.009)),side);
   }
   float cloud=smoothstep(.453-storm*.18,.624,cc)*smoothstep(.015,.13,h);
   vec3 glowCloud=mix(vec3(.43,.59,.84),vec3(2.63,.79,.22),pow(ct,2.7));
   vec3 shadowCloud=mix(vec3(.06,.172,.31),vec3(.37,.167,.155),pow(ct,5.));
   vec3 clouds=mix(shadowCloud,glowCloud,clamp(.26+(cc-edge)*4.+(.65-cc)*2.,0.,1.));
   clouds=mix(clouds,vec3(.025,.076,.138),night);
   c=mix(c,clouds,cloud*(1.-.54*night)*(.9-.53*pow(ct,58.)));
   c+=vec3(1.,.53,.16)*(pow(ct,1160.)*3.+pow(ct,183.)*.38+smoothstep(.99932,.99939,ct)*12.)*(1.-smoothstep(.35,.83,night))*(1.-storm);
   if(night>.65){
     // Analytic sphere in the far sky, lit from behind and above the valley.
     vec3 orb=normalize(vec3(.33,.653,-1.));
     vec3 right=normalize(cross(vec3(0.,1.,0.),orb));
     vec3 up=cross(orb,right);
     float y=dot(rd,orb),weight=smoothstep(.65,.97,night)*(1.-storm);
     vec2 uv=vec2(dot(rd,right),dot(rd,up))/.0261;
     float d=dot(uv,uv);
     c+=vec3(.126,.222,.405)*weight*(pow(max(0.,y),267.)+.13*pow(max(0.,y),37.));
     if(d<1.28&&y>.91){
       vec3 n=vec3(uv,sqrt(max(0.,1.-d)));
       float light=dot(n,normalize(vec3(-.69,.37,.84)));
       float phase=smoothstep(-.01,.113,light);
       vec4 detail1=texture2D(detail,.109*uv+.26+n.z*.043);
       vec4 detail2=texture2D(detail,.528*uv+.18+n.z*.191);
       float maria=.86+.13*detail2.r-.414*smoothstep(.46,.71,detail1.g+.21*(detail2.r-.5));
       vec3 lit=mix(vec3(.018,.056,.099),vec3(1.23,1.56,1.96)*maria*(.71+.52*light),phase);
       c=mix(c,lit,(1.-smoothstep(.925,1.031,d))*weight);
     }
   }
   c=mix(c,vec3(.34,.465,.59)*(.6+cc),storm*.9);
   c=throughPortal(c);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`
}));
sky.frustumCulled=false;sky.renderOrder=1000;world.add(sky);
const day=[rgb(0xffb778),rgb(0x83b9ff),rgb(0x7b8eb8),rgb(0xa3bbd8)];
const evening=[rgb(0xafceff),rgb(0x68b9fa),rgb(0x6471ae),rgb(0x5076a4)];
const cavern=[rgb(0x7ff5ff),rgb(0x63bbfa),rgb(0x233b91),rgb(0x3081a5)];
const overcast=[rgb(0xe2f1ff),rgb(0xd8f0ff),rgb(0x718bbc),rgb(0x859bba)];
const colors=[sun.color,hemi.color,hemi.groundColor,world.fog.color];
const look=v(),scratch=v(),right=v(),up=v();
Ice.light=(t,x,y,d,dt,menu)=>{
 uni.photo.value=Ice.photo?.active?1:0;
 uni.clock.value=t;uni.actor.value.set(x,y+.97,-d);
 let n=uni.night.value=sm(330,440,d),k=uni.cave.value=span(d,234,297,14),s=uni.storm.value=span(d,344,391,34)*(1-(Ice.game.stage===6?.92*sm(.41,6.16,Ice.game.calmTime):0));
 if(Ice.game.scene==='flight'){s*=.72;uni.storm.value=s;uni.actor.value.y=y}
 const white=Ice.headwind?.gust()||0;
 const weather=sm(-.54,.84,.92*sin(t*1.16)+.39*sin(t*1.99+.61)+.17*cos(t*2.66));
 const squall=uni.gust.value=s*(weather+white*(1.04-.68*weather));
 uni.wind.value=.19+s*.45+squall*.36-k*.17;
 uni.snowTravel.value=Ice.game.snowTravel||0;
 for(let i=0;i<4;i++)colors[i].copy(day[i]).lerp(evening[i],n).lerp(cavern[i],k).lerp(overcast[i],s);
 world.fog.density=.007+s*.038+squall*.049+k*.023;
 hemi.intensity=mix(mix(1.66,1.14,n),1.19,k)+s*.33;
 sun.intensity=mix(4.62,1.18,n)*(1-k*.88)*(1-s*.83);
 sunDir.set(.433+sin(d*.015)*.126, .26+sm(55,195,d)*.17+.24*n,-1).normalize();
 sky.position.copy(camera.position);
 // Snap the parallel light to the shadow texel lattice to avoid swimming along edges.
 look.set(x,y,-d);
 right.set(sunDir.z,0,-sunDir.x).normalize();up.crossVectors(sunDir,right);
 const texel=(sun.shadow.camera.right*2)/sun.shadow.mapSize.width;
 for(let a of [right,up]){let p=look.dot(a);look.addScaledVector(a,round(p/texel)*texel-p)}
 sun.target.position.copy(look);sun.position.copy(look).addScaledVector(sunDir,105);
};
})();
