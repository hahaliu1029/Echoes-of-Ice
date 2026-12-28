'use strict';
// Optional coda. Both figures are articulated meshes. The stars are bound to
// full triangles of those meshes, including the separate ears, feet and trunk.
(()=>{
const I=Ice,{T,game:g,world,camera:C,v,rng,uniform,sin,cos,PI,TAU,mix,sm,clamp,max,min,abs,floorY}=I;
const sky=new T.Group(),trail=new T.Group();
sky.name='星河迁徙';sky.visible=false;world.add(sky);sky.add(trail);
const seconds=18.6,figures=[];
const tick=uniform(0),scale=uniform(1),anchor=uniform(v()),night=uniform(0);
const common={moment:tick,px:scale,source:anchor,vision:night,detail:I.uni.detail};
const returnPoint={x:-2.43,d:457.34};
let restore=null;
const starPart=`
 varying vec3 tint;
 varying float shine;
 void main(){
  vec2 p=gl_PointCoord-.5;
  float d=length(p)*2.;
  if(d>1.)discard;
  float h=exp(-13.*d*d)*1.8+.22*exp(-3.24*d);
  h+=shine*(.45*exp(-29.*abs(p.x))+.40*exp(-29.*abs(p.y)))*(1.-d);
  gl_FragColor=vec4(tint*h,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
function starModel(adult){
 const a=createMammoth(adult,adult?1661:1412,true);
 let figure;
 a.root.traverse(o=>{if(o.isSkinnedMesh)figure=o});
 const mesh=figure.geometry,n=figure.skeleton.bones.length;
 const attr=mesh.attributes,pos=attr.position,index=mesh.index;
 // Weighted surface sampling avoids making the dense coat vertices brighter
 // than the carved ivory, eyes or trunk. Retain true bind-space skin weights.
 const accum=new Float32Array(index.count/3);
 let area=0;
 const r=rng(adult?172552:68197),A=v(),B=v(),D=v();
 for(let j=0;j<accum.length;j++){
   let a=index.getX(3*j),b=index.getX(3*j+1),c=index.getX(3*j+2);
   A.fromBufferAttribute(pos,a);B.fromBufferAttribute(pos,b);D.fromBufferAttribute(pos,c);
   let surface=B.sub(A).cross(D.sub(A)).length();
   const k=attr.color.getX(a);
   area+=surface*(k>.42?1.66:1.)*(A.z>107?1.78:.85);
   accum[j]=area
 }
 let geo=new T.BufferGeometry(),N=adult?33000:13700;
 const P=[[],[],[]],J=[[],[],[]],meta=[],hue=[];
 for(let j=0;j<N;j++){
   let h=r()*area,l=0,u=accum.length-1;
   while(l<u){let m=(l+u)>>>1;if(h>accum[m])l=m+1;else u=m}
   let x=r(),y=r();if(x+y>1){x=1-x;y=1-y}
   for(let k=0;k<3;k++){
    const i=index.getX(3*l+k);
    P[k].push(pos.getX(i),pos.getY(i),pos.getZ(i));
    J[k].push(attr.skinIndex.getX(i),attr.skinIndex.getY(i),attr.skinWeight.getX(i))
   }
   const point=index.getX(3*l);
   meta.push(x,y,r(),r());
   hue.push(attr.color.getX(point),r(),r())
 }
 for(let k=0;k<3;k++){
   geo.setAttribute(['position','P1','P2'][k],new T.Float32BufferAttribute(P[k],3));
   geo.setAttribute('rig'+k,new T.Float32BufferAttribute(J[k],3));
 }
 geo.setAttribute('meta',new T.Float32BufferAttribute(meta,4));
 geo.setAttribute('hue',new T.Float32BufferAttribute(hue,3));
 const U={...common,joints:{value:figure.skeleton.boneMatrices},calf:uniform(adult?0:1)};
 const shader=new T.ShaderMaterial({
    uniforms:U,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
    uniform mat4 joints[`+n+`];
    uniform float moment,px,calf;
    uniform vec3 source;
    attribute vec3 P1,P2,rig0,rig1,rig2,hue;
    attribute vec4 meta;
    varying vec3 tint;
    varying float shine;
    vec3 skin(vec3 p,vec3 info){
       vec4 q=vec4(p,1.);
       return mix(joints[int(info.y)]*q,joints[int(info.x)]*q,info.z).xyz;
    }
    void main(){
       vec3 a=skin(position,rig0),b=skin(P1,rig1),c=skin(P2,rig2);
       vec3 p=a*(1.-meta.x-meta.y)+meta.x*b+meta.y*c;
       vec3 worldN=normalize(cross(b-a,c-a)+vec3(.000001));
       float iv=smoothstep(.34,.72,hue.x);
       float rim=pow(1.-min(1.,abs(dot(worldN,normalize(cameraPosition-p)))),3.);
       float t=moment;
       float k1=.74+calf*.94+meta.w*2.11;
       float emerge=smoothstep(k1,k1+3.81,t);
       float fade=smoothstep(12.51+hue.z*2.44,16.78+hue.z*1.34,t);
       float a0=6.283185*floor(hue.y*6.)/6.;
       vec3 start=source+vec3(cos(a0)*.37,.15+meta.x*.35,sin(a0)*.3);
       float spir=emerge*7.27+a0;
       float loose=sin(3.14159265*emerge);
       p=mix(start,p,emerge);
       p+=loose*vec3(8.*cos(spir)+8.*(meta.x-.5),11.*sin(spir*.54)+6.9*(meta.z-.5),6.*sin(spir)+11.*(hue.z-.5));
       p+=fade*vec3(-26.-78.*meta.w,6.+26.*hue.z,14.*cos(meta.y*34.13));
       float rare=smoothstep(.987,.999,meta.z);
       float fire=pow(.5+.5*sin(5.2*t+meta.x*21.14+meta.w*35.),3.);
       vec3 blue=mix(vec3(.081,.69,1.28),vec3(.32,.98,1.53),hue.z);
       vec3 warm=vec3(1.42,.665,.147);
       float copper=clamp(.68*calf+iv*.91+rare*.78+.18*meta.w+.64*loose+.74*fade,0.,1.);
       tint=mix(blue,warm,copper)*(.095+.15*meta.z+.5*rim+.21*iv+rare*(1.08+fire*2.87));
       tint*=smoothstep(.03,.43,emerge)*(1.-smoothstep(.03,1.,fade));
       tint*=.96+.22*sin(t*2.1+meta.z*81.);
       tint*=1.+(.77-calf*.58)*emerge*(1.-fade);
       tint*=mix(.31,1.,smoothstep(.41,.95,emerge));
       shine=rare*1.51;
       vec4 mv=viewMatrix*vec4(p,1.);
       gl_PointSize=clamp(px*(1.51+meta.z*1.39+rare*(4.49+6.93*fire)),1.,36.);
       gl_Position=projectionMatrix*mv;
       gl_Position.z-=.0000041*gl_Position.w;
    }`,fragmentShader:starPart
 });
 const points=new T.Points(geo,shader);points.frustumCulled=false;points.renderOrder=6;
 sky.add(points);trail.add(a.root);
 // A thin translucent layer behind the stars defines the moving silhouette.
 const veil=new T.ShaderMaterial({
   uniforms:{...U,tuft:uniform(figure.material.map)},transparent:true,depthWrite:true,
   vertexShader:`
    varying vec3 wf,nrm,local,hair;
    varying vec2 cut;
    attribute vec3 color;
    #include <skinning_pars_vertex>
    void main(){
      #include <skinbase_vertex>
      #include <beginnormal_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      hair=color;cut=uv;
      nrm=normalize(normalMatrix*objectNormal);
      local=position;
      vec4 p=modelViewMatrix*vec4(transformed,1.);
      wf=p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    uniform float moment,calf;
    uniform sampler2D detail,tuft;
    varying vec2 cut;
    varying vec3 wf,nrm,local,hair;
    void main(){
       float t=moment;
       float contour=pow(1.-max(0.,dot(normalize(nrm),-normalize(wf))),2.85);
       vec4 s=texture2D(detail,local.zy*vec2(.00091,.00113)+.031);
       float birth=smoothstep(4.1+calf*.971,6.58+calf*.71,t);
       float fade=1.-smoothstep(12.65,15.61,t);
       float shell=birth*fade;
       if(shell<.003||texture2D(tuft,cut).a<.3)discard;
       float iv=smoothstep(.3,.67,hair.r);
       vec3 c=mix(vec3(.004,.018,.047),vec3(.014,.121,.207),s.r);
       c=mix(c,vec3(.147,.061,.041)*s.r,calf*.59);
       c+=mix(vec3(.088,.59,1.32),vec3(1.4,.52,.156),calf)*contour*.64;
       c+=vec3(1.03,.573,.14)*iv*(.31+.69*contour);
       gl_FragColor=vec4(c,shell*.76);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
    }`
 });
 figure.material=veil;figure.frustumCulled=false;figure.castShadow=false;figure.receiveShadow=false;
 figure.renderOrder=5;
 return {a,figure,adult,U}
}

