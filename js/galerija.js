/* 06 · Enterijer — premium interiors. Desktop: page scroll drives a horizontal story (GSAP pin + parallax).
   Phones / no GSAP / reduced motion: native swipe carousel. Click any photo → full-screen viewer. */
(() => {
  'use strict';
  const sec = document.querySelector('.ch-gal'); if (!sec) return;
  const pin = sec.querySelector('.gx-pin'), track = sec.querySelector('.gx-track');
  const slides = [...sec.querySelectorAll('.gx-slide')];
  const media = slides.map((s) => s.querySelector('.gx-media'));
  const countEl = sec.querySelector('.gx-count b'), barEl = sec.querySelector('.gx-bar i');
  const pp = (n) => String(n).padStart(2, '0');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // start fetching the photos a little before the block arrives (transformed tracks confuse lazy-loading)
  const eager = () => slides.forEach((s) => { const im = s.querySelector('img'); im.loading = 'eager'; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { eager(); io.disconnect(); } }, { rootMargin: '1200px 0px' });
    io.observe(sec);
  } else eager();

  // which slide is closest to the viewport centre
  const setActive = () => {
    const cx = innerWidth / 2; let best = 0, d = Infinity;
    slides.forEach((s, i) => { const r = s.getBoundingClientRect(); const dd = Math.abs(r.left + r.width / 2 - cx); if (dd < d) { d = dd; best = i; } });
    countEl.textContent = pp(best + 1);
  };

  const native = () => {
    sec.classList.add('gx-native');
    let raf = 0;
    track.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { const m = track.scrollWidth - track.clientWidth; barEl.style.transform = `scaleX(${m > 0 ? track.scrollLeft / m : 0})`; setActive(); });
    }, { passive: true });
  };

  const G = window.gsap, ST = window.ScrollTrigger;
  if (!G || !ST || RM) native();
  else {
    const mm = G.matchMedia();
    mm.add('(min-width: 761px)', () => {
      sec.classList.remove('gx-native');
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      const tween = G.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: sec, start: 'top top', end: () => '+=' + dist(), pin, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: (st) => { barEl.style.transform = `scaleX(${st.progress})`; setActive(); },
        },
      });
      const parts = [];
      slides.forEach((s) => {
        parts.push(G.fromTo(s.querySelector('img'), { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: s, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } }));
        parts.push(G.fromTo(s.querySelector('figcaption'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out', scrollTrigger: { trigger: s, containerAnimation: tween, start: 'left 78%', toggleActions: 'play none none reverse' } }));
      });
      // let ScrollTrigger re-measure once photos have real sizes
      slides.forEach((s) => s.querySelector('img').addEventListener('load', () => ST.refresh(), { once: true }));
      setTimeout(() => ST.refresh(), 1500);
      // the catalogue above grows/shrinks (lazy load, filters, «show more») — re-measure the pin when it does
      let rt = 0, lastH = 0;
      const ro = new ResizeObserver(() => {
        const above = sec.getBoundingClientRect().top + scrollY;
        if (Math.abs(above - lastH) < 2) return; lastH = above;
        clearTimeout(rt); rt = setTimeout(() => ST.refresh(), 150);
      });
      document.querySelectorAll('main > section:not(.ch-gal)').forEach((el) => ro.observe(el));
      return () => { ro.disconnect(); parts.forEach((p) => { p.scrollTrigger && p.scrollTrigger.kill(); p.kill(); }); tween.scrollTrigger && tween.scrollTrigger.kill(); tween.kill(); G.set(track, { clearProps: 'transform' }); };
    });
    mm.add('(max-width: 760px)', () => { native(); return () => sec.classList.remove('gx-native'); });
  }

  // full-screen viewer
  const box = sec.querySelector('.gal-box'), boxImg = box.querySelector('.gal-box-img'), boxCap = box.querySelector('.gal-box-cap');
  let at = 0, lastFocus = null;
  const show = (i) => {
    at = (i + media.length) % media.length; const img = media[at].querySelector('img');
    boxImg.src = img.dataset.full; boxImg.alt = img.alt;
    boxCap.textContent = pp(at + 1) + ' / ' + pp(media.length) + '  ·  ' + slides[at].querySelector('.gx-h').textContent;
  };
  const open = (i) => {
    lastFocus = document.activeElement; show(i); box.hidden = false; requestAnimationFrame(() => box.classList.add('on'));
    if (window.__lenis) window.__lenis.stop(); document.documentElement.style.overflow = 'hidden';
    box.querySelector('.gal-box-x').focus();
  };
  const close = () => {
    box.classList.remove('on'); setTimeout(() => { box.hidden = true; boxImg.removeAttribute('src'); }, 300);
    if (window.__lenis) window.__lenis.start(); document.documentElement.style.overflow = '';
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };
  media.forEach((m, i) => m.addEventListener('click', () => open(i)));
  box.querySelector('.gal-box-x').addEventListener('click', close);
  box.querySelectorAll('.gal-box-nav').forEach((b) => b.addEventListener('click', () => show(at + +b.dataset.dir)));
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  document.addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'ArrowLeft') show(at - 1);
  });
  let tx = null;
  box.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1)); tx = null; });
})();
