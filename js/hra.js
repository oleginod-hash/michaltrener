/* Mini-hra na úvode: stroj, výrobok, fotka → miesto a veľkosť → výroba → hotový kus. */
(() => {
  const root = document.querySelector('#domov'); if (!root) return;
  const $ = (s, e = root) => e.querySelector(s), $$ = (s, e = root) => [...e.querySelectorAll(s)];
  const host = $('.scena'), cv = $('#platno'), pas = $('.pas'), nad = $('.nad'), subor = $('#foto'), chyt = $('#chytac'), uchyt = $('#uchyt'), ram = $('#ramik'), stav = $('#stav');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* bez 3D ostane úvodný obrázok a cesta k formuláru */
  const bez = e => { console.error(e); root.classList.add('bez3d'); root.classList.remove('caka', 'zije'); const d = window.SS && SS.hra; if (d) { d.st.dead = true; d.mode = 'vyber'; } const p = document.createElement('p'); p.className = 'nahradny'; p.innerHTML = '<span>Váš prehliadač nevie zobraziť 3D. Pošlite nám správu a náhľad vám pripravíme.</span> <a class="lnk" href="#kontakt">Napísať správu</a>'; pas.replaceChildren(p); };
  if (!window.THREE || !window.SS || !SS.Rezia) return bez(new Error('Chýba knižnica 3D'));

  const STROJE = {
    bannery: { n: 'Bannery', veta: 'Tlačíme na odolné PVC, do interiéru aj von.', viac: 'Viac o banneroch', p: ['banner'] },
    sublimacia: { n: 'Sublimácia', veta: 'Motív prenesieme teplom do látky aj na hrnček.', viac: 'Viac o sublimácii', p: ['tricko', 'hrncek'] },
    vysivanie: { n: 'Výšivka', veta: 'Nápis alebo logo vyšijeme niťou priamo do látky.', viac: 'Viac o výšivke', p: ['tricko', 'siltovka', 'nasivka'] }
  };
  const PORADIE = Object.keys(STROJE);
  /* m = názov, start = tlačidlo výroby, chcem = tlačidlo po výrobe, sprava = text do formulára, f = tri fázy výroby */
  const SLOVA = {
    'sublimacia tricko': { start: 'Potlačiť tričko', chcem: 'Chcem takéto tričko', sprava: 'tričko s potlačou', f: ['Tričko ide na lis', 'Fólia ľahne na látku', 'Lis ju pritlačí a zohreje'] },
    'sublimacia hrncek': { start: 'Potlačiť hrnček', chcem: 'Chcem takýto hrnček', sprava: 'hrnček s potlačou', f: ['Hrnček ide k lisu', 'Fólia sa ovinie okolo', 'Lis ho zohreje'] },
    'bannery banner': { start: 'Vytlačiť banner', chcem: 'Chcem takýto banner', sprava: 'banner', f: ['Banner vchádza zozadu', 'Tlačíme pás po páse', 'Hotový vychádza vpredu'] },
    'vysivanie tricko': { start: 'Vyšiť nápis', chcem: 'Chcem takéto tričko', sprava: 'tričko s výšivkou', f: ['Tričko ide do rámika', 'Fólia drží nápis', 'Ihla šije nápis'] },
    'vysivanie siltovka': { start: 'Vyšiť šiltovku', chcem: 'Chcem takúto šiltovku', sprava: 'šiltovku s výšivkou', f: ['Šiltovka ide na držiak', 'Fólia drží motív', 'Ihla šije motív'] },
    'vysivanie nasivka': { start: 'Vyšiť nášivku', chcem: 'Chcem takúto nášivku', sprava: 'nášivku', f: ['Látka ide do rámika', 'Ihla šije motív', 'Obšijeme okraj'] }
  };
  const PISMA = [['Rovné', '700 200px Text, sans-serif'], ['Písané', '400 200px Pacifico, cursive'], ['Klubové', '400 200px "Alfa Slab One", serif']];
  const FARBY = [['Modrá', '#46527c'], ['Marhuľová', '#d07c4d'], ['Čierna', '#2b2d33'], ['Červená', '#b5443a'], ['Zelená', '#4d7a5c'], ['Zlatá', '#bd8f34']];

  const S = { stroj: root.dataset.stroj || 'sublimacia', prod: { bannery: 'banner', sublimacia: 'tricko', vysivanie: 'tricko' }, krok: 'vyber', druh: 'foto', foto: null, text: 'Vaše logo', pismo: 0, farba: 0, miesto: 0, cm: 20, x: 0, y: 0, side: 1, ar: 1 };
  let D = null, ready = false, cur = null, seq = 0, hotova; const pripravene = new Promise(ok => (hotova = ok));
  const vyr = () => S.prod[S.stroj], ibaText = () => S.stroj === 'vysivanie' && vyr() === 'tricko', druh = () => (ibaText() ? 'text' : S.druh), slova = () => SLOVA[S.stroj + ' ' + vyr()], spec = () => SS.VYROBKY[ibaText() ? 'tricko_text' : vyr()];

  /* ---------- motív ---------- */
  const { canvas, clamp, noise } = SS;
  const vzor = (() => { let c; return () => {
    if (c) return c; c = canvas(1200, 1200); const g = c.getContext('2d'), w = 1200, h = 1200, q = g.createLinearGradient(0, 0, 0, h * .72); [[0, '#8ea3c6'], [.38, '#c9c3cd'], [.62, '#f3cda8'], [1, '#eeb088']].forEach(([a, b]) => q.addColorStop(a, b)); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff1d8'; g.beginPath(); g.arc(w * .63, h * .37, w * .078, 0, 7); g.fill();
    [['#a3aec7', .50, .085, 3.1, 1], ['#7f8db0', .60, .095, 4.3, 5], ['#5b6a93', .71, .085, 5.2, 9], ['#3b486f', .83, .07, 6.1, 14]].forEach(([k, y, a, f, s]) => { g.fillStyle = k; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) { const t = x / w; g.lineTo(x, h * (y - a * (Math.sin(t * f + s) * .6 + Math.sin(t * f * 2.3 + s * 2) * .3 + Math.sin(t * f * 5.1 + s * 3) * .1))); } g.lineTo(w, h); g.fill(); });
    return c; }; })();
  const napis = () => {
    const f = PISMA[S.pismo][1], t = S.text.trim() || 'Vaše logo', m = canvas(8, 8).getContext('2d'); m.font = f; const b = m.measureText(t), p = 14, w = b.actualBoundingBoxLeft + b.actualBoundingBoxRight + 2 * p, h = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent + 2 * p, k = Math.min(1, 1400 / w), c = canvas(w * k, h * k), g = c.getContext('2d');
    g.scale(k, k); g.font = f; g.fillStyle = FARBY[S.farba][1]; g.fillText(t, p + b.actualBoundingBoxLeft, p + b.actualBoundingBoxAscent); return c;
  };
  /* výrez na pomer strán plochy, napríklad banner alebo pás okolo hrnčeka */
  const vyrez = (c, r) => { const a = c.width / c.height; if (!r || Math.abs(a - r) < .01) return c; const w = a > r ? c.height * r : c.width, h = a > r ? c.height : c.width / r, o = canvas(w, h); o.getContext('2d').drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, w, h); return o; };
  const pomer = m => (!m || druh() === 'text' ? 0 : m.cover ? SS.BW / SS.BL : m.fill ? 1 : m.pas ? (spec().zone[2] - spec().zone[0]) / (spec().zone[3] - spec().zone[1]) : 0);
  const motiv = async () => {
    const id = ++seq; if (druh() === 'text') { await pismo(); if (id !== seq) return; } const m = S.miesto === null ? null : spec().places[S.miesto], base = druh() === 'text' ? napis() : S.foto || vzor(), c = vyrez(base, m ? pomer(m) : S.rez || 0); if (m) S.rez = pomer(m); S.ar = c.width / c.height; S.platno = c;
    $('.mini').src = nahlad(base);
  };
  const nahlad = c => { const k = 96 / Math.max(c.width, c.height), o = canvas(c.width * k, c.height * k); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/png'); };
  const pismo = () => { const f = PISMA[S.pismo][1]; return document.fonts ? Promise.race([document.fonts.load(f, S.text + 'ľščťžýáíé'), new Promise(r => setTimeout(r, 2500))]).catch(() => 0) : 0; };
  const sew = () => { if (S.stroj !== 'vysivanie') return null; const t = druh() === 'text'; if (cur && cur.key === kluc()) return cur; cur && cur.free(); cur = SS.stehy.plan(S.platno, t ? { text: 1, rgb: hex(FARBY[S.farba][1]), cm: S.cm } : { cells: Math.round(clamp(S.cm * 25, 74, 184)) }); if (cur) { cur.key = kluc(); cur.free0 = cur.free; } return cur; };
  const kluc = () => [vyr(), druh(), druh() === 'text' ? S.text + S.pismo + S.farba : S.fid || 0, S.rez || 0, Math.round(S.cm * 2)].join('|');
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  /* ---------- miesto a veľkosť ---------- */
  const rozmer = () => { const k = D.obj().k; return { w: S.cm * k, h: S.cm * k / S.ar }; };
  const hranice = () => { const s = spec(), k = D.obj().k, z = s.zone, W = z[2] - z[0], H = z[3] - z[1], cover = S.rez > 0; let hi = Math.min(s.cm[1], cover ? 999 : Math.min(W / k, H / k * S.ar)); if (s.maxH) hi = Math.min(hi, s.maxH * S.ar); if (s.round && !cover) hi = Math.min(hi, 2 * s.round / k * .98); const q = krok(); return [Math.min(s.cm[0], Math.round(hi * .6)), Math.floor(hi / q + 1e-6) * q]; };
  const krok = () => (spec().cm[1] < 20 ? .1 : .5);
  const drz = () => { const s = spec(), z = s.zone, { w, h } = rozmer(); if (s.round) { const m = Math.max(0, s.round - Math.min(w, h) / 2), r = Math.hypot(S.x, S.y); if (r > m) { S.x *= m / (r || 1); S.y *= m / (r || 1); } return; } const ax = (v, a, b, q) => { let lo = a + q / 2, hi = b - q / 2; if (lo > hi) [lo, hi] = [hi, lo]; return clamp(v, lo, hi); }; S.x = ax(S.x, z[0], z[2], w); S.y = ax(S.y, z[1], z[3], h); };
  const cislo = v => (v < 10 ? Math.round(v * 2) / 2 : Math.round(v)).toString().replace('.', ',');
  const popis = () => { const a = S.cm, b = S.cm / S.ar; return `${cislo(a)} × ${cislo(b)} cm`; };
  const poloz = () => {
    drz(); const { w, h } = rozmer(); D.place({ x: S.x, y: S.y, w, h }, S.side); const v = $('#velkost'), [lo, hi] = hranice(); v.min = lo; v.max = hi; v.step = krok(); v.value = S.cm; v.style.setProperty('--p', clamp((S.cm - lo) / (hi - lo || 1))); v.setAttribute('aria-valuetext', popis()); $('#cm').textContent = popis(); $$('.miesta button').forEach((b, i) => b.setAttribute('aria-pressed', i === S.miesto));
  };
  const obnov = () => { const w = sew(); D.motif(S.platno, w); D.dress(); };
  let odklad = 0; const prerataj = () => { if (S.stroj !== 'vysivanie') return; clearTimeout(odklad); odklad = setTimeout(() => { if (S.krok === 'miesto') obnov(); }, 260); };
  const naMiesto = async i => {
    const s = spec(), m = s.places[i], pred = S.rez || 0; S.miesto = i; S.side = m.side || 1; S.x = m.x; S.y = m.y; const zmena = pomer(m) !== pred; if (zmena || !S.platno) await motiv(); const [lo, hi] = hranice(); S.cm = clamp(m.cm, lo, hi); poloz(); if (zmena || S.stroj === 'vysivanie') obnov();
  };

  /* ---------- kroky ---------- */
  const vidno = () => {
    const pred = ready && SS.UZKE.matches && !calm.matches ? [...pas.children].map(d => d.offsetHeight) : null, t = druh() === 'text'; pas.dataset.krok = S.krok; root.dataset.krok = S.krok; const on = { vyber: 'vyber', miesto: t ? 'text' : 'foto', vyroba: 'vyroba', hotovo: 'hotovo' }[S.krok];
    $$('.d1 .k').forEach(k => (k.hidden = k.dataset.k !== on)); $$('.d2 .k').forEach(k => (k.hidden = k.dataset.k !== S.krok)); $$('.d3 .k').forEach(k => (k.hidden = k.dataset.k !== (S.krok === 'vyber' ? (ibaText() ? 'napis' : 'nahrat') : S.krok)));
    $('.spat').hidden = S.krok !== 'miesto'; $('.preskoc').hidden = S.krok !== 'vyroba'; const w = slova(); $('.start').textContent = w.start; $('.chcem').textContent = w.chcem; $$('.faza').forEach((f, i) => (f.textContent = w.f[i])); $('.ina').textContent = t ? 'Iný text' : 'Iná fotka';
    if (pred) [...pas.children].forEach((d, i) => { const h = d.offsetHeight; if (h !== pred[i] && d.animate) d.animate([{ height: pred[i] + 'px', minHeight: 0 }, { height: h + 'px', minHeight: 0 }], { duration: 420, easing: 'cubic-bezier(.3,.7,.2,1)' }); });
    plocha();
  };
  const fokus = s => { if (pas.contains(document.activeElement) || document.activeElement === document.body || document.activeElement === subor) { const e = $(s); e && e.focus({ preventScroll: true }); } };
  const hlas = t => { stav.textContent = t; };
  const chyba = t => { const c = $('.chyba'); c.textContent = t; c.hidden = !t; if (t) { clearTimeout(chyba.t); chyba.t = setTimeout(() => (c.hidden = true), 7000); } };

  const vyrobky = () => { const b = $('.vyrobky'), l = STROJE[S.stroj].p; b.replaceChildren(...l.map(id => { const e = document.createElement('button'); e.type = 'button'; e.textContent = SS.VYROBKY[id].n; e.dataset.id = id; e.setAttribute('aria-pressed', id === vyr()); e.onclick = () => vyrobok(id); return e; })); };
  const miesta = () => { $('.miesta').replaceChildren(...spec().places.map((m, i) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = m.n; e.onclick = () => naMiesto(i); return e; })); };
  const nadpis = () => { const s = STROJE[S.stroj]; $('.nazov').textContent = s.n; $('.m-stroj').textContent = s.n; $('.veta-stroja').textContent = s.veta; const a = $('.viac'); a.textContent = s.viac; a.href = '#' + S.stroj; root.dataset.stroj = S.stroj; };
  const folia = async () => { S.miesto = 0; S.rez = 0; const k = S.miesto; S.miesto = null; await motiv(); S.miesto = k; D.motif(S.platno, null); };
  const vyrobok = async id => { if (S.krok !== 'vyber') return; S.prod[S.stroj] = id; vyrobky(); vidno(); if (ready) { D.product(id); await folia(); } };
  let chod = Promise.resolve();
  const stroj = async (n, p) => {
    if (S.krok !== 'vyber') return; if (n === S.stroj) { if (p && p !== vyr()) vyrobok(p); return; } if (p) S.prod[n] = p; S.stroj = n; nadpis(); vyrobky(); vidno(); hlas(STROJE[n].n); document.dispatchEvent(new CustomEvent('stroj', { detail: n })); if (!ready) return;
    const ja = (stroj.n = (stroj.n || 0) + 1); D.prod = vyr(); await folia(); if (ja !== stroj.n) return; chod = chod.catch(() => 0).then(() => (S.stroj === n ? D.machine(n) : 0)); return chod;
  };
  const posun = d => stroj(PORADIE[(PORADIE.indexOf(S.stroj) + d + 3) % 3]);

  const umiestni = async (typ) => {
    if (S.krok === 'vyroba') return; if (typ) S.druh = typ; root.classList.add('caka'); if (!ready) { hlas('Pripravujeme stroj.'); await pripravene; } await new Promise(r => setTimeout(r, 30)); await chod;
    try { const s = spec(), m = s.places[0], bol = S.krok; S.miesto = 0; S.side = m.side || 1; S.x = m.x; S.y = m.y; S.rez = -1; await motiv(); D.prod = vyr(); const [lo, hi] = hranice(); S.cm = clamp(m.cm, lo, hi); S.krok = 'miesto'; miesta(); vidno(); D.obj().kept = false; D.motif(S.platno, sew()); if (bol !== 'miesto') { const { w, h } = rozmer(); drz(); D.obj().set({ x: S.x, y: S.y, w, h }, S.side); D.step('miesto'); } poloz(); D.dress(); hlas(`${slova().f ? SS.VYROBKY[vyr()].n : ''}: vyberte miesto a veľkosť.`); fokus('.start'); }
    finally { root.classList.remove('caka'); }
  };
  const spat = () => { S.krok = 'vyber'; vidno(); D.step('vyber'); folia(); fokus('.d3 .k:not([hidden]) .hl'); };
  const vyrob = async () => {
    if (S.krok !== 'miesto') return; clearTimeout(odklad); obnov(); S.krok = 'vyroba'; vidno(); hlas('Vyrábame.'); fokus('.preskoc'); vjazd(); const m = STROJE[S.stroj]; void m; await D.run(); S.krok = 'hotovo'; D.obj().kept = vyr() !== 'banner'; vidno(); hlas('Hotovo. ' + SS.VYROBKY[vyr()].n + ' je na svete.'); fokus('.chcem');
  };
  /* počas výroby má byť scéna v zábere */
  const vjazd = () => { const r = root.getBoundingClientRect(); if (r.top < -80 || r.top > 80) window.scrollTo({ top: window.scrollY + r.top, behavior: calm.matches ? 'auto' : 'smooth' }); };
  const nahraj = async f => {
    if (!f) return; if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(f.name)) return chyba('Toto nie je obrázok. Skúste JPG alebo PNG.');
    root.classList.add('caka');
    try {
      const u = URL.createObjectURL(f), im = new Image(); im.src = u; await (im.decode ? im.decode() : new Promise((a, b) => { im.onload = a; im.onerror = b; })); const w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) throw 0; const k = Math.min(1, 1500 / Math.max(w, h)), c = canvas(w * k, h * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); S.foto = c; S.fid = (S.fid || 0) + 1; chyba('');
      if (ibaText()) { S.stroj === 'vysivanie' && (S.prod.vysivanie = 'siltovka'); vyrobky(); }
      await umiestni('foto');
    } catch (e) { chyba('Obrázok sa nepodarilo otvoriť. Skúste JPG alebo PNG.'); } finally { root.classList.remove('caka'); subor.value = ''; }
  };

  /* ---------- objednávka ---------- */
  const objednaj = () => {
    const m = S.miesto === null ? 'podľa náhľadu' : (spec().places[S.miesto].d || spec().places[S.miesto].n.toLowerCase()), t = document.querySelector('#sprava'), v = [`Dobrý deň, mám záujem o ${slova().sprava}.`, `Miesto: ${m}, veľkosť motívu ${popis()}.`]; if (druh() === 'text') v.push(`Text: ${S.text.trim() || 'Vaše logo'} (písmo ${PISMA[S.pismo][0].toLowerCase()}, farba ${FARBY[S.farba][0].toLowerCase()}).`); v.push('Množstvo: ');
    if (t && (!t.value.trim() || t.value === t.dataset.auto)) t.value = t.dataset.auto = v.join('\n'); const n = document.querySelector('#nahlad'); if (n && D) { D.st.draw(true); const o = canvas(560, 420), g = o.getContext('2d'), [l, tp, r, b] = D.st.safe, w = D.st.w - l - r, h = D.st.h - tp - b, q = D.st.W / D.st.w, k = Math.max(560 / w, 420 / h) , W = 560 / k, H = 420 / k; g.drawImage(cv, (l + (w - W) / 2) * q, (tp + (h - H) / 2) * q, W * q, H * q, 0, 0, 560, 420); n.querySelector('img').src = o.toDataURL('image/webp', .9); n.hidden = false; }
  };

  /* ---------- priame posúvanie motívu na výrobku ---------- */
  const NS = 'http://www.w3.org/2000/svg'; const cesta = $('path.obrys', ram), zona = $('path.zona', ram); let tah = null; void NS;
  const lom = (P, close) => { let d = '', open = false; P.forEach(p => { if (p[2] > .04) { d += (open ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); open = true; } else open = false; }); return d + (close && P.every(p => p[2] > .04) ? 'Z' : ''); };
  const obrys = () => {
    if (!D || !D.obj()) return; const ukaz = S.krok === 'miesto' && D.mode === 'miesto' && !D.st.tw && !D.jobs.size && !D.fly; ram.classList.toggle('on', ukaz); chyt.hidden = uchyt.hidden = !ukaz; if (!ukaz) return;
    const b = D.box(druh() === 'text' ? 7 : 0), P = b.line; cesta.setAttribute('d', lom(P, true)); const v = P.filter(p => p[2] > .04), X = v.map(p => p[0]), Y = v.map(p => p[1]); if (!v.length) return; const W = D.st.w, x0 = clamp(Math.min(...X), 4, W - 4), x1 = clamp(Math.max(...X), 4, W - 4), y0 = Math.min(...Y), y1 = Math.max(...Y), mw = Math.max(0, 52 - (x1 - x0)) / 2, mh = Math.max(0, 52 - (y1 - y0)) / 2;
    chyt.style.cssText = `left:${x0 - mw}px;top:${y0 - mh}px;width:${x1 - x0 + 2 * mw}px;height:${y1 - y0 + 2 * mh}px`; const e = b.br[2] > .04 ? b.br : [x1, y1]; uchyt.style.transform = `translate(${clamp(e[0], 22, W - 22)}px,${e[1]}px)`;
    if (tah && tah.typ === 'posun') { const z = spec().zone, o = D.obj(), L = []; if (spec().round) for (let i = 0; i <= 40; i++) L.push([Math.cos(i / 40 * 6.283) * spec().round, Math.sin(i / 40 * 6.283) * spec().round]); else for (const [a, c] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const Q = [[z[0], z[3]], [z[2], z[3]], [z[2], z[1]], [z[0], z[1]]]; for (let i = 0; i < 10; i++) L.push([Q[a][0] + (Q[c][0] - Q[a][0]) * i / 10, Q[a][1] + (Q[c][1] - Q[a][1]) * i / 10]); } zona.setAttribute('d', lom(L.map(([x, y]) => { const s = o.at(x, y), p = D.st.px(s.p); return [p[0], p[1], s.n.dot(D.st.cam.position.clone().sub(s.p).normalize())]; }), true)); } else zona.setAttribute('d', '');
  };
  /* o koľko sa posunie plocha výrobku pri posune prsta o pixel */
  const matica = () => { const o = D.obj(), e = .004, p = (x, y) => D.st.px(o.at(x, y).p), a = p(S.x - e, S.y), b = p(S.x + e, S.y), c = p(S.x, S.y - e), d = p(S.x, S.y + e), A = (b[0] - a[0]) / 2 / e, B = (d[0] - c[0]) / 2 / e, C = (b[1] - a[1]) / 2 / e, E = (d[1] - c[1]) / 2 / e, q = A * E - B * C || 1; return (dx, dy) => [(E * dx - B * dy) / q, (-C * dx + A * dy) / q]; };
  const vlastne = () => { S.miesto = null; };
  const prsty = new Map();
  const zmena = cm => { const [lo, hi] = hranice(); S.cm = clamp(Math.round(cm / krok()) * krok(), lo, hi); poloz(); prerataj(); };
  chyt.addEventListener('pointerdown', e => { if (S.krok !== 'miesto') return; chyt.setPointerCapture(e.pointerId); prsty.set(e.pointerId, [e.clientX, e.clientY]); if (prsty.size === 2) { const [a, b] = [...prsty.values()]; tah = { typ: 'stlac', d: Math.hypot(a[0] - b[0], a[1] - b[1]), cm: S.cm }; } else tah = { typ: 'posun', x: e.clientX, y: e.clientY, sx: S.x, sy: S.y, m: matica() }; chyt.classList.add('drzi'); });
  chyt.addEventListener('pointermove', e => {
    if (!tah || !prsty.has(e.pointerId)) return; prsty.set(e.pointerId, [e.clientX, e.clientY]); if (tah.typ === 'stlac') { if (prsty.size < 2) return; const [a, b] = [...prsty.values()]; zmena(tah.cm * Math.hypot(a[0] - b[0], a[1] - b[1]) / (tah.d || 1)); return; }
    const [dx, dy] = tah.m(e.clientX - tah.x, e.clientY - tah.y); if (Math.hypot(e.clientX - tah.x, e.clientY - tah.y) < 3 && !tah.on) return; tah.on = true; S.x = tah.sx + dx; S.y = tah.sy + dy; const mag = .006 * (vyr() === 'banner' ? 4 : vyr() === 'tricko' ? 1.2 : .5); if (Math.abs(S.x) < mag) S.x = 0; vlastne(); poloz();
  });
  const pusti = e => { prsty.delete(e.pointerId); if (!prsty.size || (tah && tah.typ === 'stlac')) { tah = null; chyt.classList.remove('drzi'); D && D.st.touch(); D && D.wake(); } };
  chyt.addEventListener('pointerup', pusti); chyt.addEventListener('pointercancel', pusti);
  uchyt.addEventListener('pointerdown', e => { e.stopPropagation(); uchyt.setPointerCapture(e.pointerId); const c = D.box().c, r = cv.getBoundingClientRect(); tah = { typ: 'roh', cx: c[0] + r.left, cy: c[1] + r.top, cm: S.cm, d: Math.hypot(e.clientX - c[0] - r.left, e.clientY - c[1] - r.top) }; });
  uchyt.addEventListener('pointermove', e => { if (!tah || tah.typ !== 'roh') return; zmena(tah.cm * Math.hypot(e.clientX - tah.cx, e.clientY - tah.cy) / (tah.d || 1)); });
  for (const t of ['pointerup', 'pointercancel']) uchyt.addEventListener(t, () => { tah = null; D && D.st.touch(); });
  chyt.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], u = D.obj().k * (vyr() === 'banner' ? 5 : vyr() === 'tricko' ? 1 : .5); if (k) { e.preventDefault(); S.x += k[0] * u; S.y += k[1] * u; vlastne(); poloz(); } else if (e.key === '+' || e.key === '=') zmena(S.cm * 1.08 + .5); else if (e.key === '-') zmena(S.cm / 1.08 - .5); });
  uchyt.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); zmena(S.cm + .5); } if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); zmena(S.cm - .5); } });
  $('#velkost').addEventListener('input', e => { S.cm = +e.target.value; const m = S.miesto; poloz(); if (m !== null && S.miesto === null) S.miesto = m; prerataj(); });

  /* ---------- výber na scéne: ťuknutie na výrobok, potiahnutie do strany ---------- */
  let dole = null; const KDE = { banner: 'bannery', hrncek: 'sublimacia', siltovka: 'vysivanie', nasivka: 'vysivanie', tricko: null };
  cv.addEventListener('pointerdown', e => { dole = S.krok === 'vyber' ? [e.clientX, e.clientY, performance.now()] : null; });
  cv.addEventListener('pointerup', e => { if (!dole || !D) return; const dx = e.clientX - dole[0], dy = e.clientY - dole[1]; if (Math.abs(dx) > 46 && Math.abs(dx) > 1.6 * Math.abs(dy)) posun(dx < 0 ? 1 : -1); else if (Math.hypot(dx, dy) < 9) { const id = D.pick(e.clientX, e.clientY); if (id) { const s = STROJE[S.stroj].p.includes(id) ? S.stroj : KDE[id] || 'sublimacia'; stroj(s, id); } } dole = null; });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && D && S.krok === 'vyber') cv.style.cursor = D.pick(e.clientX, e.clientY) ? 'pointer' : ''; else cv.style.cursor = ''; });
  for (const t of ['dragover', 'drop']) root.addEventListener(t, e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); if (t === 'drop' && S.krok !== 'vyroba') nahraj(e.dataTransfer.files[0]); } });

  /* ---------- ovládanie v páse ---------- */
  $$('.sip').forEach(b => b.addEventListener('click', () => posun(+b.dataset.smer)));
  subor.addEventListener('change', () => nahraj(subor.files[0]));
  root.addEventListener('click', e => { const a = e.target.closest('[data-akcia]'); if (!a) return; const k = a.dataset.akcia; if (k === 'vzor') { S.foto = null; S.fid = 0; umiestni('foto'); } if (k === 'text') { umiestni('text').then(() => { if (matchMedia('(pointer:fine)').matches) { const n = $('#napis'); n.focus({ preventScroll: true }); n.select(); } }); } if (k === 'vyrobit') vyrob(); if (k === 'spat') spat(); if (k === 'preskoc') D.skip(); if (k === 'upravit') { S.krok = 'miesto'; D.obj().kept = false; vidno(); obnov(); D.step('miesto'); poloz(); D.dress(); fokus('.start'); } if (k === 'znova') spat(); if (k === 'ina') { if (druh() === 'text') { S.krok = 'miesto'; D.obj().kept = false; vidno(); obnov(); D.step('miesto'); poloz(); D.dress(); $('#napis').focus({ preventScroll: true }); } else subor.click(); } if (k === 'objednat') objednaj(); });
  const sady = (box, list, set, draw) => { box.append(...list.map((x, i) => { const b = document.createElement('button'); b.type = 'button'; draw(b, x); b.setAttribute('aria-pressed', i === 0); b.onclick = async () => { set(i); [...box.querySelectorAll('button')].forEach((q, j) => q.setAttribute('aria-pressed', i === j)); await zmenText(); }; return b; })); };
  const zmenText = async () => { if (S.krok !== 'miesto') return; const c = S.cm; await motiv(); const [lo, hi] = hranice(); S.cm = clamp(c, lo, hi); poloz(); obnov(); };
  sady($('.pisma'), PISMA, i => (S.pismo = i), (b, x) => { b.textContent = 'Aa'; b.style.font = x[1].replace('200px', '19px'); b.setAttribute('aria-label', 'Písmo: ' + x[0]); });
  sady($('.nite'), FARBY, i => (S.farba = i), (b, x) => { b.style.setProperty('--f', x[1]); b.setAttribute('aria-label', 'Farba: ' + x[0]); });
  let pis = 0; $('#napis').addEventListener('input', e => { S.text = e.target.value; clearTimeout(pis); pis = setTimeout(zmenText, 180); });
  $('#napis').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });

  /* ---------- voľná plocha medzi nadpisom a pásom ---------- */
  const plocha = instant => {
    if (!D) return; const h = host.getBoundingClientRect(), p = pas.getBoundingClientRect(), n = $('.nadpis').getBoundingClientRect(), z = $('.hlava').getBoundingClientRect(), zn = $('.znacka').getBoundingClientRect(), tel = SS.UZKE.matches, lezi = SS.LEZI.matches, prac = S.krok !== 'vyber', top = (tel ? (prac || lezi ? zn.bottom + 4 : n.bottom + 4) : z.bottom) - h.top, bot = lezi ? 12 : h.bottom - p.top + (tel ? 10 : 14) + (S.krok === 'miesto' && tel ? 30 : 0);
    if (!prac) { const f = $('.nazov').getBoundingClientRect(), g = $('.pod').getBoundingClientRect(); D.text = [tel ? 12 : f.left - h.left, 0, 0, (lezi ? zn.bottom : tel ? f.bottom : g.bottom) - h.top]; }
    D.area([tel ? 6 : 24, Math.max(0, top), lezi ? h.right - p.left + 8 : tel ? 6 : 24, Math.max(0, bot)], instant);
  };
  const sadni = () => { const i = $('.nahrada'), a = i.naturalWidth / i.naturalHeight; if (!a || S.krok !== 'vyber' || S.stroj !== root.dataset.stroj) return; const c = getComputedStyle(i).objectPosition.split(' ').map(parseFloat), W = i.offsetWidth, H = i.offsetHeight, w = Math.min(W, H * a), h = w / a, [x, y, q] = D.zaber(), s = q / w; i.style.transform = `translate(${x - i.offsetLeft - W / 2 - s * (W - w) * (c[0] / 100 - .5)}px,${y - i.offsetTop - H / 2 - s * (H - h) * (c[1] / 100 - .5)}px) scale(${s})`; };
  new ResizeObserver(() => plocha(!ready)).observe(pas); addEventListener('resize', () => plocha(true));

  /* ---------- štart ---------- */
  /* farby výrobkov a strojov k farebnej nálade stránky (data-farby na <html>) */
  const VZHLAD = {
    a: { lak2: '#2f3f80', akcent: '#e07a42', latkaB: '#36478a', nitB: '#7384c4', lem: '#e07a42', tien: '#5a4236' },
    b: { lak2: '#3d56a0', akcent: '#ee945f', latkaB: '#4a66b4', nitB: '#92a8dc', lem: '#4a66b4', tien: '#3f4d6e' },
    c: { lak2: '#2f3a6b', akcent: '#cb7142', latkaB: '#2f3a6b', nitB: '#8089b5', lem: '#c46a3c', drevo: '#f4e4cf', tien: '#54402a' },
    d: { lak2: '#223468', akcent: '#f07f35', latkaB: '#223468', nitB: '#6478b4', lem: '#f07f35', tien: '#5a4236' },
    e: { lak2: '#1f6067', akcent: '#ec7650', latkaB: '#1f6067', nitB: '#6fa9ad', lem: '#ec7650', tien: '#35504e' },
    f: { lak2: '#5a3266', akcent: '#eda02e', latkaB: '#5a3266', nitB: '#a07cac', lem: '#eda02e', tien: '#573e4a' }
  };
  const start = async () => {
    SS.setLook(VZHLAD[document.documentElement.dataset.farby] || {});
    nadpis(); vyrobky(); vidno(); if (!cv.getContext) throw 0; D = SS.hra = new SS.Rezia(host, cv); D.calm = calm.matches; calm.addEventListener('change', () => (D.calm = calm.matches)); plocha(true); D.onframe = obrys; D.onstat = (s, t) => { const m = D.marks || [.33, .66]; [[0, m[0]], [m[0], m[1]], [m[1], 1]].forEach(([a, b], i) => { const d = pas.children[i], k = clamp((t - a) / (b - a)); d.style.setProperty('--p', k.toFixed(3)); d.classList.toggle('ide', k > 0 && k < 1); d.classList.toggle('bolo', k >= 1); }); };
    D.prod = vyr(); await D.init(); await Promise.all([motiv(), document.fonts ? document.fonts.load('600 40px Text') : 0]); for (let n = 0; n !== S.stroj; ) { n = S.stroj; D.prod = vyr(); await D.machine(n); } D.prod = vyr(); await folia(); D.settle(); D.st.draw(false); if (D.st.chyby) throw new Error('Grafika nevie zobraziť scénu'); ready = true; plocha(true); sadni(); requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('zije'); hotova(); }));
    /* keď prehliadač uvoľní grafickú pamäť, ostane obrázok a scéna sa potom vráti */
    cv.addEventListener('webglcontextlost', () => root.classList.remove('zije')); cv.addEventListener('webglcontextrestored', () => { root.classList.add('zije'); D.wake(); });
    const dalej = () => { if (navigator.connection && navigator.connection.saveData) return; PORADIE.filter(n => n !== S.stroj).reduce((q, n) => q.then(() => SS.load(SS.PACK[n])), Promise.resolve()).catch(() => 0); }; window.requestIdleCallback ? requestIdleCallback(dalej, { timeout: 4000 }) : setTimeout(dalej, 2500);
  };
  SS.stav = S; SS.kroky = { stroj, vyrobok, umiestni, vyrob, spat, naMiesto, nahraj };
  start().catch(bez);
})();
