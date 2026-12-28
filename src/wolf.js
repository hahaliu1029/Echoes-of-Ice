/* Ice Echoes | Canis lupus
 * Articulated digitigrade rig and winter coat. Local +Z is forward.
 * Sculpt coordinates are centimetres, the outer group is in world metres.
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
    const size=256,data=new Uint8Array(size*size*4);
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
      const j=(y*size+x)*4;
      data[j]=value; data[j+1]=value; data[j+2]=value;
      data[j+3]=(x<5||y<5)?255:255*alpha;
    }
    fibreMap=new T.DataTexture(data,size,size,T.RGBAFormat);
    fibreMap.generateMipmaps=true;
    fibreMap.anisotropy=2;
    fibreMap.minFilter=T.LinearMipmapLinearFilter;
    fibreMap.magFilter=T.LinearFilter;
    fibreMap.needsUpdate=true;
    return fibreMap;
  }

  function guardLight(shader) {
    shader.vertexShader='varying vec3 wolfCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      wolfCoord=position;
    `);
    shader.fragmentShader='varying vec3 wolfCoord;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      // Combed fibres in bind space. Fade individual strands as soon as
      // they shrink below a pixel so they never crawl over the moving skin.
      vec3 pF=wolfCoord;
      float muzzle=smoothstep(59.,81.,pF.z);
      float comb=mix(pF.z-.47*pF.y+.62*abs(pF.x),.48*pF.y+.91*pF.x+.28*pF.z,muzzle);
      float grain=pF.y+.42*pF.z+.36*pF.x;
      float amt=1.-smoothstep(.22,1.4,fwidth(comb));
      float fine=1.-smoothstep(.07,.57,fwidth(comb));
      float rhythm=sin(comb*2.17+sin(grain*.59))*.048+cos(comb*3.21+grain*.22)*.043;
      float fleck=sin(comb*7.39+sin(grain*1.06))*.128+sin(comb*13.61+cos(grain*1.93))*.12;
      diffuseColor.rgb*=1.+(rhythm*amt+fleck*fine)*(.73-.47*smoothstep(.03,.09,vMapUv.y))*(1.-.76*muzzle);
    `).replace('#include <opaque_fragment>', `
      #ifdef USE_MAP
      if(vMapUv.y>.01){
        vec3 rootTone=sqrt(max(diffuseColor.rgb,vec3(0.)));
        float edge=pow(clamp(1.-abs(dot(normal,geometryViewDir)),.0,1.),2.4);
        outgoingLight+=vec3(.018,.032,.052)*rootTone*(.6+.4*edge);
        #if NUM_DIR_LIGHTS > 0
          vec3 sunRay=directionalLights[0].direction;
          float facing=smoothstep(-.28,.81,dot(normal,sunRay));
          float away=clamp(-dot(sunRay,geometryViewDir),.0,1.);
          float guard=smoothstep(.47,.93,vMapUv.y);
          vec3 gold=directionalLights[0].color*rootTone*(.17*edge+.029*away);
          outgoingLight+=gold*(.21+.79*facing)*(.39+.61*away)*(.68+.47*guard);
        #endif
      }
      #endif
      #include <opaque_fragment>
    `);
  }

  window.createWolf=function createWolf(seed=1) {
    const T = window.THREE;
    const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
    const colour = hex => new T.Color(hex);
    const root = new T.Group(), frame = new T.Group();
    root.name = 'Grey wolf';
    root.add(frame);
    const unit=.01;
    let state=(seed|0)*137+54233;
    const rand = () => ((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    const rng = (a,b) => mix(a,b,rand());
    const choose = colors => colors[(rand()*colors.length)|0];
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

    const body=joint('Spine',rig,0,65,0);
    const neck=joint('Nape',body,0,73,36);
    const head=joint('Skull',neck,0,84,64);
    const jaw=joint('Jaw',head,0,78,71);
    const lip=joint('Flews',head,0,78,79);
    const mantle=joint('Hackles',body,0,86,27);
    const legs=[],ears=[],eyes=[],tail=[];
    const positions=[], normals=[], colors=[], uvs=[], indices=[], joints=[], weights=[];
    const tint = (c,f=1) => (c.isColor?c.clone():colour(c)).multiplyScalar(f);
    function skin(a,b,f) { return [a.userData.id,b.userData.id,sat(f)]; }
    function point(p,n,c,b,u=0,v=0) {
      const i=positions.length/3;
      positions.push(p.x,p.y,p.z);
      uvs.push(u,v);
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
    function shell(rows,cols,position,material,binding,reverse=false) {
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
          point(p,n,material(t,a,p,n),binding(t,a,p));
          if(!i) continue;
          const previous=start+(i-1)*cols;
          const k=previous+j,l=previous+(j+1)%cols;
          quad(k,l,l+cols,k+cols,reverse);
        }
      }
      return sample;
    }
    function lathe(keys,axis,rows,sides,mat,bind,surface) {
      return shell(rows,sides,(t,a)=>{
        const [l,w,m,r,x=0]=profile(keys,t);
        const p=axis==='z' ? V(x+w*sin(a),m+r*cos(a),l) : V(x+w*sin(a),l,m+r*cos(a));
        if(surface) surface(p,a,t);
        return p;
      },mat, bind,axis==='z');
    }

    // Transport a contour along a path without the roll discontinuity of a
    // fixed reference vector. Used for teeth, lip ridges and the tail.
    function tube(keys, rows, sides, paint, bind, baseNormal=V(1,0,0), pinch=1) {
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
          point(q,n.normalize(),paint(j/rows,a,q),bind(j/rows,a,q));
          if(!j) continue;
          const k=start+(j-1)*sides+i,l=start+(j-1)*sides+(i+1)%sides;
          quad(k,l,l+sides,k+sides);
        }
      }
      return frames;
    }

    // A tapered 3-D lock. Broad outer planes fade into a split, flowing point.
    // Custom normals on the ridge keep the softer, combed look of the coat.
    function tuft(p,n,down,length,width,loft,paint,base,tip=base,bend=0,fine=false) {
      const h = down.clone().addScaledVector(n,-.98*down.dot(n)).normalize();
      const s = n.clone().cross(h).normalize();
      const dir=down.clone().normalize();
      const colourBase=paint.isColor?paint:colour(paint);
      const tipTint=colourBase, ridgeTint=colourBase;
      const d=loft*(1-.34*sat(n.y));
      const baseP=p.clone().addScaledVector(n,-min(.88,width*.12+.24));
      const end=p.clone().addScaledVector(h,length*.67).addScaledVector(dir,length*.33)
        .addScaledVector(n,d*.98).addScaledVector(s,bend);
      const mid=p.clone().addScaledVector(h,length*.42).addScaledVector(n,d*.68).addScaledVector(s,-bend*.2);
      const ridge=n.clone().multiplyScalar(.85).addScaledVector(h,.22).normalize();
      const nc=normals.length/3;
      if(fine) {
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


    const cool=(seed&1)===1;
    const salt=cool?0xc4c5c9:0xb9b4ab, smoke=cool?0x69737f:0x6a6867;
    const ink=cool?0x222838:0x292734, buff=cool?0xb5a899:0xaa8b6f;
    const cream=0xe0d6c3,white=0xf2ebde, soot=0x181921;
    const irisPhase=(seed*1.88+1.63)%TAU;
    const dusk=[0x2f3440,0x383e4a,ink,smoke];
    const streak=[salt,buff,0x978e89,0x9299a1,0x747780];
    const frost=[cream,0xece6d9,0xbfbab4,white];
    const tone=(a,b,f)=>colour(a).lerp(colour(b),sat(f));
    function oval(x,y,z,w,h,d,c,bone,rings=6,sides=10) {
      return shell(rings,sides,(t,a)=>{
        const b=(t-.5)*PI*.9996;
        return V(x+w*cos(b)*sin(a),y+h*sin(b),z+d*cos(b)*cos(a));
      },typeof c==='function'?c:()=>colour(c),()=>bone);
    }

    // The undercoat is continuous from the pelvis through the high ruff.
    // The mask follows three colour bands: mantle, flanks and pale underside.
    const barrel=[
      [-52,.2,66,.2],[-49,8.8,65,12.7],[-42,13.3,64.7,16.8],
      [-33,14.1,64.6,17.2],[-19,11.5,66.1,15.6],[-8,12.2,65.1,16.4],
      [6,14.5,64,19.2],[20,16.2,64.4,21.4],[32,16,65.2,22.6],
      [42,13.8,68.6,20.7],[50,12.4,74.6,16.6],
      [58,11.7,79.8,13.9],[65,9.4,81.3,11.2],[71,1.1,82,2.1]
    ];
    const neckWeight=p=>smooth((p.z-31)/27);
    const bodyBind=p=>skin(body,neck,neckWeight(p));
    function saddle(p,a) {
      const ridge=.38+.12*sin(p.z*.13+.8)+.092*cos(.33*p.z+1.83*a);
      const bib=smooth((p.z-27)/18)*smooth((-cos(a)-.06)/.57);
      const ivory=smooth((-cos(a)-.3)/.52);
      let c=tone(buff,salt,.43+.26*cos(p.z*.09));
      c.lerp(colour(smoke),smooth((cos(a)+.26)*1.91));
      c.lerp(colour(ink),smooth((cos(a)-ridge)*2.32));
      c.lerp(colour(cream),max(bib,ivory)*.94);
      return c;
    }
    const torso=lathe(barrel,'z',32,24,(t,a,p)=>saddle(p,a).multiplyScalar(.72), (t,a,p)=>bodyBind(p),
      (p,a,t)=>{p.y+=.44*sin(5*a+t*13);p.x*=1+.019*sin(a*8+t*12)});
    for(let k=0;k<1270;k++) {
      const t=rng(.068,.942),a=TAU*fract(k*.61803399+rand()*.033);
      const {p,n}=torso(t,a);
      const fine=k>478;
      const neckFur=smooth((p.z-16)*.046), ridge=smooth((n.y-.38)*1.84);
      const beard=smooth((p.z-36)/13)*smooth((-n.y+.07)*1.44);
      const len=rng(6.4,11.1)*(1+.43*neckFur+.41*beard+.16*ridge);
      const down=V(.25*n.x,-.81+ridge*.71,-.77+beard*.48+.14*sin(p.z*.18));
      const c=saddle(p,a);
      const hue=cos(a)>.41?dusk:cos(a)<-.38?frost:streak;
      c.lerp(colour(choose(hue)),rng(.1,.48)).multiplyScalar(rng(.74,1.23));
      const hook=skin(body,mantle,ridge*smooth((p.z+19)/25)*smooth((59-p.z)/18));
      tuft(p,n,down,len,fine?rng(.54,1.62):rng(2.8,6.4),rng(1.25,2.67)+(fine? .43:.14),
          c,bodyBind(p),p.z<45&&ridge>.15?hook:bodyBind(p),rng(-1,1),fine);
    }
    // Pale chest plume, dark diagonal stripe on each shoulder.
    for(const side of [-1,1])for(let k=0;k<139;k++){
      const a=side*rng(.72,2.89),t=rng(.614,.823),{p,n}=torso(t,a);
      const light=cos(a)<-.07;
      const c=tint(choose(light?frost:(abs((p.z-37)*.15-n.y)<.64?dusk:streak)),rng(.67,1.09));
      tuft(p,n,V(.22*side,-.95,-.23+.19*sin(a*2)),rng(6,14.5),rng(1.05,3.92),rng(1.36,3.55),
        c,bodyBind(p),bodyBind(p),rng(-1.8,1.8),k>56);
    }

    // A hanging brush with a black tip. The six links unroll on take-off.
    const brushKeys=[
      [0,74.4,-47.6,5.3],[0,70,-56.6,6.7],[0,64.3,-64.4,7.5],[0,56.7,-71.1,7.3],
      [0,48.74,-77.2,6.45],[0,42.84,-83.44,5.7],[0,38.2,-90.67,3.3],[0,36.33,-95.51,.11]
    ];
    for(let i=0;i<7;i++){
      const [x,y,z]=brushKeys[i];
      tail.push(joint('Brush',i?tail[i-1]:body,x,y,z));
    }
    const tailBind=t=>{
      const q=min(5.9999,max(0,t*7)),i=q|0;
      return skin(tail[i],tail[i+1],q-i);
    };
    const brush=tube(brushKeys,22,10,(t,a)=>tone(smoke,ink,max(smooth((t-.56)*3.63),.53+.43*sin(a))),t=>tailBind(t));
    for(let i=0;i<342;i++){
      const k=Math.floor(rng(1,21.6)),{p,r,radial,tangent}=brush[k],a=TAU*rand();
      const n=radial.clone().multiplyScalar(cos(a)).addScaledVector(tangent,sin(a));
      const direction=brush[k+1].p.clone().sub(brush[k-1].p).normalize().addScaledVector(n,.15);
      const paint=k>15||n.y>.35?dusk:n.y<-.35?frost:streak;
      tuft(p.clone().addScaledVector(n,r),n,direction,rng(6.2,12.7)*(1-.32*smooth((k-14)/6)),rng(.96,4.62),rng(.85,2.72),
        tint(choose(paint),rng(.62,.94)),tailBind(k/22),tailBind((k+2.5)/22),rng(-1.6,1.6),i>135);
    }

    // Three mobile segments per leg. The rear hock stays visibly higher
    // than the carpus, and the forepaws are broader than the hind paws.
    for(const front of [false,true]) for(const side of [-1,1]) {
      const x=side*(front?8.27:12.81),z=front?38:-39;
      const path=front?[[68,36],[43,25],[13,34],[5,38]]:[[69,-34],[45,-20],[23,-45],[5,-39]];
      const links=[],angles=[],lengths=[];
      const names=front?['Scapula','Elbow','Carpus','Paw']:['Hip','Stifle','Hock','Paw'];
      for(let i=0;i<4;i++){
        const [y,baseZ]=path[i];
        links.push(joint(names[i],i?links[i-1]:rig,x,y,baseZ));
        if(i<3){
          const dy=y-path[i+1][0],dz=path[i+1][1]-baseZ;
          lengths.push(hypot(dy,dz));angles.push(atan2(dz,dy));
        }
      }
      const [hip,knee,wrist,paw]=links;
      legs.push({x,z,front,side,path,links,angles,lengths});
      function legBind(y) {
        const turn=path[2][0];
        if(y>58)return skin(hip,body,smooth((y-58)/17));
        if(y<9)return skin(paw,wrist,smooth((y-4)/5));
        if(y<31)return skin(wrist,knee,smooth((y-turn+4)/10));
        return skin(knee,hip,smooth((y-path[1][0]+8)/16));
      }
      const sections=front?[
        [2.74,3.21,38.8,4.61],[5.61,4.35,37.23,4.95],[10.17,3.17,35.3,3.48],
        [13.2,3.11,34,3.43],[18,2.84,32.6,3.3],[27,3.34,30,3.74],
        [36,4.36,27.25,4.8],[43,5.31,26,6.1],[52,6.44,29.3,7.72],
        [62,7.74,33.7,9.41],[70,6.68,35.8,8.54],[77,3.25,36.1,3.5],[79,.38,35,.34]
      ]:[
        [2.71,3.22,-38.71,4.21],[5.62,4,-39.61,4.51],[14.83,2.7,-42.58,3.51],
        [22.8,3.13,-45,4.49],[26.8,3.37,-42.1,5.83],[33.8,4.19,-35.5,6.6],
        [40,5.43,-28.4,8],[45,6.37,-24,8.87],[52,7.63,-26.5,11.66],
        [62,8.02,-32.3,13.26],[69,7.32,-34,10.79],[75,4.74,-35,6.36],[78,.2,-36,.35]
      ];
      for(const line of sections)line.push(x*(front?1:1-.37*smooth((line[0]-25)/42)));
      const legPaint=(a,p)=>{
        const high=smooth((p.y-23)/31),shade=cos(a);
        const stripe=smooth((p.y-12)/9)*smooth((41-p.y)/10)*smooth((shade-.76)/.24);
        return tone(cream,buff,.21+.72*high).lerp(colour(smoke),stripe*.67)
          .lerp(colour(smoke),high*smooth((p.y-42)/24)*.86)
          .multiplyScalar(.73+.16*side*sin(a)+.063*shade);
      };
      const leg=lathe(sections,'y',24,12,(t,a,p)=>legPaint(a,p),(t,a,p)=>legBind(p.y));
      for(let i=0;i<133;i++){
        const a=side*rng(-.69,3.57),t=rng(.26,.932);
        const {p,n}=leg(t,a);
        const tall=smooth((p.y-26)/32);
        const c=legPaint(a,p).multiplyScalar(rng(.73,1.32));
        if(tall>.54&&rand()<.4)c.lerp(colour(choose(streak)),.47);
        const len=rng(2.83,5.27)+tall*rng(1.6,4.56);
        tuft(p,n,V(.1*side,-1,-.23+.14*cos(a)),len,rng(.8,2.65),rng(.66,1.27)+.82*tall,
          c,legBind(p.y),legBind(p.y-len),rng(-.79,.79),i>42);
      }
      // Winter guard hairs shorten into a pale cuff over the toes.
      for(let k=0;k<52;k++){
        const a=k*2.39996,{p,n}=leg(rng(.083,.357),a);
        const len=min(p.y-2.7,rng(2.73,5.5));
        tuft(p,n,V(.28*sin(a),-1,.29*cos(a)),len,rng(.44,1.32),rng(.31,.83),
             tint(choose(frost),.65+.14*side*sin(a)+.09*cos(a)),legBind(p.y),legBind(p.y-len),.24,true);
      }
      if(!front)for(let k=0;k<69;k++){
        const a=side*rng(.18,3),{p,n}=leg(rng(.58,.91),a);
        const c=legPaint(a,p).lerp(colour(choose(streak)),.57);
        tuft(p,n,V(.16*side,-1,-.19),rng(4.61,8.77),rng(.76,2.91),rng(.73,1.94),
            c,legBind(p.y),legBind(p.y-5),rng(-.54,.54),k>19);
      }
      const f=front?1:.92;
      const padTone=(t,a)=>tone(soot,cream,smooth((t-.16)/.64)).multiplyScalar(.74+.18*cos(a));
      oval(x,3.5,z,5.4*f,3.51,6.2*f,padTone,paw,7,12);
      for(let k=0;k<4;k++){
        const off=k-1.5,dx=off*2.69*f,tip=abs(off)<1;
        const py=tip?2.86:2.58,pz=z+(tip?4.88:3.29)*f;
        oval(x+dx,py,pz,1.73*f,py,3.48*f,(t,a)=>tone(0x3d3536,cream,smooth((t-.09)/.64))
          .multiplyScalar(.72+.19*cos(a)+.08*sin(t*PI)),paw,5,8);
        tube([[x+dx,2.11,pz+2.1,.62],[x+dx,1.96,pz+3.35,.53],
          [x+dx+.14*off,1.12,pz+4.05,.097]],3,5,()=>colour(0x322e33),()=>paw);
      }
    }

    // Zygomatic arch, forehead and converging dark markings above the eyes.
    const skull=[
      [51,.5,82,.5],[55,9.65,82.4,10.36],[61,12.39,83.1,12.81],
      [66,13.22,83.45,13.14],[70,12.97,83.7,12.5],[74,11.11,83.78,10.9],
      [77,8.83,83.75,8.86],[79,6.92,83.1,6.37],[81,5.39,82.5,4.23],[83,1,82.1,1]
    ];
    function mask(a,p) {
      const low=smooth((84.2-p.y+.64*sin(p.z*.74))/3.79);
      const high=smooth((p.y-84.7)/9.61);
      const stripe=smooth((5.61-abs(p.x)+.58*sin(p.y*.66))/4.8);
      const faceShade=skinStripe(p);
      const wing=smooth((2.05-abs(p.y-83.6-.23*(abs(p.x)-7)))/1.53)*smooth((p.z-69)/6);
      const spot=smooth((2.43-abs(p.y-88.51))/2.05)*smooth((3.1-abs(abs(p.x)-7.35))/2);
      return tone(smoke,salt,.43+.25*cos(a)).lerp(colour(ink),max(high*.63,stripe*.77))
        .lerp(colour(cream),max(low,wing*.78,spot*.67)).lerp(colour(ink),faceShade);
    }
    function skinStripe(p){
      return smooth((2.42-abs(p.y-84.63-.42*(abs(p.x)-7)))/1.95)*smooth((p.z-67)/8);
    }
    const cheek=lathe(skull,'z',26,24,(t,a,p)=>mask(a,p).multiplyScalar(.84),()=>head);
    for(let k=0;k<530;k++){
      const t=rng(.17,.826),a=TAU*rand();
      const {p,n}=cheek(t,a);
      if(p.z>74.4&&p.y>83.5&&p.y<89.1&&abs(p.x)>3.9)continue;
      const flared=smooth((abs(p.x)-7)/5)*smooth((88.3-p.y)/4);
      const len=rng(2.85,5.6)+4.1*flared;
      const down=V(.7*n.x,-.47+.57*n.y,-1+.55*flared);
      const c=mask(a,p).multiplyScalar(rng(.69,1.34));
      const fine=k>203;
      tuft(p,n,down,len,fine?rng(.46,1.12):rng(1.36,3.42),rng(.63,1.31)+.77*flared,c,head,head,rng(-.75,.75),fine);
    }
    for(const side of [-1,1]){
      for(let i=0;i<88;i++){
        const a=rng(1.71,2.31)*side,{p,n}=cheek(rng(.43,.729),a);
        const c=tint(choose(frost),rng(.78,1.09));
        tuft(p,n,V(side*.82,rng(-.63,-.05),-.85),rng(3.4,7.95),rng(.53,2.28),rng(.78,1.56),
          c,head,head,rng(-.63,.63),i>32);
      }
    }

    // A rounded coronal ear shell, recessed auricle and satin guard hairs.
    for(const side of [-1,1]){
      const ear=joint('Pinna',head,side*8.94,91.5,63.9);
      ears.push({side,ear});
      const earP=(t,a)=>{
        const w=(1-t)*5.23+sin(PI*t)*1.32+.18;
        const x=side*(9.17+2.33*t+w*sin(a)),y=90.13+16.2*t+.87*sin(a)*(1-t);
        const front=cos(a);
        const curl=front>0?1.77-1.82*smooth((front-.4)/.57)*sin(t*PI):2.58;
        return V(x,y,64.6-1.8*t-2.44*side*(x-side*9.18)/5.1+curl*front*(1-.71*t));
      };
      const pinna=shell(11,14,earP,(t,a)=>{
        const inside=smooth((cos(a)-.38)/.54);
        return tone(0x4d4d56,0x2d2530,inside).lerp(colour(0x987264),inside*.52*smooth((t-.13)*1.9))
          .lerp(colour(ink),smooth((t-.73)*3));
      },()=>ear,side<0);
      for(let k=0;k<102;k++){
        const t=rng(.07,.97),a=rng(-PI,PI),{p,n}=pinna(t,a);
        const inner=cos(a)>.68;
        const dir=inner?V(-side*sin(a)*.86,.92,.22):V(side*.35,.91,-.21);
        const c=inner?choose(t>.53?dusk:streak):choose(t>.5||sin(a)>.43?dusk:streak);
        tuft(p,n,dir,rng(1.2,3.55)*(1.3-t*.74),rng(.48,1.47),rng(.23,.71),
          tint(c,inner? .89:.76),ear,ear,.12,k>38);
      }
      for(let i=0;i<34;i++){
        const a=rng(-1,1),{p,n}=pinna(rng(.064,.224),a);
        tuft(p,n,V(-side*.1,.87,.63),rng(2.92,5.74),rng(.58,1.47),rng(.34,.76),
          tint(choose(i%4?streak:frost),.57),ear,ear,.06,true);
      }
      const rim=[];
      for(let k=0;k<15;k++){
        const t=k<8? .02+.137*k:1-.135*(k-7);
        rim.push([...earP(t,k<8?-1.13:1.13).toArray(),.37+.19*(1-t)]);
      }
      tube(rim,18,5,(t)=>tone(ink,smoke,smooth((.32-t)*4)),()=>ear);
    }

    // A separate soft upper lip lifts off a fixed tooth row. The mandible,
    // lower teeth and tongue follow a single hinge behind the masseter.
    const muzzleShape=[
      [74,6.9,81.31,6.23],[77,7.38,81.67,6.67],[80,6.64,81.84,5.81],
      [84,6.13,81.41,5.17],[88,5.43,81.03,4.97],[91.9,5.08,81.21,4.52],
      [94.2,3.89,81.26,3.06],[95.2,1.31,80.91,1.64],[95.6,.19,80.93,.32]
    ];
    const liftBind=p=>skin(head,lip,smooth((p.z-76)/6)*smooth((82.2-p.y)/4.83));
    const snout=lathe(muzzleShape,'z',23,18,(t,a,p)=>{
      const veil=smooth((cos(a)-.16)/.74);
      const spot=sin(14*a-4*t)+.71*cos(22*t+11*a);
      return tone(cream,buff,veil).lerp(colour(smoke),veil*(.61+spot*.103))
        .lerp(colour(0x27232b),smooth((78.87-p.y)/2.41));
    },(t,a,p)=>liftBind(p));
    lathe([[70,.8,76.6,.27],[75,6.8,75.44,3.11],[81,5.8,75.24,3.09],
      [86,4.78,75.47,2.79],[91.2,4.22,75.85,2.48],[93.45,3.11,76.31,1.78],[93.85,.003,76.29,.003]],
      'z',14,13,(t,a,p)=>tone(buff,cream,.63).lerp(colour(0x25212a),smooth((p.y-75.38)/1.35)),()=>jaw);
    for(const side of [-1,1]){
      const line=[
        [side*7.06,76.33,75,.26],[side*6.95,76.18,78,.49],[side*6.37,76.45,81,.52],
        [side*5.91,76.13,84,.47],[side*5.31,75.87,87,.44],[side*4.93,76.54,90,.47],
        [side*3.67,76.84,93.54,.44],[0,76.87,94.92,.44]
      ];
      // Bridge the free edge into the muzzle. The dark lower seam overlaps
      // the incisors in the relaxed pose and draws up into a snarl.
      for(let j=0;j<=20;j++){
        const t=j/20,[x,y,z]=profile(line,t),turn=smooth((t-.72)*3.6);
        const n=V(side*(1-turn),0,.12+.88*turn).normalize();
        for(let k=0;k<=4;k++){
          const u=k*.25;
          const q=V(x,y+u*(5.71-.65*turn),z).addScaledVector(n,.22*sin(u*PI)-.83*u**4);
          const c=tone(0x241c22,cream,smooth((u-.03)*2.82)).multiplyScalar(.72+.23*u);
          const id=point(q,n.clone().addScaledVector(V(0,1,0),-.64*(1-u)).normalize(),c,
            skin(head,lip,smooth(t*2.74)*(1-smooth((u-.19)*1.28))));
          if(j&&k)quad(id-6,id-5,id,id-1,side<0);
        }
      }
      tube(line,18,6,(t,a)=>tone(0x1f1d27,0x493743,.22+.15*cos(a)),t=>skin(head,lip,smooth(t*2.43)));
      tube([[side*6.08,76.5,74,.41],[side*5.81,76.52,80,.72],[side*4.92,76.72,84,.62],
        [side*4.15,76.83,89,.52],[side*3.08,77.05,92.24,.44],[0,77.28,93.15,.56]],
        14,6,()=>colour(0x281f29),()=>jaw);
      for(let i=0;i<43;i++){
        const t=rng(.26,.687),a=side*rng(1.01,2.12),{p,n}=snout(t,a);
        const c=tint(choose(frost),rng(.73,1.08));
        tuft(p,n,V(.32*side,-.11,-1),rng(.93,1.94),rng(.18,.65),rng(.17,.48),
          c,liftBind(p),liftBind(p),.14,true);
      }
      for(let j=0;j<8;j++){
        const a=side*(1.57+.29*(j%2)),t=.384+j*.035;
        const {p,n}=snout(t,a);p.addScaledVector(n,.08);
        const bind=liftBind(p);
        oval(p.x,p.y,p.z,.153,.171,.195,0x51494a,bind,3,4);
        if(j%2===0){
          const [x,y,z]=p.toArray();
          tube([[x,y,z,.051],[x+side*2.7,y+.22*rand(),z-1.47,.032],
            [x+side*rng(4.76,7.41),y+rng(-1.11,.42),z-4.81,.009]],4,3,()=>colour(0x867b70),()=>bind,V(0,1,0));
        }
      }
    }
    // Dark palate and the purplish rose of the exposed gums.
    oval(0,77.87,82.7,5.36,1.31,10.68,0x381e28,head,6,14);
    oval(0,76.45,81.4,5.14,1.14,10.83,0x4c2433,jaw,6,12);
    oval(0,77.91,83.43,3.25,1.08,7.94,(t,a,p)=>tone(0x672f41,0xce7269,smooth((p.z-79)*.103)),jaw,7,12);
    tube([[0,78.88,82.3,.09],[0,78.75,88,.12],[0,78.2,90,.046]],5,4,()=>colour(0x7c3645),()=>jaw);
    for(const s of [-1,1]){
      const upper=(x,y,z,h,r)=>tube([[s*x,y,z,r*.93],[s*(x+.14),y-h*.34,z+.18,r],
        [s*(x+.09),y-h*.72,z-.09,r*.57],[s*(x-.08),y-h,z-.63,.08]],
        h>3?8:4,h>3?8:5,(t,a)=>tone(0xa79277,0xffefd1,smooth(t*2.6)),()=>head);
      const lower=(x,y,z,h,r)=>tube([[s*x,y,z,r],[s*(x+.14),y+h*.57,z-.09,r*.76],
        [s*x,y+h,z-.43,.07]],h>2.6?6:4,h>2.6?7:5,(t,a)=>tone(0xb99c7e,0xffefce,smooth(t*2.6)),()=>jaw);
      const gum=(t,a)=>tone(0x492632,0x8b4a50,.51+.35*cos(a));
      tube([[s*4.85,76.78,79.71,.51],[s*4.19,76.93,85.52,.47],
        [s*3.28,76.98,90.4,.51],[s*2.06,77.16,91.64,.45],[0,77.1,92.13,.39]],
        12,5,gum,()=>jaw,V(0,1,0));
      tube([[s*5.36,78.26,78.95,.58],[s*4.68,78.4,85.74,.54],
        [s*3.52,78.71,89.2,.83],[s*2.33,78.78,92.29,.67],[0,78.58,93.07,.62]],
        12,5,gum,()=>head,V(0,1,0));
      upper(3.28,78.96,89.41,4.47,.91);
      lower(3.18,76.93,90.74,3.52,.72);
      for(let i=0;i<4;i++){
        upper(4.86-.23*i,78.16,80.56+1.98*i,1.44+.43*cos(i*1.35),.7);
        lower(4.75-.26*i,76.69,81.49+1.96*i,1.51,.64);
      }
      for(let i=0;i<3;i++){
        upper(.47+.95*i,78.49,92.95-.143*i*i,1.56+.09*i,.54);
        lower(.49+.87*i,77.05,92.12-.132*i*i,1.47,.48);
      }
    }
    // Black rhinarium with sloping wings, a divided philtrum and rolled nostrils.
    lathe([[91,.7,83,.7],[92.35,3.48,83,2.12],[94.32,4.35,82.53,2.61],
      [96.09,3.81,82.13,2.33],[96.87,2.6,82.02,1.63],[97.3,.002,81.93,.002]],
      'z',11,16,(t,a,p)=>tone(0x100f18,0x424550,smooth((p.y-81.31)*.31)).multiplyScalar(rng(.79,1.08)),
      ()=>head,(p,a,t)=>{p.y-=.38*max(0,-cos(a));p.x*=1+.19*cos(a)});
    tube([[0,79.57,94.86,.074],[0,80.3,96.21,.15],[0,82.23,97.31,.11]],6,5,()=>colour(0x13121a),()=>head);
    for(const s of [-1,1]) {
      oval(s*2.37,82.42,96.58,1.16,.71,.52,0x090912,head,5,9);
      tube([[s*1.11,82.62,97,.15],[s*1.74,83.2,96.89,.22],[s*2.71,83.27,96.58,.3],
        [s*3.48,82.65,96.42,.17],[s*3.74,82.09,96.26,.04]],
        8,5,(t,a)=>tone(0x2e2e37,0x646473,.32+.29*cos(a)),()=>head);
    }

    // A beveled almond socket. The upper outline tips down towards the
    // bridge. The eye is glassy, with a pale sky fleck and a warm lower iris.
    const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.21,emissive:0x120703,side:T.DoubleSide});
    const glint=new T.MeshBasicMaterial({color:0xfff5da,toneMapped:false});
    const dot=new T.SphereGeometry(1,6,4);
    for(const s of [-1,1]){
      const {p:socket}=cheek(.772,s*1.13);
      const normal=V(s*.493,.058,.875).normalize(),right=V(normal.z,0,-normal.x).normalize();
      const up=normal.clone().cross(right);
      const anchor=socket.clone().addScaledVector(normal,.26);
      const eyePos=(x,y,z)=>anchor.clone().addScaledVector(right,x).addScaledVector(up,y+.192*s*x).addScaledVector(normal,z);
      const brow=joint('Brow',head,...eyePos(0,2,.51).toArray());
      const upper=joint('Upper eyelid',head,...eyePos(0,1,.52).toArray());
      const lower=joint('Lower eyelid',head,...eyePos(0,-1,.49).toArray());
      function lid(sign,k,w,c,b){
        const list=[];
        for(let i=-4;i<=4;i++){
          const u=i*.25;
          list.push([...eyePos(2.54*u,sign*k*(1-u*u)**.83,.45-.34*u*u).toArray(),w*(1.05-.52*u*u)]);
        }
        tube(list,12,5,()=>colour(c),()=>b,normal);
      }
      lid(1,.97,.48,0x221f24,upper);
      lid(-1,.91,.31,0x201d24,lower);
      lid(-1,1.63,.43,0x49434a,head);
      lid(1,1.69,.68,0x685c58,brow);
      for(let i=0;i<41;i++){
        const x=s*rng(-2.55,2.61),y=1.6+.72*rand()-.27*x*x*.32;
        const p=eyePos(x,y,.87-.088*x*x);
        const c=choose(y>1.93?streak:dusk);
        tuft(p,normal,right.clone().multiplyScalar(s).addScaledVector(up,.31-.22*s*x),rng(1.45,3.08),
             rng(.54,1.18),rng(.31,.8),tint(c,.72),brow,brow,.21,i>13);
      }
      const eye=new T.Group();
      eye.name='Amber iris';eye.position.copy(anchor).sub(rests[head.userData.id]);
      eye.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,normal));
      head.add(eye);
      eyes.push({eye,brow,upper,lower,s});
      const verts=[],shades=[],tris=[];
      const radii=[0,.59,.68,.72,.93,1.13,1.24,1.41,2.14,2.47];
      const stops=[0x090910,0x090910,0x1f1616,0x884d1b,0xd7963b,0xe3af52,0x935a29,0x382822,0x231d21,0x161418];
      const count=20;
      for(let i=0;i<radii.length;i++)for(let j=0;j<count;j++){
        const a=TAU*j/count,r=radii[i],x=r*cos(a)-s*.26*(1-r*.4);
        const y=(r<1.4?r*sin(a):sin(a)*(1.27-.21*cos(a)**2))+.19*s*x;
        const z=.16+.72*Math.sqrt(max(0,1-r*r/6.2));
        verts.push(x,y,z);
        const c=colour(stops[i]);
        if(i>=3&&i<=6)c.multiplyScalar((.89-.31*sin(a))*(1+.16*sin(13*a)));
        if(i<3)c.lerp(colour(0x6e8faf),sat(y*.41));
        shades.push(c.r,c.g,c.b);
        const k=i*count+j,l=i*count+(j+1)%count;
        if(i)tris.push(k-count,k,l,k-count,l,l-count);
      }
      const iris=new T.BufferGeometry();
      iris.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      iris.setAttribute('color',new T.Float32BufferAttribute(shades,3));
      iris.setIndex(tris);iris.computeVertexNormals();
      eye.add(new T.Mesh(iris,glass));
      for(const [x,y,r] of [[-.42,.35,.173],[.31,-.29,.062]]){
        const gleam=new T.Mesh(dot,glint);
        gleam.position.set(x-s*.2,y,.894);gleam.scale.set(r,r,.073);
        eye.add(gleam);
      }
    }

    // The pale blaze breaks into fine hairs immediately below the dark
    // eye stripe, with a short salt-and-pepper transition onto the bridge.
    for(const side of [-1,1]){
      for(let i=0;i<61;i++){
        const t=rng(.536,.772),a=side*rng(1.41,1.91),{p,n}=cheek(t,a);
        const dark=p.y>84.4&&p.z>73;
        const paint=tone(choose(dark?dusk:frost),dark?smoke:salt,.56);
        tuft(p,n,V(.88*side,-.13-.31*rand(),-.81),rng(1.97,4.41),rng(.32,.96),
          rng(.37,1.11),tint(paint,rng(.64,.98)),head,head,rng(-.24,.24),true);
      }
      for(let i=0;i<64;i++){
        const t=rng(.205,.596),a=side*rng(.55,1.37),{p,n}=snout(t,a);
        const dark=smooth((cos(a)-.46)*1.93)*smooth((89-p.z)*.17);
        const shade=tone(cream,smoke,.23+dark*.61);
        tuft(p,n,V(.28*side,-.06,-1),rng(.76,2.14),rng(.23,.71),
          rng(.11,.37),tint(shade,rng(.74,.96)),head,head,rng(-.15,.15),true);
      }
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
    wool.onBeforeCompile=guardLight;
    wool.customProgramCacheKey=()=> 'iceEchoesWolfFibre';
    const figure=new T.SkinnedMesh(geometry,wool);
    figure.castShadow=true;
    figure.receiveShadow=true;
    figure.name='Winter coat';
    figure.add(rig);
    figure.bind(new T.Skeleton(bones));
    figure.boundingSphere=new T.Sphere(V(0,58,0),156);
    frame.add(figure);
    frame.scale.setScalar(unit);

    const stride=(run=0)=>1.17+1.35*sat(run);
    const stance=(run=0)=>.59-.28*sat(run);
    const offset=(front,side,run)=>(side>0? .5:0)+(front? .215+.285*run*run:0);

    function update({time=0,phase=0,move=0,run=0,look=0,warm=0,floorY=null,threat=0,leap=0,fear=0,brace=0}={}){
      const t=time+irisPhase,breath=sin(t*3.1+.14*sin(t*2.62));
      const danger=smooth(threat),alarm=smooth(fear),air=smooth(leap);
      const travel=move*(1-air),speed=run*travel;
      const Y=unit*root.scale.y,X=unit*root.scale.x,Z=unit*root.scale.z;
      const yaw=root.rotation.y,yc=cos(yaw),ys=sin(yaw);
      const baseline=floorY?floorY(root.position.x,root.position.z):root.position.y;
      function sample(x,z) {
        if(!floorY)return 0;
        const terrain=floorY(root.position.x+yc*x*X+ys*z*Z,root.position.z+yc*z*Z-ys*x*X);
        return Number.isFinite(terrain)?(terrain-mix(root.position.y,baseline,air>0?1:0))/Y:0;
      }
      const f=sample(0,36),h=sample(0,-36),l=sample(-12,0),r=sample(12,0);
      const incline=max(-.64,min(.64,(f-h)/72)),bank=max(-.51,min(.51,(r-l)/24));
      const mean=(f+h+l+r)*.25;
      const centre=mean+21*(incline*incline+bank*bank);
      const prowl=danger*(1-.48*move);
      const roll=travel*(1.09+.82*run)*sin(phase-.41);
      // Walk over a nearly straight limb, then load the diagonal pair like a
      // spring at a trot. The trunk is lowest at mid-support in a fast run.
      const duty=stance(run),step=stride(run)*100;
      const support=phase*2-TAU*duty;
      const hindLoad=cos(support),foreLoad=cos(support-2*TAU*offset(true,-1,run));
      const pair=(hindLoad+foreLoad)*.5;
      const bounce=1.03*sin(phase*2+1.07)*(1-run)+pair*(.72-4.21*run);
      const load=smooth(brace)*(1.-air)*(1.-.35*speed);
      const bob=.39*breath+travel*bounce-4.93*prowl-2.2*alarm-2.72*load;
      const pitch=.015*sin(t*2.63)+travel*(.018*(hindLoad-foreLoad)+.023*run*sin(support))+
        .077*prowl+.073*load+(.011+.043*sin(5*t))*air;
      body.position.set(roll,65+centre*(1-air)+bob,1.74*prowl+3.41*load);
      body.rotation.set(-Math.atan(incline)*(1-air)+pitch,.024*travel*sin(phase),Math.atan(bank)*(1-air)-.011*roll);
      mantle.position.y=21+.22*breath+1.66*danger-1.42*load+.79*alarm+.45*travel*sin(phase*2-.63);
      mantle.position.z=27-.82*speed-.69*danger;
      neck.rotation.x=.031*breath+.361*prowl+.069*load+.129*travel+.26*speed+.11*alarm+.204*air;
      const glance=max(-.81,min(.81,look))+.072*sin(1.67*t)+.048*sin(.91*t);
      neck.rotation.y=.32*glance+.037*travel*sin(phase-.18);
      head.rotation.x=-.88*neck.rotation.x-.62*pitch+.043*sin(t*1.82)
          +.037*travel*sin(2*phase+.47)-.041*danger-.064*air-.042*alarm+.4*Math.atan(incline)*(1-air);
      head.rotation.y=.69*glance;
      head.rotation.z=.045*sin(.96*t)+.11*glance+.028*travel*sin(phase-.39);
      const tension=sat(.89*danger+.86*air+.39*speed+.22*alarm);
      const gape=sat(.61*danger+.74*air+.24*speed+.07*max(0,breath));
      jaw.position.y=-6+.29*(1-tension);
      jaw.rotation.x=-.016+.523*gape+.019*sin(t*11.31)*tension;
      lip.position.y=-6+1.27*tension;
      lip.rotation.x=-.179*tension;
      const flick=Math.pow(max(0,cos(t*2.06)),17);
      for(const {ear,side} of ears){
        const flatten=.49*danger+.73*alarm+.24*speed+.31*air;
        ear.rotation.x=-flatten-.084*sin(t*2.48+side)-.123*travel*sin(phase*2-.9)+.15*flick;
        ear.rotation.z=side*(-.53*flatten+.09*sin(t*1.4+side*2));
        ear.rotation.y=side*(.047+.13*sin(t*1.8+side*.63)-.39*flatten+.24*flick);
      }
      const blink=Math.pow(max(0,cos(t*1.59+.18*sin(t*.82))),197);
      for(const {eye,brow,upper,lower,s} of eyes){
        const close=.92*blink;
        eye.scale.y=(1-close)*(.82-.09*danger);
        for(const [part,dy] of [[upper,-.92*close-.112*danger],[lower,.76*close],[brow,-.45*danger-.13*close]]){
          part.position.y=rests[part.userData.id].y-84+dy;
        }
        brow.rotation.z=s*(.171*danger+.066*alarm);
      }
      for(let i=0;i<tail.length;i++){
        const tip=i/(tail.length-1);
        const raise=(.115*danger+.154*travel+.117*speed)*(1-.94*alarm)+.256*air;
        tail[i].rotation.x=i===0?raise-.328*alarm+.061*sin(t*2.26):
          .032*sin(t*3.1-tip*2.36)+.029*speed-(.184+.34*tip*tip)*alarm+.033*travel*sin(phase*2-tip*2.71);
        tail[i].rotation.y=(i===0? .12:.052)*(sin(2.32*t-1.96*tip)+travel*sin(phase-tip*1.81))*(1-.94*alarm);
        tail[i].rotation.z=(i===0? .13:.027)*sin(t*2.01+tip*.76)*(1-.89*alarm);
      }

      // During stance the foot counter-travels exactly the root distance.
      // Flight shortens the stance and transfers weight to diagonally
      // opposed paws. Rear paws pass just outside the front tracks.
      for(const leg of legs) {
        const {front,side,links,angles,path,lengths}=leg;
        const [hip,knee,wrist,paw]=links,[L1,L2,L3]=lengths;
        const cycle=fract(phase/TAU-offset(front,side,run));
        const u=sat((cycle-duty)/(1-duty)),arc=max(0,sin(PI*u));
        const swing=travel*arc**1.66;
        const forward=travel*(step*(duty*.5-cycle+smooth(u))+(front?9:-9)*arc*arc);
        const leapReach=front?48+5*side:-40+7*side;
        const footZ=leg.z+forward+air*leapReach;
        const footX=leg.x+side*((front?-3.21:9.47)*swing+1.33*prowl+(front?0:1.25*travel));
        const ground=sample(footX,footZ)*(1-air);
        const across=(sample(footX+4,footZ)-sample(footX-4,footZ))/8;
        const slope=(sample(footX,footZ+5)-sample(footX,footZ-5))/10;
        const rollFoot=Math.atan(max(-.69,min(.69,across)))*(1-air);
        const toe=-Math.atan(max(-.76,min(.76,slope)))*(1-air)
                   +swing*(.28*sin(TAU*u)+(front? .57:.38))+air*(front? .31:1.54);
        const lift=(11.18+7.8*run)*swing+air*(front?17-4*side:17+5*side);
        const ankleX=footX-5*sin(rollFoot),ankleY=ground+lift+5*cos(rollFoot)*cos(toe);
        const ankleZ=footZ+5*cos(rollFoot)*sin(toe);
        const reach=(front? .31:.208)*forward+air*(front?7.6:-4.51);
        const pivotX=leg.x+roll*.62,pivotZ=path[0][1]+reach+1.34*prowl;
        const drop=.71*min(0,forward*incline)-.00166*forward*forward;
        const pivotY=path[0][0]+bob-pitch*path[0][1]+drop+
          (mean+path[0][1]*incline+leg.x*bank)*(1-air);
        // The rear metatarsus sweeps forwards as the stifle folds. This
        // preserves clearance from the abdomen during the recovery arc.
        const distal=angles[2]+(front? .014:.0169)*forward+
          swing*(front?-.86:.57)+air*(front? .74:-1.19);
        const dz=ankleZ-L3*sin(distal)-pivotZ,dy=pivotY-ankleY-L3*cos(distal);
        const D=max(.01,hypot(dy,dz)),natural=L1+L2;
        const q=D/natural;
        // A differentiable cap guards the elbow against snapping straight.
        const soft=.5*(q+.991-sqrt((q-.991)**2+.0034));
        const ratio=q/max(.38,soft),s1=L1*ratio,s2=L2*ratio;
        const bend=acos(max(-1,min(1,(D*D+s1*s1-s2*s2)/(2*s1*D))));
        const upper=atan2(dz,dy)+(front?-1:1)*bend;
        const lower=atan2(dz-s1*sin(upper),dy-s1*cos(upper));
        hip.position.set(pivotX,pivotY,pivotZ);
        hip.rotation.x=angles[0]-upper;
        const lateral=ankleX-pivotX;
        const kneeShift=front?lateral*.34:lateral*.13-1.42*side*swing;
        knee.position.set(kneeShift,(path[1][0]-path[0][0])*ratio,(path[1][1]-path[0][1])*ratio);
        knee.rotation.x=angles[1]-lower-hip.rotation.x;
        wrist.position.set(lateral*.8-kneeShift,(path[2][0]-path[1][0])*ratio,(path[2][1]-path[1][1])*ratio);
        wrist.rotation.x=angles[2]-distal-hip.rotation.x-knee.rotation.x;
        paw.position.x=lateral*.2;
        paw.rotation.x=toe-hip.rotation.x-knee.rotation.x-wrist.rotation.x;
        paw.rotation.z=rollFoot;
      }
      wool.emissive.setRGB(.026*warm,.007*warm,.0017*warm);
    }
    update();
    const pads=legs.map(({links,front,side})=>({joint:links[links.length-1],delay:run=>offset(front,side,run),below:5}));
    return {root,head,update,pads,stride,stance,offset};
  };
})();
