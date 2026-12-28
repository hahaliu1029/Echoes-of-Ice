'use strict';
// Two strings of tracks recorded in the lake. Foot spacing is integrated
// along each arc in metres, so they stay in rhythm across the tight bends.
(()=>{
const I=Ice,{T,v,uniform,sm,min,max,mix,abs,hypot,sin,cos,rng,lakeY,TAU}=I;
const root=new T.Group();I.lake.add(root);
root.rotation.x=Math.PI/2;root.position.set(-I.lake.position.x,I.lake.position.z,0);
const random=rng(9371546),marks=[];
const face=[],idx=[],rag=[],mist=[],dust=[];
function pave(which,x,d,ux,ud,sign){
 const r=.237+.035*random(),angle=.19*sign+.073*random();
 const U=ux*cos(angle)+ud*sin(angle),V=ud*cos(angle)-ux*sin(angle);
 let cx=x+ud*.449*sign,cd=d-ux*.449*sign;
 if(!I.isLake(cx,cd)||I.safeGap(cx,cd)>-1.04)return;
 if(d>170&&d<180&&abs(I.calving.local(cx,cd).along)<1.48){cx=x+ud*sign*.139;cd=d-ux*sign*.139}
 const id=marks.length;
 marks.push({x:cx,d:cd,which});
 // A shallow, scalloped heel with four distinct toenails. A broad dim
 // skirt, clipped by snow and rock, keeps each print readable at low sun.
 function pad(X,Z,rx,rz,turn,k){
   const rim=k?[[0,.015,1.56],[.75,.014,1.29],[1.14,.012,.04]]:[[0,.006,.46],[.42,.006,.28],[.727,.007,.4],[.816,.008,.59],[.956,.012,1.16],[1.043,.014,.87],[1.16,.009,.21],[1.47,.003,0]];
   const n=k?12:38;
   for(let m=0;m<rim.length;m++)for(let l=0;l<n;l++){
     let [a,h,q]=rim[m],theta=TAU*l/n;
     const f=1.+.042*sin(5*theta+1.18*id)+.056*sin(3*theta)+.013*cos(13*theta-id);
     const px=rx*sin(theta)*a*f*(1+.146*cos(theta)),pz=rz*cos(theta)*a*f;
     const tx=X+px*cos(turn)+pz*sin(turn),tz=Z+px*sin(turn)-pz*cos(turn);
     const i=face.length/3;
     face.push(cx+tx*V+tz*U,h,-cd+tx*U-tz*V);
     rag.push(id,q*(.779+.42*random()),k?1:0);
     if(m>0){
       const j=l===n-1?i-l:i+1;
       idx.push(i-n,i,j,j,j-n,i-n)
     }
   }
 }
 pad(0,0,r,r*1.105,0,0);
 for(let j=0;j<4;j++){
   const a=(j-1.5)*.485;pad(r*1.13*sin(a),r*1.194*cos(a),.055,.049,a,1)
 }
 for(let i=0;i<15;i++){
   const a=random()*TAU,w=.09+random()*.289;
   mist.push(cx+w*cos(a),.05,-cd+w*sin(a));
   dust.push(id,random(),random())
 }
}
function lay(which,lo,hi,path){
 let length=0,prev=path(lo),sign=1;
 for(let d=lo+.06;d<hi;d+=.06){
   const x=path(d),dx=x-prev;
   length+=hypot(dx,.06);prev=x;
   if(length<1.39)continue;length-=1.39;
   const h=path(d+.29)-path(d-.29),n=hypot(h,.58);
   pave(which,x,d,h/n,.58/n,sign);sign=-sign
 }
}
function main(d){
 const x=I.safeX(d);
 if(d<166||d>184)return x;
 const r=I.calving.place(-2.089,0),a=I.calving.place(-2.09,1);
 const vx=(a.x-r.x)/(a.d-r.d);
 const cut=sm(166.7,174.04,d)*sm(183.33,178.35,d);
 return mix(x,r.x+vx*(d-r.d),cut)
}
lay(0,115,196,main);lay(1,130.3,166.64,I.spurX);
const energies=new Float32Array(marks.length);
const uniforms={detail:I.uni.detail,pulse:uniform(energies),now:I.uni.clock,px:uniform(1)};
const ATTR='attribute vec3 data;uniform float now,px;uniform float pulse['+marks.length+'];varying float strength,seed;\n';
const alpha={uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true};
const floor=new T.BufferGeometry();
floor.setAttribute('position',new T.Float32BufferAttribute(face,3));floor.setIndex(idx);
floor.setAttribute('data',new T.Float32BufferAttribute(rag,3));
const skin=new T.ShaderMaterial({...alpha,vertexShader:ATTR+`
 varying vec2 sheet;varying float energy;
 void main(){
   float e=pulse[int(data.x)];
   strength=data.y;energy=e;
   seed=data.z;sheet=position.xz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,fragmentShader:`varying float strength,seed,energy;varying vec2 sheet;
 uniform sampler2D detail;
 void main(){
    vec4 frost=texture2D(detail,sheet*1.19);
    vec4 grain=texture2D(detail,sheet*3.08);
    float powder=frost.b*.56+grain.g*.44;
    float body=strength*(.21+1.56*powder)+.57*(frost.r-.5);
    float a=energy*(smoothstep(.04,.45,strength)*.54+.35*smoothstep(.41,.97,body));
    float glaze=.87*powder+.314*grain.a;
    vec3 gem=mix(vec3(.018,.026,.091),vec3(.194,.42,.573),.677*glaze);
    vec3 heat=mix(vec3(2.8,.85,.16),vec3(4.01,2.95,1.55),smoothstep(1.08,1.41,body));
    float gold=smoothstep(.606,1.21,body);
    gl_FragColor=vec4(mix(gem,heat,clamp((gold+.17*seed)*(.66+.36*energy),0.,1.)),min(1.,a));
 }`});
const feet=new T.Mesh(floor,skin);feet.renderOrder=1;root.add(feet);
const rising=new T.BufferGeometry();
rising.setAttribute('position',new T.Float32BufferAttribute(mist,3));
rising.setAttribute('data',new T.Float32BufferAttribute(dust,3));
const flakes=new T.ShaderMaterial({...alpha,blending:T.AdditiveBlending,vertexShader:ATTR+`
 void main(){
   float e=pulse[int(data.x)];
   float u=fract(data.z+now*(.6+.77*data.y));
   strength=smoothstep(.19,.879,e)*sin(u*3.14159)*(.42+.89*data.y);
   seed=u;
   vec3 p=position+vec3(-.134+.19*data.y,.041+.54*e,.076)*u;
   vec4 q=modelViewMatrix*vec4(p,1.);
   gl_PointSize=clamp(px*(1.35+3.51*data.z)*6./max(.213,-q.z),1.,17.);
   gl_Position=projectionMatrix*q;
 }`,fragmentShader:`varying float strength,seed;
 void main(){
    float c=1.-smoothstep(.028,.485,length(gl_PointCoord-.5));
    gl_FragColor=vec4(3.31,1.084,.153,strength*c);
 }`});
const sparks=new T.Points(rising,flakes);sparks.renderOrder=2;root.add(sparks);
let prior=null,now=0;
function show(g,dt){
 if(g.trail!==prior){energies.fill(0);prior=g.trail;now=0}
 root.visible=false;
 if(g.scene!=='play'||g.d<90||g.d>219||g.stage<2)return;
 if(g.echo>2.17)now=g.t;
 const elapsed=g.t-now;
 const active=I.crossing.on(g)&&!g.refuge&&(g.guideMeters>.01||g.followTouch||g.keys.has('KeyR'));
 const train=active?(I.settings.guide||g.pin===2):false;
 const wave=now>0?sm(7.24,4.52,elapsed):0;
 const branch=g.target?.spur||g.pin===2;
 if(!wave&&!train&&!energies.some(a=>a>.008))return;
 const dir=g.pin===2?Math.sign(150-g.d):1;
 let maxValue=0;
 uniforms.px.value=I.renderer.domElement.height/851;
 const origin=I.uni.echoOrigin.value;
 for(let j=0;j<marks.length;j++){
    const p=marks[j],d=hypot(p.x-g.x,p.d-g.d),forward=(p.d-g.d)*dir;
    const echo=wave*sm(.04,.39,elapsed-hypot(p.x-origin.x,p.d+origin.z)/20);
    const cue=train&&(branch===!!p.which||p.d<130||p.d>167)?sm(18,10,d)*sm(-.75,1.51,forward):0;
    let energy=max(.9*cue,echo*(p.which&&!branch?.73:1.13))*sm(1.33,3.79,d)*sm(33,19,d);
    if(g.freeze)energy=0;
    const glow=.92+.145*cos(g.t*3.67-j*.914);
    const a=I.dtmix(energies[j],glow*energy,energy>energies[j]?11:4.42,dt);
    maxValue=max(maxValue,a);energies[j]=a
 }
 root.visible=maxValue>.012
}
I.readIce=show;
})();
