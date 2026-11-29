/* Blue Danube Promenade — motion + interactions (Lenis + GSAP ScrollTrigger). */
(() => {
  'use strict';
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mqMobile = window.matchMedia('(max-width: 860px)');
  const isMobile = () => mqMobile.matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';

  /* ---------- number formatting ---------- */
  const fmt = (v, dec = 0) => {
    const fixed = Number(v).toFixed(dec);
    const [i, d] = fixed.split('.');
    const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
    return d ? `${int},${d}` : int;
  };
  const countUp = (el, dur = 1.4) => {
    const to = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.dec || '0', 10);
    if (RM || !hasGSAP) { el.textContent = fmt(to, dec); return; }
    const o = { v: 0 };
    gsap.to(o, { v: to, duration: dur, ease: 'power3.out', onUpdate: () => { el.textContent = fmt(o.v, dec); } });
  };

  /* ---------- section schema data (PGD) ---------- */
  const SR = (document.documentElement.lang || '').toLowerCase().startsWith('sr');
  // plural forms: sr 1 stan / 2–4 stana / 5+ stanova; ru 1 квартира / 2–4 квартиры / 5+ квартир
  const plural = (n) => {
    const d = n % 10, h = n % 100;
    const f = SR ? ['stan', 'stana', 'stanova'] : ['квартира', 'квартиры', 'квартир'];
    if (d === 1 && h !== 11) return f[0];
    if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return f[1];
    return f[2];
  };
  const T = SR ? {
    sec: 'Lamela',
    name: 'Unesite ime\u00a0– najmanje 2 slova',
    phone: 'Unesite broj telefona: najmanje 8 cifara, npr.\u00a0+381\u00a064\u00a0123\u00a04567',
    email: 'Proverite e-mail adresu, npr.\u00a0ime@mail.com',
    consent: 'Potvrdite saglasnost sa obradom podataka',
    sending: 'Šaljemo…',
    submit: 'Pošaljite zahtev',
    secCta: (n, c) => `Pogledajte ${c} ${plural(c)} u lameli ${n}`,
    lam: 'Lamela', floor: (n) => `${n}. sprat`, apt: 'Stan', floorDd: (n) => `${n}.`,
    count: (c) => `${c} ${plural(c)}`,
    ori: { severoistok: 'severoistok', jugoistok: 'jugoistok' },
    oriLabel: 'Orijentacija prozora',
    open: 'Pogledajte osnovu',
    openAria: (id) => `Stan ${id}: otvorite originalni list sa osnovom`,
    alt: (id) => `Osnova stana ${id}, isečak sa originalnog lista`,
    fullAlt: (id, n) => `Originalni list stana ${id}: osnova, specifikacija prostorija i položaj stana na ${n}. spratu`,
    dlgTitle: (id) => `Stan ${id}`,
    fit: 'Po širini',
    pos: (i, n) => `${i} od ${n}`,
    mb: (b) => `${(b / 1048576).toFixed(1).replace('.', ',')} MB`,
    m2: 'm²',
    areaText: (v) => `do ${v} m²`,
    ctxRest: (a) => `· Lamela ${a.lamela} · ${a.sprat}. sprat · ${a.povrsina_label} m²`,
    formTitle: 'Zatražite prezentaciju', formTitleCtx: 'Zatražite informacije',
    done: 'Zahtev je primljen', doneCtx: (id) => `Zahtev za stan ${id} je primljen`
  } : {
    sec: 'Секция',
    name: 'Укажите имя — минимум 2 буквы',
    phone: 'Укажите телефон: не меньше 8 цифр, например\u00a0+381\u00a064\u00a0123\u00a04567',
    email: 'Проверьте e-mail, например\u00a0name@mail.com',
    consent: 'Отметьте согласие на обработку данных',
    sending: 'Отправляем…',
    submit: 'Отправить заявку',
    secCta: (n, c) => `Смотреть ${c} ${plural(c)} в секции ${n}`,
    lam: 'Секция', floor: (n) => `${n}-й этаж`, apt: 'Квартира', floorDd: (n) => `${n}-й`,
    count: (c) => `${c} ${plural(c)}`,
    ori: { severoistok: 'северо-восток', jugoistok: 'юго-восток' },
    oriLabel: 'Ориентация окон',
    open: 'Смотреть планировку',
    openAria: (id) => `Квартира ${id}: открыть исходный лист с планировкой`,
    alt: (id) => `Планировка квартиры ${id}, фрагмент исходного листа`,
    fullAlt: (id, n) => `Исходный лист квартиры ${id}: планировка, экспликация помещений и положение квартиры на ${n}-м этаже`,
    dlgTitle: (id) => `Квартира ${id}`,
    fit: 'По ширине',
    pos: (i, n) => `${i} из ${n}`,
    mb: (b) => `${(b / 1048576).toFixed(1).replace('.', ',')} МБ`,
    m2: 'м²',
    areaText: (v) => `до ${v} м²`,
    ctxRest: (a) => `· Секция ${a.lamela} · ${a.sprat}-й этаж · ${a.povrsina_label} м²`,
    formTitle: 'Получить презентацию', formTitleCtx: 'Запросить информацию',
    done: 'Заявка принята', doneCtx: (id) => `Заявка по квартире ${id} принята`
  };

  /* ---------- ground floor day / evening toggle ---------- */
  const ground = $('#partner');
  $$('.tgl').forEach((b) => b.addEventListener('click', () => {
    const day = b.dataset.time === 'day';
    ground.classList.toggle('is-day', day);
    $$('.tgl').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
  }));

  /* ---------- form (demo only — nothing is sent) ---------- */
  const form = $('#lead-form');
  const done = $('#form-done');
  const setErr = (input, errEl, msg) => {
    errEl.textContent = msg || '';
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  };
  const rules = {
    'f-name': (el) => el.value.trim().length < 2 ? T.name : '',
    'f-phone': (el) => el.value.replace(/\D/g, '').length < 8 ? T.phone : '',
    'f-email': (el) => el.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim()) ? T.email : '',
    'f-consent': (el) => !el.checked ? T.consent : ''
  };
  const check = (id) => { const el = $('#' + id); const msg = rules[id](el); setErr(el, $('#e-' + id.slice(2)), msg); return !msg; };
  // re-validate on blur/change only after the field was flagged — no nagging while typing
  Object.keys(rules).forEach((id) => {
    const el = $('#' + id);
    el.addEventListener(id === 'f-consent' ? 'change' : 'blur', () => { if (el.getAttribute('aria-invalid') === 'true') check(id); });
  });
  const submitBtn = form.querySelector('[type=submit]');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = Object.keys(rules).map(check).every(Boolean);
    if (!ok) { form.querySelector('[aria-invalid=true]')?.focus(); return; }
    submitBtn.disabled = true; submitBtn.setAttribute('aria-busy', 'true'); submitBtn.textContent = T.sending;
    setTimeout(() => {
      $('#done-title').textContent = ctxApt ? (ctxApt.done || T.doneCtx(ctxApt.id)) : T.done;
      form.hidden = true; done.hidden = false; done.focus();
      submitBtn.disabled = false; submitBtn.removeAttribute('aria-busy'); submitBtn.textContent = T.submit;
    }, 450);
  });
  $('#form-reset').addEventListener('click', () => { form.reset(); setFormCtx(ctxApt); done.hidden = true; form.hidden = false; $('#f-name').focus(); });


  /* ---------- form context (selected apartment) ---------- */
  const ctxBox = $('#form-ctx');
  let ctxApt = null;
  function setFormCtx(a) {
    ctxApt = a || null;
    if (!ctxBox) return;
    ctxBox.hidden = !a;
    $('#f-stan').value = a ? a.id : '';
    $('#f-lamela').value = a ? a.lamela : '';
    $('#f-sprat').value = a ? a.sprat : '';
    if (a) { $('#ctx-id').textContent = a.id; $('#ctx-rest').textContent = a.label || T.ctxRest(a); }
    const lab = ctxBox.querySelector('.ctx-label'); if (lab) { lab.dataset.def = lab.dataset.def || lab.textContent; lab.textContent = (a && a.kind) || lab.dataset.def; }
    $('#form-title').textContent = a ? T.formTitleCtx : T.formTitle;
  }
  if (ctxBox) $('#ctx-clear').addEventListener('click', () => { setFormCtx(null); $('#f-name').focus(); });
  // used by the booking module in the 3D block: preselect an apartment and go to the form
  window.__bdpRequest = (a) => {
    setFormCtx(a);
    const target = $('#zayavka'), y = target.getBoundingClientRect().top + window.scrollY;
    if (window.__lenis && !RM) window.__lenis.scrollTo(y, { duration: 1.2, force: true }); else window.scrollTo(0, y);
    setTimeout(() => $('#f-name').focus({ preventScroll: true }), window.__lenis && !RM ? 1300 : 50);
  };

  /* ---------- header CTA: pick a property (apartment / commercial), then the way to choose (filter / 3D) ---------- */
  const ctaBtn = $('[data-cta]'), ctaMenu = $('#cta-menu');
  if (ctaBtn && ctaMenu) {
    const steps = [...ctaMenu.querySelectorAll('.cta-step')];
    const step = (name, focus) => {
      steps.forEach((s) => { s.hidden = s.dataset.step !== name; s.classList.toggle('is-in', s.dataset.step === name && name !== 'root'); });
      const cur = steps.find((s) => s.dataset.step === name);
      if (focus && cur) (cur.querySelector('a') || cur.querySelector('button')).focus({ preventScroll: true });
    };
    const setMenu = (on) => { ctaMenu.hidden = !on; ctaBtn.setAttribute('aria-expanded', String(on)); ctaMenu.classList.toggle('is-open', on); if (on) step('root'); };
    ctaBtn.addEventListener('click', (e) => { e.preventDefault(); setMenu(ctaMenu.hidden); if (!ctaMenu.hidden) ctaMenu.querySelector('a').focus({ preventScroll: true }); });
    ctaMenu.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); step(a.dataset.go, true); }));
    document.addEventListener('click', (e) => { if (!ctaMenu.hidden && !e.target.closest('.cta-wrap')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || ctaMenu.hidden) return;
      const sub = steps.find((s) => !s.hidden && s.dataset.step !== 'root');
      if (sub) { step('root'); ctaMenu.querySelector(`[data-go="${sub.dataset.step}"]`)?.focus({ preventScroll: true }); } else { setMenu(false); ctaBtn.focus(); }
    });
    const goTo = (el, immediate) => {
      const y = el.getBoundingClientRect().top + window.scrollY;
      if (window.__lenis && !RM) window.__lenis.scrollTo(y, { duration: immediate ? 0 : 1.2, immediate, force: true }); else window.scrollTo(0, y);
    };
    ctaMenu.querySelectorAll('[data-pick]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); setMenu(false);
      if (a.dataset.pick === 'pz-filter') { import('./js/poslovni.js?v=12').then((m) => m.open()).catch(() => goTo($('#lokali'))); return; }
      if (a.dataset.pick === 'pz-3d') { if (window.__pz3d) window.__pz3d(); else goTo($('#lokali')); return; }
      if (a.dataset.pick === 'filter') {
        // leave any full-screen 3D mode first (booking / walk / free view lock the page scroll)
        const kv = window.__kv;
        try { if (kv) { if (kv.book && kv.book.mode !== 'off') kv.book.close(); if (kv.tour && kv.tour.mode !== 'off') kv.tour.close(); kv.setFree && kv.setFree(false); } } catch (err) { /* ignore */ }
        if (window.__lenis) window.__lenis.start();
        setTimeout(() => goTo($('#stanovi')), 80); return;
      }
      // visual: full-screen photo picker (quarter → lamella facade → floor cut-away → plan → apartment)
      import('./js/vybor.js?v=10').then((m) => m.open()).catch(() => goTo($('#stanovi')));
    }));
  }

  /* ---------- header + dots (works without GSAP) ---------- */
  const header = $('.site-header');
  const dotLinks = $$('.dots a');
  const navLinks = $$('.main-nav a');
  const chapters = $$('[data-chapter]');
  const lightSections = $$('.light');
  const updateChrome = () => {
    header.classList.toggle('is-solid', window.scrollY > 40);
    const mid = window.innerHeight * 0.5;
    let current = chapters[0].id;
    chapters.forEach((c) => { const r = c.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) current = c.id; });
    dotLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${current}`));
    navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${current}`));
    const hh = header.offsetHeight * 0.5;
    const onLight = lightSections.some((s) => { const r = s.getBoundingClientRect(); return r.top <= hh && r.bottom > hh; });
    document.body.classList.toggle('on-light', onLight);
  };

  /* ---------- static fallback ---------- */
  if (RM || !hasGSAP) {
    window.addEventListener('scroll', updateChrome, { passive: true });
    updateChrome();
    $$('[data-count]').forEach((el) => { el.textContent = fmt(parseFloat(el.dataset.count), parseInt(el.dataset.dec || '0', 10)); });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Lenis smooth scroll ---------- */
  let lenis = null;
  if (typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    window.__lenis = lenis;
    lenis.on('scroll', () => { ScrollTrigger.update(); updateChrome(); });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    window.addEventListener('scroll', updateChrome, { passive: true });
  }
  updateChrome();

  // anchor links → Lenis
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    if (a.matches('[data-cta]') || a.closest('.cta-menu')) return; // header CTA opens its menu; menu items scroll themselves
    const id = a.getAttribute('href') || '';
    if (!/^#[\w-]+$/.test(id)) return; // href may be rewritten later (e.g. the download link)
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    const st = ScrollTrigger.getAll().find((s) => s.pin && s.trigger === target);
    const y = st ? st.start : target.getBoundingClientRect().top + window.scrollY;
    if (lenis) lenis.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: 'smooth' });
    if (id === '#zayavka') setTimeout(() => $('#f-name').focus({ preventScroll: true }), 1500);
  }));

  const mm = gsap.matchMedia();

  /* ---------- 0 · INTRO — scroll story lives in js/intro.js (no GSAP dependency) ---------- */

  /* C1 word sweep on two headlines */
  $$('.reveal-words').forEach((h) => {
    const words = h.textContent.trim().split(/[ \t\n\r]+/); // keep no-break spaces inside a word span
    h.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
    gsap.fromTo(h.querySelectorAll('.w'), { opacity: 0.22 }, { opacity: 1, stagger: 0.12, ease: 'none', scrollTrigger: { trigger: h, start: 'top 85%', end: 'top 45%', scrub: true } });
  });

  /* ---------- 3 · ARCHITECTURE — pinned facade, camera moves to each detail ---------- */
  (() => {
    const sec = $('.ch-arch'); if (!sec) return;
    const img = $('.arc-img', sec), dot = $('.arc-dot', sec), stage = $('.arc-stage', sec);
    const steps = $$('.arc-step', sec), navs = $$('.arc-nav li', sec);
    if (RM || !hasGSAP) { sec.classList.add('arc-static'); return; }
    // camera keyframes: s = zoom over "cover", (fx, fy) = image point to frame, d = show the marker
    const cam = { s: 1.04, fx: 0.5, fy: 0.42, d: 0 };
    const keys = [{ s: 1.04, fx: 0.5, fy: 0.42, d: 0 }].concat(steps.map((el) => ({ s: +(el.dataset.s || 1.55), fx: +el.dataset.fx, fy: +el.dataset.fy, d: 1 }))).concat([{ s: 1.0, fx: 0.5, fy: 0.42, d: 0 }]);
    let mob = false;
    const apply = () => {
      const vw = stage.clientWidth, vh = stage.clientHeight;
      const iw = img.naturalWidth || 1600, ih = img.naturalHeight || 900;
      const S = Math.max(vw / iw, vh / ih) * cam.s;
      const tx = mob ? 0.5 : 0.67, ty = mob ? 0.3 : 0.5;
      let x = tx * vw - cam.fx * iw * S, y = ty * vh - cam.fy * ih * S;
      x = Math.min(0, Math.max(vw - iw * S, x)); y = Math.min(0, Math.max(vh - ih * S, y));
      img.style.transform = `translate3d(${x}px,${y}px,0) scale(${S})`;
      dot.style.transform = `translate3d(${x + cam.fx * iw * S}px,${y + cam.fy * ih * S}px,0)`;
      dot.style.opacity = cam.d;
    };
    if (!img.complete) img.addEventListener('load', apply, { once: true });
    const setNav = (i) => navs.forEach((li, k) => { li.classList.toggle('on', k === i - 1); li.classList.toggle('done', k < i - 1); });
    mm.add({ d: '(min-width: 641px)', m: '(max-width: 640px)' }, (ctx) => {
      mob = ctx.conditions.m;
      const blocks = [$('.arc-intro', sec), ...steps, $('.arc-stats', sec)];
      gsap.set(blocks, { autoAlpha: 0, y: 30 }); gsap.set(blocks[0], { autoAlpha: 1, y: 0 });
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: {
        trigger: sec, start: 'top top', end: () => '+=' + Math.round(window.innerHeight * (mob ? 4.2 : 5)), pin: '.arc-pin', scrub: 0.7, anticipatePin: 1,
        onUpdate: (st) => { const i = Math.min(blocks.length - 1, Math.floor(st.progress * (blocks.length - 0.35) + 0.15)); setNav(i >= 1 && i <= steps.length ? i : (i > steps.length ? steps.length + 1 : 0)); },
      } });
      tl.to({}, { duration: 0.6 });
      for (let i = 1; i < keys.length; i++) {
        const at = tl.duration();
        tl.to(cam, { ...keys[i], duration: 1, onUpdate: apply }, at)
          .to(blocks[i - 1], { autoAlpha: 0, y: -24, duration: 0.35, ease: 'power1.in' }, at)
          .to(blocks[i], { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, at + 0.5)
          .to({}, { duration: i === keys.length - 1 ? 0.4 : 0.9 });
      }
      Object.assign(cam, keys[0]); apply();
      const onR = () => apply(); window.addEventListener('resize', onR);
      return () => { window.removeEventListener('resize', onR); tl.kill(); gsap.set(blocks, { clearProps: 'all' }); };
    });
  })();

  /* ---------- 4 · GROUND FLOOR — slow push + counter ---------- */
  if ($('.ground-pic img')) gsap.fromTo('.ground-pic img', { scale: 1.14, yPercent: 3 }, { scale: 1.02, yPercent: -2, ease: 'none', scrollTrigger: { trigger: '.ch-ground', start: 'top bottom', end: 'bottom top', scrub: true } });
  if ($('.ground-copy [data-count]')) {
    ScrollTrigger.create({ trigger: '.ground-copy', start: 'top 85%', once: true, onEnter: () => countUp($('.ground-copy [data-count]'), 1.4) });
    $('.ground-copy [data-count]').textContent = '0';
  }

  /* ---------- 5 · COURTYARD — iris-style clip reveals ---------- */
  $$('.clip-reveal').forEach((el) => {
    gsap.fromTo(el, { clipPath: 'inset(10% 8% 10% 8% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 35%', scrub: true } });
    const img = el.querySelector('img');
    gsap.fromTo(img, { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* ---------- 7 · FINDER — calm entrance only (filters must stay instant) ---------- */
  gsap.fromTo('.cat-head > *', { opacity: 0, y: 28 }, { opacity: 1, y: 0, stagger: 0.12, ease: 'none', scrollTrigger: { trigger: '.cat-head', start: 'top 92%', end: 'top 60%', scrub: true } });

  window.addEventListener('load', () => ScrollTrigger.refresh());
  mqMobile.addEventListener('change', () => ScrollTrigger.refresh());
})();
