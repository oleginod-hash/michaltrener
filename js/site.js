/* Menu, poradie sekcií, mapa a formulár. */
(() => {
  const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const menu = $('#menu'), nav = $('#nav');
  const toggle = v => { menu.setAttribute('aria-expanded', v); menu.textContent = v ? 'Zavrieť' : 'Menu'; nav.classList.toggle('open', v); };
  menu?.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'));
  nav?.addEventListener('click', e => e.target.closest('a') && toggle(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') { toggle(false); menu.focus(); } });
  document.addEventListener('pointerdown', e => { if (menu?.getAttribute('aria-expanded') === 'true' && !e.target.closest('.hlava')) toggle(false); });

  /* sekcia vybraného stroja je vždy prvá a po kliknutí sa postupne rozbalí */
  const sluzby = $('#sluzby'), casy = [];
  const prva = id => { const s = document.getElementById(id); if (s && sluzby && s.parentNode === sluzby && sluzby.firstElementChild !== s) sluzby.prepend(s); };
  document.addEventListener('stroj', e => prva(e.detail)); if (!location.hash) prva($('#domov')?.dataset.stroj);
  const rozbal = s => {
    casy.splice(0).forEach(clearTimeout); document.querySelectorAll('.blok').forEach(b => b.classList.remove('zbal', 'rozbal')); if (calm.matches) return;
    const b = [...s.querySelectorAll('.blok')]; b.forEach(x => x.classList.add('zbal'));
    b.forEach((x, i) => casy.push(setTimeout(() => { x.classList.add('rozbal'); x.classList.remove('zbal'); }, 420 + i * 280), setTimeout(() => x.classList.remove('rozbal'), 1300 + i * 280)));
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey) return; const id = a.getAttribute('href').slice(1), s = document.getElementById(id); if (!s || !s.classList.contains('sluzba')) return;
    e.preventDefault(); if (a.classList.contains('viac')) prva(id); rozbal(s); s.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    const h = s.querySelector('h2'); h.tabIndex = -1; h.focus({ preventScroll: true }); try { history.replaceState(null, '', '#' + id); } catch (x) { /* v náhľade bez histórie */ }
  });

  /* odkazy „Chcem ponuku“ predvyplnia správu */
  document.querySelectorAll('[data-ponuka]').forEach(a => a.addEventListener('click', () => {
    const t = $('#sprava'); if (t.value.trim() && t.value !== t.dataset.auto) return;
    t.value = t.dataset.auto = `Dobrý deň, mám záujem o ${a.dataset.ponuka}.\nMnožstvo: `; $('#nahlad').hidden = true;
  }));

  const map = $('#nacitat-mapu');
  map?.addEventListener('click', () => {
    const f = document.createElement('iframe'); f.title = 'Mapa: OC Hypernova, Vihorlatská 1/A, Prešov';
    f.src = 'https://www.openstreetmap.org/export/embed.html?bbox=21.2626%2C48.9956%2C21.2786%2C49.0036&layer=mapnik&marker=48.999639%2C21.270639';
    map.replaceWith(f);
  });

  /* FORMULÁR: do data-endpoint vložte adresu služby, ktorá správu pošle na váš e-mail
     (napr. Formspree, Web3Forms alebo webhook z n8n). Kým je prázdna, nič sa neodosiela. */
  const form = $('#objednavka-form');
  form?.addEventListener('input', e => e.target.removeAttribute('aria-invalid'));
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const out = form.querySelector('.odpoved'), btn = form.querySelector('[type=submit]'), url = form.dataset.endpoint;
    const say = (t, zle) => { out.textContent = t; out.classList.toggle('zle', !!zle); };
    const zle = [...form.querySelectorAll('[required]')].filter(x => { const v = !x.value.trim() || !x.checkValidity(); v ? x.setAttribute('aria-invalid', 'true') : x.removeAttribute('aria-invalid'); return v; });
    if (zle.length) { zle[0].focus(); return say(zle.some(x => !x.value.trim()) ? 'Doplňte, prosím, e-mail a správu.' : 'Skontrolujte, prosím, e-mailovú adresu.', true); }
    if (!url) return say('Formulár ešte nie je prepojený s e-mailom, preto sa správa neodoslala. Zavolajte nám, prosím.', true);
    btn.disabled = true; say('Odosielame…');
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      if (!r.ok) throw 0;
      form.reset(); $('#nahlad').hidden = true; say('Ďakujeme, vašu požiadavku sme dostali. Ponuku pošleme e-mailom.');
    } catch { say('Správu sa nepodarilo odoslať. Skúste to znova alebo nám zavolajte.', true); }
    btn.disabled = false;
  });
})();
