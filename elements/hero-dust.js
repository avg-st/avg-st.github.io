/* Fine dust settles into live, localized HTML text. No raster text remains after arrival. */
(() => {
  const home=document.getElementById('home');
  if(!home||document.documentElement.classList.contains('reading-mode'))return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const targets=[...home.querySelectorAll('.hero-eyebrow,.home-title,.hero-description,.hero-planet-caption')];
  let ready=false,played=false,frame=0,start=null,items=[];
  const clamp=value=>Math.max(0,Math.min(1,value));
  function prepare(element) {
    let copy=element.querySelector(':scope > .dust-copy');
    if(!copy){copy=document.createElement('span');copy.className='dust-copy';copy.append(...element.childNodes);element.append(copy);}
    return copy;
  }
  if(!reduced.matches)for(const element of targets){prepare(element);element.classList.add('dust-waiting');}
  const restore=()=>{
    cancelAnimationFrame(frame);frame=0;start=null;
    for(const item of items){item.element.classList.remove('dust-active');item.element.style.removeProperty('--dust-copy-opacity');item.canvas.remove();}
    items=[];
    for(const element of targets)element.classList.remove('dust-waiting');
  };
  function rasterize(element,index) {
    const copy=prepare(element);
    const width=element.offsetWidth,height=element.offsetHeight;
    const bounds=element.getBoundingClientRect();
    if(width<2||height<2||bounds.width<2||bounds.height<2)return null;
    const mask=document.createElement('canvas');mask.width=width;mask.height=height;
    const ink=mask.getContext('2d',{willReadFrequently:true});
    if(!ink)return null;
    const sx=width/bounds.width,sy=height/bounds.height;
    const walker=document.createTreeWalker(copy,NodeFilter.SHOW_TEXT),range=document.createRange();
    while(walker.nextNode()) {
      const node=walker.currentNode,style=getComputedStyle(node.parentElement);
      if(node.parentElement.closest('.sr-only'))continue;
      ink.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ink.textBaseline='alphabetic';
      const gradient=node.parentElement.closest('.hero-gradient');
      if(gradient){const fill=ink.createLinearGradient(0,0,width,0);fill.addColorStop(0,'#bd88f7');fill.addColorStop(.5,'#9f9dff');fill.addColorStop(1,'#68ddd9');ink.fillStyle=fill;}
      else ink.fillStyle=style.color;
      for(let offset=0;offset<node.length;) {
        const glyph=String.fromCodePoint(node.textContent.codePointAt(offset));
        range.setStart(node,offset);range.setEnd(node,offset+glyph.length);offset+=glyph.length;
        if(!glyph.trim())continue;
        const rect=range.getBoundingClientRect(),metrics=ink.measureText(glyph);
        const ascent=metrics.fontBoundingBoxAscent||parseFloat(style.fontSize)*.8;
        ink.fillText(glyph,(rect.left-bounds.left)*sx,(rect.top-bounds.top)*sy+ascent);
      }
    }
    const pixels=ink.getImageData(0,0,width,height).data,points=[];
    const step=element.matches('.home-title')?2:2.5;
    for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step) {
      const offset=(Math.floor(y)*width+Math.floor(x))*4;
      if(pixels[offset+3]<90)continue;
      points.push({x,y,color:`rgb(${pixels[offset]},${pixels[offset+1]},${pixels[offset+2]})`});
    }
    if(!points.length)return null;
    const limit=element.matches('.home-title')?(innerWidth<600?1400:2600):(innerWidth<600?500:800);
    const stride=Math.max(1,Math.ceil(points.length/limit));
    const particles=points.filter((_,i)=>i%stride===0).map(point=>{
      const angle=Math.random()*Math.PI*2,distance=35+Math.random()*115;
      return {...point,dx:Math.cos(angle)*distance,dy:Math.sin(angle)*distance,delay:Math.random()*.24+(point.x/width)*.16,size:.45+Math.random()*.55,curve:(Math.random()-.5)*65};
    });
    const canvas=document.createElement('canvas');canvas.className='hero-dust-canvas';canvas.setAttribute('aria-hidden','true');
    const margin=160,dpr=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.ceil((width+margin*2)*dpr);canvas.height=Math.ceil((height+margin*2)*dpr);
    canvas.style.width=(width+margin*2)+'px';canvas.style.height=(height+margin*2)+'px';
    const context=canvas.getContext('2d');if(!context)return null;
    context.scale(dpr,dpr);context.translate(margin,margin);
    element.append(canvas);element.classList.add('dust-active');
    return {element,canvas,context,particles,width,height,margin,delay:index*80};
  }
  function draw(now) {
    frame=0;
    if(document.hidden){start=null;restore();return;}
    if(start===null)start=now;
    let running=false;
    for(const item of items) {
      const time=(now-start-item.delay)/1200;
      const fade=clamp((time-.78)/.22);
      item.element.style.setProperty('--dust-copy-opacity',String(fade));
      const ctx=item.context;ctx.clearRect(-item.margin,-item.margin,item.width+item.margin*2,item.height+item.margin*2);
      for(const particle of item.particles) {
        const p=clamp((time-particle.delay)/.6),ease=p*p*(3-2*p),remaining=1-ease;
        const x=particle.x+particle.dx*remaining+Math.sin(p*Math.PI)*particle.curve;
        const y=particle.y+particle.dy*remaining+Math.sin(p*Math.PI*2)*particle.curve*.35;
        ctx.globalAlpha=clamp(time*5)*(1-fade)*(.3+.7*p);ctx.fillStyle=particle.color;
        ctx.beginPath();ctx.arc(x,y,particle.size,0,Math.PI*2);ctx.fill();
      }
      ctx.globalAlpha=1;
      if(time<1)running=true;
    }
    if(running)frame=requestAnimationFrame(draw);else restore();
  }
  function sync() {
    const scene=home.closest('.depth-scene'),rect=home.getBoundingClientRect();
    const visible=scene?scene.style.visibility!=='hidden'&&Number(scene.style.opacity||1)>.1:rect.bottom>0&&rect.top<innerHeight;
    if(!visible){home.classList.remove('hero-buttons-ready');if(played){restore();played=false;}return;}
    if(!ready||played||reduced.matches||document.hidden)return;
    // Let the flight place the text before particles start tracing its glyphs.
    const title=home.querySelector('.home-title');
    if(scene&&Number(title.style.scale||1)<.98)return;
    home.classList.add('hero-buttons-ready');
    played=true;
    try {
      items=[];
      for(const [index,element] of targets.entries()) {
        const item=rasterize(element,index);if(item)items.push(item);
      }
      for(const element of targets)element.classList.remove('dust-waiting');
      if(items.length)frame=requestAnimationFrame(draw);else restore();
    }
    catch(error){restore();console.warn('Hero dust unavailable:',error);}
  }
  document.addEventListener('portfolio-flight',sync);
  window.addEventListener('scroll',sync,{passive:true});
  window.addEventListener('resize',()=>{restore();});
  document.addEventListener('portfolio-language-change',()=>{restore();played=false;requestAnimationFrame(sync);});
  new MutationObserver(()=>{restore();played=false;requestAnimationFrame(sync);}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  reduced.addEventListener('change',()=>{restore();played=false;sync();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)restore();else sync();});
  setTimeout(()=>{if(!ready){restore();played=true;}},6000);
  Promise.all([document.fonts.ready,new Promise(resolve=>{if(document.readyState==='complete')resolve();else window.addEventListener('load',resolve,{once:true});})]).then(()=>{ready=true;sync();});
})();
