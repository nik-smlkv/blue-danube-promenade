/* 03 · Prizemlje — hotspots pinned to the render (object-fit: cover aware) + "request offer for a commercial unit". */
(() => {
  'use strict';
  const sec = document.querySelector('.ch-lok2'); if (!sec) return;
  const fig = sec.querySelector('.lk-media'), frame = sec.querySelector('.lk-frame'), img = sec.querySelector('.lk-img');
  const hs = [...sec.querySelectorAll('.lk-hs')];
  // phones: numbered dots on the image + a legend under it
  hs.forEach((h, i) => { h.querySelector('i').textContent = i + 1; });
  const leg = document.createElement('ol'); leg.className = 'lk-legend'; leg.setAttribute('aria-hidden', 'true');
  leg.innerHTML = hs.map((h, i) => `<li><span>${i + 1}</span>${h.querySelector('b').textContent}</li>`).join('');
  frame.after(leg);
  const place = () => {
    const fw = frame.clientWidth, fh = frame.clientHeight;
    const iw = img.naturalWidth || 1600, ih = img.naturalHeight || 900;
    const s = Math.max(fw / iw, fh / ih), dw = iw * s, dh = ih * s;
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const ox = (fw - dw) * (isNaN(px) ? 0.5 : px), oy = (fh - dh) * (isNaN(py) ? 0.5 : py);
    hs.forEach((h) => {
      const x = ox + +h.dataset.x * dw, y = oy + +h.dataset.y * dh;
      const inside = x > 8 && x < fw - 40 && y > 8 && y < fh - 8;
      h.style.left = x + 'px'; h.style.top = y + 'px'; h.style.visibility = inside ? '' : 'hidden';
      // keep the label inside the frame: flip it to the left near the right edge
      h.style.flexDirection = x > fw - 220 ? 'row-reverse' : '';
      h.style.transform = x > fw - 220 ? 'translate(calc(-100% + 9px), -9px)' : '';
    });
  };
  if (img.complete) place(); else img.addEventListener('load', place, { once: true });
  addEventListener('resize', place);
  if ('ResizeObserver' in window) new ResizeObserver(place).observe(frame);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { fig.classList.add('in'); hs.forEach((h, i) => { h.style.transitionDelay = (0.25 + i * 0.18) + 's'; }); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(fig);
  } else fig.classList.add('in');

  // request an offer for a commercial unit → the form with a context line
  const ru = document.documentElement.lang === 'ru';
  sec.querySelector('[data-lokal]')?.addEventListener('click', () => {
    window.__bdpRequest && window.__bdpRequest({
      id: ru ? 'Коммерческое помещение' : 'Poslovni prostor', lamela: '5/6', sprat: 'P', povrsina_label: '',
      kind: ru ? 'Запрос по помещению' : 'Upit za lokal', label: ru ? '· ламеллы 5 и 6' : '· lamele 5 i 6',
      done: ru ? 'Заявка по коммерческому помещению принята' : 'Zahtev za poslovni prostor je primljen',
    });
  });
})();
