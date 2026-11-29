/* Prizemlje — fit-out of the commercial units, as a design proposal: every unit and every large space
   (megamarket, sport centre, two kindergartens) gets its own layout with partitions, floor finish, equipment and people.
   Coordinates: layouts work in "zones" — a plan rectangle (metres, PGD plan frame, y down) with a front side
   (shopfront / glazing). Inside a zone x runs along the front, z runs towards it (+z = front), base y = 0, items face +z.
   Output: placements in plan coordinates {kind, params, x, y, dx, dy} (dx, dy = where the item's front points). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- geometry helpers ---------- */
const box = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; };
const cyl = (r0, r1, h, seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(0, h / 2, 0); return g; };
const ball = (r, seg = 7) => new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2));
const T = (g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
function rbox(w, h, d, r = 0.05) { // soft-edged block (upholstery, solid wood)
  r = Math.min(r, w / 2 - 0.005, d / 2 - 0.005, h / 2 - 0.002);
  const s = new THREE.Shape(), x = -w / 2 + r, y = -d / 2 + r, W = w - 2 * r, D = d - 2 * r;
  s.moveTo(x, y - r); s.lineTo(x + W, y - r); s.quadraticCurveTo(x + W + r, y - r, x + W + r, y); s.lineTo(x + W + r, y + D);
  s.quadraticCurveTo(x + W + r, y + D + r, x + W, y + D + r); s.lineTo(x, y + D + r); s.quadraticCurveTo(x - r, y + D + r, x - r, y + D);
  s.lineTo(x - r, y); s.quadraticCurveTo(x - r, y - r, x, y - r);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 2 });
  g.rotateX(-Math.PI / 2); return g;
}
const legs4 = (k, w, d, h, r = 0.018, inset = 0.05) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [k, T(cyl(r, r * 0.8, h, 6), a * (w / 2 - inset), 0, b * (d / 2 - inset))]);
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length) % a.length];
const PROD = ['red', 'orange', 'yellow', 'green', 'blue', 'teal', 'purple', 'pink', 'cream', 'white', 'acc', 'acc2'];
// a shelf row of goods: n packs of mixed height and colour (pal = material keys)
const goods = (w, d, y, pal = PROD, n = 0, hMax = 0.28) => { const p = []; n = n || Math.max(3, Math.round(w / 0.16)); const step = w / n;
  for (let i = 0; i < n; i++) { const h = 0.1 + rnd() * hMax; p.push([pick(pal), T(box(step * 0.86, h, d * (0.7 + rnd() * 0.25)), -w / 2 + step * (i + 0.5), y, 0)]); } return p; };
const bottles = (w, y, z, k = ['wine', 'green', 'cream'], n = 0) => { const p = []; n = n || Math.round(w / 0.09); for (let i = 0; i < n; i++) p.push([pick(k), T(cyl(0.035, 0.035, 0.3, 5), -w / 2 + (i + 0.5) * (w / n), y, z)]); return p; };
const monitor = (x, y, z, ry = 0, w = 0.55) => [['black', T(box(w, w * 0.6, 0.03), x, y + 0.1, z, ry)], ['screen', T(box(w - 0.04, w * 0.6 - 0.04, 0.01), x + Math.sin(ry) * 0.02, y + 0.12, z + Math.cos(ry) * 0.02, ry)], ['black', T(cyl(0.07, 0.09, 0.1, 6), x, y, z, ry)]];
const laptop = (x, y, z, ry = 0) => [['chrome', T(box(0.34, 0.015, 0.24), x, y, z, ry)], ['chrome', T(box(0.34, 0.22, 0.012).rotateX(-0.25), x, y + 0.01, z - 0.12, ry)]];
const chairParts = (seat = 'acc', wood = 'oak') => [[wood, T(box(0.42, 0.03, 0.42), 0, 0.43, 0)], [seat, T(rbox(0.42, 0.05, 0.4, 0.04), 0, 0.46, 0.01)], [wood, T(box(0.42, 0.34, 0.03), 0, 0.5, -0.19)], ...legs4(wood, 0.42, 0.42, 0.43, 0.014, 0.03)];
const person = (k, h = 1.72, sit = false) => {
  const s = h / 1.72, leg = sit ? 0 : 0.82 * s, y0 = sit ? 0.42 : 0;
  const p = [[k, T(cyl(0.16 * s, 0.13 * s, 0.6 * s, 7), 0, y0 + leg, 0)], ['skin', T(ball(0.11 * s, 7), 0, y0 + leg + 0.72 * s, 0)], [pick(['hair', 'hairD', 'hairL']), T(ball(0.115 * s, 6).scale(1, 0.7, 1), 0, y0 + leg + 0.77 * s, -0.01)]];
  if (sit) p.push(['denim', T(box(0.3 * s, 0.13, 0.42), 0, 0.42, 0.18)], ['denim', T(box(0.28 * s, 0.42, 0.12), 0, 0, 0.36)]);
  else p.push(['denim', T(cyl(0.06 * s, 0.055 * s, leg, 6), -0.07 * s, 0, 0)], ['denim', T(cyl(0.06 * s, 0.055 * s, leg, 6), 0.07 * s, 0, 0)]);
  return p;
};

