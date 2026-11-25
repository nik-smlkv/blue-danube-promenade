/* Blue Danube Promenade — visual apartment picker (full-screen).
   Quarter photo (L5 / L6 highlighted) → lamella facade photo with floor bands → floor «cut-away» → floor plan → apartment card.
   Photos are AI renders made from the project's 3D model at fixed cameras; img/vybor/overlay.json holds the building
   outlines and floor bands projected from that same model, so the overlays sit exactly on the photos. */
import { cardHTML, bindCard, requestApt } from './apt-card.js?v=c3';
import { floorSvg, unitPath, planTurn, rotQ, NORTH, SIDES, compassSVG } from './floor-svg.js?v=s1';

const SR = document.documentElement.lang !== 'ru';
const T = SR ? {
  title: 'Vizuelni izbor', kvart: 'Kvart', lam: 'Lamela', floor: (f) => (f === 10 ? 'Povučeni sprat' : `${f}. sprat`), fs: (f) => (f === 10 ? 'Ps' : f),
  apts: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'stan' : 'stanova'}`, from: 'od', match: (n) => `${n} odgovara`,
  all: 'Svi', kinds: ['Garsonjere', 'Dvosobni', 'Trosobni +'], kshort: ['Garsonjera', 'Dvosoban', 'Trosoban +'],
  day: 'Dan', eve: 'Veče', pickLam: 'Izaberite lamelu', pickFloor: 'Izaberite sprat na fasadi', pickApt: 'Izaberite stan',
  shops: 'Prizemlje — poslovni prostori', close: 'Zatvori', back: 'Nazad', ill: 'Ilustracija', status: { free: 'Slobodan', res: 'Rezervisan', sold: 'Prodat' },
  forSale: 'U prodaji', court: 'DVORIŠTE', street: 'ULICA', north: 'Sever', n: 'S', whole: 'Ceo sprat',
} : {
  title: 'Визуальный выбор', kvart: 'Квартал', lam: 'Ламелла', floor: (f) => (f === 10 ? 'Отступающий этаж' : `${f}-й этаж`), fs: (f) => (f === 10 ? 'Ps' : f),
  apts: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'квартира' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'квартиры' : 'квартир'}`, from: 'от', match: (n) => `подходит: ${n}`,
  all: 'Все', kinds: ['Студии', '2-комнатные', '3 комнаты +'], kshort: ['Студия', '2-комнатная', '3 комнаты +'],
  day: 'День', eve: 'Вечер', pickLam: 'Выберите ламеллу', pickFloor: 'Выберите этаж на фасаде', pickApt: 'Выберите квартиру',
  shops: 'Приземный этаж — коммерческие помещения', close: 'Закрыть', back: 'Назад', ill: 'Иллюстрация', status: { free: 'Свободна', res: 'Забронирована', sold: 'Продана' },
  forSale: 'В продаже', court: 'ДВОР', street: 'УЛИЦА', north: 'Север', n: 'С', whole: 'Весь этаж',
};
const V = 'v=6';
const IMG = { kv: { day: `img/vybor/kv-day.webp?${V}`, eve: `img/vybor/kv-eve.webp?${V}` }, 5: `img/vybor/l5.webp?${V}`, 6: `img/vybor/l6.webp?${V}` };
const SHOT = { kv: 'vy-kv', 5: 'vy-l5', 6: 'vy-l6' };
const KIND = (a) => Math.min(+a.rooms, 3);
const num = (s) => parseFloat(String(s).replace(',', '.'));
const pts = (p) => p.map(([x, y]) => `${(x * 1600).toFixed(1)},${(y * 900).toFixed(1)}`).join(' ');

let root, ov, data = {}, state = { lam: null, floor: null, apt: null, filter: 0, eve: false, screen: 'kv' };
const $ = (s) => root.querySelector(s);

