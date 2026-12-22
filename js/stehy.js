/* Výšivka: fotka alebo text → nite, ich poradie a reliéf. */
(() => {
  const { clamp, lerp, noise, canvas, texture, T } = SS;
  const NEEDLES = 7;

  /* fotka → najviac 7 farieb nití v hrubej mriežke */
  const digitize = (img, cells) => {
    const max = Math.max(img.width, img.height), w = Math.max(24, Math.round(img.width / max * cells)), h = Math.max(24, Math.round(img.height / max * cells)), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    /* zmenšovanie po poloviciach, nech drobné detaily nezrnia */
    let s = img, W = img.width, H = img.height; while (W > w * 2) { W = Math.round(W / 2); H = Math.round(H / 2); const q = canvas(W, H); q.getContext('2d').drawImage(s, 0, 0, W, H); s = q; } g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, n = w * h, px = new Float32Array(n * 3), on = new Uint8Array(n).fill(1);
    for (let i = 0; i < n; i++) { if (d[i * 4 + 3] < 110) on[i] = 0; const m = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; for (let k = 0; k < 3; k++) px[i * 3 + k] = clamp((m + (d[i * 4 + k] - m) * 1.18 - 128) * 1.1 + 128, 0, 255); }
    /* jednofarebné svetlé pozadie loga sa nevyšíva */
    if (!on.some(v => !v)) {
      const edge = []; for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
      const white = i => d[i * 4] > 236 && d[i * 4 + 1] > 236 && d[i * 4 + 2] > 236;
      if (edge.filter(white).length > edge.length * .93) { const q = edge.filter(white); q.forEach(i => { on[i] = 0; }); while (q.length) { const i = q.pop(), x = i % w; for (const [o, ok] of [[-1, x > 0], [1, x < w - 1], [-w, i >= w], [w, i < n - w]]) if (ok && on[i + o] && white(i + o)) { on[i + o] = 0; q.push(i + o); } } }
    }
    const list = []; for (let i = 0; i < n; i++) if (on[i]) list.push(i); const label = new Int8Array(n).fill(-1); if (!list.length) return { w, h, colors: [], label };
    const dist = (i, m) => { const r = px[i * 3] - m[0], q = px[i * 3 + 1] - m[1], b = px[i * 3 + 2] - m[2]; return r * r * .9 + q * q * 1.5 + b * b * .6; }, at = i => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
    let means = [at(list[Math.floor(list.length / 2)])];
    while (means.length < NEEDLES) { let best = -1, bi = 0; for (let k = 0; k < 900; k++) { const i = list[Math.floor(noise(k + means.length * 917) * list.length)], q = Math.min(...means.map(m => dist(i, m))); if (q > best) { best = q; bi = i; } } if (best < 260) break; means.push(at(bi)); }
    for (let it = 0; it < 12; it++) { const sum = means.map(() => [0, 0, 0, 0]); for (const i of list) { let b = 1e9, l = 0; for (let k = 0; k < means.length; k++) { const q = dist(i, means[k]); if (q < b) { b = q; l = k; } } label[i] = l; const s = sum[l]; s[0] += px[i * 3]; s[1] += px[i * 3 + 1]; s[2] += px[i * 3 + 2]; s[3]++; } means = means.map((m, k) => (sum[k][3] ? sum[k].slice(0, 3).map(v => v / sum[k][3]) : m)); }
    const area = means.map(() => 0), core = means.map(() => 0); for (const i of list) { const l = label[i]; area[l]++; if (label[i - 1] === l && label[i + 1] === l && label[i - w] === l && label[i + w] === l) core[l]++; }
    const keep = means.map((_, l) => area[l] > list.length * .004 && (area[l] > list.length * .08 || core[l] / (area[l] || 1) > .16));
    if (keep.some(Boolean)) for (const i of list) if (!keep[label[i]]) { let b = 1e9; means.forEach((m, k) => { const q = dist(i, m); if (keep[k] && q < b) { b = q; label[i] = k; } }); }
    for (let r = 0; r < 2; r++) { const L = label.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (L[i] < 0) continue; const cnt = {}; let same = 0; for (const o of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) { const v = L[i + o]; if (v === L[i]) same++; if (v >= 0) cnt[v] = (cnt[v] || 0) + 1; } if (same < 3) label[i] = +(Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] ?? label[i]); } }
    return { w, h, colors: means, label };
  };
  /* plochy: riadky stehov, každá farba iným smerom, postupne po súvislých kusoch */
  const fill = (img, W, H, cells) => {
    const { w, h, colors, label } = digitize(img, cells), u = W / w, area = colors.map(() => 0); label.forEach(l => { if (l >= 0) area[l]++; });
    const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : label[(y | 0) * w + (x | 0)]), ANG = [0, .5, -.5, .22, -.22, .75, -.75], out = [];
    colors.map((_, i) => i).filter(i => area[i] > 6).sort((a, b) => area[b] - area[a]).forEach((c, oi) => {
      const a = ANG[oi % ANG.length], dx = Math.cos(a), dy = Math.sin(a), R = Math.ceil(Math.hypot(w, h) / 2), rows = [];
      for (let r = -R; r <= R; r += .92) {
        const off = (Math.round(r / .92) % 3) * 2.5; let from = null;
        for (let t = -R; t <= R + 1; t += .5) {
          const hit = t <= R && get(w / 2 + dx * t - dy * r, h / 2 + dy * t + dx * r) === c; if (hit && from === null) from = t; const brk = hit && t - from >= 1 && Math.abs((t + off + 600) % 7) < .01;
          if (from !== null && (!hit || brk)) { const e = hit ? t : t - .5; rows.push([(w / 2 + dx * (from - .35) - dy * r) * u, (h / 2 + dy * (from - .35) + dx * r) * u, (w / 2 + dx * (e + .35) - dy * r) * u, (h / 2 + dy * (e + .35) + dx * r) * u]); from = hit ? t : null; }
        }
      }
      out.push({ rgb: colors[c], st: rows, w: u * 1.36 });
    });
    return out;
  };
  /* vzdialenosť od okraja písmena */
  const edt = (m, w, h) => {
    const INF = 1e12, f = new Float64Array(w * h); for (let i = 0; i < f.length; i++) f[i] = m[i] ? INF : 0;
    const one = (get, set, n) => { const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); let k = 0; for (let q = 0; q < n; q++) d[q] = get(q); v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (d[q] + q * q - d[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + d[v[k]]); } };
    for (let x = 0; x < w; x++) one(q => f[q * w + x], (q, v) => { f[q * w + x] = v; }, h); for (let y = 0; y < h; y++) one(q => f[y * w + q], (q, v) => { f[y * w + q] = v; }, w); return Float32Array.from(f, Math.sqrt);
  };
  /* písmená: saténový steh, nite idú kolmo na ťah */
  const satin = (img, W, H, th, rgb) => {
    const w = Math.round(W / 2), h = Math.round(H / 2), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 120 ? 1 : 0; for (let x = 0; x < w; x++) m[x] = m[(h - 1) * w + x] = 0; for (let y = 0; y < h; y++) m[y * w] = m[y * w + w - 1] = 0;
    const D = edt(m, w, h), S = D.slice(); for (let r = 0; r < 3; r++) { const q = S.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; S[i] = (q[i] * 4 + q[i - 1] + q[i + 1] + q[i - w] + q[i + w]) / 8; } }
    const V = (x, y) => { x = clamp(x, 0, w - 1.01); y = clamp(y, 0, h - 1.01); const i = x | 0, j = y | 0, f = x - i, k = y - j, o = j * w + i; return lerp(lerp(S[o], S[o + 1], f), lerp(S[o + w], S[o + w + 1], f), k); }, grad = (x, y) => { const a = V(x + 1.6, y) - V(x - 1.6, y), b = V(x, y + 1.6) - V(x, y - 1.6), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    /* obrysy po písmenách zľava doprava */
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1, seen = new Uint8Array(w * h * 4), loops = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && !on(x, y - 1) && !seen[(y * w + x) * 4]) {
      /* obchádzanie hranami pixelov: 0 hore, 1 vpravo, 2 dole, 3 vľavo */
      const P = []; let a = x, b = y, e = 0, n = 0; do { seen[(b * w + a) * 4 + e] = 1; P.push(e === 0 ? [a + .5, b] : e === 1 ? [a + 1, b + .5] : e === 2 ? [a + .5, b + 1] : [a, b + .5]); const [fx, fy, sx, sy] = [[1, 0, 0, -1], [0, 1, 1, 0], [-1, 0, 0, 1], [0, -1, -1, 0]][e]; if (on(a + fx + sx, b + fy + sy)) { a += fx + sx; b += fy + sy; e = (e + 3) % 4; } else if (on(a + fx, b + fy)) { a += fx; b += fy; } else e = (e + 1) % 4; } while ((a !== x || b !== y || e !== 0) && ++n < 60000); if (P.length > 10) loops.push(P);
    }
    /* súvislé písmená */
    const comp = new Int32Array(w * h).fill(-1); let nc = 0; for (let i = 0; i < w * h; i++) if (m[i] && comp[i] < 0) { const q = [i]; comp[i] = nc; while (q.length) { const k = q.pop(); for (const o of [-1, 1, -w, w]) if (m[k + o] && comp[k + o] < 0) { comp[k + o] = nc; q.push(k + o); } } nc++; }
    const done = new Set(), base = id => { let y0 = h, y1 = 0, x0 = w, x1 = 0; for (let i = 0; i < w * h; i++) if (comp[i] === id) { const x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const R = []; for (let y = y0 + 1; y <= y1; y += th / 2 * .72) { let a = -1; for (let x = x0; x <= x1 + 1; x++) { const on1 = comp[(y | 0) * w + x] === id; if (on1 && a < 0) a = x; if (a >= 0 && (!on1 || x - a > 14)) { if (x - a > 1.5) R.push([(a + .6) * 2, y * 2, (x - .6) * 2, y * 2]); a = on1 ? x : -1; } } } return R; };
    /* poradie: najprv písmeno viac vľavo, diery hneď po ňom */
    const bb = l => { let x0 = 1e9, x1 = -1e9; for (const p of l) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); } return [x0, x1]; }, B = loops.map(l => ({ l, b: bb(l) })).sort((p, q) => (p.b[0] + p.b[1]) - (q.b[0] + q.b[1])), st = [], step = th / 2 * .80, Lm = Math.max(26, h * .30);
    for (const { l } of B) { const n = l.length, id = (() => { for (const p of l) for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1]]) { const v = comp[(p[1] + b | 0) * w + (p[0] + a | 0)]; if (v >= 0) return v; } return -1; })(); if (id >= 0 && !done.has(id)) { done.add(id); st.push(...base(id)); } const sm = l.map((_, i) => { let x = 0, y = 0; for (let k = -3; k <= 3; k++) { const p = l[(i + k + n) % n]; x += p[0]; y += p[1]; } return [x / 7, y / 7]; }); let acc = 0; for (let i = 0; i < n; i++) { const p = sm[i], q = sm[(i + 1) % n], len = Math.hypot(q[0] - p[0], q[1] - p[1]); acc += len; if (acc < step) continue; acc -= step; const [gx, gy] = grad(p[0], p[1]); let t = 1.2, top = 0; const [x0, y0] = p; for (; t < Lm; t += .8) { const X = x0 + gx * t, Y = y0 + gy * t; if (!on(X | 0, Y | 0)) break; top = Math.max(top, V(X, Y)); } if (t >= Lm) { t = top + 2; } if (t > 2) st.push([(x0 - gx * .4) * 2, (y0 - gy * .4) * 2, (x0 + gx * (t + .2)) * 2, (y0 + gy * (t + .2)) * 2]); } }
    return [{ rgb, st, w: th }];
  };

  /* nakreslí farbu, výšku a poradie nití; o = { text, rgb, cm } */
  const plan = (img, o = {}) => {
    const R = Math.max(img.width, img.height), SZ = 1024, k = SZ / R, W = Math.round(img.width * k), H = Math.round(img.height * k), blocks = o.text ? satin(img, W, H, clamp(SZ / (o.cm || 20) * .085, 5, 11), o.rgb) : fill(img, W, H, o.cells || 168), all = []; blocks.forEach((b, bi) => b.st.forEach(s => all.push([s, b, bi])));
    if (!all.length) return null; const A = canvas(W, H), B = canvas(W, H), C = canvas(W, H), a = A.getContext('2d'), b = B.getContext('2d'), c = C.getContext('2d'); a.lineCap = b.lineCap = c.lineCap = 'round'; b.fillStyle = '#000'; b.fillRect(0, 0, W, H); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); const N = all.length, ln = (g, x1, y1, x2, y2, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    all.forEach(([[x1, y1, x2, y2], bl, bi], i) => {
      const w = bl.w, l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l, ny = (x2 - x1) / l, up = ny > 0 ? -1 : 1, q = w * .22 * up, an = Math.atan2(y2 - y1, x2 - x1), sh = .86 + .26 * Math.pow(Math.abs(Math.sin(an + .62)), 1.6), j = (noise(i) - .5) * 16, rgb = bl.rgb.map(v => clamp(v * sh + j + 5, 0, 255)), css = f => `rgb(${rgb.map(v => clamp(f(v), 0, 255) | 0)})`;
      ln(a, x1, y1, x2, y2, w, css(v => v * .62)); ln(a, x1 + nx * q * .4, y1 + ny * q * .4, x2 + nx * q * .4, y2 + ny * q * .4, w * .66, css(v => v)); const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, e = .32; ln(a, lerp(mx, x1, e * 1.7) + nx * q, lerp(my, y1, e * 1.7) + ny * q, lerp(mx, x2, e * 1.7) + nx * q, lerp(my, y2, e * 1.7) + ny * q, w * .2, css(v => v + 20 + (255 - v) * .20));
      ln(b, x1, y1, x2, y2, w, '#6a6a6a'); ln(b, lerp(mx, x1, .86), lerp(my, y1, .86), lerp(mx, x2, .86), lerp(my, y2, .86), w * .62, '#b4b4b4'); ln(b, lerp(mx, x1, .6), lerp(my, y1, .6), lerp(mx, x2, .6), lerp(my, y2, .6), w * .28, '#f2f2f2');
      const t = Math.round(i / N * 65000); ln(c, x1, y1, x2, y2, w * 1.02, `rgb(${t >> 8},${t & 255},255)`); void bi;
    });
    /* dráha ihly: vyhladená, aby sa rámik hýbal pokojne */
    const M = 420, X = new Float32Array(M), Y = new Float32Array(M), K = new Uint8Array(M); for (let i = 0; i < M; i++) { const [s, , bi] = all[Math.min(N - 1, Math.floor(i / (M - 1) * (N - 1)))]; X[i] = (s[0] + s[2]) / 2 / W - .5; Y[i] = .5 - (s[1] + s[3]) / 2 / H; K[i] = bi; }
    for (let r = 0; r < 14; r++) for (const Z of [X, Y]) { const q = Z.slice(); for (let i = 0; i < M; i++) Z[i] = (q[Math.max(0, i - 1)] + 2 * q[i] + q[Math.min(M - 1, i + 1)]) / 4; }
    const nz = texture(B, false), od = texture(C, false); od.minFilter = od.magFilter = T.NearestFilter; od.generateMipmaps = false;
    return { cv: A, tex: texture(A), nit: nz, ord: od, stitches: N, colors: blocks.map(q => q.rgb.map(Math.round)), path: t => { const v = clamp(t) * (M - 1), i = Math.min(M - 2, v | 0), f = v - i; return [lerp(X[i], X[i + 1], f), lerp(Y[i], Y[i + 1], f), K[i]]; }, free() { this.tex.dispose(); this.nit.dispose(); this.ord.dispose(); } };
  };
  SS.stehy = { plan };
})();
