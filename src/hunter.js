/* Ice Echoes · The tracker
 * Authored in centimetres, returned in metres. +Z is forward, -X is the
 * tracker's right. A planted boot travels one stride per two footfalls.
 */
(() => {
  "use strict";
  const PI=Math.PI, TAU=2*PI, {sin,cos,abs,sqrt,max,min}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const sat=x=>max(0,min(1,x));
  const smooth=x=>(x=sat(x),x*x*(3-2*x));
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>mul(a,1/(sqrt(dot(a,a))||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

  window.createHunter=function createHunter() {
    const T=window.THREE;
    let seed=48517;
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
    const rand=(a,b)=>mix(a,b,rnd());
    const choose=a=>a[Math.floor(rnd()*a.length)];
    const tones=new Map();
    function rgb(key) {
      if(Array.isArray(key))return key;
      if(!tones.has(key)) tones.set(key,new T.Color(key).toArray());
      return tones.get(key);
    }
    function group(parent,name) {
      const g=new T.Group();
      g.name=name;
      parent?.add(g);
      return g;
    }
    const root=group(null,"Tracker");
    const rig=group(root,"Tracker rig (cm)");
    rig.scale.setScalar(.01);
    const body=group(rig,"Spine");
    const head=group(body,"Head");
    const mouth=group(head,"Breath");
    mouth.position.set(0,-5.6,12.1);
    mouth.scale.setScalar(100);

    // A common, tileable dry-brush grain unifies the materials. Large colour
    // fields, highlights and occlusion are painted on the vertices themselves.
    function hideGrain(){
      const n=256, values=new Float32Array(n*n);
      for(const [w,h,amp] of [[9,5,10],[17,11,10],[32,16,7],[93,42,9],[148,89,10],[256,256,13]]){
        const grid=Array.from({length:w*h},()=>rand(-amp,amp));
        for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k++) {
          const u=(x+.27*y)*w/n,v=y*h/n,i=Math.floor(u)%w,j=Math.floor(v)%h;
          const a=(i+1)%w,b=(j+1)%h,p=u%1,q=v%1;
          values[k]+=mix(mix(grid[j*w+i],grid[j*w+a],p),mix(grid[b*w+i],grid[b*w+a],p),q);
        }
      }
      const bytes=new Uint8Array(n*n*4);
      for(let k=0;k<values.length;k++){
        const c=min(255,max(0,232+values[k]));
        bytes[4*k]=bytes[4*k+1]=bytes[4*k+2]=c;bytes[4*k+3]=255;
      }
      const tex=new T.DataTexture(bytes,n,n);
      tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;
      tex.generateMipmaps=true;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
      return tex;
    }
    const mat=new T.MeshStandardMaterial({
      name:"Hand-painted hide",vertexColors:true,map:hideGrain(),roughness:.89,
      metalness:0,side:T.DoubleSide,shadowSide:T.FrontSide
    });
    class Part {
      constructor() {this.p=[];this.c=[];this.i=[];this.uv=[];}
      pt(p,color,k=1,u=null,v=null){
        const i=this.p.length/3,c=rgb(color);
        this.p.push(...p);
        this.c.push(c[0]*k,c[1]*k,c[2]*k);
        this.uv.push(u==null?(p[0]+p[2]*.61)/31:u,v==null?(p[1]-.29*p[2]+.17*p[0])/31:v);
        return i;
      }
      quad(a,b,c,d) {this.i.push(a,b,d,b,c,d);}
      rows(m,n,closed=true){
        const start=this.p.length/3-m*n;
        for(let i=0;i<n-1;i++)for(let j=0;j<m-(closed?0:1);j++){
          const a=start+i*m+j,b=start+i*m+(j+1)%m;
          this.quad(a,b,b+m,a+m);
        }
      }
      caps(start,m,n,low,high) {
        const end=start+(n-1)*m;
        for(let j=0;j<m;j++){
          const k=(j+1)%m;
          if(low&&j>0&&k>0)this.i.push(start,start+k,start+j);
          if(high&&j>0&&k>0)this.i.push(end,end+j,end+k);
        }
      }
      // Rows go bottom to top. [y, halfWidth, halfDepth, colour, x, z].
      lathe(rows,m=16,shape,caps=true) {
        const start=this.p.length/3;
        rows.forEach(([y,rx,rz,color,x=0,z=0],i)=>{
          for(let j=0;j<m;j++){
            const a=TAU*j/m;
            const p=[x+sin(a)*rx,y,z+cos(a)*rz];
            const k=shape?.(p,a,i,j,rows.length);
            this.pt(p,color,k??1);
          }
        });
        this.rows(m,rows.length);
        if(caps)this.caps(start,m,rows.length,true,true);
      }
      blob(c,r,color,m=9,n=5,shape) {
        const rows=[];
        for(let k=0;k<=n;k++){
          const a=PI*(k/n-.5),w=max(.016,cos(a));
          rows.push([c[1]+r[1]*sin(a),r[0]*w,r[2]*w,color,c[0],c[2]]);
        }
        this.lathe(rows,m,shape,false);
      }
      // Parallel-transported profile following freeform hair, lacing, horns.
      line(path,radius,color,m=6,aspect=1,guide=null,caps=false) {
        const n=path.length, start=this.p.length/3;
        let side=guide;
        for(let i=0;i<n;i++){
          const p=path[i],t=unit(sub(path[min(n-1,i+1)],path[max(0,i-1)]));
          if(!side||abs(dot(side,t))>.995)side=abs(t[0])>.85?[0,0,1]:[1,0,0];
          const b=unit(cross(t,side));
          side=cross(b,t);
          const r=Array.isArray(radius)?radius[i]:radius;
          const col=typeof color==='function'?color(i,n):color;
          for(let j=0;j<m;j++){
            const a=j*TAU/m;
            this.pt(add(p,add(mul(side,cos(a)*r),mul(b,sin(a)*r*aspect))),col,.93+.1*cos(a-.15));
          }
        }
        this.rows(m,n);
        if(caps)this.caps(start,m,n,true,true);
      }
      band(y0,y1,rx,rz,color,m=20,shape) {
        this.lathe([[y0,rx,rz,color],[y1,rx,rz,color]],m,shape,false);
      }
      // A curved, raised lock of fur. The ridge catches sunlight separately
      // from the darker sides, the tip is always lighter than the root.
      tuft(base,tip,side,w,normal,rootColor,tipColor,bend=.22) {
        this.hairs?.push([this.p.length/3,7,base]);
        const m=lerp(base,tip,.49);
        const n=mul(normal,w);
        const v=mul(side,w);
        const k=rand(.84,1.22),r=rgb(rootColor),t=rgb(tipColor);
        const mid=lerp(r,t,.45);
        const a=this.pt(sub(base,v),r,k*.68);
        const b=this.pt(add(base,mul(n,.32)),r,k);
        const c=this.pt(add(base,v),r,k*.76);
        const h=add(m,mul(n,bend));
        const d=this.pt(sub(h,mul(v,.62)),mid,.82*k);
        const e=this.pt(add(h,mul(n,.36)),mid,1.1*k);
        const f=this.pt(add(h,mul(v,.66)),mid,.81*k);
        const g=this.pt(tip,t,k);
        this.i.push(a,d,b,b,d,e,b,e,c,c,e,f,d,g,e,e,g,f);
      }
      // Elliptical layers of loose, wind-combed guard hair.
      fur(n,y,rx,rz,len,out,rootColor,tips,opts={}) {
        const {w=1.4,wave=0,offset=0,swirl=0,centerZ=0,shape,centerX=0}=opts;
        for(let i=0;i<n;i++) {
          const a=(i+rand(-.32,.32))*TAU/n+offset,dx=sin(a),dz=cos(a);
          const base=[dx*rx+centerX,y+wave*dz+rand(-.9,.9),dz*rz+centerZ];
          const L=len*rand(.67,1.33),O=out*rand(.65,1.25),sw=swirl+rand(-1,1)*w*1.6;
          const tip=add(base,[dx*O+dz*sw,-L,-dx*sw+dz*O]);
          shape?.(base,tip,a);
          this.tuft(base,tip,[dz,0,-dx],w*rand(.66,1.31),[dx,0,dz],rootColor,choose(tips),.42);
        }
      }
      // Fine underfur softens the larger pelt locks. The guide waves make
      // neighbouring fibres comb together without forming a regular fringe.
      flyaways(n,y,rx,rz,len,out,color,tips,opts={}){
        const {w=.62,wave=0,offset=0,swirl=0,centerZ=0,shape}=opts;
        for(let i=0;i<n;i++){
          const a=TAU*(i+rnd())/n+offset,x=sin(a),z=cos(a),j=rand(-1,1);
          const L=len*rand(.6,1.44),O=out*rand(.72,1.31),sw=swirl+1.86*sin(9*a)+1.31*cos(4*a)+2*j;
          const start=[rx*x,y+wave*z+rand(-.78,.8),rz*z+centerZ];
          const tip=add(start,[O*x+sw*z,-L,O*z-sw*x]);
          shape?.(start,tip,a);
          const curve=add(lerp(start,tip,.47),[x*1.1+j*.6,-j*.13,z*1.1]);
          const side=mul([z,0,-x],w*rand(.44,1.16));
          const t=rgb(choose(tips)),base=rgb(color),mid=lerp(base,t,.58),q=rand(.81,1.21);
          this.hairs?.push([this.p.length/3,5,start]);
          const a0=this.pt(sub(start,side),base,q*.76);
          const a1=this.pt(add(start,side),base,q*.92);
          const b0=this.pt(sub(curve,mul(side,.49)),mid,q*.81);
          const b1=this.pt(add(curve,mul(side,.67)),mid,q);
          const c=this.pt(tip,t,q);
          this.i.push(a0,b0,a1,b0,b1,a1,b0,c,b1);
        }
      }
      mesh(parent,name) {
        const g=new T.BufferGeometry();
        for(const [key,values,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])
          g.setAttribute(key,new T.Float32BufferAttribute(values,size));
        g.setIndex(this.i);
        g.computeVertexNormals();g.computeBoundingSphere();
        const mesh=new T.Mesh(g,mat);
        mesh.name=name;
        mesh.castShadow=mesh.receiveShadow=true;
        parent.add(mesh);
        return mesh;
      }
    }
    const seal=[0x663e2d,0x875437,0x623b2a,0x815037,0x4b3032];
    const ermine=[0xf8d7a1,0xe5bf8c,0xd6a469,0xeed2a5,0xffdfaa,0xb78c66];
    const darkFur=[0x49312b,0x392a2b,0x613727,0x51312b,0x81492a];
    const folds=(p,a,i,j)=>{
      const f=(sin(a*7+.41*i)+sin(a*5-i*.33)*.55)*.034;
      p[0]*=1+f;p[2]*=1+f;p[1]+=.51*sin(a*2+.7*i);
      return rand(.91,1.07)+f*2.4;
    };

    function parka(){
      const p=new Part();
      p.lathe([
        [-6,20,15,0x261e26],[1,20.6,15.1,0x553027],[9.5,18.5,14,0x39202a],
        [13,18.6,13.6,0x34232b],[16,19.1,14,0x67412f],[19,19.8,15,0x774433],
        [22,18.6,14.1,0x55312b],[28,19.4,14.4,0x673d29],[38,22,16,0x80482c],
        [43,23,16.8,0x6b3929],[52,24,15.9,0x492a27],[56.5,20,14,0x382128],
        [60,11,9.4,0x3e2329]
      ],28,folds);
      // A pair of crossing, stitched pack straps.
      for(const s of [-1,1]){
        const path=[[s*17,12,-7.4],[s*14,19,-11.9],[s*9,26,-14.7],[0,36,-17.8],[s*-9,46,-16.2],
          [s*-15,52,-13.6],[s*-17.5,55,-7],[s*-17.4,56,7],[s*-15,51,13.7],
          [s*-13,45,14.2],[s*-11,35,14.2],[s*-12,24,12],[s*-13.7,14,10]];
        p.line(path,2.1,0x2c191e,7,.4,[1,0,0]);
        p.line(path.map(([x,y,z])=>[x,y,z+Math.sign(z)*.58]),1.79,0xa86135,6,.26,[1,0,0]);
        for(const d of [-1,1])
          p.line(path.map(([x,y,z])=>[x+d*1.47,y,z+Math.sign(z)*.83]),.17,0xe6ae68,4);
      }
      p.line([[0,14,14.6],[1,24,15],[.5,40,17.6],[-.4,50,16.3]],1.45,0x281d25,6,.5);
      for(let k=0;k<4;k++){
        const y=22+k*7.2,z=14.9+sin(k*.82)*2.6;
        p.line([[-4,y,z],[0,y+.4,z+.5],[4,y-.4,z]],.66,0x321e20,5);
        p.line([[-2,y,z+1],[0,y+.3,z+1.2],[2.6,y+.2,z+.8]],[.3,1,.42],0xe2bc80,6);
      }
      // Broad, slightly tilted belt and carved bone closure.
      const slant=(pt,a)=>{pt[1]+=1.5*sin(a+.3)+.58*cos(a*3);return .95+.12*cos(a*2);};
      p.lathe([[7,19.6,14.8,0x261821],[7.6,20.5,15.3,0x563022],[9,20.6,15.5,0x8d5030],
        [13.4,20.5,15.3,0x9e6537],[14,20.1,15.2,0xb77b45],[14.7,19.1,14.7,0x4b2b21]],30,slant,false);
      for(let i=0;i<28;i++){
        const a=(i+.25)*TAU/28;
        const y=10.7+1.5*sin(a+.3)+.58*cos(a*3);
        const v=[sin(a)*20.68,y,cos(a)*15.55];
        const dir=[cos(a),0,-sin(a)];
        p.line([v,add(add(v,mul(dir,1.3)),[0,1.6,0]),add(v,mul(dir,2.6))],.34,i%2?0xedb779:0x422623,4);
      }
      p.line([[-4,9,16],[4,9.5,16],[4,15,16],[-4,14.5,16],[-4,9,16]],.92,0xe5ba75,6);
      p.line([[4,12,16.7],[-1,11.7,17.1]],.58,0xe3ae68,6);
      p.blob([0,37,-19.7],[3.1,3.4,.9],0x573029,10,4);
      p.blob([0,37,-20.5],[2.2,2.4,.55],0xd6a361,10,4);
      p.blob([0,37,-21],[1.27,1.5,.45],0xb22718,8,4);
      // Neck and dense pelt hood, lowered onto the shoulders.
      p.lathe([[52,8.8,8,0x4c2520],[63,7.4,7.7,0x74402e],[72,7,7.5,0x925034]],14);
      p.lathe([[44,18,14,0x382027],[50,24,19,0x4c2b22],[54,26.5,20,0x76503a],
        [58,25,18.9,0x996646],[60.6,21,16.4,0xbc8f5c],[62,15.5,13,0xaf7e51],
        [60.5,11,10,0x583322]],34,(v,a,i)=>{
          v[1]+=2.3*cos(a)+1.25*sin(3*a+i*.35);v[2]-=1.8;
          v[0]*=1+.03*cos(a*7+i*.6);return rand(.83,1.2);
        });
      p.fur(82,52,24.7,19,8,1.7,0x472724,seal,{w:2.34,wave:3,centerZ:-1.7});
      p.fur(80,55.6,25,19.2,8.5,4.5,0x71442c,[0xb67c49,0xbf8252,0xddaa73,0xaa7043,0x7a4e38],{w:2,wave:2.9,centerZ:-1.7,swirl:-1.6});
      p.fur(79,58.5,23.6,17.5,6.1,6.7,0x8c5d3e,ermine,{w:1.88,wave:2.4,centerZ:-1.6});
      p.fur(77,60.6,19.4,15.4,4.1,8.4,0xb18151,ermine,{w:1.7,wave:2.1,centerZ:-1.3,swirl:1.5});
      p.fur(77,62,15.2,12.1,2,7,0x926546,ermine,{w:1.45,wave:2.0,centerZ:-1.1});
      p.flyaways(238,54.2,26,19.71,10.64,4.42,0x6e482f,[0xeabe85,0xb97d48,0x714534,0xcb9252],{w:.88,wave:2.9,centerZ:-1.65,swirl:2});
      p.flyaways(280,57.41,25.41,18.32,9.17,6.4,0x805233,ermine,{w:.81,wave:2.67,centerZ:-1.51,swirl:1.88});
      p.flyaways(285,60.81,22.17,17.73,7.53,8.8,0x9f7145,ermine,{w:.69,wave:2.21,centerZ:-1.32,swirl:2.55});
      p.flyaways(200,62.14,18.41,14.13,3.45,8.19,0xae8050,ermine,{w:.74,wave:2.01,centerZ:-1.24,swirl:2.79});
      p.flyaways(154,62.8,15.63,11.72,1.44,6.44,0x764431,ermine,{w:.91,wave:1.9,centerZ:-1.45,swirl:1.65});
      // Dyed wool wraps the neck. The loose lengths are animated separately.
      p.lathe([[56,13.2,12.1,0x5e0b10],[57.3,16.5,13,0xa51a11],[59.7,17.7,14.5,0xe32b0f],
        [62,16.8,13.9,0x9b100d],[62.6,17,14.5,0xe62b11],[65.1,15.5,13.7,0xff4021],
        [65.8,11.3,10.3,0xb9180a]],30,(v,a,i)=>{
          v[1]+=2.1*sin(a+.7*i)+.41*cos(a*4)-1.1*cos(a);
          v[2]+=.6;return rand(.88,1.08);
        });
      p.blob([10,62,-13.9],[6.4,5,5.3],0xb91812,9,5,folds);
      p.line([[7,64,-15],[11,65.3,-16],[13.5,64,-16.8],[15,61,-15]],[.42,1.7,1.5,.22],0xf23516,6);
      return p.mesh(body,"Sable parka & hood");
    }
    parka();

    function makeSkirt(){
      const p=new Part();
      p.hairs=[];
      p.lathe([[-27,28.2,23.8,0x2a1e25],[-22,28.8,22.6,0x49302b],
        [-17,27.6,21.8,0x5f3726],[-10,25,20.4,0x5c3529],[-4,24,18.9,0x503026],
        [3,22.5,17.2,0x703e27],[10,19,14.1,0x331f23]],48,(v,a,i)=>{
          const p=sin(a*9+.25*i)+sin(a*6-.42*i);
          v[0]*=1+.039*p;v[2]*=1+.043*p;
          v[1]+=(6-i)*(.55*sin(a*5+.2*i)+1.25*cos(a));
          return .92+p*.15;
        },false);
      p.fur(86,-20,28,23,9,3,0x342328,darkFur,{w:2.38,wave:6.5,swirl:2});
      p.fur(82,-16,27.6,22.6,10,3.8,0x51322c,seal,{w:2.7,wave:6.2,swirl:-1});
      p.flyaways(193,-20,28,23,11.2,4.7,0x45262b,[0x734126,0x563125,0x41303a,0x97552d],{w:1.12,wave:6.2,swirl:3.4});
      p.flyaways(158,-14,27,22,10.81,4.8,0x713c2a,seal,{w:1.22,wave:5.7,swirl:-2});
      // One asymmetrical outer panel, edged in winter hare.
      const edge=a=>-8-8*sin(a+.2)+4*cos(a-.6);
      p.lathe([[0,26.9,21.7,0x3e2725],[.7,27,21.9,0x9b643c],[2,26.6,21.3,0x75432b],
        [6,24.5,20,0x8d4c2b],[10,21,16.6,0x63321e],[13,19.8,14.9,0x412224]],48,(v,a,i)=>{
          v[1]=mix(edge(a),11,[0,.05,.2,.5,.85,1][i]);
          const f=cos(a*6-.3*i);
          v[0]*=1+.03*f;v[2]*=1+.04*f;
          return .98+.19*f;
        },false);
      p.fur(87,.5,26.5,21.5,5,2.4,0x6a422e,[0xc48a52,0xb88559,0xc38349,0xe0b97e,0x815332],{
        w:1.8,swirl:-1.7,shape:(v,t,a)=>{v[1]+=edge(a);t[1]+=edge(a);}
      });
      p.flyaways(229,1.4,26.45,21.41,6.5,3.11,0x88552e,[0xdfac6a,0xf7cf8e,0xaa743c,0xcf985d,0x8f5738],{
        w:.92,swirl:-2.4,shape:(v,t,a)=>{v[1]+=edge(a);t[1]+=edge(a);}
      });
      const mesh=p.mesh(rig,"Split travelling coat");
      const g=mesh.geometry,pos=g.attributes.position,norm=g.attributes.normal;
      const points=pos.array.slice(),normals=norm.array.slice(),weights=[];
      const offsets=new Float32Array(points.length);
      // Drive each tuft as a unit. Its tip must never stretch across the
      // transition between the knee panel and the free part of the skirt.
      for(const [first,count,base] of p.hairs){
        for(let k=0;k<count;k++)for(let j=0;j<3;j++){
          const i=(first+k)*3+j;
          offsets[i]=points[i]-base[j];
          points[i]=base[j];
        }
      }
      pos.setUsage(T.DynamicDrawUsage);norm.setUsage(T.DynamicDrawUsage);
      for(let i=0;i<points.length;i+=3){
        const x=points[i],y=points[i+1],z=points[i+2];
        weights.push(smooth((x+10)/20),smooth((10-y)/28),z>0?1:-1);
      }
      g.boundingSphere.radius+=30;
      function swingCoat(right,left,t,m,lean){
        const dest=pos.array,N=norm.array;
        const sr=-sin(right),cr=cos(right),sl=-sin(left),cl=cos(left);
        for(let i=0;i<points.length;i+=3){
          const a=weights[i],b=weights[i+1],f=weights[i+2];
          const x=points[i],y=points[i+1]-5,z=points[i+2];
          const leg=mix(right,left,a);
          const angle=lean*(1-b)*.64+(.24*leg+.42*(leg*f<0?leg:0))*b;
          const c=cos(angle),s=sin(angle);
          const flap=(.48+1.48*m)*b*sin(.21*x+6.4*t+f);
          let dy=5+y*c-z*s*.51+flap*.34,dz=y*s+z*c+flap;
          // A soft collision against each thigh keeps the leading knee
          // underneath its coat panel, including a deep crouch and sprint.
          if(z>0){
            const r=smooth((x+31)/15)*smooth((7-x)/11);
            const l=smooth((31-x)/15)*smooth((x+7)/11);
            const shell=13.9+.17*(z-17)+.062*y+.41*sin(.41*x+.12*y);
            const dr=max(0,shell-dy*sr-dz*cr)*r*smooth(sr*2.4);
            const dl=max(0,shell-dy*sl-dz*cl)*l*smooth(sl*2.4);
            const w=.951*smooth(z/7);
            dy+=max(dr*sr,dl*sl)*w;
            dz+=max(dr*cr,dl*cl)*w;
          }
          dest[i]=x+offsets[i];
          dest[i+1]=dy+offsets[i+1]*c-offsets[i+2]*s;
          dest[i+2]=dz+offsets[i+1]*s+offsets[i+2]*c;
          N[i]=normals[i];N[i+1]=normals[i+1]*c-normals[i+2]*s;
          N[i+2]=normals[i+1]*s+normals[i+2]*c;
        }
        pos.needsUpdate=norm.needsUpdate=true;
      }
      return {skirt:mesh,swingCoat};
    }
    const {skirt,swingCoat}=makeSkirt();

    function pack(){
      const p=new Part();
      // Oiled hide satchel at the small of the back.
      p.lathe([[-11.4,9,3.8,0x2e1c1e],[-10,11.8,5.7,0x5c2f21],[-7.8,13.3,6.4,0x81442a],
        [2,13.5,6.7,0x90512e],[7.2,12,5.8,0x6e3a25],[9,10,4,0x422325]],18,(v,a,i)=>{
          v[1]+=.54*sin(a*3);v[2]*=1.1-.1*cos(a*4);return .92+.1*sin(a+i);
        });
      p.lathe([[-1,11.3,6.9,0x4b251a],[.2,13.4,7.2,0x64301b],[1,13.8,7.4,0xc4763a],
        [7.4,13,6.9,0xae6538],[9.1,11.2,5.1,0xb37845],[9.9,9,2.8,0x69361f]],19,(v,a,i)=>{
          v[1]+=cos(a)*2.2-.46*cos(a*3);v[2]*=1.15-.15*cos(a*4);return .9+.16*sin(a*3+i*.25);
        },false);
      for(const s of [-1,1]) {
        const x=s*7.2;
        p.line([[x,-10,-4.5],[x,-6,-6],[x,-2,-6.6],[x,1,-8],[x,7,-7.7],[x,9.4,-4],[x,10,4]],
          1.8,0x452421,6,.41,[1,0,0]);
        p.line([[x-1.4,-5,-6.9],[x+1.5,-5,-6.9],[x+1.5,-2,-7.5],[x-1.4,-2,-7.5],[x-1.4,-5,-6.9]],.43,0xdcac68,4);
        p.blob([x,2,-8.7],[.73,.78,.42],0xedc983,6,3);
      }
      const base=[0,2.7,-8.1];
      p.line([[0,-.5,-8.1],[3.2,2.7,-8.1],[0,6.1,-8],[-3.2,2.7,-8.1],[0,-.5,-8.1]],.59,0xf2c47e,5);
      p.blob(base,[1.2,1.76,.65],0xaa2617,7,3);
      // Hand-sewn seam around the flap.
      const stitch=[];
      for(let j=0;j<=27;j++){
        const a=-1.09+2.18*j/27;
        const y=1.37-2*cos(a)+.46*cos(3*a);
        const z=-7.68*cos(a)*(1.15-.15*cos(a*4));
        stitch.push([13.9*sin(a),y,z]);
      }
      for(let j=0;j<stitch.length-1;j+=2)
        p.line(stitch.slice(j,j+2),.22,0xe8b867,4);
      p.line(stitch.map(([x,y,z])=>[x,y-1.27,z+.39]),.46,0x69351d,5);
      // A rolled sleeping skin and two dark ties across the top of the pack.
      p.line([[-16.4,12,0],[-14,12,-1],[-10.5,12,-1],[-8.3,12,-1],[0,12,-1],
        [7.6,12,-1],[10.7,12,-1],[14,12,-1],[16.2,12,-1]],
        [4.35,4.9,4.5,3.8,4.8,4,4.2,5.1,4.9],i=>[0xae7141,0xc5844c,0x9b6135,0x805333,0xb97747,0x804021,0x9e5833,0xd09858,0xaa6f40][i],12,1.1,[0,1,0],true);
      for(const s of [-1,1]){
        const path=[];
        for(let i=0;i<28;i++){
          const a=i*.69,r=.42+i*.13;
          path.push([s*16.3,12+r*cos(a),-1+r*sin(a)]);
        }
        p.line(path,.43,0x663623,4);
        p.line([[s*7.4,12,-1],[s*9.6,12,-1]],4.58,0x432321,10,1.12,[0,1,0]);
      }
      p.line([[-13,10,-5.04],[-6.3,10.76,-5.18],[.4,10.75,-6.02],[7.14,10.36,-5.42],[15.1,10.52,-5.92]],
        [.23,.61,.56,.62,.33],0x794320,6);
      const bag=p.mesh(body,"Bedroll & satchel");
      bag.position.set(4,23,-18.7);bag.rotation.set(0,-.09,-.09);

      const q=new Part();
      q.lathe([[-10,4.7,4,0x382028],[-8,6.2,5.1,0x633220],[-4,6.6,5.8,0x8c4829],
        [3,7.1,6,0xa16130],[6,5.2,5.2,0x754126],[8,4.2,3.6,0x462a21],[10,5.1,4.9,0x955730]],10,folds);
      q.band(6.4,8.1,5.45,4.9,0xdfab5f,11);
      for(const s of [-1,1]){
        q.line([[-5,8,s*1.2],[-8,4,s*2.3],[-9,-2,s*3],[-9,-8,s*5.1]],[.62,.68,.62,.41],0x3d2322,5);
        q.line([[-9,-5,s*4.1],[-9,-8,s*5.1],[-9.4,-11,s*6.6],[-10,-13,s*7.1]],
          [.61,1.09,.8,.08],0xe7c17e,7);
      }
      const flask=q.mesh(body,"Flint pouch");
      flask.position.set(-21,3,-5);
      return {bag,flask};
    }
    const gear=pack();
    function leg(side) {
      const thigh=new Part(),shin=new Part(),shoe=new Part();
      thigh.lathe([[-46,4.5,5.6,0x231f27],[-43,7.3,7.2,0x423238],[-38,8.5,8.9,0x493335],
        [-35,8.3,8.8,0x2b2128],[-32,9.5,9.8,0x513830],[-26,9.2,10,0x54362b],
        [-20,10.3,10.9,0x412d32],[-6,11.4,11.5,0x30202a],[4,9,9.2,0x321f25]],14,folds);
      thigh.fur(32,-27,9.5,9.6,7.9,1.5,0x382427,darkFur,{w:1.89,swirl:.3});
      shin.lathe([[-43,3.21,3.31,0x432c24],[-41,5.4,5.55,0x553429],[-38,6.9,7.1,0x6c3a25],[-35,6.6,6.8,0x543327],
        [-29,6.3,6.9,0x653927],[-23,6.5,7.4,0x7c4425],[-17,7.7,7.9,0x995229],
        [-11,7.9,8.9,0x5c2e22],[-8,8.2,8.9,0x432324],[-4,7.5,8.1,0x322129],[0,7.4,7.5,0x412e2d],
        [4,6.3,6.8,0x3a2b2b]],14,folds);
      shin.lathe([[-16,7.9,8.5,0x422422],[-14.5,9.4,9.2,0x794733],[-10.5,9.9,9.8,0xc08c60],
        [-9.1,9.2,9.7,0xe0b06e],[-8.6,7.3,8.3,0x956237]],14,folds);
      shin.fur(39,-10.6,9.3,9.65,5.6,1,0xbb7847,ermine,{w:1.71});
      shin.flyaways(84,-10.2,9.27,9.62,6.46,1.92,0xbb7847,ermine,{w:.71,swirl:1.12});
      for(let s of [-1,1]){
        const path=[];
        for(let k=0;k<=33;k++){
          const a=s*(.47+k*.27),y=-15-k*.68,r=7.94-k*.047;
          path.push([sin(a)*r,y,cos(a)*(r+.71)]);
        }
        shin.line(path,1.44,0x39211d,5,.49,[0,1,0]);
        shin.line(path.map(([x,y,z])=>[x*1.07,y+.14,z*1.07]),1.01,s<0?0xca8243:0xe4a656,5,.5,[0,1,0]);
      }
      shin.band(-36,-33.6,7.5,7.7,0x4d2820,13);
      shin.band(-35.6,-34.7,7.55,7.75,0xb5723c,13);
      // Rolled moccasin toe and rawhide welt. The sole rests at -9.5.
      const width=(v,a,i)=>{
        v[0]*=.93+.11*cos(a)+.12*(1-abs(cos(a)));
        if(i<3)v[1]+=.7*max(0,abs(cos(a))-.85)*6;
        return .95+.12*sin(a*4);
      };
      shoe.lathe([[-9.5,7.55,13.8,0x281b20,0,5],[-8.9,8,14.5,0x422322,0,5],
        [-7.2,8.1,14.6,0x633323,0,5],[-6.8,8,14.5,0xba7341,0,5],
        [-5.6,7.9,14.3,0x80502e,0,5],[-3.1,7.7,13.5,0xa96636,0,4.8],
        [-1.1,7.6,12.1,0x8d4e29,0,3.9],[1.2,7.2,9.3,0x633021,0,1.6],
        [4.1,7.67,7.82,0x5c3828,0,.32],[6.4,7.27,7.41,0x83502e,0,.21],[7.1,6.12,6.28,0x583325]],16,width);
      shoe.band(-.1,1.9,8.04,10.4,0x61402d,18,(v,a)=>{v[2]+=2.7;v[1]-=cos(a)*1.97});
      shoe.band(1.18,1.78,8.16,10.51,0xc3854a,18,(v,a)=>{v[2]+=2.7;v[1]-=cos(a)*1.97});
      shoe.line([[-6,-2,12],[-5,-2.3,15],[0,-2.5,17.3],[5,-2.3,15],[6,-2,12]],.57,0xdf9d54,5);
      return {
        side,
        thigh:thigh.mesh(rig,"Trousers"),
        shin:shin.mesh(rig,"Buckskin gaiters"),
        shoe:shoe.mesh(rig,"Moccasins")
      };
    }
    const legs=[leg(-1),leg(1)];
    const feet=legs.map(l=>{
      const foot=group(l.shoe,l.side===-1?"Right sole":"Left sole");
      foot.position.set(0,-9.5,5);
      foot.scale.setScalar(100);
      return foot;
    });

    function arm(side){
      const upper=new Part(),lower=new Part(),glove=new Part();
      upper.lathe([[-34,5.1,5.4,0x301d21],[-31,7,7.3,0x6e3a28],[-28,7,7.6,0x76422d],
        [-25,7.7,8.1,0x633223],[-23,7.4,7.7,0x472421],[-19,8.2,8.8,0x7f472a],[-15,9,9.3,0x683427],
        [-12,8.9,10.2,0x472a24],[-6,9.5,10.8,0x7c4128],[0,9.4,10.2,0x754529],[5,7.2,7.1,0x653122],
        [8,3,3.8,0x432521]],14,folds);
      upper.fur(46,-5,9,10,10,2.6,0x5e3322,seal,{w:2.14,swirl:-side*1.5});
      upper.fur(39,1,8.9,9,8.2,2.7,0x9c6336,[0xbe7c3f,0x906541,0x714624,0x954f2b,0xad7041],{w:2.15});
      upper.flyaways(95,-2,9.5,9.35,10,3.8,0x834223,seal,{w:.92,swirl:-side*2.3});
      upper.flyaways(67,-8.2,9,9.7,8.6,2.23,0x6e3620,seal,{w:.81,swirl:2.1});
      upper.band(-24,-21,8.5,8.7,0xb67640,15,(v,a)=>{v[1]+=1.9*cos(a+side*.4);});
      lower.lathe([[-29.5,3.82,4.14,0x552b25],[-26,4.8,5.6,0x3d2322],[-23,5.4,5.5,0x5d311f],[-20,5.5,6,0x703d26],[-11,6.3,6.9,0x9f5b2a],
        [-7,6.8,7.3,0x48302a],[-4,7.4,7.6,0x5f3323],[0,6.9,7.2,0x6e412b],[4,5.3,5.6,0x5e3223]],
        13,folds);
      for(let k=0;k<3;k++){
        const y=-19+4.7*k,r=6.1+.49*k;
        lower.band(y,y+1.85,r,r+.4,k===1?0xc38949:0x512b1f,12,(v,a)=>{v[1]+=cos(a)*1.7});
      }
      lower.fur(31,-19.8,5.7,6,5.5,1.55,0x7b4c2f,ermine,{w:1.54,wave:.8});

      let curl=null;
      if(side<0){
        // The right fist encloses the shaft. Each knuckle is modelled.
        glove.blob([-1.3,-1.8,-1.7],[5.5,6.55,5.2],0x592b1d,10,6);
        glove.blob([-1.2,-.2,1.25],[4.3,5.49,4.4],0x945632,10,5);
        for(let k=0;k<4;k++){
          const y=3.92-2.5*k,d=1-.067*k;
          glove.line([[-4.5*d,y,-.2],[-4.3*d,y+.38,3.7],[-1.7*d,y+.1,5.1],
            [2.4*d,y-.3,4.6],[4*d,y-1,1.5]], [1.62,1.71,1.55,1.35,.71],i=>[0x532b21,0x9a572e,0xb5743d,0x8d4c28,0x632e20][i],6,1,[0,1,0]);
        }
        glove.line([[0,-3,-4.2],[3.5,.3,-3.6],[4.8,3.1,-.8],[4.4,4.7,1.4],[2.6,4.9,2.5]],
          [2.9,2.95,2.4,1.87,.81],0xb26d36,7);
      }else{
        // The free hand cups around the mouth or reaches out towards a
        // track. Both sets of rings use the same index order and UVs.
        function fingers(b,open){
          b.blob([0,1.3,0],[4.6,5.7,5],0x80432a,10,6);
          for(let k=0;k<4;k++){
            const z=3.55-2.36*k,h=5.8-.44*k,L=[8.9,9.67,9.27,7.71][k];
            const relaxed=[[2.8,1.3,z],[2.6,-2.3,z],[1.33,-h,z-.24],
              [-1.87,-h-.48,z+.13],[-2.57,-3.41,z+.41],[-2.53,-3.13,z+.41]];
            const reach=[[2.8,1.3,z],[2.65,-2.76,z*1.07],[2.11,-L*.61,z*1.10],
              [1.36,-L*.88,z*1.13],[.77,-L,z*1.145],[.57,-L-.39,z*1.155]];
            b.line(open?reach:relaxed,[1.56,1.59,1.43,1.24,.96,.16],
              i=>[0x6a361f,0x9b5629,0x994922,0x864629,0x733421,0x4c2123][i],7,1,[0,0,1],true);
          }
          b.line([[-1,3.6,2.4],[-2.6,1.4,4.44],[-3.2,-1.3,open?5.13:4.64],
            [-3.1,-3.1,open?5.34:2.2],[-2.76,-3.42,open?5.31:2.18]],
            [2.25,2.38,1.96,1.14,.22],0xa6572d,7);
        }
        fingers(glove,false);
        const spread=new Part();
        fingers(spread,true);
        let current=0;
        const closed=glove.p;
        curl=(g,t)=>{
          if(t===current)return;
          const pos=g.attributes.position;
          for(let i=0;i<closed.length;i++)
            pos.array[i]=mix(closed[i],spread.p[i],t);
          pos.needsUpdate=true;g.computeVertexNormals();current=t;
        };
      }
      const hand=glove.mesh(rig,"Winter glove");
      if(curl){
        hand.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
        hand.geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
        hand.geometry.boundingSphere.radius+=5;
      }
      return {side,upper:upper.mesh(rig,"Shoulder pelt"),lower:lower.mesh(rig,"Vambrace"),hand,curl};
    }
    const arms=[arm(-1),arm(1)];
    const torch=group(arms[0].hand,"Torch fire");
    torch.position.set(.23,34.8,.5);
    torch.scale.setScalar(100);
    {
      const p=new Part();
      p.line([[-1,-28,1],[-1.1,-24,.6],[.4,-18,-.5],[-.3,-6,.2],[0,2,0],[.2,9,.1],[-.6,19,.7],[.7,27,.04],[0,31,.7]],
        [.24,1.39,1.43,1.8,1.81,1.83,1.97,2.47,2.63],
        i=>[0xe1b579,0x62412c,0x59331c,0x774426,0x6f3c1c,0x7b4426,0x9d5a2e,0x3d201c,0x271616][i],9);
      for(let i=0;i<8;i++){
        const a=i*TAU/8,x=sin(a),z=cos(a);
        p.line([[x*1.4,22,z*1.4],[x*3.1,28,z*3.1],[x*3.7,32,z*3.7],
          [x*4.1,rand(34,37.5),z*4.1]],[1.16,1.92,1.82,.38],
          i=>[0x75341b,0x351719,0x512018,0xff9a2d][i],5);
      }
      p.lathe([[22,2.83,2.83,0x7b3f1a],[25,3.94,3.94,0x622a13],[29,4.73,4.73,0x522115],
        [32,4.45,4.45,0x792415],[34,3.81,3.81,0xc2481d]],11,(v,a)=>{v[1]+=.71*cos(3*a)});
      const cord=[];
      for(let i=0;i<=45;i++){
        const r=3.1+i*.047;
        cord.push([sin(i*.49)*r,23.6+i*.16,cos(i*.49)*r]);
      }
      p.line(cord,.97,i=>i<11?0xa35121:0x492220,4);
      p.band(17.7,20.9,2.4,2.4,0xcf2815,10,(v,a)=>{v[1]+=sin(a)*1.4;v[0]-=.4;v[2]+=.42;});
      p.band(-20,-16,1.86,1.9,0xb98040,9,(v,a)=>{v[1]+=.54*cos(a)});
      p.mesh(arms[0].hand,"Pitchwood torch");
    }

    function face(){
      const p=new Part(),eyes=new Part(),h=new Part(),eyelids=[];
      // Bony brow ridge, high cheekbones, tapered jaw and undercut chin.
      const faceRows=[
        [-10.41,2.39,3.61,0x682f24,0,5.2],[-9.68,4.37,6.63,0xa25433,0,3.52],
        [-8.1,5.86,8.06,0xb8633c,0,2.55],[-6.9,6.83,8.7,0xa35837,0,1.91],
        [-5.4,7.27,9.32,0xb06541,0,1.65],[-3.3,8.31,9.84,0xb15e3b,0,1.04],
        [-1.34,8.83,10.2,0xcc7650,0,.43],[.13,8.72,10.1,0xa55236,0,.14],
        [1.44,8.71,9.9,0x853d29,0,.34],[2.93,9.1,10.66,0xc57047,0,.25],
        [5.6,9.3,10.79,0xbc6944,0,-.14],[7.7,9.24,10.63,0x9c5638,0,-.57],
        [10.1,8.1,9.41,0x3b2223,0,-.84],[12.54,5.3,5.65,0x55241c],[13.2,1.5,2.3,0x311b1d]
      ];
      // Concentrate rings across the facial plane. The nose bridge,
      // nostrils, lip volumes and cheeks belong to one continuous surface.
      function gauss(x,y,w) {const a=(x-y)/w;return Math.exp(-a*a);}
      const ridge=[
        [-4.28,0,1],[-3.95,.07,.8],[-3.69,.35,.68],[-3.49,.72,.73],
        [-3.31,1.22,.73],[-3.09,1.66,.88],[-2.81,2.34,1.01],
        [-2.53,2.53,1.09],[-2.23,2.46,1.06],[-1.84,2.21,.99],[-1.34,1.97,.94],
        [-.51,1.77,.92],[.13,1.64,.91],[.88,1.44,.93],[1.44,1.24,.96],
        [2.19,.85,1.11],[2.93,.36,1.33],[3.67,.12,1.76],[5.6,0,1]
      ];
      function between(row,y){
        let i=0;
        while(i<row.length-2&&row[i+1][0]<y)i++;
        const a=row[i],b=row[i+1];
        return [a,b,sat((y-a[0])/(b[0]-a[0]))];
      }
      function profile(y){
        const [a,b,t]=between(faceRows,y),[c,d,u]=between(ridge,y);
        return {y,rx:mix(a[1],b[1],t),rz:mix(a[2],b[2],t),cz:mix(a[5]||0,b[5]||0,t),
          col:lerp(rgb(a[3]),rgb(b[3]),t),bridge:mix(c[1],d[1],u),span:mix(c[2],d[2],u)};
      }
      const expression=x=>-5.78+.136*(x/2.74)**2+.052*x;
      function front(F,a){
        const {y,rx,rz,cz,bridge,span}=F;
        const x=rx*sin(a),q=abs(x),c=cos(a);
        let z=cz+rz*c;
        if(c<=0)return [x,y,z];
        z+=c*(1-c)*(2.1+1.3*smooth((y+5.4)/2.1));
        z+=.63*sin(a*2)**2*gauss(y,-.77,1.8);
        z+=bridge*gauss(q,0,span)+1.01*gauss(q,1.21,.59)*gauss(y,-2.94,.57)
          -.22*gauss(q,.98,.39)*gauss(y,-3.28,.22);
        const lip=y-expression(x);
        const upper=gauss(lip,.29-.11*gauss(q,0,.48),.28);
        const lower=gauss(lip,-.41,.31);
        z+=gauss(q,0,2.7)*(.51*upper+.66*lower+.15*gauss(lip,.1,1.42));
        z+=.076*gauss(q,.41,.29)*gauss(y,-4.37,.92);
        z-=.148*gauss(y,-7.08,.52)*gauss(q,0,2.42);
        return [x,y,z];
      }
      function surface(x,y,dz=.06){
        const F=profile(y),v=front(F,Math.asin(x/F.rx));
        v[2]+=dz;
        return v;
      }
      const rows=[-10.41,-9.68,-8.1,-7.38,-6.9,-6.55,-6.21,-5.94,-5.76,
        -5.52,-5.36,-5.08,-4.7,...ridge.map(k=>k[0]),7.7,10.1,12.54,13.2];
      const sides=86;
      for(const y of rows){
        const F=profile(y);
        for(let j=0;j<sides;j++){
          const r=TAU*j/sides,a=r-.743*sin(r),v=front(F,a),q=abs(v[0]);
          let col=F.col,value=.94+.07*cos(a*2)+.04*sin(a*3);
          if(cos(a)>0){
            const socket=gauss(q,3.65,2.75)*gauss(y,.93,1.39);
            const nose=gauss(q,.99,.5)*gauss(y,-3.27,.26);
            const mouth=gauss(q,0,2.68)*gauss(y-expression(v[0]),0,.58);
            const bridge=gauss(q,0,.51)*gauss(y,-1.26,2.73);
            value*=1-.22*socket-.71*nose+.23*bridge;
            col=lerp(col,rgb(0x93322a),mouth);
            col=lerp(col,rgb(0xd9794c),.43*gauss(q,0,1.6)*gauss(y,-2.43,.82));
            const temple=smooth((y-5.4+q*.067)/1.2)*smooth((q-5.8)/1.45);
            col=lerp(col,rgb(0x2b2226),max(temple,smooth((y-7.2)/1.45)));
          }
          p.pt(v,col,value);
        }
      }
      p.rows(sides,rows.length);p.caps(0,sides,rows.length,true,true);
      for(const s of [-1,1]){
        p.blob([s*8.87,-1.13,-.94],[1.75,2.88,1.73],0x9e5134,9,5);
        const nostril=[[.59,-3.32],[.88,-3.24],[1.09,-3.21],[1.39,-3.28]].map(([x,y])=>surface(x*s,y,.038));
        p.line(nostril,[.021,.092,.104,.02],0x4f211f,6,.68,[0,1,0]);
        // Hand-painted ochre follows the cheek's actual curvature.
        function cheek(a,y){
          return add(front(profile(y),s*a),[.078*sin(a)*s,0,.081*cos(a)]);
        }
        for(let k=0;k<2;k++){
          for(let j=0;j<=16;j++){
            const t=j/16, a=mix(k ? .419 : .278,k ? .96 : 1.25,t);
            const y=k?-3.81+t*1.82:-2.61+t*1.91;
            const w=(k ? .26 : .6)*(.61+.52*sin(PI*t))*rand(.84,1.12);
            for(const d of [-1,0,1])
              p.pt(cheek(a,y+w*d),k?0xc33e1d:0x872410,rand(.82,1.33));
          }
          p.rows(3,17,false);
        }
        const brow=[[1.29,2.31],[1.64,2.42],[2.72,2.63],[3.94,2.91],[5.15,3.06],
          [6.28,2.94],[7.24,2.58]].map(([x,y])=>surface(x*s,y+s*.134,.126));
        p.line(brow,[.071,.39,.44,.43,.338,.205,.034],0x2e181c,7,.52,[0,1,0]);
        // One convex lid profile projects the whites, irises and pupils.
        // Occluding the iris at the lid stops the eye protruding in profile.
        const upper=[],lower=[],top=[],bottom=[],start=eyes.p.length;
        function lens(x,r,d=0){
          const t=(x-1.39)/4.94,k=max(0,sin(t*PI))**.76;
          const y=.092+t*.48+.045*sin(2*PI*t)+r*(.676*k+.015);
          const z=10.48+.31*t-1.94*t*t+.39*k*(1-.57*r*r);
          return [x*s,y,z+d];
        }
        for(let i=0;i<=20;i++){
          const t=i/20,k=sin(t*PI)**.79,x=1.39+t*4.94;
          for(let j=0;j<=8;j++) {
            const q=j/4-1;
            eyes.pt(lens(x,q),0xe7cbaa,(.63+.31*k)*(1-.33*q*q-.19*q));
          }
          upper.push(lens(x,1,.085));lower.push(lens(x,-1,.071));
          top.push(.044+.193*k+.058*t);
          bottom.push(.023+.103*k);
        }
        eyes.rows(9,21,false);
        const iris=3.665;
        function inlay(radius,ymax,dy,height,col){
          for(let j=0;j<=12;j++){
            const r=mix(-1,1,j/12),y=r*.68-dy;
            const w=sqrt(max(.004,1-y*y/(ymax*ymax)))*radius;
            for(let i=-2;i<=2;i++) {
              const v=lens(iris+w*i*.5,r,height);
              eyes.pt(v,col,(1.18-.38*r)*(1-.052*i*i));
            }
          }
          eyes.rows(5,13,false);
        }
        inlay(.799,.894,.06,.043,0x2c1817);
        inlay(.71,.81,.054,.093,0x754326);
        inlay(.481,.578,.08,.136,0x1b1213);
        eyes.blob(lens(iris-s*.184,.34,.189),[.136,.14,.063],0xfff7db,7,4);
        upper.push([s*6.81,.87,8.43]);top.push(.012);
        const lash=eyes.p.length;
        eyes.line(upper,top,0x291317,6,.8,[0,1,0]);
        eyelids.push([start,lash,eyes.p.length]);
        eyes.line(lower,bottom,0x6e3b2d,5,.89,[0,1,0]);
      }
      // A fine irregular seam follows the softened volume of the lips.
      const seam=[],lipWidths=[],highlight=[];
      for(let i=0;i<=28;i++){
        const x=mix(-2.76,2.76,i/28),y=expression(x);
        seam.push(surface(x,y-.007*cos(x*3.5),.122));
        lipWidths.push(.029+.072*sin(PI*i/28)**.5);
        if(abs(x)<1.13)highlight.push(surface(x,y-.36,.036));
      }
      const lips=p.p.length;
      p.line(seam,lipWidths,0x3f1719,6,.67,[0,1,0]);
      const gloss=p.p.length;
      p.line(highlight,highlight.map((p,i)=>.017+.05*sin(i*PI/(highlight.length-1))),0xb36843,5,.65,[0,1,0]);
      const faceMesh=p.mesh(head,"Face & ochre");
      // Flex the lower jaw from the hinge below the ears. The dark seam
      // between the lips opens with the jaw as the left hand comes up.
      const skin=faceMesh.geometry.attributes.position;
      skin.setUsage(T.DynamicDrawUsage);
      const jaw=[];
      for(let i=0;i<skin.array.length;i+=3){
        const x=skin.array[i],y=skin.array[i+1],z=skin.array[i+2];
        if(y>-4.37||z<0)continue;
        let w=smooth((expression(x)+.18-y)/.64)*smooth(z/8);
        let dx=0,dy=-.083*z*w,dz=.071*(y+1.7)*w;
        if(i>=lips&&i<gloss){
          const a=TAU*((i-lips)/3%6)/6,arc=sat(1-(x/2.76)**2);
          dx=-x*.14;dy=(.624*cos(a)-.496)*arc-.211*(1-arc)-.055*x;
          dz=.086*arc-.21*max(0,-cos(a))*arc-.11*(1-arc);
        }
        jaw.push([i,x,y,z,dx,dy,dz]);
      }
      let lastOpen=0;
      function speak(amount){
        if(amount===lastOpen)return;
        lastOpen=amount;
        for(const [i,x,y,z,dx,dy,dz] of jaw){
          skin.array[i]=x+dx*amount;
          skin.array[i+1]=y+dy*amount;skin.array[i+2]=z+dz*amount;
        }
        mouth.position.y=-5.6-.51*amount;
        skin.needsUpdate=true;
      }
      const lids=eyes.mesh(head,"Eyes");
      const vertices=lids.geometry.attributes.position,open=vertices.array.slice();
      vertices.setUsage(T.DynamicDrawUsage);
      const blinkData=new Float32Array(open.length);
      for(const [start,lash,end] of eyelids){
        for(let i=start;i<end;i+=3){
          const t=sat((abs(open[i])-1.39)/4.94),k=sin(t*PI)**.76;
          const centre=.092+t*.48+.045*sin(2*PI*t),r=.676*k+.015;
          blinkData[i]=centre;
          blinkData[i+1]=r;
          blinkData[i+2]=k;
        }
      }
      // Slide the upper lid across a fixed iris, preserving pupil size.
      let previous=0;
      function blink(q){
        if(q===previous)return;
        const P=vertices.array;
        for(const [start,lash,end] of eyelids){
          for(let i=start;i<lash;i+=3){
            const centre=blinkData[i],r=blinkData[i+1],k=blinkData[i+2];
            const boundary=centre+r*(1-2*q);
            const clipped=max(0,open[i+1]-boundary);
            P[i+1]=open[i+1]-clipped;
            P[i+2]=open[i+2]-.24*clipped*k;
          }
          for(let i=lash;i<end;i+=3){
            const r=blinkData[i+1],k=blinkData[i+2];
            P[i+1]=open[i+1]-2*r*q;
            P[i+2]=open[i+2]+k*q*(.32+.48*(1-q));
          }
        }
        previous=q;vertices.needsUpdate=true;
      }
      // Directional locks: a side part, pinned crown, and loose swept layers.
      // Keeping the roots on the scalp avoids the seam of a hinged hair cap.
      h.blob([0,3.4,-2.68],[10.52,11.2,12.83],0x211d25,24,14,(v,a,i)=>{
        if(v[2]>0&&v[1]<8)v[2]-=.42*(8-v[1]);
        return rand(.83,1.16);
      });
      const dark=[0x27222a,0x32262a,0x30232b,0x281f27,0x302831,0x392b2b,0x3c2c2a];
      const glint=[0x4d3731,0x473632,0x584138,0x443034,0x332732,0x38272a];
      // Cubic interpolated profiles allow a curved silhouette at close range.
      function lock(b,control,col,steps=2,axis=[1,0,0],aspect=.54,segments=5) {
        const pts=[],widths=[];
        for(let i=0;i<control.length-1;i++){
          const a=control[max(0,i-1)],p=control[i],q=control[i+1],c=control[min(control.length-1,i+2)];
          for(let j=0;j<steps;j++){
            const t=j/steps,x=t*t,z=x*t;
            const point=p.map((v,k)=>v+(q[k]-v)*(3*x-2*z)+
              .5*((q[k]-a[k])*(z-2*x+t)+(c[k]-v)*(z-x)));
            widths.push(max(.024,point.pop()));
            pts.push(point);
          }
        }
        pts.push(control[control.length-1].slice(0,3));widths.push(.03);
        b.line(pts,widths,col,segments,aspect,axis);
      }
      for(let i=0;i<22;i++){
        const u=(i+.31)/22*2-1,x=u*9.7,s=x<1.8?-1:1;
        const v=sqrt(1-.91*u*u),c=rand(.81,1.24),j=rand(-.46,.46);
        const root=x*.83+1.4;
        const path=[
          [root,6.8+1.22*v+j,8.4-3.91*u*u,.32],
          [x*.93+1.29,3.9+8.34*v+j*.55,-1+9.46*v,1.23*c],
          [x+.4,3.6+10.93*v+j*.75,-.48+4.32*v,1.67*c],
          [x-.45,3.55+11.49*v+j,-3.7,1.43*c],
          [x-.68,3.54+9.71*v+j,-3.8-6.3*v,1.69*c],
          [x-.39,2.55+6.45*v+j,-3.52-10.38*v,1.38*c],
          [x*.74,1.61+3.44*v+j,-5.21-10.64*v,1.32*c],
          [x*.42,.52+j,-12.73-3.32*v,.09]
        ];
        lock(h,path,choose(dark),3);
        if(i%3===0)lock(h,path.slice(1).map(([a,b,c,w],k)=>[a+s*.36,b+.77*cos(k*.4-.4),c-.82*sin(k*.47-.35),w*.18]),choose(glint),2);
      }
      h.blob([0,9.08,.18],[9.18,5.04,10.05],0x251b22,22,10);
      for(const s of [-1,1])h.blob([s*5.33,7.63,4.55],[4.11,2.79,3.92],0x2b1d21,10,6);
      // Off-centre fringe, swept to the sides so the gaze remains legible.
      for(const s of [-1,1]){
        const axis=[.55,0,-s*.84];
        for(let j=0;j<5;j++){
          const t=j/4;
          lock(h,[[1.29,11.82,4.12,1.12],[.95+s*1.52,10.94+t*1.18,8.74-t,1.74],
            [s*4.8+.79,8.14+t*2.48,10.31-t*2.44,1.6],[s*7.16+.52,5.77+t*2.94,8.55-t*1.88,1.36],
            [s*9.45,1.5+t*2.71,5.49-t*1.45,.71],[s*9.74,-1.74+t,3.44,.1]],choose(dark),2,axis);
        }
        for(let j=0;j<8;j++){
          const t=j/7,b=rand(-.4,.4),f=1.22*rand(.84,1.28);
          lock(h,[
            [1.32+s*.66,10.53+2*t,5.2-t,1],
            [s*3.56+1.13,9.12+b+2.82*t,8.67-4*t,f*1.34],
            [s*7.53,5.75+b+3.5*t,8.51-8.6*t,f*1.47],
            [s*(9.34+1.63*t),2.41+b+3.76*t,5.14-10.22*t,f*1.57],
            [s*(10.41+.61*t),.2+b+4.74*t,1.66-11.3*t,f*1.41],
            [s*(11.15-2.41*t),-2.8+b+6.83*t,-4.3-9.25*t,f*1.28],
            [s*(10.83-6.32*t),-5.2+b+8.08*t,-10.63-5.94*t,f*.87],
            [s*(9.3-7.62*t),-8.16+b+8.78*t,-16.68-.79*t,.01]
          ],choose(dark),2,axis);
        }
        for(let i=0;i<3;i++){
          const q=i*.64;
          lock(h,[[s*5.72,8.1,6.1,1.2],[s*(7.7+q),4.6,8.11-q,1.45],
            [s*(8.29+q),-.28,6.66-q,1.17],[s*(8.46+q),-5.47,4.73-q,.9],
            [s*(8.02+q),-8.34,4.34-q,.42],[s*(8.62+q),-9.87-q*2,5.71-q,.11]],
            choose(dark),2,axis);
        }
        h.line([[s*10.1,2.8,1.6],[s*10.4,-3.7,2.8],[s*10.35,-8.97,2.85],[s*10.51,-14,3]],
          [1.17,1.31,.81,.26],0x281b21,6);
        for(let k=0;k<3;k++)h.blob([s*10.38,-6.9-k*1.66,2.92],[1.12,1.11,1.1],k===1?0xb62b14:0xf4c589,7,4);
        h.line([[s*10.37,-10.67,2.9],[s*10.51,-12.86,3.09],[s*10.87,-16.2,3.72]],[.47,.99,.12],0xffd994,6);
      }
      lock(h,[[.1,8.9,10.11,1.61],[-1.83,7.62,10.88,1.01],[-4.81,6.52,9.64,.93],
        [-6.62,5.16,8.61,.47],[-7.33,3.14,7.75,.03]],0x2a1f22,3,[0,1,0]);
      lock(h,[[.43,8.21,10.42,.53],[-.81,7.24,11.13,.38],[-3.51,5.87,10.18,.26],
        [-4.67,4.61,9.47,.03]],0x3b2521,3,[0,1,0]);
      // Bone pin and a short tie gather the top layers at the nape.
      h.blob([0,3.15,-15.55],[4.24,3.63,3.46],0x2c2027,10,7);
      h.line([[-3.74,2.52,-16],[-2.77,1.16,-18.05],[0,.67,-18.89],[2.86,1.45,-17.93],[3.7,2.92,-16]],
        [.55,.93,.93,.93,.54],0xc42312,8,.67,[0,1,0]);
      h.line([[-8.51,2.3,-15.7],[-6.64,2.31,-16.21],[-2,2.72,-17.41],[5.72,4.23,-16.31],[8.65,5.34,-15.06]],
        [.06,.48,.72,.83,.34],0xf2cd8e,7);
      h.blob([7.43,4.82,-15.71],[1.26,1.06,.92],0xdd9b46,8,5);
      h.mesh(head,"Windswept hair");
      const layers=[];
      for(const s of [-1,1]){
        const strand=new Part();
        for(let k=0;k<22;k++){
          const a=(k+.15)*1.56/22, x=s*9.8*sin(a), z=6-9.48*cos(a);
          const tip=rand(-18.5,-11.7),j=rand(-.57,.57),w=rand(1.22,2.04);
          lock(strand,[
            [x*.82,1.7,z+1.51,.83],[x*1.02,-2+j,z-1.91,w],
            [x*1.14,-7+j,z-3.68,w],[x*1.17+.86,-10.5+j,z-7.65,w*.82],
            [x*1.17+1.21,tip+1.95,z-12.15,w*.61],[x*1.27+rand(-1.28,3.53),tip,z-rand(14,20),.04]
          ],choose(dark),2,[cos(a),0,s*sin(a)]);
        }
        for(let k=0;k<11;k++){
          const x=s*rand(.7,4.2),y=rand(-10.2,-2.5),z=rand(-24.4,-17.3);
          lock(strand,[[x*.39,1.5,-5.62,1.1],[x+.45,-1.65,-8.29,1.51],
            [x*1.32,-3.48,-12.05,1.3],[x*1.72+.32,y*.84,z*.81,.97],
            [x*1.74+2,y,z,.12]],k%3?choose(dark):choose(glint),2);
        }
        for(let k=0;k<7;k++){
          const x=s*rand(6.1,9.81),y=rand(-14,-4),z=rand(-25,-17);
          lock(strand,[[x*.86,.77,-2.1,.41],[x*1.31,-2.64,-5.2,.42],
            [x*1.44,-6.1,-8.15,.42],[x*1.51,y*.83,z*.76,.28],[x*1.91,y,z,.04]],choose(glint),3,[0,1,0],.81,4);
        }
        const tail=strand.mesh(head,"Loose locks");
        tail.position.set(0,2,-10.4);layers.push(tail);
      }
      return {blink,speak,layers};
    }
    const hair=face();

    // Ochre-dyed wool. The edge stitching, diagonal weave and two guard
    // stripes are authored in material coordinates, never screen space.
    function woven(){
      const width=128,height=1024,pixels=new Uint8Array(width*height*4);
      for(let i=0;i<height;i++)for(let j=0;j<width;j++){
        const u=j/width,v=i/height,k=(i*width+j)*4;
        const selvage=min(u,1-u),y=v+.008*cos(u*TAU);
        const edge=smooth((selvage-.008)*44);
        const thread=.83+.11*sin(3.06*j+1.6*i)+.036*cos(.74*j+.19*i)+rand(-.045,.043);
        let dye=(.84+.16*edge)*thread+.062*sin(j*.22+sin(i*.031)*.88);
        if(selvage<.049&&selvage>.035&&(i%16)<9)dye+=.17;
        const stripe=(y>.716&&y<.726)||(y>.794&&y<.804);
        const zigzag=abs(abs(u-.5)*.1+abs(y-.757)-.033)<.004;
        const stitch=(stripe||zigzag)&&selvage>.051;
        pixels[k]=min(255,307*dye);
        pixels[k+1]=min(255,(stitch?118:21+16*(1-edge))*dye);
        pixels[k+2]=min(255,(stitch?42:15+7*edge)*dye);
        pixels[k+3]=255;
      }
      const tex=new T.DataTexture(pixels,width,height);
      tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;
      tex.generateMipmaps=true;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
      return new T.MeshStandardMaterial({map:tex,roughness:.82,side:T.DoubleSide,
        shadowSide:T.DoubleSide,vertexColors:true,name:"Woven scarf"});
    }
    const wool=woven();
    // Each ribbon is an inextensible spine with a twisted, cupped section.
    // Its frayed ends propagate the same disturbance at different lengths.
    function scarf(second){
      const part=new Part(),n=second?34:48,m=13,L=second?111:165;
      const width=second?7.15:9.17;
      const fray=second?[0,6,5,2,-7,0,11,7,3,-2,-5,6,1]:
        [4,8,15,13,3,-7,9,12,4,-5,1,9,4];
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const u=j/(m-1),v=i/(n-1),q=2*u-1;
        const k=(second ? .76 : 1)*(.63+.37*smooth(v*6))*(1-.16*q*q);
        part.pt([u,v,0],0xffffff,k*rand(.92,1.06),u,v);
      }
      part.rows(m,n,false);
      const ribbon=part.mesh(rig,"Scarlet ribbon");
      ribbon.material=wool;
      const g=ribbon.geometry,pos=g.attributes.position;
      g.boundingSphere.set(new T.Vector3(),193);
      pos.setUsage(T.DynamicDrawUsage);g.attributes.normal.setUsage(T.DynamicDrawUsage);
      const anchor=new T.Vector3(11,62,-14),offset=new T.Vector3();
      return (t,wind,motion,run,air,rise,yaw)=>{
        ribbon.position.copy(anchor).applyQuaternion(body.quaternion).add(body.position);
        const speed=sat(.69*smooth(wind*2.7)+.72*motion+.1*run+.37*air);
        const time=t*3.8;
        offset.set(11,2,-14).applyQuaternion(body.quaternion);
        let x=0,y=0,z=0,radial=Math.atan2(offset.x,-offset.z);
        for(let i=0;i<n;i++){
          const v=i/(n-1);
          const ripple=time-v*(second?8.9:11.81)+.56*sin(t*1.67-4.2*v)+(second ? .55 : 0);
          const yaw0=.71+.23*wind-.11*motion;
          let heading=yaw0+.19*sin(ripple*.53)+.25*sin(ripple*.76+1.1)*v+
            .13*sin(v*9.4+1.7)-.24*(second?1:0)+yaw*(1.23*smooth(v*3.67)+.08*v);
          // The trailing cloth lags a rapid turn. Guide its centreline
          // around the shoulder rather than letting it cut across the neck.
          if(abs(yaw)>.08){
            const dx=x+offset.x,dz=z+offset.z,r=Math.hypot(dx,dz);
            const angle=Math.atan2(dx,-dz)-radial;
            radial+=Math.atan2(sin(angle),cos(angle));
            const limit=1.27;
            const bend=radial+max(-limit,min(limit,heading-radial));
            heading=mix(bend,heading,smooth((r-30)/34));
          }
          const fall=(.84-.49*smooth(wind*4.8))*(1-speed);
          const elevation=.06-fall*smooth(v*2.27)
            +(.25+.23*speed)*sin(ripple-.63)+.17*sin(1.56*ripple+.1)
            +.12*v*sin(2.38*ripple)-(.22*(second?1:0)+.51*air*rise)*smooth(v*3.1);
          const tx=sin(heading)*cos(elevation),ty=sin(elevation),tz=-cos(heading)*cos(elevation);
          if(i){x+=tx*L/(n-1);y+=ty*L/(n-1);z+=tz*L/(n-1);}
          const sx=-cos(heading),sz=-sin(heading);
          const ux=ty*sz,uy=cos(elevation),uz=-ty*sx;
          const twist=.8*sin(v*8.53-time*.72)+.43*cos(ripple*.69+.7)+.22*speed*sin(ripple);
          const C=cos(twist),S=sin(twist);
          const base=width*(.29+.71*smooth(v*6))*(1-.29*smooth((v-.58)*2.4))*(1+.12*sin(ripple*.67));
          const wear=smooth((v-.82)*5.56);
          for(let j=0;j<m;j++){
            const u=j/(m-1),q=u*2-1;
            const w=base*(1+.04*sin(j*1.43+11*v));
            const fold=.21*w*sin(8.3*u+v*7.4-time*.65)+.087*w*sin(15*u-v*9.7)
              +.063*w*sin(21*u+ripple*.65);
            const side=q*w*S+fold*C,across=q*w*C-fold*S;
            const trail=fray[j]*wear;
            pos.setXYZ(i*m+j,x+sx*side+ux*across+tx*trail,
              y+uy*across+ty*trail+wear*1.12*sin(j*2.1+t*7.1),
              z+sz*side+uz*across+tz*trail);
          }
        }
        pos.needsUpdate=true;g.computeVertexNormals();
      };
    }
    const tails=[scarf(false),scarf(true)];

    const scratch=new T.Vector3(),pole=new T.Vector3();
    const thighLen=41,shinLen=40;
    function orient(mesh,start,end,length){
      mesh.position.copy(start);
      scratch.copy(end).sub(start);
      const len=scratch.length();
      // Separate pitch and lateral swing. Shortest-arc quaternions have
      // an ambiguous twist when the forearm points up to the mouth.
      const pitch=Math.atan2(-scratch.z,-scratch.y);
      const roll=Math.atan2(scratch.x,Math.hypot(scratch.y,scratch.z));
      mesh.rotation.set(pitch,0,roll,'XYZ');
      mesh.scale.y=len/length;
    }
    function solve(start,end,bend,L,M){
      const dir=end.clone().sub(start);
      const distance=max(.001,dir.length());dir.divideScalar(distance);
      const along=(distance*distance+L*L-M*M)/(2*distance);
      const h=sqrt(max(0,L*L-along*along));
      pole.copy(bend).addScaledVector(dir,-dir.dot(bend)).normalize();
      return dir.multiplyScalar(along).add(start).addScaledVector(pole,h);
    }
    // Convex support of the rounded toe and heel. The integral of this
    // height over boot pitch is the no-slip forward roll displacement.
    function support(angle){
      const c=cos(angle),s=sin(angle),a=abs(s);
      return 9.5*c+5*s+max(9.758*a,12.75*a-.31*c,13.8*a-.63*c);
    }
    const up=new T.Vector3(0,1,0), slopeNormal=new T.Vector3(), bank=new T.Quaternion();
    // Carry a support point through changes of speed and heading in the
    // local ground plane. Leave direct, pose-only previews stateless.
    let priorX=0,priorZ=0,priorPhase=0,hadGround=false;
    const step={pivot:null,elapsed:0,turn:0};
    function locomotion(yaw,phase,dt,advance,repeat,hasFloor,move,air,braking){
      if(repeat)return;
      const dx=root.position.x-priorX,dz=root.position.z-priorZ;
      const distance=Math.hypot(dx,dz);
      const dPhase=(phase+TAU-priorPhase)%TAU;
      const continuous=advance&&hasFloor&&hadGround&&distance<dt*8+.035&&
        (distance>1e-6||dPhase<1e-4)&&dPhase<2.5;
      const old=lastYaw+rig.rotation.y;
      const error=Math.atan2(sin(yaw-old),cos(yaw-old));
      // The spine leads the turn, the pelvis and feet follow. Bound the
      // yaw rate on an instantaneous 180-degree controller reversal.
      const angle=error*(1-Math.exp(-19.1*dt));
      const turnRate=14.17;
      rig.rotation.y=continuous ? max(-turnRate*dt,min(turnRate*dt,angle))-error : 0;
      const current=yaw+rig.rotation.y;
      step.turn=continuous?mix(step.turn,smooth(abs(rig.rotation.y)*1.17),1-Math.exp(-19*dt)):0;
      step.active=continuous;
      step.contact=continuous&&air<.01&&lastAir<.01;
      step.delta=continuous?error+rig.rotation.y:0;
      step.x=(cos(current)*dx-sin(current)*dz)*100;
      step.z=(sin(current)*dx+cos(current)*dz)*100;
      step.release=continuous?Math.exp(-17.8*dt):0;
      step.settle=continuous?Math.exp(-28*dt):0;
      step.reset=continuous?Math.exp(-8*dt):0;
      step.move=move;
      step.speed=continuous?distance/dt:0;
      // Brake on one boot and bring the other through a short finishing
      // step. Then release the support boot into a balanced resting pose.
      if(!step.contact||move>lastMove+.001||abs(rig.rotation.y)>.13||
        (step.speed>.15&&move>lastMove-.002))step.pivot=null;
      else if(!step.pivot&&move<.93&&move<lastMove-.001&&step.speed<1.01){
        const score=l=>abs(l.lastZ-step.speed*6.5+9.2*l.side)+(l.support?0:31);
        step.pivot=score(legs[0])<score(legs[1])?legs[0]:legs[1];
      }
      // During a rescue the last two steps are shallow and close together.
      // Let the supporting heel settle before the torso folds over the rope.
      step.braking=braking;
      if(step.pivot&&move<(braking ? .56 : .07)&&step.speed<(braking ? .54 : .22)){
        if(step.elapsed<.064){
          const l=step.pivot;
          step.shiftX=l.cx;step.shiftZ=l.cz;
          step.clearance=min(braking?2.6:5.5,.31*Math.hypot(l.cx,l.cz));
        }
        step.elapsed+=dt*(braking?1.87:1);
        if(step.elapsed>.287)step.pivot=null;
      }else step.elapsed=0;
      priorX=root.position.x;priorZ=root.position.z;priorPhase=phase;hadGround=hasFloor;
    }
    function anchorFoot(l,t,stance,x,z,repeat){
      if(repeat)return;
      const s=l.side;
      const settle=step.pivot&&step.pivot!==l;
      const u0=step.pivot===l?sat((step.elapsed-.064)/.162):0;
      const target=settle?(step.braking?3.4:6.4)*smooth(step.move*7)*smooth((1-step.move)*4.4):0;
      l.settle=mix(target,l.settle||0,step.settle);
      if(!step.active){
        l.cx=l.cz=l.turn=0;
      }else if(u0>0){
        l.cx=step.shiftX*(1-smooth(u0));l.cz=step.shiftZ*(1-smooth(u0));l.turn*=step.release;
        l.settle=step.clearance*sin(PI*u0);
      }else if(step.contact&&(step.pivot===l||(t>=l.progress&&t<stance&&l.support&&!settle&&step.move>.003))){
        const {delta}=step,c=cos(delta),d=sin(delta);
        const px=c*l.lastX-d*l.lastZ-step.x,pz=d*l.lastX+c*l.lastZ-step.z;
        l.cx=s*max(8-5.31*smooth((abs(z)-12)/16),min(26,s*px))-x;
        l.cz=max(-48,min(48,max(-51.2,min(37,pz))-z));
        if(step.move<.58&&abs(l.cz+z)>20){
          const a=step.reset**(.56*smooth((.58-step.move)*2.1));
          l.cz*=a;
        }
        l.turn=max(-.49,min(.49,l.turn-delta))*(step.move<.3?step.reset:1);
      }else{
        l.cx*=step.release;l.cz*=step.release;l.turn*=step.release;
      }
      l.lastX=x+l.cx;l.lastZ=z+l.cz;
      l.progress=t;l.support=t<stance;
    }
    function soleTarget(l,phase,move,run,air,rise,ground,repeat,perch,clearanceY,dt){
      const s=l.side,t=(phase/TAU+(s>0 ? .5 : 0))%1;
      const stride=132+116*run;
      let stance=mix(76.56,80.6,run)/stride;
      // A decrease in speed must not put a swinging foot back into its
      // previous stance, which would make it scrape backwards.
      if(step.active&&t>=l.progress)stance=min(stance,l.stance);
      if(!repeat)l.stance=stance;
      const u=sat((t-stance)/(1-stance));
      // The support curve is exactly linear in distance. The swing returns
      // the boot with matching velocity at toe-off and heel strike.
      const tuck=1.14*run*u*u*(1-u)*(1-u);
      const z0=mix(36.63,29.6,run)+(smooth(u)-t-tuck)*stride;
      const lift=(13+10.5*run)*4*u*(1-u)*(1.16-.32*u);
      const roll=-.14*(1-smooth(t/.08))+(.43+.27*run)*smooth((t-stance+.13)/.13)
        +(.41+.27*run)*sin(u*PI)*(1-.81*u)-(.57+.27*run)*smooth((u-.19)/.78);
      const z=mix(-s*9.2,z0,move),x=s*mix(15.2,9.4,move);
      anchorFoot(l,t,stance,x,z,repeat);
      const inset=perch?.251*(1-move)*(1-air):0;
      const brace=step.braking&&step.pivot&&!perch;
      // The trailing foot has to be down before the planted foot can roll.
      const settle=brace?(step.pivot===l?smooth((.11-move)/.083):smooth(move/.33)):1;
      const swingHeight=(lift*move*(step.pivot===l?smooth(move*1.43):1)+l.settle)*settle;
      const ang=mix(roll*move,s<0?-.12+.17*rise:.75+.19*rise,air);
      const soleY=support(ang);
      const soleZ=z+l.cz+ang*(9.5+4*support(ang*.5)+soleY)/6;
      const ankle=new T.Vector3((x+l.cx)*(1-inset),
        mix(soleY+swingHeight,s<0?26+6*rise:40+6*rise,air),
        mix(soleZ*(1-inset),s<0?24+6*rise:-45-3*rise,air));
      l.shoe.rotation.set(ang,s*mix(.12,.036,move)+l.turn,0,'YXZ');
      l.grade=0;
      if(ground){
        const {x,z}=ankle;
        // Sample the contact plane in the actor's frame. The boot rolls on
        // that plane, so its support height along world Y grows as 1 / n.y.
        const free=perch?smooth(clearanceY/.175):0;
        const weight=(1-smooth(air))*(1-free);
        const gx=(ground(x+9,z)-ground(x-9,z))/18;
        const gz=(ground(x,z+14)-ground(x,z-14))/28;
        const steep=sqrt(gx*gx+gz*gz);
        const tilt=weight*min(1,.87/max(.001,steep))*(1-.38*move*sin(PI*u));
        slopeNormal.set(-gx*tilt,1,-gz*tilt).normalize();
        bank.setFromUnitVectors(up,slopeNormal);
        l.shoe.quaternion.premultiply(bank);
        const floor=weight*max(-36,min(36,ground(x,z)));
        // An unweighted boot follows a free arc over uneven ground. Keep
        // at least a third of the designed clearance on a steep uphill.
        const soften=min(.64*swingHeight,.72*smooth(swingHeight/13)*floor);
        ankle.y+=floor-soften+soleY*(1/slopeNormal.y-1);
        l.grade=weight*min(.65,abs(gz)+.33*abs(gx));
        // The tread may straddle two terrain triangles with different
        // normals. Keep the lowest sample flush without moving it sideways.
        const contact=perch?(1-smooth(air*1.7))*(1-smooth(swingHeight/18))*(1-free):(1-smooth(air*6))*(1-smooth(swingHeight/4));
        if(contact>0){
          const P=l.shoe.geometry.attributes.position;
          let clearance=-100;
          for(let i=0;i<(perch?P.count:16);i++){
            scratch.fromBufferAttribute(P,i).applyQuaternion(l.shoe.quaternion).add(ankle);
            clearance=max(clearance,ground(scratch.x,scratch.z)-scratch.y);
          }
          ankle.y+=contact*(perch?max(-34,min(44,clearance)):max(-1.18,min(1.18,clearance)));
        }
      }
      // Carry the ankle across a fractured lip. The support can drop
      // to the lake far faster than the knee can extend.
      if((perch||l.perch)&&!repeat&&dt>0&&dt<.15){
         const was=l.shoe.position.y;
         ankle.y=max(was-404*dt,min(was+533*dt,ankle.y))
      }else if(repeat&&perch)ankle.y=l.shoe.position.y;
      l.perch=perch;
      l.shoe.position.copy(ankle);
    }
    function settlePelvis(move,air){
      // Get lower on slopes and share reach between the two legs. Smooth
      // minima keep the leading knee from snapping into full extension.
      let y=body.position.y-(legs[0].grade+legs[1].grade)*(.96+10.2*move)*(1-air);
      for(const l of legs){
        const foot=l.shoe.position;
        const dx=foot.x-body.position.x-l.side*9.4,dz=foot.z-body.position.z;
        const limit=foot.y+sqrt(max(625,80.6*80.6-dx*dx-dz*dz));
        const u=max(0,1-abs(y-limit)/2.1);
        y=min(y,limit)-.525*u*u;
      }
      body.position.y=max(body.position.y-28,y);
    }
    function placeLeg(l,act){
      const s=l.side,ankle=l.shoe.position;
      const hip=new T.Vector3(s*9.4,0,0).add(body.position);
      const knee=solve(hip,ankle,new T.Vector3(s*(.125+.38*act),0,1),thighLen,shinLen);
      orient(l.thigh,hip,knee,thighLen);orient(l.shin,knee,ankle,shinLen);
      return Math.atan2(hip.z-knee.z,hip.y-knee.y);
    }
    // A held rescue first steadies the torch outside the knee. The left
    // mitten follows the slipped bight and only closes as the cord tightens.
    const rescue={last:-1,phase:0};
    function reachForCord(pose,dt){
      const h=pose.rescue||0,now=pose.time||0,o=pose.offer;
      if(!h&&!o&&rescue.last<0)return null;
      // A quick second key press can land halfway through a withdrawal.
      // Keep the first pose until its weight has faded into the new one.
      const age=now-rescue.last;
      const live=1-smooth(((pose.move||0)-.045)/.86);
      const easing=!o&&rescue.last>=0&&(rescue.easing||h<rescue.phase)&&dt>=0&&dt<.16&&age<.396;
      rescue.easing=easing;
      if(!easing){
        rescue.last=h?now:-1;
        rescue.phase=o?1:h;
        rescue.brace=o?1:live;
        if(!o&&!h)return null;
      }
      const p=rescue.phase,settled=rescue.brace;
      const stop=o?smooth((.565-o.age)/.523)*o.weight:easing?1-smooth(age/.396):1;
      if(!stop)return null;
      const fade=(start,length,low)=>stop*smooth((p-start)/length)*mix(low,1,settled)+
        (easing?(1-stop)*smooth((h-start)/length)*mix(low,1,live):0);
      rescue.prep=fade(.036,.229,.49);
      rescue.warm=fade(.195,.249,.15);
      rescue.down=fade(.155,.281,.16);
      rescue.reach=fade(.218,.261,0);
      rescue.withdraw=4*stop*(1-stop)*smooth((p-.19)/.206)*settled;
      // The knot in landmarks.js tightens 0.68 s before release and its
      // eye slips open over the last 0.42 s of the 1.83 s hold.
      rescue.pull=smooth((p-.627)/.205);
      rescue.opening=smooth((p-.77)/.24);
      rescue.squeeze=smooth((p-.464)/.177);
      rescue.release=smooth((p-.85)/.15);
      return rescue;
    }
    const offerEuler=new T.Euler(),offerRotation=new T.Quaternion();
    function placeArm(a,t,ph,move,run,air,rise,act,call,untie=0,knotPos=null,offer=null,kindle=null,cord=null){
      const s=a.side;
      const shoulder=new T.Vector3(s*21,50.6,-.4).applyQuaternion(body.quaternion).add(body.position);
      const swing=cos(ph-.31)*move;
      const hand=new T.Vector3();
      if(s<0){
        hand.set(-41-3.5*act-3*air+1.4*sin(t*1.13),
          62+1.4*sin(t*1.83)+swing*3+6.7*call+2*air-19*act-10*move,
          37-swing*4.7+1.1*sin(t*1.31)+5*run+2.7*act);
        hand.applyQuaternion(body.quaternion).add(body.position);
        if(untie>0&&!cord){
          // Keep the flame upright, above and outside the calf's face.
          hand.lerp(scratch.set(-57,119,6.8),untie);
        }
        a.hand.rotation.set(.17+.16*move+.045*sin(t*1.4)+swing*.065+.46*act,
          .08+.05*move,.28+.055*sin(t*1.61)+.12*air,'YXZ');
        if(cord){
          const {release:r}=cord;
          // Raise the burning end above eye level before drawing the arm
          // back to make room for the approaching trunk.
          const prep=offer?smooth((.554-offer.age)/.265)*offer.weight:cord.prep;
          const w=offer?smooth((.436-offer.age)/.396)*offer.weight:cord.warm;
          const q=offer?smooth((.392-offer.age)/.348)*offer.weight:cord.reach;
          hand.lerp(scratch.set(-22,97,50),prep);
          hand.lerp(scratch.set(-2+3*q,61-32*q+5*r,55+15*q),w);
          if(offer){
            const arc=offer.weight*sin(PI*smooth((offer.age-.06)/.385));
            hand.x+=5*arc;hand.z+=18*arc;
          }else{
            hand.x+=5*cord.withdraw;
            hand.z-=7*cord.withdraw;
          }
          offerEuler.set(.51+1.165*w+.47*q-.086*r*q,1.04+.297*q-.263*smooth((q-.53)/.47),.017*(1-q),'YXZ');
          a.hand.quaternion.slerp(offerRotation.setFromEuler(offerEuler),prep);
        }
        if(offer){
          // Keep the flame outside both faces, with the hand above the snout.
          hand.lerp(scratch.set(-46,152+1.4*sin(t*1.45),44.6),offer.lift);
          a.hand.rotation.x+=.219*offer.lift;
          a.hand.rotation.x-=.61*smooth((offer.age-.284)/.179)*offer.weight;
          a.hand.rotation.z+=.21*smooth((offer.age-.442)/.155)*offer.weight;
        }
        if(kindle){
          // Scoop forward from outside the hip. Let the wrist pass through
          // the release while the elbow is still extending, then follow low.
          const {weight:k,sweep:q,follow:r,slope,aim,far}=kindle;
          const x=-26+11*q-3*r,z=9+(39+5*far)*q-5*r;
          const a0=q*aim,c=cos(a0),s=sin(a0);
          scratch.set(c*x+s*z,-23+(21+8*slope)*q-19*r,c*z-s*x).add(shoulder);
          hand.lerp(scratch,k);
          offerEuler.set(.11+(.85-.31*slope)*q+.23*r,a0+.13*q,.32-.24*q+.12*r,'YXZ');
          a.hand.quaternion.slerp(offerRotation.setFromEuler(offerEuler),k);
        }
      }else{
        hand.set(31+2.1*sin(t*1.41)+move*2+12*air-14*act,
          -2+4*move+8*run+(9+8*run)*swing*swing+9*air+13*act,
          -7+1.4*sin(t*.97)+swing*(23+9*run)+14*move-10*run-28*air+77*act);
        // Cubic arc outside the sleeve and up to the mouth. The control
        // points stay within arm's reach even at a full sprint.
        const u=1-call;
        hand.multiplyScalar(u*u*u);
        hand.addScaledVector(scratch.set(39,6.1,29),3*u*u*call);
        hand.addScaledVector(scratch.set(32,57,38),3*u*call*call);
        hand.addScaledVector(scratch.set(8.35,68.6,16.75),call*call*call);
        hand.applyQuaternion(body.quaternion).add(body.position);
        if(untie>.001&&knotPos&&!cord){
          scratch.copy(knotPos);
          rig.worldToLocal(scratch);
          scratch.y+=3.19+2.2*sin(t*17);scratch.z-=3.64+2.39*sin(t*14.2);
          hand.lerp(scratch,untie);
        }
        a.hand.rotation.set(.32*swing-.88*act+.24*air-1.7*call,.04+.44*call,.03-1.1*call);
        let open=max(.19*(1-move),.85*act,.41*air,call);
        if(cord&&knotPos){
          const {prep,reach:q,pull,opening,squeeze}=cord;
          const twitch=pull*sin(t*17);
          hand.lerp(scratch.set(22,74,29),prep);
          offerEuler.set(-.64+.19*pull-.17*opening,-.17-.28*pull,-.21+.24*opening,'YXZ');
          a.hand.quaternion.slerp(offerRotation.setFromEuler(offerEuler),prep);
          scratch.copy(knotPos);
          rig.worldToLocal(scratch);
          scratch.x+=.76-4.16*opening;
          scratch.y+=9.47-.89*squeeze+.47*pull+.41*twitch;
          scratch.z-=7.53+5.67*opening;
          hand.lerp(scratch,q);
          open=mix(open,.88-.72*squeeze,prep);
        }
        if(offer){
          // Rotate the open palm down. A soft elbow lets the trunk lift
          // the hand, then the fingertips curl around the edge of its lip.
          const {lift,stroke,age,weight}=offer;
          const up=smooth((age-.06)/.817),sweep=sin(up*PI);
          scratch.set(mix(2.1,18.8-2.2*stroke,up)+6.7*sweep,
            mix(14,120.5+4.1*stroke,up),mix(70,51.9-2.7*stroke,up)-13*sweep);
          hand.lerp(scratch,weight*smooth(age/.174));
          offerEuler.set(-1.38-.16*stroke,-1.52,.13-.13*stroke,'XYZ');
          a.hand.quaternion.slerp(offerRotation.setFromEuler(offerEuler),lift);
          open=mix(open,.86-.24*stroke,lift);
        }
        if(kindle){
          const {weight:k,sweep:q}=kindle;
          hand.lerp(scratch.set(11+2*q,-41,35-43*q).add(shoulder),k);
          a.hand.rotation.x+=k*(.39+.52*q);
          open=mix(open,.64,k);
        }
        a.curl(a.hand.geometry,open);
      }
      scratch.copy(hand).sub(shoulder);
      if(scratch.length()>59)hand.copy(shoulder).addScaledVector(scratch.normalize(),59);
      const bend=new T.Vector3(s*.31,-1,-.52);
      if(s<0&&cord){
        bend.lerp(scratch.set(-.58,-1,-1.8),cord.prep);
        if(offer)bend.lerp(scratch.set(.63,-1,-.46),smooth((offer.age-.06)/.185)*smooth((.555-offer.age)/.14)*offer.weight);
      }
      if(s>0){
        // Derive the elbow's flexion plane from the actual direction of
        // the arm. A fixed pole becomes singular during the backswing.
        scratch.copy(hand).sub(shoulder).normalize();
        bend.set(.26+.35*call,-scratch.z,scratch.y);
        if(offer)bend.lerp(scratch.set(1.14,-.4,-.77),offer.lift);
      }
      const elbow=solve(shoulder,hand,bend,29.5,30.5);
      orient(a.upper,shoulder,elbow,29.5);
      orient(a.lower,elbow,hand,30.5);
      if(s>0&&offer)a.lower.scale.y*=1-.074*offer.lift;
      a.hand.position.copy(hand);
    }
    let lastTime=NaN,lastYaw=0,lastSignal=0,lastVy=0,lastAir=0,lastWind=0,lastMove=0,lastAction=0,lastRun=0;
    let clothYaw=0,clothMove=0,clothAir=0,clothWind=.25;
    let gesture=0,vertical=0,clothRise=0,act=0;
    function update(pose={}){
      const {time:t=0,phase=0,move=0,run=0,air=0,vy=0,action=0,call:signal=0,wind=.25}=pose;
      const ph=(phase%TAU+TAU)%TAU,breath=sin(2.18*t)+.21*sin(3.78*t);
      const dt=t-lastTime,yaw=root.rotation.y;
      const hasFloor=typeof pose.floorY==="function";
      const advance=dt>0&&dt<.15;
      // A second render of the same frame must preserve the motion filters.
      // Distinct poses at a single timestamp remain available for previews.
      const repeat=dt===0&&ph===priorPhase&&signal===lastSignal&&vy===lastVy&&yaw===lastYaw&&
        wind===lastWind&&move===lastMove&&air===lastAir&&action===lastAction&&
        priorX===root.position.x&&priorZ===root.position.z&&run===lastRun&&hasFloor===hadGround;
      const rawRise=max(-1,min(1,vy/5));
      if(advance){
        gesture=max(gesture-dt*3.08,min(gesture+dt*3.16,sat(signal/.53)));
        vertical=mix(vertical,rawRise,1-Math.exp(-21*dt));
        act=mix(act,action,1-Math.exp(-16*dt));
      }else if(!repeat){
        gesture=signal;vertical=rawRise;act=action;
      }
      const rise=vertical,call=smooth(gesture);
      const cord=reachForCord(pose,dt);
      const bend=cord?max(act,cord.down):act;
      locomotion(yaw,ph,dt,advance,repeat,hasFloor,move,air,!!pose.rescue&&!pose.perch);
      const turn=-rig.rotation.y;
      const effort=move*(1-.39*step.turn);
      const gait=effort*(1-air);
      const yWalk=84.1-3.48*cos(2*ph-.42);
      const yRun=82.2-4.85*cos(2*ph-1.69);
      const reach=cord?.reach||0;
      const untie=max(pose.untie||0,reach),flurry=pose.flurry||0;
      const height=mix(88.2+breath*.35,mix(yWalk,yRun,run),gait)-bend*24-air*6-untie*24.6-2.39*reach;
      const lean=.024+gait*(.093+.19*run)+air*(.12+.093*rise)+bend*.55+untie*.511+.052*reach+flurry*.124-call*.16+.008*breath;
      body.position.set(gait*-2.2*sin(ph)+.42*sin(.8*t)-3*call,height,-bend*12-1.42*gait+untie*5.83+4.3*reach);
      body.rotation.set(lean,-.075+gait*.135*cos(ph-.17)-.12*act+.18*call+.15*Math.tanh(turn),
        -.026+.028*gait*sin(ph-.1)+.06*call+.117*flurry*cos(yaw),'YXZ');
      head.position.set(0,76.6+breath*.39,2.16);
      head.rotation.set(-lean*.68-.021+.022*sin(t*1.14)+.02*gait*sin(2*ph)+act*.33-call*.24,
        -body.rotation.y*.7+.1*sin(t*.69)*(1-gait)-.14*call+.31*Math.tanh(turn)-.16*flurry,.021*sin(t*1.47)+.16*call,'YXZ');
      if(cord){
        body.rotation.y+=.207*reach;
        head.rotation.y-=.17*reach;
        head.rotation.x+=cord.prep*.19-.133*reach;
      }
      if(pose.offer){
        const {lift,stroke}=pose.offer;
        body.rotation.x+=lift*(.153-.036*stroke);
        head.rotation.x+=lift*(.243-.043*stroke);
        head.rotation.y+=lift*.128;
        head.rotation.z-=lift*.078;
      }
      if(pose.kindle){
        // Counter-rotate the head to keep the gaze on the fire bed.
        const {weight:k,sweep:q,follow:r,aim,slope}=pose.kindle;
        body.rotation.x+=k*(-.108+.216*q-.024*r);
        body.rotation.y+=k*(-.166+.468*q+.62*q*aim);
        body.rotation.z+=k*(.062-.13*q);
        head.rotation.x-=k*(.11+.23*slope+.13*q-.08*r);
        head.rotation.y+=k*(.169-.47*q+.35*q*aim);
      }
      const blink=t%4.82;
      hair.blink(smooth(min(blink/.06,(.17-blink)/.081)));
      hair.speak(smooth((call-.16)/.72));
      for(let i=0;i<2;i++) {
        const lock=hair.layers[i];
        lock.rotation.x=.025-.18*wind-.22*move+.051*sin(t*4.67+i)+.05*gait*cos(ph*2);
        lock.rotation.y=-.036-.15*wind+.061*sin(t*3.09+i);
      }
      gear.bag.rotation.x=.03+.03*move*sin(2*ph);
      gear.flask.rotation.z=-.1+.13*gait*cos(ph)+.16*air+.13*act;
      let ground=null;
      if(hasFloor&&air<.999){
        rig.updateWorldMatrix(true,false);
        const e=rig.matrixWorld.elements;
        // Use the floor under the root for the reference plane. Subtracting
        // an airborne root's Y here would pull the hips down on take-off.
        const center=pose.perch?pose.baseHeight:pose.floorY(e[12],e[14]);
        ground=(x,z)=>(pose.floorY(e[12]+x*e[0]+z*e[8],
          e[14]+x*e[2]+z*e[10])-center)/e[5];
      }
      for(const l of legs)soleTarget(l,ph,effort,run,air,rise,ground,repeat,pose.perch,pose.clearance||0,dt);
      if(pose.offer&&air>0){
        // Tuck the leading boot back if the player jumps over the snare.
        for(const l of legs)if(l.side<0)l.shoe.position.z-=44*pose.offer.release*sqrt(air);
      }
      if(ground)settlePelvis(move,air);
      const right=placeLeg(legs[0],bend),left=placeLeg(legs[1],bend);
      skirt.position.copy(body.position);
      swingCoat(right,left,t,gait,lean);
      for(const arm of arms)placeArm(arm,t,ph,gait,run,air,rise,bend,call,untie,pose.knotPos,pose.offer,pose.kindle,cord);
      // Effect sockets expose metres. Heat rises independently of the grip.
      torch.quaternion.copy(arms[0].hand.quaternion).invert();
      if(advance){
        const delta=hasFloor ? step.delta : Math.atan2(sin(yaw-lastYaw),cos(yaw-lastYaw));
        clothYaw=max(-2.41,min(2.41,(clothYaw+delta)*Math.exp(-dt*3.49)));
        clothMove=mix(clothMove,gait,1-Math.exp(-dt*6.4));
        clothAir=mix(clothAir,air,1-Math.exp(-dt*8));
        clothWind=mix(clothWind,wind,1-Math.exp(-dt*4.7));
        clothRise=mix(clothRise,rise,1-Math.exp(-dt*7.8));
      }else if(!repeat){
        clothYaw=0;clothMove=gait;clothAir=air;clothWind=wind;clothRise=rise;
      }
      for(const tail of tails)tail(t,clothWind,clothMove,run*clothMove,clothAir,clothRise,clothYaw);
      lastTime=t;lastYaw=yaw;lastSignal=signal;lastVy=vy;
      lastMove=move;lastAir=air;lastWind=wind;lastAction=action;lastRun=run;
    }
    update();
    return {root,torch,mouth,feet,update,hand:arms[1].hand};
  };
})();
