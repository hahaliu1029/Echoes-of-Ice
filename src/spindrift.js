'use strict';
(()=>{
const I=Ice,{T,v,uni,sm,sin,cos,abs,clamp,surface,world,mesh,floorY,road,alt,rng}=I;
const rand=rng(9369);
// Thin drifting veils hug the actual pass. Every layer moves in the same
// wind as loose flakes, grass, camp pennants and sparks, with varied drag.
uni.driftScout=I.uniform(v());uni.driftCalf=I.uniform(v());
const driftMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:uni,
 vertexShader:`
 uniform sampler2D detail;
 uniform float clock,snowTravel,gust;
 attribute float heightBand;
 varying vec3 wp;varying float level;
 void main(){
   wp=position;level=heightBand;
   vec2 a=vec2(.013*(wp.x+snowTravel),wp.z*.042);
   float wave=texture2D(detail,a).r;
   wp.y+=level*(1.08*wave+.18*sin(1.8*clock+.79*wp.z+.27*wp.x))*(.37+gust*.7);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,
 fragmentShader:I.defs+`
 uniform vec3 driftScout,driftCalf;
 varying vec3 wp;varying float level;
 void main(){
   float d=distance(cameraPosition,wp);
   vec2 xz=wp.xz;
   vec2 warp=texture2D(detail,xz*.017).rg-.52;
   xz+=warp*vec2(1.26,.66);
   xz.x+=snowTravel*(.64+level*.34);
   vec4 bank=texture2D(detail,xz*vec2(.006,.024)+vec2(.36*level,.18*level));
   xz.y+=sin(.094*xz.x+.794*level+clock*.13)*.27+.7*bank.g;
   vec4 streak=texture2D(detail,xz*vec2(.022,.35)+vec2(clock*.022,level*.16));
   vec4 wisps=texture2D(detail,xz*vec2(.009,.113)+vec2(level*.86,clock*.036));
   float a=smoothstep(.505,.74,.56*bank.g+.26*wisps.r+.18*streak.r);
   float b=smoothstep(.41,.84,.41*streak.g+.56*wisps.r);
   a*=.3+b;
   float fade=1.-smoothstep(15.,29.,d);
   fade*=smoothstep(1.25,3.6,d)*smoothstep(308.,321.,-wp.z)*(1.-smoothstep(404.,420.,-wp.z));
   fade*=.27+.73*smoothstep(.03,.21,abs(wp.y-cameraPosition.y)/max(1.,d));
   // A slab produces a straight horizon on any fur it intersects.
   // Soften each sheet around both bodies in world space.
   vec3 nearHero=wp-driftScout,nearCub=wp-driftCalf;
   float clearBody=min(length(nearHero*vec3(1.,.49,1.)),length(nearCub*vec3(.81,.64,.81)));
   fade*=smoothstep(.73,1.98,clearBody);
   a*=storm*(.22+gust*.46)*fade*(1.-level*.57);
   gl_FragColor=vec4(mix(vec3(.61,.78,.99),vec3(.88,.953,1.09),bank.g),a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`
});
const strips=[];
for(let i=0;i<5;i++){
 const u=i/5,p=surface(57,117,(a,b)=>{
   let d=307+116*b,x=road(d)+(a-.5)*64;
   let h=.065+u*u*1.61+.076*sin(x*.4+d*.11+i);
   return [x,floorY(x,d)+h,-d]
 });
 p.setAttribute('heightBand',new T.Float32BufferAttribute(new Float32Array(p.attributes.position.count).fill(u+.06),1));
 let w=mesh(p,driftMat,world,false);w.renderOrder=1+i;strips.push(w)
}
// A recognisable amber response hangs above the next unlit hearth during a call.
for(let c of I.camps.slice(4,7)){
 let ring=I.glow(c.root,0,.51,0,4.1,0xff9137,.53);
 let ray=I.glow(c.root,0,1.47,0,3.1,0xffb95b,.0);
 let wick=I.glow(c.root,0,.68,0,.53,0xffc446,.38,I.dot);
 c.beacon={ring,ray,wick};
}
I.squalls=g=>{
 uni.driftScout.value.set(g.x,g.y+.94,-g.d);
 uni.driftCalf.value.set(g.cub.x,floorY(g.cub.x,g.cub.d)+.77,-g.cub.d);
 for(let s of strips)s.visible=uni.storm.value>.01;
 for(let i=4;i<7;i++){
   let c=I.camps[i],{ring,ray,wick}=c.beacon;
   let active=g.stage===5&&!c.lit&&g.target===c&&I.dist(c)<47;
   let ping=active?sm(0,2.88,g.reveal):0;
   const h=.56+1.15*ping;
   for(let p of [ring,ray,wick])p.visible=active;
   if(!active)continue;
   ray.position.y=h;ray.scale.set(2.15,2.67+ping*6.4,1);
   ray.material.opacity=ping*.69;
   ring.material.opacity=.16+.14*sin(g.t*2.7)+.28*ping;
   wick.material.opacity=.35+.095*sin(g.t*2.7)+.41*ping
 }
}
})();
