/* Blue Danube Promenade — 02 · Lokacija
   Scroll story on a live MapLibre map: Beograd → Altina → kvart (PGD footprints).
   MapLibre GL + OpenFreeMap tiles are loaded only when the section approaches the viewport. */
const ML_JS = new URL('../vendor/maplibre/maplibre-gl.js?v=4.7.1', import.meta.url).href;
const ML_CSS = new URL('../vendor/maplibre/maplibre-gl.css?v=4.7.1', import.meta.url).href;
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const MAP_TIMEOUT = 15000;

const RU = document.documentElement.lang.startsWith('ru');
const T = RU ? {
  dest: { most: 'Мост «Михайло Пупин»', zemun: 'Центр Земуна', kej: 'Набережная Дуная', usce: 'Ушче · Нови-Белград', aero: 'Аэропорт Никола Тесла', centar: 'Центр Белграда' },
  min: 'мин', project: 'Blue Danube Promenade', walk: (m) => `${m} мин пешком`,
  ring: (m) => (m < 1000 ? `${m} м` : `${m / 1000} км`), metro: 'Планируемая станция метро', gate: (n, g) => `Въезд ${n}${g ? ' · паркинг' : ''}`,
  cat: { bus: 'Транспорт', health: 'Здоровье', edu: 'Образование', park: 'Спорт, отдых, достопримечательности', shop: 'Покупки', adm: 'Администрация' },
  pts: { walk: 'Вход во двор', garage: 'Паркинг', car: 'Въезд', kids: 'Вход в детский сад' },
  lam: (n) => `Ламелла ${n}`, sale: 'В продаже', pick: 'Выбрать квартиру',
  coop: { WindowsHelpText: 'Ctrl + колесо — масштаб карты', MacHelpText: '⌘ + колесо — масштаб карты', MobileHelpText: 'Двумя пальцами — двигать карту' },
  site: 'Стройплощадка',
} : {
  dest: { most: 'Most „Mihajlo Pupin“', zemun: 'Centar Zemuna', kej: 'Šetalište uz Dunav', usce: 'Ušće · Novi Beograd', aero: 'Aerodrom Nikola Tesla', centar: 'Centar Beograda' },
  min: 'min', project: 'Blue Danube Promenade', walk: (m) => `${m} min pešice`,
  ring: (m) => (m < 1000 ? `${m} m` : `${m / 1000} km`), metro: 'Planirana stanica metroa', gate: (n, g) => `Ulaz ${n}${g ? ' · garaža' : ''}`,
  cat: { bus: 'Saobraćaj', health: 'Zdravstvo', edu: 'Obrazovanje', park: 'Sport, rekreacija, znamenitosti', shop: 'Kupovina', adm: 'Administracija' },
  pts: { walk: 'Ulaz u dvorište', garage: 'Garaža', car: 'Kolski ulaz', kids: 'Ulaz u vrtić' },
  lam: (n) => `Lamela ${n}`, sale: 'U prodaji', pick: 'Izaberite stan',
  coop: { WindowsHelpText: 'Ctrl + točkić za zumiranje mape', MacHelpText: '⌘ + točkić za zumiranje mape', MobileHelpText: 'Pomerajte mapu sa dva prsta' },
  site: 'Gradilište',
};

const C = {
  bg: '#f1ebe1', land: '#ebe3d6', green: '#dfe4cf', water: '#c3d5e8', bldg: '#e2d8c8', road: '#ffffff', casing: '#e0d5c3',
  major: '#ecc3b1', text: '#56606c', halo: '#f6f1e8', cobalt: '#2f4f7a', peach: '#d9826a', ink: '#0e131b',
  lam: '#d9cdb8', lamTop: '#efe6d6', sale: '#3d5a80', court: '#c9d3b0', band: '#f7f2ea',
  accO: '#e57f22', accG: '#2f9e4f', kej: '#1c9a97', metro: '#d8372b', adm: '#56606c',
};
const POI = {
  shop: { c: '#c97b5e', cls: ['grocery', 'supermarket', 'convenience', 'bakery'] },
  edu: { c: '#6b7fb3', cls: ['school', 'college', 'kindergarten', 'library'] },
  health: { c: '#b4566b', cls: ['hospital', 'doctors', 'pharmacy', 'dentist', 'clinic'] },
  bus: { c: '#3d5a80', cls: ['bus', 'railway', 'tram'] },
  park: { c: '#7d9363', cls: ['park', 'playground', 'sports', 'stadium', 'swimming'] },
};

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODEL_LIFT = 4.1; // model streets sit ~4 m below the scene origin; bring them to map level
const $ = (s, r = document) => r.querySelector(s);

export function initLokacija() {
  const root = document.getElementById('lokacija');
  if (!root) return;
  const mapEl = $('.lok-map', root);
  let started = false;
  const start = () => { if (started) return; started = true; io.disconnect(); removeEventListener('scroll', near); boot(root, mapEl); };
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) start(); }, { rootMargin: '150% 0px' });
  io.observe(root);
  const near = () => { const r = root.getBoundingClientRect(); if (r.top < innerHeight * 2.5 && r.bottom > -innerHeight) start(); };
  addEventListener('scroll', near, { passive: true }); near();
  const poll = setInterval(() => (started ? clearInterval(poll) : near()), 1000);
}

function loadLib() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  return new Promise((res, rej) => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = ML_CSS; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = ML_JS; s.async = true;
    const timeout = setTimeout(() => rej(new Error('MapLibre timed out')), MAP_TIMEOUT);
    s.onload = () => {
      clearTimeout(timeout);
      if (window.maplibregl) res(window.maplibregl);
      else rej(new Error('MapLibre did not initialize'));
    };
    s.onerror = () => {
      clearTimeout(timeout);
      rej(new Error('MapLibre failed to load'));
    };
    document.head.appendChild(s);
  });
}

async function loadMapJSON(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(MAP_TIMEOUT) });
  if (!response.ok) throw new Error(`Map request failed (${response.status}): ${url}`);
  return response.json();
}

