/* 04 · Lokali — the ground floor as one 3D presentation (desktop) or a flat plan (phones, reduced motion, no WebGL).
   Desktop: a sticky stage; scrolling cuts the quarter model open at the ground floor (js/pz-scene.js). Picking a
   lamella flies in at ~30°, the other buildings go pale, the units get labels and a glass panel lists the suggested
   uses; hovering a unit in the panel or in 3D highlights the other. Requests go through window.__bdpRequest. */
import { ZONES, LAMS, UNITS, CARDS, FIG, ORDER, DETAIL, latin } from './pz-data.js?v=4';

const RU = (document.documentElement.lang || '').startsWith('ru');
const L = RU ? 'ru' : 'sr';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NF = new Intl.NumberFormat(RU ? 'ru-RU' : 'sr-Latn-RS', { maximumFractionDigits: 0 });
const T = RU ? {
  lam: (k) => (k === 'a' ? 'Анекс' : `Ламелла ${k}`), short: (k) => (k === 'a' ? 'A' : `L${k}`),
  units: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'помещение' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'помещения' : 'помещений'}`,
  oneMarket: 'один маркет', oneSport: 'один спортцентр', twoKg: '2 детских сада', below: 'ещё на −1', m2: 'м²',
  all: 'Весь квартал', close: 'Выйти', req: 'Запросить планировку и цену', reqUnit: (c) => `Запросить цену · ${c}`,
  kind: 'Запрос по коммерции', done: 'Запрос по коммерческому помещению принят', suggested: 'Предлагаемое назначение',
  other: 'Общие и технические помещения', tap: 'Нажмите на ламеллу', back: 'Назад', home: 'Первый этаж',
  ideas: 'Может быть и', inside: 'Что внутри', tech: 'Технически', merge: 'Можно объединить со смежным помещением',
} : {
  lam: (k) => (k === 'a' ? 'Aneks' : `Lamela ${k}`), short: (k) => (k === 'a' ? 'A' : `L${k}`),
  units: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'lokal' : 'lokala'}`,
  oneMarket: 'jedan market', oneSport: 'jedan sportski centar', twoKg: '2 vrtića', below: 'još na −1', m2: 'm²',
  all: 'Ceo kvart', close: 'Izađi', req: 'Zatražite osnovu i cenu', reqUnit: (c) => `Zatražite cenu · ${c}`,
  kind: 'Upit za lokal', done: 'Zahtev za poslovni prostor je primljen', suggested: 'Predlog namene',
  other: 'Zajedničke i tehničke prostorije', tap: 'Dodirnite lamelu', back: 'Nazad', home: 'Prizemlje',
  ideas: 'Može i kao', inside: 'Šta je unutra', tech: 'Tehnički', merge: 'Može se spojiti sa susednim lokalom',
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEYS = ORDER.map(String);
const unitScene = {}; for (const k in CARDS) for (const c of CARDS[k]) for (const u of c.units) unitScene[u] = c.art;
const cardOf = (k, code) => CARDS[k].find((c) => c.units.includes(code) || (c.region && c.region === code)) || null;

