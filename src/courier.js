/* Ice Echoes | Corvus corax
 * The courier is built on demand. The chest is the origin, +Z is forward,
 * +X is the bird's left. Artist coordinates are centimetres in bind space.
 */
(() => {
  'use strict';
  const {PI,cos,sin,abs,sqrt,min,max,floor,hypot}=Math,TAU=PI*2;
  const clamp=(x,a=0,b=1)=>max(a,min(x,b)),mix=(a,b,t)=>a+(b-a)*t;
  function smooth(a,b,x){x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
  function spline(points,t){
    const n=points.length-1,u=clamp(t)*n,i=min(n-1,floor(u)),h=u-i;
    const a=points[max(0,i-1)],b=points[i],c=points[i+1],d=points[min(n,i+2)];
    return b.map((v,k)=>v+.5*h*(c[k]-a[k]+h*(2*a[k]-5*v+4*c[k]-d[k]+h*(3*(v-c[k])+d[k]-a[k]))));
  }

  // Fine barbs, coarse streaks, broken pigmentation. The sampler integrates
  // small striations into the albedo automatically as the camera pulls away.
  function pigment(T){
    const n=256,rgba=new Uint8Array(n*n*4);
    let seed=9784255;
    const field=Float32Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5);
    const tap=(x,y)=>field[(x&255)+((y&255)<<8)];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const k=(y*n+x)*4;
      let fine=0,broad=0;
      for(let j=-7;j<=7;j++){
        const f=1-abs(j)/8;
        fine+=f*tap(x+j*2,y);
        broad+=f*(tap(x+j*5,y)+tap(x+j*5,y-1)+tap(x+j*5,y+1));
      }
      rgba[k]=255*clamp(.5+.36*fine);
      rgba[k+1]=255*clamp(.5+.19*broad);
      rgba[k+2]=255*(.5+tap(x,y));rgba[k+3]=255;
    }
    const map=new T.DataTexture(rgba,n,n);
    map.generateMipmaps=true;map.needsUpdate=true;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
    return map;
  }

  // One material covers all the overlapping vanes. A local shaft direction
  // follows the skin, so the blue-violet reflections roll over each feather
  // as its pitch changes. The beak, cornea, talons and wool keep their own finish.
  function finish(T){
    const map=pigment(T);
    const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.73,vertexColors:true});
    mat.name='Obsidian plumage';
    mat.customProgramCacheKey=()=> 'iceCourierPlumage';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.ravenGrain={value:map};
      const varying='varying vec4 plumage; varying vec3 stem; varying vec3 ravenP;\n';
      shader.vertexShader='attribute vec4 vane; attribute vec3 shaft;\n'+varying+
        shader.vertexShader.replace('#include <skinnormal_vertex>',`
          #include <skinnormal_vertex>
          plumage=vane;
          ravenP=position;
          #ifdef USE_SKINNING
            stem=normalMatrix*mat3(skinMatrix)*shaft;
          #else
            stem=normalMatrix*shaft;
          #endif
        `);
      shader.fragmentShader='uniform sampler2D ravenGrain;\n'+varying+
        shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          // At the edge of a very thin triangle an MSAA sample can be
          // outside the interpolated centre. Bound both colour and UVs.
          diffuseColor.rgb=clamp(diffuseColor.rgb,vec3(0.),vec3(1.6));
          float tag=clamp(floor(plumage.w+.5),0.,8.);
          float x=clamp(plumage.x,-1.,1.),u=abs(x),y=clamp(plumage.y,0.,1.);
          float id=clamp(plumage.z,0.,1.);
          float a=y+id*1.71;
          float barb=a-(.124-.057*y)*u-.014*u*u+.007*sin(a*11.+u*2.);
          vec2 sweep=vec2(x*.162+.024*sin(11.*y),barb*(tag>2.5?1.59:.79));
          vec2 comb=vec2(ravenP.z*.062,ravenP.y*.11+ravenP.x*.14+.013*ravenP.z);
          vec3 grain=texture2D(ravenGrain,tag<.5||tag>3.5?comb:sweep).rgb-.5;
          vec3 cloud=texture2D(ravenGrain,sweep*vec2(.53,.21)+id).rgb-.5;
          float line=1.-smoothstep(.0,.031+fwidth(x)*.58,u);
          float fibre=1.+dot(grain,vec3(.56,.25,.14))+dot(cloud,vec3(.24,.25,.056));
          if(tag<3.5){
            diffuseColor.rgb*=mix(1.,fibre,tag<.5?.48:.96);
            if(tag>2.5)diffuseColor.rgb+=vec3(.016,.018,.025)*line*(1.-y*.87);
          }else if(tag<4.5){
            diffuseColor.rgb*=1.+.08*grain.r+.117*grain.b;
            if(ravenP.z<0.){
              float q=ravenP.z*(ravenP.z< -16.?21.1:14.8)+sin(ravenP.x*3.14)+ravenP.y*3.3;
              float scute=cos(q)-.53*sin(q*2.);
              diffuseColor.rgb*=1.+.205*scute*(1.-smoothstep(.34,1.6,fwidth(q)));
            }
          }else if(tag>7.5){
            float stitch=abs(u*.047+abs(y-.758)-.0325);
            float eps=max(.0001,fwidth(y));
            float trim=min(stitch,abs(abs(y-.758)-.049));
            float thread=1.-smoothstep(.002,.005+eps*.48,trim);
            thread=max(thread,.31*(1.-smoothstep(.012,.064,abs(u-.8))));
            vec3 dye=mix(diffuseColor.rgb,vec3(.91,.238,.038),thread*.83);
            diffuseColor.rgb=dye*(1.+.15*grain.r+.13*grain.b);
          }
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          if(tag<3.5)roughnessFactor=.63+.07*id+.09*grain.r;
          else if(tag<4.5)roughnessFactor=.48+.14*grain.r;
          else if(tag<5.5)roughnessFactor=.19;
          else if(tag>7.5)roughnessFactor=.95;
        `).replace('#include <opaque_fragment>',`
          if(tag<3.5){
            vec3 V=geometryViewDir;
            vec3 tangent=stem-normal*dot(stem,normal);
            tangent*=inversesqrt(max(.000001,dot(tangent,tangent)));
            vec3 side=cross(tangent,normal);
            float facing=clamp(abs(dot(normal,V)),0.,1.);
            float edge=pow(1.-facing,2.3);
            float axis=dot(tangent,V);
            float tilt=dot(side,V);
            float hue=.5+.5*sin(4.38*facing+1.12*axis+1.71*tilt+1.47*id+.59*x+.47*grain.g);
            vec3 oil=mix(vec3(.094,.058,.161),vec3(.022,.115,.209),hue);
            float gloss=pow(clamp(1.-abs(.65*axis+.42*tilt-.11+.14*x),.0,1.),3.);
            float value=clamp(dot(diffuseColor.rgb,vec3(9.,12.,6.)),.058,1.);
            float sheen=(.046+.26*gloss+.18*edge)*sqrt(value)*(.8+.34*id);
            if(tag<.5)sheen*=.46;
            vec3 reflectance=oil*sheen*clamp(fibre,.55,1.42);
            vec3 enamel=vec3(.05,.12,.23)*(.017+.28*edge);
            #if NUM_DIR_LIGHTS > 0
              vec3 sun=directionalLights[0].direction;
              vec3 key=directionalLights[0].color;
              float reach=smoothstep(-.28,.85,dot(normal,sun));
              float away=clamp(-dot(sun,V),0.,1.);
              float stripe=pow(clamp(1.-abs(dot(tangent,V+sun)),0.,1.),5.);
              float stripe2=pow(clamp(1.-abs(dot(side,V+sun)+x*.11),0.,1.),3.);
              float light=clamp(dot(key,vec3(.11,.25,.21)),.12,1.);
              reflectance*=mix(.45,1.26,light)*(.60+.47*reach+.42*away);
              reflectance+=mix(oil,vec3(.29,.33,.4),.24)*key*stripe*stripe2*reach*.23;
              enamel*=.38+.62*light;
              enamel+=key*(.014+.056*away)*edge*(.31+.69*reach);
            #endif
            outgoingLight=.84*totalDiffuse+.57*totalSpecular+reflectance+enamel;
          }else if(tag<4.5){
            float rim=1.-clamp(abs(dot(normal,geometryViewDir)),0.,1.);
            outgoingLight+=vec3(.074,.106,.149)*rim*rim;
          }else if(tag<5.5){
            outgoingLight+=diffuseColor.rgb*.46;
          }else if(tag<6.5){
            outgoingLight+=diffuseColor.rgb*.88;
          }else if(tag<7.5){
            outgoingLight=diffuseColor.rgb*.42;
          }else{
            outgoingLight+=diffuseColor.rgb*.22;
          }
          #include <opaque_fragment>
        `);
    };
    mat.addEventListener('dispose',()=>map.dispose());
    return mat;
  }

  window.Ice.createCourier=function createCourier(){
    const T=window.Ice.T;
    const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const color=c=>new T.Color(c),shade=(c,v)=>color(c).multiplyScalar(v);
    const colorMix=(a,b,t)=>color(a).lerp(color(b),clamp(t));
    let seed=928631;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const range=(a,b)=>mix(a,b,rand());
    const sides=[-1,1],up=vec(0,1,0),across=vec(1,0,0),aft=vec(0,0,-1);
    const root=new T.Group();root.name='Raven courier';
    const bones=[],rest=[],wings=[],tail=[],eyes=[],feet=[],ties=[];
    function joint(name,parent,x,y,z){
      const p=vec(x,y,z),b=new T.Bone();
      b.name=name;b.userData.index=bones.length;b.position.copy(p);
      if(parent){b.position.sub(rest[parent.userData.index]);parent.add(b)}
      rest.push(p);bones.push(b);
      return b;
    }
    function blend(a,b,t){return [a.userData.index,b.userData.index,clamp(t)]}
    const body=joint('Keel',null,0,0,0);
    const neck=joint('Neck',body,0,2.2,10.5);
    const head=joint('Crown',neck,0,4.5,17.2);
    const bill=joint('Mandible',head,0,3.6,20.7);
    const throat=joint('Hackles',neck,0,-1,12);
    const tailRoot=joint('Rudder',body,0,-.1,-12.9);
    const pos=[],norm=[],rgb=[],jointIds=[],weights=[],vane=[],shaft=[],idx=[];
    function vertex(p,n,c,b,kind=0,u=0,t=0,h=0,axis=aft){
      const i=pos.length/3;
      pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
      rgb.push(c.r,c.g,c.b);vane.push(u,t,h,kind);
      shaft.push(axis.x,axis.y,axis.z);
      if(b.isBone){
        jointIds.push(b.userData.index,0,0,0);weights.push(1,0,0,0);
      }else{
        jointIds.push(b[0],b[1],0,0);weights.push(1-b[2],b[2],0,0);
      }
      return i;
    }
    function quad(a,b,c,d,reverse=false){
      if(reverse)idx.push(a,c,b,a,d,c);
      else idx.push(a,b,c,a,c,d);
    }

    // Loft a closed cross-section along an editable spine. Small open poles
    // keep the tangent well-defined in the half-float multisample pass.
    function shell(rows,cols,shape,paint,attach,tag=0,reverse=false){
      const first=pos.length/3;
      function sample(t,a){
        const p=shape(t,a);
        const arc=shape(t,a+.004).sub(shape(t,a-.004));
        const axis=shape(clamp(t+.001),a).sub(shape(clamp(t-.001),a)).normalize();
        const n=arc.cross(axis).normalize();if(reverse)n.negate();
        return {p,n,axis};
      }
      for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
        const t=j/rows,a=TAU*i/cols,{p,n,axis}=sample(t,a);
        vertex(p,n,paint(t,a,p,n),attach.isBone?attach:attach(t,a,p),tag,0,t,.37,axis);
        if(j){
          const l=first+(j-1)*cols+i,r=first+(j-1)*cols+(i+1)%cols;
          quad(l,r,r+cols,l+cols,reverse);
        }
      }
      return sample;
    }
    function section(keys,rows,cols,paint,attach,tag=0,shape){
      return shell(rows,cols,(t,a)=>{
        const [z,x,y,top,bottom=top]=spline(keys,t);
        const p=vec(x*sin(a),y+cos(a)*(cos(a)>0?top:bottom),z);
        if(shape)shape(p,a,t);
        return p;
      },paint,attach,tag,true);
    }
    function oval(p,w,h,d,c,b,tag=0,rows=6,cols=10){
      return shell(rows,cols,(t,a)=>{
        const q=(t-.5)*PI*.994;
        return vec(p.x+w*sin(a)*cos(q),p.y+h*sin(q),p.z+d*cos(a)*cos(q));
      },typeof c==='function'?c:()=>color(c),b,tag);
    }
    function tube(keys,steps,cols,paint,b,tag=0,radial=across){
      const first=pos.length/3;
      const point=t=>{const [x,y,z]=spline(keys,t);return vec(x,y,z)};
      for(let j=0;j<=steps;j++){
        const t=j/steps,[x,y,z,r,d=r]=spline(keys,t),p=vec(x,y,z);
        const axis=point(t+.001).sub(point(t-.001)).normalize();
        radial=radial.clone().addScaledVector(axis,-radial.dot(axis));
        if(radial.lengthSq()<.00001)radial=axis.clone().cross(abs(axis.y)<.7?up:aft);
        radial.normalize();
        const cross=axis.clone().cross(radial);
        for(let i=0;i<cols;i++){
          const a=TAU*i/cols;
          const q=p.clone().addScaledVector(radial,r*cos(a)).addScaledVector(cross,d*sin(a));
          const n=radial.clone().multiplyScalar(d*cos(a)).addScaledVector(cross,r*sin(a)).normalize();
          vertex(q,n,paint(t,a,q,n),b.isBone?b:b(t),tag,0,t,.24,axis);
          if(j){
            const l=first+(j-1)*cols+i,m=first+(j-1)*cols+(i+1)%cols;
            quad(l,m,m+cols,l+cols);
          }
        }
      }
    }

    // Rachis, paired vanes, camber and notches form a single indexed sheet
    // per feather. Normal variation follows the curvature of both webs.
    const columns=[[-1,0,1],[-1,-.44,0,.44,1],[-1,-.62,-.096,0,.096,.62,1],
                   [-1,-.826,-.46,-.05,0,.05,.46,.826,1]];
    const ink=0x111321,slate=0x2a3446,carbon=0x151927,blue=0x273149,onyx=0x0c0d15;
    function feather(p,q,n,w,paint,b,options={}){
      const {rows=8,detail=1,bend=0,lift=0,roll=0,kind=2,side=1,finger=0,conform=null,skew=0}=options;
      const d=q.clone().sub(p).normalize(),cross=d.clone().cross(n).normalize();
      const normal=cross.clone().cross(d).normalize();
      const id=rand(),xs=columns[detail],cols=xs.length,first=pos.length/3;
      const distance=p.distanceTo(q);
      const grid=[],split=range(.57,.88);
      for(let i=0;i<=rows;i++){
        const t=i/rows,s=sin(PI*t);
        const start=smooth(-.04,.29,t);
        const heel=.15+.85*start;
        const distal=1-(.51-.09*id)*finger*smooth(.55+.032*id,.83,t);
        const depth=1-(.126+.36*finger)*smooth(.72+.038*id,1,t);
        const width=w*heel*distal*depth*(.978+.022*sin(t*12+id*4));
        const centre=p.clone().lerp(q,t).addScaledVector(cross,bend*s).addScaledVector(normal,lift*s);
        for(const u of xs){
          const asymmetry=1-skew*u*side;
          const notch=1-.162*smooth(.069,0,abs(t-split))*abs(u)**5;
          const r=width*u*asymmetry*notch;
          const rib=detail>1&&u===0?.042*w*(1-.77*t):0;
          const h=(.123-.121*u*u)*width+rib+r*roll;
          // Arc of the blade end in the plane of the vane. Rounded outer
          // corners keep the trailing edge scalloped as the feathers overlap.
          const end=1-sqrt(max(0,1-u*u));
          const angle=side*u*(.124+.19*id+.343*finger);
          const arc=((.91+.32*finger)*end+angle)*min(.245*distance,width);
          const pt=centre.clone().addScaledVector(cross,r)
            .addScaledVector(d,-arc*smooth(.58,1,t));
          if(conform)pt.y=conform(pt.x,pt.z,t,u);
          pt.addScaledVector(normal,h);
          grid.push(pt);
        }
      }
      for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){
        const k=i*cols+j,u=xs[j],t=i/rows,p=grid[k];
        const sideDir=grid[k+(j<cols-1?1:0)].clone().sub(grid[k-(j?1:0)]);
        const axis=grid[k+(i<rows?cols:0)].clone().sub(grid[k-(i?cols:0)]).normalize();
        const surface=sideDir.cross(axis).normalize();
        if(surface.lengthSq()<.5)surface.copy(normal);
        const shadeAt=(.41+.62*smooth(.04,.79,t))*(.94+.11*side*u-.31*abs(u)**4);
        const c=shade(paint,shadeAt*(.91+.21*id)*(detail>1&&u===0?1.56:1));
        vertex(p,surface,c,b.isBone?b:b(p,t,u),kind,u,t,id,axis);
        if(i&&j)quad(first+k-cols-1,first+k-cols,first+k,first+k-1);
      }
    }

    // Narrow contour plumage with lifted tips. Axes can be combed in either
    // direction independently of the normal at the feather follicle.
    function plume(p,n,flow,len,w,loft,c,b,tip=b){
      const axis=flow.clone().addScaledVector(n,-.97*flow.dot(n)).normalize();
      const lateral=axis.clone().cross(n).normalize(),id=rand();
      const root=p.clone().addScaledVector(n,-w*.13);
      const mid=p.clone().addScaledVector(axis,.50*len).addScaledVector(n,loft*.62);
      const end=p.clone().addScaledVector(axis,len*.81).addScaledVector(flow.normalize(),len*.19)
        .addScaledVector(n,loft).addScaledVector(lateral,w*(id-.5)*.75);
      const a=vertex(root.clone().addScaledVector(lateral,-w*.6),n,shade(c,.54),b,1,-1,0,id,axis);
      vertex(root.clone().addScaledVector(lateral,w*.6),n,shade(c,.61),b,1,1,0,id,axis);
      vertex(mid.clone().addScaledVector(lateral,-w),n.clone().addScaledVector(lateral,-.17).normalize(),shade(c,.73),b,1,-1,.47,id,axis);
      vertex(mid.clone().addScaledVector(n,w*.15),n,shade(c,1.21),b,1,0,.47,id,axis);
      vertex(mid.clone().addScaledVector(lateral,w),n.clone().addScaledVector(lateral,.17).normalize(),shade(c,.88),b,1,1,.47,id,axis);
      vertex(end,n.clone().addScaledVector(axis,.13).normalize(),shade(c,1.3),tip,1,0,1,id,axis);
      idx.push(a,a+1,a+3,a,a+3,a+2,a+1,a+4,a+3,a+2,a+3,a+5,a+3,a+4,a+5);
    }

    // Thorax, nape and crown form one continuous skin. The throat feathers
    // lift separately from the skull and remain attached through head turns.
    const profile=[
      [-19.4,.17,-.95,.21,.25],[-17.2,3.19,-.7,2.54,2.58],[-13.1,4.91,-.61,4.62,4.23],
      [-8.8,6.27,-.46,6.03,5.96],[-3.5,7.3,-.62,7.3,7.3],[2.2,7.73,-.47,7.83,8.21],
      [7.4,7.04,.27,7.36,7.68],[11.6,5.79,1.63,6.8,6.41],[14.9,5.34,3.47,6.56,6.37],
      [17.6,5.62,4.94,6.01,5.96],[19.9,5.12,5.05,5.47,5.02],[22.1,3.86,4.88,4.21,3.72],
      [23.8,2.13,4.4,2.84,2.64],[24.2,.46,4.2,.72,1.19]
    ];
    const centreSkin=(t,a,p)=>p.z>16.4?head:p.z>12.5?
      blend(neck,head,smooth(12.5,16.4,p.z)):p.z>5?blend(body,neck,smooth(5,12.5,p.z)):body;
    function coat(t,a,p,n){
      const flank=smooth(-.1,.84,n.y);
      return shade(colorMix(0x131320,0x20283d,flank),.79+.28*smooth(-16,7,p.z));
    }
    const contour=section(profile,66,40,coat,centreSkin);
    for(let j=0;j<41;j++){
      const count=j<4?17+j*5:j>33?35:42;
      for(let i=0;i<count;i++){
        const t=.084+.78*(j+rand())/41,a=TAU*(i+.29*(j%2)+rand()*.56)/count;
        const {p,n}=contour(t,a);
        if(p.z>16.8&&p.y>3.61&&p.y<7.41&&abs(p.x)>3.7)continue;
        const crown=smooth(12,19,p.z),gullet=smooth(8,16,p.z)*smooth(21,17,p.z)*smooth(-.18,-.78,n.y);
        const flow=vec(p.x*.023+range(-.15,.15),-.16-.37*gullet+range(-.19,.22),-1);
        const len=(mix(3.82,1.59,crown)+3.27*gullet)*range(.68,1.21);
        const c=shade(colorMix(carbon,blue,smooth(.15,.87,n.y)),range(.68,1.23));
        const b=centreSkin(t,a,p);
        plume(p,n,flow,len,mix(.88,.45,crown)*range(.56,1.13),
          (.18+gullet*.71)*range(.67,1.31),c,b,gullet>.21?blend(neck,throat,gullet):b);
      }
    }

    // The upper culmen curves past the tip of the shorter lower mandible.
    // Small projecting nasal bristles conceal most of the nares.
    const keratin=(t,a,p,n)=>shade(colorMix(0x16141d,0x3c414b,smooth(-.3,.99,n.y)),
      (.57+.41*smooth(.15,.85,t))*(.72+.34*abs(cos(a))));
    const upper=section([
      [20.61,2.93,3.49,4.8,.36],[22.8,3.07,3.52,4.43,.29],[24.36,2.76,3.53,4.05,.24],
      [26.77,2.29,3.48,3.59,.19],[29.17,1.75,3.37,2.86,.19],[31.06,1.11,3.19,1.99,.19],
      [32.18,.52,2.89,1.19,.21],[32.68,.21,2.49,.66,.12],[32.8,.043,2.25,.092,.057]
    ],27,22,keratin,head,4,(p,a)=>{p.x*=1-.32*max(0,cos(a))});
    section([
      [20.44,2.69,3.17,.19,2.46],[22.76,2.86,3.07,.24,2.83],[25.81,2.36,3.08,.14,2.43],
      [28.2,1.78,3.0,.12,1.64],[30.81,1.0,2.81,.13,.87],[32.24,.15,2.55,.085,.23],
      [32.34,.036,2.47,.046,.06]
    ],23,20,(t,a,p,n)=>shade(keratin(t,a,p,n),.75),bill,4);
    section([[22,1.71,3.28,.39],[25.1,1.53,3.29,.34],[28.8,1.19,3.14,.34],[31.8,.27,2.8,.34]],
      9,9,()=>color(0x060410),t=>blend(head,bill,.43),7);
    for(const s of sides){
      tube([[s*3.14,3.25,21.39,.096],[s*2.93,3.25,22.92,.123],[s*1.99,3.23,27.67,.092],
        [s*1.17,3.03,30.72,.05],[s*.34,2.67,32.41,.021]],17,5,()=>color(0x06060d),head,7,up);
      const naris=upper(.288,s*1.19);
      oval(naris.p,.125,.24,.67,0x080811,head,7,5,8);
      for(let k=0;k<62;k++){
        const a=s*range(.017,1.58),{p,n}=upper(range(.017,.22),a);
        plume(p,n,vec(s*range(-.2,.05),range(-.19,.05),1),
          range(.74,2.69),range(.08,.23),range(.077,.31),shade(ink,range(.6,1.69)),head);
      }

      // Swept cheek and orbital plumage leave a narrow clean eye rim.
      for(let j=0;j<11;j++)for(let i=0;i<13;i++){
        const t=(9.18+.201*i+rand()*.126)/13,a=s*(.58+j*.156+rand()*.137);
        const {p,n}=contour(t,a);
        const dy=(p.y-5.89)/1.28,dz=(p.z-19.81)/1.49;
        if(dy*dy+dz*dz<1.16)continue;
        const flow=vec(-s*.05,.127*dy+range(-.21,.16),-1);
        plume(p,n,flow,range(.94,1.88),range(.161,.341),range(.073,.137),
          shade(0x1e2130,range(.71,1.41)),head);
      }
      // Convex eye cup, warm iris and two glints below a raised orbital ridge.
      const socket=contour(9.94/13,1.425*s),o=socket.p.clone().addScaledVector(socket.n,.05);
      const eye=joint('Eye '+s,head,o.x,o.y,o.z);eyes.push({eye,n:socket.n});
      const outward=socket.n,side=vec(outward.z,0,-outward.x).normalize();
      const vertical=outward.clone().cross(side).normalize();
      const at=(u,v,w)=>o.clone().addScaledVector(side,u).addScaledVector(vertical,v).addScaledVector(outward,w);
      shell(15,28,(t,a)=>at((t+.001)*1.12*cos(a),(.89+.09*sin(a))*(t+.001)*sin(a),.48-.52*t*t),
        (t,a)=>{
          const amber=smooth(.37,.59,t)*smooth(.84,.65,t);
          const sky=smooth(.05,.78,t*sin(a));
          const c=colorMix(0x04050a,0x684536,amber*(.43-.33*sin(a)));
          return c.lerp(color(0x506686),.44*sky);
        },eye,5,true);
      for(const arc of sides){
        const ridge=[];
        for(let k=0;k<=9;k++){
          const a=arc*PI*k/9;
          const p=at(1.14*cos(a),(.90+.1*sin(a))*sin(a),.047+.036*sin(a));
          ridge.push([p.x,p.y,p.z,.061+(.139+.092*arc)*sin(a)*arc]);
        }
        tube(ridge,16,7,(t,a,p,n)=>shade(colorMix(0x121626,0x33415b,smooth(-.6,.96,n.y)),.78),eye,4,up);
      }
      oval(at(.201*s,.29,.43),.108,.122,.136,0xd3edff,eye,6,5,10);
      oval(at(.413*s,.165,.415),.061,.065,.076,0x92c6ff,eye,6,4,6);
      for(let k=0;k<31;k++){
        const p=at(s*range(-1.69,.26),range(1.13,1.73),range(-.27,-.11));
        plume(p,outward,vec(.07*s,range(.01,.42),-1),range(.8,1.53),range(.12,.29),
          range(.18,.32),shade(blue,range(.37,.93)),head);
      }
    }

    // Bird's left wing in plan view. Positive Z is the leading edge. Distal
    // vanes separate beyond the emarginations, not all the way to the wrist.
    const airfoil=[
      [3.2,10.9,-12.4,3.18],[8,10.8,-12.8,3.63],[13.8,11.6,-13.1,3.05],
      [18.7,13.22,-13.28,2.68],[23.4,14.85,-13.2,2.39],[28.3,15.43,-12.45,1.95],
      [32.5,15.21,-11.99,1.72],[38.5,14.3,-11.36,1.37],[44.1,12.2,-10.4,1.17],
      [49.8,10.28,-8.6,.84],[53.8,7.46,-4.83,.55],[56.1,4.66,.08,.266],[56.8,2.8,1.91,.06]
    ];
    function chord(x){
      x=clamp(abs(x),airfoil[0][0],56.8);
      let i=0;while(i<airfoil.length-2&&x>airfoil[i+1][0])i++;
      const t=(x-airfoil[i][0])/(airfoil[i+1][0]-airfoil[i][0]);
      return spline(airfoil,(i+t)/(airfoil.length-1));
    }
    const base=(x,z)=>2.4+.74*sin(.077*abs(x))+.025*z-.0067*(z-4)**2;
    function skinY(x,z,face){
      const [,leading,rear,h]=chord(x);
      const q=clamp((2*z-leading-rear)/(leading-rear),-1,1);
      const thickness=h*sqrt(max(.0001,1-q*q))*(1+.28*q);
      return base(x,z)+face*thickness;
    }
    const primaries=[
      [30.91,-1.8,40.3,-20.64,3.33,0],[32,-1,45.5,-20.4,3.57,0],
      [33.3,0,50.82,-19.42,3.73,.02],[34.9,1,56.42,-17.7,3.91,.27],
      [36.1,2,62.9,-15.18,3.89,.53],[37.8,3.1,68.13,-10.91,3.93,.87],
      [39.5,4.1,72.67,-5.53,3.94,1],[41,5.1,73.81,1.78,3.81,1],
      [42.6,6.2,70.94,8.34,3.69,1],[43.4,7.37,64.08,13.42,3.17,.89]
    ];
    const stations=[4.6,8,13,17,20,23,26,29,32,35,38,42,47,52,57,62,67,72,76];
    for(const s of sides){
      const spans=stations.map((x,i)=>joint('Wing '+s+' '+i,body,s*x,2.4,0));
      const fingers=[];
      wings.push({s,spans,fingers});
      function attach(p){
        const x=abs(p.x);
        if(x<4.61)return blend(body,spans[0],smooth(3.1,4.61,x));
        let i=0;while(i<stations.length-2&&x>stations[i+1])i++;
        return blend(spans[i],spans[i+1],(x-stations[i])/(stations[i+1]-stations[i]));
      }
      const surface=shell(43,21,(t,a)=>{
        const x=mix(3.2,56.8,t),[,lead,rear,h]=chord(x);
        const z=mix(rear,lead,(1+cos(a))*.5);
        return vec(s*x,base(x,z)+h*sin(a)*(1+.28*cos(a)),z);
      },(t,a,p,n)=>shade(colorMix(ink,blue,.48+.37*n.y),.94-.37*t),(t,a,p)=>attach(p),0,s>0);

      // Small marginal feathers sweep round the nose of the airfoil. Two
      // interlocking rows avoid a continuous strip of specular highlight.
      for(const face of sides)for(let i=0;i<41;i++){
        const x=5.4+1.04*i+range(-.21,.21);
        const start=range(-.125,.029),end=range(.486,.89),w=range(.67,.98),id=rand();
        const first=pos.length/3;
        for(let j=0;j<=4;j++){
          const t=j/4,a=mix(start,end,t)*face;
          for(let u=-1;u<=1;u++){
            const r=x+.92*t+u*w*(.59+.41*sin(t*PI));
            const {p,n}=surface((r-3.2)/53.6,a-.068*face*u*u*t);
            const raised=(.084+.14*sin(PI*t)-.067*u*u+.057*u)*smooth(-.12,.21,t);
            p.addScaledVector(n,raised);
            n.addScaledVector(across,.081*u*s).normalize();
            const axis=vec(.37*s,.53*face-a,-t).normalize();
            vertex(p,n,shade(0x242c40,(.51+.47*t)*(.84+.31*id-.22*u*u)),attach(p),1,u,t,id,axis);
            if(j&&u>-1){
              const v=first+3*j+u+1;
              quad(v-4,v-3,v,v-1,s*face<0);
            }
          }
        }
      }
      for(let i=0;i<primaries.length;i++){
        const [x,z,x1,z1,w,f]=primaries[i];
        const p=vec(s*x,base(x,z),z),q=vec(s*x1,base(x1,z1),z1);
        const b=i>=4?joint('Primary '+s+' '+i,spans[14],s*57,2.4,mix(z,z1,(57-x)/(x1-x))):null;
        if(b)fingers.push({b,i,f});
        const tip=p=>b&&abs(p.x)>57?blend(spans[14],b,smooth(57,x1,p.x*s)):attach(p);
        feather(p,q,up,w,shade(colorMix(0x202539,0x272e40,rand()),range(.94,1.17)),tip,{
          rows:23,detail:3,bend:s*(.32+i*.066),roll:s*.103,kind:3,side:s,finger:f,skew:.31,
          conform:(x,z,t)=>base(x,z)+.14+.36*t*t+f*(1.11+.64*sin(i*1.8))*t**4
        });
      }
      for(let i=0;i<14;i++){
        const u=i/13,x=mix(5.8,29.4,u),z=2.1+2.22*sin(PI*u);
        const x1=mix(6.8,36.43,u),z1=-17.41-3.46*sin(u*1.98)-.34*u+range(-.4,.49);
        const p=vec(s*x,base(x,z),z),q=vec(s*x1,base(x1,z1),z1);
        feather(p,q,up,range(2.66,3.06),shade(0x242a3d,range(.74,1.16)),attach,{
          rows:15,detail:2,roll:s*.128,bend:s*range(.24,.72),kind:3,side:s,skew:.19,
          conform:(x,z,t)=>base(x,z)+.19+.44*t*t
        });
      }
      // Separate tracts of greater, median, lesser and marginal coverts,
      // layered over the tapered leading edge. The underside has its own
      // darker, softer feather tracts with fewer obvious shaft highlights.
      function coverts(face,count,start,end,width,layer,rows,detail,palette){
        const n=vec(0,face,0),h=layer*.157+.105;
        for(let i=0;i<count;i++){
          const u=(i+rand()*.22)/count,x=mix(5,46.6,u);
          const [,lead,rear]=chord(x),hand=smooth(26,46,x);
          const z=mix(lead,rear,start+range(-.027,.027));
          const x1=x+mix(.65+3.14*u,11.13,hand)*(1.02-.17*layer)+range(-.38,.21);
          const z1=mix(lead,rear,end+range(-.044,.046))+hand*(6.3+6*hand)*(1-layer*.19);
          const p=vec(s*x,skinY(x,z,face),z),q=vec(s*x1,skinY(x1,z1,face),z1);
          feather(p,q,n,width*range(.9,1.13),shade(palette,range(.79,1.27)),attach,{
            rows,detail,side:s*face,roll:s*face*.102,bend:s*face*range(.16,.46),skew:.181,
            conform:(x,z,t)=>skinY(x,z,face)+face*(h+.16*t-.42*(1-t)**2)
          });
        }
      }
      coverts(1,23,.29,1.09,2.46,0,12,2,0x282e45);
      coverts(1,27,.18,.83,2.07,1,9,1,0x232e44);
      coverts(1,32,.087,.608,1.77,2,8,1,0x292f43);
      coverts(1,35,.039,.406,1.53,3,7,1,0x243149);
      coverts(1,37,.042,.223,1.24,4,6,1,0x212a41);
      coverts(-1,24,.29,1.073,2.44,0,10,1,0x1c2231);
      coverts(-1,32,.067,.701,1.81,1,7,1,0x1e2436);
      coverts(-1,36,.033,.359,1.65,2,5,1,0x181e2c);

      // Underwing hand coverts extend round the end of the wrist.
      for(let k=0;k<9;k++){
        const u=k/8,x=mix(35.3,43.97,u),z=mix(-1.04,9.13,u);
        const p=vec(s*x,skinY(x,z,-1),z);
        const q=vec(s*mix(48.2,59.13,u),0,mix(-11.89,9.67,u));
        feather(p,q,vec(0,-1,0),2.31,shade(0x1f2433,range(.81,1.04)),attach,{
          rows:10,detail:1,side:-s,roll:-.079*s,bend:-s*.41,
          conform:(x,z,t)=>skinY(x,z,-1)-.38-.22*t
        });
      }
      // Alula at the wrist, and the longer scapulars covering the shoulder.
      for(let k=0;k<4;k++){
        const x=27.77-.78*k,z=14.37-.54*k;
        const p=vec(s*x,skinY(x,z,1),z),q=vec(s*(42.7-.18*k),4.1,12.6-k*1.43);
        feather(p,q,up,1.85,shade(slate,range(.59,.93)),attach,{
          rows:12,detail:2,side:s,roll:.083*s,bend:-.47*s,skew:.34,
          conform:(x,z,t)=>skinY(x,z,1)+.48+.33*sin(PI*t)+k*.135
        });
      }
      for(let k=0;k<11;k++){
        const x=4.43+.527*k,z=8.66+.147*k;
        const p=vec(s*x,skinY(x,z,1),z),q=vec(s*(6.91+.948*k),3.1,-3.66+.345*k+range(-.46,.77));
        feather(p,q,up,1.39,shade(blue,range(.74,1.18)),attach,{
          rows:6,detail:1,side:s,roll:.132*s,bend:-.73*s,
          conform:(x,z,t)=>skinY(x,z,1)+.57+.383*sin(t*PI)-k*.021+.07*cos(k*1.58)
        });
      }
      for(let k=0;k<9;k++){
        const x=4.6+k*.73,z=7.14+.41*k;
        const p=vec(s*x,skinY(x,z,1),z),q=vec(s*(6.2+1.24*k),3.2,-12.42+.83*k+range(-.54,.62));
        feather(p,q,up,2.02,shade(blue,range(.68,1.14)),attach,{
          rows:11,detail:1,side:s,roll:.12*s,bend:-.62*s,
          conform:(x,z,t)=>skinY(x,z,1)+.197+.59*sin(t*PI)-k*.017+.044*cos(k*.7)
        });
      }
    }

    // Six pairs of rectrices. The long central pair carries the dark wedge
    // through a wide turn, even when the outer pairs splay under braking.
    for(const s of sides){
      for(let i=0;i<6;i++){
        const u=i/5,x=.34+2.62*u;
        const p=vec(s*x,-.37-.71*u,-12.93);
        const q=vec(s*(1.18+10.07*u),-1.91-.96*u,-44.11+10.16*u**1.033);
        const b=joint('Tail '+s+' '+i,tailRoot,p.x,p.y,p.z);tail.push({b,s,u});
        feather(p,q,up,range(2.29,2.71),shade(0x242d40,range(.63,.97)),b,{
          rows:20,detail:3,side:s,bend:-.15*s,roll:-.106*s,kind:3,lift:.61,skew:-.08
        });
      }
      for(let k=0;k<2;k++)for(let i=0;i<6;i++){
        const u=i/5;
        const p=vec(s*(.46+3.16*u),2.28+k*2.41-u*.67,-12.46+4.47*k);
        const q=vec(s*(.66+(6.38-k*.98)*u),-.43+.99*k-1.1*u,-26.66+4.49*u+5.81*k+range(-.81,.61));
        feather(p,q,up,1.59,shade(blue,range(.64,1.27)),p=>blend(body,tailRoot,smooth(-9.7,-18.7,p.z)),{
          rows:11,detail:2,side:s,bend:.53*s,roll:-.043*s,lift:.52,skew:.15
        });
      }
    }

    const red=0xe12916;
    for(const s of sides){
      const foot=joint('Tarsus '+s,body,s*3.67,-4.81,-4.28);
      feet.push({foot,s});
      const scales=(t,a,p,n)=>shade(colorMix(0x16141d,0x393945,.45+.55*n.y),
        .83+.079*cos(12*a)+.16*cos(58*t));
      tube([[s*3.37,-4.39,-4.2,1.43],[s*3.92,-6.64,-7.9,1.15],[s*4.04,-7.82,-10.45,.69],
        [s*4.16,-8.33,-12.73,.622],[s*4.29,-8.71,-15.66,.64],[s*4.31,-8.71,-16.14,.79]],
        17,10,scales,foot,4);
      oval(vec(s*4.29,-8.65,-16.3),.99,.77,1.23,scales,foot,4);
      for(let i=0;i<29;i++){
        const a=TAU*i/29,h=range(.71,1.18),n=vec(cos(a),.89*sin(a),-.38*sin(a)).normalize();
        const p=vec(s*3.75,-6.42,-7.31).addScaledVector(n,1.13*h);
        plume(p,n,vec(0,-.33,-1),2.48*h,.38*h,.107,shade(ink,range(.7,1.8)),foot);
      }
      for(let k=0;k<4;k++){
        const h=k===3,f=h?-1:k-1,z=h?-13.54:-20.32+abs(f)*.57;
        const x0=4.17+.51*f,x1=4.14+(h?1.34:1.526)*f,y1=-8.84-(h?.77:abs(f)*.26);
        tube([[s*x0,-8.79,-16.34,.385],[s*mix(x0,x1,.56),h?-9.56:-8.69,mix(-16.34,z,.48),.325],
          [s*x1,y1,z,.3],[s*mix(x0,x1,.99),y1-.14,z+(h?.31:-.31),.226]],
          12,7,scales,foot,4);
        const d=h?1:-1;
        oval(vec(s*x1,y1,z),.356,.326,.417,scales,foot,4,4,6);
        tube([[s*x1,y1-.084,z,.27],[s*x1,y1-.188,z+d*.65,.236],
          [s*(x1-.04),y1-.551,z+d*1.07,.135],[s*(x1-.097),y1-.955,z+d*1.16,.049],
          [s*(x1-.18),y1-1.08,z+d*1.09,.012]],8,7,keratin,foot,4);
      }
      if(s>0)continue;
      const wool=(t,a,p,n)=>shade(red,.74+.29*n.y+.19*cos(9*t));
      tube([[-4.12,-8.07,-11.59,.706],[-4.13,-8.2,-11.98,1.08],[-4.16,-8.4,-12.62,.92],
        [-4.22,-8.44,-13.35,1.06],[-4.25,-8.53,-13.59,.739]],11,15,wool,foot,8);
      const origin=vec(-5.12,-8.49,-12.99);
      oval(origin,1.28,1.04,1.5,wool,foot,8);
      // Two ribbons with a shared knot, woven borders and unequal free ends.
      for(let k=0;k<2;k++){
        const len=k?27.6:38.5,div=k?14:19,rows=div*3,cols=9;
        const path=[];
        for(let i=0;i<=div;i++){
          path.push(joint('Ribbon '+k+' '+i,foot,origin.x,origin.y,origin.z-len*i/div));
        }
        ties.push({path,len,k});
        const first=pos.length/3;
        for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
          const t=j/rows,u=2*i/(cols-1)-1,f=t*div,m=min(div-1,floor(f));
          const width=(k?.99:1.32)*(.48+.52*smooth(0,.12,t))*(1-.14*t);
          const end=smooth(.92,1,t)*(.91*u+.107*cos(i*13)+.47*(1-abs(u)));
          const p=origin.clone().add(vec(width*u,.12*cos(PI*u+.74*t),-len*t+end));
          const n=vec(.22*sin(PI*u+.74*t),1,.009).normalize();
          const c=shade(red,(.87+.052*cos(11*t))*(.77+.27*(1-u*u)));
          vertex(p,n,c,blend(path[m],path[m+1],f-m),8,u,t,.5);
          if(i&&j){
            const l=first+(j-1)*cols+i-1;
            quad(l,l+1,l+1+cols,l+cols);
          }
        }
      }
    }

    const geometry=new T.BufferGeometry();
    for(const [key,data,n] of [['position',pos,3],['normal',norm,3],['color',rgb,3],['vane',vane,4],
      ['shaft',shaft,3],['skinIndex',jointIds,4],['skinWeight',weights,4]]){
      const Ctor=key==='skinIndex'?T.Uint16BufferAttribute:T.Float32BufferAttribute;
      geometry.setAttribute(key,new Ctor(data,n));data.length=0;
    }
    geometry.setIndex(idx);idx.length=0;
    const mesh=new T.SkinnedMesh(geometry,finish(T));
    mesh.name='Corvus corax';mesh.castShadow=mesh.receiveShadow=true;
    mesh.add(body);mesh.bind(new T.Skeleton(bones));
    mesh.boundingSphere=new T.Sphere(vec(),101);
    mesh.scale.setScalar(.01);root.add(mesh);

    // The elbow and wrist sweep in opposite directions on recovery. Integrate
    // the outward tangent of each span rather than shearing a flat wing.
    // Slightly delayed rotation of hand and tips lets the outer vanes trail.
    const fold=new T.Quaternion(),axis=new T.Euler(),anchor=vec(),step=vec();
    function animate({t=0,phase=0,power=0,bank=0,pitch=0,speed=11,spread=1}={}){
      const open=smooth(0,1,spread),turn=clamp(bank,-1,1),slow=1-smooth(6,18,speed);
      const flap=clamp(power)*open,dive=smooth(.02,-.56,pitch),climb=smooth(.02,.56,pitch);
      const recovery=flap*max(0,-cos(phase))**1.37;
      const gust=.61*sin(3.15*t)+.39*sin(6.77*t-.41);
      const breath=.42*cos(t*2.8)+.58*sin(t*4.2);
      body.position.y=.85*flap*sin(phase-.69)+.12*gust;
      body.rotation.x=.023*flap*cos(phase-.4)+.009*breath;
      neck.rotation.set(.09*pitch-.026*flap*cos(phase-.13),-.117*turn,.12*turn,'YXZ');
      head.rotation.set(.22*pitch+.022*breath-.007*flap,-.21*turn+.039*sin(t*1.56),
        -.32*turn+.027*sin(t*2.7),'YXZ');
      throat.rotation.x=-.073*breath-.049*gust;
      bill.rotation.x=.006+.011*flap+.007*breath;
      const blink=smooth(.985,1,cos(t*1.52+.38*sin(t*1.94)+2.4));
      for(const {eye,n} of eyes){
        eye.position.copy(rest[eye.userData.index]).sub(rest[head.userData.index]).addScaledVector(n,-.51*blink);
        eye.scale.y=1-.73*blink;
      }
      for(const {s,spans,fingers} of wings){
        let x=4.6,y=2.4,z=0,dx=0,dy=0,dz=0;
        fold.setFromEuler(axis.set(0,1.48*s,-1.38*s,'ZYX'));
        for(let i=0;i<stations.length;i++){
          const r=stations[i],u=(r-4.6)/71.4,hand=smooth(26,43,r),elbow=smooth(14,24,r);
          const tip=smooth(45,73,r);
          const lag=.09*elbow+.27*hand+.41*tip+.10*slow*u;
          const beat=phase-lag;
          const glide=.065-.094*hand+.058*tip+.023*gust*(.5+u);
          const elevation=glide+s*turn*(.12+.11*hand)+
            flap*(.10+.052*elbow-(.74+.11*slow+.061*hand)*sin(beat))+
            recovery*((.26+.17*slow)*elbow-(.75+.15*slow)*hand-.16*tip);
          const sweep=.034*tip+.076*(1-slow)*hand+.11*dive*hand-.03*elbow+
            recovery*(.47-.99*elbow+1.12*hand)+.12*flap*sin(beat+.91)-
            .064*turn*s*hand;
          const twist=.08*climb-.046*dive+.004*breath+.093*turn*s+
            (.034+.213*hand)*flap*cos(beat)-.17*recovery*hand+.03*gust*tip;
          const a=cos(elevation)*cos(sweep),b=sin(elevation),c=-cos(elevation)*sin(sweep);
          if(i){
            const d=(r-stations[i-1])*.5;
            x+=d*(a+dx);y+=d*(b+dy);z+=d*(c+dz);
          }
          dx=a;dy=b;dz=c;
          const bone=spans[i];
          bone.rotation.set(twist,s*sweep,s*elevation,'YZX');
          if(open<1)bone.quaternion.slerp(fold,1-open);
          bone.scale.z=mix(.298-.174*smooth(35,57,r),1,open);
          bone.position.set(s*mix(6.16+2.28*sin(PI*u)-2.77*u*u,x,open),
            mix(.23+.59*sin(PI*u)-1.82*u,y,open),mix(7.46-.57*(r-4.6),z,open));
        }
        for(const {b,i,f} of fingers){
          b.rotation.set(open*(.095*flap*cos(phase-.31*i)+.027*gust)*f,
            s*(.025*(7.04-i)+open*f*.021*sin(4.24*t+i*.94)),
            s*open*(.08*flap*cos(phase-.69-.17*i)+.024*sin(4.1*t+i)+.019*(i-6)),'YZX');
        }
      }

      tailRoot.rotation.set(.082*flap*cos(phase-.8)-.135*climb+.056*dive-.039*gust,
        -.178*turn+.021*sin(t*2.41),.172*turn,'YXZ');
      for(const {b,s,u} of tail){
        const fan=(.123*(1-slow)+.177*dive+.20*(1-open)-.071*climb-.068*abs(turn)-
          .041*flap*cos(phase-.7))*u;
        b.rotation.set(.021*u*sin(3.8*t-u*1.21)+.035*turn*s*u,s*fan,-.093*u*s);
      }
      for(const {foot,s} of feet){
        foot.rotation.x=.181+.023*flap*sin(phase+.31*s)-.071*climb+.042*dive;
        foot.rotation.y=.037*s-.061*turn;
      }

      // Inextensible ribbon centreline. The wave travels towards the free
      // end. Accelerating alters the amplitude without restarting the phase.
      for(const {path,len,k} of ties){
        anchor.copy(rest[path[0].userData.index]).sub(rest[path[0].parent.userData.index]);
        for(let i=0;i<path.length;i++){
          const b=path[i],v=i/(path.length-1),w=t*10.4-v*9.07-k*.79;
          const heading=-.437-.32*k+.296*turn+.184*sin(.61*w)+.081*cos(w);
          const sag=.142+.132*slow+.107*k+path[0].parent.rotation.x*cos(heading);
          const slope=-sag+.211*sin(w)+.126*sin(1.45*w-.42)+.081*flap*cos(phase-4*v);
          const twist=.39+.71*sin(.53*w)+.47*cos(.94*w-k)+.72*turn;
          b.position.copy(anchor);
          b.rotation.set(slope,-heading,twist,'YXZ');
          step.set(0,0,-len/(path.length-1)).applyQuaternion(b.quaternion);
          anchor.add(step);
        }
      }
    }
    animate();
    // Read the longest primaries after skinning, including finger rotation.
    const tips=[0,0],positions=geometry.attributes.position;
    for(let i=1;i<positions.count;i++){
      if(positions.getX(i)>positions.getX(tips[0]))tips[0]=i;
      if(positions.getX(i)<positions.getX(tips[1]))tips[1]=i
    }
    function wingTips(left,right){
      root.updateMatrixWorld(true);
      mesh.getVertexPosition(tips[0],left).applyMatrix4(mesh.matrixWorld);
      mesh.getVertexPosition(tips[1],right).applyMatrix4(mesh.matrixWorld)
    }
    return {root,animate,wingTips};
  };
})();
