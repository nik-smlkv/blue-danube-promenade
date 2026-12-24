/* Blue Danube Promenade — 06 · Izbor stanova (catalogue)
   Same data and card as the 3D booking. Two views: list (cards) and «šahovnica» (floor × apartment grid per lamella). */
import { cardHTML, bindCard, requestApt, loadAll, texts, area, floorShort } from './apt-card.js?v=c7';

const SR = !document.documentElement.lang.startsWith('ru');
const T = SR ? {
  all: 'Sve', lam: 'Lamela', rooms: 'Struktura', areaL: 'Površina', floorL: 'Sprat', oriL: 'Strana sveta', sortL: 'Sortiranje',
  kinds: ['Garsonjera', 'Dvosoban', 'Trosoban', 'Četvorosoban'], short: ['1', '2', '3', '4'],
  oris: [['severoistok', 'Severoistok'], ['jugoistok', 'Jugoistok'], ['jugozapad', 'Jugozapad'], ['severozapad', 'Severozapad']],
  sorts: [['floor', 'Sprat ↑'], ['area-asc', 'Površina ↑'], ['area-desc', 'Površina ↓'], ['id', 'Broj stana']],
  list: 'Lista', grid: 'Tabela', filters: 'Filteri', statusL: 'Status', freeL: 'Slobodno', freeOf: (f, n) => `<b>${f}</b> slobodno od ${n}`, more: 'Prikaži još', reset: 'Poništi filtere', freeOnly: 'Samo slobodni',
  count: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'stan' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'stana' : 'stanova'}`,
  none: 'Nema stanova za izabrane filtere', noneP: 'Proširite površinu ili sprat, ili poništite filtere.',
  quick: [['q40', 'do 40 m²'], ['qps', 'Povučeni sprat'], ['qfam', 'Za porodicu (3+ sobe)']],
  fl: 'sprat', m2: 'm²', gridHint: 'Pređite mišem preko stana za detalje, kliknite za osnovu', from: 'od', to: 'do', loading: 'Učitavamo stanove…',
} : {
  all: 'Все', lam: 'Ламелла', rooms: 'Планировка', areaL: 'Площадь', floorL: 'Этаж', oriL: 'Стороны света', sortL: 'Сортировка',
  kinds: ['Студия', '2-комнатная', '3-комнатная', '4-комнатная'], short: ['1', '2', '3', '4'],
  oris: [['severoistok', 'Северо-восток'], ['jugoistok', 'Юго-восток'], ['jugozapad', 'Юго-запад'], ['severozapad', 'Северо-запад']],
  sorts: [['floor', 'Этаж ↑'], ['area-asc', 'Площадь ↑'], ['area-desc', 'Площадь ↓'], ['id', 'Номер']],
  list: 'Список', grid: 'Шахматка', filters: 'Фильтры', statusL: 'Статус', freeL: 'Свободно', freeOf: (f, n) => `свободно <b>${f}</b> из ${n}`, more: 'Показать ещё', reset: 'Сбросить фильтры', freeOnly: 'Только свободные',
  count: (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'квартира' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'квартиры' : 'квартир'}`,
  none: 'Нет квартир по выбранным фильтрам', noneP: 'Расширьте площадь или этажи — или сбросьте фильтры.',
  quick: [['q40', 'до 40 м²'], ['qps', 'Отступающий этаж'], ['qfam', 'Для семьи (3+ комнаты)']],
  fl: 'этаж', m2: 'м²', gridHint: 'Наведите на квартиру — подробности, нажмите — планировка', from: 'от', to: 'до', loading: 'Загружаем квартиры…',
};
const CT = texts(SR);
const PAGE = 24;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',');

