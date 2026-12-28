'use strict';
(()=>{
 const I=Ice,{T,renderer,canvasTexture,rng,sm,clamp,mix,sin,cos,sqrt,abs,floor,PI,TAU,uniform,uni}=I;
 const rand=rng(526912),S=1024;
 function texture(t){
  t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;
  return uniform(t)
 }
 // Two scales of brittle faults, with branches and small neighbouring glass
 // splinters. R is a fine white lip, G the milkier shear face beneath. B stores
 // trapped bubbles in loose shoals of different ages. All three tile.
 uni.fissures=texture(canvasTexture(S,(ctx,N)=>{
   ctx.fillStyle='#000';ctx.fillRect(0,0,N,N);
   ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';
   function fracture(x,y,angle,width,len,order){
     const pts=[[x,y]],dir=angle;
     for(let k=1;k<len;k++){
       angle=mix(angle,dir,.24)+.31*(rand()-.5);
       if(rand()<.08)angle+=.75*(rand()-.5);
       let step=8.+rand()*9.;
       const dx=step*sin(angle),dy=step*cos(angle);
       if(rand()<.48)pts.push([x+.52*dx+1.65*(rand()-.5),y+.52*dy+1.36*(rand()-.5)]);
       x+=dx;y+=dy;pts.push([x,y]);
       if(order&&rand()<.107)fracture(x,y,angle+(rand()>.5?1:-1)*(.41+1.1*rand()),width*.41,3+rand()*8+len*.08,order-1)
     }
     const x1=Math.min(...pts.map(p=>p[0]))-12,x2=Math.max(...pts.map(p=>p[0]))+12;
     const y1=Math.min(...pts.map(p=>p[1]))-12,y2=Math.max(...pts.map(p=>p[1]))+12;
     const opacity=.31+.64*rand();
     for(let ix=-Math.floor(x2/N);ix<=-Math.floor(x1/N);ix++)
     for(let iy=-Math.floor(y2/N);iy<=-Math.floor(y1/N);iy++){
       ctx.save();ctx.translate(ix*N,iy*N);
       const stroke=(r,g,w,a)=>{
         ctx.strokeStyle='rgba('+r+','+g+',0,'+(a*opacity)+')';
         for(let i=1;i<pts.length;i++){
           const tail=Math.min(i,pts.length-i);
           ctx.beginPath();ctx.moveTo(...pts[i-1]);ctx.lineTo(...pts[i]);
           ctx.lineWidth=w*(.18+.82*sm(0,4,tail));ctx.stroke()
         }
       };
       stroke(5,255,Math.max(.72,6.4*width),.075);
       stroke(22,255,Math.max(.49,2.8*width),.29);
       stroke(255,71,Math.max(.26,width*.68),.99);
       ctx.restore()
     }
   }
   for(let i=0;i<53;i++){
     const thin=i>=11;
     fracture(rand()*N,rand()*N,TAU*rand(),thin?.31+rand()*.47:1.11+1.62*rand(),thin?4+21*rand():16+rand()*47,thin?0:1)
   }
   function bubble(x,y,r,a){
     x=(x+N)%N;y=(y+N)%N;
     ctx.fillStyle='rgba(0,0,255,'+a+')';ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
     if(r>2.4){
       ctx.beginPath();ctx.arc(x,y,r*.83,.94*PI,1.76*PI);
       ctx.strokeStyle='rgba(0,0,255,.37)';ctx.lineWidth=.76;ctx.stroke()
     }
   }
   for(let n=0;n<72;n++){
     const u=rand()*N,x=rand()*N,r=.35+rand()**3*.91;
     const count=7+floor(148*rand()**3);
     for(let k=0;k<count;k++){
       let a=rand()*TAU,dis=rand()**1.39*31*r;
       bubble(u+sin(a)*dis,x+cos(a)*dis*.64,.39+rand()**3*4.1*r,.18+.76*rand())
     }
   }
   for(let i=0;i<1860;i++)bubble(rand()*N,rand()*N,.22+.87*rand()**2,.17+.6*rand())
 }));
 // Carve overlapping hollows into a periodic height field. Asymmetric
 // up-current lips catch the light. Store tangents rather than lighting.
 const N=512,P=N*N,dents=new Float32Array(P),rim=new Float32Array(P),map=new Uint8Array(P*4);
 for(let j=0;j<10;j++)for(let i=0;i<8;i++){
    let a=(i+.42*(j%2)+.49*(rand()-.5))*64,b=(j+rand()*.43)*N/10;
    let r=28+24*rand(),h=22+rand()*25,deep=8+rand()*13,shear=(rand()-.46)*.58+.18;
    for(let y=floor(b-h);y<=b+h;y++)for(let x=floor(a-r-h*.66);x<=a+r+h*.66;x++){
      let k=(x&511)+(y&511)*N;
      let u=(x-a+(y-b)*shear)/r,v=(y-b)/h;
      let ds=1.-u*u-v*v;
      if(ds>0){
        let depth=deep*sqrt(ds)*(.7-.43*v);
        let soft=Math.max(.0,2.-abs(depth-dents[k]));
        dents[k]=Math.max(depth,dents[k])+soft*soft*.125;
        rim[k]=Math.max(rim[k],soft*.5*sm(.12,.56,ds))
      }
    }
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    let n=x+y*N,q=n*4;
    const dx=dents[(x+1&511)+y*N]-dents[(x+511&511)+y*N];
    const dy=dents[x+(y+1&511)*N]-dents[x+(y+511&511)*N];
    const len=Math.sqrt(dx*dx+dy*dy+4.75);
    map[q]=127+127*dx/len;map[q+1]=127+127*dy/len;
    map[q+2]=255*clamp(dents[n]*.048);
    map[q+3]=255*clamp(.83*rim[n]+sm(.37,.06,map[q+2]/255)*.98);
 }
 uni.scallops=texture(new T.DataTexture(map,N,N,T.RGBAFormat));
})();

