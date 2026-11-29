/* Poslovni prostori — choosing a commercial unit (header menu → "Poslovni prostor → Po karakteristikama").
   A full-screen catalogue built like the apartment picker: the drawing is the screen. First the whole ground floor of
   the quarter — nine buildings, each coloured by its role — with a column of the nine lamellas beside it; hovering a
   row lights the building and the other way round. A lamella opens its own drawing from the PGD ground plan with every
   unit and its area; a unit opens a card with its own drawing, the size, the suggested use and the alternatives.
   Data: data/prizemlje.json (geometry) and js/pz-data.js (uses) — the same as the 3D block, so the two never disagree. */
import { ZONES, LAMS, UNITS, CARDS, DETAIL, FIG, ORDER, latin } from './pz-data.js?v=4';

const RU = (document.documentElement.lang || '').startsWith('ru');
const L = RU ? 'ru' : 'sr';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NF = new Intl.NumberFormat(RU ? 'ru-RU' : 'sr-Latn-RS', { maximumFractionDigits: 0 });
const NF1 = new Intl.NumberFormat(RU ? 'ru-RU' : 'sr-Latn-RS', { maximumFractionDigits: 1 });
const T = RU ? {
  title: 'Коммерческие помещения', pick: 'Выберите ламеллу', pickLede: 'Первый этаж квартала: девять объектов, у каждого своя роль. Наведите на объект на плане или в списке.',
  lam: (k) => (k === 'a' ? 'Анекс' : `Ламелла ${k}`), short: (k) => (k === 'a' ? 'A' : `L${k}`), all: 'Все', allLams: 'Все ламеллы',
  size: 'Площадь', merge: 'Можно объединить', view: ['План', 'Список'], sort: 'Сортировка',
  sorts: [['lam', 'По ламеллам'], ['asc', 'Площадь ↑'], ['desc', 'Площадь ↓']],
  count: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'помещение' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'помещения' : 'помещений'}`,
  match: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'подходит' : 'подходят'}`, of: (a, b) => `${a} из ${b}`, reset: 'Сбросить', back: 'Назад', close: 'Закрыть', m2: 'м²', m: 'м',
  none: 'Нет помещений под этот фильтр', noneP: 'Выберите другую площадь или посмотрите все ламеллы.',
  range: (a, b) => `${a}–${b} м²`, total: 'всего', below: 'ещё на −1', objects: 'в 9 объектах',
  open: 'Открыть планировку', in3d: 'Посмотреть в 3D', req: 'Запросить цену', reqLam: 'Запросить планировки и цены', reqAll: 'Запросить цены на помещения',
  inside: 'Что предлагаем внутри', ideas: 'Может быть и', tech: 'Технически', mergeWith: 'Можно объединить с', size2: 'Габариты',
  plan: 'Планировка из проекта (PGD), площади приблизительные и будут подтверждены по запросу.', unit: 'Помещение', scale: 'м',
  kind: 'Запрос по коммерции', done: 'Запрос по коммерческому помещению принят', suggested: 'Предлагаемое назначение',
  prev: 'Предыдущее', next: 'Следующее', key: 'План первого этажа квартала', units: 'Помещения', hint: 'Нажмите на помещение, чтобы увидеть его карточку',
  grey: (n) => `Серым — ${n} ${n === 1 ? 'помещение не подходит' : 'помещений не подходят'} под фильтр`, pan: '← листайте чертёж →',
} : {
  title: 'Poslovni prostori', pick: 'Izaberite lamelu', pickLede: 'Prizemlje kvarta: devet objekata, svaki sa svojom ulogom. Pređite preko objekta na planu ili u listi.',
  lam: (k) => (k === 'a' ? 'Aneks' : `Lamela ${k}`), short: (k) => (k === 'a' ? 'A' : `L${k}`), all: 'Sve', allLams: 'Sve lamele',
  size: 'Površina', merge: 'Mogu se spojiti', view: ['Plan', 'Lista'], sort: 'Sortiranje',
  sorts: [['lam', 'Po lamelama'], ['asc', 'Površina ↑'], ['desc', 'Površina ↓']],
  count: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'lokal' : 'lokala'}`,
  match: (n) => `${n} odgovara`, of: (a, b) => `${a} od ${b}`, reset: 'Poništi', back: 'Nazad', close: 'Zatvori', m2: 'm²', m: 'm',
  none: 'Nema lokala za ovaj filter', noneP: 'Izaberite drugu površinu ili pogledajte sve lamele.',
  range: (a, b) => `${a}–${b} m²`, total: 'ukupno', below: 'još na −1', objects: 'u 9 objekata',
  open: 'Otvori osnovu', in3d: 'Pogledaj u 3D', req: 'Zatražite cenu', reqLam: 'Zatražite osnove i cene', reqAll: 'Zatražite cene lokala',
  inside: 'Šta predlažemo unutra', ideas: 'Može i kao', tech: 'Tehnički', mergeWith: 'Može se spojiti sa', size2: 'Gabarit',
  plan: 'Osnova iz projekta (PGD); površine su približne i biće potvrđene na upit.', unit: 'Lokal', scale: 'm',
  kind: 'Upit za lokal', done: 'Zahtev za poslovni prostor je primljen', suggested: 'Predlog namene',
  prev: 'Prethodni', next: 'Sledeći', key: 'Plan prizemlja kvarta', units: 'Lokali', hint: 'Kliknite na lokal da vidite njegovu karticu',
  grey: (n) => `Sivo — ${n} ${n === 1 ? 'lokal ne odgovara' : 'lokala ne odgovaraju'} filteru`, pan: '← prevucite crtež →',
};
const SIZES = [['s', '≤ 50', 0, 50], ['m', '50–100', 50, 100], ['l', '100–300', 100, 300], ['xl', '300+', 300, 1e9]];
const KEYS = ORDER.map(String);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';

/* ---------- geometry ---------- */
const dOf = (pts) => 'M' + pts.map((p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z';
const bboxOf = (polys) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const segDist = (px, py, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
const polyArea = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]); return Math.abs(a / 2); };
// label anchor: the point deepest inside the unit (an L-shaped shop never gets its label on the neighbour)
function anchorOf(polys) {
  const P = polys.reduce((a, p) => (polyArea(p) > polyArea(a) ? p : a), polys[0]), [x0, y0, x1, y1] = bboxOf([P]);
  let best = [(x0 + x1) / 2, (y0 + y1) / 2, 0];
  for (let pass = 0, sx = (x1 - x0) / 14, sy = (y1 - y0) / 14, cx = best[0], cy = best[1], R = 7; pass < 2; pass++, sx /= 5, sy /= 5, R = 6) {
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const x = cx + i * sx, y = cy + j * sy; if (!inPoly(x, y, P)) continue;
      let d = 1e9; for (let a = 0, b = P.length - 1; a < P.length; b = a++) d = Math.min(d, segDist(x, y, P[b], P[a]));
      if (d > best[2]) best = [x, y, d];
    }
    cx = best[0]; cy = best[1];
  }
  return best;
}

let model = null, root = null, st = null, opener = null, maskN = 0;

async function load() {
  if (model) return model;
  const data = await fetch(new URL('../data/prizemlje.json?v=9', import.meta.url)).then((r) => r.json());
  const lamOf = (code) => (code.match(/^(?:TP|PP)(\d+)\./) || [])[1];
  const outline = {}; for (const k of KEYS) outline[k] = k === 'a' ? data.annex : data.lam[k];
  const items = [], tech = [];
  const RN = { market: ['3', 'MM', 'Megamarket', 'Мегамаркет', FIG.market.m2, FIG.market.m2b], sport: ['a', 'SC', 'Sportski centar', 'Спортцентр', FIG.sport.m2, FIG.sport.m2b], dp1: ['8', 'DP1', 'Jaslice', 'Ясли', data.regions.dp1.m2, 0], dp2: ['8', 'DP2', 'Vrtić', 'Детский сад', data.regions.dp2.m2, 0] };
  for (const [code, [lam, tag, sr, ru, m2, below]] of Object.entries(RN)) items.push({ code, tag, lam, zone: { market: 'market', sport: 'sport', dp1: 'kids', dp2: 'kids' }[code], label: RU ? ru : sr, m2, below, polys: data.regions[code].fit || [data.regions[code].poly], region: true });
  const sortKey = (c) => (c.startsWith('TP') ? 0 : 1000) + +c.split('.')[1];
  for (const u of data.units.map((x) => ({ ...x, code: latin(x.code) })).sort((a, b) => sortKey(a.code) - sortKey(b.code))) {
    const lam = lamOf(u.code); if (!lam) continue;
    if (UNITS[u.code]) items.push({ code: u.code, tag: u.code, lam, zone: UNITS[u.code][0], label: UNITS[u.code][RU ? 2 : 1], m2: u.m2, polys: u.fit || u.polys });
    else tech.push({ code: u.code, lam, polys: u.fit || u.polys });
  }
  for (const it of items) {
    it.d = it.polys.map(dOf).join(''); it.box = bboxOf(it.polys); it.anchor = anchorOf(it.polys);
    const card = (CARDS[it.lam] || []).find((c) => c.units.includes(it.code));
    it.merge = card && !it.region ? card.units.filter((c) => c !== it.code) : [];
  }
  for (const t of tech) { t.d = t.polys.map(dOf).join(''); t.box = bboxOf(t.polys); }
  const byCode = Object.fromEntries(items.map((it) => [it.code, it]));
  const lamBox = {}; for (const k of KEYS) lamBox[k] = bboxOf([outline[k], ...items.filter((i) => i.lam === k).flatMap((i) => i.polys)]);
  model = { data, items, tech, byCode, outline, lamBox, size: data.size };
  return model;
}

/* ---------- drawings ---------- */
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const padBox = ([x0, y0, x1, y1], p, pb = p) => [x0 - p, y0 - p, x1 + p, y1 + pb];
// one SVG drawing of the ground plan, cropped to box; lam = the lamella in focus (others go pale), focus = the unit in focus
// ppm = expected pixels per metre on screen, so text keeps a readable size whatever the lamella's proportions
function plan(box, { lam = null, focus = null, labels = false, mini = false, dims = false, key = false, alt = '', ppm = 0 } = {}) {
  const M = model, [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
  const fs = ppm ? 12.5 / ppm : Math.max(0.55, w * (mini ? 0.03 : 0.0125));
  const lamOff = (k) => key && nFilters() && !lamStat(k).hit;
  let s = `<svg class="pf-plan${mini ? ' is-mini' : ''}${key ? ' is-key' : ''}" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(alt)}">`;
  s += `<g class="pf-slab">${KEYS.map((k) => `<path class="pf-lam${lam && k !== lam ? ' is-ctx' : ''}${lamOff(k) ? ' is-off' : ''}" data-k="${k}" style="--c:${ZONES[LAMS[k].zone].c}" d="${dOf(M.outline[k])}"/>`).join('')}</g>`;
  s += `<g class="pf-tech">${M.tech.filter((t) => hit(t.box, box)).map((t) => `<path d="${t.d}"/>`).join('')}</g>`;
  s += `<g class="pf-units">${M.items.filter((it) => hit(it.box, box)).map((it) => `<path class="pf-u${pass(it) ? '' : ' is-off'}${(lam && it.lam !== lam) || (focus && it.code !== focus) ? ' is-ctx' : ''}${focus === it.code ? ' is-focus' : ''}" data-u="${it.code}"${key ? ` data-k="${it.lam}"` : ''} style="--c:${ZONES[it.zone].c}" d="${it.d}"/>`).join('')}</g>`;
  if (!mini) s += '<use href="#pfS" class="pf-stairs"/>';
  s += '<use href="#pfW" class="pf-walls"/><use href="#pfG" class="pf-glaz"/><use href="#pfE" class="pf-glaz pf-ent"/>';
  // unit borders drawn over the walls, so each unit reads as one clear shape; hover / selection thicken them
  if (!key) s += `<g class="pf-outl">${M.items.filter((it) => hit(it.box, box) && !(lam && it.lam !== lam) && !(focus && it.code !== focus)).map((it) => `<path class="${pass(it) ? '' : 'is-off'}${focus === it.code ? ' is-focus' : ''}" data-u="${it.code}" style="--c:${ZONES[it.zone].c}" d="${it.d}"/>`).join('')}</g>`;
  // the key plan: each building outlined in its colour, so hovering a row can light it up as one shape
  if (key) s += `<g class="pf-kout">${KEYS.map((k) => `<path data-k="${k}" style="--c:${ZONES[LAMS[k].zone].c}" d="${dOf(M.outline[k])}"/>`).join('')}</g>`;
  // a paper veil over everything outside the lamella / unit in focus, so the drawing reads as one building
  if (lam || focus) {
    // one <path> per shape: rings wound either way must add up, never cancel into holes
    const id = 'pfm' + (++maskN), shapes = (focus ? [M.byCode[focus].d] : [dOf(M.outline[lam]), ...M.items.filter((i) => i.lam === lam).map((i) => i.d)]).map((dd) => `<path d="${dd}"/>`).join('');
    // the veil reaches far past the viewBox: a tall lamella in a wide frame shows its neighbours at the sides
    const vx = x0 - 4 * Math.max(w, h), vy = y0 - 4 * Math.max(w, h), vw = 9 * Math.max(w, h);
    s += `<mask id="${id}" maskUnits="userSpaceOnUse" x="${vx}" y="${vy}" width="${vw}" height="${vw}"><rect x="${vx}" y="${vy}" width="${vw}" height="${vw}" fill="#fff"/><g fill="#000" stroke="#000" stroke-width=".6">${shapes}</g></mask><rect class="pf-veil${focus ? ' is-unit' : ''}" x="${vx}" y="${vy}" width="${vw}" height="${vw}" mask="url(#${id})"/>`;
  }
  if (key) s += `<g class="pf-keys">${KEYS.map((k) => { const b = M.lamBox[k], it = M.items.find((i) => i.lam === k && i.region); const [x, y] = it ? it.anchor : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; return `<g class="pf-kl${lamOff(k) ? ' is-off' : ''}" data-k="${k}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" style="--c:${ZONES[LAMS[k].zone].c}"><circle r="3.6"/><text y="1.25">${T.short(k)}</text></g>`; }).join('')}</g>`;
  if (labels) {
    s += `<g class="pf-labels">${M.items.filter((it) => (!lam || it.lam === lam) && (!focus || it.code === focus) && hit(it.box, box)).map((it) => {
      const [x, y, r] = it.anchor, f = Math.min(it.region ? fs * 1.5 : fs, Math.max(0.42, r * 0.62)), two = r > f * 1.3;
      return `<text class="pf-lb${pass(it) ? '' : ' is-off'}" data-u="${it.code}" x="${x.toFixed(2)}" y="${(y + (two ? -f * 0.1 : f * 0.35)).toFixed(2)}" style="font-size:${f.toFixed(2)}px"><tspan class="pf-lb-c">${esc(it.region ? it.label : it.tag)}</tspan>${two ? `<tspan class="pf-lb-a" x="${x.toFixed(2)}" dy="${(f * 1.1).toFixed(2)}">${NF.format(it.m2)} ${T.m2}</tspan>` : ''}</text>`;
    }).join('')}</g>`;
  }
  if (dims && focus) {
    const [ux0, uy0, ux1, uy1] = M.byCode[focus].box, g = ppm ? 16 / ppm : Math.max(0.9, w * 0.035), t = ppm ? 11.5 / ppm : Math.max(0.5, w * 0.022);
    s += `<g class="pf-dims" style="font-size:${t.toFixed(2)}px">
      <path d="M${ux0} ${uy1 + g}H${ux1}M${ux0} ${uy1 + g * 0.55}V${uy1 + g * 1.45}M${ux1} ${uy1 + g * 0.55}V${uy1 + g * 1.45}"/><text x="${(ux0 + ux1) / 2}" y="${uy1 + g + t * 1.25}">≈ ${NF1.format(ux1 - ux0)} ${T.m}</text>
      <path d="M${ux0 - g} ${uy0}V${uy1}M${ux0 - g * 1.45} ${uy0}H${ux0 - g * 0.55}M${ux0 - g * 1.45} ${uy1}H${ux0 - g * 0.55}"/><text transform="translate(${ux0 - g - t * 0.5} ${(uy0 + uy1) / 2}) rotate(-90)">≈ ${NF1.format(uy1 - uy0)} ${T.m}</text></g>`;
  }
  if (!mini && !dims && !key) { // scale bar (a dimensioned unit already carries its own scale)
    const sb = w > 70 ? 10 : 5, bx = x0 + w * 0.03, by = y1 - h * 0.04, th = Math.max(0.18, w * 0.004);
    s += `<g class="pf-scale" style="font-size:${(fs * 0.8).toFixed(2)}px"><rect x="${bx}" y="${by - th}" width="${sb / 2}" height="${th}"/><rect class="is-w" x="${bx + sb / 2}" y="${by - th}" width="${sb / 2}" height="${th}"/><text x="${bx}" y="${by - th * 2.6}">0</text><text x="${bx + sb}" y="${by - th * 2.6}">${sb} ${T.scale}</text></g>`;
  }
  return s + '</svg>';
}

