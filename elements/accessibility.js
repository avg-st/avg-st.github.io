(() => {
  const reading=document.documentElement.classList.contains('reading-mode');
  const link=document.getElementById('reading-mode-link');
  if(reading&&link){link.href='./#home';link.textContent='Return to animated site';}
  const toggle=document.getElementById('nav-toggle'),menu=document.getElementById('nav-menu');
  const compact=matchMedia('(max-width:768px)');
  const syncMenu=()=>{
    if(!menu||!toggle)return;
    const expanded=menu.classList.contains('show');
    menu.inert=compact.matches&&!expanded;
    toggle.setAttribute('aria-expanded',String(expanded));
  };
  if(menu)new MutationObserver(syncMenu).observe(menu,{attributes:true,attributeFilter:['class']});
  compact.addEventListener('change',syncMenu);syncMenu();
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&menu?.classList.contains('show')) {
      menu.classList.remove('show');toggle.setAttribute('aria-expanded','false');toggle.focus();
    }
  });
  document.querySelector('.skip-link')?.addEventListener('click',()=>{
    const home=document.getElementById('home'),started=performance.now();
    const focusHome=()=>{
      const scene=home.closest('.depth-scene');
      if(!scene||!scene.inert)home.focus({preventScroll:true});
      else if(performance.now()-started<2500)requestAnimationFrame(focusHome);
    };
    requestAnimationFrame(focusHome);
  });
  // Update share metadata along with the interface's automatically selected language.
  const descriptions={
    en:'Custom iOS and Android apps with React Native. Explore AVG Dev. projects, interactive 3D showcases, UI/UX design and business integrations.',
    ru:'Разработка приложений для iOS и Android на React Native. Проекты AVG Dev., UI/UX-дизайн, интерактивные 3D-витрины и интеграции для бизнеса.',
    es:'Apps para iOS y Android con React Native. Descubre los proyectos de AVG Dev., diseño UI/UX, vitrinas 3D interactivas e integraciones para tu negocio.',
    uk:'Розробка застосунків для iOS та Android на React Native. Проєкти AVG Dev., UI/UX-дизайн, інтерактивні 3D-вітрини та інтеграції для бізнесу.'
  };
  const metadata=()=>{
    const language=window.PortfolioI18n?.language||'en';
    for(const selector of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]'])document.querySelector(selector)?.setAttribute('content',descriptions[language]);
    for(const selector of ['meta[property="og:title"]','meta[name="twitter:title"]'])document.querySelector(selector)?.setAttribute('content',document.title);
    document.querySelector('meta[property="og:locale"]')?.setAttribute('content',{en:'en_US',ru:'ru_RU',es:'es_ES',uk:'uk_UA'}[language]);
  };
  metadata();document.addEventListener('portfolio-language-change',metadata);
})();