function build() {
  root = document.createElement('div');
  root.className = 'vy'; root.hidden = true; root.setAttribute('data-lenis-prevent', ''); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T.title);
  root.innerHTML = `
    <header class="vy-top">
      <button type="button" class="vy-back" aria-label="${T.back}">←</button>
      <nav class="vy-crumbs"></nav>
      <div class="vy-filter" role="group">${[T.all, ...T.kinds].map((k, i) => `<button type="button" data-k="${i}" aria-pressed="${i === 0}">${k}</button>`).join('')}</div>
      <button type="button" class="vy-x" aria-label="${T.close}">✕</button>
    </header>
    <div class="vy-stage">
      <section class="vy-scr vy-kv" data-scr="kv">
        <svg class="vy-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          <defs><filter id="vy-glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="6" result="b"/><feComposite in="SourceGraphic" in2="b" operator="over"/></filter></defs>
          <image class="vy-img vy-day" href="${IMG.kv.day}" width="1600" height="900"/><image class="vy-img vy-eve" href="${IMG.kv.eve}" width="1600" height="900"/>
          <g class="vy-lams"></g></svg>
        <div class="vy-labels"></div>
        <div class="vy-time"><button type="button" data-t="day" aria-pressed="true">${T.day}</button><button type="button" data-t="eve" aria-pressed="false">${T.eve}</button></div>
        <p class="vy-hint">${T.pickLam}</p>
      </section>
      <section class="vy-scr vy-fac" data-scr="fac">
        <div class="vy-cut"><div class="vy-cut-top"></div></div>
        <svg class="vy-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><image class="vy-img vy-facimg" width="1600" height="900"/><g class="vy-floors"></g></svg>
        <div class="vy-ftip" hidden></div>
        <aside class="vy-flist"></aside>
        <p class="vy-hint">${T.pickFloor}</p>
      </section>
      <section class="vy-scr vy-plan" data-scr="plan">
        <div class="vy-pl-head"><div class="vy-fsw"></div></div>
        <div class="vy-pl-body"><svg class="vy-plsvg" preserveAspectRatio="xMidYMid meet"></svg><div class="vy-atip" hidden></div>
          <div class="vy-north" role="img" aria-label="${T.north}">${compassSVG}<b>${T.n}</b></div>

          <div class="vy-zoom"><button type="button" data-z="+" aria-label="+">+</button><button type="button" data-z="-" aria-label="−">−</button><button type="button" data-z="0" aria-label="${T.whole}">⤢</button></div></div>
        <aside class="kvb-apt vy-card" hidden></aside>
      </section>
      <span class="ill-tag vy-tag">${T.ill}</span>
    </div>`;
  document.body.append(root);
  $('.vy-x').addEventListener('click', close);
  bindPlanZoom();
  $('.vy-back').addEventListener('click', back);
  root.querySelectorAll('.vy-filter button').forEach((b) => b.addEventListener('click', () => { state.filter = +b.dataset.k; root.querySelectorAll('.vy-filter button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); refresh(); }));
  root.querySelectorAll('.vy-time button').forEach((b) => b.addEventListener('click', () => { state.eve = b.dataset.t === 'eve'; root.querySelectorAll('.vy-time button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); root.classList.toggle('is-eve', state.eve); }));
  addEventListener('keydown', (e) => { if (root.hidden) return; if (e.key === 'Escape') { if (state.screen === 'kv') close(); else back(); } });
}

async function loadLam(l) {
  if (data[l]) return data[l];
  const fl = await Promise.all(Array.from({ length: 10 }, (_, i) => fetch(`data/l${l}-floor${i + 1}.json?v=d2`).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
  data[l] = {}; fl.forEach((d, i) => { if (d) data[l][i + 1] = d; });
  return data[l];
}
const aptsOf = (l, f) => (data[l] && data[l][f] ? data[l][f].apts : []);
const match = (a) => !state.filter || KIND(a) === state.filter;
const lamStats = (l) => { const all = Object.values(data[l] || {}).flatMap((d) => d.apts); const m = all.filter(match); return { n: all.length, m: m.length, min: m.length ? Math.min(...m.map((a) => num(a.area))) : 0 }; };

/* ---------- screens ---------- */
function show(scr) {
  state.screen = scr; root.dataset.scr = scr;
  root.querySelectorAll('.vy-scr').forEach((s) => s.classList.toggle('is-on', s.dataset.scr === scr));
  crumbs();
}
function crumbs() {
  const c = [`<button type="button" data-go="kv">${T.kvart}</button>`];
  if (state.lam && state.screen !== 'kv') c.push(`<button type="button" data-go="fac">${T.lam} ${state.lam}</button>`);
  if (state.screen === 'plan') c.push(`<span>${T.floor(state.floor)}</span>`);
  $('.vy-crumbs').innerHTML = c.join('<i>›</i>');
  root.querySelectorAll('.vy-crumbs [data-go]').forEach((b) => b.addEventListener('click', () => (b.dataset.go === 'kv' ? toKv() : toFacade(state.lam))));
  $('.vy-back').hidden = state.screen === 'kv';
}
function back() { if (state.screen === 'plan') { if (state.apt) closeApt(); else toFacade(state.lam); } else if (state.screen === 'fac') toKv(); }
function refresh() { if (state.screen === 'kv') drawKv(); else if (state.screen === 'fac') drawFloors(); else { drawFsw(); applyPlanFilter(); } }

/* quarter */
function drawKv() {
  const g = $('.vy-lams'), lab = $('.vy-labels'); const o = ov[SHOT.kv];
  g.innerHTML = [5, 6].map((l) => `<polygon class="vy-lam" data-l="${l}" points="${pts(o.sil[l])}"/>`).join('');
  lab.innerHTML = [5, 6].map((l) => {
    const p = o.sil[l], cx = p.reduce((s, q) => s + q[0], 0) / p.length, top = Math.min(...p.map((q) => q[1]));
    const s = lamStats(l);
    return `<button type="button" class="vy-lab" data-l="${l}" style="--x:${cx};--y:${top}"><b>L${l}</b><span>${state.filter ? T.match(s.m) : T.apts(s.n)}${s.min ? ` · ${T.from} ${String(s.min).replace('.', ',')} m²` : ''}</span><i>→</i></button>`;
  }).join('');
  placeLabels();
  root.querySelectorAll('.vy-lam, .vy-lab').forEach((el) => {
    const l = +el.dataset.l;
    el.addEventListener('mouseenter', () => hiLam(l, true)); el.addEventListener('mouseleave', () => hiLam(l, false));
    el.addEventListener('click', () => toFacade(l));
  });
}
function hiLam(l, on) { root.querySelectorAll(`[data-l="${l}"]`).forEach((x) => x.classList.toggle('is-hi', on)); }
// labels sit in HTML (crisp text): map photo coords through the same «slice» fit as the SVG
function fit(sec) { const r = sec.getBoundingClientRect(), s = Math.max(r.width / 1600, r.height / 900); return { s, ox: (r.width - 1600 * s) / 2, oy: (r.height - 900 * s) / 2, r }; }
function placeLabels() {
  const f = fit($('.vy-kv'));
  root.querySelectorAll('.vy-lab').forEach((b) => { const x = +b.style.getPropertyValue('--x') * 1600 * f.s + f.ox, y = +b.style.getPropertyValue('--y') * 900 * f.s + f.oy; b.style.left = `${Math.max(90, Math.min(f.r.width - 90, x))}px`; b.style.top = `${Math.max(70, y - 14)}px`; });
}
function toKv() { state.lam = null; state.floor = null; closeApt(true); show('kv'); drawKv(); }

/* facade */
async function toFacade(l) {
  state.lam = l; state.floor = null; closeApt(true);
  $('.vy-facimg').setAttribute('href', IMG[l]);
  $('.vy-cut-top').style.backgroundImage = `url("${IMG[l]}")`;
  $('.vy-fac').classList.remove('is-cutting'); $('.vy-fac').dataset.side = 'left';
  show('fac');
  await loadLam(l); drawFloors();
}
function drawFloors() {
  const l = state.lam, o = ov[SHOT[l]].floors[l], g = $('.vy-floors');
  const fl = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  // painted bottom → top: each floor's band includes its slab top, which the floor above hides in the photo
  g.innerHTML = `<polygon class="vy-fl is-shop" points="${pts(o[0])}"/>` + fl.slice().reverse().map((f) => {
    const a = aptsOf(l, f), m = a.filter(match).length;
    return `<polygon class="vy-fl${state.filter && m ? ' is-match' : ''}${state.filter && !m ? ' is-none' : ''}" data-f="${f}" points="${pts(o[f])}"/>`;
  }).join('');
  $('.vy-flist').innerHTML = `<p class="vy-fl-h">${T.lam} ${l}</p>` + fl.map((f) => {
    const a = aptsOf(l, f), m = a.filter(match);
    const min = m.length ? Math.min(...m.map((x) => num(x.area))) : 0;
    return `<button type="button" data-f="${f}" class="${state.filter && !m.length ? 'is-none' : ''}"><b>${T.fs(f)}</b><span>${state.filter ? `${m.length} / ${a.length}` : T.apts(a.length)}</span><em>${min ? `${T.from} ${String(min).replace('.', ',')}` : ''}</em></button>`;
  }).join('') + `<p class="vy-fl-shop">P · ${T.shops}</p>`;
  const tip = $('.vy-ftip');
  root.querySelectorAll('.vy-floors [data-f], .vy-flist [data-f]').forEach((el) => {
    const f = +el.dataset.f;
    el.addEventListener('mouseenter', (e) => { moveTip(tip, $('.vy-fac'), e); hiFloor(f, true); const a = aptsOf(l, f), m = a.filter(match); tip.hidden = false; tip.innerHTML = `<b>${T.floor(f)}</b><span>${state.filter ? T.match(m.length) : T.apts(a.length)}</span>`; });
    el.addEventListener('mouseleave', () => { hiFloor(f, false); tip.hidden = true; });
    el.addEventListener('mousemove', (e) => moveTip(tip, $('.vy-fac'), e));
    el.addEventListener('click', () => cutTo(f));
  });
}
function moveTip(tip, host, e) { const r = host.getBoundingClientRect(); const x = Math.min(e.clientX - r.left + 16, r.width - 230), y = Math.min(e.clientY - r.top + 12, r.height - 70); tip.style.transform = `translate(${x}px, ${y}px)`; }
function hiFloor(f, on) { root.querySelectorAll(`.vy-fac [data-f="${f}"]`).forEach((x) => x.classList.toggle('is-hi', on)); }

/* the cut-away: the facade above the chosen floor lifts off, the floor plan rises from the cut line */
function cutTo(f) {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const poly = root.querySelector(`.vy-floors [data-f="${f}"]`); if (!poly) return;
  const sec = $('.vy-fac'), r = sec.getBoundingClientRect(), b = poly.getBoundingClientRect();
  sec.style.setProperty('--cut', `${b.top - r.top}px`); sec.style.setProperty('--cutb', `${b.bottom - r.top}px`);
  $('.vy-plan').style.setProperty('--oy', `${((b.top + b.bottom) / 2 - r.top) / r.height * 100}%`);
  if (RM) { openFloor(f); return; }
  sec.classList.add('is-cutting'); hiFloor(f, true);
  setTimeout(() => { openFloor(f); sec.classList.remove('is-cutting'); hiFloor(f, false); }, 720);
}

/* floor plan */
function openFloor(f) {
  state.floor = f; closeApt(true); show('plan'); drawFsw(); drawPlan();
}
function drawFsw() {
  const l = state.lam;
  $('.vy-fsw').innerHTML = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((f) => { const m = aptsOf(l, f).filter(match).length; return `<button type="button" data-f="${f}" aria-pressed="${f === state.floor}" class="${state.filter && !m ? 'is-none' : ''}">${T.fs(f)}</button>`; }).join('');
  root.querySelectorAll('.vy-fsw button').forEach((b) => b.addEventListener('click', () => openFloor(+b.dataset.f)));
}
const plz = { k: 1, cx: 0, cy: 0, key: '' }; // wheel zoom of the floor plan
let planTok = 0;
async function drawPlan() {
  const d = data[state.lam][state.floor], svg = $('.vy-plsvg'), box = $('.vy-pl-body');
  if (!d) { svg.innerHTML = ''; return; }
  const tok = ++planTok, fp = await floorSvg(state.lam, state.floor); if (tok !== planTok) return;
  const [vx, vy, W, H] = fp ? fp.vb : [0, 0, ...d.size], land = box.clientWidth >= box.clientHeight;
  const q = planTurn(state.lam, land);
  const cs = [[0, 0], [W, 0], [0, H], [W, H]].map((p) => rotQ(p, q));
  const ox = -Math.min(...cs.map((p) => p[0])), oy = -Math.min(...cs.map((p) => p[1]));
  const vw = q % 2 ? H : W, vh = q % 2 ? W : H;
  const toS = (x, y) => { const r = rotQ([x - vx, y - vy], q); return [r[0] + ox, r[1] + oy]; };
  const ppu0 = Math.min(box.clientWidth / (vw + 6), box.clientHeight / (vh + 6)) || 20, fs = Math.min(1.3, Math.max(0.45, 12 / ppu0)), m = 0.8 + fs * 2.2;
  const pad = land ? [0.8, m, 0.8, m] : [m, 0.8, m, 0.8]; // left top right bottom
  const vb = [-pad[0], -pad[1], vw + pad[0] + pad[2], vh + pad[1] + pad[3]];
  const key = `${state.lam}|${land}|${vb.join(',')}`; if (plz.key !== key) { plz.k = 1; plz.cx = vb[0] + vb[2] / 2; plz.cy = vb[1] + vb[3] / 2; plz.key = key; }
  plz.vb = vb; setPlanView();
  const U = (a) => (fp && fp.units[a.id]) || null;
  let h = `<g transform="translate(${ox} ${oy}) rotate(${q * 90})"><g transform="translate(${-vx} ${-vy})">`;
  h += fp ? `<g class="fp">${fp.inner}</g>` : `<rect x="-0.2" y="-0.2" width="${W + 0.4}" height="${H + 0.4}" rx="0.4" class="vy-sheet"/><image href="${d.image.src}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>`;
  for (const a of d.apts) h += `<path class="vy-ap k${KIND(a)} is-${a.status}" data-id="${a.id}" fill-rule="evenodd" d="${U(a) ? unitPath(U(a)) : unitPath({ poly: a.poly })}"/>`;
  h += '</g></g><g class="vy-aplabs">';
  for (const a of d.apts) { const [x, y] = toS(...((U(a) && U(a).c) || a.c)); h += `<g class="vy-aplab" data-id="${a.id}" data-x="${x}" data-y="${y}" transform="translate(${x} ${y}) scale(${0.0105 / plz.k})"><rect x="-150" y="-92" width="300" height="184" rx="92"/><text y="-6">${a.n}</text><text class="s" y="60">${a.area} m²</text></g>`; }
  h += '</g>';
  // courtyard / street captions along the long sides, outside the drawing
  const cap = (txt, x, y, rot) => `<text class="vy-side" x="${x}" y="${y}" font-size="${fs}" transform="rotate(${rot} ${x} ${y})">${txt}</text>`;
  const S = SIDES[SR ? 'sr' : 'ru'], street = S.street[state.lam] || '';
  if (land) h += cap(S.court, vw / 2, -pad[1] / 2, 0) + cap(street, vw / 2, vh + pad[3] / 2, 0);
  else h += cap(S.court, vw + pad[2] / 2, vh / 2, 90) + cap(street, -pad[0] / 2, vh / 2, -90);
  svg.innerHTML = h;
  const n = rotQ(NORTH, q); $('.vy-north').style.setProperty('--a', `${Math.atan2(n[0], -n[1])}rad`);
  const tip = $('.vy-atip');
  svg.querySelectorAll('.vy-ap').forEach((el) => {
    const a = d.apts.find((x) => x.id === el.dataset.id);
    el.addEventListener('mouseenter', (e) => { moveTip(tip, box, e); svg.querySelectorAll(`[data-id="${a.id}"]`).forEach((x) => x.classList.add('is-hi')); tip.hidden = false; tip.innerHTML = `<b>${a.id}</b><span>${T.kshort[KIND(a) - 1]} · ${a.area} m² · ${T.status[a.status]}</span>`; });
    el.addEventListener('mouseleave', () => { svg.querySelectorAll(`[data-id="${a.id}"]`).forEach((x) => x.classList.remove('is-hi')); tip.hidden = true; });
    el.addEventListener('mousemove', (e) => moveTip(tip, box, e));
    el.addEventListener('click', () => { if (!plDrag.moved) openApt(a); });
  });
  applyPlanFilter();
  const p = $('.vy-plan'); p.classList.remove('is-rise'); void p.offsetWidth; p.classList.add('is-rise');
}
function setPlanView() {
  const vb = plz.vb; if (!vb) return;
  const w = vb[2] / plz.k, h = vb[3] / plz.k;
  plz.cx = Math.min(Math.max(plz.cx, vb[0] + w / 2), vb[0] + vb[2] - w / 2); plz.cy = Math.min(Math.max(plz.cy, vb[1] + h / 2), vb[1] + vb[3] - h / 2);
  $('.vy-plsvg').setAttribute('viewBox', `${plz.cx - w / 2} ${plz.cy - h / 2} ${w} ${h}`);
  $('.vy-pl-body').classList.toggle('is-zoomed', plz.k > 1.01);
  root.querySelectorAll('.vy-aplab').forEach((g) => g.setAttribute('transform', `translate(${g.dataset.x} ${g.dataset.y}) scale(${0.0105 / plz.k})`));
}
function planPoint(e) { const svg = $('.vy-plsvg'), m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; }
function zoomPlan(k, e) {
  const nk = Math.min(4, Math.max(1, k)); if (!plz.vb || nk === plz.k) return;
  const p = e ? planPoint(e) : null;
  if (p) { const f = plz.k / nk; plz.cx = p[0] - (p[0] - plz.cx) * f; plz.cy = p[1] - (p[1] - plz.cy) * f; }
  plz.k = nk; setPlanView();
}
const plDrag = { on: false, moved: false, x: 0, y: 0 };
function bindPlanZoom() {
  const body = $('.vy-pl-body'), svg = $('.vy-plsvg');
  body.addEventListener('wheel', (e) => { if (state.screen !== 'plan') return; e.preventDefault(); zoomPlan(plz.k * Math.exp(-(e.deltaMode ? e.deltaY * 30 : e.deltaY) * 0.0016), e); }, { passive: false });
  svg.addEventListener('dblclick', (e) => { e.preventDefault(); plz.k = 1; setPlanView(); });
  svg.addEventListener('pointerdown', (e) => { if (e.button !== 0 || plz.k <= 1.01) return; Object.assign(plDrag, { on: true, moved: false, x: e.clientX, y: e.clientY }); });
  addEventListener('pointermove', (e) => {
    if (!plDrag.on) return; const dx = e.clientX - plDrag.x, dy = e.clientY - plDrag.y;
    if (!plDrag.moved && Math.hypot(dx, dy) < 5) return;
    if (!plDrag.moved) { plDrag.moved = true; try { svg.setPointerCapture(e.pointerId); } catch (_) {} body.classList.add('is-drag'); }
    const m = svg.getScreenCTM(); if (!m) return; plz.cx -= dx / m.a; plz.cy -= dy / m.d; plDrag.x = e.clientX; plDrag.y = e.clientY; setPlanView();
  });
  addEventListener('pointerup', () => { if (!plDrag.on) return; plDrag.on = false; body.classList.remove('is-drag'); setTimeout(() => { plDrag.moved = false; }, 0); });
  root.querySelectorAll('.vy-zoom button').forEach((b) => b.addEventListener('click', () => { const z = b.dataset.z; if (z === '0') { plz.k = 1; setPlanView(); } else zoomPlan(plz.k * (z === '+' ? 1.5 : 1 / 1.5)); }));
}
function applyPlanFilter() { const d = data[state.lam] && data[state.lam][state.floor]; if (!d) return; d.apts.forEach((a) => $('.vy-plsvg').querySelectorAll(`[data-id="${a.id}"]`).forEach((x) => { x.classList.toggle('is-dim', !match(a)); x.classList.toggle('is-match', !!state.filter && match(a)); })); }

/* apartment card */
function openApt(a) {
  const d = data[state.lam][state.floor], i = d.apts.indexOf(a), n = d.apts.length, el = $('.vy-card');
  state.apt = a; el.hidden = false; root.classList.add('has-apt');
  $('.vy-plsvg').querySelectorAll('.is-sel').forEach((x) => x.classList.remove('is-sel'));
  $('.vy-plsvg').querySelectorAll(`[data-id="${a.id}"]`).forEach((x) => x.classList.add('is-sel'));
  el.innerHTML = cardHTML(a, { SR, idx: i, total: n, similar: false });
  bindCard(el, { onClose: () => closeApt(), onNav: (k) => openApt(d.apts[(i + k + n) % n]), onReq: () => { close(); setTimeout(() => requestApt(a), 80); } });
  el.scrollTop = 0;
}
function closeApt(silent) {
  state.apt = null; if (!root) return; const el = $('.vy-card'); el.hidden = true; el.innerHTML = ''; root.classList.remove('has-apt');
  if (!silent) $('.vy-plsvg').querySelectorAll('.is-sel').forEach((x) => x.classList.remove('is-sel'));
}

/* ---------- open / close ---------- */
let lastFocus = null;
export async function open(l) {
  if (!root) build();
  if (!ov) ov = await fetch(`img/vybor/overlay.json?${V}`).then((r) => r.json());
  lastFocus = document.activeElement;
  root.hidden = false; document.documentElement.classList.add('vy-lock'); window.__lenis && window.__lenis.stop();
  requestAnimationFrame(() => root.classList.add('is-open'));
  await Promise.all([loadLam(5), loadLam(6)]);
  if (l) toFacade(l); else toKv();
  $('.vy-x').focus({ preventScroll: true });
}
export function close() {
  if (!root || root.hidden) return;
  root.classList.remove('is-open'); document.documentElement.classList.remove('vy-lock'); window.__lenis && window.__lenis.start();
  setTimeout(() => { root.hidden = true; }, 350);
  lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
}
addEventListener('resize', () => { if (!root || root.hidden) return; if (state.screen === 'kv') placeLabels(); if (state.screen === 'plan') drawPlan(); });
window.__vybor = { open, close };
