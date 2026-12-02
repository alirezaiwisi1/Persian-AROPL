/* Service Worker (only for sharing a PDF to the installed app on Android; no offline cache). */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

(() => {
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('.mobile-menu');
  const root = document.documentElement;
  if (toggle && menu) {
    const set = open => {
      menu.classList.toggle('open', open); root.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-hidden', String(!open));
    };
    toggle.addEventListener('click', () => set(!menu.classList.contains('open')));
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => set(false)));
    document.addEventListener('click', e => { if (menu.classList.contains('open') && !menu.contains(e.target) && !toggle.contains(e.target)) set(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
    matchMedia('(min-width:851px)').addEventListener('change', e => { if (e.matches) set(false); });
  }
  const links = [...document.querySelectorAll('.desktop-nav a[href^="#"]')];
  if (links.length && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(a => { const t = document.querySelector(a.getAttribute('href')); if (t) spy.observe(t); });
  }
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => { if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target)}}), {threshold:.12});
    items.forEach(el => io.observe(el));
  } else items.forEach(el => el.classList.add('visible'));
})();

/* 3D books: entrance turn, hover tilt (mouse), drag-to-spin (mouse/touch), scroll-linked tilt on touch */
(() => {
  const header = document.getElementById('site-header');
  if (header) addEventListener('scroll', () => header.classList.toggle('scrolled', scrollY > 30), { passive: true });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  document.querySelectorAll('.book-stage').forEach(stage => {
    const book = stage.querySelector('.book3d');
    const rest = { y: +stage.dataset.ry, x: +stage.dataset.rx };
    const still = reduce || stage.hasAttribute('data-static'); // /books/ cards: no turn, tilt or drag
    const cur = still ? { ...rest } : { y: rest.y - 70, x: rest.x + 10 };
    const tgt = { ...rest };
    let turns = 0, drag = false, px = 0, py = 0, sx = 0, sy = 0, vis = false, raf = 0;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const draw = () => {
      if (coarse && !drag && !still) {
        const r = stage.getBoundingClientRect();
        tgt.y = rest.y + turns + ((r.top + r.height / 2) / innerHeight - .5) * -22;
      }
      cur.y += (tgt.y - cur.y) * .09; cur.x += (tgt.x - cur.x) * .09;
      book.style.setProperty('--ry', cur.y.toFixed(2) + 'deg');
      book.style.setProperty('--rx', cur.x.toFixed(2) + 'deg');
      stage.style.setProperty('--shine', (60 - (cur.y - rest.y) * 2.4).toFixed(1) + '%');
      raf = vis ? requestAnimationFrame(draw) : 0;
    };
    if (still) { draw(); return; } // one draw sets the pose; no animation loop for a book that never turns
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) draw(); }, { threshold: .1 }).observe(stage);
    const end = e => {
      if (!drag) return;
      drag = false;
      turns = Math.round((tgt.y - rest.y) / 360) * 360; tgt.y = rest.y + turns; tgt.x = rest.x;
      // a tap (not a drag) on a book card opens its book page
      if (e && e.type === 'pointerup' && stage.dataset.page && Math.hypot(e.clientX - sx, e.clientY - sy) < 8) location.href = stage.dataset.page;
    };
    stage.addEventListener('pointerdown', e => { drag = true; px = sx = e.clientX; py = sy = e.clientY; stage.classList.add('touched'); try { stage.setPointerCapture(e.pointerId); } catch (_) {} });
    stage.addEventListener('pointermove', e => {
      if (drag) { tgt.y += (e.clientX - px) * .6; tgt.x = clamp(tgt.x - (e.clientY - py) * .25, -25, 25); px = e.clientX; py = e.clientY; }
      else if (e.pointerType === 'mouse') {
        const r = stage.getBoundingClientRect();
        tgt.y = rest.y + turns + ((e.clientX - r.left) / r.width - .5) * 30;
        tgt.x = rest.x - ((e.clientY - r.top) / r.height - .5) * 14;
      }
    });
    ['pointerup', 'pointercancel'].forEach(n => stage.addEventListener(n, end));
    stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) { tgt.y = rest.y + turns; tgt.x = rest.x; } });
  });
})();

