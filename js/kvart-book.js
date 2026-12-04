/* Blue Danube Promenade — apartment picker inside the «Kvart» scene.
   Lamela → facade (hover / pick a floor) → clean floor plan (pick an apartment) → apartment card → request form.
   Loaded on demand from kvart.js; works on the live 3D scene (free view). Data: data/l5-floor5.json. */

// lamella 5 frame (same as the project model): V out of the south-east facade, U along the lamella (towards L6)
import { cardHTML, bindCard, requestApt } from './apt-card.js?v=c6';
import { floorSvg, unitPath, planTurn, rotQ, NORTH, SIDES, compassSVG } from './floor-svg.js?v=s1';

const VX = 0.86948219, VZ = 0.49396429;
// lamella footprints in that frame (lamella 6 runs along V, towards L7)
const BOX = { 5: { v0: 82.0, v1: 104.2, u0: 2.0, u1: 45.4 }, 6: { v0: 19.4, v1: 81.9, u0: 24.0, u1: 45.4 } };
// floor slab levels (PGD: P ±0.00, I +3.40, II +6.40, then 2.90 m), scene y = level + 0.35
const LEVEL = (f) => 0.35 + (f === 0 ? 0 : f === 1 ? 3.4 : 6.4 + (f - 2) * 2.9);
const COUNTS = { 5: { 1: 13, 2: 13, 3: 13, 4: 13, 5: 13, 6: 13, 7: 11, 8: 11, 9: 11, 10: 9 }, 6: { 1: 19, 2: 19, 3: 19, 4: 19, 5: 19, 6: 19, 7: 18, 8: 18, 9: 18, 10: 15 } };
const FLOOR_IDS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
const LIVE = Object.fromEntries([5, 6].map((l) => [l, Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((f) => [f, `data/l${l}-floor${f}.json?v=d5`]))])); // lamella → floor → data

