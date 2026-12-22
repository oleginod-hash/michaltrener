/* Jadro 3D scény: načítanie modelov, materiály, svetlo, mäkké tiene a skladanie obrazu. */
(() => {
  const T = THREE, SS = (window.SS = {});
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a)), smooth = t => t * t * (3 - 2 * t);
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), out = t => 1 - Math.pow(1 - t, 3);
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const noise = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const texture = (c, srgb = true) => { const t = new T.CanvasTexture(c); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; return t; };
  const slab = matchMedia('(pointer: coarse)').matches; // telefón alebo tablet: menej vzoriek, rovnaký vzhľad

  /* ---------- modely ---------- */
  const decode = b64 => {
    const s = atob(b64), z = new Uint8Array(s.length); for (let i = 0; i < z.length; i++) z[i] = s.charCodeAt(i);
    const b = T.unzlibSync(z), n = b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24, head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let p = 4 + n;
    const zz = (i, c) => { const v = b[p + i] | b[p + c + i] << 8; return (v >>> 1) ^ -(v & 1); };
    const d1 = c => { const o = new Uint16Array(c); let a = 0; for (let i = 0; i < c; i++) { a = (a + zz(i, c)) & 65535; o[i] = a; } p += 2 * c; return o; };
    const d2 = c => { const o = new Uint16Array(c); let a = 0, d = 0; for (let i = 0; i < c; i++) { d += zz(i, c); a = (a + d) & 65535; o[i] = a; } p += 2 * c; return o; };
    const u8 = c => { const o = new Uint8Array(c); let a = 0; for (let i = 0; i < c; i++) { a = (a + b[p + i]) & 255; o[i] = a; } p += c; return o; };
    const u16 = c => { const o = new Uint16Array(c); for (let i = 0; i < c; i++) o[i] = b[p + i] | b[p + c + i] << 8; p += 2 * c; return o; };
    const pos = (s, o, m, q) => { const [x, y, z] = s, f = new Float32Array(x.length * 3); for (let i = 0; i < x.length; i++) { f[3 * i] = o[0] + x[i] / q * m[0]; f[3 * i + 1] = o[1] + y[i] / q * m[1]; f[3 * i + 2] = o[2] + z[i] / q * m[2]; } return f; };
    const nor = (u, v) => { const f = new Float32Array(u.length * 3); for (let i = 0; i < u.length; i++) { let x = (u[i] - 1024) / 1023, y = (v[i] - 1024) / 1023; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = t; } const l = Math.hypot(x, y, z); f[3 * i] = x / l; f[3 * i + 1] = y / l; f[3 * i + 2] = z / l; } return f; };
    const uv = (a, c, u) => { const f = new Float32Array(a.length * 2); for (let i = 0; i < a.length; i++) { f[2 * i] = u[0] + a[i] / 65535 * u[2]; f[2 * i + 1] = u[1] + c[i] / 65535 * u[3]; } return f; };
    const parts = {};
    for (const m of head.m) {
      const g = new T.BufferGeometry(), at = (k, a, n, norm) => g.setAttribute(k, new T.BufferAttribute(a, n, norm)); let index;
      if (m.st) {
        const ao = new Uint8Array(m.v * 4);
        m.st.forEach((s, k) => { const P = [d2(m.v), d2(m.v), d2(m.v)], u = d2(m.v), v = d2(m.v), o = u8(m.v); at(k ? 'p' + k : 'position', pos(P, s, s.slice(3), 16383), 3); at(k ? 'n' + k : 'normal', nor(u, v), 3); for (let i = 0; i < m.v; i++) ao[4 * i + k] = o[i]; });
        at('aAo3', ao, 4, true); at('uv', uv(d2(m.v), d2(m.v), m.u), 2);
        if (m.p === 'tricko') at('side', Float32Array.from(u8(m.v), v => v - 1), 1);
        const a = u16(m.t), b1 = u16(m.t), c1 = u16(m.t); index = new Uint32Array(m.t * 3); let q = 0;
        for (let i = 0; i < m.t; i++) { q += a[i]; index[3 * i] = q; index[3 * i + 1] = q + b1[i]; index[3 * i + 2] = q + c1[i]; }
      } else {
        const P = [d1(m.v), d1(m.v), d1(m.v)]; at('position', pos(P, m.o, m.s, 65535), 3); at('normal', nor(d1(m.v), d1(m.v)), 3); at('aAo', u8(m.v), 1, true);
        if (m.u) at('uv', uv(d1(m.v), d1(m.v), m.u), 2);
        const c = m.t * 3; index = new Uint32Array(c); let hi = 0; for (let i = 0; i < c; i++) { const v = b[p + i] | b[p + c + i] << 8 | b[p + 2 * c + i] << 16; index[i] = hi - v; if (!v) hi++; } p += 3 * c;
      }
      g.setIndex(new T.BufferAttribute(m.v < 65536 ? new Uint16Array(index) : index, 1)); (parts[m.p] = parts[m.p] || []).push({ m: m.m, g });
    }
    if (head.fl) { const [w, h] = head.fl.n; parts.podlaha = { ...head.fl, a: u8(w * h) }; }
    return { parts, cap: head.cap, scr: head.scr };
  };
  const packs = {};
  /* model sa načíta ako skript, takže funguje aj po otvorení súboru z disku */
  const load = name => packs[name] || (packs[name] = new Promise((ok, no) => {
    const go = () => { try { const d = window.SSD[name]; delete window.SSD[name]; ok(decode(d)); } catch (e) { no(e); } };
    if (window.SSD && window.SSD[name]) return go();
    const s = document.createElement('script'); s.src = (SS.base || '') + 'js/modely/' + name + '.js'; s.onload = go; s.onerror = () => { delete packs[name]; no(new Error('Model sa nenačítal: ' + name)); }; document.head.append(s);
  }));

  /* ---------- drobné textúry povrchov ---------- */
  let seed = 7; const rnd = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; };
  const tile = (n, f, srgb) => { const c = canvas(n, n); f(c.getContext('2d'), n); const t = texture(c, srgb); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const blur = (a, n, r) => { for (let k = 0; k < r; k++) { const b = a.slice(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = (b[y * n + x] * 2 + b[y * n + (x + 1) % n] + b[y * n + (x + n - 1) % n] + b[(y + 1) % n * n + x] + b[(y + n - 1) % n * n + x]) / 6; } return a; };
  const grey = (g, n, a, lo = 0, hi = 1) => { const mn = Math.min(...a.subarray(0, 60000)), mx = Math.max(...a.subarray(0, 60000)), d = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = 255 * lerp(lo, hi, clamp((a[i] - mn) / (mx - mn))); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); };
  const TEX = {
    /* prášková farba na plechu */
    lak: () => tile(256, (g, n) => grey(g, n, blur(Float32Array.from({ length: n * n }, rnd), n, 3))),
    /* úplet trička: stĺpčeky očiek */
    uplet: () => tile(128, (g, n) => { const a = new Float32Array(n * n), P = 16; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x % P) / P - .5, v = ((y + Math.abs(u) * P * 1.1) % (P * .75)) / (P * .75) - .5; a[y * n + x] = Math.cos(u * 6.283) * .55 + Math.cos(v * 6.283) * .3 + rnd() * .25; } grey(g, n, blur(a, n, 1)); }),
    /* kepr: šikmé rebrá na šiltovke a nášivke */
    kepr: () => tile(128, (g, n) => { const a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = Math.cos((x + y) / n * 6.283 * 8) * .6 + Math.cos((x - y * 1) / n * 6.283 * 24) * .22 + rnd() * .3; grey(g, n, blur(a, n, 1)); }),
    drevo: () => tile(1024, (g, n) => {
      g.fillStyle = '#cdae8b'; g.fillRect(0, 0, n, n);
      const line = (y, w, c) => { g.strokeStyle = c; g.lineWidth = w; for (const o of [-n, 0, n]) { g.beginPath(); const a = 5 + rnd() * 9, f = (rnd() * 6.28); for (let x = 0; x <= n; x += 16) { const yy = y + o + Math.sin(x / n * 6.283 + f) * a + Math.sin(x / n * 12.566 + f * 2) * a * .3; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); } };
      for (let i = 0; i < 46; i++) line(rnd() * n, 10 + rnd() * 34, `rgba(${rnd() > .5 ? '232,206,172' : '168,130,92'},${.05 + rnd() * .09})`);
      for (let i = 0; i < 230; i++) line(rnd() * n, .6 + rnd() * 1.8, `rgba(${rnd() > .3 ? '126,92,62' : '240,220,192'},${.05 + rnd() * .13})`);
      for (let i = 0; i < 2600; i++) { const x = rnd() * n, y = rnd() * n; g.fillStyle = `rgba(104,66,36,${.06 + rnd() * .14})`; g.fillRect(x, y, 8 + rnd() * 30, 1); }
    }, true)
  };
  const texs = {}, tx = k => texs[k] || (texs[k] = TEX[k]());

  /* ---------- materiály ---------- */
  const uSeed = { value: 0 }, uVzor = { value: slab ? 1 : 0 };
  const LOOK = { lak2: '#3c4872', akcent: '#d98a5e', latkaB: '#46527c', nitB: '#7f8bb4', lem: '#d58a60', drevo: '#ffffff', tien: '#5a4236' };
  /* názov: farba, drsnosť, kov, štruktúra, sila štruktúry, opakovania na meter */
  const MAT = {
    lak: ['#dedbd5', .46, 0, 'lak', .5, 9], lak2: ['lak2', .44, 0, 'lak', .45, 9], lak3: ['#a3a3a1', .5, 0, 'lak', .5, 9], lak4: ['#50535b', .46, 0, 'lak', .45, 9],
    tmavy: ['#33353c', .52, 0, 'lak', .35, 14], guma: ['#232427', .82, 0], kov: ['#c9cbce', .24, 1], kov2: ['#84878d', .36, 1], hlinik: ['#c6c9cd', .36, 1], silikon: ['#b4533a', .72, 0], teflon: ['#6d5e4d', .42, 0],
    drevo: ['drevo', .55, 0, 'drevo', .3], drevoY: ['drevo', .55, 0, 'drevo', .3], drevoZ: ['drevo', .55, 0, 'drevo', .3], karton: ['#b28c66', .9, 0, 'lak', .5, 5], paska: ['#c4a682', .3, 0],
    displej: ['#14181d', .12, 0], svieti: ['#0c1a18', .3, 0], led: ['#8fb4ff', .3, 0], akcent: ['akcent', .42, 0, 'lak', .3, 14], biela: ['#efeeea', .3, 0], cerv: ['#c2402f', .36, 0], zlta: ['#d8b45e', .5, 0],
    nit1: ['#d98a5e', .7, 0], nit2: ['#46527c', .7, 0], nit3: ['#d9bd86', .7, 0], nit4: ['#eae5da', .7, 0], nit5: ['#8fa08d', .7, 0],
    latkaA: ['#f1efea', .95, 0, 'kepr', .6, 62], latkaB: ['latkaB', .95, 0, 'kepr', .6, 62], latkaN: ['#f1efea', .95, 0, 'kepr', .6, 62], nitA: ['#cfc7b8', .8, 0], nitB: ['nitB', .8, 0], lem: ['lem', .78, 0]
  };
  const BOX = `vec3 bA=abs(normal);vec2 bX=bA.y>=bA.x&&bA.y>=bA.z?position.xz:(bA.x>bA.z?position.zy:position.xy);`;
  const GRAIN = { drevo: '', drevoY: 'if(bA.y<max(bA.x,bA.z))bX=bX.yx;', drevoZ: 'if(bA.y>=max(bA.x,bA.z))bX=bX.yx;' };
  const AOF = `float ambientOcclusion=clamp(vAo,0.,1.);reflectedLight.indirectDiffuse*=ambientOcclusion;reflectedLight.directDiffuse*=mix(1.,ambientOcclusion,.3);
#if defined(USE_ENVMAP)&&defined(STANDARD)
{float dNV=saturate(dot(geometryNormal,geometryViewDir));reflectedLight.indirectSpecular*=computeSpecularOcclusion(dNV,ambientOcclusion,material.roughness);}
#endif`;
  /* spoločná úprava: zapečené tieňovanie v kútoch, štruktúra povrchu bez rozbaľovania */
  const patch = (m, o = {}) => {
    m.onBeforeCompile = s => {
      s.uniforms.uSeed = uSeed; Object.assign(s.uniforms, o.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${o.ao === false ? '' : 'attribute float aAo;'}varying float vAo;${o.vpars || ''}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n${o.box ? `{${BOX}${o.grain || ''}\n#ifdef USE_MAP\nvMapUv=bX*vec2(${o.ms.join()});\n#endif\n#ifdef USE_BUMPMAP\nvBumpMapUv=bX*float(${(+o.bs).toFixed(2)});\n#endif\n}` : ''}${o.vuv || ''}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vn || ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.ao === false ? '' : 'vAo=aAo;'}${o.v || ''}`).replace('#include <project_vertex>', `#include <project_vertex>\n${o.vp || ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAo;${o.fpars || ''}`).replace('#include <aomap_fragment>', AOF);
      for (const [k, v] of Object.entries(o.f || {})) s.fragmentShader = s.fragmentShader.replace(`#include <${k}>`, v.includes('@') ? v.replace('@', `#include <${k}>`) : `#include <${k}>\n${v}`);
    };
    m.customProgramCacheKey = () => (o.key || '') + (o.box ? o.grain + o.ms + o.bs : '') + (o.ao === false);
    return m;
  };
  const mats = {};
  const colour = c => LOOK[c] || c;
  const mat = name => {
    if (mats[name]) return mats[name];
    const [c, r, k, t, b, rep] = MAT[name] || MAT.lak, m = new T.MeshStandardMaterial({ color: colour(c), roughness: r, metalness: k }), wood = t === 'drevo';
    if (wood) m.map = tx('drevo'); else if (t) { m.bumpMap = tx(t); m.bumpScale = b; }
    if (name === 'svieti') { m.emissive.set('#5fd0b4'); m.emissiveIntensity = .55; } if (name === 'led') { m.emissive.set('#86a8ff'); m.emissiveIntensity = 1.6; }
    return (mats[name] = patch(m, t ? { box: 1, grain: GRAIN[name] || '', ms: wood ? [.85, 1.7] : [1, 1], bs: rep || 1 } : {}));
  };
  const setLook = l => { Object.assign(LOOK, l); for (const n in mats) if (MAT[n]) mats[n].color.set(colour(MAT[n][0])); SS.onLook && SS.onLook(LOOK); };
  /* poskladá skupinu z častí modelu; own = vlastný materiál pre časť alebo názov materiálu */
  const build = (pack, names, own = {}) => {
    const G = {}; for (const n of names) { const g = (G[n] = new T.Group()); g.name = n; for (const { m, g: geo } of pack.parts[n] || []) { const o = new T.Mesh(geo, own[n + '.' + m] || own[m] || mat(m)); o.castShadow = o.receiveShadow = true; o.userData.m = m; g.add(o); } } return G;
  };
  /* mäkký tieň v kúte na podlahe, spočítaný vopred */
  const ground = (pack, k = .62) => {
    const f = pack.parts.podlaha, [w, h] = f.n, d = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { const x = i % w / (w - 1), y = (i / w | 0) / (h - 1), e = Math.min(1, Math.min(x, 1 - x, y, 1 - y) * 7); d.set([255, 255, 255, 255 * clamp((1 - f.a[i] / 255 - .02) * smooth(e))], i * 4); }
    const t = new T.DataTexture(d, w, h, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
    const g = new T.PlaneGeometry(f.x[1] - f.x[0], f.z[1] - f.z[0]), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); g.rotateX(-Math.PI / 2); g.translate((f.x[0] + f.x[1]) / 2, .002, (f.z[0] + f.z[1]) / 2);
    const o = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, color: LOOK.tien, transparent: true, opacity: k, depthWrite: false })); o.renderOrder = -2; return o;
  };

  /* reliéf povrchu bez delenia nulou na hranách */
  T.ShaderChunk.bumpmap_pars_fragment = T.ShaderChunk.bumpmap_pars_fragment.replace('normalize( dFdx( surf_pos.xyz ) )', '(dFdx(surf_pos.xyz)/(length(dFdx(surf_pos.xyz))+1e-7))').replace('normalize( dFdy( surf_pos.xyz ) )', '(dFdy(surf_pos.xyz)/(length(dFdy(surf_pos.xyz))+1e-7))').replace('normalize( abs( fDet ) * surf_norm - vGrad )', 'normalize((abs(fDet)+1e-4)*surf_norm-vGrad)');

  /* ---------- tieň s polotieňom ---------- */
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace('float texture2DCompare(', 'uniform float uSeed;\nfloat texture2DCompare(')
    .replace(/#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)/, `#if defined( SHADOWMAP_TYPE_PCF )
      const float NB=${slab ? '7.' : '10.'},NS=${slab ? '10.' : '16.'};
      vec3 sX=dFdx(shadowCoord.xyz),sY=dFdy(shadowCoord.xyz);float dt=sX.x*sY.y-sX.y*sY.x;vec2 gp=abs(dt)>1e-13?clamp(vec2(sY.y*sX.z-sX.y*sY.z,sX.x*sY.z-sY.x*sX.z)/dt,-1.6,1.6):vec2(0.);
      float ph=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy+uSeed*5.588238,vec2(.06711056,.00583715))));
      float px=1./shadowMapSize.x,bd=0.,bn=0.,z0=shadowCoord.z;
      for(float i=0.;i<NB;i++){float r=sqrt((i+.5)/NB)*.045,a=i*2.39996+ph;vec2 o=vec2(cos(a),sin(a))*r;float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+o));if(d<z0+min(0.,dot(o,gp))-.0006){bd+=d;bn++;}}
      if(bn>.5){float pr=clamp((z0-bd/bn)*shadowRadius,px*1.1,.05);shadow=0.;
      for(float i=0.;i<NS;i++){float r=sqrt((i+.5)/NS)*pr,a=i*2.39996+ph*1.7;vec2 o=vec2(cos(a),sin(a))*r;shadow+=step(z0+min(0.,dot(o,gp))-r*.04-.0002,unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+o)));}
      shadow/=NS;shadow=mix(1.,shadow,min(1.,bn*2.));}
    #elif defined( SHADOWMAP_TYPE_PCF_SOFT )`);

  /* ---------- prostredie: svetlé štúdio s oknom ---------- */
  const studio = () => {
    const s = new T.Scene(), add = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .6, 0); s.add(m); return m; };
    const g = new T.SphereGeometry(9, 48, 24), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color('#ffffff'), b = new T.Color('#e2e3e6'), f = new T.Color('#d3cdc7'), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 9; c.copy(b).lerp(y > 0 ? a : f, Math.pow(Math.abs(y), .7)).multiplyScalar(y > 0 ? lerp(.62, .98, y) : lerp(.62, .5, -y)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) add(1.25, 1.9, -5.2 + i * 1.0, -.9 + j * 2.1, 3.0 + i * 1.15, '#fffaf3', 7.5);
    add(.7, 6.4, 6.4, 1.4, 2.6, '#f1f5ff', 5); add(5, .7, .5, 5.6, -4.6, '#fff6ea', 4.2); add(1.4, 5, -6.6, 1.6, -2.6, '#4b4038', .5); add(1.2, 5, 5.2, 1.4, -4.4, '#4b4038', .5); add(1, 4, 2.6, 1.2, 7, '#4b4038', .45);
    return s;
  };

  /* ---------- plátno ---------- */
  class Stage {
    constructor(host, cv) {
      this.host = host; this.cv = cv; this.dead = false; this.dpr = this.full = Math.min(2, window.devicePixelRatio || 1); this.q = 1; this.safe = [0, 0, 0, 0];
      const r = this.r = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance', stencil: false });
      r.setClearColor(0, 0); r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = true;
      this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(24, 1, .3, 40); this.view = null; this.tw = null; this.n = 0; this.max = slab ? 24 : 40; this.on = false; this.busy = false;
      const k = this.key = new T.DirectionalLight('#fff9f2', 2.15); k.castShadow = true; k.shadow.mapSize.setScalar(slab ? 1536 : 2048); k.shadow.bias = -.0004; k.shadow.normalBias = .012; k.position.set(-3.4, 5.4, 4.0); this.scene.add(k, k.target); this.reach(3.4);
      const f = this.fill = new T.DirectionalLight('#f3f5ff', .62); f.position.set(2.6, 1.5, 5); this.scene.add(f);
      const sh = new T.ShadowMaterial({ color: LOOK.tien, transparent: true, opacity: .3 }); sh.depthWrite = false; sh.onBeforeCompile = s => { s.uniforms.uSeed = uSeed; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <fog_vertex>', 'vF=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );', 'float e=smoothstep(.5,.26,length(vF-.5));gl_FragColor=vec4(color,opacity*e*(1.-getShadowMask()));'); };
      const fl = this.floor = new T.Mesh(new T.PlaneGeometry(10, 10), sh); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.renderOrder = -3; this.scene.add(fl);
      const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.qs = new T.Scene(); this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qm = new T.Mesh(tri); this.qm.frustumCulled = false; this.qs.add(this.qm);
      const full = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
      this.mix = new T.ShaderMaterial({ uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, vertexShader: full, fragmentShader: 'varying vec2 vUv;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,vUv),clamp(texture2D(b,vUv),0.,24.),k);}', depthTest: false, depthWrite: false, blending: T.NoBlending });
      /* jemná filmová krivka: biele výrobky neprepália, farby ostanú verné */
      this.show = new T.ShaderMaterial({ uniforms: { a: { value: null }, e: { value: 1.0 }, s: uSeed }, vertexShader: full, fragmentShader: `varying vec2 vUv;uniform sampler2D a;uniform float e,s;
        vec3 tone(vec3 x){const float st=.72;float p=max(x.r,max(x.g,x.b));if(p>st){float d=1.-st,q=1.-d*d/(p+d-st);x*=q/p;float g=1.-1./(.16*(p-q)+1.);x=mix(x,vec3(q),g);}return x;}
        void main(){vec4 c=texture2D(a,vUv);if(c.a<.0005){gl_FragColor=vec4(0.);return;}vec3 x=tone(max(vec3(0.),c.rgb/c.a)*e);x=mix(x*12.92,1.055*pow(max(x,vec3(1e-5)),vec3(.41667))-.055,step(.0031308,x));
        float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;float al=min(1.,c.a);gl_FragColor=vec4((x+n/255.)*al,al);}`, depthTest: false, depthWrite: false, blending: T.NoBlending });
      this.chyby = 0; r.debug.onShaderError = (gl, p, v, f) => { this.chyby++; console.error('Shader', gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)); };
      this.zvlada(full); this.env();
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; });
      cv.addEventListener('webglcontextrestored', () => { this.dead = false; this.env(); this.targets(true); this.touch(); });
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); this.resize();
    }
    /* nie každý telefón vie kresliť do textúry s polovičnou presnosťou alebo s vyhladenými hranami: skúsime to na pár bodoch a použijeme prvé, čo naozaj funguje */
    zvlada(vs) {
      const { r } = this, gl = r.getContext(), u = this.mix.uniforms, px = new Uint8Array(4), m = new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'void main(){gl_FragColor=vec4(.5,.25,.75,1.);}', depthTest: false, depthWrite: false, blending: T.NoBlending }); let cele = null; this.typ = null;
      for (const t of [[T.HalfFloatType, 4], [T.HalfFloatType, 0], [T.UnsignedByteType, 4], [T.UnsignedByteType, 0]]) {
        const a = new T.WebGLRenderTarget(8, 8, { type: t[0], samples: t[1] }), b = new T.WebGLRenderTarget(8, 8, { depthBuffer: false });
        this.pass(m, a); if (!cele && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) cele = t;
        u.a.value = u.b.value = a.texture; u.k.value = 1; this.pass(this.mix, b); r.readRenderTargetPixels(b, 3, 3, 1, 1, px); a.dispose(); b.dispose();
        if (Math.abs(px[0] - 128) < 6 && Math.abs(px[1] - 64) < 6 && Math.abs(px[2] - 191) < 6) { this.typ = t; break; }
      }
      this.typ = this.typ || cele || [T.UnsignedByteType, 0]; r.setRenderTarget(null); m.dispose();
    }
    /* svetlo štúdia; kde ho grafika nevie vypočítať, zastúpi ho jednoduché svetlo zhora */
    env() { if (this.typ[0] !== T.HalfFloatType) { if (!this.hemi) this.scene.add((this.hemi = new T.HemisphereLight('#ffffff', '#e6dbcf', 2.7))); return; } const p = new T.PMREMGenerator(this.r), s = studio(); this.envRT = p.fromScene(s, .02); this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = .92; p.dispose(); }
    /* dosah tieňa okolo cieľa pohľadu: menší výrez = ostrejší tieň */
    reach(r, at) { const c = this.key.shadow.camera; if (at) { this.key.target.position.copy(at); this.key.position.copy(at).add(V(-3.4, 5.4, 4.0)); } if (this.rr === r && !at) return; this.rr = r; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: .5, far: 14 }); c.updateProjectionMatrix(); this.key.shadow.radius = 13.5 * .085 / (2 * r) * 1; }
    resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return; this.w = w; this.h = h; const f = Math.max(.7, Math.min(2, window.devicePixelRatio || 1, Math.sqrt((slab ? 3.4e6 : 5e6) / (w * h)))); this.dpr *= f / this.full; this.full = f; this.r.setPixelRatio(1); this.targets(true); this.onsize && this.onsize(); this.touch(); }
    targets(force) {
      const W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr); if (!force && this.W === W && this.H === H) return; this.W = W; this.H = H;
      this.r.setSize(W, H, false); [this.A, this.B, this.C].forEach(t => t && t.dispose());
      const mk = (s, hlb) => new T.WebGLRenderTarget(W, H, { type: this.typ[0], samples: s, depthBuffer: hlb, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); this.A = mk(this.typ[1], true); this.B = mk(0, false); this.C = mk(0, false);
    }
    touch() { this.n = 0; this.sh = true; }
    /* pohľad: at = stred záberu, w×h = koľko metrov sa má zmestiť do voľnej plochy medzi ovládaním */
    place(v) {
      const c = this.cam, [l, t, r, b] = this.safe, W = this.w, H = this.h, fw = Math.max(60, W - l - r), fh = Math.max(60, H - t - b), tan = Math.tan(c.fov * Math.PI / 360);
      const d = Math.max(v.h / 2 / tan / (fh / H), v.w / 2 / (tan * W / H) / (fw / W)), ce = Math.cos(v.el);
      c.position.set(v.at.x + d * ce * Math.sin(v.az), v.at.y + d * Math.sin(v.el), v.at.z + d * ce * Math.cos(v.az)); c.lookAt(v.at); c.aspect = W / H; c.near = Math.max(.1, d - 7); c.far = d + 12;
      const j = this.jit || [0, 0]; c.setViewOffset(W, H, -(l + fw / 2 - W / 2) + j[0], -(t + fh / 2 - H / 2) + j[1], W, H); c.updateMatrixWorld(); this.view = v; this.dist = d;
    }
    static mix(a, b, t) { return { at: a.at.clone().lerp(b.at, t), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), w: Math.exp(lerp(Math.log(a.w), Math.log(b.w), t)), h: Math.exp(lerp(Math.log(a.h), Math.log(b.h), t)) }; }
    go(v, dur = 1.2) { if (!this.view || !dur) { this.tw = null; this.place(v); this.touch(); return; } this.tw = { a: this.view, b: v, t: 0, d: dur }; this.touch(); }
    look(dt) { const w = this.tw; if (!w) return false; w.t += dt; const k = clamp(w.t / w.d); this.place(Stage.mix(w.a, w.b, ease(k))); if (k >= 1) this.tw = null; return true; }
    pass(m, to) { this.qm.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
    draw(still) {
      if (this.dead || !this.view) return; const { r } = this;
      if (still && this.n) { const i = this.n; uSeed.value = i % 64; const a = i * .7548777 % 1 - .5, b = i * .5698403 % 1 - .5; this.jit = [a / this.dpr, b / this.dpr]; } else { uSeed.value = 0; this.jit = null; this.n = 0; }
      this.place(this.view); if (this.sh) { r.shadowMap.needsUpdate = true; this.sh = false; }
      r.setRenderTarget(this.A); r.clear(); r.render(this.scene, this.cam);
      let src = this.A;
      if (still) { const u = this.mix.uniforms; u.a.value = this.B.texture; u.b.value = this.A.texture; u.k.value = 1 / (this.n + 1); this.pass(this.mix, this.C); [this.B, this.C] = [this.C, this.B]; src = this.B; this.n++; }
      this.show.uniforms.a.value = src.texture; this.pass(this.show, null);
    }
    /* bod v scéne → súradnice v pixeloch plátna */
    px(p) { const v = p.clone().project(this.cam); return [(v.x * .5 + .5) * this.w, (.5 - v.y * .5) * this.h, v.z]; }
  }
  /* rovnaké hranice ako v css/style.css: pás pod sebou, telefón naležato */
  const UZKE = matchMedia('(max-width:959px),(max-height:500px)'), LEZI = matchMedia('(max-height:500px) and (min-width:560px)');
  Object.assign(SS, { UZKE, LEZI, T, V, clamp, lerp, seg, smooth, ease, out, noise, rnd, canvas, texture, load, decode, mat, patch, build, ground, tx, Stage, LOOK, setLook, uSeed, slab, MAT });
})();