export async function initPrizemlje() {
  const sec = document.querySelector('.ch-pz'); if (!sec) return;
  const data = await fetch('data/prizemlje.json?v=9').then((r) => r.json());
  // units: the wall-snapped outlines (tools/pz_fit.py) instead of the hand tracing; holes (columns) are dropped,
  // the columns stand as walls in 3D anyway. Regions keep their traced outline: their fit-out is laid out on it.
  const inRing = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  for (const u of data.units) if (u.fit && u.fit.length) {
    const outer = u.fit.filter((r, i) => !u.fit.some((o, j) => j !== i && inRing(r[0][0] + 1e-3, r[0][1] + 1e-3, o)));
    if (outer.length) u.polys = outer;
  }

  /* ---------- model ---------- */
  const lamOf = (code) => (code.match(/^(?:TP|PP)(\d+)\./) || [])[1];
  const units = data.units.map((u) => ({ ...u, code: latin(u.code) })).filter((u) => lamOf(u.code));
  const byLam = {}; for (const u of units) (byLam[lamOf(u.code)] ||= []).push(u);
  const sortKey = (c) => (c.startsWith('TP') ? 0 : 1000) + +c.split('.')[1];
  Object.values(byLam).forEach((a) => a.sort((x, y) => sortKey(x.code) - sortKey(y.code)));
  const unitM2 = (code) => units.find((u) => u.code === code)?.m2;
  const regionsOf = (k) => (k === '3' ? ['market'] : k === 'a' ? ['sport'] : k === '8' ? ['dp1', 'dp2'] : []);
  const regionInfo = { market: ['market', FIG.market.m2], sport: ['sport', FIG.sport.m2], dp1: ['kids', data.regions.dp1.m2], dp2: ['kids', data.regions.dp2.m2] };
  const stat = (k) => {
    if (k === '3') return [T.oneMarket, `≈ ${NF.format(FIG.market.m2)} ${T.m2}`, `+ ${NF.format(FIG.market.m2b)} ${T.m2} ${T.below}`];
    if (k === 'a') return [T.oneSport, `≈ ${NF.format(FIG.sport.m2)} ${T.m2}`, `+ ${NF.format(FIG.sport.m2b)} ${T.m2} ${T.below}`];
    if (k === '8') return [T.twoKg, `≈ ${NF.format(data.regions.dp1.m2 + data.regions.dp2.m2)} ${T.m2}`];
    const us = (byLam[k] || []).filter((u) => UNITS[u.code]);
    return [T.units(us.length), `≈ ${NF.format(us.reduce((s, u) => s + u.m2, 0))} ${T.m2}`];
  };
  // rows for a lamella's list: units with a use, or the regions
  const rows = (k) => {
    const RN = { market: ['Megamarket', 'Мегамаркет'], sport: ['Sportski centar', 'Спортцентр'], dp1: ['Jaslice', 'Ясли'], dp2: ['Vrtić', 'Детский сад'] };
    const r = regionsOf(k).map((rg) => ({ code: rg, label: RN[rg][RU ? 1 : 0], m2: regionInfo[rg][1], zone: regionInfo[rg][0] }));
    return r.concat((byLam[k] || []).filter((u) => UNITS[u.code]).map((u) => ({ code: u.code, label: UNITS[u.code][RU ? 2 : 1], m2: u.m2, zone: UNITS[u.code][0] })));
  };

  /* ---------- static parts ---------- */
  const legend = sec.querySelector('.pz-legend');
  legend.innerHTML = KEYS.map((k) => `<li><button type="button" data-k="${k}" style="--c:${ZONES[LAMS[k].zone].c}"><i></i><b>${T.short(k)}</b><span>${esc(ZONES[LAMS[k].zone][L])}</span></button></li>`).join('');
  const index = sec.querySelector('.pz-index');
  if (index) index.innerHTML = KEYS.map((k) => { const z = ZONES[LAMS[k].zone], st = stat(k); return `<li><button type="button" class="pz-tile" data-k="${k}" style="--c:${z.c}"><span class="pz-tile-k">${T.short(k)}</span><span class="pz-tile-z">${esc(z[L])}</span><span class="pz-tile-s">${esc(LAMS[k][L].street)}</span><span class="pz-tile-n">${esc(st[0])} · ${esc(st[1])}</span></button></li>`; }).join('');

  /* ---------- the glass panel (desktop) / sheet (flat) ---------- */
  const panel = sec.querySelector('.pz-panel');
  panel.innerHTML = `<div class="pz-panel-bar"><nav class="pz-tabs" aria-label="${esc(T.all)}">${KEYS.map((k) => `<button type="button" data-k="${k}" style="--c:${ZONES[LAMS[k].zone].c}">${T.short(k)}</button>`).join('')}</nav><button type="button" class="pz-x" aria-label="${esc(T.close)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="pz-panel-body" data-lenis-prevent></div><div class="pz-panel-foot"><button type="button" class="pz-req" data-req></button></div>`;
  const body = panel.querySelector('.pz-panel-body'), reqBtn = panel.querySelector('[data-req]');
  let cur = null, curUnit = null;
  const isCode = (c) => /^(TP|PP)/.test(c);
  const setReq = () => { reqBtn.innerHTML = `${esc(curUnit ? T.reqUnit(isCode(curUnit) ? curUnit : rows(cur).find((x) => x.code === curUnit)?.label || '') : T.req)} <span aria-hidden="true">→</span>`; };
  function fill(k) {
    cur = k; curUnit = null;
    const z = ZONES[LAMS[k].zone], lam = LAMS[k][L], st = stat(k), rs = rows(k);
    panel.style.setProperty('--c', z.c);
    panel.querySelectorAll('.pz-tabs button').forEach((b) => { b.setAttribute('aria-current', b.dataset.k === k ? 'true' : 'false'); if (b.dataset.k === k) { const n = b.parentNode; n.scrollTo({ left: b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2, behavior: RM ? 'auto' : 'smooth' }); } });
    body.innerHTML = `<div class="pz-lamv"><p class="pz-zone"><i></i>${esc(T.suggested)} · ${esc(z[L])}</p><h3 class="pz-h">${esc(T.lam(k))}</h3><p class="pz-street">${esc(lam.street)}</p><p class="pz-pitch">${esc(lam.pitch)}</p>
      <dl class="pz-stats">${st.map((v) => `<div><dt>${esc(v)}</dt></div>`).join('')}</dl>
      <ol class="pz-ulist">${rs.map((r, i) => `<li data-u="${r.code}" tabindex="0" style="--c:${ZONES[r.zone].c};--i:${i}"><b>${isCode(r.code) ? r.code : ''}</b><span>${esc(r.label)}</span><em>≈ ${NF.format(r.m2)} ${T.m2}</em></li>`).join('')}</ol></div>
      <div class="pz-unit" hidden></div>`;
    body.scrollTop = 0; setReq(); crumbs();
  }
  function showUnit(code, fromBack) {
    curUnit = code; setReq(); crumbs();
    const box = body.querySelector('.pz-unit'), lamv = body.querySelector('.pz-lamv'); if (!box) return;
    body.querySelectorAll('.pz-ulist li').forEach((li) => li.classList.toggle('is-sel', li.dataset.u === code));
    scene && scene.focus && scene.focus(code);
    if (!code) { box.hidden = true; lamv.hidden = false; if (scene && !fromBack) scene.flyTo(cur); return; }
    const r = rows(cur).find((x) => x.code === code); if (!r) return;
    const card = cardOf(cur, code), dt = DETAIL[code] && DETAIL[code][L];
    box.hidden = false; lamv.hidden = true;
    box.style.setProperty('--c', ZONES[r.zone].c);
    box.innerHTML = `<button type="button" class="pz-unit-back" data-unit-back><span aria-hidden="true">←</span> ${esc(T.lam(cur))}</button>
      <p class="pz-zone"><i></i>${isCode(code) ? code + ' · ' : ''}≈ ${NF.format(r.m2)} ${T.m2}</p><h3 class="pz-h pz-h-u">${esc(r.label)}</h3>
      ${dt ? `<p class="pz-pitch">${esc(dt[0])}</p>` : card ? `<p class="pz-pitch">${esc(card[L][1])}</p>` : ''}
      ${dt && dt[1] ? `<h5>${esc(T.inside)}</h5><ul class="pz-in">${dt[1].map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${dt && dt[2] ? `<h5>${esc(T.ideas)}</h5><p class="pz-alt">${dt[2].map((s) => `<span>${esc(s)}</span>`).join('')}</p>` : ''}
      ${dt && dt[3] ? `<h5>${esc(T.tech)}</h5><p class="pz-tech">${esc(dt[3])}</p>` : ''}
      ${card && card.units.length > 1 ? `<p class="pz-unit-m">${esc(T.merge)}: ${card.units.filter((u) => u !== code).join(', ')}</p>` : ''}`;
    body.scrollTop = 0;
    scene && scene.flyUnit && scene.flyUnit(code);
  }
  const request = (k, code) => {
    const z = ZONES[LAMS[k].zone][L]; const r = code && rows(k).find((x) => x.code === code);
    const id = r ? `${T.lam(k)} · ${/^(TP|PP)/.test(code) ? code + ' · ' : ''}${r.label}` : `${T.lam(k)} · ${z}`;
    leave(() => window.__bdpRequest && window.__bdpRequest({ id, lamela: k === 'a' ? 'A' : k, sprat: 'P', povrsina_label: r ? `≈ ${NF.format(r.m2)} ${T.m2}` : '', kind: T.kind, label: `${T.suggested}: ${z}`, done: T.done }));
  };
  panel.addEventListener('click', (e) => {
    const tab = e.target.closest('.pz-tabs button'); if (tab) return go(tab.dataset.k);
    if (e.target.closest('.pz-x')) return leave();
    if (e.target.closest('[data-unit-back]')) return showUnit(null);
    if (e.target.closest('[data-req]')) return request(cur, curUnit);
    const li = e.target.closest('.pz-ulist li'); if (li) showUnit(li.dataset.u);
  });
  panel.addEventListener('keydown', (e) => { const li = e.target.closest('.pz-ulist li'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showUnit(li.dataset.u); } });
  panel.addEventListener('pointerover', (e) => { const li = e.target.closest('.pz-ulist li'); if (li) hoverUnit(li.dataset.u, 'list'); });
  panel.addEventListener('pointerleave', () => hoverUnit(null));
  const back = () => (curUnit ? showUnit(null) : leave());
  document.addEventListener('keydown', (e) => {
    if (!sec.classList.contains('is-in') && !cur) return;
    if (e.key === 'Escape') { e.preventDefault(); back(); }
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && sec.classList.contains('is-in') && !e.target.closest('input, textarea')) { const i = KEYS.indexOf(cur) + (e.key === 'ArrowRight' ? 1 : -1); go(KEYS[(i + KEYS.length) % KEYS.length]); }
  });
  /* top bar of the full-screen view: back, breadcrumbs, close */
  const top = document.createElement('div'); top.className = 'pz-top'; top.hidden = true;
  top.innerHTML = `<button type="button" class="pz-back"><span aria-hidden="true">←</span> ${esc(T.back)}</button><nav class="pz-crumbs" aria-label="breadcrumbs"></nav><button type="button" class="pz-close" aria-label="${esc(T.close)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  sec.querySelector('.pz-stick').appendChild(top);
  const crumbsEl = top.querySelector('.pz-crumbs');
  function crumbs() {
    if (!cur) { crumbsEl.innerHTML = ''; return; }
    const r = curUnit && rows(cur).find((x) => x.code === curUnit);
    crumbsEl.innerHTML = `<button type="button" data-cr="home">${esc(T.home)}</button><i>/</i><button type="button" data-cr="lam" ${r ? '' : 'aria-current="page"'} style="--c:${ZONES[LAMS[cur].zone].c}">${esc(T.lam(cur))} · ${esc(ZONES[LAMS[cur].zone][L])}</button>${r ? `<i>/</i><span aria-current="page">${isCode(curUnit) ? curUnit + ' · ' : ''}${esc(r.label)}</span>` : ''}`;
  }
  top.addEventListener('click', (e) => {
    if (e.target.closest('.pz-back')) return back();
    if (e.target.closest('.pz-close')) return leave();
    const c = e.target.closest('[data-cr]'); if (!c) return;
    if (c.dataset.cr === 'home') leave(); else if (curUnit) showUnit(null);
  });
  sec.addEventListener('click', (e) => {
    if (e.target.closest('[data-pz-req]')) window.__bdpRequest && window.__bdpRequest({ id: RU ? 'Коммерческое помещение' : 'Poslovni prostor', lamela: '', sprat: 'P', povrsina_label: '', kind: T.kind, label: '', done: T.done });
    const b = e.target.closest('[data-k]'); if (b && (b.closest('.pz-legend') || b.closest('.pz-index') || b.closest('.pz-flat'))) enter(b.dataset.k, b.closest('.pz-index') ? true : false);
  });

  /* ---------- enter / leave a lamella ---------- */
  let scene = null, lastFocus = null, hoverCode = null, kick = () => {}, measure = () => {}, pageProgress = () => 1;
  const unitTags = {};
  function hoverUnit(code, from) {
    if (hoverCode === code) return; hoverCode = code;
    scene && scene.setHover(code);
    body.querySelectorAll('.pz-ulist li').forEach((li) => li.classList.toggle('is-hi', li.dataset.u === code));
    for (const c in unitTags) unitTags[c].classList.toggle('is-hi', c === code);
    if (code && from === '3d') { const li = body.querySelector(`.pz-ulist li[data-u="${code}"]`); li && li.scrollIntoView({ block: 'nearest' }); }
  }
  // the part of the stage the panel and the top bar leave free: the camera frames its views into it
  const insets = () => {
    const c = canvas.getBoundingClientRect(), p = panel.getBoundingClientRect(), t = top.getBoundingClientRect();
    const pr = parseFloat(getComputedStyle(panel).right) || 16;
    return { t: Math.max(16, t.bottom - c.top + 6), r: panel.hidden ? 16 : p.width + pr + 10, b: 16, l: 16 };
  };
  let leaving = false;
  function enter(k, scrollFirst) {
    if (!scene) return openFlat(k);
    if (sec.classList.contains('is-in') && !leaving) return go(k);
    // the block opens as its own full-screen view (like the apartment finder): the stage is pinned over the page,
    // the section cut runs to the ground floor while the camera swoops in, and the page waits underneath until "back"
    if (!leaving) lastFocus = document.activeElement;
    leaving = false;
    window.__lenis && window.__lenis.stop(); document.documentElement.classList.add('pz-lock');
    sec.classList.add('is-in'); top.hidden = false; scene.tweenProgress(1, 1500); kick();
    fill(k); scene.select(k); buildUnitTags(k); scene.resize();
    panel.hidden = false; scene.setInsets(insets());
    scene.flyTo(k);
    requestAnimationFrame(() => panel.classList.add('is-open'));
    top.querySelector('.pz-back').focus({ preventScroll: true });
  }
  function go(k) { if (k === cur) return; scene.focus(null); fill(k); scene.select(k); buildUnitTags(k); scene.flyTo(k); hoverUnit(null); }
  function leave(after) {
    if (!sec.classList.contains('is-in') || leaving) return after && after();
    panel.classList.remove('is-open'); hoverUnit(null); scene.focus(null); curUnit = null;
    scene.select(null); buildUnitTags(null); scene.setInsets(null);
    const fin = () => { leaving = false; sec.classList.remove('is-in'); top.hidden = true; panel.hidden = true; cur = null; crumbs(); document.documentElement.classList.remove('pz-lock'); window.__lenis && window.__lenis.start(); scene.resize(); measure(); };
    if (after) { fin(); after(); return; }
    // fly back out to where the page is scrolled, the cut rising back with it, then hand the page back
    leaving = true; const pp = pageProgress();
    scene.tweenProgress(pp, 1100, 700); // the floors grow back only once the camera has lifted off
    scene.flyTo(null, pp).then((ok) => { if (ok === false || !leaving) return; fin(); lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); });
  }

  /* ---------- entry points for the header menu and the commercial catalogue (js/poslovni.js) ---------- */
  let readyRes; const ready = new Promise((r) => (readyRes = r));
  const scrollPage = (y) => { if (window.__lenis && !RM) window.__lenis.scrollTo(y, { duration: 1.4, force: true }); else window.scrollTo(0, y); };
  // open a lamella (and a unit) in the 3D block — or in the plan sheet on phones
  window.__pzOpen = async (k, code) => { await ready; window.__lenis && window.__lenis.start(); enter(String(k)); if (code) setTimeout(() => showUnit(code), scene ? 520 : 60); };
  // "commercial · in 3D": bring the reader to the point of the story where the cut is done and the lamellas can be picked
  window.__pz3d = async () => {
    await ready; const r = sec.querySelector('.pz-run').getBoundingClientRect(), y = r.top + window.scrollY;
    scrollPage(scene ? y + Math.max(0, r.height - innerHeight) * 0.8 : y);
  };

  /* ---------- flat fallback (phones, reduced motion, no WebGL) ---------- */
  const flat = sec.querySelector('.pz-flat');
  const [W, H] = data.size;
  const d = (pts) => 'M' + pts.map((p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z';
  const centroid = (pts) => { let a = 0, x = 0, y = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; a += f; x += (pts[j][0] + pts[i][0]) * f; y += (pts[j][1] + pts[i][1]) * f; } return a ? [x / (3 * a), y / (3 * a)] : pts[0]; };
  const outline = (k) => (k === 'a' ? data.annex : data.lam[k]);
  function planSVG() {
    let s = `<svg class="pz-plan" viewBox="-4 -4 ${W + 8} ${H + 8}" preserveAspectRatio="xMidYMid meet" role="img">`;
    s += `<g>${KEYS.map((k) => `<path class="pz-lam" data-k="${k}" d="${d(outline(k))}"/>`).join('')}</g><g>`;
    for (const k of KEYS) {
      for (const r of regionsOf(k)) s += `<path class="pz-u" data-k="${k}" style="--c:${ZONES[regionInfo[r][0]].c}" d="${d(data.regions[r].poly)}"/>`;
      for (const u of byLam[k] || []) { const z = UNITS[u.code]?.[0]; s += `<path class="pz-u${z ? '' : ' is-x'}" data-k="${k}" style="--c:${z ? ZONES[z].c : '#b9b2a6'}" d="${u.polys.map(d).join('')}"/>`; }
    }
    s += `</g><path class="pz-walls" fill-rule="evenodd" d="${data.walls}"/><path class="pz-glaz" d="${data.glaz}"/><g>`;
    for (const k of KEYS) { const [x, y] = centroid(outline(k)); s += `<g class="pz-lt" data-k="${k}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="3.6" style="fill:${ZONES[LAMS[k].zone].c}"/><text y="1.3">${T.short(k)}</text></g>`; }
    return s + '</g></svg>';
  }
  function openFlat(k) {
    if (!cur) { lastFocus = document.activeElement; window.__lenis && window.__lenis.stop(); document.documentElement.classList.add('pz-lock'); }
    fill(k); panel.hidden = false; setTimeout(() => panel.classList.add('is-open'), 20); panel.querySelector('.pz-x').focus({ preventScroll: true });
  }
  const closeFlat = (after) => { panel.classList.remove('is-open'); const done = () => { panel.hidden = true; cur = null; document.documentElement.classList.remove('pz-lock'); window.__lenis && window.__lenis.start(); if (after) after(); else lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); }; RM ? done() : setTimeout(done, 400); };

  /* ---------- 3D stage ---------- */
  const canvas = sec.querySelector('.pz-canvas'), labelsEl = sec.querySelector('.pz-labels'), run = sec.querySelector('.pz-run'), status = sec.querySelector('.pz-status');
  const want3d = matchMedia('(min-width: 900px) and (hover: hover)').matches && !RM && hasGL();
  sec.classList.toggle('is-flat', !want3d);
  if (!want3d) {
    flat.innerHTML = planSVG();
    // in flat mode the panel is a sheet: enter/leave route here
    enter = openFlat; leave = closeFlat; go = (k) => { fill(k); };
    readyRes(); return;
  }
  let progress = 0;
  const lamLabels = {};
  labelsEl.innerHTML = `<div class="pz-lamtags">${KEYS.map((k) => `<button type="button" class="pz-label" data-k="${k}" style="--c:${ZONES[LAMS[k].zone].c}"><em class="pz-pill"><b>${T.short(k)}</b><span>${esc(ZONES[LAMS[k].zone][L])}</span></em></button>`).join('')}</div><div class="pz-utags"></div>`;
  labelsEl.querySelectorAll('.pz-label').forEach((b) => (lamLabels[b.dataset.k] = b));
  const utags = labelsEl.querySelector('.pz-utags');
  function buildUnitTags(k) {
    utags.innerHTML = ''; for (const c in unitTags) delete unitTags[c]; if (!k) return;
    rows(k).forEach((r, i) => { const el = document.createElement('button'); el.type = 'button'; el.className = 'pz-utag'; el.dataset.u = r.code; el.style.setProperty('--c', ZONES[r.zone].c); el.style.setProperty('--i', i); el.innerHTML = `<b>${/^(TP|PP)/.test(r.code) ? r.code : ''}</b><span>${esc(r.label)}</span>`; utags.appendChild(el); unitTags[r.code] = el; });
  }
  utags.addEventListener('pointerover', (e) => { const t = e.target.closest('.pz-utag'); t && hoverUnit(t.dataset.u, 'tag'); });
  utags.addEventListener('pointerleave', () => hoverUnit(null));
  utags.addEventListener('click', (e) => { const t = e.target.closest('.pz-utag'); t && showUnit(t.dataset.u); });

  status.hidden = false;
  try {
    const { createScene } = await import('./pz-scene.js?v=15');
    scene = await createScene(canvas, data, {
      zones: ZONES, lams: LAMS, units: UNITS, order: KEYS,
      onProgress: (f) => { status.textContent = (RU ? 'Загружаем модель… ' : 'Učitavamo model… ') + Math.round(f * 100) + ' %'; },
      onLabels: (pos, vis) => {
        labelsEl.style.opacity = vis.toFixed(3); labelsEl.classList.toggle('is-live', vis > 0.6);
        for (const k of KEYS) { const [x, y, ok] = pos.lam[k]; lamLabels[k].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; lamLabels[k].style.visibility = ok ? '' : 'hidden'; }
        for (const c in unitTags) { const p = pos.unit[c]; if (!p) continue; unitTags[c].style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`; }
      },
    });
  } catch (err) { console.warn('[prizemlje] 3D off', err); sec.classList.add('is-flat'); status.hidden = true; flat.innerHTML = planSVG(); enter = openFlat; leave = closeFlat; go = (k) => fill(k); readyRes(); return; }
  status.hidden = true; sec.classList.add('is-3d'); readyRes();

  const steps = [...sec.querySelectorAll('.pz-step')];
  let visible = false, raf = 0, hoverLam = null;
  pageProgress = () => { const r = run.getBoundingClientRect(), span = r.height - innerHeight; return Math.min(1, Math.max(0, -r.top / (span || 1))); };
  measure = () => {
    if (sec.classList.contains('is-in')) return;
    progress = pageProgress();
    scene.setProgress(progress);
    const s = progress < 0.15 ? 0 : progress < 0.6 ? 1 : 2;
    steps.forEach((el, i) => el.classList.toggle('is-on', i === s));
    sec.style.setProperty('--pz-p', progress.toFixed(3));
    sec.classList.toggle('is-ready', progress > 0.66);
  };
  const loop = (now) => { measure(); scene.frame(now); raf = visible || sec.classList.contains('is-in') ? requestAnimationFrame(loop) : 0; };
  kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }, { rootMargin: '150px 0px' }).observe(run);
  new ResizeObserver(() => { if (sec.classList.contains('is-in') && !leaving) scene.setInsets(insets()); scene.resize(); }).observe(canvas);

  const setHoverLam = (k) => {
    if (k === hoverLam) return; hoverLam = k; canvas.style.cursor = k ? 'pointer' : '';
    for (const kk of KEYS) lamLabels[kk].classList.toggle('is-hi', kk === k);
    legend.querySelectorAll('button').forEach((b) => b.classList.toggle('is-hi', b.dataset.k === k));
  };
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(), h = scene.pick(e.clientX - r.left, e.clientY - r.top);
    if (sec.classList.contains('is-in')) { hoverUnit(h && h.lam === cur && h.unit ? h.unit : null, '3d'); canvas.style.cursor = h && h.lam === cur && h.unit ? 'pointer' : h && h.lam !== cur ? 'pointer' : ''; return; }
    setHoverLam(progress > 0.66 && h ? h.lam : null);
  });
  canvas.addEventListener('pointerleave', () => { setHoverLam(null); hoverUnit(null); });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect(), h = scene.pick(e.clientX - r.left, e.clientY - r.top); if (!h) return;
    if (sec.classList.contains('is-in')) { if (h.lam !== cur) go(h.lam); else if (h.unit) showUnit(h.unit === curUnit ? null : h.unit); return; }
    if (progress > 0.66) enter(h.lam);
  });
  labelsEl.addEventListener('pointerover', (e) => { const b = e.target.closest('.pz-label'); b && setHoverLam(b.dataset.k); });
  labelsEl.addEventListener('pointerleave', () => setHoverLam(null));
  labelsEl.addEventListener('click', (e) => { const b = e.target.closest('.pz-label'); if (b) sec.classList.contains('is-in') ? go(b.dataset.k) : enter(b.dataset.k); });
  legend.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-k]'); b && setHoverLam(b.dataset.k); });
  legend.addEventListener('pointerleave', () => setHoverLam(null));
}

function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
