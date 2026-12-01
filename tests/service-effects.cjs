const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

test('all five material renderers stay finite and release canvases and animation frames',()=>{
  let now=0,id=0;const frames=new Map(),allCanvases=[],globalListeners=new Map();
  const media={matches:true,addEventListener:(name,fn)=>globalListeners.set('media-'+name,fn)};
  const makeContext=()=>new Proxy({}, {get(target,key){
    if(key in target)return target[key];
    if(key==='hasPixels')return false;
    if(key==='putImageData')return image=>{
      target.hasPixels=image.data.some((value,i)=>i%4===3&&value>0);
      for(const ratio of [.35,.5,.65]){
        const index=(Math.floor(image.height*ratio)*image.width+Math.floor(image.width/2))*4+3;
        assert.equal(image.data[index],0,'perimeter fire must leave the text area transparent');
      }
      // Верхняя кромка и бока выше нижней зоны должны быть полностью прозрачными (огонь только снизу)
      for(let x=0;x<image.width;x++){
        assert.equal(image.data[x*4+3],0,'fire must stay off the top edge');
      }
      const sideY=Math.floor(image.height*.2);
      assert.equal(image.data[(sideY*image.width)*4+3],0,'fire must stay off the upper left side');
      assert.equal(image.data[(sideY*image.width+image.width-1)*4+3],0,'fire must stay off the upper right side');
      let bottomLit=false;
      for(let x=0;x<image.width;x++)if(image.data[((image.height-1)*image.width+x)*4+3]>0){bottomLit=true;break;}
      assert.equal(bottomLit,true,'fire must glow along the bottom edge');
    };
    if(key==='drawImage')return canvas=>assert.equal(canvas.getContext('2d').hasPixels,true,'fire must display the canvas that received its simulated heat');
    if(key==='createImageData')return (w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
    if(key==='curves')return target.curves=[];
    if(key==='clearRect')return ()=>{target.curves=[];target.segments=[];};
    if(key==='moveTo')return (x,y)=>{assert.ok(Number.isFinite(x)&&Number.isFinite(y));target.lastPoint=[x,y];};
    if(key==='quadraticCurveTo')return (...args)=>{
      assert.ok(args.every(Number.isFinite));
      (target.curves||=[]).push(args);
      if(target.lastPoint)(target.segments||=[]).push([...target.lastPoint,args[2],args[3]]);
    };
    if(key==='createLinearGradient'||key==='createRadialGradient')return (...args)=>{assert.ok(args.every(Number.isFinite));return {addColorStop(position){assert.ok(position>=0&&position<=1);}};};
    return (...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),String(key));};
  }});
  const makeCanvas=()=>{const ctx=makeContext();const canvas={removed:false,style:{},setAttribute(){},getContext:()=>ctx,remove(){this.removed=true;}};allCanvases.push(canvas);return canvas;};
  const cards=['fire','water','electric','frost','web'].map(type=>{
    const classes=new Set(),listeners=new Map();
    return {dataset:{effect:type},clientWidth:490,clientHeight:52,classes,listeners,canvas:null,
      classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},addEventListener:(name,fn)=>listeners.set(name,fn),
      getBoundingClientRect:()=>({left:0,top:0,width:490,height:52}),closest:()=>({inert:false}),append(canvas){this.canvas=canvas;}};
  });
  const document={hidden:false,documentElement:{dataset:{theme:'dark'}},querySelectorAll:()=>cards,createElement:makeCanvas,addEventListener:(name,fn)=>globalListeners.set(name,fn)};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../elements/service-effects.js'),'utf8'),{
    document,window:{devicePixelRatio:2,addEventListener:(name,fn)=>globalListeners.set(name,fn)},matchMedia:()=>media,performance:{now:()=>now},
    requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)
  });
  const advance=ms=>{for(let i=0;i<Math.ceil(ms/(1000/60));i++){now+=1000/60;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(now));}};
  for(const card of cards){
    card.listeners.get('pointerenter')({pointerType:'mouse',clientX:245,clientY:26});
    advance(1900);assert.ok(card.classes.has('has-material-effect'),card.dataset.effect);assert.equal(frames.size,1);
    const rest=card.dataset.effect==='web'?JSON.stringify(card.canvas.getContext('2d').curves):null;
    if(card.dataset.effect==='web'){
      for(const [x1,y1,x2,y2] of card.canvas.getContext('2d').segments){
        assert.ok((x1<245&&x2<245)||(x1>245&&x2>245),'corner webs must not overlap in the center');
        assert.ok(!(Math.abs(y2-y1)>30&&Math.abs(x2-x1)<4),'web must not draw vertical edge chords');
      }
    }
    card.listeners.get('pointermove')({clientX:280,clientY:30});advance(100);
    if(rest){
      assert.notEqual(JSON.stringify(card.canvas.getContext('2d').curves),rest,'web must react to the cursor');
      advance(4000);
      const original=JSON.parse(rest),settled=card.canvas.getContext('2d').curves;
      assert.ok(settled.every((curve,i)=>curve.every((value,j)=>Math.abs(value-original[i][j])<.01)),'web must settle after the pointer stops');
      const before=JSON.parse(rest).flat(),after=card.canvas.getContext('2d').curves.flat();
      assert.equal(before.length,after.length);
      assert.ok(Math.max(...after.map((value,i)=>Math.abs(value-before[i])))<.01,'web must settle after the cursor stops');
    }
    card.listeners.get('pointerleave')();advance(400);
    assert.ok(card.canvas.removed);assert.equal(frames.size,0);assert.equal(card.classes.size,0);
  }
  cards[0].listeners.get('pointerenter')({pointerType:'mouse',clientX:200,clientY:26});advance(50);
  cards[1].listeners.get('pointerenter')({pointerType:'mouse',clientX:200,clientY:26});assert.ok(cards[0].canvas.removed);advance(50);
  media.matches=false;globalListeners.get('media-change')();assert.equal(frames.size,0);assert.ok(cards[1].canvas.removed);
  cards[2].listeners.get('pointerenter')({pointerType:'mouse',clientX:200});assert.equal(frames.size,0);
  media.matches=true;cards[3].listeners.get('pointerenter')({pointerType:'touch',clientX:200});assert.equal(frames.size,0);
});