/* YouTube rails: counter, prev/next (desktop), progress bar + swipe hint (mobile), live titles */
(() => {
  const chev = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const nf = new Intl.NumberFormat('fa-IR');
  document.querySelectorAll('.youtube-block').forEach(block => {
    const sc = block.querySelector('.youtube-scroller'), heading = block.querySelector('.youtube-block-heading');
    let cards = [...sc.children], n = cards.length;
    heading.insertAdjacentHTML('beforeend', `<div class="rail-nav"><button class="rail-btn" data-d="1" type="button" aria-label="قبلی">${chev('m9 6 6 6-6 6')}</button><span class="rail-count" aria-live="polite"></span><button class="rail-btn" data-d="-1" type="button" aria-label="بعدی">${chev('m15 6-6 6 6 6')}</button></div>`);
    sc.insertAdjacentHTML('afterend', `<div class="rail-foot" aria-hidden="true"><div class="rail-track"><i class="rail-thumb" style="--w:${100 / n}%"></i></div><div class="rail-hint"><i>‹</i><span>بکشید تا ویدیوهای بعدی را ببینید</span></div></div>`);
    const count = block.querySelector('.rail-count'), thumb = block.querySelector('.rail-thumb');
    const [prev, next] = block.querySelectorAll('.rail-btn');
    const rtl = getComputedStyle(sc).direction === 'rtl';
    const update = () => {
      const max = sc.scrollWidth - sc.clientWidth, p = max > 0 ? Math.min(1, Math.abs(sc.scrollLeft) / max) : 0;
      const nv = Math.max(0, n - 1); /* video count excludes the channel-entry card */
      const i = Math.min(nv, Math.max(1, Math.round(p * (n - 1))));
      count.textContent = `${nf.format(i)} / ${nf.format(nv)}`;
      thumb.style.setProperty('--p', p.toFixed(3));
      prev.disabled = p < .02 || n < 2; next.disabled = p > .98 || n < 2;
      if (p > .02) block.classList.add('moved');
    };
    sc.addEventListener('scroll', update, { passive: true }); addEventListener('resize', update); update();
    /* youtube-fresh.js added cards: recount and resize the progress thumb. */
    sc.addEventListener('rail:grow', () => {
      cards = [...sc.children]; n = cards.length; thumb.style.setProperty('--w', (100 / n) + '%'); update();
    });
    [prev, next].forEach(b => b.addEventListener('click', () => {
      const step = (cards[1] || cards[0]).getBoundingClientRect().width + 14;
      const forward = b === next ? 1 : -1; sc.scrollBy({ left: forward * step * (rtl ? -1 : 1), behavior: 'smooth' });
    }));
  });
  document.querySelectorAll('a[data-auto-title]').forEach(a => {
    fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(a.href))
      .then(r => r.ok ? r.json() : Promise.reject()).then(j => {
        if (!j.title) return; const h = a.querySelector('h3'); h.textContent = j.title; a.querySelector('img').alt = j.title;
      }).catch(() => {});
  });
})();


/* YouTube rails, mobile only: once a rail comes on screen the first slide
   happens after 1 s, then one card every 3 s. After the last video
   it returns to the channel card and stops. Stops for good on a rail only when
   the user deliberately swipes it sideways (finger travels >= 30 px, mostly
   horizontal), scrolls it with a horizontal wheel, or uses the keyboard on it.
   A stray tap or a vertical page scroll that starts on the rail only pauses it
   while the finger is down, then autoplay carries on. Also pauses while the
   rail is off-screen or the tab is hidden. Uses the same breakpoint as the CSS
   that turns the rails into centered snap sliders. */