/* ---------- the kit: name → (params) → { parts: [[matKey, geometry]…], foot: [w, d] | null } ---------- */
export const KIT = {
  // --- structure ---
  wall: ({ l = 3, h = 2.4, t = 0.1, k = 'plaster' }) => ({ parts: [[k, box(l, h, t)]], foot: null }),
  glassWall: ({ l = 3, h = 2.4 }) => ({ parts: [['glass', T(box(l, h - 0.06, 0.03), 0, 0.03, 0)], ['charcoal', box(l, 0.05, 0.06)], ['charcoal', T(box(0.04, h, 0.06), -l / 2 + 0.02, 0, 0)], ['charcoal', T(box(0.04, h, 0.06), l / 2 - 0.02, 0, 0)]], foot: null }),
  patch: ({ w = 2, d = 2, k = 'rug' }) => ({ parts: [[k, box(w, 0.012, d)]], foot: null }),
  column: ({ s = 0.4 }) => ({ parts: [['plaster', box(s, 3.2, s)]], foot: null }),
  core: ({ w = 4, d = 4 }) => ({ parts: [['plasterD', box(w, 3.2, d)]], foot: [w, d] }),
  // --- retail ---
  gondola: ({ w = 2.4, h = 1.5, pal = PROD }) => { const p = [['white', box(w, 0.12, 0.95)], ['white', T(box(w, h, 0.05), 0, 0, 0)], ['white', T(box(0.04, h, 0.95), -w / 2 + 0.02, 0, 0)], ['white', T(box(0.04, h, 0.95), w / 2 - 0.02, 0, 0)]];
    for (const y of [0.12, 0.5, 0.88, 1.24].filter((v) => v < h - 0.2)) for (const z of [-0.24, 0.24]) { p.push(['white', T(box(w - 0.08, 0.025, 0.42), 0, y, z)]); goods(w - 0.12, 0.38, y + 0.025, pal).forEach(([m, g]) => p.push([m, g.translate(0, 0, z)])); }
    p.push(['acc', T(box(w, 0.12, 0.97), 0, h, 0)]); return { parts: p, foot: [w, 0.95] }; },
  wallRack: ({ w = 2.4, h = 2.0, pal = PROD, d = 0.5 }) => { const p = [['white', box(w, h, 0.06).translate(0, 0, -d / 2 + 0.03)], ['white', box(w, 0.12, d)]];
    for (const y of [0.12, 0.52, 0.92, 1.32, 1.68].filter((v) => v < h - 0.15)) { p.push(['white', T(box(w - 0.04, 0.025, d), 0, y, 0)]); p.push(...goods(w - 0.08, d - 0.08, y + 0.025, pal)); }
    p.push(['acc', T(box(w, 0.16, 0.04), 0, h - 0.16, d / 2 - 0.02)]); return { parts: p, foot: [w, d] }; },
  fridgeWall: ({ w = 2.5, pal = ['white', 'cream', 'blue', 'red', 'yellow', 'green'] }) => { const p = [['charcoal', box(w, 2.05, 0.85)], ['steel', T(box(w - 0.06, 1.55, 0.7), 0, 0.32, 0.1)], ['led', T(box(w - 0.1, 0.04, 0.05), 0, 1.92, 0.42)]];
    for (const y of [0.35, 0.7, 1.05, 1.4]) { p.push(['white', T(box(w - 0.1, 0.02, 0.55), 0, y, 0.12)]); goods(w - 0.16, 0.5, y + 0.02, pal, 0, 0.18).forEach(([m, g]) => p.push([m, g.translate(0, 0, 0.12)])); }
    return { parts: p, foot: [w, 0.85] }; },
  freezer: ({ w = 2.4 }) => { const p = [['white', box(w, 0.82, 0.95)], ['steel', T(box(w - 0.1, 0.02, 0.85), 0, 0.82, 0)], ['glass', T(box(w - 0.1, 0.03, 0.85), 0, 0.88, 0)]];
    goods(w - 0.2, 0.75, 0.6, ['blue', 'white', 'red', 'yellow', 'cream'], 0, 0.15).forEach((g) => p.push(g)); return { parts: p, foot: [w, 0.95] }; },
  produce: ({ w = 2.0 }) => { const p = [['oak', box(w, 0.6, 1.1)]]; const cols = ['red', 'orange', 'yellow', 'green', 'greenL', 'purple'];
    for (let i = 0; i < Math.round(w / 0.5); i++) for (const z of [-0.27, 0.27]) { const x = -w / 2 + 0.25 + i * 0.5, c = pick(cols); p.push(['oakL', T(box(0.46, 0.18, 0.5).rotateX(z > 0 ? 0.18 : -0.18), x, 0.62, z)]); for (let j = 0; j < 4; j++) p.push([c, T(ball(0.07, 5), x - 0.12 + (j % 2) * 0.24, 0.84, z - 0.08 + (j >> 1) * 0.16)]); }
    return { parts: p, foot: [w, 1.1] }; },
  crateStack: () => { const p = []; for (let i = 0; i < 3; i++) { p.push(['oakL', T(box(0.6, 0.25, 0.4), 0, i * 0.26, 0)]); for (let j = 0; j < 3; j++) p.push([pick(['red', 'orange', 'green', 'yellow']), T(ball(0.07, 5), -0.18 + j * 0.18, i * 0.26 + 0.22, 0)]); } return { parts: p, foot: [0.6, 0.4] }; },
  checkout: ({ w = 2.6 }) => ({ parts: [['charcoal', box(w, 0.86, 0.75)], ['black', T(box(w - 0.9, 0.02, 0.45), 0.35, 0.86, 0.1)], ['white', T(box(0.7, 0.9, 0.75), -w / 2 + 0.35, 0, 0)], ...monitor(-w / 2 + 0.35, 0.92, -0.1, Math.PI, 0.32), ['black', T(box(0.3, 0.06, 0.3), -w / 2 + 0.9, 0.86, 0.1)],
    ['acc', T(cyl(0.03, 0.03, 1.3, 6), w / 2 - 0.08, 0.86, -0.3)], ['acc', T(box(0.24, 0.24, 0.05), w / 2 - 0.08, 2.1, -0.3)], ['charcoal', T(box(0.4, 1.3, 0.3), w / 2 - 0.25, 0, 0.55)], ...goods(0.36, 0.26, 0.4, PROD, 3).map(([m, g]) => [m, g.translate(w / 2 - 0.25, 0, 0.55)]), ...goods(0.36, 0.26, 0.85, PROD, 3).map(([m, g]) => [m, g.translate(w / 2 - 0.25, 0, 0.55)])], foot: [w, 1.0] }),
  gate: () => ({ parts: [['chrome', T(box(0.12, 1.0, 0.9), -0.45, 0, 0)], ['chrome', T(box(0.12, 1.0, 0.9), 0.45, 0, 0)], ['glass', T(box(0.36, 0.7, 0.02), -0.22, 0.3, 0)], ['glass', T(box(0.36, 0.7, 0.02), 0.22, 0.3, 0)], ['led2', T(box(0.1, 0.03, 0.2), -0.45, 1.0, 0.3)]], foot: [1.0, 0.9] }),
  selfCheckout: () => ({ parts: [['white', box(0.7, 0.9, 0.6)], ['black', T(box(0.5, 0.02, 0.4), 0, 0.9, 0)], ...monitor(0, 0.95, -0.15, 0, 0.36), ['acc', T(box(0.7, 0.08, 0.6), 0, 0.82, 0)]], foot: [0.7, 0.6] }),
  cart: () => ({ parts: [['chrome', T(box(0.5, 0.45, 0.85), 0, 0.45, 0)], ['chrome', T(box(0.5, 0.03, 0.75), 0, 0.15, 0)], ['chrome', T(cyl(0.015, 0.015, 0.9, 4), -0.22, 0, -0.4)], ['chrome', T(cyl(0.015, 0.015, 0.9, 4), 0.22, 0, -0.4)], ['black', T(box(0.5, 0.04, 0.04), 0, 1.0, -0.45)], ...[[-0.2, -0.35], [0.2, -0.35], [-0.2, 0.35], [0.2, 0.35]].map(([x, z]) => ['black', T(cyl(0.05, 0.05, 0.04, 6).rotateZ(Math.PI / 2), x, 0.05, z)])], foot: [0.5, 0.9] }),
  cartRow: ({ n = 6 }) => ({ parts: Array.from({ length: n }, (_, i) => KIT.cart({}).parts.map(([m, g]) => [m, g.translate(0, 0, i * 0.28)])).flat(), foot: [0.5, 0.9 + n * 0.28] }),
  baskets: () => ({ parts: [['acc', box(0.45, 0.6, 0.35)], ['black', T(box(0.47, 0.04, 0.37), 0, 0.6, 0)]], foot: [0.45, 0.35] }),
  breadWall: ({ w = 2.4 }) => { const p = [['walnut', box(w, 2.0, 0.5)]]; for (const y of [0.4, 0.8, 1.2, 1.6]) { p.push(['oak', T(box(w - 0.08, 0.03, 0.5), 0, y, 0.02)]); for (let i = 0; i < Math.round(w / 0.25); i++) p.push(['bread', T(cyl(0.07, 0.09, 0.26, 6).rotateZ(Math.PI / 2), -w / 2 + 0.15 + i * 0.25, y + 0.1, 0.06)]); } return { parts: p, foot: [w, 0.5] }; },
  glassCounter: ({ w = 2.4, pal = ['bread', 'cream', 'acc', 'pink', 'yellow'] }) => ({ parts: [['white', box(w, 0.85, 0.75)], ['glass', T(box(w, 0.42, 0.7), 0, 0.85, 0)], ['led', T(box(w - 0.1, 0.02, 0.02), 0, 1.25, 0.3)], ...goods(w - 0.2, 0.5, 0.88, pal, Math.round(w / 0.22), 0.08), ...monitor(w / 2 - 0.3, 1.27, -0.2, Math.PI, 0.25)], foot: [w, 0.75] }),
  deli: ({ w = 3, k = 'red' }) => ({ parts: [['steel', box(w, 0.9, 0.9)], ['glass', T(box(w, 0.4, 0.5).rotateX(-0.4), 0, 0.95, 0.15)], ['white', T(box(w - 0.1, 0.04, 0.6), 0, 0.88, 0)], ...Array.from({ length: Math.round(w / 0.4) }, (_, i) => [i % 2 ? k : pick(['cream', 'pink', 'red']), T(box(0.32, 0.06, 0.45), -w / 2 + 0.25 + i * 0.4, 0.92, 0)]), ['white', T(box(w, 0.04, 0.4), 0, 1.25, -0.25)]], foot: [w, 0.9] }),
  fishCounter: ({ w = 2.6 }) => ({ parts: [['steel', box(w, 0.85, 0.95)], ['white', T(box(w - 0.1, 0.12, 0.85).rotateX(-0.2), 0, 0.85, 0)], ...Array.from({ length: 9 }, (_, i) => ['steel', T(ball(0.1, 5).scale(2.2, 0.5, 0.8), -w / 2 + 0.3 + i * (w - 0.6) / 8, 1.0, (i % 2) * 0.2 - 0.1)])], foot: [w, 0.95] }),
  wineWall: ({ w = 2.4 }) => { const p = [['walnut', box(w, 2.1, 0.4)]]; for (let r = 0; r < 7; r++) p.push(...bottles(w - 0.1, 0.25 + r * 0.26, 0.05, ['wine', 'green', 'wine', 'cream'])); return { parts: p, foot: [w, 0.4] }; },
  wineIsland: () => { const p = [['walnut', box(1.6, 0.9, 0.9)]]; for (let i = 0; i < 6; i++) p.push(['oakL', T(box(0.4, 0.22, 0.3), -0.55 + (i % 3) * 0.55, 0.9, (i > 2 ? 0.2 : -0.2))]); p.push(...bottles(1.4, 0.9, 0, ['wine', 'green'], 8)); return { parts: p, foot: [1.6, 0.9] }; },
  cheese: () => ({ parts: [['oak', box(1.2, 0.85, 0.7)], ...Array.from({ length: 6 }, (_, i) => ['yellow', T(cyl(0.16, 0.16, 0.1, 10), -0.38 + (i % 3) * 0.38, 0.85 + Math.floor(i / 3) * 0.1, i > 2 ? 0.1 : -0.1)])], foot: [1.2, 0.7] }),
  counter: ({ w = 1.8, d = 0.6, k = 'oak', top = 'white' }) => ({ parts: [[k, box(w, 1.0, d)], [top, T(box(w + 0.06, 0.04, d + 0.08), 0, 1.0, 0)], ...monitor(w / 2 - 0.4, 1.04, -0.05, Math.PI, 0.32)], foot: [w, d] }),
  pharmacyWall: ({ w = 2.4 }) => { const p = [['white', box(w, 2.3, 0.4)], ['acc', T(box(w, 0.12, 0.42), 0, 2.18, 0)]]; for (const y of [0.3, 0.62, 0.94, 1.26, 1.58, 1.9]) p.push(...goods(w - 0.08, 0.32, y, ['white', 'white', 'acc2', 'cream', 'blue', 'green'], Math.round(w / 0.11), 0.12).map(([m, g]) => [m, g.translate(0, 0, 0.03)])); return { parts: p, foot: [w, 0.45] }; },
  pharmacyCounter: ({ w = 3.6 }) => { const p = [['white', box(w, 1.0, 0.7)], ['acc', T(box(w + 0.06, 0.05, 0.78), 0, 1.0, 0)]]; for (let x = -w / 2 + 0.6; x < w / 2 - 0.3; x += 1.2) p.push(...monitor(x, 1.05, -0.15, Math.PI, 0.3), ['acc2', T(box(0.4, 0.02, 0.3), x + 0.3, 1.05, 0.1)]); return { parts: p, foot: [w, 0.7] }; },
  parcelLockers: ({ w = 3 }) => { const p = [['charcoal', box(w, 2.0, 0.6)]]; const n = Math.round(w / 0.5); for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) p.push([(i + j) % 4 ? 'acc' : 'yellow', T(box(0.46, 0.34, 0.02), -w / 2 + 0.25 + i * (w / n), 0.1 + j * 0.38, 0.3)]); p.push(['screen', T(box(0.4, 0.3, 0.02), 0, 1.1, 0.31)]); return { parts: p, foot: [w, 0.6] }; },
  atm: () => ({ parts: [['charcoal', box(0.8, 1.7, 0.7)], ['screen', T(box(0.4, 0.3, 0.02).rotateX(-0.3), 0, 1.15, 0.33)], ['acc', T(box(0.8, 0.2, 0.72), 0, 1.5, 0)]], foot: [0.8, 0.7] }),
  clothesRack: ({ w = 1.4, k = ['cream', 'acc', 'acc2', 'white', 'denim'] }) => { const p = [['chrome', T(box(w, 0.03, 0.03), 0, 1.5, 0)], ['chrome', T(cyl(0.02, 0.02, 1.5, 4), -w / 2, 0, 0)], ['chrome', T(cyl(0.02, 0.02, 1.5, 4), w / 2, 0, 0)], ['chrome', T(box(0.04, 0.03, 0.5), -w / 2, 0, 0)], ['chrome', T(box(0.04, 0.03, 0.5), w / 2, 0, 0)]]; for (let i = 0; i < Math.round(w / 0.1); i++) p.push([pick(k), T(box(0.04, 0.6, 0.4), -w / 2 + 0.08 + i * 0.1, 0.85, 0)]); return { parts: p, foot: [w, 0.5] }; },
  mannequin: ({ k = 'acc' }) => ({ parts: [['chrome', cyl(0.15, 0.15, 0.02, 8)], ['chrome', cyl(0.015, 0.015, 0.9, 4)], [k, T(cyl(0.17, 0.13, 0.65, 8), 0, 0.9, 0)], ['white', T(ball(0.1, 6), 0, 1.65, 0)]], foot: [0.4, 0.4] }),
  stroller: ({ k = 'acc' }) => ({ parts: [[k, T(box(0.45, 0.35, 0.75).rotateX(0.1), 0, 0.45, 0)], [k, T(cyl(0.25, 0.25, 0.45, 8, 1).rotateZ(Math.PI / 2).scale(1, 0.9, 1), 0, 0.85, -0.25)], ['chrome', T(box(0.5, 0.03, 0.03), 0, 1.05, -0.5)], ...[[-0.22, -0.3], [0.22, -0.3], [-0.22, 0.3], [0.22, 0.3]].map(([x, z]) => ['black', T(cyl(0.1, 0.1, 0.04, 8).rotateZ(Math.PI / 2), x, 0.1, z)])], foot: [0.55, 0.9] }),
  crib: ({ k = 'white' }) => ({ parts: [[k, box(1.25, 0.12, 0.68).translate(0, 0.3, 0)], ...Array.from({ length: 11 }, (_, i) => [k, T(box(0.03, 0.55, 0.03), -0.6 + i * 0.12, 0.42, 0.32)]), ...Array.from({ length: 11 }, (_, i) => [k, T(box(0.03, 0.55, 0.03), -0.6 + i * 0.12, 0.42, -0.32)]), [k, T(box(0.05, 0.9, 0.68), -0.6, 0, 0)], [k, T(box(0.05, 0.9, 0.68), 0.6, 0, 0)], ['cream', T(box(1.15, 0.1, 0.6), 0, 0.42, 0)], ['acc2', T(box(0.4, 0.08, 0.3), -0.3, 0.52, 0)]], foot: [1.25, 0.68] }),
  napBed: ({ k = 'acc2' }) => ({ parts: [['white', box(1.3, 0.18, 0.62)], [k, T(box(1.2, 0.06, 0.56), 0, 0.18, 0)], ['cream', T(box(0.3, 0.06, 0.4), -0.42, 0.24, 0)]], foot: [1.3, 0.62] }),
  flowerStand: ({ w = 1.6 }) => { const p = [['charcoal', box(w, 0.4, 0.7)], ['charcoal', T(box(w, 0.4, 0.4), 0, 0.4, -0.15)], ['charcoal', T(box(w, 0.4, 0.2), 0, 0.8, -0.25)]]; const cols = ['red', 'pink', 'yellow', 'white', 'purple', 'orange'];
    for (const [y, z] of [[0.4, 0.15], [0.8, -0.05], [1.2, -0.25]]) for (let i = 0; i < Math.round(w / 0.3); i++) { const x = -w / 2 + 0.15 + i * 0.3, c = pick(cols); p.push(['steel', T(cyl(0.1, 0.08, 0.22, 7), x, y, z)], ['green', T(cyl(0.015, 0.015, 0.35, 3), x, y + 0.2, z)], [c, T(ball(0.13, 6), x, y + 0.55, z)]); }
    return { parts: p, foot: [w, 0.7] }; },
  flowerFridge: ({ w = 2.4 }) => ({ parts: [['charcoal', box(w, 2.2, 0.8)], ['glass', T(box(w - 0.1, 1.9, 0.03), 0, 0.15, 0.39)], ['led', T(box(w - 0.2, 0.03, 0.03), 0, 2.05, 0.37)], ...Array.from({ length: Math.round(w / 0.35) * 2 }, (_, i) => [pick(['red', 'pink', 'white', 'yellow']), T(ball(0.14, 6), -w / 2 + 0.25 + (i >> 1) * 0.35, 0.6 + (i % 2) * 0.7, 0.05)])], foot: [w, 0.8] }),
  plantBig: ({ s = 1 }) => ({ parts: [['pot', cyl(0.28 * s, 0.22 * s, 0.5 * s, 8)], ['green', T(ball(0.5 * s, 7).scale(1, 1.4, 1), 0, 1.15 * s, 0)], ['greenL', T(ball(0.32 * s, 6), 0.18 * s, 1.7 * s, 0.1)]], foot: [0.6 * s, 0.6 * s] }),
  plant: ({ h = 1.4 }) => ({ parts: [['pot', cyl(0.2, 0.16, 0.38, 8)], ['green', T(cyl(0.02, 0.02, h * 0.5, 4), 0, 0.38, 0)], ['green', T(ball(0.32, 7).scale(1, h / 1.4, 1), 0, h * 0.72, 0)]], foot: [0.45, 0.45] }),
  aquarium: ({ w = 2.4 }) => { const p = [['charcoal', box(w, 0.8, 0.55)], ['water', T(box(w, 0.9, 0.5), 0, 0.8, 0)], ['charcoal', T(box(w, 0.08, 0.55), 0, 1.7, 0)], ['green', T(box(w - 0.2, 0.15, 0.4), 0, 0.82, 0)]]; for (let i = 0; i < 14; i++) p.push([pick(['orange', 'yellow', 'blue', 'red']), T(ball(0.04, 4).scale(1.6, 1, 0.7), -w / 2 + 0.2 + rnd() * (w - 0.4), 1.0 + rnd() * 0.6, rnd() * 0.3 - 0.15)]); return { parts: p, foot: [w, 0.55] }; },
  groomTable: () => ({ parts: [['steel', box(1.2, 0.85, 0.6)], ['black', T(box(1.2, 0.05, 0.6), 0, 0.85, 0)], ['steel', T(cyl(0.02, 0.02, 1.0, 4), -0.5, 0.85, -0.25)], ['steel', T(box(0.5, 0.02, 0.02), -0.3, 1.85, -0.25)]], foot: [1.2, 0.6] }),
  washer: () => ({ parts: [['white', box(0.6, 0.85, 0.6)], ['chrome', T(cyl(0.2, 0.2, 0.03, 12).rotateX(Math.PI / 2), 0, 0.45, 0.3)], ['black', T(cyl(0.15, 0.15, 0.02, 10).rotateX(Math.PI / 2), 0, 0.45, 0.31)], ['white', T(box(0.6, 0.85, 0.6), 0, 0.85, 0)], ['chrome', T(cyl(0.2, 0.2, 0.03, 12).rotateX(Math.PI / 2), 0, 1.3, 0.3)]], foot: [0.6, 0.6] }),
  slide: () => ({ parts: [['yellow', T(box(0.6, 0.05, 2.0).rotateX(-0.5), 0, 0.5, 0)], ['blue', T(box(0.8, 1.0, 0.8), 0, 0, -1.1)], ['red', T(box(0.8, 0.06, 0.8), 0, 1.0, -1.1)]], foot: [0.9, 2.6] }),
  tub: () => ({ parts: [['steel', box(1.5, 0.9, 0.7)], ['white', T(box(1.4, 0.06, 0.6), 0, 0.84, 0)], ['chrome', T(cyl(0.02, 0.02, 0.6, 4), 0.6, 0.9, -0.28)]], foot: [1.5, 0.7] }),
  // --- food & drink ---
  table: ({ r = 0.42, k = 'oak', set = true }) => ({ parts: [[k, T(cyl(r, r, 0.035, 14), 0, 0.73, 0)], ['charcoal', cyl(0.03, 0.03, 0.73, 5)], ['charcoal', cyl(0.24, 0.24, 0.02, 8)], ...(set ? [0, 1, 2].map((i) => ['white', T(cyl(0.11, 0.11, 0.012, 10), Math.cos(i * 2.1) * r * 0.55, 0.765, Math.sin(i * 2.1) * r * 0.55)]) : [])], foot: [r * 2, r * 2] }),
  tableSq: ({ w = 0.8, d = 0.8, k = 'oak', set = false }) => ({ parts: [[k, T(box(w, 0.04, d), 0, 0.72, 0)], ...legs4('charcoal', w, d, 0.72, 0.02, 0.06), ...(set ? [-1, 1].map((s) => ['white', T(cyl(0.11, 0.11, 0.012, 10), s * w * 0.25, 0.76, 0)]) : [])], foot: [w, d] }),
  longTable: ({ w = 3, d = 0.9, k = 'oak', set = true }) => { const p = [[k, T(box(w, 0.05, d), 0, 0.72, 0)], ...legs4('charcoal', w, d, 0.72, 0.025, 0.12)]; if (set) for (let x = -w / 2 + 0.35; x < w / 2 - 0.2; x += 0.6) for (const s of [-1, 1]) p.push(['white', T(cyl(0.12, 0.12, 0.012, 10), x, 0.77, s * (d / 2 - 0.2))], ['glass', T(cyl(0.035, 0.03, 0.13, 6), x + 0.18, 0.77, s * (d / 2 - 0.28))]); return { parts: p, foot: [w, d] }; },
  chair: ({ k = 'acc', wood = 'oak' }) => ({ parts: chairParts(k, wood), foot: [0.45, 0.45] }),
  stool: ({ k = 'acc' }) => ({ parts: [[k, T(cyl(0.17, 0.17, 0.05, 10), 0, 0.72, 0)], ['charcoal', cyl(0.02, 0.02, 0.72, 4)], ['charcoal', cyl(0.2, 0.2, 0.02, 8)]], foot: [0.4, 0.4] }),
  banquette: ({ w = 3, k = 'leather' }) => ({ parts: [[k, rbox(w, 0.45, 0.55, 0.06)], [k, T(rbox(w, 0.5, 0.14, 0.06), 0, 0.45, -0.2)], ['walnut', T(box(w, 0.1, 0.6), 0, 0, 0)]], foot: [w, 0.6] }),
  bar: ({ w = 3, k = 'walnut', top = 'stone' }) => ({ parts: [[k, box(w, 1.05, 0.65)], [top, T(box(w + 0.1, 0.05, 0.75), 0, 1.05, 0.03)], ['chrome', T(box(0.5, 0.45, 0.4), -w / 2 + 0.5, 1.1, -0.1)], ['black', T(box(0.15, 0.1, 0.15), -w / 2 + 0.5, 1.2, 0.12)], ...bottles(w * 0.5, 1.1, -0.2, ['wine', 'green', 'cream', 'acc'], 6).map(([m, g]) => [m, g.translate(w * 0.15, 0, 0)])], foot: [w, 0.7] }),
  backBar: ({ w = 3 }) => { const p = [['walnut', box(w, 0.9, 0.5)], ['mirror', T(box(w, 1.1, 0.03), 0, 0.95, -0.23)]]; for (const y of [1.05, 1.5]) { p.push(['oak', T(box(w, 0.03, 0.25), 0, y, -0.1)]); p.push(...bottles(w - 0.2, y + 0.03, -0.1, ['wine', 'green', 'cream', 'acc', 'orange'])); } return { parts: p, foot: [w, 0.5] }; },
  espresso: () => ({ parts: [['chrome', box(0.75, 0.45, 0.5)], ['black', T(box(0.7, 0.05, 0.3), 0, 0.45, 0)], ['charcoal', T(box(0.3, 0.4, 0.3), 0.6, 0, 0)]], foot: null }),
  kitchenLine: ({ w = 3.6 }) => ({ parts: [['steel', box(w, 0.9, 0.75)], ['black', T(box(w * 0.45, 0.03, 0.6), -w * 0.22, 0.9, 0)], ...[-0.38, -0.12].map((f) => ['black', T(cyl(0.12, 0.12, 0.03, 8), w * f, 0.93, 0.05)]), ['chrome', T(cyl(0.16, 0.14, 0.18, 8), -w * 0.3, 0.93, -0.05)], ['steel', T(box(w * 0.4, 0.03, 0.6), w * 0.25, 0.9, 0)], ['steel', T(box(w, 0.5, 0.95), 0, 2.2, -0.1)], ['white', T(box(0.4, 0.02, 0.3), w * 0.25, 0.93, 0)]], foot: [w, 0.8] }),
  prep: ({ w = 2 }) => ({ parts: [['steel', T(box(w, 0.05, 0.7), 0, 0.88, 0)], ['steel', T(box(w - 0.1, 0.03, 0.6), 0, 0.2, 0)], ...legs4('steel', w, 0.7, 0.88, 0.02, 0.04), ['white', T(box(0.4, 0.02, 0.3), -w * 0.25, 0.93, 0)], ['green', T(ball(0.08, 5), w * 0.2, 0.96, 0)], ['red', T(ball(0.07, 5), w * 0.28, 0.96, 0.1)]], foot: [w, 0.7] }),
  steelFridge: ({ w = 1.4 }) => ({ parts: [['steel', box(w, 2.0, 0.75)], ['chrome', T(box(0.03, 0.5, 0.03), 0, 1.0, 0.39)], ['chrome', T(box(0.03, 0.5, 0.03), w / 2 - 0.1, 1.0, 0.39)]], foot: [w, 0.75] }),
  pizzaOven: () => ({ parts: [['brick', box(1.8, 1.0, 1.6)], ['terracotta', T(ball(0.95, 10).scale(1, 0.62, 1), 0, 1.0, 0)], ['black', T(box(0.6, 0.35, 0.2), 0, 1.0, 0.78)], ['led', T(box(0.5, 0.25, 0.05), 0, 1.02, 0.7)], ['charcoal', T(cyl(0.18, 0.18, 1.6, 8), 0, 1.5, -0.35)]], foot: [1.8, 1.6] }),
  wok: ({ w = 2.4 }) => ({ parts: [['steel', box(w, 0.85, 0.8)], ...[-0.3, 0, 0.3].map((f) => ['black', T(cyl(0.25, 0.15, 0.12, 10), w * f, 0.85, 0)]), ['led', T(cyl(0.2, 0.2, 0.02, 8), -w * 0.3, 0.86, 0)], ['steel', T(box(w, 0.6, 1.0), 0, 2.1, -0.1)]], foot: [w, 0.8] }),
  grill: ({ w = 2.2 }) => ({ parts: [['brick', box(w, 0.85, 0.9)], ['charcoal', T(box(w - 0.2, 0.05, 0.7), 0, 0.85, 0)], ['led', T(box(w - 0.4, 0.02, 0.5), 0, 0.88, 0)], ...Array.from({ length: 6 }, (_, i) => ['bread', T(box(0.25, 0.05, 0.12), -w / 2 + 0.4 + i * 0.28, 0.92, (i % 2) * 0.2 - 0.1)]), ['charcoal', T(box(w, 0.7, 1.1), 0, 2.0, -0.1)]], foot: [w, 0.9] }),
  sushiBar: ({ w = 4 }) => ({ parts: [['walnut', box(w, 1.0, 0.8)], ['oakL', T(box(w + 0.1, 0.05, 0.85), 0, 1.0, 0)], ['chrome', T(box(w - 0.2, 0.06, 0.22), 0, 1.05, -0.12)], ...Array.from({ length: Math.round(w / 0.3) }, (_, i) => [pick(['white', 'red', 'orange']), T(cyl(0.08, 0.08, 0.03, 8), -w / 2 + 0.2 + i * 0.3, 1.11, -0.12)])], foot: [w, 0.85] }),
  pickupShelf: ({ w = 2.4 }) => { const p = [['charcoal', box(w, 1.9, 0.5)]]; for (const y of [0.3, 0.75, 1.2, 1.6]) { p.push(['oak', T(box(w - 0.06, 0.03, 0.48), 0, y, 0)]); for (let i = 0; i < Math.round(w / 0.4); i++) if (rnd() > 0.25) p.push(['kraft', T(box(0.28, 0.32, 0.2), -w / 2 + 0.25 + i * 0.4, y + 0.03, 0)]); } p.push(['screen', T(box(0.8, 0.45, 0.03), 0, 1.95, 0.2)]); return { parts: p, foot: [w, 0.5] }; },
  scooter: ({ k = 'acc' }) => ({ parts: [['black', T(cyl(0.22, 0.22, 0.1, 10).rotateZ(Math.PI / 2), 0, 0.22, 0.6)], ['black', T(cyl(0.22, 0.22, 0.1, 10).rotateZ(Math.PI / 2), 0, 0.22, -0.6)], [k, T(box(0.4, 0.4, 1.0), 0, 0.3, -0.1)], [k, T(box(0.45, 0.45, 0.45), 0, 0.75, -0.45)], ['charcoal', T(cyl(0.02, 0.02, 0.8, 4), 0, 0.4, 0.55)], ['black', T(box(0.6, 0.03, 0.03), 0, 1.2, 0.55)]], foot: [0.5, 1.6] }),
  umbrella: ({ k = 'cream' }) => ({ parts: [['charcoal', cyl(0.25, 0.25, 0.08, 8)], ['white', cyl(0.025, 0.025, 2.3, 5)], [k, T(cyl(0.05, 1.4, 0.35, 8), 0, 2.0, 0)]], foot: null }),
  planter: ({ w = 2 }) => ({ parts: [['charcoal', box(w, 0.5, 0.45)], ['green', T(box(w - 0.08, 0.35, 0.38), 0, 0.5, 0)], ...Array.from({ length: Math.round(w / 0.4) }, (_, i) => ['greenL', T(ball(0.2, 5), -w / 2 + 0.2 + i * 0.4, 0.9, 0)])], foot: [w, 0.45] }),
  mealFridge: ({ w = 1.8 }) => ({ parts: [['white', box(w, 2.0, 0.7)], ['glass', T(box(w - 0.08, 1.6, 0.03), 0, 0.25, 0.34)], ['led', T(box(w - 0.1, 0.03, 0.03), 0, 1.9, 0.33)], ...[0.45, 0.85, 1.25, 1.6].flatMap((y) => Array.from({ length: Math.round(w / 0.3) }, (_, i) => [pick(['kraft', 'white', 'greenL', 'orange']), T(box(0.24, 0.12, 0.2), -w / 2 + 0.2 + i * 0.3, y, 0.05)]))], foot: [w, 0.7] }),
  // --- health & beauty ---
  examBed: ({ k = 'mint' }) => ({ parts: [['steel', box(1.9, 0.55, 0.7)], [k, T(rbox(1.9, 0.12, 0.7, 0.05), 0, 0.55, 0)], [k, T(rbox(0.55, 0.1, 0.7, 0.04).rotateZ(0.45), -0.75, 0.75, 0)], ['white', T(box(1.4, 0.01, 0.6), 0.2, 0.67, 0)]], foot: [1.9, 0.7] }),
  curtain: ({ l = 2.2 }) => ({ parts: [['curtain', T(box(l, 1.9, 0.03), 0, 0.2, 0)], ['chrome', T(box(l, 0.03, 0.03), 0, 2.15, 0)]], foot: null }),
  gynChair: () => ({ parts: [['steel', cyl(0.25, 0.3, 0.45, 8)], ['mint', T(rbox(0.6, 0.12, 0.7, 0.05), 0, 0.7, 0.1)], ['mint', T(rbox(0.6, 0.65, 0.12, 0.05).rotateX(-0.5), 0, 0.75, -0.3)], ['steel', T(box(0.6, 0.04, 0.04), 0, 0.85, 0.5)], ['white', T(box(0.15, 0.1, 0.3), -0.3, 0.9, 0.62)], ['white', T(box(0.15, 0.1, 0.3), 0.3, 0.9, 0.62)]], foot: [0.8, 1.3] }),
  ultrasound: () => ({ parts: [['white', box(0.5, 0.9, 0.6)], ['white', T(box(0.6, 0.05, 0.4), 0, 0.9, 0.1)], ...monitor(0, 1.0, -0.15, 0, 0.45)], foot: [0.6, 0.6] }),
  dentalChair: () => ({ parts: [['steel', cyl(0.25, 0.32, 0.32, 10)], ['acc', T(rbox(0.6, 0.16, 1.15, 0.06), 0, 0.5, 0.25)], ['acc', T(rbox(0.6, 0.7, 0.16, 0.06).rotateX(-0.55), 0, 0.6, -0.55)], ['acc', T(rbox(0.5, 0.12, 0.5, 0.05).rotateX(0.35), 0, 0.42, 0.95)], ['white', T(box(0.45, 0.06, 0.38), 0.6, 0.95, -0.05)], ['steel', T(cyl(0.03, 0.03, 0.95, 5), 0.6, 0, -0.05)], ['steel', T(cyl(0.02, 0.02, 1.6, 5), -0.45, 0, -0.75)], ['steel', T(box(0.04, 0.04, 0.6), -0.45, 1.6, -0.45)], ['white', T(cyl(0.16, 0.16, 0.08, 10), -0.45, 1.55, -0.15)], ['white', T(cyl(0.1, 0.12, 0.6, 8), -0.4, 0, 0.1)]], foot: [1.3, 1.9] }),
  sinkUnit: ({ w = 1.6 }) => ({ parts: [['white', box(w, 0.88, 0.6)], ['stone', T(box(w, 0.04, 0.62), 0, 0.88, 0)], ['chrome', T(cyl(0.2, 0.17, 0.02, 10), -w / 4, 0.9, 0)], ['chrome', T(cyl(0.015, 0.015, 0.3, 5), -w / 4, 0.9, -0.22)], ['white', T(box(w, 0.7, 0.35), 0, 1.5, -0.12)]], foot: [w, 0.6] }),
  labBench: ({ w = 3 }) => ({ parts: [['white', box(w, 0.9, 0.75)], ['charcoal', T(box(w, 0.04, 0.78), 0, 0.9, 0)], ['white', T(box(0.6, 0.45, 0.5), -w / 2 + 0.5, 0.94, -0.05)], ['acc', T(box(0.4, 0.05, 0.2), -w / 2 + 0.5, 1.2, 0.2)], ['white', T(box(0.5, 0.35, 0.45), 0, 0.94, -0.05)], ['black', T(box(0.3, 0.3, 0.35), w / 2 - 0.5, 0.94, -0.05)], ['black', T(cyl(0.04, 0.04, 0.3, 6), w / 2 - 0.5, 1.24, 0.05)], ...Array.from({ length: 6 }, (_, i) => [pick(['red', 'blue', 'yellow']), T(cyl(0.012, 0.012, 0.1, 4), -0.3 + i * 0.12, 0.94, 0.25)])], foot: [w, 0.75] }),
  bloodChair: () => ({ parts: [['mint', rbox(0.7, 0.5, 0.7, 0.06)], ['mint', T(rbox(0.7, 0.6, 0.15, 0.06), 0, 0.5, -0.28)], ['white', T(box(0.15, 0.08, 0.7), 0.42, 0.62, 0)], ['steel', T(cyl(0.02, 0.02, 0.62, 4), 0.42, 0, 0.2)]], foot: [0.9, 0.75] }),
  medCabinet: ({ w = 1.2 }) => ({ parts: [['white', box(w, 1.9, 0.45)], ['glass', T(box(w - 0.06, 1.0, 0.02), 0, 0.85, 0.23)], ...goods(w - 0.1, 0.3, 1.0, ['white', 'acc2', 'blue'], 0, 0.1), ...goods(w - 0.1, 0.3, 1.4, ['white', 'acc2', 'cream'], 0, 0.1)], foot: [w, 0.45] }),
  crashCart: () => ({ parts: [['red', box(0.6, 1.0, 0.5)], ['white', T(box(0.4, 0.25, 0.3), 0, 1.0, 0)]], foot: [0.6, 0.5] }),
  salonStation: () => ({ parts: [['white', box(0.9, 0.85, 0.35).translate(0, 0, -0.25)], ['mirror', T(box(0.8, 1.2, 0.03), 0, 0.95, -0.4)], ['led', T(box(0.82, 0.03, 0.04), 0, 2.17, -0.38)], ['steel', cyl(0.24, 0.24, 0.05, 10).translate(0, 0, 0.35)], ['steel', T(cyl(0.03, 0.03, 0.45, 5), 0, 0, 0.35)], ['leather', T(rbox(0.55, 0.12, 0.5, 0.05), 0, 0.48, 0.35)], ['leather', T(rbox(0.55, 0.55, 0.1, 0.05), 0, 0.55, 0.12)]], foot: [0.9, 1.0] }),
  barberChair: () => ({ parts: [['chrome', cyl(0.3, 0.3, 0.06, 10)], ['chrome', cyl(0.05, 0.05, 0.45, 6)], ['leatherD', T(rbox(0.6, 0.14, 0.55, 0.05), 0, 0.45, 0)], ['leatherD', T(rbox(0.6, 0.75, 0.12, 0.05), 0, 0.55, -0.25)], ['chrome', T(box(0.06, 0.06, 0.55), -0.33, 0.68, 0)], ['chrome', T(box(0.06, 0.06, 0.55), 0.33, 0.68, 0)], ['leatherD', T(box(0.4, 0.06, 0.25), 0, 0.25, 0.4)]], foot: [0.75, 0.9] }),
  washBasin: () => ({ parts: [['black', box(0.6, 0.85, 0.5)], ['white', T(cyl(0.24, 0.2, 0.16, 10), 0, 0.85, -0.05)], ['leather', T(rbox(0.55, 0.45, 0.55, 0.05), 0, 0, 0.55)], ['leather', T(rbox(0.55, 0.5, 0.12, 0.05).rotateX(0.5), 0, 0.45, 0.85)]], foot: [0.6, 1.1] }),
  manicure: () => ({ parts: [['white', T(box(1.0, 0.04, 0.5), 0, 0.74, 0)], ['white', T(box(0.4, 0.74, 0.45), -0.3, 0, 0)], ['chrome', T(cyl(0.015, 0.015, 0.74, 4), 0.45, 0, 0.2)], ['led', T(box(0.25, 0.08, 0.15), 0.2, 0.78, -0.1)], ...Array.from({ length: 6 }, (_, i) => [pick(['red', 'pink', 'purple']), T(cyl(0.015, 0.015, 0.06, 4), -0.35 + i * 0.05, 0.78, -0.18)])], foot: [1.0, 0.5] }),
  pedicure: () => ({ parts: [['white', box(0.7, 0.45, 0.6)], ['leather', T(rbox(0.7, 0.14, 0.6, 0.05), 0, 0.45, 0)], ['leather', T(rbox(0.7, 0.6, 0.14, 0.05), 0, 0.55, -0.25)], ['white', T(box(0.5, 0.25, 0.4), 0, 0, 0.6)], ['water', T(box(0.4, 0.02, 0.3), 0, 0.25, 0.6)]], foot: [0.7, 1.1] }),
  massageBed: ({ k = 'cream' }) => ({ parts: [['walnut', box(1.9, 0.62, 0.7)], [k, T(rbox(1.9, 0.1, 0.7, 0.05), 0, 0.62, 0)], ['white', T(box(0.6, 0.04, 0.68), 0.5, 0.72, 0)], ['white', T(cyl(0.1, 0.1, 0.6, 8).rotateX(Math.PI / 2), -0.85, 0.75, 0)]], foot: [1.9, 0.7] }),
  waitRow: ({ n = 4, k = 'acc' }) => ({ parts: [['chrome', T(box(n * 0.55, 0.04, 0.06), 0, 0.3, 0)], ...Array.from({ length: n }, (_, i) => [[k, T(rbox(0.5, 0.06, 0.48, 0.04), -n * 0.275 + 0.275 + i * 0.55, 0.44, 0)], [k, T(rbox(0.5, 0.42, 0.05, 0.03), -n * 0.275 + 0.275 + i * 0.55, 0.48, -0.23)]]).flat(), ...[-1, 1].map((s) => ['chrome', T(box(0.04, 0.44, 0.45), s * n * 0.27, 0, 0)])], foot: [n * 0.55, 0.5] }),
  reception: ({ w = 2.4, k = 'oak', top = 'white' }) => ({ parts: [[k, rbox(w, 1.05, 0.55, 0.12)], [top, T(rbox(w + 0.06, 0.04, 0.5, 0.12), 0, 1.05, 0.05)], ['white', T(box(w - 0.4, 0.74, 0.5), 0, 0, -0.55)], ['white', T(box(w - 0.4, 0.03, 0.55), 0, 0.74, -0.55)], ...monitor(-w / 4, 0.77, -0.6, Math.PI, 0.45), ['acc', T(box(w, 0.1, 0.02), 0, 0.6, 0.28)]], foot: [w, 1.1] }),
  // --- workspace ---
  desk: ({ w = 1.4, d = 0.7, k = 'white', pc = true }) => ({ parts: [[k, T(box(w, 0.03, d), 0, 0.73, 0)], ['charcoal', T(box(0.04, 0.73, d - 0.1), -w / 2 + 0.05, 0, 0)], ['charcoal', T(box(0.04, 0.73, d - 0.1), w / 2 - 0.05, 0, 0)], ...(pc ? monitor(0, 0.76, -0.18, 0) : laptop(0, 0.76, 0.05)), ['black', T(cyl(0.012, 0.012, 0.4, 4), -w / 2 + 0.15, 0.76, -0.25)], ['led', T(box(0.08, 0.02, 0.3), -w / 2 + 0.15, 1.15, -0.15)]], foot: [w, d] }),
  bench4: ({ k = 'oak' }) => ({ parts: [[k, T(box(2.8, 0.03, 1.5), 0, 0.73, 0)], ['charcoal', T(box(0.06, 0.73, 1.3), -1.35, 0, 0)], ['charcoal', T(box(0.06, 0.73, 1.3), 1.35, 0, 0)], ['acc2', T(box(2.8, 0.35, 0.03), 0, 0.76, 0)], ...[-0.7, 0.7].flatMap((x) => [...monitor(x, 0.76, -0.35, 0, 0.5), ...monitor(x, 0.76, 0.35, Math.PI, 0.5)])], foot: [2.8, 1.5] }),
  officeChair: ({ k = 'charcoal' }) => ({ parts: [[k, T(rbox(0.48, 0.08, 0.46, 0.05), 0, 0.45, 0)], [k, T(rbox(0.44, 0.5, 0.06, 0.04), 0, 0.55, -0.21)], ['chrome', cyl(0.025, 0.025, 0.45, 5)], ['charcoal', cyl(0.3, 0.3, 0.03, 5)]], foot: [0.5, 0.5] }),
  booth: ({ k = 'acc' }) => ({ parts: [[k, box(1.1, 2.2, 0.08).translate(0, 0, -0.52)], [k, T(box(0.08, 2.2, 1.1), -0.51, 0, 0)], [k, T(box(0.08, 2.2, 1.1), 0.51, 0, 0)], ['glass', T(box(0.95, 2.1, 0.03), 0, 0.05, 0.53)], ['oak', T(box(0.8, 0.03, 0.4), 0, 0.95, -0.3)], ['felt', T(box(0.4, 0.45, 0.4), 0, 0, 0.1)], ...laptop(0, 0.98, -0.3)], foot: [1.1, 1.1] }),
  meetingTable: ({ w = 3, d = 1.1, chairs = true, k = 'walnut' }) => { const p = [[k, T(rbox(w, 0.04, d, 0.2), 0, 0.73, 0)], ['charcoal', T(box(0.1, 0.73, d * 0.6), -w / 2 + 0.4, 0, 0)], ['charcoal', T(box(0.1, 0.73, d * 0.6), w / 2 - 0.4, 0, 0)]];
    if (chairs) for (let x = -w / 2 + 0.45; x < w / 2 - 0.3; x += 0.75) for (const s of [-1, 1]) KIT.officeChair({ k: 'fabric' }).parts.forEach(([m, g]) => p.push([m, g.rotateY(s > 0 ? Math.PI : 0).translate(x, 0, s * (d / 2 + 0.25))])); for (let x = -w / 2 + 0.45; x < w / 2 - 0.3; x += 1.5) p.push(...laptop(x, 0.77, -d / 4)); return { parts: p, foot: [w, d + 1.0] }; },
  tv: ({ w = 1.8 }) => ({ parts: [['black', T(box(w, w * 0.57, 0.05), 0, 0.85, 0)], ['screen', T(box(w - 0.06, w * 0.57 - 0.06, 0.01), 0, 0.88, 0.03)], ['charcoal', T(box(0.08, 0.85, 0.08), -w / 3, 0, 0)], ['charcoal', T(box(0.08, 0.85, 0.08), w / 3, 0, 0)], ['charcoal', T(box(w * 0.8, 0.04, 0.5), 0, 0, 0)]], foot: [w, 0.5] }),
  whiteboard: ({ w = 1.8 }) => ({ parts: [['white', T(box(w, 1.1, 0.03), 0, 0.8, 0)], ['chrome', T(box(w, 0.04, 0.08), 0, 0.8, 0.04)], ...Array.from({ length: 5 }, (_, i) => [pick(['acc', 'blue', 'red']), T(box(0.25 + rnd() * 0.4, 0.02, 0.005), -w / 3 + rnd() * w * 0.4, 1.2 + i * 0.12, 0.02)])], foot: null }),
  confChair: ({ k = 'acc' }) => ({ parts: [[k, T(rbox(0.5, 0.06, 0.48, 0.04), 0, 0.45, 0)], [k, T(rbox(0.5, 0.5, 0.05, 0.03), 0, 0.5, -0.22)], ...legs4('chrome', 0.48, 0.45, 0.45, 0.012, 0.03), ['white', T(box(0.3, 0.02, 0.22), 0.22, 0.65, 0.05)]], foot: [0.55, 0.55] }),
  lectern: () => ({ parts: [['walnut', box(0.6, 1.1, 0.5)], ['walnut', T(box(0.65, 0.05, 0.5).rotateX(0.25), 0, 1.1, 0)], ['black', T(cyl(0.01, 0.01, 0.3, 4).rotateX(0.5), 0, 1.15, 0.15)]], foot: [0.6, 0.5] }),
  serverRack: () => ({ parts: [['black', box(0.62, 2.05, 1.0)], ['glass', T(box(0.56, 1.9, 0.02), 0, 0.08, 0.51)], ...Array.from({ length: 12 }, (_, i) => [i % 3 ? 'charcoal' : 'led2', T(box(0.5, 0.06, 0.02), 0, 0.2 + i * 0.15, 0.5)])], foot: [0.62, 1.0] }),
  printer: ({ w = 1.4 }) => ({ parts: [['white', box(w, 1.0, 0.75)], ['charcoal', T(box(w, 0.12, 0.75), 0, 1.0, 0)], ['white', T(box(w * 0.6, 0.05, 0.4), 0, 1.12, 0.1)], ['screen', T(box(0.25, 0.15, 0.02).rotateX(-0.5), w / 2 - 0.2, 1.1, 0.35)]], foot: [w, 0.75] }),
  mailboxes: ({ w = 2.4 }) => { const p = [['walnut', box(w, 2.0, 0.4)]]; const n = Math.round(w / 0.3); for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) p.push(['brass', T(box(0.26, 0.26, 0.02), -w / 2 + 0.15 + i * (w / n), 0.2 + j * 0.3, 0.2)]); return { parts: p, foot: [w, 0.4] }; },
  sofa: ({ w = 1.9, k = 'fabric' }) => ({ parts: [[k, rbox(w, 0.42, 0.88, 0.07)], [k, T(rbox(w, 0.45, 0.22, 0.07), 0, 0.42, -0.33)], [k, T(rbox(0.2, 0.25, 0.88, 0.07), -w / 2 + 0.1, 0.42, 0)], [k, T(rbox(0.2, 0.25, 0.88, 0.07), w / 2 - 0.1, 0.42, 0)], ['cream', T(rbox(0.4, 0.36, 0.12, 0.05), -w / 4, 0.46, -0.2)], ['acc2', T(rbox(0.4, 0.36, 0.12, 0.05), w / 4, 0.46, -0.2)]], foot: [w, 0.88] }),
  armchair: ({ k = 'fabric' }) => ({ parts: [[k, rbox(0.8, 0.4, 0.8, 0.08)], [k, T(rbox(0.8, 0.45, 0.2, 0.07), 0, 0.4, -0.3)], [k, T(rbox(0.18, 0.22, 0.8, 0.06), -0.31, 0.4, 0)], [k, T(rbox(0.18, 0.22, 0.8, 0.06), 0.31, 0.4, 0)]], foot: [0.8, 0.8] }),
  lowTable: ({ w = 1.0, d = 0.6 }) => ({ parts: [['walnut', T(rbox(w, 0.04, d, 0.1), 0, 0.38, 0)], ...legs4('walnut', w, d, 0.38, 0.015, 0.08), ['ceramic', T(cyl(0.1, 0.08, 0.1, 8), 0.15, 0.42, 0)], ['acc', T(box(0.25, 0.03, 0.18), -0.2, 0.42, 0)]], foot: [w, d] }),
  bookcase: ({ w = 1.2, h = 2.0, pal = ['acc', 'cream', 'acc2', 'white', 'red', 'blue', 'green', 'walnut'] }) => { const p = [['oak', box(w, h, 0.35)]]; for (let y = 0.3; y < h - 0.3; y += 0.4) p.push(...goods(w - 0.1, 0.25, y, pal, Math.round(w / 0.06), 0.14).map(([m, g]) => [m, g.translate(0, 0, 0.05)])); return { parts: p, foot: [w, 0.38] }; },
  lamp: () => ({ parts: [['charcoal', cyl(0.14, 0.14, 0.02, 8)], ['charcoal', cyl(0.015, 0.015, 1.55, 4)], ['lampShade', T(cyl(0.18, 0.24, 0.3, 10), 0, 1.45, 0)]], foot: [0.3, 0.3] }),
  rug: ({ w = 3, d = 2, k = 'rug' }) => ({ parts: [[k, T(rbox(w, 0.015, d, 0.08), 0, 0.005, 0)]], foot: null }),
  cyclorama: ({ w = 4, d = 3 }) => ({ parts: [['white', box(w, 2.8, 0.1).translate(0, 0, -d / 2)], ['white', T(box(0.1, 2.8, d), -w / 2, 0, 0)], ['white', T(box(w, 0.02, d), 0, 0, 0)], ['white', T(cyl(0.4, 0.4, w, 8, 1).rotateZ(Math.PI / 2).scale(1, 0.5, 0.5), 0, 0.1, -d / 2 + 0.2)]], foot: null }),
  softbox: () => ({ parts: [['charcoal', cyl(0.3, 0.3, 0.02, 5)], ['charcoal', cyl(0.015, 0.015, 1.7, 4)], ['white', T(box(0.6, 0.8, 0.3).rotateX(0.3), 0, 1.6, 0)], ['led', T(box(0.55, 0.75, 0.02).rotateX(0.3), 0, 1.62, 0.16)]], foot: [0.6, 0.6] }),
  podcast: () => ({ parts: [['walnut', T(rbox(1.6, 0.04, 0.9, 0.3), 0, 0.73, 0)], ['charcoal', cyl(0.06, 0.06, 0.73, 6)], ...[-0.45, 0.45].flatMap((x) => [['black', T(cyl(0.008, 0.008, 0.3, 4), x, 0.77, -0.2)], ['black', T(cyl(0.035, 0.035, 0.14, 8).rotateX(0.6), x, 1.05, -0.15)], ['black', T(box(0.22, 0.03, 0.16), x, 0.77, 0.15)]])], foot: [1.6, 0.9] }),
  acoustic: ({ w = 2.4 }) => ({ parts: Array.from({ length: Math.round(w / 0.6) }, (_, i) => [i % 2 ? 'felt' : 'felt2', T(box(0.56, 1.2, 0.05), -w / 2 + 0.3 + i * 0.6, 0.8, 0)]), foot: null }),
  // --- community & kids ---
  softPlay: ({ w = 4, d = 3 }) => { const p = [['acc', box(w, 0.25, d)]]; const cols = ['red', 'yellow', 'blue', 'green', 'orange'];
    for (let i = 0; i < 4; i++) p.push([cols[i], T(box(w / 4 - 0.05, 0.4 + i * 0.25, d * 0.45), -w / 2 + w / 8 + i * w / 4, 0.25, -d / 4)]);
    p.push(['net', T(box(w, 1.6, 0.04), 0, 0.25, -d / 2)], ['yellow', T(box(0.7, 0.06, 1.8).rotateX(-0.55), w / 2 - 0.5, 0.75, d / 4)], ['blue', T(box(1.6, 0.5, 1.4), -w / 2 + 0.9, 0.25, d / 4)]);
    for (let i = 0; i < 40; i++) p.push([pick(cols), T(ball(0.06, 4), -w / 2 + 0.2 + rnd() * 1.4, 0.75 + rnd() * 0.05, d / 4 - 0.6 + rnd() * 1.2)]); return { parts: p, foot: [w, d] }; },
  kidsTable: ({ k = 'acc' }) => ({ parts: [['oakL', T(rbox(1.2, 0.03, 0.7, 0.15), 0, 0.52, 0)], ...legs4('oakL', 1.2, 0.7, 0.52, 0.02, 0.1), ...[[-0.35, -0.5], [0.35, -0.5], [-0.35, 0.5], [0.35, 0.5]].flatMap(([x, z]) => [[pick(['red', 'yellow', 'blue', 'green']), T(box(0.3, 0.03, 0.3), x, 0.3, z)], ['oakL', T(box(0.3, 0.25, 0.03), x, 0.33, z + (z > 0 ? 0.14 : -0.14))], ...legs4('oakL', 0.3, 0.3, 0.3, 0.01, 0.03).map(([m, g]) => [m, g.translate(x, 0, z)])]), ...Array.from({ length: 4 }, (_, i) => [pick(['red', 'yellow', 'blue']), T(box(0.12, 0.05, 0.08), -0.4 + i * 0.25, 0.55, 0)])], foot: [1.2, 1.4] }),
  toyShelf: ({ w = 1.6 }) => { const p = [['oakL', box(w, 0.9, 0.35)]]; for (let i = 0; i < Math.round(w / 0.4); i++) for (const y of [0.05, 0.47]) p.push([pick(['red', 'yellow', 'blue', 'green', 'orange']), T(box(0.34, 0.36, 0.3), -w / 2 + 0.2 + i * 0.4, y, 0.03)]); return { parts: p, foot: [w, 0.38] }; },
  cubbies: ({ w = 2.4 }) => { const p = [['oakL', box(w, 1.3, 0.4)], ['oakL', T(box(w, 0.35, 0.4), 0, 0, 0.35)]]; for (let i = 0; i < Math.round(w / 0.4); i++) p.push([pick(['red', 'yellow', 'blue', 'green']), T(box(0.3, 0.35, 0.3), -w / 2 + 0.2 + i * 0.4, 0.75, 0.06)], ['acc2', T(box(0.25, 0.3, 0.25), -w / 2 + 0.2 + i * 0.4, 0.38, 0.06)]); return { parts: p, foot: [w, 0.75] }; },
  playKitchen: () => ({ parts: [['white', box(1.2, 0.6, 0.4)], ['red', T(box(1.2, 0.03, 0.42), 0, 0.6, 0)], ['charcoal', T(cyl(0.08, 0.08, 0.02, 8), -0.3, 0.63, 0)], ['charcoal', T(cyl(0.08, 0.08, 0.02, 8), 0, 0.63, 0)], ['yellow', T(box(0.5, 0.4, 0.05), 0.3, 0.7, -0.18)]], foot: [1.2, 0.4] }),
  changingTable: () => ({ parts: [['white', box(1.0, 0.9, 0.6)], ['acc2', T(rbox(0.9, 0.1, 0.55, 0.04), 0, 0.9, 0)], ['white', T(cyl(0.18, 0.16, 0.05, 10), 0.6, 0.85, 0)]], foot: [1.4, 0.6] }),
  kidsSinks: ({ n = 3 }) => ({ parts: [['white', box(n * 0.5, 0.55, 0.45)], ...Array.from({ length: n }, (_, i) => ['white', T(cyl(0.15, 0.12, 0.08, 8), -n * 0.25 + 0.25 + i * 0.5, 0.55, 0)]), ['mirror', T(box(n * 0.5, 0.5, 0.02), 0, 0.8, -0.21)]], foot: [n * 0.5, 0.45] }),
  piano: () => ({ parts: [['black', box(1.45, 1.15, 0.6)], ['white', T(box(1.25, 0.03, 0.25), 0, 0.74, 0.3)], ['black', T(box(1.25, 0.04, 0.12), 0, 0.76, 0.38)], ['black', T(box(0.6, 0.48, 0.32), 0, 0, 0.75)]], foot: [1.45, 1.1] }),
  drums: () => ({ parts: [['red', T(cyl(0.28, 0.28, 0.45, 10).rotateX(Math.PI / 2), 0, 0.3, -0.1)], ['white', T(cyl(0.18, 0.18, 0.15, 10), -0.35, 0.6, 0.15)], ['white', T(cyl(0.16, 0.16, 0.15, 10), 0.3, 0.6, 0.15)], ['brass', T(cyl(0.22, 0.22, 0.01, 10), -0.55, 1.1, -0.2)], ['brass', T(cyl(0.2, 0.2, 0.01, 10), 0.55, 1.05, -0.2)], ['chrome', T(cyl(0.01, 0.01, 1.1, 4), -0.55, 0, -0.2)], ['chrome', T(cyl(0.01, 0.01, 1.05, 4), 0.55, 0, -0.2)], ['black', T(cyl(0.17, 0.17, 0.08, 8), 0, 0.45, 0.6)]], foot: [1.4, 1.3] }),
  guitar: ({ k = 'walnut' }) => ({ parts: [['black', cyl(0.12, 0.12, 0.3, 4)], [k, T(ball(0.18, 7).scale(1, 1.3, 0.4), 0, 0.45, 0)], ['walnut', T(box(0.05, 0.6, 0.03), 0, 0.7, 0)]], foot: null }),
  workbench: ({ w = 2.2 }) => ({ parts: [['oak', T(box(w, 0.06, 0.8), 0, 0.88, 0)], ['charcoal', T(box(w - 0.1, 0.04, 0.7), 0, 0.2, 0)], ...legs4('charcoal', w, 0.8, 0.88, 0.03, 0.05), ['charcoal', T(box(0.15, 0.12, 0.25), -w / 2 + 0.2, 0.94, 0)], ['acc', T(box(0.3, 0.1, 0.15), 0.2, 0.94, 0.1)], ['oakL', T(box(0.4, 0.05, 0.2), -0.3, 0.94, 0.05)]], foot: [w, 0.8] }),
  pegboard: ({ w = 2.4 }) => { const p = [['oakL', T(box(w, 1.2, 0.03), 0, 0.95, 0)]]; for (let i = 0; i < Math.round(w / 0.18); i++) p.push([pick(['red', 'charcoal', 'yellow', 'steel', 'blue']), T(box(0.04, 0.2 + rnd() * 0.25, 0.04), -w / 2 + 0.1 + i * 0.18, 1.2 + rnd() * 0.5, 0.04)]); return { parts: p, foot: null }; },
  printer3d: () => ({ parts: [['charcoal', box(0.5, 0.75, 0.5)], ['white', T(box(0.46, 0.5, 0.46), 0, 0.75, 0)], ['glass', T(box(0.47, 0.5, 0.47), 0, 0.75, 0)], ['acc', T(box(0.15, 0.12, 0.15), 0, 0.8, 0)]], foot: null }),
  easel: () => ({ parts: [['oak', T(box(0.05, 1.6, 0.05).rotateX(0.15), -0.25, 0, 0)], ['oak', T(box(0.05, 1.6, 0.05).rotateX(0.15), 0.25, 0, 0)], ['oak', T(box(0.04, 1.6, 0.04).rotateX(-0.3), 0, 0, -0.35)], ['white', T(box(0.6, 0.75, 0.03).rotateX(0.15), 0, 0.85, 0.1)], [pick(['acc', 'blue', 'yellow', 'red']), T(box(0.4, 0.4, 0.01).rotateX(0.15), 0, 1.0, 0.13)]], foot: [0.7, 0.6] }),
  artPanel: ({ w = 2.4 }) => { const p = [['white', box(w, 2.3, 0.12)]]; for (const s of [-1, 1]) for (let i = 0; i < Math.round(w / 1.1); i++) { const fw = 0.6 + rnd() * 0.3, fh = 0.6 + rnd() * 0.4, x = -w / 2 + 0.55 + i * 1.1; p.push(['black', T(box(fw + 0.06, fh + 0.06, 0.02), x, 1.1, s * 0.07)], [pick(['acc', 'blue', 'yellow', 'red', 'teal', 'orange', 'cream']), T(box(fw, fh, 0.01), x, 1.13, s * 0.08)]); } return { parts: p, foot: [w, 0.4] }; },
  plinth: ({ k = 'acc' }) => ({ parts: [['white', box(0.5, 0.9, 0.5)], [k, T(ball(0.2, 6).scale(0.8, 1.5, 0.8), 0, 1.15, 0)]], foot: [0.5, 0.5] }),
  bench: ({ w = 1.6, k = 'oak' }) => ({ parts: [[k, T(box(w, 0.05, 0.4), 0, 0.43, 0)], ...legs4('charcoal', w, 0.4, 0.43, 0.02, 0.08)], foot: [w, 0.4] }),
  beanbag: ({ k = 'acc' }) => ({ parts: [[k, T(ball(0.42, 8).scale(1, 0.55, 1), 0, 0.23, 0)]], foot: [0.8, 0.8] }),
  cushion: ({ k = 'cream' }) => ({ parts: [[k, T(rbox(0.6, 0.12, 0.6, 0.1), 0, 0, 0)]], foot: null }),
  buffet: ({ w = 2.4 }) => ({ parts: [['white', box(w, 0.75, 0.8)], ['cream', T(box(w + 0.04, 0.02, 0.84), 0, 0.75, 0)], ...Array.from({ length: Math.round(w / 0.45) }, (_, i) => [pick(['chrome', 'white']), T(cyl(0.16, 0.16, 0.08, 10), -w / 2 + 0.25 + i * 0.45, 0.77, 0)]), ['pink', T(cyl(0.15, 0.15, 0.25, 10), w / 2 - 0.25, 0.77, 0.1)]], foot: [w, 0.8] }),
  balloons: () => ({ parts: [['chrome', cyl(0.06, 0.06, 0.04, 6)], ...Array.from({ length: 6 }, (_, i) => [['red', 'yellow', 'blue', 'pink', 'acc', 'white'][i], T(ball(0.15, 6).scale(1, 1.2, 1), Math.cos(i) * 0.25, 1.5 + (i % 3) * 0.2, Math.sin(i) * 0.25)])], foot: null }),
  kitchenIsland: ({ w = 2.4 }) => ({ parts: [['oak', box(w, 0.9, 0.9)], ['stone', T(box(w + 0.1, 0.04, 1.0), 0, 0.9, 0)], ['chrome', T(cyl(0.015, 0.015, 0.3, 4), 0, 0.94, -0.3)], ['white', T(cyl(0.12, 0.12, 0.02, 8), 0.5, 0.94, 0)], ['green', T(ball(0.1, 5), -0.6, 1.0, 0.1)]], foot: [w, 0.9] }),
  kitchenWall: ({ w = 3 }) => ({ parts: [['white', box(w, 0.9, 0.6)], ['stone', T(box(w, 0.04, 0.62), 0, 0.9, 0)], ['white', T(box(w, 0.7, 0.35), 0, 1.5, -0.12)], ['chrome', T(box(0.5, 0.02, 0.4), -w / 4, 0.92, 0)], ['charcoal', T(box(0.6, 0.02, 0.5), w / 4, 0.92, 0)], ['steel', T(box(0.6, 1.9, 0.62), w / 2 + 0.3, 0, 0)]], foot: [w + 0.6, 0.6] }),
  fountain: () => ({ parts: [['stone', cyl(0.6, 0.65, 0.4, 14)], ['water', T(cyl(0.52, 0.52, 0.02, 14), 0, 0.38, 0)], ['stone', T(ball(0.2, 6), 0, 0.5, 0)]], foot: [1.3, 1.3] }),
  noticeBoard: ({ w = 1.8 }) => ({ parts: [['felt', T(box(w, 1.0, 0.03), 0, 1.0, 0)], ...Array.from({ length: 8 }, (_, i) => [pick(['white', 'yellow', 'cream', 'acc2']), T(box(0.21, 0.29, 0.01), -w / 2 + 0.2 + (i % 4) * (w / 4), 1.15 + (i >> 2) * 0.4, 0.02)])], foot: null }),
  cabinet: ({ w = 0.9, h = 1.9 }) => ({ parts: [['white', box(w, h, 0.45)], ['chrome', T(box(0.02, 0.3, 0.02), 0, h * 0.5, 0.23)]], foot: [w, 0.45] }),
  // --- sport ---
  treadmill: () => ({ parts: [['charcoal', box(0.85, 0.2, 2.0)], ['black', T(box(0.65, 0.02, 1.5), 0, 0.2, -0.15)], ['steel', T(box(0.06, 1.2, 0.06), -0.38, 0.2, 0.8)], ['steel', T(box(0.06, 1.2, 0.06), 0.38, 0.2, 0.8)], ['black', T(box(0.8, 0.35, 0.12).rotateX(-0.4), 0, 1.35, 0.82)], ['screen', T(box(0.4, 0.25, 0.02).rotateX(-0.4), 0, 1.45, 0.76)]], foot: [0.9, 2.0] }),
  spinBike: ({ k = 'acc' }) => ({ parts: [['charcoal', box(0.5, 0.06, 1.1)], [k, T(box(0.09, 0.85, 0.09).rotateX(-0.2), 0, 0.06, 0.05)], ['black', T(rbox(0.26, 0.08, 0.3, 0.05), 0, 0.9, -0.1)], ['chrome', T(box(0.5, 0.05, 0.05), 0, 1.05, 0.45)], ['chrome', T(box(0.06, 0.4, 0.06).rotateX(0.3), 0, 0.65, 0.35)], [k, T(cyl(0.25, 0.25, 0.08, 12).rotateZ(Math.PI / 2), 0, 0.35, 0.35)]], foot: [0.6, 1.2] }),
  elliptical: () => ({ parts: [['charcoal', box(0.65, 0.15, 1.8)], ['black', T(box(0.5, 0.5, 0.4), 0, 0.15, -0.6)], ['steel', T(box(0.06, 1.5, 0.06).rotateX(0.2), -0.25, 0.15, 0.5)], ['steel', T(box(0.06, 1.5, 0.06).rotateX(0.2), 0.25, 0.15, 0.5)], ['screen', T(box(0.3, 0.2, 0.05), 0, 1.4, 0.75)]], foot: [0.7, 1.9] }),
  rower: () => ({ parts: [['charcoal', T(box(0.15, 0.1, 2.3), 0, 0.15, 0)], ['black', T(rbox(0.3, 0.06, 0.3, 0.05), 0, 0.3, -0.3)], ['acc', T(cyl(0.3, 0.3, 0.15, 12).rotateZ(Math.PI / 2), 0, 0.3, 1.0)], ['steel', T(box(0.5, 0.04, 0.04), 0, 0.15, -1.1)]], foot: [0.6, 2.4] }),
  squatRack: () => ({ parts: [...[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, z]) => ['charcoal', T(box(0.07, 2.3, 0.07), x, 0, z)]), ['charcoal', T(box(1.3, 0.07, 0.07), 0, 2.25, -0.6)], ['charcoal', T(box(1.3, 0.07, 0.07), 0, 2.25, 0.6)], ['chrome', T(cyl(0.015, 0.015, 2.1, 5).rotateZ(Math.PI / 2), 0, 1.4, 0.4)], ...[-0.85, 0.85].map((x) => ['black', T(cyl(0.22, 0.22, 0.06, 12).rotateZ(Math.PI / 2), x, 1.4, 0.4)]), ['rubberM', T(box(1.6, 0.02, 1.8), 0, 0, 0)]], foot: [1.8, 1.8] }),
  benchPress: () => ({ parts: [['charcoal', box(0.35, 0.42, 1.2)], ['black', T(rbox(0.3, 0.08, 1.2, 0.04), 0, 0.42, 0)], ['charcoal', T(box(0.07, 1.1, 0.07), -0.5, 0, -0.5)], ['charcoal', T(box(0.07, 1.1, 0.07), 0.5, 0, -0.5)], ['chrome', T(cyl(0.015, 0.015, 1.9, 5).rotateZ(Math.PI / 2), 0, 1.05, -0.5)], ...[-0.75, 0.75].map((x) => ['black', T(cyl(0.2, 0.2, 0.06, 12).rotateZ(Math.PI / 2), x, 1.05, -0.5)])], foot: [1.8, 1.3] }),
  cable: () => ({ parts: [['charcoal', T(box(0.1, 2.2, 0.1), -0.9, 0, 0)], ['charcoal', T(box(0.1, 2.2, 0.1), 0.9, 0, 0)], ['charcoal', T(box(1.9, 0.1, 0.1), 0, 2.2, 0)], ['black', T(box(0.3, 1.1, 0.15), -0.75, 0.1, -0.1)], ['black', T(box(0.3, 1.1, 0.15), 0.75, 0.1, -0.1)], ['acc', T(box(1.9, 0.1, 0.12), 0, 2.05, 0.02)]], foot: [2.0, 0.6] }),
  dumbbells: ({ w = 2.4 }) => { const p = [['charcoal', box(w, 0.75, 0.6)]]; for (let i = 0; i < Math.round(w / 0.24); i++) for (const [y, z] of [[0.45, 0.1], [0.75, -0.12]]) { const r = 0.05 + (i / (w / 0.24)) * 0.05; p.push(['black', T(cyl(r, r, 0.35, 8).rotateX(Math.PI / 2), -w / 2 + 0.12 + i * 0.24, y + r, z)]); } return { parts: p, foot: [w, 0.6] }; },
  kettlebells: () => ({ parts: Array.from({ length: 6 }, (_, i) => [[i % 2 ? 'acc' : 'black', T(ball(0.1 + i * 0.01, 6), -0.75 + i * 0.3, 0.12, 0)], ['black', T(cyl(0.05, 0.05, 0.06, 6), -0.75 + i * 0.3, 0.24 + i * 0.01, 0)]]).flat(), foot: null }),
  rig: ({ w = 4 }) => { const p = [['rubberM', box(w, 0.02, 2.2)]]; for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 3) for (const z of [-0.6, 0.6]) p.push(['charcoal', T(box(0.08, 2.6, 0.08), x, 0, z)]); p.push(['charcoal', T(box(w, 0.08, 0.08), 0, 2.55, -0.6)], ['charcoal', T(box(w, 0.08, 0.08), 0, 2.55, 0.6)], ['chrome', T(cyl(0.02, 0.02, w, 6).rotateZ(Math.PI / 2), 0, 2.3, 0)], ['acc', T(box(0.08, 1.2, 0.05), -w / 2 + 0.5, 1.2, 0)], ['acc', T(box(0.08, 1.2, 0.05), w / 2 - 0.5, 1.2, 0)], ...[0, 1, 2].map((i) => ['oakL', T(box(0.5 + i * 0.1, 0.3 + i * 0.15, 0.6), -w / 2 + 0.6 + i * 0.8, 0, 1.4)]), ...[0, 1].map((i) => ['black', T(cyl(0.18, 0.18, 0.35, 10), w / 2 - 0.5 - i * 0.45, 0, 1.4)])); return { parts: p, foot: [w, 2.2] }; },
  yogaMat: ({ k = 'acc2' }) => ({ parts: [[k, box(0.62, 0.012, 1.8)], ['cream', T(box(0.23, 0.1, 0.15), 0.18, 0.012, -0.75)]], foot: null }),
  mirrorWall: ({ w = 4 }) => ({ parts: [['mirror', T(box(w, 2.0, 0.03), 0, 0.2, 0)], ['chrome', T(box(w, 0.04, 0.05), 0, 1.05, 0.06)]], foot: null }),
  lockers: ({ w = 2.4, k = 'acc' }) => { const p = [[k, box(w, 1.9, 0.5)], ['oak', T(box(w, 0.42, 0.35), 0, 0, 0.45)]]; for (let i = 1; i < Math.round(w / 0.4); i++) p.push(['charcoal', T(box(0.015, 1.8, 0.02), -w / 2 + i * 0.4, 0.05, 0.25)]); return { parts: p, foot: [w, 0.65] }; },
  showers: ({ n = 3 }) => ({ parts: [...Array.from({ length: n + 1 }, (_, i) => ['glass', T(box(0.03, 2.0, 1.0), -n * 0.5 + i, 0.05, 0)]), ['tile', T(box(n, 2.1, 0.06), 0, 0, -0.5)], ...Array.from({ length: n }, (_, i) => ['chrome', T(cyl(0.1, 0.1, 0.02, 8), -n * 0.5 + 0.5 + i, 1.95, -0.3)])], foot: [n, 1.0] }),
  pool: ({ w = 10, d = 5 }) => { const p = [['tile', box(w + 1.6, 0.03, d + 1.6)], ['water', T(box(w, 0.04, d), 0, 0.02, 0)]]; for (let i = 1; i < Math.round(d / 1.7); i++) p.push(['acc', T(box(w, 0.04, 0.05), 0, 0.05, -d / 2 + i * (d / Math.round(d / 1.7)))]); p.push(['chrome', T(cyl(0.025, 0.025, 1.0, 5), w / 2 - 0.4, 0, -d / 2 - 0.3)], ['chrome', T(cyl(0.025, 0.025, 1.0, 5), w / 2 - 0.9, 0, -d / 2 - 0.3)]); return { parts: p, foot: [w + 1.6, d + 1.6] }; },
  sauna: () => ({ parts: [['oak', box(2.6, 2.2, 2.2)], ['glass', T(box(0.8, 1.9, 0.04), 0.6, 0.1, 1.1)], ['oakL', T(box(2.4, 0.08, 0.6), 0, 0.5, -0.7)], ['oakL', T(box(2.4, 0.08, 0.6), 0, 0.95, -0.95)]], foot: [2.6, 2.2] }),
  // --- people ---
  person: ({ k = 'acc', h = 1.72 }) => ({ parts: person(k, h), foot: null }),
  personSit: ({ k = 'acc' }) => ({ parts: person(k, 1.72, true), foot: null }),
  child: ({ k = 'yellow' }) => ({ parts: person(k, 1.05), foot: null }),
  childSit: ({ k = 'red' }) => ({ parts: person(k, 1.0, true).map(([m, g]) => [m, g.translate(0, -0.12, 0)]), foot: null }),
};
const SHIRTS = ['acc', 'cream', 'charcoal', 'white', 'denim', 'fabric', 'acc2', 'red', 'teal'];