async function waitForBasemap(map) {
  let timeout;
  try {
    await Promise.race([
      map.once('load'),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Map timed out')), MAP_TIMEOUT);
      }),
    ]);
    // MapLibre can fire load even when all the vector tiles failed.
    if (!map.queryRenderedFeatures().some((feature) => feature.source === 'openmaptiles')) {
      throw new Error('OpenFreeMap returned no visible map features');
    }
  } finally {
    clearTimeout(timeout);
  }
}

function restyle(style) {
  const name = ['coalesce', ['get', RU ? 'name:ru' : 'name:sr-Latn'], ['get', 'name:latin'], ['get', 'name']];
  for (const L of style.layers) {
    const sl = L['source-layer'] || '', id = L.id;
    L.paint = L.paint || {}; L.layout = L.layout || {};
    if (L.type === 'background') L.paint['background-color'] = C.bg;
    else if (L.type === 'fill') {
      if (sl === 'water') L.paint['fill-color'] = C.water;
      else if (sl === 'park' || sl === 'landcover') L.paint['fill-color'] = C.green;
      else if (sl === 'landuse') L.paint['fill-color'] = C.land;
      else if (sl === 'building') { L.paint['fill-color'] = C.bldg; L.paint['fill-outline-color'] = '#d6cab6'; }
      else if (sl === 'aeroway') L.paint['fill-color'] = '#e4dccd';
    } else if (L.type === 'line') {
      if (sl === 'waterway') L.paint['line-color'] = C.water;
      else if (sl === 'transportation') {
        if (/casing|outline/.test(id)) L.paint['line-color'] = C.casing;
        else if (/motorway|trunk/.test(id)) L.paint['line-color'] = C.major;
        else if (/rail/.test(id)) L.paint['line-color'] = '#d3c8b6';
        else L.paint['line-color'] = C.road;
      } else if (sl === 'boundary') L.paint['line-color'] = '#cbbfae';
    } else if (L.type === 'symbol') {
      if (L.layout['text-field']) L.layout['text-field'] = name;
      L.paint['text-color'] = /water/.test(id) ? '#6b84a3' : C.text;
      L.paint['text-halo-color'] = C.halo;
    }
  }
  return style;
}

const circle = ([lng, lat], m, n = 96) => {
  const out = [], kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110574;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; out.push([lng + (Math.cos(a) * m) / kx, lat + (Math.sin(a) * m) / ky]); }
  return out;
};
const bboxOf = (pts) => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]);

