/* Veľkoformátová tlačiareň. Hlava jazdí zľava doprava, fólia sa posúva po pásoch
   a z motívu pribúda presne to, čo už hlava prešla. */
(() => {
  const T = THREE, { clamp, seg, ease, smooth, mat, put, box, cyl, profile, decal, wordmark, starPath, texture, canvas } = SS;

  const CX = -.27;            // stred fólie na šírku stroja
  const BANDS = 28;           // počet prejazdov hlavy
  const PASS = .4, FEED = .12; // sekundy na prejazd a posun
  const START = .7;
  const S0 = .2;              // miesto pod hlavou, merané po dráhe fólie

  /* Dráha fólie: stôl, oblúk cez prednú hranu, zvislý vis, oblúk a podlaha. */
  const R1 = .15, R2 = .13, ZF = .17, Y0 = 1.024, HANG = Y0 - R1 - R2 - .008;
  const A = .37, B = A + R1 * Math.PI / 2, C = B + HANG, D = C + R2 * Math.PI / 2;
  const path = s => {
    if (s < A) return [ZF - (A - s), Y0];
    if (s < B) { const a = (s - A) / R1; return [ZF + Math.sin(a) * R1, Y0 - R1 + Math.cos(a) * R1]; }
    if (s < C) return [ZF + R1, Y0 - R1 - (s - B)];
    if (s < D) { const a = (s - C) / R2; return [ZF + R1 + R2 - Math.cos(a) * R2, .008 + R2 - Math.sin(a) * R2]; }
    return [ZF + R1 + R2 + (s - D), .008];
  };

  class Printer extends SS.Machine {
    constructor() {
      super();
      this.name = 'baner';
      this.footprint = [3.5, 1.9];
      this.build();
      this.buildMedia();
    }

    build() {
      const g = this.group;
      const beige = mat(0xf1eee8, .5), dark = mat(0x4b4d52, .5), mid = mat(0x8b8d92, .45, .3), black = mat(0x17171a, .5),
        steel = mat(0xd4d6da, .28, .85), silver = mat(0xe9eaec, .36, .25), orange = SS.orange();

      /* bočné kryty a veľká skriňa vpravo */
      const cap = [[-.32, .8], [-.32, 1.27], [-.27, 1.345], [-.04, 1.36], [.04, 1.335], [.3, 1.1], [.34, 1.02], [.34, .9], [.3, .8]];
      profile(cap, .19, beige, -1.155, g, .016);
      profile(cap, .69, beige, .905, g, .016);
      const skirt = [[-.31, .755], [-.31, .84], [.325, .84], [.29, .755]];
      profile(skirt, .7, dark, .905, g, .008);
      profile(skirt, .2, dark, -1.155, g, .008);

      /* stred: chrbát, horný kryt, tmavá kapota */
      profile([[-.32, .82], [-.32, 1.27], [-.27, 1.345], [-.04, 1.36], [-.04, 1.33], [-.25, 1.315], [-.29, 1.26], [-.29, .82]], 1.64, beige, -.25, g, .004);
      profile([[-.05, 1.366], [.03, 1.348], [.185, 1.22], [.17, 1.198], [.02, 1.318], [-.05, 1.335]], 1.64, dark, -.25, g, .004);
      box(1.64, .32, .02, mat(0x2a2b2f, .7), -.25, 1.17, -.26, g, .004);
      box(1.64, .2, .5, mat(0x3a3b3f, .7), -.25, .9, -.04, g, .01);

      /* koľajnica, tyč, remeň, prítlačné kolieska */
      box(1.66, .055, .035, steel, -.25, 1.2, -.13, g, .006);
      cyl(.011, 1.66, steel, -.25, 1.128, -.1, g, 'x');
      box(1.66, .012, .006, black, -.25, 1.232, -.108, g, .002);
      for (let i = 0; i < 6; i++) {
        const x = -.94 + i * .272;
        box(.055, .05, .09, black, x, 1.085, -.1, g, .008);
        cyl(.017, .034, mat(0x35363a, .8), x, 1.044, -.055, g, 'x');
      }

      /* stôl s dierkami a oblá predná hrana */
      const holes = canvas(1024, 32), h = holes.getContext('2d');
      h.fillStyle = '#d9dade'; h.fillRect(0, 0, 1024, 32); h.fillStyle = '#54565b';
      for (let i = 0; i < 64; i++) h.fillRect(i * 16 + 4, 8, 8, 16);
      box(1.64, .014, .42, silver, -.25, 1.008, -.04, g, .004);
      const strip = put(new T.PlaneGeometry(1.62, .03).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: texture(holes), roughness: .5 }), -.25, 1.0165, .125, g);
      strip.castShadow = false;
      cyl(.012, 1.62, steel, -.25, 1.008, -.05, g, 'x');
      const ap = [[.16, 1.015]];
      for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; ap.push([ZF + Math.sin(a) * .14, .874 + Math.cos(a) * .14]); }
      ap.push([.31, .8], [.2, .8], [.16, .84]);
      profile(ap, 1.64, silver, -.25, g, 0);
      box(1.64, .05, .3, dark, -.25, .785, .13, g, .01);

      /* nápis na kapote */
      const tilt = -Math.atan2(.155, .128);
      const w = decal(.74, .082, wordmark('#ffffff', '#ff5000'), -.32, 1.291, .1125, g, 1200);
      w.rotation.x = tilt;

      /* ovládací panel v tvare šesťuholníka */
      const p = new T.Group();
      p.position.set(.985, 1.2205, .173);
      p.rotation.x = -Math.atan2(.26, .235);
      g.add(p);
      const hex = new T.Shape();
      [[-.17, 0], [-.095, .125], [.095, .125], [.17, 0], [.095, -.125], [-.095, -.125]].forEach(([x, y], i) => (i ? hex.lineTo(x, y) : hex.moveTo(x, y)));
      hex.closePath();
      put(new T.ExtrudeGeometry(hex, { depth: .006, bevelSize: .004, bevelThickness: .004, bevelSegments: 2 }), mat(0x33353b, .5), 0, 0, 0, p);
      this.lcd = decal(.13, .04, () => {}, 0, .07, .0115, p, 390);
      this.lcd.material.emissive = new T.Color(0xffffff);
      this.lcd.material.emissiveMap = this.lcd.material.map;
      this.lcd.material.emissiveIntensity = .35;
      const key = mat(0xf0e3a8, .5);
      [[0, .018], [0, -.052], [-.042, -.017], [.042, -.017], [-.1, .03], [-.1, -.03], [.1, .03], [.1, -.03]].forEach(([x, y]) => cyl(.0125, .012, key, x, y, .014, p, 'z'));
      cyl(.016, .012, mat(0x2f6bff, .3, 0, { emissive: 0x2f6bff, emissiveIntensity: 1.6 }), 0, -.096, .014, p, 'z');
      const st = decal(.2, .2, (c, W) => { c.fillStyle = '#ff5000'; starPath(c, W / 2, W * .53, W * .48); c.fill(); }, .71, 1.2235, .1755, g, 256);
      st.rotation.x = p.rotation.x;

      /* podstavec */
      [-1.12, .95].forEach(x => {
        box(.1, .66, .17, mid, x, .46, 0, g, .015);
        box(.11, .075, .84, dark, x, .125, .02, g, .02);
        [-.35, .39].forEach(z => {
          cyl(.043, .034, black, x, .043, z, g, 'x');
          box(.05, .03, .07, black, x, .085, z, g, .008);
        });
      });
      box(2.0, .12, .06, dark, -.085, .3, -.1, g, .012);
      box(2.0, .03, .26, dark, -.085, .215, -.06, g, .01);
      /* rolky materiálu na polici */
      cyl(.055, 1.5, orange, -.1, .285, -.0, g, 'x');
      cyl(.056, .02, beige, .651, .285, 0, g, 'x');
      cyl(.045, 1.3, mat(0xffffff, .6), -.2, .275, .085, g, 'x');
      cyl(.02, .01, black, .452, .275, .085, g, 'x');
      cyl(.075, 1.5, mat(0xffffff, .6), -.25, .92, -.42, g, 'x');
      [-1.02, .52].forEach(x => cyl(.1, .02, dark, x, .92, -.42, g, 'x'));

      /* tlačová hlava */
      const c = this.head = new T.Group();
      box(.2, .15, .25, black, 0, 1.13, .035, c, .02);
      box(.17, .012, .2, mat(0x2c2d31, .4), 0, 1.209, .035, c, .006);
      box(.12, .004, .05, orange, 0, 1.217, .09, c, .002);
      box(.16, .012, .16, steel, 0, 1.05, .04, c, .004);
      const led = this.led = box(.15, .006, .012, mat(0xffffff, .3, 0, { emissive: 0xffc9a0, emissiveIntensity: 2.4 }), 0, 1.07, .163, c, .002);
      led.castShadow = false;
      g.add(c);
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
      this.media = new T.Mesh(geo, m);
      this.media.castShadow = this.media.receiveShadow = true;
      this.media.frustumCulled = false;
      this.group.add(this.media);
    }

    setImage(img) {
      const k = Math.min(1.4 / img.width, 1.0 / img.height);
      this.W = img.width * k; this.L = img.height * k;
      this.PW = Math.max(.62, this.W + .07);
      this.media.material.map.dispose();
      this.media.material.map = texture(img);
      this.band = this.L / BANDS;
      this.t1 = START + BANDS * (PASS + FEED);
      this.t2 = this.t1 + 1.1;           // dotiahnutie
      this.duration = this.t2 + 1.3;     // odrezanie a pohľad na hotový baner
      this.gap = Math.max(.27, .9 - this.L * .72);
    }

    update(t) {
      const { band, L, W, PW } = this, u = this.u;
      const k = clamp(Math.floor((t - START) / (PASS + FEED)), 0, BANDS - 1);
      const local = t - START - k * (PASS + FEED);
      const sweep = smooth(local / PASS), dir = k % 2 ? 1 : -1;
      const feed = smooth((local - PASS) / FEED);
      let adv = S0 + (k + 1 + (k < BANDS - 1 ? feed : 0)) * band;
      adv += ease(seg(t, this.t1, this.t2)) * this.gap;

      const half = PW / 2 + .13;
      const at = q => CX + (q ? 1 : -1) * half;
      let x = dir > 0 ? SS.lerp(at(0), at(1), sweep) : SS.lerp(at(1), at(0), sweep);
      if (t < START) x = SS.lerp(.72, at(1), ease(t / START));
      const cut = this.t2 + .1;
      if (t > this.t1) {
        const end = (BANDS - 1) % 2 ? at(1) : at(0);
        x = SS.lerp(end, at(0), ease(seg(t, this.t1, this.t1 + .5)));
        if (t > cut) x = SS.lerp(at(0), .74, ease(seg(t, cut, cut + .8)));
      }
      this.head.position.x = x;
      this.led.visible = t > START * .6 && t < this.t1;

      u.uDone.value = t < START ? -1 : k * band / L;
      u.uBand.value = band / L;
      u.uDir.value = dir;
      u.uHead.value = t < START ? (dir > 0 ? -9 : 9) : (x - (CX - W / 2)) / W;
      if (t >= this.t1) { u.uDone.value = 3; }

      /* tvar fólie */
      const N = this.N, geo = this.media.geometry, P = geo.attributes.position.array, V = geo.attributes.uv.array, Q = geo.attributes.normal.array;
      const lead = adv + .16;
      for (let i = 0; i <= N; i++) {
        const s = i / N * lead;
        const [z, y] = path(s), [z2, y2] = path(s + .002);
        const dz = z2 - z, dy = y2 - y, l = Math.hypot(dz, dy) || 1;
        const hang = smooth((s - A) / .3), tail = lead - s;
        const curl = hang * .05 * Math.exp(-tail / .07) * (1 - smooth((s - C + .1) / .2));
        const wave = Math.sin(s * 9 + t * .9) * .0035 * hang * (1 - smooth((s - C) / .1));
        for (let j = 0; j < 3; j++) {
          const o = i * 3 + j, f = j / 2;
          P[o * 3] = CX + (f - .5) * PW;
          P[o * 3 + 1] = y + curl * .3;
          P[o * 3 + 2] = z + curl + wave;
          Q[o * 3] = 0; Q[o * 3 + 1] = dz / l; Q[o * 3 + 2] = -dy / l;
          V[o * 2] = .5 + (f - .5) * PW / W;
          V[o * 2 + 1] = (adv - s) / L;
        }
      }
      ['position', 'uv', 'normal'].forEach(a => { geo.attributes[a].needsUpdate = true; });

      const pc = Math.round(100 * clamp((t - START) / (this.t1 - START)));
      this.percent = Math.round(100 * clamp(t / this.t2));
      const text = t < START ? 'PRÍPRAVA' : pc < 100 ? `TLAČ ${pc} %` : 'HOTOVO';
      if (text !== this.lcdText) {
        this.lcdText = text;
        this.lcd.redraw((c, w, h) => {
          c.fillStyle = '#b9cf62'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#1d2a08'; c.font = `600 ${h * .52}px Archivo, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(text, w / 2, h / 2 + 4);
        });
      }
    }

    get status() {
      if (this.t < START) return 'Hlava ide na štart';
      if (this.t < this.t1) return 'Tlačíme váš baner';
      return this.t < this.duration ? 'Dotláčame a režeme' : 'Baner je hotový';
    }

    view() {
      const t = this.t;
      const wide = { az: .5, el: .3, w: 3.2, h: 1.85, at: [.04, .72, .05] };
      const near = { az: .32, el: .38, w: 2.75, h: 1.6, at: [-.0, .8, .15] };
      const done = { az: .2, el: .2, w: 2.85, h: 1.66, at: [0, .7, .1] };
      if (!this.playing && t >= this.duration) return done;
      if (t > START + 1.4 && t < this.t1 - 2.5) return near;
      return t >= this.t1 - 2.5 ? done : wide;
    }
  }
  SS.Printer = Printer;
})();
