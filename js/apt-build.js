/* Blue Danube Promenade — builds an apartment for the 3D tour from its description in data/tours/<type>.json.
   Everything in metres, in the flat's local frame: x along the plan, z down the plan, y up, floor at y = 0.
   The description holds walls (rects), openings, floors, wall linings, rooms (label + entry view), furniture
   (items of the library below, placed by anchor + yaw) and lamps; the walkable grid is derived from all of it. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- procedural textures (shared by all flats, built once) ---------- */
let TEX = null;
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function canvasTex(w, h, draw, repeatM) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; t.userData.m = repeatM; return t;
}
function parquetTex(S) {
  // 4 × 4 m of light oak planks 1.2 × 0.19 m, staggered, each plank its own tone and grain
  return canvasTex(S, S, (g, W) => {
    const k = W / 4, ph = 0.19 * k, pl = 1.2 * k;
    for (let row = 0; row * ph < W; row++) {
      const off = (rnd() * pl) | 0;
      for (let x = -off; x < W; x += pl) {
        const t = rnd(), r = 216 + (t - 0.5) * 24, gg = 184 + (t - 0.5) * 22, b = 142 + (t - 0.5) * 20;
        g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`; g.fillRect(x, row * ph, pl, ph);
        for (let i = 0; i < 22; i++) {
          const y = row * ph + rnd() * ph, a = 0.03 + rnd() * 0.05, dark = rnd() < 0.6;
          g.strokeStyle = dark ? `rgba(110,72,38,${a})` : `rgba(255,238,205,${a})`; g.lineWidth = 0.6 + rnd() * 1.4;
          g.beginPath(); g.moveTo(x, y);
          for (let s = 1; s <= 8; s++) g.lineTo(x + (pl * s) / 8, y + Math.sin(s * 1.3 + i) * (0.6 + rnd() * 1.4));
          g.stroke();
        }
        g.fillStyle = 'rgba(90,60,30,0.32)'; g.fillRect(x, row * ph, 1.5, ph);
      }
      g.fillStyle = 'rgba(90,60,30,0.28)'; g.fillRect(0, row * ph, W, 1.5);
    }
  }, 4);
}
function tileTex(base, grout, sizeM, spanM, jitter = 10) {
  return canvasTex(1024, 1024, (g, W) => {
    const n = Math.round(spanM / sizeM), s = W / n;
    g.fillStyle = grout; g.fillRect(0, 0, W, W);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const t = (rnd() - 0.5) * jitter; const [r, gg, b] = base;
      g.fillStyle = `rgb(${(r + t) | 0},${(gg + t) | 0},${(b + t) | 0})`; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      for (let q = 0; q < 40; q++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '120,110,100'},0.05)`; g.fillRect(i * s + rnd() * s, j * s + rnd() * s, 2 + rnd() * 10, 1 + rnd() * 3); }
    }
  }, spanM);
}
function plasterTex() {
  // painted plaster: a faint mottle so large walls don't read as flat CG white
  return canvasTex(512, 512, (g, W) => {
    g.fillStyle = '#e9e4dc'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 1800; i++) { const a = 0.006 + rnd() * 0.01; g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(160,148,130,${a})`; const r = 6 + rnd() * 26; g.beginPath(); g.arc(rnd() * W, rnd() * W, r, 0, 7); g.fill(); }
  }, 2);
}
function fabricTex(base) {
  return canvasTex(256, 256, (g, W) => {
    g.fillStyle = base; g.fillRect(0, 0, W, W);
    for (let y = 0; y < W; y += 2) { g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.03})`; g.fillRect(0, y, W, 1); }
    for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.03})`; g.fillRect(x, 0, 1, W); }
  }, 0.4);
}
function textures(HQ) {
  if (TEX) return TEX;
  TEX = {
    parquet: parquetTex(HQ ? 2048 : 1024), tile: tileTex([218, 210, 197], '#b9b0a3', 0.6, 2.4, 8), ktile: tileTex([214, 204, 186], '#bdb3a4', 0.6, 2.4, 8),
    terrace: tileTex([206, 198, 186], '#a89f92', 0.6, 2.4, 12), wtile: tileTex([214, 207, 196], '#b8ae9f', 0.3, 1.2, 6), splash: tileTex([234, 231, 225], '#cfc8bd', 0.2, 1.2, 5),
    plaster: plasterTex(), sofa: fabricTex('#d9d1c4'), boucle: fabricTex('#a9bccf'),
  };
  return TEX;
}

/* ---------- geometry helpers ---------- */
function rbox(w, h, d, r = 0.04) {
  // rounded in plan and softly bevelled: reads as upholstery / solid wood rather than a crate
  r = Math.min(r, w / 2 - 0.005, d / 2 - 0.005);
  const s = new THREE.Shape(), x = -w / 2 + r, y = -d / 2 + r, W = w - 2 * r, D = d - 2 * r;
  s.moveTo(x, y - r); s.lineTo(x + W, y - r); s.quadraticCurveTo(x + W + r, y - r, x + W + r, y); s.lineTo(x + W + r, y + D);
  s.quadraticCurveTo(x + W + r, y + D + r, x + W, y + D + r); s.lineTo(x, y + D + r); s.quadraticCurveTo(x - r, y + D + r, x - r, y + D);
  s.lineTo(x - r, y); s.quadraticCurveTo(x - r, y - r, x, y - r);
  const bv = Math.min(r * 0.6, h / 3);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * bv), bevelEnabled: true, bevelThickness: bv, bevelSize: bv * 0.8, bevelSegments: 3, curveSegments: 5 });
  g.rotateX(-Math.PI / 2); g.translate(0, bv, 0); g.computeVertexNormals();
  return g; // base at y = 0, centred in x/z
}
const box = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; };
const cyl = (r0, r1, h, seg = 24) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(0, h / 2, 0); return g; };
const T = (g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };

/* ---------- furniture library ----------
   Each item is built around its anchor, back towards −z, front towards +z; `yaw` (deg) turns it.
   Returns { parts: [[matKey, geometry], …], foot: [w, d] | null } — foot blocks walking. */
const legs4 = (k, w, d, h, r = 0.018, inset = 0.05) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [k, T(cyl(r, r * 0.8, h, 10), a * (w / 2 - inset), 0, b * (d / 2 - inset))]);
const chair = (seatK = 'navy', woodK = 'oak') => [
  [woodK, box(0.42, 0.03, 0.42).translate(0, 0.43, 0)], [seatK, T(rbox(0.42, 0.06, 0.4, 0.05), 0, 0.46, 0.01)],
  [woodK, T(rbox(0.42, 0.34, 0.035, 0.015), 0, 0.5, -0.19)], ...legs4(woodK, 0.42, 0.42, 0.43, 0.014, 0.03),
];
const LIB = {
  sofa: ({ w = 2.2, d = 0.9 }) => {
    const p = [['sofa', rbox(w, 0.26, d, 0.06).translate(0, 0.1, 0)], ['sofa', T(rbox(w, 0.46, 0.2, 0.06), 0, 0.3, -d / 2 + 0.1)],
      ['sofa', T(rbox(0.18, 0.32, d, 0.06), -w / 2 + 0.09, 0.3, 0)], ['sofa', T(rbox(0.18, 0.32, d, 0.06), w / 2 - 0.09, 0.3, 0)]];
    const n = w > 1.9 ? 3 : 2, cw = (w - 0.36) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.18 + cw * (i + 0.5);
      p.push(['sofa', T(rbox(cw - 0.02, 0.12, d - 0.28, 0.06), x, 0.36, 0.04)], ['sofa', T(rbox(cw - 0.04, 0.42, 0.16, 0.08), x, 0.44, -d / 2 + 0.27)]);
    }
    p.push(['navy', T(rbox(0.42, 0.4, 0.13, 0.05), -w / 2 + 0.42, 0.5, -d / 2 + 0.38, 0.25)], ['linen', T(rbox(0.38, 0.36, 0.12, 0.05), -w / 2 + 0.72, 0.5, -d / 2 + 0.37, -0.15)],
      ['navyD', T(rbox(0.44, 0.42, 0.13, 0.05), w / 2 - 0.42, 0.5, -d / 2 + 0.38, -0.25)], ['blanket', T(rbox(0.5, 0.04, 0.6, 0.03), w / 2 - 0.45, 0.48, 0.06, 0.1)]);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(['black', T(cyl(0.02, 0.015, 0.1, 8), a * (w / 2 - 0.08), 0, b * (d / 2 - 0.08))]);
    return { parts: p, foot: [w, d] };
  },
  armchair: () => ({ parts: [
    ['boucle', rbox(0.8, 0.22, 0.8, 0.1).translate(0, 0.14, 0)], ['boucle', T(rbox(0.72, 0.12, 0.6, 0.08), 0, 0.36, 0.06)],
    ['boucle', T(rbox(0.8, 0.48, 0.2, 0.09), 0, 0.3, -0.3)], ['boucle', T(rbox(0.16, 0.26, 0.8, 0.07), -0.32, 0.34, 0)], ['boucle', T(rbox(0.16, 0.26, 0.8, 0.07), 0.32, 0.34, 0)],
    ['linen', T(rbox(0.36, 0.3, 0.12, 0.05), 0, 0.5, -0.16, 0.15)], ...legs4('walnut', 0.8, 0.8, 0.14, 0.018, 0.08),
  ], foot: [0.8, 0.8] }),
  coffeeTable: ({ w = 1, d = 0.7 }) => ({ parts: [['walnut', T(rbox(w, 0.04, d, 0.12), 0, 0.36, 0)], ['walnut', T(rbox(w - 0.1, 0.02, d - 0.1, 0.1), 0, 0.12, 0)], ...legs4('walnut', w, d, 0.36, 0.02, 0.09),
    ['ceramic', T(cyl(0.11, 0.08, 0.1), 0.15, 0.4, 0.05)], ['oakL', T(box(0.26, 0.04, 0.2), -0.18, 0.4, -0.06, 0.2)]], foot: [w, d] }),
  rug: ({ w = 2.3, d = 1.6 }) => ({ parts: [['rug', T(rbox(w, 0.012, d, 0.05), 0, 0.002, 0)]], foot: null }),
  tvUnit: ({ w = 2, d = 0.35 }) => ({ parts: [
    ['walnut', T(rbox(w, 0.38, d, 0.02), 0, 0.12, 0)], ...[-1, 1].map((s) => ['black', T(box(0.04, 0.12, d - 0.06), s * (w / 2 - 0.15), 0, 0)]),
    ['black', T(box(0.006, 0.3, 0.004), -w / 6, 0.16, d / 2 + 0.001)], ['black', T(box(0.006, 0.3, 0.004), w / 6, 0.16, d / 2 + 0.001)],
    ['tv', T(box(1.44, 0.82, 0.035), 0, 1.0, -d / 2 + 0.04)], ['screen', T(box(1.4, 0.78, 0.004), 0, 1.02, -d / 2 + 0.06)],
    ['ceramic', T(cyl(0.07, 0.09, 0.22), w / 2 - 0.25, 0.5, 0)], ['oakL', T(box(0.3, 0.05, 0.22), -w / 2 + 0.3, 0.5, 0)],
  ], foot: [w, d] }),
  sideLamp: () => ({ parts: [['walnut', T(cyl(0.24, 0.24, 0.03, 28), 0, 0.52, 0)], ['walnut', T(cyl(0.025, 0.025, 0.52, 10), 0, 0, 0)], ['walnut', T(cyl(0.16, 0.16, 0.02, 24), 0, 0, 0)],
    ['chrome', T(cyl(0.012, 0.012, 0.3, 8), 0, 0.55, 0)], ['shade', T(cyl(0.12, 0.16, 0.22, 28), 0, 0.82, 0)]], foot: [0.48, 0.48] }),
  dining: ({ size = 0.82 }) => {
    const p = [['oakL', T(rbox(size, 0.035, size, 0.03), 0, 0.73, 0)], ...legs4('oak', size, size, 0.73, 0.022, 0.06), ['ceramic', T(cyl(0.13, 0.09, 0.12), 0, 0.765, 0)], ['leaf', T(new THREE.IcosahedronGeometry(0.09, 1), 0, 0.93, 0)]];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2; for (const [k, g] of chair()) p.push([k, T(g, 0, 0, 0, a + Math.PI).translate(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6)]);
    }
    return { parts: p, foot: [size + 0.5, size + 0.5] };
  },
  plant: () => ({ parts: [['pot', cyl(0.17, 0.13, 0.42, 24)], ['soil', T(cyl(0.16, 0.16, 0.02, 20), 0, 0.4, 0)],
    ...Array.from({ length: 7 }, (_, i) => ['leaf', T(new THREE.IcosahedronGeometry(0.2 + (i % 3) * 0.04, 1), Math.cos(i * 2.4) * 0.16, 0.7 + (i % 4) * 0.22, Math.sin(i * 2.4) * 0.16)]),
    ['oak', T(cyl(0.015, 0.02, 0.6, 6), 0, 0.42, 0)]], foot: [0.4, 0.4] }),
  curtain: ({ w = 0.5, h = 2.6 }) => {
    // folded sheer: a wavy strip hung from the ceiling, next to the glazing
    const n = 14, g = new THREE.PlaneGeometry(w, h, n, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * Math.PI * 5) * 0.035);
    g.computeVertexNormals(); g.translate(0, h / 2 + 0.12, 0);
    return { parts: [['sheer', g]], foot: null };
  },
  bed: ({ w = 1.6, l = 2.0 }) => ({ parts: [
    ['oak', rbox(w, 0.28, l, 0.03).translate(0, 0.06, 0)], ['linen', T(rbox(w - 0.08, 0.22, l - 0.1, 0.06), 0, 0.32, 0.02)],
    ['blanket', T(rbox(w - 0.02, 0.06, l * 0.56, 0.05), 0, 0.52, l * 0.2)], ['linen', T(rbox(w - 0.02, 0.05, 0.18, 0.04), 0, 0.55, l * 0.2 - l * 0.28 + 0.06)],
    ['linen', T(rbox(0.66, 0.15, 0.42, 0.08), -w / 4, 0.52, -l / 2 + 0.3)], ['linen', T(rbox(0.66, 0.15, 0.42, 0.08), w / 4, 0.52, -l / 2 + 0.3)],
    ['navy', T(rbox(0.5, 0.13, 0.3, 0.07), -w / 4 + 0.04, 0.6, -l / 2 + 0.48, 0.08)],
    ['sofa', T(rbox(w + 0.06, 1.0, 0.1, 0.04), 0, 0.06, -l / 2 - 0.02)], ...legs4('black', w, l, 0.06, 0.02, 0.1),
  ], foot: [w, l] }),
  nightstand: () => ({ parts: [['oak', T(rbox(0.44, 0.42, 0.36, 0.02), 0, 0.06, 0)], ...legs4('black', 0.44, 0.36, 0.06, 0.012, 0.04), ['black', T(box(0.4, 0.005, 0.004), 0, 0.27, 0.181)],
    ['chrome', T(cyl(0.06, 0.06, 0.02, 16), 0, 0.48, 0)], ['chrome', T(cyl(0.01, 0.01, 0.2, 8), 0, 0.5, 0)], ['shade', T(cyl(0.1, 0.12, 0.18, 24), 0, 0.66, 0)]], foot: [0.44, 0.36] }),
  desk: ({ w = 1.1, d = 0.6 }) => {
    const p = [['oakL', T(box(w, 0.03, d), 0, 0.73, 0)], ...[-1, 1].map((s) => ['black', T(box(0.03, 0.73, d - 0.06), s * (w / 2 - 0.04), 0, 0)]),
      ['screen', T(box(0.56, 0.33, 0.02), 0, 0.92, -d / 2 + 0.12)], ['black', T(box(0.05, 0.18, 0.05), 0, 0.76, -d / 2 + 0.12)], ['black', T(box(0.2, 0.01, 0.16), 0, 0.76, -d / 2 + 0.14)],
      ['black', T(box(0.4, 0.015, 0.13), 0, 0.76, 0.06)], ['shade', T(cyl(0.05, 0.07, 0.12, 16), w / 2 - 0.15, 0.76, -d / 2 + 0.1)]];
    // office chair, pushed in front
    p.push(['navy', T(rbox(0.48, 0.08, 0.46, 0.08), 0, 0.45, d / 2 + 0.2)], ['navy', T(rbox(0.46, 0.5, 0.07, 0.05), 0, 0.55, d / 2 + 0.44)], ['black', T(cyl(0.025, 0.025, 0.42, 10), 0, 0.03, d / 2 + 0.2)]);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.push(['black', T(box(0.03, 0.03, 0.28), Math.sin(a) * 0.14, 0.03, d / 2 + 0.2 + Math.cos(a) * 0.14, a)]); }
    return { parts: p, foot: [w, d + 0.5] };
  },
  wardrobe: ({ w = 1.4, d = 0.6, h = 2.4, open = false }) => {
    const p = [['tall', T(box(w, h, d), 0, 0, 0)], ['black', T(box(w + 0.01, 0.06, d + 0.01), 0, 0, 0)]];
    const n = Math.max(1, Math.round(w / 0.5));
    for (let i = 1; i < n; i++) p.push(['black', T(box(0.004, h - 0.1, 0.004), -w / 2 + (w * i) / n, 0.08, d / 2 + 0.002)]);
    if (!open) for (let i = 0; i < n; i++) p.push(['chrome', T(box(0.015, 0.3, 0.02), -w / 2 + (w * (i + (i % 2 ? 0.1 : 0.9))) / n, 1.0, d / 2 + 0.012)]);
    return { parts: p, foot: [w, d] };
  },
  vanity: ({ w = 0.6, d = 0.45 }) => ({ parts: [['oak', T(box(w, 0.42, d), 0, 0.42, 0)], ['ceramic', T(rbox(w * 0.85, 0.1, d * 0.8, 0.08), 0, 0.84, 0.02)],
    ['chrome', T(cyl(0.014, 0.014, 0.2, 10), 0, 0.88, -d / 2 + 0.06)], ['chrome', T(box(0.02, 0.02, 0.12), 0, 1.06, -d / 2 + 0.1)],
    ['mirror', T(box(0.8, 0.8, 0.02), 0, 1.15, -d / 2 - 0.01)], ['shade', T(box(0.6, 0.03, 0.04), 0, 1.98, -d / 2 + 0.02)]], foot: [w, d] }),
  washer: () => ({ parts: [['white', box(0.6, 0.85, 0.58)], ['frame', T(cyl(0.17, 0.17, 0.02, 32).rotateX(Math.PI / 2), 0, 0.44, 0.29)], ['black', T(cyl(0.13, 0.13, 0.022, 32).rotateX(Math.PI / 2), 0, 0.44, 0.292)], ['frame', T(box(0.5, 0.06, 0.01), 0, 0.74, 0.29)]], foot: [0.6, 0.58] }),
  bathtub: ({ w = 0.75, l = 1.7 }) => ({ parts: [['ceramic', rbox(w, 0.56, l, 0.06)], ['tile', T(rbox(w - 0.12, 0.02, l - 0.12, 0.1), 0, 0.42, 0)],
    ['chrome', T(cyl(0.014, 0.014, 1.5, 10), w / 2 - 0.1, 0.56, -l / 2 + 0.06)], ['chrome', T(cyl(0.11, 0.11, 0.015, 24), w / 2 - 0.25, 2.06, -l / 2 + 0.2)],
    ['glassD', T(box(0.008, 1.4, 0.8), -w / 2 + 0.04, 0.56, -l / 2 + 0.45)]], foot: [w, l] }),
  wc: () => ({ parts: [['ceramic', T(rbox(0.36, 0.38, 0.52, 0.16), 0, 0.02, 0.06)], ['ceramic', T(rbox(0.38, 0.04, 0.46, 0.17), 0, 0.4, 0.08)], ['white', T(box(0.58, 1.1, 0.2), 0, 0, -0.26)], ['chrome', T(box(0.22, 0.14, 0.01), 0, 0.98, -0.155)]], foot: [0.4, 0.75] }),
  wallMirror: ({ w = 0.6, h = 0.9, y = 0.8 }) => ({ parts: [['mirror', T(box(w, h, 0.015), 0, y, 0)], ['black', T(box(w + 0.03, h + 0.03, 0.01), 0, y - 0.015, -0.006)]], foot: null }),
  fridge: () => ({ parts: [['tallW', box(0.6, 2.05, 0.62)], ['black', T(box(0.6, 0.006, 0.004), 0, 1.2, 0.312)], ['chrome', T(box(0.02, 0.5, 0.03), -0.25, 1.3, 0.325)], ['chrome', T(box(0.02, 0.3, 0.03), -0.25, 0.8, 0.325)]], foot: [0.6, 0.62] }),
  kitchenRun: ({ w = 1.5, d = 0.62, sink = null, hob = null }) => {
    const p = [['black', T(box(w, 0.1, d - 0.06), 0, 0, -0.03)], ['front', T(box(w, 0.76, d - 0.02), 0, 0.1, 0)], ['counter', T(box(w + 0.02, 0.04, d), 0, 0.86, 0)],
      ['upper', T(box(w, 0.7, 0.36), 0, 1.5, -d / 2 + 0.18)], ['shade', T(box(w - 0.06, 0.012, 0.04), 0, 1.485, -d / 2 + 0.32)]];
    const n = Math.max(1, Math.round(w / 0.6));
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + (w * i) / n, cw = w / n;
      if (i) p.push(['black', T(box(0.004, 0.72, 0.004), x0, 0.12, d / 2)], ['black', T(box(0.004, 0.68, 0.004), x0, 1.51, -d / 2 + 0.362)]);
      p.push(['chrome', T(box(cw * 0.6, 0.012, 0.02), x0 + cw / 2, 0.8, d / 2 + 0.01)]);
    }
    if (sink !== null) p.push(['steel', T(box(0.55, 0.02, 0.42), sink * w, 0.9, 0.02)], ['steel', T(cyl(0.015, 0.015, 0.3, 10), sink * w, 0.9, -d / 2 + 0.08)], ['steel', T(box(0.02, 0.02, 0.2), sink * w, 1.18, -d / 2 + 0.17)]);
    if (hob !== null) p.push(['black', T(box(0.58, 0.01, 0.5), hob * w, 0.9, 0.02)], ['steel', T(box(0.6, 0.12, 0.42), hob * w, 1.38, -d / 2 + 0.21)]);
    p.push(['oakL', T(box(0.4, 0.03, 0.28), (sink !== null ? -0.3 : 0.3) * w, 0.9, 0.05, 0.2)], ['ceramic', T(cyl(0.06, 0.05, 0.16, 16), (sink !== null ? 0.3 : -0.3) * w, 0.9, -0.12)]);
    return { parts: p, foot: [w, d] };
  },
  terraceSet: () => {
    const p = [['teak', T(rbox(0.8, 0.035, 0.8, 0.02), 0, 0.72, 0)], ['frame', T(cyl(0.03, 0.03, 0.72, 10), 0, 0, 0)], ['frame', T(cyl(0.22, 0.22, 0.02, 20), 0, 0, 0)]];
    for (let i = 0; i < 2; i++) { const a = i * Math.PI; for (const [k, g] of chair('cushion', 'teak')) p.push([k, T(g, 0, 0, 0, a + Math.PI).translate(Math.sin(a) * 0.58, 0, Math.cos(a) * 0.58)]); }
    p.push(['pot', T(cyl(0.14, 0.11, 0.3), 0.55, 0, -0.5)], ['leaf', T(new THREE.IcosahedronGeometry(0.22, 1), 0.55, 0.5, -0.5)]);
    return { parts: p, foot: [1.2, 1.7] };
  },
  planter: ({ w = 3, d = 0.3, h = 0.45 }) => {
    // long low planter with a clipped hedge, as drawn along the terrace edges
    const p = [['pot', box(w, h, d)], ['soil', T(box(w - 0.04, 0.02, d - 0.04), 0, h - 0.02, 0)]];
    const n = Math.max(2, Math.round(w / 0.32));
    for (let i = 0; i < n; i++) p.push(['leaf', T(new THREE.IcosahedronGeometry(0.2 + (i % 3) * 0.02, 1), -w / 2 + (w * (i + 0.5)) / n, h + 0.12, 0)]);
    return { parts: p, foot: [w, d] };
  },
  diningLong: ({ w = 1.4, d = 0.85 }) => {
    const p = [['oakL', T(rbox(w, 0.035, d, 0.03), 0, 0.73, 0)], ...legs4('oak', w, d, 0.73, 0.022, 0.06), ['ceramic', T(cyl(0.12, 0.08, 0.12), 0, 0.765, 0)]];
    const seats = [[-w / 4, -1], [w / 4, -1], [-w / 4, 1], [w / 4, 1]];
    for (const [x, s] of seats) for (const [k, g] of chair()) p.push([k, T(g, 0, 0, 0, s > 0 ? Math.PI : 0).translate(x, 0, s * (d / 2 + 0.2))]);
    return { parts: p, foot: [w, d + 0.6] };
  },
  bench: ({ w = 0.9, d = 0.4 }) => ({ parts: [['teak', T(box(w, 0.04, d), 0, 0.4, 0)], ...legs4('frame', w, d, 0.4, 0.015, 0.04), ['cushion', T(rbox(w - 0.04, 0.07, d - 0.03, 0.04), 0, 0.44, 0)]], foot: [w, d] }),
};

/* ---------- the builder ---------- */
export async function loadTour(type, base = '') {
  const r = await fetch(`${base}data/tours/${type}.json?v=t2`); if (!r.ok) throw new Error(`tour ${type}: ${r.status}`);
  return r.json();
}

export function buildApartment(D, { lang = 'sr', HQ = true } = {}) {
  const H = D.ceiling || 2.7, CUT = D.cut || 1.25;
  const root = new THREE.Group(); root.name = 'apt-' + D.id;
  const parts = new Map(); // material key → [geometries], merged at the end
  const add = (key, g) => { if (!parts.has(key)) parts.set(key, []); parts.get(key).push(g); };

  /* materials */
  const X = textures(HQ);
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.75 }, o));
  const MAT = {
    wall: std({ map: X.plaster, roughness: 0.92 }), skirt: std({ color: 0xf2efe9, roughness: 0.5 }), wallTop: std({ color: 0x2c2f35, roughness: 0.9 }),
    ceil: std({ color: 0xf8f6f2, roughness: 0.95 }), slab: std({ color: 0x8c8a86, roughness: 0.95 }),
    parquet: std({ map: X.parquet, roughness: 0.5 }), tile: std({ map: X.tile, roughness: 0.35 }), ktile: std({ map: X.ktile, roughness: 0.4 }), terrace: std({ map: X.terrace, roughness: 0.85 }),
    wtile: std({ map: X.wtile, roughness: 0.25 }), splash: std({ map: X.splash, roughness: 0.2 }),
    frame: std({ color: 0x34373c, roughness: 0.45, metalness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xeef3f5, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 1.2, depthWrite: false }),
    glassD: new THREE.MeshPhysicalMaterial({ color: 0xdfe8ec, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
    door: std({ color: 0xf3f0ea, roughness: 0.45 }), handle: std({ color: 0x2a2b2e, roughness: 0.35, metalness: 0.6 }),
    walnut: std({ color: 0x7d5c44, roughness: 0.5 }), oak: std({ color: 0xc6a47c, roughness: 0.55 }), oakL: std({ color: 0xdcc6a6, roughness: 0.55 }),
    sofa: std({ map: X.sofa, roughness: 0.97 }), boucle: std({ map: X.boucle, roughness: 0.98 }), navy: std({ color: 0x2f4f7a, roughness: 0.9 }), navyD: std({ color: 0x23334f, roughness: 0.9 }),
    linen: std({ color: 0xf3f1ec, roughness: 0.95 }), blanket: std({ color: 0x9fb1c6, roughness: 0.95 }),
    white: std({ color: 0xf4f4f2, roughness: 0.3 }), ceramic: std({ color: 0xfbfbfa, roughness: 0.12 }), chrome: std({ color: 0xcfd2d4, roughness: 0.15, metalness: 1 }),
    black: std({ color: 0x1d1e21, roughness: 0.35 }), screen: std({ color: 0x0b0d10, roughness: 0.08, metalness: 0.3 }), tv: std({ color: 0x15171a, roughness: 0.3, metalness: 0.3 }),
    counter: std({ color: 0x5d5a55, roughness: 0.3 }), front: std({ color: 0xc8ad8a, roughness: 0.5 }), upper: std({ color: 0xe4ded4, roughness: 0.4 }), steel: std({ color: 0xb9bcbf, roughness: 0.28, metalness: 0.85 }),
    teak: std({ color: 0xa8774c, roughness: 0.7 }), cushion: std({ color: 0xe3e6e2, roughness: 0.95 }), soil: std({ color: 0x3a2e24, roughness: 1 }),
    shade: std({ color: 0xf3ead9, roughness: 0.9, emissive: 0xffc98a, emissiveIntensity: 0 }),
    tall: std({ color: 0xd9cfc1, roughness: 0.45 }), tallW: std({ color: 0xf2f2f0, roughness: 0.3 }),
    mirror: std({ color: 0xdfe6ea, roughness: 0.02, metalness: 1 }), leaf: std({ color: 0x4d7445, roughness: 0.8, flatShading: true }), pot: std({ color: 0xd2cbc0, roughness: 0.85 }), rug: std({ color: 0xd4ccbe, roughness: 1 }),
    sheer: std({ color: 0xf6f3ee, roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    plafond: std({ color: 0xfafafa, roughness: 0.6, emissive: 0xffd9a8, emissiveIntensity: 0 }),
  };
  for (const k of ['parquet', 'tile', 'ktile', 'terrace', 'wtile', 'splash', 'wall', 'sofa', 'boucle']) MAT[k].userData.uvM = MAT[k].map.userData.m;

  // box UVs in metres (so tiled maps keep their scale on any wall or cushion)
  const metricUV = (g, s) => {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; if (!uv || !n) return g;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const [u, v] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
      uv.setXY(i, u / s, v / s);
    }
    return g;
  };

  /* walls: plaster sides, dark caps so the cut-away reads like the plan's wall poché */
  const wallMats = [MAT.wall, MAT.wall, MAT.wallTop, MAT.wall, MAT.wall, MAT.wall];
  const walls = new THREE.Group(), wallsLow = new THREE.Group(); root.add(walls, wallsLow); wallsLow.visible = false;
  const wallBox = (x0, z0, x1, z1, y0 = 0, y1 = H) => {
    const mk = (ya, yb) => { const g = new THREE.BoxGeometry(x1 - x0, yb - ya, z1 - z0); g.translate((x0 + x1) / 2, (ya + yb) / 2, (z0 + z1) / 2); metricUV(g, 2); const me = new THREE.Mesh(g, wallMats); me.castShadow = me.receiveShadow = true; return me; };
    walls.add(mk(y0, y1));
    if (y0 === 0) add('skirt', box(x1 - x0 + 0.024, 0.07, z1 - z0 + 0.024).translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
    if (y0 < CUT) wallsLow.add(mk(y0, Math.min(y1, CUT)));
  };
  for (const [x0, z0, x1, z1] of D.walls) wallBox(x0, z0, x1, z1);

  /* openings: lintels, sills, frames, glass, doors */
  const glassMeshes = [], blocks = [];
  for (const o of D.openings) {
    const [x0, z0, x1, z1] = o.b, horiz = x1 - x0 > z1 - z0;
    const len = horiz ? x1 - x0 : z1 - z0, th = horiz ? z1 - z0 : x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const head = o.head ?? 2.5, sill = o.sill ?? 0, ry = horiz ? 0 : Math.PI / 2;
    if (o.k !== 'rail' && head < H) wallBox(x0, z0, x1, z1, head, H);
    if (sill > 0) { wallBox(x0, z0, x1, z1, 0, sill); add('skirt', T(box(len + 0.04, 0.025, th + 0.06), cx, sill, cz, ry)); }
    // a: distance along the opening from its start, t: across
    const along = (key, g, a, y, t = 0) => add(key, T(g, horiz ? x0 + a : cx + t, y, horiz ? cz + t : z0 + a, ry));
    if (o.k === 'glass') {
      const ft = 0.06, fd = Math.min(th, 0.12);
      add('frame', T(box(len, ft, fd), cx, sill, cz, ry)); add('frame', T(box(len, ft, fd), cx, head - ft, cz, ry));
      along('frame', box(ft, head - sill, fd), ft / 2, sill); along('frame', box(ft, head - sill, fd), len - ft / 2, sill);
      const panes = Math.max(1, Math.round(len / 1.15));
      for (let i = 1; i < panes; i++) along('frame', box(0.05, head - sill, fd), (len * i) / panes, sill);
      if (o.transom) add('frame', T(box(len, 0.05, fd), cx, o.transom, cz, ry));
      if (o.door) along('handle', box(0.02, 0.28, 0.06), len / panes - 0.1, 1.0);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(len, head - sill), MAT.glass);
      gl.position.set(cx, (head + sill) / 2, cz); gl.rotation.y = ry; gl.renderOrder = 3; root.add(gl); glassMeshes.push(gl);
      if (!o.door) blocks.push(o.b);
    } else if (o.k === 'rail') {
      add('frame', T(box(len, 0.05, 0.06), cx, 1.02, cz, ry));
      for (let a = 0.05; a < len; a += Math.max(0.9, len / Math.ceil(len / 1.2))) along('frame', box(0.04, 1.02, 0.04), a, 0);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.95), MAT.glass); gl.position.set(cx, 0.52, cz); gl.rotation.y = ry; root.add(gl); glassMeshes.push(gl);
      blocks.push(o.b);
    } else if (o.k === 'door') {
      const ct = 0.05, ca = 0.07; // jamb + flat architrave on both faces
      along('door', box(ct, head, th + 0.02), ct / 2, 0); along('door', box(ct, head, th + 0.02), len - ct / 2, 0);
      add('door', T(box(len, ct, th + 0.02), cx, head - ct, cz, ry));
      for (const s of [-1, 1]) {
        along('skirt', box(ca, head + ca, 0.015), -ca / 2 + 0.01, 0, s * (th / 2 + 0.008)); along('skirt', box(ca, head + ca, 0.015), len + ca / 2 - 0.01, 0, s * (th / 2 + 0.008));
        add('skirt', T(box(len + 2 * ca, ca, 0.015), cx + (horiz ? 0 : s * (th / 2 + 0.008)), head, cz + (horiz ? s * (th / 2 + 0.008) : 0), ry));
      }
      const [hx, hz] = o.hinge, [tx, tz] = o.tip, ll = Math.min(Math.hypot(tx - hx, tz - hz), len - 0.06);
      const leaf = new THREE.Group(); leaf.position.set(hx, 0, hz); leaf.rotation.y = -Math.atan2(tz - hz, tx - hx);
      const lg = new THREE.Mesh(box(ll, head - 0.03, 0.04), o.front ? MAT.walnut : MAT.door); lg.position.x = ll / 2; lg.castShadow = lg.receiveShadow = true; leaf.add(lg);
      for (const s of [-1, 1]) { const hd = new THREE.Mesh(box(0.14, 0.02, 0.02), MAT.handle); hd.position.set(ll - 0.08, 1.02, s * 0.035); leaf.add(hd); }
      root.add(leaf);
      if (o.front) blocks.push(o.b);
    } else if (o.k === 'slide') {
      const [l0, l1] = o.leaf, w = l1 - l0;
      const leaf = new THREE.Mesh(box(w, head - 0.02, 0.035), MAT.door); leaf.castShadow = true;
      leaf.position.set(horiz ? (l0 + l1) / 2 : cx + th / 2 + 0.03, 0, horiz ? cz + th / 2 + 0.03 : (l0 + l1) / 2); leaf.rotation.y = ry; root.add(leaf);
      add('frame', T(box(len, 0.04, 0.05), cx, head + 0.01, horiz ? cz + th / 2 + 0.03 : cz, ry));
    }
  }

  /* floors, slab, ceiling */
  const floorMeshes = [];
  const plane = (x0, z0, x1, z1, y, mat) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const uv = g.attributes.uv, p = g.attributes.position, s = mat.userData.uvM || 1;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / s, -p.getZ(i) / s);
    const me = new THREE.Mesh(g, mat); me.receiveShadow = true; root.add(me); return me;
  };
  D.floors.forEach(({ mat, r: [a, b, c, d] }, i) => floorMeshes.push(plane(a, b, c, d, (mat === 'parquet' ? 0.004 : 0.006) + i * 0.0002 - (mat === 'terrace' ? 0.04 : 0), MAT[mat])));
  const slab = new THREE.Group(), ceiling = new THREE.Group(); root.add(slab, ceiling);
  for (const [x0, z0, x1, z1] of D.floors.map((f) => f.r).concat(D.walls)) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.25, z1 - z0), MAT.slab); s.position.set((x0 + x1) / 2, -0.125, (z0 + z1) / 2); s.receiveShadow = true; slab.add(s);
  }
  for (const { mat, r: [x0, z0, x1, z1] } of D.floors) {
    if (mat === 'terrace') continue;
    const c = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.2, z1 - z0), MAT.ceil); c.position.set((x0 + x1) / 2, H + 0.1, (z0 + z1) / 2); c.castShadow = c.receiveShadow = true; ceiling.add(c);
  }

  /* wall linings: bathroom tiles, kitchen splashback */
  for (const L of D.linings || []) {
    const [a0, a1] = L.a, [y0, y1] = L.y, len = a1 - a0, g = new THREE.PlaneGeometry(len, y1 - y0);
    if (L.ax === 'z') g.rotateY(L.face > 0 ? Math.PI / 2 : -Math.PI / 2); else if (L.face < 0) g.rotateY(Math.PI);
    const uv = g.attributes.uv, s = MAT[L.mat].userData.uvM;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * len) / s, (y0 + uv.getY(i) * (y1 - y0)) / s);
    const me = new THREE.Mesh(g, MAT[L.mat]); me.receiveShadow = true;
    me.position.set(L.ax === 'x' ? (a0 + a1) / 2 : L.at + L.face * 0.006, (y0 + y1) / 2, L.ax === 'x' ? L.at + L.face * 0.006 : (a0 + a1) / 2); root.add(me);
  }

  /* furniture from the library */
  const foots = [];
  for (const f of D.furniture || []) {
    const make = LIB[f.t]; if (!make) { console.warn('apt: no furniture', f.t); continue; }
    const { parts: ps, foot } = make(f), a = THREE.MathUtils.degToRad(f.yaw || 0), [ax, az] = f.at;
    for (const [k, g] of ps) { g.rotateY(a); g.translate(ax, 0, az); add(k, g); }
    if (foot) {
      // footprint turned with the item → axis-aligned box for the walk grid
      const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hw = (foot[0] * c + foot[1] * s) / 2, hd = (foot[0] * s + foot[1] * c) / 2;
      foots.push([ax - hw, az - hd, ax + hw, az + hd]);
    }
  }

  for (const [key, gs] of parts) {
    const geo = mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => {
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (MAT[key] && MAT[key].userData.uvM) metricUV(g, MAT[key].userData.uvM);
      return g;
    }));
    const mt = MAT[key] || MAT.white, me = new THREE.Mesh(geo, mt); me.castShadow = !mt.transparent; me.receiveShadow = true; me.name = 'f-' + key;
    if (mt.transparent) me.renderOrder = 2; root.add(me);
  }

  /* lamps: warm point lights; ceiling ones get a visible plafond */
  const lamps = [];
  for (const L of D.lamps || []) {
    const P = new THREE.PointLight(0xffc690, 0, L.d, 1.8); P.position.set(L.at[0], L.kind === 'ceiling' ? L.y - 0.25 : L.y, L.at[1]); P.userData.max = L.i; root.add(P); lamps.push(P);
    if (L.kind === 'ceiling') { const pl = new THREE.Mesh(cyl(0.2, 0.22, 0.05, 32), MAT.plafond); pl.position.set(L.at[0], H - 0.05, L.at[1]); ceiling.add(pl); }
    if (L.kind === 'pendant') {
      const sh = new THREE.Mesh(cyl(0.24, 0.06, 0.22, 32), MAT.shade); sh.position.set(L.at[0], L.y, L.at[1]); root.add(sh);
      const cord = new THREE.Mesh(cyl(0.004, 0.004, H - L.y - 0.2, 6), MAT.black); cord.position.set(L.at[0], L.y + 0.2, L.at[1]); root.add(cord);
    }
  }

  /* walkable grid (0.1 m): floor rects minus walls, fixed glazing, furniture — grown by the body radius */
  const [bx0, bz0, bx1, bz1] = D.bounds, G = 0.1, OX = bx0 - 1, OZ = bz0 - 1;
  const GW = Math.ceil((bx1 - bx0 + 2) / G), GH = Math.ceil((bz1 - bz0 + 2) / G), free = new Uint8Array(GW * GH);
  const mark = (x0, z0, x1, z1, v) => {
    for (let j = Math.max(0, Math.floor((z0 - OZ) / G)); j < Math.min(GH, Math.ceil((z1 - OZ) / G)); j++)
      for (let i = Math.max(0, Math.floor((x0 - OX) / G)); i < Math.min(GW, Math.ceil((x1 - OX) / G)); i++) free[j * GW + i] = v;
  };
  D.floors.forEach(({ r: [a, b, c, d] }) => mark(a, b, c, d, 1));
  const R = 0.17, block = ([x0, z0, x1, z1]) => mark(x0 - R, z0 - R, x1 + R, z1 + R, 0);
  D.walls.forEach(block); blocks.forEach(block); foots.forEach(block);
  const cell = (x, z) => [Math.floor((x - OX) / G), Math.floor((z - OZ) / G)];
  const ctr = (k) => [OX + (k % GW + 0.5) * G, OZ + (((k / GW) | 0) + 0.5) * G];
  const walk = {
    nearest(x, z) {
      let best = null, bd = 1e9;
      for (let k = 0; k < free.length; k++) if (free[k]) { const [cx, cz] = ctr(k), d = (cx - x) ** 2 + (cz - z) ** 2; if (d < bd) { bd = d; best = [cx, cz]; } }
      return best || [x, z];
    },
    ok(x, z) { const [i, j] = cell(x, z); return i >= 0 && j >= 0 && i < GW && j < GH && free[j * GW + i] === 1; },
    path(ax, az, bx, bz) {
      // BFS on the grid, then drop the waypoints a straight line can skip
      const [si, sj] = cell(ax, az), [ti, tj] = cell(bx, bz); const s = sj * GW + si; let t = tj * GW + ti;
      if (!free[t]) { const [nx, nz] = this.nearest(bx, bz); const [ni, nj] = cell(nx, nz); t = nj * GW + ni; }
      const prev = new Int32Array(free.length).fill(-1); prev[s] = s; const q = [s]; let h = 0;
      while (h < q.length) {
        const c = q[h++]; if (c === t) break; const ci = c % GW, cj = (c / GW) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue; const n = nj * GW + ni;
          if (!free[n] || prev[n] >= 0) continue; if (di && dj && (!free[cj * GW + ni] || !free[nj * GW + ci])) continue; prev[n] = c; q.push(n);
        }
      }
      if (prev[t] < 0) return null;
      const cells = []; for (let c = t; c !== s; c = prev[c]) cells.push(c); cells.reverse();
      const pts = cells.map(ctr);
      const clear = (p, q2) => { const n = Math.ceil(Math.hypot(q2[0] - p[0], q2[1] - p[1]) / (G / 2)); for (let i = 0; i <= n; i++) if (!this.ok(p[0] + (q2[0] - p[0]) * i / n, p[1] + (q2[1] - p[1]) * i / n)) return false; return true; };
      const out = []; let cur = [ax, az];
      for (let i = 0; i < pts.length; i++) if (i === pts.length - 1 || !clear(cur, pts[i + 1])) { out.push(pts[i]); cur = pts[i]; }
      if (this.ok(bx, bz) && out.length) out[out.length - 1] = [bx, bz];
      return out;
    },
  };

  /* rooms */
  const rooms = D.rooms.map((r) => ({ ...r, name: lang === 'ru' ? r.ru : r.sr, rect: r.r }));
  const inR = ([a, b, c, d], x, z) => x >= a && x <= c && z >= b && z <= d;
  const roomAt = (x, z) => rooms.find((r) => inR(r.rect, x, z)) || rooms.find((r) => (r.also || []).some((q) => inR(q, x, z))) || null;

  // cut-away: low walls; thin parts above the cut (frames, glass, doors, tall units) are clipped by a plane set from outside
  const cutMats = [MAT.frame, MAT.glass, MAT.glassD, MAT.door, MAT.walnut, MAT.handle, MAT.tall, MAT.tallW, MAT.tv, MAT.screen, MAT.mirror, MAT.upper, MAT.chrome, MAT.steel, MAT.wtile, MAT.splash, MAT.sheer, MAT.skirt, MAT.shade, MAT.black];
  // the cut plane is attached once and moved out of the way when off (no shader recompiles on each switch)
  let cutPlane = null, cutC = 0;
  const setCut = (on, plane) => {
    walls.visible = !on; wallsLow.visible = on; ceiling.visible = !on;
    if (plane && plane !== cutPlane) { cutPlane = plane; cutC = plane.constant; cutMats.forEach((mt) => { mt.clippingPlanes = [plane]; mt.needsUpdate = true; }); }
    if (cutPlane) cutPlane.constant = on ? cutC : 1e7;
  };
  const [cx0, cz0] = D.anchor.local;
  return {
    root, ceiling, floorMeshes, setCut, CUT, H, glassMeshes, lamps, MAT, walk, rooms, roomAt,
    corner: new THREE.Vector3(cx0, 0, cz0),
    bounds: { x0: bx0, z0: bz0, x1: bx1, z1: bz1 },
    setNight(k) {
      lamps.forEach((L) => { L.intensity = L.userData.max * k; });
      MAT.shade.emissiveIntensity = 1.8 * k; MAT.plafond.emissiveIntensity = 2.4 * k;
    },
    dispose() { root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); Object.values(MAT).forEach((m) => m.dispose()); },
  };
}