/* ---------- filtering ---------- */
const DEF = () => ({ lam: null, size: null, merge: false, view: 'plan', sort: 'lam', unit: null });
function pass(it, ignoreLam = true) {
  if (!st) return true;
  const sz = st.size && SIZES.find(([k]) => k === st.size);
  return (ignoreLam || !st.lam || it.lam === st.lam)
    && (!sz || (it.m2 >= sz[2] && it.m2 < sz[3]))
    && (!st.merge || it.merge.length > 0);
}
const nFilters = () => (st.size ? 1 : 0) + (st.merge ? 1 : 0);
const lamItems = (k) => model.items.filter((i) => i.lam === k);
const lamStat = (k) => { const its = lamItems(k), m = its.map((i) => i.m2); return { n: its.length, sum: m.reduce((a, b) => a + b, 0), min: Math.min(...m), max: Math.max(...m), hit: its.filter((i) => pass(i)).length }; };
const listItems = () => {
  const l = model.items.filter((i) => pass(i, false));
  if (st.sort === 'asc') l.sort((a, b) => a.m2 - b.m2); else if (st.sort === 'desc') l.sort((a, b) => b.m2 - a.m2);
  else l.sort((a, b) => KEYS.indexOf(a.lam) - KEYS.indexOf(b.lam));
  return l;
};
const filterWords = () => [...(st.size ? [`${SIZES.find(([k]) => k === st.size)[1]} ${T.m2}`] : []), ...(st.merge ? [T.merge] : [])];