/* ---------- zones and the layout API ---------- */
const FRONT = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const footOf = (kind, params) => KIT[kind](params || {}).foot;

/* zone(out, rect [x0,y0,x1,y1] in plan, front 'N'|'S'|'E'|'W', polys: plan polygons the items must stay inside) → P
   P.w (along the front), P.d (depth); local x right when facing the front from inside, local +z = towards the front */
export function zone(out, rect, front, polys) {
  const [x0, y0, x1, y1] = rect, b = FRONT[front] || FRONT.S, a = [-b[1], b[0]];
  // a must be "right" when looking along b in a y-down frame: for b = S (0,1) → right is W (−1,0)… keep plan handedness:
  // local frame (x, z) ↔ plan via p = c + A·x + B·z with det[A B] = det[x y] = +1 → A = (b.y, −b.x)
  a[0] = b[1]; a[1] = -b[0];
  const W = Math.abs(a[0]) ? x1 - x0 : y1 - y0, D = Math.abs(b[0]) ? x1 - x0 : y1 - y0;
  const c = [(x0 + x1) / 2, (y0 + y1) / 2];
  const toPlan = (lx, lz) => [c[0] + a[0] * lx + b[0] * lz, c[1] + a[1] * lx + b[1] * lz];
  const ok = (x, y) => !polys || polys.some((p) => inPoly(x, y, p));
  const inside = (s, e, at) => { const r = []; let a = null; const n = Math.max(2, Math.ceil((e - s) / 0.15)); for (let i = 0; i <= n; i++) { const t = s + ((e - s) * i) / n, q = at(t), o = ok(q[0], q[1]); if (o && a === null) a = t; if ((!o || i === n) && a !== null) { const b = o ? t : t - (e - s) / n; if (b - a > 0.3) r.push([a, b]); a = null; } } return r; };
  const P = {
    w: W, d: D, front, rect,
    toPlan,
    // the same, written in plan coordinates: face = the plan side the item's front looks to (N/S/E/W)
    loc(px, py) { const dx = px - c[0], dy = py - c[1]; return [a[0] * dx + a[1] * dy, b[0] * dx + b[1] * dy]; },
    yawP(face) { const v = FRONT[face]; return Math.atan2(a[0] * v[0] + a[1] * v[1], b[0] * v[0] + b[1] * v[1]); },
    putP(kind, px, py, face = 'S', params = {}) { const [x, z] = P.loc(px, py); return P.put(kind, x, z, P.yawP(face), params); },
    wallP(px0, py0, px1, py1, o = {}) { const [xa, za] = P.loc(px0, py0), [xb, zb] = P.loc(px1, py1); const d = o.doors ? o.doors.map(([q, w]) => [Math.abs(xb - xa) > Math.abs(zb - za) ? P.loc(...(Math.abs(px1 - px0) > Math.abs(py1 - py0) ? [q, py0] : [px0, q]))[0] : P.loc(...(Math.abs(px1 - px0) > Math.abs(py1 - py0) ? [q, py0] : [px0, q]))[1], w]) : []; if (Math.abs(xb - xa) > Math.abs(zb - za)) P.wallX(za, Math.min(xa, xb), Math.max(xa, xb), { ...o, doors: d }); else P.wallZ(xa, Math.min(za, zb), Math.max(za, zb), { ...o, doors: d }); },
    put(kind, x, z, yaw = 0, params = {}, force = false) {
      const f = footOf(kind, params), cs = Math.cos(yaw), sn = Math.sin(yaw);
      if (f && !force) {
        const [fw, fd] = f; const m = 0.04;
        for (const [lx, lz] of [[-fw / 2 + m, -fd / 2 + m], [fw / 2 - m, -fd / 2 + m], [fw / 2 - m, fd / 2 - m], [-fw / 2 + m, fd / 2 - m]]) {
          const px = x + lx * cs + lz * sn, pz = z - lx * sn + lz * cs;
          if (Math.abs(px) > W / 2 + 0.01 || Math.abs(pz) > D / 2 + 0.01) return false;
          const [qx, qy] = toPlan(px, pz); if (!ok(qx, qy)) return false;
        }
      } else { const [qx, qy] = toPlan(x, z); if (!ok(qx, qy) && !force) return false; }
      const [px, py] = toPlan(x, z);
      const dl = [sn, cs]; // the item's +z after yaw, in local (x, z)
      out.push({ kind, params, x: px, y: py, dx: a[0] * dl[0] + b[0] * dl[1], dy: a[1] * dl[0] + b[1] * dl[1] });
      return true;
    },
    // partitions: along local x at depth z (from x0 to x1), or along z at x; doors = [[centre, width]…]
    // walls are cut to the unit outline, so a partition never runs through the neighbour
    wallX(z, xa, xb, { doors = [], glass = false, h = 2.4, k = 'plaster' } = {}) { segs(xa, xb, doors).flatMap(([s, e]) => inside(s, e, (t) => toPlan(t, z))).forEach(([s, e]) => P.put(glass ? 'glassWall' : 'wall', (s + e) / 2, z, 0, { l: e - s, h, k }, true)); },
    wallZ(x, za, zb, { doors = [], glass = false, h = 2.4, k = 'plaster' } = {}) { segs(za, zb, doors).flatMap(([s, e]) => inside(s, e, (t) => toPlan(x, t))).forEach(([s, e]) => P.put(glass ? 'glassWall' : 'wall', x, (s + e) / 2, Math.PI / 2, { l: e - s, h, k }, true)); },
    patch(xa, za, xb, zb, k) { P.put('patch', (xa + xb) / 2, (za + zb) / 2, 0, { w: Math.abs(xb - xa), d: Math.abs(zb - za), k }, true); },
    row(kind, z, { gap, from, to, yaw = 0, params } = {}) { const f = footOf(kind, params) || [0.5, 0.5]; gap = gap ?? f[0] + 0.3; from = from ?? -W / 2 + f[0] / 2 + 0.15; to = to ?? W / 2 - f[0] / 2 - 0.15; let n = 0; for (let x = from; x <= to + 1e-6; x += gap) n += P.put(kind, x, z, yaw, params) ? 1 : 0; return n; },
    col(kind, x, { gap, from, to, yaw = 0, params } = {}) { const f = footOf(kind, params) || [0.5, 0.5]; gap = gap ?? f[0] + 0.3; from = from ?? -D / 2 + f[0] / 2 + 0.15; to = to ?? D / 2 - f[0] / 2 - 0.15; for (let z = from; z <= to + 1e-6; z += gap) P.put(kind, x, z, yaw, params); },
    grid(kind, { x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, sx, sz, yaw = 0, params, inset = 0.5 } = {}) { const f = footOf(kind, params) || [0.5, 0.5]; sx = sx ?? f[0] + 0.8; sz = sz ?? f[1] + 1.0; const nx = Math.max(1, Math.floor((x1 - x0 - 2 * inset - f[0]) / sx) + 1), nz = Math.max(1, Math.floor((z1 - z0 - 2 * inset - f[1]) / sz) + 1); const ox = (x0 + x1) / 2 - ((nx - 1) * sx) / 2, oz = (z0 + z1) / 2 - ((nz - 1) * sz) / 2; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) P.put(kind, ox + i * sx, oz + j * sz, yaw, params); },
    people(n, { x0 = -W / 2 + 0.8, x1 = W / 2 - 0.8, z0 = -D / 2 + 0.8, z1 = D / 2 - 0.8, kind = 'person' } = {}) { for (let i = 0; i < n; i++) P.put(kind, x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0), rnd() * 6.28, { k: pick(SHIRTS) }); },
    sub(lx0, lz0, lx1, lz1, f2 = 'S') { // a sub-zone given in local coords; f2 relative: 'S' = same front, 'N' = back, 'E' = local right, 'W' = local left
      const [ax, ay] = toPlan(lx0, lz0), [bx, by] = toPlan(lx1, lz1);
      const map = { S: b, N: [-b[0], -b[1]], E: [a[0], a[1]], W: [-a[0], -a[1]] }[f2];
      const fr = Object.keys(FRONT).find((k) => FRONT[k][0] === Math.round(map[0]) && FRONT[k][1] === Math.round(map[1]));
      return zone(out, [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)], fr, polys);
    },
  };
  return P;
}
const segs = (a, b, doors) => { const s = []; let cur = a; [...doors].sort((p, q) => p[0] - q[0]).forEach(([c, w]) => { if (c - w / 2 > cur + 0.05) s.push([cur, c - w / 2]); cur = Math.max(cur, c + w / 2); }); if (b > cur + 0.05) s.push([cur, b]); return s; };

