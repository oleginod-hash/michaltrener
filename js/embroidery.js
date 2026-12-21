/* Vyšívanie. Fólia s fotkou priletí na látku v ráme ako šablóna, stroj podľa nej šije niť po niti,
   fólia sa pod stehmi stráca a hotová výšivka sa presunie na výrobok. */
(() => {
  const T = THREE, { clamp, lerp, seg, ease, smooth, noise, AZ, at, mat, paint, put, box, cyl, profile, rod, live, decal, wordmark, texture, canvas, pose, fly } = SS;
  const NEEDLES = 9, S = 1024, FIELD = .5, CELLS = 176;
  const BED = .92, HOOP = 1.012, NZ = .24, SP = .043, LIFT = .26, DY = LIFT - .775;
  const EXPO = 1, LAND = 2.4, SEW0 = 2.5, SEW = 13, CHANGE = .26;

  /* ---------- fotka -> nite ---------- */
  const digitize = img => {
    const max = Math.max(img.width, img.height), w = Math.max(24, Math.round(img.width / max * CELLS)), h = Math.max(24, Math.round(img.height / max * CELLS));
    const c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, n = w * h;
    const px = new Float32Array(n * 3), on = new Uint8Array(n).fill(1);
    for (let i = 0; i < n; i++) {
      if (d[i * 4 + 3] < 110) on[i] = 0;
      for (let k = 0; k < 3; k++) px[i * 3 + k] = clamp((d[i * 4 + k] / 255 - .5) * 1.12 + .5) * 255;
    }
    /* jednofarebné svetlé pozadie loga sa nevyšíva, ostane látka */
    const alpha = on.some(v => !v);
    let cut = alpha;
    if (!alpha) {
      const edge = [];
      for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
      for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
      const white = i => d[i * 4] > 236 && d[i * 4 + 1] > 236 && d[i * 4 + 2] > 236;
      if (edge.filter(white).length > edge.length * .93) {
        cut = true;
        const q = edge.filter(white); q.forEach(i => { on[i] = 0; });
        while (q.length) { const i = q.pop(), x = i % w; [[-1, x > 0], [1, x < w - 1], [-w, i >= w], [w, i < n - w]].forEach(([o, ok]) => { if (ok && on[i + o] && white(i + o)) { on[i + o] = 0; q.push(i + o); } }); }
      }
    }
    /* výber farieb nití (k-means) */
    const list = []; for (let i = 0; i < n; i++) if (on[i]) list.push(i);
    if (!list.length) return { w, h, colors: [[255, 80, 0]], label: new Int8Array(n).fill(-1), cut };
    const dist = (i, m) => { const r = px[i * 3] - m[0], q = px[i * 3 + 1] - m[1], b = px[i * 3 + 2] - m[2]; return r * r * .9 + q * q * 1.5 + b * b * .6; };
    const at = i => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
    let means = [at(list[Math.floor(list.length / 2)])];
    while (means.length < NEEDLES) {
      let best = -1, bi = 0;
      for (let k = 0; k < 900; k++) { const i = list[Math.floor(noise(k + means.length * 917) * list.length)], q = Math.min(...means.map(m => dist(i, m))); if (q > best) { best = q; bi = i; } }
      if (best < 260) break;
      means.push(at(bi));
    }
    const label = new Int8Array(n).fill(-1);
    for (let it = 0; it < 12; it++) {
      const sum = means.map(() => [0, 0, 0, 0]);
      for (const i of list) {
        let b = 1e9, l = 0; means.forEach((m, k) => { const q = dist(i, m); if (q < b) { b = q; l = k; } });
        label[i] = l; const s = sum[l]; s[0] += px[i * 3]; s[1] += px[i * 3 + 1]; s[2] += px[i * 3 + 2]; s[3]++;
      }
      means = means.map((m, k) => (sum[k][3] ? sum[k].slice(0, 3).map(v => v / sum[k][3]) : m));
    }
    /* farby, ktoré vznikli len rozmazaním hrán, nahradí najbližšia skutočná niť */
    const area = means.map(() => 0), core = means.map(() => 0);
    for (const i of list) { const l = label[i]; area[l]++; if (label[i - 1] === l && label[i + 1] === l && label[i - w] === l && label[i + w] === l) core[l]++; }
    const keep = means.map((_, l) => area[l] > list.length * .004 && (area[l] > list.length * .08 || core[l] / (area[l] || 1) > .16));
    if (keep.some(Boolean)) for (const i of list) if (!keep[label[i]]) {
      let b = 1e9; means.forEach((m, k) => { const q = dist(i, m); if (keep[k] && q < b) { b = q; label[i] = k; } });
    }
    /* osamotené body splynú s okolím, niť sa na ne neoplatí */
    const L = label.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if (L[i] < 0) continue;
      const cnt = {}; let same = 0;
      for (const o of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) { const v = L[i + o]; if (v === L[i]) same++; if (v >= 0) cnt[v] = (cnt[v] || 0) + 1; }
      if (same < 2) label[i] = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a])[0] ?? label[i];
    }
    return { w, h, colors: means, label, cut };
  };

  const plan = img => {
    const { w, h, colors, label, cut } = digitize(img);
    const area = colors.map(() => 0); label.forEach(l => { if (l >= 0) area[l]++; });
    const order = colors.map((_, i) => i).filter(i => area[i] > 6).sort((a, b) => area[b] - area[a]);
    const u = Math.min(S * .93 / Math.max(w, h), S * 1.14 / Math.hypot(w, h)), ox = (S - w * u) / 2, oy = (S - h * u) / 2;
    const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : label[(y | 0) * w + (x | 0)]);
    const blocks = [], ANG = [0, .5, -.5, .22, -.22, .75, -.75, .1, -.35];
    order.forEach((c, oi) => {
      const st = [], a = ANG[oi % ANG.length], dx = Math.cos(a), dy = Math.sin(a), R = Math.ceil(Math.hypot(w, h) / 2), LEN = 7;
      let flip = 0;
      for (let r = -R; r <= R; r += .92) {
        const row = [], off = (Math.round(r / .92) % 3) * 2.5;
        let from = null;
        for (let t = -R; t <= R + 1; t += .5) {
          const x = w / 2 + dx * t - dy * r, y = h / 2 + dy * t + dx * r, hit = t <= R && get(x, y) === c;
          if (hit && from === null) from = t;
          const brk = hit && t - from >= 1 && Math.abs((t + off + 600) % LEN) < .01;
          if (from !== null && (!hit || brk)) {
            const e = hit ? t : t - .5;
            row.push([w / 2 + dx * (from - .35) - dy * r, h / 2 + dy * (from - .35) + dx * r, w / 2 + dx * (e + .35) - dy * r, h / 2 + dy * (e + .35) + dx * r]);
            from = hit ? t : null;
          }
        }
        if (row.length) { if (flip++ % 2) row.reverse(); row.forEach(s => st.push(s)); }
      }
      blocks.push({ rgb: colors[c], st: st.map(s => [ox + s[0] * u, oy + s[1] * u, ox + s[2] * u, oy + s[3] * u]), width: u * 1.32 });
    });
    /* obšitý okraj nášivky */
    if (!cut) {
      const st = [], m = u * 1.2, W = w * u + 2 * m, H = h * u + 2 * m, r = Math.min(W, H) * .012, x0 = ox - m, y0 = oy - m, step = 3.3, wd = 14;
      const side = (x, y, dx, dy, l) => { for (let t = 0; t < l; t += step) st.push([x + dx * t + dy * wd, y + dy * t - dx * wd, x + dx * (t + 1) - dy * wd, y + dy * (t + 1) + dx * wd]); };
      const arc = (x, y, a) => { for (let t = 0; t < 1; t += step / (r * 1.57 + 8)) { const q = a + t * Math.PI / 2, co = Math.cos(q), si = Math.sin(q); st.push([x + co * (r + wd), y + si * (r + wd), x + co * Math.max(0, r - wd), y + si * Math.max(0, r - wd)]); } };
      side(x0 + r, y0, 1, 0, W - 2 * r); arc(x0 + W - r, y0 + r, -Math.PI / 2);
      side(x0 + W, y0 + r, 0, 1, H - 2 * r); arc(x0 + W - r, y0 + H - r, 0);
      side(x0 + W - r, y0 + H, -1, 0, W - 2 * r); arc(x0 + r, y0 + H - r, Math.PI / 2);
      side(x0, y0 + H - r, 0, -1, H - 2 * r); arc(x0 + r, y0 + r, Math.PI);
      blocks.push({ rgb: [240, 108, 46], st, width: 5.2, border: true, clip: [x0, y0, W, H, r] });
    }
    blocks.size = [w * u / S, h * u / S];
    return blocks;
  };

  const drawStitch = (g, s, rgb, width, i) => {
    const j = (noise(i) - .5) * 20, c = rgb.map(v => clamp(v + j, 0, 255) | 0), [x1, y1, x2, y2] = s;
    const nx = -(y2 - y1), ny = x2 - x1, l = Math.hypot(nx, ny) || 1, up = ny / l > 0 ? -1 : 1, q = width * .24 * up;
    const ln = (o, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1 + nx / l * o, y1 + ny / l * o); g.lineTo(x2 + nx / l * o, y2 + ny / l * o); g.stroke(); };
    ln(0, width, `rgb(${c.map(v => v * .7 | 0)})`);
    ln(q * .4, width * .66, `rgb(${c})`);
    ln(q, width * .2, `rgb(${c.map(v => Math.min(255, v + 30 + (255 - v) * .16) | 0)})`);
  };

  const threads = blocks => blocks.map(b => `rgb(${b.rgb.map(v => Math.round(v)).join(',')})`);
  const drawAll = (g, blocks) => { g.lineCap = 'round'; blocks.forEach(b => b.st.forEach((s, i) => drawStitch(g, s, b.rgb, b.width, i))); };

  /* ---------- výrobky ---------- */
  const cap = () => {
    const g = new T.Group(), c = canvas(1024, 512), x = c.getContext('2d');
    x.fillStyle = '#fffaf5'; x.fillRect(0, 0, 1024, 512);
    x.setLineDash([8, 5]); x.lineWidth = 2; x.strokeStyle = 'rgba(40,34,60,.35)';
    for (let i = 0; i < 6; i++) { const X = 1024 * i / 6 + 1024 * .0833; [-7, 7].forEach(o => { x.beginPath(); x.moveTo(X + o, 0); x.lineTo(X + o, 512); x.stroke(); }); x.setLineDash([]); x.beginPath(); x.moveTo(X, 0); x.lineTo(X, 512); x.stroke(); x.setLineDash([8, 5]); }
    [470, 480].forEach(y => { x.beginPath(); x.moveTo(0, y); x.lineTo(1024, y); x.stroke(); });
    const m = new T.MeshPhysicalMaterial({ map: texture(c), roughness: .92, specularIntensity: .2, side: T.DoubleSide }), R = .2;
    const dome = new T.SphereGeometry(R, 72, 36, 0, Math.PI * 2, 0, Math.PI * .53), p = dome.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), front = smooth(Z / R); p.setXYZ(i, X * .93, Y * (.86 + .13 * front), Z * 1.1 + front * .008); }
    dome.computeVertexNormals(); put(dome, m, 0, 0, 0, g);
    const o = SS.orange(0xf0743a, .85, .2); cyl(.013, .012, o, 0, R * .92, 0, g, 'y', .015);
    /* šilt */
    const N = 48, M = 12, brim = (dy, mt) => {
      const P = [], I = [];
      for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
        const u = i / N * 2 - 1, a = u * 1.12, v = j / M, w = Math.pow(Math.cos(u * Math.PI / 2 * .97), .55), ix = Math.sin(a) * R * .925, iz = Math.cos(a) * R * 1.12, ox = Math.sin(a * .86) * R * 1.08;
        const X = lerp(ix, ox, v * w), Z = iz + v * w * .165; P.push(X, -.014 + dy - 1.35 * X * X * (.35 + v) - v * .022, Z);
      }
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); put(geo, mt, 0, 0, 0, g);
      return P.slice(M * (N + 1) * 3);
    };
    o.side = T.DoubleSide;
    const edge = brim(.004, o); brim(-.004, o);
    const e = []; for (let i = 0; i <= N; i += 2) e.push([edge[i * 3], edge[i * 3 + 1] - .004, edge[i * 3 + 2]]); SS.tube(e, .0052, o, g, 90);
    return { kind: 'siltovka', group: g, tilt: .1, on: { x: 0, y: .098, z: .2035, rx: -.55, s: .3, bend: 1.62, round: .95 }, stand: .42 };
  };
  const patch = () => {
    const g = new T.Group(), k = paint(0xfffaf5, .9, { specularIntensity: .15 });
    box(.62, .62, .03, k, 0, .31, -.03, g, .001); box(.62, .02, .16, k, 0, .01, .04, g, .001);
    return { kind: 'nasivka', group: g, on: { x: 0, y: .325, z: -.0135, rx: 0, s: 1, bend: 0 }, stand: .3 };
  };

  class Embroidery extends SS.Set3 {
    constructor(theme) {
      super(theme);
      this.key = 'vysivanie'; this.theme = theme;
      this.build(); SS.weld(this.b);
      const mk = new SS.Garment('mikina'), P = mk.print;
      this.products = [cap(), { kind: 'mikina', group: mk.group, on: { x: 0, y: P.y, z: .034, rx: 0, s: .5, bend: .25 } }, patch()];
      this.products.forEach((p, i) => { p.group.visible = !i; this.group.add(p.group); });
      this.riser = this.block(.5, 1, .5, 0, 0);
      this.layout(false);
    }

    layout(tall) {
      this.tall = tall;
      this.home = tall ? pose(at(-.6, 1.74, .1), 0, AZ + .16, 0, .82) : pose(at(-1.28, .98, .12), 0, AZ + .24, 0, 1);
      this.products.forEach(o => {
        const s = o.kind === 'siltovka' ? (tall ? 1.15 : 1.35) : o.kind === 'mikina' ? (tall ? .92 : 1.12) : tall ? .82 : 1.05, r = tall ? .56 : 1.24;
        const y = o.kind === 'mikina' ? (tall ? 1.8 : .98) : o.kind === 'siltovka' ? (tall ? 1.6 : .74) : tall ? 1.36 : .5;
        o.at = pose(at(r, y, tall ? (o.kind === 'mikina' ? -.2 : -.95) : .12), 0, AZ - (o.kind === 'siltovka' ? .16 : .24), 0, s);
        fly(o.group, o.at, o.at, 0);
        o.base = y - (o.kind === 'siltovka' ? .03 : 0);
      });
      const b = this.product; this.setRiser(b); this.update(this.t);
    }
    setRiser(o) {
      this.riser.visible = o.kind !== 'mikina';
      const w = o.kind === 'siltovka' ? .92 : 1.36; this.riser.scale.set(w, o.base, w * (o.kind === 'siltovka' ? 1 : .55));
      this.riser.position.set(o.at.p.x, o.base / 2, o.at.p.z); this.riser.rotation.y = AZ - .24;
    }
    pick(i) { super.pick(i); this.setRiser(this.product); }

    build() {
      const g = this.group, b = this.b = new T.Group(); b.position.y = DY; g.add(b);
      const white = paint(0xfffaf5, .4, { clearcoat: .4, clearcoatRoughness: .3 }), shade = paint(0xf1e8e0, .5), dark = mat(0x23252e, .5, .2), black = mat(0x15161c, .5),
        steel = this.steel, orange = SS.orange(this.theme.accent), grey = mat(0xa9acb8, .34, .8);
      this.block(1.16, LIFT, 1.4, 0, -.14); this.contact(1.16, 1.4, 0, -.14);
      box(.9, .055, .98, white, 0, .8, -.3, b, .004); this.contact(.95, 1.02, 0, -.3, LIFT + .002, 0, .7, 0x7a2c10);

      /* telo: stĺp a horné rameno v tvare C */
      profile([[-.78, .82], [-.78, 1.62], [-.72, 1.7], [.06, 1.7], [.1, 1.66], [.1, 1.42], [-.3, 1.4], [-.4, 1.34], [-.42, 1.2], [-.42, .82]], .34, white, 0, b, .008);
      box(.36, .1, .5, shade, 0, .87, -.55, b, .02);
      box(.344, .02, .8, orange, 0, 1.585, -.33, b, .004);
      const lg = decal(.5, .085, wordmark('#24389c'), .1735, 1.49, -.34, b, 1100); lg.rotation.y = Math.PI / 2;

      /* spodné rameno s chapačom a stehovou doskou */
      box(.1, .075, .82, white, 0, BED + .012, -.04, b, .01);
      box(.075, .008, .1, steel, 0, BED + .052, NZ, b, .003);
      cyl(.006, .004, black, 0, BED + .057, NZ, b);

      /* pantograf: priečny nosník a ramená rámu */
      box(1.02, .05, .09, dark, 0, BED + .06, -.36, b, .012);
      box(1.0, .012, .02, steel, 0, BED + .09, -.33, b, .003);
      const pan = this.pan = new T.Group(); b.add(pan);

      /* rám s látkou */
      const hp = this.hoop = new T.Group(); b.add(hp);
      const ring = (R, r, m, y) => { const o = put(new T.TorusGeometry(R, r, 14, 90).rotateX(Math.PI / 2), m, 0, y, 0, hp); return o; };
      ring(.352, .0135, white, .006); ring(.334, .0075, orange, .012);
      box(.05, .035, .036, white, 0, .004, .375, hp, .008); cyl(.009, .075, steel, 0, .006, .392, hp, 'x'); cyl(.016, .02, black, .045, .006, .392, hp, 'x');
      this.arms = [-1, 1].map(s => {
        box(.03, .014, .1, dark, s * .375, .004, 0, hp, .004);
        cyl(.014, .012, orange, s * .378, .016, -.02, hp); cyl(.014, .012, orange, s * .378, .016, .025, hp);
        const a = live(box(.03, .014, .5, steel, s * .392, HOOP, 0, pan, .003));
        return a;
      });
      this.carr = box(.86, .032, .07, white, 0, BED + .092, -.36, pan, .01);

      const weave = canvas(64, 64), wg = weave.getContext('2d');
      wg.fillStyle = '#fffaf5'; wg.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { wg.fillStyle = (x + y) % 2 ? 'rgba(120,108,96,.20)' : 'rgba(255,255,255,.7)'; wg.fillRect(x * 4, y * 4, 3.4, 3.4); }
      const wt = texture(weave); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(34, 34);
      const cg = new T.PlaneGeometry(1.02, 1.02, 72, 72).rotateX(-Math.PI / 2), p = cg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const sx = p.getX(i), sz = p.getZ(i), q = Math.max(Math.abs(sx), Math.abs(sz)) / (Math.hypot(sx, sz) || 1) * 1.06, x = sx * q, z = sz * q, r = Math.hypot(x, z), a = Math.atan2(z, x), o = Math.max(0, r - .35);
        const fall = 1 - Math.exp(-o * 5), k = r > .35 ? (.35 + o * (1 - .35 * fall)) / r : 1;
        p.setXYZ(i, x * k, .004 - fall * .135 * (1 + .22 * Math.sin(a * 7 + 1)) + (o ? Math.sin(a * 11) * .012 * fall : 0), z * k);
      }
      cg.computeVertexNormals();
      const cloth = put(cg, new T.MeshStandardMaterial({ map: wt, roughness: .95, side: T.DoubleSide }), 0, 0, 0, hp);
      this.cloth = cloth;
      this.c = canvas(S, S); this.g = this.c.getContext('2d');
      const eg = new T.PlaneGeometry(FIELD, FIELD, 30, 30);
      this.art = live(put(eg, new T.MeshPhysicalMaterial({ map: texture(this.c), transparent: true, roughness: .72, specularIntensity: .25, color: 0xe2dfe4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, alphaTest: .02 }), 0, 0, 0, this.group));
      this.art.castShadow = false; this.art.renderOrder = 2;
      this.flat = eg.attributes.position.array.slice();

      /* ihlová hlava, pri zmene farby sa celá posunie */
      const n = this.head = new T.Group(); b.add(n);
      const W = NEEDLES * SP + .05;
      profile([[.1, 1.3], [.1, 1.72], [.24, 1.72], [.285, 1.66], [.285, 1.4], [.26, 1.3]], W, white, 0, n, .012);
      box(W - .03, .15, .006, dark, 0, 1.47, .288, n, .003);
      box(W + .004, .016, .19, orange, 0, 1.328, .19, n, .004);
      this.cones = []; this.up = []; this.down = []; this.levers = []; this.bars = [];
      const X = i => (i - (NEEDLES - 1) / 2) * SP; this.X = X;
      for (let i = 0; i < NEEDLES; i++) {
        const nx = X(i);
        this.bars.push(live(cyl(.0062, .13, steel, nx, 1.25, NZ, n)), live(cyl(.0022, .07, steel, nx, 1.155, NZ, n, 'y', .0008, 8)));
        const lv = live(box(.007, .035, .018, steel, nx, 1.5, .294, n, .002)); this.levers.push(lv);
        const tm = mat(0xffffff, .55);
        cyl(.011, .014, tm, nx, 1.425, .296, n, 'z');
        this.down.push(rod(.0021, tm, b)); this.up.push(rod(.0019, tm, b), rod(.0019, tm, b));
        /* kužele s niťami na stojane */
        const row = i % 2, cx = (i - (NEEDLES - 1) / 2) * .085, cz = -.48 - row * .14;
        const spool = put(new T.CylinderGeometry(.018, .036, .115, 26), tm, cx, 1.79, cz, b);
        cyl(.039, .008, black, cx, 1.729, cz, b); cyl(.009, .135, shade, cx, 1.795, cz, b);
        this.cones.push({ m: tm, spool, tip: new T.Vector3(cx, 1.85, cz), guide: new T.Vector3((i - (NEEDLES - 1) / 2) * .066, 2.02, -.3) });
      }
      this.foot = box(.02, .006, .026, steel, 0, HOOP + .02, NZ, b, .002);
      cyl(.004, .3, steel, 0, HOOP + .17, NZ - .035, b);
      box(.8, .016, .34, shade, 0, 1.718, -.55, b, .006);
      [-.33, .33].forEach(x => cyl(.008, .33, steel, x, 1.86, -.3, b));
      cyl(.0075, .7, steel, 0, 2.02, -.3, b, 'x');

      /* ovládací panel */
      const pn = new T.Group(); pn.position.set(.43, 1.36, .04); pn.rotation.set(-.22, .42, 0); b.add(pn);
      box(.035, .035, .26, grey, .3, 1.36, -.12, b, .008);
      const pn2 = box(.29, .21, .03, white, 0, 0, 0, pn, .003); pn2.receiveShadow = false;
      box(.262, .182, .004, black, 0, 0, .015, pn, .002);
      this.screen = decal(.25, .17, () => {}, 0, 0, .0182, pn, 500);
      this.screen.material.emissive = new T.Color(0xffffff); this.screen.material.emissiveMap = this.screen.material.map; this.screen.material.emissiveIntensity = .55;
      this.pos = new T.Vector2();
    }

    prepare() {
      const blocks = this.blocks = plan(this.img);
      this.total = blocks.reduce((a, b) => a + b.st.length, 0);
      const work = SEW - CHANGE * blocks.length; let t = SEW0;
      blocks.forEach(b => { b.t0 = t + CHANGE; b.t1 = b.t0 + work * b.st.length / this.total; t = b.t1; });
      this.end = t; this.duration = t + 3;
      this.palette = threads(blocks);
      this.cones.forEach((c, i) => c.m.color.set(this.palette[i] || '#e9dfd6'));
      this.reset();
    }
    reset() { this.g.clearRect(0, 0, S, S); this.g.lineCap = 'round'; this.done = 0; this.art.material.map.needsUpdate = true; this.pos.set(0, 0); this.sent = -1; }

    update(t) {
      if (!this.img) return;
      const { blocks, g } = this, F = this.foil, E = this.end;
      let want = 0, bi = 0;
      blocks.forEach((b, i) => { want += Math.round(b.st.length * seg(t, b.t0, b.t1)); if (t >= b.t0 - CHANGE) bi = i; });
      if (want < this.done) this.reset();
      if (want > this.done) {
        let base = 0, sx = 0, sy = 0, cnt = 0;
        for (const b of blocks) {
          const a = Math.max(0, this.done - base), e = Math.min(b.st.length, want - base);
          for (let i = a; i < e; i++) { drawStitch(g, b.st[i], b.rgb, b.width, i); if (i > e - 26) { sx += b.st[i][2]; sy += b.st[i][3]; cnt++; } }
          base += b.st.length;
        }
        this.done = want; this.fresh = true;
        if (cnt) this.goal = [(sx / cnt / S - .5) * FIELD, (sy / cnt / S - .5) * FIELD];
      }
      if (this.fresh && (!this.playing || want === this.total || Math.abs(t - this.sent) > .032)) { this.art.material.map.needsUpdate = true; this.fresh = false; this.sent = t; }

      const b = blocks[bi], sewing = t >= b.t0 && t < b.t1, out = ease(seg(t, E + .1, E + 1.1)), back = ease(seg(t, E + 1.7, this.duration));
      const tg = this.goal || [0, 0], k = this.playing ? .22 : 1;
      this.pos.x = lerp(this.pos.x, t < SEW0 ? 0 : tg[0], k); this.pos.y = lerp(this.pos.y, t < SEW0 ? 0 : tg[1], k); if (t < SEW0) this.goal = null;
      const intro = 1 - ease(seg(t, LAND - .1, SEW0 + .5)), free = Math.max(intro, out);
      const hx = lerp(-this.pos.x + (sewing ? Math.sin(t * 53) * .004 : 0), 0, free), hz = lerp(NZ - this.pos.y + (sewing ? Math.cos(t * 47) * .003 : 0), NZ + .36, free);
      this.hoop.position.set(hx, HOOP, hz);
      this.pan.position.x = hx; this.arms.forEach(a => { a.position.z = (hz - .33) / 2; a.scale.z = Math.max(.1, (hz + .33) / .5); });

      /* výšivka: počas šitia na látke, potom letí na výrobok */
      const P = this.product, o = P.on, art = this.art, on = pose(new T.Vector3(hx, HOOP + DY + .0065, hz), -Math.PI / 2), G = P.group; G.updateMatrix();
      const loc = pose(new T.Vector3(o.x, o.y, o.z), o.rx), dst = { p: loc.p.applyMatrix4(G.matrix), q: G.quaternion.clone().multiply(loc.q), s: o.s * G.scale.x };
      const fl = ease(seg(t, E + .7, E + 2.4)); fly(art, on, dst, fl, .42); art.castShadow = fl > .02 && fl < .98;
      const bend = o.bend * smooth(fl * 1.3 - .3) + Math.sin(fl * Math.PI) * .5;
      if (bend !== this.bent) { this.bent = bend; const p = art.geometry.attributes.position, A = this.flat; for (let i = 0; i < p.count; i++) { const x = A[i * 3], y = A[i * 3 + 1]; p.array[i * 3 + 2] = -bend * (x * x + (o.round || .3) * y * y) * .5; } p.needsUpdate = true; art.geometry.computeVertexNormals(); }

      /* fólia ako šablóna */
      const land = ease(seg(t, .9, LAND)), kf = blocks.size[0] * FIELD / F.iw, lie = pose(new T.Vector3(hx, HOOP + DY + .0115, hz - .02 * kf), -Math.PI / 2, 0, 0, kf);
      F.draw(t === 0 ? 1 : back > 0 ? back : seg(t, .15, EXPO), 1);
      if (back > 0) { fly(F.group, this.home, this.home, 0); F.m.opacity = 1; } else { fly(F.group, this.home, lie, land, .4); F.m.opacity = lerp(1, .5, smooth(seg(t, LAND, SEW0 + .6))) * (1 - smooth(seg(t, SEW0 + 1, E - 1))); }
      F.group.visible = F.m.opacity > .01 && !(t > E - 1 && back === 0);
      F.bend(-Math.sin(land * Math.PI) * (back ? 0 : .5), t * 3, back > 0 ? 1 : (1 - land) + Math.sin(land * Math.PI));

      const pick = i => -this.X(Math.min(i, NEEDLES - 1)), shift = lerp(pick(Math.max(0, bi - 1)), pick(bi), t < SEW0 ? 1 : smooth(seg(t, b.t0 - CHANGE, b.t0 - .04)));
      this.head.position.x = shift;
      const hit = sewing ? .5 + .5 * Math.sin(t * 74) : 0, act = Math.min(bi, NEEDLES - 1), v = this.v || (this.v = [0, 1, 2].map(() => new T.Vector3()));
      for (let i = 0; i < NEEDLES; i++) {
        const d = i === act ? hit * .115 : 0, x = this.X(i) + shift, c = this.cones[i];
        this.bars[i * 2].position.y = 1.25 - d; this.bars[i * 2 + 1].position.y = 1.155 - d; this.levers[i].position.y = 1.5 + (i === act ? hit * .04 : 0);
        this.up[i * 2].set(c.tip, c.guide); v[0].set(x, 1.73, .2); this.up[i * 2 + 1].set(c.guide, v[0]);
        v[1].set(x, 1.41, .302); v[2].set(x, i === act && sewing ? HOOP + .008 : 1.13 - d, NZ + .004); this.down[i].set(v[1], v[2]);
      }
      this.percent = Math.round(100 * clamp(t / (this.duration - .4)));
      const key = `${bi}|${Math.round(100 * want / this.total / 2)}|${t < SEW0}`;
      if (key !== this.shown) {
        this.shown = key;
        this.screen.redraw((c, w, h) => {
          c.fillStyle = '#17246b'; c.fillRect(0, 0, w, h);
          const q = h * .74; c.fillStyle = '#fffaf5'; c.fillRect(w * .05, h * .08, q, q); c.drawImage(this.c, w * .05, h * .08, q, q);
          this.palette.forEach((p, i) => { c.fillStyle = p; const x = w * .6 + (i % 5) * w * .074, y = h * .08 + Math.floor(i / 5) * h * .17; c.fillRect(x, y, w * .06, h * .13); });
          c.fillStyle = '#fff'; c.font = `600 ${h * .2}px "Text", sans-serif`; c.textAlign = 'left'; c.fillText(`${Math.round(100 * want / this.total)} %`, w * .6, h * .81);
          c.fillStyle = '#33459f'; c.fillRect(0, h * .93, w, h * .07); c.fillStyle = '#f0743a'; c.fillRect(0, h * .93, w * want / this.total, h * .07);
        });
      }
      this.bi = bi;
    }

    get status() {
      const t = this.t, n = { siltovka: 'šiltovku', mikina: 'mikinu', nasivka: 'nášivku' }[this.product.kind];
      if (t === 0) return 'Pripravené';
      if (t < EXPO) return 'Fotka ide na fóliu';
      if (t < SEW0) return 'Fólia sadá na látku ako šablóna';
      if (t < this.end) return `Šijeme niť ${this.bi + 1} z ${this.blocks.length}`;
      return t < this.duration ? (n === 'nášivku' ? 'Nášivka je von z rámu' : `Výšivka ide na ${n}`) : 'Hotovo';
    }
    view(tall) {
      const t = this.t;
      if (t > this.end + .6) return tall ? { el: .12, w: 2.15, h: 2.85, at: [.06, 1.2, 0] } : { el: .12, w: 3.75, h: 2.2, at: [.08, .86, 0] };
      if (t > SEW0) return tall ? { el: .5, w: 1.35, h: 1.6, at: [0, .74, .12] } : { el: .46, w: 2.1, h: 1.36, at: [.05, .74, .12] };
      if (t > 1.2) return tall ? { el: .34, w: 2.0, h: 2.6, at: [0, 1.05, 0] } : { el: .3, w: 3.2, h: 2.05, at: [0, .8, 0] };
      return tall ? { el: .16, w: 2.15, h: 2.85, at: [0, 1.18, 0] } : { el: .14, w: 3.6, h: 2.25, at: [0, .86, 0] };
    }
  }
  SS.Embroidery = Embroidery;
  SS.stitch = { plan, drawAll, S };
})();
