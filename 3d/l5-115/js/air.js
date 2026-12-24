// Вид с высоты: полная панорама вокруг точки над кварталом, подписи по направлениям, ролик пролёта с террасы. Рисуется один купол — квартиры в кадре нет.
// Повороты — от +y по часовой, как везде; в air.json градусы, здесь радианы. Когда взлетать и возвращаться, решает walk.js
import * as THREE from 'three';
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const VS = 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// яркость и сжатие краёв — как у вида из окон (viewDome в shade.js); разница в том, что круг замкнут
const FS = `varying vec3 d; uniform sampler2D a; uniform sampler2D b; uniform float mixK; uniform float ka; uniform float kb; uniform float al; uniform float pk; uniform vec3 tint; uniform vec2 az; uniform vec2 el; uniform vec4 core;
  float sq(float v, float a, float b) { return clamp(v, a, b) + (min(v - a, 0.0) + max(v - b, 0.0)) / pk; }
  vec3 un(vec3 e, float k) { e = min(e, vec3(0.985)); return k * e / (1.0 - e); }
  void main() {
    vec3 n = normalize(d); float A = degrees(atan(n.x, -n.z)), E = degrees(asin(clamp(n.y, -1.0, 1.0))), x0 = sq(az.x, core.x, core.y), y0 = sq(el.x, core.z, core.w);
    float u = (sq(A, core.x, core.y) - x0) / (sq(az.y, core.x, core.y) - x0), w = fract(u + 0.5), v = 1.0 - clamp((sq(E, core.z, core.w) - y0) / (sq(el.y, core.z, core.w) - y0), 0.001, 0.999);
    // за спиной, у ±180°, u прыгает с 1 на 0, и видеокарта взяла бы там самый мелкий мип — полосу во всю высоту; шаг берём по той развёртке, где разрыва нет
    vec2 s = vec2(dFdx(u), dFdy(u)), r = vec2(dFdx(w), dFdy(w)); if (abs(r.x) + abs(r.y) < abs(s.x) + abs(s.y)) s = r; vec2 q = vec2(u, v), gx = vec2(s.x, dFdx(v)), gy = vec2(s.y, dFdy(v));
    vec3 c = un(textureGrad(b, q, gx, gy).rgb, kb); if (mixK < 1.0) c = mix(un(textureGrad(a, q, gx, gy).rgb, ka), c, mixK); gl_FragColor = vec4(c * tint, al);
  }`;
const ENTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h5v16h-5M4 12h10M10.500 8.500l3.500 3.500-3.500 3.500"/></svg>';

