/* Studio Stars – 3D ateliér: svetlo, tiene, kamera, podstavce a pomocné tvary. */
window.SS = window.SS || {};
(() => {
  const T = THREE;

  /* ---------- matematika pre animácie ---------- */
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const out = x => 1 - Math.pow(1 - clamp(x), 3);
  const noise = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  const C = { oranz: 0xf39a66, sytaOranz: 0xf0743a, kobalt: 0x24389c, tma: 0x17246b, biela: 0xfff6ef };

  /* tri farebné svety: stena za strojom, farba tieňa, podstavec */
  const THEMES = {
    bannery: { wall: '#fbe9dc', shadow: 0x9a5a36, shade: .38, plinth: 0x202f80, accent: C.sytaOranz },
    sublimacia: { wall: '#f39a66', shadow: 0x7a2c10, shade: .42, plinth: 0x202f80, accent: C.sytaOranz },
    vysivanie: { wall: '#24389c', shadow: 0x060d38, shade: .6, plinth: 0xf39a66, accent: C.sytaOranz },
  };

  /* ---------- kamera pozerá na každý stroj z rovnakého uhla ---------- */
  const AZ = .52;
  const RIGHT = new T.Vector3(Math.cos(AZ), 0, -Math.sin(AZ)), FRONT = new T.Vector3(Math.sin(AZ), 0, Math.cos(AZ));
  /* bod v priestore: vpravo od stredu záberu, výška, bližšie ku kamere */
  const at = (r, y, f = 0) => new T.Vector3().addScaledVector(RIGHT, r).addScaledVector(FRONT, f).setY(y);

  /* ---------- materiály a tvary ---------- */
  const mat = (color, roughness = .55, metalness = 0, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const paint = (color, roughness = .55, extra = {}) => new T.MeshPhysicalMaterial({ color, roughness, specularIntensity: .5, ...extra });
  const orange = (color = C.sytaOranz, roughness = .6, specularIntensity = .3) => new T.MeshPhysicalMaterial({ color, roughness, specularIntensity });

  const put = (geo, m, x = 0, y = 0, z = 0, parent) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    if (parent) parent.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z, parent, r = .006) => put(new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, parent);
  const cyl = (r, h, m, x, y, z, parent, axis = 'y', r2 = r, n = 32) => {
    const g = new T.CylinderGeometry(r, r2, h, n);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return put(g, m, x, y, z, parent);
  };
  /* Bočný profil [z, y] vytiahnutý do šírky w pozdĺž osi x. */
  const profile = (pts, w, m, x, parent, bevel = .006) => {
    const s = new T.Shape();
    pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
    s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2 });
    g.rotateY(-Math.PI / 2);
    g.translate(w / 2 - bevel, 0, 0);
    return put(g, m, x, 0, 0, parent);
  };
  const tube = (pts, r, m, parent, n = 48, tension = .5) => {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, 'catmullrom', tension);
    return put(new T.TubeGeometry(c, n, r, 12), m, 0, 0, 0, parent);
  };
  const rod = (r, m, parent) => {
    const o = put(new T.CylinderGeometry(r, r, 1, 8), m, 0, 0, 0, parent);
    const up = new T.Vector3(0, 1, 0), d = new T.Vector3();
    o.live = true;
    o.set = (a, b) => {
      d.subVectors(b, a);
      o.scale.set(1, d.length() || 1e-4, 1);
      o.position.addVectors(a, b).multiplyScalar(.5);
      o.quaternion.setFromUnitVectors(up, d.normalize());
    };
    return o;
  };
  const live = o => { o.live = true; return o; };

  /* Nehybné diely s rovnakým materiálom spojí do jedného, aby to stíhal aj telefón. */
  const weld = group => {
    const by = new Map();
    group.children.forEach(o => { if (o.isMesh && !o.live && !o.morphTargetInfluences?.length && !Array.isArray(o.material)) by.set(o.material, [...(by.get(o.material) || []), o]); else if (o.isGroup) weld(o); });
    by.forEach((list, m) => {
      if (list.length < 2) return;
      const geo = T.mergeGeometries(list.map(o => {
        o.updateMatrix();
        const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
        Object.keys(g.attributes).forEach(k => { if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); });
        g.clearGroups();
        return g;
      }));
      list.forEach(o => { group.remove(o); o.geometry.dispose(); });
      put(geo, m, 0, 0, 0, group);
    });
    return group;
  };

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
  const texture = c => {
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const decal = (w, h, draw, x, y, z, parent, px = 900) => {
    const c = canvas(px, px * h / w), g = c.getContext('2d');
    draw(g, c.width, c.height);
    const m = new T.MeshPhysicalMaterial({ map: texture(c), transparent: true, roughness: .8, specularIntensity: .2, polygonOffset: true, polygonOffsetFactor: -2 });
    const o = live(put(new T.PlaneGeometry(w, h), m, x, y, z, parent));
    o.castShadow = false;
    o.redraw = f => { g.clearRect(0, 0, c.width, c.height); f(g, c.width, c.height); m.map.needsUpdate = true; };
    return o;
  };
  const wordmark = color => (g, w, h) => {
    g.font = `800 ${h * .98}px "Nadpis", sans-serif`;
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = color;
    g.fillText('STUDIO STARS', w / 2, h * .55, w);
  };

  /* ---------- vzorový motív: hory s vychádzajúcim slnkom ---------- */
  const sampleArt = (w = 1000, h = 1200) => {
    const c = canvas(w, h), g = c.getContext('2d'), R = (x, y, a, b, f) => { g.fillStyle = f; g.fillRect(x, y, a, b); };
    R(0, 0, w, h, '#f6b98f');
    const m = Math.min(w, h), hy = h * .72;
    g.fillStyle = '#fff6ef'; g.beginPath(); g.arc(w * .5, h * .43, m * .27, 0, 7); g.fill();
    g.fillStyle = '#ee6b2f'; g.beginPath(); g.arc(w * .5, h * .43, m * .215, 0, 7); g.fill();
    const poly = (p, f) => { g.fillStyle = f; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x * w, y * h)); g.fill(); };
    poly([[0, .62], [.16, .47], [.27, .56], [.42, .4], [.52, .52], [.66, .43], [.82, .57], [.92, .5], [1, .56], [1, 1], [0, 1]], '#7d8ad0');
    poly([[0, .8], [.2, .62], [.3, .7], [.52, .47], [.74, .72], [.86, .63], [1, .76], [1, 1], [0, 1]], '#24389c');
    poly([[.52, .47], [.74, .72], [.66, .73], [.6, .66], [.55, .72], [.53, .62]], '#17246b');
    poly([[.52, .47], [.605, .567], [.572, .572], [.548, .6], [.523, .565], [.49, .6], [.455, .57], [.43, .568]], '#fff6ef');
    poly([[.2, .62], [.3, .7], [.33, .67], [.38, .8], [.26, .8]], '#17246b');
    poly([[.86, .63], [1, .76], [1, .84], [.9, .8]], '#17246b');
    poly([[0, .87], [.34, .79], [.7, .86], [1, .8], [1, 1], [0, 1]], '#fff6ef');
    poly([[0, .94], [.4, .86], [1, .95], [1, 1], [0, 1]], '#ee6b2f');
    /* smreky */
    [[.1, .9, .15], [.18, .915, .115], [.8, .9, .16], [.89, .912, .125], [.71, .905, .095]].forEach(([x, y, s]) => {
      for (let i = 0; i < 3; i++) { const a = s * (.34 - i * .08) * m / w, b = y - s * i * .28; poly([[x - a, b], [x, b - s * .52], [x + a, b]], i % 2 ? '#24389c' : '#17246b'); }
    });
    return c;
  };

  /* ---------- let predmetu z miesta na miesto ---------- */
  const pose = (p, rx = 0, ry = 0, rz = 0, s = 1) => ({ p: p.clone(), q: new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), s });
  const fly = (o, a, b, k, lift = 0) => {
    o.position.lerpVectors(a.p, b.p, k);
    o.position.y += Math.sin(clamp(k) * Math.PI) * lift;
    o.quaternion.slerpQuaternions(a.q, b.q, k);
    o.scale.setScalar(lerp(a.s, b.s, k));
  };

  /* ---------- fólia s fotkou, je pri každom stroji rovnaká ---------- */
  class Foil {
    constructor() {
      this.group = new T.Group();
      this.geo = new T.PlaneGeometry(1, 1, 14, 30);
      this.base = this.geo.attributes.position.array.slice();
      this.m = new T.MeshPhysicalMaterial({ transparent: true, side: T.DoubleSide, roughness: .16, clearcoat: 1, clearcoatRoughness: .06, map: texture(canvas(4, 4)) });
      this.mesh = live(put(this.geo, this.m, 0, 0, 0, this.group));
      this.mesh.renderOrder = 4;
    }
    /* najviac .58 x .68 podľa pomeru strán fotky */
    setImage(img) {
      const k = Math.min(.6 / img.width, .7 / img.height);
      this.iw = img.width * k; this.ih = img.height * k; this.w = this.iw + .085; this.h = this.ih + .13; this.img = img;
      this.px = 1100 / Math.max(this.w, this.h);
      this.c = canvas(this.w * this.px, this.h * this.px);
      this.m.map.dispose(); this.m.map = texture(this.c); this.m.needsUpdate = true;
      this.state = null; this.draw(1, 1); this.bend(0, 0);
    }
    /* show: koľko z motívu je už na fólii, ink: sýtosť (po lisovaní ostane len odtlačok) */
    draw(show, ink) {
      const key = show.toFixed(2) + ink.toFixed(2); if (key === this.state) return; this.state = key;
      const { c, px } = this, g = c.getContext('2d'), W = c.width, H = c.height, x = .0425 * px, y = .085 * px, iw = this.iw * px, ih = this.ih * px;
      g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, W, .045 * px);
      g.fillStyle = `rgba(255,255,255,${.25 + .6 * ink})`; g.fillRect(x, y, iw, ih);
      g.save(); g.beginPath(); g.rect(x, y, iw, ih * show); g.clip(); g.globalAlpha = lerp(.16, 1, ink); g.drawImage(this.img, x, y, iw, ih); g.restore();
      if (show < 1 && show > 0) { g.fillStyle = '#fff'; g.fillRect(0, y + ih * show - 5, W, 10); }
      g.strokeStyle = 'rgba(23,36,107,.75)'; g.lineWidth = 2;
      [[x, y, -1, -1], [x + iw, y, 1, -1], [x, y + ih, -1, 1], [x + iw, y + ih, 1, 1]].forEach(([a, b, i, j]) => { g.beginPath(); g.moveTo(a + i * 7, b); g.lineTo(a + i * 28, b); g.moveTo(a, b + j * 7); g.lineTo(a, b + j * 28); g.stroke(); });
      this.m.map.needsUpdate = true;
    }
    bend(b, t = 0, curl = 0) {
      const p = this.geo.attributes.position, B = this.base;
      for (let i = 0; i < p.count; i++) {
        const u = B[i * 3], v = B[i * 3 + 1], y = v * this.h;
        p.setXYZ(i, u * this.w, y, b * y * y + curl * (Math.sin((.5 - v) * 3.3 + t) * .028 * (.5 - v) + Math.sin(u * 3 + t * .7) * .012 * (.5 - v)));
      }
      p.needsUpdate = true; this.geo.computeVertexNormals();
    }
  }

  /* ---------- ateliér ---------- */
  const studio = (r, wall) => {
    const s = new T.Scene(), w = new T.Color(wall), plane = (W, H, k, tint = [1, .985, .965]) => { const o = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ color: new T.Color(tint[0] * k, tint[1] * k, tint[2] * k), side: T.DoubleSide })); s.add(o); return o; };
    s.add(new T.Mesh(new T.BoxGeometry(14, 9, 14), new T.MeshBasicMaterial({ color: w.clone().lerp(new T.Color(1, 1, 1), .8).multiplyScalar(.8), side: T.BackSide })));
    const top = plane(5.5, 5.5, 7); top.rotation.x = Math.PI / 2; top.position.set(-1, 4.2, 1.5);
    const l = plane(1.6, 5, 10); l.position.set(-5.4, 1.4, 1.5); l.rotation.y = Math.PI / 2;
    const f = plane(2.6, 3.4, 2.4); f.position.set(3.6, 1.6, 5.4); f.rotation.y = .5;
    const r2 = plane(1, 4, 3.2); r2.position.set(5.6, 1.2, -1); r2.rotation.y = Math.PI / 2;
    const b = plane(5, .5, 6); b.position.set(1, 2.6, -6);
    const pm = new T.PMREMGenerator(r), t = pm.fromScene(s, .012).texture; pm.dispose(); return t;
  };

  class Stage {
    constructor(host, cv, small = innerWidth < 800) {
      this.host = host;
      const r = this.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
      r.toneMapping = T.NeutralToneMapping;
      r.shadowMap.enabled = true;
      r.shadowMap.type = T.PCFSoftShadowMap;
      this.maxDpr = this.dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
      const s = this.scene = new T.Scene();
      s.environmentIntensity = .84;
      /* jedno veľké mäkké svetlo zložené z viacerých bodov, vďaka tomu má tieň prirodzený okraj */
      const n = this.nLights = small ? 4 : 6;
      this.rig = new T.Group(); s.add(this.rig);
      const key = at(-2.3, 4.3, 3.9);
      this.lights = Array.from({ length: n }, (_, i) => {
        const a = i / n * Math.PI * 2, k = new T.DirectionalLight(0xfffbf6, 2.1 / n);
        k.position.copy(key).add(at(Math.cos(a) * .62, Math.sin(a) * .42, Math.sin(a) * .5));
        k.castShadow = true;
        k.shadow.mapSize.setScalar(small ? 768 : 1024);
        k.shadow.bias = -.0006; k.shadow.normalBias = .014; k.shadow.radius = 3;
        Object.assign(k.shadow.camera, { left: -3, right: 3, top: 2.7, bottom: -2.6, near: .5, far: 13 });
        this.rig.add(k, k.target); k.target.position.set(0, .7, 0);
        return k;
      });
      this.floor = new T.Mesh(new T.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: .5 }));
      this.floor.receiveShadow = true; s.add(this.floor);
      this.camera = new T.PerspectiveCamera(20, 1, .1, 80);
      this.sets = []; this.envs = new Map(); this.look = new T.Vector2(); this.mouse = new T.Vector2();
      this.x = 0; this.goal = 0; this.dirty = true;
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    }
    env(wall) { if (!this.envs.has(wall)) this.envs.set(wall, studio(this.renderer, wall)); return this.envs.get(wall); }
    add(set, i) { set.group.position.copy(at(i * SS.GAP, 0)); set.index = i; this.scene.add(set.group); this.sets[i] = set; }
    show(set, fly = true) {
      this.current = set; this.goal = set.index;
      if (!fly) { this.x = set.index; this.cam = null; }
      this.scene.environment = this.env(set.theme.wall);
      this.floor.material.color.set(set.theme.shadow); this.floor.material.opacity = set.theme.shade;
      this.dirty = true;
    }
    resize() {
      const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
      this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
      /* spodný okraj nechá voľný pre ovládanie */
      const full = Math.max(1, h - (this.inset || 0));
      this.camera.aspect = w / full; this.camera.setViewOffset(w, full, 0, 0, w, h);
      this.tall = w / full < .95;
      this.sets.forEach(s => s?.layout(this.tall));
      this.cam = null; this.dirty = true; this.draw(0);
    }
    draw(dt) {
      const m = this.current; if (!m) return;
      const k = dt ? 1 - Math.exp(-dt * 4.2) : 1;
      if (Math.abs(this.goal - this.x) > .0008) this.dirty = true;
      this.x = dt ? lerp(this.x, this.goal, k) : this.goal;
      this.sets.forEach((s, i) => { if (s) s.group.visible = Math.abs(i - this.x) < .97; });
      this.rig.position.copy(at(Math.round(this.x) * SS.GAP, 0)); this.floor.position.x = this.rig.position.x; this.floor.position.z = this.rig.position.z;
      const v = m.view(this.tall), half = Math.tan(this.camera.fov * Math.PI / 360), a = this.camera.aspect;
      const goal = { az: v.az ?? 0, el: v.el, d: Math.max(v.h / 2 / half, v.w / 2 / (half * a)), r: v.at[0], y: v.at[1], f: v.at[2] };
      if (!this.cam) this.cam = goal;
      const c = this.cam, kc = dt ? 1 - Math.exp(-dt * 2.6) : 1; let move = 0;
      for (const n in goal) { move += Math.abs(goal[n] - c[n]); c[n] = lerp(c[n], goal[n], kc); }
      this.look.lerp(this.mouse, dt ? 1 - Math.exp(-dt * 4) : 1);
      if (move > .003 || this.look.distanceTo(this.mouse) > .003) this.dirty = true;
      const az = AZ + c.az + this.look.x * .11, el = c.el + this.look.y * .05, q = at(c.r + this.x * SS.GAP, c.y, c.f);
      this.camera.position.set(q.x + Math.sin(az) * Math.cos(el) * c.d, q.y + Math.sin(el) * c.d, q.z + Math.cos(az) * Math.cos(el) * c.d);
      this.camera.lookAt(q);
      this.renderer.render(this.scene, this.camera);
    }
    start(onTick) {
      let last = 0, slow = 0, visible = true, raf = 0;
      const loop = now => {
        raf = visible ? requestAnimationFrame(loop) : 0;
        const raw = last ? (now - last) / 1000 : 0, dt = Math.min(raw, .05), m = this.current; last = now;
        if (!m) return;
        const playing = m.playing;
        if (playing) { m.step(dt); onTick(m); }
        if (!playing && !this.dirty) return;
        this.dirty = false; this.draw(dt);
        slow = lerp(slow, raw > .036 ? 1 : 0, .04);
        if (slow > .7 && playing && this.dpr > .9) {
          slow = 0;
          /* na pomalšom zariadení najprv uberie z tieňov, potom z rozlíšenia */
          if (this.lights.filter(l => l.visible).length > 2) { const on = this.lights.filter(l => l.visible); on.slice(Math.ceil(on.length / 2)).forEach(l => { l.visible = false; }); const left = this.lights.filter(l => l.visible); left.forEach(l => { l.intensity = 2.1 / left.length; }); }
          else { this.dpr = Math.max(.9, this.dpr - .3); this.resize(); }
        }
      };
      new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); } }).observe(this.host);
      raf = requestAnimationFrame(loop);
    }
  }

  /* ---------- zostava: podstavec, stroj, fólia vľavo a výrobok vpravo ---------- */
  class Set3 {
    constructor(theme) {
      this.theme = theme; this.group = new T.Group(); this.t = 0; this.playing = false;
      this.foil = new Foil(); this.group.add(this.foil.group);
      this.products = []; this.pi = 0;
      this.steel = mat(0xdfe2e8, .22, 1); this.plinth = paint(theme.plinth, .85, { specularIntensity: .22 });
    }
    /* ostrý podstavec otočený spolu so strojom */
    block(w, h, d, x, z, m = this.plinth) { return live(put(new T.BoxGeometry(w, h, d), m, x, h / 2, z, this.group)); }
    contact(w, d, x, z, y = .003, rot = 0, k = .6, color = this.theme.shadow) {
      const c = canvas(256, 256), g = c.getContext('2d'), col = new T.Color(color).convertLinearToSRGB(), rgb = `${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0}`;
      g.filter = 'blur(22px)'; g.fillStyle = `rgba(${rgb},${k})`; g.fillRect(48, 48, 160, 160);
      const o = new T.Mesh(new T.PlaneGeometry(w * 1.6, d * 1.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false, toneMapped: false }));
      o.position.set(x, y, z); o.rotation.y = rot; this.group.add(o); return o;
    }
    get product() { return this.products[this.pi]; }
    pick(i) { this.product.group.visible = false; this.pi = i; this.product.group.visible = true; if (this.img) this.setImage(this.img); this.idle(); }
    setImage(img) { this.img = img; this.foil.setImage(img); this.prepare(); }
    prepare() {}
    idle() { this.playing = false; this.t = 0; this.update(0); }
    play() { this.t = 0; this.update(0); this.playing = true; }
    finish() { this.t = this.duration; this.playing = false; this.update(this.duration); }
    step(dt) { const t = this.t + dt; if (t >= this.duration) this.finish(); else this.seek(t); }
    seek(t) { this.t = t; this.update(t); }
  }

  Object.assign(SS, { clamp, lerp, seg, ease, smooth, out, noise, C, THEMES, AZ, at, GAP: 7.5, mat, paint, orange, put, box, cyl, profile, tube, rod, live, weld, canvas, texture, decal, wordmark, sampleArt, pose, fly, Foil, Stage, Set3 });
})();
