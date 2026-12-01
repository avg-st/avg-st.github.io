const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const vm=require('node:vm');
const motion=require('../elements/motion-state.js');
const rows=require('../elements/translations.js');
const makeI18n=require('../elements/i18n.js');
const root=path.resolve(__dirname,'..');
const translator=language=>makeI18n({navigator:{languages:[language]}},rows);

test('arriving text grows monotonically and releases its scale layer at full size',()=>{
  const code=fs.readFileSync(path.join(root,'elements/depth-scroll.js'),'utf8');
  const flyUnit=vm.runInNewContext(code.slice(code.indexOf('  const clamp'),code.indexOf('  function render'))+'\nflyUnit;', {innerWidth:1440,innerHeight:1000});
  const unit={element:{style:{}},left:80,top:200,width:500,height:160};
  let previous=0;
  for(let i=0;i<100;i++){
    flyUnit(unit,i/100,0);
    const scale=Number(unit.element.style.scale);
    assert.ok(scale>=previous&&scale<1);previous=scale;
  }
  flyUnit(unit,1,0);
  assert.equal(unit.element.style.scale,'none');
  assert.equal(unit.element.style.translate,'none');
  assert.equal(unit.element.style.visibility,'visible');
  flyUnit(unit,.5,0);
  assert.ok(Number(unit.element.style.scale)<1,'reverse travel must still animate');
});

test('rounding a section destination cannot leave its text enlarged by perspective',()=>{
  for(const read of [0,40,1116.25,2232.5])for(const travel of [2857.6,3200,3456]){
    for(const offset of [-.5,0,.25,.5,.99,1])assert.equal(motion.sceneExit(read+offset,read,travel),0);
    assert.ok(motion.sceneExit(read+2,read,travel)>0);
    assert.equal(motion.sceneExit(read+travel,read,travel),1);
  }
});

test('labels release their 3D layer after the pointer leaves',()=>{
  const listeners=new Map(),frames=new Map(),classes=new Set(),properties=new Map();let id=0,now=0;
  const tag={classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)},style:{setProperty:(k,v)=>properties.set(k,v),removeProperty:k=>properties.delete(k)},addEventListener:(k,v)=>listeners.set(k,v),getBoundingClientRect:()=>({left:0,top:0,width:120,height:40})};
  vm.runInNewContext(fs.readFileSync(path.join(root,'elements/hero-tags.js'),'utf8'),{
    document:{documentElement:{classList:{contains:()=>false}},querySelectorAll:()=>[tag]},
    window:{PortfolioMotion:motion,addEventListener(){}},matchMedia:()=>({matches:false,addEventListener(){}}),
    requestAnimationFrame:fn=>{frames.set(++id,fn);return id;}
  });
  const settle=()=>{for(let i=0;frames.size&&i<600;i++){now+=1000/60;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(now));}assert.equal(frames.size,0);};
  listeners.get('pointermove')({pointerType:'mouse',clientX:100,clientY:5});settle();
  assert.ok(classes.has('is-tilting'));assert.ok(properties.size);
  listeners.get('pointerleave')();settle();
  assert.equal(classes.has('is-tilting'),false);assert.equal(properties.size,0);
});

