/* Réžia mini-hry: rozmiestnenie strojov a výrobkov, kamera a priebeh výroby. */
(() => {
  const { T, V, clamp, lerp, seg, smooth, ease, out, noise, build, ground, mat, load, Stage, canvas, texture, slab, BW, BL, MR, MH, PR } = SS;
  const Q = (x = 0, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')), H = Math.PI / 2;
  const P = (p, q = Q(), s = 1) => ({ p, q, s }), put = (o, a) => { o.position.copy(a.p); o.quaternion.copy(a.q); o.scale.setScalar(a.s || 1); };
  const mid = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), s: lerp(a.s || 1, b.s || 1, t) });
  const world = (g, a) => { g.updateWorldMatrix(true, false); return { p: a.p.clone().applyMatrix4(g.matrixWorld), q: g.getWorldQuaternion(new T.Quaternion()).multiply(a.q), s: a.s || 1 }; };
  const curve = (pts, t) => new T.CatmullRomCurve3(pts, false, 'centripetal').getPoint(clamp(t));
  /* let: oblúk z a do b cez pridané body */
  const fly = (a, b, via, t, t0 = .12, t1 = .86) => ({ p: curve([a.p, ...via, b.p], ease(t)), q: a.q.clone().slerp(b.q, ease(seg(t, t0, t1))), s: lerp(a.s || 1, b.s || 1, ease(t)) });

  const TH = .74, RZ = -.40, BT = .80, ZS = 1.02, NZ = .30, ZP = .93;
  /* m = stroj, k = stôl so stojanom: x, z, natočenie; f = najväčšia veľkosť fólie v metroch; v = záber */
  const LAY = {
    sublimacia: { d: { m: [-.40, 0, -.5], k: [1.38, 0, -.2], f: .52, v: { at: [.02, .84, 0], el: .14, w: 4.72, h: 1.86 } }, m: { m: [-.76, 0, -.5], k: [.84, -.05, -.2], f: 1.15, v: { at: [.10, .93, 0], el: .15, w: 3.3, h: 1.98 } } },
    bannery: { d: { m: [-.66, 0, -.5], k: [1.64, 0, -.2], f: .52, v: { at: [.02, .84, 0], el: .15, w: 5.45, h: 1.9 } }, m: { m: [-.92, 0, -.86], k: [.98, -.1, -.2], f: 1.2, v: { at: [.05, .93, 0], el: .17, w: 3.78, h: 2.08 } } },
    vysivanie: { d: { m: [-.42, 0, -.5], k: [1.22, 0, -.2], f: .50, v: { at: [.08, .96, 0], el: .13, w: 4.4, h: 2.08 } }, m: { m: [-.62, 0, -.5], k: [.76, -.05, -.2], f: 1.0, v: { at: [.12, .99, 0], el: .14, w: 3.1, h: 2.1 } } }
  };
  const PACK = { sublimacia: 'lis', bannery: 'tlac', vysivanie: 'vys' };
  /* pôdorysy v súradniciach stroja a kútika, podľa nich sa stráži, že sa nič neprelína */
  const STOPA = { lis: [[-.69, .69, -.52, .35]], tlac: [[-.98, 1.19, -.55, .35]], vys: [[-.35, .52, -.53, .37]], kutik: [[-.56, .56, -.26, .26], [-.52, .52, -.65, -.15], [.60, .92, -.24, .18]] };

  /* obrys stroja z niekoľkých kvádrov, okolo neho si fólia hľadá voľné miesto */
  const OBJEM = { lis: [[-.70, .70, 0, .87, -.46, .36], [-.43, .05, .87, 1.65, -.42, .16]], tlac: [[-.99, 1.20, 0, 1.17, -.54, .36]], vys: [[-.36, .53, 0, .92, -.53, .37], [-.34, .36, .92, 1.95, -.42, .34], [.1, .52, 1.2, 1.5, -.1, .12]] };

  /* veľkosti v centimetroch, miesta v metroch plochy výrobku */
  const VYROBKY = {
    tricko: { n: 'Tričko', zone: [-.17, -.13, .17, .235], cm: [6, 32], places: [{ n: 'Stred', d: 'stred hrude', x: 0, y: .115, cm: 22 }, { n: 'Ľavá hruď', x: .085, y: .165, cm: 9 }, { n: 'Celý predok', x: 0, y: .045, cm: 30 }, { n: 'Chrbát', x: 0, y: .13, cm: 28, side: -1 }] },
    tricko_text: { n: 'Tričko', zone: [-.16, -.02, .16, .235], cm: [5, 25], maxH: 14, places: [{ n: 'Ľavá hruď', x: .085, y: .165, cm: 9 }, { n: 'Stred', d: 'stred hrude', x: 0, y: .145, cm: 22 }, { n: 'Pravá hruď', x: -.085, y: .165, cm: 9 }] },
    hrncek: { n: 'Hrnček', zone: [-.118, .0125, .118, MH - .0085], cm: [3, 17.4], places: [{ n: 'Vedľa ucha', x: .066, y: MH * .51, cm: 7.5 }, { n: 'Oproti uchu', x: 0, y: MH * .51, cm: 7.5 }, { n: 'Dookola', x: 0, y: MH * .51, cm: 17.4, pas: 1 }] },
    banner: { n: 'Banner', zone: [-BW / 2, 0, BW / 2, BL], cm: [25, 130], places: [{ n: 'Celá plocha', x: 0, y: BL / 2, cm: 130, cover: 1 }, { n: 'Stred', x: 0, y: BL / 2, cm: 85 }, { n: 'Vľavo', x: -.30, y: BL / 2, cm: 55 }, { n: 'Vpravo', x: .30, y: BL / 2, cm: 55 }] },
    siltovka: { n: 'Šiltovka', zone: [-.074, .012, .074, .083], cm: [3, 12], maxH: 5.8, places: [{ n: 'Stred', x: 0, y: .047, cm: 7 }, { n: 'Vľavo', x: .040, y: .040, cm: 4 }, { n: 'Vpravo', x: -.040, y: .040, cm: 4 }] },
    nasivka: { n: 'Nášivka', round: PR - .0092, zone: [-PR, -PR, PR, PR], cm: [2.5, 6.9], places: [{ n: 'Celá plocha', x: 0, y: 0, cm: 6.9, fill: 1 }, { n: 'Stred', x: 0, y: 0, cm: 4.6 }] }
  };

  /* displej stroja: jednoduchý ukazovateľ priebehu */
  class Displej {
    constructor(list) { const c = (this.c = canvas(320, 200)); this.g = c.getContext('2d'); this.t = texture(c); this.ms = list.map(s => { const o = new T.Mesh(new T.PlaneGeometry(s[0], s[1]), new T.MeshBasicMaterial({ map: this.t, toneMapped: false })); const e = new T.Matrix4().set(s[2], s[5], s[8], s[11], s[3], s[6], s[9], s[12], s[4], s[7], s[10], s[13], 0, 0, 0, 1); e.decompose(o.position, o.quaternion, o.scale); o.translateZ(.0009); o.scale.set(1, 1, 1); return o; }); this.k = null; this.set('', 0); }
    set(txt, k, img) { const key = txt + Math.round(k * 50) + (img ? 1 : 0); if (key === this.k) return; this.k = key; const { g } = this; g.fillStyle = '#12201f'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#7fe0c6'; g.textAlign = 'center';
      if (img) { const s = Math.min(270 / img.width, 120 / img.height); g.fillStyle = '#eef3ee'; g.fillRect(10, 10, 300, 138); g.drawImage(img, 160 - img.width * s / 2, 79 - img.height * s / 2, img.width * s, img.height * s); g.fillStyle = '#7fe0c6'; }
      else { g.font = '600 56px "Instrument Sans",sans-serif'; g.fillText(txt || 'Pripravené', 160, 104, 290); }
      g.fillStyle = '#2c4a45'; g.fillRect(24, 166, 272, 10); g.fillStyle = '#7fe0c6'; g.fillRect(24, 166, 272 * clamp(k), 10); this.t.needsUpdate = true; }
  }

  class Stroj {
    constructor(name, pack) {
      this.name = name; this.group = new T.Group(); const names = Object.keys(pack.parts).filter(n => n !== 'podlaha'); this.p = build(pack, names); names.forEach(n => this.group.add(this.p[n])); this.group.add(ground(pack));
      this.dis = new Displej(pack.scr || []); this.dis.ms.forEach((o, i) => { this.group.add(o); }); this.rest();
    }
    rest() {}
    /* otáčanie časti okolo osi v bode */
    static turn(g, axis, a, c) { const q = new T.Quaternion().setFromAxisAngle(axis, a); g.quaternion.copy(q); g.position.copy(c).sub(c.clone().applyQuaternion(q)); }
  }
  const AXX = V(1, 0, 0), AXY = V(0, 1, 0);
  class Lis extends Stroj {
    rest() { this.lid(1); this.jaw(1); this.dis.set('', 0); }
    /* 1 = otvorený */
    lid(k) { const h = V(0, BT + .285, -.355), a = -.92 * k; Stroj.turn(this.p.veko, AXX, a, h); const g = this.p.paka, c = V(0, BT + .298, -.018), l = .46 * smooth(clamp(k * 3)); const q = new T.Quaternion().setFromAxisAngle(AXX, l), base = c.clone().sub(c.clone().applyQuaternion(q)); g.quaternion.copy(this.p.veko.quaternion).multiply(q); g.position.copy(base).applyQuaternion(this.p.veko.quaternion).add(this.p.veko.position); }
    jaw(k) { const c = V(.42, 0, -.030); Stroj.turn(this.p.celustP, AXY, .52 * k, c); Stroj.turn(this.p.celustL, AXY, -.52 * k, c); }
  }
  class Tlac extends Stroj { rest() { this.car(.62); this.dis.set('', 0); } car(x) { this.p.vozik.position.x = this.p.lampa.position.x = x; } }
  class Vys extends Stroj {
    rest() { this.kit(null); this.needle(1, 0); this.p.hlava.position.x = 0; this.p.ram.position.set(0, 0, 0); this.dis.set('', 0); }
    /* prípravok: doska s rámikom na tričko, kruhový rámik, držiak šiltovky */
    kit(k) { const s = { tricko: ['doska', 'obruc'], nasivka: ['kruh', 'platno'], siltovka: ['drziak'] }; for (const [n, l] of Object.entries(s)) l.forEach(x => (this.p[x].visible = n === k)); this.p.kruh.position.set(0, ZS, NZ); this.p.platno.position.copy(this.p.kruh.position); this.k = k; }
    needle(up, y = 0) { this.p.ihla.position.y = y + up * .030; this.p.patka.position.y = y + up * .012; }
  }
  const KIND = { lis: Lis, tlac: Tlac, vys: Vys };

  class Rezia {
    constructor(host, cv) {
      this.st = new Stage(host, cv); this.m = {}; this.cur = null; this.prod = null; this.mode = 'vyber'; this.time = 0; this.playing = false; this.calm = false; this.jobs = new Set(); this.last = 0; this.vis = true; this.ms = [];
      this.st.onsize = () => { this.phone = SS.UZKE.matches; this.settle(); }; this.phone = SS.UZKE.matches; this.loop = this.loop.bind(this);
      new IntersectionObserver(e => { this.vis = e[e.length - 1].isIntersecting; this.wake(); }, { rootMargin: '80px' }).observe(host); document.addEventListener('visibilitychange', () => this.wake());
    }
    async init() {
      const k = (this.k = await load('kutik')), sc = this.st.scene, C = (this.C = new T.Group()); sc.add(C); this.M = new T.Group(); sc.add(this.M);
      const K = (this.K = build(k, ['stol', 'stojan', 'vesiak', 'stojancek', 'kopyto'])); Object.values(K).forEach(g => C.add(g)); K.stojan.position.z = RZ; C.add(ground(k));
      this.o = { tricko: new SS.Tricko(k), hrncek: new SS.Hrncek(k), siltovka: new SS.Siltovka(k), nasivka: new SS.Nasivka(k), banner: new SS.Banner() }; Object.values(this.o).forEach(o => sc.add(o.group));
      this.home = { tricko: P(V(0, 1.1645, RZ), Q(0, 0, 0)), hrncek: P(V(-.35, TH, .05), Q(0, .62, 0)), siltovka: P(V(0, TH + .046, .03), Q(.10, .30, 0)), nasivka: P(V(.35, TH + .0165 + PR * .966, .07), Q(H - .26, 0, 0)), banner: P(V(.80, .672, .06), Q(-.20, 0, H - .115)) };
      K.vesiak.position.copy(this.home.tricko.p); K.kopyto.position.set(0, TH, .025); K.stojancek.position.set(.35, TH, .06);
      this.o.tricko.pose(1); this.film = new SS.Folia(); sc.add(this.film.group); return this;
    }
    get cfg() { return LAY[this.cur][this.phone ? 'm' : 'd']; }
    mm() { return this.m[this.cur]; }
    spec() { return VYROBKY[this.cur === 'vysivanie' && this.prod === 'tricko' ? 'tricko_text' : this.prod]; }
    obj() { return this.o[this.prod]; }
    /* ---- domovské polohy ---- */
    homeOf(id) { return world(this.C, this.home[id]); }
    /* fólia visí vedľa stroja tam, kde neprekáža nadpisu ani stroju */
    filmHome() {
      if (this.fh) return this.fh; const st = this.st, v0 = st.view, sl = this.slide, kf = this.kfrom; this.slide = 0; this.kfrom = null; this.layout(); const safe = st.safe; if (this.safeT) st.safe = this.safeT; st.place(this.wide());
      const M = this.M.matrixWorld, B = OBJEM[PACK[this.cur]].map(([a, b, c, d, e, f]) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const q = st.px(V(i & 1 ? b : a, i & 2 ? d : c, i & 4 ? f : e).applyMatrix4(M)); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } return [x0, y0, x1, y1]; });
      const c0 = V(this.M.position.x, 1, this.M.position.z + .15), ppm = Math.abs(st.px(c0.clone().add(V(0, .5, 0)))[1] - st.px(c0.clone().sub(V(0, .5, 0)))[1]), m = this.film.m || { W: 1.15, H: 1.2, iw: 1, ih: 1 }, big = Math.max(m.iw, m.ih), t = this.text || [16, 0, 200, 100], g = !this.phone ? 20 : this.st.w > 700 && !SS.LEZI.matches ? 16 : 7, lim = (B[0][0] + B[0][2]) / 2, max = this.cfg.f * ppm / big, bot = st.h - st.safe[3] - 8; let best = null;
      for (let y = t[3] + g * .7; y < bot - 24; y += 4) for (let k = max; k > 14; k *= .94) { const h = m.H * k, w = m.W * k; if (y + h > bot) continue; let x = lim; for (const b of B) if (b[1] < y + h + g && b[3] > y - g) x = Math.min(x, b[0] - g); if (x - t[0] < w) continue; const mid = Math.abs(y + h / 2 - st.h * .42) / st.h, sc = k * (1 - mid * .25); if (!best || sc > best.sc) best = { sc, k, x: t[0] + (x - t[0] - w) * (this.phone ? .3 : .5) + w / 2, y: y + h / 2 }; break; }
      if (!best) best = { k: 14, x: t[0] + 16, y: t[3] + 20 }; const d = V((best.x / st.w) * 2 - 1, 1 - (best.y / st.h) * 2, .5).unproject(st.cam).sub(st.cam.position).normalize(), fw = V(0, 0, -1).applyQuaternion(st.cam.quaternion), D = c0.clone().sub(st.cam.position).dot(fw) / d.dot(fw), p = st.cam.position.clone().addScaledVector(d, D);
      this.fh = { ...P(p, Q(0, .16, 0)), big: best.k * big / ppm, px: best.k * m.iw }; st.safe = safe; this.slide = sl; this.kfrom = kf; this.layout(); if (v0) st.place(v0); return this.fh;
    }
    layout() {
      const c = this.cfg, x = this.slide || 0; this.M.position.set(c.m[0] + x, 0, c.m[1]); this.M.rotation.y = c.m[2]; const k = this.kfrom ? this.kfrom.map((v, i) => lerp(v, c.k[i], this.kt)) : c.k; this.C.position.set(k[0], 0, k[1]); this.C.rotation.y = k[2]; this.C.updateMatrixWorld(true); this.M.updateMatrixWorld(true);
    }
    free() { for (const id in this.o) if (!this.busyWith(id)) { put(this.o[id].group, this.homeOf(id)); const n = this.nudge && this.nudge.id === id ? this.nudge.k : 0; if (n) this.o[id].group.position.y += n * (id === 'tricko' ? .02 : .035); } }
    busyWith(id) { return this.mode !== 'vyber' && id === this.prod; }
    /* pokojný stav podľa kroku */
    settle() {
      if (!this.cur || !this.C) return; this.fh = null; this.layout(); this.free(); const o = this.obj(), M = this.mm(); if (this.mode !== 'vyroba') { this.rest(); }
      if (o && this.mode === 'miesto') this.stage0(); if (o && this.mode === 'hotovo') this.finale();
      if (this.mode === 'vyroba') this.timeline(this.time); else this.st.go(this.view(), 0); this.st.touch(); this.wake(); void M;
    }
    rest() {
      const M = this.mm(), o = this.o; M.rest(); if (this.cur === 'vysivanie') M.kit(this.prod === 'siltovka' ? null : this.prod === 'nasivka' ? 'nasivka' : null);
      o.tricko.pose(1); o.tricko.fl.value.x = 0; o.nasivka.rim.userData.arc = 1; o.banner.roll(0); o.banner.eyes(0); o.banner.printed(this.mode === 'vyber' ? 9 : 9); if (this.K) this.K.vesiak.quaternion.identity(); this.filmIdle();
    }
    filmIdle() { const f = this.film; if (!f.m) { f.group.visible = false; return; } f.tlac.value = 1; const F = this.filmHome(), big = F.big; f.size(big * f.m.iw / Math.max(f.m.iw, f.m.ih)); f.bend({ curl: .8, sag: .025 }); f.fade(1); put(f.group, F); f.group.translateY(-f.oy); }
    /* ---- zábery ---- */
    wide() { const v = this.cfg.v, q = this.phone ? this.sir || 1 : 1; return { at: V(v.at[0] - v.w * (q - 1) / 2, v.at[1], v.at[2]), az: 0, el: v.el, w: v.w * q, h: v.h }; }
    near(id = this.prod, fin = false) {
      const ry = this.cfg.k[2], h = this.homeOf(id), o = this.o[id], s = this.phone ? 1 : 1.12, u = o.pos;
      if (id === 'tricko') { if (this.cur === 'vysivanie') { if (!fin) return this.phone ? { at: h.p.clone().add(V(0, .125, 0)), az: ry, el: .045, w: .40, h: .31 } : { at: h.p.clone().add(V(0, .115, 0)), az: ry, el: .045, w: .56, h: .48 }; const c = o.at(u.x, u.y).p, w = clamp(u.w * 1.9, .21, .5); return { at: c.add(V(0, .018, 0)), az: ry + (u.x > 0 ? -.16 : .14), el: .06, w, h: w * (this.phone ? 1.15 : .74) }; } return this.phone ? { at: h.p.clone().add(V(0, .020, 0)), az: ry, el: .045, w: .86, h: 1.03 } : { at: h.p.clone().add(V(0, .045, 0)), az: ry, el: .045, w: .92, h: 1.10 }; }
      if (id === 'banner') { const p = this.showP().p; return { at: p.clone().add(V(0, -BL / 2 + (fin ? .0 : -.03), 0)), az: this.cfg.m[2] * .35, el: .05, w: 1.5 * s, h: (fin ? 1.12 : 1.16) * s }; }
      const y = id === 'hrncek' ? MH / 2 : id === 'siltovka' ? .040 : 0; return { at: h.p.clone().add(V(0, y, 0)), az: ry + (id === 'siltovka' ? .30 : 0), el: id === 'siltovka' ? .12 : .16, w: (id === 'nasivka' ? .18 : id === 'siltovka' ? .25 : .19) * s, h: (id === 'nasivka' ? .16 : id === 'siltovka' ? .22 : .17) * s };
    }
    view() { return this.mode === 'vyber' ? this.wide() : this.near(this.prod, this.mode === 'hotovo'); }
    /* banner pripravený na umiestnenie: rozrolovaný nad tlačiarňou */
    showP() { const c = this.cfg, r = c.m[2] * .35; return P(V(c.m[0] + (this.phone ? .12 : .1), 2.06, c.m[1] + .10), Q(0, r, 0)); }
    stage0() { const o = this.obj(), id = this.prod; if (id === 'banner') { put(o.group, this.showP()); o.hang(); o.cord(true); } else put(o.group, this.face(1)); this.film.fade(0); if (id === 'tricko') { this.K.vesiak.quaternion.copy(Q(0, o.u.uSide.value < 0 ? Math.PI : 0)); } }
    /* natočenie výrobku tak, aby zvolené miesto pozeralo na kameru */
    face(k = 1) { const id = this.prod, h = this.homeOf(id), o = this.obj(), r = this.cfg.k[2]; if (id === 'hrncek') { const a = o.pos.x / MR; return P(h.p, h.q.clone().slerp(Q(0, r + H - a, 0), k)); } if (id === 'siltovka') return P(h.p, h.q.clone().slerp(Q(.08, r + .30 - clamp(o.pos.x / .11, -1, 1) * .8, 0), k)); return h; }
    finale() { const o = this.obj(); this.film.fade(0); if (this.prod === 'banner') { put(o.group, this.showP()); o.hang(); o.cord(true); o.eyes(1); o.printed(9); } else put(o.group, this.face(1)); if (this.prod === 'tricko') this.K.vesiak.quaternion.copy(Q(0, o.u.uSide.value < 0 ? Math.PI : 0)); }

    /* voľná plocha medzi ovládaním, prechádza plynulo */
    area(s, now) {
      this.s0 = s; const volno = this.mode === 'vyber' && this.cur && !this.slide && !this.kfrom, q = this.sir; if (this.mode === 'vyber' && this.cur) this.rozsir(); else { this.safeT = s; this.fh = null; }
      if (volno) { this.filmIdle(); if (q !== this.sir) this.st.go(this.view(), now || this.calm ? 0 : .5); } if (now || this.calm || !this.cur) { this.st.safe = this.safeT.slice(); if (this.cur) this.st.touch(); } this.wake();
    }
    /* na telefóne scéna sedí nižšie, nad strojom ostane miesto pre fóliu */
    pole(s) { if (!this.phone) return s; const v = this.cfg.v, w = this.st.w - s[0] - s[2], n = v.h * w / v.w / this.sir, x = this.st.h - s[1] - s[3] - n; return x > 0 ? [s[0], s[1] + x * .86, s[2], s[3]] : s; }
    /* kde presne leží úvodný záber, aby naň obrázok pred načítaním plynulo nadviazal */
    zaber() { const s = this.safeT, v = this.cfg.v, q = this.phone ? this.sir || 1 : 1, W = this.st.w - s[0] - s[2], k = Math.min(W / (v.w * q), (this.st.h - s[1] - s[3]) / v.h); return [s[0] + W / 2 + (q - 1) * v.w * k / 2, s[1] + (this.st.h - s[1] - s[3]) / 2, v.w * k * 1.16]; }
    /* na nízkom displeji scéna kúsok ustúpi doprava, aby sa vedľa stroja zmestila čitateľná fólia */
    rozsir() { if (!this.s0) return; for (this.sir = 1; ; this.sir += .05) { this.safeT = this.pole(this.s0); this.fh = null; if (this.filmHome().px >= 56 || this.sir > 1.24 || !this.phone) return; } }
    /* ---- prechody ---- */
    tween(dur, f, delay = 0) { return new Promise(ok => { const j = { t: -delay, d: this.calm ? Math.min(dur, .01) : dur, f, ok }; this.jobs.add(j); this.wake(); }); }
    async machine(name) {
      if (!this.m[name]) { const pack = await load(PACK[name]); if (!this.m[name]) { const s = new KIND[PACK[name]](name, pack); s.group.visible = false; this.M.add(s.group); this.m[name] = s; } }
      const old = this.cur && this.mm(); if (old === this.m[name]) { this.settle(); return; } const from = this.cur && [this.C.position.x, this.C.position.z, this.C.rotation.y], v0 = this.st.view; this.want = name;
      if (old && !this.calm) { await this.tween(.5, k => { this.slide = -3.6 * k * k; this.layout(); this.free(); }); if (this.want !== name) return; }
      if (old) old.group.visible = false; this.cur = name; const s = this.mm(); s.group.visible = true; this.kfrom = from || null; this.kt = 0; this.slide = old && !this.calm ? -3.6 : 0; this.fh = null; this.layout(); this.free(); if (this.mode === 'vyber') this.rozsir(); this.rest(); const v1 = this.view();
      if (!old) { this.settle(); return; } this.st.view = v0; this.st.go(v1, this.calm ? 0 : 1.0);
      await this.tween(.85, k => { this.slide = -3.6 * (1 - out(k)); this.kt = ease(k); this.layout(); this.free(); this.filmIdle(); }); this.kfrom = null; this.slide = 0; this.layout(); this.free();
    }
    product(id) { this.prod = id; if (this.mode === 'vyber') { if (this.cur === 'vysivanie') this.rest(); this.tween(.55, k => { this.nudge = { id, k: Math.sin(k * Math.PI) }; this.free(); }).then(() => { this.nudge = null; this.free(); this.st.touch(); }); } }
    /* motív: plátno, prípadne výšivka {tex, nit, ord, path, colors} */
    motif(cv, sew) { this.cv = cv; this.sew = sew || null; this.film.art(cv); this.fh = null; this.ptex && this.ptex.dispose(); const t = (this.ptex = texture(cv)); t.generateMipmaps = true; if (this.mode === 'vyber') { const q = this.sir; if (this.cur) this.rozsir(); this.filmIdle(); if (this.cur && q !== this.sir && !this.slide && !this.kfrom) this.st.go(this.view(), this.calm ? 0 : .6); } this.dress(); }
    dress() { for (const id in this.o) { const o = this.o[id]; if (id !== this.prod || this.mode === 'vyber') { if (!o.kept) o.ink(0); } } const o = this.obj(); if (!o || this.mode === 'vyber') { this.st.touch(); this.wake(); return; } o.art(this.sew ? this.sew.tex : this.ptex, this.sew); o.ink(1); this.st.touch(); this.wake(); }
    place(p, side = 1) { const o = this.obj(); o.set(p, side); if (this.mode === 'miesto') { put(o.group, this.prod === 'banner' ? this.showP() : this.face(1)); if (this.prod === 'tricko') this.K.vesiak.quaternion.copy(Q(0, side < 0 ? Math.PI : 0)); } this.st.touch(); this.wake(); }
    async step(mode, dur = 1.25) {
      const was = this.mode; if (this.playing) { this.playing = false; } this.mode = mode; const v0 = this.st.view;
      if (mode === 'vyber') { const o = this.obj(); if (o && !o.kept) o.ink(0); this.dress(); this.layout(); this.free(); this.rest(); this.st.view = v0; this.st.go(this.view(), this.calm ? 0 : dur); return; }
      if (mode === 'miesto') {
        this.dress(); const id = this.prod, o = this.obj();
        if (id === 'banner' && was === 'vyber' && !this.calm) { this.fly = true; this.st.go(this.near('banner'), 1.5); const a = this.homeOf('banner'), b = this.showP(), f = this.filmHome(); o.ink(0); o.printed(9);
          await this.tween(1.9, k => { const l = ease(seg(k, 0, .52)), u = ease(seg(k, .46, 1)); const w = fly(a, P(b.p, b.q), [a.p.clone().add(V(-.1, .75, .55))], seg(k, 0, .54), .1, .9); put(o.group, w); o.roll(u); if (u >= 1) o.hang(); o.cord(k > .5); this.film.fade(1 - seg(k, .1, .4)); void l; void f; });
          await this.tween(.45, k => { if (this.mode === 'miesto') o.ink(k); }); this.fly = false; if (this.mode === 'miesto') this.settle(); return; }
        this.stage0(); this.st.view = v0; this.st.go(this.near(), this.calm ? 0 : dur); return;
      }
      if (mode === 'hotovo') { this.settle(); }
    }
    /* ---- výroba ---- */
    run() { this.mode = 'vyroba'; this.time = 0; this.v0 = this.st.view; this.plan(); this.playing = true; this.wake(); return new Promise(ok => (this.done = ok)); }
    skip() { if (this.mode === 'vyroba') { this.time = this.len; this.end(); } }
    seek(t) { this.time = clamp(t, 0, this.len); this.timeline(this.time); this.st.touch(); }
    end() { this.playing = false; this.timeline(this.len); this.mode = 'hotovo'; this.obj().ink(1); this.settle(); const f = this.done; this.done = null; f && f(); }
    plan() {
      const o = this.obj(), M = this.mm(), id = this.prod, side = o.u.uSide.value; this.A = id === 'banner' ? this.showP() : this.face(1); this.fA = null; const u = o.pos, W = p => world(M.group, p), flat = Q(-H, 0, 0); this.layout();
      const key = this.cur === 'sublimacia' ? (id === 'hrncek' ? 'mug' : 'press') : this.cur === 'bannery' ? 'print' : 'sew'; this.key = key;
      if (key === 'press') { this.B = W(P(V(-.2, BT + .1586, .03))); this.F = W(P(V(-.2 + u.x, BT + .1586 + .0100, .03 - (u.y - .09)), flat)); this.len = 13.6; }
      if (key === 'mug') { const a = u.x / MR; this.H0 = W(P(V(.42, BT + .34, .16), Q(0, H - a, 0))); this.B = W(P(V(.42, BT + .076, .055), Q(0, -H, 0))); this.len = 14.2; }
      if (key === 'print') { this.F = W(P(V(.95, 1.36, .10), Q(-.25, 0, 0))); this.len = 15; }
      if (key === 'sew') {
        M.kit(id); this.rise = id === 'tricko' ? .0088 : id === 'siltovka' ? .0012 : .0068; const n = V(0, ZS + this.rise, NZ);
        if (id === 'tricko') { this.off = V(-u.x, 0, u.y - .09); M.p.ram.position.z = -(.1775 - u.y) - .0; }
        this.F = W(P(n.clone().add(V(0, .0022, 0)), flat)); this.sew0 = 3.5; this.sew1 = id === 'nasivka' ? 10.6 : 11.2; this.len = id === 'nasivka' ? 15.2 : 14.6;
      }
      const q = { press: [2.1, 3.6], mug: [1.9, 3.6], print: [3.4, 10.4], sew: id === 'nasivka' ? [3.5, 10.6] : [2.0, 3.5] }[key]; this.marks = q.map(v => v / this.len); this.timeline(0);
    }
    timeline(t) { this.layout(); for (const id in this.o) if (id !== this.prod) put(this.o[id].group, this.homeOf(id)); this.film.tlac.value = this.key === 'press' ? 1 - smooth(seg(t, 5, 6.6)) : this.key === 'mug' ? 1 - smooth(seg(t, 5.4, 7)) : 1; this['t_' + this.key](t); }
    cam(list, t) { const val = e => (typeof e[2] === 'function' ? e[2]() : e[2]); let a = list[0]; for (const b of list.slice(1)) { if (this.calm) { if (t >= b[0] - b[1] * .5) a = b; continue; } if (t <= b[0]) return void this.st.place(Stage.mix(val(a), val(b), smooth(seg(t, b[0] - b[1], b[0])))); a = b; } this.st.place(val(a)); }
    /* kamera ide s výrobkom medzi stolom a strojom */
    chase(w, h, dy = 0) { return () => { const g = this.obj().group.position, r = this.cfg; return { at: V(g.x, g.y + dy, g.z), az: (r.k[2] + r.m[2] + .34) / 2, el: .16, w: w * (this.phone ? .9 : 1.1), h: h * (this.phone ? .9 : 1.1) }; }; }
    /* smer v súradniciach stroja */
    dir(x, y, z) { return V(x, y, z).applyQuaternion(this.mm().group.getWorldQuaternion(new T.Quaternion())); }
    /* fólia letí z ľavej strany na miesto */
    filmFly(t, a, b, to, w, land = {}, via = null) { const f = this.film, k = seg(t, a, b), S = Math.max(.42 * f.m.iw / Math.max(f.m.iw, f.m.ih), w); if (k <= 0) { f.fade(0); return; } if (!this.fA) this.fA = P(to.p.clone().add(this.dir(...(this.key === 'print' ? [-2.6, .35, 1.1] : [-1.5, .55, .9]))), Q(0, this.cfg.m[2] + .3, 0)); f.size(lerp(S, w, ease(seg(k, .1, .95)))); f.bend({ curl: .8 * (1 - smooth(seg(k, 0, .5))), sag: .05 * Math.sin(k * Math.PI) + .025 * (1 - k), ...land }); f.fade(1); const v = via || [[-.55, .34, .62], [-.10, .16, .34]]; put(f.group, fly(this.fA, P(to.p, to.q), v.map(q => to.p.clone().add(this.dir(...q))), k, .06, .74)); }
    cloth(a, b, t, dir) { /* let trička medzi vešiakom a strojom */ const o = this.o.tricko, k = ease(t), side = o.u.uSide.value, m = smooth(dir > 0 ? seg(t, .16, .66) : seg(t, .32, .84)), lay = dir > 0 ? m : 1 - m, g = a.p.clone(), up = dir > 0 ? [g.clone().add(V(-.05, .22, .42)), b.p.clone().lerp(g, .32).setY(Math.max(g.y, b.p.y) + .34).add(V(0, 0, .25)), b.p.clone().add(V(0, .20, .01))] : [a.p.clone().add(V(0, .20, .02)), a.p.clone().lerp(b.p, .68).setY(Math.max(a.p.y, b.p.y) + .34).add(V(0, 0, .25)), b.p.clone().add(V(-.05, .20, .40))]; void k;
      put(o.group, dir > 0 ? fly(a, b, up, t, .12, .64) : fly(a, b, up, t, .34, .86)); o.pose(1 - lay, side > 0 ? lay : 0, side < 0 ? lay : 0); o.fl.value.set(.0075 * Math.sin(Math.PI * clamp(t)) * (1 - lay), t * 9); }

    t_press(t) {
      const o = this.obj(), M = this.mm(), f = this.film, vM = this.shot('lis'), vW = this.shot('lisW');
      const A = this.A, B = this.B; if (t < 2.1) this.cloth(A, B, seg(t, .15, 2.1), 1); else if (t < 10.1) { put(o.group, B); const s = o.u.uSide.value; o.pose(0, s > 0 ? 1 : 0, s < 0 ? 1 : 0); o.fl.value.x = 0; } else this.cloth(B, A, seg(t, 10.1, 12.3), -1);
      M.lid(1 - ease(seg(t, 3.5, 4.5)) * (1 - ease(seg(t, 7.3, 8.3)))); const pr = seg(t, 4.5, 7.2); M.dis.set(t < 4.4 ? '' : t < 7.3 ? 'Lisujem' : 'Hotovo', t > 7.3 ? 1 : pr); o.ink(t > 5.5 ? 1 : 0); this.stat = t < 2 ? 0 : t < 3.5 ? 1 : t < 7.3 ? 2 : t < 9.9 ? 3 : 4;
      if (t < 3.3) this.filmFly(t, 1.5, 3.3, this.F, o.pos.w); else if (t < 8.4) { f.size(o.pos.w); f.bend({}); f.fade(1); put(f.group, this.F); }
      else { const k = seg(t, 8.4, 9.9), p = ease(seg(k, 0, .72)); f.size(o.pos.w); f.bend({ peel: p }); put(f.group, this.F); f.group.position.add(V(-.9, .30, .15).multiplyScalar(ease(seg(k, .55, 1)))); f.fade(1 - smooth(seg(k, .74, 1))); }
      this.steam(t, 7.45, world(M.group, P(V(-.2, BT + .19, .28))).p); const C = this.chase(1.15, 1.0, -.02); this.cam([[0, 0, this.v0], [.95, .95, C], [2.3, 1.2, vW], [3.6, 1.1, vM], [7.4, 3.4, this.shot('lis2')], [9.6, 1.6, vM], [11.1, 1.1, C], [12.9, 1.6, this.near('tricko', true)]], t);
      this.K.vesiak.quaternion.copy(Q(0, o.u.uSide.value < 0 ? Math.PI : 0));
    }
    t_mug(t) {
      const o = this.obj(), M = this.mm(), f = this.film, A = this.A, H0 = this.H0, B = this.B, u = o.pos; let g;
      if (t < 1.9) g = fly(A, H0, [A.p.clone().add(V(0, .24, .16)), A.p.clone().lerp(H0.p, .55).add(V(0, .34, .2))], seg(t, .1, 1.9)); else if (t < 3.6) g = H0; else if (t < 4.6) { const k = ease(seg(t, 3.6, 4.6)); g = mid(H0, B, k); g.p.y = lerp(H0.p.y, B.p.y, ease(seg(t, 3.95, 4.6))); g.q = H0.q.clone().slerp(B.q, ease(seg(t, 3.6, 4.35))); g.p.x = lerp(H0.p.x, B.p.x, ease(seg(t, 3.6, 4.2))); g.p.z = lerp(H0.p.z, B.p.z, ease(seg(t, 3.6, 4.2))); } else if (t < 8.4) g = B; else if (t < 9.5) { g = mid(B, H0, ease(seg(t, 8.4, 9.5))); g.p.y = lerp(B.p.y, H0.p.y, ease(seg(t, 8.4, 9.0))); g.q = B.q.clone().slerp(H0.q, ease(seg(t, 8.75, 9.5))); } else if (t < 10.7) g = H0; else { g = fly(H0, A, [A.p.clone().lerp(H0.p, .45).add(V(0, .34, .2)), A.p.clone().add(V(0, .22, .14))], seg(t, 10.7, 12.5)); const s = ease(seg(t, 11.6, 13.7)); g.q = g.q.clone().multiply(Q(0, -6.283 * s, 0)); }
      put(o.group, g); M.jaw(1 - ease(seg(t, 4.55, 5.2)) * (1 - ease(seg(t, 7.8, 8.4)))); M.dis.set(t < 5.2 ? '' : t < 7.8 ? 'Lisujem' : 'Hotovo', t < 5.2 ? 0 : seg(t, 5.2, 7.7)); o.ink(t > 6 ? 1 : 0); this.stat = t < 1.8 ? 0 : t < 3.6 ? 5 : t < 7.8 ? 6 : t < 10.6 ? 3 : 4;
      /* fólia sa ovinie okolo hrnčeka a cestuje s ním */
      const onMug = () => { o.group.updateMatrixWorld(true); const s = o.at(u.x, u.y), q = Q(0, -(-H - u.x / MR) + Math.PI, 0); const wq = o.group.quaternion.clone().multiply(Q(0, -H - u.x / MR + 0, 0)); void q; return P(s.p.clone().addScaledVector(s.n, .0012), wq); };
      const wr = k => ({ wrap: [MR + .0012, Math.max(k, .0001)] });
      if (t < 3.5) { const T0 = onMug(); this.filmFly(t, 1.5, 3.1, T0, u.w, wr(ease(seg(t, 2.7, 3.5)))); if (t > 3.1) put(f.group, T0); } else if (t < 9.5) { f.size(u.w); f.bend(wr(1)); f.fade(1); put(f.group, onMug()); }
      else { const k = seg(t, 9.5, 10.8), T0 = onMug(); f.size(u.w); f.bend(wr(1 - ease(seg(k, 0, .55)))); put(f.group, T0); f.group.position.add(V(-.55, .22, .25).multiplyScalar(ease(seg(k, .3, 1)))); f.fade(1 - smooth(seg(k, .6, 1))); }
      this.steam(t, 7.95, world(M.group, P(V(.42, BT + .22, .06))).p); const C = this.chase(.62, .5, .06); this.cam([[0, 0, this.v0], [.85, .85, C], [2.1, 1.1, this.shot('mug')], [5.0, 1.6, this.shot('mug2')], [7.7, 2.2, this.shot('mug3')], [9.6, 1.6, this.shot('mug')], [11.6, 1.0, C], [13.2, 1.5, this.near('hrncek', true)]], t);
    }
    t_print(t) {
      const o = this.obj(), M = this.mm(), f = this.film, A = this.A, u = o.pos, head = .335; void u;
      /* list je opísaný polohou v smere pohybu: 0 = zadná štrbina, potom platňa, oblúk a voľný okraj */
      const Z0 = -.215, L1 = .445, R = .085, seat = (s, F, rise) => { const d = F - s; if (d <= L1) { const back = Math.max(0, -d); return [ZP + .0028 + rise * smooth(clamp(back * 2.2)) - .05 * smooth(clamp((back - .25) * 1.4)), Z0 + d]; } const e = (d - L1) / R; if (e < 1.35) return [ZP + .0028 - R * (1 - Math.cos(e)), Z0 + L1 + R * Math.sin(e)]; const w = d - L1 - R * 1.35; return [ZP + .0028 - R * (1 - Math.cos(1.35)) - w * .985, Z0 + L1 + R * Math.sin(1.35) + .03 * (1 - Math.exp(-w * 7))]; };
      const end = BL + L1 + R * 1.35 + .02, feed = t < 3.4 ? lerp(-.30, head, ease(seg(t, 2.2, 3.4))) : t < 10.4 ? lerp(head, head + BL, seg(t, 3.4, 10.4)) : lerp(head + BL, end, ease(seg(t, 10.4, 11.5)));
      const passes = 12, w = seg(t, 3.4, 10.4) * passes, i = Math.min(passes - 1, Math.floor(w)), k = smooth(w - i), on = t > 3.3 && t < 10.5, x = (i % 2 ? -1 : 1) * lerp(.64, -.64, k); M.car(on ? x : t <= 3.3 ? lerp(.62, .64, 1) : lerp(-.64 * (passes % 2 ? 1 : -1), .62, ease(seg(t, 10.5, 11.3)))); M.dis.set(t < 3.3 ? '' : t < 10.4 ? 'Tlačím' : 'Hotovo', seg(t, 3.4, 10.4)); this.stat = t < 2.2 ? 7 : t < 3.5 ? 8 : t < 10.5 ? 9 : 4;
      o.ink(1); o.eyes(seg(t, 12.6, 13.4)); o.printed(t < 3.4 ? -1 : t < 10.4 ? feed - head : 9, on ? x : 9, i % 2 ? -1 : 1);
      const lie = world(M.group, P(V(-.0, 0, 0)));
      if (t < 2.2) { /* z plátna do ľahu: spodný okraj smeruje k stroju */
        const h = ease(seg(t, .5, 2.0)), a = -H * h, top = A.p.clone(), end0 = V(0, ZP + .0028 + .06, Z0 - .30 - BL).applyQuaternion(lie.q).add(lie.p), c = curve([top, top.clone().lerp(end0, .45).add(V(0, .30, -.12)), end0], h); o.path(s => { const d = s - BL; const sag = .05 * Math.sin(s / BL * 3.14) * Math.sin(h * Math.PI); return [d, sag, 0]; });
        put(o.group, P(c, A.q.clone().slerp(lie.q, h).multiply(Q(a, 0, 0)))); o.cord(t < .35); }
      else if (t < 11.5) { o.path(s => { const [y, z] = seat(s, feed, .060); return [y, z, 0]; }); put(o.group, lie); o.cord(false); }
      else { const k = ease(seg(t, 11.5, 13.3)), a = P(V(0, ZP + .0028 - R * (1 - Math.cos(1.35)) - (end - L1 - R * 1.35 - BL) * .985, Z0 + L1 + R * Math.sin(1.35) + .01).applyQuaternion(lie.q).add(lie.p), lie.q), b = A; o.path(s => { const d = s - BL; return [d, lerp(.03 * (1 - Math.exp(d * 7)), .006 * Math.sin(s / BL * 3.1), k) + .04 * Math.sin(k * Math.PI) * Math.sin(s * 4), 0]; }); const g = fly(a, b, [a.p.clone().add(this.dir(0, .42, .50)), b.p.clone().add(this.dir(0, .02, .52))], seg(t, 11.5, 13.3), 0, .9); put(o.group, g); o.cord(t > 13.1); }
      /* fólia s motívom sa zasunie do stroja */
      if (t < 2.4) { const S = .26; this.filmFly(t, .1, 1.6, this.F, S / Math.max(1, f.m.ih), {}, [[-1.15, .30, .72], [-.10, .20, .30]]); const k = ease(seg(t, 1.6, 2.3)); if (t > 1.6) { put(f.group, this.F); f.group.position.y -= .26 * k; f.fade(1 - smooth(seg(t, 1.85, 2.3))); } } else f.fade(0);
      this.cam([[0, 0, this.v0], [2.0, 2.0, this.shot('zoz')], [3.9, 1.4, this.shot('zoz2')], [7.4, 3.0, this.shot('pred')], [11.2, 3.2, this.shot('pred2')], [12.4, 1.2, this.shot('von')], [14.2, 1.8, this.near('banner', true)]], t);
    }
    t_sew(t) {
      const o = this.obj(), M = this.mm(), f = this.film, A = this.A, id = this.prod, u = o.pos, S = this.sew, { sew0: s0, sew1: s1 } = this, side = o.u.uSide.value, W = p => world(M.group, p); void side;
      const k = seg(t, s0, s1), on = t > s0 && t < s1, pt = S ? S.path(k) : [0, 0, 0], amp = smooth(seg(t, s0 - .4, s0)) * (1 - smooth(seg(t, s1, s1 + .4))), sx = pt[0] * u.w * amp, sy = pt[1] * u.h * amp, col = S ? pt[2] : 0;
      M.p.hlava.position.x = lerp(M.p.hlava.position.x, amp ? ((col % 6) - 2.5) * .0262 : 0, this.playing ? .16 : 1); const beat = on ? Math.abs(Math.sin(t * 34)) : 1; M.needle(on ? beat * .55 : 1, this.rise - .001); M.dis.set('', k, this.cv);
      const base = V(-sx, 0, sy), up = 1 - ease(seg(t, 1.9, 2.5)) * (1 - ease(seg(t, s1 + .2, s1 + .8)));
      const rel = p => { const w = W(p); return w; }; let X, X0;
      if (id === 'tricko') { X0 = P(this.off.clone().add(V(0, ZS + .0022, NZ))); X = P(X0.p.clone().add(base)); M.p.doska.position.copy(X.p).y = ZS; M.p.obruc.position.set(base.x, ZS + .0092 + up * .24, NZ + base.z); M.p.obruc.visible = up < .98; M.p.ram.position.set(base.x, 0, base.z - (.1775 - u.y)); }
      if (id === 'nasivka') { M.p.kruh.position.set(base.x, ZS, NZ + base.z); M.p.platno.position.copy(M.p.kruh.position); M.p.ram.position.copy(base); X = P(V(base.x - u.x, ZS + .0036, NZ + base.z + u.y)); X0 = P(V(-u.x, ZS + .0036, NZ + u.y)); }
      if (id === 'siltovka') { const fr = (x, y) => { const s = o.surf(x, y), e = .002, a = o.surf(x, y + e).p.sub(o.surf(x, y - e).p).normalize(), n = s.n, v = a.sub(n.clone().multiplyScalar(a.dot(n))).normalize(), c = v.clone().cross(n), m = new T.Matrix4().makeBasis(c, v, n), b = new T.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)), q = new T.Quaternion().setFromRotationMatrix(b.multiply(m.invert())); return P(V(0, ZS + this.rise, NZ).sub(s.p.clone().applyQuaternion(q)), q); }; X0 = fr(u.x, u.y); X = amp ? fr(u.x + sx, u.y + sy) : X0; put(M.p.drziak, X); M.p.ram.position.set(-sx * .4, 0, sy * .6 + .03); }
      const back = s1 + (id === 'nasivka' ? 1.9 : .9), end = back + (id === 'tricko' ? 2.1 : 1.8);
      if (id === 'tricko') { if (t < 2.0) this.cloth(A, rel(X0), seg(t, .1, 2.0), 1); else if (t < back) { put(o.group, rel(X)); o.pose(0, 1, 0); o.fl.value.x = 0; } else this.cloth(rel(X0), A, seg(t, back, end), -1); }
      else { const b = rel(X0), ax = id === 'siltovka' ? V(0, .02, .34).applyQuaternion(M.group.getWorldQuaternion(new T.Quaternion())) : V(0, .22, 0), pre = b.p.clone().add(ax);
        if (t < 2.0) put(o.group, fly(A, b, [A.p.clone().add(V(-.04, .26, .22)), A.p.clone().lerp(pre, .6).add(V(0, .24, .22)), pre], seg(t, .1, 2.0), .1, .72)); else if (t < back) put(o.group, rel(X)); else put(o.group, fly(b, A, [pre, A.p.clone().lerp(pre, .55).add(V(0, .24, .24)), A.p.clone().add(V(-.04, .22, .20))], seg(t, back, end), .26, .9)); }
      if (id === 'nasivka') o.arc(t < 1.6 ? 1 : t < 2.1 ? 1 - seg(t, 1.6, 2.1) : ease(seg(t, s1 + .1, s1 + 1.6)));
      o.ink(1, t < s0 ? 0 : t < s1 ? k : 2); this.stat = t < 2 ? 0 : t < s0 ? 10 : t < s1 ? 11 : id === 'nasivka' && t < back ? 12 : 4;
      if (t < s0) { this.filmFly(t, 1.7, 3.2, this.F, u.w, id === 'siltovka' ? { wrap: [.105, Math.max(.0001, ease(seg(t, 2.7, 3.2)))] } : {}, [[-.30, .20, .62], [0, .03, .22]]); if (id === 'siltovka' && t > 1.7) f.group.rotateZ(Math.PI * ease(seg(t, 2.0, 2.9))); if (t > 3.2) { put(f.group, this.F); if (id === 'siltovka') f.group.rotateZ(Math.PI); } }
      else { const d = 1 - smooth(seg(t, s0 + .3, s0 + 2.0)); f.size(u.w); f.bend(id === 'siltovka' ? { wrap: [.105, 1] } : {}); put(f.group, this.F); f.group.position.copy(W(P(V(base.x, ZS + this.rise + .0022, NZ + base.z))).p); if (id === 'siltovka') f.group.rotateZ(Math.PI); f.fade(d); }
      const C = id === 'tricko' ? this.chase(1.15, 1.0, -.02) : this.chase(.66, .54, .03), m = (back + end) / 2; this.cam([[0, 0, this.v0], [.9, .9, C], [2.2, 1.2, this.shot('vysW')], [3.8, 1.3, this.shot('vys')], [s1 - .6, 5.0, this.shot('vys2')], [back + .1, 1.0, this.shot('vysW')], [m + .1, 1.0, C], [end + .6, 1.5, this.near(id, true)]], t);
    }
    /* zábery na stroj počas výroby */
    shot(n) {
      const M = this.mm().group, r = this.cfg.m[2], c = (x, y, z) => { M.updateWorldMatrix(true, false); return V(x, y, z).applyMatrix4(M.matrixWorld); }, s = this.phone ? .92 : 1.12, v = (at, az, el, w, h) => ({ at, az, el, w: w * s, h: h * s }), sz = this.prod === 'tricko' ? 1 : .62;
      switch (n) {
        case 'lisW': return v(c(-.12, 1.10, .0), r + .36, .30, 1.75, 1.25); case 'lis': return v(c(-.17, 1.06, .04), r + .34, .52, 1.08, .92); case 'lis2': return v(c(-.12, 1.02, .02), r + .46, .26, .98, .80);
        case 'mug': return v(c(.38, 1.06, .08), r + .26, .22, .74, .62); case 'mug2': return v(c(.40, .95, .02), r + .30, .34, .60, .46); case 'mug3': return v(c(.41, .93, .02), r + .44, .24, .52, .40);
        case 'zoz': return v(c(.0, 1.12, -.35), r + .62, .52, 2.3, 1.75); case 'zoz2': return v(c(.05, .98, -.12), r + .66, .60, 2.0, 1.45); case 'pred': return v(c(.05, .86, .12), r + .42, .42, 1.95, 1.25); case 'pred2': return v(c(.05, .66, .20), r + .34, .24, 1.9, 1.25); case 'von': return v(c(.05, 1.30, .45), r + .20, .14, 2.3, 2.0);
        case 'vysW': return v(c(.02, 1.12, .16), r + .46, .26, 1.15, 1.02); case 'vys': return v(c(.0, 1.05, .28), r + .42, .52, .70 * lerp(1, sz, .6), .56 * lerp(1, sz, .6)); default: return v(c(.0, 1.04, .29), r + .26, .60, .56 * sz, .44 * sz);
      }
    }
    /* para po otvorení lisu: pár mäkkých obláčikov */
    steam(t, at, p) {
      if (!this.puf) { const c = canvas(128, 128), g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.4, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const x = texture(c); this.puf = Array.from({ length: 7 }, (_, i) => { const o = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: x, transparent: true, depthWrite: false, opacity: 0 })); o.renderOrder = 9; o.userData.i = i; this.st.scene.add(o); return o; }); }
      for (const o of this.puf) { const i = o.userData.i, k = seg(t, at + i * .10, at + 1.5 + i * .16); o.visible = k > 0 && k < 1; if (!o.visible) continue; o.position.set(p.x + (noise(i) - .5) * .34 + .05 * Math.sin(k * 4 + i), p.y + k * (.26 + noise(i + 9) * .16), p.z + (noise(i + 4) - .5) * .12); o.scale.setScalar(.10 + k * .26); o.quaternion.copy(this.st.cam.quaternion); o.material.opacity = .30 * Math.sin(Math.PI * Math.min(1, k * 1.05)) * (1 - k * .5); }
    }

    /* ---- výber dotykom ---- */
    ray(x, y) { const r = this.st.cv.getBoundingClientRect(), R = new T.Raycaster(); R.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), this.st.cam); return R; }
    pick(x, y) { if (this.mode !== 'vyber' || !this.C) return null; let b = null, d = 1e9; const pad = this.phone ? 24 : 10, r = this.st.cv.getBoundingClientRect(), S = { tricko: [.30, .40, 0], hrncek: [.075, .075, MH / 2], siltovka: [.11, .085, .05], nasivka: [.075, .075, 0], banner: [.07, .65, 0] }; for (const id in this.o) { const g = this.o[id].group, p = this.st.px(g.position.clone().add(V(0, S[id][2], 0))), k = this.st.h / (2 * Math.tan(this.st.cam.fov * Math.PI / 360) * this.st.cam.position.distanceTo(g.position)), dx = Math.abs(x - r.left - p[0]) - S[id][0] * k, dy = Math.abs(y - r.top - p[1]) - S[id][1] * k, e = Math.max(dx, dy); if (e < pad && e + (id === 'tricko' ? 12 : 0) < d) { d = e + (id === 'tricko' ? 12 : 0); b = id; } } return b; }
    hitFlat(x, y) { const o = this.obj(); o.group.updateMatrixWorld(true); return o.hit(this.ray(x, y)); }
    /* rohy motívu na obrazovke */
    box(px = 0) { const o = this.obj(), u = o.pos, R = this.spec().round; o.group.updateMatrixWorld(true); const c = (x, y) => { const r = Math.hypot(x, y); if (R && r > R) { x *= R / r; y *= R / r; } const s = o.at(x, y), v = this.st.px(s.p), n = s.n.dot(this.st.cam.position.clone().sub(s.p).normalize()); return [v[0], v[1], n]; }, q = (x, y) => this.st.px(o.at(x, y).p), e = .004, i0 = q(u.x - e, u.y), i1 = q(u.x + e, u.y), pad = px * 2 * e / (Math.hypot(i0[0] - i1[0], i0[1] - i1[1]) || 1), W = u.w + 2 * pad, w = W / 2, h = u.h / 2 + pad, L = []; for (let i = 0; i < 8; i++) L.push(c(u.x - w + W * i / 8, u.y + h)); for (let i = 0; i < 6; i++) L.push(c(u.x + w, u.y + h - h * i / 3)); for (let i = 0; i < 8; i++) L.push(c(u.x + w - W * i / 8, u.y - h)); for (let i = 0; i < 6; i++) L.push(c(u.x - w, u.y - h + h * i / 3)); return { line: L, br: c(u.x + w, u.y - h), tl: c(u.x - w, u.y + h), c: c(u.x, u.y) }; }

    /* ---- slučka ---- */
    wake() { if (!this.raf && this.vis && !document.hidden && this.cur) { this.last = 0; this.raf = requestAnimationFrame(this.loop); } }
    loop(ts) {
      this.raf = 0; if (!this.vis || document.hidden || this.st.dead) return; const dt = this.last ? Math.min(.12, (ts - this.last) / 1000) : .016, raw = this.last ? ts - this.last : 16; this.last = ts; const { st } = this; let move = false;
      for (const j of [...this.jobs]) { j.t += dt; if (j.t < 0) { move = true; continue; } const k = clamp(j.t / j.d); j.f(k); move = true; if (k >= 1) { this.jobs.delete(j); j.ok(); } }
      if (this.playing) { this.time += dt * (this.rate || 1); move = true; if (this.time >= this.len) this.end(); else this.timeline(this.time); this.onstat && this.onstat(this.stat, this.time / this.len); }
      if (st.look(dt)) move = true;
      if (this.safeT) { const s = st.safe, k = 1 - Math.exp(-dt * 8); let d = 0; this.safeT.forEach((v, i) => { d = Math.max(d, Math.abs(v - s[i])); s[i] += (v - s[i]) * k; }); if (d > .4) move = true; else if (d > 0) { st.safe = this.safeT.slice(); st.touch(); } }
      if (move) { st.sh = true; this.speed(raw); st.draw(false); this.onframe && this.onframe(); this.raf = requestAnimationFrame(this.loop); return; }
      if (st.dpr !== st.full) { st.dpr = st.full; st.targets(); st.n = 0; }
      if (st.n < st.max) { const first = st.n === 0; st.draw(true); if (first) this.onframe && this.onframe(); this.raf = requestAnimationFrame(this.loop); }
    }
    /* slabší telefón: počas pohybu menej bodov, v pokoji zase plná ostrosť */
    speed(ms) { const s = this.ms, st = this.st; s.push(ms); if (s.length < 14) return; const a = s.slice().sort((p, q) => p - q)[7]; s.length = 0; if (a > 30 && this.low !== 3) { this.low = (this.low || 0) + 1; } const d = Math.max(.75, st.full * [1, .75, .56, .42][this.low || 0]); if (Math.abs(d - st.dpr) > .01) { st.dpr = d; st.targets(); } }
  }
  /* kruhový okraj nášivky sa obšíva dookola */
  SS.Nasivka.prototype.arc = function (k) { const m = this.rim; if (!m.userData.u) { const u = (m.userData.u = { value: 1 }), f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.uniforms.uArc = u; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uArc;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(fract(vBumpMapUv.x/118.+.25)>uArc)discard;'); }; m.customProgramCacheKey = () => 'lem-oblúk'; m.needsUpdate = true; } m.userData.u.value = k >= 1 ? 2 : k; };
  Object.assign(SS, { Rezia, LAY, STOPA, OBJEM, VYROBKY, PACK });
})();