/* ---------- the overlay ---------- */
function build() {
  const M = model;
  root = document.createElement('div'); root.className = 'pf'; root.hidden = true;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T.title);
  root.innerHTML = `<svg class="pf-defs" width="0" height="0" aria-hidden="true"><defs><path id="pfW" fill-rule="evenodd" d="${M.data.walls}"/><path id="pfG" d="${M.data.glaz}"/><path id="pfS" d="${M.data.stairs}"/><path id="pfE" d="${(M.data.ent || []).map(([a, b, c, e]) => `M${a} ${b}L${c} ${e}`).join('')}"/><pattern id="pfH" patternUnits="userSpaceOnUse" width=".7" height=".7" patternTransform="rotate(45)"><rect width=".7" height=".7" fill="#f8f5f0"/><path d="M0 0V.7" stroke="#ddd5c8" stroke-width=".09"/></pattern></defs></svg>
    <header class="pf-top">
      <button type="button" class="pf-back"><span aria-hidden="true">←</span><span>${T.back}</span></button>
      <nav class="pf-crumbs" aria-label="breadcrumbs"></nav>
      <div class="pf-seg pf-lams" role="group" aria-label="${T.allLams}">${KEYS.map((k) => `<button type="button" data-lam="${k}" style="--c:${ZONES[LAMS[k].zone].c}"><i></i>${T.short(k)}</button>`).join('')}</div>
      <div class="pf-tools">
        <div class="pf-seg pf-sizes" role="group" aria-label="${T.size}"><button type="button" data-size="">${T.all}</button>${SIZES.map(([k, l]) => `<button type="button" data-size="${k}">${l}</button>`).join('')}</div>
        <button type="button" class="pf-tog" data-merge aria-pressed="false">${T.merge}</button>
        <div class="pf-seg pf-views" role="group"><button type="button" data-view="plan">${T.view[0]}</button><button type="button" data-view="list">${T.view[1]}</button></div>
      </div>
      <button type="button" class="pf-close" aria-label="${T.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <main class="pf-main" data-lenis-prevent tabindex="-1"></main>
    <div class="pf-drawer" hidden><div class="pf-scrim"></div><aside class="pf-card" role="dialog" aria-modal="true" data-lenis-prevent tabindex="-1"></aside></div>`;
  document.body.appendChild(root);
  const main = root.querySelector('.pf-main');

  /* events */
  root.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('.pf-close')) return close();
    if (t.closest('.pf-back')) return back();
    const cr = t.closest('[data-cr]'); if (cr) { if (cr.dataset.cr === 'home') { st.lam = null; st.unit = null; closeCard(); render(true); } else { closeCard(); } return; }
    const lb = t.closest('[data-lam]'); if (lb) { setLam(lb.dataset.lam || null); return; }
    const vb = t.closest('[data-view]'); if (vb) { st.view = vb.dataset.view; render(true); return; }
    const sb = t.closest('[data-size]'); if (sb) { st.size = sb.dataset.size && st.size !== sb.dataset.size ? sb.dataset.size : null; render(); return; }
    if (t.closest('[data-merge]')) { st.merge = !st.merge; render(); return; }
    if (t.closest('.pf-reset')) { st.size = null; st.merge = false; render(); return; }
    const uc = t.closest('.pf-ucard'); if (uc) { openCard(uc.dataset.u); return; }
    // the key plan and the lamella rows route by building, whatever shape inside them was hit
    const kk = t.closest('[data-k]'); if (kk && !t.closest('.pf-card')) { setLam(kk.dataset.k); return; }
    if (t.closest('.pf-card-plan')) return;
    if (t.closest('.pf-scrim') || t.closest('.pf-card-x')) return closeCard();
    const nav = t.closest('[data-nav]'); if (nav) { const l = navList(), i = l.findIndex((x) => x.code === st.unit); openCard(l[(i + +nav.dataset.nav + l.length) % l.length].code); return; }
    if (t.closest('[data-req]')) return request(t.closest('[data-req]').dataset.req || null);
    if (t.closest('[data-3d]')) { const c = t.closest('[data-3d]').dataset['3d']; const it = model.byCode[c]; const k = it ? it.lam : st.lam; close(true); setTimeout(() => window.__pzOpen && window.__pzOpen(k, it ? c : null), 60); return; }
    const u = t.closest('[data-u]'); if (u && !u.classList.contains('is-ctx')) { openCard(u.dataset.u); return; }
    if (u && u.classList.contains('is-ctx')) { const it = model.byCode[u.dataset.u]; if (it) setLam(it.lam); }
  });
  // hover: a unit in the drawing and its row light up together; on the key plan, a building and its row
  const hl = (code) => main.querySelectorAll('[data-u]').forEach((el) => el.classList.toggle('is-hi', el.dataset.u === code));
  const hlK = (k) => { main.querySelectorAll('[data-k]').forEach((el) => el.classList.toggle('is-hi', el.dataset.k === k)); main.classList.toggle('has-hi', !!k); };
  const over = (e) => {
    if (st.lam) { const u = e.target.closest('[data-u]'); hl(u && !u.classList.contains('is-ctx') ? u.dataset.u : null); return; }
    const k = e.target.closest('[data-k]'); hlK(k ? k.dataset.k : null);
  };
  main.addEventListener('pointerover', over);
  main.addEventListener('pointerleave', () => { hl(null); hlK(null); });
  main.addEventListener('focusin', over);
  root.addEventListener('change', (e) => { if (e.target.closest('.pf-sort')) { st.sort = e.target.value; render(); } });
  // on window: a click on the drawing leaves focus on <body>, and Esc must still step back
  window.addEventListener('keydown', (e) => {
    if (!root.classList.contains('is-open')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-u]')) { e.preventDefault(); openCard(e.target.dataset.u); }
    if (!root.querySelector('.pf-drawer').hidden && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) root.querySelector(`[data-nav="${e.key === 'ArrowRight' ? 1 : -1}"]`)?.click();
  }, true);
}

