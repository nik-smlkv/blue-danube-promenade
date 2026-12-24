// Материалы прогулки: свет из карт (посчитан трассировкой путей), отражения комнаты с поправкой на её размеры, стекло, зеркала, вид из окон
import * as THREE from 'three';

export const U = { // общие для всех материалов
  lmMix: { value: 0 }, lampK: { value: 0 }, dayK: { value: 1 }, sky: { value: new THREE.Color(1, 1, 1) }, sunC: { value: new THREE.Color(3, 2.8, 2.4) }, sunD: { value: new THREE.Vector3(0, 1, 0) },
};
const DEC = (L) => `
vec3 lmDec(vec3 c) { return (exp2(c * ${L.log.toFixed(1)}) - 1.0) * ${(L.top / (2 ** L.log - 1)).toFixed(8)}; }`;
const PROBE = `
uniform vec3 pbLo; uniform vec3 pbHi; uniform vec3 pbAt; varying vec3 vWP; float gSO = 1.0;
vec3 pbFix(vec3 rd) { vec3 p = clamp(vWP, pbLo + 0.02, pbHi - 0.02), a = (pbHi - p) / rd, b = (pbLo - p) / rd, m = max(a, b); return p + rd * min(min(m.x, m.y), m.z) - pbAt; }
#ifdef USE_ENVMAP
vec3 getIBLIrradiance(const in vec3 normal) {
  #if defined(ENVMAP_TYPE_CUBE_UV) && !defined(LM)
    vec3 wn = inverseTransformDirection(normal, viewMatrix); return PI * textureCubeUV(envMap, envMapRotation * wn, 1.0).rgb * envMapIntensity;
  #else
    return vec3(0.0);
  #endif
}
vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness) {
  #ifdef ENVMAP_TYPE_CUBE_UV
    vec3 r = normalize(mix(reflect(-viewDir, normal), normal, roughness * roughness)); r = inverseTransformDirection(r, viewMatrix);
    return textureCubeUV(envMap, envMapRotation * normalize(pbFix(r)), roughness).rgb * envMapIntensity * gSO * zoneK;
  #else
    return vec3(0.0);
  #endif
}
#ifdef USE_ANISOTROPY
vec3 getIBLAnisotropyRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy) { return getIBLRadiance(viewDir, normal, roughness); }
#endif
#endif`;
const LMFRAG = `
#ifdef LM
{ vec3 eE = mix(lmDec(texture2D(lmA, vLm).rgb) * lmK.x, lmDec(texture2D(lmB, vLm).rgb) * lmK.y, lmMix) * dayK + lmDec(texture2D(lmL, vLm).rgb) * lmK.z * lampK; eE *= zoneK;
  #ifdef USE_NORMALMAP_TANGENTSPACE
    vec3 lv = normalize((viewMatrix * vec4(lmDir, 0.0)).xyz); eE *= clamp(1.0 + 1.35 * (dot(normal, lv) - dot(nonPerturbedNormal, lv)), 0.45, 1.7);
  #endif
  irradiance += eE * PI; gSO = clamp(pow(dot(eE, vec3(0.3, 0.55, 0.15)) / roomE, 0.65), 0.10, 1.6); }
#endif
#ifdef FOL
{ vec3 wn = inverseTransformDirection(normal, viewMatrix); float h = clamp((vWP.y - folY.x) / folY.y, 0.0, 1.0), d = dot(wn, sunD); irradiance += (sky * (0.35 + 0.65 * (0.5 + 0.5 * wn.y)) * mix(0.35, 1.0, h) + sunC * (max(d, 0.0) + 0.35 * max(-d, 0.0)) * mix(0.25, 1.0, h)) * PI * zoneK; gSO = 0.35 * h; }
#endif
#include <lights_fragment_maps>`;

