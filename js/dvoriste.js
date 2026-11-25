/* 03 · Dvorište — a walk through the courtyard. Desktop: pinned scene, scroll steps through five stops with
   cross-fading photos. Phones / no GSAP / reduced motion: stops stacked, each with its own photo. */
(() => {
  'use strict';
  const sec = document.querySelector('.ch-dv'); if (!sec) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const imgs = [...sec.querySelectorAll('.dv-img')], steps = [...sec.querySelectorAll('.dv-step')], prog = [...sec.querySelectorAll('.dv-prog li')];
  const N = steps.length;
  let cur = -1;
  const setStep = (i) => {
    if (i === cur) return; cur = i;
    imgs.forEach((m, k) => m.classList.toggle('is-on', k === i));
    steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
    prog.forEach((p, k) => { p.classList.toggle('is-on', k === i); p.classList.toggle('is-done', k < i); });
  };
  // the first photo loads eagerly, the rest once the block is near
  imgs[0].loading = 'eager';
  const warm = () => imgs.forEach((m) => { m.loading = 'eager'; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { warm(); io.disconnect(); } }, { rootMargin: '120% 0px' });
    io.observe(sec);
  } else warm();

  const home = imgs.map((m) => [m.parentNode, m.nextSibling]);
  const staticMode = () => {
    sec.classList.add('dv-static');
    steps.forEach((s, k) => { const f = document.createElement('figure'); f.className = 'dv-fig'; f.append(imgs[k]); const t = sec.querySelector('.dv-tag').cloneNode(true); f.append(t); s.prepend(f); });
    imgs.forEach((m) => m.classList.add('is-on')); steps.forEach((s) => s.classList.add('is-on'));
  };
  const unstatic = () => {
    sec.classList.remove('dv-static');
    sec.querySelectorAll('.dv-fig').forEach((f) => f.remove());
    const media = sec.querySelector('.dv-media'), tag = sec.querySelector('.dv-media .dv-tag');
    imgs.forEach((m) => media.insertBefore(m, tag));
    cur = -1; steps.forEach((s) => s.classList.remove('is-on')); setStep(0);
  };

  const G = window.gsap, ST = window.ScrollTrigger;
  if (!G || !ST || RM) { staticMode(); return; }
  const mm = G.matchMedia();
  mm.add('(min-width: 761px)', () => {
    setStep(0);
    const st = ST.create({
      trigger: sec, start: 'top top', end: () => '+=' + Math.round(innerHeight * 0.5 * N), pin: '.dv-pin', anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: (s) => setStep(Math.min(N - 1, Math.floor(s.progress * N * 0.999))),
      snap: { snapTo: (v) => (Math.round(v * N - 0.5) + 0.5) / N, duration: { min: 0.2, max: 0.6 }, delay: 0.12, ease: 'power1.inOut' },
    });
    prog.forEach((p, k) => { p.style.cursor = 'pointer'; p.onclick = () => { const y = st.start + (st.end - st.start) * (k + 0.5) / N; window.__lenis ? window.__lenis.scrollTo(y) : scrollTo({ top: y, behavior: 'smooth' }); }; });
    return () => st.kill();
  });
  mm.add('(max-width: 760px)', () => { staticMode(); return unstatic; });
})();
