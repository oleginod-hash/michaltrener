/* Sublimácia. Výrobok sadne na platňu, z boku priletí fólia s fotkou, spolu vojdú pod lis,
   lis sa pritlačí a otvorí a výrobok vyjde potlačený. */
(() => {
  const T = THREE, { clamp, lerp, seg, ease, smooth, out, noise, C, AZ, at, mat, paint, put, box, cyl, tube, live, decal, texture, canvas, pose, fly } = SS;
  const TOP = .3, PLATE = TOP + .212, OUT = .52;
  const K = { expo: 1, blank: 2.1, foil: 3.3, inn: 4.3, shut: 5.1, press: 7.7, open: 8.5, out: 9.5, peel: 10.6, show: 12 };

  class Press extends SS.Set3 {
    constructor(theme) {
      super(theme);
      this.key = 'sublimacia'; this.duration = K.show + .3;
      this.build();
      this.products = [new SS.Garment('tricko'), new SS.Garment('taska', '#fbf3e8'), new SS.Notebook()];
      this.products.forEach((p, i) => { p.group.visible = !i; this.group.add(p.group); });
      this.layout(false);
    }

    layout(tall) {
      this.tall = tall;
      const y = tall ? 1.72 : 1.02, r = tall ? .53 : 1.2;
      this.home = pose(at(-r, y, tall ? -.1 : .1), 0, AZ + (tall ? .16 : .24), 0, tall ? .92 : 1);
      this.stand = pose(at(r, y - .02, tall ? -.1 : .1), 0, AZ - (tall ? .14 : .22), 0, tall ? .98 : 1.08);
      this.final = pose(tall ? at(.1, 1.2, .75) : at(.86, .98, .72), 0, AZ - .1, 0, tall ? 1.35 : 1.42);
      this.update(this.t);
    }

    build() {
      const g = this.group;
      const white = paint(0xfffaf5, .42, { clearcoat: .35, clearcoatRoughness: .35 }), steel = this.steel, dark = mat(0x23252e, .48, .2), grey = mat(0x9a9eaa, .32, .85),
        alu = mat(0xe3e5ea, .3, .95), or = SS.orange(this.theme.accent), black = mat(0x15161c, .55);
      this.block(1.02, TOP, 1.34, 0, .12);
      this.contact(1.02, 1.34, 0, .12); this.contact(.5, .92, 0, -.08, TOP + .002, 0, .7, 0x0b1450);

      const b = new T.Group(); g.add(b);
      [-.19, .19].forEach(x => { box(.05, .045, .86, dark, x, TOP + .03, -.08, b); box(.022, .02, .84, steel, x, TOP + .062, -.07, b, .003); [-.46, .32].forEach(z => cyl(.03, .014, black, x, TOP + .007, z, b)); });
      box(.44, .04, .07, dark, 0, TOP + .03, -.46, b); box(.44, .04, .06, dark, 0, TOP + .03, .3, b);
      [-.085, .085].forEach(x => SS.profile([[-.5, TOP + .04], [-.28, TOP + .04], [-.33, TOP + .38], [-.36, TOP + .43], [-.46, TOP + .43], [-.5, TOP + .38]], .022, white, x, b, .003));
      cyl(.02, .27, steel, 0, TOP + .375, -.405, b, 'x'); [-.14, .14].forEach(x => cyl(.032, .014, black, x, TOP + .375, -.405, b, 'x'));

      const d = this.drawer = new T.Group(); b.add(d);
      box(.4, .022, .44, dark, 0, TOP + .083, 0, d);
      [[-.13, -.14], [.13, -.14], [-.13, .14], [.13, .14]].forEach(([x, z]) => { cyl(.016, .1, steel, x, TOP + .14, z, d); cyl(.026, .035, black, x, TOP + .108, z, d); });
      box(.45, .022, .56, alu, 0, PLATE - .025, 0, d); box(.44, .014, .55, SS.orange(0xf08a55, .85, .15), 0, PLATE - .007, 0, d, .003); box(.16, .02, .05, black, 0, TOP + .085, .245, d);

      const h = this.top = new T.Group(); h.position.set(0, TOP + .375, -.405); b.add(h);
      const y0 = PLATE - (TOP + .375) + .012, zc = .405;
      box(.45, .024, .56, alu, 0, y0 + .012, zc, h, .003);
      this.hot = live(box(.44, .006, .55, mat(0x2f3450, .5, .2, { emissive: 0xff5a1e, emissiveIntensity: 0 }), 0, y0 - .001, zc, h, .002));
      box(.43, .075, .53, white, 0, y0 + .062, zc, h, .01); box(.434, .012, .534, or, 0, y0 + .03, zc, h, .002);
      const lab = decal(.3, .05, SS.wordmark('#24389c'), 0, y0 + .1005, zc + .17, h, 1000); lab.rotation.x = -Math.PI / 2;
      SS.profile([[-.02, -.03], [.12, 0], [.46, 0], [.48, .03], [.46, .052], [.1, .055], [-.02, .03]], .07, grey, 0, h, .004).position.y = -.002;
      cyl(.02, .1, steel, 0, .03, zc, h); cyl(.05, .024, black, 0, .085, zc, h, 'y', .046); cyl(.052, .01, or, 0, .1, zc, h);

      const l = this.lever = new T.Group(); l.position.copy(h.position); b.add(l);
      [-.255, .255].forEach(x => tube([[x, 0, 0], [x, .03, .2], [x, .035, .5], [x * .98, .03, .66]], .0115, steel, l, 24));
      cyl(.0115, .51, steel, 0, .03, .66, l, 'x'); cyl(.02, .34, or, 0, .03, .66, l, 'x', .02, 6);
      [-.255, .255].forEach(x => cyl(.034, .03, black, x, 0, 0, l, 'x')); cyl(.013, .52, steel, 0, 0, 0, l, 'x');

      const p = new T.Group(); p.position.set(.4, TOP, .42); p.rotation.y = .34; b.add(p);
      cyl(.011, .2, steel, 0, .1, -.02, p); box(.09, .012, .09, black, 0, .006, -.02, p, .002);
      const bx = new T.Group(); bx.position.set(0, .25, 0); bx.rotation.x = -.3; p.add(bx);
      box(.22, .15, .05, white, 0, 0, 0, bx, .005); box(.196, .084, .006, black, 0, .022, .025, bx, .001);
      this.disp = decal(.186, .074, () => {}, 0, .022, .0292, bx, 560);
      Object.assign(this.disp.material, { emissive: new T.Color(0xffffff), emissiveMap: this.disp.material.map, emissiveIntensity: .9 });
      [-.066, -.022, .022, .066].forEach((x, i) => box(.026, .014, .008, i === 3 ? or : dark, x, -.048, .026, bx, .001));
      SS.weld(b);

      const s = canvas(128, 128), sg = s.getContext('2d'), gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(.5, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
      const st = texture(s);
      this.steam = Array.from({ length: 28 }, (_, i) => { const o = new T.Sprite(new T.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); o.n = [1, 40, 90, 140].map(k => noise(i + k)); o.renderOrder = 6; g.add(o); return o; });
    }

    prepare() { this.used = null; }

    update(t) {
      const P = this.product, F = this.foil, pr = P.print, S = P.group; if (!this.img) return;
      const used = t > K.shut + 1.4;
      if (used !== this.used) { this.used = used; P.paint(used ? this.img : null); }
      F.draw(t === 0 ? 1 : seg(t, .15, K.expo), used ? 0 : 1);

      const slide = 1 - ease(seg(t, K.foil + .1, K.inn)) + ease(seg(t, K.open + .05, K.out)), z = slide * OUT;
      this.drawer.position.z = z;
      const shut = ease(seg(t, K.inn + .02, K.shut)) * (1 - ease(seg(t, K.press, K.open)));
      const squash = smooth(seg(t, K.shut - .1, K.shut + .12)) * (1 - smooth(seg(t, K.press, K.press + .15)));
      this.top.rotation.x = -1.02 * (1 - shut) - .012 * (1 - squash) * shut;
      this.lever.rotation.x = -1.12 * (1 - shut) + .02 * shut + .05 * squash;
      this.hot.material.emissiveIntensity = .9 * smooth(seg(t, K.inn, K.shut + 1)) * (1 - smooth(seg(t, K.press + .3, K.show)));

      /* výrobok: zo stojana na platňu a po lisovaní dopredu ku kamere */
      const thick = P.kind === 'zapisnik' ? .02 : .003, lie = pose(new T.Vector3(0, PLATE + thick, z), -Math.PI / 2);
      const go = ease(seg(t, .75, K.blank)), back = ease(seg(t, K.peel - .5, K.show)), idle = t === 0 ? 0 : 1;
      P.drape(smooth(seg(t, K.blank - .55, K.blank + .1)) * (1 - smooth(seg(t, K.peel - .4, K.peel + .3))));
      if (back > 0) fly(S, lie, this.final, back, .22); else fly(S, this.stand, lie, go * idle, .34);

      /* fólia: priletí zľava, ľahne na výrobok, po lisovaní sa odlepí a vráti */
      const [w] = SS.fit(this.img, pr), k = w / F.iw, on = pose(new T.Vector3(0, PLATE + (P.kind === 'zapisnik' ? .045 : .016), z - pr.y - .02 * k), -Math.PI / 2, 0, 0, k);
      const fin = ease(seg(t, K.blank - .35, K.foil)), off = ease(seg(t, K.out - .1, K.peel + .3));
      if (off > 0) fly(F.group, on, this.home, off, .4); else fly(F.group, this.home, on, fin, .42);
      const air = Math.sin(fin * Math.PI) * (off ? 0 : 1) + Math.sin(off * Math.PI);
      F.bend(-air * .55, t * 3, (1 - fin) + off + air * 1.5);

      this.steam.forEach((o, i) => {
        const [a, b, c, e] = o.n, t0 = i < 10 ? K.shut + .3 + a * 2 : K.press + .1 + a * .7, u = (t - t0) / (1.2 + b * .8); o.visible = u > 0 && u < 1; if (!o.visible) return;
        const s = c > .5 ? 1 : -1;
        o.position.set(s * (.2 + e * .1 + u * .12) * (i < 10 ? 1 : c * 1.2), PLATE + .02 + u * (.35 + .3 * b), .05 + (e - .4) * .5); o.scale.setScalar(.1 + u * .36); o.material.opacity = .34 * Math.sin(u * Math.PI);
      });
      const left = t < K.shut ? 45 : Math.max(0, Math.ceil(45 * (1 - seg(t, K.shut, K.press))));
      if (left !== this.left) { this.left = left; this.disp.redraw((c, W, H) => { c.fillStyle = '#0d1236'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle'; c.font = `700 ${H * .35}px "Text", sans-serif`; c.fillStyle = '#ffb487'; c.textAlign = 'left'; c.fillText('200 °C', W * .07, H * .54); c.textAlign = 'right'; c.fillStyle = '#fff'; c.fillText(`${left} s`, W * .93, H * .54); }); }
      this.percent = Math.round(100 * clamp(t / K.show));
    }

    get status() {
      const t = this.t, n = { tricko: 'Tričko', taska: 'Taška', zapisnik: 'Zápisník' }[this.product.kind];
      if (t === 0) return 'Pripravené';
      if (t < K.expo) return 'Fotka ide na fóliu';
      if (t < K.blank) return `${n} sadá na platňu`;
      if (t < K.foil) return 'Prikladáme fóliu s fotkou';
      if (t < K.shut) return `${n} a fólia idú pod lis`;
      if (t < K.press) return 'Lisujeme pri 200 °C';
      if (t < K.show) return 'Lis sa otvára';
      return 'Hotovo';
    }
    view(tall) {
      const t = this.t;
      if (t >= K.peel - .3) return tall ? { el: .1, w: 1.95, h: 2.55, at: [.02, 1.08, 0] } : { el: .1, w: 3.5, h: 2.1, at: [.06, .92, 0] };
      if (t > K.foil && t < K.press + .5) return tall ? { el: .32, w: 1.45, h: 1.7, at: [0, .7, 0] } : { el: .3, w: 2.2, h: 1.5, at: [0, .72, 0], az: .06 };
      if (t > .5) return tall ? { el: .36, w: 2.0, h: 2.6, at: [0, 1.02, 0] } : { el: .34, w: 3.2, h: 2.05, at: [0, .88, 0] };
      return tall ? { el: .15, w: 2.1, h: 2.75, at: [0, 1.06, 0] } : { el: .13, w: 3.5, h: 2.25, at: [0, .87, 0] };
    }
  }
  SS.Press = Press;
})();
