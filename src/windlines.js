'use strict';
(()=>{
const I=Ice,{T,v,TAU,PI,mix,sm,min,max,abs,cos,sin,clamp,world,rng,game:g}=I;
I.createAirCourse=gates=>{
 const random=rng(624421),group=new T.Group();
 world.add(group);group.visible=false;
 const clock=I.uniform(0),px=I.uniform(1);
 // Curved, split iridescent vanes. The shaft stays solid while the tip
 // peels off into thin barbs and a few heated embers.
 function quill(){
    const points=[],col=[],ind=[];
    const pt=(x,y,z,b)=>{
       points.push(x,y,z);col.push(1.95+b*1.28,.27+b*.98,.014+b*.346)
    };
    const curve=t=>t*t*.224-.118;
    for(let side of [-1,1])for(let j=0;j<39;j++){
       const k=j/39;
       if(j===5&&side<0||j===27&&side>0||j===18&&side<0)continue;
       const rim=(.178+.017*sin(j*.34))*sin(Math.pow(k,.72)*Math.PI)**.79;
       const length=rim*(.88+.14*random())*(side>0?1.08:.92);
       for(let n=0;n<=5;n++){
         let r=n/5;
         let t=k+r*.177*(1.-k*.91);
         let x=curve(t)+side*r*length;
         let z=sin(k*2.87)*.074+.05*r*r,idx=points.length/3;
         const b=.66+.21*sin(j*8.12)+r*r*.34;
         pt(x,t-.51,z,b);pt(x-.009*side,t-.476-.012*r,z+.008,b*.57);
         if(n)ind.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
       }
    }
    for(let j=0;j<45;j++){
      const k=j/44*1.13-.15;
      const x=curve(k);
      const n=points.length/3,z=sin(k*2.87)*.074+.018;
      pt(x-.015+.01*k,k-.51,z,1.25);pt(x+.016-.01*k,k-.51,z+.01,1.6);
      if(j)ind.push(n-2,n-1,n,n,n-1,n+1)
    }
    return I.geometry(points,ind,col)
 }
 const geo=quill(),quillMat=I.flat(0xffffff,{vertexColors:true,side:T.DoubleSide,toneMapped:false});
 const gift=I.featherGift(group,geo,quillMat,gates.length);
 const halo=I.radial([[0,1],[.14,.81],[.56,.18],[1.,0.]]);
 const wire=I.surface(204,1,(u,w)=>[u,w,0]);
 const seed=new T.BufferGeometry();
 seed.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:3*348},random),3));
 const hot=I.uniform(1),eye=I.uniform(v());
 // Keep the silhouette readable as the old ring passes between lens
 // and raven. Measure clearance on the plane of the bird, in metres.
 const clearance=`
    uniform vec3 eye;
    float focusFalloff(vec3 p) {
      vec3 focus=(viewMatrix*vec4(eye,1.)).xyz;
      if(focus.z>=-.1)return 1.;
      float z=max(.01,-p.z);
      vec2 q=p.xy*(-focus.z/z)-focus.xy;
      float centre=1.-smoothstep(.42,1.55,length(q*vec2(.96,1.21)));
      return (1.-.995*centre*smoothstep(-.36,.36,p.z-focus.z))*smoothstep(.79,2.53,z);
    }
 `;
 for(let a of gates){
   const root=a.root=new T.Group();root.position.set(a.x,a.y,-a.d);
   root.rotation.set(a.tilt,-a.yaw,0,'YXZ');
   group.add(root);
   const gold=a.gold=new T.Mesh(geo,quillMat);root.add(gold);
   a.heart=I.glow(root,0,0,.03,a.r*1.18,0xff9631,.7,halo);
   a.spill=I.glow(root,0,0,.03,2.57*a.r,0xff871b,.23);
   const uniforms={clock,px,hot,eye,radius:I.uniform(a.r),index:I.uniform(a.index),energy:I.uniform(0),age:I.uniform(-2),caught:I.uniform(0)};
   a.u=uniforms;
   const arc=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`
        uniform float clock,age,radius,index;
        varying vec3 gateView;
        varying vec2 st;
        void main(){
          st=position.xy;
          float theta=6.2831853*st.x;
          float e=smoothstep(0.,.515,age);
          float t=clock*1.61+index;
          float bump=.035*sin(3.*theta+t)+.017*sin(8.*theta-t*1.2);
          float r=radius*(1.+.33*e+bump*.37)+.652*(st.y-.5);
          vec3 p=vec3(r*cos(theta),r*sin(theta),.11*sin(theta*4.+t*.56));
          gateView=(modelViewMatrix*vec4(p,1.)).xyz;
          gl_Position=projectionMatrix*vec4(gateView,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        varying vec3 gateView;
        ${clearance}
        uniform float energy,clock,age,index,caught;
        void main(){
          float t=clock*1.22+index;
          float a=st.x*6.2831853;
          float vane=sin(3.*a+t);
          float ripple=sin(11.*a-2.*t);
          float dust=sin(137.*a)*.48+sin(76.*a-t)*.34;
          float width=.077+.019*vane+.014*ripple;
          float y=st.y-.50;
          float y2=y+.136*vane+.029*ripple;
          float aa=min(.134,fwidth(y)*.54);
          float ribbon=(1.-smoothstep(.022,.022+aa,abs(y2)))*smoothstep(-.52,.66,vane);
          float stroke=(1.-smoothstep(.001,width+aa,abs(y)))*(.77+.23*sin(a*2.+2.6*t));
          float runner=.83+.22*vane+.091*dust;
          float softness=exp(-10.*abs(y))+exp(-12.*abs(y2))*.21;
          float fade=energy*(1.-smoothstep(.014,.298,age))*focusFalloff(gateView);
          float alpha=(softness*.53+stroke+.581*ribbon)*runner;
          vec3 col=mix(vec3(1.68,.286,.027),vec3(3.47,1.83,.45),stroke+.26*ribbon);
          col=mix(col,vec3(1.86,.692,.087),.33*(1.-energy));
          float hotLine=1.-smoothstep(.025,.057,abs(y));
          float trim=exp(-abs(abs(y)-width-.025)*27.);
          col+=vec3(2.27,2.03,.94)*caught;
          col=mix(col,vec3(.39,.094,.013),trim*(.64-.56*caught)*(1.-hotLine));
          alpha+=trim*.296;
          gl_FragColor=vec4(col,min(.98,alpha*fade));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
   });
   const loop=new T.Mesh(wire,arc);loop.frustumCulled=false;root.add(loop);
   const ash=new T.Points(seed,new T.ShaderMaterial({
     uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     vertexShader:`
       ${clearance}
       uniform float clock,age,energy,index,caught,px,radius;
       varying vec3 tint;
       void main(){
         float fly=mod(position.x,1.);
         float a=fly*6.2831853+(clock*.56+.071*index)*(.41+position.y);
         float outwards=max(0.,age);
         float k=position.z;
         float r=radius+pow(k,3.)*(position.y-.5)*.89;
         float l=pow(k,.38)*.32;
         r+=outwards*(1.+2.64*k);
         float y=sin(a)*r-outwards*outwards*2.8;
         float z=3.82*outwards*(k-.53)+(position.y-.5)*(.78+l);
         vec4 s=modelViewMatrix*vec4(r*cos(a),y,z,1.);
         float sparkle=pow(.5+.5*sin(clock*4.6+fly*37.),3.);
         tint=vec3(2.32,1.044,.23)*(.16+sparkle)*(1.+.96*caught)*energy;
         tint*=focusFalloff(s.xyz)*(1.-smoothstep(.02,.48+.62*caught,age));
         gl_Position=projectionMatrix*s;
         gl_PointSize=clamp(px*(2.42+2.94*sparkle+2.53*caught)*8./max(1.,-s.z),1.,21.);
       }`,
     fragmentShader:`varying vec3 tint;void main(){
       float d=length(gl_PointCoord-.5);
       gl_FragColor=vec4(tint,1.-smoothstep(.02,.5,d));
     }`
   }));ash.frustumCulled=false;root.add(ash)
 }

 // Wake from the flight path. Geometry is rebuilt from recent wingtip
 // points so even a fast bank leaves a continuous, tapering filament.
 const span=45,wakes=[];
 for(let side of [-1,1]){
    let points=Array.from({length:span},v=>new T.Vector3());
    let skin=I.surface(span-1,1,(u,w)=>[0.,0.,0.]);
    let plume=new T.Mesh(skin,new T.ShaderMaterial({
      transparent:true,uniforms:{hot},side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
      varying vec2 st;void main(){
        st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,fragmentShader:`
      varying vec2 st;uniform float hot;
      void main(){
        float vein=exp(-9.*abs(st.y-.5))+.389*sin(st.y*3.14159);
        gl_FragColor=vec4(1.83,.81,.127,hot*vein*(1.-st.x)*(1.-st.x)*.72);
      }`
    }));
    group.add(plume);plume.frustumCulled=false;
    wakes.push({points,skin,side})
 }
 // Screen-space extrusion keeps the personal record visible at high pixel ratios.
 const shade=I.surface(466,1,(u,w)=>[0,0,-466*u]);
 const count=shade.attributes.position.count;
 const stride=new T.BufferAttribute(new Float32Array(3*count),3);
 shade.setAttribute('stride',stride);
 const guide=new T.Mesh(shade,new T.ShaderMaterial({
   uniforms:{center:I.uniform(0),clock},transparent:true,depthWrite:false,
   side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
      attribute vec3 stride;
      uniform float center;
      varying vec2 st;
      void main(){
        vec4 p=viewMatrix*vec4(position,1.);
        vec3 t=mat3(viewMatrix)*stride;
        vec3 crossAxis=normalize(cross(t,p.xyz)+vec3(1.e-6,0.,0.));
        float d=-position.z-center;
        st=vec2(d,uv.y-.5);
        float w=max(.078,-.0096*p.z);
        p.xyz+=crossAxis*w*st.y;
        gl_Position=projectionMatrix*p;
      }`,
   fragmentShader:`
      uniform float clock;
      varying vec2 st;
      void main(){
        float crossfall=abs(st.y);
        float stripe=1.-smoothstep(.061,.236,crossfall);
        float soft=1.-smoothstep(.178,.49,crossfall);
        float run=pow(.5+.5*cos(st.x*1.88-5.6*clock),7.);
        float f=smoothstep(2.,6.6,st.x)*(1.-smoothstep(21.,38.,st.x));
        vec3 glow=mix(vec3(.002,.068,.158),vec3(.074,1.56,2.47),stripe);
        glow+=run*stripe*vec3(.64,1.04,1.58);
        gl_FragColor=vec4(glow,f*(stripe*.42+.27*soft+.22*run));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
 }));guide.frustumCulled=false;group.add(guide);
 let last=-1;
 const tips=[v(),v()],tangent=v(),across=v(),radial=v();
 function start(record){
   group.visible=true;gift.reset();
   guide.visible=!!record;
   if(record){
     for(let i=0;i<467;i++){
       const a=record.line[i],b=record.line[max(i-1,0)],c=record.line[min(466,i+1)];
       for(let j of [i,i+467]){
          shade.attributes.position.setXYZ(j,a[0],a[1],-i);
          stride.setXYZ(j,c[0]-b[0],c[1]-b[1],i===0||i===466?-1:-2)
       }
     }
     stride.needsUpdate=shade.attributes.position.needsUpdate=true
   }
   for(let w of wakes)for(let p of w.points)p.set(g.x,g.y,-g.d);
   last=-1
 }
 function stop(){group.visible=false}
 function tick(f,dt){
   gift.drop(f,dt)
 }
 function draw(f,bird){
   const dt=f.clock-last;
   if(dt>.0001){
     bird.wingTips(...tips);
     for(let j=0;j<wakes.length;j++){
       const {points}=wakes[j],tip=tips[j];
       if(last<0||dt>.13){
          for(let i=0;i<span;i++){points[i].copy(tip);points[i].age=1.}
       }else{
          for(let i=0;i<span;i++)points[i].age+=dt;
       }
       const now=points.pop();now.copy(tip);now.age=0;points.unshift(now)
     }
     last=f.clock
   }
   gift.render(f);clock.value=f.clock;px.value=I.renderer.domElement.height/768;
   guide.material.uniforms.center.value=g.d;
   eye.value.copy(bird.root.position);
   hot.value=(.043+.62*f.fast+.41*sm(1.46,.1,f.clock-f.stamp))*sm(.05,.43,f.elapsed)*sm(.91,.19,f.tail);
   for(const a of gates){
     const d=a.d-g.d,age=f.clock-a.t,waiting=a.t<0;
     a.root.visible=d<65&&d>-16;
     if(!a.root.visible)continue;
     const caught=a.hit;
     a.u.age.value=waiting?-2.:age;
     a.u.caught.value=caught?sm(0,.105,age):0;
     const k=sm(65,34,d);
     a.u.energy.value=k*mix(.36,1.,sm(37.,14.,d));
     a.gold.visible=waiting;
     a.gold.rotation.set(.21*sin(f.clock*2.1+.5*a.index),.41*sin(f.clock*2.52),-.164+.34*sin(f.clock*1.14));
     const s=k*(.92+.19*sin(f.clock*3.05))*sm(-.2,.84,d)*(waiting?1.:sm(.22,0.,age));
     a.gold.scale.setScalar(.87*s);a.heart.material.opacity=s*.49;
     a.spill.material.opacity=s*.31;
   }
   for(let {points,skin,side} of wakes){
     const p=skin.attributes.position,u=skin.attributes.uv;
     for(let i=0;i<span;i++){
       const a=points[i],age=min(1.,a.age*3.83);
       radial.subVectors(I.camera.position,a);
       tangent.subVectors(points[max(0,i-1)],points[min(span-1,i+1)]);
       across.crossVectors(tangent,radial).normalize().multiplyScalar(.011+.029*age);
       p.setXYZ(i,a.x-across.x,a.y-across.y,a.z-across.z);
       p.setXYZ(i+span,a.x+across.x,a.y+across.y,a.z+across.z);
       u.setX(i,age);u.setX(i+span,age)
     }
     u.needsUpdate=p.needsUpdate=true
   }
 }
 return {start,stop,draw,tick,group}
};
})();
