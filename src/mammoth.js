/* Ice Echoes | Mammuthus primigenius
 * Procedural 3D sculpt, indexed guard-hair clusters and distance-driven gait.
 * Local +Z forward, +Y up. One canonical unit is 1/200 of standing height.
 * A single skin carries the coat, limbs, pinnae, tusks and prehensile trunk.
 */
(() => {
  'use strict';

  const PI = Math.PI, TAU = 2*PI;
  const { abs, cos, sin, min, max, sqrt, hypot, atan2, acos } = Math;
  const mix = (a,b,t) => a+(b-a)*t;
  const sat = t => max(0,min(1,t));
  const smooth = t => { t = sat(t); return t*t*(3-2*t); };
  const fract = n => n-Math.floor(n);

  // Cubic interpolating splines keep the wire cross-sections editable.
  function profile(keys, t) {
    const h = sat(t)*(keys.length-1), i=min(keys.length-2,Math.floor(h)), u=h-i;
    const a=keys[max(i-1,0)], b=keys[i], c=keys[i+1], d=keys[min(i+2,keys.length-1)];
    return b.map((v,j) => v + .5*u*(c[j]-a[j]+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*(v-c[j])+d[j]-a[j]))));
  }

  // A small shared linear-light brush texture. Mipmaps make the striations
  // disappear at a distance without noise or alpha-test shimmer.
  let fibreMap;
  function brushTexture(T) {
    if (fibreMap) return fibreMap;
    const size=256,data=new Uint8Array(size*size*8);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const v=y/size, u=x/size;
      // The projected silhouette narrows in concert with the lock geometry.
      const width= v<.46 ? .45 : v<.74 ? mix(.45,.236,(v-.46)/.28) : mix(.236,.02,(v-.74)/.25);
      const q=(u-.485-.036*v)/max(width,.02);
      const strand=(u-.46-.074*v+.026*sin(5*v+u*5))/mix(.45,width,.51);
      const fibre=strand+.023*sin(4*v+strand*2)+.021*sin(3*v-.5);
      const k=Math.floor(fibre*4.93+.5);
      const len=1.01-.37*abs(fibre)+.083*sin(k*64.12);
      const margin=abs(fibre*4.93-k), taper=smooth((v-.28)*2.02);
      const border=(.61-.26*taper)+.083*sin(k*1.2+v*4.1)-margin;
      const density=max(.03,smooth(13*border)*smooth(26*(len-v)));
      const strength=.92*sin(13*fibre+v)+.61*cos(28*fibre+v*.53)+.44*sin(61*fibre-2*v);
      const alpha=mix(1,density,smooth((v-.29)/.36)) * (1-.83*smooth((abs(q)-.67)/.4));
      const value=(x<5||y<5)?255:255*sat(.833+.202*strength+.044*sin(119*u+17*v));
      const j=(2*y*size+x)*4;
      data[j]=value; data[j+1]=value; data[j+2]=value;
      data[j+3]=(x<5||y<5)?255:255*alpha;
      // The right half of the atlas holds worn hide and ivory. A tiny amount
      // of warm, broad marbling reads even when the fine lines mip away.
      const h=j+size*4, a=sin(x*1.8+y*.63)*.48+.52*cos(x*1.21-y*1.1);
      let wash;
      if(v<.5) {
        const folds=sin(y*.71+1.42*cos(u*21)+.43*cos(x*.4+y*.6));
        const mottled=sin(x*.36+y*.08)*cos(y*.47-x*.12)+.44*cos(1.02*x-.9*y);
        wash=.881+.043*folds+.036*mottled+.056*a;
      } else {
        const rings=sin(61*u+sin(17*v+u*4))+.47*sin(145*u+.8*cos(13*v));
        const groove=cos(4*u+53*v+sin(12*u));
        wash=.898+.043*rings+.021*a+.042*groove;
        if(a>.84&&groove<-.24)wash-=.14;
      }
      data[h]=255*sat(wash+.019);data[h+1]=255*sat(wash);
      data[h+2]=255*sat(wash-.018);data[h+3]=255;
    }
    fibreMap=new T.DataTexture(data,2*size,size,T.RGBAFormat);
    fibreMap.generateMipmaps=true;
    fibreMap.anisotropy=2;
    fibreMap.minFilter=T.LinearMipmapLinearFilter;
    fibreMap.magFilter=T.LinearFilter;
    fibreMap.needsUpdate=true;
    return fibreMap;
  }

  // One small, periodic noise field shared by the animals. Large folds,
  // their broken cross-lines, and the fine grain have independent mipmaps.
  let hideMap;
  function hideTexture(T){
    if(hideMap)return hideMap;
    const n=512, f=new Float32Array(n*n), data=new Uint8Array(n*n*4);
    let state=91583721;
    for(let i=0;i<f.length;i++)f[i]=(state=(Math.imul(state,1664525)+1013904223)>>>0)/2147483648-1;
    function wave(x,y,k){
       const u=x*k,v=y*k,a=u|0,b=v|0,c=(a+1)&(k-1),d=(b+1)&(k-1);
       const xk=smooth(u-a);
       return mix(mix(f[a+n*b],f[c+n*b],xk),mix(f[a+n*d],f[c+n*d],xk),smooth(v-b))
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
       const id=j*n+i,x=i/n,y=j/n;
       const a=wave(x,y,8),b=wave(x,y,16),c=wave(x,y,32),d=wave(x,y,64),e=wave(x,y,128);
       data[id*4]=127+79*a+33*b+14*c;
       data[id*4+1]=127+71*c+35*d+18*e;
       data[id*4+2]=127+60*e+46*wave(x,y,256)+19*f[id];
       data[id*4+3]=255
    }
    hideMap=new T.DataTexture(data,n,n,T.RGBAFormat);
    hideMap.generateMipmaps=true;hideMap.wrapS=hideMap.wrapT=T.RepeatWrapping;
    hideMap.magFilter=T.LinearFilter;hideMap.minFilter=T.LinearMipmapLinearFilter;
    hideMap.anisotropy=2;hideMap.needsUpdate=true;
    return hideMap
  }
  // Folds are evaluated in the rest pose. They bend with the eighteen trunk
  // joints and stay pinned to the eyelids, including in the reflection pass.
  function wrinklesShader(shader,m){
    shader.uniforms.pachyderm={value:hideTexture(window.THREE)};
    shader.uniforms.socketOrigin={value:m.userData.socket};
    shader.vertexShader='varying vec3 hidePos;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n hidePos=position;');
    shader.fragmentShader='varying vec3 hidePos;uniform sampler2D pachyderm;uniform vec4 socketOrigin;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
      #include <map_fragment>
      float relief=0.;
      #ifdef USE_MAP
      if(vMapUv.x>.5 && vMapUv.y<.5){
        vec3 h=hidePos;
        vec2 uv=vec2(h.x-.538*h.z,h.y+.084*h.z)*.0227;
        vec3 n=texture2D(pachyderm,uv).rgb-.5;
        vec3 m=texture2D(pachyderm,uv.yx*1.73+vec2(.17,.61)).rgb-.5;
        vec3 delta=vec3(abs(h.x),h.yz)-socketOrigin.xyz;
        vec2 eye=vec2(.795*delta.x-.61*delta.z,delta.y);
        eye.y+=.13*eye.x;
        float size=socketOrigin.w;
        float d=length(eye*vec2(.85,1.12))/size;
        float mask=1.-smoothstep(1.36,3.61,length(delta)/size);
        float under=1.-smoothstep(-.46,.27,eye.y/size);
        float reach=1.-smoothstep(.003,.037,max(length(dFdx(uv)),length(dFdy(uv))));
        float age=1.-smoothstep(5.,8.66,size);
        float row=11.43*d+4.01*n.r+1.82*m.g+.75*n.b+.23*eye.x;
        float fold=sin(row)+.27*sin(row*1.81+1.61*n.r);
        float split=sin(h.y*2.87+.27*h.x+6.*n.r+1.2*m.r+.98*n.b);
        float a=mix(.48,.94,age);
        float crease=(.18-fold*.12-.41*pow(max(.0,fold*.799),5.))-.145;
        float crosshatch=(1.-smoothstep(.008,.095,abs(m.g+.27*n.r)))-.28;
        float hide=.32*m.r+.51*n.g+.46*n.b+.18*m.b-.12*crosshatch;
        float rings=mask*(.59+.56*under)*smoothstep(.61,.96,d);
        float side=mix(.26,1.,smoothstep(3.,12.,abs(h.x)));
        float pores=mix(hide+.087*split*(1.-side),1.3*crease+hide*.54,rings*.84);
        float weather=1.+reach*pores*1.072*a;
        float hollow=1.-mask*.34*(1.-smoothstep(.82,1.86,d));
        diffuseColor.rgb*=clamp(weather,.41,1.78)*hollow;
        relief=reach*(pores+.39*fold*rings)*(.00158+.00182*age);
      }
      #endif`)
      .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Surface gradient of a bump field. Limit the slope near silhouettes.
      vec3 da=dFdx(-vViewPosition),db=dFdy(-vViewPosition);
      vec3 ta=cross(db,normal),tb=cross(normal,da);
      float area=dot(da,ta);
      vec3 raised=sign(area)*(ta*dFdx(relief)+tb*dFdy(relief));
      float invSlope=1./max(max(abs(area),1.95*length(raised)),1.e-10);
      normal=normalize(normal-raised*invSlope);
      `)
  }

  // Grazing-angle fibre transmission, separate from the opaque ivory. Use the
  // current key light so dusk, blizzards and cavern shadows retain their hues.
  function woolLight(shader) {
    wrinklesShader(shader,this);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef USE_MAP
      if(vMapUv.y > .01) {
        float vFacing=abs(dot(normal,geometryViewDir));
        float edge=pow(1.-clamp(vFacing,.0,1.),2.35);
        vec3 albedoRoot=sqrt(max(diffuseColor.rgb,vec3(0.)));
        outgoingLight+=albedoRoot*vec3(.019,.032,.055)*(.76+edge*.24);
        #if NUM_DIR_LIGHTS > 0
          vec3 ray=directionalLights[0].direction;
          vec3 key=directionalLights[0].color;
          float daylight=smoothstep(.55,3.68,key.r);
          float lightFacing=smoothstep(-.32,.89,dot(normal,ray));
          float away=clamp(-dot(ray,geometryViewDir),.0,1.);
          if (vMapUv.x < .5) {
            float outer=smoothstep(.47,.94,vMapUv.y);
            vec3 scatter=albedoRoot*key*(.225*edge+.039*away)*(.19+.81*lightFacing);
            outgoingLight+=scatter*(.36+.76*away)*(.72+.51*outer);
            outgoingLight+=albedoRoot*vec3(.055,.045,.058)*daylight*away;
          } else if(vMapUv.y<.50) {
            outgoingLight+=albedoRoot*vec3(.056,.033,.028)*daylight*(.52+away);
            outgoingLight+=albedoRoot*key*.066*edge*lightFacing;
          } else {
            float thinner=smoothstep(.56,.97,vMapUv.y);
            outgoingLight+=vec3(.104,.036,.007)*daylight*away*(.5+thinner*.7);
            outgoingLight+=vec3(.125,.076,.025)*key*edge*lightFacing*(.48+.52*thinner);
          }
        #endif
      }
      #endif
      #include <opaque_fragment>
    `);
  }

  window.createMammoth = function createMammoth(adult=false, seed=1, lowDetail=false) {
    const T = window.THREE;
    const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
    const colour = hex => new T.Color(hex);
    const root = new T.Group(), frame = new T.Group();
    root.name = adult ? 'Matriarch' : 'Calf';
    root.add(frame);
    const height = adult ? 3.80 : 1.35, unit=height/200;
    let state=(seed|0)*137+54233+(adult?861:0);
    const rand = () => ((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    const rng = (a,b) => mix(a,b,rand());
    const choose = colors => colors[(rand()*colors.length)|0];
    const count = (hi,lo) => lowDetail ? lo : hi;
    const bones=[], rests=[];
    function joint(name, parent, x,y,z) {
      const b = new T.Bone(), p=V(x,y,z);
      b.name=name;
      b.userData.id=bones.length;
      b.position.copy(p);
      if (parent) {
        b.position.sub(rests[parent.userData.id]);
        parent.add(b);
      }
      bones.push(b); rests.push(p);
      return b;
    }
    const rig = joint('Root',null,0,0,0);
    const chest = joint('Withers',rig,0,115,0);
    const head = joint('Skull',chest,0,133,47);
    const mantle = joint('Mane',chest,0,130,0);
    const fringe = joint('Forelock',head,0,183,86);
    const tail = joint('Tail',chest,0,127,-94);
    const tailSwish = joint('Tassel',tail,0,99,-107);
    const ears=[], legs=[], eyes=[], brows=[];
    const positions=[], normals=[], colors=[], uvs=[], indices=[], joints=[], weights=[];
    const tint = (c,f=1) => (c.isColor?c.clone():colour(c)).multiplyScalar(f);
    function skin(a,b,f) { return [a.userData.id,b.userData.id,sat(f)]; }
    function point(p,n,c,b,u=0,v=0) {
      const i=positions.length/3;
      positions.push(p.x,p.y,p.z);
      uvs.push(u*.5,v);
      normals.push(n.x,n.y,n.z);
      colors.push(c.r,c.g,c.b);
      if (b.isBone) {
        joints.push(b.userData.id,0,0,0); weights.push(1,0,0,0);
      } else {
        joints.push(b[0],b[1],0,0); weights.push(1-b[2],b[2],0,0);
      }
      return i;
    }
    function quad(a,b,c,d,flip=false) {
      if(flip) indices.push(a,c,b, a,d,c);
      else indices.push(a,b,c, a,c,d);
    }

    // Surface-of-section. t follows a spine, a runs round each cross-section.
    function shell(rows,cols,position,material,binding,reverse=false,surfaceType=0) {
      const start = positions.length/3;
      function sample(t,a) {
        const p = position(t,a);
        const h = position(t,a+.005).sub(position(t,a-.005)).normalize();
        const k = position(sat(t+.001),a).sub(position(sat(t-.001),a)).normalize();
        const n = h.clone().cross(k).normalize();
        if(reverse) n.negate();
        return {p,n,h,k};
      }
      for(let i=0;i<=rows;i++) {
        const t=i/rows;
        for(let j=0;j<cols;j++) {
          const a=j*TAU/cols;
          const {p,n}=sample(t,a);
          let u=0,v=0;
          if(surfaceType===1){
            u=.482+.27*sin(.146*(p.z+p.x)+.48*sin(p.y*.122));
            v=.22+.13*cos(p.y*.091+p.x*.034);
          } else if(surfaceType===2){
            u=1.5+.446*sin(a);
            v=.03+.44*t;
          }
          point(p,n,material(t,a,p,n),binding(t,a,p),u,v);
          if(!i) continue;
          const previous=start+(i-1)*cols;
          const k=previous+j,l=previous+(j+1)%cols;
          quad(k,l,l+cols,k+cols,reverse);
        }
      }
      return sample;
    }
    function lathe(keys,axis,rows,sides,mat,bind,surface,surfaceType=0) {
      return shell(rows,sides,(t,a)=>{
        const [l,w,m,r,x=0]=profile(keys,t);
        const p=axis==='z' ? V(x+w*sin(a),m+r*cos(a),l) : V(x+w*sin(a),l,m+r*cos(a));
        if(surface) surface(p,a,t);
        return p;
      },mat, bind,axis==='z',surfaceType);
    }

    // Transport a contour along a path without the roll discontinuity of a
    // fixed reference vector. Used for ivory, brow ridges and the tail.
    function tube(keys, rows, sides, paint, bind, baseNormal=V(1,0,0), pinch=1, ivory=false) {
      const spine=t=>{
        const [x,y,z,r]=profile(keys,t);
        return {p:V(x,y,z),r};
      };
      const frames=[];
      let radial=baseNormal.clone();
      for(let j=0;j<=rows;j++) {
        const t=j/rows;
        const {p,r}=spine(t);
        const axis=spine(sat(t+.001)).p.sub(spine(sat(t-.001)).p).normalize();
        radial=radial.clone().addScaledVector(axis,-axis.dot(radial)).normalize();
        const tangent=axis.clone().cross(radial);
        frames.push({p,r,radial,tangent});
      }
      const start=positions.length/3;
      for (let j=0;j<=rows;j++) {
        const {p,r,radial,tangent}=frames[j];
        for(let i=0;i<sides;i++) {
          const a=i*TAU/sides;
          const n=radial.clone().multiplyScalar(cos(a)).addScaledVector(tangent,sin(a)*pinch);
          const q=p.clone().addScaledVector(n,r);
          point(q,n.normalize(),paint(j/rows,a,q),bind(j/rows,a,q),
            ivory?1.5+.47*sin(a):0,ivory ? .536+.434*j/rows:0);
          if(!j) continue;
          const k=start+(j-1)*sides+i,l=start+(j-1)*sides+(i+1)%sides;
          quad(k,l,l+sides,k+sides);
        }
      }
      return frames;
    }

    const pelt = adult ? [0x4a2825,0x492822,0x5c2f25,0x623728,0x75412d,0x532b22]
                       : [0x854427,0xa9582c,0x874026,0x974621,0xa84d23,0xbd652e];
    const honey = adult ? [0x975136,0x82402a,0xb2693b,0x905137]
                        : [0xc86b30,0xdd893e,0xc86526,0xcf8139];
    const dark = adult ? [0x2d2028,0x43242b,0x35212a,0x30212b]
                       : [0x502728,0x572823,0x6b3023,0x532c29];
    const frost=[0x887879,0x887e85,0x9a8d86,0xb29d82];
    const snowTip=colour(0x9da9bd),snowLight=colour(0xd5d6dc);
    const skinBrown=adult?0x55302b:0x825044;
    const baseTone=adult?0x492422:0x76371e;
    const chestTone=adult?0x73422c:0xb1612e;

    // A tapered 3-D lock. Broad outer planes fade into a split, flowing point.
    // Custom normals on the ridge keep the softer, combed look of the coat.
    function tuft(p,n,down,length,width,loft,paint,base,tip=base,bend=0,fine=false) {
      if(lowDetail && fine && width<2.5) return;
      const h = down.clone().addScaledVector(n,-.98*down.dot(n)).normalize();
      const s = n.clone().cross(h).normalize();
      const dir=down.clone().normalize();
      const colourBase=paint.isColor?paint:colour(paint);
      // Snow rests on upward-facing locks and in narrow ridges along the
      // shoulder. It catches at the tips where the wind breaks the coat.
      let dust=0;
      if ((base===chest || base===head) && p.y>72) {
        const patch=.48*sin(.19*p.z+.08*p.y+sin(.2*p.x))+
          .31*cos(.16*p.y+.13*p.x)+.21*sin(.42*p.z+.22*p.x);
        const saddle=smooth((n.y-.39)*2.4)*smooth((patch-.16)*2.23)*.63;
        const lip=sat(1-abs(p.y-139-.46*p.z-7*sin(.14*p.z))/9)*
          smooth((abs(p.x)-34)/10)*smooth((.23+patch)*2.66);
        dust=max(saddle,lip*.79)*(base===head ? .31:1)*(adult ? .82:.51)*(fine?1:.61);
      }
      const ridgeTint=colourBase.clone().lerp(snowTip,.42*dust);
      const tipTint=colourBase.clone().lerp(fine?snowLight:snowTip,dust);
      const d=loft*(1-.34*sat(n.y));
      const baseP=p.clone().addScaledVector(n,-min(2,width*.16+.66));
      const end=p.clone().addScaledVector(h,length*.67).addScaledVector(dir,length*.33)
        .addScaledVector(n,d*.98).addScaledVector(s,bend);
      const mid=p.clone().addScaledVector(h,length*.42).addScaledVector(n,d*.68).addScaledVector(s,-bend*.2);
      const ridge=n.clone().multiplyScalar(.85).addScaledVector(h,.22).normalize();
      const nc=normals.length/3;
      if(fine || lowDetail) {
        point(baseP.clone().addScaledVector(s,-width*.37),n,tint(colourBase,.55),base,.12,.08);
        point(baseP.clone().addScaledVector(s,width*.38),n,tint(colourBase,.66),base,.9,.08);
        point(mid.clone().addScaledVector(s,-width*.41),n,tint(ridgeTint,.91),base,.07,.46);
        point(mid.clone().addScaledVector(s,width*.39),ridge,tint(ridgeTint,1.14),base,.94,.46);
        point(end,ridge,tint(tipTint,1.14),tip,.49,.96);
        quad(nc,nc+1,nc+3,nc+2,true);
        indices.push(nc+2,nc+4,nc+3);
      } else {
        const tilt=rng(.11,.27);
        const left=n.clone().addScaledVector(s,-tilt).normalize(),right=n.clone().addScaledVector(s,tilt).normalize();
        point(baseP.clone().addScaledVector(s,-width*.43),left,tint(colourBase,.58),base,.08,.08);
        point(baseP.clone().addScaledVector(s,width*.43),right,tint(colourBase,.51),base,.9,.08);
        point(mid.clone().addScaledVector(s,-width*.49).addScaledVector(n,-.18*d),left,tint(colourBase,.77),base,.06,.46);
        point(mid.clone().addScaledVector(s,rng(-.15,.15)*width),ridge,tint(ridgeTint,1.31),base,.46,.46);
        point(mid.clone().addScaledVector(s,width*.49).addScaledVector(n,-.17*d),right,tint(colourBase,.9),base,.95,.46);
        const knee=mid.clone().lerp(end,.55).addScaledVector(s,bend*-.23).addScaledVector(n,d*.1);
        point(knee.clone().addScaledVector(s,-width*.22),left,tint(ridgeTint,.86),tip,.26,.74);
        point(knee.clone().addScaledVector(s,width*.25),right,tint(ridgeTint,1.16),tip,.73,.74);
        point(end,ridge,tint(tipTint,1.21),tip,.53,.96);
        indices.push(nc,nc+2,nc+3, nc,nc+3,nc+1, nc+1,nc+3,nc+4,
          nc+2,nc+5,nc+3, nc+3,nc+5,nc+6, nc+3,nc+6,nc+4, nc+5,nc+7,nc+6);
      }
    }

    // The high, muscular withers slope down to a lower rounded rump.
    const trunkShape = adult ? [
      [-100,.4,107,.6],[-95,20,106,27],[-82,36,108,38],[-60,46,109,45],
      [-33,51,110,54],[-3,55,114,63],[25,53,124,68],[44,48,123,67],
      [63,42,119,56],[76,31,116,43],[84,17,119,27],[88,.4,121,.5]
    ] : [
      [-92,.4,108,.5],[-90,19,108,25],[-81,34,110,40],[-61,45,111,49],
      [-34,51,109,57],[-7,53,111,60],[21,52,116,63],[41,50,119,61],
      [61,42,115,53],[74,30,112,40],[82,17,117,27],[86,.5,119,.6]
    ];
    const torso=lathe(trunkShape,'z',count(44,20),count(44,20),
      (t,a,p,n) => colour(baseTone).lerp(colour(chestTone),sat(.45+.6*n.y)).multiplyScalar(rng(.87,1.06)),
      ()=>chest, (p,a,t)=>{
        const factor=1+.014*sin(11*a+3*t)+.013*cos(8*a-17*t);
        p.x*=factor;
        p.y+=sin(9*a+13*t)*.52;
      },1);
    for (let i=0, total=count(2620,540);i<total;i++) {
      const fine=i >= total*.48, t = rng(.05,.89), a = TAU*fract(i*.618033989 + rng(0,.014));
      const {p,n}=torso(t,a);
      if(n.y<-.68) continue;
      const crest=smooth((n.y-.37)*2), belly=sat((108-p.y)/42);
      const down=V(.21*n.x+.12*sin(p.z*.19),-.99+crest*.78,
        -.26+sin(p.y*.1+p.z*.07)*.26 - crest*.68);
      const len=rng(20,39)*(1+(.22*belly)-.16*crest)*(adult?1.12:.93);
      const snow=fine && n.y>.62 && p.z<-5 && sin(p.z*.2+p.x*.14+1.5*cos(p.z*.18))>.66 && rand()<.38;
      const palette=snow ? frost : crest>.32 && rand()<.4?honey : belly>.25 && rand()<.52 ? dark : pelt;
      const c=tint(choose(palette),(.74+.32*crest)*rng(.77,1.26));
      tuft(p,n,down,len,lowDetail?12.9:fine?rng(.7,2.4):rng(4.6,10.9),
        rng(2.6,5.4)+(fine?1.5:0),c,chest,skin(chest,mantle,.9),rng(-3.6,3.6),fine);
    }
    // Long hair apron between the legs.
    for(const side of [-1,1]) {
      for(let i=0;i<count(147,26);i++){
        const {p,n}=torso(rng(.25,.76),side*rng(1.77,2.45));
        tuft(p,n,V(.17*side,-1,rng(-.4,.2)),rng(29,48),rng(3.8,8.4),rng(3,6),
          tint(choose(rand()<.67?dark:pelt),rng(.63,.93)),chest,mantle,rng(-4,4),i%2===0&&!lowDetail);
      }
    }
    const tailBase=adult?-94:-88;
    const tailPath=tube([[0,127,tailBase,5.8],[1,117,tailBase-9,4.7],[1,97,tailBase-13,3.3],
      [-1,84,tailBase-17,2.9],[0,76,tailBase-19,2.1]],14,8,()=>colour(0x43242a),
      t=>skin(tail,tailSwish,smooth((t-.4)*4)));
    for(let i=0;i<count(59,14);i++){
      const {p,radial,tangent,r}=tailPath[(rng(10,15))|0],a=rand()*TAU;
      const n=radial.clone().multiplyScalar(cos(a)).addScaledVector(tangent,sin(a));
      tuft(p.clone().addScaledVector(n,r),n,V(.15*n.x,-1,-.27),rng(12,25),rng(2,5),rng(2,5),choose(dark),tailSwish);
    }

    // Flexible planted legs. Skin weights cross the knee and ankle folds.
    for (const front of [false,true]) for(const s of [-1,1]) {
      const x=s*(front?27:26), z=front?54:-58;
      const bend=front?-17:18;
      const lead=front ? .22:0;
      const hip=joint('Hip',rig,x,113,z);
      const knee=joint('Knee',hip,x,60,z+bend);
      const ankle=joint('Ankle',knee,x,13,z);
      const a0=atan2(bend,53), b0=atan2(-bend,47);
      const L1=hypot(53,bend),L2=hypot(47,bend);
      legs.push({front,hip,knee,ankle,x,z,a0,b0,L1,L2,offset:lead+(s>0 ? .5:0)});
      const legBind=y=> y<=34 ? skin(ankle,knee,smooth((y-8)/23)) : skin(knee,hip,smooth((y-39)/41));
      const fs=front?1.04:.97;
      const shape=[
        [0,.15,z+2,.15,x],[.5,14.7*fs,z+2,15.1*fs,x],[2.6,18.4*fs,z+2,18.5*fs,x],
        [8.8,18.1*fs,z+1,17.9*fs,x],[17,16.9*fs,z,16*fs,x],[27,15.6*fs,z-.6,15.9*fs,x],
        [44,17.2*fs,z+bend*.21,18.1*fs,x],[60,18.8*fs,z+bend*.38,19.9*fs,x],
        [81,21.7*fs,z+bend*.35,24*fs,x],[103,23*fs,z,26*fs,x],[121,21*fs,z,22*fs,x],
        [138,13*fs,z,18*fs,x],[146,.2,z,.2,x]
      ];
      const legSurface=lathe(shape,'y',count(32,14),count(25,12),
        (t,a,p) => colour(0x4a3840).lerp(colour(baseTone),smooth((p.y-9)/17)).multiplyScalar(.7+.19*cos(a)+.13*s*sin(a)),
        (t,a,p)=>legBind(p.y),(p,a,t)=>{
          if(p.y>34) return;
          const d=.45*sin(p.y*1.3+.9*cos(a*3.2))+.22*sin(7*a+t*27);
          p.z+=d*cos(a);p.x+=d*sin(a);
        },1);
      for(let i=0,n=count(442,96);i<n;i++){
        const a=TAU*rand(),t=rng(.44,.86);
        if(sin(a)*s<-.55 && t>.58)continue;
        const {p,n:normal}=legSurface(t,a);
        const len=min(p.y-12,rng(13,34));
        const fine=i>n*.55;
        const col=choose((p.y<40 || rand()<.36)?dark:pelt);
        const light=rng(.58,1.03) * (.76+.22*s*sin(a)+.15*cos(a));
        const snow=p.y<45 && rand()<.135 && cos(a)>-.33;
        tuft(p,normal,V(.18*sin(a),-1,.22*cos(a)-.07),len,
          lowDetail?7.5:fine?rng(1,2.2):rng(4,8),rng(1.8,4.4),tint(snow?choose(frost):col,snow ? .84:light),
          legBind(p.y),legBind(p.y-len),rng(-2,2),fine);
      }
      // A short fringe at the ankle breaks up the silhouette above the toes.
      if(!lowDetail) for(let j=0;j<90;j++){
        const a=TAU*rand(), {p,n}=legSurface(rng(.34,.49),a);
        const length=max(3,p.y-rng(7.9,18));
        tuft(p,n,V(.18*sin(a),-1,.25*cos(a)),length,rng(1.1,5.6),rng(1.4,3),
          tint(choose(rand()<.4?pelt:dark),rng(.55,.9)),legBind(p.y),ankle,rng(-1,1),j%3!==1);
      }
      for(const a of [-.94,-.29,.34,.97]) {
        const tx=x+sin(a)*15.8*fs,tz=z+1.9+cos(a)*15.8*fs;
        const toeKeys=[[.54,.5,tz,.4,tx],[1.2,4.05,tz,4.23,tx],[2.7,4.72,tz,4.63,tx],
          [5.7,4.32,tz-.35,4.32,tx],[7.5,3.1,tz-.73,3.4,tx],[8.62,.22,tz-.88,.23,tx]];
        lathe(toeKeys,'y',count(6,4),count(9,5),
          (t,v,p)=>colour(0x443543).lerp(colour(0xab9680),t*.6).multiplyScalar(.84+.14*cos(v)),
          ()=>ankle);
      }
    }

    const headShape=adult ? [
      [88,.3,83,.2],[94,18,84,22],[105,31,86,31],[122,37,88,35],
      [143,40,88,37],[159,38,81,35],[173,33,78,31],[184,24,76,23],
      [190,12,74,13],[192,.2,73,.35]
    ] : [
      [78,.5,84,.3],[85,22,83,23],[97,35,86,34],[114,43,87,40],
      [134,47,86,40],[153,45,82,38],[170,40,79,32],[181,29,77,25],
      [189,13,76,14],[191,.35,76,.35]
    ];
    const face=lathe(headShape,'y',count(38,18),count(44,24),
      (t,a,p,n) => colour(skinBrown).lerp(colour(baseTone),sat((abs(a)>.26 ? .3:0)+.4*n.y)).multiplyScalar(.67+.23*n.z+.18*n.y+rng(-.06,.06)),
      ()=>head,
      (p,a,t)=>{
        // Pair of zygomatic arches.
        const envelope=sin(t*PI)**2;
        p.x*=1+.03*sin(9*t*PI)*envelope;
        p.z+=Math.cos(5*a)*.87*envelope;
      },2);

    // Frontlet is denser, shorter and brighter than the mantle.
    for(let i=0,n=count(1780,340);i<n;i++){
      const a=rng(-PI,PI), t=rng(.14,.92), {p,n:normal}=face(t,a);
      const top=t>.59, fine=i>n*.56;
      if(abs(a)<.57&&!top || abs(a)<1.02&&t>.285&&t<.58)continue;
      if(abs(a)>2.23&&t<.68)continue;
      const fore=cos(a)>.3, cheek=t<.38;
      const flow = top ?
        V(sin(a)*.42+.25,-.77,mix(-.64,1.15,smooth((cos(a)+.17)*1.8))) :
        V(.14*sin(a),-1,-.23+.13*sin(t*17));
      const len=top?rng(14,29):cheek?rng(10,26):rng(17,36);
      const pal=choose(top&&rand()<.52?honey:(!top&&!fore&&rand()<.33)?dark:pelt);
      tuft(p,normal,flow,len,lowDetail?11:fine?rng(1.2,2.8):rng(4.4,9),
        rng(2.2,5.1)+(fine?1.2:0),tint(pal,top?rng(.77,1.18):rng(.63,1)),
        head,top?skin(head,fringe,.28):head,rng(-2,2),fine);
    }
    for(let i=0,n=count(194,52);i<n;i++){
      const a=rng(-.86,.93), t=rng(.64,.87);
      const {p,n:normal}=face(t,a);
      const sweep=V(.34*sin(a+1)-.25*sin(3*a),-.82,1.1);
      tuft(p,normal,sweep,rng(16,29),rng(3,8),rng(4.5,8.6),
        choose(rand()<.51?honey:pelt),head,skin(head,fringe,.45),rng(-4,2),i>n*.56&&!lowDetail);
    }

    // Cheekbone and sideburns curve back from a soft socket. Leave enough
    // clearance for the eyelids, even when the brow tips down.
    for(const side of [-1,1]) {
      for(let k=0;k<count(274,51);k++) {
        const a=side*rng(.26,1.21),t=rng(.235,.64);
        const {p,n}=face(t,a);
        const aroundEye=Math.pow((abs(a)-.70)/.307,2)+Math.pow((t-.452)/.116,2);
        if(aroundEye<1.02 || (t<.311&&abs(a)<.57))continue;
        const down=V(side*rng(.58,1.09),t>.49?-.35:-.91,-.44);
        const appearance=choose(t>.5&&rand()<.37?honey:pelt);
        tuft(p,n,down,rng(7.25,16),rng(.88,3.51),rng(1.8,3.4),tint(appearance,rng(.68,.98)),
          head,head,rng(-1.3,1.6),k%2===1&&!lowDetail);
      }
    }

    // Pinnae: a rolled rim, a warm inner shell and a fringed outer edge.
    for(const s of [-1,1]) {
      const x=s*(adult?35:39), z=adult?82:85;
      const ear=joint('Pinna',head,x,151,z);
      ears.push({s,ear});
      const para=(t,a) => {
        const spread=(adult ? .93:1.08),r=.001+t*.999;
        const u=r*cos(a),v=r*sin(a);
        const dx=11+18*u*(.98+.16*v)+1.8*v;
        const dy=-8+19*v+4.6*u;
        const dz=-10-14*u+5.5*v-4.7*(1-r*r)+2*sin(3*a)*r*r;
        return V(x+s*dx*spread,151+dy*spread,z+dz*spread);
      };
      const earSkin=shell(count(12,6),count(28,14),para,
        (t,a,p,n)=>colour(0x3e2227).lerp(colour(adult?0x9a5947:0xb96b4e),smooth(t*1.55))
          .lerp(colour(baseTone),smooth((t-.65)*3.2)).multiplyScalar(.86+.18*cos(a)),
        ()=>ear,s===1,2);
      const rim=[];
      for(let i=0;i<=24;i++){
        const {p,n}=earSkin(.96,TAU*i/24);
        rim.push([...p.addScaledVector(n,.72).toArray(),1.86+.61*sin(TAU*i/24)]);
      }
      tube(rim,count(32,15),count(6,4),(t,a)=>colour(baseTone).multiplyScalar(1+.22*cos(a)),()=>ear,V(0,0,1));
      for(let i=0,n=count(187,30);i<n;i++){
        const a=TAU*rand(),r=rng(.8,1);
        const {p,n:normal}=earSkin(r,a);
        tuft(p,normal,V(s*(.24+.32*cos(a)),sin(a)-.7,-.62),rng(6,15),
          lowDetail?8:rng(1.7,5),rng(1.3,3.4),
          choose(sin(a)>.4?honey:pelt),ear,ear,rng(-1,1),i>n*.48&&!lowDetail);
      }
      // Outer velvet on the back of each ear.
      for(let i=0;i<count(115,21);i++){
        const a=TAU*rand(),r=rng(.18,.93), {p,n}=earSkin(r,a);
        tuft(p.addScaledVector(n,-2.25),n.negate(),V(.3*s,-1,-.43),rng(9,19),rng(3,8),rng(1,3),
          choose(pelt),ear,ear,1);
      }
    }

    // Spiral tusks rise and twist inward again. Tiny first tusks on the calf.
    for(const s of [-1,1]) {
      const keys= adult ? [
        [s*20,118,98,10.5],[s*24,104,113,10.8],[s*34,85,134,10],
        [s*49,78,160,8.4],[s*55,88,187,6.7],[s*51,112,202,4.8],
        [s*38,139,204,2.7],[s*25,155+s*3,192+s*3,.12]
      ] : [
        [s*22,104,106,6.5],[s*25,95,115,6.1],[s*30,89,127,4.2],
        [s*32,89,138,2.3],[s*32,95,146,.2]
      ];
      tube(keys,count(adult?48:22,adult?21:10),count(18,9),
        (t,a,p) => colour(0x70503c).lerp(colour(0xe6cda0),smooth((t-.04)*3.4))
          .lerp(colour(0xffedba),smooth((t-.48)*2))
          .multiplyScalar(.91+.052*cos(8*a+.54*sin(t*TAU))+.023*sin(7*a-t*10)+rng(-.044,.044)),
        ()=>head,V(1,0,0),1,true);
      // The root is sheathed by a fleshy socket. Attach the fringe to the
      // sleeve itself so no dark floating marks cut through the ivory.
      const sleeve=adult?[
        [s*19,122,98,13.2],[s*21,114,104,14.6],[s*24,104,113,14.2],
        [s*26.1,99.4,116.9,12.3],[s*26.4,98.9,117.7,10.2]
      ]:[
        [s*20,108,103,8],[s*22,103,107,8.54],[s*25,96,114,7.9],
        [s*25.5,95.2,115,6.81],[s*26,94.6,115.6,5.94]
      ];
      const cuff=tube(sleeve,count(14,6),count(18,8),(t,a)=>colour(baseTone)
        .lerp(colour(skinBrown),smooth(t)).multiplyScalar(.72+.17*cos(2*a)+.11*sin(a)),()=>head);
      for(let j=0;j<count(146,33);j++) {
        const index=Math.floor(rng(.26,.81)*(cuff.length-1));
        const {p,r,radial,tangent}=cuff[index];
        const angle=rng(-PI,PI),n=radial.clone().multiplyScalar(cos(angle)).addScaledVector(tangent,sin(angle));
        const root=p.clone().addScaledVector(n,r);
        const f=V(s*.41,-.84,.6);
        tuft(root,n,f,rng(6,12),rng(1.7,4.3),rng(1.8,3.1),
          tint(choose(rand()<.25?honey:pelt),rng(.72,1.09)),head,head,rng(-1,1),j%2===0&&!lowDetail);
      }
    }

    // Eighteen individually articulated links with continuous ring skinning.
    const segmentCount=18, segments=[];
    const ty=adult?150:141, tz=adult?114:113;
    const length=adult?144:130, tooth=length/segmentCount;
    for(let i=0;i<=segmentCount;i++){
      segments.push(joint(i===segmentCount?'Nose':'Proboscis',i===0?head:segments[i-1],0,ty-i*tooth,tz));
    }
    const trunk=segments[segmentCount];
    function chain(t) {
      const k=sat(t)*segmentCount,i=min(segmentCount-1,Math.floor(k));
      return skin(segments[i],segments[i+1],k-i);
    }
    // The bridge is continuous with the forehead. Its last ring is anchored
    // at the root articulation so lifting the nose does not open a seam.
    const folds=adult?31:26, bridge=.24;
    const along=t=>mix(-bridge,1,t);
    const wrinkles=(t,a)=>TAU*(folds*t+.12*sin(t*12))+.97*sin(a*2+.3)+.42*cos(a*4+t*34)+.38*sin(19*t);
    const proboscis=shell(count(4*folds+26,42),count(23,11),(u,a)=>{
      const t=along(u), k=sat(t), br=smooth(-t/bridge);
      const waves=wrinkles(t,a);
      const r=(adult?19:18.6)-13*Math.pow(k,.89)+1.05*smooth((k-.935)*15)-7*br;
      const diameter=r*(1+.009*sin(waves)+.011*cos(5*a+t*33));
      return V(diameter*sin(a),ty-length*t-.97*smooth((t-.94)*16)*cos(a*2),tz-25*br+diameter*cos(a)+1.55*smooth(k*5)*(1-smooth((k-.2)*3)));
    },(u,a,p,n)=>{
      const t=along(u), ridge=sin(wrinkles(t,a));
      return colour(skinBrown).lerp(colour(0x371f24),.22+.13*sin(3*a)+.1*cos(t*TAU))
        .multiplyScalar(.97+.145*ridge+rng(-.085,.085));
    },u=>{
      const t=along(u);
      if(t<=0)return head;
      if(t<1/segmentCount)return skin(head,segments[1],smooth(t*segmentCount));
      return chain(t);
    },true,2);
    for(let i=0;i<count(322,36);i++){
      const t=rng(-.08,.88),a=(rand()<.5?-1:1)*rng(.98,2.7);
      const {p,n}=proboscis((t+bridge)/(1+bridge),a);
      tuft(p,n,V(.12*sin(a),-1,-.25),rng(3,12)*(1-.5*t)*mix(.56,1,smooth(9*t)),rng(.74,2.65)*mix(.43,.72,smooth(9*t)),rng(.57,1.6),
        tint(choose(pelt),rng(.54,.98)),t<0?head:chain(t),t<-.044?head:chain(t+.044),.2,i%3!==0&&!lowDetail);
    }
    const noseY=ty-length;
    // The prehensile end is oval with a split lip and a longer dorsal finger.
    const tipR=adult?7.04:6.64;
    shell(count(11,4),count(22,10),(t,a)=>{
      const r=tipR*(1.02-.98*t*t);
      const lip=1.88*sin(PI*t)+cos(2*a)*(1.1-t)+1.28*t+.95*max(0,cos(a))*sin(t*PI);
      return V(sin(a)*r,noseY+.8-lip,tz+cos(a)*r*(1+.07*sin(PI*t)));
    },(t,a)=>colour(0x753e2d).lerp(colour(0x39202a),smooth((t-.48)*2)),()=>trunk,true);
    for(const s of [-1,1]) {
      const nx=s*tipR*.427;
      lathe([[noseY-2.21,.1,tz,.13,nx],[noseY-2.08,tipR*.245,tz,tipR*.418,nx],
        [noseY-1.05,tipR*.308,tz,tipR*.49,nx],[noseY+.5,tipR*.24,tz,tipR*.37,nx]],
        'y',6,10,(t,a)=>colour(0x22141b).lerp(colour(0x764231),smooth((t-.49)*3)),()=>trunk);
    }

    // Orbital socket, pupil and warm iris. Eyelids meet rather than scaling
    // the eye whites, with a cool sky fleck and a tiny warm reflected light.
    const irisMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:0,emissive:0x110803});
    const glintMat=new T.MeshBasicMaterial({color:0xfff0cf,toneMapped:false});
    const glintGeo=new T.SphereGeometry(1,11,8);
    // The globe, iris and catchlights retain their shape. Two thin curved
    // surfaces sweep across them, with the lashes rooted in the upper edge.
    const lidMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide});
    function eyelids(eye,s){
      const g=new T.BufferGeometry(),pos=[],index=[],tones=[],directions=[];
      const cols=lowDetail?9:31,rows=9,rays=lowDetail?0:31,span=(rows+1)*(cols+1);
      function vertex(color){
        pos.push(0,0,0);tones.push(...color.toArray());directions.push(0,0,1)
      }
      for(let b of [0,1]){
        for(let j=0;j<=rows;j++){
          const rib=[.29,.46,.84,1.12,1.07,.89,.82,.88,.83,.73][j];
          for(let i=0;i<=cols;i++){
            let colourAlong=.963+.063*sin(2.391*i+j*.213);
            let c=tint(adult?0x663635:0x95482e,rib*colourAlong*(b?.88:1));
            if(j===0)c=colour(0x1c0f13);
            if(j===1)c=colour(b?0x592728:0x32191d);
            vertex(c);
            if(i&&j){
              const d=b*span+j*(cols+1)+i,e=d-cols-1;
              if(!b)index.push(e-1,e,d,e-1,d,d-1);
              else index.push(e-1,d,e,e-1,d-1,d)
            }
          }
        }
      }
      for(let j=0;j<rays;j++){
        let k=pos.length/3;
        for(let i=0;i<5;i++)vertex(i<2?colour(0x180e10):i<4?colour(0x411f21):tint(0x985533,.69+.29*sin(j*37.21)));
        index.push(k,k+1,k+3,k,k+3,k+2,k+2,k+3,k+4)
      }
      const p=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);
      const n=new T.Float32BufferAttribute(directions,3).setUsage(T.DynamicDrawUsage);
      g.setAttribute('position',p);g.setAttribute('normal',n);g.setAttribute('color',new T.Float32BufferAttribute(tones,3));g.setIndex(index);
      const lid=new T.Mesh(g,lidMaterial);
      lid.name='Eyelids';lid.receiveShadow=true;lid.frustumCulled=false;eye.add(lid);
      g.boundingSphere=new T.Sphere(V(),2);
      const edge=(side,x,k)=>mix((side?-.698:.656)-.038*s*x,-.117+(side?.023:-.023),k);
      const zAt=(x,y)=>.125+.49*sqrt(max(.0,1.-.963*x*x-1.13*y*y));
      let prev=-2;
      return (blink,sad=0,call=0)=>{
        let k=mix(.136*sad+.107*call,1,smooth(blink));
        if(abs(prev-k)<.00047)return;
        prev=k;
        let idx=0;
        for(let side=0;side<2;side++){
          for(let j=0;j<=rows;j++){
            let f=[0,.046,.092,.174,.291,.415,.551,.682,.824,1][j];
            const brim=[-.26,-.13,-.064,.058,.173,.205,-.07,.08,.127,.147][j];
            for(let i=0;i<=cols;i++,idx++){
              let a=PI*(i/cols-.5),x=.998*sin(a),lift=cos(a);
              const y=lift*mix(edge(side,x,k),side?-1.07:1.07,f);
              const r=zAt(x,y)+lift*(.024*sin(f*5.8)-.046*f);
              p.setXYZ(idx,x*(1+.051*f),y-.095*s*x,r);
              n.setXYZ(idx,.711*x,y*.89+(side?-1:1)*brim,max(.26,r*1.64))
            }
          }
        }
        for(let j=0;j<rays;j++,idx+=5){
          let a=fract(sin(j*56.11+seed*12.36+s*23.77)*17911.84),q=fract(sin(j*23.76+s*7.2)*6235.44);
          const x=(j+.5*q)/rays*1.83-.91,z=sqrt(1-x*x);
          const h=z*edge(0,x,k),y=h-.095*s*x,r=zAt(x,h);
          let w=(.01+.013*q)*z,l=(.113+.176*a)*z,dx=l*(.38*s+x*.57);
          p.setXYZ(idx,x-w,y+.03*z,r-.036*z);
          p.setXYZ(idx+1,x+w,y+.03*z,r-.036*z);
          const t=-.091+.15*q-.34*k;
          p.setXYZ(idx+2,x-w*.74+dx*.52,y+l*t*.5,r+.46*l);
          p.setXYZ(idx+3,x+w*.81+dx*.52,y+l*t*.5,r+.46*l);
          p.setXYZ(idx+4,x+dx,y+l*(t+.37+.21*q),r+.96*l);
          for(let i=0;i<5;i++)n.setXYZ(idx+i,.56*x,.61,.74)
        }
        p.needsUpdate=n.needsUpdate=true;
      }
    }

    for(const s of [-1,1]) {
      const {p:anchor}=face(adult ? .453:.447,s*(adult ? .753:.691));
      const normal=V(s*.61,.015,.795).normalize();
      const right=V(normal.z,0,-normal.x);
      const u=V(0,1,0);
      const size=adult?4.81:8.67;
      const fromEye=(x,y,z)=>anchor.clone().addScaledVector(right,x*size)
        .addScaledVector(u,y*size).addScaledVector(normal,z*size);
      const eyebrow=joint('Brow',head,...fromEye(0,.85,.13).toArray());
      const upperLid=joint('Upper lid',head,...fromEye(0,.48,.28).toArray());
      const lowerLid=joint('Lower lid',head,...fromEye(0,-.53,.28).toArray());
      brows.push({s,eyebrow,upperLid,lowerLid,size});
      const lid=(sign,r,f,tone,bone)=>{
        const keys=[];
        for(let k=-4;k<=4;k++){
          const x=k/4, y=(sign*Math.pow(1-x*x,.81)*r)*(adult ? .81:.94)-.118*s*x;
          const start=fromEye(x*(1+.32*(r-.7)),y,.36-.4*x*x);
          keys.push([...start.toArray(),size*(.046+f*(1-x*x))]);
        }
        tube(keys,count(18,9),count(8,5),()=>colour(tone),()=>bone,normal);
      };
      lid(-1,.78,.146,adult?0x512b28:0x6e352d,lowerLid);
      lid(1,.76,.208,adult?0x563128:0x7a3929,upperLid);
      lid(-1,.93,.17,skinBrown,head);
      lid(1,1.11,.31,adult?0x77432d:0xb06130,eyebrow);
      for(let i=0;i<count(53,12);i++){
        const x=rng(-1.26,1.26);
        const p=fromEye(x,(adult ? .91:1.12)-.25*x*x-.15*x*s,.54-.17*x*x);
        tuft(p,normal,right.clone().multiplyScalar(s).addScaledVector(u,-.18-.44*s*x),
          rng(4,11),rng(1,3),rng(.6,2.2),choose(rand()<.48?honey:pelt),eyebrow);
      }

      // Short guard hairs along the cheeks soften the hairline.
      if(!lowDetail){
        const variation=k=>fract(sin(k*43.731+seed*71.71+s*61.7)*2217.51);
        for(let j=0;j<558;j++){
          const r=variation(j+104),k=variation(j+371),h=variation(j+710);
          const a=s*(.36+.97*r),t=.239+.377*k;
          const {p,n}=face(t,a);
          const d=hypot((abs(a)-.731)*41,(t-.451)*131);
          if(d<(adult?7.8:12.5))continue;
          const factor=smooth((d-7.8)/17);
          const down=V(s*(.36+.47*k),-.87+.42*h,-.57+.65*k);
          tuft(p,n,down,(2.75+5.4*h)*(.64+.57*factor),.18+.71*factor,
            .98+1.13*h,tint(j%7===0?honey[j%4]:pelt[j%6],.69+.73*h),head,head,.47*h,true)
        }
      }
      const eye=new T.Group();
      eye.name='Amber';
      eye.position.copy(anchor).sub(rests[head.userData.id]);
      eye.quaternion.setFromUnitVectors(V(0,0,1),normal);
      eye.scale.set(size,size,size);
      head.add(eye);
      eyes.push({eye,size,s,cover:eyelids(eye,s)});
      const colorsEye=[],pointsEye=[],indexEye=[];
      const rings=[0,.31,.44,.47,.5,.61,.67,.73,.87,1.04];
      const stops=[0x100e16,0x120d14,0x19101a,0x281716,0x8b471e,0xc87b31,0xa25b21,0x592c1d,0x21141a,0x372027];
      const cols=lowDetail?12:48;
      for(let i=0;i<rings.length;i++) for(let j=0;j<cols;j++){
        const a=TAU*j/cols,r=rings[i];
        const x=cos(a)*r-s*.089*(1-r),y=sin(a)*r*.85-.095*s*x;
        pointsEye.push(x,y,.02+.49*Math.sqrt(max(0,1-r*r)));
        const color=colour(stops[i]);
        if(i>=4&&i<=7) color.multiplyScalar((.76-.44*sin(a))*(1+.112*sin(a*15)+.16*sin(a*19+i*.3)));
        if(i<4) color.lerp(colour(0x6b93bf),sat(y*.78));
        if(lowDetail && i===1 && j===5)color.setRGB(1,.89,.63);
        colorsEye.push(...color.toArray());
        const k=i*cols+j,l=i*cols+(j+1)%cols;
        if(i>0)indexEye.push(k-cols,k,l,k-cols,l,l-cols);
      }
      const globe=new T.BufferGeometry();
      globe.setAttribute('position',new T.Float32BufferAttribute(pointsEye,3));
      globe.setAttribute('color',new T.Float32BufferAttribute(colorsEye,3));
      globe.setIndex(indexEye);
      globe.computeVertexNormals();
      const glass=new T.Mesh(globe,irisMat);
      eye.add(glass);
      for (const [x,y,r] of [[-.23,.235,adult ? .105:.144],[.27,-.18,.059]]) {
        if(lowDetail) continue;
        const spark=new T.Mesh(glintGeo,glintMat);
        spark.position.set(x-s*.05,y,.504-.2*(x*x+y*y));
        spark.scale.set(r,r,r*.54);
        eye.add(spark);
      }
    }

    // The crown parts into a small whorl. Its loose tips retain the motion of
    // a head toss for a fraction of the step.
    for(let k=0;k<count(104,23);k++) {
      const a=k*2.3999632,{p,n}=face(rng(.875,.997),a);
      const down=V(-.28+.79*sin(a),-.26+.07*cos(a),-.38+.82*cos(a));
      const tone=choose(k%3===0||adult?pelt:honey);
      tuft(p,n,down,rng(10,22.5),rng(3.15,7.75),rng(4.5,8.2),
        tint(tone,rng(.77,1.2)),head,skin(head,fringe,.86),rng(-4,2),k%2===0&&!lowDetail);
    }

    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    // BufferAttribute now owns its typed copies; release construction arrays.
    for (const a of [positions,normals,colors,uvs,indices,joints,weights]) a.length=0;
    const wool=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide,map:brushTexture(T),alphaTest:.31,alphaToCoverage:true});
    const orbital=face(adult?.453:.447,adult?.753:.691).p;
    wool.userData.socket=new T.Vector4(...orbital.toArray(),adult?4.81:8.67);
    wool.onBeforeCompile=woolLight;
    wool.customProgramCacheKey=()=> 'iceEchoesMammothFibre3';
    const figure=new T.SkinnedMesh(geometry,wool);
    figure.castShadow=true;
    figure.receiveShadow=true;
    figure.name='Wool and ivory';
    figure.add(rig);
    figure.bind(new T.Skeleton(bones));
    figure.boundingSphere=new T.Sphere(V(0,109,49),230);
    frame.add(figure);
    frame.scale.setScalar(unit);
    const variance=(seed*1.217+1.12)%TAU;
    const nosePoint=V();
    // A calf trying to keep up extends its reach and spends less of a
    // cycle on each foot. The stagger still keeps at least one foot down.
    const strideUnits=run=>adult ? 122+72*run : 143+174*run;
    const stance=run=>adult ? .672-.136*run : .619-.246*run;

    // Record each sole in world space. A stationary pivot has no forward
    // stride phase, so the outside forefoot and opposite hindfoot take the
    // first step. The other diagonal waits for them to bear weight again.
    const motion={time:NaN,turn:0,pivot:false,tracking:false};
    const wrap=a=>atan2(sin(a),cos(a));
    const limit=(x,r)=>max(-r,min(r,x));
    const footQ=new T.Quaternion(),legQ=new T.Quaternion();
    const footEuler=new T.Euler();
    for(const leg of legs){
      leg.pair=(leg.front?1:-1)*Math.sign(leg.x);
      leg.foot={x:leg.x,z:leg.z,up:0,roll:0,yaw:0};
    }
    // One render can follow several physics ticks. Resolve the take-off and
    // landing instants between them, even when a photo is taken at low FPS.
    function footsteps(time,phase,move,run,sx,sz,yaw,cy,syaw,id){
      const m=motion,x=root.position.x,z=root.position.z,dt=time-m.time;
      const angle=wrap(yaw-m.yaw);
      if(dt>.011&&dt<.145&&m.id===id&&sx===m.sx&&sz===m.sz&&
        (m.tracking||abs(angle)>1e-7)&&abs(angle)<7.7*dt+.002&&hypot(x-m.x,z-m.z)<10*dt+.005){
        const n=Math.ceil(dt*100-.0001),start=m.time,a=m.yaw,px=m.x,pz=m.z;
        const f=m.phase,delta=phase-f< -PI?phase-f+TAU:phase-f,v=m.move,r=m.run;
        for(let j=1;j<n;j++){
          const k=j/n,b=a+k*angle;
          gait(start+dt*k,f+k*delta,mix(v,move,k),mix(r,run,k),sx,sz,b,cos(b),sin(b),id,mix(px,x,k),mix(pz,z,k))
        }
      }
      gait(time,phase,move,run,sx,sz,yaw,cy,syaw,id,x,z)
    }
    function gait(time,phase,move,run,sx,sz,yaw,cy,syaw,motionId,x,z){
      const m=motion;
      const dt=time-m.time,da=wrap(yaw-m.yaw),dx=x-m.x,dz=z-m.z;
      if(!dt&&m.id===motionId&&phase===m.phase&&run===m.run&&move===m.move&&
        !dx&&!dz&&yaw===m.yaw&&sx===m.sx&&sz===m.sz)return;
      const continuous=dt>0&&dt<.145&&m.id===motionId&&m.sx===sx&&m.sz===sz&&
        abs(da)<7.7*dt+.002&&hypot(dx,dz)<10*dt+.005;
      const speed=continuous?hypot(dx,dz)/dt:0,omega=continuous?da/dt:0;
      const stride=strideUnits(run),duty=stance(run);
      if(!continuous){
        m.pivot=m.tracking=m.stopping=false;m.turn=0;m.next=0;m.vx=m.vz=0;
        for(const {foot:p} of legs){p.swing=null;p.takeoff=null;p.skip=p.stance=p.landed=false;p.biasX=p.biasZ=p.biasA=0}
      }else{
        const follow=1-Math.exp(-23*dt),previous=hypot(m.vx,m.vz);
        const sideSpeed=abs(dx*cy-dz*syaw)/dt;
        m.turn=mix(m.turn,omega,follow);
        m.vx=mix(m.vx,dx/dt,follow);m.vz=mix(m.vz,dz/dt,follow);
        // Standalone animation players can drive a full gait solely by
        // phase. A game motionId marks continuous travel across steering,
        // braking and rest. A pivot can also start without an owner.
        if(abs(da)>1e-7&&(motionId!=null||move<.3||speed<.145))m.tracking=true;
        // During a curved stop the calf is already turning its shoulders
        // while its centre still travels sideways. Switch to short steps
        // before the forward phase stalls with one foot far behind.
        if(!adult&&sideSpeed>.29&&speed<2.18&&speed<.96*previous&&abs(m.turn)>.36)m.stopping=true;
        if(speed>.42&&speed>previous*1.07||speed>2.25||speed<.08)m.stopping=false;
        if(m.tracking&&(speed<.145||m.stopping)){
          if(!m.pivot)for(const {foot:p} of legs){
            if(p.up>.03&&!p.swing){
              p.swing={start:time,period:adult?.32:m.stopping?.104:.185,x:p.wx,z:p.wz,a:p.a,up:p.up,lead:.12};
            }
          }
          m.pivot=true
        }
        if(m.pivot&&!m.stopping&&speed>.325&&(speed>122*sx||abs(m.turn)<.16))m.pivot=false;
      }
      m.time=time;m.id=motionId;m.phase=phase;m.run=run;m.move=move;
      m.x=x;m.z=z;m.yaw=yaw;m.sx=sx;m.sz=sz;
      const dir=Math.sign(m.turn)||1;
      if(m.stopping||m.pivot&&abs(m.turn)>2.8){
        let swinging=0,choose=null,best=0;
        for(const leg of legs)if(leg.foot.swing)swinging++;
        for(const leg of legs){
          const p=leg.foot;
          if(p.swing||swinging>=(speed>.82?3:2))continue;
          const a=p.wx-x,b=p.wz-z;
          const side=(a*cy-b*syaw)/sx-leg.x,along=(a*syaw+b*cy)/sz-leg.z;
          const score=hypot(side,along*.83);
          if(score>max(best,18)&&(score>34||abs(side)>abs(p.x-leg.x))){best=score;choose=p}
        }
        if(choose){
          const p=choose;
          p.swing={start:time,period:min(.135,.37/max(.1,abs(m.turn))),x:p.wx,z:p.wz,a:p.a,up:p.up,lead:0}
        }
      }
      if(m.pivot&&!legs.some(leg=>leg.foot.swing)){
        let pair=0,best=0;
        for(const leg of legs){
          const p=leg.foot;
          const slack=hypot(p.wx-x-cy*leg.x*sx-syaw*leg.z*sz,
                            p.wz-z-cy*leg.z*sz+syaw*leg.x*sx)/sx;
          const lead=wrap(yaw-p.a)*dir;
          if(slack<(abs(m.turn)>.25?3.6:5.2)||lead<-.03&&abs(m.turn)>.1&&speed<.18)continue;
          const score=slack+(dir===leg.pair?2:0)+(m.next===leg.pair?14:0);
          if(score>best){best=score;pair=leg.pair}
        }
        if(pair){
          const tempo=smooth(abs(m.turn)/(adult?.87:2.42));
          const period=adult?mix(.414,.283,tempo):min(.38/max(.1,abs(m.turn)),mix(.247,.135,tempo));
          m.next=-pair;
          for(const leg of legs)if(leg.pair===pair){
            const p=leg.foot,delay=leg.front?0:period*.22;
            p.swing={start:time+delay,period,x:p.wx,z:p.wz,a:p.a,up:p.up,
              lead:pair===dir?.55:-.043};
          }
        }
      }
      for(const leg of legs){
        const p=leg.foot,s=p.swing,priorYaw=p.a;
        p.px=p.wx;p.pz=p.wz;p.pa=p.a;
        p.free=p.up>.001;
        const u=fract(phase/TAU-leg.offset);
        if(!m.tracking||m.pivot||s||u<p.last)p.takeoff=null;
        if(p.skip&&!m.pivot&&!s&&u<.865){p.takeoff=u>duty?u:null;p.skip=false}
        // A blocked or accelerating step can leave early, but only after
        // the next foot in the four-beat sequence has reached the ground.
        if(m.tracking&&!m.pivot&&!s&&p.stance&&move>.14&&u<duty-.042){
          const a=p.wx-x,b=p.wz-z;
          const side=(a*cy-b*syaw)/sx-leg.x,along=(a*syaw+b*cy)/sz-leg.z;
          const widening=abs(side)>abs(p.x-leg.x);
          const urgent=along< -72||abs(side)>32&&widening;
          if(p.takeoff==null&&(urgent||u>=(leg.front?.28:.22)&&(along< -49||abs(side)>19&&widening)))p.takeoff=u
        }
        p.last=u;
        const start=p.takeoff??duty;
        let v=sat((u-start)/(1-start));
        const arc=max(0,sin(PI*v));
        // Forward gait stays linear in stance. The toe rolls and the fore
        // and hind limbs separate during their return, as in a straight run.
        const along=leg.z+(stride*(duty*.5-u+smooth(v))+(leg.front?18:-18)*arc*arc)*move;
        const up=move*(14.5+8.2*run)*Math.pow(arc,1.55);
        const roll=.25*sin(TAU*v)*sin(PI*v)*move;
        if(m.pivot||s){
          if(s){
            const f=sat((time-s.start)/s.period),k=smooth((f-.05)/.9),lift=sin(PI*f);
            const aim=yaw+limit(m.turn*s.period*(1-f+s.lead),.44);
            const settle=1-smooth((f-.32)/.46);
            const a=s.target==null?aim:s.target+wrap(aim-s.target)*settle*(1-Math.exp(-24*dt));
            s.target=a;
            const lead=s.period*(1.66-f);
            const tx=x+cos(a)*leg.x*sx+sin(a)*leg.z*sz+limit(m.vx*lead,sx*33);
            const tz=z+cos(a)*leg.z*sz-sin(a)*leg.x*sx+limit(m.vz*lead,sz*33);
            if(s.tx==null){s.tx=tx;s.tz=tz}
            s.tx=mix(s.tx,tx,settle);s.tz=mix(s.tz,tz,settle);
            const radius=hypot(s.x-s.tx,s.z-s.tz)/sx;
            const height=(adult?10.8:13.2)*min(1,.31+.031*radius);
            p.wx=mix(s.x,s.tx,k);p.wz=mix(s.z,s.tz,k);
            p.a=s.a+wrap(a-s.a)*k;
            p.up=s.up*(1-k)+max(1.5,height-.57*s.up)*lift*lift;
            p.roll=.104*sin(TAU*f)*lift;
            if(f>=1){p.swing=null;p.up=p.roll=0}
          }else{p.up=p.roll=0}
          const a=p.wx-x,b=p.wz-z;
          p.x=(a*cy-b*syaw)/sx;p.z=(a*syaw+b*cy)/sz;
          p.yaw=wrap(p.a-yaw);
          p.stance=true;p.air=p.landed=false;p.skip=v>.24
        }else{
          let lateral=leg.x,reach=along,angle=0;
          if(m.tracking){
            if(!v)p.skip=p.landed=false;
            if(p.skip||p.landed||p.stance&&up<.16)v=0;
            if(v>.59&&up<.16)p.landed=true;
            if(v===0&&(p.stance||p.up<.15)){
              const a=p.wx-x,b=p.wz-z;
              lateral=(a*cy-b*syaw)/sx;reach=(a*syaw+b*cy)/sz;
              angle=wrap(p.a-yaw);
            }else if(v>0){
              if(p.takeoff==null)p.takeoff=duty;
              if(!p.air){
                const a=p.wx-x,b=p.wz-z;
                p.biasX=(a*cy-b*syaw)/sx-leg.x;
                p.biasZ=(a*syaw+b*cy)/sz-leg.z-stride*(duty*.5-u)*move;
                p.biasA=wrap(p.a-yaw);
              }
              const k=1-smooth(v);
              lateral+=p.biasX*k;reach+=p.biasZ*k;angle=p.biasA*k;
            }
            lateral=leg.x+limit(lateral-leg.x,65);
            reach=leg.z+limit(reach-leg.z,adult?87:101);
          }
          p.x=lateral;p.z=reach;p.yaw=angle;p.roll=v?roll:0;p.up=v?up:0;
          p.wx=x+cy*lateral*sx+syaw*reach*sz;
          p.wz=z+cy*reach*sz-syaw*lateral*sx;p.a=yaw+angle;
          p.stance=v===0||p.landed;p.air=v>0&&move>0;
        }
        if(m.tracking){
          // A swing inherited halfway through a turn may have only a
          // fraction of its usual recovery time. Shorten it rather than
          // snapping the toe forward to catch a distant stride target.
          if(!s&&!m.pivot&&(p.up>.001||p.free)){
            const dx=p.wx-p.px,dz=p.wz-p.pz,d=hypot(dx,dz);
            const reach=dt*(adult?5.35+speed*1.94:5.6+speed*3.12);
            if(d>reach){
              p.wx=p.px+dx*reach/d;p.wz=p.pz+dz*reach/d;
              const a=p.wx-x,b=p.wz-z;
              p.x=(a*cy-b*syaw)/sx;p.z=(a*syaw+b*cy)/sz;
            }
          }
          p.a=priorYaw+limit(wrap(p.a-priorYaw),(adult?4.8:11.9)*dt);
          p.yaw=wrap(p.a-yaw);
        }
      }
      if(!m.tracking)return;
      // Preserve support as a turn merges into the stride. Let the most
      // extended leg leave first, while its neighbour is still under load.
      let needed=adult?2:1;
      for(const {foot:p} of legs)if(p.up<.01)needed--;
      while(needed>0){
        needed--;
        let hold,best=Infinity;
        for(const {foot:p,x:lx,z:lz} of legs)if(!p.free&&p.up>=.01){
          const cost=hypot(p.x-lx,p.z-lz)+p.up;
          if(cost<best){hold=p;best=cost}
        }
        if(!hold)break;
        const p=hold,a=p.px-x,b=p.pz-z;
        p.x=(a*cy-b*syaw)/sx;p.z=(a*syaw+b*cy)/sz;p.yaw=wrap(p.pa-yaw);
        p.a=p.pa;p.wx=p.px;p.wz=p.pz;p.up=p.roll=0;
        p.stance=true;p.air=false;p.takeoff=p.last;
        if(p.swing)p.swing.start+=dt
      }
      // Keep a returning foot clear of its planted neighbour. Apply the
      // correction to the lifted leg only and retain that landing position.
      for(let i=0;i<3;i++)for(let j=i+1;j<4;j++){
        const a=legs[i].foot,b=legs[j].foot;
        const ax=b.x-a.x,az=b.z-a.z;
        const space=(legs[i].front?39.5:38.25)+13*(abs(sin(a.roll))+abs(sin(b.roll)));
        if(ax*ax+az*az>=space*space)continue;
        const freeA=a.up>.001||a.free,freeB=b.up>.001||b.free;
        if(!freeA&&!freeB)continue;
        const w=freeA?(freeB?.5:1):0;
        const X=legs[i].front===legs[j].front;
        const across=X?ax:az,other=X?az:ax;
        const d=sqrt(max(0,space*space-other*other))-across;
        const mx=(X?cy*sx:syaw*sz)*d,mz=(X?-syaw*sx:cy*sz)*d;
        if(X){a.x-=w*d;b.x+=(1-w)*d}
        else{a.z-=w*d;b.z+=(1-w)*d}
        a.wx-=w*mx;a.wz-=w*mz;b.wx+=(1-w)*mx;b.wz+=(1-w)*mz
      }
    }

    // The calf wears a contact marker just above its eyebrow, in skull space.
    // A constant-length, linked trunk follows this moving target. The curve
    // gains slack by bowing downwards before curling back up toward the brow.
    const brow=V(), localTip=V(), line=Array.from({length:73},()=>V()), walk=new Float32Array(73);
    const normalDown=V(0,-1,0),nextJoint=V(),axis=V(),lastJoint=V();
    const previousRot=new T.Quaternion(),deltaRot=new T.Quaternion(),linkRot=new T.Quaternion();
    const bendField=adult?null:Array.from({length:segmentCount},()=>V());
    function softenCurl(amount){
      // Spread any tight bend over neighbouring rings, then project the
      // directions back onto the tip constraint. Every link keeps its length.
      for(let k=0;k<24;k++){
        if(k<7){
          lastJoint.copy(bendField[0]);
          for(let j=1;j<segmentCount-1;j++){
            const link=bendField[j];
            axis.copy(link);
            link.multiplyScalar(.56).addScaledVector(lastJoint,.22).addScaledVector(bendField[j+1],.22).normalize();
            lastJoint.copy(axis);
          }
        }
        axis.copy(localTip).multiplyScalar(1/tooth);
        for(const link of bendField)axis.sub(link);
        axis.multiplyScalar(1.5/segmentCount);
        for(const link of bendField)link.add(axis).normalize();
      }
      // Parallel transport avoids a flip as the tip rotates through vertical.
      for(let i=0;i<segmentCount;i++){
        axis.copy(bendField[i]).applyQuaternion(deltaRot.copy(previousRot).invert());
        linkRot.setFromUnitVectors(normalDown,axis);
        segments[i].quaternion.slerp(linkRot,amount);
        previousRot.multiply(linkRot);
      }
    }
    function forehead(out=brow,stroke=0){
      head.updateWorldMatrix(true,false);
      return out.set(-4,42+12*stroke,69-11*stroke).applyMatrix4(head.matrixWorld)
    }
    function embrace(point,amount,sweep=0){
      head.updateWorldMatrix(true,!adult);
      if(adult||sweep)localTip.copy(point);
      else{
        // Interpolating the end point in space keeps the upward sweep
        // clear of the traveller's knees on both approach and release.
        localTip.setFromMatrixPosition(trunk.matrixWorld).lerp(point,amount);
        amount=smooth(amount/.23);
      }
      head.worldToLocal(localTip);
      localTip.sub(segments[0].position);
      const a=localTip.x,b=localTip.y,c=localTip.z;
      const lift=smooth((b+52)/73);
      // Solve the bend by arc length, keeping all 18 links rigid.
      let low=0,high=1.72;
      for(let k=0;k<11;k++){
        let t=(low+high)*.5;
        for(let i=1;i<=72;i++){
          let u=i/72,inv=1-u,v=u*u*(3-2*u),hang=3*inv*inv*u*t,curl=3*inv*u*u*t;
          if(adult)line[i].set(a*v-6.2*hang, b*v-85*hang-47*curl, c*v+2*hang-24*curl);
          else if(sweep>0){
            // Arch forward over the bank and turn down at the tip.
            // Both arcs use the full length of the same chain.
            const y=mix(-89*hang-84*curl,-38*hang+42*curl,sweep);
            const z=mix(mix(7,23,lift)*hang+mix(-49,11,lift)*curl,141*hang+86*curl,sweep);
            line[i].set(a*v,b*v+y,c*v+z)
          }else line[i].set(a*v,b*v-89*hang-84*curl,c*v+mix(7,23,lift)*hang+mix(-49,11,lift)*curl);
          walk[i]=walk[i-1]+line[i].distanceTo(line[i-1])
        }
        if(walk[72]<length+(adult?.17:.36))low=t;else high=t
      }
      lastJoint.set(0,0,0);previousRot.identity();
      for(let i=0,k=1;i<segmentCount;i++){
        const L=walk[72]*(i+1)/segmentCount;
        while(walk[k]<L&&k<72)k++;
        nextJoint.lerpVectors(line[k-1],line[k],(L-walk[k-1])/max(.0001,walk[k]-walk[k-1]));
        axis.subVectors(nextJoint,lastJoint).normalize();
        if(!adult){
          bendField[i].copy(axis);
          lastJoint.addScaledVector(axis,tooth);
          continue;
        }
        linkRot.setFromUnitVectors(normalDown,axis);
        deltaRot.copy(previousRot).invert().multiply(linkRot);
        segments[i].quaternion.slerp(deltaRot,amount);
        previousRot.copy(linkRot);lastJoint.copy(nextJoint);
      }
      if(!adult)softenCurl(amount);
    }
    function update({time=0,phase=0,move=0,run=0,call=0,sad=0,wind=0,warm=0,floorY=null,look=0,touch=0,point=null,settle=0,sweep=0,tuck=0,motionId=null}={}) {
      call=smooth(call);
      const rate=adult ? .79:1;
      const t=time*rate+variance;
      const breath=sin(1.95*t+.17*sin(1.11*t));
      let bob=move*(1.5+2.1*run)*sin(2*phase-1.51)+.94*breath+.77*call;
      let sway=(adult ? .68:1)*(1.27+1.8*run)*sin(phase+.23)*move;
      // Optional ground sampler uses Three.js world X,Z in metres. The root
      // stays upright while the shoulder girdle pitches and rolls over a slope.
      const sy=unit*root.scale.y,sx=unit*root.scale.x,sz=unit*root.scale.z;
      const yaw=root.rotation.y,cy=cos(yaw),syaw=sin(yaw);
      footsteps(time,phase,move,run,sx,sz,yaw,cy,syaw,motionId);
      // The raised shoulder shifts weight towards the supporting diagonal.
      // Keep the close-up contact animation independent of the turn.
      if(adult){
        for(const {foot,front,x} of legs)if(foot.swing){
          const lift=foot.up*(1-move)*(1-touch);
          sway-=Math.sign(x)*lift*(front?.101:.054);
          bob+=.036*lift
        }
      }
      const at=(x,z)=>{
        const y=floorY(root.position.x+cy*x*sx+syaw*z*sz,
                       root.position.z+cy*z*sz-syaw*x*sx);
        return Number.isFinite(y)?(y-root.position.y)/sy:0;
      };
      let rise=0,bank=0,centre=0,noseLift=0;
      if(floorY) {
        const f=at(0,57), b=at(0,-57), l=at(-29,0), r=at(29,0);
        rise=max(-.56,min(.56,(f-b)/114));
        bank=max(-.43,min(.43,(r-l)/58));
        centre=max(-21,min(23,(f+b+l+r)*.25+47*(rise*rise+bank*bank)));
        const groundAhead=at(0,157);
        noseLift=min(.28,max(0,(groundAhead-centre-157*rise-2)/118));
      }
      chest.position.y=115+bob+centre;
      chest.position.x=sway;
      chest.rotation.z=-.0072*sway+Math.atan(bank);
      chest.rotation.x=.007*breath+.023*move*sin(phase*2-.5)-Math.atan(rise)-.027*call;
      mantle.position.z=-(1.2*wind+move*(.65+run*2))*(.83+.28*sin(t*5));
      mantle.position.x=.8*sin(t*2.3)+.78*move*sin(phase*2);
      mantle.position.y=15+.55*move*sin(2*phase);
      fringe.rotation.x=.061*wind*sin(3*t)+.044*move*sin(phase*2-1.22)-.051*call;
      fringe.position.y=50+.34*sin(t*2.42)+.95*move*sin(phase*2-1.42);
      fringe.position.z=39-wind*(1.2+.41*sin(t*4.21));
      for (const leg of legs) {
        const {hip,knee,ankle,front,a0,b0,L1,L2,foot}=leg;
        const {x:lateral,z:longitudinal,up:lift,roll,yaw:heading}=foot;
        const forward=longitudinal-leg.z,side=lateral-leg.x;
        const c=cos(heading),s=sin(heading);
        let ground=0, bankAngle=0,pitchAngle=0;
        if(floorY) {
          const primary=at(lateral,longitudinal);
          ground=max(-68,min(68,primary));
          const cheap=lowDetail&&!motion.pivot;
          const across=cheap?bank:(at(lateral+13*c,longitudinal-13*s)-at(lateral-13*c,longitudinal+13*s))/26;
          const slope=cheap?rise:(at(lateral+13*s,longitudinal+13*c)-at(lateral-13*s,longitudinal-13*c))/26;
          bankAngle=Math.atan(max(-.56,min(.56,across)));
          pitchAngle=-Math.atan(max(-.69,min(.69,slope)));
        }
        // The shoulder blade travels with a reaching leg. Let it drop on
        // the downhill side so the lower leg keeps its volume at full reach.
        const reach=forward*(front ? .166 : .138);
        const droop=.68*min(0,forward*rise+side*bank)-.00083*(forward*forward+side*side)-27*(rise*rise+bank*bank);
        const hipY=113+bob+centre+leg.z*rise+leg.x*bank+droop;
        const vertical=13*cos(bankAngle);
        const z=forward-reach+vertical*sin(pitchAngle)*c+13*sin(bankAngle)*s;
        const across=side*.84-sway*.4+vertical*sin(pitchAngle)*s-13*sin(bankAngle)*c;
        const ankleX=-sway*.4-13*sin(bankAngle);
        const drop=hipY-ground-lift-vertical*cos(pitchAngle);
        const depth=sqrt(max(.0001,drop*drop+across*across-ankleX*ankleX));
        const lean=atan2(across,drop)-atan2(ankleX,depth);
        const dist=max(.001,hypot(depth,z));
        // Resist the singularity at full extension. As the limb straightens,
        // trade a little length for a continuously varying knee angle.
        const flex=abs(a0-b0)+.53*lift/22.7-.32*smooth((dist-94)/39);
        const spread=dist/sqrt(L1*L1+L2*L2+2*L1*L2*cos(flex));
        const l1=L1*spread,l2=L2*spread;
        const theta=atan2(z,depth);
        const a=theta+(front?-1:1)*acos(min(1,max(-1,(dist*dist+l1*l1-l2*l2)/(2*l1*dist))));
        const b=atan2(z-l1*sin(a),depth-l1*cos(a));
        hip.position.y=hipY;
        hip.position.x=leg.x+sway*.4+side*.16;
        hip.position.z=leg.z+reach;
        hip.rotation.set(a0-a,0,lean,'ZXY');
        knee.position.y=-53*spread; knee.position.z=(front?-17:18)*spread;
        knee.rotation.x=b0-b-hip.rotation.x;
        ankle.position.y=-47*spread; ankle.position.z=(front?17:-18)*spread;
        ankle.position.x=ankleX;
        legQ.copy(hip.quaternion).multiply(knee.quaternion).invert();
        footQ.setFromEuler(footEuler.set(pitchAngle+roll,heading,bankAngle,'YXZ'));
        ankle.quaternion.copy(legQ).multiply(footQ);
      }

      const nod=move*(.016+.025*run)*sin(2*phase-.82);
      head.rotation.x=.037+.011*breath+.018*sin(1.4*t)+nod + .175*sad-.22*call-noseLift+.57*Math.atan(min(0,rise));
      head.rotation.y=max(-.55,min(.55,look))+.045*sin(.83*t)+.026*sin(phase-.47)*move+.028*call*sin(5*t);
      head.rotation.z=.034*sin(.69*t)+sway*.011-.095*sad;
      head.position.y=18+.39*breath-3*sad+2*call;
      head.rotation.x+=settle*(adult?.092:-.128);
      head.rotation.z+=settle*(adult?.051:-.083);
      tail.rotation.x=.1+.095*sin(2.37*t)+.16*move*sin(phase+.8);
      tail.rotation.z=.16*sin(t*1.39)+.1*move*sin(phase);
      tailSwish.rotation.z=.22*sin(t*1.4-.7)+.15*move*sin(phase-.53);
      const twitch=Math.pow(max(0,cos(t*1.41)),21);
      for (const {s,ear} of ears) {
        ear.rotation.y=s*(.035*sin(t*3+s)+.18*twitch-.24*call+.13*sad+.13*move*sin(phase*2-1.3+s));
        ear.rotation.z=s*(.05*sin(t*2.1+s*.32)-.17*sad+.12*call+.069*move*sin(phase*2-1.21));
      }
      const blink=max(Math.pow(max(0,cos(t*1.38+.11*sin(.9*t))),142),settle*(adult?.36:.68));
      for(const {s,eyebrow,upperLid,lowerLid,size} of brows) {
        upperLid.position.y=rests[upperLid.userData.id].y-133-size*.083*blink;
        lowerLid.position.y=rests[lowerLid.userData.id].y-133+size*.025*blink;
        eyebrow.rotation.z=s*(-.21*sad+.08*call+.045*sin(1.56*t));
        eyebrow.position.y=rests[eyebrow.userData.id].y-133+.46*call-.31*sad-.12*size*blink;
      }
      for(const {eye,size,cover} of eyes){
        eye.scale.y=size*(adult?.813:.94);cover(blink,sad,call)
      }

      let previous=0;
      const carry=move*(.23+.22*run+.32*max(0,-rise));
      for(let i=0;i<segmentCount;i++) {
        const u=(i+.5)/segmentCount;
        const swing=(.078+.023*sin(t*1.4))*sin(t*1.67-u*.8)+move*(.23+.13*run)*sin(phase-u*1.78);
        const neutral=.36-.19*sin(u*PI)+smooth((u-.55)/.47)*(1.6+.54*sin(t*1.72)) +swing*(.53+.71*u);
        const lowered=.68+.18*sin(u*PI)-.23*u+smooth((u-.64)/.39)*1.95;
        const raised=.89+1.84*smooth(u*1.42)+.51*u+.095*sin(t*6-u*4);
        // Carry the trunk forward when moving so the advancing forefeet can
        // pass beneath it, even as the head nods going downhill.
        const angle=mix(.045,mix(mix(neutral,lowered,sad)+carry,raised,call)-tuck,smooth(u*3.8));
        const part=segments[i];
        part.rotation.set(previous-angle,0,0);
        part.rotation.z=(.008*sin(t*1.48-u*2.38)+.008*move*sin(phase-u*2.6))*(1-.59*call);
        previous=angle;
      }
      // A sudden change of grade or a sideways glance can put the nose on
      // different terrain than the two forefeet. Lift subtly before it clips.
      if(floorY && !lowDetail && call<.47){
        head.updateWorldMatrix(true,true);
        let clearance=Infinity;
        for(let i=segmentCount-6;i<=segmentCount;i+=2){
          nosePoint.setFromMatrixPosition(segments[i].matrixWorld);
          const ground=floorY(nosePoint.x,nosePoint.z);
          const gap=(nosePoint.y-ground)/sy-(7+.58*(segmentCount-i));
          if(gap<clearance)clearance=gap;
        }
        const missing=max(0,4.4-clearance);
        head.rotation.x-=min(.28,missing*missing/((missing+1)*84))*(1-smooth((call-.27)*5));
      }
      if(point&&touch>.0001)embrace(point,touch,sweep);
      wool.emissive.setRGB(.018*warm,.005*warm,.001*warm);
    }
    update();
    const pads=legs.map(({ankle,offset})=>({joint:ankle,delay:()=>offset,below:13}));
    return {root,trunk,forehead,update,pads,stride:(run=0)=>strideUnits(run)*unit,stance};
  };
})();


