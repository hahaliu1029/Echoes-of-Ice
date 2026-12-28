'use strict';
// Every feather won in the pass has its own departure point on the
// raven's path. A thin cone of sparks bends with the same rising current.
(()=>{
const I=Ice,{T,v,PI,TAU,mix,sm,clamp,min,max,sin,cos,rng,game:g}=I;
I.featherGift=(course,geometry,material,count)=>{
 const group=new T.Group(),p=v(),obj=new T.Object3D(),rand=rng(4251887);
 course.add(group);group.visible=false;
 const base=I.floorY(.44,462.99);
 const flights=Array.from({length:count},(_,j)=>{
   const theta=TAU*.381966011*j+1.63,r=3.91+1.64*rand();
   const x=.28+r*cos(theta),z=-462.94+r*sin(theta);
   const high=sm(-.7,-3.16,x+.41*(z+462.8));
   return {from:v(),release:.11+j*.035,to:v(x,base+.41+.83*rand()+4.57*high,z),angle:theta,life:2.27+.82*rand(),k0:rand(),weight:.33+.26*rand(),cast:false}
 });
 const grace=v();
 const quills=new T.InstancedMesh(geometry,material,count);
 quills.frustumCulled=false;
 quills.instanceMatrix.setUsage(T.DynamicDrawUsage);
 group.add(quills);
 const per=89,n=count*per;
 const stars=new T.BufferGeometry();
 const attr=(key,size)=>{let a=new T.BufferAttribute(new Float32Array(n*size),size);a.setUsage(T.DynamicDrawUsage);stars.setAttribute(key,a);return a};
 const loc=attr('position',3),dim=attr('dim',1),spark=attr('spark',1);
 const matter=new T.ShaderMaterial({
   uniforms:{px:I.uniform(1)},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`
    uniform float px;attribute float dim,spark;varying vec3 tint;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(px*dim*8./max(.1,-v.z),1.,189.);
      tint=mix(vec3(3.81,.67,.067),vec3(3.41,1.997,.49),smoothstep(.1,.96,spark))*spark;
    }`,
   fragmentShader:`
     varying vec3 tint;
     void main(){
       float d=length(gl_PointCoord-.5);
       float k=(.37*(1.-smoothstep(.013,.43,d))+.63*exp(-13.4*d));
       gl_FragColor=vec4(tint,k);
     }`
 });
 const sparks=new T.Points(stars,matter);sparks.frustumCulled=false;group.add(sparks);
 const motes=Array.from({length:n},()=>[rand(),rand(),rand(),rand()]);
 function reset(){
  group.visible=false;for(let o of flights)o.cast=false
 }
 function drop(f,dt){
   if(!f.hits||!f.tail)return;
   for(let j=0;j<f.hits;j++){
     const o=flights[j];if(o.cast)continue;
     o.release=.07+.965*(j+.5)/f.hits;
     if(f.tail<o.release)break;
     o.cast=true;
     o.keepsake=j===f.hits-1;
     o.life=o.keepsake?3.544-o.release:2.29+o.k0*.68;
     o.from.set(g.x-.32*sin(f.angle),g.y-.07,-g.d+.32*cos(f.angle))
   }
 }
 function point(o,t,p){
   const u=clamp(t/o.life),e=sm(0,1,u);
   const a=o.angle+u*5.78;
   const amp=sin(u*PI),bump=amp*(.91+1.26*o.k0);
   p.copy(o.from).lerp(o.to,e);
   p.y=mix(o.from.y,o.to.y,sm(.07,1.,u))+.55*amp*sin(u*9.1+o.angle);
   p.z+=sin(a)*bump-2.69*sin(u*PI)*Math.pow(1.-u,1.79);
   p.x+=cos(a)*bump;
   if(t>o.life){
     const up=t-o.life;
     p.x+=.55*up*cos(a+up);p.z+=.45*up*sin(a+up);p.y+=up*(.23+up*.38)
   }
   if(o.keepsake){
     const s=t+o.release;
     I.family.offering(grace,s);
     grace.y+=.334+.099*sin(1.62*(s-3.24));
     grace.x+=.054;grace.z+=.094;
     const a=sm(1.6,3.45,s);
     p.lerp(grace,a);
     p.y+=2.15*sin(a*PI)
   }
   return p
 }
 function render(f){
   group.visible=!!(f.tail&&f.hits);if(!group.visible)return;
   matter.uniforms.px.value=I.renderer.domElement.height/768;
   let used=0,drawn=0;
   for(let j=0;j<f.hits;j++){
     const o=flights[j];if(!o.cast)continue;
     const age=f.tail-o.release,u=age/o.life;
     const w=sm(.04,.29,age)*sm(1.098,.884,u);
     if(w>.001){
        point(o,age,obj.position);
        obj.rotation.set(.45*sin(u*6.16+o.angle),o.angle+2.7*u,1.24*sin(o.angle+9.26*u)+.46);
        if(o.keepsake){
          const m=sm(1.93,3.17,f.tail);
          obj.rotation.set(.18+.19*sin(u*7),-.486+(.41*sin(8.71*u)+4.37*u)*(1.-m)+.155*sin(8.14*u),.69-.91*sin(u*8.326))
        }
        obj.scale.setScalar(w*(o.keepsake?.748:o.weight));
        obj.updateMatrix();quills.setMatrixAt(drawn++,obj.matrix)
     }
     for(let i=0;i<per;i++){
        const [a,b,c,d]=motes[j*per+i];
        const life=i?age-a*a*.83:age;
        if(life<0)continue;
        point(o,life,p);
        const t=max(0,life-o.life+.21);
        const k=i?(.066+a*a*.63+t*.54):0;
        p.x+=k*cos(b*TAU-.57*t);
        p.z+=k*sin(b*TAU-.57*t);
        p.y+=k*(2.26*c-1.05)+t*(2.12*b+.24);if(o.keepsake)p.y+=.066*t;
        let value=sm(.04,.31,life)*sm(1.9+1.1*d,.36,t);
        const twinkle=.73+.26*cos(11*age+38*a);
        if(i)value*=twinkle*(.46+1.13*d)*sm(1.4,.49,a);
        else value*=.209*w;
        loc.setXYZ(used,p.x,p.y,p.z);spark.setX(used,value);dim.setX(used,i?(1.94+4.67*d*twinkle):101.);
        used++
     }
   }
   quills.instanceMatrix.needsUpdate=true;quills.count=drawn;
   stars.setDrawRange(0,used);loc.needsUpdate=dim.needsUpdate=spark.needsUpdate=true
 }
 return {reset,drop,render}
}
})();
