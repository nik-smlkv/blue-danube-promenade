/* Blue Danube Promenade — vector floor plans (plans/svg/l{L}-f{F}.svg, drawn from the PGD DWG, 1 unit = 1 m)
   and their unit outlines (…-units.json). Shared by the visual picker (vybor.js) and the 3D booking (kvart-book.js).
   The SVG's own labels, compass and side captions are dropped: the modules turn the plan and draw those themselves.

   Orientation (both lamellas use the same plan frame): plan +x points west-north-west, +y north-north-east
   (the 3D model's lamella frame, VX/VZ in kvart-apt.js). North in plan coordinates is NORTH below.
   The courtyard is +x for L5 and +y for L6; the street sides are the opposite ones:
   L5 — Autoput Beograd–Novi Sad (motorway right outside the east facade), L6 — Ratarski put (the industrial lots
   Ratarski put 10a/14a and the road towards the motorway; no named street runs along this facade itself). */
const V = 's1';
export const NORTH = [0.49396429, 0.86948219];
export const COURT = { 5: [1, 0], 6: [0, 1] };
export const SIDES = {
  sr: { court: 'DVORIŠTE', street: { 5: 'AUTOPUT BEOGRAD – NOVI SAD', 6: 'RATARSKI PUT' }, n: 'S', north: 'Sever' },
  ru: { court: 'ДВОР', street: { 5: 'АВТОДОРОГА БЕЛГРАД – НОВИ-САД', 6: 'РАТАРСКИ ПУТ' }, n: 'С', north: 'Север' },
};
const cache = new Map();

export function floorSvg(l, f) {
  const k = `${l}-${f}`;
  if (!cache.has(k)) {
    cache.set(k, Promise.all([
      fetch(`plans/svg/l${l}-f${f}.svg?v=${V}`).then((r) => (r.ok ? r.text() : Promise.reject(r.status))),
      fetch(`plans/svg/l${l}-f${f}-units.json?v=${V}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
    ]).then(([txt, units]) => {
      const doc = new DOMParser().parseFromString(txt, 'image/svg+xml'), svg = doc.documentElement;
      const vb = (svg.getAttribute('viewBox') || '0 0 1 1').split(/[\s,]+/).map(Number);
      for (const id of ['labels', 'meta', 'units', 'north', 'entrance']) { const el = svg.querySelector(`#${id}`); if (el) el.remove(); }
      // group ids → data attributes (two plans may be in the page at once); the hatch pattern id gets a per-floor name
      svg.querySelectorAll('g[id]').forEach((g) => { g.setAttribute('data-fp', g.id); g.removeAttribute('id'); });
      const pid = `fp-hatch-${l}-${f}`;
      let inner = svg.innerHTML.replace(/id="hatch45"/g, `id="${pid}"`).replace(/url\(#hatch45\)/g, `url(#${pid})`);
      inner = inner.replace(/\s+xmlns(:\w+)?="[^"]*"/g, '');
      return { vb, inner, units };
    }).catch(() => null));
  }
  return cache.get(k);
}

// SVG path of one unit (several parts and holes), in plan coordinates shifted by (ox, oy)
export function unitPath(u, ox = 0, oy = 0) {
  const ring = (r) => `M${r.map(([x, y]) => `${(x - ox).toFixed(2)} ${(y - oy).toFixed(2)}`).join('L')}Z`;
  return [...(u.parts || [u.poly]), ...(u.holes || [])].map(ring).join('');
}

// quarter turns (clockwise, y down) that bring the courtyard to the top (landscape) or to the right (portrait)
export const rotQ = (v, k) => { let [x, y] = v; for (let i = 0; i < k; i++) [x, y] = [-y, x]; return [x, y]; };
export function planTurn(l, land) {
  const c = COURT[l] || [1, 0], want = land ? [0, -1] : [1, 0];
  for (let q = 0; q < 4; q++) { const r = rotQ(c, q); if (Math.round(r[0]) === want[0] && Math.round(r[1]) === want[1]) return q; }
  return 0;
}
export const compassSVG = `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="18.5"/><path d="M0 -14 L5 3 L0 0 L-5 3 Z"/><path class="s" d="M0 14 L5 3 L0 0 L-5 3 Z"/></svg>`;
