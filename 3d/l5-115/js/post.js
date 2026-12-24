// Кадр: сцена в HDR → накопление на месте → свечение → плёночная кривая AgX
import * as THREE from 'three';
const VS = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const AGX = `
vec3 agxC(vec3 x) { vec3 a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + 0.4298 * a + 0.1191 * x - 0.00232; }
vec3 agx(vec3 c) {
  const mat3 M = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956)), N = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
  const mat3 I = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859)), O = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  c = I * (M * c); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0); c = agxC(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + (pow(c, vec3(1.32)) - l) * 1.18; // средне-высокий контраст
  c = O * c; c = pow(max(c, 0.0), vec3(2.2)); return clamp(N * c, 0.0, 1.0);
}`;

export class Post {
  constructor(renderer, { samples = 4, scale = 1 } = {}) {
    this.r = renderer; this.samples = samples; this.scale = scale; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.sc = new THREE.Scene(); this.sc.add(this.quad); this.quad.frustumCulled = false; this.n = 0;
    const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
    this.mAcc = M('uniform sampler2D t; uniform float a; void main() { gl_FragColor = vec4(min(texture2D(t, v).rgb, vec3(200.0)), a); }', { t: { value: null }, a: { value: 1 } }); this.mAcc.transparent = true; this.mAcc.blending = THREE.CustomBlending; this.mAcc.blendSrc = THREE.SrcAlphaFactor; this.mAcc.blendDst = THREE.OneMinusSrcAlphaFactor;
    this.mDown = M('uniform sampler2D t; uniform vec2 px; uniform float first; uniform float ex; void main() { vec3 c = texture2D(t, v).rgb * 4.0; c += texture2D(t, v + px * vec2(1.0, 1.0)).rgb + texture2D(t, v + px * vec2(-1.0, 1.0)).rgb + texture2D(t, v + px * vec2(1.0, -1.0)).rgb + texture2D(t, v - px).rgb; c /= 8.0; if (first > 0.5) { c *= ex; float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.9, 3.2, l); c = min(c, vec3(14.0)); } gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, ex: { value: 1 } });
    this.mUp = M('uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D(t, v + px * vec2(-1.0, 0.0)).rgb * 2.0 + texture2D(t, v + px * vec2(1.0, 0.0)).rgb * 2.0 + texture2D(t, v + px * vec2(0.0, 1.0)).rgb * 2.0 + texture2D(t, v + px * vec2(0.0, -1.0)).rgb * 2.0 + texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + px * vec2(1.0, -1.0)).rgb + texture2D(t, v + px * vec2(-1.0, 1.0)).rgb; gl_FragColor = vec4(c / 12.0, 1.0); }', { t: { value: null }, px: { value: new THREE.Vector2() } }); this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;
    this.mOut = M(AGX + `uniform sampler2D t; uniform sampler2D b; uniform float ex; uniform vec3 wb; uniform float bk; uniform float vg; uniform float fade; uniform vec3 fadeC; uniform float seed;
      void main() { vec3 c = (texture2D(t, v).rgb * ex + texture2D(b, v).rgb * bk) * wb; vec2 q = (v - 0.5) * vec2(1.0, 0.8); c *= 1.0 - vg * smoothstep(0.18, 0.78, length(q)); c = agx(c); c = mix(c, fadeC, fade);
        c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, b: { value: null }, ex: { value: 1 }, wb: { value: new THREE.Vector3(1, 1, 1) }, bk: { value: 0.05 }, vg: { value: 0.16 }, fade: { value: 0 }, fadeC: { value: new THREE.Color(0.02, 0.03, 0.05) }, seed: { value: 0 } });
  }
  size(w, h, dpr) {
    const W = Math.round(w * dpr * this.scale), H = Math.round(h * dpr * this.scale); if (this.W === W && this.H === H) return; this.W = W; this.H = H; [this.rt, this.acc, this.mir, ...(this.bl || [])].forEach((t) => t && t.dispose()); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, samples: this.samples }); this.acc = new THREE.WebGLRenderTarget(W, H, { ...o, type: THREE.HalfFloatType, depthBuffer: false }); this.mir = new THREE.WebGLRenderTarget(Math.round(W * 0.8), Math.round(H * 0.8), { ...o, samples: 4 }); this.bl = []; for (let i = 1, a = W, b = H; i <= 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bl.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); } this.n = 0;
  }
  pass(m, dst, clear = true) { this.quad.material = m; const r = this.r, ac = r.autoClear; r.autoClear = clear; r.setRenderTarget(dst); r.render(this.sc, this.cam); r.autoClear = ac; }
  /** still — камера не движется: кадры складываются, картинка становится гладкой, потом рисование останавливается. */
  render(scene, cam, ex, still) {
    const r = this.r; if (!still) this.n = 0; const n = this.n; if (n > 0) { const h = (i, b) => { let f = 1, q = 0; for (i += 1; i > 0; i = Math.floor(i / b)) { f /= b; q += f * (i % b); } return q; }; cam.setViewOffset(this.W, this.H, h(n, 2) - 0.5, h(n, 3) - 0.5, this.W, this.H); }
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); if (n > 0) cam.clearViewOffset();
    this.mAcc.uniforms.t.value = this.rt.texture; this.mAcc.uniforms.a.value = 1 / (n + 1); this.pass(this.mAcc, this.acc, n === 0); this.n = n + 1; this.present(ex);
  }
  present(ex) {
    let src = this.acc; this.bl.forEach((t, i) => { const u = this.mDown.uniforms; u.t.value = src.texture; u.px.value.set(0.5 / src.width * 2, 0.5 / src.height * 2); u.first.value = i ? 0 : 1; u.ex.value = ex; this.pass(this.mDown, t); src = t; });
    for (let i = this.bl.length - 1; i > 0; i--) { const u = this.mUp.uniforms; u.t.value = this.bl[i].texture; u.px.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); this.pass(this.mUp, this.bl[i - 1], false); }
    const u = this.mOut.uniforms; u.t.value = this.acc.texture; u.b.value = this.bl[0].texture; u.ex.value = ex; this.pass(this.mOut, null);
  }
}