function setLam(k) { st.lam = k; st.unit = null; closeCard(); render(true); }
function back() {
  if (!root.querySelector('.pf-drawer').hidden) return closeCard();
  if (st.lam) return setLam(null);
  close();
}

/* ---------- rendering ---------- */
function render(swap) {
  const M = model, main = root.querySelector('.pf-main');
  root.querySelectorAll('[data-lam]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lam === st.lam)));
  root.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === st.view)));
  root.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.size || null) === st.size)));
  root.querySelector('[data-merge]').setAttribute('aria-pressed', String(st.merge));
  root.querySelector('.pf-lams').hidden = !st.lam;
  root.querySelector('.pf-views').hidden = !!st.lam;
  root.classList.toggle('is-lam', !!st.lam); root.classList.toggle('is-list', !st.lam && st.view === 'list');
  crumbs();
  const sy = main.scrollTop;
  main.innerHTML = st.lam ? viewLam(st.lam) : st.view === 'list' ? viewList() : viewAll();
  if (swap) { main.scrollTop = 0; main.querySelector('.pf-view')?.classList.add('is-in'); } else main.scrollTop = sy;
}
function crumbs() {
  const c = root.querySelector('.pf-crumbs'), it = st.unit && model.byCode[st.unit];
  c.innerHTML = `<button type="button" data-cr="home"${st.lam ? '' : ' aria-current="page"'}>${T.title}</button>${st.lam ? `<i>/</i><button type="button" data-cr="lam"${it ? '' : ' aria-current="page"'} style="--c:${ZONES[LAMS[st.lam].zone].c}">${T.lam(st.lam)}</button>` : ''}${it ? `<i>/</i><span aria-current="page">${esc(it.region ? it.label : it.tag)}</span>` : ''}`;
}
const statLine = (k) => { const s = lamStat(k), it = lamItems(k).find((i) => i.region); return it && s.n === 1 ? `≈ ${NF.format(s.sum)} ${T.m2}${it.below ? ` + ${NF.format(it.below)} ${T.m2} ${T.below}` : ''}` : `${T.count(s.n)}, ${T.range(NF.format(Math.floor(s.min)), NF.format(Math.ceil(s.max)))}`; };
// the column's foot: how many units fit, and the way out of a filter
function foot(btn) {
  const all = model.items.length, n = model.items.filter((i) => pass(i, false)).length, f = nFilters();
  return `<footer class="pf-foot"><p class="pf-count">${f ? `<b>${T.of(n, all)}</b> ${T.match(n).replace(/^\d+ /, '')}${st.lam ? '' : ` (${filterWords().map(esc).join(', ')})`} <button type="button" class="pf-reset">${T.reset}</button>` : `<b>${T.count(all)}</b> ${T.objects}`}</p>${btn}</footer>`;
}

