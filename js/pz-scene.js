/* Prizemlje — the quarter model (model/kv-*.glb, same files and look as block 01) cut open at the ground floor.
   The section is not one plane: the ground floors sit at different levels (L7 at +1.94, L2 down to −1.88), so a
   height map in the plan frame gives every spot its own floor level and the cut runs 1.75 m above it. Inside the large
   open spaces (megamarket, sport centre, kindergartens) the old PGD partitions are masked out and replaced by the
   proposal from pz-kit.js. Picking a lamella flies the camera in at ~30°, picking a unit flies to its shopfront. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createLook } from './kvart-look.js?v=lk16';
import { furnishUnit, furnishRegion, buildPlacements, makeMaterials, CORES, LAYOUT } from './pz-kit.js?v=5';

// plan frame (metres, y down, from the PGD ground plan) → model frame (x east, z south): fitted on the lamella footprints
const FIT = { s: 0.98531, R: [[-0.86684, 0.49858], [-0.49858, -0.86684]], t: [66.5616, 89.7473] };
const P2W = ([x, y]) => [FIT.s * (FIT.R[0][0] * x + FIT.R[0][1] * y) + FIT.t[0], FIT.s * (FIT.R[1][0] * x + FIT.R[1][1] * y) + FIT.t[1]];
const D2W = (dx, dy) => [FIT.R[0][0] * dx + FIT.R[0][1] * dy, FIT.R[1][0] * dx + FIT.R[1][1] * dy];
const CUT_H = 1.75, WALL_H = 3.4;
// measured floor levels of the model (top of the ground-floor slab), per lamella and per unit
const LAM_LV = { 1: 1.08, 2: -1.44, 3: -0.56, 4: -0.24, 5: -0.24, 6: -0.95, 7: 1.94, 8: 1.08, a: -0.56 };
const LAM_MIN = { ...LAM_LV, 2: -1.88, 3: -1.02, 6: -1.28 };
const MARKET_X = 56; // plan x where the market floor steps down to the L3 level
const unitLv = (code) => {
  const m = code.match(/^(?:TP|PP)(\d+)\.(\d+)/); if (!m) return 0.35; const [, l, n] = m;
  if (l === '2') return code === 'PP2.4' ? -1.83 : +n >= 4 ? -1.88 : -1.44;
  if (l === '6') return +n <= 4 ? -0.95 : -1.28;
  return LAM_LV[l];
};
const REGION = { market: { lam: '3', zone: 'market', front: 'S', lv: (x) => (x < MARKET_X ? -0.56 : -1.02) }, sport: { lam: 'a', zone: 'sport', front: 'N', lv: () => -0.56 }, dp1: { lam: '8', zone: 'kids', front: 'E', lv: () => 1.08 }, dp2: { lam: '8', zone: 'kids', front: 'E', lv: () => 1.08 } };
// shopfront side where the room analysis (data/pz-rooms.json) could not tell
const FRONT_FIX = { 'TP4.7': 'S', 'TP4.5': 'W', 'TP2.3': 'S', 'TP1.2': 'S', 'TP1.3': 'S', 'PP1.1': 'N', 'TP1.7': 'N', 'TP5.1': 'W', 'PP5.1': 'N', 'PP6.2': 'N', 'PP7.16': 'N', 'PP7.6': 'N', 'PP7.8': 'N', 'PP7.10': 'N', 'PP7.14': 'N' };
const FRONT_V = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

const rand01 = (s) => { const x = Math.sin(s) * 43758.5453; return x - Math.floor(x); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeFly = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2); // quartic in-out: a soft lift-off and a long settle
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const centroid = (pts) => { let a = 0, x = 0, y = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; a += f; x += (pts[j][0] + pts[i][0]) * f; y += (pts[j][1] + pts[i][1]) * f; } return a ? [x / (3 * a), y / (3 * a)] : pts[0]; };
const signedArea = (pts) => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return a / 2; };
const area = (pts) => Math.abs(signedArea(pts));
const bbox = (polys) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
// half-plane clip (Sutherland–Hodgman) at plan x = c, keeping x < c (left) or x ≥ c
const clipX = (pts, c, left) => { const o = []; const inn = (p) => (left ? p[0] < c : p[0] >= c); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if (inn(a)) o.push(a); if (inn(a) !== inn(b)) { const t = (c - a[0]) / (b[0] - a[0]); o.push([c, a[1] + (b[1] - a[1]) * t]); } } return o; };

/* ---------- the section: a height map + shader patch shared by every clipped material ---------- */
const HF = { ox: -8, oy: -8, w: 222, h: 106, k: 4 }; // plan metres, 25 cm texels
const pzU = {
  pzTex: { value: null }, pzOff: { value: 60 },
  pzM: { value: new THREE.Vector4(FIT.R[0][0] / FIT.s, FIT.R[1][0] / FIT.s, FIT.R[0][1] / FIT.s, FIT.R[1][1] / FIT.s) },
  pzT: { value: new THREE.Vector2(FIT.t[0], FIT.t[1]) },
  pzOrg: { value: new THREE.Vector4(HF.ox, HF.oy, 1 / HF.w, 1 / HF.h) },
  pzScan: { value: new THREE.Vector4(0, 0, -100, 0) }, // a light ring sweeping over the floor: centre xz, radius, strength
};
const FRAG_HEAD = 'varying vec3 vPzW;\nuniform sampler2D pzTex;\nuniform float pzOff;\nuniform vec4 pzM;\nuniform vec2 pzT;\nuniform vec4 pzOrg;\nuniform vec4 pzScan;\n';
const FRAG_SCAN = `#include <dithering_fragment>
if (pzScan.w > 0.001 && vPzW.y < 6.0) { float pzr = length(vPzW.xz - pzScan.xy); float pzd = pzr - pzScan.z;
  float pzg = exp(-pzd * pzd * 0.35) + 0.22 * smoothstep(0.0, -10.0, pzd) * step(pzr, pzScan.z);
  gl_FragColor.rgb += vec3(1.0, 0.8, 0.52) * pzg * pzScan.w * 0.5; }
`;
// furniture assembly: each item rises out of its floor with a small overshoot, staggered by aGrow.x (seconds)
function growify(m, rise) {
  if (m.userData.growK) return m; m.userData.growK = 1;
  const prev = m.onBeforeCompile, key0 = m.customProgramCacheKey();
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r); sh.uniforms.pzRise = rise;
    sh.vertexShader = 'attribute vec2 aGrow;\nuniform float pzRise;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ float gs = clamp((pzRise - aGrow.x) / 0.42, 0.0, 1.0); float ge = 1.0 - pow(1.0 - gs, 3.0) + sin(gs * 3.14159) * 0.14 * (1.0 - gs);
  float gb = aGrow.y - 0.06; transformed.y = gb + (transformed.y - gb) * ge; }`);
  };
  m.customProgramCacheKey = () => key0 + '|g';
  m.needsUpdate = true; return m;
}
const FRAG_CUT = `{
  vec2 pzd = vPzW.xz - pzT; vec2 pzp = vec2(dot(pzM.xy, pzd), dot(pzM.zw, pzd));
  vec2 pzuv = (pzp - pzOrg.xy) * pzOrg.zw; float pzl = 0.35; float pzs = 0.0;
  if (pzuv.x > 0.0 && pzuv.x < 1.0 && pzuv.y > 0.0 && pzuv.y < 1.0) { vec4 pzh = texture2D(pzTex, pzuv); pzl = pzh.r * 6.0 - 3.0; pzs = pzh.g; }
  if (vPzW.y > pzl + pzOff) discard;
#ifdef PZ_SUP
  if (pzs > 0.5 && pzOff < 3.2 && vPzW.y > pzl + 0.12) discard;
#endif
}
`;
function pzify(m, sup = false) {
  if (!m || m.userData.pzK !== undefined) return m;
  const prev = m.onBeforeCompile, key0 = m.customProgramCacheKey();
  m.userData.pzK = sup;
  m.onBeforeCompile = function (sh, r) {
    prev.call(this, sh, r);
    Object.assign(sh.uniforms, pzU);
    sh.vertexShader = 'varying vec3 vPzW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 pzw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\npzw = instanceMatrix * pzw;\n#endif\nvPzW = (modelMatrix * pzw).xyz; }');
    sh.fragmentShader = (sup ? '#define PZ_SUP\n' : '') + FRAG_HEAD + sh.fragmentShader.replace('void main() {', 'void main() {\n' + FRAG_CUT).replace('#include <dithering_fragment>', FRAG_SCAN);
  };
  m.customProgramCacheKey = () => key0 + '|pz' + (sup ? 1 : 0);
  m.needsUpdate = true; return m;
}

export async function createScene(canvas, data, { zones, lams, units, order, onProgress, onLabels }) {
  const base = new URL('../model/', import.meta.url).href;
  const roomsP = fetch(new URL('../data/pz-rooms.json?v=1', import.meta.url)).then((r) => r.json()).catch(() => ({}));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 4000);
  const BG = new THREE.Color('#efe9df'); scene.background = BG.clone();
  const fog = new THREE.Fog(BG.clone(), 520, 1500); scene.fog = fog;
  const look = createLook({ renderer, scene, camera, COARSE: false, texUrl: (f) => base + 'tex/' + f });
  look.aoOn = false;

  /* ---------- the quarter: model, surroundings, ground ---------- */
  const kv = await fetch(base + 'kvart.json').then((r) => r.json());
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const model = new THREE.Group();
  const files = ['kv-a.glb', 'kv-b.glb']; let done = 0;
  await Promise.all(files.map(async (f) => { const g = await loader.loadAsync(base + f + '?v=fbx3'); model.add(g.scene); onProgress && onProgress(++done / files.length); }));
  look.applyModel(model, { court: [kv.court.p, kv.band.hole] });
  scene.add(model);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4000, 64), new THREE.MeshStandardMaterial({ color: 0xebe5d8, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -4.5; ground.receiveShadow = true; scene.add(ground);
  const tl = new THREE.TextureLoader();
  const satMats = [];
  // the aerial photo is only a hint of the city: desaturated, washed toward the paper colour, fading out with distance
  const washSat = (m) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(.299, .587, .114)); diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, .32); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .84, .8), .42); }'); }; return m; };
  for (const [f, size, y] of [['sat_far_s.webp?v=2', 8000, -4.35], ['sat_near_s.webp?v=2', 1200, -4.05]]) {
    tl.loadAsync(base + f).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = washSat(new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); satMats.push(m); m.color.setScalar(1); const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true; scene.add(g); ground.visible = false; }).catch(() => {});
  }
  fetch(base + 'context.json').then((r) => r.json()).then((list) => {
    const geos = [];
    for (const [h, f] of list) { const sh = new THREE.Shape(); for (let i = 0; i < f.length; i += 2) (i ? sh.lineTo : sh.moveTo).call(sh, f[i], -f[i + 1]); const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); g.deleteAttribute('uv'); geos.push(g.index ? g.toNonIndexed() : g); }
    const merged = mergeGeometries(geos, false); merged.rotateX(-Math.PI / 2); merged.translate(0, -3.2, 0);
    const cm = new THREE.Mesh(merged, look.ctxMat); cm.castShadow = cm.receiveShadow = true; scene.add(cm);
  }).catch(() => {});
  let life = null;
  import('./kvart-life.js?v=lf2').then(({ buildLife }) => buildLife({ scene, model, look, data: kv, COARSE: false, url: base + 'life.json?v=1' })).then((Lf) => { life = Lf; Lf.setNight(night); shopGlow(); }).catch((e) => console.warn('[prizemlje] life', e));

  const W = data.lam, keys = order.map(String);
  const planPoly = {}; for (const k of keys) planPoly[k] = k === 'a' ? data.annex : W[k];
  const lamPoly = {}; for (const k of keys) lamPoly[k] = planPoly[k].map(P2W);
  const courtC = kv.court.c;
  const contoursOf = (path) => path.split('M').filter((s) => s.trim()).map((s) => s.replace(/Z/g, '').split('L').map((q) => q.trim().split(/\s+/).map(Number)).filter((q) => q.length === 2 && !isNaN(q[0])));
  const lamOfCode = (code) => (code.match(/^(?:TP|PP)(\d+)\./) || [])[1];
  const unitList = data.units.map((u) => ({ ...u, code: u.code.replace('ТП', 'TP').replace('ПП', 'PP') })).filter((u) => L0(lamOfCode(u.code)));
  function L0(k) { return k && keys.includes(k); }

  /* ---------- height map: floor level (R) + "open space" mask (G) ---------- */
  {
    const Wp = HF.w * HF.k, Hp = HF.h * HF.k;
    const mk = () => { const c = document.createElement('canvas'); c.width = Wp; c.height = Hp; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(HF.k, 0, 0, HF.k, -HF.ox * HF.k, -HF.oy * HF.k); g.lineJoin = 'round'; g.lineCap = 'round'; return g; };
    const enc = (l) => Math.max(0, Math.min(255, Math.round(((l + 3) / 6) * 255)));
    const path = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    const paint = (g, pts, l, stroke) => { g.fillStyle = g.strokeStyle = `rgb(${enc(l)},0,0)`; path(g, pts); g.fill(); if (stroke) { g.lineWidth = stroke; g.stroke(); } };
    const lv = mk(); lv.fillStyle = `rgb(${enc(0.35)},0,0)`; lv.fillRect(HF.ox, HF.oy, HF.w, HF.h);
    for (const k of keys) paint(lv, planPoly[k], LAM_LV[k], 7);
    for (const u of unitList) for (const p of u.polys) paint(lv, p, unitLv(u.code), 2.6);
    for (const r of ['sport', 'dp1', 'dp2']) paint(lv, data.regions[r].poly, REGION[r].lv(0), 2.6);
    paint(lv, data.regions.market.poly, -0.56, 2.6);
    lv.save(); lv.beginPath(); lv.rect(MARKET_X, HF.oy, 400, HF.h); lv.clip(); paint(lv, data.regions.market.poly, -1.02, 2.6); lv.restore();
    const sp = mk(); sp.fillStyle = '#000'; sp.fillRect(HF.ox, HF.oy, HF.w, HF.h);
    for (const r of Object.keys(REGION)) { sp.fillStyle = '#fff'; path(sp, data.regions[r].poly); sp.fill(); sp.strokeStyle = '#000'; sp.lineWidth = 0.9; sp.stroke(); }
    sp.fillStyle = '#000'; for (const [a, b, c, d] of CORES) sp.fillRect(a - 0.5, b - 0.5, c - a + 1, d - b + 1);
    sp.strokeStyle = '#000'; sp.lineWidth = 2.2; for (const c of contoursOf(data.stairs)) { sp.beginPath(); c.forEach(([x, y], i) => (i ? sp.lineTo(x, y) : sp.moveTo(x, y))); sp.stroke(); }
    const A = lv.getImageData(0, 0, Wp, Hp).data, B = sp.getImageData(0, 0, Wp, Hp).data, out = new Uint8Array(Wp * Hp * 4);
    for (let i = 0; i < Wp * Hp; i++) { out[i * 4] = A[i * 4]; out[i * 4 + 1] = B[i * 4]; out[i * 4 + 3] = 255; }
    const tex = new THREE.DataTexture(out, Wp, Hp, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    pzU.pzTex.value = tex;
  }
  const depthMat = pzify(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true);
  const depthPlain = pzify(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
  Object.values(look.M).forEach((m) => pzify(m, true));
  model.traverse((o) => { if (o.isMesh) { [].concat(o.material).forEach((m) => pzify(m, true)); o.customDepthMaterial = depthMat; } });

  /* ---------- ground floor ---------- */
  const G = new THREE.Group(); scene.add(G);
  const shapeOf = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); return s; };
  const flat = (g, y) => { g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
  const L = {};
  const wallMat = pzify(new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.9 }), true);
  const colMat = pzify(new THREE.MeshStandardMaterial({ color: 0xe6e1d7, roughness: 0.9 }));
  const unitMeshes = [], hitMeshes = [], anchors = { lam: {}, unit: {} }, uinfo = {};
  const greyMat = pzify(new THREE.MeshStandardMaterial({ color: '#e4ded3', roughness: 1 })); greyMat.userData.base = greyMat.color.clone();
  const hiMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false });
  const selMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false });
  const floorMat = (k, key) => { const Lk = L[k]; if (!Lk.fm[key]) { const m = (Lk.mats[key] || Lk.mats.terrazzo).clone(); m.emissive = new THREE.Color('#ffb466'); m.emissiveIntensity = 0; m.flatShading = false; m.userData = { base: m.color.clone() }; Lk.fm[key] = pzify(m); } return Lk.fm[key]; };
  const bandMat = (k, zone) => { const Lk = L[k]; if (!Lk.bm[zone]) { const c = new THREE.Color(zones[zone].c); const m = pzify(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.18, roughness: 0.6 })); m.userData.base = c.clone(); Lk.bm[zone] = m; } return Lk.bm[zone]; };
  const ribbon = (polyW, y, w = 0.28) => { // inner border strip of a world polygon
    const pos = [], s = Math.sign(signedArea(polyW)) || 1;
    for (let i = 0; i < polyW.length; i++) {
      const a = polyW[i], b = polyW[(i + 1) % polyW.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
      const nx = (-(b[1] - a[1]) / l) * s * w, nz = ((b[0] - a[0]) / l) * s * w;
      const q = [[a[0], a[1]], [b[0], b[1]], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]];
      for (const t of [0, 1, 2, 0, 2, 3]) pos.push(q[t][0], y, q[t][1]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    // normals may point down depending on winding: make the strip double-sided via the material instead
    return g;
  };

  for (const k of keys) {
    const group = new THREE.Group(); G.add(group);
    const mats = makeMaterials(zones[lams[k].zone].c);
    Object.values(mats).forEach((m) => { m.userData.base = m.color.clone(); pzify(m); });
    L[k] = { group, fm: {}, bm: {}, place: [], mats, built: false };
    const slab = new THREE.Mesh(flat(new THREE.ShapeGeometry(shapeOf(lamPoly[k])), LAM_MIN[k] - 0.06), greyMat); slab.receiveShadow = true; slab.userData = { lam: k }; group.add(slab); hitMeshes.push(slab);
    const [cx, cz] = centroid(lamPoly[k]); anchors.lam[k] = { pos: new THREE.Vector3(cx, LAM_LV[k] + CUT_H + 1.2, cz) };
  }
  const rooms = await roomsP;
  // a unit or region: floor (finish of its fit-out), coloured border, highlight, anchor, and the fit-out placements
  const addArea = (k, code, polysPlan, zone, lvAt, place, floorKey, front) => {
    const Lk = L[k];
    const parts = code === 'market' ? [[clipX(polysPlan[0], MARKET_X, true), -0.56], [clipX(polysPlan[0], MARKET_X, false), -1.02]] : polysPlan.map((p) => [p, lvAt(centroid(p)[0])]);
    for (const [pp, y] of parts) {
      if (pp.length < 3) continue; const pw = pp.map(P2W);
      const g = flat(new THREE.ShapeGeometry(shapeOf(pw)), y + 0.02);
      const m = new THREE.Mesh(g, zone ? floorMat(k, floorKey || 'terrazzo') : greyMat); m.receiveShadow = true; m.userData = { lam: k, unit: code }; Lk.group.add(m); unitMeshes.push(m); hitMeshes.push(m);
      const hi = new THREE.Mesh(g, hiMat); hi.position.y = 0.012; hi.visible = false; hi.renderOrder = 2; Lk.group.add(hi); m.userData.hi = hi;
      const se = new THREE.Mesh(g, selMat); se.position.y = 0.01; se.visible = false; se.renderOrder = 2; Lk.group.add(se); m.userData.sel = se;
      if (zone) { const b = new THREE.Mesh(ribbon(pw, y + 0.035), bandMat(k, zone)); b.material.side = THREE.DoubleSide; Lk.group.add(b); }
    }
    const big = polysPlan.reduce((a, p) => (area(p) > area(a) ? p : a), polysPlan[0]);
    const [cx, cy] = centroid(big), [wx, wz] = P2W([cx, cy]), lv = lvAt(cx);
    const bb = bbox(polysPlan), fv = FRONT_V[front] || [0, 1], fw = D2W(fv[0], fv[1]);
    anchors.unit[code] = { pos: new THREE.Vector3(wx, lv + 0.4, wz), lam: k };
    uinfo[code] = { lam: k, c: [wx, wz], lv, front: fw, size: Math.hypot(bb[2] - bb[0], bb[3] - bb[1]), pts: polysPlan.flat().map(P2W) };
    for (const p of place) { p.lv = lvAt(p.x); Lk.place.push(p); }
  };
  for (const u of unitList) {
    const k = lamOfCode(u.code), info = units[u.code], rm = rooms[u.code] && rooms[u.code][0];
    const front = FRONT_FIX[u.code] || (rm && rm.win) || 'S';
    addArea(k, u.code, u.polys, info ? info[0] : null, () => unitLv(u.code), [], LAYOUT[u.code] && LAYOUT[u.code].floor, front);
    if (info) (L[k].pending ||= []).push(() => furnishUnit(u.code, bbox(u.polys), front, u.polys).place.map((p) => ((p.lv = unitLv(u.code)), p)));
  }
  for (const r of Object.keys(REGION)) {
    const R = REGION[r], poly = data.regions[r].poly;
    addArea(R.lam, r, [poly], R.zone, R.lv, [], { market: 'terrazzo', sport: 'rubber', dp1: 'woodL', dp2: 'woodL' }[r], R.front);
    (L[R.lam].pending ||= []).push(() => furnishRegion(r, [poly]).place.map((p) => ((p.lv = R.lv(p.x)), p)));
  }
  // inner walls (PGD poché) per building; small contours are columns and stay even inside the open spaces
  {
    const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
    // one shape set for the whole floor (a wall network and its rooms must stay together, or the outline extrudes solid);
    // walls run from below the lowest floor to above the highest cut — the section shader trims them per spot
    const walls = new THREE.ShapePath(), cols = new THREE.ShapePath();
    for (const cp of contoursOf(data.walls)) {
      if (cp.length < 3) continue; const c = cp.map(P2W);
      const [bx0, by0, bx1, by1] = bbox([cp]); const target = area(cp) < 0.9 && Math.max(bx1 - bx0, by1 - by0) < 1.3 ? cols : walls;
      c.forEach(([x, z], i) => (i ? target.lineTo(x, -z) : target.moveTo(x, -z)));
    }
    const y0 = Math.min(...Object.values(LAM_MIN)) - 0.15, y1 = Math.max(...Object.values(LAM_LV)) + WALL_H;
    for (const [sp, mat, dm] of [[walls, wallMat, depthMat], [cols, colMat, depthPlain]]) {
      const shapes = sp.toShapes(true); if (!shapes.length) continue;
      const g = flat(new THREE.ExtrudeGeometry(shapes, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 }), y0);
      const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = dm; G.add(m);
    }
  }
  // fit-out: built per lamella in idle time, the selected one first
  const toWorld = (p) => { const [x, z] = P2W([p.x, p.y]), [dx, dz] = D2W(p.dx, p.dy); return { x, y: p.lv + 0.025, z, yaw: Math.atan2(dx, dz) }; };
  function build(k) {
    const Lk = L[k]; if (!Lk || Lk.built) return; Lk.built = true;
    const t0 = performance.now();
    const place = (Lk.pending || []).flatMap((f) => f());
    // assembly order: partitions first, then fixtures rippling out from the middle of the lamella, people last
    const [ax, az] = centroid(lamPoly[k]); let far = 1; const dOf = (w) => Math.hypot(w.x - ax, w.z - az);
    for (const p of place) { const w = toWorld(p); far = Math.max(far, dOf(w)); }
    const grow = (p, w) => { const f = dOf(w) / far, kind = p.kind; const j = rand01(p.x * 7.13 + p.y * 3.71) * 0.12;
      return kind === 'wall' || kind === 'glassWall' ? f * 0.45 : kind === 'patch' || kind === 'rug' ? 0.05 + f * 0.3 : /^(person|child)/.test(kind) ? 0.75 + f * 0.75 + j : 0.25 + f * 0.85 + j; };
    Lk.rise = { value: 99 }; Lk.riseT0 = 0;
    Object.values(Lk.mats).forEach((m) => growify(m, Lk.rise));
    Lk.depth = growify(pzify(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false), Lk.rise);
    const fur = buildPlacements(place, Lk.mats, toWorld, { grow });
    fur.traverse((o) => { if (o.isMesh) o.customDepthMaterial = Lk.depth; });
    if (selected === k) Lk.riseT0 = performance.now() + 150, Lk.rise.value = 0;
    Lk.group.add(fur); Lk.fur = fur; Lk.count = place.length;
    console.info('[prizemlje] fit-out', k, place.length, 'items', Math.round(performance.now() - t0), 'ms');
  }
  const queue = keys.slice();
  const idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 60));
  // once every lamella is furnished, compile the new programs up front so the first flight does not stall on them
  const pump = () => { const k = queue.shift(); if (!k) { const v0 = G.visible; G.visible = true; try { renderer.compileAsync ? renderer.compileAsync(scene, camera).catch(() => {}) : renderer.compile(scene, camera); } finally { G.visible = v0; } return; } build(k); idle(pump, { timeout: 400 }); };
  idle(pump, { timeout: 800 });
  const ensure = (k) => { const i = queue.indexOf(k); if (i >= 0) queue.splice(i, 1); build(k); };

  // section caps: the sliced building reads as a solid block while the cut travels down through the flats
  const capMat = new THREE.MeshStandardMaterial({ color: '#dcd5c8', roughness: 1 });
  const caps = {}; for (const k of keys) { const m = new THREE.Mesh(flat(new THREE.ShapeGeometry(shapeOf(lamPoly[k])), 0), capMat); caps[k] = m; scene.add(m); }
  const TOP = { a: 6.4 }; keys.forEach((k) => { if (!TOP[k]) TOP[k] = 36; });
  // opening shot: each lamella's footprint ringed at street level in its zone colour (the same colours as the legend),
  // a wide soft glow plus a crisp line; they fade out as the cut starts
  const offsetPoly = (P, d) => { let A = 0; P.forEach(([x, z], i) => { const [x2, z2] = P[(i + 1) % P.length]; A += x * z2 - x2 * z; }); const s = A > 0 ? 1 : -1, n = P.length;
    return P.map(([x, z], i) => { const [xa, za] = P[(i + n - 1) % n], [xb, zb] = P[(i + 1) % n]; let ax = x - xa, az = z - za, bx = xb - x, bz = zb - z; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
      const n1 = [az * s, -ax * s], n2 = [bz * s, -bx * s]; let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml; const k = Math.min(3, 1 / Math.max(0.35, mx * n1[0] + mz * n1[1])); return [x + mx * d * k, z + mz * d * k]; }); };
  const ringGeo = (P, d0, d1) => { const sh = shapeOf(offsetPoly(P, d1)); sh.holes.push(new THREE.Path(offsetPoly(P, d0).map(([x, z]) => new THREE.Vector2(x, -z)))); return new THREE.ShapeGeometry(sh); };
  const rings = [];
  for (const k of keys) {
    const c = new THREE.Color(zones[lams[k].zone].c), y = Math.max(0, LAM_LV[k]) + 0.14;
    for (const [d0, d1, op] of [[0.4, 11, 0.3], [0.4, 3.2, 0.95]]) {
      const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
      const mesh = new THREE.Mesh(flat(ringGeo(lamPoly[k], d0, d1), y), m); mesh.renderOrder = 2; mesh.userData.op = op; scene.add(mesh); rings.push(mesh);
    }
  }
  const setRings = (a) => { for (const r of rings) { r.visible = a > 0.01; r.material.opacity = r.userData.op * a; } };

  /* ---------- camera ---------- */
  const blockC = (() => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const k of keys) for (const [x, z] of lamPoly[k]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return new THREE.Vector3((x0 + x1) / 2, 2, (z0 + z1) / 2); })();
  window.__pz = { camera, scene, blockC, lamPoly, L, renderer, frame: (n) => frame(n), pzU, uinfo };
  const sph = (target, az, el, dist) => { const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el); return { t: target.clone(), p: target.clone().add(new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)).multiplyScalar(dist)) }; };
  const KF = [
    { at: 0.0, az: 28, el: 26, dist: 470, ty: 10, sx: 0.16 },
    { at: 0.5, az: 48, el: 33, dist: 330, ty: 4 },
    { at: 1.0, az: 62, el: 36, dist: 250, ty: 1 },
  ];
  const camAt = (p) => {
    let i = 0; while (i < KF.length - 2 && p > KF[i + 1].at) i++;
    const a = KF[i], b = KF[i + 1], t = ease(smooth(a.at, b.at, p));
    const az = a.az + (b.az - a.az) * t, el = a.el + (b.el - a.el) * t, dist = a.dist + (b.dist - a.dist) * t, ty = a.ty + (b.ty - a.ty) * t;
    const asp = size[0] / size[1];
    const c = sph(blockC.clone().setY(ty), az, el, dist * (asp < 1.2 ? 1.5 : asp < 1.6 ? 1.18 : 1));
    const sx = ((a.sx || 0) + ((b.sx || 0) - (a.sx || 0)) * t) * (asp >= 1.2 ? 1 : 0);
    if (sx) { const r = new THREE.Vector3().subVectors(c.t, c.p).cross(camera.up).normalize().multiplyScalar(-sx * dist); c.p.add(r); c.t.add(r); } // block sits right of the title
    return c;
  };
  const view = { p: new THREE.Vector3(), t: new THREE.Vector3() };
  const camT = new THREE.Vector3(); // where the camera looks right now (flights start from here, never from a stale pose)
  let fly = null, hold = null, holdT0 = 0;

  /* screen insets: the panel and the top bar cover part of the canvas, so the camera frames the free area via a
     view offset (the projection centre moves, the perspective does not skew like a sideways dolly would) */
  const insets = { t: 0, r: 0, b: 0, l: 0 }, insetsTo = { t: 0, r: 0, b: 0, l: 0 };
  const frameOf = (I) => { const [w, h] = size, sx = I.r - I.l, sy = I.t - I.b; return { fw: w + Math.abs(sx), fh: h + Math.abs(sy), x: sx > 0 ? sx : 0, y: sy > 0 ? 0 : -sy, freeW: w - I.l - I.r, freeH: h - I.t - I.b }; };
  function applyInsets() {
    let moved = false; for (const s of 'trbl') { const d = insetsTo[s] - insets[s]; if (Math.abs(d) > 0.3) { insets[s] += d * 0.14; moved = true; } else insets[s] = insetsTo[s]; }
    const F = frameOf(insets);
    if (!insets.t && !insets.r && !insets.b && !insets.l) { if (camera.view && camera.view.enabled) { camera.clearViewOffset(); camera.aspect = size[0] / size[1]; camera.updateProjectionMatrix(); } return; }
    camera.aspect = F.fw / F.fh; camera.setViewOffset(F.fw, F.fh, F.x, F.y, size[0], size[1]);
    return moved;
  }
  // exact framing: the points must fit the free area (with a margin) for a camera at azimuth/elevation
  const fitView = (pts, y0, y1, az, el, pad = 36) => {
    const A = THREE.MathUtils.degToRad(az), E = THREE.MathUtils.degToRad(el);
    const back = new THREE.Vector3(Math.cos(E) * Math.cos(A), Math.sin(E), Math.cos(E) * Math.sin(A));
    const fwd = back.clone().negate(), right = fwd.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), up = right.clone().cross(fwd);
    const P = []; for (const [x, z] of pts) { P.push(new THREE.Vector3(x, y0, z), new THREE.Vector3(x, y1, z)); }
    const c = new THREE.Vector3(); P.forEach((p) => c.add(p)); c.multiplyScalar(1 / P.length);
    let r0 = 1e9, r1 = -1e9, u0 = 1e9, u1 = -1e9; const d = new THREE.Vector3();
    for (const p of P) { d.subVectors(p, c); const r = d.dot(right), u = d.dot(up); r0 = Math.min(r0, r); r1 = Math.max(r1, r); u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
    c.addScaledVector(right, (r0 + r1) / 2).addScaledVector(up, (u0 + u1) / 2);
    const F = frameOf(insetsTo), T = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), k = F.fh / (2 * T);
    const tx = Math.max(40, F.freeW / 2 - pad) / k, ty = Math.max(40, F.freeH / 2 - pad) / k;
    let dist = 10; for (const p of P) { d.subVectors(p, c); dist = Math.max(dist, d.dot(back) + Math.abs(d.dot(right)) / tx, d.dot(back) + Math.abs(d.dot(up)) / ty); }
    return { t: c, p: c.clone().addScaledVector(back, dist), hold: true };
  };
  // look from the courtyard side (the block's inside is open after the cut; outside, the neighbours would get in the way),
  // turned a little so the partitions read in depth instead of as flat lines
  const azFrom = (x, z, turn) => THREE.MathUtils.radToDeg(Math.atan2(courtC[1] - z, courtC[0] - x)) + turn;
  const lamView = (key) => { const P = lamPoly[key], [cx, cz] = centroid(P), big = key === '3' || key === 'a'; return fitView(P, LAM_MIN[key], LAM_LV[key] + 2.2, azFrom(cx, cz, 30), big ? 52 : 47, 40); };
  const unitView = (code) => { const U = uinfo[code]; if (!U) return null; return fitView(U.pts, U.lv, U.lv + 2.0, azFrom(U.c[0], U.c[1], 26), U.size > 30 ? 56 : 52, 70); };

  // flights: the target glides, the camera orbits along an arc (shortest turn) and lifts mid-way on long hops
  const toSph = (p, t) => { const o = new THREE.Vector3().subVectors(p, t), r = o.length(); return { r, az: Math.atan2(o.z, o.x), el: Math.asin(o.y / r) }; };
  function flyCam(to, dur) {
    if (fly) fly.resolve(false);
    // no frame drawn yet (the block was opened straight from the catalogue, off-screen): the camera still sits at the
    // origin and a flight from there is 0/0 — start from the overview pose instead
    if (!(camera.position.distanceTo(camT) > 0.01)) { apply(progress); camera.position.copy(view.p); camT.copy(view.t); }
    const from ={ p: camera.position.clone(), t: camT.clone() }, a = toSph(from.p, from.t), b = toSph(to.p, to.t);
    let dAz = b.az - a.az; while (dAz > Math.PI) dAz -= 2 * Math.PI; while (dAz < -Math.PI) dAz += 2 * Math.PI;
    const travel = from.t.distanceTo(to.t), hop = Math.min(0.35, travel / Math.max(60, a.r + b.r));
    dur = dur ?? Math.min(2300, Math.max(1050, 850 + travel * 7 + Math.abs(Math.log(b.r / a.r)) * 500 + Math.abs(dAz) * 260));
    hold = null;
    return new Promise((resolve) => { fly = { from, to, a, b, dAz, hop, t0: performance.now(), dur, resolve }; });
  }
  function flyPose(f, now) {
    const k = Math.min(1, (now - f.t0) / f.dur), e = easeFly(k), s = Math.sin(Math.PI * e);
    const t = f.from.t.clone().lerp(f.to.t, e);
    const r = Math.exp(Math.log(f.a.r) + (Math.log(f.b.r) - Math.log(f.a.r)) * e) * (1 + f.hop * s);
    const az = f.a.az + f.dAz * e, el = Math.min(1.45, f.a.el + (f.b.el - f.a.el) * e + f.hop * 0.5 * s);
    const p = t.clone().add(new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(r));
    return { p, t, k };
  }
  const flyTo = (key, toProgress) => { if (key) { ensure(key); const to = lamView(key); to.refit = () => lamView(key); return flyCam(to); } const to = camAt(toProgress ?? progress); to.hold = false; return flyCam(to); };
  const flyUnit = (code) => { const U = uinfo[code]; if (!U) return Promise.resolve(); ensure(U.lam); const to = unitView(code); to.refit = () => unitView(code); return flyCam(to); };

  // the light ring that sweeps the floor when a lamella or a unit is chosen
  let scan = null;
  const sweep = (x, z, r1, dur, delay = 0) => { scan = { x, z, r1, dur, t0: performance.now() + delay }; };
  function applyScan(now) {
    const S = pzU.pzScan.value; if (!scan) { S.w = 0; return; }
    const k = (now - scan.t0) / scan.dur; if (k < 0) { S.w = 0; return; } if (k >= 1) { scan = null; S.w = 0; return; }
    S.set(scan.x, scan.z, scan.r1 * (1 - Math.pow(1 - k, 2.2)), Math.min(1, k * 8) * Math.pow(1 - k, 1.4) * (1 - night * 0.35));
  }

  /* ---------- state ---------- */
  let progress = 0, night = 0, hover = null, selected = null, focus = null, size = [1, 1];
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3();
  function resize() { const r = canvas.getBoundingClientRect(); size = [Math.max(1, r.width), Math.max(1, r.height)]; renderer.setSize(size[0], size[1], false); camera.aspect = size[0] / size[1]; camera.updateProjectionMatrix(); look.resize(size[0], size[1]); applyInsets(); if (hold && hold.refit) { const h = hold.refit(); h.refit = hold.refit; hold = h; } }

  const ghost = {}; keys.forEach((k) => (ghost[k] = 0));
  const tintTo = (m, g) => { const b = m.userData.base; if (!b) return; m.color.copy(b).lerp(BG, g * 0.78); };
  function applyGhost() {
    for (const k of keys) {
      const target = selected && selected !== k ? 1 : 0; if (Math.abs(target - ghost[k]) < 0.002) continue; ghost[k] += (target - ghost[k]) * 0.12; const g = ghost[k];
      for (const set of [L[k].fm, L[k].mats, L[k].bm]) Object.values(set).forEach((m) => tintTo(m, g));
    }
  }
  function setNight(k) {
    night = k; look.setNight(k);
    scene.background.copy(BG).lerp(new THREE.Color('#5a5e6a'), k * 0.55); fog.color.copy(scene.background);
    satMats.forEach((m) => m.color.setScalar(1 - 0.5 * k));
    look.ctxMat.color.setRGB(0.95 - 0.45 * k, 0.94 - 0.45 * k, 0.92 - 0.42 * k);
    ground.material.color.setRGB(0.91 - 0.5 * k, 0.886 - 0.5 * k, 0.83 - 0.42 * k);
    for (const kk of keys) Object.values(L[kk].fm).forEach((m) => { m.emissiveIntensity = 0.32 * k; });
    life && life.setNight(k);
  }
  setNight(0);
  // presentation: light streets and verges so the block reads first; shopfronts glow warm, like the renders
  look.M.asphalt.color.set(0xdedad3); look.M.asphalt2.color.set(0xd4d0c9); look.M.lawn.color.set(0xeef4dc);
  function shopGlow() { const seen = new Set(); scene.traverse((o) => { if (o.name === 'shopglass' && !seen.has(o.material)) { seen.add(o.material); o.material.emissive.set(0xffcf94); o.material.emissiveIntensity = 0.8; } }); }
  function apply(p) {
    const cutT = ease(smooth(0.1, 0.62, p));
    const off = 60 - (60 - CUT_H) * cutT; pzU.pzOff.value = off;
    for (const k of keys) { const c = caps[k]; c.visible = off < TOP[k] && cutT < 0.995; c.position.y = LAM_LV[k] + off; }
    G.visible = off < 12;
    setRings(1 - smooth(0.04, 0.2, p));
    // always daylight: no dusk on the last scroll step
    const c = camAt(p); view.p.copy(c.p); view.t.copy(c.t);
  }
  let progTw = null;
  const tweenProgress = (to, dur = 1300, delay = 0) => { progTw = { from: progress, to, t0: performance.now() + delay, dur }; };
  const drift = new THREE.Vector3();
  function frame(now) {
    if (progTw) { const k = Math.max(0, Math.min(1, (now - progTw.t0) / progTw.dur)); progress = progTw.from + (progTw.to - progTw.from) * ease(k); if (k >= 1) progTw = null; }
    apply(progress);
    applyInsets();
    let p = view.p, t = view.t;
    if (fly) { const f = fly, q = flyPose(f, now); p = q.p; t = q.t; if (q.k >= 1) { fly = null; hold = f.to.hold ? f.to : null; holdT0 = now; f.resolve(true); } }
    else if (hold) {
      // a slow breathing orbit while the view rests, so the model never looks like a still image
      const w = smooth(0, 2600, now - holdT0), a = Math.sin((now - holdT0) / 9000 * Math.PI * 2) * 0.03 * w;
      drift.subVectors(hold.p, hold.t).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a); t = hold.t; p = drift.add(hold.t);
    }
    camera.position.copy(p); camera.lookAt(t); camT.copy(t);
    // furniture assembly of the chosen lamella, the floor sweep, the pulse of the chosen unit
    for (const k of keys) { const Lk = L[k]; if (!Lk.rise || !Lk.riseT0) continue; const s = (now - Lk.riseT0) / 1000; Lk.rise.value = Math.max(0, s); if (s > 3) { Lk.rise.value = 99; Lk.riseT0 = 0; } }
    applyScan(now);
    selMat.opacity = focus ? 0.12 + 0.14 * (0.5 + 0.5 * Math.sin(now / 420)) : 0.18;
    applyGhost();
    look.render(false);
    if (onLabels) {
      const out = { lam: {}, unit: {} };
      const proj = (pos) => { v.copy(pos).project(camera); return [(v.x * 0.5 + 0.5) * size[0], (-v.y * 0.5 + 0.5) * size[1], v.z < 1]; };
      for (const k of keys) out.lam[k] = proj(anchors.lam[k].pos);
      if (selected) for (const code in anchors.unit) if (anchors.unit[code].lam === selected) out.unit[code] = proj(anchors.unit[code].pos);
      onLabels(out, smooth(0.6, 0.72, progress));
    }
  }
  function pick(x, y) {
    ndc.set((x / size[0]) * 2 - 1, -(y / size[1]) * 2 + 1); ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(hitMeshes, false)[0]; if (!h) return null;
    return { lam: h.object.userData.lam, unit: h.object.userData.unit || null };
  }
  const mark = (code, key, on) => unitMeshes.forEach((m) => { if (m.userData.unit === code) m.userData[key].visible = on; });
  function setHover(code) { if (hover === code) return; if (hover) mark(hover, 'hi', false); hover = code; if (hover) mark(hover, 'hi', true); }
  resize();
  return window.__pz.api = {
    resize, frame, pick, flyTo, flyUnit, setHover, setNight,
    setProgress: (p) => { progTw = null; progress = p; },
    tweenProgress,
    get progress() { return progress; },
    select: (k) => {
      if (k === selected) return; selected = k; if (!k) return; ensure(k);
      const Lk = L[k], [cx, cz] = centroid(lamPoly[k]); let far = 0; for (const [x, z] of lamPoly[k]) far = Math.max(far, Math.hypot(x - cx, z - cz));
      if (Lk.rise) { Lk.rise.value = 0; Lk.riseT0 = performance.now() + 260; }
      sweep(cx, cz, far * 1.15, 1900, 200);
    },
    focus: (code) => {
      if (focus) mark(focus, 'sel', false); focus = code; if (!focus) return; mark(focus, 'sel', true);
      const U = uinfo[code]; if (U) sweep(U.c[0], U.c[1], Math.max(8, U.size * 0.75), 1200, 350);
    },
    setInsets: (I) => { Object.assign(insetsTo, I || { t: 0, r: 0, b: 0, l: 0 }); },
    get selected() { return selected; },
    anchors, uinfo,
    screenOf: (pos) => { v.copy(pos).project(camera); return [(v.x * 0.5 + 0.5) * size[0], (-v.y * 0.5 + 0.5) * size[1]]; },
    dispose: () => renderer.dispose(),
  };
}
