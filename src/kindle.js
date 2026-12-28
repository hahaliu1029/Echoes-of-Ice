'use strict';
(()=>{
 const I=Ice,{T,v,world,clamp,mix,sm,sin,cos,atan2,hypot,min,max,uniform}=I;
 // Only the successful interaction commits fuel. The player can let go of
 // the key at any point, even after the bark has left the torch.
 let cast=null,burn=null,view=null;
 // Sample before updating bodies. A critically damped blend avoids abrupt
 // lens changes when a hold ends early, movement resumes or time stops.
 I.kindleView=g=>{
   const pit=g.near?.tag==='fire'&&g.hold>0?g.near.obj:null;
   if(!pit&&!view)return 0;
   const t=g.t;
   if(!view){
      // Lock the opposite shoulder for the whole throw. Never orbit
      // through the calf when it turns its head to face the sparks.
      const f=atan2(pit.x-g.x,pit.d-g.d);
      const side=(g.cub.x-g.x)*cos(f)-(g.cub.d-g.d)*sin(f);
      view={k:0,speed:0,last:t-g.hold*g.near.time,dir:side>.08?1:-1,
            near:sm(3.19,1.25,g.near.h),down:sm(-.04,.71,g.y-pit.y),pit};
   }
   const dt=t-view.last;
   if(dt<=0)return view.k;
   view.last=t;
   if(pit){
     view.pit=pit;view.until=t;view.fast=view.lit=false;
     const a=atan2(pit.x-g.x,pit.d-g.d)-g.yaw;
     // Lateral overlap is greatest just to the right of the traveller.
     const overlap=sm(.87,.19,Math.abs(sin(a)-.117));
     view.target=(.09+.91*overlap)*sm(-.14,.68,cos(a))*(I.settings.comfort ? .28 : 1)
   }else if(g.move>.13||g.jump>.02||!view.lit)view.fast=true;
   const target=view.until>=t&&!view.fast?view.target*sm(3.67,3.21,g.manual||0):0;
   const k=target>view.k?9.48:view.fast?11.2:8.15;
   const f=view.k-target,m=view.speed+k*f,d=Math.exp(-k*dt);
   view.k=clamp(target+(f+m*dt)*d);
   view.speed=(view.speed-k*m*dt)*d;
   if(!pit&&t>view.until&&view.k<.0002){view=null;return 0}
   return view.k
 };
 I.castAngle=()=>view;
 function begin(g,pit){
   const far=sm(1.08,3.49,hypot(pit.x-g.x,pit.d-g.d));
   return {pit,far,release:.572-.078*far,seconds:g.near.time,
     shearX:0,shearZ:0,previous:v(),origin:v(),to:v(pit.x,pit.y+.302,-pit.d),last:g.t};
 }
 I.kindlePose=g=>{
   const t=g.t,holding=g.hold>0&&g.near?.tag==='fire';
   if(holding){
     const pit=g.near.obj;
     if(cast?.pit!==pit||cast.cancel!=null||g.hold<cast.phase){
       const prior=cast;
       cast=begin(g,pit);
       // A quick re-press must not teleport the wrist back into stance.
       if(prior?.weight>0)cast.recover={weight:prior.weight,sweep:prior.sweep,follow:prior.follow}
     }
     const c=cast,dx=pit.x-g.x,dz=g.d-pit.d;
     c.last=t;c.phase=g.hold;
     const yaw=atan2(dx,dz)-g.facing;
     c.aim=clamp(atan2(sin(yaw),cos(yaw)),-.83,.83);
     c.slope=clamp(2.42*(pit.y-g.y)/max(1,hypot(dx,dz)),-1,1);
   }else if(!cast)return;
   else if(cast.hit==null&&cast.cancel==null&&t>cast.last)cast.cancel=cast.last;
   const c=cast,h=c.phase;
   const out=c.hit!=null?sm(.39,.02,t-c.hit):c.cancel!=null?sm(.20,0,t-c.cancel):1;
   if(out<=0){cast=null;return}
   c.weight=sm(.019,.304,h)*out;
   c.sweep=sm(c.release-.222,c.release+.121,h);
   c.follow=sm(c.release+.027,c.release+.33,h);
   if(c.recover&&h<.26){
     const residual=c.recover.weight*sm(.26,0,h)*out;
     c.weight+=residual*(1-c.weight);
     const blend=residual/max(.001,c.weight);
     c.sweep=mix(c.sweep,c.recover.sweep,blend);
     c.follow=mix(c.follow,c.recover.follow,blend)
   }
   return c
 };
 function cool(){
   if(!burn)return;
   burn.color.array.set(burn.base);burn.color.needsUpdate=true;
   burn=null
 }
 I.kindleLit=(pit,t)=>{
   if(cast?.pit===pit){cast.hit=t;cast.phase=1}
   if(view?.pit===pit){view.until=t+(pit===I.camps[6]?.813:.399);view.lit=true}
   cool();
   // Each hearth owns its coal vertices but all share a material. Advance
   // the heat front outwards on this bed without touching the others.
   const {position:p,color}=pit.coals.geometry.attributes,delay=new Float32Array(p.count);
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
     delay[i]=max(0,.52*hypot(x,z)+.20*(.21-y)+.023*sin(47*x+26*z)-.04)
   }
   burn={pit,start:t,color,base:color.array.slice(),delay}
 };
 const particles=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(3*88),3);
 const ember=new T.BufferAttribute(new Float32Array(4*88),4);
 const drift=new T.BufferAttribute(new Float32Array(3*88),3);
 particles.setAttribute('drift',drift);
 particles.setAttribute('position',pos);particles.setAttribute('ember',ember);
 const pixels=uniform(1);
 const cloud=new T.Points(particles,new T.ShaderMaterial({
   uniforms:{pixels},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
   vertexShader:`
     attribute vec4 ember;
     attribute vec3 drift;
     varying vec2 trail;
     uniform float pixels;
     varying vec3 glow;
     void main(){
       vec4 q=projectionMatrix*viewMatrix*vec4(position,1.);
       gl_Position=q;
       gl_PointSize=clamp(pixels*projectionMatrix[1][1]*ember.a/max(.1,q.w),1.,288.);
       trail=(mat3(viewMatrix)*drift).xy;
       glow=ember.rgb;
     }`,
   fragmentShader:`
     varying vec3 glow;
     varying vec2 trail;
     void main(){
       vec2 v=gl_PointCoord*2.-1.;
       float crosswind=dot(v,trail.yx);
       float r=max(0.,1.-dot(v,v)-crosswind*crosswind);
       gl_FragColor=vec4(glow*r*r*r,1.);
     }`
 }));
 cloud.onBeforeRender=renderer=>{pixels.value=renderer.domElement.height*.5};
 cloud.renderOrder=4;cloud.frustumCulled=false;cloud.visible=false;world.add(cloud);
 let count=0;
 function fleck(x,y,z,size,heat,g=.21,dx=0,dy=0,dz=0){
   drift.setXYZ(count,dx,dy,dz);
   pos.setXYZ(count,x,y,z);
   ember.setXYZW(count++,heat,g*heat,.022*heat,size)
 }
 const chip=new T.SphereGeometry(1,9,6),skin=chip.attributes.position,colors=[];
 for(let i=0;i<skin.count;i++){
   const x=skin.getX(i),y=skin.getY(i),z=skin.getZ(i);
   const crust=sin(x*13+y*7+z*17),core=sm(.92,.23,x-.13*crust);
   skin.setXYZ(i,x*.048,y*.016+x*x*.011,z*.022*(1+.18*crust));
   colors.push(.39+4.12*core,.045+1.42*core*core,.014+.152*core)
 }
 chip.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const bark=I.mesh(chip,I.flat(0xffffff,{vertexColors:true}),world,false);
 bark.visible=false;
 const tip=v(),dust=v();
 function arc(c,q,u){
   q.lerpVectors(c.origin,c.to,u);
   q.y+=4.905*c.flight*c.flight*u*(1-u)
 }
 function toss(c,t,fp,point,wind){
   if(c.start==null&&c.phase>=c.release&&c.cancel==null&&c.hit==null){
     // A render can straddle release. Interpolate the two live sockets so
     // the contact point is also correct at 15 or 30 frames per second.
     const late=(c.phase-c.release)*c.seconds;
     c.start=t-late;c.flight=(1-c.release)*c.seconds;
     c.origin.copy(fp);
     if(c.sample<t)c.origin.lerp(c.previous,clamp(late/(t-c.sample)))
   }
   // The flame leans behind a quick sweep of the arm. Whole-body motion
   // and the ambient wind are applied separately by the regular fire pass.
   if(c.sample<t){
     const dt=t-c.sample,k=1-Math.exp(-24*dt);
     c.shearX=mix(c.shearX,clamp((fp.x-c.previous.x)/dt-I.game.vx,-5,5),k);
     c.shearZ=mix(c.shearZ,clamp((fp.z-c.previous.z)/dt+I.game.vd,-5,5),k)
   }
   wind.set(c.shearX,c.shearZ).multiplyScalar(-.052*c.weight);
   c.sample=t;c.previous.copy(fp);
   if(c.start==null)return;
   const u=clamp((t-c.start)/c.flight),over=max(0,t-c.start-c.flight);
   const live=(c.cancel==null?1:sm(.128,0,t-c.cancel))*sm(.113,0,over);
   if(live<=0)return;
   arc(c,tip,u);
   bark.position.copy(tip);bark.visible=true;
   bark.rotation.set(9.11*u,5.7*u,11.1*u);
   bark.scale.setScalar(live);
   fleck(tip.x,tip.y,tip.z,.26,live*.51,.143);
   fleck(tip.x,tip.y+.016,tip.z,.086,live*1.71,.34);
   for(let i=1;i<5;i++){
     const w=i*.25;
     arc(c,dust,max(0,u-w*.034));
     fleck(dust.x,dust.y+.014+w*(.049+.023*sin(41*t+w*4)),dust.z,.092-w*.053,live*1.59,.37-.29*w)
   }
   // Ash shed from the chip immediately loses speed in the crosswind.
   for(let i=0;i<37;i++){
     const j=i*1.83173,launch=.046+.938*(i+.42+.29*cos(j))/37,age=(u-launch)*c.flight+over;
     if(age<0||age>.207)continue;
     const fade=live*sm(.207,.009,age),spread=age*(.28+.51*sin(j*3));
     const coast=(1-Math.exp(-14*age))*(.048+.015*sin(j*6.2));
     arc(c,dust,min(1,launch+coast/c.flight));
     dust.x+=cos(j)*spread-.49*age*I.uni.wind.value;
     dust.y+=age*(.71+.98*cos(j*4.82)-3.2*age);
     dust.z+=sin(j)*spread;
     fleck(dust.x,dust.y,dust.z,.033+.011*sin(j*5)+.009*cos(j*7),fade*(3.34+1.91*cos(j)),.19+.103*cos(j*7),
       .74*cos(j),.93*cos(j*4.82),.44*sin(j))
   }
   if(!burn&&point.intensity===0){
     point.position.copy(tip);point.position.y+=.03;
     point.intensity=.43*live*sm(0,.12,u)
   }
 }
 function catchFire(t,point,flicker){
   const b=burn,h=b.pit,age=b.age=max(0,t-b.start);
   if(age>=.67){cool();return}
   const heat=b.heat=sm(.023,.413,age);
   for(let j=0;j<b.delay.length;j++){
     const k=sm(-.014,.154,age-b.delay[j]),i=j*3;
     b.color.setXYZ(j,mix(.054,b.base[i],k),mix(.019,b.base[i+1],k*k),mix(.009,b.base[i+2],k))
   }
   b.color.needsUpdate=true;
   const flare=sm(.018,.094,age)*sm(.37,.106,age);
   point.position.set(h.x,h.y+.381+.339*heat,-h.d);
   point.intensity=(.44+2.16*flare+12.96*heat)*flicker;
   if(heat<1)fleck(h.x,h.y+.306,-h.d,.48,.57*(1-heat)+.53*flare,.16);
   for(let i=0;i<27;i++){
     const a=i*2.4,s=.44+.39*sin(7.21*i),life=.25+.16*cos(11.16*i);
     const dt=age-.051*(.59+.54*sin(i*4.11));
     if(dt<0||dt>=life)continue;
     const h0=dt*(1.48+.88*cos(i*3.53)-4.5*dt);
     fleck(h.x+s*dt*cos(a)-.53*I.uni.wind.value*dt,h.y+.31+h0,-h.d+s*dt*sin(a),
       .039+.011*sin(i),sm(life,.023,dt)*sm(-.088,.017,h0)*4.1,.31+.17*cos(i),s*cos(a),1.16+.88*cos(i*3.53)-5*dt,s*sin(a))
   }
 }
 I.kindleStep=(t,fp,point,flicker,wind)=>{
   count=0;bark.visible=false;wind.set(0,0);
   if(cast)toss(cast,t,fp,point,wind);
   if(burn)catchFire(t,point,flicker);
   cloud.visible=count>0;
   if(count){
     pos.needsUpdate=ember.needsUpdate=drift.needsUpdate=true;
     particles.setDrawRange(0,count)
   }
   return burn
 };
 I.clearKindle=()=>{
   cool();cast=view=null;count=0;
   bark.visible=cloud.visible=false
 };
})();