/* ---------- reusable room recipes (local frame of a zone) ---------- */
const back = (P, o = 0.3) => -P.d / 2 + o, front = (P, o = 0.3) => P.d / 2 - o;
const diner = (P, { r = 0.42, chairs = 4, sx = 2.1, sz = 2.1, x0 = -P.w / 2 + 0.4, x1 = P.w / 2 - 0.4, z0 = -P.d / 2 + 0.4, z1 = P.d / 2 - 0.4, k = 'oak', seat = 'acc', guests = 0.5 } = {}) => {
  const nx = Math.max(1, Math.floor((x1 - x0 - 2 * (r + 0.55)) / sx) + 1), nz = Math.max(1, Math.floor((z1 - z0 - 2 * (r + 0.55)) / sz) + 1);
  const ox = (x0 + x1) / 2 - ((nx - 1) * sx) / 2, oz = (z0 + z1) / 2 - ((nz - 1) * sz) / 2;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = ox + i * sx, z = oz + j * sz; if (!P.put('table', x, z, 0, { r, k })) continue;
    for (let c = 0; c < chairs; c++) { const an = (c / chairs) * Math.PI * 2 + 0.4, cx = x + Math.cos(an) * (r + 0.32), cz = z + Math.sin(an) * (r + 0.32), yaw = Math.atan2(x - cx, z - cz);
      P.put('chair', cx, cz, yaw, { k: seat }); if (rnd() < guests) P.put('personSit', cx, cz, yaw, { k: pick(SHIRTS) }); }
  }
};
const recep = (P, { x = P.w / 2 - 1.6, z = front(P, 1.3), w = 2.0, k = 'oak' } = {}) => { P.put('reception', x, z, Math.PI, { w, k }); P.put('person', x, z - 0.95, Math.PI, { k: 'white' }); };
const waitArea = (P, { x = -P.w / 2 + 1.4, z = front(P, 0.6), n = 4, k = 'acc', yaw = Math.PI } = {}) => { P.put('waitRow', x, z, yaw, { n, k }); if (rnd() > 0.3) P.put('personSit', x - 0.3, z, yaw, { k: pick(SHIRTS) }); };
const plants = (P, pts) => pts.forEach(([x, z]) => P.put('plant', x, z, 0, {}));
// a closed room inside the zone: walls on the given sides with one door
const room = (P, x0, z0, x1, z1, { door = 'S', at = null, dw = 0.9, glass = false, sides = 'NSEW' } = {}) => {
  const mx = at ?? (x0 + x1) / 2, mz = at ?? (z0 + z1) / 2;
  if (sides.includes('N')) P.wallX(z0, x0, x1, { glass, doors: door === 'N' ? [[mx, dw]] : [] });
  if (sides.includes('S')) P.wallX(z1, x0, x1, { glass, doors: door === 'S' ? [[mx, dw]] : [] });
  if (sides.includes('W')) P.wallZ(x0, z0, z1, { glass, doors: door === 'W' ? [[mz, dw]] : [] });
  if (sides.includes('E')) P.wallZ(x1, z0, z1, { glass, doors: door === 'E' ? [[mz, dw]] : [] });
};
const wc = (P, x0, z0, x1, z1, door = 'S') => { room(P, x0, z0, x1, z1, { door }); P.patch(x0, z0, x1, z1, 'tileW'); P.put('sinkUnit', (x0 + x1) / 2, z0 + 0.35, 0, { w: Math.min(0.8, x1 - x0 - 0.3) }); };

/* ---------- unit layouts (keyed by unit code) ---------- */
export const LAYOUT = {};
const def = (codes, fn, floor) => codes.split(' ').forEach((c) => (LAYOUT[c] = { fn, floor }));

// L1 · health centre
def('TP1.1', (P) => { // first aid 24/7: triage desk, two treatment bays with curtains, crash cart, waiting
  recep(P, { x: -P.w / 2 + 1.6, w: 1.8, k: 'white' }); waitArea(P, { x: P.w / 2 - 1.6, n: 4, k: 'mint' });
  const bz = back(P, 1.0); P.put('examBed', -P.w / 4, bz, 0); P.put('examBed', P.w / 4, bz, 0);
  P.put('curtain', 0, bz, Math.PI / 2, { l: 2.2 }); P.put('curtain', -P.w / 4, bz + 1.4, 0, { l: 2.4 }); P.put('curtain', P.w / 4, bz + 1.4, 0, { l: 2.4 });
  P.put('crashCart', -P.w / 2 + 0.5, bz + 0.2, Math.PI / 2); P.put('medCabinet', P.w / 2 - 0.4, bz - 0.2, -Math.PI / 2, { w: 1.0 }); P.put('ultrasound', P.w / 4 + 1.3, bz, 0);
  P.put('person', -P.w / 4 + 0.6, bz + 0.8, Math.PI, { k: 'mint' }); P.put('person', P.w / 4 - 0.5, bz + 0.9, Math.PI, { k: 'white' });
}, 'vinyl');
def('TP1.2', (P) => { // GP: two consulting rooms at the back, waiting at the front
  const zr = back(P) + Math.min(4.2, P.d * 0.5); room(P, -P.w / 2, -P.d / 2, 0, zr, { door: 'S', sides: 'SE' }); room(P, 0, -P.d / 2, P.w / 2, zr, { door: 'S', sides: 'S' });
  for (const s of [-1, 1]) { const cx = s * P.w / 4; P.put('desk', cx - 0.4, back(P, 1.0), 0, { w: 1.2 }); P.put('officeChair', cx - 0.4, back(P, 0.45), Math.PI); P.put('chair', cx - 0.4, back(P, 1.6), Math.PI, { k: 'mint' }); P.put('examBed', cx + 0.2, zr - 0.6, 0, { k: 'mint' }); P.put('sinkUnit', cx + s * 1.0, back(P, 0.3), 0, { w: 0.8 }); P.put('person', cx - 0.4, back(P, 0.45), Math.PI, { k: 'white' }); }
  recep(P, { w: 1.8, k: 'white' }); waitArea(P, { x: -P.w / 2 + 1.5, z: zr + 1.3, n: 5, k: 'mint', yaw: 0 }); waitArea(P, { x: -P.w / 2 + 1.5, n: 4, k: 'mint' }); P.put('plantBig', P.w / 2 - 0.6, zr + 0.8, 0, { s: 0.8 });
}, 'vinyl');
def('TP1.3', (P) => { // paediatrics: two separate waiting areas (glass), play corner, exam room with changing table
  const zr = back(P) + P.d * 0.45; room(P, -P.w / 2, -P.d / 2, P.w / 2, zr, { door: 'S', at: P.w / 4 });
  P.put('desk', -P.w / 4, back(P, 1.0), 0, { w: 1.2 }); P.put('officeChair', -P.w / 4, back(P, 0.45), Math.PI); P.put('examBed', P.w / 4, back(P, 0.7), 0, { k: 'yellow' }); P.put('changingTable', P.w / 4, zr - 0.6, Math.PI); P.put('person', -P.w / 4, back(P, 0.45), Math.PI, { k: 'white' });
  P.wallZ(0, zr, front(P, 1.8), { glass: true }); P.patch(-P.w / 2 + 0.2, zr + 0.2, -0.2, front(P, 1.9), 'kidsFloor'); P.put('softPlay', -P.w / 4, zr + 1.6, 0, { w: Math.min(2.6, P.w / 2 - 0.6), d: 2.0 });
  waitArea(P, { x: P.w / 4, z: zr + 1.0, n: 3, k: 'yellow', yaw: 0 }); waitArea(P, { x: -P.w / 4, z: front(P, 2.4), n: 3, k: 'teal', yaw: Math.PI }); recep(P, { w: 1.6, k: 'white' }); P.put('stroller', P.w / 4, front(P, 2.6), 0.4);
}, 'vinyl');
def('TP1.4', (P) => { // gynaecology: exam room with chair + ultrasound, consulting desk, private WC, small waiting
  const zr = back(P) + P.d * 0.55; room(P, -P.w / 2, -P.d / 2, P.w / 2, zr, { door: 'S', at: -P.w / 4 }); wc(P, P.w / 2 - 1.8, -P.d / 2, P.w / 2, back(P) + 1.8, 'W');
  P.put('gynChair', -P.w / 6, back(P, 1.0), Math.PI); P.put('ultrasound', -P.w / 6 + 1.0, back(P, 0.6), 0); P.put('curtain', -P.w / 6, back(P, 2.3), 0, { l: 2.0 }); P.put('desk', P.w / 4 - 0.6, zr - 1.2, Math.PI, { w: 1.3 }); P.put('officeChair', P.w / 4 - 0.6, zr - 1.8, 0); P.put('chair', P.w / 4 - 0.6, zr - 0.5, Math.PI, { k: 'pink' });
  recep(P, { w: 1.6, k: 'white' }); waitArea(P, { n: 4, k: 'pink' }); P.put('plantBig', 0, front(P, 0.6), 0, { s: 0.7 });
}, 'vinyl');
def('TP1.5', (P) => { // dental: two chairs in glass boxes, sterilisation, reception
  const zr = back(P) + P.d * 0.55; P.wallX(zr, -P.w / 2, P.w / 2, { glass: true, doors: [[-P.w / 4, 0.9], [P.w / 4, 0.9]] }); P.wallZ(0, -P.d / 2, zr, { glass: true });
  for (const s of [-1, 1]) { P.put('dentalChair', s * P.w / 4, back(P, 1.4), Math.PI); P.put('sinkUnit', s * P.w / 4, back(P, 0.3), 0, { w: 1.2 }); P.put('person', s * P.w / 4 + 0.55, back(P, 2.1), Math.PI, { k: 'teal' }); }
  recep(P, { w: 1.6, k: 'white' }); waitArea(P, { n: 3, k: 'teal' });
}, 'vinyl');
def('TP1.6', (P) => { // laboratory: blood draw booths straight from the street, lab benches behind glass
  const zr = back(P) + P.d * 0.45; P.wallX(zr, -P.w / 2, P.w / 2, { glass: true, doors: [[P.w / 2 - 1.2, 0.9]] });
  P.row('labBench', back(P, 0.45), { gap: 3.3, params: { w: 3 } }); P.put('steelFridge', P.w / 2 - 0.8, zr - 0.6, Math.PI, { w: 1.2 }); P.put('person', -P.w / 4, back(P, 1.2), Math.PI, { k: 'white' }); P.put('person', P.w / 6, back(P, 1.2), Math.PI, { k: 'white' });
  for (let i = 0; i < 3; i++) { const x = -P.w / 2 + 1.3 + i * 1.6; P.put('bloodChair', x, zr + 1.1, 0); if (i < 2) P.wallZ(x + 0.8, zr, zr + 2.0, { h: 1.6 }); }
  recep(P, { w: 1.8, k: 'white' }); waitArea(P, { x: 0, n: 5, k: 'mint' }); P.put('tv', -P.w / 2 + 1.2, front(P, 1.6), Math.PI / 2, { w: 1.0 });
}, 'vinyl');
def('TP1.7', (P) => { P.put('pharmacyWall', 0, back(P, 0.25), 0, { w: Math.min(P.w - 1, 5) }); P.put('pharmacyCounter', 0, back(P, 1.6), Math.PI, { w: Math.min(P.w - 1.6, 4) }); P.put('person', -0.6, back(P, 1.0), Math.PI, { k: 'white' }); P.row('gondola', 0.6, { gap: 2.9, params: { w: 2.4, h: 1.4, pal: ['white', 'acc2', 'blue', 'green', 'cream'] } }); P.put('person', P.w / 4, back(P, 2.6), 0, { k: 'denim' }); }, 'terrazzo');
def('PP1.1', (P) => { recep(P, { x: 0, z: back(P, 1.6), w: 2.6, k: 'white' }); P.put('medCabinet', -P.w / 2 + 0.3, back(P, 0.8), Math.PI / 2, { w: 1.0 }); P.put('medCabinet', -P.w / 2 + 0.3, back(P, 2.0), Math.PI / 2, { w: 1.0 }); waitArea(P, { x: -P.w / 4, z: front(P, 1.0), n: 4, k: 'mint' }); waitArea(P, { x: P.w / 4, z: 0.4, n: 3, k: 'mint', yaw: -Math.PI / 2 }); P.put('scooter', P.w / 2 - 0.5, front(P, 1.0), Math.PI, { k: 'red' }); plants(P, [[P.w / 2 - 0.5, back(P, 0.4)]]); }, 'vinyl');
def('PP1.2', (P) => { // physio: curtained beds + exercise area
  P.row('massageBed', back(P, 0.7), { gap: 2.4, params: { k: 'mint' } }); for (let x = -P.w / 2 + 2.4; x < P.w / 2 - 1.2; x += 2.4) P.put('curtain', x - 0.2, back(P, 1.2), Math.PI / 2, { l: 2.0 });
  P.patch(-P.w / 2 + 0.5, 0, P.w / 2 - 0.5, front(P, 0.5), 'rubber'); P.row('yogaMat', front(P, 1.6), { gap: 1.0, from: -P.w / 2 + 1.0, to: P.w / 4 }); P.put('kettlebells', P.w / 4 + 0.6, 0.5, 0); P.put('mirrorWall', P.w / 2 - 0.05, front(P, 2.0), -Math.PI / 2, { w: 3 }); P.put('person', -P.w / 4, front(P, 1.4), 0, { k: 'mint' }); P.put('person', 0, back(P, 1.4), 0, { k: 'white' });
}, 'wood');
def('PP1.3', (P) => { for (const s of [-1, 1]) { const x = s * P.w / 4; P.put('armchair', x - 0.6, -0.4, 0.5, { k: 'fabric' }); P.put('armchair', x + 0.6, -0.4, -0.5, { k: 'acc2' }); P.put('lowTable', x, 0.4, 0, { w: 0.6, d: 0.6 }); P.put('rug', x, 0, 0, { w: 2.4, d: 2.2 }); P.put('bookcase', x, back(P, 0.2), 0, { w: 1.4 }); P.put('lamp', x + 1.2, back(P, 0.6), 0); }
  room(P, 0 - 0.05, -P.d / 2, 0.05, front(P, 1.8), { sides: 'W' }); P.wallX(front(P, 1.8), -P.w / 2, P.w / 2, { doors: [[-P.w / 4, 0.9], [P.w / 4, 0.9]] }); waitArea(P, { x: -P.w / 4, n: 3, k: 'fabric' }); plants(P, [[P.w / 2 - 0.5, front(P, 0.5)]]); }, 'wood');