/* home: the whole ground floor, and the nine lamellas beside it */
function viewAll() {
  const M = model, [W, H] = M.size, f = nFilters();
  const rows = KEYS.map((k) => {
    const s = lamStat(k), z = ZONES[LAMS[k].zone], off = f && !s.hit;
    return `<li><button type="button" class="pf-lrow${off ? ' is-off' : ''}" data-k="${k}" style="--c:${z.c}"><b>${T.short(k)}</b><span class="pf-lrow-z">${esc(z[L])}</span><span class="pf-lrow-n">${f ? (s.hit ? T.match(s.hit) : T.match(0)) : statLine(k)}</span>${ARROW}</button></li>`;
  }).join('');
  return `<div class="pf-view pf-home">
    <section class="pf-stage">${plan([-4, -4, W + 4, H + 4], { key: true, alt: T.key })}</section>
    <aside class="pf-col">
      <h2 class="pf-h">${T.pick}</h2><p class="pf-lede">${T.pickLede}</p>
      <ol class="pf-lrows">${rows}</ol>
      ${foot(`<button type="button" class="pf-btn is-ghost" data-req="">${T.reqAll}</button>`)}
    </aside></div>`;
}

/* list: every unit that fits, as cards */
function viewList() {
  const l = listItems();
  const body = l.length ? `<ul class="pf-ucards">${l.map((it, i) => `<li style="--c:${ZONES[it.zone].c};--i:${Math.min(i, 20)}"><button type="button" class="pf-ucard" data-u="${it.code}">
    <span class="pf-ucard-plan">${plan(padBox(it.box, Math.max(3, (it.box[2] - it.box[0]) * 0.35)), { focus: it.code, mini: true, alt: it.label })}</span>
    <span class="pf-ucard-b"><span class="pf-ucard-t"><b>${esc(it.tag)}</b><em>${T.lam(it.lam)}</em></span><span class="pf-ucard-l">${esc(it.label)}</span>
    <span class="pf-ucard-z"><i></i>${esc(ZONES[it.zone][L])}</span><span class="pf-ucard-a"><b>≈ ${NF.format(it.m2)}</b> ${T.m2}</span></span></button></li>`).join('')}</ul>`
    : `<div class="pf-empty"><p class="pf-empty-h">${T.none}</p><p>${T.noneP}</p><button type="button" class="pf-reset pf-btn">${T.reset}</button></div>`;
  return `<div class="pf-view pf-home is-list">
    <section class="pf-stage pf-list"><div class="pf-list-h"><p class="pf-count"><b>${T.count(l.length)}</b></p><label class="pf-sort"><span>${T.sort}</span><select>${T.sorts.map(([v, lab]) => `<option value="${v}"${v === st.sort ? ' selected' : ''}>${lab}</option>`).join('')}</select></label></div>${body}</section>
    <aside class="pf-col">
      <h2 class="pf-h">${T.pick}</h2><p class="pf-lede">${T.pickLede}</p>
      <ol class="pf-lrows">${KEYS.map((k) => { const s = lamStat(k), z = ZONES[LAMS[k].zone]; return `<li><button type="button" class="pf-lrow${nFilters() && !s.hit ? ' is-off' : ''}" data-k="${k}" style="--c:${z.c}"><b>${T.short(k)}</b><span class="pf-lrow-z">${esc(z[L])}</span><span class="pf-lrow-n">${nFilters() ? T.match(s.hit) : statLine(k)}</span>${ARROW}</button></li>`; }).join('')}</ol>
      ${foot(`<button type="button" class="pf-btn is-ghost" data-req="">${T.reqAll}</button>`)}
    </aside></div>`;
}

