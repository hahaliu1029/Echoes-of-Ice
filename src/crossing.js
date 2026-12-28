'use strict';
// The needle turns with the same point projected on the ice. A tap holds
// heading for one bend, a held key can follow the whole shelf. Movement
// itself is always driven by the player.
(()=>{
 const I=Ice,{abs,min,max,hypot}=I;
 const on=g=>!g.freeze&&g.scene==='play'&&g.stage===3&&g.d<201.06&&g.d>101.7&&g.target&&(g.pin===-1||g.pin===2);
 // Hold, never tap, to keep a bearing along the winding passes.
 // Stop helping before a puzzle, a close interaction or a detour.
 const pass=g=>!g.freeze&&g.scene==='play'&&g.pin<0&&g.target&&(
    g.stage===1&&g.d<55.8&&I.dist(I.bond)>2.38||
    g.stage===4&&g.d<252.85&&!g.heard||
    g.stage===5&&g.d>265&&g.d<311.16);
 function start(g,held=false){
    if(held&&pass(g))g.followTouch=true;
    if(!on(g))return;
    g.guideMeters=g.refuge?min(7.75,I.dist(g.refuge)+.8):16.7;
    if(held)g.followTouch=true
 }
 function steer(g,keys){
    const keep=pass(g);
    if(!on(g)&&!keep){
       g.guideMeters=0;if(!I.headwind.forward())g.followTouch=false;return
    }
    if(g.manual>0||keys.has('KeyZ')||keys.has('KeyX')||keys.has('KeyS')||keys.has('ArrowDown')||
       keys.has('KeyA')||keys.has('KeyD')||keys.has('ArrowLeft')||keys.has('ArrowRight')||g.stick.y<-.15||abs(g.stick.x)>.39){
       if(g.guideMeters||g.followTouch)g.steer=0;
       g.guideMeters=0;g.followTouch=false;return
    }
    if(keep){
       g.guideMeters=0;
       if((keys.has('KeyR')||g.followTouch)&&(keys.has('KeyW')||keys.has('ArrowUp')||g.stick.y>.14))g.steer=max(.034,g.steer);
       return
    }
    if(g.near?.tag==='item'&&g.pin===2){
       g.guideMeters=0;g.steer=0;return
    }
    if(g.guideMeters<.01&&!keys.has('KeyR')&&!g.followTouch)return;
    if(g.steer>0||keys.has('KeyW')||keys.has('ArrowUp')||g.stick.y>.14)g.steer=max(g.steer,.034)
 }
 // The two beds of old ice become separated by open cracks, then meet
 // again. A calf on the opposite bank heads for the appropriate fork.
 // The ridge is narrower than the normal travelling formation.
 function leadCalf(g,c,dist){
   if(g.stage<2||g.stage>6||c.d<121||c.d>194)return null;
   const {place,local}=I.calving;
   if(g.iceT>3.14&&c.d>166.1&&c.d<185){
      const p=local(g.x,g.d),b=local(c.x,c.d);
      const dir=p.along>=b.along?1:-1;
      const cf=dir*b.along,hf=dir*p.along;
      if(cf<1.32&&cf>-6.7&&hf>-3.91&&(hf>-.16||p.side<1.56)&&hf-cf>.31){
        const entry=abs(b.side+2.06)>.45&&cf<-.04;
        const t=entry?min(-1.64,hf-1.79):min(2.31,hf-1.47);
        if(entry||t>cf+.12)return place(-2.063,dir*t)
      }
   }
   if(dist>6.11&&c.d>128.8&&c.d<168.8&&g.d>125&&g.d<199){
     const left=x=>abs(x.x-I.spurX(x.d))<abs(x.x-I.safeX(x.d))-.53;
     const branch=left(c);
     if(branch!==left(g)&&abs(I.safeX(c.d)-I.spurX(c.d))>4.14){
       const d=c.d+(g.d>c.d+.83||g.d+c.d>296?4.38:-4.38);
       return {x:branch?I.spurX(d):I.safeX(d),d}
     }
   }
   return null
 }
 I.crossing={on,pass,start,steer,leadCalf}
})();