// L2 · services
def('TP2.1', (P) => { P.col('salonStation', -P.w / 2 + 0.55, { gap: 1.2, from: -P.d / 2 + 0.8, to: P.d / 2 - 2.0, yaw: Math.PI / 2 }); P.row('washBasin', back(P, 0.3), { gap: 0.8, from: 0, to: P.w / 2 - 0.5 }); P.put('reception', P.w / 2 - 1.2, front(P, 1.2), Math.PI, { w: 1.4, k: 'white' }); P.put('sofa', 0.6, front(P, 0.6), Math.PI, { w: 1.6, k: 'leather' }); P.put('wallRack', P.w / 2 - 0.3, 0, -Math.PI / 2, { w: 1.6, h: 1.6, d: 0.35, pal: ['white', 'pink', 'acc', 'cream'] }); P.people(3, { x0: -P.w / 2 + 1.2, x1: 0 }); plants(P, [[-P.w / 2 + 0.4, front(P, 0.4)]]); }, 'terrazzo');
def('TP2.2', (P) => { P.col('barberChair', -P.w / 2 + 1.0, { gap: 1.4, from: -P.d / 2 + 1.0, to: P.d / 2 - 2.4, yaw: Math.PI / 2 }); P.put('mirrorWall', -P.w / 2 + 0.05, -0.8, Math.PI / 2, { w: 4.2 }); P.put('backBar', P.w / 2 - 0.3, -P.d / 4, -Math.PI / 2, { w: 2.4 }); P.put('sofa', P.w / 2 - 0.6, front(P, 2.2), -Math.PI / 2, { w: 1.8, k: 'leatherD' }); P.put('reception', 0.5, front(P, 1.0), Math.PI, { w: 1.4, k: 'walnut' }); P.put('person', -P.w / 2 + 1.5, -1.0, -Math.PI / 2, { k: 'charcoal' }); P.put('personSit', -P.w / 2 + 1.0, -1.0, Math.PI / 2, { k: 'white' }); plants(P, [[P.w / 2 - 0.5, front(P, 0.5)]]); }, 'woodD');
def('TP2.3', (P) => { const zr = back(P) + 3.0; room(P, -P.w / 2, -P.d / 2, 0, zr, { door: 'E', sides: 'SE' }); room(P, 0, -P.d / 2, P.w / 2, zr, { door: 'W', sides: 'S' }); P.wallX(zr, -P.w / 2, P.w / 2, { doors: [[-P.w / 4, 0.9], [P.w / 4, 0.9]] });
  P.put('massageBed', -P.w / 4, back(P, 1.0), 0, { k: 'pink' }); P.put('massageBed', P.w / 4, back(P, 1.0), 0, { k: 'cream' }); P.row('manicure', zr + 1.2, { gap: 1.5, params: {} }); P.row('pedicure', front(P, 2.6), { gap: 1.1, from: -P.w / 2 + 0.6, to: 0, yaw: Math.PI }); P.put('reception', P.w / 2 - 1.3, front(P, 1.0), Math.PI, { w: 1.4, k: 'white' }); P.people(2, { z0: zr + 0.5 }); plants(P, [[0.5, front(P, 0.5)]]); }, 'terrazzo');
def('TP2.4', (P) => { for (let z = back(P, 1.4); z < front(P, 2.5); z += 2.2) { P.put('desk', -0.2, z, Math.PI, { w: 1.5, pc: true, k: 'oak' }); P.put('officeChair', -0.2, z - 0.6, 0); P.put('chair', -0.5, z + 0.7, Math.PI, { k: 'teal' }); P.put('chair', 0.1, z + 0.7, Math.PI, { k: 'teal' }); P.put('person', -0.2, z - 0.6, 0, { k: 'teal' }); }
  P.put('wallRack', -P.w / 2 + 0.3, 0, Math.PI / 2, { w: 2.4, h: 1.8, d: 0.3, pal: ['blue', 'teal', 'yellow', 'white'] }); P.put('tv', P.w / 2 - 1.0, front(P, 0.4), Math.PI, { w: 1.4 }); P.put('sofa', P.w / 2 - 0.6, back(P, 1.5), -Math.PI / 2, { w: 1.6, k: 'teal' }); plants(P, [[-P.w / 2 + 0.5, front(P, 0.5)]]); }, 'wood');
def('TP2.5', (P) => { P.put('tableSq', 0, back(P, 3.4), 0, { w: 2.0, d: 1.2, k: 'white' }); P.put('core', 0, back(P, 3.4), 0, { w: 1.0, d: 0.6 }); for (let z = back(P, 1.2); z < back(P, 1.3); z += 2) { P.put('desk', -P.w / 4, z, 0, { w: 1.4, k: 'walnut' }); P.put('desk', P.w / 4, z, 0, { w: 1.4, k: 'walnut' }); P.put('officeChair', -P.w / 4, z + 0.6, Math.PI); P.put('officeChair', P.w / 4, z + 0.6, Math.PI); }
  P.put('sofa', -P.w / 2 + 0.6, front(P, 2.2), Math.PI / 2, { w: 1.8, k: 'fabric' }); P.put('lowTable', -P.w / 2 + 1.5, front(P, 2.2), Math.PI / 2); P.put('tv', P.w / 2 - 0.4, front(P, 2.2), -Math.PI / 2, { w: 1.4 }); P.put('person', 0.6, back(P, 3.4), -Math.PI / 2, { k: 'charcoal' }); P.put('person', -0.6, back(P, 3.4), Math.PI / 2, { k: 'cream' }); plants(P, [[P.w / 2 - 0.5, front(P, 0.5)], [-P.w / 2 + 0.5, back(P, 0.4)]]); }, 'woodD');
def('TP2.6', (P) => { P.put('parcelLockers', -P.w / 2 + 0.35, -0.5, Math.PI / 2, { w: Math.min(4, P.d - 3) }); P.put('atm', P.w / 2 - 0.45, front(P, 1.0), -Math.PI / 2); P.wallX(front(P, 2.0), 0.2, P.w / 2, { glass: true }); P.put('counter', 0.6, back(P, 1.6), Math.PI, { w: Math.min(3.2, P.w - 2.4), k: 'acc' }); P.put('person', 0.0, back(P, 0.9), Math.PI, { k: 'yellow' }); P.put('person', 1.2, back(P, 0.9), Math.PI, { k: 'yellow' }); P.put('cabinet', P.w / 2 - 0.4, back(P, 0.4), 0, { w: 1.2, h: 2 }); P.put('wallRack', 1.0, back(P, 0.2), 0, { w: 1.8, h: 1.8, d: 0.35, pal: ['kraft', 'kraft', 'yellow', 'white'] }); P.people(3, { z0: -0.5, z1: front(P, 2.4), x0: -P.w / 2 + 1.2 }); }, 'terrazzo');
def('TP2.7', (P) => { P.row('wallRack', back(P, 0.3), { gap: 2.5, params: { w: 2.4 } }); P.put('fridgeWall', -P.w / 2 + 0.45, -0.6, Math.PI / 2, { w: Math.min(4, P.d - 3.5) }); P.put('gondola', 0.6, -0.3, Math.PI / 2, { w: Math.min(3.6, P.d - 4), h: 1.4 }); P.put('checkout', P.w / 2 - 1.4, front(P, 1.4), Math.PI, { w: 2.0 }); P.put('wallRack', P.w / 2 - 0.3, -0.5, -Math.PI / 2, { w: 2.0, h: 1.8, d: 0.35, pal: ['red', 'white', 'yellow', 'blue'] }); P.put('espresso', -P.w / 2 + 0.8, front(P, 1.0), Math.PI / 2); P.people(2, { z0: -1, z1: front(P, 2.2) }); }, 'terrazzo');
def('PP2.1', (P) => { P.put('counter', 0, front(P, 1.6), Math.PI, { w: Math.min(3, P.w - 1.5), k: 'white' }); P.put('clothesRack', -P.w / 4, 0, 0, { w: 2.2, k: ['white', 'cream', 'charcoal', 'denim'] }); P.put('clothesRack', P.w / 4, 0, 0, { w: 2.2, k: ['white', 'charcoal', 'cream'] }); P.row('tub', back(P, 0.5), { gap: 1.8, params: {} }); P.put('person', 0, front(P, 2.3), Math.PI, { k: 'white' }); P.put('person', -0.5, front(P, 0.8), 0, { k: 'denim' }); }, 'terrazzo');
def('PP2.2', (P) => { P.col('washer', -P.w / 2 + 0.45, { gap: 0.72, yaw: Math.PI / 2, from: -P.d / 2 + 0.6, to: P.d / 2 - 1.8 }); P.col('washer', P.w / 2 - 0.45, { gap: 0.72, yaw: -Math.PI / 2, from: -P.d / 2 + 0.6, to: P.d / 2 - 1.8 }); P.put('tableSq', 0, 0, 0, { w: 1.0, d: 2.4, k: 'white' }); P.put('bench', 0, front(P, 1.0), Math.PI, { w: 1.6 }); P.put('personSit', 0.3, front(P, 1.0), Math.PI, { k: 'acc' }); P.put('person', 0.2, -0.8, Math.PI / 2, { k: 'teal' }); }, 'terrazzo');
def('PP2.3', (P) => { P.put('workbench', -P.w / 4, back(P, 0.6), 0, { w: 2.0 }); P.put('workbench', P.w / 4, back(P, 0.6), 0, { w: 2.0 }); P.put('pegboard', 0, back(P, 0.05), 0, { w: P.w - 1 }); P.put('mannequin', -P.w / 2 + 0.6, 0, 0, { k: 'cream' }); P.put('mannequin', -P.w / 2 + 0.6, 1.0, 0, { k: 'acc' }); P.put('clothesRack', P.w / 2 - 0.4, 0.4, Math.PI / 2, { w: 1.8 }); P.put('counter', 0, front(P, 1.4), Math.PI, { w: 2.0, k: 'walnut' }); P.put('person', -P.w / 4, back(P, 1.3), 0, { k: 'charcoal' }); P.put('person', P.w / 4, back(P, 1.3), 0, { k: 'cream' }); }, 'wood');
def('PP2.4', (P) => { P.put('workbench', 0, back(P, 0.6), 0, { w: Math.min(3.2, P.w - 1) }); P.put('pegboard', 0, back(P, 0.05), 0, { w: Math.min(3.2, P.w - 1) }); P.put('glassCounter', 0, front(P, 1.6), Math.PI, { w: Math.min(3, P.w - 1.4), pal: ['black', 'chrome', 'white', 'acc'] }); P.put('wallRack', -P.w / 2 + 0.25, 0, Math.PI / 2, { w: 2.0, h: 1.8, d: 0.35, pal: ['black', 'white', 'acc', 'chrome'] }); P.put('person', 0, back(P, 1.3), 0, { k: 'charcoal' }); P.put('person', 0.4, front(P, 0.8), Math.PI, { k: 'denim' }); }, 'terrazzo');
def('PP2.5', (P) => { // hardware store + key cutting + bike service
  P.row('wallRack', back(P, 0.3), { gap: 2.5, params: { w: 2.4, pal: ['steel', 'charcoal', 'red', 'yellow', 'blue'] } }); P.grid('gondola', { z0: -P.d / 2 + 1.4, z1: front(P, 2.4), sx: 3.0, sz: 2.2, params: { w: 2.4, h: 1.4, pal: ['steel', 'charcoal', 'red', 'yellow', 'green'] } }); P.put('counter', -P.w / 2 + 1.6, front(P, 1.3), Math.PI, { w: 2.2, k: 'charcoal' }); P.put('workbench', P.w / 2 - 1.4, front(P, 1.0), Math.PI, { w: 2.0 }); P.put('person', -P.w / 2 + 1.6, front(P, 2.0), Math.PI, { k: 'acc' }); P.people(2, { z1: front(P, 2.6) }); }, 'concrete');
def('PP2.6', (P) => { P.row('printer', back(P, 0.5), { gap: 1.7, params: { w: 1.4 } }); P.put('tableSq', 0, 0, 0, { w: 2.4, d: 1.0, k: 'white' }); P.put('counter', 0, front(P, 1.4), Math.PI, { w: 2.4, k: 'white' }); P.put('booth', P.w / 2 - 0.7, front(P, 2.6), -Math.PI / 2, { k: 'acc' }); P.put('wallRack', -P.w / 2 + 0.25, 0, Math.PI / 2, { w: 2.2, h: 1.8, d: 0.35, pal: ['white', 'cream', 'blue'] }); P.put('person', 0.3, front(P, 2.1), Math.PI, { k: 'charcoal' }); P.put('person', -0.6, back(P, 1.2), Math.PI, { k: 'white' }); }, 'vinyl');
def('PP2.7', (P) => { P.put('desk', -P.w / 4, front(P, 1.6), Math.PI, { w: 1.6 }); P.put('officeChair', -P.w / 4, front(P, 2.2), 0); P.put('person', -P.w / 4, front(P, 2.2), 0, { k: 'acc' }); P.put('tv', -P.w / 4, back(P, 0.4), 0, { w: 1.6 }); P.row('wallRack', back(P, 0.3), { gap: 2.5, from: 0.8, params: { w: 2.2, pal: ['steel', 'charcoal', 'yellow', 'red'] } }); P.put('pegboard', P.w / 2 - 0.05, 0, -Math.PI / 2, { w: 3 }); P.put('cart', P.w / 4, 0.6, 0.3); P.put('cart', P.w / 4 + 0.6, 0.8, 0.3); P.put('lockers', -P.w / 2 + 0.35, 0, Math.PI / 2, { w: 2.0, k: 'acc' }); }, 'concrete');

// L4 · gastronomy (front = T6, long side)
def('TP4.6', (P) => { // corner restaurant, dining room: banquettes on the back wall, bar, tables
  P.put('banquette', 0, back(P, 0.35), 0, { w: Math.min(P.w - 2.5, 6), k: 'leather' }); for (let x = -P.w / 2 + 2; x < P.w / 2 - 2; x += 1.6) { P.put('tableSq', x, back(P, 1.1), 0, { w: 0.8, d: 0.7, k: 'walnut', set: true }); P.put('chair', x, back(P, 1.75), Math.PI, { k: 'leather', wood: 'walnut' }); if (rnd() > 0.4) P.put('personSit', x, back(P, 0.4), 0, { k: pick(SHIRTS) }); }
  P.put('bar', P.w / 2 - 1.8, front(P, 1.0), Math.PI, { w: 2.6 }); P.row('stool', front(P, 0.3), { gap: 0.65, from: P.w / 2 - 3.0, to: P.w / 2 - 0.6, params: { k: 'leather' } }); diner(P, { z0: back(P, 2.4), z1: front(P, 1.8), x1: P.w / 2 - 3.2, sx: 2.0, sz: 2.0, k: 'walnut', seat: 'leather' }); plants(P, [[-P.w / 2 + 0.5, front(P, 0.5)]]);
}, 'woodD');
def('TP4.7', (P) => { // corner restaurant, kitchen: show kitchen with pass
  P.put('kitchenLine', 0, back(P, 0.5), 0, { w: Math.min(P.w - 1.6, 4.2) }); P.put('prep', -0.6, back(P, 2.2), 0, { w: 2.2 }); P.put('steelFridge', P.w / 2 - 0.8, back(P, 0.45), 0, { w: 1.3 }); P.wallX(back(P, 3.2), -P.w / 2, P.w / 2, { glass: true, doors: [[P.w / 2 - 1.0, 1.0]] }); P.put('counter', -0.5, back(P, 3.6), Math.PI, { w: 2.4, k: 'steel', top: 'steel' });
  P.put('person', -0.8, back(P, 1.3), 0, { k: 'white' }); P.put('person', 0.8, back(P, 1.3), 0, { k: 'white' }); diner(P, { z0: back(P, 4.4), r: 0.4, sx: 1.9, sz: 1.9, k: 'walnut', seat: 'leather' });
}, 'tileD');
def('TP4.5', (P) => { // Serbian grill house
  P.put('grill', -P.w / 4, back(P, 0.55), 0, { w: 2.6 }); P.put('kitchenLine', P.w / 6, back(P, 0.5), 0, { w: 3.2 }); P.put('steelFridge', P.w / 2 - 0.9, back(P, 0.45), 0, { w: 1.4 }); P.wallX(back(P, 2.6), -P.w / 2, P.w / 2, { h: 1.2, doors: [[P.w / 2 - 1.2, 1.0]] });
  for (const x of [-P.w / 4 - 0.6, -P.w / 4 + 0.6, P.w / 6]) P.put('person', x, back(P, 1.4), 0, { k: 'white' });
  for (let x = -P.w / 2 + 2.0; x < P.w / 2 - 1.6; x += 3.4) { P.put('longTable', x, 0.4, 0, { w: 2.4, d: 0.9, k: 'oak' }); P.put('bench', x, 0.4 - 0.75, 0, { w: 2.2, k: 'oak' }); P.put('bench', x, 0.4 + 0.75, 0, { w: 2.2, k: 'oak' }); for (const s of [-1, 1]) for (const dx of [-0.7, 0.3]) if (rnd() > 0.35) P.put('personSit', x + dx, 0.4 + s * 0.75, s > 0 ? Math.PI : 0, { k: pick(SHIRTS) }); }
  P.put('bar', -P.w / 2 + 2.2, front(P, 1.0), Math.PI, { w: 3.0, k: 'oak' }); P.put('planter', P.w / 2 - 1.5, front(P, 0.4), 0, { w: 2.4 }); plants(P, [[-P.w / 2 + 0.5, back(P, 3.0)]]);
}, 'brickF');
def('TP4.4', (P) => { P.put('pizzaOven', -P.w / 2 + 1.5, back(P, 0.9), 0); P.put('prep', -P.w / 2 + 3.6, back(P, 0.5), 0, { w: 2.0 }); P.put('kitchenLine', P.w / 4, back(P, 0.5), 0, { w: 3.2 }); P.put('counter', -P.w / 2 + 3.2, back(P, 2.3), Math.PI, { w: 3.2, k: 'brick', top: 'stone' }); P.put('person', -P.w / 2 + 3.4, back(P, 1.3), 0, { k: 'white' }); P.put('person', P.w / 4, back(P, 1.4), 0, { k: 'white' }); diner(P, { z0: back(P, 2.8), x0: -P.w / 2 + 5.0, r: 0.38, sx: 1.9, sz: 1.8, k: 'oakL', seat: 'red' }); P.put('banquette', -P.w / 2 + 2.6, front(P, 0.35), Math.PI, { w: 3.6, k: 'red' }); P.put('tableSq', -P.w / 2 + 2.0, front(P, 1.1), 0, { w: 0.8, d: 0.7, set: true }); P.put('tableSq', -P.w / 2 + 3.3, front(P, 1.1), 0, { w: 0.8, d: 0.7, set: true }); }, 'terrazzo');
def('TP4.3', (P) => { P.put('wok', -P.w / 4, back(P, 0.5), 0, { w: 3.0 }); P.put('kitchenLine', P.w / 4 + 0.4, back(P, 0.5), 0, { w: 2.6 }); P.put('sushiBar', 0, back(P, 2.4), Math.PI, { w: Math.min(P.w - 3, 6) }); P.row('stool', back(P, 3.2), { gap: 0.7, from: -2.6, to: 2.6, params: { k: 'charcoal' } }); for (let x = -2.4; x <= 2.4; x += 1.4) if (rnd() > 0.4) P.put('personSit', x, back(P, 3.2), Math.PI, { k: pick(SHIRTS) }); P.put('person', -P.w / 4, back(P, 1.4), 0, { k: 'black' }); P.put('person', 0.6, back(P, 1.6), 0, { k: 'black' }); diner(P, { z0: back(P, 3.8), r: 0.36, chairs: 2, sx: 1.7, sz: 1.7, k: 'black', seat: 'red' }); }, 'woodD');
def('TP4.2', (P) => { // dark kitchen: three brand stations, pickup wall, courier bench
  for (const [i, x] of [-P.w / 3, 0, P.w / 3].entries()) { P.put('kitchenLine', x, back(P, 0.5), 0, { w: Math.min(3.6, P.w / 3 - 0.6) }); P.put('prep', x, back(P, 2.0), Math.PI, { w: 2.2 }); P.put('person', x - 0.5, back(P, 1.3), 0, { k: ['acc', 'teal', 'orange'][i] }); if (i < 2) P.wallZ(x + P.w / 6, -P.d / 2, back(P, 2.6), { h: 1.4, k: 'tileW' }); }
  P.wallX(back(P, 2.9), -P.w / 2, P.w / 2, { doors: [[P.w / 2 - 1.0, 1.0]] }); P.put('pickupShelf', -P.w / 4, back(P, 3.2), Math.PI, { w: 3 }); P.put('bench', 1.0, front(P, 0.8), Math.PI, { w: 2.0 }); P.put('personSit', 0.8, front(P, 0.8), Math.PI, { k: 'red' }); P.put('person', -P.w / 4, back(P, 4.0), Math.PI, { k: 'teal' }); P.put('scooter', P.w / 2 - 1.2, front(P, 0.9), 0.3, { k: 'red' }); P.put('scooter', P.w / 2 - 2.4, front(P, 0.9), 0.3, { k: 'teal' });
}, 'tileD');
def('TP4.1', (P) => { // family kitchen: production kitchen behind glass, meal fridges, communal table
  P.put('kitchenLine', -P.w / 4, back(P, 0.5), 0, { w: 3.6 }); P.put('kitchenLine', P.w / 4, back(P, 0.5), 0, { w: 3.6 }); P.put('prep', 0, back(P, 1.9), 0, { w: 3.0 }); P.wallX(back(P, 2.7), -P.w / 2, P.w / 2, { glass: true, doors: [[P.w / 2 - 1.0, 1.0]] });
  for (const x of [-P.w / 4, 0.4, P.w / 4]) P.put('person', x, back(P, 1.3), 0, { k: 'white' }); P.row('mealFridge', back(P, 3.1), { gap: 2.0, from: -P.w / 2 + 1.2, to: -P.w / 2 + 5.4, yaw: Math.PI, params: { w: 1.8 } }); P.put('counter', P.w / 4, back(P, 3.3), Math.PI, { w: 2.6, k: 'oakL' }); P.put('longTable', 0, front(P, 1.0), 0, { w: Math.min(5, P.w - 4), d: 1.0, k: 'oakL' }); P.row('stool', front(P, 0.3), { gap: 0.7, from: -2.2, to: 2.2, params: { k: 'oakL' } }); plants(P, [[P.w / 2 - 0.6, front(P, 0.6)], [-P.w / 2 + 0.6, front(P, 0.6)]]); P.people(3, { z0: back(P, 3.6) });
}, 'wood');

// L5 · care & daily needs (front = T6)
def('TP5.1', (P) => { P.put('pharmacyWall', 0, back(P, 0.25), 0, { w: Math.min(P.w - 1, 7.2) }); P.put('pharmacyCounter', 0, back(P, 1.7), Math.PI, { w: Math.min(P.w - 2, 4.8) }); for (const x of [-1.2, 1.2]) P.put('person', x, back(P, 1.0), Math.PI, { k: 'white' }); P.row('gondola', 0.6, { gap: 2.9, params: { w: 2.4, h: 1.3, pal: ['white', 'acc2', 'blue', 'pink', 'cream'] } }); P.put('person', 0, back(P, 2.7), 0, { k: 'denim' }); P.put('atm', P.w / 2 - 0.5, front(P, 0.6), Math.PI, {}); }, 'terrazzo');
def('TP5.2', (P) => { P.row('wallRack', back(P, 0.3), { gap: 2.5, params: { w: 2.4, pal: ['pink', 'white', 'purple', 'cream', 'teal', 'blue'] } }); P.grid('gondola', { z0: back(P, 1.2), z1: front(P, 1.8), x1: P.w / 2 - 3.0, sx: 3.0, sz: 2.2, params: { w: 2.4, h: 1.4, pal: ['pink', 'white', 'purple', 'teal', 'yellow', 'blue'] } }); P.put('mirrorWall', P.w / 2 - 0.05, 0, -Math.PI / 2, { w: 3 }); P.put('glassCounter', P.w / 2 - 1.6, -0.4, -Math.PI / 2, { w: 2.0, pal: ['pink', 'purple', 'white'] }); P.put('checkout', P.w / 2 - 1.6, front(P, 1.0), Math.PI, { w: 2.2 }); P.people(4, { z0: back(P, 1.2), z1: front(P, 1.4) }); }, 'terrazzo');
def('TP5.3', (P) => { P.row('wallRack', back(P, 0.3), { gap: 2.5, params: { w: 2.4, pal: ['acc2', 'cream', 'yellow', 'teal', 'pink', 'white'] } }); P.row('stroller', front(P, 1.0), { gap: 0.9, from: -P.w / 2 + 1, to: -P.w / 2 + 5, yaw: Math.PI, params: { k: 'teal' } }); P.put('crib', 0, -0.2, 0, {}); P.put('crib', 1.6, -0.2, 0, { k: 'oakL' }); P.put('rug', 0.8, 0.2, 0, { w: 3.6, d: 2.2, k: 'kidsFloor' }); P.row('clothesRack', back(P, 1.6), { gap: 1.9, from: P.w / 4, params: { w: 1.4, k: ['acc2', 'yellow', 'white', 'pink'] } }); P.put('counter', P.w / 2 - 1.3, front(P, 1.0), Math.PI, { w: 1.8, k: 'white' }); P.put('sofa', -P.w / 2 + 1.2, back(P, 1.3), Math.PI / 2, { w: 1.6, k: 'cream' }); P.people(3, { z0: -1, z1: front(P, 1.6) }); }, 'wood');
def('TP5.4', (P) => { P.put('flowerFridge', -P.w / 4, back(P, 0.4), 0, { w: 3.6 }); P.row('flowerStand', 0.3, { gap: 2.0, from: -P.w / 2 + 1.4, to: 0, params: { w: 1.6 } }); P.put('workbench', P.w / 4, back(P, 0.6), 0, { w: 2.6 }); P.put('person', P.w / 4, back(P, 1.3), 0, { k: 'green' });
  P.row('plantBig', front(P, 0.6), { gap: 1.1, from: -P.w / 2 + 0.6, to: -1, params: { s: 0.9 } }); P.put('bar', P.w / 4 + 0.6, 0.6, Math.PI, { w: 2.4, k: 'oakL' }); P.put('espresso', P.w / 4 + 0.0, 0.5, 0); diner(P, { x0: 0.8, z0: 1.4, r: 0.33, chairs: 2, sx: 1.6, sz: 1.6, k: 'white', seat: 'green' }); P.put('counter', -0.4, front(P, 1.4), Math.PI, { w: 1.6, k: 'oakL' }); }, 'concrete');
def('PP5.1', (P) => { P.put('aquarium', -P.w / 4, back(P, 0.35), 0, { w: Math.min(4.2, P.w / 2) }); P.put('wallRack', P.w / 4, back(P, 0.3), 0, { w: 3.6, pal: ['acc', 'kraft', 'red', 'green', 'yellow'] }); P.grid('gondola', { z0: back(P, 1.2), z1: front(P, 2.2), x0: -P.w / 2 + 0.8, x1: P.w / 2 - 3.2, sx: 3.0, sz: 2.2, params: { w: 2.4, h: 1.3, pal: ['kraft', 'acc', 'red', 'green'] } }); P.wallZ(P.w / 2 - 2.8, back(P, 1.0), front(P, 1.2), { glass: true }); P.put('groomTable', P.w / 2 - 1.4, -0.4, -Math.PI / 2); P.put('tub', P.w / 2 - 0.5, 1.3, -Math.PI / 2); P.put('counter', -P.w / 2 + 1.4, front(P, 1.0), Math.PI, { w: 1.8 }); P.people(2, { x1: P.w / 2 - 3.2 }); }, 'vinyl');

