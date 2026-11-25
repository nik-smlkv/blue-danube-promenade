/* Courtyard landscaping and street life for the 3D block.
   The courtyard comes from the PGD site plan (lawns, trees and the playground traced off sheet 32 and registered to the
   model); benches, lamps, café terraces, planters and street trees are laid out procedurally around it.
   Everything is instanced: a handful of draw calls in total. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (() => { let s = 1234567; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const area = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]); return a / 2; };
const distSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
const distPoly = (x, z, P) => { let d = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, distSeg(x, z, P[j], P[i])); return d; };

export async function buildLife({ scene, model, look, data, url, COARSE }) {
  const life = await fetch(url).then((r) => r.json());
  const HQ = look.HQ, M = look.M;
  const root = new THREE.Group(); root.name = 'life'; scene.add(root);
  const court = data.court.p;

  /* ---------- ground probes ---------- */
  model.updateMatrixWorld(true);
  const decks = [], ground = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    const c = o.userData.cat || '';
    if (o.name === 'courtyard') decks.push(o);
    else if (/^(paving|lawn|curb|asphalt|asphalt2|concrete|deck|misc)$/.test(c)) ground.push(o);
  });
  const rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0), o3 = new THREE.Vector3();
  const probe = (x, z, list, from = 9) => { rc.set(o3.set(x, from, z), dn); rc.far = from + 12; const h = rc.intersectObjects(list, false)[0]; return h ? { y: h.point.y, cat: h.object.name === 'courtyard' ? 'courtyard' : h.object.userData.cat } : null; };

  /* ---------- materials ---------- */
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const mat = {
    trunk: std({ color: 0x6b5644, roughness: 1 }),
    crown: std({ color: 0xffffff, roughness: 0.95 }),
    metal: std({ color: 0x34373b, roughness: 0.5, metalness: 0.4 }),
    wood: std({ color: 0x9a7552, roughness: 0.8 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xf3ead8, emissive: 0xffd49a, emissiveIntensity: 0, roughness: 0.4 }),
    rubber: std({ color: 0xd9a27c, roughness: 0.95 }),
    playA: std({ color: 0xe0b25a, roughness: 0.6 }),
    playB: std({ color: 0x7fa6c4, roughness: 0.6 }),
    canvas: std({ color: 0xf2ece1, roughness: 0.9, side: THREE.DoubleSide }),
    planter: std({ color: 0x3b3e42, roughness: 0.7, metalness: 0.2 }),
    shrub: std({ color: 0xffffff, roughness: 1, flatShading: true }),
    sand: std({ color: 0xe8d6b0, roughness: 1 }),
  };
  const castAll = (m) => { m.castShadow = HQ; m.receiveShadow = HQ; return m; };
  const inst = (geo, material, list, cast = true) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, material, list.length);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), X = new THREE.Matrix4();
    list.forEach((t, i) => {
      e.set(0, t.r || 0, 0); q.setFromEuler(e); S.set(t.sx || t.s || 1, t.sy || t.s || 1, t.sz || t.s || 1); P.set(t.x, t.y, t.z);
      m.setMatrixAt(i, X.compose(P, q, S)); if (t.c) m.setColorAt(i, t.c);
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.castShadow = HQ && cast; m.receiveShadow = HQ; root.add(m); return m;
  };

  /* ---------- courtyard paving: warm stone slabs ---------- */
  const tileTex = new THREE.TextureLoader().load(new URL('../model/tex/sidewalk.webp', import.meta.url).href);
  tileTex.colorSpace = THREE.SRGBColorSpace; tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.anisotropy = 8;
  const pave = std({ color: 0xeee5d6, map: tileTex, roughness: 0.9 });
  pave.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vWPl;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWPl = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWPl;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= mix(vec4(1.0), texture2D(map, vWPl.xz / 4.8), 0.7);');
  };
  pave.customProgramCacheKey = () => 'lifePave';
  decks.forEach((d) => { d.material = pave; });

  /* ---------- lawns (raised beds with a stone curb) ---------- */
  const deckY = (x, z) => { const h = probe(x, z, decks, 12); return h ? h.y : null; };
  const lawns = [], tops = [], sides = [];
  for (const P of life.greens) {
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length;
    if (!inPoly(cx, cz, court) || (life.du || []).some((D) => inPoly(cx, cz, D))) continue;
    const y = deckY(cx, cz); if (y === null) continue;
    const ccw = area(P) > 0 ? P : P.slice().reverse();
    const sh = new THREE.Shape(ccw.map(([x, z]) => new THREE.Vector2(x, -z)));
    const top = new THREE.ShapeGeometry(sh, 2); top.rotateX(-Math.PI / 2); top.translate(0, y + 0.385, 0); tops.push(top);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: false, curveSegments: 2 });
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0); sides.push(g.index ? g.toNonIndexed() : g);
    lawns.push({ P, y: y + 0.36 });
  }
  // kindergarten yards by lamella 8 (PGD: «двориште ДУ», 1293 m²): a lawn bed with a low fence, play spots and fewer trees
  const du = [];
  const allGround = decks.concat(ground);
  for (const P of life.du || []) {
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length;
    const h = probe(cx, cz, allGround, 12); if (!h) continue;
    const ccw = area(P) > 0 ? P : P.slice().reverse();
    const sh = new THREE.Shape(ccw.map(([x, z]) => new THREE.Vector2(x, -z)));
    const top = new THREE.ShapeGeometry(sh, 2); top.rotateX(-Math.PI / 2); top.translate(0, h.y + 0.225, 0); tops.push(top);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false, curveSegments: 2 }); g.rotateX(-Math.PI / 2); g.translate(0, h.y, 0); sides.push(g.index ? g.toNonIndexed() : g);
    du.push({ P, y: h.y + 0.2 }); lawns.push({ P, y: h.y + 0.2, du: true });
  }
  if (tops.length) {
    const t = mergeGeometries(tops.map((g) => (g.index ? g.toNonIndexed() : g))); const lm = new THREE.Mesh(t, M.lawn); lm.receiveShadow = HQ; root.add(lm);
    const c = mergeGeometries(sides); const cm = new THREE.Mesh(c, M.curb); cm.receiveShadow = HQ; root.add(cm);
  }

  /* ---------- trees ---------- */
  const trees = []; const near = (x, z, r) => trees.some((t) => Math.hypot(t.x - x, t.z - z) < r);
  const greens = [0x5f7f48, 0x6b8a52, 0x557543, 0x76935a, 0x648450];
  const addTree = (x, z, y, s, kind) => {
    const c = new THREE.Color(greens[Math.floor(rnd() * greens.length)]).offsetHSL(0, 0, (rnd() - 0.5) * 0.05);
    trees.push({ x, z, y, s, kind, r: rnd() * 6.28, c });
  };
  for (const [x, z, r] of life.trees) {
    const y = deckY(x, z); if (y === null) continue;
    const onLawn = lawns.find((L) => inPoly(x, z, L.P));
    addTree(x, z, onLawn ? onLawn.y : y, 0.85 + Math.min(0.5, r / 8), 0);
  }
  // fill the lawns: a loose grid with jitter, clear of the edges and of the traced trees
  const cap = COARSE ? 70 : 140;
  for (const L of lawns) {
    const xs = L.P.map((p) => p[0]), zs = L.P.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), step = L.du ? 11 : 7.2;
    for (let x = x0 + 2; x < x1 - 1; x += step) for (let z = z0 + 2; z < z1 - 1; z += step) {
      if (trees.length > cap) break;
      const jx = x + (rnd() - 0.5) * 3, jz = z + (rnd() - 0.5) * 3;
      if (!inPoly(jx, jz, L.P) || distPoly(jx, jz, L.P) < 1.6 || near(jx, jz, 5.2)) continue;
      addTree(jx, jz, L.y, 0.7 + rnd() * 0.45, rnd() < 0.18 ? 1 : 0);
    }
  }

  /* ---------- benches and lamps along the beds ---------- */
  const benches = [], lamps = [];
  for (const L of lawns) {
    if (L.du) continue;
    const P = area(L.P) > 0 ? L.P : L.P.slice().reverse(); // ccw in (x, -z) → outward normal below
    let run = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const ux = dx / len, uz = dz / len, nx = uz, nz = -ux; // outward for this winding
      const test = inPoly((a[0] + b[0]) / 2 + nx * 0.6, (a[1] + b[1]) / 2 + nz * 0.6, P) ? -1 : 1;
      const ox = nx * test, oz = nz * test;
      if (len > 5.5 && benches.length < 60) {
        const mx = (a[0] + b[0]) / 2 + ox * 0.85, mz = (a[1] + b[1]) / 2 + oz * 0.85;
        const y = deckY(mx, mz); if (y !== null && inPoly(mx, mz, court)) benches.push({ x: mx, y, z: mz, r: Math.atan2(-ox, -oz) });
      }
      run += len;
      if (run > 13 && lamps.length < 50) {
        run = 0; const lx = b[0] + ox * 1.3, lz = b[1] + oz * 1.3; const y = deckY(lx, lz);
        if (y !== null && inPoly(lx, lz, court)) lamps.push({ x: lx, y, z: lz });
      }
    }
  }

  /* ---------- playground ---------- */
  if (life.play) {
    const P = life.play, cx = P.reduce((a, p) => a + p[0], 0) / 4, cz = P.reduce((a, p) => a + p[1], 0) / 4;
    const y = deckY(cx, cz);
    if (y !== null) {
      const ccw = area(P) > 0 ? P : P.slice().reverse();
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(ccw.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 0.1, bevelEnabled: false });
      g.rotateX(-Math.PI / 2); g.translate(0, y + 0.01, 0);
      const pad = new THREE.Mesh(g, mat.rubber); pad.receiveShadow = HQ; root.add(pad);
      // long axis of the pad
      const e0 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), e1 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]);
      const [a, b] = e0 > e1 ? [P[0], P[1]] : [P[1], P[2]];
      const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      const set = new THREE.Group(); set.position.set(cx, y + 0.1, cz); set.rotation.y = ang; root.add(set);
      const box = (w, h, d, m, x, yy, z, ry = 0) => { const k = castAll(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); k.position.set(x, yy, z); k.rotation.y = ry; set.add(k); return k; };
      // play tower with a roof and a slide
      [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]].forEach(([x, z]) => box(0.12, 2.6, 0.12, mat.playB, x - 2.5, 1.3, z));
      box(1.7, 0.12, 1.7, mat.wood, -2.5, 1.2, 0);
      const roof = castAll(new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.9, 4), mat.playA)); roof.position.set(-2.5, 3.05, 0); roof.rotation.y = Math.PI / 4; set.add(roof);
      const slide = box(0.7, 0.08, 2.9, mat.playA, -2.5, 0.62, 2.15); slide.rotation.x = -0.42;
      // swings
      [[1.6, -0.9], [1.6, 0.9], [4.4, -0.9], [4.4, 0.9]].forEach(([x, z]) => { const p = box(0.1, 2.5, 0.1, mat.metal, x, 1.2, z); p.rotation.z = x < 3 ? 0.12 : -0.12; });
      box(2.9, 0.1, 0.1, mat.metal, 3, 2.42, -0.9); box(2.9, 0.1, 0.1, mat.metal, 3, 2.42, 0.9);
      box(0.5, 0.06, 0.22, mat.wood, 2.4, 0.5, 0); box(0.5, 0.06, 0.22, mat.wood, 3.6, 0.5, 0);
      // sandbox
      const sb = castAll(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 20, 1, true), mat.wood)); sb.position.set(-0.2, 0.15, -2.9); set.add(sb);
      const sd = new THREE.Mesh(new THREE.CircleGeometry(1.38, 20), mat.sand); sd.rotation.x = -Math.PI / 2; sd.position.set(-0.2, 0.22, -2.9); set.add(sd);
    }
  }

  /* ---------- a light stone pavement in front of the shopfronts (the CAD gives it the road asphalt) ---------- */
  const outerRing = data.band && data.band.outer;
  if (outerRing) {
    const walk = pave.clone(); walk.color.set(0xe4dccd); walk.onBeforeCompile = pave.onBeforeCompile; walk.customProgramCacheKey = pave.customProgramCacheKey;
    const v = new THREE.Vector3();
    for (const o of ground) {
      if (!/^asphalt2?$/.test(o.userData.cat)) continue;
      const g = o.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : null; if (!idx) continue;
      const n = idx.length, a = [], b = [];
      for (let t = 0; t < n; t += 3) {
        let cx = 0, cy = 0, cz = 0;
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx[t + k]).applyMatrix4(o.matrixWorld); cx += v.x; cy += v.y; cz += v.z; }
        cx /= 3; cy /= 3; cz /= 3;
        const hit = cy > -1.6 && !inPoly(cx, cz, outerRing) && distPoly(cx, cz, outerRing) < 4.6;
        (hit ? b : a).push(idx[t], idx[t + 1], idx[t + 2]);
      }
      if (!b.length) continue;
      const gB = new THREE.BufferGeometry(); for (const k in g.attributes) gB.setAttribute(k, g.attributes[k]); gB.setIndex(b); g.setIndex(a);
      const m = new THREE.Mesh(gB, walk); m.name = 'walk'; m.userData.cat = 'walk'; m.receiveShadow = HQ;
      m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); ground.push(m);
    }
  }

  /* ---------- shopfronts: ground-floor glazing reads as lit shop interiors (warm by day, glowing in the evening) ---------- */
  const shopGlass = new THREE.MeshStandardMaterial({ color: 0x3a3a38, roughness: 0.12, metalness: 0.55, emissive: 0xffd2a0, emissiveIntensity: 0.22, envMapIntensity: 1.2 });
  {
    const gl = []; model.traverse((o) => { if (o.isMesh && /^glass/.test(o.userData.cat || '')) gl.push(o); });
    const v = new THREE.Vector3();
    for (const o of gl) {
      const g = o.geometry, pos = g.attributes.position, idx = g.index ? g.index.array : null; if (!idx) continue;
      const a = [], b = [];
      for (let t = 0; t < idx.length; t += 3) {
        let hi = -1e9, lo = 1e9; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx[t + k]).applyMatrix4(o.matrixWorld); hi = Math.max(hi, v.y); lo = Math.min(lo, v.y); }
        // shopfront glass starts at street level; first-floor balcony glass (also below 4.4 m on the lower lamellas) does not
        (hi < 4.4 && lo < 2.0 ? b : a).push(idx[t], idx[t + 1], idx[t + 2]);
      }
      if (!b.length) continue;
      const gB = new THREE.BufferGeometry(); for (const k in g.attributes) gB.setAttribute(k, g.attributes[k]); gB.setIndex(b); g.setIndex(a);
      const m = new THREE.Mesh(gB, shopGlass); m.name = 'shopglass'; m.userData.cat = 'shopglass';
      m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m);
    }
  }

  /* ---------- street life: café terraces, planters and street trees along the shopfronts ---------- */
  const terr = [], planters = [], dbg = {};
  const outer = data.band && data.band.outer;
  if (outer) {
    const P = area(outer) > 0 ? outer : outer.slice().reverse();
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 9) continue;
      const ux = dx / len, uz = dz / len; let nx = uz, nz = -ux;
      if (inPoly((a[0] + b[0]) / 2 + nx * 1.5, (a[1] + b[1]) / 2 + nz * 1.5, P)) { nx = -nx; nz = -nz; }
      const rot = Math.atan2(nx, nz);
      for (let t = 3; t < len - 3; t += 3.2) {
        const bx = a[0] + ux * t, bz = a[1] + uz * t, k = Math.round(t / 3.2);
        // planters hug the facade every third slot; café sets sit further out where the pavement is wide enough
        if (k % 3 === 0) {
          const px = bx + nx * 1.1, pz = bz + nz * 1.1, h = probe(px, pz, ground);
          if (h && /walk|paving|asphalt2|misc|concrete|deck/.test(h.cat) && h.y < 1.5) planters.push({ x: px, y: h.y, z: pz, r: rot });
        }
        if (k % 2 === 1 && terr.length < (COARSE ? 30 : 70)) {
          const qx = bx + nx * 2.9, qz = bz + nz * 2.9, h = probe(qx, qz, ground), h2 = probe(bx + nx * 4.3, bz + nz * 4.3, ground);
          const kk = h ? h.cat + '@' + h.y.toFixed(1) : 'none'; dbg[kk] = (dbg[kk] || 0) + 1;
          if (h && h2 && /walk|paving|asphalt2|misc|concrete|deck/.test(h.cat) && /walk|paving|asphalt2|asphalt|misc|concrete|deck|curb/.test(h2.cat) && Math.abs(h.y - h2.y) < 0.4 && h.y < 1.5) terr.push({ x: qx, y: h.y, z: qz, r: rot + rnd() * 0.6 });
        }
        if (k % 3 === 2 && trees.length < cap + 90) {
          for (const off of [7, 9.5, 12]) {
            const tx = bx + nx * off, tz = bz + nz * off, h = probe(tx, tz, ground);
            if (h && h.cat === 'lawn' && !near(tx, tz, 7)) { addTree(tx, tz, h.y, 0.8 + rnd() * 0.3, rnd() < 0.25 ? 1 : 0); break; }
          }
        }
      }
    }
  }

  /* ---------- yard fences, play spots, shrubs along the beds ---------- */
  const fenceGeos = [], spots = [], bushes = [];
  for (const D of du) {
    const P = D.P;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.3) continue;
      const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      for (const [hh, th] of [[0.25, 0.05], [1.05, 0.05]]) fenceGeos.push(new THREE.BoxGeometry(len, th, 0.04).rotateY(ang).translate(mx, D.y + hh, mz));
      const n = Math.max(1, Math.round(len / 2.2));
      for (let k = 0; k < n; k++) { const t = k / n; fenceGeos.push(new THREE.BoxGeometry(0.05, 1.1, 0.05).translate(a[0] + (b[0] - a[0]) * t, D.y + 0.55, a[1] + (b[1] - a[1]) * t)); }
    }
    // play spot: the point deepest inside the yard
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]); let best = null;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.5) {
      if (!inPoly(x, z, P)) continue; const d = distPoly(x, z, P); if (!best || d > best.d) best = { x, z, d };
    }
    if (best) spots.push({ x: best.x, y: D.y, z: best.z, r: rnd() * 6.28 });
  }
  for (const L of lawns) {
    const P = L.P; let acc = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += len;
      if (acc < 3.4 || bushes.length > (COARSE ? 120 : 260)) continue; acc = 0;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, cx = P.reduce((s2, p) => s2 + p[0], 0) / P.length, cz = P.reduce((s2, p) => s2 + p[1], 0) / P.length;
      const d = Math.hypot(cx - mx, cz - mz) || 1, ix = mx + (cx - mx) / d * 0.75, iz = mz + (cz - mz) / d * 0.75;
      if (inPoly(ix, iz, P) && !near(ix, iz, 1.8)) bushes.push({ x: ix, y: L.y, z: iz, r: rnd() * 6.28, s: 0.75 + rnd() * 0.5, c: new THREE.Color(greens[Math.floor(rnd() * greens.length)]).offsetHSL(0, 0, 0.04) });
    }
  }
  if (fenceGeos.length) { const fg = mergeGeometries(fenceGeos.map((g) => g.toNonIndexed())); fenceGeos.forEach((g) => g.dispose()); const fm = new THREE.Mesh(fg, mat.metal); fm.castShadow = HQ; root.add(fm); }

  /* ---------- geometry kits ---------- */
  const trunkG = new THREE.CylinderGeometry(0.11, 0.17, 2.6, 6).translate(0, 1.3, 0);
  const crownRound = (() => { const parts = [[0, 3.8, 0, 1.9], [0.9, 3.3, 0.4, 1.35], [-0.8, 3.4, -0.5, 1.4], [0.2, 4.7, -0.2, 1.3]].map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 2).translate(x, y, z)); const g = mergeGeometries(parts); parts.forEach((p) => p.dispose()); return g; })();
  const crownTall = new THREE.IcosahedronGeometry(1, 1).scale(1.05, 2.7, 1.05).translate(0, 4.1, 0);
  const treesA = trees.filter((t) => t.kind === 0), treesB = trees.filter((t) => t.kind === 1);
  inst(trunkG, mat.trunk, trees.map((t) => ({ ...t, c: null })));
  inst(crownRound, mat.crown, treesA);
  inst(crownTall, mat.crown, treesB);

  const benchG = (() => {
    const p = [new THREE.BoxGeometry(1.8, 0.07, 0.46).translate(0, 0.46, 0), new THREE.BoxGeometry(1.8, 0.38, 0.06).translate(0, 0.72, 0.22).rotateX(0)];
    const g = mergeGeometries(p); p.forEach((x) => x.dispose()); return g;
  })();
  const legG = (() => { const p = [-0.75, 0.75].map((x) => new THREE.BoxGeometry(0.06, 0.46, 0.44).translate(x, 0.23, 0)); const g = mergeGeometries(p); p.forEach((x) => x.dispose()); return g; })();
  inst(benchG, mat.wood, benches); inst(legG, mat.metal, benches, false);

  const poleG = new THREE.CylinderGeometry(0.05, 0.07, 3.8, 6).translate(0, 1.9, 0);
  const headG = new THREE.CylinderGeometry(0.22, 0.16, 0.32, 10).translate(0, 3.95, 0);
  inst(poleG, mat.metal, lamps, false); inst(headG, mat.lamp, lamps, false);

  // café set: parasol + round table + two chairs, one instance each
  const umbG = (() => { const p = [new THREE.ConeGeometry(1.5, 0.55, 12, 1, true).translate(0, 2.45, 0)]; const g = mergeGeometries(p); return g; })();
  const umbPole = new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5).translate(0, 1.2, 0);
  const tableG = (() => { const p = [new THREE.CylinderGeometry(0.4, 0.4, 0.04, 12).translate(0, 0.74, 0), new THREE.CylinderGeometry(0.03, 0.03, 0.72, 5).translate(0, 0.36, 0)]; const g = mergeGeometries(p); p.forEach((x) => x.dispose()); return g; })();
  const chairsG = (() => { const p = []; for (const s of [-1, 1]) { p.push(new THREE.BoxGeometry(0.42, 0.05, 0.42).translate(s * 0.75, 0.45, 0), new THREE.BoxGeometry(0.05, 0.42, 0.42).translate(s * 0.96, 0.67, 0), new THREE.BoxGeometry(0.36, 0.45, 0.36).translate(s * 0.75, 0.22, 0).scale(1, 1, 1)); } const g = mergeGeometries(p); p.forEach((x) => x.dispose()); return g; })();
  const parasol = [0xf2ece1, 0xd9c7a8, 0x9fb0a6];
  inst(umbG, mat.canvas, terr.map((t, i) => ({ ...t, c: new THREE.Color(parasol[i % 3]) }))); inst(umbPole, mat.metal, terr, false); inst(tableG, mat.metal, terr, false); inst(chairsG, mat.wood, terr, false);

  const planterG = new THREE.BoxGeometry(1.4, 0.55, 0.55).translate(0, 0.275, 0);
  const shrubG = (() => { const p = [[-0.35, 0.75, 0, 0.42], [0.3, 0.8, 0.05, 0.45], [0, 0.95, -0.05, 0.36]].map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z)); const g = mergeGeometries(p); p.forEach((x) => x.dispose()); return g; })();
  inst(planterG, mat.planter, planters, false);
  const bushG = new THREE.IcosahedronGeometry(0.75, 1).scale(1, 0.75, 1).translate(0, 0.45, 0);
  inst(bushG, mat.shrub, bushes, false);
  const discG = new THREE.CylinderGeometry(3.2, 3.2, 0.06, 28).translate(0, 0.03, 0);
  const houseG = (() => { const p = [new THREE.BoxGeometry(1.5, 1.2, 1.5).translate(0, 0.6, 0), new THREE.ConeGeometry(1.25, 0.8, 4).rotateY(Math.PI / 4).translate(0, 1.6, 0)]; const g = mergeGeometries(p); p.forEach((x) => x.dispose()); return g; })();
  inst(discG, mat.rubber, spots, false);
  inst(houseG, mat.playA, spots.map((t) => ({ ...t, x: t.x + 1.2, z: t.z })));
  inst(shrubG, mat.shrub, planters.map((t) => ({ ...t, c: new THREE.Color(greens[Math.floor(rnd() * greens.length)]) })), false);

  return {
    root,
    dbg, counts: { du: du.length, bushes: bushes.length, lawns: lawns.length, trees: trees.length, benches: benches.length, lamps: lamps.length, terraces: terr.length, planters: planters.length },
    setNight(k) { shopGlass.emissiveIntensity = 0.22 + 1.5 * k; mat.lamp.emissiveIntensity = 3.2 * k; mat.crown.color.setScalar(1 - 0.35 * k); mat.shrub.color.setScalar(1 - 0.35 * k); },
  };
}