export class Air {
  /** J — air.json; dir — папка квартиры; films — часы, для которых есть ролик (не указано — пробуем); mix, tint — общие с видом из окон; home — что делать по «Вашей террасе». */
  constructor({ renderer, J, dir, films, mobile, still, lang, T, box, mix, tint, home }) {
    Object.assign(this, { renderer, J, dir, films, mobile, still, T }); this.tx = {}; this.bl = {}; this.cur = null; this.drift = false; this.held = false; this.calm = 0; this.rects = []; this.aim(J.first, J.first.fov);
    this.u = { a: { value: null }, b: { value: null }, mixK: mix, ka: { value: 1 }, kb: { value: 1 }, al: { value: 1 }, pk: { value: J.pk || 1 }, tint, az: { value: new THREE.Vector2(...J.az) }, el: { value: new THREE.Vector2(...J.el) }, core: { value: new THREE.Vector4(...(J.core || [-180, 180, -90, 90])) } };
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(80, 80, 80), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true, uniforms: this.u, vertexShader: VS, fragmentShader: FS })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 90; this.mesh.visible = false;
    this.labs = (J.labels || []).filter((l) => l.visible !== false).map((l) => { // visible: false — отсюда не видно, подписывать нечего; dist — метры по прямой от дома
      const own = /^(home|own|flat|terr|teras)/.test(l.id), e = document.createElement('div'), p = document.createElement('div'), c = document.createElement(own ? 'button' : 'span'), y = l.yaw * RAD, t = l.el * RAD; e.className = 'a-lab' + (own ? ' is-home' : ''); p.className = 'a-pin' + (own ? ' is-home' : ''); e.style.visibility = p.style.visibility = 'hidden'; e.append(c); p.append(document.createElement('i'));
      if (own) { c.type = 'button'; c.innerHTML = ENTER; c.append(T.home); c.title = T.back; c.setAttribute('aria-label', T.back); c.onclick = home; } else { c.textContent = l[lang] || l.ru; if (l.dist) { const s = document.createElement('small'); s.textContent = ' · ' + T.far(l.dist); c.append(s); } }
      box.append(e); box.prepend(p); return { e, p, c, own, d: new THREE.Vector3(Math.sin(y) * Math.cos(t), Math.sin(t), -Math.cos(y) * Math.cos(t)), o: 0, go: 0, x: 0, y: 0, len: 0, to: 0, s: 0, sh: 0, w: 100, h: 28 };
    });
  }

  /* ---------- панорамы: грузятся, когда понадобились; лишние сразу освобождаются (одна — около 55 МБ видеопамяти) ---------- */
  mood(c) { return this.J.moods[c] ? c : Object.keys(this.J.moods)[0]; }
  /** Заранее, пока к кнопке только подвели мышь: файл без распаковки. */
  warm(c) { c = this.mood(c); return this.tx[c] ? null : this.bl[c] ||= fetch(`${this.dir}air/${c}${this.mobile ? '_m' : ''}.webp`).then((r) => { if (!r.ok) throw new Error(`air/${c} ${r.status}`); return r.blob(); }).catch((e) => { delete this.bl[c]; throw e; }); }
  load(c) {
    c = this.mood(c); return this.tx[c] ||= this.warm(c).then(async (f) => {
      let im; try { im = await createImageBitmap(f, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { im = new Image(); im.src = URL.createObjectURL(f); await im.decode(); URL.revokeObjectURL(im.src); } // распаковка в стороне от главного потока
      const t = new THREE.Texture(im); Object.assign(t, { flipY: false, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: this.mobile ? 4 : 8, needsUpdate: true }); this.renderer.initTexture(t); im.close?.(); delete this.bl[c]; return t;
    }).catch((e) => { delete this.tx[c]; throw e; });
  }
  /** Сразу час c. */
  async show(c) { const t = await this.load(c); this.to(c, t); this.settle(); }
  /** Час c проявляется поверх прежнего: долю ведёт общий с квартирой mixK. */
  to(c, t) { c = this.mood(c); this.u.b.value = t; this.u.kb.value = this.J.moods[c].k; this.cur = c; }
  settle() { this.u.a.value = this.u.b.value; this.u.ka.value = this.u.kb.value; this.free(this.cur); }
  free(keep) { for (const c in this.tx) if (c !== keep) { this.tx[c].then((t) => t.dispose(), () => {}); delete this.tx[c]; } if (!keep) this.u.a.value = this.u.b.value = this.cur = null; }

  /* ---------- ролик пролёта ---------- */
  /** null — ролика для этого часа нет; иначе обещание: элемент, готовый играть без остановок, или null, если не дождались. */
  film(c, root, wait = 6000) {
    if (this.films && !this.films.includes(c)) return null; const v = document.createElement('video'); v.className = 'w-fly'; v.muted = v.defaultMuted = v.playsInline = true; v.preload = 'auto'; v.disableRemotePlayback = true; v.tabIndex = -1; v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.src = `${this.dir}fly/${c}.mp4`; root.querySelector('.w-ghost').after(v);
    return new Promise((ok) => { let go = false, through = false; const end = (r) => { if (go) return; go = true; clearTimeout(t); if (!r) this.cut(v); ok(r); }, t = setTimeout(() => end(null), wait), both = () => through && v.primed && end(v); v.oncanplaythrough = () => { through = true; both(); }; v.onerror = () => end(null);
      v.play().then(() => { v.pause(); v.currentTime = 0; v.primed = true; if (v.readyState > 3) through = true; both(); }, () => end(null)); }); // короткий пуск — чтобы и телефон разрешил игру, и первый кадр был готов
  }
  cut(v) { v.oncanplaythrough = v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
  /** Ролик закрывает экран целиком: какой вертикальный угол от него остаётся видно при этих пропорциях. */
  cover(f, aspect, va = 16 / 9) { return aspect <= va ? f : 2 * Math.atan(Math.tan(f * RAD / 2) * va / aspect) / RAD; }

  /* ---------- взгляд ---------- */
  base(aspect) { return aspect < 0.8 ? 68 : aspect < 1.2 ? 60 : clamp(this.J.first.fov, 25, 70); }
  aim(q, fov) { this.yaw = this.yawT = q.yaw * RAD; this.pitch = this.pitchT = q.pitch * RAD; this.fov = this.fovT = fov; this.vy = this.vp = 0; }
  /** Небо в зените и земля под ногами в картинке сжаты сильнее: вплотную к ним не подпускаем. */
  limit() { const c = this.J.core || [0, 0, -90, 90], h = this.fovT / 2, f = this.J.first.pitch; this.pitchT = clamp(this.pitchT, Math.min(c[2] - 16 + h, f) * RAD, Math.max(c[3] + 30 - h, f) * RAD); }
  start(aspect) { this.fovT = this.base(aspect); this.drift = !this.still; this.calm = 0; }
  stir() { this.drift = false; }
  grab() { this.stir(); this.held = true; this.vy = this.vp = 0; this.at = performance.now(); return { yaw: this.yawT = this.yaw, pitch: this.pitchT = this.pitch }; }
  pull(g, dx, dy, h) { // панорама держится за палец
    const k = 2 * Math.tan(this.fov * RAD / 2) / h, y = this.yawT, p = this.pitchT, now = performance.now(), dt = Math.max(0.008, (now - this.at) / 1000); this.yawT = g.yaw - dx * k / Math.max(0.4, Math.cos(this.pitch)); this.pitchT = g.pitch + dy * k; this.limit(); this.at = now; const m = this.fov / 28; this.vy += (clamp((this.yawT - y) / dt, -m, m) - this.vy) * 0.4; this.vp += (clamp((this.pitchT - p) / dt, -m, m) - this.vp) * 0.4;
  }
  drop() { this.held = false; if (performance.now() - this.at > 80 || this.still) this.vy = this.vp = 0; }
  zoom(f) { this.stir(); this.fovT = clamp(this.fovT * f, 25, 70); this.limit(); }
  turn(dy, dp) { this.stir(); this.yawT += dy; this.pitchT += dp; this.limit(); }
  update(dt, keys) {
    const on = (...k) => (k.some((x) => keys.has(x)) ? 1 : 0), x = on('tr', 'r') - on('tl', 'l'), y = on('f') - on('b'), z = on('out') - on('in'), s = this.fov / 50 * dt; if (x || y || z) { this.zoom(Math.exp(z * dt * 0.6)); this.turn(x * s * 0.55, y * s * 0.4); }
    if (!this.held && Math.abs(this.vy) + Math.abs(this.vp) > 0.003) { this.yawT += this.vy * dt; this.pitchT += this.vp * dt; const q = Math.exp(-3.6 * dt); this.vy *= q; this.vp *= q; this.limit(); } else if (!this.held) this.vy = this.vp = 0;
    if (this.drift) { this.calm += dt; this.yawT += dt * 0.013 * smooth(1.5, 5, this.calm); } const k = this.held ? 28 : 11, a = this.yawT - this.yaw, b = this.pitchT - this.pitch, f = this.fovT - this.fov; this.yaw = damp(this.yaw, this.yawT, k, dt); this.pitch = damp(this.pitch, this.pitchT, k, dt); this.fov = damp(this.fov, this.fovT, this.drift ? 2.2 : 9, dt);
    return this.drift || !!this.vy || !!this.vp || Math.abs(a) + Math.abs(b) > 3e-5 || Math.abs(f) > 0.005;
  }
  pose(o) { o.p.set(0, 1.6, 0); o.q.setFromEuler(new THREE.Euler(this.pitch, -this.yaw, 0, 'YXZ')); }
  /** Купол вокруг камеры; al — насколько проявлен (при взлёте он ложится поверх квартиры). */
  follow(p, al) { this.mesh.visible = al > 0 && !!this.u.b.value; this.mesh.position.copy(p); this.u.al.value = al; }

  /* ---------- подписи: стоят по своему направлению, не задевают друг друга и кнопки, у края тают; линии — слоем под подписями ---------- */
  measure(root) { for (const l of this.labs) { l.w = l.c.offsetWidth; l.h = l.c.offsetHeight; } this.cap = root.querySelector('.w-cap'); this.rects = ['.w-card', '.w-light', '.w-dock', '.w-cap'].map((s) => root.querySelector(s).getBoundingClientRect()); }
  marks(cam, w, h, dt) {
    const v = this.v ||= new THREE.Vector3(), tv = Math.tan(cam.fov * RAD / 2), th = tv * w / h, put = [], vis = [], base = w < 760 || h < 480 ? 30 : 46; let busy = false;
    for (const l of this.labs) { v.copy(l.d).transformDirection(cam.matrixWorldInverse); const x = (v.x / -v.z / th * 0.5 + 0.5) * w, y = (0.5 - v.y / -v.z / tv * 0.5) * h; l.go = 0; if (v.z < -0.1 && x > -l.w && x < w + l.w && y > -30 && y < h + 60) { l.x = x; l.y = y; vis.push(l); } }
    // места раздаём справа налево: если слева близко чужая линия, подпись отходит от своей вправо, как флажок, — тогда линии не пересекают подписей; по высоте — как можно ближе к своей точке или вплотную к уже стоящей
    const near = this.cap?.classList.contains('is-on') ? this.rects : this.rects.slice(0, 3); vis.sort((a, b) => b.own - a.own || b.x - a.x); vis.forEach((l, i) => {
      const z = l.w / 2, next = l.own ? null : vis[i + 1], gap = next ? l.x - next.x : 1e4, side = z - clamp(gap - 7, 4, 17), s = clamp(gap < z + 8 ? side : 0, Math.max(-side, Math.min(side, 10 + z - l.x)), Math.min(side, Math.max(-side, w - 10 - z - l.x))), c = l.x + s;
      const find = (dn) => { // b — нижний край подписи; dn — висит под точкой, когда сверху кнопки или край экрана
        const low = dn ? l.y + 20 + l.h : l.y - base, rows = [low, ...put.map((q) => (dn ? q.b + 7 + l.h : q.t - 7)).filter((b) => (dn ? b > low && b < low + 48 : b < low))].sort((a, b) => (dn ? a - b : b - a));
        for (const strict of dn ? [true] : [true, false]) for (const b of rows) { const t = b - l.h, from = dn ? l.y : b, to = dn ? t : l.y, m = Math.abs(l.y - b) < Math.abs(l.to) - 2 ? 16 : 5; // к точке возвращается с запасом, чтобы не прыгала; не вышло без пересечений — линии проходят позади чужих подписей
          if (put.some((q) => Math.abs(c - q.c) < z + q.z + m && b + 5 > q.t && t - 5 < q.b || strict && (Math.abs(l.x - q.c) < q.z + 3 && from < q.b && to > q.t || Math.abs(q.x - c) < z + 3 && q.from < b && q.to > t))) continue;
          let go = smooth(2, 34, Math.min(l.x, w - l.x)) * smooth(-10, 14, t); for (const r of near) go *= smooth(-4, 12, Math.max(r.left - c - z, c - z - r.right, r.top - b, t - r.bottom)); return { x: l.x, c, z, t, b, from, to, go }; }
        return { go: -1 };
      };
      let p = find(false); if (p.go < (l.dn ? 0.9 : 0.5)) { const q = find(true); l.dn = q.go > p.go; if (l.dn) p = q; } else l.dn = false; if (p.go < 0) return; put.push(p); l.to = l.y - p.b; l.sh = s; l.go = p.go;
    });
    for (const l of this.labs) {
      if (l.o < 0.02) { l.len = l.to; l.s = l.sh; } l.len = damp(l.len, l.to, 9, dt); l.s = damp(l.s, l.sh, 9, dt); l.o = damp(l.o, l.go, l.go > l.o ? 5 : 11, dt); if (Math.abs(l.o - l.go) < 0.01) l.o = l.go; if (l.o !== l.go || l.o && Math.abs(l.len - l.to) + Math.abs(l.s - l.sh) > 0.3) busy = true;
      l.e.style.visibility = l.p.style.visibility = l.o < 0.02 ? 'hidden' : 'visible'; if (l.o < 0.02) continue; l.e.style.opacity = l.p.style.opacity = l.o; l.e.style.transform = l.p.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px)`; l.p.firstChild.style.transform = `scaleY(${((l.len + l.h / 2) / 100).toFixed(3)})`; l.c.style.transform = `translate(-50%, 0) translate(${l.s.toFixed(1)}px, ${(-l.len).toFixed(1)}px)`; if (l.own) l.c.style.pointerEvents = l.o > 0.4 ? '' : 'none';
    }
    return busy;
  }
}
