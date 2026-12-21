/* Úvod: výber stroja, vloženie fotky, výroba. Pod ním sekcie, ktoré sa postupne rozbaľujú. */
(() => {
  const root = document.querySelector('.uvod'), $ = (s, o = document) => o.querySelector(s), $$ = (s, o = document) => [...o.querySelectorAll(s)];
  const KEYS = ['bannery', 'sublimacia', 'vysivanie'];
  const INFO = {
    bannery: { trieda: 'Printer', vyrobky: ['Banner', 'Tapeta', 'Nálepka'] },
    sublimacia: { trieda: 'Press', vyrobky: ['Tričko', 'Taška', 'Zápisník'] },
    vysivanie: { trieda: 'Embroidery', vyrobky: ['Šiltovka', 'Mikina', 'Nášivka'] },
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const host = $('.scena'), cv = $('canvas', host), file = $('#foto'), label = $('label[for=foto]'), again = $('#spustit'), status = $('#stav'), bar = $('#priebeh'), set = $('.vyrobky div'), slides = $('.napisy'), still = $('img', host);
  const sections = Object.fromEntries(KEYS.map(k => [k, document.getElementById(k)]));
  let stage, art = null, version = 0, now = 'sublimacia', timers = [], hold = 0;
  const made = {}, choice = { bannery: 0, sublimacia: 0, vysivanie: 0 };

  const mark = k => { try { history.replaceState(null, '', '#' + k); } catch { /* adresa sa v niektorých náhľadoch meniť nedá */ } };

  /* ---------- sekcie ---------- */
  const flush = el => { el.classList.add('naraz'); void el.offsetHeight; requestAnimationFrame(() => el.classList.remove('naraz')); };
  const close = k => {
    const s = sections[k]; if (!s.classList.contains('otvorena')) return;
    /* zatvorenie nad aktuálnym miestom nesmie poskočiť s obsahom */
    s.classList.remove('otvorena'); $('.pruh', s).setAttribute('aria-expanded', 'false');
    s.classList.add('naraz'); $$('.zahyb', s).forEach(z => z.classList.remove('on')); flush(s);
  };
  /* bloky sekcie sa rozbaľujú jeden po druhom, začnú až keď je sekcia na obrazovke */
  let waiting = null;
  const unfold = (k, { fast = calm, delay = 60 } = {}) => {
    const s = sections[k]; waiting = null; timers.forEach(clearTimeout); timers = [];
    if (fast) s.classList.add('naraz');
    $$('.zahyb', s).forEach((z, i) => { if (fast) z.classList.add('on'); else timers.push(setTimeout(() => z.classList.add('on'), delay + i * 360)); });
    if (fast) flush(s);
  };
  const open = (k, { scroll = false, wait = false } = {}) => {
    const s = sections[k], was = s.getBoundingClientRect().top, fresh = !$('.zahyb.on', s);
    if (fresh) { timers.forEach(clearTimeout); timers = []; }
    KEYS.forEach(o => o !== k && close(o));
    if (!scroll && !wait) scrollBy({ top: s.getBoundingClientRect().top - was, behavior: 'instant' });
    s.classList.add('otvorena'); $('.pruh', s).setAttribute('aria-expanded', 'true');
    if (scroll) scrollTo({ top: s.getBoundingClientRect().top + scrollY, behavior: calm ? 'instant' : 'smooth' });
    if (!fresh) return;
    if (wait) waiting = k; else unfold(k, { delay: scroll ? 520 : 60 });
  };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && waiting && e.target === $('.pruh', sections[waiting])) unfold(waiting); }), { rootMargin: '0px 0px -18% 0px' });
  KEYS.forEach(k => seen.observe($('.pruh', sections[k])));
  /* odkaz nižšie na stránke: najprv rozbaliť všetko, aby cieľ počas posúvania neutiekol */
  const settle = () => { const k = KEYS.find(o => sections[o].classList.contains('otvorena')); if (k) unfold(k, { fast: true }); };

  /* ---------- 3D úvod ---------- */
  const fail = () => { root.classList.add('bez3d'); root.classList.remove('bezi'); stage = null; status.textContent = '3D ukážka v tomto prehliadači nefunguje. Motív nám pošlite cez formulár.'; label.hidden = again.hidden = true; $('.vyrobky').hidden = true; };
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  /* fotku zmenší a prekreslí priamo v prehliadači */
  const toCanvas = (img, max = 1400) => {
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = SS.canvas(Math.max(1, img.naturalWidth * k), Math.max(1, img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
  };
  const sample = k => (k === 'bannery' ? SS.sampleArt(1200, 900) : SS.sampleArt());
  const get = k => {
    let m = made[k];
    if (!m) { m = made[k] = new SS[INFO[k].trieda](SS.THEMES[k]); stage.add(m, KEYS.indexOf(k)); m.layout(stage.tall); m.version = -1; }
    if (m.version !== version) { m.version = version; m.img = art || sample(k); m.pick(choice[k]); }
    return m;
  };
  const tick = m => {
    if (performance.now() > hold && status.textContent !== m.status) status.textContent = m.status;
    bar.style.transform = `scaleX(${m.playing ? m.percent / 100 : 0})`; root.classList.toggle('vyroba', m.playing);
    if (!m.playing) labels();
  };
  const labels = () => {
    const m = made[now]; if (!m || performance.now() < hold) return;
    label.textContent = art ? 'Iná fotka' : 'Nahrať fotku';
    again.textContent = m.playing || m.t > 0 ? 'Spustiť znova' : art ? 'Spustiť' : 'Skúsiť so vzorom';
    if (!m.playing && m.t === 0) status.textContent = art ? 'Fotka je na fólii.' : 'Vložte fotku a stroj ju hneď vyrobí.';
    else if (!m.playing) status.textContent = 'Hotovo.';
  };
  const run = () => { if (!stage) return; hold = 0; const m = get(now); if (calm) m.finish(); else m.play(); stage.dirty = true; again.textContent = 'Spustiť znova'; tick(m); };

  const products = () => {
    set.replaceChildren(...INFO[now].vyrobky.map((n, i) => {
      const l = document.createElement('label'), r = document.createElement('input');
      r.type = 'radio'; r.name = 'vyrobok'; r.checked = i === choice[now];
      r.addEventListener('change', () => { choice[now] = i; if (!stage) return; const m = get(now), done = m.t > 0; m.pick(i); if (done) run(); else labels(); stage.dirty = true; });
      l.append(r, n); return l;
    }));
  };
  const show = (k, move = true) => {
    const old = made[now]; now = k;
    KEYS.forEach(o => root.classList.toggle('svet-' + o, o === k));
    slides.style.setProperty('--i', KEYS.indexOf(k)); still.src = `img/cely-${k}.webp`;
    $$('.postava').forEach(p => { const on = p.dataset.stroj === k; p.classList.toggle('on', on); $('.volba', p).setAttribute('aria-pressed', on); });
    products();
    if (stage) { if (old && old !== made[k]) old.idle(); const m = get(k); m.idle(); stage.show(m, move && !calm); tick(m); }
  };
  const step = d => { const k = KEYS[(KEYS.indexOf(now) + d + 3) % 3]; show(k); open(k, { wait: true }); };
  const choose = k => { if (k !== now) show(k); open(k, { scroll: true }); mark(k); };

  $$('.sip').forEach(b => b.addEventListener('click', () => step(+b.dataset.smer)));
  $$('.postava').forEach(p => {
    $('.volba', p).addEventListener('click', () => (p.dataset.stroj === now ? choose(now) : (show(p.dataset.stroj), open(p.dataset.stroj, { wait: true }))));
    $('.vybrat', p).addEventListener('click', () => choose(p.dataset.stroj));
  });
  root.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && e.target.type !== 'radio') { e.preventDefault(); step(d); } });
  KEYS.forEach(k => $('.pruh', sections[k]).addEventListener('click', () => { if (sections[k].classList.contains('otvorena')) close(k); else { if (k !== now) show(k, false); open(k); mark(k); } }));

  /* potiahnutie do strany prepne stroj, pohyb myši jemne otočí pohľad */
  let start = null;
  host.addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; });
  addEventListener('pointerup', e => { if (!start) return; const dx = e.clientX - start[0], dy = e.clientY - start[1]; start = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1); });
  addEventListener('pointercancel', () => { start = null; });
  if (matchMedia('(hover: hover)').matches && !calm) root.addEventListener('pointermove', e => { if (!stage) return; stage.mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); stage.dirty = true; });

  const take = async f => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    try { art = toCanvas(await load(url)); version++; run(); if (scrollY > innerHeight * .3) scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' }); labels(); if (made[now]?.playing) tick(made[now]); }
    catch { hold = performance.now() + 6000; status.textContent = 'Tento súbor sa nedá otvoriť. Skúste obrázok JPG alebo PNG.'; }
    finally { URL.revokeObjectURL(url); file.value = ''; }
  };
  file.addEventListener('change', () => take(file.files[0]));
  again.addEventListener('click', run);
  ['dragenter', 'dragover'].forEach(n => root.addEventListener(n, e => { e.preventDefault(); root.classList.add('pusti'); }));
  ['dragleave', 'drop'].forEach(n => root.addEventListener(n, e => { e.preventDefault(); if (n === 'drop' || !root.contains(e.relatedTarget)) root.classList.remove('pusti'); }));
  root.addEventListener('drop', e => take([...e.dataTransfer.files].find(f => f.type.startsWith('image/'))));

  /* ovládanie pod scénou si meria skutočnú výšku */
  const measure = () => {
    const low = $('.zostava').offsetHeight, ctl = $('.ovladanie'), phone = innerWidth <= 860;
    root.style.setProperty('--pas', (phone ? low + ctl.offsetHeight : low) + 'px');
    if (stage) stage.inset = phone ? 0 : Math.min(110, innerHeight * .13);
  };

  const hash = () => { const k = location.hash.slice(1); if (KEYS.includes(k)) { if (k !== now) show(k, false); open(k, { scroll: true }); return true; } };
  addEventListener('hashchange', hash);
  $$('a[href^="#"]').forEach(a => { const k = a.hash.slice(1); a.addEventListener('click', e => { if (KEYS.includes(k)) { e.preventDefault(); choose(k); } else if (k !== 'domov') settle(); }); });

  const boot = async () => {
    const first = KEYS.includes(location.hash.slice(1)) ? location.hash.slice(1) : now;
    show(first); open(first, { wait: true }); measure(); new ResizeObserver(measure).observe($('.ovladanie')); addEventListener('resize', measure);
    if (location.hash && !hash()) { settle(); document.getElementById(location.hash.slice(1))?.scrollIntoView(); }
    await Promise.all(['800 40px Nadpis', '600 40px Text'].map(f => document.fonts.load(f, 'AŠ').catch(() => {})));
    measure();
    try { stage = new SS.Stage(host, cv); } catch { return fail(); }
    measure(); stage.resize();
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(); });
    show(now, false); root.classList.add('bezi'); stage.start(tick);
    /* zvyšné stroje pripraví, až keď je prvý na obrazovke */
    const idle = window.requestIdleCallback || (f => setTimeout(f, 300));
    KEYS.filter(k => k !== now).forEach((k, i) => setTimeout(() => idle(() => stage && !made[now].playing && get(k)), 500 + i * 500));
    SS.app = { stage, made, show, run, choose };
  };
  boot();
})();
