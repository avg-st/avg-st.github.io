/* A single, brief invitation after eight seconds without scrolling in Home. */
(() => {
  const home=document.getElementById('home');
  if(!home||document.documentElement.classList.contains('reading-mode'))return;
  const hint=document.createElement('div');
  hint.className='home-scroll-hint';hint.setAttribute('aria-hidden','true');
  hint.innerHTML='<svg viewBox="0 0 32 64" focusable="false"><g><path d="M8 15 L16 22 L24 15"/></g><g><path d="M8 15 L16 22 L24 15"/></g><g><path d="M8 15 L16 22 L24 15"/></g></svg>';
  document.body.append(hint);
  let waiting=null,hiding=null,shown=false,ready=document.readyState==='complete';
  const eligible=()=>{
    if(!ready||document.hidden||document.documentElement.classList.contains('auto-flight')||document.querySelector('dialog[open]'))return false;
    const scene=home.closest('.depth-scene');
    if(scene)return scene.classList.contains('is-current')&&scene.style.visibility!=='hidden'&&Number(scene.style.opacity||1)>.9;
    const rect=home.getBoundingClientRect();
    return rect.top<=innerHeight*.25&&rect.bottom>=innerHeight*.75;
  };
  const hide=()=>{hint.classList.remove('is-visible');clearTimeout(hiding);hiding=null;};
  const clear=()=>{clearTimeout(waiting);waiting=null;hide();};
  function sync() {
    if(!eligible()){clear();return;}
    if(shown||waiting!==null)return;
    waiting=setTimeout(()=>{
      waiting=null;if(!eligible())return;
      shown=true;hint.classList.add('is-visible');
      hiding=setTimeout(hide,2600);
    },8000);
  }
  const activity=()=>{clear();sync();};
  document.addEventListener('portfolio-flight',sync);
  window.addEventListener('scroll',activity,{passive:true});
  window.addEventListener('wheel',activity,{passive:true});
  window.addEventListener('touchmove',activity,{passive:true});
  window.addEventListener('resize',activity,{passive:true});
  window.addEventListener('blur',clear);
  window.addEventListener('focus',sync);
  window.addEventListener('keydown',event=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key))activity();});
  document.addEventListener('visibilitychange',()=>{clear();sync();});
  window.addEventListener('load',()=>{ready=true;sync();},{once:true});
  sync();
})();