export function initKatalog() {
  const root = document.getElementById('stanovi'); if (!root) return;
  const $ = (s) => root.querySelector(s);
  let started = false;
  const go = () => { if (started) return; started = true; io.disconnect(); boot(); };
  const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && go(), { rootMargin: '120% 0px' });
  io.observe(root);
  const poll = setInterval(() => { if (started) return clearInterval(poll); const r = root.getBoundingClientRect(); if (r.top < innerHeight * 2.2 && r.bottom > -innerHeight) go(); }, 800);
  // the 3D booking's «similar apartments» lands here with a ready filter
  window.__bdpCatalog = (q) => { go(); pending = q; scrollToMe(); if (ready) applyQuery(q); };
  let pending = null, ready = false, applyQuery = () => {};
  function scrollToMe() {
    const y = root.getBoundingClientRect().top + scrollY;
    if (window.__lenis) window.__lenis.scrollTo(y, { immediate: RM, duration: 1.2, force: true }); else scrollTo(0, y);
  }

  async function boot() {
    const ALL = (await loadAll(new URL('../', import.meta.url))).sort((a, b) => a.lamela - b.lamela || a.n - b.n);
    if (!ALL.length) { $('.kat-results').innerHTML = `<p class="kat-empty-p">${T.none}</p>`; return; }
    const A0 = Math.floor(Math.min(...ALL.map(area))), A1 = Math.ceil(Math.max(...ALL.map(area)));
    const DEF = () => ({ lam: 0, rooms: new Set(), a0: A0, a1: A1, f0: 1, f1: 10, ori: new Set(), free: false, sort: 'floor', view: 'list', limit: PAGE });
    let st = DEF();

    /* ---------- controls ---------- */
    const ctl = $('.kat-controls');
    ctl.innerHTML = `
      <div class="kat-row kat-row-top">
        <div class="kat-seg" role="group" aria-label="${T.lam}">${[[0, T.all], [5, `${T.lam} 5`], [6, `${T.lam} 6`]].map(([v, l]) => `<button type="button" data-lam="${v}">${l}</button>`).join('')}</div>
        <div class="kat-quick" role="group">${T.quick.map(([k, l]) => `<button type="button" class="kat-chip" data-q="${k}">${l}</button>`).join('')}</div>
        <button type="button" class="kat-ftoggle" aria-expanded="false">${T.filters} <b></b></button>
        <div class="kat-seg kat-view" role="group" aria-label="${T.list} / ${T.grid}"><button type="button" data-view="list">${T.list}</button><button type="button" data-view="grid">${T.grid}</button></div>
      </div>
      <div class="kat-row kat-filters">
        <fieldset class="kat-f"><legend>${T.rooms}</legend><div class="kat-chips">${T.kinds.map((k, i) => `<button type="button" class="kat-chip" data-room="${i + 1}"><b>${i + 1}</b> ${k}</button>`).join('')}</div></fieldset>
        <div class="kat-f kat-range" data-r="a"><span class="kat-lg">${T.areaL}, ${T.m2} <output></output></span><div class="kat-dual"><i></i><input type="range" min="${A0}" max="${A1}" step="1" value="${A0}" aria-label="${T.areaL} ${T.from}"><input type="range" min="${A0}" max="${A1}" step="1" value="${A1}" aria-label="${T.areaL} ${T.to}"></div></div>
        <div class="kat-f kat-range" data-r="f"><span class="kat-lg">${T.floorL} <output></output></span><div class="kat-dual"><i></i><input type="range" min="1" max="10" step="1" value="1" aria-label="${T.floorL} ${T.from}"><input type="range" min="1" max="10" step="1" value="10" aria-label="${T.floorL} ${T.to}"></div></div>
        <fieldset class="kat-f"><legend>${T.oriL}</legend><div class="kat-chips">${T.oris.map(([k, l]) => `<button type="button" class="kat-chip" data-ori="${k}">${l}</button>`).join('')}</div></fieldset>
      </div>
      <div class="kat-row kat-status">
        <p class="kat-count" aria-live="polite"></p>
        <button type="button" class="kat-link kat-reset" hidden>${T.reset}</button>
        <label class="kat-sort"><span>${T.sortL}</span><select>${T.sorts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
      </div>`;
    const res = $('.kat-results');

    const dual = (key, lo, hi, show) => {
      const box = ctl.querySelector(`[data-r="${key}"]`), [i0, i1] = box.querySelectorAll('input'), out = box.querySelector('output'), bar = box.querySelector('i');
      const min = +i0.min, max = +i0.max;
      const sync = () => {
        let a = +i0.value, b = +i1.value; if (a > b) { [a, b] = [b, a]; }
        st[lo] = a; st[hi] = b; out.textContent = show(a, b);
        bar.style.left = `${((a - min) / (max - min)) * 100}%`; bar.style.right = `${100 - ((b - min) / (max - min)) * 100}%`;
      };
      [i0, i1].forEach((i) => i.addEventListener('input', () => { sync(); st.limit = PAGE; render(); }));
      return { sync, set: (a, b) => { i0.value = a; i1.value = b; sync(); } };
    };
    const rA = dual('a', 'a0', 'a1', (a, b) => `${a}–${b}`);
    const rF = dual('f', 'f0', 'f1', (a, b) => `${floorShort(a)}–${floorShort(b)}`);

    ctl.querySelectorAll('[data-lam]').forEach((b) => b.addEventListener('click', () => { st.lam = +b.dataset.lam; st.limit = PAGE; render(); }));
    ctl.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { st.view = b.dataset.view; render(); }));
    ctl.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => { const r = +b.dataset.room; st.rooms.has(r) ? st.rooms.delete(r) : st.rooms.add(r); st.limit = PAGE; render(); }));
    ctl.querySelectorAll('[data-ori]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.ori; st.ori.has(k) ? st.ori.delete(k) : st.ori.add(k); st.limit = PAGE; render(); }));
    ctl.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
      const q = b.dataset.q, on = b.getAttribute('aria-pressed') === 'true';
      if (q === 'q40') { on ? rA.set(A0, A1) : rA.set(A0, 40); }
      if (q === 'qps') { on ? rF.set(1, 10) : rF.set(10, 10); }
      if (q === 'qfam') { st.rooms = on ? new Set() : new Set([3, 4]); }
      st.limit = PAGE; render();
    }));
    const ft = ctl.querySelector('.kat-ftoggle');
    ft.addEventListener('click', () => { const on = root.querySelector('.kat').classList.toggle('is-fopen'); ft.setAttribute('aria-expanded', String(on)); });
    ctl.querySelector('.kat-sort select').addEventListener('change', (e) => { st.sort = e.target.value; render(); });
    const resetAll = () => { const v = st.view; st = DEF(); st.view = v; rA.set(A0, A1); rF.set(1, 10); ctl.querySelector('.kat-sort select').value = 'floor'; render(); };
    ctl.querySelector('.kat-reset').addEventListener('click', resetAll);

    /* ---------- filtering ---------- */
    const pass = (a, ignoreLam) => (ignoreLam || !st.lam || a.lamela === st.lam)
      && (!st.rooms.size || st.rooms.has(Math.min(a.rooms, 4)))
      && area(a) >= st.a0 - 0.001 && area(a) <= st.a1 + 0.999
      && a.floor >= st.f0 && a.floor <= st.f1
      && (!st.ori.size || a.ori.some((o) => st.ori.has(o[0])))
      && (!st.free || a.status === 'free');
    const SORT = {
      floor: (a, b) => a.floor - b.floor || a.lamela - b.lamela || a.n - b.n,
      'area-asc': (a, b) => area(a) - area(b), 'area-desc': (a, b) => area(b) - area(a),
      id: (a, b) => a.lamela - b.lamela || a.n - b.n,
    };
    const isDef = () => !st.lam && !st.rooms.size && !st.ori.size && st.a0 === A0 && st.a1 === A1 && st.f0 === 1 && st.f1 === 10 && !st.free;
    let shown = [];

    function render() {
      const list = ALL.filter((a) => pass(a)).sort(SORT[st.sort]);
      shown = list;
      // controls state
      ctl.querySelectorAll('[data-lam]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.lam === st.lam)));
      ctl.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === st.view)));
      ctl.querySelectorAll('[data-room]').forEach((b) => {
        const r = +b.dataset.room; b.setAttribute('aria-pressed', String(st.rooms.has(r)));
        const n = ALL.filter((a) => Math.min(a.rooms, 4) === r && (!st.lam || a.lamela === st.lam)).length; b.disabled = !n;
      });
      ctl.querySelectorAll('[data-ori]').forEach((b) => b.setAttribute('aria-pressed', String(st.ori.has(b.dataset.ori))));
      const q = { q40: st.a1 <= 40 && st.a0 === A0, qps: st.f0 === 10 && st.f1 === 10, qfam: st.rooms.size === 2 && st.rooms.has(3) && st.rooms.has(4) };
      ctl.querySelectorAll('[data-q]').forEach((b) => b.setAttribute('aria-pressed', String(!!q[b.dataset.q])));
      ctl.querySelector('.kat-count').textContent = T.count(list.length);
      const nf = st.rooms.size + st.ori.size + (st.a0 !== A0 || st.a1 !== A1 ? 1 : 0) + (st.f0 !== 1 || st.f1 !== 10 ? 1 : 0);
      ctl.querySelector('.kat-ftoggle b').textContent = nf ? String(nf) : '';
      ctl.querySelector('.kat-reset').hidden = isDef();
      ctl.querySelector('.kat-sort').hidden = st.view !== 'list';
      root.dataset.view = st.view;
      if (st.view === 'grid') return renderGrid();
      if (!list.length) { res.innerHTML = `<div class="kat-empty"><p class="kat-empty-h">${T.none}</p><p>${T.noneP}</p><button type="button" class="btn btn-ink kat-reset2">${T.reset}</button></div>`; res.querySelector('.kat-reset2').addEventListener('click', resetAll); return; }
      const page = list.slice(0, st.limit);
      res.innerHTML = `<ul class="kat-list">${page.map((a) => `
        <li><button type="button" class="kat-card" data-id="${a.id}">
          <span class="kat-card-img"><img src="${a.plan}" alt="" loading="lazy" decoding="async"></span>
          <span class="kat-card-b">
            <span class="kat-card-t"><b>${a.id}</b><span class="kvb-pill is-${a.status}">${CT.status[a.status]}</span></span>
            <span class="kat-card-k">${CT.kind(a.rooms)}</span>
            <span class="kat-card-a"><b>${a.area}</b> ${T.m2}</span>
            <span class="kat-card-m"><span>${CT.lam} ${a.lamela}</span><span>${CT.floor(a.floor)}</span><span>${esc(a.ori.map((o) => (SR ? o[0] : o[1])).join(' · '))}</span></span>
          </span></button></li>`).join('')}</ul>
        ${list.length > page.length ? `<div class="kat-more"><button type="button" class="btn btn-ghost">${T.more} (${list.length - page.length})</button></div>` : ''}`;
      res.querySelectorAll('.kat-card').forEach((b) => b.addEventListener('click', () => openCard(b.dataset.id)));
      res.querySelector('.kat-more button')?.addEventListener('click', () => { st.limit += PAGE * 2; render(); });
    }

    // «Tabela»: one board per lamella, a row per floor (Ps on top), every apartment a cell. Colour = number of rooms,
    // status is a mark on top of it (reserved: amber ring, sold: hatched), filtered-out apartments fade.
    function renderGrid() {
      const lams = st.lam ? [st.lam] : [5, 6];
      const byId = new Map(ALL.map((a) => [a.id, a]));
      const legend = `<div class="kat-tlegend">
          <div class="kat-tl-g"><span class="kat-tl-h">${T.rooms}</span>${T.kinds.map((k, i) => `<span class="kat-tl-i"><i class="kat-sw r${i + 1}"></i>${k}</span>`).join('')}</div>
          <div class="kat-tl-g"><span class="kat-tl-h">${T.statusL}</span>${['free', 'res', 'sold'].map((s) => `<span class="kat-tl-i"><i class="kat-sw r2 is-${s}"></i>${CT.status[s]}</span>`).join('')}</div>
        </div>`;
      res.innerHTML = `${legend}<div class="kat-boards">${lams.map((l) => {
        const mine = ALL.filter((a) => a.lamela === l);
        const cols = Math.max(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((f) => mine.filter((a) => a.floor === f).length));
        const hit = mine.filter((a) => pass(a, true));
        const rows = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((f) => {
          const apts = mine.filter((a) => a.floor === f).sort((a, b) => a.n - b.n);
          if (!apts.length) return '';
          const nFree = apts.filter((a) => a.status === 'free' && pass(a, true)).length;
          return `<div class="kat-gr" data-f="${f}"><span class="kat-gf"><b>${floorShort(f)}</b></span><div class="kat-gc">${apts.map((a) => {
            const on = pass(a, true);
            return `<button type="button" class="kat-cell r${Math.min(a.rooms, 4)} is-${a.status}${on ? '' : ' is-off'}" data-id="${a.id}" aria-label="${a.id}, ${CT.kind(a.rooms)}, ${a.area} ${T.m2}, ${CT.status[a.status]}"><span class="kat-c-r">${a.rooms}</span><b>${a.area.split(',')[0]}</b><small>${T.m2}</small></button>`;
          }).join('')}</div><span class="kat-gn${nFree ? '' : ' is-0'}">${nFree}</span></div>`;
        }).join('');
        return `<section class="kat-board" style="--cols:${cols}">
          <header class="kat-bh"><h3>${CT.lam} ${l}</h3><p class="kat-bstat">${T.freeOf(hit.filter((a) => a.status === 'free').length, hit.length)}</p><p class="kat-peek" aria-live="polite">${T.gridHint}</p></header>
          <div class="kat-tbl"><div class="kat-gr kat-gh"><span class="kat-gf">${T.floorL}</span><span class="kat-gc"></span><span class="kat-gn">${T.freeL}</span></div>${rows}</div>
        </section>`;
      }).join('')}</div>`;
      res.querySelectorAll('.kat-cell').forEach((b) => b.addEventListener('click', () => openCard(b.dataset.id)));
      // the board header tells what is under the pointer; the floor label lights with its row
      const peek = (b, on) => {
        const board = b.closest('.kat-board'), p = board.querySelector('.kat-peek'), a = byId.get(b.dataset.id);
        b.closest('.kat-gr').classList.toggle('is-hi', on);
        p.classList.toggle('is-on', on);
        p.innerHTML = on && a ? `<b>${a.id}</b><span>${CT.kind(a.rooms)}</span><span>${a.area} ${T.m2}</span><span>${CT.floor(a.floor)}</span><span>${esc(a.ori.map((o) => (SR ? o[0] : o[1])).join(' · '))}</span><span class="kvb-pill is-${a.status}">${CT.status[a.status]}</span>` : T.gridHint;
      };
      res.querySelectorAll('.kat-cell').forEach((b) => {
        b.addEventListener('pointerenter', () => peek(b, true)); b.addEventListener('pointerleave', () => peek(b, false));
        b.addEventListener('focus', () => peek(b, true)); b.addEventListener('blur', () => peek(b, false));
      });
    }

    /* ---------- card drawer ---------- */
    const dr = document.createElement('div'); dr.className = 'kat-drawer'; dr.hidden = true;
    dr.innerHTML = `<div class="kat-scrim"></div><aside class="kat-panel kvb-apt" role="dialog" aria-modal="true" data-lenis-prevent tabindex="-1"></aside>`;
    document.body.appendChild(dr);
    const panel = dr.querySelector('.kat-panel');
    let curId = null, opener = null;
    function openCard(id) {
      const list = shown.length ? shown : ALL;
      let i = list.findIndex((a) => a.id === id); const src = i < 0 ? ALL : list; if (i < 0) i = ALL.findIndex((a) => a.id === id);
      const a = src[i]; if (!a) return;
      if (dr.hidden) { opener = document.activeElement; dr.hidden = false; requestAnimationFrame(() => dr.classList.add('is-open')); window.__lenis?.stop(); document.documentElement.classList.add('kat-lock'); }
      curId = id;
      panel.innerHTML = cardHTML(a, { SR, idx: i, total: src.length, facade: true });
      bindCard(panel, {
        onClose: closeCard,
        onNav: (d) => openCard(src[(i + d + src.length) % src.length].id),
        onReq: () => { closeCard(); setTimeout(() => requestApt(a), 80); },
        onFacade: () => { closeCard(); toFacade(a.id); },
      });
      panel.scrollTop = 0; panel.focus({ preventScroll: true });
    }
    function closeCard() {
      if (dr.hidden) return;
      dr.classList.remove('is-open'); window.__lenis?.start(); document.documentElement.classList.remove('kat-lock');
      setTimeout(() => { dr.hidden = true; }, RM ? 0 : 280);
      curId = null; opener && opener.focus && opener.focus({ preventScroll: true });
    }
    dr.querySelector('.kat-scrim').addEventListener('click', closeCard);
    addEventListener('keydown', (e) => {
      if (dr.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeCard(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') panel.querySelector(`.kvb-nav[data-d="${e.key === 'ArrowRight' ? 1 : -1}"]`)?.click();
    });
    function toFacade(id) {
      const k = document.getElementById('kvart'); if (!k) return;
      if (window.__lenis) window.__lenis.scrollTo(k, { immediate: true, force: true }); else k.scrollIntoView();
      if (window.__kvStart) window.__kvStart();
      let n = 0; const t = () => { const api = window.__kv && window.__kv.api; if (api && api.openBookApt) api.openBookApt(id); else if (n++ < 150) setTimeout(t, 200); };
      setTimeout(t, 250);
    }

    applyQuery = (qq) => {
      const v = st.view; st = DEF(); st.view = 'list'; rA.set(A0, A1); rF.set(1, 10);
      if (qq.lam) st.lam = qq.lam; if (qq.rooms) st.rooms = new Set([Math.min(qq.rooms, 4)]);
      void v; render();
    };
    rA.sync(); rF.sync();
    ready = true; root.classList.add('is-ready');
    if (pending) applyQuery(pending); else render();
  }
}
