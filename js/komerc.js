/* 04 · Lokali — aerial hero with pins per building, format scenarios (one shopfront, six uses), request button. */
(() => {
  'use strict';
  const sec = document.querySelector('.ch-km'); if (!sec) return;
  // pins: hover on desktop, tap toggles on touch; tooltip flips near the right edge
  const pins = [...sec.querySelectorAll('.kh-pin')];
  let sel = null;
  const setSel = (p) => { sel = p; pins.forEach((x) => x.classList.toggle('is-on', x === p)); };
  pins.forEach((p) => {
    if (parseFloat(p.style.left) > 66) p.classList.add('is-flip'); if (parseFloat(p.style.top) < 30) p.classList.add('is-low');
    p.addEventListener('click', (e) => { e.stopPropagation(); setSel(sel === p ? null : p); });
  });
  document.addEventListener('click', () => sel && setSel(null));
  // formats
  const tabs = [...sec.querySelectorAll('.kf-tab')], imgs = [...sec.querySelectorAll('.kf-img')], txts = [...sec.querySelectorAll('.kf-txt')];
  let cur = 0, timer = null, touched = false;
  const show = (i) => {
    cur = i;
    tabs.forEach((t, k) => { t.classList.toggle('is-on', k === i); t.setAttribute('aria-selected', k === i); });
    imgs.forEach((m, k) => m.classList.toggle('is-on', k === i));
    txts.forEach((m, k) => m.classList.toggle('is-on', k === i));
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => { touched = true; clearInterval(timer); show(i); }));
  // gentle auto-advance while the block is visible, until the visitor picks a format
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const media = sec.querySelector('.kf-media');
  if (!RM && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      clearInterval(timer);
      if (es[0].isIntersecting && !touched) timer = setInterval(() => show((cur + 1) % tabs.length), 3800);
    }, { threshold: 0.5 }).observe(media);
  }
  imgs.forEach((m) => { m.loading = 'eager'; });
  // request
  const btn = sec.querySelector('[data-km-req]');
  btn.addEventListener('click', () => {
    window.__bdpRequest && window.__bdpRequest({ id: btn.dataset.id, lamela: '', sprat: 'P', povrsina_label: '', kind: btn.dataset.kind, label: '', done: btn.dataset.done });
  });
})();
