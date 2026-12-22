/* Výrobky a fólia: tričko, hrnček, šiltovka, kruhová nášivka, banner a číra fólia s motívom.
   Každý výrobok má ploché súradnice v metroch, do ktorých sa kladie motív. */
(() => {
  const { T, V, clamp, lerp, seg, smooth, ease, noise, canvas, texture, patch, mat, build, tx, LOOK } = SS;
  const blank = () => { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1); t.needsUpdate = true; return t; };
  const EMPTY = blank();
  /* spoločný kus shaderu: motív ako potlač (farbivo v látke) alebo výšivka (nite na látke) */
  const uni = () => ({ uArt: { value: EMPTY }, uNit: { value: EMPTY }, uOrd: { value: EMPTY }, uR: { value: new T.Vector4(0, 0, .1, .1) }, uK: { value: 0 }, uSide: { value: 1 }, uSew: { value: 0 }, uDone: { value: 2 } });
  const FP = `uniform sampler2D uArt,uNit,uOrd;uniform vec4 uR;uniform float uK,uSide,uSew,uDone;varying vec3 vF;float gA=0.,gH=0.;vec2 gQ=vec2(0.);
    vec2 motif(){vec2 q=(vF.xy-uR.xy)/uR.zw;q.x*=uSide;return q*.5+.5;}
    float inside(vec2 q){vec2 e=step(vec2(0.),q)*step(q,vec2(1.));return e.x*e.y*step(.0,vF.z*uSide+.001);}`;
  const FM = `{gQ=motif();float in1=inside(gQ);vec4 a=texture2D(uArt,gQ);a*=in1;
    if(uSew<.5){diffuseColor.rgb*=mix(vec3(1.),mix(a.rgb,vec3(1.),.015),a.a*uK);}
    else{vec4 o=texture2D(uOrd,gQ);float s=step((o.r*255.*256.+o.g*255.)/65535.,uDone)*step(.5,o.b);s=max(s,step(1.5,uDone));a.a*=s;float b=textureLod(uArt,gQ,3.5).a*in1*min(1.,uDone)*uK;
      diffuseColor.rgb*=1.-.42*b*(1.-a.a);gA=smoothstep(.35,.6,a.a)*uK;diffuseColor.rgb=mix(diffuseColor.rgb,a.rgb,gA);}}`;
  /* reliéf nití */
  const FN = `if(uSew>.5&&gA>.01){float h0=texture2D(uNit,gQ).r,hx=texture2D(uNit,gQ+dFdx(gQ)).r,hy=texture2D(uNit,gQ+dFdy(gQ)).r;normal=normalize(mix(normal,perturbNormalArb(-vViewPosition,nonPerturbedNormal,vec2(hx-h0,hy-h0)*uR.z*.022,faceDirection),gA));}`;
  const FR = 'if(uSew>.5)roughnessFactor=mix(roughnessFactor,.52,gA);';

  class Vyrobok {
    constructor(id) { this.id = id; this.group = new T.Group(); this.group.userData.id = id; this.u = uni(); this.pos = { x: 0, y: 0, w: .1, h: .1 }; this.ar = 1; }
    /* motív: tex = obrázok, sew = trojica textúr výšivky */
    art(tex, sew) { this.u.uArt.value = tex || EMPTY; this.u.uSew.value = sew ? 1 : 0; this.u.uNit.value = sew ? sew.nit : EMPTY; this.u.uOrd.value = sew ? sew.ord : EMPTY; }
    ink(k, done = 2) { this.u.uK.value = k; this.u.uDone.value = done; }
    set(p, side = 1) { Object.assign(this.pos, p); this.u.uSide.value = side; this.u.uR.value.set(this.pos.x * side, this.pos.y, this.pos.w / 2, this.pos.h / 2); }
    /* bod plochy vo svete */
    at(x, y) { const s = this.surf(x, y); this.group.updateWorldMatrix(true, false); return { p: s.p.applyMatrix4(this.group.matrixWorld), n: s.n.transformDirection(this.group.matrixWorld) }; }
    hit(ray) { const h = ray.intersectObjects(this.pick, false)[0]; return h ? this.flat(h) : null; }
    flat(h) { return h.uv ? [h.uv.x, h.uv.y] : null; }
    look() {}
  }
  const opts = (u, x) => ({ uniforms: u, vpars: 'varying vec3 vF;', fpars: FP, f: { map_fragment: FM, roughnessmap_fragment: FR, normal_fragment_maps: FN }, ...x });

  /* ---------- tričko: tri skutočné polohy látky (na vešiaku, položené, položené chrbtom hore) ---------- */
  const sevy = () => {
    const S = 1500, W = .9, H = .82, c = canvas(S * W, S * H), g = c.getContext('2d'), X = u => (u + .45) * S, Y = v => (.39 - v) * S; g.fillStyle = '#808080'; g.fillRect(0, 0, c.width, c.height); g.lineCap = 'round';
    const path = (P, w, col, dash) => { g.strokeStyle = col; g.lineWidth = w * S; g.setLineDash(dash ? dash.map(d => d * S) : []); for (const s of [1, -1]) { g.beginPath(); P.forEach(([u, v], i) => (i ? g.lineTo(X(u * s), Y(v)) : g.moveTo(X(u * s), Y(v)))); g.stroke(); } };
    const line = (P) => { path(P, .0042, 'rgba(70,70,70,.55)'); path(P, .0012, 'rgba(215,215,215,.9)', [.0022, .0016]); };
    const hem = []; for (let i = 0; i <= 20; i++) hem.push([.25 * i / 20, -.393 + .010 * Math.pow(i / 20, 3)]); line(hem); line(hem.map(([u, v]) => [u, v + .0055]));
    line([[.318, .053], [.413, .131]]); line([[.3135, .0575], [.4085, .1355]]);
    const arm = []; for (let i = 0; i <= 24; i++) { const t = i / 24; arm.push([lerp(.238, .256, t) - .026 * Math.sin(t * Math.PI), lerp(.327, .148, t)]); } path(arm, .006, 'rgba(60,60,60,.8)'); path(arm.map(([u, v]) => [u - .0035, v]), .002, 'rgba(210,210,210,.7)');
    path([[.094, .366], [.238, .321]], .005, 'rgba(70,70,70,.5)');
    return texture(c, false);
  };
  /* medzi vešiakom a doskou sa látka otáča a mierne nafúkne, aby sa predný a zadný diel neprelínali */
  const POSE = `attribute vec3 p1,p2,n1,n2;uniform vec3 uW;uniform vec2 uFl;uniform float uBk;
    vec3 rUp(vec3 p){return vec3(p.x,-p.z,p.y);}
    vec3 rDn(vec3 q){float a=(uW.y+uW.z)*1.5707963,c=cos(a),s=sin(a);return vec3(q.x,q.y*c+q.z*s,q.z*c-q.y*s);}
    vec3 nPose(vec3 n){return normalize(rDn(vec3(n.x*uBk,n.y,n.z*uBk)*uW.x+rUp(n1)*uW.y+rUp(n2)*uW.z)+vec3(0.,1e-6,0.));}
    vec3 pPose(vec3 p,vec3 n,vec2 t){vec3 q=rDn(vec3(p.x*uBk,p.y,p.z*uBk)*uW.x+rUp(p1)*uW.y+rUp(p2)*uW.z);return q+n*(.034*sqrt(4.*uW.x*(uW.y+uW.z))+uFl.x*(sin(t.y*17.+t.x*6.+uFl.y)+.5*sin(t.x*23.-uFl.y*1.7)));}`;
  class Tricko extends Vyrobok {
    constructor(pack) {
      super('tricko'); this.k = .01; const w = this.w = { value: V(1, 0, 0) }, fl = this.fl = { value: new T.Vector2(0, 0) }, sev = { value: sevy() };
      const bk = this.bk = { value: 1 }, vp = 'attribute vec4 aAo3;' + POSE, vn = 'objectNormal=nPose(normal);';
      const v = 'transformed=pPose(position,objectNormal,uv);vAo=mix(1.,dot(aAo3.xyz,uW),.82);';
      const cloth = (golier) => { const m = new T.MeshStandardMaterial({ color: '#fdfdfd', roughness: .96, side: T.DoubleSide, bumpMap: tx('uplet'), bumpScale: .42 });
        const base = opts({ ...this.u, uW: w, uFl: fl, uBk: bk, uSev: sev }, { ao: false, key: 'latka' + golier, v: v + (golier ? 'vF=vec3(9.,9.,0.);' : 'vF=vec3(uv,side);') });
        base.vpars += (golier ? '' : 'attribute float side;') + vp; base.vp = golier ? '' : 'if(side*uBk<0.){vec3 mv=mvPosition.xyz;vec4 b=projectionMatrix*vec4(mv+normalize(mv)*.16*sqrt(uW.x*(uW.y+uW.z)),1.);gl_Position.z=b.z/b.w*gl_Position.w;}'; base.vn = vn; base.vuv = golier ? 'vBumpMapUv=vec2(uv.x*92.,uv.y*.4);' : 'vBumpMapUv=uv*104.;';
        base.fpars += 'uniform sampler2D uSev;';
        base.f = { ...base.f, map_fragment: (golier ? 'diffuseColor.rgb*=.985;' : 'float sv=texture2D(uSev,vec2((vF.x+.45)/.9,(vF.y+.43)/.82)).r;diffuseColor.rgb*=mix(1.,.72,clamp((.502-sv)*2.2,0.,1.));') + FM,
          normal_fragment_maps: (golier ? '' : '{vec2 q0=vec2((vF.x+.45)/.9,(vF.y+.43)/.82);float h0=texture2D(uSev,q0).r,hx=texture2D(uSev,q0+dFdx(q0)).r,hy=texture2D(uSev,q0+dFdy(q0)).r;normal=perturbNormalArb(-vViewPosition,normal,vec2(hx-h0,hy-h0)*.0022,faceDirection);}') + FN,
          /* látka na hranách mäkko presvetľuje */
          lights_fragment_end: '{float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*rim*.10;}' };
        return patch(m, base); };
      this.mats = [cloth(0), cloth(1)]; this.meshes = ['tricko', 'golier'].map((n, i) => { const o = new T.Mesh(pack.parts[n][0].g, this.mats[i]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
        const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); d.onBeforeCompile = s => { Object.assign(s.uniforms, { uW: w, uFl: fl, uBk: bk }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + POSE).replace('#include <begin_vertex>', 'vec3 transformed=pPose(position,nPose(normal),uv);'); }; d.customProgramCacheKey = () => 'latka';
        o.customDepthMaterial = d; this.group.add(o); return o; });
      const g = this.g = pack.parts.tricko[0].g; this.pick = [this.meshes[0]]; const pb = this.pb = new T.Mesh(g, this.mats[0]); pb.rotation.y = Math.PI; pb.visible = false; this.group.add(pb); this.uv = g.attributes.uv.array; this.sd = g.attributes.side.array;
    }
    pose(hang, lay = 0, back = 0) { const s = hang + lay + back || 1; this.w.value.set(hang / s, lay / s, back / s); }
    set(p, side = 1) { super.set(p, side); this.bk.value = side; this.pick = [side < 0 ? this.pb : this.meshes[0]]; }
    colour(c) { this.mats.forEach(m => m.color.set(c)); }
    surf(x, y) {
      const { uv, sd } = this, s = this.u.uSide.value, n = sd.length; x *= s; const b = [[9, 0], [9, 0], [9, 0]];
      for (let i = 0; i < n; i++) if (sd[i] * s >= 0) { const d = (uv[2 * i] - x) ** 2 + (uv[2 * i + 1] - y) ** 2; if (d < b[2][0]) { b[2] = [d, i]; b.sort((p, q) => p[0] - q[0]); } }
      const p = V(), q = V(), t = V(), bk = this.bk.value; let S = 0; const w = this.w.value, A = this.g.attributes, up = a => a.set(a.x, -a.z, a.y), own = a => a.set(a.x * bk, a.y, a.z * bk); for (const [d, i] of b) { const k = 1 / (d + 1e-7); S += k; [['position', 'normal', w.x, own], ['p1', 'n1', w.y, up], ['p2', 'n2', w.z, up]].forEach(([a, c, m, f]) => { if (m) { p.addScaledVector(f(t.fromBufferAttribute(A[a], i)), k * m); q.addScaledVector(f(t.fromBufferAttribute(A[c], i)), k * m); } }); }
      const e = -(w.y + w.z) * Math.PI / 2, ax = V(1, 0, 0); return { p: p.divideScalar(S).applyAxisAngle(ax, e), n: q.normalize().applyAxisAngle(ax, e) };
    }
    flat(h) { const s = this.sd[h.face.a] || this.sd[h.face.b] || this.sd[h.face.c]; return s * this.u.uSide.value >= 0 ? [h.uv.x * this.u.uSide.value, h.uv.y] : null; }
  }

  /* ---------- hrnček ---------- */
  const MR = .0415 * 1.35, MH = .096 * 1.35;
  class Hrncek extends Vyrobok {
    constructor(pack) {
      super('hrncek'); this.k = .0135; const m = this.mat = patch(new T.MeshPhysicalMaterial({ color: '#e4e5e6', roughness: .4, clearcoat: 1, clearcoatRoughness: .03 }), opts(this.u, { key: 'hrncek', v: `vF=vec3(atan(position.z,-position.x)*${MR.toFixed(5)},position.y,length(position.xz)>${(MR * .985).toFixed(5)}?1.:-1.);` }));
      const g = build(pack, ['hrncek', 'ucho'], { biela: m }); this.group.add(g.hrncek, g.ucho); this.pick = g.hrncek.children; this.fixSeam();
    }
    /* reliéf nití sa na hrnčeku nepoužíva */
    fixSeam() { const f = this.mat.onBeforeCompile; this.mat.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace(FN, '').replace('varying vec3 vF;', 'varying vec3 vF;varying vec3 vP0;').replace('vec2 q=(vF.xy-uR.xy)', `vec2 q=(vec2(atan(vP0.z,-vP0.x)*${MR.toFixed(5)},vF.y)-uR.xy)`); s.vertexShader = s.vertexShader.replace('varying vec3 vF;', 'varying vec3 vF;varying vec3 vP0;').replace('vF=vec3(', 'vP0=position;vF=vec3('); }; }
    surf(x, y) { const a = x / MR, n = V(-Math.cos(a), 0, Math.sin(a)); return { p: n.clone().multiplyScalar(MR + .0004).setY(y), n }; }
    flat(h) { const p = this.group.worldToLocal(h.point.clone()); return [Math.atan2(p.z, -p.x) * MR, p.y]; }
  }

  /* ---------- šiltovka ---------- */
  class Siltovka extends Vyrobok {
    constructor(pack) {
      super('siltovka'); this.k = .012; this.cap = pack.cap; const m = this.mat = patch(new T.MeshStandardMaterial({ color: '#f1efea', roughness: .95, bumpMap: tx('kepr'), bumpScale: .6 }), opts(this.u, { key: 'koruna', v: 'vF=vec3(uv,1.);', vuv: 'vBumpMapUv=uv*62.;' }));
      /* predný šev sa pod výšivkou stráca, ako keď sa cez neho naozaj šije */
      this.cut = { value: new T.Vector4(0, 1, 0, 0) }; const sev = patch(mat('nitA').clone(), { key: 'sev', uniforms: { ...this.u, uCut: this.cut }, vpars: 'varying vec3 vP;', v: 'vP=position;', fpars: 'uniform sampler2D uArt,uOrd;uniform vec4 uR,uCut;uniform float uK,uDone;varying vec3 vP;', f: { clipping_planes_fragment: 'if(vP.z>0.&&abs(vP.x)<.02&&uK>.5){vec2 q=vec2((vP.x-uR.x)/uR.z*.5+.5,(vP.y-uCut.x)/uCut.y);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 o=texture2D(uOrd,q);if(texture2D(uArt,q).a>.4&&(uDone>1.5||(o.b>.5&&(o.r*65280.+o.g*255.)/65535.<uDone)))discard;}}' } });
      const g = build(pack, ['koruna', 'siltovka'], { 'koruna.latkaA': m, 'siltovka.nitA': sev }); this.group.add(g.koruna, g.siltovka); this.pick = g.koruna.children;
    }
    set(p, side) { super.set(p, side); const { x, y, h } = this.pos, a = this.surf(clamp(x, -.01, .01), y - h / 2).p.y, b = this.surf(clamp(x, -.01, .01), y + h / 2).p.y; this.cut.value.set(a, b - a || 1, 0, 0); }
    surf(x, y) {
      const { u, v, d } = this.cap, a = clamp((x - u[0]) / u[1]) * (u[2] - 1), b = clamp((y - v[0]) / v[1]) * (v[2] - 1), i = Math.min(u[2] - 2, a | 0), j = Math.min(v[2] - 2, b | 0), f = a - i, g = b - j, r = [0, 0, 0, 0, 0, 0];
      for (const [p, q, w] of [[i, j, (1 - f) * (1 - g)], [i + 1, j, f * (1 - g)], [i, j + 1, (1 - f) * g], [i + 1, j + 1, f * g]]) for (let k = 0; k < 6; k++) r[k] += d[(q * u[2] + p) * 6 + k] * w;
      return { p: V(r[0], r[1], r[2]), n: V(r[3], r[4], r[5]).normalize() };
    }
  }

  /* ---------- kruhová nášivka s obšitým okrajom ---------- */
  const PR = .0525 * 1.25;
  class Nasivka extends Vyrobok {
    constructor(pack) {
      super('nasivka'); this.k = PR * 2 / 8; const m = this.mat = patch(new T.MeshStandardMaterial({ color: '#f1efea', roughness: .95, bumpMap: tx('kepr'), bumpScale: .6 }), opts(this.u, { key: 'nasivka', v: 'vF=vec3(uv,1.);', vuv: 'vBumpMapUv=uv*62.;' }));
      /* okraj: husté stehy naprieč */
      const c = canvas(64, 16), g = c.getContext('2d'); for (let x = 0; x < 64; x++) { const v = Math.pow(Math.abs(Math.sin(x / 64 * Math.PI * 2)), .7) * 255; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 16); } const t = texture(c, false); t.wrapS = t.wrapT = T.RepeatWrapping;
      const r = this.rim = patch(new T.MeshStandardMaterial({ color: LOOK.lem, roughness: .62, bumpMap: t, bumpScale: 3.2 }), { key: 'lem', vuv: 'vBumpMapUv=vec2(uv.x*118.+uv.y*.55,uv.y);', f: { color_fragment: '{float st=pow(abs(sin(vBumpMapUv.x*6.2831853)),.6);diffuseColor.rgb*=mix(.58,1.06,st);}' } });
      const q = build(pack, ['nasivka', 'lem'], { latkaN: m, lem: r }); this.group.add(q.nasivka, q.lem); this.pick = q.nasivka.children; this.body = q.nasivka;
    }
    surf(x, y) { return { p: V(x, .0032, -y), n: V(0, 1, 0) }; }
    look(l) { this.rim.color.set(l.lem); }
  }

  /* ---------- banner: zrolovaný, visiaci ako plátno, položený, prechádzajúci tlačiarňou ---------- */
  const BW = 1.3, BL = .86, NR = 240;
  class Banner extends Vyrobok {
    constructor() {
      super('banner'); this.k = .01; this.uP = { uP: { value: new T.Vector3(9, 9, 1) }, uOka: { value: 0 } };
      const g = this.geo = new T.PlaneGeometry(BW, BL, 8, NR), n = g.attributes.position.count; g.setAttribute('aAo', new T.BufferAttribute(new Float32Array(n).fill(1), 1)); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, p.getX(i), p.getY(i) + BL / 2);
      const eye = `float oko(vec2 p){vec2 h=vec2(${(BW / 2).toFixed(3)},${BL.toFixed(3)});float d=9.;for(int i=0;i<4;i++)for(int j=0;j<2;j++){vec2 c=vec2((float(i)/3.*2.-1.)*(h.x-.028),j==0?.028:h.y-.028);d=min(d,length(p-c));}return d;}`;
      const face = side => patch(new T.MeshStandardMaterial({ color: '#f6f7f9', roughness: .42, side }), opts({ ...this.u, ...this.uP }, { key: 'banner' + side, v: 'vF=vec3(uv,1.);' }));
      const m = this.mat = face(T.FrontSide), f0 = m.onBeforeCompile; m.onBeforeCompile = s => { f0(s); s.fragmentShader = s.fragmentShader.replace(FN, '').replace('varying vec3 vF;', `varying vec3 vF;uniform vec3 uP;uniform float uOka;${eye}`)
        /* vytlačené je len to, čo už prešlo pod hlavou */
        .replace('a*=in1;', 'a*=in1;{float r=smoothstep(uP.x+.0015,uP.x-.0015,vF.y);float b=step(vF.y,uP.x+.034)*step((vF.x-uP.y)*uP.z,0.);a.a*=max(r,b);}')
        .replace('#include <opaque_fragment>', `{float d=oko(vF.xy);vec2 e=vec2(${(BW / 2).toFixed(3)}-abs(vF.x),min(vF.y,${BL.toFixed(3)}-vF.y));float w=min(e.x,e.y);outgoingLight*=1.-.30*smoothstep(.0042,.0022,w)-.035*step(w,.034)-.13*smoothstep(.0016,.0,abs(w-.034));float r=smoothstep(.0135,.0125,d)*uOka;outgoingLight=mix(outgoingLight,vec3(.55,.56,.58)*(1.-.45*smoothstep(.008,.013,d)),r);if(d<.0068&&uOka>.5)discard;}\n#include <opaque_fragment>`); };
      const b = this.back = new T.MeshStandardMaterial({ color: '#e4e2dc', roughness: .6, side: T.BackSide }); patch(b, { key: 'rub' });
      this.meshes = [m, b].map(q => { const o = new T.Mesh(g, q); o.castShadow = q === m; o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); return o; }); m.shadowSide = T.DoubleSide; this.pick = [this.meshes[0]];
      const tie = mat('akcent'); this.ties = [-.4, .4].map(x => { const o = new T.Mesh(new T.CylinderGeometry(1, 1, .032, 36, 1, true), tie); o.geometry.setAttribute('aAo', new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count).fill(1), 1)); o.rotation.z = Math.PI / 2; o.position.x = x; o.castShadow = true; this.group.add(o); return o; });
      this.core = new T.Mesh(new T.CylinderGeometry(.0215, .0215, BW + .03, 28, 1, true), new T.MeshStandardMaterial({ color: '#b99a74', roughness: .85, side: T.DoubleSide })); this.core.rotation.z = Math.PI / 2; this.core.castShadow = true; this.group.add(this.core);
      this.cords = [-1, 1].map(s => { const o = new T.Mesh(new T.CylinderGeometry(.0022, .0022, 1, 8), new T.MeshStandardMaterial({ color: '#cbb79c', roughness: .8 })); o.visible = false; o.castShadow = true; this.group.add(o); o.userData.s = s; return o; });
      this.state = {}; this.roll(0);
    }
    rows(f) { const p = this.geo.attributes.position, a = p.array, C = 9; for (let r = 0; r <= NR; r++) { const s = BL * (1 - r / NR), [y, z, d] = f(s); for (let c = 0; c < C; c++) { const i = (r * C + c) * 3; a[i] = (c / (C - 1) - .5) * BW; a[i + 1] = y; a[i + 2] = z + (d || 0) * Math.sin(c / (C - 1) * 6.283 + s * 3); } } p.needsUpdate = true; this.geo.computeVertexNormals(); this.geo.computeBoundingSphere(); }
    /* u = 0 zrolovaný, 1 celý visí; os rolky je v počiatku */
    roll(u) {
      const r0 = .024, th = .0042, len = BL * (1 - u), R = Math.sqrt(r0 * r0 + len * th / Math.PI); this.state.R = R;
      this.rows(s => { const w = s - BL * u; if (w < 0) return [w, R + .0004, .004 * u * smooth(clamp(-w * 4))]; const r = Math.sqrt(r0 * r0 + (len - w) * th / Math.PI), a = 2 * Math.PI * (R - r) / th; return [r * Math.sin(a), r * Math.cos(a), 0]; });
      this.ties.forEach(t => { t.visible = u < .002; t.scale.set(R + .0012, 1, R + .0012); }); this.core.visible = u < .999; this.cords.forEach(c => (c.visible = false)); this.k0 = u;
    }
    /* visí na šnúrkach */
    hang(w = 1) { this.rows(s => [s - BL, .0, .006 * w * Math.sin(s / BL * 3.1)]); this.ties.forEach(t => (t.visible = false)); this.core.visible = false; this.k0 = 1; }
    cord(on, up = 1.2) { this.cords.forEach(o => { o.visible = on; if (on) { o.scale.set(1, up, 1); o.position.set(o.userData.s * (BW / 2 - .028), -.028 + up / 2, 0); } }); }
    path(f) { this.rows(f); this.ties.forEach(t => (t.visible = false)); this.core.visible = false; }
    printed(s, x = 9, dir = 1) { this.uP.uP.value.set(s, x, dir); } eyes(k) { this.uP.uOka.value = k; }
    surf(x, y) { const r = clamp(1 - y / BL) * NR, i = Math.min(NR - 1, r | 0), f = r - i, c = clamp(x / BW + .5) * 8, j = Math.min(7, c | 0), g = c - j, a = this.geo.attributes.position, p = V(), t = V(); for (const [q, w] of [[i * 9 + j, (1 - f) * (1 - g)], [i * 9 + j + 1, (1 - f) * g], [i * 9 + 9 + j, f * (1 - g)], [i * 9 + 10 + j, f * g]]) p.addScaledVector(t.fromBufferAttribute(a, q), w); return { p, n: V(0, 0, 1) }; }
  }

  /* ---------- číra fólia s motívom ---------- */
  const NX = 34, NY = 34;
  class Folia {
    constructor() {
      this.group = new T.Group(); this.geo = new T.PlaneGeometry(1, 1, NX, NY); this.tex = null; this.w = .3; this.h = .3;
      const mk = side => new T.MeshPhysicalMaterial({ transparent: true, roughness: .16, metalness: 0, side, depthWrite: false, envMapIntensity: 1.15, clearcoat: .6, clearcoatRoughness: .06 });
      this.mats = [mk(T.BackSide), mk(T.FrontSide)];
      /* po zalisovaní motív prejde do výrobku a na fólii ostane len jeho bledá stopa */
      this.tlac = { value: 1 }; this.okno = { value: new T.Vector4(0, 0, 1, 1) };
      this.mats.forEach(m => (m.onBeforeCompile = s => { s.uniforms.uTlac = this.tlac; s.uniforms.uOkno = this.okno; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTlac;uniform vec4 uOkno;').replace('#include <map_fragment>', '#include <map_fragment>\nvec2 qo=step(uOkno.xy,vMapUv)*step(vMapUv,uOkno.zw);float ko=qo.x*qo.y*(1.-uTlac);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.95,1.),ko*.5);diffuseColor.a*=1.-ko*.76;'); }));
      this.meshes = this.mats.map((m, i) => { const o = new T.Mesh(this.geo, m); o.renderOrder = 6 + i; o.frustumCulled = false; this.group.add(o); return o; });
      const d = this.dep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, alphaTest: .45, side: T.DoubleSide }); this.meshes[1].castShadow = true; this.meshes[1].customDepthMaterial = d;
    }
    /* m = plátno s motívom, okraj je v pomere k väčšej strane */
    art(m) {
      const b = .075, ar = m.width / m.height, iw = ar >= 1 ? 1 : ar, ih = ar >= 1 ? 1 / ar : 1, W = iw + 2 * b, vo = Math.max(0, .54 * W - ih - 3 * b) / 2, t = 2 * b + vo, d = b + vo, H = ih + d + t, S = 860, c = canvas(W * S, H * S), g = c.getContext('2d'), rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x * S, y * S, w * S, h * S, r * S); };
      rr(0, 0, W, H, .035); g.save(); g.clip(); g.fillStyle = 'rgba(247,250,255,.20)'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(0, 0, c.width, .082 * S);
      g.imageSmoothingQuality = 'high'; g.globalAlpha = .97; g.drawImage(m, b * S, t * S, iw * S, ih * S); g.globalAlpha = 1;
      /* perforácia a značky ako na skutočnej fólii */
      g.globalCompositeOperation = 'destination-out'; for (const q of [.14, .5, .86]) { rr(W * q - .032, .027, .064, .028, .014); g.fill(); } g.globalCompositeOperation = 'source-over';
      g.strokeStyle = 'rgba(60,70,104,.62)'; g.lineWidth = .0032 * S; const mk = (x, y, i, j) => { g.beginPath(); g.moveTo((x + i * .012) * S, y * S); g.lineTo((x + i * .044) * S, y * S); g.moveTo(x * S, (y + j * .012) * S); g.lineTo(x * S, (y + j * .044) * S); g.stroke(); };
      mk(b, t, -1, -1); mk(b + iw, t, 1, -1); mk(b, t + ih, -1, 1); mk(b + iw, t + ih, 1, 1);
      [LOOK.lak2, LOOK.akcent, '#e7c37a', '#3d3f48', '#a9abb2'].forEach((q, i) => { g.fillStyle = q; g.beginPath(); g.arc((W / 2 - .06 + i * .03) * S, (H - b / 2) * S, .0095 * S, 0, 7); g.fill(); });
      const q = g.createLinearGradient(0, 0, c.width, c.height * .9);[[0, .0], [.22, .02], [.33, .17], [.4, .06], [.45, .12], [.52, 0], [1, 0]].forEach(([p, v]) => q.addColorStop(p, `rgba(255,255,255,${v})`)); g.fillStyle = q; g.fillRect(0, 0, c.width, c.height);
      g.restore(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .006 * S; rr(.003, .003, W - .006, H - .006, .033); g.stroke(); g.strokeStyle = 'rgba(120,130,160,.35)'; g.lineWidth = .0022 * S; rr(.001, .001, W - .002, H - .002, .035); g.stroke();
      this.tex && this.tex.dispose(); const x = (this.tex = texture(c)); this.mats.forEach(n => { n.map = x; n.needsUpdate = true; }); this.dep.map = x; this.dep.needsUpdate = true;
      this.m = { iw, ih, d, t, W, H }; this.okno.value.set(b / W, d / H, (b + iw) / W, (d + ih) / H); this.size(.5);
    }
    /* w = šírka samotného motívu v metroch; počiatok fólie je v strede motívu */
    size(w) { const { iw, d, t, W, H } = this.m, s = (this.s = w / iw); this.w = W * s; this.h = H * s; this.oy = (t - d) / 2 * s; }
    /* curl = odlepený roh vpravo dole, wrap = [polomer, k] ovinutie okolo zvislej osi, sag = prehnutie, peel = odliepanie */
    bend({ curl = 0, wrap = null, sag = 0, peel = 0 } = {}) {
      const p = this.geo.attributes.position, a = p.array, { w, h, oy } = this, n = Math.SQRT1_2, M = Math.min(w, h), rad = M * .11; let i = 0;
      for (let r = 0; r <= NY; r++) for (let c = 0; c <= NX; c++) {
        let x = (c / NX - .5) * w, y = (.5 - r / NY) * h, z = 0; const d = ((x - w / 2) * n - (y + h / 2) * n) + curl * M * .42 + peel * (w + h) * n * 1.05, R = peel ? M * .16 : rad, lim = peel ? 2.75 : 2.45;
        if (d > 0) { const t = Math.min(d / R, lim), e = Math.max(0, d - R * lim), m = R * Math.sin(t) + e * Math.cos(lim) - d; x += n * m; y -= n * m; z = R * (1 - Math.cos(t)) + e * Math.sin(lim); }
        if (sag) z += sag * M * (Math.cos(x / w * Math.PI) * .6 + Math.sin((y / h + .5) * 2.6) * .5 - .5);
        if (wrap) { const [q, k] = wrap, K = k / q, f = x * K; if (K > 1e-3) { const e = 1 / K; z = (e + z) * Math.cos(f) - e; x = e * Math.sin(f); } }
        a[i++] = x; a[i++] = y + oy; a[i++] = z;
      }
      p.needsUpdate = true; this.geo.computeVertexNormals();
    }
    fade(o) { this.group.visible = o > .004; this.mats.forEach(m => (m.opacity = o)); this.meshes[1].castShadow = o > .5; }
  }
  Object.assign(SS, { Tricko, Hrncek, Siltovka, Nasivka, Banner, Folia, MR, MH, PR, BW, BL, EMPTY });
})();
