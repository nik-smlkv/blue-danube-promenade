/* Blue Danube Promenade — one apartment card, shared by the 3D booking (block 01) and the catalogue (block 06).
   Data: data/l{5,6}-floor{1..10}.json → apts[]: id, n, lamela, floor, area "64,27", rooms, ori [[sr, ru]], status, plan, card, spec[]. */
export const LAMS = [5, 6];
export const FLOORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export const DATA_V = 'd5';
export const area = (a) => parseFloat(String(a.area).replace(',', '.'));
export const floorShort = (f) => (f === 10 ? 'Ps' : String(f));

export function texts(SR) {
  return SR ? {
    lam: 'Lamela', floor: (f) => (f === 0 ? 'Prizemlje' : f === 10 ? 'Povučeni sprat' : `${f}. sprat`),
    status: { free: 'Slobodan', res: 'Rezervisan', sold: 'Prodat' },
    kind: (r) => (r === 1 ? 'Garsonjera' : r === 2 ? 'Dvosoban' : r === 3 ? 'Trosoban' : 'Četvorosoban'),
    ori: 'Orijentacija', area: 'Ukupna površina', spec: 'Specifikacija prostorija', total: 'Ukupno', terrace: 'Terasa',
    sprat: 'Sprat', sobe: 'Sobe', req: 'Zatražite cenu i ponudu', dl: 'Preuzmite osnovu', close: 'Zatvori',
    tour: '3D šetnja kroz stan', facade: 'Pogledajte na fasadi u 3D', similar: 'Slični stanovi u katalogu', price: 'Cena na upit',
  } : {
    lam: 'Ламелла', floor: (f) => (f === 0 ? 'Приземный этаж (P)' : f === 10 ? 'Отступающий этаж' : `${f}-й этаж`),
    status: { free: 'Свободна', res: 'Забронирована', sold: 'Продана' },
    kind: (r) => (r === 1 ? 'Студия' : r === 2 ? 'Двухкомнатная' : r === 3 ? 'Трёхкомнатная' : 'Четырёхкомнатная'),
    ori: 'Ориентация', area: 'Общая площадь', spec: 'Экспликация помещений', total: 'Итого', terrace: 'Терраса',
    sprat: 'Этаж', sobe: 'Комнаты', req: 'Запросить цену и предложение', dl: 'Скачать планировку', close: 'Закрыть',
    tour: '3D-тур по квартире', facade: 'Показать на фасаде в 3D', similar: 'Похожие квартиры в каталоге', price: 'Цена по запросу',
  };
}

const terraceOf = (a) => a.spec.filter((r) => /teras/i.test(r.sr)).map((r) => r.a);

/** Card markup. opts: { SR, idx, total, facade: bool, similar: bool } */
export function cardHTML(a, o) {
  const T = texts(o.SR);
  const ori = a.ori.map((x) => (o.SR ? x[0] : x[1])).join(' · ');
  const ter = terraceOf(a);
  const nav = o.total > 1;
  let tourLink = '';
  if (a.id === 'L5-115') {
    const tour = new URL('../3d/l5-115/', import.meta.url);
    const back = new URL('#stanovi', window.location.href);
    tour.searchParams.set('lang', o.SR ? 'sr' : 'ru');
    tour.searchParams.set('back', back.pathname + back.search + back.hash);
    tourLink = `<a class="kvb-dl" href="${tour.href.replaceAll('&', '&amp;')}">${T.tour}</a>`;
  }
  return `
    <div class="kvb-apt-top">${nav ? '<button type="button" class="kvb-nav" data-d="-1" aria-label="←">‹</button>' : ''}
      <p><span class="kvb-pill is-${a.status}">${T.status[a.status]}</span> <span class="kvb-price">${T.price}</span></p>
      ${nav ? '<button type="button" class="kvb-nav" data-d="1" aria-label="→">›</button>' : ''}<button type="button" class="kvb-apt-x" aria-label="${T.close}">✕</button></div>
    <div class="kvb-apt-h"><div><p class="kvb-eyebrow">${T.lam} ${a.lamela} · ${T.floor(a.floor)}</p><h3>${a.id}</h3><p class="kvb-kind">${T.kind(a.rooms)}</p></div>
      <p class="kvb-area"><b>${a.area}</b> m²<small>${T.area}</small></p></div>
    <figure class="kvb-apt-plan"><img src="${a.plan}" alt="${a.id}" decoding="async"></figure>
    <dl class="kvb-meta${ter.length ? ' has-ter' : ''}"><div><dt>${T.ori}</dt><dd>${ori}</dd></div><div><dt>${T.sprat}</dt><dd>${floorShort(a.floor)}</dd></div><div><dt>${T.sobe}</dt><dd>${a.rooms}</dd></div>${ter.length ? `<div><dt>${T.terrace}</dt><dd>${ter.join(' + ')} m²</dd></div>` : ''}</dl>
    <p class="kvb-sub">${T.spec}</p>
    <ol class="kvb-spec">${a.spec.map((r, k) => `<li><i>${k + 1}</i><span>${o.SR ? r.sr : r.ru}</span><em>≈ ${r.dim} m</em><b>${r.a}</b></li>`).join('')}
      <li class="tot"><span>${T.total}</span><b>${a.area} m²</b></li></ol>
    <div class="kvb-cta"><button type="button" class="kvb-req">${T.req}</button>${tourLink}<a class="kvb-dl" href="${a.card || `plans/cards/${a.id}.webp?v=r5`}" download="${a.id}.webp">${T.dl}</a></div>
    ${o.facade ? `<button type="button" class="kvb-alt" data-act="facade">${T.facade} →</button>` : ''}
    ${o.similar ? `<button type="button" class="kvb-alt" data-act="similar">${T.similar} →</button>` : ''}
    ${nav ? `<p class="kvb-count">${o.idx + 1} / ${o.total}</p>` : ''}`;
}

/** Wire the card's buttons. h: { onNav(d), onClose(), onReq(), onFacade(), onSimilar() } */
export function bindCard(el, h) {
  el.querySelector('.kvb-apt-x')?.addEventListener('click', () => h.onClose && h.onClose());
  el.querySelectorAll('.kvb-nav').forEach((b) => b.addEventListener('click', () => h.onNav && h.onNav(+b.dataset.d)));
  el.querySelector('.kvb-req')?.addEventListener('click', () => h.onReq && h.onReq());
  el.querySelector('[data-act="facade"]')?.addEventListener('click', () => h.onFacade && h.onFacade());
  el.querySelector('[data-act="similar"]')?.addEventListener('click', () => h.onSimilar && h.onSimilar());
}

/** Hand an apartment to the request form (app.js) */
export function requestApt(a) {
  const req = { id: a.id, lamela: a.lamela, sprat: floorShort(a.floor), povrsina_label: a.area };
  window.__bdpRequest && window.__bdpRequest(req);
}

/** All apartments of lamellas 5 and 6 (cached promise) */
let allP = null;
export function loadAll(base) {
  if (!allP) {
    allP = Promise.all(LAMS.flatMap((l) => FLOORS.map((f) => fetch(new URL(`data/l${l}-floor${f}.json?v=${DATA_V}`, base)).then((r) => (r.ok ? r.json() : null)).catch(() => null))))
      .then((ds) => ds.filter(Boolean).flatMap((d) => d.apts.map((a) => ({ ...a, poly: undefined }))));
  }
  return allP;
}
