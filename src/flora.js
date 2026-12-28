'use strict';
(()=>{
const I=Ice,{T,v,rgb,clamp,mix,sm,dtmix,angle,span,rng,noise,fb,ridge,curve,road,alt,width,nearLake,inCave,height,floorY,isLake,lakeY,world,camera,uni,add,group,mesh,std,flat,geometry,surface,materialShader,block,sin,cos,pow,sqrt,abs,min,max,floor,PI,TAU,atan2,exp,round,hypot}=I;
class Solid{
 constructor(){this.p=[];this.c=[];this.i=[];this.n=0}
 pt(x,y,z,col,k=1){this.p.push(x,y,z);this.c.push(col.r*k,col.g*k,col.b*k);return this.n++}
 tri(a,b,c){this.i.push(a,b,c)}
 quad(a,b,c,d){this.i.push(a,b,c,c,d,a)}
 rod(p,q,r,s,c,b=c,n=6){
   let dir=v().subVectors(q,p).normalize(),right=v().crossVectors(dir,abs(dir.y)>.8?v(1,0,0):v(0,1,0)).normalize(),up=v().crossVectors(dir,right);
   let a=this.n;
   for(let i=0;i<n;i++){
     let t=TAU*i/n,x=cos(t),y=sin(t),j=a+i*2,k=a+2*((i+1)%n);
     let dx=right.x*x+up.x*y,dy=right.y*x+up.y*y,dz=right.z*x+up.z*y;
     this.pt(p.x+r*dx,p.y+r*dy,p.z+r*dz,c,.81+.19*dy);
     this.pt(q.x+s*dx,q.y+s*dy,q.z+s*dz,b,.93+.07*dy);
     this.quad(j,k,k+1,j+1)
   }
   if(n>3)for(let i=2;i<n;i++){this.tri(a,a+i*2,a+i*2-2);this.tri(a+1,a+i*2-1,a+i*2+1)}
 }
 geo(){return geometry(this.p,this.i,this.c)}
}
I.Solid=Solid;
const snow=rgb(0xdce9fa),deep=rgb(0x132c30),green=rgb(0x284343),tip=rgb(0x506c63),trunk=rgb(0x584544),mahogany=rgb(0x6c5144);
const double={side:T.DoubleSide,vertexColors:true};
const treeMat=materialShader(std(0xffffff,double),'evergreen',
  s=>'uniform float clock,wind;varying vec3 wp;\n'+s.replace('#include <begin_vertex>',`#include <begin_vertex>
  float h=max(0.,position.y);
  vec4 loc=instanceMatrix[3];
  float gust=clock*1.89+loc.x*.15+loc.z*.121;
  float curl=h*h*wind;
  transformed.x+=curl*(.011*sin(gust)+.008*sin(gust*2.46+h*4.6)-.018);
  transformed.y+=.003*wind*length(position.xz)*sin(gust*4.+7.*h);
  wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  `),s=>I.defs+'varying vec3 wp;\n'+s.replace('#include <color_fragment>',`
    #include <color_fragment>
    clipForView(wp);
    vec2 leafP=vec2(wp.x+.51*wp.z,wp.y-wp.z*.25);
    vec4 knot=texture2D(detail,leafP*.226);
    vec4 snowLayer=texture2D(detail,leafP*1.21);
    vec4 needles=texture2D(detail,leafP*vec2(.79,2.77)+.031*knot.r);
    diffuseColor.rgb*=mix(.63+.63*needles.g+.13*snowLayer.b,.69+.56*knot.r+.21*needles.b,smoothstep(.1,.5,vColor.r));
  `))
// A winter culm has a round stalk under the grain. Thin, edge-on
// ribbon leaves alone let the grain appear to float above the snow.
function grass(seed,nBlades=52){
 const b=new Solid(),r=rng(seed),base=rgb(0x724427),husk=rgb(0xc48b47);
 const honey=rgb(0xf7c26b),pale=rgb(0xffdd95),rough=rgb(0xb77a42);
 const fade=[],anchors=[];
 for(let n=0;n<nBlades;n++){
    const a=r()*TAU,y=r()*.248+.108,x=(r()-.5)*.34,z=(r()-.5)*.36,w=.0033+r()*.0051;
    const dx=sin(a)*y*.55+.083,dz=cos(a)*y*.4,u=cos(a),v0=-sin(a);
    const top=r()>.47?honey:pale;
    const number=n===2||n===6||n===11||n===17;
    const start=b.n;
    if(number){
       const h=.238+y*.37,lean=dx*.576,reach=dz*.717;
       const root=v(x,-.114,z),collar=v(x+lean*.27,h*.49,z+reach*.353);
       const foot=v(x+lean,h,z+reach),direction=v(lean*1.39,h*.796,reach*1.36).normalize();
       // Slightly overlap the joints and the blade collars, including
       // when the entire clump bends under a gust.
       b.rod(root,collar,.0047,.00335,base,husk,4);
       b.rod(collar,foot,.00369,.00264,husk,top,4);
       const apex=foot.clone().addScaledVector(direction,.0585);
       b.rod(foot,apex,.0047,.00213,rough,honey,4);
       // Stagger the spikelets and their fine awns along the same rachis.
       const across=v().crossVectors(direction,v(u,0,v0)).normalize(),along=v().crossVectors(direction,across);
       for(let j=0;j<8;j++){
          const angle=j*2.47+a,t=j/8;
          const s=foot.clone().lerp(apex,t);
          const sweep=across.clone().multiplyScalar(sin(angle)).addScaledVector(along,cos(angle));
          const q=s.clone().addScaledVector(direction,.0123).addScaledVector(sweep,.00565-.0022*t);
          b.rod(s,q,.00334,.00181,j%2?husk:honey,top,3);
          const tip=q.clone().addScaledVector(direction,.0177+.0083*sin(j*6.117)).addScaledVector(sweep,.0088);
          const j0=b.pt(q.x+.0016*u,q.y,q.z+.0016*v0,honey),j1=b.pt(q.x-.0016*u,q.y,q.z-.0016*v0,top);
          b.tri(j0,j1,b.pt(tip.x,tip.y,tip.z,pale))
       }
    }else{
       let last;
       for(let j=0;j<=3;j++){
         const t=j/3,dy=.112*(1.-t);
         const a=x+dx*t*t,zz=z+dz*t*(.23+.77*t),h=y*(t+.243*t*(1-t))-dy;
         const half=w*(1.-t*t*.972);
         const tone=j===0?base:j===1?husk:top;
         const k=b.pt(a-half*u,h,zz-half*v0,tone),l=b.pt(a+half*u,h+.36*half,zz+half*v0,tone,.9);
         if(last!==undefined)b.quad(last,last+1,l,k);
         last=k
       }
    }
    for(let j=start;j<b.n;j++){fade.push(n<19?0:1);anchors.push(x,z)}
 }
 const g=b.geo();
 g.setAttribute('fineStem',new T.Float32BufferAttribute(fade,1));
 g.setAttribute('originStem',new T.Float32BufferAttribute(anchors,2));return g
}
// Build the vertex correspondences once. Only the per-instance distance
// band is uploaded again when the spatial batch changes.
const lodEye={value:new T.Vector2()},shadowMats=new WeakMap();
// The first two levels share snow pillows and needle sprays. Fit their
// extra cross-sections to the next level and fold small offshoots down to
// their shafts. This keeps nearby snow edges solid during the handover.
function firTargets(g,coarse){
 const a=g.attributes;
 let p=a.position,n=a.normal,c=a.color;
 const from=g.userData.lodParts,to=coarse?.userData.lodParts;
 delete g.userData.lodParts;
 if(to?.length&&from?.length>to.length){
   p=p.clone();n=n.clone();c=c.clone();
   const b=coarse.attributes,link=new Map(to.map(o=>[o.key,o]));
   const v0=v(),v1=v();
   function sew(k,l,r=l,t=.5){
     v0.fromBufferAttribute(b.position,l).lerp(v1.fromBufferAttribute(b.position,r),t);
     p.setXYZ(k,v0.x,v0.y,v0.z);
     v0.fromBufferAttribute(b.normal,l).lerp(v1.fromBufferAttribute(b.normal,r),t).normalize();
     n.setXYZ(k,v0.x,v0.y,v0.z);
     v0.fromBufferAttribute(b.color,l).lerp(v1.fromBufferAttribute(b.color,r),t);
     c.setXYZ(k,v0.x,v0.y,v0.z);
   }
   function thin(k,l,r=l,t=.5){
     v0.fromBufferAttribute(a.position,l).lerp(v1.fromBufferAttribute(a.position,r),t);
     p.setXYZ(k,v0.x,v0.y,v0.z);
   }
   for(const {key,at,rows,stride} of from){
     const peer=link.get(key);
     if(key==='stem'){
       for(let j=0;j<rows*stride;j++)thin(at+j,at+j%2,at+j%2+stride*floor(rows/2));
     }else if(stride===3){
       for(let j=0;j<rows*stride;j++){
         if(!peer)thin(at+j,at+3*floor(j/3)+1);
         else sew(at+j,peer.at+j%3,peer.at+j%3+3,floor(j/3)/(rows-1));
       }
     }else if(!peer){
       for(let j=0;j<=rows*stride+1;j++)thin(at+j,at,at+rows*stride+1,j/(rows*stride+1));
     }else{
       sew(at,peer.at);sew(at+rows*stride+1,peer.at+peer.rows*stride+1);
       const ring=(row,k)=>row===0?peer.at:row>peer.rows?peer.at+peer.rows*stride+1:peer.at+1+(row-1)*stride+k;
       for(let j=0;j<rows;j++)for(let k=0;k<stride;k++){
         const line=(j+1)*(peer.rows+1)/(rows+1);
         sew(at+1+j*stride+k,ring(floor(line),k),ring(Math.ceil(line),k));
       }
     }
   }
 }
 g.setAttribute('lodPosition',p);g.setAttribute('lodNormal',n);g.setAttribute('lodColor',c);
}
// Adjacent meshes use the same pixel threshold with opposite signs.
// Each limb, including its snow, switches in a separate part of the band.
// The fixed screen pattern also runs in the sun pass. Ice keeps its original
// blocking silhouette there so small edge shifts cannot sweep across the lake.
function installFade(mat,fir=false,columnShadow=false){
 const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+(fir?'-limb':columnShadow?'-icecast':'-canopy');
 mat.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer);
   shader.uniforms={...shader.uniforms,lodEye};
   const main=/void\s+main\s*\(\s*\)\s*\{/;
   const bridge='flat varying vec2 vBand;\n';
   let vs=shader.vertexShader;
   if(fir){
      vs=vs.replace(/\bposition\b/g,'lodPoint').replace('#include <color_vertex>',`
         #include <color_vertex>
         #ifdef USE_INSTANCING_COLOR
           vColor.xyz=mix(color.xyz,lodColor,geometryFade)*instanceColor.xyz;
         #endif
      `);
   }
   // Ice columns use a ShaderMaterial. The other batches and their depth
   // pass use three's standard vertex chunks.
   vs=vs.replace('#include <begin_vertex>','vec3 transformed=lodPoint;')
     .replace('#include <beginnormal_vertex>',`
       #include <beginnormal_vertex>
       #ifdef USE_INSTANCING
         objectNormal=mix(normal,lodNormal,geometryFade);
       #endif
     `)
     .replace('vec4 p=vec4(position,1.);','vec4 p=vec4(lodPoint,1.);')
     .replace('vec3 n=normal;',`
        vec3 n=normal;
        #ifdef USE_INSTANCING
          n=mix(n,lodNormal,geometryFade);
        #endif
     `);
   shader.vertexShader=bridge+`
    #ifdef USE_INSTANCING
     ${fir?'attribute float lodLimb;attribute vec3 lodColor;':''}
     attribute vec3 lodBand,lodPosition,lodNormal;
     uniform vec2 lodEye;
    #endif
   `+vs.replace(main,`
     void main(){
       vec3 lodPoint=position;
       vBand=vec2(0.);
       #ifdef USE_INSTANCING
        float geometryFade=0.;
        if(lodBand.y!=0.){
          float r=distance(lodEye,instanceMatrix[3].xz);
          float t=.5+(r-lodBand.x)*abs(lodBand.y);
          if(lodBand.y>0.&&lodBand.z>0.){
             geometryFade=clamp(t/${fir?'.88':'lodBand.z'},0.,1.);
             ${columnShadow?'':'lodPoint=mix(position,lodPosition,geometryFade);'}
          }
          vBand=vec2((t-lodBand.z)/(1.-lodBand.z),lodBand.y);
          ${fir?'float slice=lodBand.z==0. ? .18 : .27; vBand.x=(vBand.x-(1.-slice)*lodLimb)/slice;':''}
        }
       #endif
   `);
   shader.fragmentShader=bridge+shader.fragmentShader.replace(main,`
     void main(){
       if(vBand.y!=0.){
         float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
         if((vBand.x>=threshold)==(vBand.y>0.))discard;
       }
   `);
 }
 return mat;
}
// Match the ice column's coarse cap, side rows and angular seams exactly.
// Only the fine grid is drawn while approaching the coarser shape.
function iceTargets(g,coarse){
 const a=g.attributes,lo=coarse?.attributes;
 let p=a.position,n=a.normal;
 if(lo){
   const rows=[0,1,1.5,2,2.5,3,3.5,4,5,6];
   p=p.clone();n=n.clone();
   const q=v(),r=v();
   // The last two rows form the bevel and cap, not equally spaced sides.
   for(let k=0;k<p.count;k++){
     const x=(k%33)*.5,y=rows[floor(k/33)];
     const l=floor(y)*17+Math.ceil(x),h=Math.ceil(y)*17+floor(x);
     q.fromBufferAttribute(lo.position,l).lerp(r.fromBufferAttribute(lo.position,h),.5);
     p.setXYZ(k,q.x,q.y,q.z);
     q.fromBufferAttribute(lo.normal,l).lerp(r.fromBufferAttribute(lo.normal,h),.5);
     n.setXYZ(k,q.x,q.y,q.z);
   }
 }
 g.setAttribute('lodPosition',p);g.setAttribute('lodNormal',n);
}

// The icosahedron rows used by boulder() are ordered identically on each
// face. Walk those rows once to map each detailed vertex to its coarse face.
function boulderTargets(g,coarse){
 const a=g.attributes,lo=coarse?.attributes;
 let p=a.position,n=a.normal;
 if(lo){
   p=p.clone();n=n.clone();
   const high=round(sqrt(p.count/60)),low=round(sqrt(lo.position.count/60));
   const map=k=>high===low*2?k*.5:round(k*low/high);
   const q=v(),r=v();
   let i=0;
   function vertex(face,u,w){
     u=map(u);w=map(w);
     let x=min(low-1,floor(u)),y=min(low-x-1,floor(w));
     u-=x;w-=y;
     const odd=u+w>1;
     const j=3*(face*low*low+x*(2*low-x)+2*y+(odd?1:0));
     const b=odd?1-u:w,c=odd?u+w-1:u;
     q.fromBufferAttribute(lo.position,j).multiplyScalar(b)
       .addScaledVector(r.fromBufferAttribute(lo.position,j+1),c)
       .addScaledVector(r.fromBufferAttribute(lo.position,j+2),1-b-c);
     p.setXYZ(i,q.x,q.y,q.z);
     q.fromBufferAttribute(lo.normal,j).multiplyScalar(b)
       .addScaledVector(r.fromBufferAttribute(lo.normal,j+1),c)
       .addScaledVector(r.fromBufferAttribute(lo.normal,j+2),1-b-c).normalize();
     n.setXYZ(i,q.x,q.y,q.z);i++
   }
   for(let face=0;face<20;face++)for(let x=0;x<high;x++){
     for(let z=0;z<2*(high-x)-1;z++){
       const y=z>>1,odd=z&1;
       vertex(face,x,y+1);vertex(face,x+1,y+odd);vertex(face,x+odd,y)
     }
   }
 }
 g.setAttribute('lodPosition',p);g.setAttribute('lodNormal',n);
}
function blendLod(mesh,mat,n,low){
 if(mat===I.rock)boulderTargets(mesh.geometry,low);
 if(mat===I.firMaterial)firTargets(mesh.geometry,low);
 if(mat===I.ice)iceTargets(mesh.geometry,low);
 if(!shadowMats.has(mat)){
    installFade(mat,mat===I.firMaterial);
    shadowMats.set(mat,installFade(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),mat===I.firMaterial,mat===I.ice));
 }
 mesh.customDepthMaterial=shadowMats.get(mat);
 mesh.geometry.setAttribute('lodBand',new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage));
}
// Keep both levels resident for one culling step on either side. The
// shader advances continuously even on frames which reuse the instance list.
const refreshDistanceSq=.46,pad=sqrt(refreshDistanceSq)+.002;
const lodQuality=()=>I.photo?.active?1:I.settings?.quality==='low'?1.95:I.lightPass?1.32:1;
let batches=[];
class Batch{
 constructor(options,mat,maxDist,shadows=55){
  this.options=options;this.mat=mat;this.maxDist=maxDist;this.shadows=shadows;this.items=[];this.meshes=[];batches.push(this)
 }
 push(x,y,d,sx,sy,sz,rx,ry,rz,color=null){
   const m=new T.Matrix4().compose(v(x,y,-d),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),v(sx,sy,sz));
   this.items.push({x,d,m,color,h:sy,r:Math.max(sx,sz)*.98})
 }
 init(){
   this.fade=this.mat===I.firMaterial||this.mat===I.rock||this.mat===I.ice;
   for(let [geo] of this.options){
    let m=new T.InstancedMesh(geo,this.mat,this.items.length);m.count=0;m.frustumCulled=false;m.receiveShadow=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(this.fade)blendLod(m,this.mat,this.items.length,this.options[this.meshes.length+1]?.[0]);
    this.meshes.push(m);world.add(m)
   }
 }
 // lodBand stores the centre, signed inverse width and start of overlap.
 place(item,i,cut=0,rate=0,overlap=0){
   const m=this.meshes[i];
   m.setMatrixAt(m.count,item.m);
   if(item.color)m.setColorAt(m.count,item.color);
   if(this.fade)m.geometry.attributes.lodBand.setXYZ(m.count,cut,rate,overlap);
   m.count++
 }
 refresh(x,d,quality=lodQuality()){
   if(!this.meshes.length)this.init();
   for(let m of this.meshes)m.count=0;
   const far=this.maxDist,isTree=this.mat===I.firMaterial;
   for(let item of this.items){
    let ds=(x-item.x)**2+(d-item.d)**2;
    if(ds>far*far)continue;
    const xRel=item.x-camera.position.x,zRel=item.d+camera.position.z;
    const margin=isTree?.38*item.h+1.23:item.r+.34*item.h+1.2;
    if(ds>81&&cone>0){
      let limit=(Math.abs(xRel*ld-zRel*lx)-margin)*cone;
      let front=(xRel*lx+zRel*ld+margin);
      if(limit>front){
        if(!this.shadows||ds>min(this.shadows+5,31)**2)continue;
        let sh=min(22,item.h*2.47),sx=xRel-I.sunDir.x*sh,sd=zRel+I.sunDir.z*sh;
        if((abs(sx*ld-sd*lx)-margin)*cone>sx*lx+sd*ld+margin)continue
      }
    }
    let i=0;
    if(this.fade){
      const scale=sqrt(quality*(isTree?clamp(7.71/item.h,.66,6):1));
      const r=sqrt(ds);
      let cut=0,rate=0,overlap=0,pair=false;
      while(i<this.options.length-1){
        cut=this.options[i][1]/scale;
        const half=cut*(isTree?(i===0?.221:i===1?.131:.096):.178);
        if(isTree){
          // Let tall crowns retain their finer silhouette slightly longer.
          if(i)cut+=i===1?.41*half:-.52*half;
          else cut*=1.075+.077*sm(6.,12.,item.h);
          overlap=i?0:.426;
        }else{
          cut-=this.mat===I.ice?1.03*half:.87*half;
          overlap=this.mat===I.ice?.866:.87;
        }
        if(r<cut-half-pad)break;
        if(r<cut+half+pad){
          rate=.5/half;
          pair=r>cut+half*(2*overlap-1)-pad;
          break
        }
        i++
      }
      if(pair)this.place(item,i+1,cut,-rate,overlap);
      this.place(item,i,cut,rate,overlap)
    }else{
      while(i<this.options.length-1&&ds*(this.mat===grassMat?1:quality)>this.options[i][1]**2)i++;
      this.place(item,i)
    }
   }
   for(let [i,m] of this.meshes.entries()){
    m.visible=m.count>0;m.castShadow=this.shadows>0&&(!i||this.options[i-1][1]<this.shadows);
    if(m.visible){
      if(this.fade)m.geometry.attributes.lodBand.needsUpdate=true;
      m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
   }
 }
}
I.Batch=Batch;I.batches=batches;
const shrubs=[55,829,1331].map(s=>new Batch([[I.shrub(s,0),7.5],[I.shrub(s,1),18],[I.shrub(s,2)]],I.shrubMaterial,57,18));
const grassMat=materialShader(std(0xffffff,double),'straw',s=>'uniform float clock,wind;uniform vec3 actor;attribute float fineStem;attribute vec2 originStem;\n'+s.replace('#include <begin_vertex>',`#include <begin_vertex>
vec3 loc=instanceMatrix[3].xyz;
float span=length(loc.xz-actor.xz);
float lod=1.-max(smoothstep(34.,40.,span),fineStem*smoothstep(8.,11.97,span));
transformed=mix(vec3(originStem.x,-.105,originStem.y),transformed,lod);
transformed.x+=(wind*.08+sin(clock*3.+loc.x+loc.z*.27+position.y*3.)*.075)*max(0.,position.y);
`),s=>s);
const straw=new Batch([[grass(10),13],[grass(10,19)]],grassMat,41,0);
let conifers=[];
for(let i=0;i<3;i++)conifers.push(new Batch([[I.fir(i*1242+239,0),14],[I.fir(i*1242+239,1),33],[I.fir(i*1242+239,2),78],[I.fir(i*1242+239,3)]],I.firMaterial,172,34));
let lastX=-888,lastD=-888,lx=0,ld=0,cone=0,lastView=0,lastQuality=0;const forward=v();
I.refreshBatches=(x,d,force=false)=>{
 lodEye.value.set(x,-d);
 const quality=lodQuality();
 camera.getWorldDirection(forward);
 const n=max(.0001,hypot(forward.x,forward.z)),dx=forward.x/n,dd=-forward.z/n;
 const tanV=Math.tan(.5*camera.fov*PI/180);
 const vis=max(0,n-abs(forward.y)*tanV)/(tanV*camera.aspect+.17);
 if(!force&&quality===lastQuality&&(lastX-x)**2+(lastD-d)**2<refreshDistanceSq&&dx*lx+dd*ld>.9984&&abs(lastView-vis)<.051)return;
 lastView=vis;lastQuality=quality;lx=dx;ld=dd;cone=vis;
 for(let batch of batches)batch.refresh(x,d,quality);
 lastX=x;lastD=d
};
const rand=rng(424544);
function tree(x,d,h){
 // Keep the low, snow-heavy boughs above the west apron of the cave.
 if(d>216.26&&d<216.27&&x>-2.45&&x<-2.43)x-=6.13;
 if(d>37.9&&d<39.2&&x>3.7&&x<5.0)x-=6.68;
 if(d>50.8&&d<51.48&&x<-8&&x>-8.6)x-=6.41;
 if(d>17.17&&d<32&&x<-4.4&&x>-11)x-=6.67;
 if(d>436&&d<456&&x>18&&x<29)x+=11.35;
 let y=height(x,d);if(y<.25)return;
 let k=h*(.83+rand()*.28);
 conifers[floor(rand()*3)].push(x,y-.02,d,k,h,k,rand()*.052-.026,rand()*TAU,rand()*.094-.047,rgb(0xffffff).multiplyScalar(.72+.4*rand()));
 if(h>1.6)block(x,d,.12+h*.024)
}
function tuft(x,d,k=1){
 if(isLake(x,d))return;
 // Static grazed trail leading into the herd basin. Leave the seed
 // sequence and diameter of the clumps unchanged as the dolly passes.
 const clipped=max(span(d,452,456,2.2)*span(x,-1.6,4.6,2),span(d,449,451,2.57)*span(x,-17,-15,2.51));
 const basin=span(d,449,474,5)*span(x,-18,17,3);
 const tall=k*(1-.63*clipped);
 straw.push(x,floorY(x,d)-.027,d,k,mix(tall,min(tall,.59+.13*noise(x*.3,d*.4)),basin),k,0,rand()*TAU,0)
}
function bush(x,d,k=1){if(d>66&&d<78&&x>-11&&x<2)return;if(!isLake(x,d))shrubs[floor(noise(x*1.41,d*.82)*shrubs.length)].push(x,height(x,d),d,k,k,k,0,rand()*TAU,0)}
I.tuft=tuft;I.bush=bush;
const clear=(x,d)=>abs(x-road(d))<5.7||span(d,112,212,6)>.4||span(d,224,304,12)>.4;
for(let i=0;i<2090;i++){
 let d=rand()*558-35, x=road(d)+(rand()-.5)*118;
 if(clear(x,d)||d<6&&d>-12&&abs(x)<11||d>320&&d<412)continue;
 let a=abs(x-road(d)), density=fb(x*.069,d*.046,3);
 if(d>418&&density<.62||density<.405||a<12&&rand()<.69||a<21&&d<20)continue;
 tree(x,d,2+pow(rand(),1.2)*10.8)
}
for(let [x,d,h] of [[-6,7,7.6],[-9,11,11.3],[-4.2,13,4.1],[-8,15,7],[-2.9,17,5.5],[13,9,10],[15,18,6],[-12,-8,6.4],[7,-6,4.8],[21,39,12.5],[-17,61,8]])tree(x,d,h);
for(let i=0;i<890;i++){
 let d=rand()*526-18,x=road(d)+(rand()-.5)*width(d)*2;
 if(inCave(d)>.01||d>320&&d<394||isLake(x,d)||abs(x-road(d))<1.9)continue;
 if(rand()>.78)bush(x,d,.4+rand());
 for(let j=0;j<3+rand()*6;j++)tuft(x+(rand()-.5)*3,d+(rand()-.5)*2,.32+rand()*.97)
}
// Small groups of trees at the margin of the windblown basin.
for(let [x,d,h] of [[-30,485,7],[-34,490,12],[-28,489,5],[-32,495,10],[-38,491,8],[-33,483,3.5],[29,483,8.2],[32.1,487,5],[34.5,488,9.8],[28.4,491,10.1],[26.7,490,4.6],[-21,507,6.6],[-19,508,7.8],[-14,514,8.45],[-10,510,3.8],[-9,515,6.1],[7.2,523,4.6],[16,510,7],[13,509,4.8],[17,519,14],[21,516,6.48],[24,511,9.1],[19.8,512,4.15],[-18,430,7.2],[-22,433,5.41],[-15,426,4.4]])tree(x,d,h);
for(let [x,d,k] of [[-1.7,-2,1.32],[-2,-1.94,.78],[2.5,-1,1],[1.6,1.3,.43],[3.25,1.2,.89],[-1.9,4,.81],[-4,6,1.8],[-2.48,-1.58,1.7],[-3,-2,.87]])tuft(x,d,k);
})();
