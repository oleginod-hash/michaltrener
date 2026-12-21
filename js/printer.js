/* Veľkoformátová tlačiareň. Fólia s fotkou vojde do stroja, hlava jazdí zo strany na stranu
   a z motívu pribúda presne to, čo už prešla. Hotový kus sa odreže a zavesí na výrobok vpravo. */
(() => {
  const T = THREE, { clamp, lerp, seg, ease, smooth, C, AZ, at, mat, paint, put, box, cyl, profile, decal, wordmark, texture, canvas, pose, fly, live } = SS;
  const CX = -.27, BANDS = 24, PASS = .33, FEED = .1, S0 = .2, SC = .78, BASE = .12, M = .05;
  const K = { expo: 1, foil: 2.3, start: 2.5 };

  /* Dráha materiálu: stôl, oblúk cez prednú hranu, zvislý vis, oblúk a podlaha. */
  const R1 = .15, R2 = .13, ZF = .17, Y0 = 1.024, HANG = Y0 - R1 - R2 - .008;
  const A = .37, B = A + R1 * Math.PI / 2, CC = B + HANG, D = CC + R2 * Math.PI / 2;
  const path = s => {
    if (s < A) return [ZF - (A - s), Y0];
    if (s < B) { const a = (s - A) / R1; return [ZF + Math.sin(a) * R1, Y0 - R1 + Math.cos(a) * R1]; }
    if (s < CC) return [ZF + R1, Y0 - R1 - (s - B)];
    if (s < D) { const a = (s - CC) / R2; return [ZF + R1 + R2 - Math.cos(a) * R2, .008 + R2 - Math.sin(a) * R2]; }
    return [ZF + R1 + R2 + (s - D), .008];
  };

  class Printer extends SS.Set3 {
    constructor(theme) {
      super(theme);
      this.key = 'bannery';
      this.build(); this.buildMedia(); SS.weld(this.b);
      this.products = [this.frame(), this.wall(), this.glass()];
      this.products.forEach((p, i) => { p.group.visible = !i; this.group.add(p.group); SS.weld(p.group); });
      this.riser = this.block(1, 1, .5, 0, 0); this.group.add(this.riser);
      this.layout(false);
    }

    layout(tall) {
      this.tall = tall;
      this.home = tall ? pose(at(-.62, 1.86, -.2), 0, AZ + .16, 0, .9) : pose(at(-1.56, .98, .15), 0, AZ + .24, 0, 1);
      const p = tall ? at(.62, 1.0, -.55) : at(1.55, 0, -.02), s = this.ps = tall ? .74 : 1, ry = AZ - (tall ? .12 : .3);
      this.products.forEach(o => { o.group.position.copy(p); o.group.rotation.y = ry; o.group.scale.setScalar(s); });
      this.riser.visible = tall; this.riser.position.set(p.x, .5, p.z); this.riser.rotation.y = ry;
      this.update(this.t);
    }

    /* výrobky: zavesený banner, tapeta na stene, nálepka na výklade */
    frame() {
      const g = new T.Group(), st = this.steel, d = mat(0x23252e, .5, .2);
      [-.6, .6].forEach(x => { box(.022, 1.42, .022, st, x, .71, 0, g, .002); box(.3, .016, .3, d, x, .008, 0, g, .002); });
      box(1.222, .022, .022, st, 0, 1.42, 0, g, .002); box(1.2, .014, .014, st, 0, .3, 0, g, .002);
      return { kind: 'banner', group: g, y: .86, z: .012, box: { w: 1.04, h: .9 }, eyes: true };
    }
    wall() {
      const g = new T.Group(), w = paint(0xf39a66, .95, { specularIntensity: .1 }), k = paint(0x202f80, .8);
      box(1.3, 1.46, .06, w, 0, .73, -.04, g, .002); box(1.3, .07, .016, paint(0xfffaf5, .6), 0, .035, -.004, g, .002);
      box(.3, .025, .26, k, .36, .3, .22, g, .002); [[-.13, -.11], [.13, -.11], [-.13, .11], [.13, .11]].forEach(([x, z]) => box(.022, .29, .022, k, .36 + x, .145, .22 + z, g, .001)); box(.3, .3, .02, k, .36, .47, .1, g, .002);
      return { kind: 'tapeta', group: g, y: .84, z: -.006, box: { w: 1.24, h: 1.12 } };
    }
    glass() {
      const g = new T.Group(), k = paint(0x202f80, .7), W = 1.16, H = 1.44;
      [[-W / 2, H / 2, .05, H], [W / 2, H / 2, .05, H], [0, H - .025, W, .05], [0, .1, W, .2]].forEach(([x, y, w, h]) => box(w, h, .07, k, x, y, 0, g, .002));
      const gl = live(put(new T.PlaneGeometry(W, H - .2), new T.MeshPhysicalMaterial({ color: 0xdfe9ff, transparent: true, opacity: .26, roughness: .03, clearcoat: 1, side: T.DoubleSide }), 0, .2 + (H - .25) / 2, 0, g)); gl.castShadow = false;
      return { kind: 'nalepka', group: g, y: .84, z: .012, box: { w: .84, h: .8 } };
    }

    build() {
      const g = this.group, b = this.b = new T.Group();
      b.scale.setScalar(SC); b.position.y = BASE; g.add(b);
      this.block(2.12, BASE, .98, 0, .02); this.contact(2.12, .98, 0, .02); this.contact(1.75, .34, -.05, -.02, BASE + .002, 0, .5, 0x0b1450);
      const beige = paint(0xfffaf5, .4, { clearcoat: .4, clearcoatRoughness: .3 }), dark = paint(0x202f80, .85, { specularIntensity: .2 }), mid = mat(0xa9acb8, .34, .8), black = mat(0x17181f, .5),
        steel = this.steel, silver = mat(0xe9ebf0, .3, .6), orange = SS.orange(this.theme.accent);

      /* bočné kryty a veľká skriňa vpravo */
      const cap = [[-.32, .8], [-.32, 1.27], [-.27, 1.345], [-.04, 1.36], [.04, 1.335], [.3, 1.1], [.34, 1.02], [.34, .9], [.3, .8]];
      profile(cap, .19, beige, -1.155, b, .01);
      profile(cap, .69, beige, .905, b, .01);
      const skirt = [[-.31, .755], [-.31, .84], [.325, .84], [.29, .755]];
      profile(skirt, .7, dark, .905, b, .008);
      profile(skirt, .2, dark, -1.155, b, .008);

      /* stred: chrbát, horný kryt, tmavá kapota */
      profile([[-.32, .82], [-.32, 1.27], [-.27, 1.345], [-.04, 1.36], [-.04, 1.33], [-.25, 1.315], [-.29, 1.26], [-.29, .82]], 1.64, beige, -.25, b, .004);
      profile([[-.05, 1.366], [.03, 1.348], [.185, 1.22], [.17, 1.198], [.02, 1.318], [-.05, 1.335]], 1.64, dark, -.25, b, .004);
      box(1.64, .32, .02, mat(0x2a2b2f, .7), -.25, 1.17, -.26, b, .004);
      box(1.64, .2, .5, mat(0x3a3b3f, .7), -.25, .9, -.04, b, .01);

      /* koľajnica, tyč, remeň, prítlačné kolieska */
      box(1.66, .055, .035, steel, -.25, 1.2, -.13, b, .006);
      cyl(.011, 1.66, steel, -.25, 1.128, -.1, b, 'x');
      box(1.66, .012, .006, black, -.25, 1.232, -.108, b, .002);
      for (let i = 0; i < 6; i++) {
        const x = -.94 + i * .272;
        box(.055, .05, .09, black, x, 1.085, -.1, b, .008);
        cyl(.017, .034, mat(0x35363a, .8), x, 1.044, -.055, b, 'x');
      }

      /* stôl s dierkami a oblá predná hrana */
      const holes = canvas(1024, 32), h = holes.getContext('2d');
      h.fillStyle = '#d9dade'; h.fillRect(0, 0, 1024, 32); h.fillStyle = '#54565b';
      for (let i = 0; i < 64; i++) h.fillRect(i * 16 + 4, 8, 8, 16);
      box(1.64, .014, .42, silver, -.25, 1.008, -.04, b, .004);
      const strip = put(new T.PlaneGeometry(1.62, .03).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: texture(holes), roughness: .5 }), -.25, 1.0165, .125, b);
      strip.castShadow = false;
      cyl(.012, 1.62, steel, -.25, 1.008, -.05, b, 'x');
      const ap = [[.16, 1.015]];
      for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; ap.push([ZF + Math.sin(a) * .14, .874 + Math.cos(a) * .14]); }
      ap.push([.31, .8], [.2, .8], [.16, .84]);
      profile(ap, 1.64, silver, -.25, b, 0);
      box(1.64, .05, .3, dark, -.25, .785, .13, b, .01);

      /* nápis na kapote */
      const tilt = -Math.atan2(.155, .128);
      const w = decal(.62, .082, wordmark('#fffaf5'), -.32, 1.291, .1125, b, 1200);
      w.rotation.x = tilt;

      /* ovládací panel v tvare šesťuholníka */
      const p = new T.Group();
      p.position.set(.985, 1.2205, .173);
      p.rotation.x = -Math.atan2(.26, .235);
      b.add(p);
      const hex = new T.Shape();
      [[-.17, 0], [-.095, .125], [.095, .125], [.17, 0], [.095, -.125], [-.095, -.125]].forEach(([x, y], i) => (i ? hex.lineTo(x, y) : hex.moveTo(x, y)));
      hex.closePath();
      put(new T.ExtrudeGeometry(hex, { depth: .006, bevelSize: .004, bevelThickness: .004, bevelSegments: 2 }), mat(0x33353b, .5), 0, 0, 0, p);
      this.lcd = decal(.13, .04, () => {}, 0, .07, .0115, p, 390);
      this.lcd.material.emissive = new T.Color(0xffffff);
      this.lcd.material.emissiveMap = this.lcd.material.map;
      this.lcd.material.emissiveIntensity = .35;
      const key = mat(0xf0e3a8, .5);
      [[0, .018], [0, -.052], [-.042, -.017], [.042, -.017], [-.1, .03], [-.1, -.03], [.1, .03], [.1, -.03]].forEach(([x, y]) => box(.026, .02, .01, key, x, y, .013, p, .001));
      cyl(.016, .012, mat(0x2f6bff, .3, 0, { emissive: 0x2f6bff, emissiveIntensity: 1.6 }), 0, -.096, .014, p, 'z');

      /* podstavec */
      [-1.12, .95].forEach(x => { box(.1, .72, .17, mid, x, .43, 0, b, .003); box(.11, .06, .84, dark, x, .05, .02, b, .003); });
      box(2.0, .1, .05, dark, -.085, .3, -.1, b, .003);
      cyl(.05, 1.6, beige, -.1, .4, -.02, b, 'x'); cyl(.05, 1.6, orange, -.1, .5, -.03, b, 'x');
      [-.92, .72].forEach(x => box(.02, .26, .16, dark, x, .42, -.03, b, .002));
      cyl(.075, 1.5, beige, -.25, .92, -.42, b, 'x'); [-1.02, .52].forEach(x => cyl(.1, .02, dark, x, .92, -.42, b, 'x'));

      /* tlačová hlava */
      const c = this.head = new T.Group();
      box(.2, .15, .25, black, 0, 1.13, .035, c, .02);
      box(.17, .012, .2, mat(0x2c2d31, .4), 0, 1.209, .035, c, .006);
      box(.12, .004, .05, orange, 0, 1.217, .09, c, .002);
      box(.16, .012, .16, steel, 0, 1.05, .04, c, .004);
      const led = this.led = SS.live(box(.15, .006, .012, mat(0xffffff, .3, 0, { emissive: 0xffc9a0, emissiveIntensity: 2.4 }), 0, 1.07, .163, c, .002));
      led.castShadow = false;
      b.add(c);



      /* čistý hárok, ktorý sa pred tlačou presunie z výrobku do stroja */
      this.blank = live(put(new T.PlaneGeometry(1, 1), new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .5, side: T.DoubleSide, clearcoat: .2 }), 0, 0, 0, g));
      this.stub = live(put(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.blank.material, 0, 0, 0, b));
      const em = mat(0xcfd3dc, .25, 1);
      this.eyes = Array.from({ length: 4 }, () => live(put(new T.TorusGeometry(.0135, .005, 10, 26), em, 0, 0, 0, g)));
    }

    buildMedia() {
      const N = this.N = 150, M = 3;
      const geo = new T.BufferGeometry(), n = (N + 1) * M;
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
      const idx = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) {
        const a = i * M + j, b = a + M;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      geo.setIndex(idx);
      this.u = { uDone: { value: 0 }, uBand: { value: 1 }, uHead: { value: 0 }, uDir: { value: 1 } };
      const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .42, clearcoat: .25, clearcoatRoughness: .35, side: T.DoubleSide });
      m.map = texture(canvas(4, 4));
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u);
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uDone,uBand,uHead,uDir;')
          .replace('#include <map_fragment>', `
            vec2 p = vMapUv;
            vec2 aa = fwidth(p), e = smoothstep(vec2(0.), aa, p) * smoothstep(vec2(0.), aa, 1. - p);
            float inside = e.x * e.y;
            float passed = uDir > 0. ? step(p.x, uHead) : step(uHead, p.x);
            float behind = floor((uDone - p.y) / uBand) + 1. + passed;   // koľkokrát už hlava prešla
            float ink = clamp(behind * .36, 0., 1.);
            vec3 tex = texture2D(map, clamp(p, .001, .999)).rgb;
            if (!gl_FrontFacing) ink *= .06;
            diffuseColor.rgb = mix(diffuseColor.rgb, tex, ink * inside);`);
      };
      this.media = SS.live(new T.Mesh(geo, m));
      this.media.castShadow = this.media.receiveShadow = true;
      this.media.frustumCulled = false;
      this.b.add(this.media);
    }

    prepare() {
      const img = this.img, k = Math.min(1.36 / img.width, 1.0 / img.height);
      this.W = img.width * k; this.L = img.height * k; this.PW = this.W + 2 * M; this.PL = this.L + 2 * M;
      this.media.material.map.dispose(); this.media.material.map = texture(img);
      this.band = this.L / BANDS;
      this.t1 = K.start + BANDS * (PASS + FEED);
      this.cut = this.t1 + 1; this.duration = this.cut + 2.1;
      this.gap = .12;
    }

    /* cieľový obdĺžnik na výrobku v súradniciach zostavy */
    target() {
      const p = this.product, q = Math.min(p.box.w / this.PW, p.box.h / this.PL), g = p.group; g.updateMatrix();
      return { w: this.PW * q, h: this.PL * q, m: (f, v, z = 0) => new T.Vector3((f - .5) * this.PW * q, p.y + (v - .5) * this.PL * q, p.z + z).applyMatrix4(g.matrix), q: g.quaternion };
    }

    update(t) {
      if (!this.img) return;
      const { band, L, W, PW, PL, u } = this, F = this.foil, tg = this.target();
      F.draw(t === 0 ? 1 : seg(t, .15, K.expo), 1);
      /* fólia vojde zhora do stroja a na konci sa vráti */
      const over = pose(new T.Vector3(CX * SC, 1.72, -.24), 0, 0, 0, 1), inn = pose(new T.Vector3(CX * SC, .72, -.236), 0, 0, 0, 1);
      const a = ease(seg(t, .85, 1.75)), d = smooth(seg(t, 1.7, K.foil)), r = ease(seg(t, this.cut + .5, this.duration - .2));
      if (r > 0) fly(F.group, inn, this.home, r, .55); else if (d > 0) fly(F.group, over, inn, d); else fly(F.group, this.home, over, a, .25);
      F.group.visible = !(d >= 1 && r <= .001);
      F.bend(0, t * 3, d > 0 && r <= 0 ? 0 : 1 + Math.sin(a * Math.PI));

      /* čistý hárok odletí z výrobku do zásobníka */
      const bl = this.blank, away = ease(seg(t, .95, 2.05));
      const from = { p: tg.m(.5, .5), q: tg.q.clone(), s: 1 }, to = pose(new T.Vector3(CX * SC, .88, -.34), 0, 0, 0, 1);
      fly(bl, from, to, away, .5); bl.scale.set(lerp(tg.w, PW * SC, away), lerp(tg.h, .3, smooth(seg(away, .55, 1))), 1);
      bl.visible = away < 1;

      const k = clamp(Math.floor((t - K.start) / (PASS + FEED)), 0, BANDS - 1), local = t - K.start - k * (PASS + FEED);
      const sweep = smooth(local / PASS), dir = k % 2 ? 1 : -1, feed = smooth((local - PASS) / FEED);
      let adv = S0 + (k + 1 + (k < BANDS - 1 ? feed : 0)) * band;
      adv += ease(seg(t, this.t1, this.cut)) * this.gap;
      const half = PW / 2 + .13, end = q => CX + (q ? 1 : -1) * half;
      let x = dir > 0 ? lerp(end(0), end(1), sweep) : lerp(end(1), end(0), sweep);
      if (t < K.start) x = lerp(.74, end(1), ease(seg(t, K.start - .7, K.start)));
      if (t > this.t1) { x = lerp((BANDS - 1) % 2 ? end(1) : end(0), end(0), ease(seg(t, this.t1, this.t1 + .45))); if (t > this.cut - .5) x = lerp(end(0), .74, ease(seg(t, this.cut - .5, this.cut + .05))); }
      this.head.position.x = x; this.led.visible = t > K.start - .4 && t < this.t1;
      u.uDone.value = t < K.start ? -1 : t >= this.t1 ? 3 : k * band / L; u.uBand.value = band / L; u.uDir.value = dir;
      u.uHead.value = t < K.start ? (dir > 0 ? -9 : 9) : (x - (CX - W / 2)) / W;

      /* materiál: od hlavy nadol, po odrezaní letí na výrobok */
      const done = t >= this.cut, load = smooth(seg(t, K.foil - .35, K.start)), sCut = done ? adv - L - M : 0, lead = (adv + M) * (done ? 1 : load), go = ease(seg(t, this.cut + .05, this.duration - .15));
      this.media.visible = load > 0;
      const N = this.N, geo = this.media.geometry, P = geo.attributes.position.array, V = geo.attributes.uv.array, v = new T.Vector3();
      for (let i = 0; i <= N; i++) {
        const s = lerp(sCut, lead, i / N), [z, y] = path(s), hang = smooth((s - A) / .3), tail = lead - s;
        const curl = hang * .05 * Math.exp(-tail / .07) * (1 - smooth((s - CC + .1) / .2)), wave = Math.sin(s * 9 + t * .9) * .0035 * hang * (1 - smooth((s - CC) / .1));
        for (let j = 0; j < 3; j++) {
          const o = i * 3 + j, f = j / 2;
          v.set(CX + (f - .5) * PW, y + curl * .3, z + curl + wave);
          if (go > 0) {
            /* z dráhy stroja do roviny výrobku */
            const w = tg.m(f, (lead - s) / PL, .001); w.y -= BASE; w.multiplyScalar(1 / SC);
            const q = ease(clamp(go * 1.25 - .25 * (1 - i / N)));
            v.lerp(w, q); v.y += Math.sin(q * Math.PI) * .42; v.z += Math.sin(q * Math.PI) * .3;
          }
          P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
          V[o * 2] = .5 + (f - .5) * PW / W; V[o * 2 + 1] = (adv - s) / L;
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = true; geo.computeVertexNormals();
      this.stub.visible = done; this.stub.scale.set(PW, 1, .3); this.stub.position.set(CX, Y0 - .001, .0);
      const eye = this.product.eyes && (away < .02 || go > .985);
      this.eyes.forEach((e, i) => { e.visible = !!eye; e.position.copy(tg.m(i % 2 ? 1 - .022 / PW : .022 / PW, i < 2 ? 1 - .022 / PL : .022 / PL, .004)); e.quaternion.copy(tg.q); });

      const pc = Math.round(100 * clamp((t - K.start) / (this.t1 - K.start)));
      this.percent = Math.round(100 * clamp(t / (this.duration - .2)));
      const text = t < K.start ? 'PRÍPRAVA' : pc < 100 ? `TLAČ ${pc} %` : 'HOTOVO';
      if (text !== this.lcdText) { this.lcdText = text; this.lcd.redraw((c, w, h) => { c.fillStyle = '#ffb487'; c.fillRect(0, 0, w, h); c.fillStyle = '#17246b'; c.font = `600 ${h * .52}px "Text", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 4); }); }
    }

    get status() {
      const t = this.t, n = { banner: 'Banner', tapeta: 'Tapeta', nalepka: 'Nálepka' }[this.product.kind];
      if (t === 0) return 'Pripravené';
      if (t < K.expo) return 'Fotka ide na fóliu';
      if (t < K.start) return 'Fólia a čistý materiál idú do stroja';
      if (t < this.t1) return `Tlačíme pás ${clamp(Math.floor((t - K.start) / (PASS + FEED)) + 1, 1, BANDS)} z ${BANDS}`;
      if (t < this.cut) return 'Dotláčame a režeme';
      return t < this.duration ? `${n} ide na svoje miesto` : 'Hotovo';
    }
    view(tall) {
      const t = this.t;
      if (t > this.cut) return tall ? { el: .12, w: 2.35, h: 3.0, at: [.08, 1.2, 0] } : { el: .1, w: 4.6, h: 2.35, at: [.08, .82, 0] };
      if (t > K.start - .2) return tall ? { el: .34, w: 1.95, h: 1.9, at: [0, .74, 0] } : { el: .32, w: 2.75, h: 1.7, at: [.05, .72, 0], az: -.1 };
      return tall ? { el: .15, w: 2.4, h: 3.05, at: [0, 1.18, 0] } : { el: .13, w: 4.6, h: 2.4, at: [0, .82, 0] };
    }
  }
  SS.Printer = Printer;
})();