export function createBooking(ctx) {
  const { THREE, scene, camera, controls, canvas, stage, root, SR } = ctx;
  const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const T = SR ? {
    lam: 'Lamela', floor: (f) => (f === 0 ? 'Prizemlje' : f === 10 ? 'Povučeni sprat' : `${f}. sprat`), fl: 'sprat',
    pickFloor: 'Izaberite sprat', pickApt: 'Izaberite stan', stanova: (n) => `${n} ${n === 1 ? 'stan' : 'stanova'}`, free: (n) => `${n} slobodno`,
    from: 'od', soon: 'Osnove uskoro', shops: 'Poslovni prostori', back: 'Fasada', exit: 'Izađi',
    hint: TOUCH ? '<b>Dodirnite sprat</b> na fasadi ili u listi' : '<b>Pređite mišem</b> preko fasade <i></i> <b>klik</b> na sprat',
    hintPlan: TOUCH ? '<b>Dodirnite stan</b> za detalje' : '<b>Klik na stan</b> za osnovu i detalje',
    status: { free: 'Slobodan', res: 'Rezervisan', sold: 'Prodat' }, all: 'Svi',
    kind: (r) => (r === 1 ? 'Garsonjera' : r === 2 ? 'Dvosoban' : r === 3 ? 'Trosoban' : 'Četvorosoban'), kinds: ['Garsonjera', 'Dvosoban', 'Trosoban'],
    ori: 'Orijentacija', area: 'Ukupna površina', spec: 'Specifikacija prostorija', total: 'Ukupno',
    req: 'Zatražite ponudu', dl: 'Preuzmite osnovu', l6: 'Lamela 6 — osnove uskoro', count: (n) => `${n} stanova na spratu`,
  } : {
    lam: 'Ламелла', floor: (f) => (f === 0 ? 'Приземный этаж (P)' : f === 10 ? 'Отступающий этаж' : `${f}-й этаж`), fl: 'этаж',
    pickFloor: 'Выберите этаж', pickApt: 'Выберите квартиру', stanova: (n) => `${n} ${n % 10 === 1 && n !== 11 ? 'квартира' : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? 'квартиры' : 'квартир'}`, free: (n) => `свободно: ${n}`,
    from: 'от', soon: 'Планировки скоро', shops: 'Коммерческие помещения', back: 'Фасад', exit: 'Выйти',
    hint: TOUCH ? '<b>Коснитесь этажа</b> на фасаде или в списке' : '<b>Наведите</b> на фасад <i></i> <b>клик</b> по этажу',
    hintPlan: TOUCH ? '<b>Коснитесь квартиры</b>, чтобы открыть' : '<b>Клик по квартире</b> — планировка и детали',
    status: { free: 'Свободна', res: 'Забронирована', sold: 'Продана' }, all: 'Все',
    kind: (r) => (r === 1 ? 'Студия' : r === 2 ? 'Двухкомнатная' : r === 3 ? 'Трёхкомнатная' : 'Четырёхкомнатная'), kinds: ['Студия', '2-комнатные', '3-комнатные'],
    ori: 'Ориентация', area: 'Общая площадь', spec: 'Экспликация помещений', total: 'Итого',
    req: 'Запросить предложение', dl: 'Скачать планировку', l6: 'Ламелла 6 — планировки скоро', count: (n) => `${n} квартир на этаже`,
  };
  const KIND_SHORT = SR ? ['Garsonjera', 'Dvosoban', 'Trosoban +'] : ['Студия', '2-комнатная', '3+ комнаты'];

  /* ---------- 3D: one slab per floor around lamella 5 ---------- */
  const V = new THREE.Vector3(VX, 0, VZ), U = new THREE.Vector3(-VZ, 0, VX);
  const P = (u, v) => new THREE.Vector3().addScaledVector(V, v).addScaledVector(U, u);
  const bands = new THREE.Group(); bands.visible = false; scene.add(bands);
  // the band sits just in front of balconies and loggias (G m out), so the facade can't swallow it
  const G = 1.7;
  const bandMat = (o) => new THREE.MeshBasicMaterial({ color: 0x3f7fe0, transparent: true, opacity: o, depthWrite: false, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const SLABS = {}, CENS = {};
  for (const l of [5, 6]) {
    const B = BOX[l], ring = [P(B.u0 - 0.3, B.v0 - G), P(B.u1 + 0.3, B.v0 - G), P(B.u1 + 0.3, B.v1 + G), P(B.u0 - 0.3, B.v1 + G)];
    const shape = new THREE.Shape(ring.map((p) => new THREE.Vector2(p.x, -p.z)));
    SLABS[l] = FLOOR_IDS.map((f) => {
      const F = { f, n: COUNTS[l][f] || 0 };
      const y0 = LEVEL(f) + 0.06, y1 = (f === 10 ? LEVEL(10) + 2.9 : LEVEL(f + 1)) - 0.06;
      const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
      const me = new THREE.Mesh(g, bandMat(0)); me.renderOrder = 6; me.userData.F = F; me.userData.o = 0; me.userData.t = 0;
      const ed = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xe6f0ff, transparent: true, opacity: 0, depthWrite: false }));
      ed.renderOrder = 7; me.add(ed); me.userData.edge = ed;
      bands.add(me); return me;
    });
    CENS[l] = P((B.u0 + B.u1) / 2, (B.v0 + B.v1) / 2).setY(16);
  }
  const allSlabs = [...SLABS[5], ...SLABS[6]];
  const FLOORS = () => SLABS[lam].map((s) => s.userData.F);

  /* ---------- UI ---------- */
  const ui = document.createElement('div'); ui.className = 'kv-book'; ui.hidden = true;
  ui.innerHTML = `
    <div class="kvb-card">
      <div class="kvb-lams" role="group"><button type="button" data-l="5" aria-pressed="true">${T.lam} 5</button><button type="button" data-l="6" aria-pressed="false">${T.lam} 6</button></div>
      <p class="kvb-title">${T.pickFloor}</p>
      <ol class="kvb-floors"></ol>
    </div>
    <p class="kvb-tip" hidden></p>
    <div class="kvb-bar"><p class="kv-freehint kvb-hint">${T.hint}</p>
      <div class="kv-freebtns"><button type="button" class="kvb-exit"><span aria-hidden="true">✕</span> ${T.exit}</button></div></div>
    <section class="kvb-plan" hidden aria-modal="true" role="dialog">
      <header class="kvb-plan-head">
        <button type="button" class="kvb-back" aria-label="${T.back}">←<span> ${T.back}</span></button>
        <div class="kvb-plan-t"><p class="kvb-eyebrow"><span class="kvb-lm"></span> · <span class="kvb-fl"></span></p><h3>${T.pickApt}</h3></div>
        <div class="kvb-fsw" role="group"><button type="button" data-d="1" aria-label="+1">▲</button><span class="kvb-fl-n"></span><button type="button" data-d="-1" aria-label="−1">▼</button></div>
        <div class="kvb-filters" role="group"></div>
        <ul class="kvb-legend"><li class="is-free">${T.status.free}</li><li class="is-res">${T.status.res}</li><li class="is-sold">${T.status.sold}</li></ul>
        <button type="button" class="kvb-x" aria-label="${T.exit}">✕</button>
      </header>
      <div class="kvb-stage"><svg class="kvb-svg" role="img"></svg><div class="kvb-north" role="img" aria-label="${SIDES[SR ? 'sr' : 'ru'].north}">${compassSVG}<b>${SIDES[SR ? 'sr' : 'ru'].n}</b></div><p class="kvb-tip2" hidden></p><p class="kvb-soon" hidden>${T.soon}</p></div>
      <p class="kvb-planhint">${T.hintPlan}</p>
      <aside class="kvb-apt" hidden aria-live="polite"></aside>
    </section>`;
  stage.appendChild(ui);
  const $ = (s) => ui.querySelector(s);
  const floorsEl = $('.kvb-floors'), tip = $('.kvb-tip'), planEl = $('.kvb-plan'), svg = $('.kvb-svg'), aptEl = $('.kvb-apt'), tip2 = $('.kvb-tip2');

  const cache = {};
  const load = async (l, f) => { const u = LIVE[l]?.[f]; if (!u) return null; if (!cache[u]) cache[u] = fetch(u).then((r) => r.json()); return cache[u]; };
  const parseA = (s) => parseFloat(String(s).replace(',', '.'));
  const STATS = { 5: {}, 6: {} }; // lamella → floor → { n, free, min }
  const parseArea = (s) => parseFloat(String(s).replace(',', '.'));
  async function loadStats() {
    await Promise.all([5, 6].flatMap((l) => Object.keys(LIVE[l]).map(async (f) => {
      const d = await load(l, +f); if (!d) return;
      const free = d.apts.filter((a) => a.status === 'free');
      const min = Math.min(...d.apts.map((a) => parseArea(a.area)));
      STATS[l][f] = { n: d.apts.length, free: free.length, min: String(min.toFixed(2)).replace('.', ',') };
    })));
    if (mode === 'facade') renderFloors();
  }
  let lam = 5, hoverF = null, mode = 'off', curFloor = null, curData = null, curApt = null, filter = 0, saved = null;

  function renderFloors() {
    floorsEl.innerHTML = FLOORS().map((F) => {
      const live = LIVE[lam][F.f];
      const st = STATS[lam][F.f];
      const sub = F.f === 0 ? T.shops : live ? `${T.stanova(st ? st.n : F.n)} · ${st ? `${T.from} ${st.min} m²` : ''}` : `${T.stanova(F.n)} · ${T.soon}`;
      return `<li><button type="button" data-f="${F.f}" class="${live ? 'is-live' : ''}" ${F.f === 0 ? 'disabled' : ''}><b>${F.f === 0 ? 'P' : F.f === 10 ? 'Ps' : F.f}</b><span>${T.floor(F.f)}<small>${sub}</small></span></button></li>`;
    }).join('');
    floorsEl.querySelectorAll('button').forEach((b) => {
      b.addEventListener('mouseenter', () => setHover(+b.dataset.f));
      b.addEventListener('mouseleave', () => setHover(null));
      b.addEventListener('focus', () => setHover(+b.dataset.f));
      b.addEventListener('click', () => openFloor(+b.dataset.f));
    });
  }
  function setHover(f) {
    hoverF = f;
    allSlabs.forEach((s) => { s.userData.t = 0; }); SLABS[lam].forEach((s) => { const on = s.userData.F.f === f; s.userData.t = on ? 1 : 0; });
    floorsEl.querySelectorAll('button').forEach((b) => b.classList.toggle('is-hover', +b.dataset.f === f));
    ctx.markDirty();
  }
  ui.querySelectorAll('.kvb-lams button').forEach((b) => b.addEventListener('click', () => {
    lam = +b.dataset.l; ui.querySelectorAll('.kvb-lams button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderFloors(); setHover(null); flyFacade();
  }));

  /* ---------- facade view ---------- */
  function flyFacade(instant) {
    const port = stage.clientWidth / stage.clientHeight < 0.9;
    let t, p;
    const C = CENS[lam];
    if (lam === 5) {
      // portrait: the floor list covers the lower part, so the building sits higher in the frame
      t = C.clone().add(new THREE.Vector3(0, port ? -15 : 0, 0));
      p = C.clone().addScaledVector(V, port ? 118 : 92).add(new THREE.Vector3(0, port ? 2 : 6, 0)).addScaledVector(U, port ? 0 : 8);
    } else {
      // lamella 6: from its outer (+U) side, 62 m long, so further back
      t = C.clone().add(new THREE.Vector3(0, port ? -15 : 0, 0)).addScaledVector(V, port ? 0 : -6);
      p = C.clone().addScaledVector(U, port ? 175 : 112).add(new THREE.Vector3(0, port ? 4 : 8, 0)).addScaledVector(V, port ? 0 : -14);
    }
    if (instant) { camera.position.copy(p); controls.target.copy(t); ctx.fly.t = 1; } else ctx.flyTo({ p, t }, 1.4);
  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pickSlab = (e) => {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(SLABS[lam], false)[0]; return h ? h.object.userData.F : null;
  };
  let down = null;
  const onMove = (e) => {
    if (mode !== 'facade') return;
    if (e.pointerType === 'mouse') {
      const F = pickSlab(e); if ((F ? F.f : null) !== hoverF) setHover(F ? F.f : null);
      if (F) {
        tip.hidden = false; const r = stage.getBoundingClientRect();
        const st = STATS[lam][F.f];
        tip.innerHTML = `<b>${T.floor(F.f)}</b><span>${F.f === 0 ? T.shops : LIVE[lam][F.f] ? `${T.stanova(st ? st.n : F.n)}${st ? ` · ${T.free(st.free)} · ${T.from} ${st.min} m²` : ''}` : `${T.stanova(F.n)} · ${T.soon}`}</span>`;
        tip.style.transform = `translate(${e.clientX - r.left + 16}px, ${e.clientY - r.top + 12}px)`;
        canvas.style.cursor = F.f ? 'pointer' : '';
      } else { tip.hidden = true; canvas.style.cursor = ''; }
    }
  };
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    if (mode !== 'facade' || !down) return; const mv = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (mv > 8) return;
    const F = pickSlab(e); if (F && F.f) { if (e.pointerType !== 'mouse' && hoverF !== F.f) { setHover(F.f); return; } openFloor(F.f); }
  };

  /* ---------- floor plan ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const KIND = (a) => Math.min(a.rooms, 3); // filter group: 1 studio, 2 one-bedroom, 3 two bedrooms and more
  async function openFloor(f) {
    if (!f) return;
    curFloor = f; mode = 'plan'; planEl.hidden = false; ui.dataset.mode = 'plan'; tip.hidden = true; canvas.style.cursor = '';
    $('.kvb-fl').textContent = T.floor(f); $('.kvb-fl-n').textContent = f === 10 ? 'Ps' : f;
    $('.kvb-lm').textContent = `${T.lam} ${lam}`;
    const d = await load(lam, f); curData = d;
    $('.kvb-soon').hidden = !!d; svg.style.display = d ? '' : 'none'; $('.kvb-filters').style.visibility = d ? '' : 'hidden';
    closeApt(true);
    if (d) await drawPlan(d);
    ctx.markDirty();
  }
  let planTok = 0;
  async function drawPlan(d) {
    const tok = ++planTok, fp = await floorSvg(lam, curFloor); if (tok !== planTok || !curData) return;
    const [vx, vy, W, H] = fp ? fp.vb : [0, 0, ...d.size];
    // the courtyard goes to the top of a landscape stage (to the right of a portrait one), the street opposite
    const st = $('.kvb-stage'), land = st.clientWidth >= st.clientHeight * 0.95, q = planTurn(lam, land);
    const cs = [[0, 0], [W, 0], [0, H], [W, H]].map((p) => rotQ(p, q));
    const ox = -Math.min(...cs.map((p) => p[0])), oy = -Math.min(...cs.map((p) => p[1]));
    const vw = q % 2 ? H : W, vh = q % 2 ? W : H;
    const toScreen = (x, y) => { const r = rotQ([x - vx, y - vy], q); return [r[0] + ox, r[1] + oy]; };
    const ppu0 = Math.min(st.clientWidth / (vw + 6), st.clientHeight / (vh + 6)) || 20, fs = Math.min(1.3, Math.max(0.45, 12 / ppu0)), m = 0.6 + fs * 2.2;
    const pad = land ? [0.6, m, 0.6, m] : [m, 0.6, m, 0.6];
    svg.setAttribute('viewBox', `${-pad[0]} ${-pad[1]} ${vw + pad[0] + pad[2]} ${vh + pad[1] + pad[3]}`);
    const U = (a) => (fp && fp.units[a.id]) || null;
    // no SVG/CSS filters here: on some GPUs they flash black while the hover state changes
    let h = `<g transform="translate(${ox} ${oy}) rotate(${q * 90})"><g transform="translate(${-vx} ${-vy})">`;
    h += fp ? `<g class="fp">${fp.inner}</g>` : `<rect x="-0.15" y="-0.15" width="${W + 0.3}" height="${H + 0.3}" rx="0.3" fill="#fbf8f2"/><image href="${d.image.src}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>`;
    for (const a of d.apts) h += `<path class="kvb-ap is-${a.status}" data-id="${a.id}" fill-rule="evenodd" d="${U(a) ? unitPath(U(a)) : unitPath({ poly: a.poly })}"/>`;
    h += `</g></g><g class="kvb-labels">`;
    for (const a of d.apts) {
      const [x, y] = toScreen(...((U(a) && U(a).c) || a.c));
      h += `<g class="kvb-lab" data-id="${a.id}" transform="translate(${x} ${y}) scale(0.01)"><rect x="-155" y="-95" width="310" height="190" rx="95"/><text y="-8">${a.n}</text><text class="s" y="62">${a.area} m²</text></g>`;
    }
    const S = SIDES[SR ? 'sr' : 'ru'], street = S.street[lam] || '';
    const cap = (txt, x, y, rot) => `<text class="kvb-side" x="${x}" y="${y}" font-size="${fs}" transform="rotate(${rot} ${x} ${y})">${txt}</text>`;
    h += land ? cap(S.court, vw / 2, -pad[1] / 2, 0) + cap(street, vw / 2, vh + pad[3] / 2, 0) : cap(S.court, vw + pad[2] / 2, vh / 2, 90) + cap(street, -pad[0] / 2, vh / 2, -90);
    const n = rotQ(NORTH, q); $('.kvb-north').style.setProperty('--a', `${Math.atan2(n[0], -n[1])}rad`);
    h += `</g>`;
    svg.innerHTML = h;
    svg.querySelectorAll('.kvb-ap').forEach((el) => {
      const a = d.apts.find((x) => x.id === el.dataset.id);
      el.addEventListener('mouseenter', () => hoverApt(a, true)); el.addEventListener('mouseleave', () => hoverApt(a, false));
      el.addEventListener('mousemove', (e) => { const r = $('.kvb-stage').getBoundingClientRect(); tip2.style.transform = `translate(${e.clientX - r.left + 16}px, ${e.clientY - r.top + 10}px)`; });
      el.addEventListener('click', () => openApt(a));
    });
    renderFilters(); applyFilter();
  }
  function hoverApt(a, on) {
    svg.querySelectorAll(`[data-id="${a.id}"]`).forEach((el) => el.classList.toggle('is-hover', on));
    if (TOUCH) return;
    tip2.hidden = !on; if (on) tip2.innerHTML = `<b>${a.id}</b><span>${KIND_SHORT[KIND(a) - 1]} · ${a.area} m² · ${T.status[a.status]}</span>`;
  }
  function renderFilters() {
    const el = $('.kvb-filters'); const opts = [T.all, ...KIND_SHORT];
    el.innerHTML = opts.map((o, i) => `<button type="button" data-k="${i}" aria-pressed="${i === filter}">${o}</button>`).join('');
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { filter = +b.dataset.k; renderFilters(); applyFilter(); }));
  }
  function applyFilter() {
    if (!curData) return;
    curData.apts.forEach((a) => {
      const dim = filter && KIND(a) !== filter;
      svg.querySelectorAll(`[data-id="${a.id}"]`).forEach((el) => { el.classList.toggle('is-dim', !!dim); el.classList.toggle('is-match', !!filter && !dim); });
    });
  }

  /* ---------- apartment card ---------- */
  function openApt(a) {
    curApt = a; aptEl.hidden = false; planEl.classList.add('has-apt'); tip2.hidden = true;
    svg.querySelectorAll('.is-hover').forEach((el) => el.classList.remove('is-hover'));
    svg.querySelectorAll('.is-sel').forEach((el) => el.classList.remove('is-sel'));
    svg.querySelectorAll(`[data-id="${a.id}"]`).forEach((el) => el.classList.add('is-sel'));
    const i = curData.apts.indexOf(a), n = curData.apts.length;
    aptEl.innerHTML = cardHTML(a, { SR, idx: i, total: n, similar: true });
    bindCard(aptEl, {
      onClose: () => closeApt(),
      onNav: (d) => openApt(curData.apts[(i + d + n) % n]),
      onReq: () => { close(); setTimeout(() => requestApt(a), 60); },
      onSimilar: () => { close(); setTimeout(() => window.__bdpCatalog && window.__bdpCatalog({ lam: a.lamela, rooms: a.rooms, id: a.id }), 60); },
    });
    aptEl.scrollTop = 0;
  }
  // open straight on one apartment (used by the catalogue: «show on the facade»)
  async function showApt(id) {
    const [l, nn] = id.slice(1).split('-').map(Number);
    if (mode === 'off') open(l); else if (lam !== l) { lam = l; ui.querySelectorAll('.kvb-lams button').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.l === lam))); renderFloors(); }
    for (const f of FLOORS().map((F) => F.f).filter((f) => f > 0)) {
      const d = await load(l, f); const a = d && d.apts.find((x) => x.n === nn);
      if (a) { await openFloor(f); const b = curData.apts.find((x) => x.id === id); if (b) openApt(b); return; }
    }
  }
  function closeApt(silent) {
    curApt = null; aptEl.hidden = true; planEl.classList.remove('has-apt');
    svg.querySelectorAll('.is-sel').forEach((el) => el.classList.remove('is-sel'));
  }
  function backToFacade() { planEl.hidden = true; mode = 'facade'; ui.dataset.mode = 'facade'; closeApt(true); setHover(null); }

  $('.kvb-back').addEventListener('click', backToFacade);
  $('.kvb-x').addEventListener('click', () => close());
  $('.kvb-exit').addEventListener('click', () => close());
  ui.querySelectorAll('.kvb-fsw button').forEach((b) => b.addEventListener('click', () => {
    const order = FLOORS().map((F) => F.f).filter((f) => f > 0).sort((x, y) => x - y);
    const k = order.indexOf(curFloor) + +b.dataset.d; if (k >= 0 && k < order.length) openFloor(order[k]);
  }));
  const onKey = (e) => {
    if (mode === 'off') return;
    if (e.key === 'Escape') { e.preventDefault(); if (curApt) closeApt(); else if (mode === 'plan') backToFacade(); else close(); }
    if (curApt && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const i = curData.apts.indexOf(curApt), n = curData.apts.length; openApt(curData.apts[(i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n]); }
  };
  let rz = 0; const onResize = () => { clearTimeout(rz); rz = setTimeout(() => { if (mode === 'plan' && curData) { const sel = curApt; drawPlan(curData).then(() => { if (sel) openApt(sel); }); } else if (mode === 'facade') flyFacade(true); }, 150); };

  /* ---------- per frame: fade the slabs ---------- */
  const hook = (dt) => {
    if (mode === 'off') return false; let moving = false;
    for (const s of allSlabs) {
      const u = s.userData, d = u.t - u.o; if (Math.abs(d) < 0.003) { if (u.o !== u.t) { u.o = u.t; moving = true; } } else { u.o += d * Math.min(1, dt * 10); moving = true; }
      s.material.opacity = u.o * 0.5; u.edge.material.opacity = u.o * 0.9;
    }
    return moving;
  };

  /* ---------- open / close ---------- */
  function open(l = 5) {
    if (mode !== 'off') return;
    lam = l; mode = 'facade'; ui.dataset.mode = 'facade'; ui.hidden = false; root.classList.add('is-book'); bands.visible = true;
    saved = { ar: controls.autoRotate };
    ui.querySelectorAll('.kvb-lams button').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.l === lam)));
    renderFloors(); setHover(null); loadStats();
    ctx.frameHooks.add(hook);
    canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey); window.addEventListener('resize', onResize);
    flyFacade();
  }
  function close() {
    if (mode === 'off') return;
    mode = 'off'; ui.hidden = true; planEl.hidden = true; closeApt(true); root.classList.remove('is-book'); bands.visible = false; tip.hidden = true; canvas.style.cursor = '';
    ctx.frameHooks.delete(hook);
    canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointerup', onUp);
    window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize);
    ctx.setFree(false);
  }
  return { open, close, openFloor, showApt, get mode() { return mode; } };
}
