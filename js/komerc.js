/* 04 · Lokali — format scenarios: one shopfront, several uses (photo + text switch, gentle auto-advance). */
(() => {
  'use strict';
  const kf = document.querySelector('.kf'); if (!kf) return;
  const tabs = [...kf.querySelectorAll('.kf-tab')], imgs = [...kf.querySelectorAll('.kf-img')], txts = [...kf.querySelectorAll('.kf-txt')];
  let cur = 0, timer = null, touched = false;
  const show = (i) => {
    cur = i;
    tabs.forEach((t, k) => { t.classList.toggle('is-on', k === i); t.setAttribute('aria-selected', k === i); });
    imgs.forEach((m, k) => m.classList.toggle('is-on', k === i));
    txts.forEach((m, k) => m.classList.toggle('is-on', k === i));
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => { touched = true; clearInterval(timer); show(i); }));
  // auto-advance while the block is visible, until the visitor picks a format
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const media = kf.querySelector('.kf-media');
  if (!RM && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      clearInterval(timer);
      if (es[0].isIntersecting && !touched) timer = setInterval(() => show((cur + 1) % tabs.length), 3800);
    }, { threshold: 0.5 }).observe(media);
  }
  imgs.forEach((m) => { m.loading = 'eager'; });
})();
