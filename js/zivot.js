/* 03 · Život u kvartu — street render with hotspots → courtyard plan. Desktop: one pinned scene, scroll crosses
   from the street into the courtyard. Phones / no GSAP / reduced motion: both scenes stacked. */
(() => {
  'use strict';
  const sec = document.querySelector('.ch-life'); if (!sec) return;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frame = sec.querySelector('.lf-frame'), img = sec.querySelector('.lk-img'), street = sec.querySelector('.lf-street'), court = sec.querySelector('.lf-court');
  const hs = [...sec.querySelectorAll('.lk-hs')], pins = [...sec.querySelectorAll('.cy-pin')];
  const steps = [...sec.querySelectorAll('.lf-step')], tabs = [...sec.querySelectorAll('.lf-tabs span')];
  const ru = document.documentElement.lang === 'ru';

  // street hotspots follow object-fit: cover
  const place = () => {
    const fw = frame.clientWidth, fh = frame.clientHeight; if (!fw) return;
    const iw = img.naturalWidth || 1600, ih = img.naturalHeight || 900;
    const s = Math.max(fw / iw, fh / ih), dw = iw * s, dh = ih * s;
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const ox = (fw - dw) * (isNaN(px) ? 0.5 : px), oy = (fh - dh) * (isNaN(py) ? 0.5 : py);
    hs.forEach((h) => {
      const x = ox + +h.dataset.x * dw, y = oy + +h.dataset.y * dh, flip = x > fw - 200;
      h.style.left = x + 'px'; h.style.top = y + 'px'; h.style.visibility = x > 8 && x < fw - 30 && y > 8 && y < fh - 8 ? '' : 'hidden';
      h.style.flexDirection = flip ? 'row-reverse' : ''; h.style.transform = flip ? 'translate(calc(-100% + 9px), -9px)' : '';
    });
  };
  // phones: numbered pins + legend under the plan
  const isPhone = () => matchMedia('(max-width: 760px)').matches;
  pins.forEach((p, i) => { p.querySelector('i').textContent = i + 1; });
  const leg = document.createElement('ol'); leg.className = 'lk-legend lf-legend';
  leg.innerHTML = pins.map((p, i) => `<li><span>${i + 1}</span>${p.querySelector('b').textContent}</li>`).join('');
  court.after(leg);
  hs.forEach((h, i) => { h.querySelector('i').textContent = i + 1; });
  const leg2 = document.createElement('ol'); leg2.className = 'lk-legend lf-legend';
  leg2.innerHTML = hs.map((h, i) => `<li><span>${i + 1}</span>${h.querySelector('b').textContent}</li>`).join('');
  street.after(leg2);

  if (img.complete) place(); else img.addEventListener('load', place, { once: true });
  if ('ResizeObserver' in window) new ResizeObserver(place).observe(frame); else addEventListener('resize', place);

  const setStep = (i) => {
    steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
    tabs.forEach((t, k) => t.classList.toggle('is-on', k === i));
    court.classList.toggle('on', i === 1);
  };
  const reveal = () => { street.classList.add('in'); };
  const staticMode = () => {
    sec.classList.add('lf-static'); street.classList.add('in'); court.classList.add('on');
    requestAnimationFrame(place);
  };

  const G = window.gsap, ST = window.ScrollTrigger;
  if (!G || !ST || RM) staticMode();
  else {
    const mm = G.matchMedia();
    mm.add('(min-width: 761px)', () => {
      sec.classList.remove('lf-static'); setStep(0); reveal(); place();
      const hsEls = sec.querySelectorAll('.lk-hs');
      const tl = G.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: sec, start: 'top top', end: '+=160%', pin: '.lf-pin', scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate: (st) => setStep(st.progress > 0.46 ? 1 : 0),
        },
      });
      tl.to({}, { duration: 0.18 })
        .to(img, { scale: 1.32, duration: 0.42, ease: 'power1.in' }, 0.18)
        .to(hsEls, { autoAlpha: 0, duration: 0.12 }, 0.2)
        .fromTo(court, { autoAlpha: 0, scale: 1.08 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, 0.42)
        .to({}, { duration: 0.3 });
      // re-measure when the block's content above changes height
      return () => { tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill(); G.set([img, court, hsEls], { clearProps: 'all' }); };
    });
    mm.add('(max-width: 760px)', () => { staticMode(); return () => sec.classList.remove('lf-static'); });
  }

  // street hotspots fade in when the scene is seen
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { street.classList.add('in'); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(street);
  }

  // request an offer for a commercial unit → the form with a context line
  sec.querySelector('[data-lokal]')?.addEventListener('click', () => {
    window.__bdpRequest && window.__bdpRequest({
      id: ru ? 'Коммерческое помещение' : 'Poslovni prostor', lamela: '5/6', sprat: 'P', povrsina_label: '',
      kind: ru ? 'Запрос по помещению' : 'Upit za lokal', label: ru ? '· ламеллы 5 и 6' : '· lamele 5 i 6',
      done: ru ? 'Заявка по коммерческому помещению принята' : 'Zahtev za poslovni prostor je primljen',
    });
  });
})();
