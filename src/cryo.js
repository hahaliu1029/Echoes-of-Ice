'use strict';
(()=>{
const I=Ice,{T,uni,defs}=I;
// The bands trapped in glacier ice curve with its flow. The normal distortion,
// absorption and the scattered skylight are evaluated separately.
function cryo(type){
 let inner=type==='inside',front=type==='front',sculpted=inner||front;
 let mat=new T.ShaderMaterial({
  uniforms:uni,side:T.DoubleSide,vertexColors:sculpted,
  vertexShader:`
   varying vec3 wp,wn,strata;
   varying vec2 chisel;
   void main(){
    chisel=uv;
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
     mat3 m=mat3(instanceMatrix);
     n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
    #endif
    #ifdef USE_COLOR
     strata=color.rgb;
    #else
     strata=vec3(.6,.26,.6);
    #endif
    wp=(modelMatrix*p).xyz;wn=normalize(normalMatrix*n)*mat3(viewMatrix);
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
  fragmentShader:defs+`
  varying vec3 wp,wn,strata;
  varying vec2 chisel;
  uniform float gateLight;uniform sampler2D cracks,scallops,fissures;
  vec3 iceVeins(vec3 p,vec3 w){
    return texture2D(fissures,p.xy).rgb*w.z+texture2D(fissures,p.zy).rgb*w.x+texture2D(fissures,p.xz).rgb*w.y;
  }
  float sat(float k){return clamp(k,0.,1.);}
  float gauss(float a){return exp(-a*a);}
  vec4 layers(vec3 p,vec3 w){
   return texture2D(detail,p.xy)*w.z+texture2D(detail,p.zy)*w.x+texture2D(detail,p.xz)*w.y;
  }
  void main(){
   vec3 layer=clamp(strata,vec3(0.),vec3(1.));
   clipForView(wp);
   vec3 n=normalize(wn);vec3 dir=normalize(cameraPosition-wp);
   if(dot(n,dir)<0.)n*=-1.;
   vec3 wg=n*n;wg*=wg;wg/=dot(wg,vec3(1.));
   vec4 a=layers(wp*.024,wg),b=layers(wp*.133+a.r*.073,wg);
   vec4 ripple=layers(wp*.367,wg);
   float drift=wp.x*.174-wp.z*.155+1.64*(a.g-.52)+.72*(a.r-.54)+.18*(b.r-.48);
   vec3 veinPoint=wp+vec3(wp.y*-.157,drift,a.r*1.08);
   vec4 flutes=layers(veinPoint*vec3(.118,.02,.152)+.025*a.r,wg);
   vec4 flow=layers(veinPoint*vec3(.064,.224,.041)+flutes.g*.071+a.r*.22,wg);
   float line=pow(1.-abs(flow.g-.43),32.);
   vec3 n0=n;
   float thin=pow(1.-abs(b.r*.91+a.r*.19-.53),9.);
   float lens=smoothstep(.3,.61,a.g*.62+flutes.g*.38+.22*(a.r-.54)+.16*(b.g-.53));
   n=normalize(n+.21*(ripple.rbg-.5)+.37*(b.rgb-.52)+.32*(flutes.brg-.52));
   float nearIce=1.-smoothstep(18.,55.,distance(wp,cameraPosition));
   float moss=0.,lip=0.,dip=0.,bites=0.;
   vec3 vein=vec3(0.);
   // The weak lower image slides along the fracture plane under refraction.
   vec3 slide=-(dir-n0*dot(n0,dir));
   if(nearIce>.001){
     vec3 field=wp*.121+.009*flutes.g+.0037*b.grb;
     vec3 outer=iceVeins(field,wg);
     vec3 buried=iceVeins(field+slide*.0085+.0009*ripple.bbg,wg);
     vein=nearIce*(outer*.81+buried*vec3(.49,.96,.31));
     vec4 rime=layers(wp*vec3(.24,1.13,.31)+flutes.g*.14+a.r*.04,wg);
     float bands=pow(1.-abs(.51-rime.g),18.);
     moss=nearIce*smoothstep(.52,.864,.64*rime.b+.28*rime.a+.23*rime.g);
     bites=nearIce*(.21*bands+.52*moss);
   }
   `+(inner?`
     // The vault uses one continuous UV chart across walls and roof.
     // Bend local normals where water has scooped out elongated hollows.
     vec2 bed=chisel*vec2(9.65,16.42);
     vec2 mouth=mat2(.861,-.51,.51,.861)*bed+.196*(a.gr-.52)+.062*(b.rg-.57)+.012*ripple.r;
     vec4 cavity=texture2D(scallops,mouth);
     vec4 fin=texture2D(scallops,mouth*2.26+.046*a.rg);
     vec2 dent=cavity.rg-.498+.28*(fin.rg-.498);
     vec3 dx=dFdx(wp),dy=dFdy(wp);
     vec3 du=cross(dy,n0),dv=cross(n0,dx);
     vec2 a1=dFdx(bed),a2=dFdy(bed);
     vec3 tx=normalize(du*a1.x+dv*a2.x+vec3(1.e-7));
     vec3 ty=normalize(du*a1.y+dv*a2.y+vec3(1.e-7));
     vec2 grad=mat2(.861,.51,-.51,.861)*dent;
     float power=.12+.88*smoothstep(.31,.623,flutes.r+.43*(a.r-.5)+.14*(b.g-.5));
     n=normalize(n+(tx*grad.x+ty*grad.y)*power*1.42);
     dip=power*(cavity.b+.14*fin.b);
     lip=power*(cavity.a+.17*fin.a)*(.47+.73*flutes.r+.45*b.g);
   `:`
     n=normalize(n+.29*nearIce*(ripple.brg-.5)*moss+.16*nearIce*(flutes.rbg-.5));
   `)+`
   float rim=pow(1.-sat(dot(n,dir)),3.);
   vec3 reflected=reflect(-dir,n);
   float trans=pow(sat(dot(reflected,sunDir)),61.);
   float lambert=max(0.,dot(n,sunDir));vec3 c;
   `+(inner?`
     float top=1.-smoothstep(.19,.82,abs(n.y));
     float beam1=gauss(.27*(wp.x+8.6-wp.y*.34))*gauss(.102*(wp.z+269.+wp.y*.17));
     float beam2=gauss(.18*(wp.x-6.9-wp.y*.16))*gauss(.146*(wp.z+254.+wp.x*.53));
     float strip=wp.z+wp.x*.62+.34*wp.y+2.32*(a.r-.52)+1.18*b.r;
     float run=gauss(.5*(strip+239.8))+gauss(.39*(strip+282.7))+gauss(.5*(strip+298.));
     float sky=beam1+beam2+run;
     float groove=layer.y;
     float light=sat(1.31*lens+.82*layer.x-1.06+.234*b.r);
     vec3 cobalt=mix(vec3(.0019,.006,.023),vec3(.002,.058,.156),light);
     vec3 ice=mix(cobalt,vec3(.004,.293,.61),sat((light-.4)*1.58+.65*sky+.14*flow.g));
     vec3 blue=mix(ice,vec3(.034,.767,1.13),sat(sky*.78+.25*groove)*(1.-.5*top));
     float shadow=sat(.32+a.g*.94+.17*line+.21*thin);
     c=blue*shadow+sky*(.35+.82*light)*mix(vec3(.012,.235,.39),vec3(.38,1.54,1.98),pow(1.-abs(a.r-.55),15.));
     vec3 mirrorColor=mix(vec3(.015,.352,.532),vec3(.078,.72,1.15),sat(reflected.y*.61+.54));
     float bi=gauss((reflected.y-.09)*5.);
     float glimmer=gauss((reflected.x+.46*reflected.z-.2)*12.)*.82;
     glimmer+=pow(sat(dot(reflected,normalize(vec3(.21,.38,.83)))),148.);
     c+=mirrorColor*(.09+bi*.44+glimmer)*(.135+.52*rim+.16*groove+.42*sky);
     c*=mix(.54,1.,sat(1.-top+.34));
     c+=vec3(.23,.85,1.)*(.68+sky)*pow(1.-abs(b.r-.56),28.)*glimmer*.73;
     c+=.084*vec3(.07,.51,.72)*(line+thin);
     float pool=exp(-max(0.,wp.y-8.)*.57);
     c+=pool*vec3(.01,.16,.277)*(.36+.6*flutes.g);
     c*=.86+flow.r*.24;
     c+=vec3(.003,.011,.03);
     float arc=pow(sat(dot(reflected,normalize(vec3(.289,.37,.63)))),17.);
     float bounce=pow(sat(dot(reflected,normalize(vec3(-.28,-.14,.91)))),62.);
     c*=1.-.37*dip;
     c+=vec3(.076,.349,.487)*(.16+.74*sky+bi*.28)*lip;
     c+=vec3(.247,.71,.86)*(bounce+.38*arc)*(.24+1.16*lip+.56*rim);
     c+=vec3(.016,.072,.088)*(1.+sky)*(bites+.88*vein.r+.49*vein.g+vein.b*.48);
     c+=vec3(.27,.55,.72)*(.18+.44*lip)*moss*(.3+bi+.59*glimmer);
   `:`
     float snow=smoothstep(.29,.86,n0.y+.46*(b.r-.5)+.32*(flutes.g-.58)+.31*(a.g-.53));
     float split=layer.y;
     float adj=sat(.52*lens+.57*layer.x+.19*flow.b+.36*flutes.g-.193-.63*split);
     vec3 trough=mix(vec3(.006,.023,.08),vec3(.014,.099,.268),adj);
     c=mix(trough,vec3(.053,.498,.759),adj*adj);
     c+=vec3(.003,.191,.223)*(thin*.41+line*.115+pow(b.g,4.));
     c*=.64+.56*flutes.g+.29*flow.r;
     c+=vec3(.015,.061,.089)*smoothstep(.3,.72,flutes.g+.46*flutes.r);
     c*=1.-.44*split;
     c*=.69+.41*sat(n0.x*.7-n0.z*.43+.52);
     float scatter=rim*(.32+flutes.r)+sat(.64*lambert-.05+.32*b.r);
     c+=vec3(.145,.39,.445)*scatter*(.38+.67*adj);
     c+=vec3(.043,.096,.156)*smoothstep(.42,.82,flutes.r+.14*flow.g)*(.47+adj);
     c+=vec3(.09,.13,.167)*pow(1.-abs(.47-flow.r),19.)*(.63+flutes.g);
     float flecks=pow(1.-abs(.436-flow.g),16.)*pow(1.-abs(b.r-.45),5.);
     c*=.852+.232*flutes.g-.16*vein.g;
     c+=vec3(.065,.145,.183)*flecks*(.54+.68*ripple.g);
     c+=vec3(.48,.724,.811)*(.686*vein.r+.143*vein.g+.36*vein.b);
     c+=vec3(.18,.273,.38)*bites*(.37+1.76*flecks+.37*adj);
     float glaze=smoothstep(.39,.88,n0.y+flutes.g-.476+.31*b.g);
     c+=vec3(.52,.734,1.)*glaze*moss;
     float fault=pow(1.-abs(.57-flutes.g),17.)*smoothstep(.39,.66,flow.g);
     c*=1.-.22*fault;
     c*=.83+.22*flow.r+.11*ripple.g;
     c+=vec3(1.48,.91,.59)*(trans*.94+pow(lambert,3.)*.19)*(1.-cave)*(1.-night);
     vec3 cap=mix(vec3(.41,.68,.98),vec3(2.3,1.32,.764),smoothstep(.05,.93,lambert));
     cap=mix(cap,vec3(.112,.281,.584)*(.6+.65*sat(.18+.7*lambert)),night);
     c=mix(c,cap*(.82+.22*b.r+.12*ripple.b),snow);
     c*=1.-.64*night;
     c=mix(c,c*vec3(.18,.48,.62),cave*.96);
     `+(front?`
       c*=.53+.64*smoothstep(0.,.77,layer.z);
       c+=vec3(.055,.21,.27)*exp(-layer.z*10.);
     `:``)+`
     c=mix(c,vec3(.327,.411,.58),storm*.74);
   `)+`
   `+(type==='drip'?`
     float shaft=sat(chisel.y);
     vec3 axis=normalize(vec3(.3,.84,-.51));
     float bevel=abs(dot(reflected,axis));
     float broad=pow(sat(dot(reflected,normalize(vec3(-.78,.13,.38)))),4.);
     float twin=pow(sat(dot(reflected,normalize(vec3(.71,-.33,-.46)))),3.6);
     float coat=pow(1.-abs(.57-ripple.g),8.);
     c+=vec3(.031,.21,.29)*(.24+.64*bevel+coat*.26);
     c+=vec3(.16,.63,.86)*(.46*twin+.59*broad+.58*rim)*(.4+.72*coat);
     c+=vec3(.64,.92,1.28)*pow(bevel,32.);
     c*=mix(1.26,.85,shaft);
   `:``)+`
   float radius=abs(distance(echoOrigin.xz,wp.xz)-echoRad);
   c+=vec3(.14,.46,.68)*exp(-radius*2.)*(1.-smoothstep(26.,45.,echoRad));
   if(gateLight>.001){
     vec3 p=wp-vec3(7.,12.9,-282.8);
     float veil=exp(-.036*dot(p,p));
     vec2 at=(p.xy+vec2(8.,-2.1))*.026+.011*ripple.gb;
     vec4 frost=texture2D(cracks,at);
     float joint=frost.r+.91*frost.g+smoothstep(.66,.87,flutes.g)*.5;
     float fire=gateLight*exp(-.012*dot(p,p));
     c+=fire*(vec3(.078,.142,.133)+vec3(2.75,1.17,.36)*joint);
     c+=gateLight*veil*vec3(1.04,.46,.21)*(.11+.24*b.r+1.76*joint);
     float seam=pow(1.-abs(flutes.r-.49),45.);
     c+=fire*vec3(.22,.52,.74)*seam;
   }
   c=air(c,wp);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
 return mat
}
I.ice=cryo('serac');I.frontMat=cryo('front');I.caveMat=cryo('inside');I.rimeMat=cryo('drip')
})();
