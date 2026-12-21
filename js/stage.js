/* Studio Stars – spoločná 3D scéna: svetlá, kamera, tiene a pomocné tvary. */
window.SS = window.SS || {};
(() => {
  const T = THREE;

  /* ---------- matematika pre animácie ---------- */
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const noise = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  /* ---------- materiály a tvary ---------- */
  const mat = (color, roughness = .55, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  /* sýta oranžová bez bielych odleskov, aby neružovela */
  const orange = (color = 0xff4a00, roughness = .7, specularIntensity = .2) => new T.MeshPhysicalMaterial({ color, roughness, specularIntensity });

  const put = (geo, m, x = 0, y = 0, z = 0, parent) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    if (parent) parent.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z, parent, r = .012) =>
    put(new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, parent);
  const cyl = (r, h, m, x, y, z, parent, axis = 'y', r2 = r, n = 28) => {
    const g = new T.CylinderGeometry(r, r2, h, n);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return put(g, m, x, y, z, parent);
  };
  /* Bočný profil [z, y] vytiahnutý do šírky w pozdĺž osi x. */
  const profile = (pts, w, m, x, parent, bevel = .01) => {
    const s = new T.Shape();
    pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
    s.closePath();
    const g = new T.ExtrudeGeometry(s, {
      depth: w - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3,
    });
    g.rotateY(-Math.PI / 2);
    g.translate(w / 2 - bevel, 0, 0);
    return put(g, m, x, 0, 0, parent);
  };
  const tube = (pts, r, m, parent, seg = 48) => {
    const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
    return put(new T.TubeGeometry(c, seg, r, 10), m, 0, 0, 0, parent);
  };
  /* Tenká tyč natiahnutá medzi dva body, dá sa prekladať v každej snímke. */
  const rod = (r, m, parent) => {
    const o = put(new T.CylinderGeometry(r, r, 1, 8), m, 0, 0, 0, parent);
    const up = new T.Vector3(0, 1, 0), d = new T.Vector3();
    o.set = (a, b) => {
      d.subVectors(b, a);
      o.scale.set(1, d.length() || 1e-4, 1);
      o.position.addVectors(a, b).multiplyScalar(.5);
      o.quaternion.setFromUnitVectors(up, d.normalize());
    };
    return o;
  };

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const texture = c => {
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const starPath = (g, x, y, R, r = R * .47, rot = -Math.PI / 2) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + i * Math.PI / 5, q = i % 2 ? r : R;
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.closePath();
  };
  /* Nálepka s nápisom na stroj. */
  const decal = (w, h, draw, x, y, z, parent, px = 900) => {
    const c = canvas(px, Math.round(px * h / w)), g = c.getContext('2d');
    draw(g, c.width, c.height);
    const m = new T.MeshPhysicalMaterial({ map: texture(c), transparent: true, roughness: .85, specularIntensity: .2, polygonOffset: true, polygonOffsetFactor: -2 });
    const o = put(new T.PlaneGeometry(w, h), m, x, y, z, parent);
    o.castShadow = false;
    o.redraw = f => { g.clearRect(0, 0, c.width, c.height); f(g, c.width, c.height); m.map.needsUpdate = true; };
    return o;
  };
  const wordmark = (color, starColor = color) => (g, w, h) => {
    g.font = `800 ${h * .72}px "Archivo Wide", sans-serif`;
    g.textBaseline = 'middle';
    const tw = g.measureText('STUDIO STARS').width, x = (w - tw - h) / 2;
    g.fillStyle = starColor; starPath(g, x + h * .4, h * .54, h * .42); g.fill();
    g.fillStyle = color; g.fillText('STUDIO STARS', x + h, h * .55);
  };

  /* ---------- vzorový motív, kým človek nevloží vlastnú fotku ---------- */
  const sampleArt = (text = 'VAŠE LOGO') => {
    const c = canvas(1200, 840), g = c.getContext('2d');
    g.fillStyle = '#1531d1'; g.fillRect(0, 0, 1200, 840);
    [['#00b7e8', 760], ['#ffd21a', 600], ['#ff2f7e', 450], ['#ffffff', 300], ['#ff5000', 170]].forEach(([f, r]) => {
      g.fillStyle = f; starPath(g, 600, 385, r); g.fill();
    });
    g.font = '800 158px "Archivo Wide", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.fillRect(0, 590, 1200, 215);
    g.fillStyle = '#16110e'; g.fillText(text, 600, 716, 1140);
    return c;
  };

  /* ---------- scéna ---------- */
  class Stage {
    constructor(host, cv) {
      this.host = host;
      const r = this.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
      r.toneMapping = T.NeutralToneMapping;
      r.toneMappingExposure = 1;
      r.shadowMap.enabled = true;
      r.shadowMap.type = T.PCFSoftShadowMap;
      this.maxDpr = Math.min(devicePixelRatio || 1, innerWidth < 800 ? 2 : 1.8);
      this.dpr = this.maxDpr;

      const s = this.scene = new T.Scene();
      const pm = new T.PMREMGenerator(r);
      s.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture;
      s.environmentIntensity = .36;
      pm.dispose();

      s.add(new T.HemisphereLight(0xffffff, 0xffc9ad, .8));
      const k = this.key = new T.DirectionalLight(0xfffaf4, 1.75);
      k.castShadow = true;
      k.shadow.mapSize.set(2048, 2048);
      k.shadow.radius = 5;
      k.shadow.bias = -.0004;
      k.shadow.normalBias = .012;
      Object.assign(k.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .5, far: 12 });
      s.add(k, k.target);

      this.floor = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: 0x5c1500, opacity: .42 }));
      this.floor.receiveShadow = true;
      s.add(this.floor);

      this.camera = new T.PerspectiveCamera(24, 1, .1, 60);
      this.machines = [];
      this.drag = { az: 0, el: 0, taz: 0, tel: 0 };
      this.cam = null;
      this.dirty = true;
      this.bindDrag(cv);
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(host);
      this.resize();
    }

    add(m) {
      m.group.position.x = this.machines.length * 9;
      m.group.visible = false;
      /* rozmazaný tieň tesne pod strojom, aby pevne stál na zemi */
      const c = canvas(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 10, 128, 128, 126);
      gr.addColorStop(0, 'rgba(92,21,0,.55)'); gr.addColorStop(.55, 'rgba(92,21,0,.26)'); gr.addColorStop(1, 'rgba(92,21,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      const b = new T.Mesh(new T.PlaneGeometry(...m.footprint).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false, toneMapped: false }));
      b.position.y = .002;
      m.group.add(b);
      this.scene.add(m.group);
      this.machines.push(m);
    }

    /* Prepne stroj; kamera k nemu doletí. */
    show(m, fly = true) {
      const from = this.current;
      this.current = m;
      this.machines.forEach(o => { o.group.visible = o === m || (fly && o === from); });
      this.leaving = fly && from !== m ? from : null;
      this.flyT = fly && from && from !== m ? 0 : 1;
      this.flyFrom = this.cam && { ...this.cam, target: this.cam.target.clone() };
      this.drag.taz = this.drag.tel = 0;
      const x = m.group.position.x;
      this.key.position.set(x + 2.1, 4.6, 3.4);
      this.key.target.position.set(x, .7, 0);
      this.floor.position.x = x;
      this.dirty = true;
    }

    bindDrag(cv) {
      let p = null;
      cv.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => {
        if (!p) return;
        this.drag.taz = clamp(this.drag.taz - (e.clientX - p[0]) * .007, -1.5, 1.5);
        if (e.pointerType === 'mouse') this.drag.tel = clamp(this.drag.tel + (e.clientY - p[1]) * .004, -.3, .6);
        p = [e.clientX, e.clientY];
        this.dirty = true;
      });
      ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { p = null; }));
    }

    resize() {
      const w = this.host.clientWidth, h = this.host.clientHeight;
      if (!w || !h) return;
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.dirty = true;
      this.draw(0);
    }

    placeCamera(dt) {
      const m = this.current, v = m.view(), x = m.group.position.x;
      const half = Math.tan(this.camera.fov * Math.PI / 360);
      const goal = { az: v.az, el: v.el, d: Math.max(v.h / 2 / half, v.w / 2 / (half * this.camera.aspect)), target: new T.Vector3(x + v.at[0], v.at[1], v.at[2]) };
      let c = this.cam;
      if (!c) c = this.cam = goal;
      else if (this.flyT < 1 && this.flyFrom) {
        this.flyT = Math.min(1, this.flyT + dt / 1.15);
        const e = ease(this.flyT), f = this.flyFrom;
        c = this.cam = { az: lerp(f.az, goal.az, e), el: lerp(f.el, goal.el, e), d: lerp(f.d, goal.d, e) + Math.sin(e * Math.PI) * 1.6, target: f.target.clone().lerp(goal.target, e) };
        if (this.flyT === 1 && this.leaving) { this.leaving.group.visible = false; this.leaving = null; }
      } else {
        const k = dt ? 1 - Math.exp(-dt * 3.2) : 1;
        const move = Math.abs(goal.az - c.az) + Math.abs(goal.el - c.el) + Math.abs(goal.d - c.d) + goal.target.distanceTo(c.target);
        c.az = lerp(c.az, goal.az, k); c.el = lerp(c.el, goal.el, k); c.d = lerp(c.d, goal.d, k); c.target.lerp(goal.target, k);
        if (move > .002) this.dirty = true;
      }
      const g = this.drag, k2 = dt ? 1 - Math.exp(-dt * 9) : 1;
      if (Math.abs(g.taz - g.az) + Math.abs(g.tel - g.el) > .001) this.dirty = true;
      g.az = lerp(g.az, g.taz, k2); g.el = lerp(g.el, g.tel, k2);
      const az = c.az + g.az, el = clamp(c.el + g.el, .04, 1.35);
      this.camera.position.set(c.target.x + Math.sin(az) * Math.cos(el) * c.d, c.target.y + Math.sin(el) * c.d, c.target.z + Math.cos(az) * Math.cos(el) * c.d);
      this.camera.lookAt(c.target);
    }

    draw(dt) {
      if (!this.current) return;
      this.placeCamera(dt);
      this.renderer.render(this.scene, this.camera);
    }

    /* Beží, len keď je scéna na obrazovke a niečo sa hýbe. */
    start(onTick) {
      let last = 0, slow = 0, visible = true, raf = 0;
      const loop = now => {
        raf = visible ? requestAnimationFrame(loop) : 0;
        const raw = last ? (now - last) / 1000 : 0, dt = Math.min(raw, .05);
        last = now;
        const m = this.current;
        if (!m) return;
        const playing = m.playing;
        if (playing) { m.step(dt); onTick(m); }
        if (!playing && !this.dirty && this.flyT >= 1) return;
        this.dirty = false;
        this.draw(dt);
        /* na pomalších telefónoch zníži rozlíšenie, aby pohyb ostal plynulý */
        slow = lerp(slow, raw > .034 ? 1 : 0, .04);
        if (slow > .7 && this.dpr > 1 && playing) { this.dpr = Math.max(1, this.dpr - .35); slow = 0; this.resize(); }
      };
      new IntersectionObserver(es => {
        visible = es[es.length - 1].isIntersecting;
        if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); }
      }).observe(this.host);
      raf = requestAnimationFrame(loop);
    }
  }

  /* ---------- spoločné správanie strojov ---------- */
  class Machine {
    constructor() { this.group = new T.Group(); this.t = 0; this.playing = false; this.footprint = [3, 2]; }
    play() { this.seek(0); this.playing = true; }
    finish() { this.seek(this.duration); this.playing = false; }
    step(dt) {
      const t = this.t + dt;
      if (t >= this.duration) this.finish(); else this.seek(t);
    }
    seek(t) { this.t = t; this.update(t); }
  }

  Object.assign(SS, { clamp, lerp, seg, ease, smooth, noise, mat, orange, put, box, cyl, profile, tube, rod, canvas, texture, starPath, decal, wordmark, sampleArt, Stage, Machine });
})();
