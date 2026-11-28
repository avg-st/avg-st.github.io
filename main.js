// main.js
// Объединяет script.js и background.js, избегая конфликтов

// Убедимся, что код выполняется после загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
  // === Меню и навигация (из script.js) ===
  const showMenu = (toggleId, navId) => {
    const toggle = document.getElementById(toggleId);
    const nav = document.getElementById(navId);

    if (toggle && nav) {
      toggle.addEventListener('click', () => {
        nav.classList.toggle('show');
        toggle.setAttribute('aria-expanded',String(nav.classList.contains('show')));
      });
    }
  };

  showMenu('nav-toggle', 'nav-menu');

  const navLink = document.querySelectorAll('.nav-link');

  function linkAction() {
    navLink.forEach((n) => n.classList.remove('active'));
    this.classList.add('active');

    const navMenu = document.getElementById('nav-menu');
    navMenu.classList.remove('show');
    document.getElementById('nav-toggle').setAttribute('aria-expanded','false');
  }

  navLink.forEach((n) => n.addEventListener('click', linkAction));

  // === ScrollReveal анимации (из script.js) ===
  const reduceRevealMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sr = document.documentElement.classList.contains('depth-enabled') || document.documentElement.classList.contains('reading-mode') ? { reveal() {} } : ScrollReveal({
    origin: 'top',
    distance: reduceRevealMotion ? '0px' : '80px',
    duration: reduceRevealMotion ? 0 : 2000,
    reset: false,
  });

  sr.reveal('.home-title', {});
  sr.reveal('.button', { delay: 200 });
  sr.reveal('.home-img', { delay: 400 });
  sr.reveal('.home-social', { delay: 400 });
  sr.reveal('.about-img', {});
  sr.reveal('.about-subtitle', { delay: 200 });
  sr.reveal('.about-text', { delay: 400 });
  sr.reveal('.skills-subtitle', { delay: 100 });
  sr.reveal('.skills-text', { delay: 150 });
  sr.reveal('.skills-data', { interval: 200 });
  sr.reveal('.skills-img', { delay: 400 });
  sr.reveal('.work-img', { interval: 200 });
  sr.reveal('.content2', { interval: 200 });
  // Cover the newer sections without animating nested content twice.
  sr.reveal('.section-title', {});
  sr.reveal('.hero-eyebrow', {});
  sr.reveal('.hero-description', { delay: 150 });
  sr.reveal('.hero-secondary', { delay: 200 });
  sr.reveal('.hero-stack', { delay: 250 });
  sr.reveal('.hero-art', { distance: '0px', delay: 200 });
  sr.reveal('.about-container > .container', { distance: '0px' });
  sr.reveal('.ribbon-showcase-frame', { distance: '0px' });
  sr.reveal('.project-filter-card', { interval: 120, distance: reduceRevealMotion ? '0px' : '32px' });
  sr.reveal('.faq-item', { interval: 120, distance: reduceRevealMotion ? '0px' : '32px' });
  sr.reveal('.scroll-effect-footer', { distance: '0px' });

  // === Vue компонент для карточки (из background.js) ===
  Vue.config.devtools = true;

  Vue.component('card', {
    template: `
      <div class="card-wrap"
        :class="{'is-pointer-over':isPointerOver}"
        ref="card">
        <div class="card"
          :style="cardStyle">
          <div class="card-bg" role="img" aria-label="Portrait of Pavel Avgust" :style="[cardBgTransform, cardBgImage]"></div>
          <div class="card-info">
            <slot name="header"></slot>
            <slot name="content"></slot>
          </div>
        </div>
      </div>`,
    mounted() {
      this._tiltFrame=0;this._pointer=null;
      this._onFlight=()=>{
        const scene=this.$el.closest('.depth-scene');
        const visible=!document.hidden&&(!scene||(scene.style.visibility!=='hidden'&&Number(scene.style.opacity||1)>.15));
        const bounds=this.$el.getBoundingClientRect();
        this.isPointerOver=window.PortfolioMotion.cardContainsPointer(bounds,this._pointer,visible);
        const target=window.PortfolioMotion.cardTilt(bounds,this._pointer,visible);
        this.targetMouseX=target.x;this.targetMouseY=target.y;this.animateTilt();
      };
      this._onPointerOut=e=>{if(e.relatedTarget===null)this.handleMouseLeave();};
      // Scene transforms/inert can produce pointerleave without any mouse movement.
      // Track the physical pointer independently and re-evaluate the live card bounds.
      window.addEventListener('pointermove',this.handleMouseMove,{passive:true});
      window.addEventListener('pointerout',this._onPointerOut);
      window.addEventListener('pointercancel',this.handleMouseLeave);
      window.addEventListener('blur',this.handleMouseLeave);
      document.addEventListener('portfolio-flight',this._onFlight);
      window.addEventListener('resize',this.handleMouseLeave);
      document.addEventListener('visibilitychange',this.handleMouseLeave);
    },
    beforeDestroy() {
      cancelAnimationFrame(this._tiltFrame);
      window.removeEventListener('pointermove',this.handleMouseMove);
      window.removeEventListener('pointerout',this._onPointerOut);
      window.removeEventListener('pointercancel',this.handleMouseLeave);
      window.removeEventListener('blur',this.handleMouseLeave);
      document.removeEventListener('portfolio-flight',this._onFlight);
      window.removeEventListener('resize',this.handleMouseLeave);
      document.removeEventListener('visibilitychange',this.handleMouseLeave);
    },
    props: ['dataImage'],
    data: () => ({
      mouseX: 0,
      mouseY: 0,
      targetMouseX:0,targetMouseY:0,
      isPointerOver:false,
    }),
    computed: {
      mousePX() {
        return Number.isFinite(this.mouseX)?Math.max(-.5,Math.min(.5,this.mouseX)):0;
      },
      mousePY() {
        return Number.isFinite(this.mouseY)?Math.max(-.5,Math.min(.5,this.mouseY)):0;
      },
      cardStyle() {
        const rX = this.mousePX * 30;
        const rY = this.mousePY * -30;
        return {
          transform: `rotateY(${rX}deg) rotateX(${rY}deg)`,
        };
      },
      cardBgTransform() {
        const tX = this.mousePX * -40;
        const tY = this.mousePY * -40;
        return {
          transform: `translateX(${tX}px) translateY(${tY}px)`,
        };
      },
      cardBgImage() {
        return {
          backgroundImage: `url(${this.dataImage})`,
        };
      },
    },
    methods: {
      handleMouseMove(e) {
        if(e.pointerType==='touch')return;
        this._pointer=e.target?.closest?.('.l-header,dialog[open]')?null:{x:e.clientX,y:e.clientY};
        this._onFlight();
      },
      animateTilt() {
        if(this._tiltFrame)return;
        let previous=null;
        const step=now=>{
          this._tiltFrame=0;
          const dt=previous===null||!Number.isFinite(now)?1/60:(now-previous)/1000;
          previous=now;
          const blend=window.PortfolioMotion.tiltBlend(dt,this.targetMouseX!==0||this.targetMouseY!==0);
          this.mouseX+=(this.targetMouseX-this.mouseX)*blend;this.mouseY+=(this.targetMouseY-this.mouseY)*blend;
          if(Math.abs(this.mouseX-this.targetMouseX)+Math.abs(this.mouseY-this.targetMouseY)>.0005)this._tiltFrame=requestAnimationFrame(step);
        };
        this._tiltFrame=requestAnimationFrame(step);
      },
      handleMouseLeave() {
        this.isPointerOver=false;
        this._pointer=null;this.targetMouseX=this.targetMouseY=0;this.animateTilt();
      },
    },
  });

  const app = new Vue({
    el: '#app',
  });

  // === Слайдер карточек (из background.js) ===
  const next = document.querySelector('#next');
  const prev = document.querySelector('#prev');

  function handleScrollNext() {
    const cards = document.querySelector('.con-cards');
    cards.scrollLeft += window.innerWidth / 2 > 600 ? window.innerWidth / 2 : window.innerWidth - 100;
  }

  function handleScrollPrev() {
    const cards = document.querySelector('.con-cards');
    cards.scrollLeft -= window.innerWidth / 2 > 600 ? window.innerWidth / 2 : window.innerWidth - 100;
  }

  if (next && prev) {
    next.addEventListener('click', handleScrollNext);
    prev.addEventListener('click', handleScrollPrev);
  }

  if(!document.documentElement.classList.contains('reading-mode')) {
  // === Анимация футера (из background.js) ===
  const config = {
    theme: 'dark',
    animate: true,
    snap: true,
    start: 0,
    end: 360,
    scroll: true,
    debug: false,
  };

  let items;
  let scrollerScrub;
  let dimmerScrub;
  let chromaEntry;
  let chromaExit;

  const mainContainer = document.querySelector('.scroll-effect-container');

  const update = () => {
    mainContainer.dataset.theme = config.theme;
    mainContainer.dataset.syncScrollbar = config.scroll;
    mainContainer.dataset.animate = config.animate;
    mainContainer.dataset.snap = config.snap;
    mainContainer.dataset.debug = config.debug;
    mainContainer.style.setProperty('--start', config.start);
    mainContainer.style.setProperty('--hue', config.start);
    mainContainer.style.setProperty('--end', config.end);

    if (!config.animate) {
      if (chromaEntry) chromaEntry.scrollTrigger.disable(true, false);
      if (chromaExit) chromaExit.scrollTrigger.disable(true, false);
      if (dimmerScrub) dimmerScrub.disable(true, false);
      if (scrollerScrub) scrollerScrub.disable(true, false);
      gsap.set(items, { opacity: 1 });
      gsap.set(mainContainer, { '--chroma': 0 });
    } else {
      gsap.set(items, { opacity: (i) => (i !== 0 ? 0.2 : 1) });
      if (dimmerScrub) dimmerScrub.enable(true, true);
      if (scrollerScrub) scrollerScrub.enable(true, true);
      if (chromaEntry) chromaEntry.scrollTrigger.enable(true, true);
      if (chromaExit) chromaExit.scrollTrigger.enable(true, true);
    }
  };

  if (!CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)')) {
    gsap.registerPlugin(ScrollTrigger);

    items = gsap.utils.toArray('.scroll-effect-list .scroll-effect-list-item');

    const dimmer = gsap
      .timeline()
      .to(items.slice(1), {
        opacity: 1,
        stagger: 0.5,
      })
      .to(
        items.slice(0, items.length - 1),
        {
          opacity: 0.2,
          stagger: 0.5,
        },
        0
      );

    dimmerScrub = ScrollTrigger.create({
      trigger: items[0],
      endTrigger: items[items.length - 1],
      start: 'center center',
      end: 'center center',
      animation: dimmer,
      scrub: 0.2,
    });

    const scroller = gsap.timeline().fromTo(
      mainContainer,
      { '--hue': config.start },
      { '--hue': config.end, ease: 'none' }
    );

    scrollerScrub = ScrollTrigger.create({
      trigger: items[0],
      endTrigger: items[items.length - 1],
      start: 'center center',
      end: 'center center',
      animation: scroller,
      scrub: 0.2,
    });

    chromaEntry = gsap.fromTo(
      mainContainer,
      { '--chroma': 0 },
      {
        '--chroma': 0.3,
        ease: 'none',
        scrollTrigger: {
          scrub: 0.2,
          trigger: items[0],
          start: 'center center+=40',
          end: 'center center',
        },
      }
    );

    chromaExit = gsap.fromTo(
      mainContainer,
      { '--chroma': 0.3 },
      {
        '--chroma': 0,
        ease: 'none',
        scrollTrigger: {
          scrub: 0.2,
          trigger: items[items.length - 2],
          start: 'center center',
          end: 'center center-=40',
        },
      }
    );
  }

  update();

  }

  // === Появление основного контента ===
  const lMain = document.querySelector('.l-main');
  const homeImg = document.querySelector('.home-img');

  if (lMain) {
    setTimeout(() => {
      lMain.style.visibility = 'visible';
      lMain.style.opacity = '1';
    }, 100);
  }

  if (homeImg) {
    setTimeout(() => {
      homeImg.style.visibility = 'visible';
      homeImg.style.opacity = '1';
    }, 200);
  }
});

// === requestAnimationFrame polyfill (из background.js) ===
(function () {
  var lastTime = 0;
  var vendors = ['ms', 'moz', 'webkit', 'o'];
  for (var x = 0; x < vendors.length && !window.requestAnimationFrame; ++x) {
    window.requestAnimationFrame = window[vendors[x] + 'RequestAnimationFrame'];
    window.cancelAnimationFrame =
      window[vendors[x] + 'CancelAnimationFrame'] ||
      window[vendors[x] + 'CancelRequestAnimationFrame'];
  }

  if (!window.requestAnimationFrame)
    window.requestAnimationFrame = function (callback, element) {
      var currTime = new Date().getTime();
      var timeToCall = Math.max(0, 16 - (currTime - lastTime));
      var id = window.setTimeout(function () {
        callback(currTime + timeToCall);
      }, timeToCall);
      lastTime = currTime + timeToCall;
      return id;
    };

  if (!window.cancelAnimationFrame)
    window.cancelAnimationFrame = function (id) {
      clearTimeout(id);
    };
})();