// L6 · BDP Work Hub (front = internal street)
def('PP6.1 PP6.2', (P) => { P.grid('bench4', { z0: back(P, 0.6), z1: front(P, 2.8), sx: 3.6, sz: 2.8 }); P.grid('officeChair', { z0: back(P, 0.6), z1: front(P, 2.8), sx: 1.4, sz: 1.4, inset: 0.9 }); P.patch(-P.w / 2 + 0.3, front(P, 2.6), P.w / 2 - 0.3, front(P, 0.2), 'rug'); P.put('sofa', -P.w / 4, front(P, 1.2), Math.PI, { w: 2.2, k: 'fabric' }); P.put('lowTable', -P.w / 4, front(P, 2.1), 0); P.put('armchair', P.w / 4, front(P, 1.3), Math.PI, { k: 'acc' }); P.put('booth', P.w / 2 - 0.7, back(P, 0.7), -Math.PI / 2, { k: 'acc' }); plants(P, [[-P.w / 2 + 0.5, back(P, 0.4)], [P.w / 2 - 0.5, front(P, 0.5)]]); P.people(5, { kind: 'personSit', z1: front(P, 3.0) }); }, 'carpet');
def('PP6.3', (P) => { P.wallZ(0, -P.d / 2, P.d / 2 - 1.2, { glass: true }); P.wallX(front(P, 1.2), -P.w / 2, P.w / 2, { glass: true, doors: [[-P.w / 4, 0.9], [P.w / 4, 0.9]] }); for (const s of [-1, 1]) { P.put('desk', s * P.w / 4, back(P, 1.0), 0, { w: 1.4 }); P.put('officeChair', s * P.w / 4, back(P, 0.4), Math.PI); P.put('personSit', s * P.w / 4, back(P, 0.4), Math.PI, { k: pick(SHIRTS) }); } }, 'carpet');
def('PP6.4', (P) => { const n = Math.max(2, Math.round(P.w / 3.2)), cw = P.w / n; for (let i = 0; i < n; i++) { const x = -P.w / 2 + cw * (i + 0.5); if (i) P.wallZ(-P.w / 2 + cw * i, -P.d / 2, front(P, 2.2), { glass: true }); P.put('desk', x - 0.4, back(P, 1.0), 0, { w: 1.4 }); P.put('officeChair', x - 0.4, back(P, 0.4), Math.PI); if (cw > 2.8) P.put('desk', x + 0.8, back(P, 2.4), Math.PI / 2, { w: 1.2 }); P.put('cabinet', x + cw / 2 - 0.5, back(P, 0.3), 0, { w: 0.8, h: 1.2 }); P.put('plant', x + cw / 2 - 0.4, front(P, 2.7), 0); if (rnd() > 0.3) P.put('personSit', x - 0.4, back(P, 0.4), Math.PI, { k: pick(SHIRTS) }); } P.wallX(front(P, 2.2), -P.w / 2, P.w / 2, { glass: true, doors: Array.from({ length: n }, (_, i) => [-P.w / 2 + cw * (i + 0.5), 0.9]) }); }, 'carpet');
def('PP6.5', (P) => { P.row('booth', back(P, 0.65), { gap: 1.25, params: { k: 'acc' } }); P.put('printer', -P.w / 2 + 1.0, front(P, 1.0), Math.PI / 2, { w: 1.2 }); P.put('counter', P.w / 4, front(P, 1.3), Math.PI, { w: 2.4, k: 'oak' }); P.put('pickupShelf', P.w / 2 - 0.35, 0.6, -Math.PI / 2, { w: 2.4 }); P.put('person', P.w / 4, front(P, 2.0), Math.PI, { k: 'acc' }); P.people(2, { z0: 0, z1: front(P, 2.4) }); }, 'carpet');
def('PP6.6', (P) => { const zr = 0; P.wallZ(0, -P.d / 2, front(P, 1.6), { glass: true }); P.wallX(front(P, 1.6), -P.w / 2, P.w / 2, { glass: true, doors: [[-P.w / 4, 0.9], [P.w / 4, 0.9]] }); P.put('meetingTable', -P.w / 4, -0.6, Math.PI / 2, { w: Math.min(3.2, P.d - 3), d: 1.1 }); P.put('meetingTable', P.w / 4, -0.6, Math.PI / 2, { w: Math.min(2.4, P.d - 3), d: 1.0 }); P.put('tv', -P.w / 4, back(P, 0.3), 0, { w: 1.6 }); P.put('tv', P.w / 4, back(P, 0.3), 0, { w: 1.4 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if (rnd() > 0.3) P.put('personSit', s * P.w / 4 + (i % 2 ? 0.7 : -0.7), -1.4 + i * 0.75, i % 2 ? -Math.PI / 2 : Math.PI / 2, { k: pick(SHIRTS) }); }, 'carpet');
def('PP6.7 PP6.8', (P) => { P.put('tv', 0, back(P, 0.3), 0, { w: 2.2 }); P.put('lectern', -P.w / 2 + 1.0, back(P, 1.0), 0.4); for (let z = back(P, 2.0); z < front(P, 0.8); z += 0.95) P.row('confChair', z, { gap: 0.62, from: -P.w / 2 + 0.6, to: P.w / 2 - 0.6, yaw: Math.PI, params: { k: 'acc' } }); P.people(6, { kind: 'personSit', z0: back(P, 2.0) }); }, 'carpet');
def('PP6.9', (P) => { P.put('cyclorama', -P.w / 4 + 0.2, back(P, 1.5), 0, { w: Math.min(3.6, P.w / 2 + 1), d: 3.0 }); P.put('softbox', -P.w / 4 - 1.0, back(P, 3.6), 0.4); P.put('softbox', -P.w / 4 + 1.4, back(P, 3.6), -0.4); P.put('person', -P.w / 4, back(P, 1.6), 0, { k: 'acc' }); P.wallZ(P.w / 4 - 0.5, -P.d / 2, back(P, 4.2), { glass: true }); P.put('podcast', P.w / 4 + 0.6, back(P, 1.6), Math.PI / 2); P.put('acoustic', P.w / 2 - 0.05, back(P, 1.6), -Math.PI / 2, { w: 3.0 }); P.put('personSit', P.w / 4 + 0.6, back(P, 1.0), 0, { k: 'charcoal' }); P.put('desk', 0, front(P, 1.4), Math.PI, { w: 1.8 }); P.put('sofa', 0, front(P, 0.5), Math.PI, { w: 1.6, k: 'charcoal' }); }, 'concrete');
def('PP6.10', (P) => { P.wallX(0, -P.w / 2, P.w / 2, { glass: true, doors: [[P.w / 2 - 0.8, 0.9]] }); P.row('serverRack', back(P, 0.6), { gap: 0.72, from: -P.w / 2 + 0.6, to: P.w / 2 - 0.9 }); P.row('serverRack', back(P, 2.6), { gap: 0.72, from: -P.w / 2 + 0.6, to: P.w / 2 - 1.8, yaw: Math.PI }); P.put('desk', -P.w / 4, 1.4, Math.PI, { w: 1.6 }); P.put('desk', P.w / 4, 1.4, Math.PI, { w: 1.6 }); P.put('personSit', -P.w / 4, 0.8, 0, { k: 'charcoal' }); P.put('counter', 0, front(P, 1.0), Math.PI, { w: 2.0, k: 'white' }); }, 'vinyl');
def('PP6.11', (P) => { P.put('glassCounter', 0, back(P, 1.6), Math.PI, { w: Math.min(P.w - 1.2, 3.6), pal: ['greenL', 'green', 'orange', 'yellow', 'red', 'cream'] }); P.put('kitchenWall', -0.3, back(P, 0.3), 0, { w: Math.min(P.w - 1.8, 3.2) }); P.put('person', 0, back(P, 0.95), Math.PI, { k: 'green' }); P.put('longTable', 0, front(P, 2.4), Math.PI / 2, { w: 2.4, d: 0.7, k: 'oakL' }); P.row('stool', front(P, 0.6), { gap: 0.7, params: { k: 'green' } }); P.put('plantBig', P.w / 2 - 0.5, 0.5, 0, { s: 0.8 }); P.people(2, { z0: 0, kind: 'personSit' }); }, 'terrazzo');
def('PP6.12', (P) => { P.put('mailboxes', -P.w / 2 + 0.25, 0, Math.PI / 2, { w: Math.min(3.2, P.d - 3) }); P.put('reception', P.w / 4, front(P, 1.6), Math.PI, { w: 2.0, k: 'walnut' }); P.put('person', P.w / 4, front(P, 2.4), Math.PI, { k: 'charcoal' }); P.wallX(back(P, 3.0), -P.w / 2, P.w / 2, { glass: true, doors: [[0, 0.9]] }); P.put('meetingTable', 0, back(P, 1.5), 0, { w: 2.2, d: 1.0 }); P.put('sofa', -P.w / 4 + 0.6, front(P, 0.5), Math.PI, { w: 1.6, k: 'leather' }); }, 'woodD');

// L7 · community, culture, children (front = internal street)
def('PP7.3', (P) => { P.put('softPlay', 0, back(P, 1.9), 0, { w: Math.min(P.w - 0.6, 5), d: 3.4 }); P.patch(-P.w / 2 + 0.2, -P.d / 2 + 0.2, P.w / 2 - 0.2, front(P, 1.4), 'kidsFloor'); P.put('slide', 0, 0, 0, {}); P.put('toyShelf', -P.w / 2 + 0.25, 1.2, Math.PI / 2, { w: 1.6 }); P.put('kidsTable', P.w / 4, 1.0, 0); P.put('bench', 0, front(P, 0.6), Math.PI, { w: 2.2 }); P.put('personSit', 0.4, front(P, 0.6), Math.PI, { k: 'denim' }); for (let i = 0; i < 5; i++) P.put('child', -P.w / 3 + rnd() * P.w * 0.66, back(P, 1.2) + rnd() * 4, rnd() * 6, { k: pick(['red', 'yellow', 'blue', 'green']) }); }, 'kidsFloor');
def('PP7.4', (P) => { P.put('longTable', 0, 0, Math.PI / 2, { w: Math.min(3.4, P.d - 2.4), d: 1.0, k: 'white' }); P.col('stool', -0.75, { gap: 0.6, from: -1.4, to: 1.4, params: { k: 'yellow' } }); P.col('stool', 0.75, { gap: 0.6, from: -1.4, to: 1.4, params: { k: 'pink' } }); P.put('buffet', 0, back(P, 0.6), 0, { w: Math.min(2.4, P.w - 1) }); P.put('balloons', -P.w / 2 + 0.5, back(P, 0.6), 0); P.put('balloons', P.w / 2 - 0.5, front(P, 0.6), 0); for (let i = 0; i < 4; i++) P.put('childSit', i % 2 ? 0.75 : -0.75, -1.0 + (i >> 1) * 1.2, i % 2 ? -Math.PI / 2 : Math.PI / 2, { k: pick(['red', 'yellow', 'blue']) }); }, 'kidsFloor');
def('PP7.5', (P) => { const zr = 0; P.wallX(zr, -P.w / 2, P.w / 2, { doors: [[P.w / 2 - 0.9, 0.9]] }); for (const [z0, z1] of [[-P.d / 2, zr], [zr, front(P, 1.8)]]) { const zc = (z0 + z1) / 2; P.put('whiteboard', 0, z0 + 0.1, 0, { w: 1.8 }); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { P.put('desk', s * 1.0, zc - 0.4 + i * 1.1, 0, { w: 1.1, d: 0.55, pc: false }); P.put('chair', s * 1.0, zc + 0.05 + i * 1.1, Math.PI, { k: 'acc' }); if (rnd() > 0.3) P.put('personSit', s * 1.0, zc + 0.05 + i * 1.1, Math.PI, { k: pick(SHIRTS) }); } } P.put('reception', 0, front(P, 0.9), Math.PI, { w: 1.4, k: 'acc' }); }, 'wood');
def('PP7.6', (P) => { P.wallX(0, -P.w / 2, P.w / 2, { doors: [[P.w / 2 - 0.8, 0.9]] }); P.put('piano', -P.w / 4, back(P, 0.4), 0); P.put('chair', -P.w / 4, back(P, 1.4), Math.PI, { k: 'charcoal' }); P.put('personSit', -P.w / 4, back(P, 1.3), 0, { k: 'cream' }); P.put('acoustic', 0, back(P, 0.05), 0, { w: P.w - 0.6 }); P.put('drums', P.w / 4, 1.4, Math.PI); for (const x of [-P.w / 2 + 0.5, -P.w / 2 + 1.0, -P.w / 2 + 1.5]) P.put('guitar', x, front(P, 0.6), Math.PI, { k: pick(['walnut', 'red', 'black']) }); P.put('acoustic', P.w / 2 - 0.05, 1.4, -Math.PI / 2, { w: 2.4 }); }, 'wood');
def('PP7.7', (P) => { P.put('pegboard', 0, back(P, 0.05), 0, { w: P.w - 0.6 }); P.put('workbench', 0, back(P, 0.6), 0, { w: Math.min(3.6, P.w - 1) }); P.put('workbench', -P.w / 4 + 0.2, 0.6, 0, { w: 1.8 }); P.put('workbench', P.w / 4 - 0.2, 0.6, 0, { w: 1.8 }); P.row('stool', 1.4, { gap: 0.8, params: { k: 'yellow' } }); P.put('printer3d', P.w / 2 - 0.45, back(P, 1.6), 0); P.put('printer3d', P.w / 2 - 0.45, back(P, 2.4), 0); P.put('easel', -P.w / 2 + 0.7, front(P, 1.0), 0.6); P.put('sinkUnit', -P.w / 2 + 0.4, back(P, 1.8), Math.PI / 2, { w: 1.2 }); P.people(3, { z0: -0.5, z1: 1.8 }); }, 'concrete');
def('PP7.8', (P) => { P.row('bookcase', back(P, 0.2), { gap: 1.25, params: { w: 1.2 } }); P.col('bookcase', -P.w / 2 + 0.2, { gap: 1.25, yaw: Math.PI / 2, from: back(P, 1.4), to: 0.5, params: { w: 1.2 } }); P.put('longTable', 0.4, 0, Math.PI / 2, { w: 2.4, d: 0.9, k: 'oak', set: false }); P.put('lamp', 0.4, -1.4, 0); for (const s of [-1, 1]) for (const dz of [-0.6, 0.6]) { P.put('chair', 0.4 + s * 0.7, dz, s > 0 ? -Math.PI / 2 : Math.PI / 2, { k: 'cream' }); if (rnd() > 0.5) P.put('personSit', 0.4 + s * 0.7, dz, s > 0 ? -Math.PI / 2 : Math.PI / 2, { k: pick(SHIRTS) }); } P.put('beanbag', -P.w / 4, front(P, 1.0), 0, { k: 'acc' }); P.put('beanbag', P.w / 4, front(P, 1.0), 0, { k: 'yellow' }); P.put('rug', 0, front(P, 1.0), 0, { w: 3.0, d: 1.6, k: 'acc2' }); }, 'wood');
def('PP7.10', (P) => { P.put('tv', 0, back(P, 0.3), 0, { w: 2.4 }); for (let z = back(P, 1.6); z < front(P, 0.6); z += 0.9) P.row('confChair', z, { gap: 0.6, yaw: Math.PI, params: { k: 'purple' } }); P.people(6, { kind: 'personSit', z0: back(P, 1.6) }); }, 'woodD');
def('PP7.11', (P) => { P.put('kitchenWall', -P.w / 4, back(P, 0.3), 0, { w: 2.6 }); P.put('kitchenIsland', -P.w / 4, back(P, 1.8), 0, { w: 2.2 }); P.put('cabinet', P.w / 2 - 0.4, back(P, 0.3), 0, { w: 1.4, h: 2 }); P.put('clothesRack', P.w / 4, back(P, 0.7), 0, { w: 2.4, k: ['charcoal', 'denim', 'cream'] }); P.put('artPanel', P.w / 4, 0.6, Math.PI / 2, { w: 2.4 }); diner(P, { z0: back(P, 2.8), x1: 0, r: 0.35, chairs: 2, sx: 1.7, sz: 1.8, k: 'white', seat: 'purple' }); P.put('plantBig', P.w / 2 - 0.6, front(P, 0.6), 0, { s: 0.9 }); P.people(4, { z0: 0 }); }, 'woodD');
def('PP7.12', (P) => { P.put('artPanel', -P.w / 4, -0.2, Math.PI / 2, { w: 3.0 }); P.put('artPanel', P.w / 4, 0.8, Math.PI / 2, { w: 2.4 }); P.put('plinth', 0, back(P, 1.0), 0, { k: 'acc' }); P.put('plinth', P.w / 2 - 0.6, back(P, 0.8), 0, { k: 'brass' }); P.put('bench', 0, front(P, 1.2), 0, { w: 1.6, k: 'walnut' }); P.people(3); }, 'concrete');
def('PP7.13', (P) => { P.put('kitchenIsland', -P.w / 4, back(P, 1.0), 0, { w: 2.2 }); P.row('stool', back(P, 1.8), { gap: 0.6, from: -P.w / 4 - 0.8, to: -P.w / 4 + 0.8, params: { k: 'oak' } }); P.put('tv', P.w / 4, back(P, 0.3), 0, { w: 1.6 }); P.put('sofa', P.w / 4, back(P, 2.2), Math.PI, { w: 2.0, k: 'fabric' }); P.put('lowTable', P.w / 4, back(P, 1.3), 0); P.put('rug', P.w / 4, back(P, 1.6), 0, { w: 2.6, d: 2.2 }); P.put('longTable', 0, front(P, 2.0), 0, { w: Math.min(3.0, P.w - 1.2), d: 1.0, k: 'oak', set: false }); for (const s of [-1, 1]) for (const dx of [-0.8, 0, 0.8]) { P.put('chair', dx, front(P, 2.0) + s * 0.75, s > 0 ? Math.PI : 0, { k: 'purple' }); if (rnd() > 0.45) P.put('personSit', dx, front(P, 2.0) + s * 0.75, s > 0 ? Math.PI : 0, { k: pick(SHIRTS) }); } P.put('bookcase', -P.w / 2 + 0.2, 0, Math.PI / 2, { w: 1.6, pal: ['red', 'yellow', 'blue', 'green', 'cream'] }); }, 'wood');
def('PP7.14', (P) => { P.wallX(0, -P.w / 2, P.w / 2, { glass: true, doors: [[P.w / 2 - 0.8, 0.9]] }); P.put('meetingTable', 0, back(P, 2.0), 0, { w: Math.min(3.2, P.w - 1.4), d: 1.1 }); P.put('tv', 0, back(P, 0.3), 0, { w: 1.6 }); P.put('desk', -P.w / 4, 1.4, Math.PI, { w: 1.4 }); P.put('officeChair', -P.w / 4, 0.8, 0); P.put('personSit', -P.w / 4, 0.8, 0, { k: 'charcoal' }); P.put('cabinet', P.w / 2 - 0.35, 1.2, -Math.PI / 2, { w: 1.6, h: 2 }); P.put('noticeBoard', -P.w / 2 + 0.05, front(P, 1.4), Math.PI / 2, { w: 1.8 }); P.put('chair', 0.6, front(P, 1.0), Math.PI, { k: 'purple' }); }, 'woodD');
def('PP7.15', (P) => { P.put('fountain', 0, back(P, 1.6), 0); for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; P.put('cushion', Math.cos(an) * 1.8, 0.6 + Math.sin(an) * 1.6, 0, { k: pick(['cream', 'acc2', 'fabric']) }); } P.put('rug', 0, 0.6, 0, { w: 4.2, d: 3.6, k: 'cream' }); plants(P, [[-P.w / 2 + 0.5, back(P, 0.5)], [P.w / 2 - 0.5, back(P, 0.5)], [-P.w / 2 + 0.5, front(P, 0.6)], [P.w / 2 - 0.5, front(P, 0.6)]]); P.put('personSit', 0.9, 1.6, Math.PI, { k: 'cream' }); P.put('bench', 0, front(P, 0.6), Math.PI, { w: 1.8, k: 'oakL' }); }, 'woodL');
def('PP7.16', (P) => { diner(P, { r: 0.6, chairs: 6, sx: 2.5, sz: 2.4, z0: back(P, 1.2), k: 'white', seat: 'purple', guests: 0.6 }); P.put('buffet', 0, back(P, 0.6), 0, { w: Math.min(3.0, P.w - 1) }); P.put('balloons', P.w / 2 - 0.5, back(P, 0.5), 0); }, 'woodD');

/* ---------- deep units: ≈ 5.6 m of shopfront, 17–19 m deep (L4, L5 rows, TP1.2/1.3, PP6.4) — laid out along the depth ---------- */
const sitAt = (P, x, z, yaw, p = 0.55) => { if (rnd() < p) P.put('personSit', x, z, yaw, { k: pick(SHIRTS) }); };
def('TP4.1', (P) => { const W2 = P.w / 2; // Family Kitchen: production kitchen at the back behind glass, ready meals, communal table at the window
  P.patch(-W2 + 0.1, -P.d / 2 + 0.1, W2 - 0.1, back(P, 4.2), 'tileD');
  P.put('kitchenLine', 0, back(P, 0.5), 0, { w: Math.min(P.w - 0.8, 4.6) }); P.put('prep', 0.4, back(P, 2.5), 0, { w: 2.6 }); P.put('steelFridge', -W2 + 0.45, back(P, 2.6), Math.PI / 2, { w: 1.3 });
  for (const x of [-1.3, 1.1]) P.put('person', x, back(P, 1.45), 0, { k: 'white' }); P.put('person', 0.4, back(P, 3.3), Math.PI, { k: 'white' });
  P.wallX(back(P, 4.2), -W2, W2, { glass: true, doors: [[W2 - 0.9, 1.0]] });
  P.put('mealFridge', -W2 + 0.4, back(P, 6.0), Math.PI / 2, { w: 1.8 }); P.put('mealFridge', -W2 + 0.4, back(P, 8.0), Math.PI / 2, { w: 1.8 });
  P.put('counter', W2 - 1.2, back(P, 6.8), -Math.PI / 2, { w: 2.4, k: 'oakL' }); P.put('person', W2 - 0.4, back(P, 6.8), -Math.PI / 2, { k: 'acc' });
  P.put('longTable', 0, front(P, 4.4), Math.PI / 2, { w: 4.2, d: 1.0, k: 'oakL' });
  for (let z = front(P, 6.2); z <= front(P, 2.6); z += 0.75) for (const s of [-1, 1]) { P.put('stool', s * 0.85, z, 0, { k: 'oakL' }); sitAt(P, s * 0.85, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0.45); }
  P.put('bench', 0, front(P, 0.5), Math.PI, { w: 2.6, k: 'oakL' }); plants(P, [[-W2 + 0.5, front(P, 0.5)], [W2 - 0.5, front(P, 0.5)]]); P.people(3, { z0: back(P, 5), z1: front(P, 1) });
}, 'wood');
def('TP4.2', (P) => { const W2 = P.w / 2; // dark kitchen: three brand stations, pickup wall and couriers at the door
  P.patch(-W2 + 0.1, -P.d / 2 + 0.1, W2 - 0.1, front(P, 4.6), 'tileD');
  for (let i = 0; i < 3; i++) { const z = back(P, 2.2 + i * 3.9); P.put('kitchenLine', -W2 + 0.45, z, Math.PI / 2, { w: 3.2 }); P.put('prep', W2 - 0.45, z, -Math.PI / 2, { w: 2.2 }); P.put('person', -W2 + 1.35, z, -Math.PI / 2, { k: ['acc', 'teal', 'orange'][i] }); if (i < 2) P.wallX(z + 1.95, -W2, -W2 + 1.1, { h: 1.6, k: 'tileW' }); }
  P.put('steelFridge', W2 - 0.45, back(P, 0.0) + 0.9, -Math.PI / 2, { w: 1.3 });
  P.wallX(front(P, 4.6), -W2, W2, { doors: [[W2 - 1.0, 1.0]] }); P.put('pickupShelf', -W2 + 0.3, front(P, 3.0), Math.PI / 2, { w: 2.4 }); P.put('person', -W2 + 1.3, front(P, 3.2), -Math.PI / 2, { k: 'teal' });
  P.put('bench', W2 - 0.35, front(P, 2.6), -Math.PI / 2, { w: 1.8 }); P.put('personSit', W2 - 0.35, front(P, 2.2), -Math.PI / 2, { k: 'red' });
  P.put('scooter', -0.9, front(P, 1.0), 0.2, { k: 'red' }); P.put('scooter', 0.7, front(P, 1.0), -0.2, { k: 'teal' }); P.put('person', 1.6, front(P, 1.8), 2.8, { k: 'red' });
}, 'concrete');
def('TP4.3', (P) => { const W2 = P.w / 2; // Asian: wok line at the back, sushi counter along the wall, tables for two
  P.patch(-W2 + 0.1, -P.d / 2 + 0.1, W2 - 0.1, back(P, 3.8), 'tileD');
  P.put('wok', -0.3, back(P, 0.5), 0, { w: Math.min(P.w - 1.6, 3.6) }); P.put('steelFridge', W2 - 0.45, back(P, 1.0), -Math.PI / 2, { w: 1.3 }); P.put('kitchenLine', -W2 + 0.45, back(P, 2.6), Math.PI / 2, { w: 2.0 });
  P.put('person', -1.0, back(P, 1.4), 0, { k: 'black' }); P.put('person', 0.6, back(P, 1.4), 0, { k: 'black' });
  P.wallX(back(P, 3.8), -W2, W2, { h: 1.2, doors: [[W2 - 0.8, 1.0]] });
  P.put('sushiBar', W2 - 1.35, back(P, 7.8), -Math.PI / 2, { w: 5.2 }); P.put('person', W2 - 0.45, back(P, 7.2), -Math.PI / 2, { k: 'white' }); P.put('person', W2 - 0.45, back(P, 9.0), -Math.PI / 2, { k: 'white' });
  for (let z = back(P, 5.6); z <= back(P, 10.0); z += 0.7) { P.put('stool', W2 - 2.2, z, 0, { k: 'charcoal' }); sitAt(P, W2 - 2.2, z, Math.PI / 2, 0.5); }
  for (let z = back(P, 5.4); z <= front(P, 1.0); z += 1.75) { const x = -W2 + 0.75; P.put('tableSq', x, z, 0, { w: 0.7, d: 0.7, k: 'black', set: true }); P.put('chair', x, z - 0.55, 0, { k: 'red', wood: 'black' }); P.put('chair', x, z + 0.55, Math.PI, { k: 'red', wood: 'black' }); sitAt(P, x, z - 0.55, 0); sitAt(P, x, z + 0.55, Math.PI); }
  for (let z = front(P, 5.0); z <= front(P, 1.2); z += 1.9) { P.put('table', 1.0, z, 0, { r: 0.36, k: 'black' }); P.put('chair', 1.0, z - 0.68, 0, { k: 'red', wood: 'black' }); P.put('chair', 1.0, z + 0.68, Math.PI, { k: 'red', wood: 'black' }); sitAt(P, 1.0, z - 0.68, 0); }
  plants(P, [[W2 - 0.5, front(P, 0.5)]]);
}, 'woodD');
def('TP4.4', (P) => { const W2 = P.w / 2; // pizzeria: the dome oven is the show, banquette along the wall
  P.patch(-W2 + 0.1, -P.d / 2 + 0.1, W2 - 0.1, back(P, 3.0), 'tileD');
  P.put('pizzaOven', -W2 + 1.3, back(P, 1.0), 0); P.put('prep', -0.5, back(P, 0.5), 0, { w: 2.0 }); P.put('kitchenLine', W2 - 1.9, back(P, 0.5), 0, { w: 3.0 });
  P.put('counter', -0.9, back(P, 2.6), Math.PI, { w: 4.2, k: 'brick', top: 'stone' }); P.put('person', -1.4, back(P, 1.6), 0, { k: 'white' }); P.put('person', 0.6, back(P, 1.6), 0, { k: 'white' }); P.put('person', W2 - 1.6, back(P, 1.4), 0, { k: 'white' });
  P.put('banquette', W2 - 0.35, 1.0, -Math.PI / 2, { w: Math.min(8, P.d - 7), k: 'red' });
  for (let z = -2.0; z <= 4.4; z += 1.6) { P.put('tableSq', W2 - 1.15, z, 0, { w: 0.7, d: 0.75, k: 'oakL', set: true }); P.put('chair', W2 - 1.85, z, Math.PI / 2, { k: 'red' }); sitAt(P, W2 - 0.4, z, -Math.PI / 2); sitAt(P, W2 - 1.85, z, Math.PI / 2, 0.4); }
  diner(P, { z0: back(P, 3.6), z1: front(P, 0.6), x0: -W2 + 0.3, x1: W2 - 2.4, r: 0.38, sx: 2.0, sz: 2.0, k: 'oakL', seat: 'red' });
}, 'terrazzo');
def('TP4.5', (P) => { const W2 = P.w / 2; // Serbian kitchen: charcoal grill, long tables with benches, bar by the window
  P.patch(-W2 + 0.1, -P.d / 2 + 0.1, W2 - 0.1, back(P, 2.7), 'tileD');
  P.put('grill', -W2 + 1.7, back(P, 0.55), 0, { w: 2.8 }); P.put('kitchenLine', W2 - 2.2, back(P, 0.5), 0, { w: 3.4 });
  for (const x of [-W2 + 1.2, -W2 + 2.4, W2 - 2.2]) P.put('person', x, back(P, 1.45), 0, { k: 'white' });
  P.wallX(back(P, 2.7), -W2, W2, { h: 1.2, doors: [[0, 1.2]] });
  for (const x of [-W2 + 1.9, W2 - 1.9]) for (const zc of [back(P, 5.0), back(P, 8.6), back(P, 12.2)]) { if (!P.put('longTable', x, zc, Math.PI / 2, { w: 2.6, d: 0.9, k: 'oak' })) continue; P.put('bench', x - 0.75, zc, Math.PI / 2, { w: 2.4, k: 'oak' }); P.put('bench', x + 0.75, zc, Math.PI / 2, { w: 2.4, k: 'oak' }); for (const dz of [-0.8, 0, 0.8]) { sitAt(P, x - 0.75, zc + dz, Math.PI / 2, 0.5); sitAt(P, x + 0.75, zc + dz, -Math.PI / 2, 0.5); } }
  P.put('bar', W2 - 1.0, front(P, 2.2), -Math.PI / 2, { w: 2.8, k: 'oak' }); P.col('stool', W2 - 1.8, { gap: 0.7, from: front(P, 3.4), to: front(P, 1.0), params: { k: 'leather' } });
  P.put('planter', -W2 + 1.6, front(P, 0.4), 0, { w: 2.4 }); plants(P, [[-W2 + 0.5, back(P, 3.2)]]);
}, 'brickF');
/* L5 outlines are L-shaped with stair and shaft notches, so they are laid out in plan coordinates (facade = W, x ≈ 2.8) */
const DRUG = ['pink', 'white', 'purple', 'teal', 'yellow', 'blue', 'cream'];
def('TP5.2', (P) => { // drugstore: one long hall 18 × 5.8 m, aisles parallel to the hall, beauty corner and stockroom in the wings
  for (const y of [20.25, 22.0]) for (let x = 7.2; x <= 17.4; x += 3.4) P.putP('gondola', x, y, y < 21 ? 'S' : 'N', { w: 3.0, h: 1.4, pal: DRUG });
  for (let x = 6.4; x <= 19.4; x += 2.6) P.putP('wallRack', x, 23.65, 'N', { w: 2.4, pal: DRUG });
  for (let x = 10.6; x <= 11.2; x += 2.6) P.putP('wallRack', x, 18.35, 'S', { w: 2.2, pal: DRUG });
  P.putP('mirrorWall', 20.7, 21.0, 'W', { w: 2.6 }); P.putP('glassCounter', 19.4, 21.0, 'W', { w: 2.0, pal: ['pink', 'purple', 'white'] }); P.putP('person', 20.2, 21.0, 'W', { k: 'pink' }); P.putP('stool', 18.6, 20.6, 'E');
  P.putP('checkout', 4.4, 22.4, 'N', { w: 2.2 }); P.putP('person', 4.4, 23.3, 'N', { k: 'pink' }); P.putP('baskets', 3.5, 19.0, 'E'); P.putP('person', 5.2, 21.4, 'S', { k: pick(SHIRTS) });
  P.patch(...P.loc(3.0, 15.8), ...P.loc(9.1, 17.9), 'woodL'); // beauty corner: make-up and skin analysis
  P.putP('mirrorWall', 6.0, 15.75, 'S', { w: 2.4 }); P.putP('salonStation', 4.4, 16.3, 'S', {}); P.putP('salonStation', 7.6, 16.3, 'S', {}); P.putP('personSit', 4.4, 16.6, 'N', { k: 'cream' }); P.putP('person', 5.0, 17.1, 'W', { k: 'pink' });
  P.wallP(16.6, 17.8, 20.8, 17.8, { doors: [[17.4, 0.9]] }); P.putP('cabinet', 19.8, 16.8, 'W', { w: 1.6, h: 2.0 }); P.putP('cabinet', 18.4, 14.7, 'S', { w: 1.6, h: 2.0 });
  P.people(5, { x0: P.loc(7, 21)[0] - 4, x1: P.loc(7, 21)[0] + 4, z0: -1.2, z1: 1.2 });
}, 'terrazzo');
def('TP5.1', (P) => { // pharmacy: dispensing counter, OTC aisles; second room = consultation and dermocosmetics; storage in the wing
  P.putP('pharmacyWall', 8.55, 6.1, 'W', { w: 3.0 }); P.putP('pharmacyCounter', 7.3, 6.1, 'W', { w: 2.6 }); P.putP('person', 8.0, 5.5, 'W', { k: 'white' }); P.putP('person', 8.0, 6.9, 'W', { k: 'white' });
  P.putP('gondola', 4.8, 4.3, 'S', { w: 2.2, h: 1.3, pal: ['white', 'acc2', 'blue', 'pink', 'cream'] }); P.putP('gondola', 4.8, 4.95, 'N', { w: 2.2, h: 1.3, pal: ['white', 'blue', 'cream'] });
  P.putP('wallRack', 5.4, 3.0, 'S', { w: 3.0, pal: ['white', 'acc2', 'blue', 'pink'] }); P.putP('wallRack', 7.6, 3.3, 'S', { w: 1.2, pal: ['white', 'blue'] });
  P.putP('person', 6.3, 6.2, 'E', { k: 'denim' }); P.putP('person', 6.0, 7.0, 'E', { k: pick(SHIRTS) }); P.putP('waitRow', 3.3, 6.8, 'E', { n: 2, k: 'mint' }); P.putP('atm', 3.3, 3.9, 'E', {});
  P.patch(...P.loc(3.0, 8.6), ...P.loc(8.6, 11.4), 'woodL');
  P.putP('desk', 7.5, 10.4, 'W', { w: 1.2 }); P.putP('officeChair', 8.2, 10.4, 'W'); P.putP('person', 8.2, 10.4, 'W', { k: 'white' }); P.putP('chair', 6.8, 10.4, 'E', { k: 'mint' }); P.putP('personSit', 6.8, 10.4, 'E', { k: 'red' });
  P.putP('wallRack', 4.6, 11.35, 'N', { w: 2.8, pal: ['white', 'pink', 'cream', 'teal'] }); P.putP('glassCounter', 4.2, 9.2, 'E', { w: 1.6, pal: ['pink', 'white', 'cream'] }); P.putP('mirrorWall', 2.95, 9.8, 'E', { w: 1.6 });
  P.putP('steelFridge', 10.0, 5.6, 'S', { w: 1.2 }); P.putP('cabinet', 11.4, 6.7, 'N', { w: 1.2, h: 2.0 }); P.putP('cabinet', 9.6, 6.8, 'N', { w: 0.8, h: 2.0 });
}, 'terrazzo');
def('PP5.1', (P) => { // pet shop + grooming: aquarium wall, food aisles, grooming room behind glass in the wing
  P.putP('aquarium', 12.65, 8.0, 'E', { w: 3.6 }); P.putP('aquarium', 13.6, 10.85, 'N', { w: 2.0 });
  for (const x of [14.9, 16.7]) { P.putP('gondola', x, 7.6, 'E', { w: 3.0, h: 1.3, pal: ['kraft', 'acc', 'red', 'green'] }); }
  P.putP('wallRack', 16.0, 10.9, 'N', { w: 2.6, pal: ['acc', 'kraft', 'red', 'green', 'yellow'] }); P.putP('wallRack', 20.45, 4.4, 'W', { w: 2.8, pal: ['kraft', 'acc', 'yellow'] }); P.putP('wallRack', 18.3, 7.6, 'W', { w: 2.4, pal: ['kraft', 'green'] });
  P.putP('counter', 13.3, 4.0, 'E', { w: 1.6 }); P.putP('person', 12.5, 4.0, 'E', { k: 'green' }); P.putP('cartRow', 17.0, 3.4, 'S', { n: 3 });
  P.wallP(17.8, 11.2, 20.8, 11.2, { glass: true, doors: [[18.6, 0.9]] });
  P.putP('groomTable', 19.4, 12.5, 'W'); P.putP('tub', 20.3, 13.7, 'W'); P.putP('person', 18.6, 12.5, 'E', { k: 'teal' }); P.putP('cabinet', 18.3, 14.2, 'N', { w: 1.0 });
  P.putP('person', 15.8, 9.4, 'W', { k: pick(SHIRTS) }); P.putP('person', 14.0, 6.0, 'S', { k: pick(SHIRTS) }); P.putP('child', 13.4, 8.6, 'W', { k: 'yellow' });
}, 'vinyl');
def('TP5.3', (P) => { const W2 = P.w / 2; // baby shop: strollers by the window, cribs on a soft rug, clothes, nursing sofa
  P.col('wallRack', -W2 + 0.3, { gap: 2.5, yaw: Math.PI / 2, from: back(P, 1.4), to: front(P, 3.6), params: { w: 2.4, pal: ['acc2', 'cream', 'yellow', 'teal', 'pink', 'white'] } });
  P.col('clothesRack', W2 - 0.4, { gap: 1.7, yaw: -Math.PI / 2, from: back(P, 1.2), to: back(P, 7.0), params: { w: 1.4, k: ['acc2', 'yellow', 'white', 'pink'] } });
  P.put('rug', 0.3, 0.2, 0, { w: 3.0, d: 3.8, k: 'kidsFloor' }); P.put('crib', 0.3, -0.7, 0, {}); P.put('crib', 0.3, 1.1, 0, { k: 'oakL' });
  P.col('stroller', W2 - 0.6, { gap: 0.8, yaw: -Math.PI / 2, from: front(P, 5.4), to: front(P, 2.6), params: { k: 'teal' } });
  P.put('counter', -W2 + 1.5, front(P, 1.3), Math.PI, { w: 1.8, k: 'white' }); P.put('person', -W2 + 1.5, front(P, 2.0), Math.PI, { k: 'teal' });
  P.put('sofa', 0.2, back(P, 0.6), 0, { w: 1.8, k: 'cream' }); P.put('personSit', 0.2, back(P, 0.6), 0, { k: 'pink' }); P.put('changingTable', 0.3, back(P, 2.4), Math.PI, {}); P.people(3, { z0: back(P, 3), z1: front(P, 2) });
}, 'wood');
def('TP5.4', (P) => { const W2 = P.w / 2; // florist at the window, small café at the back
  P.patch(-W2 + 0.1, front(P, 8.6), W2 - 0.1, P.d / 2 - 0.1, 'concrete');
  P.row('plantBig', front(P, 0.6), { gap: 1.2, params: { s: 0.9 } }); P.put('flowerStand', -0.8, front(P, 2.3), 0, { w: 1.6 }); P.put('flowerStand', 1.3, front(P, 2.5), 0.2, { w: 1.4 });
  P.put('flowerFridge', -W2 + 0.45, front(P, 5.6), Math.PI / 2, { w: 3.0 }); P.put('workbench', W2 - 0.5, front(P, 5.4), -Math.PI / 2, { w: 2.4 }); P.put('person', W2 - 1.3, front(P, 5.4), Math.PI / 2, { k: 'green' });
  P.put('counter', 0.4, front(P, 7.8), Math.PI, { w: 2.0, k: 'oakL' });
  P.put('bar', 0, back(P, 7.0), Math.PI, { w: 3.4, k: 'oakL' }); P.put('espresso', -0.8, back(P, 7.1), Math.PI); P.put('person', 0.4, back(P, 6.2), Math.PI, { k: 'green' });
  diner(P, { z0: -P.d / 2 + 0.4, z1: back(P, 6.0), r: 0.33, chairs: 2, sx: 1.7, sz: 1.7, k: 'white', seat: 'green', guests: 0.6 }); P.put('plantBig', -W2 + 0.5, back(P, 0.5), 0, { s: 1.1 });
}, 'woodL');
def('TP1.2', (P) => { const W2 = P.w / 2, cx = -0.65, xr = W2 - 1.3; // GP: two consulting rooms at the back off a side corridor, waiting at the front
  P.wallZ(xr, -P.d / 2, back(P, 9.4), { doors: [[back(P, 2.6), 0.9], [back(P, 7.2), 0.9]] }); P.wallX(back(P, 4.7), -W2, xr); P.wallX(back(P, 9.4), -W2, xr);
  for (const [z0, z1] of [[back(P, 0), back(P, 4.7)], [back(P, 4.7), back(P, 9.4)]]) { const zc = (z0 + z1) / 2;
    P.put('examBed', -W2 + 0.45, zc, Math.PI / 2, { k: 'mint' }); P.put('desk', cx + 0.9, zc - 0.6, Math.PI / 2, { w: 1.3 }); P.put('officeChair', cx + 1.5, zc - 0.6, -Math.PI / 2); P.put('person', cx + 1.5, zc - 0.6, -Math.PI / 2, { k: 'white' }); P.put('chair', cx + 0.2, zc - 0.6, Math.PI / 2, { k: 'mint' }); P.put('sinkUnit', cx + 0.6, z0 + 0.35, 0, { w: 0.8 }); P.put('curtain', -W2 + 1.1, zc + 0.2, Math.PI / 2, { l: 2.0 }); }
  P.put('waitRow', -W2 + 0.35, front(P, 5.6), Math.PI / 2, { n: 5, k: 'mint' }); P.put('waitRow', -W2 + 0.35, front(P, 2.6), Math.PI / 2, { n: 4, k: 'mint' }); sitAt(P, -W2 + 0.4, front(P, 5.2), Math.PI / 2, 0.9); sitAt(P, -W2 + 0.4, front(P, 2.2), Math.PI / 2, 0.9);
  recep(P, { x: W2 - 1.4, z: front(P, 1.6), w: 1.8, k: 'white' }); P.put('kidsTable', 0.4, front(P, 7.8), 0); P.put('plantBig', W2 - 0.6, back(P, 10.0), 0, { s: 0.8 }); P.put('tv', -W2 + 0.1, front(P, 4.1), Math.PI / 2, { w: 1.0 });
}, 'vinyl');
def('TP1.3', (P) => { const W2 = P.w / 2; // paediatrics: exam room at the back, two waiting rooms (sick / healthy) split by glass, reception at the street
  P.wallX(back(P, 5.0), -W2, W2, { doors: [[W2 - 0.9, 0.9]] });
  P.put('desk', -0.6, back(P, 1.0), 0, { w: 1.3 }); P.put('officeChair', -0.6, back(P, 0.45), Math.PI); P.put('person', -0.6, back(P, 0.45), Math.PI, { k: 'white' }); P.put('examBed', -W2 + 0.45, back(P, 3.2), Math.PI / 2, { k: 'yellow' }); P.put('changingTable', W2 - 0.8, back(P, 0.4), 0); P.put('person', 0.6, back(P, 3.2), Math.PI / 2, { k: 'white' }); P.put('child', -W2 + 0.45, back(P, 3.4), 0, { k: 'red' });
  P.wallX(0.4, -W2, W2 - 1.2, { glass: true }); P.wallZ(W2 - 1.2, back(P, 5.0), front(P, 3.4), { glass: true, doors: [[back(P, 7.0), 0.9], [2.0, 0.9]] });
  P.put('waitRow', -W2 + 0.35, back(P, 7.6), Math.PI / 2, { n: 4, k: 'teal' }); sitAt(P, -W2 + 0.4, back(P, 7.2), Math.PI / 2, 0.9); P.put('plant', 0.4, back(P, 5.6), 0);
  P.patch(-W2 + 0.2, 0.6, W2 - 1.4, front(P, 3.4), 'kidsFloor'); P.put('softPlay', -0.6, 2.4, 0, { w: 2.6, d: 2.2 }); P.put('waitRow', -W2 + 0.35, front(P, 4.4), Math.PI / 2, { n: 3, k: 'yellow' }); P.put('child', 0.4, 1.6, 1, { k: 'yellow' }); P.put('child', -1.0, 3.6, 2, { k: 'blue' });
  recep(P, { x: W2 - 1.5, z: front(P, 1.4), w: 1.6, k: 'white' }); P.put('stroller', -W2 + 0.7, front(P, 1.2), 0.4);
}, 'vinyl');
def('PP6.4', (P) => { const W2 = P.w / 2, xr = W2 - 1.3; // private offices: glass modules along the depth, a corridor on one side
  const n = Math.max(3, Math.floor(P.d / 3.3)), cz = P.d / n;
  P.wallZ(xr, -P.d / 2, P.d / 2 - 0.3, { glass: true, doors: Array.from({ length: n }, (_, i) => [-P.d / 2 + cz * (i + 0.5), 0.9]) });
  for (let i = 0; i < n; i++) { const z0 = -P.d / 2 + i * cz, zc = z0 + cz / 2; if (i) P.wallX(z0, -W2, xr, { glass: true });
    P.put('desk', -0.4, zc - 0.3, 0, { w: 1.4 }); P.put('officeChair', -0.4, zc + 0.3, Math.PI); if (rnd() > 0.3) P.put('personSit', -0.4, zc + 0.3, Math.PI, { k: pick(SHIRTS) });
    P.put('cabinet', -W2 + 0.3, zc, Math.PI / 2, { w: 0.8, h: 1.2 }); if (cz > 3) P.put('plant', xr - 0.4, z0 + 0.4, 0); }
}, 'carpet');

/* ---------- large spaces, drawn in plan coordinates ---------- */
export const REGION = {};
// Megamarket (rev. 3): main entrance + checkout line on the street side of the west half, express checkouts and the
// smaller entrance east of the L3 core, goods receiving and the freight lift at the east end, travelator + lifts G to the garage,
// courtyard entrance for residents from the annex side. Fresh first, aisles of gondolas, chilled wall to the court.
REGION.market = (out, polys) => {
  const Z = (r, f) => zone(out, r, f, polys);
  // 1 · main entrance + checkout line along the street (south-west): carts, gates, 8 staffed lanes, self-checkout, service desk
  { const P = Z([26.4, 74.9, 52.2, 82.6], 'S');
    P.patch(-P.w / 2 + 0.2, -P.d / 2 + 0.2, P.w / 2 - 0.2, P.d / 2 - 0.2, 'terrazzoD');
    P.put('cartRow', -P.w / 2 + 0.8, 0.6, Math.PI, { n: 8 }); P.put('cartRow', -P.w / 2 + 1.6, 0.6, Math.PI, { n: 7 }); P.put('baskets', -P.w / 2 + 2.4, 2.9, 0);
    P.put('gate', -P.w / 2 + 3.4, -1.6, 0); P.put('gate', -P.w / 2 + 4.3, -1.6, 0); P.put('atm', -P.w / 2 + 2.6, -P.d / 2 + 0.7, Math.PI / 2);
    P.put('counter', -P.w / 2 + 4.6, P.d / 2 - 1.0, Math.PI, { w: 2.2, k: 'acc', top: 'white' }); P.put('person', -P.w / 2 + 4.6, P.d / 2 - 0.4, Math.PI, { k: 'acc' });
    for (let i = 0; i < 8; i++) { const x = -5.6 + i * 1.75; P.put('checkout', x, 0.2, -Math.PI / 2, { w: 2.6 }); P.put('person', x + 0.55, -0.4, -Math.PI / 2, { k: 'acc' }); if (i % 3 !== 2) { P.put('person', x - 0.55, -1.8, Math.PI, { k: pick(SHIRTS) }); P.put('cart', x - 0.55, -3.0, Math.PI, {}); } }
    for (let i = 0; i < 3; i++) for (const z of [-1.4, 1.0]) P.put('selfCheckout', 9.0 + i * 1.0, z, z < 0 ? 0 : Math.PI, {});
    P.put('tableSq', 10.2, P.d / 2 - 0.7, 0, { w: 3.0, d: 0.6, k: 'white' }); P.people(3, { x0: 6, x1: P.w / 2 - 1, z0: -3, z1: 2.6 });
    P.put('wallRack', P.w / 2 - 0.3, 0, -Math.PI / 2, { w: 3.0, h: 1.6, d: 0.4, pal: ['red', 'yellow', 'white', 'blue', 'pink'] }); }
  // 2 · bakery corner with its own street entrance (west), breakfast bar by the window
  { const P = Z([26.4, 63.2, 32.6, 74.6], 'W');
    P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'wood');
    P.put('breadWall', -P.w / 2 + 0.3, -0.4, Math.PI / 2, { w: Math.min(5, P.d - 0.8) }); P.put('glassCounter', -P.w / 2 + 2.1, -0.4, Math.PI / 2, { w: 3.6 }); P.put('espresso', -P.w / 2 + 2.1, 1.9, Math.PI / 2);
    P.put('person', -P.w / 2 + 1.2, -0.8, Math.PI / 2, { k: 'cream' }); P.put('person', -P.w / 2 + 1.2, 0.8, Math.PI / 2, { k: 'cream' });
    diner(P, { x0: -P.w / 2 + 3.4, z0: -P.d / 2 + 0.6, z1: P.d / 2 - 1.4, r: 0.32, chairs: 2, sx: 1.6, sz: 1.6, k: 'oakL', seat: 'bread' });
    P.row('stool', P.d / 2 - 0.5, { gap: 0.7, from: -P.w / 2 + 3.6, to: P.w / 2 - 0.5, params: { k: 'bread' } }); P.put('longTable', 1.8, P.d / 2 - 0.9, 0, { w: Math.max(2, P.w / 2 - 1.2), d: 0.45, k: 'oakL', set: false }); }
  // 3 · fruit & vegetables first after the entrance: wooden islands, crates, greens wall
  { const P = Z([32.9, 63.2, 49.6, 74.6], 'S');
    P.patch(-P.w / 2 + 0.2, -P.d / 2 + 0.2, P.w / 2 - 0.2, P.d / 2 - 0.2, 'woodL');
    P.row('wallRack', back(P, 0.3), { gap: 2.5, params: { w: 2.4, h: 1.5, d: 0.55, pal: ['green', 'greenL', 'green', 'orange', 'red'] } });
    P.grid('produce', { z0: -P.d / 2 + 1.2, z1: P.d / 2 - 0.6, sx: 3.1, sz: 2.4, params: { w: 2.2 } });
    P.row('crateStack', P.d / 2 - 0.3, { gap: 1.6, from: -P.w / 2 + 0.6, to: -P.w / 2 + 4.0 }); P.people(5, { z0: -3.5 }); }
  // 4 · butcher, fish, deli and cheese along the north wall of the annex part, fridge wall after them
  { const P = Z([21.8, 40.0, 60.3, 45.2], 'S');
    P.patch(-P.w / 2 + 0.2, -P.d / 2 + 0.2, -P.w / 2 + 18.4, P.d / 2 - 0.2, 'tileW');
    P.put('steelFridge', -P.w / 2 + 3.0, back(P, 0.4), 0, { w: 3.0 }); P.put('deli', -P.w / 2 + 3.0, back(P, 1.8), 0, { w: 4.4, k: 'red' });
    P.put('steelFridge', -P.w / 2 + 8.4, back(P, 0.4), 0, { w: 2.4 }); P.put('fishCounter', -P.w / 2 + 8.4, back(P, 1.8), 0, { w: 4.0 });
    P.put('kitchenWall', -P.w / 2 + 13.4, back(P, 0.3), 0, { w: 3.0 }); P.put('deli', -P.w / 2 + 13.4, back(P, 1.8), 0, { w: 4.0, k: 'yellow' }); P.put('cheese', -P.w / 2 + 16.8, back(P, 1.9), 0);
    for (const x of [2.4, 3.8, 8.4, 13.0]) P.put('person', -P.w / 2 + x, back(P, 1.0), 0, { k: 'white' });
    for (const x of [3.0, 8.0, 12.2]) P.put('person', -P.w / 2 + x, back(P, 2.9), Math.PI, { k: pick(SHIRTS) });
    P.row('fridgeWall', back(P, 0.45), { gap: 2.6, from: -P.w / 2 + 19.6, to: P.w / 2 - 1.4, params: { w: 2.5 } }); }
  // 5 · centre store (annex part): aisles of gondolas, chilled wall on the west, freezer islands and parcel lockers by the residents' entrance (east)
  { const P = Z([21.8, 45.6, 60.3, 60.3], 'S');
    P.col('fridgeWall', -P.w / 2 + 0.45, { gap: 2.6, yaw: Math.PI / 2, params: { w: 2.5, pal: ['white', 'cream', 'blue', 'yellow', 'red'] } });
    P.grid('gondola', { x0: -P.w / 2 + 1.6, x1: P.w / 2 - 9.4, sx: 2.25, sz: 4.6, yaw: Math.PI / 2, params: { w: 4.0, h: 1.6 }, inset: 0.6 });
    P.grid('freezer', { x0: P.w / 2 - 9.2, x1: P.w / 2 - 3.2, z0: -P.d / 2 + 0.6, z1: P.d / 2 - 1, sx: 3.0, sz: 2.0, params: { w: 2.4 }, inset: 0.4 });
    P.put('parcelLockers', P.w / 2 - 0.4, -P.d / 2 + 2.4, -Math.PI / 2, { w: 3.0 }); P.put('cartRow', P.w / 2 - 1.2, P.d / 2 - 2.4, Math.PI, { n: 5 });
    P.people(12, { x1: P.w / 2 - 3.4 }); }
  // 6 · wine & delicatessen (L3, court side) — the evening corner
  { const P = Z([59.2, 63.2, 66.8, 71.6], 'N');
    P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'woodD');
    P.row('wineWall', back(P, 0.2), { gap: 2.5, params: { w: 2.4 } }); P.col('wineWall', -P.w / 2 + 0.2, { gap: 2.5, yaw: Math.PI / 2, from: -1.2, to: 1.4, params: { w: 2.4 } });
    P.put('wineIsland', 0.6, -0.6, 0); P.put('wineIsland', 0.6, 1.6, 0); P.put('cheese', P.w / 2 - 1.0, 1.4, -Math.PI / 2); P.put('person', -0.6, 0.6, 1.2, { k: 'charcoal' }); P.put('person', 2.4, -0.4, -2.2, { k: 'cream' }); }
  // 7 · second entrance east of the L3 core: express lanes, lift G and the travelator to the garage
  { const P = Z([56.4, 72.1, 64.2, 80.6], 'S');
    P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'terrazzoD');
    for (let i = 0; i < 3; i++) { const x = -2.8 + i * 1.75; P.put('checkout', x, 0.8, -Math.PI / 2, { w: 2.4 }); P.put('person', x + 0.55, 0.3, -Math.PI / 2, { k: 'acc' }); }
    P.put('core', 2.6, -2.6, 0, { w: 1.8, d: 2.2 }); P.put('patch', 2.9, 1.2, 0, { w: 1.2, d: 3.6, k: 'chrome' }); P.put('gate', 1.2, 3.0, 0); P.put('cartRow', -P.w / 2 + 0.6, 2.4, Math.PI, { n: 5 }); P.people(3, { z1: -0.8 }); }
  // 8 · gondolas, household and non-food (L3 east), chilled wall on the court side
  { const P = Z([67.2, 63.2, 77.0, 80.6], 'S');
    P.row('fridgeWall', back(P, 0.45), { gap: 2.6, params: { w: 2.5 } });
    P.grid('gondola', { z0: -P.d / 2 + 1.6, sx: 2.25, sz: 4.4, yaw: Math.PI / 2, params: { w: 3.6, h: 1.6, pal: ['blue', 'white', 'teal', 'yellow', 'pink', 'purple'] }, inset: 0.5 }); P.people(5); }
  { const P = Z([64.4, 72.1, 67.0, 80.6], 'E'); P.row('wallRack', front(P, 0.3), { gap: 2.5, yaw: 0, params: { w: 2.4, pal: ['red', 'yellow', 'orange', 'cream'] } }); }
  // 9 · goods receiving and freight lift TL (east end), separated from the shop
  { const P = Z([77.4, 63.2, 83.0, 80.6], 'E');
    P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'concrete'); P.wallX(-P.d / 2 + 0.06, -P.w / 2, P.w / 2, { doors: [[0, 2.4]] });
    P.grid('wallRack', { z0: -P.d / 2 + 0.6, z1: P.d / 2 - 1.6, sx: 2.8, sz: 1.5, params: { w: 2.4, h: 2.2, pal: ['kraft', 'kraft', 'cream', 'white'] }, inset: 0.3 });
    P.put('core', -P.w / 2 + 1.4, P.d / 2 - 1.0, 0, { w: 2.2, d: 1.6 }); P.put('crateStack', 2.0, 1.6, 0); P.put('person', 1.0, 0.6, 0, { k: 'yellow' }); }
};
// Sport centre (north annex, rev. 3): reception + changing rooms at the west passage, gym in the former pool halls,
// group studio and yoga, sports café towards the court with a view in; stairs + lift C down to the pool and spa on −1.
REGION.sport = (out, polys) => {
  const Z = (r, f) => zone(out, r, f, polys);
  { const P = Z([21.6, 20.8, 28.6, 38.8], 'W'); recep(P, { x: 0, z: front(P, 1.4), w: 3.0, k: 'acc' }); P.put('sofa', -P.w / 2 + 1.4, front(P, 0.6), Math.PI, { w: 2.0, k: 'charcoal' }); P.put('wallRack', P.w / 2 - 1.6, front(P, 0.3), Math.PI, { w: 2.4, h: 1.8, pal: ['acc', 'black', 'white', 'teal'] }); P.wallX(0.2, -P.w / 2, P.w / 2, { doors: [[0, 1.2]] }); P.put('lockers', -P.w / 2 + 0.35, -2.2, Math.PI / 2, { w: 3.6, k: 'acc' }); P.put('lockers', P.w / 2 - 0.35, -2.2, -Math.PI / 2, { w: 3.6, k: 'acc' }); P.put('bench', 0, -2.4, Math.PI / 2, { w: 3.0, k: 'oak' }); P.put('showers', 0, back(P, 0.6), 0, { n: 4 }); P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, 0.2, 'tileW'); P.people(3, { z0: 0.6 }); }
  { const P = Z([29.0, 20.8, 45.2, 26.8], 'N'); P.row('treadmill', back(P, 1.0), { gap: 1.15, from: -P.w / 2 + 0.8, to: 1.0 }); P.row('elliptical', back(P, 1.0), { gap: 1.0, from: 2.0, to: P.w / 2 - 2.6 }); P.row('rower', front(P, 1.3), { gap: 0.9, from: -P.w / 2 + 0.8, to: -P.w / 2 + 4.6, yaw: Math.PI / 2 }); for (let i = 0; i < 6; i++) P.put('person', -P.w / 2 + 0.8 + i * 1.15, back(P, 1.1), Math.PI, { k: pick(SHIRTS) }); }
  { const P = Z([29.0, 27.2, 45.2, 38.8], 'N'); P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'rubber'); P.row('squatRack', back(P, 1.1), { gap: 2.2, from: -P.w / 2 + 1.2, to: 1.6 }); P.put('dumbbells', 4.4, back(P, 0.4), 0, { w: 3.2 }); P.put('mirrorWall', 4.4, -P.d / 2 + 0.02, 0, { w: 4.4 }); P.row('benchPress', 0.4, { gap: 2.2, from: -P.w / 2 + 1.2, to: 0.0 }); P.row('cable', front(P, 0.5), { gap: 2.3, from: -P.w / 2 + 1.3, to: P.w / 2 - 1.3, yaw: Math.PI }); P.put('kettlebells', 3.0, 1.4, 0); P.people(7); }
  { const P = Z([45.6, 20.8, 54.2, 38.8], 'N'); P.put('rig', 0, back(P, 1.4), 0, { w: Math.min(6.4, P.w - 1) }); P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'rubber'); P.wallX(0.4, -P.w / 2, P.w / 2, { glass: true, doors: [[P.w / 2 - 0.8, 1.0]] }); P.grid('spinBike', { z0: 0.8, z1: P.d / 2, sx: 1.2, sz: 1.5, params: { k: 'acc' }, yaw: Math.PI, inset: 0.6 }); P.put('mirrorWall', 0, front(P, 0.05), Math.PI, { w: P.w - 1 }); P.people(6, { z0: 1.0, kind: 'person' }); P.people(3, { z1: 0 }); }
  { const P = Z([54.6, 20.8, 60.6, 29.4], 'E'); P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'woodL'); P.put('mirrorWall', 0, back(P, 0.05), 0, { w: P.w - 1 }); P.grid('yogaMat', { sx: 1.1, sz: 2.4, params: { k: 'acc2' }, inset: 0.5 }); P.people(4, { kind: 'personSit' }); plants(P, [[-P.w / 2 + 0.5, front(P, 0.5)]]); }
  { const P = Z([54.6, 29.8, 60.6, 38.8], 'E'); P.put('bar', 0, back(P, 0.8), 0, { w: Math.min(4, P.w - 2), k: 'oakL' }); P.put('espresso', -1.0, back(P, 0.4), 0); P.put('mealFridge', P.w / 2 - 1.0, back(P, 0.4), 0, { w: 1.6 }); diner(P, { z0: back(P, 1.8), r: 0.36, chairs: 3, sx: 1.9, sz: 1.9, k: 'white', seat: 'acc' }); P.put('softPlay', -P.w / 2 + 1.2, front(P, 1.0), 0, { w: 2.0, d: 1.6 }); P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, 'wood'); }
};
// Kindergartens (L8). The PGD partitions of the old units are replaced by a proposal: group rooms with their own
// sleeping and washroom on the courtyard side (west, the fenced yard), entrance + cloakroom, staff and kitchen on the street side.
const kinder = (out, polys, y0, y1, { nursery }) => {
  const Z = (r, f) => zone(out, r, f, polys);
  const n = Math.max(2, Math.floor((y1 - y0) / 8.2)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) { // group rooms along the court facade
    const a = y0 + i * h, b = a + h; const P = Z([145.8, a + 0.1, 154.6, b - 0.1], 'W');
    P.patch(-P.w / 2 + 0.1, -P.d / 2 + 0.1, P.w / 2 - 0.1, P.d / 2 - 0.1, i % 2 ? 'kidsFloor' : 'kidsFloor2');
    P.wallX(-P.d / 2 + 0.02, -P.w / 2, P.w / 2, { doors: [[P.w / 2 - 1.2, 1.0]] }); if (i) P.wallZ(-P.w / 2 + 0.05, -P.d / 2, P.d / 2, {});
    P.put('rug', -P.w / 4, 1.2, 0, { w: 3.0, d: 2.4, k: pick(['acc2', 'yellow', 'teal']) });
    if (nursery) { P.row('crib', back(P, 0.6), { gap: 1.35, from: -P.w / 2 + 0.8, to: P.w / 2 - 2.6, params: { k: pick(['white', 'oakL']) } }); P.put('changingTable', P.w / 2 - 1.0, back(P, 0.4), 0); P.put('playKitchen', P.w / 2 - 0.9, 1.4, -Math.PI / 2); for (let k = 0; k < 4; k++) P.put('child', -P.w / 4 + rnd() * 2.4 - 1.2, 0.4 + rnd() * 1.8, rnd() * 6, { k: pick(['red', 'yellow', 'blue', 'green', 'pink']) }); }
    else { P.put('kidsTable', -P.w / 4, -0.4, 0); P.put('kidsTable', P.w / 4, -0.4, 0); P.row('napBed', back(P, 0.45), { gap: 1.45, from: -P.w / 2 + 0.9, to: P.w / 2 - 0.9, params: { k: pick(['acc2', 'yellow', 'teal']) } }); P.put('playKitchen', P.w / 2 - 0.4, 1.4, -Math.PI / 2); for (let k = 0; k < 4; k++) P.put('childSit', (k % 2 ? 1 : -1) * P.w / 4 + (k > 1 ? 0.35 : -0.35), -0.9, 0, { k: pick(['red', 'yellow', 'blue', 'green']) }); for (let k = 0; k < 3; k++) P.put('child', -0.5 + rnd() * 2, 1.0 + rnd() * 1.4, rnd() * 6, { k: pick(['red', 'yellow', 'blue', 'green', 'pink']) }); }
    P.put('toyShelf', -P.w / 2 + 0.25, 1.2, Math.PI / 2, { w: 1.6 }); P.put('toyShelf', -P.w / 2 + 0.25, -0.8, Math.PI / 2, { w: 1.6 }); P.put('person', P.w / 4, 1.6, 3, { k: 'teal' }); P.put('personSit', -P.w / 4, 2.6, 0.4, { k: 'acc' });
    P.put('softPlay', P.w / 4, front(P, 1.0), Math.PI, { w: 2.4, d: 1.6 }); P.put('easel', -P.w / 2 + 1.2, front(P, 0.7), 0.8); P.put('beanbag', -0.6, front(P, 0.8), 0, { k: pick(['red', 'yellow', 'teal']) }); P.put('beanbag', 0.4, front(P, 0.9), 0, { k: pick(['blue', 'pink', 'green']) });
    for (let k = 0; k < 3; k++) P.put('child', P.w / 4 + rnd() * 1.6 - 0.8, front(P, 1.6) - rnd(), rnd() * 6, { k: pick(['red', 'yellow', 'blue', 'green', 'pink']) });
    // washroom per group, on the corridor side
    const W2 = Z([154.9, a + 0.2, 157.6, a + h * 0.5], 'W'); W2.patch(-W2.w / 2, -W2.d / 2, W2.w / 2, W2.d / 2, 'tileW'); W2.put('kidsSinks', 0, back(W2, 0.3), 0, { n: Math.min(4, Math.floor(W2.w / 0.5)) }); W2.wallX(front(W2, 0.0), -W2.w / 2, W2.w / 2, { doors: [[0, 0.9]] });
  }
  // corridor + cloakroom with cubbies
  { const P = Z([157.9, y0 + 0.2, 160.6, y1 - 0.2], 'E'); P.col('cubbies', -P.w / 2 + 0.45, { gap: 2.6, yaw: Math.PI / 2, params: { w: 2.4 } }); P.put('stroller', P.w / 2 - 0.4, 0, 0, { k: 'teal' }); P.people(2); }
  // street side: entrance + office + staff room + kitchen (for the second kindergarten) or a multipurpose hall
  const m = (y0 + y1) / 2;
  { const P = Z([161.0, y0 + 0.3, 165.1, m - 0.2], 'E'); P.wallX(-P.d / 2, -P.w / 2, P.w / 2, {}); if (nursery) { P.patch(-P.w / 2, -P.d / 2, P.w / 2, P.d / 2, 'woodL'); P.put('mirrorWall', 0, back(P, 0.05), 0, { w: P.w - 1 }); P.put('piano', P.w / 2 - 1.0, back(P, 0.5), 0); P.grid('cushion', { sx: 1.0, sz: 1.2, params: { k: 'acc2' }, inset: 0.8 }); for (let k = 0; k < 6; k++) P.put('child', rnd() * 2 - 1, rnd() * P.d * 0.5, rnd() * 6, { k: pick(['red', 'yellow', 'blue']) }); }
    else { P.put('kitchenLine', 0, back(P, 0.5), 0, { w: Math.min(3.6, P.w - 0.6) }); P.put('steelFridge', -P.w / 2 + 0.8, 1.2, Math.PI / 2, { w: 1.2 }); P.put('prep', 0, 0.6, 0, { w: 2.2 }); P.put('person', 0.6, back(P, 1.2), 0, { k: 'white' }); P.patch(-P.w / 2, -P.d / 2, P.w / 2, P.d / 2, 'tileW'); } }
  { const P = Z([161.0, m + 0.2, 165.1, y1 - 0.3], 'E'); P.wallX(0, -P.w / 2, P.w / 2, { doors: [[-P.w / 4, 0.9]] }); P.put('desk', 0, back(P, 1.0), 0, { w: 1.4 }); P.put('officeChair', 0, back(P, 0.4), Math.PI); P.put('personSit', 0, back(P, 0.4), Math.PI, { k: 'charcoal' }); P.put('cabinet', P.w / 2 - 0.6, back(P, 0.3), 0, { w: 1.0 }); P.put('sofa', 0, front(P, 0.7), Math.PI, { w: 1.6, k: 'teal' }); P.put('stroller', -P.w / 2 + 0.6, front(P, 1.6), 1.2, { k: 'acc' }); }
};
REGION.dp1 = (out, polys) => kinder(out, polys, 2.9, 29.6, { nursery: true });
REGION.dp2 = (out, polys) => kinder(out, polys, 31.5, 55.6, { nursery: false });
export const REGION_FLOOR = { market: 'terrazzo', sport: 'rubber', dp1: 'wood', dp2: 'wood' };
// keep-out boxes (plan) for the residential cores standing inside the kindergartens / sport centre
export const CORES = [[149.6, 10.8, 154.2, 15.0], [149.4, 46.4, 154.4, 50.0], [44.4, 29.6, 52.2, 36.6]];

