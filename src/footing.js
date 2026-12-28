'use strict';
// Horizontal collision and vertical support share the same contact list.
// A landing can come from above even when the side of the rock is steep.
(()=>{
 const I=Ice,{v,sm,clamp,mix,min,max,abs,hypot,floor,floorY}=I;
 const radius=.285,gravity=14.2;
 const A=v(),B=v(),C=v();
 function bake(b,shape){
    // Rasterise the close-range triangles on first actual use, at boot scale.
    const N=b.r>.86?64:48;
    const side=N+1,range=b.r+radius+.23,scale=N/(2*range);
    const bins=Array.from({length:256},()=>[]),cell=k=>clamp(floor(k*16/N),0,15);
    const data=new Float32Array(side*side);
    const index=(x,d)=>x+d*side;
    for(const {mesh,matrix} of shape.treads||[shape]){
    const p=mesh.attributes.position,idx=mesh.index;
    const put=(out,k)=>{
       out.fromBufferAttribute(p,idx?idx.getX(k):k).applyMatrix4(matrix);
       out.x=(out.x-b.x)*scale+N*.5;
       out.z=(-out.z-b.d)*scale+N*.5
    };
    for(let k=0;k<(idx||p).count;k+=3){
       put(A,k);put(B,k+1);put(C,k+2);
       const x0=max(0,Math.ceil(min(A.x,B.x,C.x))),x1=min(N,floor(max(A.x,B.x,C.x)));
       const d0=max(0,Math.ceil(min(A.z,B.z,C.z))),d1=min(N,floor(max(A.z,B.z,C.z)));
       const u=B.x-A.x,r=B.z-A.z,w=C.x-A.x,q=C.z-A.z,det=u*q-w*r;
       if(abs(det)<1e-7)continue;
       if(x1>=0&&x0<=N&&d1>=0&&d0<=N){
          const tri=[A.x,A.z,u,r,w,q,1/det,A.y,B.y-A.y,C.y-A.y];
          const lo=cell(x0-1),hi=cell(x1+1);
          for(let j=cell(d0-1),j1=cell(d1+1);j<=j1;j++)for(let i=lo;i<=hi;i++)bins[16*j+i].push(tri)
       }
       for(let d=d0;d<=d1;d++)for(let x=x0;x<=x1;x++){
          const k=((x-A.x)*q-(d-A.z)*w)/det,j=((d-A.z)*u-(x-A.x)*r)/det;
          if(k<0||j<0||j+k>1)continue;
          const at=index(x,d);data[at]=max(data[at],A.y+(B.y-A.y)*k+(C.y-A.y)*j)
       }
    }
    }
    const shell=new Float32Array(data);
    for(let d=0;d<=N;d++)for(let x=0;x<=N;x++){
       const k=index(x,d),ground=floorY(b.x+(x-N*.5)/scale,b.d+(d-N*.5)/scale);
       // Close gaps between disconnected top faces that a boot can span.
       let top=max(ground,data[k]);
       for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
         const xx=x+i,dd=d+j;if(xx<0||xx>N||dd<0||dd>N)continue;
         top=max(top,data[index(xx,dd)]-.49*Math.sqrt(i*i+j*j)/scale)
       }
       shell[k]=top;
       data[k]=max(data[k],ground)
    }
    shape.height=(x,d,heel=false)=>{
       const a=clamp(x*scale+N*.5,0,N-.00001),h=clamp(d*scale+N*.5,0,N-.00001);
       const i=floor(a),j=floor(h),k=index(i,j);
       if(heel){
          let y=-Infinity;
          for(const t of bins[cell(h)*16+cell(a)]){
             const xx=a-t[0],dd=h-t[1],p=(xx*t[5]-dd*t[4])*t[6],q=(dd*t[2]-xx*t[3])*t[6];
             if(p>=0&&q>=0&&p+q<=1)y=max(y,t[7]+t[8]*p+t[9]*q)
          }
          return y
       }
       const z=shell;
       return mix(mix(z[k],z[k+1],a-i),mix(z[k+side],z[k+side+1],a-i),h-j)
    }
 }
 function upper(b,x,d,y,boot=false){
    const u=x-b.x,w=d-b.d,l=hypot(u,w);
    if(l>=b.r+radius+(boot?.228:-.015))return y;
    const mesh=I.rockCaps.get(b);
    let top;
    if(mesh){
      if(!mesh.height)bake(b,mesh);
      top=mesh.height(u,w,boot);
      if(boot)return max(y,top)
    }else if(b.raised)top=b.y+.482-.135*(l/.34)**2;
    else top=b.y+.686-.105*(l/.26)**2;
    // Blend height at the lip. A closing collision must not pull a foot
    // farther than a shoe width from the final supporting triangle.
    return max(y,mix(y,top,sm(b.r+radius-.015,b.r*.88,l)))
 }
 const active=new Set();
 function eligible(b){return b.raised||b.marker||I.rockCaps.has(b)}
 function stand(x,d,boot=false){
   let y=floorY(x,d);
   for(const b of active)y=upper(b,x,d,y,boot);
   return y
 }
 function reset(g,bucket=[]){
   active.clear();
   for(const b of bucket){
     if(b.raised&&g.iceT<3.28||!eligible(b))continue;
     if(hypot(g.x-b.x,g.d-b.d)<b.r+radius-.004)active.add(b)
   }
   g.y=stand(g.x,g.d);g.over=max(0,g.y-floorY(g.x,g.d));
   g.jumpPeak=0;g.airY=g.y;g.jumping=false
 }
 function launch(g,dt){
   if(g.jumpBuffer>0&&g.jump===0&&g.vy<=0){
     // Retain a limited part of the velocity tangent to the take-off plane.
     // No sampling of the underlying slope after leaving it.
     const u=g.vx*.136,w=g.vd*.136;
     const slope=(floorY(g.x+u,g.d+w)-floorY(g.x-u,g.d-w))/.272;
     g.vy=5.088+clamp(slope*.86,-1.63,1.83);
     g.jumpBuffer=0;g.hold=0;g.jumping=true
   }
   g.jumpBuffer=max(0,(g.jumpBuffer||0)-dt);
   g.airY=g.y+(g.vy-.5*gravity*dt)*dt;
   g.vy-=gravity*dt
 }
 function clears(g,b){
    if(active.has(b))return true;
    if(!eligible(b)||!(g.jumping||g.jump||g.over))return false;
    const seam=b.raised&&g.over>.19&&g.y>b.y+.219;
    if(!seam&&max(g.y,g.airY)<b.y+b.top-.005)return false;
    active.add(b);return true
 }
 function settle(g,x,d,dt){
   for(let b of active)if(hypot(x-b.x,d-b.d)>b.r+radius+.026)active.delete(b);
   const foot=stand(x,d),ground=floorY(x,d),gap=g.airY-foot;
   // Allow the scout to drop off a ledge, but keep both soles in contact
   // on walkable slopes. An airborne root follows the ballistic arc.
   const air=g.jumping||g.jump>0||g.over>.015&&gap>dt*2.06;
   g.over=max(0,foot-ground);
   if(air&&gap>0){
     g.jump=gap;g.y=g.airY;g.jumpPeak=max(g.jumpPeak,gap);
     return false
   }
   const landed=g.jumping||g.jumpPeak>.235;
   g.y=foot;g.jump=g.jumpPeak=g.vy=0;g.jumping=false;
   return landed
 }
 I.footing={reset,launch,clears,settle,stand,get perched(){return active.size>0},heel:(x,z)=>stand(x,-z,true)}
})();