export class Shade {
  constructor({ renderer, mats, light, base, mobile }) { Object.assign(this, { renderer, mats, light, base, mobile }); this.tex = new Map(); this.zones = {}; this.lm = {}; this.all = []; const L = this.loader = new THREE.TextureLoader(), one = L.load.bind(L);
    L.load = (u, ok, p, no) => { const t = one(u, ok, p, () => setTimeout(() => new THREE.ImageLoader().load(u, (im) => { t.image = im; t.needsUpdate = true; ok?.(t); }, p, no), 2000)); return t; }; } // не пришло с первого раза — через 2 с ещё раз
  texture(file, srgb, onload) {
    const k = file + srgb; if (this.tex.has(k)) return this.tex.get(k); const t = this.loader.load(this.base + (this.mobile ? 'tex_m/' : 'tex/') + file, onload, undefined, onload); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = this.mobile ? 4 : 8; this.tex.set(k, t); return t;
  }
  /** Комната: коробка для отражений, снимок окружения, средний свет. */
  zone(id, b) { // b: x0, x1, y0, y1, z1, px, py, pz — координаты плана
    const z = { id, lo: { value: new THREE.Vector3(b[0], 0, -b[3]) }, hi: { value: new THREE.Vector3(b[1], b[4], -b[2]) }, at: { value: new THREE.Vector3(b[5], b[7], -b[6]) }, roomE: { value: 0.3 }, k: { value: 1 }, dir: { value: new THREE.Vector3(0, 0.55, -1).normalize() }, env: null, mats: [] };
    if (['wc', 'bath', 'sto', 'hall'].includes(id)) z.dir.value.set(0.15, 1, 0.1).normalize(); return this.zones[id] = z;
  }
  /** Свой верх яркости у карты (light.json: tops[атлас][час]) — во сколько раз он ниже общего top: тёмный рассвет кодируется точнее, без пятен от сжатия. */
  topK(name, c) { return (this.light.tops?.[name]?.[c] || this.light.top) / this.light.top; }
  atlas(name, maps, c) { this.lm[name] = { a: { value: maps.a }, b: { value: maps.a }, l: { value: maps.l }, k: { value: new THREE.Vector3(this.topK(name, c), this.topK(name, c), this.topK(name, 'lamp')) } }; }
  material(name, zone, tag, count) {
    const d = this.mats[name] || {}, z = this.zones[zone] || this.zones.living, on = () => count && count(); const p = { color: d.color || '#888', roughness: d.roughness ?? 0.6, metalness: d.metalness ?? 0 };
    if (d.map) p.map = this.texture(d.map, true, on); if (d.normalMap) { p.normalMap = this.texture(d.normalMap, false, on); p.normalScale = new THREE.Vector2(1, 1).multiplyScalar(Math.min(2.2, (d.normalScale ?? 1) * 1.6)); } if (d.roughnessMap) p.roughnessMap = this.texture(d.roughnessMap, false, on);
    if (d.alphaTest) p.alphaTest = d.alphaTest; if (d.doubleSided) p.side = THREE.DoubleSide; if (d.emissiveMap) { p.emissiveMap = p.map; p.emissive = '#ffffff'; p.emissiveIntensity = d.night ? 0 : 0.5; if (!d.night) p.color = '#050506'; delete p.map; } // экран; night — окна напротив: горят, только когда горят лампы, иначе тёмное стекло
    if (tag === 'glow' && !d.night) { p.emissive = d.emissive || '#ffd9a8'; p.emissiveIntensity = 0; }
    const m = new THREE.MeshStandardMaterial(p); m.name = name; m.userData = { name, zone, tag, glow: tag === 'glow' && !d.night ? (name === 'c_led' ? 9 : 4.2) : 0, tv: !!d.emissiveMap, night: d.night || 0, always: ['wc', 'bath', 'sto'].includes(zone), base: { color: p.color, roughness: p.roughness } };
    const lm = { shell: 'shell', furn: 'furn', doorwc: 'furn', sheer: 'furn', props: 'props' }[tag], glass = tag === 'clear' || name === 'p_glass', fol = tag === 'leaves'; m.defines = { ...(m.defines || {}) }; if (lm) m.defines.LM = 1; if (fol) m.defines.FOL = 1;
    if (tag === 'sheer') { m.transparent = true; m.opacity = 0.46; m.side = THREE.DoubleSide; m.depthWrite = false; }
    if (name === 'drape' || name === 'drapeb') m.side = THREE.DoubleSide;
    if (glass) { m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.color.set(name === 'railglass' ? '#9fb8bd' : '#ffffff'); m.roughness = 0.03; m.userData.tint = name === 'railglass' ? 0.10 : 0.015; }
    m.envMap = z.env; m.envMapIntensity = 1; z.mats.push(m); this.all.push(m); const L = lm && this.lm[lm];
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { pbLo: z.lo, pbHi: z.hi, pbAt: z.at, zoneK: z.k }, lm ? { lmA: L.a, lmB: L.b, lmL: L.l, lmK: L.k, lmMix: U.lmMix, dayK: U.dayK, lampK: U.lampK, roomE: z.roomE, lmDir: z.dir } : {}, fol ? { sky: U.sky, sunC: U.sunC, sunD: U.sunD, folY: { value: new THREE.Vector2(0.95, 0.5) } } : {});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n#ifdef LM\nattribute vec2 lmuv; varying vec2 vLm;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;\n#ifdef LM\nvLm = lmuv;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float zoneK;\n#ifdef LM\nvarying vec2 vLm; uniform sampler2D lmA; uniform sampler2D lmB; uniform sampler2D lmL; uniform vec3 lmK; uniform float lmMix; uniform float dayK; uniform float lampK; uniform float roomE; uniform vec3 lmDir;${DEC(this.light)}\n#endif\n#ifdef FOL\nuniform vec3 sky; uniform vec3 sunC; uniform vec3 sunD; uniform vec2 folY;\n#endif`)
        .replace('#include <envmap_physical_pars_fragment>', PROBE).replace('#include <lights_fragment_maps>', LMFRAG);
      if (glass) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ float f = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 5.0); float a = clamp(0.04 + 0.9 * f, 0.0, 1.0); outgoingLight = totalSpecular; outgoingLight *= 0.6; diffuseColor.a = clamp(a * 0.6 + ${m.userData.tint.toFixed(3)}, 0.0, 1.0); outgoingLight += diffuse * ${(m.userData.tint * 0.25).toFixed(4)} * roomE; }\n#include <opaque_fragment>`).replace('#include <common>', '#include <common>\n#ifndef LM\nuniform float roomE;\n#endif');
      if (glass) s.uniforms.roomE = z.roomE;
    };
    m.customProgramCacheKey = () => [lm ? 1 : 0, fol ? 1 : 0, glass ? m.userData.tint : 0].join('|'); return m;
  }
  /** Лампы, экран, доля вечернего света — по часу дня. */
  setGlow(k, ex) { this.gl ??= this.all.filter((m) => m.userData.glow || m.userData.tv); for (const m of this.gl) { const u = m.userData; m.emissiveIntensity = (u.night ? u.night * k : u.tv ? 0.34 : u.glow * 0.8 * (u.always ? 1 : k)) / Math.max(ex, 0.1); } }
  setEnv(z, tex) { z.env = tex; for (const m of z.mats) { const first = !m.envMap; m.envMap = tex; if (first) m.needsUpdate = true; } }
}
/** Отделка: те же комнаты и свет, другие материалы. */
export const PAL = {
  dunav: {},
  sand: { blue: { color: '#a8654a' }, navyvel: { color: '#8a4f38' }, throw: { color: '#c98d6b' }, drapeb: { color: '#cdb698' }, front: { color: '#77806c' }, navy: { color: '#8b9180' }, rugb: { color: '#dcbfa2' }, towelb: { color: '#c08d6c' }, accent: { color: '#e2cfb4' } },
  graphite: { floor: { map: 'f/d_floor_col.webp', normalMap: 'f/d_floor_nrm.webp', roughnessMap: 'f/d_floor_rgh.webp', color: '#8d8a86', size: [3.1113, 3.1113] }, floorh: { color: '#7d746b' }, oak: { map: 'f/d_walnut_col.webp', normalMap: 'f/d_walnut_nrm.webp', roughnessMap: 'f/d_walnut_rgh.webp', color: '#8f8a84', size: [1, 1] }, wall: { color: '#dcd7cf' }, accent: { color: '#a39d95' }, blue: { color: '#7a4630' }, navyvel: { color: '#5e3524' }, throw: { color: '#a8714c' }, drape: { color: '#b3aca1' }, drapeb: { color: '#5a5a5e' }, front: { color: '#2a2b2e' }, frontL: { color: '#a19a90' }, navy: { color: '#44464a' }, rug: { color: '#a8a39c' }, rugb: { color: '#77736f' }, boucle: { color: '#d3ccc1' }, towelb: { color: '#8f6a52' } },
};
Shade.prototype.palette = async function (id) {
  this.want = id; const P = PAL[id] || {}, jobs = []; for (const n in P) for (const k of ['map', 'normalMap', 'roughnessMap']) if (P[n][k]) { const f = P[n][k], key = f + (k === 'map'); if (this.tex.has(key) && !this.tex.get(key).image) this.tex.delete(key); jobs.push(new Promise((ok) => { const t = this.texture(f, k === 'map', ok); if (t.image) ok(); })); } await Promise.all(jobs); if (this.want !== id) return;
  const names = new Set(Object.values(PAL).flatMap((p) => Object.keys(p))); for (const m of this.all) { const n = m.userData.name; if (!names.has(n)) continue; const b = this.mats[n], o = { ...b, ...(P[n] || {}) }; m.color.set(o.color || '#fff'); for (const k of ['map', 'normalMap', 'roughnessMap']) { if (!m[k] || !o[k]) continue; if (P[n]?.[k]) { const c = this.texture(o[k], k === 'map').clone(); c.repeat.set(b.size[0] / o.size[0], b.size[1] / o.size[1]); c.needsUpdate = true; m[k] = c; } else m[k] = this.texture(b[k], k === 'map'); } }
};
Shade.prototype.glowE = 1;

