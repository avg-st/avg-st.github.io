/* Procedural materials under live HTML text. Only the hovered card renders. */
(() => {
  const capable=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const random=(a,b)=>mix(a,b,Math.random());
  const grain=new Float32Array(128*128);
  for(let i=0;i<grain.length;i++)grain[i]=Math.random();
  function field(x,y) {
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),at=(a,b)=>grain[(a&127)+(b&127)*128];
    return mix(mix(at(ix,iy),at(ix+1,iy),u),mix(at(ix,iy+1),at(ix+1,iy+1),u),v);
  }
  const turbulence=(x,y)=>field(x,y)*.57+field(x*2.03+17,y*2.03)*.28+field(x*4.07,y*4.07+31)*.15;
  let active=null;
  const noise=(x,t)=>Math.sin(x*1.73+t)*.5+Math.sin(x*3.91-t*1.4)*.3+Math.sin(x*7.17+t*.7)*.2;
  function lightning(x1,y1,x2,y2,roughness=12,depth=5) {
    if(!depth)return [[x1,y1],[x2,y2]];
    const x=(x1+x2)/2,y=clamp((y1+y2)/2+random(-roughness,roughness),3,active.h-3);
    return [...lightning(x1,y1,x,y,roughness*.53,depth-1).slice(0,-1),...lightning(x,y,x2,y2,roughness*.53,depth-1)];
  }
  function line(ctx,points,progress=1) {
    ctx.beginPath();ctx.moveTo(...points[0]);
    const end=progress*(points.length-1),whole=Math.floor(end);
    for(let i=1;i<=whole;i++)ctx.lineTo(...points[i]);
    if(whole<points.length-1)ctx.lineTo(mix(points[whole][0],points[whole+1][0],end-whole),mix(points[whole][1],points[whole+1][1],end-whole));
    ctx.stroke();
  }
  function setup(s) {
    const {w,h}=s;
    s.seeds=Array.from({length:18},()=>({x:random(0,w),p:random(0,6),r:random(1,3),speed:random(8,25)}));
    if(s.type==='fire') {
      s.fw=Math.ceil(w/2);s.fh=Math.ceil(h/1.5);
      s.ink=document.createElement('canvas');s.ink.width=s.fw;s.ink.height=s.fh;
      s.inkContext=s.ink.getContext('2d');s.pixels=s.inkContext.createImageData(s.fw,s.fh);
    }
    if(s.type==='water') {
      s.surface=Array.from({length:65},()=>({y:0,v:0}));
    }
    if(s.type==='frost') {
      s.crystals=[];s.meltTrail=[];
      // Dendrites grow inward from both edges, with smaller, paired side branches.
      const branch=(x,y,angle,length,depth,delay)=>{
        const points=[[x,y]],segments=5;
        for(let i=1;i<=segments;i++) {
          x+=Math.cos(angle)*length/segments;y+=Math.sin(angle)*length/segments;
          points.push([x,y]);
          if(depth&&i>1&&i<5)for(const side of [-1,1])branch(x,y,angle+side*Math.PI/3,length*.34,depth-1,delay+i*.09);
        }
        s.crystals.push({points,delay,width:.35+depth*.22});
      };
      for(let i=0;i<Math.ceil(w/26);i++) {
        const x=i*26+random(-12,12);
        branch(x,0,Math.PI/2+random(-.5,.5),random(h*.3,h*.75),1,random(0,.8));
        branch(x+12,h,-Math.PI/2+random(-.5,.5),random(h*.3,h*.7),1,random(0,.8));
      }
      s.grain=Array.from({length:Math.ceil(w*h/18)},()=>({x:random(0,w),y:random(0,h),r:random(.25,.85),p:random(0,6)}));
    }
    if(s.type==='web') {
      s.nodes=[];s.threads=[];
      // Две угловые паутины в противоположных углах без пересечения в центре карточки
      const baseAngles=[.09,.28,.50,.74,.99,1.24,1.44];
      const radiiNorm=[.09,.20,.34,.50,.68,.86,1.08];
      const maxRx=Math.min(w*.42,206),maxRy=h*.92;
      for(const mirror of [false,true]) {
        const offset=s.nodes.length;
        const hubX=mirror?w+2:-2,hubY=mirror?h+2:-2;
        // Фиксируем угол каждого луча один раз, чтобы радиальные нити оставались ровными
        const spokeAngles=baseAngles.map((angle,a)=>angle+(a&&a<baseAngles.length-1?random(-.018,.018):0));
        for(let r=0;r<radiiNorm.length;r++) {
          const rx=maxRx*radiiNorm[r],ry=maxRy*radiiNorm[r];
          for(let a=0;a<spokeAngles.length;a++) {
            const angle=spokeAngles[a];
            const dx=Math.cos(angle)*rx,dy=Math.sin(angle)*ry;
            const x=mirror?hubX-dx:hubX+dx,y=mirror?hubY-dy:hubY+dy;
            const isAnchor=r===0||r===radiiNorm.length-1;
            s.nodes.push({x,y,restX:x,restY:y,vx:0,vy:0,pinned:isAnchor});
            const index=offset+r*spokeAngles.length+a;
            if(r)s.threads.push({a:index-spokeAngles.length,b:index,sagX:0,sagY:0,strong:true});
            // Спиральные нити рисуются только внутри видимых колец; крайнее кольцо служит креплением лучей
            if(a&&r>0&&r<radiiNorm.length-1) {
              const prev=s.nodes[index-1];
              const mx=(prev.restX+x)/2,my=(prev.restY+y)/2;
              const toHubX=hubX-mx,toHubY=hubY-my,hubDist=Math.hypot(toHubX,toHubY)||1;
              const segLen=Math.hypot(x-prev.restX,y-prev.restY);
              const sagAmount=clamp(segLen*.085,.6,2.1);
              s.threads.push({
                a:index-1,b:index,
                sagX:(toHubX/hubDist)*sagAmount,
                sagY:(toHubY/hubDist)*sagAmount,
                strong:false
              });
            }
          }
        }
      }
    }
  }
  function fire(s,t,dt) {
    const {ctx,w,h,fw,fh,pixels}=s,ramp=clamp(t*3);
    // Огонь горит только вдоль нижней кромки карточки и поднимается вверх
    for(let y=0;y<fh;y++)for(let x=0;x<fw;x++) {
      const cssY=y*h/(fh-1);
      const bottomDistance=(h-cssY)/(h*.3);
      const px=x*.065,py=y*.073+t*2.5;
      const warp=turbulence(px*.6+t*.2,py*.7)*1.9;
      const f=turbulence(px+warp,py);
      const fuel=.95-bottomDistance*1.1+f*.78-.65;
      const heat=clamp(fuel*2.2),edge=clamp(fuel*12);
      const p=(y*fw+x)*4;
      pixels.data[p]=255;
      pixels.data[p+1]=Math.round(35+220*Math.pow(heat,.8));
      pixels.data[p+2]=Math.round(8+180*Math.pow(heat,5));
      pixels.data[p+3]=Math.round(edge*(.4+heat*.55)*255*ramp);
    }
    s.inkContext.putImageData(pixels,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(s.ink,0,0,w,h);
    // Искры поднимаются от нижнего пламени по всей ширине карточки
    for(const p of s.seeds) {
      const span=h*.62,life=(t*p.speed+p.p*10)%span;
      const x=clamp(p.x+Math.sin(t*2.4+p.p)*5,6,w-6);
      ctx.fillStyle=`rgba(255,192,89,${(1-life/span)*.7*ramp})`;
      ctx.beginPath();ctx.ellipse(x,h-2-life,.65,1.5,Math.sin(p.p)*.4,0,Math.PI*2);ctx.fill();
    }
  }
  function water(s,t,dt) {
    const {ctx,w,h,surface}=s,fill=1-Math.exp(-t*1.3),level=h*(1-.76*fill);
    const index=Math.round(clamp(s.pointer.x/w)*64);
    if(Math.abs(s.pointer.v)>1)surface[index].v+=clamp(s.pointer.v,-10,10)*.07;
    s.pointer.v*=.8;
    for(let k=0;k<2;k++) {
      const next=surface.map((p,i)=>{const left=surface[Math.max(0,i-1)].y,right=surface[Math.min(64,i+1)].y;return (p.v+(left+right-2*p.y)*.2-p.y*.015)*.97;});
      surface.forEach((p,i)=>{p.v=next[i];p.y+=p.v*clamp(dt*60);});
    }
    const wave=(x)=>level+Math.sin(x*.022-t*2.2)*2+Math.sin(x*.048+t*1.6)*1.1+surface[Math.round(x/w*64)].y;
    ctx.beginPath();ctx.moveTo(0,h);for(let x=0;x<=w;x+=2)ctx.lineTo(x,wave(x));ctx.lineTo(w,h);ctx.closePath();
    const g=ctx.createLinearGradient(0,level,0,h);g.addColorStop(0,s.light?'#28addd55':'#42c9f76b');g.addColorStop(.2,s.light?'#147cbf44':'#1679bf77');g.addColorStop(1,s.light?'#06488966':'#063d8077');
    ctx.fillStyle=g;ctx.fill();ctx.save();ctx.clip();
    for(let i=0;i<10;i++) {
      const x=(i+.5)*w/10+Math.sin(t*.7+i)*12,y=h-(t*(6+i%3*3)+i*7)%h,r=1.2+i%3;
      const bubble=ctx.createRadialGradient(x-r*.4,y-r*.4,.1,x,y,r);bubble.addColorStop(0,'#d2f7ff80');bubble.addColorStop(.55,'#7ed5f300');bubble.addColorStop(1,'#cdf2ff66');
      ctx.fillStyle=bubble;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    ctx.strokeStyle=s.light?'#ffffff55':'#91e4fc44';ctx.lineWidth=.7;
    for(let i=0;i<6;i++){ctx.beginPath();for(let x=0;x<=w;x+=4){const y=h-4+Math.sin(x*.035+t*.9+i)*3+i*.6;if(!x)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
    ctx.restore();
    ctx.beginPath();for(let x=0;x<=w;x+=2){if(!x)ctx.moveTo(x,wave(x));else ctx.lineTo(x,wave(x));}
    ctx.strokeStyle=s.light?'#1385b6aa':'#b8f5ffb3';ctx.lineWidth=1.2;ctx.stroke();
    ctx.strokeStyle='#ffffff33';ctx.lineWidth=2;ctx.translate(0,2);ctx.stroke();ctx.translate(0,-2);
  }
  function electric(s,t) {
    const {ctx,w,h}=s,power=.72+.28*Math.pow(Math.sin(t*2.4),2);
    if(!s.arc||Math.floor(t*9)!==s.arcFrame) {
      s.arcFrame=Math.floor(t*9);s.arc=lightning(3,h*.72,w-3,h*.28,h*.38,6);
      s.branches=[10,24,38,51].map(i=>lightning(...s.arc[i],s.arc[i][0]+random(-35,60),random(2,h-2),h*.2,4));
    }
    const g=ctx.createRadialGradient(s.pointer.x,h/2,0,s.pointer.x,h/2,w*.55);g.addColorStop(0,`rgba(78,132,255,${power*.18})`);g.addColorStop(1,'#437aff00');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineJoin='round';ctx.lineCap='round';
    ctx.shadowColor='#428cff';ctx.shadowBlur=9;
    for(const [width,color] of [[10,`rgba(43,83,245,${power*.22})`],[3.5,`rgba(81,159,255,${power*.7})`],[1.25,`rgba(234,250,255,${power})`]]) {
      ctx.lineWidth=width;ctx.strokeStyle=color;line(ctx,s.arc);
      if(width<4)for(const branch of s.branches){ctx.globalAlpha=.6;line(ctx,branch);ctx.globalAlpha=1;}
    }
    for(const x of [4,w-4]){const glow=ctx.createRadialGradient(x,h/2,0,x,h/2,12);glow.addColorStop(0,`rgba(193,226,255,${power*.8})`);glow.addColorStop(1,'#539cff00');ctx.fillStyle=glow;ctx.fillRect(x-12,h/2-12,24,24);}
    ctx.restore();
  }
  function frost(s,t,dt) {
    const {ctx,w,h}=s,freeze=1-Math.exp(-t*.85);
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,s.light?'#76a8c788':'#b7def88c');g.addColorStop(.25,s.light?'#b8d7ed33':'#98c9ea24');
    g.addColorStop(.5,'#adcde810');g.addColorStop(.75,s.light?'#b8d7ed33':'#98c9ea24');g.addColorStop(1,s.light?'#76a8c788':'#b7def88c');
    ctx.save();ctx.globalAlpha*=freeze;ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(const crystal of s.crystals) {
      const progress=clamp((t-crystal.delay)/1.15);if(!progress)continue;
      ctx.strokeStyle=s.light?'#416b8a55':'#5f9ec53d';ctx.lineWidth=crystal.width+1;line(ctx,crystal.points,progress);
      ctx.strokeStyle=s.light?'#f8feffcc':'#e2f5ffb3';ctx.lineWidth=crystal.width;line(ctx,crystal.points,progress);
    }
    for(const grain of s.grain) {
      const edge=1-Math.min(grain.y,h-grain.y)/(h*.5);
      if(edge+noise(grain.x*.08,grain.p)*.22<1-freeze)continue;
      ctx.fillStyle=`rgba(${s.light?'74,123,155':'216,242,255'},${(.08+edge*.35)*(1+Math.sin(t*.6+grain.p)*.15)})`;
      ctx.fillRect(grain.x,grain.y,grain.r,grain.r);
    }
    ctx.restore();
    // Keep a short history so the cleared area follows the pointer and refreezes.
    s.meltTrail.push({x:s.pointer.x,y:s.pointer.y,t});
    s.meltTrail=s.meltTrail.filter(p=>t-p.t<1.6);
    ctx.save();ctx.globalCompositeOperation='destination-out';
    for(let i=0;i<s.meltTrail.length;i+=3) {
      const p=s.meltTrail[i],radius=18+12*Math.exp(-(t-p.t)*2);
      const hole=ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,radius);
      hole.addColorStop(0,'#000000d9');hole.addColorStop(.55,'#00000080');hole.addColorStop(1,'#00000000');
      ctx.fillStyle=hole;ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
    }
    ctx.restore();
  }
  function web(s,t,dt) {
    const {ctx,w,h,nodes,threads,pointer}=s;
    const windX=clamp(pointer.v,-14,14),windY=clamp(pointer.vy||0,-14,14);
    for(const n of nodes) {
      if(n.pinned)continue;
      const distance=Math.hypot(n.restX-pointer.x,n.restY-pointer.y);
      const influence=Math.exp(-distance*distance/(70*70));
      n.vx+=((n.restX-n.x)*65-n.vx*11+windX*influence*28)*dt;
      n.vy+=((n.restY-n.y)*65-n.vy*11+windY*influence*28)*dt;
      n.x=clamp(n.x+n.vx*dt,n.restX-4,n.restX+4);
      n.y=clamp(n.y+n.vy*dt,n.restY-4,n.restY+4);
    }
    pointer.v*=Math.exp(-dt*7);pointer.vy=(pointer.vy||0)*Math.exp(-dt*7);
    ctx.lineCap='round';
    for(const strand of threads) {
      const a=nodes[strand.a],b=nodes[strand.b];
      ctx.lineWidth=strand.strong?.7:.45;
      ctx.strokeStyle=s.light?(strand.strong?'#576d8299':'#647e936e'):(strand.strong?'#dcebf2a6':'#c6dce97a');
      ctx.beginPath();ctx.moveTo(a.x,a.y);
      ctx.quadraticCurveTo((a.x+b.x)/2+strand.sagX,(a.y+b.y)/2+strand.sagY,b.x,b.y);ctx.stroke();
    }
    for(let i=0;i<nodes.length;i++) {
      if(i%7!==2)continue;
      const n=nodes[i];
      if(n.pinned||n.x<4||n.x>w-4||n.y<4||n.y>h-4)continue;
      ctx.fillStyle=s.light?'#90a6b380':'#effaffb3';
      ctx.beginPath();ctx.ellipse(n.x,n.y,.65,.85,0,0,Math.PI*2);ctx.fill();
    }
  }
  const painters={fire,water,electric,frost,web};
  function destroy(s) {
    cancelAnimationFrame(s.frame);s.canvas.remove();s.card.classList.remove('has-material-effect');
    if(active===s)active=null;
  }
  function stop(immediate=false) {
    if(!active)return;
    if(immediate)destroy(active);else if(active.release===null)active.release=performance.now();
  }
  function render(now) {
    const s=active;if(!s)return;
    const dt=Math.min(.04,Math.max(.001,(now-s.last)/1000));s.last=now;
    if(document.hidden||!capable.matches||s.card.closest('.depth-scene')?.inert){destroy(s);return;}
    const alpha=s.release===null?clamp((now-s.start)/180):1-clamp((now-s.release)/250);
    if(!alpha&&s.release!==null){destroy(s);return;}
    s.ctx.clearRect(0,0,s.w,s.h);s.ctx.globalAlpha=1;
    painters[s.type](s,(now-s.start)/1000,dt);
    s.canvas.style.opacity=String(alpha);
    s.frame=requestAnimationFrame(render);
  }
  for(const card of document.querySelectorAll('.skills-data[data-effect]:not([data-effect="stars"])')) {
    card.addEventListener('pointerenter',event=>{
      if(!capable.matches||event.pointerType==='touch')return;
      stop(true);
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)return;
      const w=card.clientWidth,h=card.clientHeight;if(!w||!h)return;
      const dpr=Math.min(window.devicePixelRatio||1,2),rect=card.getBoundingClientRect();
      const materialHeight=h;
      canvas.className='service-material';canvas.setAttribute('aria-hidden','true');canvas.width=Math.round(w*dpr);canvas.height=Math.round(materialHeight*dpr);
      canvas.style.width=w+'px';canvas.style.height=materialHeight+'px';ctx.setTransform(dpr,0,0,dpr,0,0);
      const s={card,canvas,ctx,w,h,type:card.dataset.effect,light:document.documentElement.dataset.theme==='light',pointer:{x:(event.clientX-rect.left)*w/rect.width,y:(event.clientY-rect.top)*h/rect.height,v:0,vy:0},start:performance.now(),last:performance.now(),frame:0,release:null};
      card.append(canvas);card.classList.add('has-material-effect');active=s;setup(s);s.frame=requestAnimationFrame(render);
    });
    card.addEventListener('pointermove',event=>{
      if(active?.card!==card)return;
      const rect=card.getBoundingClientRect(),x=(event.clientX-rect.left)*active.w/rect.width;
      const y=(event.clientY-rect.top)*active.h/rect.height;
      active.pointer.v=x-active.pointer.x;active.pointer.vy=y-active.pointer.y;active.pointer.x=x;active.pointer.y=y;
    },{passive:true});
    card.addEventListener('pointerleave',()=>{if(active?.card===card)stop();});
    card.addEventListener('pointercancel',()=>{if(active?.card===card)stop(true);});
  }
  capable.addEventListener('change',()=>stop(true));
  window.addEventListener('blur',()=>stop(true));
  window.addEventListener('resize',()=>stop(true),{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true);});
  document.addEventListener('portfolio-language-change',()=>stop(true));
  document.addEventListener('portfolio-flight',()=>{if(active&&active.card.closest('.depth-scene')?.inert)stop(true);});
})();
