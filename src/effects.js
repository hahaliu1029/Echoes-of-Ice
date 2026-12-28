'use strict';
(()=>{
const I=Ice,{T,TAU,PI,v,rgb,clamp,mix,sm,span,rng,height,floorY,world,camera,uni,add,group,mesh,std,flat,geometry,surface,sin,cos,pow,sqrt,abs,min,max,floor,exp,hypot,glow}=I;
const rand=rng(633884);
const flames=[];
function fire(parent,size=1,hero=false){
 const base=group(0,0,0,parent);base.scale.setScalar(size);
 const vol=I.ember(base,rand()*80,hero);
 // Keep offsets of the snow and smoke stable across effects revisions.
 for(let i=0;i<(hero?6:18);i++)rand();
 let halo=glow(base,0,.28,0,3.1,0xff660a,.43),core=glow(base,0,.19,0,.61,0xff7910,.59,I.dot);core.renderOrder=4;halo.renderOrder=4;
 let sparks=new T.BufferGeometry(),p=new Float32Array(84);
 sparks.setAttribute('position',new T.BufferAttribute(p,3));
 let embers=new T.Points(sparks,new T.PointsMaterial({map:I.dot,color:0xffaa41,blending:T.AdditiveBlending,size:hero?.029:.054,transparent:true,depthWrite:false,toneMapped:false}));
 embers.frustumCulled=false;base.add(embers);
 let output={base,hero,size};
 flames.push({base,halo,core,sparks,p,embers,seed:rand()*100,vol,hero});return output
}
I.fire=fire;
const flameLight=new T.PointLight(0xff721c,5,5.9,1.72);world.add(flameLight);
const point=new T.PointLight(0xff7521,7.5,10,1.7);world.add(point);
const artifactLight=new T.PointLight(0x64ecff,6,12,1.7);world.add(artifactLight);
I.artifactLight=artifactLight;
const fp=v(),castWind=new T.Vector2();
function burn(time,hero,fireplaces,x,d){
 let k=sin(16*time+sin(2*time))*.069+.962+sin(8.1*time)*.097;
 hero.torch.getWorldPosition(fp);flameLight.position.copy(fp);flameLight.position.y+=.124;
 // Curl and soften the hand flame near the wet snow at the snare.
 const low=I.game.stage===1||I.game.bondTime>1.1?sm(.87,.274,fp.y-floorY(fp.x,-fp.z)):0;
 flameLight.intensity=hero.root.visible?(5.1+uni.cave.value*2.1)*k*(1.-.456*low):0;
 let dist=1e3,pos=null;
 for(let h of fireplaces)if(h.lit){let r=hypot(h.x-x,h.d-d);if(r<dist){pos=h;dist=r}}
 point.position.set(pos?.x||0,(pos?.y||0)+.72,-(pos?.d||0));point.intensity=dist<19?13.4*k:0;
 const kindled=I.kindleStep?.(time,fp,point,k,castWind);
 for(const f of flames)if(f.base.visible){
   const fresh=kindled?.pit.fx.base===f.base;
   const heat=fresh?kindled.heat:f.hero?1.-.134*low:1;
   f.vol.rise.value=heat;
   const b=f.vol.breeze.value,w=uni.wind.value;
   const inHand=f.hero||f.base.parent===hero.torch;
   const strength=f.hero?.076:.047;
   b.set(-.052-.503*w-(inHand?strength*I.game.vx:0),
         .027*sin(time*.9+f.seed)+(inHand?strength*I.game.vd:0));
   if(inHand)b.add(castWind);
   f.vol.fidelity.value=I.settings.quality==='low'?.68:I.lightPass?.79:I.settings.quality==='high'||I.photo?.active?1.27:1;
   f.halo.material.opacity=.48*k*heat;f.core.material.opacity=.39*k*heat;
   f.embers.material.opacity=fresh?sm(.078,.365,kindled.age):1;
   const loft=fresh?sm(.028,.611,kindled.age):1;
   for(let i=0;i<f.p.length;i+=3){
    let t=((time*(.53+.24*sin(7.3*i))+i*.7542+f.seed)%1)*loft;
    f.p[i]=(sin(i*4.1+time*3.3)*.24+1.43*b.x)*t;
    f.p[i+1]=.24+t*(1.08+sin(i*2.4)*.63);
    f.p[i+2]=(cos(i*1.53-time*.51)*.25+1.36*b.y)*t;
   }
   f.sparks.attributes.position.needsUpdate=true;
 }
}
const snowGeo=new T.BufferGeometry(),N=12600,particles=Float32Array.from({length:3*N},rand);
snowGeo.setAttribute('position',new T.BufferAttribute(particles,3));
const snow=new T.Points(snowGeo,new T.ShaderMaterial({uniforms:{...uni,ratio:{value:1}},transparent:true,depthWrite:false,
 vertexShader:`
  uniform float clock,wind,ratio,cave,storm,gust,snowTravel;varying float fade;varying float tail;
  void main(){
    vec3 p=position;float t=clock;
    float size=fract(dot(p,vec3(109.31,81.7,37.15)));
    vec3 span=vec3(34.,21.,34.);
    vec3 a=p*span;
    a.y-=t*(.31+size*.74);
    a.x+=-.36*t-.55*t*size-snowTravel*(.72+.62*size)+sin(p.z*74.+t*1.1+p.y*14.)*.49;
    a.z+=sin(t*.83+size*62.73)*.48;
    a=mod(a-cameraPosition,span)-span*.5;
    float boundary=1.-smoothstep(.4,.5,max(max(abs(a.x)/span.x,abs(a.z)/span.z),abs(a.y)/span.y));
    a.x+=wind*.49*a.y;
    float d=length(a);float alpha=fract(116.47*p.x+41.8*p.y);
    fade=smoothstep(.28,1.3,d)*(1.-smoothstep(9.2,15.8,d))*(1.-cave*.96)*(.34+size*.54)*(1.-smoothstep(.201+.41*storm+.33*gust,.26+.41*storm+.33*gust,alpha))*boundary;
    vec4 mv=viewMatrix*vec4(cameraPosition+a,1.);
    gl_Position=projectionMatrix*mv;tail=wind*abs(viewMatrix[0].x);
    gl_PointSize=clamp((.034+.073*size*size)*ratio*520./max(.8,d),1.,18.)*(1.+tail*tail*2.05);
  }`,
 fragmentShader:`varying float fade,tail;
 void main(){vec2 p=gl_PointCoord-.5;p.y-=p.x*(.38-.192*tail);p.y*=1.+tail*tail*4.6;float a=1.-smoothstep(.145,.5,length(p));
 gl_FragColor=vec4(1.59,1.61,1.75,a*fade);}`}));
snow.frustumCulled=false;world.add(snow);I.snow=snow;
const mistPool=[],prints=[];
const cloudMat=new T.SpriteMaterial({map:I.haze,opacity:0,transparent:true,color:0xfcfcff,depthWrite:false});
for(let i=0;i<60;i++){let s=new T.Sprite(cloudMat.clone());s.visible=false;world.add(s);mistPool.push({s,t:0,p:v(),vel:v()})}
let mistAt=0;
I.mist=(x,y,z,vel,size,alpha,life)=>{
 let m=mistPool[mistAt++%mistPool.length];m.p.set(x,y,z);m.vel.copy(vel);m.life=life;m.t=life;m.s.visible=true;m.size=size;m.a=alpha
};
const shoe=I.canvasTexture(128,c=>{
 c.fillStyle='#fff';c.shadowColor='#fff';c.shadowBlur=6;
 c.beginPath();c.ellipse(64,46,22,32,0,0,TAU);c.fill();
 c.beginPath();c.ellipse(64,92,17,17,0,0,TAU);c.fill()
});
let step=0;
const pg=new T.PlaneGeometry(1,1);pg.rotateX(-PI/2);
const boots=new T.InstancedMesh(pg,flat(0x335582,{transparent:true,opacity:.32,map:shoe,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),124);
const paw=new T.InstancedMesh(pg,flat(0x345477,{transparent:true,opacity:.36,map:I.dot,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),124);
world.add(boots,paw);boots.count=0;paw.count=0;boots.frustumCulled=paw.frustumCulled=false;
let bootAt=0,pawAt=0;
const plane=new T.Object3D();
function contact(x,d,w,h,rot=0,y=.026){
 const f=floorY(x,d);plane.position.set(x,f+y,-d);
 const n=v(floorY(x-.27,d)-floorY(x+.27,d),.54,floorY(x,d+.27)-floorY(x,d-.27)).normalize();
 plane.quaternion.setFromUnitVectors(v(0,1,0),n);plane.rotateY(rot);
 plane.scale.set(w,1,h);plane.updateMatrix();return plane.matrix
}
I.foot=(x,d,rot,animal=false,powder=true,size=.48)=>{
 if(!I.isLake(x,d)&&I.press){
   I.press(x,d,rot,animal?(size<.183?'wolf':size<.249?'deer':'mammoth'):'boot',size);
 }else{
 const m=animal?paw:boots;let i=animal?pawAt++:bootAt++;i%=124;
 m.setMatrixAt(i,contact(x,d,animal?size:.35,animal?size:.38,rot,.032));
 m.count=max(i+1,m.count);m.instanceMatrix.needsUpdate=true;
 }
 if(powder&&!I.isLake(x,d))for(let j=0;j<3;j++)I.mist(x,floorY(x,d)+.055,-d,v(rand()*.66-.33,.16+.37*rand(),rand()*.66-.33),.72,.42,.47)
};
I.contact=contact;
I.shade=(x,d,w,h,rot=0,alpha=.72)=>{
 let m=mesh(pg,flat(0x122133,{map:I.dot,depthWrite:false,opacity:alpha,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}),world,false);
 m.matrixAutoUpdate=false;
 function at(x,d,rot){m.matrix.copy(contact(x,d,w,h,rot,.041));m.matrixWorldNeedsUpdate=true}
 at(x,d,rot);return {m,at}
};
I.clearEffects=()=>{
 I.clearKindle?.();
 for(let m of mistPool){m.t=0;m.s.visible=false}
 I.clearPressed?.();boots.count=0;paw.count=0;bootAt=pawAt=0
};
I.effects=(t,dt,x,d,hero,hearths)=>{
 I.tread?.(x,d);
 burn(t,hero,hearths,x,d);
 snow.material.uniforms.ratio.value=I.renderer.domElement.height/810;
 for(let m of mistPool){
   if(m.t<=0)continue;
   m.t=max(0,m.t-dt);let u=1-m.t/m.life;
   m.s.position.copy(m.p).addScaledVector(m.vel,u*m.life);
   m.s.scale.setScalar(m.size*(.26+u));
   m.s.material.opacity=m.a*(1-u)*sm(0,.14,u);m.s.visible=m.t>0
 }
};
})();
