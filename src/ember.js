'use strict';
(()=>{
 const I=Ice,{T,uni,rng,mesh,v,uniform}=I;
 // A tileable, linearly filtered noise volume. All three octaves travel
 // upward; only the small vortices evolve appreciably over a single frame.
 const dice=rng(13426),size=32;
 const data=new Uint8Array(4*size**3);
 for(let i=0;i<data.length;i++)data[i]=dice()*256;
 const flow=new T.Data3DTexture(data,size,size,size);
 flow.format=T.RGBAFormat;flow.type=T.UnsignedByteType;
 flow.wrapS=flow.wrapT=flow.wrapR=T.RepeatWrapping;
 flow.minFilter=flow.magFilter=T.LinearFilter;flow.unpackAlignment=1;flow.needsUpdate=true;
 const box=new T.BoxGeometry(1,1,1).translate(0,.5,0);
 const vertex=`
 uniform vec3 sizeM;
 uniform vec2 breeze;
 varying vec3 cell,eye;
 varying vec4 proj;
 varying float clipW;
 void main(){
    cell=position*sizeM;
    mat3 m=mat3(modelMatrix);
    float scale=length(m[0]);
    vec3 base=modelMatrix[3].xyz;
    vec3 rel=(cameraPosition-base)/scale;
    eye=rel;eye.xz-=breeze*rel.y;
    vec3 p=cell;p.xz+=breeze*p.y;
    proj=projectionMatrix*viewMatrix*vec4(base+scale*p,1.);
    clipW=projectionMatrix[3][2];
    gl_Position=proj;
 }`;
 const fragment=`
 precision highp sampler3D;
 varying vec3 cell,eye;
 varying vec4 proj;
 varying float clipW;
 uniform vec3 sizeM;
 uniform vec2 breeze;
 uniform sampler3D flow;
 uniform float clock,phase,torch;
 uniform float fidelity,rise;
 void main(){
    vec3 delta=cell-eye;
    float finish=length(delta);
    vec3 ray=delta/finish;
    vec3 inv=1./(ray+vec3(0.0000001));
    vec3 a=((-vec3(.5,0.,.5)*sizeM)-eye)*inv;
    vec3 b=(( vec3(.5,1.,.5)*sizeM)-eye)*inv;
    vec3 entry=min(a,b);
    float start=max(0.,max(entry.x,max(entry.y,entry.z)));
    if(start>=finish-.0001)discard;
    // Anchor the slice lattice to the centre of the flame. Slicing from
    // the front face leaves shifting bands when the ray enters from below.
    float scatter=mix(1.03,1.86,torch);
    float nearStep=.0245/(fidelity*mix(1.,1.41,torch));
    float stepLen=max((finish-start)/74.,mix(nearStep,.066,smoothstep(4.,24.,finish)));
    float middle=dot(vec3(0.,.46,0.)-eye,ray);
    start+=fract((middle-start)/stepLen)*stepLen;
    float t=clock*1.887+phase;
    
    vec4 fire=vec4(0.);
    float depthSum=0.;
    for(int j=0;j<76;j++){
       float at=start+stepLen*float(j);
       if(at>finish||fire.a>.995)break;
       vec3 p=eye+ray*at;
       float y=p.y;
       if(y<.001)continue;
       p.xz+=breeze*(y*(.64-y)*.57);
       p.xz*=scatter;
       vec4 roll=texture(flow,(vec3(p.x*3.69,(y-t)*2.51,p.z*3.94)+phase)/32.)-.5;
       vec2 swirl=(.325+.401*y)*roll.xy;
       p.xz-=swirl*y;
       vec3 q=p*vec3(9.66,4.45,9.66);
       q.y-=t*3.97;
       vec4 eddy=texture(flow,(q+roll.xyz*.77)/32.)-.5;
       vec3 r=p*vec3(17.4,11.5,17.4)+eddy.xyz*1.23;
       r.y-=t*9.21;
       vec3 ripple=texture(flow,r/32.).rgb-.5;
       vec2 xy=p.xz+eddy.zw*(.099+.13*y)+ripple.xy*.048;
       float rad=length(xy);
       float taper=.049+1.023*y+.56*pow(max(0.,y-.57),2.);
       float source=smoothstep(.034,.217,y);
       rad*=1.+(1.-source)*mix(.35,1.11,torch);
       float tongue=(roll.z*.528+eddy.x*.89+ripple.z*.416)*(.72+.78*y);
       float fuel=1.054-taper-rad*3.54+tongue;
       float sheets=smoothstep(.0,.19,y)*.53*max(0.,eddy.y+.16)*smoothstep(.006,.107,rad);
       float jets=(.7*roll.x+.96*eddy.y+.27*ripple.y);
       float seam=1.-smoothstep(.0,.206,abs(jets+.068));
       fuel+=sheets-(.386+.17*ripple.z)*seam*source*(1.-.5*torch);
       // Thin side tongues curl around the hot, dense centre.
       float side=(.34-abs(rad-.207)*4.41+jets*.98+.4*ripple.x-.89*y);
       fuel=max(fuel,(side+.08)*(1.-.26*torch)-.125*torch);
       // Ignition starts in the split nearest the tinder. Reduce fuel
       // toward the edge and top until the fresh flame catches.
       fuel-=(1.-rise)*(.68+.53*y+.84*rad);
       float thin=1.-smoothstep(1.,sizeM.y,y);
       float edge=1.-smoothstep(.34,.492,max(abs(p.x),abs(p.z))/sizeM.x/scatter);
       float alpha=(1.-exp(-stepLen*scatter*14.8*smoothstep(-.028,.292,fuel)))*thin*edge;
       alpha*=smoothstep(.0,.051+.072*(1.-torch),y)*smoothstep(.0,.202,rise);
       float temperature=smoothstep(-.062,.831,fuel+.122*(1.-y));
       vec3 hot=mix(vec3(1.07,.033,.0),vec3(4.4,.442,.006),smoothstep(.016,.37,temperature));
       hot=mix(hot,vec3(6.36,2.57,.174),smoothstep(.35,.8,temperature));
       hot=mix(hot,vec3(7.4,5.91,2.24),smoothstep(.704,1.,temperature));
       hot*=.832+.26*roll.w+.22*eddy.b;
       float smoke=smoothstep(.37,.86,y)*smoothstep(-.41,.15,fuel+.184)*thin*edge;
       smoke*=rise*stepLen*.195*max(.04,.58+eddy.y);
       float amount=(1.-fire.a);
       fire+=amount*vec4(hot*alpha+vec3(.209,.163,.142)*smoke,alpha+smoke);
       depthSum+=amount*(alpha+smoke)*at;
    }
    if(fire.a<.008)discard;
    float depth=depthSum/fire.a;
    vec4 d=mix(vec4(0.,0.,clipW,0.),proj,depth/finish);
    gl_FragDepth=clamp(.5+.5*d.z/d.w,0.,1.);
    gl_FragColor=vec4(fire.rgb/fire.a,min(1.,fire.a));
 }`;
 I.ember=(parent,phase,hand)=>{
    const uniforms={clock:uni.clock,flow:uniform(flow),phase:uniform(phase),
      breeze:uniform(new T.Vector2(-.031,0)),fidelity:uniform(1),rise:uniform(1),torch:uniform(hand?1:0),
      sizeM:uniform(hand?v(.773,1.406,.773):v(1.232,1.459,1.232))};
    const flame=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.BackSide,transparent:true,depthWrite:false,forceSinglePass:true});
    const volume=mesh(box,flame,parent,false);
    volume.position.y=hand?-.079:-.109;
    volume.frustumCulled=false;volume.renderOrder=3;
    return uniforms
 }
})();