// with filters on, the grey units on the drawing need a word of explanation (and a way out)
function fLegend(its) {
  if (!nFilters()) return '';
  const off = its.filter((it) => !pass(it)).length; if (!off) return '';
  return `<p class="pf-legend"><i aria-hidden="true"></i>${T.grey(off)}: <b>${filterWords().map(esc).join(', ')}</b> <button type="button" class="pf-reset">${T.reset}</button></p>`;
}

/* one lamella: its drawing fills the stage, the units are listed beside it */
function viewLam(k) {
  const M = model, z = ZONES[LAMS[k].zone], its = lamItems(k);
  const rows = its.slice().sort((a, b) => (pass(b) - pass(a)) || 0);
  // the drawing's on-screen scale (mirrors the .pf-stage size in the stylesheet)
  const lb = padBox(M.lamBox[k], 2.5, 5), vw = innerWidth, wide = vw > 960;
  const dw = wide ? vw - 400 - 56 : vw - 32, dh = wide ? Math.max(420, innerHeight - 64 - 150) : vw > 760 ? innerHeight * 0.6 : Math.max(300, vw * 0.72);
  let ppm = Math.min(dw / (lb[2] - lb[0]), dh / (lb[3] - lb[1]));
  // on a phone a long lamella would shrink to a strip with labels on top of each other: keep a readable scale
  // (at least 11 px per metre) and let the drawing scroll sideways instead
  const PAN = vw <= 760 && ppm < 11; if (PAN) ppm = 11;
  let sheet = plan(lb, { lam: k, labels: true, ppm, alt: `${T.lam(k)} — ${T.plan}` });
  if (PAN) sheet = sheet.replace('<svg class="pf-plan', `<svg style="width:${Math.round((lb[2] - lb[0]) * ppm)}px;height:${Math.round((lb[3] - lb[1]) * ppm)}px" class="pf-plan`);
  return `<div class="pf-view pf-lv" style="--c:${z.c}">
    <section class="pf-stage">
      <div class="pf-draw${PAN ? ' is-pan' : ''}"${PAN ? ' data-lenis-prevent' : ''}>${sheet}</div>${PAN ? `<p class="pf-pan-hint">${T.pan}</p>` : ''}
      ${fLegend(its)}
      <p class="pf-note"><span>${T.hint}.</span> ${T.plan}</p>
    </section>
    <aside class="pf-col">
      <p class="pf-zone"><i></i>${esc(z[L])}</p>
      <h2 class="pf-h">${T.lam(k)}</h2><p class="pf-lede">${esc(LAMS[k][L].street)}. ${esc(LAMS[k][L].pitch)}</p>
      <p class="pf-stat">${statLine(k)}</p>
      <ol class="pf-rows">${rows.map((it) => `<li tabindex="0" data-u="${it.code}" class="${pass(it) ? '' : 'is-off'}" style="--c:${ZONES[it.zone].c}"><b>${it.region ? '' : esc(it.tag)}</b><span>${esc(it.label)}</span><em>≈ ${NF.format(it.m2)} ${T.m2}</em></li>`).join('')}</ol>
      ${foot(`<div class="pf-cta"><button type="button" class="pf-btn" data-req="">${T.reqLam}</button><button type="button" class="pf-btn is-ghost" data-3d="">${T.in3d}</button></div>`)}
    </aside></div>`;
}