async function boot(root, mapEl) {
  let ml, style, D, map;
  try {
    [ml, style, D] = await Promise.all([
      loadLib(),
      loadMapJSON(STYLE),
      loadMapJSON(new URL('../data/lokacija.json?v=6', import.meta.url)),
    ]);
    const touch = matchMedia('(pointer: coarse)').matches;
    map = new ml.Map({
      container: mapEl, style: restyle(style), center: D.block, zoom: 11.2, attributionControl: false,
      // One finger scrolls the page. Two fingers pan or zoom the map.
      scrollZoom: false, cooperativeGestures: touch, touchZoomRotate: touch, touchPitch: false, doubleClickZoom: !touch,
      pitchWithRotate: !touch, dragRotate: !touch, maxPitch: 65, fadeDuration: 0,
      locale: { 'CooperativeGesturesHandler.MobileHelpText': T.coop.MobileHelpText },
    });
    if (touch) map.touchZoomRotate.disableRotation();
    await waitForBasemap(map);
  } catch (error) {
    root.classList.add('is-offline');
    map?.remove();
    console.warn('[lokacija]', error);
    return;
  }
  const font = (style.layers.find((l) => l.layout && l.layout['text-font']) || {}).layout?.['text-font'] || ['Noto Sans Regular'];
  map.addControl(new ml.AttributionControl({ compact: true, customAttribution: 'PGD Lakat krivina' }), 'bottom-right');
  map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-right');
  window.__lok = map;
  root.classList.add('is-ready');

  /* ---------- sources & layers ---------- */
  const geo = D.geo;
  const lams = { type: 'FeatureCollection', features: geo.features.filter((f) => f.properties.kind === 'lam' || f.properties.kind === 'annex') };
  map.addSource('lk-site', { type: 'geojson', data: geo });
  map.addSource('lk-lams', { type: 'geojson', data: lams });
  const hull = geo.features.find((f) => f.properties.kind === 'band').geometry.coordinates[0];
  map.addSource('lk-hull', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [hull] } } });
  const iso = [500, 1000, 2000];
  map.addSource('lk-iso', { type: 'geojson', data: { type: 'FeatureCollection', features: iso.map((m) => ({ type: 'Feature', properties: { m }, geometry: { type: 'LineString', coordinates: circle(D.block, m) } })) } });
  map.addSource('lk-routes', { type: 'geojson', lineMetrics: true, data: { type: 'FeatureCollection', features: Object.entries(D.routes).map(([id, c]) => ({ type: 'Feature', properties: { id }, geometry: { type: 'LineString', coordinates: c } })) } });
  map.addSource('lk-kej', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: D.kej || [] } } });
  const acc = (D.access && D.access.routes) || [];
  map.addSource('lk-acc', { type: 'geojson', data: { type: 'FeatureCollection', features: acc.map((r) => ({ type: 'Feature', properties: { c: r.c, d: r.d }, geometry: { type: 'LineString', coordinates: r.p } })) } });

  const firstSym = (map.getStyle().layers.find((l) => l.type === 'symbol') || {}).id;
  const add = (l, before = firstSym) => map.addLayer(l, before);
  add({ id: 'lk-iso', type: 'line', source: 'lk-iso', paint: { 'line-color': C.cobalt, 'line-width': 1.2, 'line-dasharray': [2, 3], 'line-opacity': 0 } });
  add({ id: 'lk-hull', type: 'fill', source: 'lk-hull', paint: { 'fill-color': C.cobalt, 'fill-opacity': 0 } });
  add({ id: 'lk-hull-line', type: 'line', source: 'lk-hull', paint: { 'line-color': C.cobalt, 'line-width': 2, 'line-dasharray': [1.5, 1.5], 'line-opacity': 0 } });
  add({ id: 'lk-band', type: 'fill', source: 'lk-site', filter: ['==', ['get', 'kind'], 'band'], paint: { 'fill-color': C.band, 'fill-opacity': 0 } });
  add({ id: 'lk-court', type: 'fill', source: 'lk-site', filter: ['==', ['get', 'kind'], 'court'], paint: { 'fill-color': C.court, 'fill-opacity': 0 } });
  add({ id: 'lk-foot', type: 'fill', source: 'lk-lams', paint: { 'fill-color': ['case', ['==', ['get', 'sale'], true], C.sale, '#cdbfa6'], 'fill-opacity': 0 } });
  add({ id: 'lk-sale-ring', type: 'line', source: 'lk-lams', filter: ['==', ['get', 'sale'], true], paint: { 'line-color': C.cobalt, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 2, 18, 6], 'line-blur': 2, 'line-opacity': 0 } });
  add({ id: 'lk-route-casing', type: 'line', source: 'lk-routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7, 'line-opacity': 0 } });
  add({ id: 'lk-route', type: 'line', source: 'lk-routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-width': 3.5, 'line-gradient': grad(0) } });
  // Danube promenade (Zemunski kej) and the vehicle access routes: orange from the motorway / T-6, green from Ratarski put
  add({ id: 'lk-kej', type: 'line', source: 'lk-kej', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': C.kej, 'line-width': 3.5, 'line-dasharray': [2, 1.4], 'line-opacity': 0, 'line-width-transition': { duration: 300 } } });
  const accC = ['match', ['get', 'c'], 'o', C.accO, C.accG];
  add({ id: 'lk-acc-casing', type: 'line', source: 'lk-acc', filter: ['==', ['get', 'd'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 8, 18, 14], 'line-opacity': 0 } });
  add({ id: 'lk-acc', type: 'line', source: 'lk-acc', filter: ['==', ['get', 'd'], 0], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': accC, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 5, 18, 10], 'line-opacity': 0 } });
  add({ id: 'lk-acc-d', type: 'line', source: 'lk-acc', filter: ['==', ['get', 'd'], 1], paint: { 'line-color': accC, 'line-width': ['interpolate', ['linear'], ['zoom'], 15, 4, 18, 8], 'line-dasharray': [1.2, 1], 'line-opacity': 0 } });
  map.addLayer({ id: 'lk-acc-arrow', type: 'symbol', source: 'lk-acc', filter: ['==', ['get', 'd'], 0], layout: { visibility: 'none', 'symbol-placement': 'line', 'symbol-spacing': 60, 'text-field': '›', 'text-font': font, 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 17, 18, 30], 'text-keep-upright': false, 'text-allow-overlap': true, 'text-ignore-placement': true, 'text-offset': [0, -0.08] },
    paint: { 'text-color': '#fff' } });
  map.addLayer({ id: 'lk-ext', type: 'fill-extrusion', source: 'lk-lams', paint: {
    'fill-extrusion-color': ['case', ['==', ['get', 'sale'], true], C.sale, ['==', ['get', 'kind'], 'annex'], '#e4d9c6', C.lam], 'fill-extrusion-height': 0, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.94,
    'fill-extrusion-vertical-gradient': true } });
  for (const [k, p] of Object.entries(POI)) {
    map.addLayer({ id: 'lk-poi-' + k, type: 'circle', source: 'openmaptiles', 'source-layer': 'poi', minzoom: 12.5,
      filter: ['in', ['get', 'class'], ['literal', p.cls]], layout: { visibility: 'none' },
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 3.5, 16, 6], 'circle-color': p.c, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
    map.addLayer({ id: 'lk-poit-' + k, type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi', minzoom: 14.5,
      filter: ['in', ['get', 'class'], ['literal', p.cls]],
      layout: { visibility: 'none', 'text-field': ['coalesce', ['get', RU ? 'name:ru' : 'name:sr-Latn'], ['get', 'name:latin'], ['get', 'name']], 'text-font': font, 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-max-width': 9, 'text-optional': true },
      paint: { 'text-color': p.c, 'text-halo-color': C.halo, 'text-halo-width': 1.4 } });
  }

  /* ---------- HTML markers ---------- */
  const mk = (cls, html, ll, anchor = 'center') => {
    const el = document.createElement('div'); el.className = 'lok-mk ' + cls; el.innerHTML = html;
    const m = new ml.Marker({ element: el, anchor }).setLngLat(ll).addTo(map); return { el, m };
  };
  const pin = mk('lok-pin', `<span class="lok-pin-dot"></span><span class="lok-pin-t">${T.project}</span>`, D.block, 'bottom');
  const dests = D.dest.map((d) => ({ ...d, ...mk('lok-dest' + (d.id === 'kej' ? ' is-kej' : ''), `<b>${d.lbl || `${d.min} ${T.min}`}</b><span>${T.dest[d.id]}</span>`, d.ll, 'bottom') }));
  // ring labels sit on the east side, clear of the project pin above and the metro below
  const isoL = iso.map((m) => mk('lok-iso-t', T.ring(m), [D.block[0] + m / (111320 * Math.cos(D.block[1] * Math.PI / 180)), D.block[1]], 'center'));
  // planned metro station, the two garage gates (P) and the numbered nearby places
  const metroM = D.metro ? mk('lok-metro', `<i>M</i><span>${T.metro}</span>`, D.metro.ll) : null;
  const gates = ((D.access && D.access.gates) || []).map((g) => mk('lok-gate is-g' + g.n, `<span>${T.gate(g.n, g.garage)}</span><b>P</b>`, g.ll));
  let nn = 0;
  const near = (D.near || []).map((p) => ({ ...p, no: p.is === 'metro' ? 'M' : String(++nn), name: RU ? p.ru : p.sr }));
  const nearM = near.filter((p) => p.ll).map((p) => ({ p, ...mk('lok-nr is-' + p.cat, `<b>${p.no}</b><span>${p.name} · ${p.d}</span>`, p.ll) }));
  // markers float at the height of what they mark (passage openings, roofs) so the 3D model does not swallow them
  const ALT = { garage: 2, car: 2, lam: 42 };
  const ICON = {
    walk: '<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="M10.5 22l1.6-7-2.6-2.4V8.5l3.4-1.2 2.4 3.2 3 .9M9.5 12.6 8 16.5H5"/></svg>',
    garage: '<svg viewBox="0 0 24 24"><path d="M7 20V5h6a4 4 0 0 1 0 8H7"/></svg>',
    car: '<svg viewBox="0 0 24 24"><path d="M4 16v-4l2-5h12l2 5v4zM4 16v2M20 16v2M4 12h16"/></svg>',
    kids: '<svg viewBox="0 0 24 24"><circle cx="12" cy="6" r="3"/><path d="M6 21l2-8h8l2 8M8 13 5 10M16 13l3-3"/></svg>',
  };
  // passages are drawn as glowing walkways inside the 3D model layer (see addModel); this only toggles them
  let passOn = false; const showPaths = (on) => { passOn = on; if (L3 && L3.setPass) L3.setPass(on); };
  const ptsM = D.points.map((p) => ({ ...mk('lok-pt is-' + p.t, `<span class="lok-pt-tag"><i>${ICON[p.t]}</i><em>${T.pts[p.t]}</em></span><span class="lok-pt-stem"></span><span class="lok-pt-dot"></span>`, p.ll, 'bottom'), alt: 0, ll: p.ll, pt: true }));
  const lamM = Object.entries(D.labels).filter(([n]) => n === '5' || n === '6').map(([n, ll]) => {
    const sale = n === '5' || n === '6';
    const o = mk('lok-lam' + (sale ? ' is-sale' : ''), sale ? `<button type="button" data-lam="${n}" title="${T.sale} · ${T.pick}"><b>L${n}</b><span>→</span></button>` : `<b>${n}</b>`, ll);
    return { ...o, alt: ALT.lam, ll };
  });
  const lifted = lamM.concat(ptsM);
  let moving = false, want3 = false;
  const setPts = () => { const on = want3 && !moving; show(lamM, on); show(ptsM, on); if (on) place3d(); };
  map.on('movestart', () => { moving = true; setPts(); });
  map.on('moveend', () => { moving = false; setPts(); });
  const place3d = () => {
    const tr = map.transform; if (!tr.customLayerMatrix || !(map.getPitch() > 5)) { lifted.forEach((o) => o.m.setOffset([0, 0])); return; }
    const M = tr.customLayerMatrix(), W = map.getCanvas().clientWidth, H = map.getCanvas().clientHeight;
    const proj = (mc, z) => { const x = mc.x, y = mc.y; const cx = M[0] * x + M[4] * y + M[8] * z + M[12], cy = M[1] * x + M[5] * y + M[9] * z + M[13], cw = M[3] * x + M[7] * y + M[11] * z + M[15]; return [(cx / cw + 1) / 2 * W, (1 - cy / cw) / 2 * H]; };
    const placed = [];
    lifted.forEach((o) => {
      if (!o.el.classList.contains('is-on')) return;
      const mc = ml.MercatorCoordinate.fromLngLat(o.ll, 0), s = mc.meterInMercatorCoordinateUnits();
      const g = proj(mc, 0), a = proj(mc, o.alt * s);
      const p = [a[0], a[1]];
      if (o.pt) { const st = W < 760 ? 34 : 48; let lift = 0; for (let k = 0; k < 12; k++) { const ty = p[1] - st - lift; if (!placed.some((q) => Math.abs(q[0] - p[0]) < (q[2] || 60) + 60 && Math.abs(q[1] - ty) < 32)) break; lift += 16; } o.el.style.setProperty('--lift', lift + 'px'); placed.push([p[0], p[1] - st - lift, 60]); o.m.setOffset([0, 0]); return; }
      for (let k = 0; k < 8; k++) {
        const q = placed.find((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) < 40); if (!q) break;
        let vx = p[0] - q[0], vy = p[1] - q[1], L = Math.hypot(vx, vy); if (L < 1) { vx = 1; vy = 0; L = 1; }
        p[0] += (vx / L) * 24; p[1] += (vy / L) * 24;
      }
      const occ = !o.pt && L3 && L3.occluded ? L3.occluded(o.ll, o.alt) : false;
      o.el.classList.toggle('is-occ', occ);
      if (!occ) placed.push(p);
      const dx = p[0] - g[0], dy = p[1] - g[1];
      o.m.setOffset([dx, dy]);
    });
  };
  root.querySelectorAll('.lok-mk [data-lam], [data-lok-book]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); goBook(+(b.dataset.lam || b.dataset.lokBook)); }));
  map.on('click', 'lk-ext', (e) => { const f = e.features[0]; if (f && f.properties.sale) goBook(f.properties.n); });
  map.on('mouseenter', 'lk-ext', (e) => { if (e.features[0]?.properties.sale) map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'lk-ext', () => { map.getCanvas().style.cursor = ''; });

  /* ---------- the real project model (shared with block 01) on the map ---------- */
  // The 3D block's scene is georeferenced: origin 44.850711 N, 20.372118 E, +x east, -z north, metres.
  const ORIGIN = [20.372118, 44.850711];
  let modelOn = false, modelP = null, L3 = null;
  const addModel = () => modelP || (modelP = (async () => {
    const THREE = await import('three');
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    let src = null;
    if (!(window.__kv && window.__kv.model) && window.__kvStart) window.__kvStart();
    for (let i = 0; i < 300 && !(src = window.__kv && window.__kv.model); i++) await new Promise((r) => setTimeout(r, 200));
    if (!src) throw new Error('3D model not ready');
    const mc = ml.MercatorCoordinate.fromLngLat(ORIGIN, 0), s = mc.meterInMercatorCoordinateUnits();
    const base = new THREE.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new THREE.Vector3(s, -s, s)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    const lift = new THREE.Matrix4().makeTranslation(0, MODEL_LIFT, 0);
    const kvData = window.__kv && window.__kv.data;
    const KX0 = 111320 * Math.cos(ORIGIN[1] * Math.PI / 180), KY0 = 110574;
    const toModel = (ll, alt) => new THREE.Vector3((ll[0] - ORIGIN[0]) * KX0, alt - MODEL_LIFT, -(ll[1] - ORIGIN[1]) * KY0);
    const inPolyM = (x, z, P, tol) => {
      let c = false, d = Infinity;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xi, zi] = P[i], [xj, zj] = P[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
        const ex = xi - xj, ez = zi - zj, L = ex * ex + ez * ez || 1; let t = ((x - xj) * ex + (z - zj) * ez) / L; t = Math.max(0, Math.min(1, t));
        d = Math.min(d, Math.hypot(x - xj - t * ex, z - zj - t * ez));
      }
      return c || d < tol;
    };
    const GROUND = /^(paving|lawn|curb|asphalt|asphalt2|concrete|walk|courtyard)$/;
    const layer = {
      id: 'lk-model', type: 'custom', renderingMode: '3d',
      onAdd(m, gl) {
        this.map = m; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.M = new THREE.Matrix4(); this.Mi = new THREE.Matrix4();
        this.r = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
        this.r.autoClear = false; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.r.outputColorSpace = THREE.SRGBColorSpace;
        const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.55;
        this.scene.add(new THREE.HemisphereLight(0xe3ecf5, 0x8f8576, 1.1));
        const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(-55, 62, 56); this.scene.add(sun);
        // the map's bright room environment turns mirror glass into white glare: calmer glass on the map only
        const glassM = new THREE.MeshStandardMaterial({ color: 0x46566a, roughness: 0.32, metalness: 0.2, envMapIntensity: 0.35 });
        const shopM = new THREE.MeshStandardMaterial({ color: 0x6a5c4c, roughness: 0.4, metalness: 0.1, emissive: 0xffd2a0, emissiveIntensity: 0.25, envMapIntensity: 0.3 });
        const prep = (root) => root.traverse((o) => {
          if (!o.isMesh) return; o.castShadow = false; o.receiveShadow = false;
          const c = o.userData.cat || o.name || '';
          if (c === 'shopglass') o.material = shopM; else if (/^glass/.test(c)) o.material = glassM;
        });
        let g = src.clone(true); prep(g); g.matrixAutoUpdate = false; g.matrix.copy(lift); g.updateMatrixWorld(true); this.scene.add(g);

        // occlusion proxies: the eight lamellas and the annex as plain prisms
        this.proxies = [];
        if (kvData) {
          const prism = (P, y0, h) => { const sh = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))); const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0); return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); };
          Object.values(kvData.bars).forEach((b) => { const pr = prism(b.p, -0.8, 36.5); pr.userData.poly = b.p; this.proxies.push(pr); });
          if (kvData.annex) this.proxies.push(prism(kvData.annex.p, kvData.court.y, kvData.annex.top - kvData.court.y));
          this.proxies.forEach((p) => p.updateMatrixWorld(true));
        }
        this.rc = new THREE.Raycaster();

        // passages: a glowing walkway with marching chevrons from the street, through the passage, into the courtyard
        const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const x2 = cv.getContext('2d');
        x2.fillStyle = 'rgba(111,160,82,0.85)'; x2.fillRect(0, 0, 128, 64);
        x2.strokeStyle = '#ffffff'; x2.lineWidth = 9; x2.lineCap = 'round'; x2.lineJoin = 'round';
        x2.beginPath(); x2.moveTo(44, 14); x2.lineTo(76, 32); x2.lineTo(44, 50); x2.stroke();
        const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
        const passMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, toneMapped: false });
        this.pass = new THREE.Group(); this.scene.add(this.pass);
        const buildPass = (ground) => {
          if (!kvData) return; this.pass.clear();
          const rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0), o3 = new THREE.Vector3();
          const hAt = (x, z, prev) => { rc.set(o3.set(x, 14, z), dn); rc.far = 30; const h = rc.intersectObjects(ground, false)[0]; return h ? h.point.y : prev; }; // world y
          const cc = kvData.court.c;
          kvData.passages.forEach((ps) => {
            const [px, pz] = ps.c, dx = px - cc[0], dz = pz - cc[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
            const pts = []; let y = 2;
            for (let t = 26; t >= -24; t -= 1) { const x = px + ux * t, z = pz + uz * t; y = hAt(x, z, y); pts.push([x, y + 0.18, z, 26 - t]); }
            const pos = [], uv = [], idx = [], W = 2.6;
            pts.forEach(([x, yy, z, s2], i) => { pos.push(x + nx * W, yy, z + nz * W, x - nx * W, yy, z - nz * W); uv.push(s2 / 5, 1, s2 / 5, 0); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
            const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
            const mesh = new THREE.Mesh(geo, passMat); mesh.renderOrder = 5; this.pass.add(mesh);
          });
        };
        const groundOf = (root) => { const a = []; root.traverse((o) => { if (o.isMesh && GROUND.test(o.userData.cat || o.name || '')) a.push(o); }); return a; };
        let tick = 0, on = false;
        this.setPass = (v) => {
          on = v; clearInterval(tick);
          if (v && !RM) { let last = performance.now(); tick = setInterval(() => { const now = performance.now(); tex.offset.x -= (now - last) / 1000 * 0.9; last = now; m.triggerRepaint(); }, 40); }
          passMat.opacity = v ? 1 : 0; if (this.signs) this.signs.visible = false; m.triggerRepaint();
        };
        // is a map point hidden behind a lamella for the current camera?
        this.occluded = (ll, alt) => {
          if (!this.proxies.length) return false;
          const P = toModel(ll, alt), ndc = P.clone().applyMatrix4(this.M);
          if (ndc.z > 1) return false;
          const near = new THREE.Vector3(ndc.x, ndc.y, -1).applyMatrix4(this.Mi);
          const dir = P.clone().sub(near), d = dir.length(); dir.normalize();
          this.rc.set(near, dir); this.rc.far = d - 2;
          // a point sitting on/under its own building (an entrance in the facade) is not hidden by that building
          const own = (mesh) => { const bb = mesh.geometry.boundingBox || (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox); return P.x > bb.min.x - 3 && P.x < bb.max.x + 3 && P.z > bb.min.z - 3 && P.z < bb.max.z + 3 && mesh.userData.poly && inPolyM(P.x, P.z, mesh.userData.poly, 4); };
          return this.rc.intersectObjects(this.proxies.filter((q) => !own(q)), false).length > 0;
        };
        const addLife = (n = 0) => {
          const Lf = window.__kvLife;
          if (!Lf) { if (n < 100) setTimeout(() => addLife(n + 1), 300); else buildPass(groundOf(g)); return; }
          // the life pass re-materials the courtyard deck and splits off shopfront glass inside the model: re-clone it
          this.scene.remove(g); g = src.clone(true); prep(g); g.matrixAutoUpdate = false; g.matrix.copy(lift); g.updateMatrixWorld(true); this.scene.add(g);
          const lg = Lf.root.clone(true); lg.matrixAutoUpdate = false; lg.matrix.copy(lift); lg.updateMatrixWorld(true);
          lg.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
          this.scene.add(lg);
          buildPass(groundOf(g)); this.placeSigns(groundOf(g)); if (on) this.setPass(true); m.triggerRepaint();
        };
        // entrances as 3D signposts: a coloured disc on the ground at the exact spot, a thin pole and a round sign that
        // turns to the camera. Depth-tested, so a sign behind a lamella is simply hidden by it.
        const SIGN = { garage: ['#2f4f7a', ICON.garage], car: ['#6e5a44', ICON.car], walk: ['#6f8f58', ICON.walk] };
        const iconTex = (color, svg) => {
          const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
          x.beginPath(); x.arc(128, 128, 112, 0, Math.PI * 2); x.fillStyle = color; x.fill(); x.lineWidth = 16; x.strokeStyle = '#ffffff'; x.stroke();
          const d = [...svg.matchAll(/ d="([^"]+)"/g)].map((q) => q[1]), cs = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)];
          x.save(); x.translate(128 - 12 * 5.2, 128 - 12 * 5.2); x.scale(5.2, 5.2); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 2.2; x.lineCap = 'round'; x.lineJoin = 'round';
          d.forEach((p) => x.stroke(new Path2D(p))); cs.forEach((q) => { x.beginPath(); x.arc(+q[1], +q[2], +q[3], 0, Math.PI * 2); x.fill(); });
          x.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
        };
        this.signs = new THREE.Group(); this.scene.add(this.signs); this.heads = [];
        const poleM = new THREE.MeshBasicMaterial({ color: 0x3a3d42 });
        const pts = D.points.map((p) => ({ t: p.t, P: toModel(p.ll, 0) }));
        // passages: the sign stands at the street end of the walkway
        if (kvData) {
          const cc = kvData.court.c;
          pts.forEach((p) => { if (p.t !== 'walk') return; const dx = p.P.x - cc[0], dz = p.P.z - cc[1], L = Math.hypot(dx, dz) || 1; p.P.x += dx / L * 20; p.P.z += dz / L * 20; });
        }
        const groundY = (x, z, list) => { const rc = new THREE.Raycaster(new THREE.Vector3(x, 14, z), new THREE.Vector3(0, -1, 0), 0, 30); const h = rc.intersectObjects(list, false)[0]; return h ? h.point.y : 2; }; // world y (model is lifted)
        this.placeSigns = (ground) => {
          this.signs.clear(); this.heads.length = 0;
          for (const p of pts) {
            const [color, svg] = SIGN[p.t] || SIGN.walk; const y = groundY(p.P.x, p.P.z, ground);
            const disc = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.6, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
            disc.rotation.x = -Math.PI / 2; disc.position.set(p.P.x, y + 0.2, p.P.z); disc.renderOrder = 6; this.signs.add(disc);
            const H = 11;
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, H, 6), poleM); pole.position.set(p.P.x, y + H / 2, p.P.z); this.signs.add(pole);
            const head = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), new THREE.MeshBasicMaterial({ map: iconTex(color, svg), transparent: true, toneMapped: false }));
            head.position.set(p.P.x, y + H + 2.6, p.P.z); head.userData.base = new THREE.Vector3(p.P.x, y + H, p.P.z); head.userData.pole = pole; head.userData.disc = disc; head.renderOrder = 7; this.signs.add(head); this.heads.push(head);
          }
        };
        this.placeSigns(groundOf(g));
        addLife();
        window.__lokL3 = this;
        L3 = this; if (passOn) this.setPass(true);
      },
      render(gl, matrix) {
        this.cam.projectionMatrix = new THREE.Matrix4().fromArray(matrix).multiply(base);
        this.M.copy(this.cam.projectionMatrix).multiply(lift); this.Mi.copy(this.M).invert();
        if (this.heads && this.heads.length) {
          const inv = this.cam.projectionMatrix.clone().invert();
          const a = new THREE.Vector3(0, 0, -1).applyMatrix4(inv), b = new THREE.Vector3(0, 0, 1).applyMatrix4(inv);
          const eye = a; // near-plane centre ≈ camera position
          const right = new THREE.Vector3(1, 0, -1).applyMatrix4(inv).sub(a).normalize();
          const W = this.map.getCanvas().clientWidth, PM = this.cam.projectionMatrix, q0 = new THREE.Vector3(), q1 = new THREE.Vector3();
          this.heads.forEach((h) => {
            // constant on-screen size (~40 px) whatever the zoom
            const base0 = h.userData.base; q0.copy(base0).applyMatrix4(PM); q1.copy(base0).add(right).applyMatrix4(PM);
            const pxm = Math.max(1e-3, Math.abs(q1.x - q0.x) * W / 2), k = THREE.MathUtils.clamp(40 / (pxm * 6.4), 0.5, 8);
            h.scale.setScalar(k); h.position.set(base0.x, base0.y + 3.2 * k, base0.z); h.lookAt(eye);
            if (h.userData.pole) { h.userData.pole.scale.set(Math.max(1, k * 0.6), 1, Math.max(1, k * 0.6)); }
            if (h.userData.disc) h.userData.disc.scale.setScalar(Math.min(4, Math.max(1, k * 0.7)));
          });
        }
        this.r.resetState(); this.r.render(this.scene, this.cam);
      },
    };
    map.addLayer(layer, 'lk-ext');
    modelOn = true; root.classList.add('has-model'); applyComplex();
  })().catch((e) => { console.warn('[lokacija] model', e); modelP = null; }));

  /* ---------- state ---------- */
  let step = 0, done = 'built', cats = new Set(Object.keys(POI)), routeT = 0, routeAnim = 0, active = null;
  const show = (list, on) => list.forEach((o) => o.el.classList.toggle('is-on', on));
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  const op = (id, prop, v) => map.getLayer(id) && map.setPaintProperty(id, prop, v);
  function grad(t) {
    if (t >= 1) return ['interpolate', ['linear'], ['line-progress'], 0, C.cobalt, 1, C.cobalt];
    const a = Math.max(0.0001, t);
    return ['interpolate', ['linear'], ['line-progress'], 0, C.cobalt, a, C.cobalt, Math.min(1, a + 0.0001), 'rgba(47,79,122,0)'];
  }
  const drawRoutes = (on) => {
    cancelAnimationFrame(routeAnim);
    op('lk-route-casing', 'line-opacity', on ? 0.9 : 0);
    if (!on) { op('lk-route', 'line-gradient', grad(0)); routeT = 0; return; }
    if (RM) { op('lk-route', 'line-gradient', grad(1)); return; }
    const t0 = performance.now() - routeT * 1800;
    const tick = (now) => { routeT = Math.min(1, (now - t0) / 1800); const e = 1 - Math.pow(1 - routeT, 3); op('lk-route', 'line-gradient', grad(e)); if (routeT < 1) routeAnim = requestAnimationFrame(tick); };
    routeAnim = requestAnimationFrame(tick);
  };
  const highlight = (id) => {
    op('lk-route', 'line-width', id ? ['case', ['==', ['get', 'id'], id], 5.5, 2.5] : 3.5);
    op('lk-kej', 'line-width', id === 'kej' ? 6 : 3.5);
    dests.forEach((d) => d.el.classList.toggle('is-active', d.id === id));
    root.querySelectorAll('[data-lok-dest]').forEach((b) => b.classList.toggle('is-active', b.dataset.lokDest === id));
  };
  let grow = 0;
  const extrude = (on) => {
    cancelAnimationFrame(grow);
    const target = on ? 1 : 0, from = extrude.k ?? 0;
    const set = (k) => { extrude.k = k; op('lk-ext', 'fill-extrusion-height', ['*', ['get', 'h'], k]); };
    if (RM) return set(target);
    const t0 = performance.now();
    const tick = (now) => { const t = Math.min(1, (now - t0) / 1300), e = 1 - Math.pow(1 - t, 3); set(from + (target - from) * e); if (t < 1) grow = requestAnimationFrame(tick); };
    grow = requestAnimationFrame(tick);
  };
  const applyComplex = () => {
    const built = done === 'built';
    // step 3 is the vehicle-access plan (always the finished complex); step 4 is the 3D model view (no HTML step uses it now)
    const s2 = step === 2, sa = step === 3, s3 = step === 4;
    op('lk-hull', 'fill-opacity', s2 && !built ? 0.08 : 0);
    op('lk-hull-line', 'line-opacity', step === 1 || (s2 && !built) ? 0.9 : 0);
    const real = modelOn && built && s3;
    op('lk-band', 'fill-opacity', ((built && step >= 2) || sa) && !real ? 0.95 : 0);
    op('lk-court', 'fill-opacity', ((built && step >= 2) || sa) && !real ? 0.9 : 0);
    op('lk-foot', 'fill-opacity', (built && s2) || sa ? 0.85 : 0);
    extrude(built && s3 && !modelOn);
    vis('lk-model', real); op('lk-sale-ring', 'line-opacity', real ? 0.9 : 0);
    if (s3 && built && !modelOn) addModel();
    want3 = built && s3; setPts(); showPaths(built && s3);
    pin.el.classList.toggle('is-site', !built && s2);
    pin.el.querySelector('.lok-pin-t').textContent = !built && s2 ? T.site : T.project;
    root.querySelectorAll('[data-lok-when]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lokWhen === done)));
  };
  const applyCats = () => {
    for (const k of Object.keys(POI)) { const on = step === 2 && cats.has(k); vis('lk-poi-' + k, on); vis('lk-poit-' + k, on); }
    nearM.forEach((o) => o.el.classList.toggle('is-on', step === 2 && (o.p.cat === 'adm' || cats.has(o.p.cat))));
    root.querySelectorAll('.lok-near-list li[data-cat]').forEach((li) => li.classList.toggle('is-off', li.dataset.cat !== 'adm' && !cats.has(li.dataset.cat)));
    root.querySelectorAll('[data-lok-cat]').forEach((b) => b.setAttribute('aria-pressed', String(cats.has(b.dataset.lokCat))));
  };

  const narrow = () => innerWidth < 760;
  const pad = () => narrow() ? { top: 120, bottom: Math.round(innerHeight * 0.5), left: 70, right: 70 } : { top: 90, bottom: 60, left: Math.min(520, innerWidth * 0.38), right: 70 };
  const camFor = (s) => {
    if (s === 1) {
      const all = [D.block, ...D.dest.map((d) => d.ll), ...Object.values(D.routes).flat()];
      const b = bboxOf(all);
      return map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad(), bearing: 0, pitch: 0 });
    }
    const p = pad();
    if (s === 2) {
      // the 2 km ring and the numbered places around it
      const b = bboxOf([...circle(D.block, 2000, 24), ...near.filter((q) => q.ll).map((q) => q.ll)]);
      return map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: p, bearing: 0, pitch: 0 });
    }
    if (s === 3) {
      // both gates, the roads they are reached from and the planned metro station
      const b = bboxOf([...(D.access.gates || []).map((g) => g.ll), D.metro.ll, [20.3702, 44.8519], [20.3747, 44.8519], [20.3731, 44.8467]]);
      return map.cameraForBounds([[b[0], b[1]], [b[2], b[3]]], { padding: p, bearing: 0, pitch: 0, maxZoom: 17.2 });
    }
    return { center: D.block, zoom: narrow() ? 16.4 : 17.3, pitch: 58, bearing: -38, padding: p };
  };
  const go = (s, instant) => {
    const c = camFor(s); if (!c) return;
    map.stop();
    if (instant || RM) map.jumpTo(c); else map.flyTo({ ...c, duration: s === 4 || step === 4 ? 2200 : 1800, essential: false, curve: 1.3 });
  };
  const setStep = (s, instant) => {
    if (s === step && !instant) return;
    const prev = step; step = s; root.dataset.step = String(s);
    go(s, instant);
    drawRoutes(s === 1); show(dests, s === 1);
    if (s !== 1) { active = null; highlight(null); }
    op('lk-iso', 'line-opacity', s === 2 ? 0.55 : 0); show(isoL, s === 2);
    op('lk-kej', 'line-opacity', s === 1 || s === 2 ? 0.95 : 0);
    ['lk-acc', 'lk-acc-d'].forEach((id) => op(id, 'line-opacity', s === 3 ? 1 : 0)); op('lk-acc-casing', 'line-opacity', s === 3 ? 0.95 : 0); vis('lk-acc-arrow', s === 3);
    if (metroM) { show([metroM], s === 2 || s === 3); metroM.el.classList.toggle('is-lbl', s === 3); }
    show(gates, s === 3);
    pin.el.classList.toggle('is-on', s === 1 || s === 2);
    if (s === 4 && prev !== 4) done = 'built';
    applyComplex(); applyCats();
  };

  /* ---------- UI ---------- */
  root.querySelectorAll('[data-lok-dest]').forEach((b) => {
    b.addEventListener('mouseenter', () => step === 1 && highlight(b.dataset.lokDest));
    b.addEventListener('mouseleave', () => step === 1 && highlight(active));
    b.addEventListener('click', () => {
      const d = D.dest.find((x) => x.id === b.dataset.lokDest); if (!d || step !== 1) return;
      active = active === d.id ? null : d.id;
      highlight(active);
      if (active) { const bb = bboxOf([D.block, d.ll, ...(D.routes[d.id] || []), ...(d.id === 'kej' ? D.kej : [])]); map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: pad(), duration: RM ? 0 : 1200, maxZoom: 13.5 }); } else go(1);
    });
  });
  root.querySelectorAll('[data-lok-cat]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.lokCat; if (cats.has(k) && cats.size === Object.keys(POI).length) { cats = new Set([k]); } else if (cats.has(k)) cats.delete(k); else cats.add(k);
    if (!cats.size) cats = new Set(Object.keys(POI));
    applyCats();
  }));
  root.querySelectorAll('[data-lok-when]').forEach((b) => b.addEventListener('click', () => { done = b.dataset.lokWhen; applyComplex(); }));
  root.querySelector('[data-lok-reset]')?.addEventListener('click', () => go(step || 1));
  // «Šta je u blizini»: the numbered list in the step-2 card; hovering a row lights its marker
  const nl = $('.lok-near-list', root);
  if (nl && near.length) {
    nl.innerHTML = [...new Set(near.map((p) => p.cat))].map((c) => `<li class="lok-near-h" data-cat="${c}">${T.cat[c]}</li>` + near.filter((p) => p.cat === c)
      .map((p) => `<li data-cat="${c}" data-no="${p.no}"><i class="is-${p.is === 'metro' ? 'metro' : c}">${p.no}</i><span>${p.name}</span><em>${p.d}</em></li>`).join('')).join('');
    nl.querySelectorAll('li[data-no]').forEach((li) => {
      const o = li.dataset.no === 'M' ? metroM : nearM.find((q) => q.p.no === li.dataset.no); if (!o) return;
      li.addEventListener('mouseenter', () => o.el.classList.add('is-hot'));
      li.addEventListener('mouseleave', () => o.el.classList.remove('is-hot'));
    });
  }

  const steps = [...root.querySelectorAll('.lok-step')];
  const sio = new IntersectionObserver((es) => {
    const vis2 = es.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (vis2) setStep(+vis2.target.dataset.step);
  }, { threshold: [0.35, 0.6] });
  steps.forEach((s) => sio.observe(s));
  setStep(1, true);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => go(step, true), 200); });
}

function goBook(l) {
  const k = document.getElementById('kvart'); if (!k) return;
  if (window.__lenis) window.__lenis.scrollTo(k, { immediate: true, force: true }); else k.scrollIntoView({ behavior: 'auto' });
  let n = 0;
  const tryOpen = () => { const api = window.__kv && window.__kv.api; if (api && api.openBook) api.openBook(l); else if (n++ < 60) setTimeout(tryOpen, 200); };
  setTimeout(tryOpen, 250);
}
