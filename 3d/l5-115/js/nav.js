// Где можно ходить: сетка 5 см из чертежа и мебели, поиск пути и сглаживание
export class Nav {
  constructor(n) { Object.assign(this, n); const d = atob(n.bits); this.f = new Uint8Array(n.nx * n.ny); for (let i = 0; i < this.f.length; i++) this.f[i] = (d.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1; }
  ij(x, y) { return [Math.floor((x - this.x0) / this.g), Math.floor((y - this.y0) / this.g)]; }
  xy(i, j) { return [this.x0 + (i + 0.5) * this.g, this.y0 + (j + 0.5) * this.g]; }
  ok(x, y) { const [i, j] = this.ij(x, y); return i >= 0 && j >= 0 && i < this.nx && j < this.ny && this.f[j * this.nx + i] === 1; }
  near(x, y, max = 1.4) {
    if (this.ok(x, y)) return [x, y]; const [a, b] = this.ij(x, y); let best = null, bd = 1e9; const R = Math.ceil(max / this.g);
    for (let j = Math.max(0, b - R); j <= Math.min(this.ny - 1, b + R); j++) for (let i = Math.max(0, a - R); i <= Math.min(this.nx - 1, a + R); i++) if (this.f[j * this.nx + i]) { const d = (i - a) ** 2 + (j - b) ** 2; if (d < bd) { bd = d; best = [i, j]; } } return best && this.xy(...best);
  }
  line(x0, y0, x1, y1) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / (this.g * 0.5)); for (let k = 0; k <= n; k++) { const t = n ? k / n : 0; if (!this.ok(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false; } return true; }
  path(x0, y0, x1, y1) {
    const s = this.near(x0, y0), e = this.near(x1, y1); if (!s || !e) return null; if (this.line(...s, ...e)) return [s, e]; const { nx, ny, f } = this, [si, sj] = this.ij(...s), [ei, ej] = this.ij(...e), N = nx * ny, G = new Float64Array(N).fill(1e9), Z = new Uint8Array(N), P = new Int32Array(N).fill(-1), H = []; const h = (i, j) => Math.hypot(i - ei, j - ej);
    const push = (c, p) => { H.push([p, c]); let k = H.length - 1; while (k) { const q = (k - 1) >> 1; if (H[q][0] <= H[k][0]) break; [H[q], H[k]] = [H[k], H[q]]; k = q; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let k = 0; for (;;) { let a = 2 * k + 1; if (a >= H.length) break; if (a + 1 < H.length && H[a + 1][0] < H[a][0]) a++; if (H[k][0] <= H[a][0]) break; [H[a], H[k]] = [H[k], H[a]]; k = a; } } return r[1]; };
    if (!this.pen) { this.pen = new Float32Array(N); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let c = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= ny || !f[v * nx + u]) c++; } this.pen[j * nx + i] = c / 49 * 1.6; } } // держаться подальше от стен
    const st = sj * nx + si, en = ej * nx + ei; G[st] = 0; push(st, 0); while (H.length) { const c = pop(); if (c === en) break; if (Z[c]) continue; Z[c] = 1; const i = c % nx, j = (c / nx) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= ny) continue; const q = v * nx + u; if (Z[q] || !f[q] || (a && b && (!f[j * nx + u] || !f[v * nx + i]))) continue; const g = G[c] + Math.hypot(a, b) * (1 + this.pen[q]); if (g < G[q]) { G[q] = g; P[q] = c; push(q, g + h(u, v)); } } }
    if (P[en] < 0 && en !== st) return null; const r = []; for (let c = en; c >= 0; c = P[c]) r.push(this.xy(c % nx, (c / nx) | 0)); r.reverse(); const o = [s]; let k = 0; while (k < r.length - 1) { let m = Math.min(r.length - 1, k + 60); while (m > k + 1 && !this.line(...r[k], ...r[m])) m--; o.push(r[m]); k = m; } o[o.length - 1] = e; return o;
  }
  /** Скольжение вдоль стен. */
  slide(x, y, dx, dy) { if (!this.ok(x, y)) { const q = this.near(x, y, 0.5); if (q) [x, y] = q; } if (this.ok(x + dx, y + dy)) return [x + dx, y + dy]; if (this.ok(x + dx, y)) return [x + dx, y]; if (this.ok(x, y + dy)) return [x, y + dy]; return [x, y]; }
}
/** Ломаная → плавная кривая с равным шагом. */
export function smooth(pts, step = 0.04) {
  if (pts.length < 2) return pts; const q = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)); for (let k = 0; k < n; k++) q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } q.push(pts.at(-1));
  for (let it = 0; it < 14; it++) { const p = q.map((v) => v.slice()); for (let i = 1; i < q.length - 1; i++) { const w = Math.min(6, i, q.length - 1 - i); let x = 0, y = 0; for (let k = -w; k <= w; k++) { x += p[i + k][0]; y += p[i + k][1]; } q[i][0] = x / (2 * w + 1); q[i][1] = y / (2 * w + 1); } } return q;
}