/* ---------- unit card ---------- */
const navList = () => (st.lam ? lamItems(st.lam) : listItems());
function openCard(code) {
  const it = model.byCode[code]; if (!it) return;
  st.unit = code; crumbs();
  const dr = root.querySelector('.pf-drawer'), card = root.querySelector('.pf-card'), dt = DETAIL[code] && DETAIL[code][L];
  const l = navList(), i = l.findIndex((x) => x.code === code), z = ZONES[it.zone];
  const [bx0, by0, bx1, by1] = it.box, pad = Math.max(3.5, Math.max(bx1 - bx0, by1 - by0) * 0.3);
  card.style.setProperty('--c', z.c);
  card.innerHTML = `<div class="pf-card-top"><span class="pf-card-tag"><i></i>${esc(z[L])}</span>
      ${i >= 0 && l.length > 1 ? `<span class="pf-card-nav"><button type="button" data-nav="-1" aria-label="${T.prev}">←</button><em>${i + 1} / ${l.length}</em><button type="button" data-nav="1" aria-label="${T.next}">→</button></span>` : ''}
      <button type="button" class="pf-card-x" aria-label="${T.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <p class="pf-card-code">${it.region ? T.lam(it.lam) : `${esc(it.tag)}, ${T.lam(it.lam)}`}</p>
    <h3 class="pf-card-h">${esc(it.label)}</h3>
    <dl class="pf-card-facts"><div><dt>${T.size}</dt><dd><b>≈ ${NF.format(it.m2)}</b> ${T.m2}${it.below ? `<small>+ ${NF.format(it.below)} ${T.m2} ${T.below}</small>` : ''}</dd></div>
      <div><dt>${T.size2}</dt><dd>≈ ${NF1.format(bx1 - bx0)} × ${NF1.format(by1 - by0)} ${T.m}</dd></div></dl>
    <div class="pf-card-plan">${plan([bx0 - pad, by0 - pad, bx1 + pad, by1 + pad], { focus: code, labels: false, dims: true, alt: it.label, ppm: Math.min((Math.min(540, innerWidth) - 72) / (bx1 - bx0 + 2 * pad), (innerWidth > 760 ? 276 : 216) / (by1 - by0 + 2 * pad)) })}</div>
    ${dt ? `<p class="pf-card-lead">${esc(dt[0])}</p>` : ''}
    ${dt && dt[1] ? `<h5>${T.inside}</h5><ul class="pf-card-in">${dt[1].map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    ${dt && dt[2] ? `<h5>${T.ideas}</h5><p class="pf-card-alt">${dt[2].map((s) => `<span>${esc(s)}</span>`).join('')}</p>` : ''}
    ${dt && dt[3] ? `<h5>${T.tech}</h5><p class="pf-card-tech">${esc(dt[3])}</p>` : ''}
    ${it.merge.length ? `<p class="pf-card-merge">${T.mergeWith}: ${it.merge.map((c) => `<button type="button" data-u="${c}">${c}</button>`).join(', ')}</p>` : ''}
    <div class="pf-card-foot"><button type="button" class="pf-btn" data-req="${code}">${T.req}</button><button type="button" class="pf-btn is-ghost" data-3d="${code}">${T.in3d}</button></div>
    <p class="pf-note">${T.plan}</p>`;
  if (dr.hidden) { dr.hidden = false; requestAnimationFrame(() => dr.classList.add('is-open')); }
  root.querySelectorAll('.pf-main [data-u]').forEach((el) => el.classList.toggle('is-sel', el.dataset.u === code));
  card.scrollTop = 0; card.focus({ preventScroll: true });
}
function closeCard() {
  const dr = root.querySelector('.pf-drawer'); if (dr.hidden) return;
  st.unit = null; crumbs(); dr.classList.remove('is-open');
  root.querySelectorAll('.pf-main .is-sel').forEach((el) => el.classList.remove('is-sel'));
  setTimeout(() => { if (!dr.classList.contains('is-open')) dr.hidden = true; }, RM ? 0 : 320);
  root.querySelector('.pf-main').focus({ preventScroll: true });
}

function request(code) {
  const it = code && model.byCode[code], k = it ? it.lam : st.lam, z = ZONES[LAMS[k || '1'].zone][L];
  const id = it ? `${T.lam(k)} · ${it.region ? '' : it.tag + ' · '}${it.label}` : k ? `${T.lam(k)} · ${z}` : T.title;
  close(true);
  setTimeout(() => window.__bdpRequest && window.__bdpRequest({ id, lamela: k ? (k === 'a' ? 'A' : k) : '', sprat: 'P', povrsina_label: it ? `≈ ${NF.format(it.m2)} ${T.m2}` : '', kind: T.kind, label: k ? `${T.suggested}: ${z}` : '', done: T.done }), 60);
}

/* ---------- open / close ---------- */
export async function open(opts = {}) {
  await load();
  if (!root) build();
  st = DEF(); if (opts.lam) st.lam = String(opts.lam);
  opener = document.activeElement;
  window.__lenis && window.__lenis.stop(); document.documentElement.classList.add('pf-lock');
  root.hidden = false; render(true);
  requestAnimationFrame(() => root.classList.add('is-open'));
  if (opts.unit) openCard(opts.unit);
  root.querySelector('.pf-main').focus({ preventScroll: true });
}
// handOff: another view takes over (the request form, the 3D block) — do not send the focus back to the menu
export function close(handOff) {
  if (!root || root.hidden) return;
  root.classList.remove('is-open'); closeCard();
  document.documentElement.classList.remove('pf-lock');
  window.__lenis && window.__lenis.start();
  setTimeout(() => { if (!root.classList.contains('is-open')) root.hidden = true; }, RM ? 0 : 360);
  if (!handOff) opener && opener.focus && opener.focus({ preventScroll: true });
}
window.__pfOpen = open;
