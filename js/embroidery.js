/* Vyšívací stroj. Fotka sa rozloží na farby nití, každá farba na rady stehov
   a rám sa pod ihlou posúva presne podľa stehu, ktorý sa práve šije. */
(() => {
  const T = THREE, { clamp, lerp, seg, ease, smooth, noise, mat, put, box, cyl, profile, tube, rod, decal, wordmark, texture, canvas } = SS;

  const NEEDLES = 9;
  const S = 1024;          // rozlíšenie výšivky
  const FIELD = .5;        // strana vyšívacieho poľa
  const CELLS = 176;       // počet radov stehov cez motív
  const SEW0 = 1.1, SEW = 17, CHANGE = .32;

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
      const st = [], m = u * 1.2, W = w * u + 2 * m, H = h * u + 2 * m, r = Math.min(W, H) * .06, x0 = ox - m, y0 = oy - m, step = 3.3, wd = 14;
      const side = (x, y, dx, dy, l) => { for (let t = 0; t < l; t += step) st.push([x + dx * t + dy * wd, y + dy * t - dx * wd, x + dx * (t + 1) - dy * wd, y + dy * (t + 1) + dx * wd]); };
      const arc = (x, y, a) => { for (let t = 0; t < 1; t += step / (r * 1.57 + 8)) { const q = a + t * Math.PI / 2, co = Math.cos(q), si = Math.sin(q); st.push([x + co * (r + wd), y + si * (r + wd), x + co * Math.max(0, r - wd), y + si * Math.max(0, r - wd)]); } };
      side(x0 + r, y0, 1, 0, W - 2 * r); arc(x0 + W - r, y0 + r, -Math.PI / 2);
      side(x0 + W, y0 + r, 0, 1, H - 2 * r); arc(x0 + W - r, y0 + H - r, 0);
      side(x0 + W - r, y0 + H, -1, 0, W - 2 * r); arc(x0 + r, y0 + H - r, Math.PI / 2);
      side(x0, y0 + H - r, 0, -1, H - 2 * r); arc(x0 + r, y0 + r, Math.PI);
      blocks.push({ rgb: [255, 74, 0], st, width: 5.2, border: true, clip: [x0, y0, W, H, r] });
    }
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

  /* ---------- stroj ---------- */
  const BED = .92, HOOP = 1.012, NZ = .24, SP = .043;

  class Embroidery extends SS.Machine {
    constructor() {
      super();
      this.name = 'výšivka';
      this.footprint = [2.3, 2.5];
      this.build();
    }

    build() {
      const g = this.group;
      const white = mat(0xf8f6f2, .42), shade = mat(0xe2ded8, .5), dark = mat(0x3a3b41, .5), black = mat(0x17171a, .5),
        steel = mat(0xd2d4d9, .26, .88), orange = SS.orange(), grey = mat(0x85878d, .42, .4);
      this.steel = steel;

      /* podstavec na kolieskach */
      [-.36, .36].forEach(x => {
        box(.075, .7, .1, grey, x, .43, -.62, g, .012); box(.075, .7, .1, grey, x, .43, .06, g, .012);
        box(.085, .07, 1.04, dark, x, .1, -.24, g, .016);
        [-.68, .2].forEach(z => cyl(.04, .032, black, x, .04, z, g, 'x'));
      });
      box(.72, .05, .06, grey, 0, .3, -.62, g); box(.72, .03, .72, dark, 0, .26, -.28, g, .01);
      box(.9, .055, .98, white, 0, .8, -.3, g, .02);
      box(.904, .014, .984, orange, 0, .775, -.3, g, .006);
      cyl(.05, .3, orange, -.16, .33, -.2, g, 'z'); cyl(.05, .3, white, -.04, .33, -.2, g, 'z'); cyl(.05, .3, shade, .08, .33, -.2, g, 'z');

      /* telo: stĺp a horné rameno v tvare C */
      profile([[-.78, .82], [-.78, 1.62], [-.72, 1.7], [.06, 1.7], [.1, 1.66], [.1, 1.42], [-.3, 1.4], [-.4, 1.34], [-.42, 1.2], [-.42, .82]], .34, white, 0, g, .022);
      box(.36, .1, .5, shade, 0, .87, -.55, g, .02);
      box(.344, .02, .8, orange, 0, 1.585, -.33, g, .004);
      const lg = decal(.5, .07, wordmark('#16110e', '#ff4400'), .1735, 1.5, -.33, g, 1100); lg.rotation.y = Math.PI / 2;

      /* spodné rameno s chapačom a stehovou doskou */
      box(.1, .075, .82, white, 0, BED + .012, -.04, g, .03);
      box(.075, .008, .1, steel, 0, BED + .052, NZ, g, .003);
      cyl(.006, .004, black, 0, BED + .057, NZ, g);

      /* pantograf: priečny nosník a ramená rámu */
      box(1.02, .05, .09, dark, 0, BED + .06, -.36, g, .012);
      box(1.0, .012, .02, steel, 0, BED + .09, -.33, g, .003);
      const pan = this.pan = new T.Group(); g.add(pan);

      /* rám s látkou */
      const hp = this.hoop = new T.Group(); g.add(hp);
      const ring = (R, r, m, y) => { const o = put(new T.TorusGeometry(R, r, 14, 90).rotateX(Math.PI / 2), m, 0, y, 0, hp); return o; };
      ring(.352, .0135, white, .006); ring(.334, .0075, orange, .012);
      box(.05, .035, .036, white, 0, .004, .375, hp, .008); cyl(.009, .075, steel, 0, .006, .392, hp, 'x'); cyl(.016, .02, black, .045, .006, .392, hp, 'x');
      this.arms = [-1, 1].map(s => {
        box(.03, .014, .1, dark, s * .375, .004, 0, hp, .004);
        cyl(.014, .012, orange, s * .378, .016, -.02, hp); cyl(.014, .012, orange, s * .378, .016, .025, hp);
        const a = box(.03, .014, .5, steel, s * .392, HOOP, 0, pan, .003);
        return a;
      });
      this.carr = box(.86, .032, .07, white, 0, BED + .092, -.36, pan, .01);

      const weave = canvas(64, 64), wg = weave.getContext('2d');
      wg.fillStyle = '#f4f1ec'; wg.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { wg.fillStyle = (x + y) % 2 ? 'rgba(120,108,96,.20)' : 'rgba(255,255,255,.7)'; wg.fillRect(x * 4, y * 4, 3.4, 3.4); }
      const wt = texture(weave); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(34, 34);
      const cg = new T.PlaneGeometry(1.02, 1.02, 72, 72).rotateX(-Math.PI / 2), p = cg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), o = Math.max(0, r - .35);
        const fall = 1 - Math.exp(-o * 5), k = r > .35 ? (.35 + o * (1 - .35 * fall)) / r : 1;
        p.setXYZ(i, x * k, .004 - fall * .15 * (1 + .25 * Math.sin(a * 7 + 1)) + (o ? Math.sin(a * 11) * .012 * fall : 0), z * k);
      }
      cg.computeVertexNormals();
      const cloth = put(cg, new T.MeshStandardMaterial({ map: wt, roughness: .95, side: T.DoubleSide }), 0, 0, 0, hp);
      this.cloth = cloth;
      this.c = canvas(S, S); this.g = this.c.getContext('2d');
      this.art = put(new T.PlaneGeometry(FIELD, FIELD).rotateX(-Math.PI / 2),
        new T.MeshStandardMaterial({ map: texture(this.c), transparent: true, roughness: .55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 0, .0062, 0, hp);
      this.art.castShadow = false;
      this.art.material.map.anisotropy = 8;

      /* ihlová hlava, pri zmene farby sa celá posunie */
      const n = this.head = new T.Group(); g.add(n);
      const W = NEEDLES * SP + .05;
      profile([[.1, 1.3], [.1, 1.72], [.24, 1.72], [.285, 1.66], [.285, 1.4], [.26, 1.3]], W, white, 0, n, .012);
      box(W - .03, .15, .006, dark, 0, 1.47, .288, n, .003);
      box(W + .004, .016, .19, orange, 0, 1.328, .19, n, .004);
      this.cones = []; this.up = []; this.down = []; this.levers = []; this.bars = [];
      const X = i => (i - (NEEDLES - 1) / 2) * SP; this.X = X;
      for (let i = 0; i < NEEDLES; i++) {
        const nx = X(i);
        this.bars.push(cyl(.0062, .13, steel, nx, 1.25, NZ, n), cyl(.0022, .07, steel, nx, 1.155, NZ, n, 'y', .0008, 8));
        const lv = box(.007, .035, .018, steel, nx, 1.5, .294, n, .002); this.levers.push(lv);
        const tm = mat(0xffffff, .55);
        cyl(.011, .014, tm, nx, 1.425, .296, n, 'z');
        this.down.push(rod(.0021, tm, g)); this.up.push(rod(.0019, tm, g), rod(.0019, tm, g));
        /* kužele s niťami na stojane */
        const row = i % 2, cx = (i - (NEEDLES - 1) / 2) * .085, cz = -.48 - row * .14;
        const spool = put(new T.CylinderGeometry(.018, .036, .115, 26), tm, cx, 1.79, cz, g);
        cyl(.039, .008, black, cx, 1.729, cz, g); cyl(.009, .135, shade, cx, 1.795, cz, g);
        this.cones.push({ m: tm, spool, tip: new T.Vector3(cx, 1.85, cz), guide: new T.Vector3((i - (NEEDLES - 1) / 2) * .066, 2.02, -.3) });
      }
      this.foot = box(.02, .006, .026, steel, 0, HOOP + .02, NZ, g, .002);
      cyl(.004, .3, steel, 0, HOOP + .17, NZ - .035, g);
      box(.8, .016, .34, shade, 0, 1.718, -.55, g, .006);
      [-.33, .33].forEach(x => cyl(.008, .33, steel, x, 1.86, -.3, g));
      cyl(.0075, .7, steel, 0, 2.02, -.3, g, 'x');

      /* ovládací panel */
      const pn = new T.Group(); pn.position.set(.43, 1.36, .04); pn.rotation.set(-.22, .42, 0); g.add(pn);
      box(.035, .035, .26, grey, .3, 1.36, -.12, g, .008);
      const pn2 = box(.29, .21, .03, white, 0, 0, 0, pn, .014); pn2.receiveShadow = false;
      box(.262, .182, .004, black, 0, 0, .015, pn, .002);
      this.screen = decal(.25, .17, () => {}, 0, 0, .0182, pn, 500);
      this.screen.material.emissive = new T.Color(0xffffff); this.screen.material.emissiveMap = this.screen.material.map; this.screen.material.emissiveIntensity = .55;
      this.pos = new T.Vector2();
    }

    setImage(img) {
      this.img = img;
      this.blocks = plan(img);
      this.total = this.blocks.reduce((a, b) => a + b.st.length, 0);
      const work = SEW - CHANGE * this.blocks.length;
      let t = SEW0;
      this.blocks.forEach(b => { const w = b.st.length / this.total; b.t0 = t + CHANGE; b.t1 = b.t0 + work * w; t = b.t1; });
      this.end = t;
      this.duration = t + 2.1;
      this.palette = threads(this.blocks);
      /* ihla číslo i dostane i-tu farbu, prebytočné ihly majú neutrálnu niť */
      this.cones.forEach((c, i) => c.m.color.set(this.palette[i] || '#d8d3cc'));
      this.reset();
    }
    reset() { this.g.clearRect(0, 0, S, S); this.g.lineCap = 'round'; this.done = 0; this.art.material.map.needsUpdate = true; this.pos.set(0, 0); }

    update(t) {
      const { blocks, g } = this;
      /* ktorý steh je na rade */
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
        this.done = want;
        this.fresh = true;
        if (cnt) this.target = [(sx / cnt / S - .5) * FIELD, (sy / cnt / S - .5) * FIELD];
      }
      /* textúra sa do grafiky posiela najviac 30-krát za sekundu */
      if (this.fresh && (!this.playing || want === this.total || Math.abs(t - (this.sent ?? -1)) > .032)) { this.art.material.map.needsUpdate = true; this.fresh = false; this.sent = t; }
      const b = blocks[bi], sewing = t >= b.t0 && t < b.t1, out = ease(seg(t, this.end + .15, this.end + 1.9));
      const tg = this.target || [0, 0], k = this.playing ? .22 : 1;
      if (t < SEW0) this.target = null;
      this.pos.x = lerp(this.pos.x, t < SEW0 ? 0 : tg[0], k); this.pos.y = lerp(this.pos.y, t < SEW0 ? 0 : tg[1], k);
      const jit = sewing ? Math.sin(t * 53) * .004 : 0;
      const hx = lerp(-this.pos.x + jit, 0, out), hz = lerp(NZ - this.pos.y + (sewing ? Math.cos(t * 47) * .003 : 0), NZ, out);

      /* rám: počas šitia vodorovne, na konci sa zdvihne a ukáže */
      const intro = 1 - ease(seg(t, 0, SEW0 - .1));
      this.hoop.position.set(hx + out * .02, HOOP + out * .2 + intro * .0, hz + intro * .34 + out * .62);
      this.hoop.rotation.x = out * 1.12;
      this.hoop.rotation.y = 0;
      this.hoop.scale.setScalar(1 + out * .08);
      const pz = lerp(hz + intro * .34, NZ - .1, out);
      this.pan.position.x = hx * (1 - out);
      this.arms.forEach(a => { a.position.z = (pz - .33) / 2; a.scale.z = Math.max(.1, (pz + .33) / .5); });

      /* hlava: správna ihla nad steh, ihla kmitá */
      const pick = i => -this.X(Math.min(i, NEEDLES - 1));
      const shift = lerp(pick(Math.max(0, bi - 1)), pick(bi), t < SEW0 ? 1 : smooth(seg(t, b.t0 - CHANGE, b.t0 - .04)));
      this.head.position.x = shift;
      const hit = sewing ? .5 + .5 * Math.sin(t * 74) : 0, act = Math.min(bi, NEEDLES - 1);
      for (let i = 0; i < NEEDLES; i++) {
        const d = i === act ? hit * .115 : 0;
        this.bars[i * 2].position.y = 1.25 - d; this.bars[i * 2 + 1].position.y = 1.155 - d;
        this.levers[i].position.y = 1.5 + (i === act ? hit * .04 : 0);
        const x = this.X(i) + shift, c = this.cones[i], v = this.v || (this.v = [0, 1, 2, 3].map(() => new T.Vector3()));
        this.up[i * 2].set(c.tip, c.guide);
        v[0].set(x, 1.73, .2); this.up[i * 2 + 1].set(c.guide, v[0]);
        v[1].set(x, 1.41, .302); v[2].set(x, i === act ? HOOP + .008 : 1.13 - d, NZ + .004); this.down[i].set(v[1], v[2]);
        this.down[i].visible = !(i === act && out > .02);
      }

      this.percent = Math.round(100 * clamp(t / this.end));
      const key = `${bi}|${Math.round(this.percent / 2)}`;
      if (key !== this.key) {
        this.key = key;
        this.screen.redraw((c, w, h) => {
          c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
          const q = Math.min(w * .5 / S, h * .74 / S) * S; c.drawImage(this.c, w * .04, h * .06, q, q);
          this.palette.forEach((p, i) => { c.fillStyle = p; const x = w * .6 + (i % 5) * w * .075, y = h * .14 + Math.floor(i / 5) * h * .16; c.fillRect(x, y, w * .06, h * .12); if (i === bi && this.percent < 100) { c.strokeStyle = '#16110e'; c.lineWidth = 5; c.strokeRect(x, y, w * .06, h * .12); } });
          c.fillStyle = '#16110e'; c.font = `700 ${h * .2}px Archivo, sans-serif`; c.fillText(`${this.percent} %`, w * .6, h * .72);
          c.fillStyle = '#e4dfd8'; c.fillRect(w * .04, h * .88, w * .92, h * .06); c.fillStyle = '#ff5000'; c.fillRect(w * .04, h * .88, w * .92 * this.percent / 100, h * .06);
        });
      }
      this.bi = bi;
    }

    get status() {
      if (this.t < SEW0) return 'Upíname látku do rámu';
      if (this.t < this.end) return `Šijeme niť ${this.bi + 1} z ${this.blocks.length}`;
      return this.t < this.duration ? 'Hotovo, ukazujeme výšivku' : `Výšivka je hotová, ${this.total.toLocaleString('sk-SK')} stehov`;
    }

    view() {
      const t = this.t;
      if (t > this.end + .1 || !this.playing) return { az: .3, el: .28, w: 1.45, h: 1.62, at: [.06, 1.36, .4] };
      if (t > SEW0 + .8) return { az: .5, el: .5, w: 1.36, h: 1.36, at: [.05, 1.25, .1] };
      return { az: .58, el: .32, w: 1.75, h: 2.15, at: [.03, 1.08, -.05] };
    }
  }
  SS.Embroidery = Embroidery;
  SS.stitch = { plan, drawAll, S };
})();
