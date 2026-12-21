/* Tepelný lis na sublimáciu. Tričko a papier s motívom sadnú na platňu, vojdú pod lis,
   lis sa zatvorí, odpočíta čas a tričko vyjde potlačené. */
(() => {
  const T = THREE, { clamp, lerp, seg, ease, smooth, noise, mat, put, box, cyl, tube, decal, wordmark, texture, canvas, starPath } = SS;

  /* ---------- tričko ---------- */
  const NECK_F = .272, NECK_B = .338;
  const outline = neck => {
    const s = new T.Shape();
    s.moveTo(0, neck);
    s.bezierCurveTo(.05, neck, .082, neck + (.37 - neck) * .45, .092, .372);
    s.lineTo(.225, .335);
    s.bezierCurveTo(.275, .315, .3, .29, .325, .25);
    s.lineTo(.432, .098);
    s.lineTo(.322, .03);
    s.lineTo(.247, .135);
    s.bezierCurveTo(.238, .0, .24, -.2, .246, -.395);
    s.bezierCurveTo(.12, -.41, -.12, -.41, -.246, -.395);
    s.bezierCurveTo(-.24, -.2, -.238, .0, -.247, .135);
    s.lineTo(-.322, .03);
    s.lineTo(-.432, .098);
    s.lineTo(-.325, .25);
    s.bezierCurveTo(-.3, .29, -.275, .315, -.225, .335);
    s.lineTo(-.092, .372);
    s.bezierCurveTo(-.082, neck + (.37 - neck) * .45, -.05, neck, 0, neck);
    return s;
  };
  const dense = shape => {
    const p = shape.getPoints(18), out = [];
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(a.distanceTo(b) / .006));
      for (let k = 0; k < n; k++) out.push([lerp(a.x, b.x, k / n), lerp(a.y, b.y, k / n)]);
    });
    return out;
  };
  const inside = (x, y, c) => {
    let r = false;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      const [xi, yi] = c[i], [xj, yj] = c[j];
      if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
    }
    return r;
  };
  const folds = (x, y) =>
    .0085 * Math.sin(x * 17 + y * 9 + Math.sin(y * 11) * 1.4) * smooth((.3 - y) / .5) +
    .006 * Math.sin((Math.abs(x) - .2) * 60 + y * 24) * smooth(1 - Math.abs(y - .12) / .2) * smooth((Math.abs(x) - .1) / .12) +
    .003 * Math.sin(x * 41 - y * 27);

  const PW = .23, PD = .285; // polovičné rozmery platne, cez ktorú látka padá
  const drape = (x, y) => {
    const ex = clamp(x, -PW, PW), ey = clamp(y, -PD, PD), dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy);
    if (d < 1e-5) return [x, y, 0];
    const r = .035, am = 1.32, a = Math.min(d / r, am), rest = Math.max(0, d - r * am);
    const out = r * Math.sin(a) + rest * Math.cos(am), down = r * (1 - Math.cos(a)) + rest * Math.sin(am);
    return [ex + dx / d * out, ey + dy / d * out, -Math.min(down, .185)];
  };

  /* Mriežka orezaná na obrys; okrajové body sa prisajú na obrys, aby bol okraj čistý. */
  const cloth = (neck, sign) => {
    const c = dense(outline(neck)), H = .0105, x0 = -.44, y0 = -.42, nx = Math.ceil(.88 / H), ny = Math.ceil(.81 / H);
    const near = (x, y) => {
      let b = 9, q;
      for (const p of c) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < b) { b = d; q = p; } }
      return [q, Math.sqrt(b)];
    };
    const g = [], ins = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * H, y = y0 + j * H; g.push([x, y]); ins.push(inside(x, y, c)); }
    const pos = [], flat = [], uv = [], idx = [], id = new Map();
    const vert = k => {
      if (id.has(k)) return id.get(k);
      let [x, y] = g[k], [q, d] = near(x, y);
      if (!ins[k]) { [x, y] = q; d = 0; }
      const n = id.size; id.set(k, n);
      const puff = 1 - Math.exp(-d / .032);
      pos.push(x, y, sign * (.021 * puff + folds(x, y) * puff * (sign > 0 ? 1 : .6)));
      const [a, b, z] = drape(x, y);
      flat.push(a, b, z + (sign > 0 ? .0045 * puff + folds(x, y) * .25 * puff : 0));
      uv.push((x + .45) / .9, (y + .45) / .9);
      return n;
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i, q = [k, k + 1, k + nx + 2, k + nx + 1];
      if (!q.some(v => ins[v])) continue;
      const [a, b, d, e] = q.map(vert);
      sign > 0 ? idx.push(a, b, d, a, d, e) : idx.push(a, d, b, a, e, d);
    }
    const make = p => {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };
    const geo = make(pos), f = make(flat);
    geo.morphAttributes.position = [f.attributes.position];
    geo.morphAttributes.normal = [f.attributes.normal];
    return geo;
  };

  class Shirt {
    constructor() {
      const g = this.group = new T.Group(), S = this.S = 1536;
      this.c = canvas(S, S);
      this.map = texture(this.c);
      const common = { roughness: .92, specularIntensity: .25, side: T.DoubleSide };
      this.front = new T.Mesh(cloth(NECK_F, 1), new T.MeshPhysicalMaterial({ map: this.map, ...common }));
      this.back = new T.Mesh(cloth(NECK_B, -1), new T.MeshPhysicalMaterial({ color: 0xe9e6e2, ...common }));
      this.parts = [this.front, this.back];
      const rib = SS.orange(0xf4f2ef, .95, .25);
      const collar = (neck, z, r) => {
        const pts = [];
        for (let i = 0; i <= 20; i++) {
          const u = i / 10 - 1, x = Math.sin(u * Math.PI / 2) * .092;
          pts.push([x, neck + (.372 - neck) * Math.pow(Math.abs(u), 2.3), z * (1 - Math.pow(Math.abs(u), 4))]);
        }
        const t = tube(pts, r, rib, g, 40); t.scale.z = 1; return t;
      };
      this.collars = [collar(NECK_F - .004, .008, .0085), collar(NECK_B - .002, -.008, .0075)];
      this.parts.forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); });
    }
    paint(img, alpha, base = '#fbfaf8') {
      const { S } = this, g = this.c.getContext('2d'), X = x => (x + .45) / .9 * S, Y = y => (.45 - y) / .9 * S;
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      if (img && alpha > 0) {
        const k = Math.min(.36 / img.width, .4 / img.height), w = img.width * k, h = img.height * k;
        this.box = [w, h];
        g.globalAlpha = alpha;
        g.drawImage(img, X(-w / 2), Y(.03 + h / 2), w / .9 * S, h / .9 * S);
        g.globalAlpha = 1;
      }
      /* švy */
      g.strokeStyle = 'rgba(70,60,52,.30)'; g.lineWidth = 2; g.setLineDash([7, 5]);
      const line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); };
      [-1, 1].forEach(s => {
        line([s * .408, .115], [s * .308, .052]); line([s * .404, .121], [s * .303, .058]);
        g.setLineDash([]); g.strokeStyle = 'rgba(70,60,52,.26)'; g.beginPath(); g.moveTo(X(s * .228), Y(.334)); g.quadraticCurveTo(X(s * .205), Y(.24), X(s * .247), Y(.135)); g.stroke();
        g.setLineDash([7, 5]); g.strokeStyle = 'rgba(70,60,52,.30)';
      });
      line([-.25, -.372], [-.12, -.386], [0, -.389], [.12, -.386], [.25, -.372]);
      line([-.25, -.366], [-.12, -.380], [0, -.383], [.12, -.380], [.25, -.366]);
      g.setLineDash([]);
      this.map.needsUpdate = true;
    }
    drape(k) {
      this.parts.forEach(m => { m.morphTargetInfluences[0] = k; });
      this.collars.forEach((c, i) => { c.position.z = lerp(0, i ? -.028 : -.052, k); c.rotation.x = lerp(0, -.35, k); c.position.y = lerp(0, i ? -.045 : -.03, k); });
    }
  }
  SS.Shirt = Shirt;

  /* ---------- lis ---------- */
  const TOP = .5;              // výška podstavca
  const PLATE = TOP + .212;    // vrch spodnej platne
  const OUT = .56;             // vysunutie zásuvky
  const K = { shirt: 1.5, paper: 3.3, inn: 4.5, close: 5.5, press: 9.3, open: 10.2, out: 11.3, peel: 12.4, show: 14 };

  class Press extends SS.Machine {
    constructor() {
      super();
      this.name = 'tričko';
      this.footprint = [2.3, 2.3];
      this.duration = K.show + .4;
      this.build();
    }

    build() {
      const g = this.group;
      const white = mat(0xfbfaf8, .5), steel = mat(0xcfd1d6, .3, .85), dark = mat(0x2b2c30, .5), grey = mat(0x6c6e74, .45, .35),
        alu = mat(0xdadce0, .38, .7), orange = SS.orange(), black = mat(0x151517, .6);

      box(1.24, TOP - .03, 1.42, white, 0, (TOP - .03) / 2 + .0, .14, g, .02);
      box(1.3, .03, 1.48, mat(0x33343a, .6), 0, TOP - .015, .14, g, .01);
      box(1.245, .035, 1.425, orange, 0, .06, .14, g, .006);

      /* základňa a koľajnice */
      [-.19, .19].forEach(x => {
        box(.05, .045, .86, dark, x, TOP + .03, -.08, g, .008);
        box(.022, .02, .84, steel, x, TOP + .062, -.07, g, .004);
        [-.46, .32].forEach(z => cyl(.03, .014, black, x, TOP + .007, z, g));
      });
      box(.44, .04, .07, dark, 0, TOP + .03, -.46, g, .008);
      box(.44, .04, .06, dark, 0, TOP + .03, .3, g, .008);

      /* zadný stĺp */
      [-.085, .085].forEach(x => SS.profile([[-.5, TOP + .04], [-.28, TOP + .04], [-.33, TOP + .38], [-.36, TOP + .43], [-.46, TOP + .43], [-.5, TOP + .38]], .022, grey, x, g, .004));
      cyl(.02, .27, steel, 0, TOP + .375, -.405, g, 'x');
      [-.14, .14].forEach(x => cyl(.032, .014, black, x, TOP + .375, -.405, g, 'x'));

      /* výsuvná spodná platňa */
      const d = this.drawer = new T.Group(); g.add(d);
      box(.4, .022, .44, dark, 0, TOP + .083, 0, d, .006);
      [[-.13, -.14], [.13, -.14], [-.13, .14], [.13, .14]].forEach(([x, z]) => { cyl(.016, .1, steel, x, TOP + .14, z, d); cyl(.026, .035, black, x, TOP + .108, z, d); });
      box(.45, .022, .56, alu, 0, PLATE - .025, 0, d, .008);
      box(.44, .014, .55, SS.orange(0xff6a1f, .85), 0, PLATE - .007, 0, d, .006);
      box(.16, .02, .05, black, 0, TOP + .085, .245, d, .008);

      /* horná vyhrievaná platňa na pánte */
      const h = this.top = new T.Group(); h.position.set(0, TOP + .375, -.405); g.add(h);
      const y0 = PLATE - (TOP + .375) + .012, zc = .405;
      box(.45, .024, .56, alu, 0, y0 + .012, zc, h, .006);
      this.hot = box(.44, .006, .55, mat(0x3b2a22, .6, .1, { emissive: 0xff4a00, emissiveIntensity: 0 }), 0, y0 - .001, zc, h, .002);
      box(.43, .07, .53, white, 0, y0 + .058, zc, h, .028);
      box(.434, .014, .534, orange, 0, y0 + .032, zc, h, .006);
      const lab = decal(.34, .05, wordmark('#16110e', '#ff5000'), 0, y0 + .0945, zc + .16, h, 1000); lab.rotation.x = -Math.PI / 2;
      SS.profile([[-.02, -.03], [.12, .0], [.46, .0], [.48, .03], [.46, .052], [.1, .055], [-.02, .03]], .07, grey, 0, h, .006).position.y = -.005;
      cyl(.02, .1, steel, 0, .03, zc, h);
      cyl(.05, .024, black, 0, .085, zc, h, 'y', .046);
      cyl(.052, .012, orange, 0, .1, zc, h);

      /* rukoväť */
      const l = this.lever = new T.Group(); l.position.copy(h.position); g.add(l);
      [-.255, .255].forEach(x => tube([[x, 0, 0], [x, .03, .2], [x, .035, .5], [x * .98, .03, .66]], .0125, steel, l, 24));
      cyl(.0125, .51, steel, 0, .03, .66, l, 'x');
      cyl(.0215, .34, black, 0, .03, .66, l, 'x');
      [-.17, .17].forEach(x => cyl(.024, .012, orange, x, .03, .66, l, 'x'));
      [-.255, .255].forEach(x => cyl(.034, .03, black, x, 0, 0, l, 'x'));
      cyl(.013, .52, steel, 0, 0, 0, l, 'x');

      /* ovládanie s displejom */
      const p = new T.Group(); p.position.set(.46, TOP, .3); p.rotation.y = .28; g.add(p);
      cyl(.013, .2, steel, 0, .1, -.02, p); cyl(.045, .014, black, 0, .007, -.02, p);
      const bx = new T.Group(); bx.position.set(0, .25, 0); bx.rotation.x = -.3; p.add(bx);
      box(.22, .155, .06, white, 0, 0, 0, bx, .016);
      box(.196, .084, .006, black, 0, .024, .03, bx, .003);
      this.disp = decal(.186, .074, () => {}, 0, .024, .0342, bx, 560);
      this.disp.material.emissive = new T.Color(0xffffff); this.disp.material.emissiveMap = this.disp.material.map; this.disp.material.emissiveIntensity = .9;
      [-.066, -.022, .022, .066].forEach((x, i) => cyl(.0125, .008, i === 3 ? orange : dark, x, -.049, .031, bx, 'z'));

      /* tričko a prenosový papier */
      this.shirt = new Shirt(); g.add(this.shirt.group);
      this.paper = new T.Group(); g.add(this.paper);
      this.front = canvas(800, 880); this.rear = canvas(800, 880);
      const pg = new T.PlaneGeometry(.4, .44, 24, 24);
      this.sheet = [[this.front, T.FrontSide], [this.rear, T.BackSide]].map(([c, side]) => {
        const m = new T.Mesh(pg, new T.MeshStandardMaterial({ map: texture(c), side, roughness: .8 }));
        m.castShadow = side === T.FrontSide; m.receiveShadow = true; this.paper.add(m); return m;
      });
      this.flat = pg.attributes.position.array.slice();

      /* para */
      const s = canvas(128, 128), sg = s.getContext('2d'), gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(.5, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
      const st = texture(s);
      this.steam = Array.from({ length: 26 }, (_, i) => {
        const o = new T.Sprite(new T.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
        o.n = [noise(i + 1), noise(i + 40), noise(i + 90), noise(i + 140)]; g.add(o); return o;
      });
    }

    setImage(img) {
      this.img = img;
      const draw = (c, mirror, a) => {
        const g = c.getContext('2d'), w = c.width, h = c.height;
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = a < .5 ? '#f3efe8' : '#fffdf9'; g.fillRect(0, 0, w, h);
        const k = Math.min(.36 / img.width, .4 / img.height) / .4 * w, iw = img.width * k, ih = img.height * k;
        if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
        g.globalAlpha = a; g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
      };
      this.drawPaper = used => {
        draw(this.front, true, used ? .3 : .86); draw(this.rear, true, used ? .06 : .13);
        this.sheet.forEach(m => { m.material.map.needsUpdate = true; });
      };
      this.used = null;
    }

    update(t) {
      const S = this.shirt.group, P = this.paper;
      const used = t > K.close + 1.6;
      if (used !== this.used) { this.used = used; this.shirt.paint(this.img, used ? 1 : 0); this.drawPaper(used); }

      const slide = 1 - ease(seg(t, K.paper + .1, K.inn)) + ease(seg(t, K.open + .1, K.out));
      const z = .0 + slide * OUT;
      this.drawer.position.z = z;

      const shut = ease(seg(t, K.inn + .05, K.close)) * (1 - ease(seg(t, K.press, K.open)));
      const squash = smooth(seg(t, K.close - .1, K.close + .15)) * (1 - smooth(seg(t, K.press, K.press + .15)));
      this.top.rotation.x = -1.02 * (1 - shut) - .012 * (1 - squash) * shut;
      this.lever.rotation.x = -1.12 * (1 - shut) + .02 * shut + .05 * squash;

      const on = smooth(seg(t, 0, .6)), heat = clamp(.25 + .75 * smooth(seg(t, K.close, K.close + 1)) * (1 - smooth(seg(t, K.press + .2, K.show))));
      this.hot.material.emissiveIntensity = .9 * heat * on;

      /* tričko */
      const drop = ease(seg(t, .1, K.shirt)), rise = ease(seg(t, K.peel, K.show));
      const dr = smooth(seg(t, .75, K.shirt)) * (1 - smooth(seg(t, K.peel, K.peel + .7)));
      this.shirt.drape(dr);
      const lift = Math.max(1 - drop, 0);
      S.position.set(0, PLATE + .002 + lift * .62 + rise * .52, z + lift * .12 + rise * .06);
      S.rotation.x = lerp(-Math.PI / 2, -.1, Math.max(lift * .8, rise));
      S.rotation.y = rise * .1;
      S.scale.setScalar(1 + rise * .22);

      /* papier: ukáže zrkadlový motív, otočí sa lícom nadol a po lisovaní odletí */
      const inn = ease(seg(t, K.shirt - .2, K.shirt + .55)), lay = ease(seg(t, K.shirt + .75, K.paper)), off = ease(seg(t, K.out, K.peel + .1));
      P.visible = t > K.shirt - .2 && off < 1;
      const px = lerp(lerp(1.5, .0, inn), 0, lay), py = lerp(PLATE + .5, PLATE + .0125, lay);
      P.position.set(px + off * 1.5, py + Math.sin(off * Math.PI * .7) * .5, z + lerp(.12, -.03, lay));
      P.rotation.set(lerp(-.3, -Math.PI / 2, lay), lay * Math.PI, 0);
      P.rotation.y += off * 1.5;
      const pa = this.sheet[0].geometry.attributes.position, bend = Math.sin(lay * Math.PI) * .9 + Math.sin(Math.min(1, off * 1.6) * Math.PI) * 1.6;
      for (let i = 0; i < pa.count; i++) { const y = this.flat[i * 3 + 1]; pa.array[i * 3 + 2] = -bend * y * y; }
      pa.needsUpdate = true;
      this.sheet[0].geometry.computeVertexNormals();

      /* para pri lisovaní a po otvorení */
      this.steam.forEach((o, i) => {
        const [a, b, c, e] = o.n, t0 = i < 10 ? K.close + .4 + a * 2.6 : K.press + .1 + a * .8, u = (t - t0) / (1.3 + b * .7);
        o.visible = u > 0 && u < 1;
        if (!o.visible) return;
        const side = c > .5 ? 1 : -1;
        o.position.set(side * (.2 + e * .1 + u * .12) * (i < 10 ? 1 : c * 1.2), PLATE + .02 + u * (.3 + .25 * b), .05 + (e - .4) * .5 + u * .05);
        o.scale.setScalar(.09 + u * .3);
        o.material.opacity = .42 * Math.sin(u * Math.PI);
      });

      /* displej */
      const left = t < K.close ? 45 : Math.max(0, Math.ceil(45 * (1 - seg(t, K.close, K.press)))), key = `${left}`;
      if (key !== this.dispKey) {
        this.dispKey = key;
        this.disp.redraw((c, w, h) => {
          c.fillStyle = '#120804'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle';
          c.fillStyle = '#ff7a2e'; c.font = `700 ${h * .4}px Archivo, sans-serif`; c.textAlign = 'left'; c.fillText('200 °C', w * .06, h * .54);
          c.textAlign = 'right'; c.fillStyle = '#ffffff'; c.fillText(`${left} s`, w * .94, h * .54);
        });
      }
      this.percent = Math.round(100 * clamp(t / (K.show - .1)));
    }

    get status() {
      const t = this.t;
      if (t < K.shirt) return 'Kladieme tričko na platňu';
      if (t < K.paper) return 'Prikladáme papier s motívom';
      if (t < K.close) return 'Tričko ide pod lis';
      if (t < K.press) return 'Lisujeme pri 200 °C';
      if (t < K.peel) return 'Tričko vychádza z lisu';
      return t < this.duration ? 'Hotovo, ukazujeme potlač' : 'Tričko je potlačené';
    }

    view() {
      const t = this.t;
      if (t >= K.peel - .1 || !this.playing) return { az: .2, el: .16, w: 1.5, h: 1.46, at: [.03, .99, .35] };
      if (t > K.inn && t < K.press + .3) return { az: .6, el: .32, w: 1.8, h: 1.3, at: [.04, .74, .08] };
      return { az: .5, el: .46, w: 2.15, h: 1.72, at: [.03, .84, .18] };
    }
  }
  SS.Press = Press;
})();