(() => {
  const mobile = matchMedia('(max-width:560px)');
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const FIRST = 1000, DELAY = 3000, SWIPE = 30;

  document.querySelectorAll('.youtube-scroller').forEach(sc => {
    let cards = [...sc.children];
    sc.addEventListener('rail:grow', () => { cards = [...sc.children]; });
    if (cards.length < 2) return;
    let timer = 0, visible = false, stopped = false, held = false, x0 = 0, y0 = 0;

    const centered = () => {
      const mid = sc.getBoundingClientRect().left + sc.clientWidth / 2;
      let best = 0, gap = Infinity;
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid);
        if (d < gap) { gap = d; best = i; }
      });
      return best;
    };
    const show = card => {
      const r = card.getBoundingClientRect(), s = sc.getBoundingClientRect();
      sc.scrollBy({ left: r.left + r.width / 2 - (s.left + s.width / 2), behavior: 'smooth' });
    };
    const advance = () => {
      const next = centered() + 1;
      if (next < cards.length) return show(cards[next]);
      stop(); rewind(); /* end of rail: back to the channel card, then rest */
    };
    /* scroll-snap-stop:always would halt a long smooth scroll at the next card,
       so snapping is lifted for the trip back and restored when it lands. */
    const rewind = () => {
      sc.style.scrollSnapType = 'none';
      const restore = () => { sc.style.scrollSnapType = ''; clearTimeout(t); sc.removeEventListener('scrollend', restore); };
      const t = setTimeout(restore, 1500);
      sc.addEventListener('scrollend', restore);
      show(cards[0]);
    };
    /* Timeout chain instead of setInterval so the first step can be quicker. */
    const tick = () => { timer = 0; advance(); if (!stopped) timer = setTimeout(tick, DELAY); };
    const sync = (wait = DELAY) => {
      const run = mobile.matches && !still.matches && visible && !document.hidden && !stopped && !held;
      if (run && !timer) timer = setTimeout(tick, wait);
      if (!run && timer) { clearTimeout(timer); timer = 0; }
    };
    const stop = () => { stopped = true; sync(); };

    /* Finger down: hold still (never slide a card out from under a finger). */
    sc.addEventListener('touchstart', e => {
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; held = true; sync();
    }, { passive: true });
    /* Deliberate sideways swipe: the user has taken over this rail. */
    sc.addEventListener('touchmove', e => {
      if (stopped) return;
      const t = e.touches[0], dx = Math.abs(t.clientX - x0), dy = Math.abs(t.clientY - y0);
      if (dx >= SWIPE && dx > dy * 1.5) stop();
    }, { passive: true });
    /* Tap or vertical page scroll: let go and carry on from a fresh 3 s. */
    const release = () => { held = false; if (timer) { clearTimeout(timer); timer = 0; } sync(); };
    sc.addEventListener('touchend', release, { passive: true });
    sc.addEventListener('touchcancel', release, { passive: true });
    /* Backup for browsers that hand the pan to native scrolling: the rail
       itself moving while a finger is on it can only be the user's swipe. */
    sc.addEventListener('scroll', () => { if (held && !stopped) stop(); }, { passive: true });
    sc.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop(); }, { passive: true });
    sc.addEventListener('keydown', stop);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(FIRST); }, { threshold: .5 }).observe(sc);
    document.addEventListener('visibilitychange', () => sync());
    mobile.addEventListener('change', () => sync());
    still.addEventListener('change', () => sync());
  });
})();

/* --- Hero title fit: keep the name on exactly one line at any viewport/Tina text (resizable-safe) --- */
(function(){
  var h1=document.getElementById('hero-title'); if(!h1) return;
  function fit(){
    var box=h1.closest('.hero-content')||h1.parentElement;
    var name=h1.childNodes[0]; if(!name||name.nodeType!==3) {name=h1.firstChild;}
    var cs=getComputedStyle(h1);
    h1.style.fontSize='';
    var base=parseFloat(cs.fontSize);
    // measure at current font size
    var range=document.createRange(); range.selectNodeContents(name);
    var w=range.getBoundingClientRect().width;
    var avail=box.getBoundingClientRect().width*0.96;
    if(w>0){ h1.style.fontSize=(base*avail/w)+'px'; }
  }
  window.addEventListener('load',fit);
  window.addEventListener('resize',fit);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(fit);
  document.addEventListener('DOMContentLoaded',fit);
  fit(); window.__fitRan=true;
})();

/* Live section: on mobile only the featured card shows; "بیشتر" reveals the rest.
   Pure class toggle — the CSS (max-width:720px) decides what is hidden, so on
   desktop the button is hidden and every card stays visible. */
(() => {
  const section = document.getElementById('live');
  if (!section) return;
  const grid = section.querySelector('.live-grid');
  const btn = section.querySelector('.live-more');
  if (!grid || !btn) return;
  const label = btn.querySelector('.live-more-text');
  const set = open => {
    grid.classList.toggle('expanded', open);
    btn.setAttribute('aria-expanded', String(open));
    if (label) label.textContent = open ? 'کمتر' : 'بیشتر';
  };
  btn.addEventListener('click', () => set(!grid.classList.contains('expanded')));
})();