test('Home scroll hint waits for idle, hides on scroll and appears only once',()=>{
  let now=0,id=0;const timers=new Map(),listeners=new Map();
  const classes=()=>{const values=new Set();return {add:value=>values.add(value),remove:value=>values.delete(value),contains:value=>values.has(value)};};
  const scene={classList:classes(),style:{visibility:'visible',opacity:'1'}};scene.classList.add('is-current');
  const hint={classList:classes(),setAttribute(){}};
  const events={addEventListener:(type,callback)=>listeners.set(type,callback)};
  const document={...events,readyState:'complete',hidden:false,documentElement:{classList:classes()},body:{append(){}},createElement:()=>hint,getElementById:()=>({closest:()=>scene}),querySelector:()=>null};
  vm.runInNewContext(fs.readFileSync(path.join(root,'elements/home-scroll-hint.js'),'utf8'),{document,window:events,setTimeout:(fn,delay)=>{timers.set(++id,{fn,at:now+delay});return id;},clearTimeout:id=>timers.delete(id)});
  const advance=ms=>{const end=now+ms;while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();}now=end;};
  advance(7000);listeners.get('portfolio-flight')();assert.equal(hint.classList.contains('is-visible'),false);
  listeners.get('scroll')();advance(7999);assert.equal(hint.classList.contains('is-visible'),false);
  advance(1);assert.equal(hint.classList.contains('is-visible'),true);
  advance(2600);assert.equal(hint.classList.contains('is-visible'),false);
  listeners.get('portfolio-flight')();advance(30000);assert.equal(hint.classList.contains('is-visible'),false);
});
test('tilt returns gently without overshoot and at the same speed on different displays',()=>{
  const simulate=(hz,seconds,tracking)=>{
    let value=1;
    for(let frame=0;frame<Math.round(hz*seconds);frame++)value+=(0-value)*motion.tiltBlend(1/hz,tracking);
    return value;
  };
  assert.ok(1-motion.tiltBlend(1/60,false)>.97,'leaving must not cause a large first-frame jump');
  const returned=simulate(60,2,false);
  assert.ok(returned>.04&&returned<.05);
  for(const hz of [30,120,144])assert.ok(Math.abs(simulate(hz,2,false)-returned)<1e-10);
  assert.ok(simulate(60,.5,true)<.02,'cursor tracking stays responsive');
  assert.ok(motion.tiltBlend(10,false)<.08,'resuming a suspended tab must not snap the pose');
});
test('avatar tilt remains finite and bounded during scaling and reverse flights',()=>{
  for(const size of [0,.01,7,8,319,10000])for(const coordinate of [-1e6,0,500,1e6,NaN,Infinity]) {
    const tilt=motion.pointerTilt({left:10,top:20,width:size,height:size},coordinate,coordinate);
    assert.ok(Number.isFinite(tilt.x)&&Number.isFinite(tilt.y));
    assert.ok(Math.abs(tilt.x)<=.5&&Math.abs(tilt.y)<=.5);
  }
  assert.deepEqual(motion.pointerTilt({left:10,top:20,width:200,height:400},110,220),{x:0,y:0});
});
test('live avatar recovers under a stationary cursor after inert changes, micro-scrolls and reverse arrival',()=>{
  const code=fs.readFileSync(path.join(root,'main.js'),'utf8');
  const listeners=new Map(),frames=new Map();let nextFrame=1,definition;
  const events={addEventListener:(type,callback)=>listeners.set(type,callback),removeEventListener:(type)=>listeners.delete(type)};
  const scene={inert:false,style:{visibility:'visible',opacity:'1'}};
  let bounds={left:100,top:100,width:200,height:300};
  const document={...events,hidden:false};
  vm.runInNewContext(code.slice(code.indexOf("  Vue.component('card'"),code.indexOf('  const app = new Vue')),{Vue:{component:(_,value)=>{definition=value;}},window:{...events,PortfolioMotion:motion},document,requestAnimationFrame:callback=>{const id=nextFrame++;frames.set(id,callback);return id;},cancelAnimationFrame:id=>frames.delete(id)});
  const card={...definition.data(),$el:{closest:()=>scene,getBoundingClientRect:()=>bounds}};
  for(const [key,method] of Object.entries(definition.methods))card[key]=method.bind(card);
  definition.mounted.call(card);
  const settle=()=>{for(let i=0;frames.size&&i<400;i++){const pending=[...frames.values()];frames.clear();pending.forEach(callback=>callback());}assert.equal(frames.size,0);};
  listeners.get('pointermove')({pointerType:'mouse',clientX:260,clientY:200,target:{closest:()=>null}});
  settle();assert.ok(card.mouseX>.29);assert.equal(card.isPointerOver,true);
  scene.inert=true;listeners.get('portfolio-flight')();settle();assert.ok(card.mouseX>.29);assert.equal(card.isPointerOver,true);
  bounds={...bounds,left:500};listeners.get('portfolio-flight')();settle();assert.ok(Math.abs(card.mouseX)<.001);assert.equal(card.isPointerOver,false);
  assert.ok(card._pointer,'a moving scene must not discard the physical pointer');
  bounds={...bounds,left:101};scene.inert=false;listeners.get('portfolio-flight')();settle();assert.ok(card.mouseX>.29);
  scene.style.visibility='hidden';listeners.get('portfolio-flight')();settle();assert.ok(Math.abs(card.mouseX)<.001);assert.equal(card.isPointerOver,false);
  scene.style.visibility='visible';listeners.get('portfolio-flight')();settle();assert.ok(card.mouseX>.29);assert.equal(card.isPointerOver,true);
  listeners.get('pointermove')({pointerType:'mouse',clientX:201,clientY:250,target:{closest:()=>null}});
  settle();assert.ok(Math.abs(card.mouseX)<.001);assert.equal(card.isPointerOver,true,'the glow must remain active at the neutral center');
  listeners.get('blur')();settle();assert.equal(card._pointer,null);assert.ok(Math.abs(card.mouseX)<.001);
  definition.beforeDestroy.call(card);assert.equal(listeners.size,0);
});
test('a whole section assembles in sequence without additional scrolling, within the flight duration',()=>{
  for(const count of [1,5,6,10,30]) {
    assert.equal(motion.chainProgress(null,10000,0,count),0);
    assert.ok(motion.chainProgress(100,700,0,count)>0);
    if(count>1)assert.ok(motion.chainProgress(100,700,0,count)>motion.chainProgress(100,700,count-1,count));
    for(let index=0;index<count;index++) {
      assert.equal(motion.chainProgress(100,1900,index,count),1);
      assert.equal(motion.chainProgress(100,100000,index,count),1);
      assert.equal(motion.chainProgress(100,-100,index,count),0);
    }
  }
});
test('ribbon unfolds only after forward arrival, reverses already unfolded, then winds up on departure',()=>{
  const state={amount:0,started:null,from:0};
  const frame=(local,now,direction=1,settled=false)=>motion.ribbon(state,{local,now,direction,settled,read:2000,approach:2500});
  assert.equal(frame(-200,0).progress,0);
  assert.equal(frame(0,100,1,false).progress,0);
  assert.equal(frame(0,200,1,true).progress,0);
  assert.equal(frame(0,1250,1,true).progress,.5);
  assert.equal(frame(0,2300,1,true).progress,1);
  assert.equal(frame(2300,3000,-1).progress,1);
  assert.equal(frame(2000,3100,-1,true).progress,1);
  assert.equal(frame(0,3200,-1,true).progress,1);
  const winding=frame(-800,3300,-1).progress;
  assert.ok(winding>0&&winding<1);
  assert.equal(frame(-2000,3400,-1).progress,0);
  assert.equal(frame(0,3500,1,true).progress,0);
  assert.equal(frame(0,5600,1,true).progress,1);
});
test('primary system language controls localization; unsupported languages use English',()=>{
  for(const [locale,expected] of [['ru-RU','ru'],['es-ES','es'],['es-MX','es'],['en-GB','en'],['fr-FR','en'],['RU_ru','ru'],['uk-UA','uk'],['UK_ua','uk'],['uk','uk']])assert.equal(translator(locale).language,expected);
  assert.equal(makeI18n({navigator:{languages:['fr','ru']}},rows).language,'en');
  assert.equal(makeI18n({navigator:{language:'es'}},rows).language,'es');
  assert.equal(makeI18n({},rows).language,'en');
  assert.equal(translator('ru').t('View Weather App'),'Посмотреть приложение погоды');
  assert.equal(translator('es').t('Weather App preview'),'Vista previa de App del tiempo');
  assert.equal(translator('ru').t('3 project image(s) could not load. Their links remain available.'),'Не удалось загрузить изображения: 3. Ссылки на проекты доступны.');
  assert.equal(translator('en').t('Частые вопросы'),'Frequently Asked Questions');
  assert.equal(translator('uk-UA').t('Launched.'),'Готовий до запуску.');
  assert.equal(translator('uk-UA').t('View Weather App'),'Переглянути застосунок погоди');
  assert.equal(translator('uk-UA').t('Weather App preview'),'Попередній перегляд: Застосунок погоди');
  assert.equal(translator('uk-UA').t('3 project image(s) could not load. Their links remain available.'),'Не вдалося завантажити зображення: 3. Посилання на проєкти доступні.');
  assert.equal(translator('en').t('Готовий до запуску.'),'Launched.');
});
test('all HTML interface text and accessible labels have Russian, Spanish and Ukrainian translations',()=>{
  const python=String.raw`
import json,sys
from html.parser import HTMLParser
class Copy(HTMLParser):
 def __init__(self): super().__init__(); self.skip=0; self.strings=[]
 def handle_starttag(self,tag,attrs):
  if tag in ['script','style']: self.skip+=1
  for key,value in attrs:
   if key in ['aria-label','title','alt','placeholder'] and value: self.strings.append(value)
 def handle_endtag(self,tag):
  if tag in ['script','style']: self.skip-=1
 def handle_data(self,text):
  if not self.skip and text.strip(): self.strings.append(text)
strings=[]
for file in sys.argv[1:]:
 p=Copy(); p.feed(open(file,encoding='utf8').read()); strings+=p.strings
print(json.dumps(strings))
`;
  const parsed=spawnSync('python',['-c',python,path.join(root,'index.html'),path.join(root,'elements/ribbon/index.html')],{encoding:'utf8'});
  assert.equal(parsed.status,0,parsed.stderr);
  const normalize=translator('en').normalize;
  const known=new Set(rows.map(row=>normalize(row[0])));
  const unchanged=new Set(['AVG','Dev','.','AVG DEV','AVG Dev.','React Native','TypeScript','iOS & Android','Threads','image']);
  const missing=JSON.parse(parsed.stdout).map(normalize).filter(text=>!known.has(text)&&!unchanged.has(text)&&!/^\d+%?$/.test(text));
  assert.deepEqual([...new Set(missing)],[]);
  for(const row of rows){
    assert.equal(row.length,4);assert.ok(row.every(text=>typeof text==='string'&&text.trim()));
    const placeholders=text=>[...text.matchAll(/\{\w+\}/g)].map(match=>match[0]).sort();
    assert.deepEqual(placeholders(row[3]),placeholders(row[0]),row[0]);
  }
});
test('every model has localized service copy and metadata',()=>{
  const models=fs.readFileSync(path.join(root,'elements/pedestal.js'),'utf8');
  const ids=[...models.matchAll(/id: '([^']+)'/g)].map(match=>match[1]);
  assert.equal(ids.length,18);
  for(const id of ids){assert.equal(global.PortfolioModelTranslations[id].length,3);assert.ok(global.PortfolioModelTranslations[id].every(text=>text.length>80));}
  const known=new Set(rows.map(row=>row[0]));
  for(const match of models.matchAll(/(?:name|category): '([^']+)'/g))assert.ok(known.has(match[1]),match[1]);
});