// Each footprint is planted at the contact phase of the corresponding leg.
// Use closed-form trajectories so stepping, pausing and replaying give the
// same position even when the renderer is slower than the animation clock.
function tracks(){
 const r=rng(73821),P=[],seed=[],vector=[];
 for(let {adult,a} of figures){
   const size=adult?10.31:14.94,unit=size*(adult?.019:.00675),stride=size*a.stride(),yaw=adult?-1.39:-1.548;
   for(let j=0;j<4;j++){
     const front=j>=2,side=(j%2)*2-1,offset=(front?.22:0)+(side>0?.5:0);
     const x=(front?27:26)*side*unit,z=(front?54:-58)*unit+stride*.5*a.stance(0);
     for(let k=-1;k<6;k++){
       const birth=4+(k+offset-(adult?.19:2.1)/TAU)*stride/4.93;
       if(birth<4.7||birth>14.3)continue;
       const X=(adult?20:74)-4.93*(birth-3.45)+cos(yaw)*x+sin(yaw)*z;
       for(let l=0;l<(adult?248:133);l++){
          const a=r()*TAU,h=r()**.66;
          P.push(X,adult?-15.28:-13.22,(adult?0:3.75)+cos(yaw)*z-sin(yaw)*x);
          seed.push(birth,adult?0:1,h,r());
          vector.push(cos(a),sin(a),r());
       }
     }
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
 geo.setAttribute('seed',new T.Float32BufferAttribute(seed,4));
 geo.setAttribute('vector',new T.Float32BufferAttribute(vector,3));
 const tracks=new T.Points(geo,new T.ShaderMaterial({
    uniforms:common,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
     uniform float moment,px;
     attribute vec4 seed;
     attribute vec3 vector;
     varying vec3 tint;
     varying float shine;
     void main(){
       float R=1.-seed.y*.433;
       float t=max(moment-seed.x,0.);
       float h=seed.z;
       vec3 jitter=vec3(vector.x,0.,vector.y);
       vec3 p=position+R*h*(2.91+4.41*t)*jitter;
       p.y+=R*(-.431+sin(t*4.3+h*1.74)*.26);
       p.y+=vector.z*vector.z*R*(1.+h*2.)*sin(min(t*1.43,3.14159));
       p.x+=t*t*(1.93+vector.z*1.3);
       p.y+=t*t*vector.y*1.03;
       float sparkle=pow(.5+.5*sin(t*6.1+h*12.+seed.w*17.),4.);
       float k=smoothstep(0.,.25,t)*(1.-smoothstep(.328,2.87,t));
       k*=smoothstep(5.15,6.18,moment)*(1.-smoothstep(12.72,15.31,moment));
       tint=mix(vec3(.148,.58,.98),vec3(1.08,.532,.166),seed.y*.69+seed.w*.31)*k;
       shine=smoothstep(.952,.99,seed.w);
       tint*=R*(.106+.32*sparkle+.714*shine);
       gl_PointSize=clamp(px*(2.7+3.22*sparkle+3.43*shine),1.,26.);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }
    `,fragmentShader:starPart
 }));
 tracks.frustumCulled=false;tracks.renderOrder=7;trail.add(tracks)
}
function sparks(){
 const r=rng(192487),positions=[],ids=[];
 for(let i=0;i<6400;i++){
   positions.push(r(),r(),r());ids.push(i%6,r(),r())
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('seed',new T.Float32BufferAttribute(ids,3));
 const shine=new T.Points(geo,new T.ShaderMaterial({uniforms:common,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   vertexShader:`
    uniform float moment,px;
    uniform vec3 source;
    attribute vec3 seed;
    varying vec3 tint;
    varying float shine;
    void main(){
      float q=seed.x*1.0472;
      float s=position.z;
      float t=moment;
      float r=seed.z*seed.z;
      float u=clamp((t-.52-.063*seed.x-1.48*r)*.204,0.,1.);
      float a=q+u*8.81;
      float b=pow(u,2.2);
      vec3 p=source;
      p+=vec3((.42+u*3.38)*cos(a),1.651+3.3*u+79.*b,(.34+u*2.81)*sin(a)-79.*b);
      p+=vec3(6.62,1.27,-4.3)*sin(4.87*u);
      p+=vec3(-1.35+sin(a*.84)*18.-9.4*sin(6.4*u),2.4*sin(a*1.21),3.48*cos(a))*b;
      p+=(position-.5)*(.095+u*1.52+pow(r,1.43)*3.19+u*b*5.);
      float spark=pow(.5+.5*sin(t*2.4+position.x*18.),3.);
      shine=smoothstep(.962,.997,seed.y);
      tint=mix(vec3(.14,.59,1.05),vec3(1.37,.673,.184),.14+seed.x*.15);
      tint*=(.056+.27*spark+shine*.93)*smoothstep(.0,.08,u)*(1.-smoothstep(.55,.98,u));
      tint*=.67+.59*(1.-r);
      gl_PointSize=clamp(px*(2.04+spark*2.54+shine*6.93+r*3.31),1.,27.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:starPart
 }));
 shine.frustumCulled=false;shine.renderOrder=7;sky.add(shine)
}
function prepare(){
 if(figures.length)return;
 figures.push(starModel(true),starModel(false));tracks();sparks()
}
const top=document.getElementById('visionTools');
function start(){
 const title=g.scene==='title',ending=g.scene==='ending'||I.ui.kind==='end';
 if(I.ui.kind)I.ui.close();
 if(!title)I.save();
 restore={title,ending};
 prepare();
 begin()
}
function begin(){
 I.reset({...returnPoint,stage:7,guarded:true,found:[0,1,2,3,4,5],fires:[4,5,6],song:[0,1,2],yaw:0,pitch:.061,facing:PI,won:true});
 I.scene('vision');
 g.t=6.451;g.arrival=1.36;g.visionClock=0;I.audio.sync();
 top.hidden=false;sky.visible=true;I.audio.cue('charm');
 g.story=[[.65,'rumble'],[5.88,'baby'],[12.81,'mother']]
}
function exit(){
 if(g.scene!=='vision')return;
 if(I.photo?.active)I.photo.close();
 sky.visible=false;top.hidden=true;
 if(I.ui.kind)I.ui.close();
 I.reset(restore.title?null:g.save);
 I.scene(restore.title?'title':'play');
 I.ui.titleUpdate();g.arrival=restore.ending?0:1.14;
 if(restore.ending){I.render(0);I.ui.end()}
}
function replay(){
 if(I.ui.kind)I.ui.close();
 begin()
}
function portrait(){
 if(g.scene!=='vision'||I.ui.kind!=='stars')return;
 const {t,visionClock}=g;
 I.ui.close();
 // Preserve the user's journey and soundtrack. Repose the two real
 // star skeletons at the raised trunks and return to the same end card.
 g.visionClock=8.12;g.t=6.451+g.visionClock;g.arrival=0;
 I.render(0);
 I.photo.open(false,()=>{
   g.t=t;g.visionClock=visionClock;
   I.render(0);I.ui.visionEnd()
 })
}
function update(dt){
 if(g.scene!=='vision')return;
 g.visionClock+=dt;
 if(g.visionClock>=seconds&&!g.paused)I.ui.visionEnd()
}
function render(){
 if(C.view?.enabled)C.clearViewOffset();
 const t=tick.value=g.visionClock,aspect=C.aspect,narrow=sm(1.35,.47,aspect);
 const base=returnPoint,by=floorY(base.x,base.d);
 const up=sm(.69,6.58,t)*sm(18.62,13.86,t);
 const move=sm(.1,seconds,t);
 const compact=sm(1.22,.431,aspect);
 const rise=1.-up;
 C.position.set(base.x+3.92+1.31*move-compact*(.78+1.1*move)*rise,by+1.35-.52*up,-base.d+5.28+1.63*up+compact*(4.1*rise+.74));
 C.position.y=max(C.position.y,floorY(C.position.x,-C.position.z)+.342);
 C.fov=52.1+24.91*up+17*narrow;
 const h=mix(.072,.378,up)+.004*sin(t*.54)*up;
 const swivel=-.216-.094*move+.027*up+compact*((.104*move+.112)*rise-.026*up);
 C.lookAt(C.position.x+sin(swivel),C.position.y+Math.tan(h),C.position.z-cos(swivel));
 C.updateProjectionMatrix();
 const theta=.748,dist=129;
 trail.rotation.x=theta;
 trail.position.set(-38.4+11.7*narrow,by+1.1+sin(theta)*dist,-base.d-cos(theta)*dist+7.06);
 const span=1-.374*narrow,velocity=4.93*span;
 trail.scale.setScalar(span);
 night.value=up;
 scalePoints();
 anchor.value.set(base.x,by-.27,-base.d);
 for(let {a,figure,adult,U} of figures){
   const root=a.root;
   const x=(adult?20:74)-velocity*(t-3.45)/span;
   root.position.set(x,adult?-15.28:-13.22,adult?0:3.75);
   root.rotation.y=adult?-1.39:-1.548;
   root.scale.setScalar(adult?10.31:14.94);
   const call=adult?sm(8.52,10.9,t)*sm(14.,11.,t)*.98:.79*sm(5.44,6.48,t)*sm(8.,6.52,t);
   a.update({time:t,phase:(t-4.)*4.93/(root.scale.y*a.stride(0))*TAU+(adult?.19:2.1),move:1,run:0,call,wind:.5,warm:0});
   root.updateWorldMatrix(true,true);figure.skeleton.update();
   U.joints.value=figure.skeleton.boneMatrices
 }
 I.focusMoment={d:9,k:0}
}
document.getElementById('leaveStars').onclick=exit;
document.getElementById('snapStars').onclick=()=>I.photo.open();
const scalePoints=()=>{scale.value=clamp(I.renderer.domElement.height/800,.54,3.54)*(.83+.17*trail.scale.y)};
I.migration={start,exit,replay,portrait,update,render,seconds,sky,scalePoints}
})();
