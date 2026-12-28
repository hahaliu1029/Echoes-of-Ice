'use strict';
(()=>{
const I=Ice,{T,v,sm,span,sin,cos,PI,TAU,min,max,abs,mix,game:g,keys,uni,world,clamp,rng,glow}=I;
const x=I.road(285),y=I.floorY(x,285),duration=5.64;
const impact=v(x,y+4.57,-282.46);
const swarm=new T.Group();world.add(swarm);swarm.visible=false;
const lines=[],C=I.camera;
const arcMaterial=new T.ShaderMaterial({uniforms:{detail:uni.detail,progress:I.uniform(0)},transparent:true,depthWrite:false,
 blending:T.AdditiveBlending,
 vertexShader:`varying vec2 u;void main(){
   u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`varying vec2 u;uniform float progress;uniform sampler2D detail;void main(){
  float s=progress-u.x;
  float w=texture2D(detail,vec2(u.x,.3)).g;
  float a=(1.-smoothstep(.026,.47,s))*smoothstep(-.006,.036,s);
  gl_FragColor=vec4(mix(vec3(1.31,.37,.043),vec3(3.35,1.44,.52),(1.-smoothstep(.0,.48,s))),a*(.14+1.13*w));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
for(let [j,o] of keys.entries()){
 const side=j===0?1:-1;
 const path=new T.CatmullRomCurve3([
   v(o.x,o.y+3.33,-o.d+.12),v(o.x+sin(o.root.rotation.y)*.76,o.y+4.83,-o.d+.88),
   v(o.x+side*.81,y+6.77,-o.d-1.93),v(.33*o.x+2,y+5.44+.61*j,-277.62),
   v(x+2.19*side,y+3.82+j*.66,-279.4),impact
 ]);
 const mat=arcMaterial.clone();mat.uniforms.detail=uni.detail;
 const tube=new T.Mesh(new T.TubeGeometry(path,91,.038,6,false),mat);swarm.add(tube);
 const p=glow(swarm,0,0,0,3.75,0xffa02c,.94),core=glow(swarm,0,0,0,.89,0xfff6cb,1,I.dot);
 const graph=new T.BufferGeometry(),pts=new Float32Array(213);
 graph.setAttribute('position',new T.BufferAttribute(pts,3));
 const dust=new T.Points(graph,new T.PointsMaterial({map:I.dot,size:.086,transparent:true,blending:T.AdditiveBlending,depthWrite:false,color:0xffc06d}));
 dust.frustumCulled=false;swarm.add(dust);
 lines.push({mat,path,p,core,dust,pts})
}
const light=glow(swarm,impact.x,impact.y,impact.z,8.8,0xffc155,.94);
const glowRing=glow(swarm,impact.x,impact.y,impact.z,6.4,0xc3faff,.89);
const temp=v(),aim=v();
const showing=()=>g.gateIntro&&g.gateFlash>duration-4.34;
function begin(){
 g.open=0;g.gateFlash=duration;g.gateIntro=true;g.gateWeight=0;
 g.gateYaw=g.yaw;g.gatePitch=g.pitch;g.gateFace=Math.atan2(x-g.x,284-g.d);g.gateAim=0;g.manual=g.steer=0;
 g.shake=.048;I.audio.cue('charm');g.story.push([1.74,'break'])
}
function step(dt){
 const prev=duration-g.gateFlash;
 g.gateFlash=max(0,g.gateFlash-dt);
 const time=duration-g.gateFlash;
 if(g.manual>0||g.steer>0||g.move>.36&&time>.21||g.jump>.047)g.gateIntro=false;
 if(g.gateIntro){
    const diff=g.gateFace-g.gateYaw;
    g.yaw=g.gateYaw+Math.atan2(sin(diff),cos(diff))*sm(0,1.97,time);
    g.pitch=mix(g.gatePitch,.163,sm(0,1.97,time));
    if(time>.43)g.facing=I.angle(g.facing,PI-g.gateFace,4.08,dt)
 }
 g.gateWeight=g.gateIntro?sm(4.95,4.49,time):max(0,g.gateWeight-dt*3.8);
 if(prev<1.866&&time>=1.866){
    I.gateEffect();g.shake=.36
 }
 if(prev<3.81&&time>=3.81){
   I.log('风从缺口涌了进来。山脊上还有三座熄灭的火塘。',4.42)
 }
 g.open=sm(1.75,4.09,time)
}
function render(){
 const t=duration-g.gateFlash;
 const on=g.gateFlash>0;
 swarm.visible=on&&t<3.71;
 uni.gateLight.value=on?sm(1.11,1.97,t)*sm(3.27,2.15,t):0;
 if(!swarm.visible)return;
 for(let [i,o] of lines.entries()){
   let a=(t-.178-g.order.indexOf(i)*.124)/1.492;
   o.mat.uniforms.progress.value=a;
   const w=clamp(a),alpha=sm(0,.14,a)*sm(1.27,.98,a);
   o.path.getPointAt(w,o.p.position);o.core.position.copy(o.p.position);
   o.core.material.opacity=alpha;
   o.p.material.opacity=.91*alpha;
   o.dust.material.opacity=sm(0,.11,a)*sm(1.52,1.11,a);
   for(let j=0;j<o.pts.length;j+=3){
     const age=(j*.187+i*.161)%1;
     o.path.getPointAt(clamp(a-age*.49),temp);
     const r=.048+.61*age;
     o.pts[j]=temp.x+r*sin(j*72.+t);
     o.pts[j+1]=temp.y+r*cos(j*4.712+t)-age*age;
     o.pts[j+2]=temp.z+r*sin(j*2.445);
   }
   o.dust.geometry.attributes.position.needsUpdate=true
 }
 const k=uni.gateLight.value;
 glowRing.material.opacity=.42*sm(1.74,1.96,t)*sm(2.52,2.05,t);
 glowRing.scale.setScalar(3.59+sm(1.76,2.72,t)*13.7);
 light.material.opacity=k*.53;
 if(k>.01){
    const lamp=I.artifactLight;
    lamp.color.set(0xffad46);lamp.position.copy(impact);lamp.position.z+=1.19;lamp.intensity=43*k
 }
}
function lens(){
 if(!showing())return;
 // Always start on the three stones. A clear path over the central slab
 // avoids travelling through a side wall from an arbitrary player angle.
 const t=duration-g.gateFlash;
 const chase=sm(.529,2.49,t),coast=sm(1.5,4.55,t);
 const push=sm(.472,2.18,t),tall=sm(1.17,.48,C.aspect);
 C.position.set(-4.09+chase*5.69+coast*1.66,y+5.84-1.76*chase-1.47*coast+.3*tall,-253.12+3.24*tall-(19.19+3.24*tall)*chase-2.66*coast);
 aim.set(-4.21+(x+4.21)*push,y+2.58+push*1.74-.65*coast,-267.92-14.54*push);
 if(I.settings.shake&&g.shake>0)C.position.y+=.17*sin(g.t*51)*g.shake;
 C.lookAt(aim);
 const f=clamp(Math.atan(1.008/C.aspect)*360/PI,51.4,129);
 C.fov=mix(f,57+16.*tall,push);C.updateProjectionMatrix()
}
I.threshold={begin,step,render,lens,duration,showing};
})();
