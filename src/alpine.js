'use strict';
(()=>{
const {T,v,world,mesh,surface,uni,defs,noise,fb,sin,cos,abs,exp,round,ridge,sm,clamp,pow,mix,min,max,PI}=Ice;
// A folded skyline. The spurs under each summit are added separately to keep long, sharp ridgelines.
const peaks=[
 [-2460,1930,717,.75],[-1950,1550,580,.9],[-1630,1670,790,.96],[-1420,1850,1080,1.07],[-1200,1980,849,.92],[-928,1910,692,.77],[-743,1680,809,1.1],
 [-495,1730,705,1.15],[-335,1860,829,1.15],[-142,1870,945,1.29],[-65,1950,910,1.32],[159,1910,726,.97],[236,1920,735,1.14],
 [430,1930,621,.93],[578,1880,498,1.06],[748,1750,355,.84],[963,1785,315,.75],[1121,2020,532,.98],[1268,1940,649,1.12],[1331,2020,641,.8],[1519,1930,937,1.05],[1665,1930,779,1.1],[1960,1830,690,.99],[2286,1700,938,.96],[2585,1960,1078,1.21]
];
function alpine(x,d){
 let a=x+.97*(fb(x*.003,d*.003,5)-.48)*131;
 let b=d+(fb(x*.0046+9.7,d*.0037,5)-.53)*155;
 let s=-160;
 for(let i=0;i<peaks.length;i++){
  let p=peaks[i],z=b-p[1],u=a-p[0];if(abs(u)>1050)continue;
  let l=max(abs(u+z*.073)+abs(z)*.15,abs(z)*.95-u*.28,.64*abs(u)+.68*abs(z));
  let k=p[2]-l*p[3];
  let left=(u+z*(.23+.29*sin(i*37)));
  let side=p[2]-max((-z)*.83+abs(left)*.61,abs(left)*1.42-.07*z,z*.93)*p[3];
  s=max(s,k,side);
 }
 const crag=(ridge(x*.006,d*.005,6)-.37)*84+(fb(x*.019,d*.016,4)-.5)*39;
 return s+crag
}
const rockShader=new T.ShaderMaterial({side:T.DoubleSide,uniforms:uni,
 vertexShader:`varying vec3 wp,nrm;void main(){wp=position;nrm=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:defs+`
 varying vec3 wp,nrm;
 void main(){
   vec3 rd=normalize(wp-cameraPosition);
   vec3 n=normalize(nrm);
   vec2 p=vec2(wp.x*.00157+wp.z*.00079,wp.y*.004+wp.x*.00048);
   vec4 a=texture2D(detail,p);
   vec4 b=texture2D(detail,p*4.37+a.gb*.092);
   float face=dot(n,normalize(vec3(.85,.54,.25)));
   float rocks=1.-smoothstep(.26,.74,n.y+(a.r-.68)*.82+.21*(b.g-.41));
   float sunlit=smoothstep(.35,.67,face+a.r*.21-.042+b.g*.20);
   float high=smoothstep(.12,.46,rd.y);float far=clamp((length(wp-cameraPosition)-1090.)*.00054,0.,1.);
   vec3 ice=mix(vec3(.017,.043,.109),vec3(.32,.511,.795),clamp(n.y*.86+.6*(a.g-.51),0.,1.));
   vec3 shade=mix(ice,vec3(.019,.057,.122),rocks*.85);
   vec3 warm=mix(vec3(2.57,1.04,.354),vec3(.35,.115,.088),rocks)*(.68+.62*b.g);
   vec3 c=mix(shade,warm,sunlit*high);
   float g=pow(max(dot(rd,sunDir),0.),48.);
   vec3 h=mix(vec3(.165,.369,.62),vec3(.63,.57,.54),clamp(g+.4*(1.-high),0.,1.));
   c=mix(c,h,(1.-smoothstep(.07,.45,rd.y)*.8)*.66+.075*far);
   c+=vec3(1.,.39,.096)*g*(.43+high*.35)+vec3(1.43,.58,.16)*pow(max(dot(rd,sunDir),0.),322.);
   c=mix(c,shade*vec3(.13,.21,.32)+vec3(.018,.039,.085),night);
   c=mix(c,vec3(.31,.44,.58),storm);
   gl_FragColor=vec4(throughPortal(c),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`});
for(let i=-4;i<4;i++){
 const g=surface(86,125,(u,w)=>{
    let x=(i+u)*670,d=825+w*1460;
    return [x,alpine(x,d),-d]
 });
 mesh(g,rockShader,world,false).renderOrder=510
}
})();
