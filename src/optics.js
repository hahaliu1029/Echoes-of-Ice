'use strict';
(()=>{
const I=Ice,{T,renderer:R,world,camera,uni,uniform,sm,clamp,sin,min,max,v}=I;
const gl=R.getContext();
const floatRT=R.capabilities.isWebGL2&&!!gl.getExtension('EXT_color_buffer_float');
const type=floatRT?T.HalfFloatType:T.UnsignedByteType;
const target=(depth=false)=>new T.WebGLRenderTarget(8,8,{type,depthBuffer:depth,depthTexture:depth?new T.DepthTexture(8,8,T.UnsignedIntType):undefined,stencilBuffer:false});
let scene=target(true),base=target(),half=target(),blurA=target(),blurB=target(),lens=target(),plane=new T.PlaneGeometry(2,2),sample=0;
const postCam=new T.OrthographicCamera(-1,1,1,-1,0,1),screen=new T.Mesh(plane);
screen.frustumCulled=false;
const params={...uni,eye:uniform(camera.position),cam:uniform(camera.matrixWorld),slope:uniform(1),frame:uniform(scene.texture),depth:uniform(scene.depthTexture),halo:uniform(blurA.texture),bloom:uniform(lens.texture),src:uniform(null),pixel:uniform(new T.Vector2()),axis:uniform(new T.Vector2()),sunPos:uniform(v()),aspect:uniform(1),danger:uniform(0),cold:uniform(0),boost:uniform(1),focus:uniform(new T.Vector2()),menu:uniform(1)};
function shader(fs){
 return new T.ShaderMaterial({uniforms:params,depthWrite:false,depthTest:false,toneMapped:false,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 varying vec2 st;
 uniform sampler2D frame,depth,src,halo,bloom,detail;
 uniform vec2 pixel,axis,focus;
 uniform vec3 sunPos,eye;uniform mat4 cam;uniform float slope;
 uniform float aspect,storm,night,cave,clock,danger,cold,boost,menu;
 // Keep a corrupted subpixel out of every bloom tap, including the light shafts.
 bool invalidHDR(vec3 c){
   return any(isnan(c))||any(isinf(c))||any(greaterThan(abs(c),vec3(2048.)));
 }
 vec3 hdr(vec2 uv){
   vec3 c=texture2D(frame,uv).rgb;
   if(invalidHDR(c)){
     vec3 a=texture2D(frame,uv+pixel*vec2(-2.,0.)).rgb;
     vec3 b=texture2D(frame,uv+pixel*vec2(2.,0.)).rgb;
     if(!invalidHDR(a)&&!invalidHDR(b))return .5*(a+b);
     return invalidHDR(a)?(invalidHDR(b)?vec3(.05,.08,.11):b):a;
   }
   return c;
 }
 float Y(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float Z(vec2 u){float z=texture2D(depth,u).r;return .112/(1.0-z*.99998328358);}
 `+fs})
}
const extract=shader(`
 vec3 lane(vec2 pos){
  vec3 c=hdr(pos);
  float v=Y(c);return c*(smoothstep(.6,2.2,v)*min(1.,3./max(.01,v)));
 }
 void main(){
  vec2 p=pixel*.86;
  vec3 c=lane(st+p)+lane(st-p)+lane(st+vec2(p.x,-p.y))+lane(st+vec2(-p.x,p.y));
  gl_FragColor=vec4(.25*c,1.);
 }`);
const blur=shader(`
 void main(){
   vec3 c=texture2D(src,st).rgb*.227027;
   c+=.316216*(texture2D(src,st+axis*1.384615).rgb+texture2D(src,st-axis*1.384615).rgb);
   c+=.070270*(texture2D(src,st+axis*3.230769).rgb+texture2D(src,st-axis*3.230769).rgb);
   gl_FragColor=vec4(c,1.);
 }`);
const grade=shader(`
 uniform float dissolve;uniform sampler2D previous;
 float beam(vec3 rd,float len,vec3 foot,vec2 dv,float r){
   vec3 diff=eye-foot;
   vec2 offset=diff.xz-diff.y*dv;
   vec2 heading=rd.xz-rd.y*dv;
   float ls=max(.0001,dot(heading,heading));
   float s=clamp(-dot(offset,heading)/ls,.0,len);
   vec3 p=diff+rd*s;
   vec2 k=offset+heading*s;
   float a=exp(-dot(k,k)/(r*r));
   float y=p.y;
   float hit=smoothstep(.12,1.+r,min(len-s,s)+.44*r);
   vec2 vp=p.xz+vec2(.07*clock,0.)-y*dv;
   float f=texture2D(detail,vp*.059).g;
   return hit*a*smoothstep(-1.,.39,y)*(1.-smoothstep(6.,13.,y))*(.14+.061*y)*(.47+f)*min(1.,len*.34);
 }
 float aoTap(vec2 u,float z,float r){
  float d=z-Z(u);return smoothstep(.014,.102,d/r)*(1.-smoothstep(.15,1.,abs(d)/r));
 }
 float ao(vec2 u,float z){
   vec2 s=min(.027,.093/max(z,1.))*vec2(1./aspect,1.);
   float occ=0.;
   vec2 dir=vec2(.973,.23);
   float k=clamp(z*.076,.31,1.35);
   for(int i=0;i<5;i++){
    vec2 q=dir*s*(.315+.276*float(i));
    float a=aoTap(u+q,z,k);
    float b=aoTap(u-q,z,k);
    occ+=a*b+.154*(a+b);
    dir=mat2(.667,-.745,.745,.667)*dir;
   }
   return 1.-.54*min(1.,occ*.32)*(1.-smoothstep(11.,42.,z));
 }
 // Thin-lens defocus. Keep the in-focus silhouette out of background
 // samples. A fixed golden-angle disk prevents swimming when the frame stops.
 vec3 focusLens(vec3 c,float z){
   float d=focus.x;
   float k=abs((z-d)/max(.112,z));
   float blur=focus.y*min(1.7,k)*.009;
   float amount=smoothstep(.45,2.48,blur/pixel.y);
   if(amount==0.)return c;
   vec2 unit=vec2(1./aspect,1.)*blur;
   vec3 sum=c;float wt=1.;
   vec2 point=vec2(.72,.694);
   for(int i=0;i<21;i++){
     vec2 uv=st+unit*point*sqrt((float(i)+.43)*.047619);
     float depthHere=Z(uv);
     vec3 a=hdr(uv);
     float weight=1.+.20*smoothstep(.5,3.,Y(a));
     weight*=z>d?smoothstep(.92,1.13,depthHere/d):.76;
     sum+=a*weight;wt+=weight;
     point=mat2(-.737369,.675490,-.675490,-.737369)*point;
   }
   return mix(c,sum/wt,amount);
 }
 vec3 film(vec3 c){
    c=max(c,vec3(0.));
    return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 }
 void main(){
   vec3 c=hdr(st);
   float z=Z(st);
   if(focus.y>.001)c=focusLens(c,z);
   if(z<43.)c*=mix(ao(st,z),1.,smoothstep(.061,.21,focus.y*abs((z-focus.x)/max(z,.1))));
   if(cave>.001){
     vec3 ray=mat3(cam)*vec3((st-.5)*2.*vec2(aspect,1.)*slope,-1.);
     float l=length(ray);
     vec3 rd=ray/l;
     float k=beam(rd,l*z,vec3(-6.2,7.1,-268.),vec2(.34,-.17),1.84);
     k+=.73*beam(rd,l*z,vec3(-3.6,7.2,-267.),vec2(.34,-.17),.48);
     k+=.76*beam(rd,l*z,vec3(7.67,7.1,-259.),vec2(.17,.11),1.76);
     k+=.93*beam(rd,l*z,vec3(6.26,6.3,-238.),vec2(-.34,-.14),1.57);
     k+=.76*beam(rd,l*z,vec3(10.85,10.2,-291.),vec2(.23,.1),.91);
     c+=vec3(.33,.88,1.2)*k*.62*cave;
   }
   vec3 b=texture2D(bloom,st).rgb,h=texture2D(halo,st).rgb;
   vec2 delta=sunPos.xy-st;
   float sunDist=length(delta*vec2(aspect,1.));
   float vis=(1.-cave)*(1.-night)*(1.-storm)*sunPos.z;
   vec3 shafts=vec3(0.);
   if(vis>.001){
    vec2 q=st;
    for(int i=0;i<12;i++){q+=delta*.058;shafts+=texture2D(halo,q).rgb*.023;}
    shafts*=vis*exp(-sunDist*2.4);
   }
   c+=vec3(1.,.78,.48)*shafts*.62+b*.103+h*.062;
   float y=Y(c);
   c*=mix(vec3(.88,.962,1.10),vec3(1.055,1.0,.975),smoothstep(.18,.87,y));
   c=mix(vec3(Y(c)),c,1.055);
   c=film(c*mix(.761,.728,menu)*boost);
   vec2 uv=st-.5;float vign=dot(uv,uv);
   c*=1.-smoothstep(.12,.63,vign)*(.52+menu*.22+storm*.27);
   float frost=max(cold,danger);
   if(frost>.01){
      float crust=texture2D(detail,st*.69).g*.38+texture2D(detail,st*.12).g;
      float m=smoothstep(.43,.72,crust*.47+vign+.15*frost);
      c=mix(c,vec3(.58,.85,1.),frost*m*.77);
   }
   if(dissolve>.0001)c=mix(c,texture2D(previous,st).rgb,dissolve);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   gl_FragColor.rgb+=.009*(grain-.5);
 }`);
function pass(material,out,input,dx=0,dy=0){
 if(input){params.src.value=input.texture;params.axis.value.set(dx/input.width,dy/input.height)}
 screen.material=material;R.setRenderTarget(out);R.render(screen,postCam)
}
function resize(){
 const w=R.domElement.width,h=R.domElement.height;
 const samples=I.lightPass&&!I.photo?.active?0:4;
 if(w===scene.width&&h===scene.height&&samples===sample)return;
 if(sample!==samples){scene.dispose();scene.samples=samples;sample=samples}
 scene.setSize(w,h);
 for(let t of [base,blurA,blurB])t.setSize(Math.ceil(w/4),Math.ceil(h/4));
 for(let t of [half,lens])t.setSize(Math.ceil(w/12),Math.ceil(h/12));
 params.pixel.value.set(1/w,1/h);params.aspect.value=w/h
}
const sp=v(),mirrorCam=camera.clone(),mirrorTarget=target(true),flip=new T.Matrix4().makeScale(1,-1,1);
const projection=v(),viewpoint=v();
function reflection(){
 const d=I.game.d,visible=d>60&&d<229&&(I.settings.quality!=='low'||!!I.photo?.active);
 uni.mirror.value=visible?1:0;
 if(!visible)return;
 const scale=I.settings.quality==='high'||I.photo?.active ? .65 : I.lightPass ? .32:.42;
 mirrorTarget.setSize(Math.ceil(scene.width*scale),Math.ceil(scene.height*scale));
 mirrorCam.copy(camera);
 mirrorCam.position.y=2*I.lakeY-camera.position.y;
 camera.getWorldDirection(viewpoint);viewpoint.y=-viewpoint.y;
 mirrorCam.up.set(0,1,0).applyQuaternion(camera.quaternion);mirrorCam.up.y=-mirrorCam.up.y;
 mirrorCam.lookAt(viewpoint.add(mirrorCam.position));mirrorCam.updateMatrixWorld();
 uni.iceMatrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
 // Oblique near plane rejects everything under the ice.
 const p=new T.Plane(v(0,1,0),-I.lakeY+.012).applyMatrix4(mirrorCam.matrixWorldInverse);
 const clip=new T.Vector4(p.normal.x,p.normal.y,p.normal.z,p.constant);
 let e=mirrorCam.projectionMatrix.elements;
 const q=new T.Vector4((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
 clip.multiplyScalar(2/clip.dot(q));e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1.;e[14]=clip.w;
 R.setRenderTarget(mirrorTarget);I.lake.visible=false;I.snow.visible=false;
 const auto=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;
 R.render(world,mirrorCam);
 I.lake.visible=true;I.snow.visible=true;R.shadowMap.autoUpdate=auto;
 uni.iceMap.value=mirrorTarget.texture
}
// Only the HDR pipeline retains its last scene buffer. With a direct
// framebuffer, keep a still of the outgoing view before changing poses.
const before=camera.clone();
let previous=target(),reserve=target();
let directImage=null,prevDirect=false;
const mixLayer=shader(`uniform sampler2D outgoing;uniform float blend;
 void main(){gl_FragColor=vec4(texture2D(outgoing,st).rgb,blend);}`);
params.outgoing=uniform(null);params.blend=uniform(0);
mixLayer.transparent=true;
params.previous=uniform(null);params.dissolve=uniform(0);
let cut=0,cutAt=-10,cutLength=.376,trip;
function overlay(amount){
 const clear=R.autoClear;R.autoClear=false;
 params.blend.value=amount;params.outgoing.value=directImage;
 pass(mixLayer,null);R.autoClear=clear
}
function shotOf(g){return g.scene==='play'?(I.threshold.showing()?2:g.listen?1:0):0}
I.beforeShot=(g)=>{
 if(!prevDirect||trip!==g.trail||(!g.puzzle&&!g.gateFlash&&!cut)||I.photo?.active)return;
 const next=shotOf(g);
 if(next===cut||g.scene!=='play'||!(g.puzzle||next===2||cut===2))return;
 // The system backbuffer may be RGB while a framebuffer texture is RGBA,
 // so copy through a detached same-size canvas only once per transition.
 const source=R.domElement,w=source.width,h=source.height;
 if(!directImage||directImage.image.width!==w||directImage.image.height!==h){
   directImage?.dispose();
   const still=document.createElement('canvas');still.width=w;still.height=h;
   directImage=new T.CanvasTexture(still);
   directImage.generateMipmaps=false;directImage.minFilter=T.LinearFilter
 }
 uni.mirror.value=0;R.setRenderTarget(null);R.render(world,before);
 // A jump, turn or bearing can interrupt the memory while it is still
 // dissolving. Preserve that intermediate composite, not the hidden view.
 if(g.t-cutAt<cutLength&&params.outgoing.value===directImage)overlay(params.blend.value);
 directImage.image.getContext('2d',{alpha:false}).drawImage(source,0,0);
 directImage.needsUpdate=true
};
function matchCut(g,photo,direct){
 const shot=shotOf(g);
 const overlap=trip===g.trail&&g.t-cutAt<cutLength;
 const opacity=overlap?params.dissolve.value:0;
 const interrupt=overlap?clamp((g.t-cutAt)/cutLength):1;
 params.dissolve.value=0;params.previous.value=null;
 if(photo)return;
 if(trip!==g.trail){cut=0;trip=g.trail;cutAt=-10}
 if(!shot&&!cut&&g.t-cutAt>cutLength)return;
 if(cut!==shot){
   const gate=shot===2||cut===2;
   cutLength=(gate?(shot?.324:g.gateIntro?.465:.21):.376)*(.55+.45*interrupt);
   cut=shot;cutAt=(g.puzzle||gate)&&g.scene==='play'&&(scene.width>16||direct)?g.t:-10;
   if(cutAt>=0&&!direct){
     if(opacity>.0001){
       params.dissolve.value=opacity;params.previous.value=previous.texture;
       const outgoing=previous;previous=reserve;reserve=outgoing
     }
     previous.setSize(Math.ceil(scene.width*.72),Math.ceil(scene.height*.72));
     params.eye.value=before.position;params.cam.value=before.matrixWorld;
     pass(grade,previous);
     params.eye.value=camera.position;params.cam.value=camera.matrixWorld
   }
 }
 const age=g.t-cutAt;
 if(!direct&&age>=0&&age<cutLength){
   params.previous.value=previous.texture;params.dissolve.value=1-sm(0,cutLength,age)
 }
}
I.useHDR=floatRT;
I.optics=(g)=>{
 let settings=I.photo?.active?I.photo.settings:null;
 params.boost.value=2**(settings?.ev??0);
 let focus=I.focusMoment;
 if(settings)params.focus.value.set(settings.focus,settings.blur);
 else if(g.scene==='ending')params.focus.value.set(I.family.focus,.61*sm(2.85,4.61,g.ending)*sm(9.64,7.92,g.ending));
 else if(g.scene==='play'&&focus)params.focus.value.set(focus.d,focus.k);
 else params.focus.value.set(12,0);
 const direct=!floatRT||I.settings.quality==='low'&&!settings;
 if(!settings){
   if(prevDirect!==direct){cutAt=-10;prevDirect=direct}
   matchCut(g,settings,direct);
   if(g.stage===4||g.gateFlash)before.copy(camera)
 }else params.dissolve.value=0;
 if(direct){
   uni.mirror.value=0;R.setRenderTarget(null);R.render(world,camera);I.counters={...R.info.render};
   if(!settings&&directImage&&g.t-cutAt>=0&&g.t-cutAt<cutLength){
      overlay(1-sm(0,cutLength,g.t-cutAt))
   }else if(directImage&&!settings){
     directImage.dispose();directImage=null;params.outgoing.value=null
   }
   return
 }
 resize();reflection();R.setRenderTarget(scene);R.render(world,camera);
 I.counters={...R.info.render};
 sp.copy(camera.position).addScaledVector(I.sunDir,1000).project(camera);
 params.sunPos.value.set(.5*sp.x+.5,.5*sp.y+.5,sp.z>1.?0:1);
 params.slope.value=Math.tan(camera.fov*Math.PI/360);
 params.cold.value=1.-sm(0,72,g.warmth);
 params.danger.value=sm(0,1,g.danger);params.menu.value=g.scene==='title'?1:0;
 pass(extract,base);
 pass(blur,blurB,base,1.21,0);
 pass(blur,blurA,blurB,0,1.21);
 pass(blur,half,blurA,7.5,0);
 pass(blur,lens,half,0,2.5);
 pass(grade,null)
};
})();
