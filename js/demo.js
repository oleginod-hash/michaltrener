/* Ovládanie 3D ukážky: výber stroja, vloženie fotky, priebeh tlače. */
(() => {
  const root = document.querySelector('.demo');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const host = $('.stage'), cv = $('canvas'), file = $('#foto'), again = $('#znova'), clear = $('#vzor'), status = $('#stav'), bar = $('#priebeh'), nite = $('#nite');
  const tabs = [...root.querySelectorAll('[data-stroj]')];
  const kinds = root.dataset.stroje.split(' ');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'studio-stars-foto';
  let stage, art, version = 0, custom = false;
  const made = {};

  const fail = () => { root.classList.add('bez3d'); status.textContent = '3D ukážka v tomto prehliadači nefunguje. Fotku nám môžete poslať cez formulár nižšie.'; };

  /* fotku zmenší a prekreslí priamo v prehliadači */
  const toCanvas = (img, max = 1400) => {
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = SS.canvas(Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k)));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  };
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  const setArt = (c, own) => { art = c; custom = own; version++; clear.hidden = !own; };

  const tick = m => {
    const s = m.status;
    if (status.textContent !== s) status.textContent = s;
    bar.style.width = m.percent + '%';
    root.classList.toggle('hotovo', !m.playing);
    if (nite && m.palette) [...nite.children].forEach((n, i) => n.classList.toggle('teraz', m.playing && i === m.bi));
  };

  const run = kind => {
    let m = made[kind];
    if (!m) { m = made[kind] = new SS[kind](); stage.add(m); }
    if (m.version !== version) { m.setImage(art); m.version = version; }
    if (nite) {
      nite.replaceChildren(...(m.palette || []).map(c => { const i = document.createElement('i'); i.style.background = c; return i; }));
      nite.hidden = !m.palette;
    }
    tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.stroj === kind));
    root.dataset.teraz = kind;
    stage.show(m);
    if (calm) m.finish(); else m.play();
    tick(m);
    stage.dirty = true;
  };

  const take = async f => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      const c = toCanvas(await load(url));
      setArt(c, true);
      try {
        const small = SS.canvas(Math.round(c.width * .6), Math.round(c.height * .6));
        small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
        sessionStorage.setItem(KEY, small.toDataURL(/png|webp|svg|gif/.test(f.type) ? 'image/png' : 'image/jpeg', .88));
      } catch { /* úložisko je plné alebo vypnuté, ukážka funguje aj bez neho */ }
      if (stage) run(root.dataset.teraz);
      const r = host.getBoundingClientRect(), seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (seen < r.height * .75) host.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
    } catch {
      status.textContent = 'Tento súbor sa nepodarilo otvoriť. Skúste obrázok JPG alebo PNG.';
    } finally { URL.revokeObjectURL(url); file.value = ''; }
  };

  const boot = async () => {
    await Promise.all(['800 40px "Archivo Wide"', '600 40px Archivo'].map(f => document.fonts.load(f, 'AŠ')).map(p => p.catch(() => {})));
    let saved = null;
    try { saved = sessionStorage.getItem(KEY); } catch { /* bez úložiska */ }
    if (!art) {
      try { if (saved) setArt(toCanvas(await load(saved)), true); } catch { /* poškodený záznam */ }
      if (!art) setArt(SS.sampleArt(), false);
    }
    try { stage = new SS.Stage(host, cv); } catch { return fail(); }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(); });
    run(kinds[0]);
    root.classList.add('bezi');
    stage.start(tick);
    window.SS.demo = { stage, made, run };
  };

  tabs.forEach(b => b.addEventListener('click', () => stage && run(b.dataset.stroj)));
  again.addEventListener('click', () => stage && run(root.dataset.teraz));
  clear.addEventListener('click', () => { try { sessionStorage.removeItem(KEY); } catch { /* nič */ } setArt(SS.sampleArt(), false); if (stage) run(root.dataset.teraz); });
  file.addEventListener('change', () => take(file.files[0]));
  ['dragenter', 'dragover'].forEach(n => root.addEventListener(n, e => { e.preventDefault(); root.classList.add('pusti'); }));
  ['dragleave', 'drop'].forEach(n => root.addEventListener(n, e => { e.preventDefault(); if (n === 'drop' || !root.contains(e.relatedTarget)) root.classList.remove('pusti'); }));
  root.addEventListener('drop', e => take([...e.dataTransfer.files].find(f => f.type.startsWith('image/'))));

  boot();
})();