/** Вид из окон: сфера вокруг точки съёмки панорамы (view.json: cam — x, y, z плана). */
export function viewDome(view) {
  const R = 160, at = view.cam || [3.6, 8.6, 1.6], g = new THREE.SphereGeometry(R, 96, 64); const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, defines: view.az[1] - view.az[0] > 359 ? { FULL: 1 } : {}, uniforms: { a: { value: null }, b: { value: null }, mixK: U.lmMix, ka: { value: 1 }, kb: { value: 1 }, gain: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, az: { value: new THREE.Vector2(...view.az) }, el: { value: new THREE.Vector2(...view.el) }, core: { value: new THREE.Vector4(...(view.core || [-180, 180, -90, 90])) }, pk: { value: view.pk || 1 } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform sampler2D a; uniform sampler2D b; uniform float mixK; uniform float ka; uniform float kb; uniform float gain; uniform vec3 tint; uniform vec2 az; uniform vec2 el; uniform vec4 core; uniform float pk;
      float sq(float v, float a, float b) { return clamp(v, a, b) + (min(v - a, 0.0) + max(v - b, 0.0)) / pk; }      // края панорамы сжаты
      vec3 un(vec3 e, float k) { e = min(e, vec3(0.985)); return k * e / (1.0 - e); }
      void main() { vec3 n = normalize(d); float A = degrees(atan(n.x, -n.z)), E = degrees(asin(n.y)); float x0 = sq(az.x, core.x, core.y), y0 = sq(el.x, core.z, core.w); vec2 q = vec2((sq(A, core.x, core.y) - x0) / (sq(az.y, core.x, core.y) - x0), (sq(E, core.z, core.w) - y0) / (sq(el.y, core.z, core.w) - y0)); 
        #ifdef FULL   // круговая панорама: сзади края картинки сходятся, шов не виден
        q.y = clamp(q.y, 0.001, 0.999); float w = fract(q.x + 0.5); vec2 s = vec2(dFdx(q.x), dFdy(q.x)), r = vec2(dFdx(w), dFdy(w)); if (abs(r.x) + abs(r.y) < abs(s.x) + abs(s.y)) s = r; vec2 gx = vec2(s.x, dFdx(q.y)), gy = vec2(s.y, dFdy(q.y));
        gl_FragColor = vec4(mix(un(textureGrad(a, q, gx, gy).rgb, ka), un(textureGrad(b, q, gx, gy).rgb, kb), mixK) * gain * tint, 1.0);
        #else
        q = clamp(q, 0.001, 0.999); gl_FragColor = vec4(mix(un(texture2D(a, q).rgb, ka), un(texture2D(b, q).rgb, kb), mixK) * gain * tint, 1.0);
        #endif
      }`,
  });
  const o = new THREE.Mesh(g, m); o.position.set(at[0], at[2], -at[1]); o.renderOrder = -5; o.frustumCulled = false; return o;
}

/** Зеркало: отражение рисуется настоящей второй камерой, пока оно на виду. */
export class Mirror {
  constructor(mesh, zone, at, n) {
    this.mesh = mesh; this.zone = zone; this.at = at; this.n = n; this.cam = new THREE.PerspectiveCamera(); this.on = { value: 0 }; this.mat = { value: new THREE.Matrix4() }; this.map = { value: null }; this.exp = { value: 1 }; const base = mesh.material;
    const prev = base.onBeforeCompile; base.onBeforeCompile = (s) => { prev(s); Object.assign(s.uniforms, { mOn: this.on, mMat: this.mat, mMap: this.map }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float mOn; uniform mat4 mMat; uniform sampler2D mMap;').replace('#include <opaque_fragment>', 'if (mOn > 0.5) { vec4 q = mMat * vec4(vWP, 1.0); outgoingLight = texture2D(mMap, q.xy / q.w).rgb * vec3(0.93, 0.95, 0.95); }\n#include <opaque_fragment>'); };
    const key = base.customProgramCacheKey; base.customProgramCacheKey = () => key() + '|mir';
  }
  render(renderer, scene, cam, rt) {
    const n = this.n, p = this.at, v = p.clone().sub(cam.position); if (v.dot(n) > -0.02) return false; const c = this.cam; const eye = cam.position.clone(), refl = eye.sub(n.clone().multiplyScalar(2 * n.dot(eye.clone().sub(p)))); const dir = cam.getWorldDirection(new THREE.Vector3()), rd = dir.reflect(n), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).reflect(n);
    c.position.copy(refl); c.up.copy(up); c.lookAt(refl.clone().add(rd)); c.far = cam.far; c.near = cam.near; c.projectionMatrix.copy(cam.projectionMatrix); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.mat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    this.on.value = 0; this.map.value = null; const vis = this.mesh.visible; this.mesh.visible = false; const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(old); this.mesh.visible = vis; this.map.value = rt.texture; this.on.value = 1; return true;
  }
}
