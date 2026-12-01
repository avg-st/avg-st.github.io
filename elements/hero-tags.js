(() => {
  if(document.documentElement.classList.contains('reading-mode'))return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.home .hero-stack span').forEach(tag=>{
    let x=0,y=0,targetX=0,targetY=0,frame=0,last=null,hovering=false;
    const draw=now=>{
      frame=0;
      const dt=last===null?1/60:(now-last)/1000;last=now;
      const blend=window.PortfolioMotion.tiltBlend(dt,hovering);
      x+=(targetX-x)*blend;y+=(targetY-y)*blend;
      tag.style.setProperty('--tag-x',x+'deg');tag.style.setProperty('--tag-y',y+'deg');
      if(Math.abs(targetX-x)+Math.abs(targetY-y)>.01)frame=requestAnimationFrame(draw);
      else {
        last=null;
        if(!hovering) {
          x=y=0;
          tag.style.removeProperty('--tag-x');tag.style.removeProperty('--tag-y');
          tag.classList.remove('is-tilting');
        }
      }
    };
    const schedule=()=>{if(!frame){last=null;frame=requestAnimationFrame(draw);}};
    const reset=()=>{hovering=false;targetX=targetY=0;schedule();};
    tag.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||reduced.matches)return;
      const bounds=tag.getBoundingClientRect();
      const tilt=window.PortfolioMotion.pointerTilt(bounds,event.clientX,event.clientY);
      hovering=true;tag.classList.add('is-tilting');targetX=-tilt.y*24;targetY=tilt.x*24;schedule();
    },{passive:true});
    tag.addEventListener('pointerleave',reset);
    tag.addEventListener('pointercancel',reset);
    window.addEventListener('blur',reset);
    reduced.addEventListener('change',reset);
  });
})();
