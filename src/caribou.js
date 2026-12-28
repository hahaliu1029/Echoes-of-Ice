/* Ice Echoes · Rangifer tarandus
 * Centimetres in bind space, +Z forward. The skull, palms, ruff, limbs and
 * cleft hooves share a single skin. The outer transform belongs to the herd.
 */
(() => {
  'use strict';
  const {PI,cos,sin,abs,atan2,asin,acos,hypot,sqrt,max,min,floor}=Math, TAU=2*PI;
  const mix=(a,b,t)=>a+(b-a)*t, clamp=(t,a=0,b=1)=>min(b,max(a,t));
  function sm(a,b,t){t=clamp((t-a)/(b-a));return t*t*(3-2*t)}
  const fract=x=>x-floor(x);
  function curve(keys,t) {
    const n=keys.length-1,x=clamp(t)*n,i=min(n-1,floor(x)),f=x-i;
    const a=keys[max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[min(n,i+2)];
    return b.map((v,k)=>v+.5*f*(c[k]-a[k]+f*(2*a[k]-5*v+4*c[k]-d[k]+f*(3*(v-c[k])+d[k]-a[k]))));
  }

  // A split brush mark in linear colour. Its tapered mesh and cutout follow
  // the same curve, so distant mip levels keep the outline of the winter coat.
  let brush;
  function fibre(T){
    if(brush)return brush;
    const s=128, bytes=new Uint8Array(s*s*4);
    for(let j=0;j<s;j++)for(let i=0;i<s;i++){
      const y=j/s,x=i/s, w=y<.4?.405+.22*y:.495*(1-y)/.6;
      const u=(x-.5)/max(.014,w), flow=u+.08*sin(y*4+u*3)-.04*y;
      const strand=floor(flow*5+.5), d=abs(flow*5-strand);
      const end=1.24-.52*abs(flow)+.14*cos(4*strand+2);
      const k=(j*s+i)*4;
      const light=.83+.106*cos(31*flow)+.104*sin(flow*8+1)+.095*cos(92*flow+3*y)+.043*sin(146*u);
      const a=sm(1.02,.82,abs(u))*sm(end,end-.19,y)*
        (1-sm(.25,.76,y)*sm(.38,.49,d));
      bytes[k]=bytes[k+1]=bytes[k+2]=i<3||j<3?255:255*clamp(light);
      bytes[k+3]=i<3||j<3?255:255*a;
    }
    brush=new T.DataTexture(bytes,s,s);
    brush.minFilter=T.LinearMipmapLinearFilter;brush.magFilter=T.LinearFilter;
    brush.generateMipmaps=true;brush.needsUpdate=true;
    return brush;
  }

  // A seamless bank of short fibres, long wisps, and broken pigment.
  // Mip levels integrate the grain into a smooth colour at herd distance.
  let grainMap;
  function grainTexture(T){
    if(grainMap)return grainMap;
    const n=256,data=new Uint8Array(n*n*4);
    let seed=52917;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5;
    const grid=Float32Array.from({length:n*n},rand);
    function tap(x,y){return grid[((y&255)<<8)+(x&255)]}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=(y*n+x)*4;
      let silk=0,brush=0;
      for(let j=-8;j<=8;j++){
        const w=1-abs(j)/9;
        silk+=w*tap(x+j,y);
        brush+=w*(tap(x+3*j,y+1)+tap(x+3*j,y)+tap(x+3*j,y-1));
      }
      data[i]=255*clamp(.5+.34*silk);
      data[i+1]=255*clamp(.5+.18*brush);
      data[i+2]=255*clamp(.5+tap(x,y));data[i+3]=255;
    }
    grainMap=new T.DataTexture(data,n,n);
    grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping;
    grainMap.generateMipmaps=true;grainMap.minFilter=T.LinearMipmapLinearFilter;
    grainMap.magFilter=T.LinearFilter;grainMap.needsUpdate=true;
    return grainMap;
  }

  // Combing stays in bind space. The antler's grooves instead use arc length,
  // transported along the beam. Fade subpixel hairs before they start to crawl.
  function coatLight(shader){
    shader.uniforms.deerTexture={value:grainTexture(window.THREE)};
    shader.vertexShader='attribute vec2 deerShell; varying vec2 deerS; varying vec3 deerP;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n deerP=position; deerS=deerShell;');
    shader.fragmentShader='uniform sampler2D deerTexture; varying vec2 deerS; varying vec3 deerP;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      #include <map_fragment>
      vec3 pD=deerP;
      float tag=deerS.x;
      bool palm=tag>1.5&&tag<3.5, lacquer=tag>3.5;
      float lateral=abs(pD.x);
      float tilt=sin(pD.y*.28+pD.z*.16+lateral*.09)*.29+.087*sin(pD.z*.46-pD.y*.37);
      vec2 muzzle=vec2(pD.z*.69-pD.y*.22,pD.y+.41*pD.z+.34*lateral+tilt);
      vec2 pelt=vec2(pD.z*.44+pD.y*.23,pD.z-.74*pD.y+.59*lateral+tilt);
      vec2 base=mix(pelt,muzzle,step(85.,pD.z));
      vec3 hair=texture2D(deerTexture,base*vec2(.036,.053)).rgb-.5;
      vec3 fleck=texture2D(deerTexture,base*vec2(.019,.024)+hair.g*.012).rgb-.5;
      float curl=deerS.y*.21+.3*sin((tag-2.)*20.);
      vec3 marrow=texture2D(deerTexture,vec2(deerS.y*.016,(tag-2.)*.73+sin(curl)*.009)).rgb-.5;
      if(palm) {
        diffuseColor.rgb*=1.+dot(marrow,vec3(.32,.37,.071))+.04*sin((tag-2.)*41.+curl*.097);
      } else if(!lacquer) {
        float fur=dot(hair,vec3(.42,.25,.157))+dot(fleck,vec3(.147,.224,.04));
        diffuseColor.rgb*=1.+fur*mix(.99,.69,smoothstep(.02,.27,vMapUv.y));
      }
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      // MSAA can extrapolate colour outside very thin hair triangles.
      diffuseColor.rgb=clamp(diffuseColor.rgb,vec3(0.),vec3(2.));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(palm) roughnessFactor=.70;
      if(lacquer) roughnessFactor=tag>4.5?.18:.54;
    `).replace('#include <opaque_fragment>',`
      vec3 linen=sqrt(max(diffuseColor.rgb,vec3(0.)));
      if(tag>6.5) outgoingLight=diffuseColor.rgb*.41;
      else if(tag>5.5) outgoingLight+=diffuseColor.rgb*.91;
      else if(tag>4.5) outgoingLight+=linen*vec3(.10,.078,.076);
      if(!lacquer){
        float grazingLight=pow(clamp(1.-abs(dot(normal,geometryViewDir)),0.,1.),2.6);
        outgoingLight+=linen*vec3(.017,.027,.045);
        #if NUM_DIR_LIGHTS > 0
          vec3 ray=directionalLights[0].direction;
          float back=clamp(-dot(ray,geometryViewDir),0.,1.);
          float key=smoothstep(-.41,.82,dot(ray,normal));
          float fibres=palm?.25:1.+smoothstep(.23,.87,vMapUv.y)*.33;
          outgoingLight+=directionalLights[0].color*linen*mix(.21,1.,key)*fibres*
                         (.027*back+.185*grazingLight)*(.46+back*.65);
        #endif
      }
      #include <opaque_fragment>
    `);
  }

  window.createCaribou=function createCaribou(seed=1,female=false){
    const T=window.THREE, vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const C=c=>new T.Color(c), col=(a,b,t)=>C(a).lerp(C(b),clamp(t)), shade=(c,f)=>C(c).multiplyScalar(f);
    let state=(Math.imul(seed,125873)+393557+(female?4919:0))>>>0;
    const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    const range=(a,b)=>mix(a,b,rand());
    const offset=range(0,TAU),unit=female?.00862:.01;
    const root=new T.Group();
    root.name=female?'Caribou cow':'Caribou bull';
    const bones=[],bind=[],legs=[],ears=[],eyes=[];
    function joint(name,parent,x,y,z){
      const bone=new T.Bone(),p=vec(x,y,z);
      bone.name=name;bone.userData.id=bones.length;
      bones.push(bone);bind.push(p);
      bone.position.copy(p);
      if(parent){bone.position.sub(bind[parent.userData.id]);parent.add(bone)}
      return bone;
    }
    const ref=b=>bind[b.userData.id], rig=joint('Root',null,0,0,0);
    const spine=joint('Withers',rig,0,99,0);
    const neck=joint('Neck',spine,0,101,43);
    const crest=joint('Neck crest',neck,0,122.62,66.92);
    const head=joint('Skull',crest,0,148,95),jaw=joint('Jaw',head,0,143,103);
    const mane=joint('Ruff',neck,0,104,65),plume=joint('Brush',spine,0,112,-68);
    const pos=[],norm=[],rgb=[],uv=[],marks=[],idx=[],boneIdx=[],weight=[];
    const blend=(a,b,w)=>[a.userData.id,b.userData.id,clamp(w)];
    function put(p,n,c,b,u=0,v=0){
      const j=pos.length/3;
      pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
      rgb.push(c.r,c.g,c.b);if(u>1){uv.push(0,0);marks.push(u,v)}else{uv.push(u,v);marks.push(0,0)}
      if(b.isBone){boneIdx.push(b.userData.id,0,0,0);weight.push(1,0,0,0)}
      else {boneIdx.push(b[0],b[1],0,0);weight.push(1-b[2],b[2],0,0)}
      return j;
    }
    function face(a,b,c,d,flip){
      if(flip)idx.push(a,c,b,a,d,c);
      else idx.push(a,b,c,a,c,d);
    }

    // Each loft returns a surface sampler. A guard hair takes its roots and
    // shading normal from that surface, then follows the same skin weights.
    function skin(rows,cols,at,paint,bindTo,flip=false,tag=0){
      const start=pos.length/3;
      function sample(t,a){
        const p=at(t,a),h=at(t,a+.004).sub(at(t,a-.004)),v=at(clamp(t+.0008),a).sub(at(clamp(t-.0008),a));
        const n=h.cross(v).normalize();if(flip)n.negate();
        return {p,n};
      }
      for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
        const t=j/rows,a=TAU*i/cols,{p,n}=sample(t,a);
        put(p,n,paint(t,a,p,n),bindTo.isBone?bindTo:bindTo(t,a,p),tag);
        if(j){
          const l=start+(j-1)*cols+i,r=start+(j-1)*cols+(i+1)%cols;
          face(l,r,r+cols,l+cols,flip);
        }
      }
      return sample;
    }
    // Cross sections [axial position, half width, centre, depth, x offset].
    function section(keys,vertical,rows,cols,paint,bindTo,shape,tag){
      return skin(rows,cols,(t,a)=>{
        const [l,w,m,d,x=0]=curve(keys,t);
        const p=vertical?vec(x+w*sin(a),l,m+d*cos(a)):vec(x+w*sin(a),m+d*cos(a),l);
        if(shape)shape(p,a,t);
        return p;
      },paint,bindTo,!vertical,tag);
    }
    function oval(p,w,h,d,paint,bone,tag=0,rows=5,cols=9){
      return skin(rows,cols,(t,a)=>{
        const lat=(t-.5)*PI*.999;
        return vec(p.x+w*sin(a)*cos(lat),p.y+h*sin(lat),p.z+d*cos(a)*cos(lat));
      },typeof paint==='function'?paint:()=>C(paint),bone,false,tag);
    }

    // Elliptical sections, parallel transported. Width and depth can evolve
    // independently, especially where a round beam expands into a palm.
    function sweep(keys,steps,sides,paint,bone,normal=vec(1,0,0),flute=false){
      const start=pos.length/3,rows=[];
      let radial=normal,arc=0;
      const read=t=>{const [x,y,z,w,d=w]=curve(keys,t);return {p:vec(x,y,z),w,d}};
      for(let j=0;j<=steps;j++){
        const t=j/steps,{p,w,d}=read(t);
        const axis=read(t+.002).p.sub(read(t-.002).p).normalize();
        radial=radial.clone().addScaledVector(axis,-radial.dot(axis)).normalize();
        const cross=axis.clone().cross(radial);
        if(j)arc+=p.distanceTo(rows[j-1].p);
        rows.push({p,radial,cross,w,d});
        for(let i=0;i<sides;i++){
          const a=i*TAU/sides;
          const groove=flute?1+.044*sin(a*5+.8*t)+.028*sin(3*a-2*t):1;
          const q=p.clone().addScaledVector(radial,w*cos(a)*groove).addScaledVector(cross,d*sin(a)*groove);
          const n=radial.clone().multiplyScalar(d*cos(a)).addScaledVector(cross,w*sin(a)).normalize();
          const b=bone.isBone?bone:bone(t);
          put(q,n,paint(t,a,q,n),b,flute?2+i/sides:0,flute?arc:0);
          if(j){
            const l=start+(j-1)*sides+i,r=start+(j-1)*sides+(i+1)%sides;
            face(l,r,r+sides,l+sides);
          }
        }
      }
      return rows;
    }
    function lock(p,n,flow,len,width,loft,paint,base,tip=base){
      const dir=flow.clone().addScaledVector(n,-.96*flow.dot(n)).normalize();
      const cross=n.clone().cross(dir).normalize();
      const bend=range(-.24,.24)*width;
      const begin=p.clone().addScaledVector(n,-min(.73,.114*width));
      const mid=p.clone().addScaledVector(dir,.405*len).addScaledVector(n,.63*loft);
      const end=p.clone().addScaledVector(dir,.77*len).addScaledVector(flow.normalize(),.23*len)
        .addScaledVector(n,loft).addScaledVector(cross,bend);
      const j=put(begin.clone().addScaledVector(cross,-width*.39),n,shade(paint,.75),base,.1,.054);
      put(begin.clone().addScaledVector(cross,width*.39),n,shade(paint,.79),base,.9,.054);
      put(mid.clone().addScaledVector(cross,-width*.49),n,shade(paint,1.05),base,.014,.41);
      put(mid.clone().addScaledVector(cross,width*.49),n,shade(paint,1.25),base,.986,.41);
      put(end,n.clone().addScaledVector(dir,.19).normalize(),shade(paint,1.35),tip,.5,.975);
      idx.push(j,j+2,j+1,j+1,j+2,j+3,j+2,j+4,j+3);
    }

    const ash=range(0,1), ivory=0xf5efdf, pearl=0xd6cfc0, wheat=0xcfb595;
    const dark=0x322732,black=0x19151f, coal=0x302934;
    const umber=col(0x6c4333,0x59505a,ash*.88);
    const chestnut=col(0x93644a,0x82716c,ash), dun=col(0xbb8760,0xb5a494,ash);
    const saddle=col(0x483135,0x3a3238,ash);
    const sides=[-1,1];
    const flank=(p,a)=>{
      const y=p.y,z=p.z,s=cos(a),wav=.9*sin(.28*z+.56*s)+.53*sin(.47*z);
      const edge=83+.09*z-.0026*z*z+wav;
      const shoulder=sm(12,46,z), light=sm(39,63,z+.27*(95-y));
      const haunch=sm(-38,-69,z-.23*(100-y)-wav)*sm(65,93,y);
      const c=col(dun,chestnut,sm(-.52,.23,s));
      c.lerp(umber,sm(-.11,.84,s+wav*.055)*.75).lerp(saddle,sm(.69,1.,s)*.58);
      c.lerp(saddle,sm(edge+9,edge+2,y)*sm(edge-11,edge-4,y)*.97);
      c.lerp(C(wheat),sm(edge+9,edge+13,y)*sm(edge+21,edge+13,y)*.48*(1-shoulder));
      c.lerp(C(pearl),sm(edge-1,edge-8,y));
      c.lerp(umber,shoulder*.82);
      c.lerp(C(estimateWhite(y)),max(light,haunch));
      return c.multiplyScalar(.89+.097*sin(z*.16+.07*y)+.042*sin(z*.43-y*.36));
    };
    function estimateWhite(y){return y<85?pearl:ivory}
    const trunk=section([
      [-75,.45,98,.55],[-73,9.6,98,12],[-67,16.9,97,20.3],[-58,21.5,97,25.3],
      [-48,22.5,97.6,27.2],[-33,20.4,98,26.4],[-23,19.6,97.1,26.6],[-11,21.3,95.8,27.9],
      [4,23.4,95.6,29.9],[19,24.5,96.2,31.6],[33,24.2,97,32.4],[45,21.6,97.1,31.2],
      [55,18.7,97.7,26.2],[62,13.4,98,20.7],[66,7.4,99,12.5],[67,.44,100,.68]
    ],false,42,30,(t,a,p)=>flank(p,a),spine,(p,a,t)=>{
      p.x*=(female?.942:1)*(.982+.022*sin(t*21+cos(a)*4));
      p.y+=.66*cos(3*a+.7)*sm(.2,.5,t);
    });
    for(let k=0;k<1870;k++){
      const a=TAU*fract(k*.618034+rand()*.013),t=range(.021,.986),{p,n}=trunk(t,a);
      const top=sm(.31,.92,n.y),wide=k<692,ruff=sm(31,67,p.z);
      const c=flank(p,a).multiplyScalar(range(.78,1.21));
      const wind=vec(.18*n.x,-.76+.61*top,-.95+.68*ruff+.17*sin(a*3+t*8));
      lock(p,n,wind,range(4.5,10.2)+2*ruff,wide?range(2.1,5.7):range(.46,1.89),
          range(.68,1.85)+ruff*.54,c,spine);
    }

    // Thin dorsal crest and a long, pale, mobile throat bib. The neck is
    // skinned at both cervical pivots so the feeding pose retains its volume.
    const throatProfile=[
      [-18,11.7,14,15],[-7,18.4,24.7,25],[3,20.5,25.6,29],
      [15,19.3,24.2,27.3],[31,17.5,21.8,25],[48,14.2,16.9,20.1],
      [58,12.2,14.2,15.3],[69,10.5,10.6,12.4],[79,5.7,6.7,8.1],[81,.06,.06,.06]
    ];
    function neckBind(t){
      if(t<.32)return blend(spine,neck,sm(0,.318,t));
      if(t<.67)return blend(neck,crest,sm(.33,.66,t));
      return blend(crest,head,sm(.682,.967,t));
    }
    function neckTone(t,a,p){
      const front=sm(-.49,.64,cos(a)),mask=sm(.06,.398,t+.033*sin(3*a));
      const c=col(umber,dun,sm(-.9,-.2,cos(a))*.73);
      c.lerp(C(pearl),max(front*.97,mask*sm(-1,-.58,cos(a))*.97))
        .lerp(C(ivory),mask*sm(-.37,.93,cos(a))*.91);
      c.lerp(chestnut,sm(.66,.97,t-.043*cos(a))*.83);
      return c.multiplyScalar(.94+.038*sin(9*a-7*t)+.038*cos(p.y*.34));
    }
    const throat=skin(24,24,(t,a)=>{
      const [l,w,h,d]=curve(throatProfile,t),r=(cos(a)>0?d:h)*(female?.865:1)*cos(a);
      return vec(w*sin(a)*(female?.86:1),101+.67055*l-.74186*r,43+.74186*l+.67055*r);
    },neckTone,neckBind);
    for(let k=0;k<1480;k++){
      const a=TAU*fract(k*.618034+rand()*.014),t=range(.137,.918),{p,n}=throat(t,a);
      const front=sm(-.35,.94,cos(a)),fringe=front*sm(.2,.4,t)*sm(.81,.48,t);
      const len=range(5.7,10.9)+(female?6.5:14)*fringe;
      const c=neckTone(t,a,p).multiplyScalar(range(.73,1.22));
      const end=t<.60&&front>.71?blend(neck,mane,fringe):neckBind(t-len*.006);
      lock(p,n,vec(.17*n.x,-.64-.56*front,-.76+.64*front),len,k<575?range(1.9,4.52):range(.41,1.64),
        range(.81,2.3)+3.64*fringe,c,neckBind(t),end);
    }

    const tail=sweep([[0,113,-67,4.8],[0,112,-74,7],[0,107,-79,6.4],[0,101,-80,4.9],[0,95,-80,.14]],
      12,10,(t,a,p,n)=>col(pearl,saddle,sm(.24,1,-n.z)*sm(.81,.41,t)),plume);
    for(let i=0;i<131;i++){
      const j=floor(range(1,11)),a=i*2.39996,{p,radial,cross,w}=tail[j];
      const n=radial.clone().multiplyScalar(cos(a)).addScaledVector(cross,sin(a));
      const flow=tail[j+1].p.clone().sub(tail[j-1].p).normalize();
      lock(p.clone().addScaledVector(n,w),n,flow,range(3.5,6.8),range(.7,2.45),range(.5,1.23),
        col(ivory,umber,sm(.15,.97,-n.z)*sm(9,4,j)),plume);
    }

    // Hooves are two independent blades with a rounded heel and a broad
    // flat toe. Each pastern rolls back under load, above the planted hoof.
    for(const front of [false,true])for(const side of sides){
      const x=side*(front?13.3:14.9),z=front?49:-53;
      const path=front?[[102,47],[72,34],[41,41],[13,45],[5,49]]:
                       [[101,-49],[73,-30],[45,-62],[13,-57],[5,-53]];
      const names=front?['Scapula','Elbow','Carpus','Fetlock','Fore hoof']:
                         ['Hip','Stifle','Hock','Fetlock','Hind hoof'];
      const links=[],angles=[],lengths=[];
      for(let i=0;i<path.length;i++){
        const [y,depth]=path[i];
        links.push(joint(names[i]+(side>0?' L':' R'),i?links[i-1]:rig,x,y,depth));
        if(i<4){
          const dy=y-path[i+1][0],dz=path[i+1][1]-depth;
          angles.push(atan2(dz,dy));lengths.push(hypot(dy,dz));
        }
      }
      legs.push({x,z,path,angles,lengths,front,side,links});
      const [femur,knee,hock,ankle,hoof]=links;
      function attach(y){
        if(y>88)return blend(femur,spine,sm(88,115,y));
        if(y>57)return blend(knee,femur,sm(61,84,y));
        if(y>25)return blend(hock,knee,sm(path[2][0]-5,path[2][0]+6,y));
        if(y>9)return blend(ankle,hock,sm(10,17,y));
        return blend(hoof,ankle,sm(5,10,y));
      }
      const form=front?[
        [4.8,4.2,48.6,5.2],[7.6,5.1,47.4,5.6],[12.5,4.22,45,4.4],
        [16,3.44,44.55,3.84],[24,3.07,43.4,3.41],[33,3.31,42.2,3.85],
        [40.6,4.16,41.3,4.62],[46,3.75,40.3,4.54],[55,4.78,38.5,6.1],
        [65,6.42,37.1,7.6],[73,8.23,36.7,10.6],[82,9.77,39.2,13.4],
        [94,11.4,39.2,16.4],[103,10.7,39.3,15.2],[112,7.9,38,10.4],[119,.61,35,.7]
      ]:[
        [4.8,4.1,-53.7,5.1],[7.6,4.77,-55,5.5],[13.1,4.16,-57,4.7],
        [17,3.46,-57.6,3.79],[29,3.08,-59.4,3.58],[37,3.63,-60.7,3.95],
        [44.5,4.18,-61.7,5.55],[49,4.77,-58.74,6.92],[55,5.62,-51.5,9.17],
        [62,6.78,-44.8,12.15],[71,8.77,-39.4,14.63],[81,10.5,-42.5,17.74],
        [93,11.95,-47.22,19.3],[104,11.56,-51.1,17.85],[114,7.4,-52,13.52],[119,.67,-51,.82]
      ];
      for(const line of form)line.push(x*(1-(front?.11:.17)*sm(64,111,line[0])));
      const paintLeg=(a,p)=>{
        const y=p.y,light=cos(a),high=sm(66,104,y);
        const c=col(coal,umber,sm(30,69,y)*.86+.15*light);
        c.lerp(chestnut,sm(65,85,y)*.64).lerp(flank(p,1.6),high);
        c.lerp(C(ivory),sm(17+light*2.5,12+light*1.7,y));
        c.lerp(C(wheat),sm(-.58,-1,light)*sm(66,49,y)*.34);
        c.lerp(C(pearl),(!front?sm(-.46,-.91,light)*sm(52,84,y):0)*.89);
        return c.multiplyScalar(.74+.22*side*sin(a)+.093*light);
      };
      const limb=section(form,true,30,14,(t,a,p)=>paintLeg(a,p),(t,a,p)=>attach(p.y));
      for(let i=0;i<219;i++){
        const t=range(.062,.957),a=side*range(-.55,3.78),{p,n}=limb(t,a);
        const high=sm(31,89,p.y),len=range(1.93,4)+range(2.1,5.1)*high;
        lock(p,n,vec(.19*side,-1,-.27+.13*cos(a)),len,range(.49,1.65)+.99*high,
           range(.35,.84)+high*.76,shade(paintLeg(a,p),range(.82,1.23)),attach(p.y),attach(p.y-len));
      }
      for(let i=0;i<43;i++){
        const t=range(.038,.132),a=TAU*rand(),{p,n}=limb(t,a);
        const len=min(p.y-3.8,range(2.3,4.7));
        lock(p,n,vec(.24*sin(a),-1,.22*cos(a)),len,range(.46,1.44),range(.38,.74),
          shade(C(pearl),range(.83,1.08)),attach(p.y),attach(p.y-len));
      }
      for(const toe of sides){
        const w=front?1:.91;
        const wall=[[.01,.06,.35,.11,2.56],[.025,2.61,.19,7.18,2.96],
          [.67,3.01,.54,7.72,3.12],[3.68,2.84,.16,7.14,2.9],
          [6.65,2.51,-.61,5.56,2.56],[7.79,2.13,-1.19,4.03,2.23],
          [8.13,.18,-1.3,.26,2]];
        for(const row of wall){row[1]*=w;row[2]+=z;row[3]*=w;row[4]=x+toe*w*row[4]}
        section(wall,true,8,10,(t,a,p)=>col(black,0x65504b,sm(.19,.95,t)*.65+.14*sin(4*a)),hoof,
          (p,a,t)=>{p.y=max(0,p.y);p.x+=toe*.096*(p.z-z);},4);
        sweep([[x+toe*2.6,11.3,z-6,1.3],[x+toe*3.17,9.27,z-7.4,1.51],[x+toe*3.23,6.45,z-9.65,.17]],
          4,6,t=>col(0x49393a,black,t),ankle);
      }
    }

    // Sculpt the face in a plane tilted down from the poll. The cheek swells
    // above the jaw, narrows at the bridge and flares again around the nose.
    const faceKeys=[
      [82,.17,147,.28],[86,7.83,148,9.37],[93,11.16,148.5,12.41],
      [100,11.28,148.3,12.63],[106,10.15,147.2,12.19],[111,9.17,145.9,10.92],
      [116,7.55,143.71,8.87],[122,6.65,141.17,7.41],[128,6.61,138.7,6.71],
      [133,7.27,136.67,6.28],[137.6,6.97,135.4,5.75],[140.6,5.3,134.7,4.75],
      [142.5,2.93,134.72,3.26],[143,.12,134.53,.17]
    ];
    function mask(a,p){
      const h=cos(a),z=p.z,cheek=sm(119,108,z)*sm(.17,-.7,h);
      const c=col(chestnut,umber,sm(-.35,.56,h));
      c.lerp(saddle,sm(.21,.84,h)*sm(103,124,z)*.86);
      c.lerp(C(wheat),cheek*.92);
      c.lerp(C(pearl),sm(-.31,-.94,h)*.91);
      const eyeline=sm(6.7,2.52,abs(p.y-(150.7-.39*(z-108))))*sm(97,107,z)*sm(129,111,z);
      const orbit=hypot((p.y-150.95+.114*(z-108))*.98,(z-108)*.68);
      c.lerp(C(dun),eyeline*.73).lerp(C(wheat),sm(6.8,3.76,orbit)*sm(1.74,3.33,orbit)*.56);
      c.lerp(saddle,sm(3.15,1.88,orbit)*.88);
      c.lerp(C(0x48313a),sm(121,133,z)).lerp(C(coal),sm(131,141,z));
      c.lerp(C(pearl),sm(84,91,z)*sm(103,96,z)*sm(.1,.91,h)*.73);
      return c;
    }
    const cheek=section(faceKeys,false,33,26,(t,a,p)=>mask(a,p),head,(p,a)=>{
      p.x*=1+.052*cos(a)*sm(112,97,p.z);
    });
    for(let i=0;i<685;i++){
      const t=range(.116,.868),a=TAU*rand(),{p,n}=cheek(t,a);
      const nearEye=hypot((p.y-150.5)*1.28,p.z-108)<5.5;
      if(nearEye||p.z>136.1)continue;
      const crown=sm(122,99,p.z),len=range(1.44,2.77)+1.96*crown;
      lock(p,n,vec(.14*n.x,.18-.55*crown,-1),len,range(.31,.99)+.72*crown,
        range(.16,.44)+.47*crown,shade(mask(a,p),range(.85,1.14)),head);
    }
    section([[95,.43,141,.31],[100,8.65,139.65,7.23],[107,8.11,137.67,6.84],
      [113,6.99,135.1,5.26],[121,5.53,132.8,4.02],[129,5.77,130.18,3.68],
      [134,5.77,129.88,3.25],[137.4,4.32,129.6,2.67],[139.45,.14,129.6,.19]],
      false,20,16,(t,a,p)=>col(pearl,ivory,.56).lerp(C(0x32242c),sm(.14,.39,cos(a))*sm(111,125,p.z)),jaw);
    oval(vec(0,131.47,130.4),5.04,1.78,9.58,0x261721,head,7,6,15);
    for(const side of sides){
      // The hairy rhinarium wraps around a dark, oblique nasal slit.
      const {n:out}=cheek(10.89/13,side*1.23),vertical=vec(0,1,0);
      function nostril(t,a,h){
        const u=t*cos(a),v=t*sin(a)*(1-.21*u);
        const {p,n}=cheek((10.89+.71*u)/13,side*(1.23-.257*v-.041*u));
        return p.addScaledVector(n,h);
      }
      // A single pole with an explicit normal. Repeating the centre as
      // a ring would give a zero angular tangent and a NaN in the HDR pass.
      const centre=put(nostril(0,0,.128),out,C(0x13131b),head,7);
      for(let row=1;row<=4;row++){
        const start=pos.length/3,t=row*.25,colour=col(0x13131b,0x49363f,sm(.55,1,t));
        for(let j=0;j<14;j++){
          const p=nostril(t,TAU*j/14,.128+.12*t);
          put(p,out,colour,head,7);
          const a=start+j,b=start+(j+1)%14;
          if(row>1)face(a-14,b-14,b,a,side<0);
          else if(side<0)idx.push(centre,a,b);
          else idx.push(centre,b,a);
        }
      }
      const rim=[];
      for(let j=0;j<=14;j++){
        const a=TAU*j/14;
        rim.push([...nostril(1,a,.144).toArray(),.25+.128*sin(a)]);
      }
      sweep(rim,18,6,(t,a)=>col(0x27222b,0x6c5857,.37+.32*sin(a)),head,out);
      for(let i=0;i<9;i++){
        const t=range(.638,.778),{p,n}=cheek(t,side*range(1.6,2.12));
        const tip=p.clone().add(vec(side*range(3.4,5.67),range(-2.3,.65),range(-4.2,1.5)));
        oval(p.clone().addScaledVector(n,.053),.137,.14,.152,dark,head,0,3,4);
        if(i%2===0)sweep([[...p.toArray(),.057],[...p.clone().lerp(tip,.54).add(vec(side*.62,.27,0)).toArray(),.045],[...tip.toArray(),.009]],
          4,3,()=>C(0xbcada0),head,vertical);
      }
    }

    // A broad, pointed ear with a recessed coral concha, dark tip and
    // frost-coloured inner fringe. Each ear swivels and flicks separately.
    for(const side of sides){
      const ear=joint('Pinna',head,side*8,154,93);ears.push({ear,side});
      const auricle=skin(13,16,(t,a)=>{
        const w=(1-t)*2.99+4.01*sin(PI*t)**.76+.09;
        const h=sin(a)*w,inner=sm(.28,.98,cos(a));
        const depth=(2.67*cos(a)-inner*3.36*sin(PI*t))*(1-.61*t);
        return vec(side*(8+16.78*t-.47*h+.43*depth),153.88+9.16*t+.15*depth+h,
                   93.7-8.34*t+.71*h+depth);
      },(t,a)=>{
        const inner=sm(.36,.91,cos(a));
        return col(umber,pearl,sm(-.55,.32,cos(a))).lerp(C(0x916459),inner*.81)
          .lerp(C(0x522f34),inner*sm(.47,.05,t)).lerp(saddle,sm(.66,.94,t));
      },ear,side>0);
      for(let i=0;i<144;i++){
        const t=range(.047,.924),a=(i%2?-1:1)*range(.57,1.88),{p,n}=auricle(t,a);
        const near=cos(a)>.41;
        const c=col(wheat,ivory,rand()).lerp(umber,sm(.48,.96,t)*.96);
        lock(p,n,vec(.74*side,.43-(near?.91:0)*sin(a),near?.23:-.42),
          range(1.12,3.37)*(1.27-.61*t),range(.39,1.1),range(.24,.64),c,ear);
      }
    }

    // Eyelid and cornea close together. A dark horizontal pupil sits just
    // below a reflection of the sky; the lower iris catches warm snow light.
    for(const side of sides){
      const {p,n}=cheek(4.39/13,side*1.208);
      const out=n.clone().lerp(vec(.82*side,.093,.562),.62).normalize();
      const right=vec(out.z,0,-out.x).normalize(),up=out.clone().cross(right);
      const anchor=p.clone().addScaledVector(out,.24);
      const at=(x,y,z)=>anchor.clone().addScaledVector(right,x).addScaledVector(up,y+.114*x*side).addScaledVector(out,z);
      const lid=joint('Blink',head,...anchor.toArray());eyes.push(lid);
      const bands=[
        [.001,.001,1.04,0x0d0c14],[1.41,.49,.965,0x100d16],[1.56,.56,.937,0x3d211d],
        [1.72,.91,.866,0x9f5528],[1.85,1.28,.724,0xae6a30],[1.97,1.42,.667,0x462924],
        [2.35,1.54,.52,0x201a23],[2.84,1.57,.076,0x16121a]
      ];
      skin(7,20,(t,a)=>{
        const [w,h,d]=bands[Math.round(t*7)];
        return at(w*cos(a)-.16*side*(1-t),h*sin(a)*(1-.26*t*cos(a)**2),d-.32*t*t*cos(a)**2);
      },(t,a)=>{
        const i=Math.round(t*7),c=C(bands[i][3]);
        if(i>1)c.multiplyScalar(.95-.55*sin(a)+.12*sin(11*a));
        return c.lerp(C(0x778ba8),.54*sm(.12,1,sin(a))*sm(.07,.59,t));
      },lid,true,5);
      for(const [x,y,r] of [[-.46,.69,.269],[.31,.82,.091],[-1.33,-.53,.059]]){
        oval(at(x,y,.997),r,r*.87,r*.84,0xfff8e4,lid,6,4,7);
      }
      for(const [height,radius,colour,b] of [[1.52,.45,0x21181e,lid],[-1.51,.31,0x302028,lid],
        [2.14,.59,0x714b39,head],[-1.96,.37,0xaa7755,head]]){
        const line=[];
        for(let k=-5;k<=5;k++){
          const q=k/5;
          line.push([...at(3.15*q,height*(1-q*q)**.79,(b===head?.19:.41)-1.04*q*q).toArray(),radius*(1-.47*q*q)]);
        }
        sweep(line,12,6,()=>C(colour),b,out);
      }
      for(let i=0;i<35;i++){
        const x=range(-3.45,3.52),brow=at(x,range(2.05,3.42)-.121*x*x,.31-.123*x*x);
        lock(brow,out,right.clone().multiplyScalar(side).addScaledVector(up,.36),range(1.38,3.74),
             range(.31,1.06),range(.18,.53),col(chestnut,wheat,rand()),head);
      }
    }

    // Mature bulls carry a back-swept beam, a second forward branch (bez)
    // and a single dominant brow shovel. The two palms grow independently.
    for(const s of sides){
      const k=(female?.565:1)*range(.941,1.046),girth=(female?.59:1)*range(.95,1.036);
      const spread=range(.91,1.09), lean=range(-.062,.062);
      const horn=(keys,steps=10,sides=7,start=.03,end=.96)=>{
        // The buried base of a tine grows out of the parent contour. A
        // tapered root leaves no flat cut visible from behind the antler.
        if(start>.11&&keys.length>2){
          const [x,y,z,w,d=w]=keys[0],next=keys[1];
          keys[0]=[x,y,z,.081,.091];
          keys.splice(1,0,[mix(x,next[0],.36),mix(y,next[1],.36),mix(z,next[2],.36),w*.95,d*.91]);
          steps++;
        }
        const controls=keys.map(([x,y,z,w,d=w])=>[
          s*(6.9+(x-6.9)*k*spread),158+(y-158)*k,97+(z-97+lean*(y-158))*k,w*girth,d*girth]);
        sweep(controls,steps,sides,(t,a,p,n)=>{
          const pale=mix(start,end,t);
          return col(0x6d4933,0xb28459,sm(-.11,.69,pale))
            .lerp(C(0xf0d7ac),sm(.5,1,pale)).multiplyScalar(.89+.12*n.y+.076*sin(a*3+t*4));
        },head,vec(1,0,.06),true);
      };
      // Broad pedicle with rough, scalloped coronet.
      oval(vec(s*6.9,158.74,96.6),4.59*girth,3.67*girth,4.09*girth,0x694836,head);
      horn([[6.6,156.2,98,3.4],[7.64,160.4,95.8,4.43],[8.43,162.7,94.8,3.04]],5,11,0,.34);
      horn([[7.5,159.8,97.2,3.19],[12.6,166.4,92,3.01],[20.6,172.3,83.2,2.84],
        [31.3,177.1,69.2,2.58],[40.1,183.2,54.7,2.44],[46.6,192.8,45.9,2.38,2.7],
        [49.1,204.2,43.2,2.34,3.72],[49.2,214.6,47.6,2.25,5.3],
        [47.7,222.8,57.7,1.96,6.42],[45.2,227.3,70.3,1.65,5.97],
        [40.3,229.5,83,1.57,3.8],[35.2,232.1,94.4,1.24,1.73],[31.7,236.8,103,.095]],
        39,11,.086,1);
      horn([[48.6,205.4,43.7,2.22,3.1],[51.8,214.9,40.2,2.18,3.78],
        [53.4,224.4,37.3,1.78,2.9],[53.8,233.2,37.9,1.29,1.67],
        [51.7,241.7,41.6,.13]],12,8,.46,.99);
      horn([[47.9,216.4,53.6,2.22,4.27],[48.9,225,53.8,2.19,4.1],[49.7,236.27,52,1.6,2.82],
        [48.54,246,53.4,1.29],[46.18,252.7,57.5,.091]],14,8,.49,1);
      horn([[45.67,223.5,66.5,1.66,4.22],[45.84,232.4,68.3,1.64,3.97],
        [46.11,241.1,69.3,1.31,2.13],[44.8,249.77,72.6,.91],[43.2,253.8,77.4,.094]],13,8,.61,1);
      if(!female||s>0)horn([[40.51,228.6,79.6,1.57,2.63],[40.57,236.6,84.8,1.4,2.23],
        [39.44,243.5,88.1,1.06],[37.66,247.7,93.4,.101]],9,7,.69,.99);
      if(!female)horn([[43.98,188.1,50.9,2.28],[48.9,194.3,42.7,1.91],
        [52.3,197.8,31.95,1.32],[53.56,202.94,25.27,.083]],10,7,.25,.91);
      horn([[19.6,171.2,83,2.39],[23.4,174.8,91.1,2.19],[26.9,177.5,103.6,1.93,2.62],
        [26.33,181,115.7,1.78,3.66],[24.6,185.7,125.4,1.29,2.15],[21.41,191.6,132.64,.069]],
        16,8,.17,.96);
      horn([[26.45,179.4,110.62,1.67,2.5],[27.68,187.46,112.77,1.43,1.89],
        [26.45,194.5,111.75,.93],[25.71,199.83,114.38,.08]],10,7,.42,.99);
      if(!female)horn([[24.91,184.1,120.3,1.53,2.16],[26.9,190.71,123.8,1.18],
        [26.71,195.4,127.1,.103]],8,6,.51,1);
      if(s<0){
        horn([[8.8,163.3,94.7,2.21],[9.6,164.4,104.4,2.07],[7.3,163,116.7,1.86,2.71],
          [4.5,161.62,128.76,1.63,4.7],[2.9,162.4,137,1.45,7.82],
          [2.5,164.1,142.91,1.06,6.59],[2.7,167.55,147.9,.12,.17]],20,9,.089,.94);
        const count=female?2:5;
        for(let i=0;i<count;i++){
          const u=i/(count-1),y=155.67+13.6*u,z=135.38+3.8*sin(PI*u);
          horn([[3.41,161.8+(y-161.8)*.78,134.5,1.48,2.48],[2.8,y+1,z+5,1.31,2.19],
            [2.5,y+2.14+3.12*u,z+10.6,1.08,1.32],[3.32,y+3.1+8.01*u,z+13.91-2.46*cos(i*2.63),.07]],
            9,7,.53,.97);
        }
      }else{
        horn([[8.53,162.8,94.91,2.02],[11.32,164.8,106.2,1.84],[12.2,164.5,117,1.59],
          [12.68,167.56,125.84,1.1],[12.45,171.5,130.83,.083]],11,7,.12,.96);
      }
    }

    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('deerShell',new T.Float32BufferAttribute(marks,2));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(boneIdx,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4));
    geo.setIndex(idx);
    for(const list of [pos,norm,rgb,uv,marks,idx,boneIdx,weight])list.length=0;
    const wool=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
      roughness:.94,map:fibre(T),alphaTest:.29,alphaToCoverage:true});
    wool.onBeforeCompile=coatLight;
    wool.customProgramCacheKey=()=> 'iceEchoesCaribou';
    const deer=new T.SkinnedMesh(geo,wool);
    deer.name='Winter caribou';
    deer.castShadow=deer.receiveShadow=true;
    deer.add(rig);
    deer.bind(new T.Skeleton(bones));
    deer.boundingSphere=new T.Sphere(vec(0,118,45),221);
    deer.scale.setScalar(unit);
    root.add(deer);

    // Walk, diagonal trot and a leading-leg gallop. One phase revolution
    // always corresponds to one ground-space stride, including the cow scale.
    const stride=(run=0)=>unit*(152+148*clamp(run)+86*clamp(run)**2);
    const stance=(run=0)=>.594-.434*clamp(run)+.104*clamp(run)**2-.048*sm(0,.31,run)*sm(.95,.57,run);
    const delay=(front,side,run)=>(side>0?.5-.341*sm(.56,.98,run):0)
      +(front?.222+.278*sm(.02,.53,run):0);
    const nose=vec();
    function update({time=0,phase=0,move=0,run=0,grazing=0,alert=0,look=0,wind=0,floorY=null}={}){
      const t=time+offset,m=clamp(move),r=clamp(run),alarm=sm(0,1,alert),feed=sm(0,1,grazing);
      const gallop=sm(.56,.98,r),tempo=phase/TAU,duty=stance(r),step=stride(r)/unit;
      const breath=sin(2.25*t+.17*cos(1.31*t)),sniff=.5+.5*sin(t*5.01+.64*sin(t*1.91));
      const yaw=root.rotation.y,cy=cos(yaw),sy=sin(yaw);
      const X=unit*root.scale.x,Y=unit*root.scale.y,Z=unit*root.scale.z;
      function sample(x,z){
        if(!floorY)return 0;
        const y=floorY(root.position.x+cy*x*X+sy*z*Z,root.position.z+cy*z*Z-sy*x*X);
        return Number.isFinite(y)?(y-root.position.y)/Y:0;
      }
      const f=sample(0,48),b=sample(0,-48),l=sample(-15,0),q=sample(15,0);
      const rise=clamp((f-b)/96,-.61,.61),bank=clamp((q-l)/30,-.52,.52);
      const ground=(f+b+l+q)*.25,load=phase*2-TAU*duty;
      const fore=cos(load-2*TAU*delay(true,-1,r)),rear=cos(load);
      const push=cos(phase-PI*(duty+.159));
      const trot=sm(.09,.55,r),drift=sin(phase-.38);
      const roll=m*(1.47-.85*r)*drift+.38*sin(1.17*t);
      const travel=m*mix(mix(.77*cos(load)+.62*fore,-3.96*rear,trot),-5.64*cos(load-1.02),gallop);
      const bob=.44*breath+travel-3.82*feed-.97*r*m;
      const pitch=.0055*breath+m*mix(.017*(rear-fore)+.021*trot*sin(load),-.116*push,gallop)+.064*feed;
      const slope=Math.atan(rise);
      spine.position.set(roll,99+ground+bob,2.81*feed);
      spine.rotation.set(pitch-slope,.02*m*drift,Math.atan(bank)-.011*roll);
      const glance=clamp(look,-.72,.72)+.063*sin(t*.88)+.041*cos(1.93*t);
      const sway=.033*m*sin(phase+.41);
      const carry=-.018+.026*breath+.024*sin(1.27*t)+m*(.098+.228*r+.058*sin(load-.67))-.175*alarm;
      const grazingPitch=1.503+.035*sniff+.029*sin(t*2.3);
      const bend=mix(carry,grazingPitch,feed);
      const skull=mix(.093-.27*carry+.026*sin(t*1.76)-.053*alarm+.038*m*sin(load-.97),
          .827+.068*sniff,feed);
      neck.rotation.set(bend*.806,.45*glance+sway,.013*sin(1.49*t),'YXZ');
      crest.rotation.set(bend*.194,.113*glance*(1-feed),0,'YXZ');
      head.rotation.set(skull-bend-.61*pitch+.34*slope*(1-feed),(.438+.113*feed)*glance,
          .032*sin(t*1.42)+.073*glance+.015*m*drift,'XYZ');
      // During feeding the muzzle picks a point just above the snow crust.
      // Correct the two neck links together while preserving muzzle pitch.
      if(feed>.001){
        for(let i=0;i<3;i++){
          head.updateWorldMatrix(true,false);
          nose.set(0,-17.42,46.31).applyMatrix4(head.matrixWorld);
          const target=floorY?floorY(nose.x,nose.z):root.position.y;
          if(!Number.isFinite(target))break;
          const gap=(nose.y-target)/Y-1.58-1.31*sniff;
          const adjust=clamp(gap/48,-.208,.208)*sm(.58,1,feed);
          neck.rotation.x+=adjust*.806;crest.rotation.x+=adjust*.194;head.rotation.x-=adjust;
          if(abs(adjust)<.002)break;
        }
      }
      jaw.rotation.x=.006+(.017+.038*feed)*(.5+.5*sin(t*9.14))+.014*m*r;
      jaw.position.x=(.13+.49*feed)*sin(t*9.14-.64);
      mane.position.x=(.54+1.6*wind)*sin(2.32*t+.33*breath)+.59*m*drift;
      mane.position.y=3+.51*breath+.81*m*sin(load-.79);
      mane.position.z=22-(.63+1.38*wind)*(1+.38*cos(t*3.82))-1.46*m*r;
      const flick=max(0,cos(t*1.8))**13;
      plume.rotation.x=.043+.082*sin(2.31*t)+.34*alarm+.64*m*r+.19*flick+.14*m*sin(load-.6);
      plume.rotation.z=.136*sin(2.74*t)+.26*m*sin(phase-.73)+.36*flick;
      plume.rotation.y=.133*cos(t*2.09)+.26*m*drift;
      for(const {ear,side} of ears){
        const twitch=max(0,cos(t*2.09+2*side))**19;
        ear.rotation.x=.07*sin(2.48*t+side)+.092*m*sin(load-.5)+.21*twitch;
        ear.rotation.y=side*(.13*cos(t*1.69+side)-.34*alarm+.43*r*m+.2*twitch);
        ear.rotation.z=side*(.072*sin(t*1.43+side)+.19*alarm-.27*m*r-.18*twitch);
      }
      const blink=max(0,cos(1.61*t+.34*sin(t*.81)))**204;
      for(const lid of eyes)lid.scale.y=(1-.964*blink)*(.95+.084*alarm-.12*feed);

      for(const {x,z,path,angles,lengths,front,side,links} of legs){
        const [hip,knee,hock,ankle,hoof]=links,[a,b,c,d]=angles,[l1,l2,l3,l4]=lengths;
        const cycle=fract(tempo-delay(front,side,r));
        const u=clamp((cycle-duty)/(1-duty)),arc=max(0,sin(PI*u)),flight=arc**1.65*m;
        // During support, the foot counters exactly the distance travelled.
        // Clamped Hermite recovery keeps positions and velocities continuous.
        const offset=m*step*(duty*.5-cycle+sm(0,1,u));
        const reach=offset+(front?1:-1)*(7*flight+3.53*m)+(1-m)*side*(front?4.51:-5.4);
        // During the change to trot the hind hoof can overtake a lifted
        // forehoof. Open the outside track only on the passing part of swing.
        const pass=sm(0,.192,flight)*sm(25,43,(front?-1:1)*reach);
        const footZ=z+reach,footX=x+side*((front?-1.7:2.4)*flight+(front?-2.3:3.6)*m+(front?-3.23:6.3)*pass);
        const base=sample(footX,footZ);
        const across=(sample(footX+5,footZ)-sample(footX-5,footZ))*.1;
        const uphill=(sample(footX,footZ+6)-sample(footX,footZ-6))/12;
        const tip=-Math.atan(clamp(uphill,-.73,.73))+flight*(.55+.5*sin(TAU*u)+.17*r);
        const cant=Math.atan(clamp(across,-.58,.58));
        const raise=(front?15.8+14.2*r:14+11.7*r)*flight;
        const heelY=base+raise+5*cos(cant)*cos(tip);
        const heelZ=footZ+5*cos(cant)*sin(tip),heelX=footX-5*sin(cant);
        const load=sm(0,.38,cycle/duty)*sm(1,.62,cycle/duty);
        const pastern=d+.11*load*m+.007*reach-.47*flight;
        let cannon=c+.0105*reach+.45*flight;
        const glide=reach*(front?.27:.157);
        const drop=.64*min(0,reach*rise)-(front?.0015:.0012)*reach*reach;
        const y=path[0][0]+ground+bob+x*bank+path[0][1]*(rise-pitch)+drop;
        const pivotZ=path[0][1]+glide+2.81*feed,pivotX=x+.58*roll;
        let dz=heelZ-l4*sin(pastern)-pivotZ,dy=y-heelY-l4*cos(pastern);
        let lowerLength=l2,wrist=0;
        if(front){
          // Fold the foreleg around the carpus in recovery. During support
          // the cannon and radius act as one stable strut above the fetlock.
          const desired=.081+.04*m*load+(1.29+.47*r)*flight;
          const ratio=(hypot(dy,dz)-l1)/(l2+l3);
          const span=.5*(ratio+.994-sqrt((ratio-.994)**2+.00586))*(l2+l3);
          const limit=acos(clamp((span*span-l2*l2-l3*l3)/(2*l2*l3),-1,1));
          wrist=.5*(desired+limit-sqrt((desired-limit)**2+.012));
          lowerLength=hypot(l2+l3*cos(wrist),l3*sin(wrist));
        }else{
          dz-=l3*sin(cannon);dy-=l3*cos(cannon);
        }
        const dist=max(.02,hypot(dy,dz)),stretch=dist/(l1+lowerLength);
        // Smooth the extension limit so no elbow snaps through a straight
        // line when a front hoof reaches a hollow on the downhill side.
        const soft=.5*(stretch+.993-sqrt((stretch-.993)**2+.00163));
        const scale=stretch/max(.067,soft),A=l1*scale,B=lowerLength*scale;
        const flex=acos(clamp((dist*dist+A*A-B*B)/(2*A*dist),-1,1));
        const upper=atan2(dz,dy)+(front?-flex:flex);
        const lower=atan2(dz-A*sin(upper),dy-A*cos(upper))+atan2(l3*sin(wrist),l2+l3*cos(wrist));
        if(front)cannon=lower-wrist;
        const lateral=heelX-pivotX;
        hip.position.set(pivotX,y,pivotZ);hip.rotation.x=a-upper;
        knee.position.set(lateral*.28,-l1*cos(a)*scale,l1*sin(a)*scale);
        knee.rotation.x=b-lower-hip.rotation.x;
        hock.position.set(lateral*.44,-l2*cos(b)*scale,l2*sin(b)*scale);
        hock.rotation.x=c-cannon-(b-lower);
        ankle.position.set(lateral*.22,-l3*cos(c)*(front?scale:1),l3*sin(c)*(front?scale:1));
        ankle.rotation.x=d-pastern-(c-cannon);
        hoof.position.x=lateral*.06;
        hoof.rotation.set(tip-(d-pastern),0,cant);
      }
    }
    update();
    const pads=legs.map(({links,front,side})=>({joint:links[links.length-1],delay:run=>delay(front,side,run),below:5}));
    return {root,head,update,pads,stride,stance,delay};
  };
})();