/* furnish a unit: rect (plan), front side, the unit's polygon (plan) → placements in plan */
/* a finishing pass for the small units: fills the free side walls with the fixture that fits the trade,
   dresses the shop window and adds visitors; never lands on top of what the layout already placed */
const DRESS_RACK = new Set(['TP2.7', 'PP2.3', 'PP2.4', 'PP2.7', 'TP1.7', 'TP2.1', 'TP2.3', 'TP2.4', 'PP2.2', 'PP2.5']);
const DRESS_ART = new Set(['PP7.12', 'PP7.6', 'PP7.14']);
const FLAT = new Set(['wall', 'glassWall', 'patch', 'rug']);
function dress(P, out, code) {
  const solid = out.filter((o) => !FLAT.has(o.kind)).length; if (solid >= 16) return;
  const busy = (x, z, r) => { const [px, py] = P.toPlan(x, z); return out.some((o) => !FLAT.has(o.kind) && Math.hypot(o.x - px, o.y - py) < r); };
  const nearWall = (x, z, r) => { const [px, py] = P.toPlan(x, z); return out.some((o) => (o.kind === 'wall' || o.kind === 'glassWall') && Math.hypot(o.x - px, o.y - py) < r); };
  const W2 = P.w / 2, rack = DRESS_RACK.has(code), art = DRESS_ART.has(code);
  const side = (s) => { for (let z = back(P, 1.0); z <= front(P, 1.6); z += 1.45) { const x = s * (W2 - 0.25); if (busy(x, z, 1.0) || nearWall(x, z, 0.5)) continue;
    const yaw = -s * Math.PI / 2;
    if (rack) P.put('wallRack', x, z, yaw, { w: 1.3, h: 1.9, d: 0.35, pal: pick([['white', 'acc', 'cream', 'blue'], ['kraft', 'red', 'yellow', 'white'], ['charcoal', 'chrome', 'acc', 'white']]) });
    else if (art) P.put('artPanel', s * (W2 - 0.05), z, yaw, { w: 1.2 });
    else P.put('cabinet', x, z, yaw, { w: 1.2, h: rnd() < 0.5 ? 1.1 : 2.0 }); } };
  side(-1); side(1);
  for (const s of [-1, 1]) { const x = s * (W2 - 0.5), z = front(P, 0.5); if (!busy(x, z, 0.8)) P.put(rnd() < 0.5 ? 'plantBig' : 'plant', x, z, 0, { s: 0.9 }); }
  let n = 0; for (let t = 0; t < 14 && n < 3; t++) { const x = (rnd() - 0.5) * (P.w - 1.6), z = (rnd() - 0.5) * (P.d - 1.6); if (busy(x, z, 0.75) || nearWall(x, z, 0.4)) continue; if (P.put('person', x, z, rnd() * 6.28, { k: pick(SHIRTS) })) n++; }
}
export function furnishUnit(code, rect, front, polys) {
  const L = LAYOUT[code]; if (!L) return { place: [], floor: null };
  seed = 11 + [...code].reduce((s, c) => s + c.charCodeAt(0), 0) * 7;
  const out = []; const P = zone(out, rect, front, polys);
  try { L.fn(P); } catch (e) { console.warn('[pz-kit]', code, e); }
  try { dress(P, out, code); } catch (e) { console.warn('[pz-kit] dress', code, e); }
  return { place: out, floor: L.floor };
}
export function furnishRegion(key, polys) {
  const f = REGION[key]; if (!f) return { place: [], floor: null };
  seed = 101 + key.length * 13; const out = [];
  try { f(out, polys); } catch (e) { console.warn('[pz-kit]', key, e); }
  // the cores stay clear
  const free = out.filter((p) => !CORES.some(([a, b, c, d]) => p.x > a && p.x < c && p.y > b && p.y < d));
  return { place: free, floor: REGION_FLOOR[key] };
}

