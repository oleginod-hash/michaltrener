/* Textilné a ploché výrobky: tričko, mikina, plátená taška, zápisník. */
(() => {
  const T = THREE, { clamp, lerp, smooth, put, box, tube, texture, canvas } = SS;

  /* pravá polovica strihu, ľavá sa zrkadlí; [x, y] alebo krivka [x1,y1,x2,y2,x,y] */
  const CUT = {
    tricko: { neck: [.272, .338], half: [[.092, .372], [.225, .335], [.275, .315, .3, .29, .325, .25], [.432, .098], [.322, .03], [.247, .135], [.238, 0, .24, -.2, .246, -.395], [.12, -.41, .05, -.41, 0, -.41]], print: { w: .3, h: .36, y: .015 } },
    mikina: { neck: [.302, .345], half: [[.088, .372], [.215, .345], [.29, .325, .33, .25, .345, .16], [.372, .02, .388, -.12, .4, -.27], [.318, -.288], [.305, -.15, .29, -.0, .262, .115], [.262, -.05, .264, -.2, .258, -.372], [.12, -.385, .05, -.385, 0, -.385]], print: { w: .24, h: .24, y: .07 } },
    taska: { half: [[.21, .175], [.214, -.05, .214, -.2, .208, -.33], [.1, -.336, .05, -.336, 0, -.336]], top: .175, print: { w: .29, h: .33, y: -.085 } },
  };
  const outline = (cut, neck) => {
    const s = new T.Shape(), pts = [];
    if (neck !== undefined) { s.moveTo(0, neck); const [x, y] = cut.half[0]; s.bezierCurveTo(x * .54, neck, x * .89, neck + (y - neck) * .45, x, y); } else { s.moveTo(0, cut.top); s.lineTo(...cut.half[0]); }
    cut.half.slice(1).forEach(p => (p.length === 2 ? s.lineTo(...p) : s.bezierCurveTo(...p)));
    const right = s.getPoints(16);
    right.forEach(p => pts.push([p.x, p.y]));
    for (let i = right.length - 2; i > 0; i--) pts.push([-right[i].x, right[i].y]);
    const d = [];
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / .006)); for (let k = 0; k < n; k++) d.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); });
    return d;
  };
  const inside = (x, y, c) => {
    let r = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const [xi, yi] = c[i], [xj, yj] = c[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; }
    return r;
  };
  /* záhyby: zvislé v dolnej časti, vejárovité od podpazušia, drobné na rukávoch */
  const pit = (x, y, px, py, k) => { const dx = Math.abs(x) - px, dy = y - py, r = Math.hypot(dx, dy); return k * Math.sin(Math.atan2(dy, dx) * 8 + 1) * Math.exp(-r / .11) * smooth(r / .05); };
  const hang = (x, y, top, k) => k * smooth((top - y) / .5) * (Math.sin(x * 21 + 1.9 * Math.sin(y * 4.6 + x * 2.4)) + .45 * Math.sin(x * 43 + y * 5 + 2));
  const FOLD = {
    tricko: (x, y) => hang(x, y, .16, .0085) + pit(x, y, .235, .13, .0125) + .005 * Math.sin((Math.abs(x) * .8 - y * .6) * 48) * smooth((Math.abs(x) - .27) / .06),
    mikina: (x, y) => hang(x, y, .12, .0075) + pit(x, y, .25, .12, .012) + .011 * Math.sin(y * 36 + Math.abs(x) * 12 + Math.sin(y * 9)) * smooth((Math.abs(x) - .28) / .04),
    taska: (x, y) => hang(x, y, .1, .007) + .004 * Math.sin(x * 11 + y * 9),
  };

  const PW = .23, PD = .285; // polovica platne, cez ktorú látka padá
  const drape = (x, y) => {
    const ex = clamp(x, -PW, PW), ey = clamp(y, -PD, PD), dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy);
    if (d < 1e-5) return [x, y, 0];
    const r = .035, am = 1.32, a = Math.min(d / r, am), rest = Math.max(0, d - r * am);
    return [ex + dx / d * (r * Math.sin(a) + rest * Math.cos(am)), ey + dy / d * (r * Math.sin(a) + rest * Math.cos(am)), -Math.min(r * (1 - Math.cos(a)) + rest * Math.sin(am), .185)];
  };

  /* mriežka orezaná na strih, krajné body sa prisajú na obrys */
  const cloth = (kind, neck, sign) => {
    const c = outline(CUT[kind], neck), H = .0098, fold = FOLD[kind], x0 = -.44, y0 = -.42, nx = Math.ceil(.88 / H), ny = Math.ceil(.81 / H);
    const near = (x, y) => { let b = 9, q; for (const p of c) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < b) { b = d; q = p; } } return [q, Math.sqrt(b)]; };
    const g = [], ins = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * H, y = y0 + j * H; g.push([x, y]); ins.push(inside(x, y, c)); }
    const pos = [], flat = [], uv = [], idx = [], id = new Map();
    const vert = k => {
      if (id.has(k)) return id.get(k);
      let [x, y] = g[k], [q, d] = near(x, y);
      if (!ins[k]) { [x, y] = q; d = 0; }
      const n = id.size, puff = 1 - Math.exp(-d / .034); id.set(k, n);
      pos.push(x, y, sign * ((kind === 'taska' ? .012 : .027) * puff + fold(x, y) * puff * (sign > 0 ? 1 : .6)));
      const [a, b, z] = drape(x, y);
      flat.push(a, b, z + (sign > 0 ? .0045 * puff + fold(x, y) * .14 * puff : 0));
      uv.push((x + .45) / .9, (y + .45) / .9);
      return n;
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i, q = [k, k + 1, k + nx + 2, k + nx + 1];
      if (!q.some(v => ins[v])) continue;
      const [a, b, d, e] = q.map(vert);
      sign > 0 ? idx.push(a, b, d, a, d, e) : idx.push(a, d, b, a, e, d);
    }
    const make = p => { const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); o.setIndex(idx); o.computeVertexNormals(); return o; };
    const geo = make(pos), f = make(flat);
    geo.morphAttributes.position = [f.attributes.position]; geo.morphAttributes.normal = [f.attributes.normal];
    return geo;
  };

  class Garment {
    constructor(kind, color = '#fffaf5') {
      const g = this.group = new T.Group(), S = this.S = 1400, cut = CUT[kind], col = new T.Color(color);
      this.kind = kind; this.color = color; this.print = cut.print;
      this.c = canvas(S, S); this.map = texture(this.c);
      const common = { roughness: .94, specularIntensity: .2, side: T.DoubleSide, sheen: .25, sheenRoughness: .6, sheenColor: col.clone() };
      this.front = new T.Mesh(cloth(kind, cut.neck?.[0], 1), new T.MeshPhysicalMaterial({ map: this.map, ...common }));
      this.back = new T.Mesh(cloth(kind, cut.neck?.[1], -1), new T.MeshPhysicalMaterial({ color: col.clone().multiplyScalar(.9), ...common }));
      this.parts = [this.front, this.back]; this.parts.forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); });
      const rib = SS.paint(color, .95, { specularIntensity: .2 });
      this.trims = [];
      if (cut.neck) {
        const [X, Y] = cut.half[0];
        const collar = (n, z, r) => { const p = []; for (let i = 0; i <= 20; i++) { const u = i / 10 - 1; p.push([Math.sin(u * Math.PI / 2) * X, n + (Y - n) * Math.pow(Math.abs(u), 2.3), z * (1 - Math.pow(Math.abs(u), 4))]); } return tube(p, r, rib, g, 40); };
        this.trims = [collar(cut.neck[0] - .004, .011, .0088), collar(cut.neck[1] - .002, -.01, .0075)];
      }
      if (kind === 'taska') [1, -1].forEach(s => {
        const h = tube([[-.095, .15, .012 * s], [-.093, .26, .02 * s], [-.06, .385, .024 * s], [0, .42, .024 * s], [.06, .385, .024 * s], [.093, .26, .02 * s], [.095, .15, .012 * s]], .012, rib, g, 60); h.scale.z = .55;
        this.trims.push(h);
      });
      this.paint(null);
    }
    paint(img, alpha = 1) {
      const { S, print: P } = this, g = this.c.getContext('2d'), X = x => (x + .45) / .9 * S, Y = y => (.45 - y) / .9 * S;
      g.fillStyle = this.color; g.fillRect(0, 0, S, S);
      if (img) { const [w, h] = SS.fit(img, P); g.globalAlpha = alpha; g.drawImage(img, X(-w / 2), Y(P.y + h / 2), w / .9 * S, h / .9 * S); g.globalAlpha = 1; }
      const line = (pts, dash, a = .28) => { g.strokeStyle = `rgba(40,34,60,${a})`; g.lineWidth = 1.8; g.setLineDash(dash ? [7, 5] : []); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); };
      if (this.kind === 'tricko') {
        [-1, 1].forEach(s => { line([[s * .408, .115], [s * .308, .052]], 1); line([[s * .404, .121], [s * .303, .058]], 1); line([[s * .228, .334], [s * .214, .27], [s * .222, .2], [s * .247, .135]], 0, .2); });
        [-.372, -.366].forEach(y => line([[-.25, y], [-.12, y - .014], [0, y - .017], [.12, y - .014], [.25, y]], 1));
      } else if (this.kind === 'mikina') {
        [-1, 1].forEach(s => { line([[s * .218, .343], [s * .212, .26], [s * .232, .17], [s * .262, .115]], 0, .24); line([[s * .39, -.205], [s * .312, -.222]], 0, .3); for (let i = 0; i < 9; i++) line([[s * (.316 + i * .0095), -.226 + i * .002], [s * (.319 + i * .0098), -.284 + i * .002]], 0, .13); });
        line([[-.262, -.318], [0, -.33], [.262, -.318]], 0, .3); for (let i = -24; i <= 24; i++) line([[i * .0108, -.33], [i * .0108, -.38]], 0, .12);
      } else {
        line([[-.21, .14], [.21, .14]], 1); [-1, 1].forEach(s => { line([[s * .108, .142], [s * .082, .142], [s * .082, .112], [s * .108, .112], [s * .108, .142], [s * .082, .112]], 1, .3); });
      }
      g.setLineDash([]); this.map.needsUpdate = true;
    }
    drape(k) {
      this.parts.forEach(m => { m.morphTargetInfluences[0] = k; });
      this.trims.forEach((c, i) => { if (this.kind === 'taska') { c.position.z = lerp(0, -.02, k); c.rotation.x = lerp(0, -.5, k) * 1; c.position.y = lerp(0, -.03, k); return; } c.position.z = lerp(0, i ? -.028 : -.052, k); c.rotation.x = lerp(0, -.35, k); c.position.y = lerp(0, i ? -.045 : -.03, k); });
    }
  }

  class Notebook {
    constructor(color = '#fffaf5') {
      const g = this.group = new T.Group(); this.kind = 'zapisnik'; this.color = color; this.print = { w: .27, h: .385, y: 0 };
      const cover = SS.paint(color, .5), pages = SS.paint('#f1e9e0', .9), steel = SS.mat(0xd9dce3, .25, 1);
      box(.31, .42, .007, cover, .004, 0, .018, g, .002); box(.295, .408, .024, pages, .004, 0, .002, g, .001); box(.31, .42, .007, cover, .004, 0, -.014, g, .002);
      for (let i = 0; i < 17; i++) { const o = put(new T.TorusGeometry(.0205, .0024, 8, 20), steel, -.152, -.176 + i * .022, .002, g); o.rotation.x = Math.PI / 2; }
      SS.weld(g);
      this.c = canvas(930, 1260); this.map = texture(this.c);
      this.face = SS.live(put(new T.PlaneGeometry(.31, .42), new T.MeshPhysicalMaterial({ map: this.map, roughness: .42, clearcoat: .3 }), .004, 0, .0222, g)); this.face.castShadow = false;
      this.paint(null);
    }
    paint(img, alpha = 1) {
      const g = this.c.getContext('2d'); g.fillStyle = this.color; g.fillRect(0, 0, 930, 1260);
      if (img) { const [w, h] = SS.fit(img, this.print), k = 930 / .31; g.globalAlpha = alpha; g.drawImage(img, 465 - (w / 2 + .004) * k, 630 - h / 2 * k, w * k, h * k); g.globalAlpha = 1; }
      this.map.needsUpdate = true;
    }
    drape() {}
  }

  SS.fit = (img, box) => { const k = Math.min(box.w / img.width, box.h / img.height); return [img.width * k, img.height * k]; };
  Object.assign(SS, { Garment, Notebook });
})();