/* ---------- materials ---------- */
export function makeMaterials(accent) {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, flatShading: true, ...o });
  const A = new THREE.Color(accent), A2 = A.clone().lerp(new THREE.Color('#ffffff'), 0.55);
  const glow = (c, i = 1.2) => std({ color: c, emissive: new THREE.Color(c), emissiveIntensity: i, roughness: 0.4 });
  return {
    acc: std({ color: A }), acc2: std({ color: A2 }), cream: std({ color: 0xefe6d6 }), white: std({ color: 0xf6f5f2, roughness: 0.4 }),
    oak: std({ color: 0xc9a67c, roughness: 0.6 }), oakL: std({ color: 0xdcc39f, roughness: 0.6 }), walnut: std({ color: 0x74553d, roughness: 0.55 }), charcoal: std({ color: 0x2f3338, roughness: 0.6 }),
    black: std({ color: 0x1a1c1f, roughness: 0.35 }), steel: std({ color: 0xb9bcbf, roughness: 0.3, metalness: 0.8 }), chrome: std({ color: 0xd4d7d9, roughness: 0.15, metalness: 1 }), brass: std({ color: 0xc9a45c, roughness: 0.3, metalness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xdbe9f0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }),
    water: new THREE.MeshStandardMaterial({ color: 0x5fb8d4, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.82 }),
    tile: std({ color: 0xd9e3e6, roughness: 0.3 }), tileW: std({ color: 0xe9ecec, roughness: 0.3 }), stone: std({ color: 0xd8d0c4, roughness: 0.5 }), bread: std({ color: 0xc98c4e, roughness: 0.9 }), kraft: std({ color: 0xc4a072, roughness: 0.9 }),
    brick: std({ color: 0xa95f45, roughness: 0.9 }), terracotta: std({ color: 0xc2734f, roughness: 0.9 }),
    green: std({ color: 0x5f8f55, roughness: 0.9 }), greenL: std({ color: 0x8db46a, roughness: 0.9 }), pot: std({ color: 0xcfc6b8, roughness: 0.9 }), mirror: std({ color: 0xe3ebef, roughness: 0.02, metalness: 1 }),
    skin: std({ color: 0xe2bc9c, roughness: 0.8 }), hair: std({ color: 0x3b2a20 }), hairD: std({ color: 0x17120f }), hairL: std({ color: 0xb89466 }), denim: std({ color: 0x3e5674 }),
    red: std({ color: 0xc8503f }), orange: std({ color: 0xe28a3b }), yellow: std({ color: 0xe9c24f }), blue: std({ color: 0x4a78ad }), teal: std({ color: 0x3f9294 }), purple: std({ color: 0x8566ab }), pink: std({ color: 0xe39aa8 }), wine: std({ color: 0x5a1d2a, roughness: 0.3 }),
    mint: std({ color: 0x9fd0c3 }), fabric: std({ color: 0x8e959c, roughness: 0.95 }), leather: std({ color: 0x8a5a3c, roughness: 0.6 }), leatherD: std({ color: 0x3e2a20, roughness: 0.55 }), felt: std({ color: 0x6f7a80, roughness: 1 }), felt2: std({ color: 0x9aa3a8, roughness: 1 }),
    curtain: std({ color: 0xcfe3dc, roughness: 1, transparent: true, opacity: 0.85 }), net: std({ color: 0x2f3338, transparent: true, opacity: 0.35, depthWrite: false }), rug: std({ color: 0xc9bfae, roughness: 1 }), rubberM: std({ color: 0x2a2d31, roughness: 1 }),
    ceramic: std({ color: 0xe8e2d8, roughness: 0.4 }), lampShade: glow('#ffe2b0', 0.5), led: glow('#fff1d6', 1.4), led2: glow('#7fe3a0', 1.6), screen: glow('#8fb8e8', 0.8),
    plaster: std({ color: 0xf1ede6, roughness: 0.95 }), plasterD: std({ color: 0xd9d2c6, roughness: 0.95 }),
    // floor finishes (patches and unit floors)
    wood: std({ color: 0xc9a176, roughness: 0.7 }), woodL: std({ color: 0xdcc3a0, roughness: 0.7 }), woodD: std({ color: 0x8a6446, roughness: 0.6 }), terrazzo: std({ color: 0xe8e3da, roughness: 0.45 }), terrazzoD: std({ color: 0xcfc8bc, roughness: 0.45 }),
    concrete: std({ color: 0xbdb8b0, roughness: 0.85 }), vinyl: std({ color: 0xdfe6e3, roughness: 0.6 }), carpet: std({ color: 0x9aa0a6, roughness: 1 }), rubber: std({ color: 0x3a3d42, roughness: 1 }), tileD: std({ color: 0x9a9da0, roughness: 0.4 }),
    brickF: std({ color: 0xb98a6a, roughness: 0.9 }), kidsFloor: std({ color: 0xa9d2c4, roughness: 0.9 }), kidsFloor2: std({ color: 0xf0d58e, roughness: 0.9 }),
  };
}
export const FLOOR_KEYS = ['wood', 'woodL', 'woodD', 'terrazzo', 'terrazzoD', 'concrete', 'vinyl', 'carpet', 'rubber', 'tileD', 'tileW', 'brickF', 'kidsFloor'];

/* ---------- build: placements → merged meshes (one per material) ---------- */
export function buildPlacements(placements, mats, toWorld, { shadows = true, grow = null } = {}) {
  const byMat = new Map();
  for (const p of placements) {
    const w = toWorld(p); if (!w) continue; // { x, y, z, yaw }
    const { parts } = KIT[p.kind](p.params || {});
    const delay = grow ? grow(p, w) : 0;
    for (const [k, g0] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0;
      if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals();
      g.rotateY(w.yaw); g.translate(w.x, w.y, w.z);
      if (grow) { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = delay; a[i * 2 + 1] = w.y; } g.setAttribute('aGrow', new THREE.BufferAttribute(a, 2)); }
      if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(g);
    }
  }
  const group = new THREE.Group();
  for (const [k, geos] of byMat) {
    const merged = mergeGeometries(geos, false); geos.forEach((g) => g.dispose()); if (!merged) continue;
    const m = new THREE.Mesh(merged, mats[k] || mats.cream);
    m.castShadow = shadows && !['glass', 'water', 'patch', 'net', 'curtain'].includes(k); m.receiveShadow = true; group.add(m);
  }
  return group;
}
