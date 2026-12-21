/* Menu, mapa a formulár. */
(() => {
  const menu = document.querySelector('#menu'), nav = document.querySelector('#nav');
  const toggle = v => { menu.setAttribute('aria-expanded', v); menu.textContent = v ? 'Zavrieť' : 'Menu'; nav.classList.toggle('open', v); };
  menu?.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'));
  nav?.addEventListener('click', e => e.target.closest('a') && toggle(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') { toggle(false); menu.focus(); } });

  /* tlačidlá „Chcem ponuku“ predvyplnia správu */
  document.querySelectorAll('[data-ponuka]').forEach(a => a.addEventListener('click', () => {
    const t = document.querySelector('#sprava');
    if (!t.value.trim() || t.value === t.dataset.auto) t.value = t.dataset.auto = `Dobrý deň, mám záujem o ${a.dataset.ponuka}.\nMnožstvo: \n`;
  }));

  const map = document.querySelector('#nacitat-mapu');
  map?.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.title = 'Mapa: OC Hypernova, Vihorlatská 1/A, Prešov';
    f.src = 'https://www.openstreetmap.org/export/embed.html?bbox=21.2626%2C48.9956%2C21.2786%2C49.0036&layer=mapnik&marker=48.999639%2C21.270639';
    map.closest('.mapa').replaceChildren(f);
  });

  /* FORMULÁR: do data-endpoint vložte adresu služby, ktorá správu pošle na váš e-mail
     (napr. Formspree, Web3Forms alebo webhook z n8n). Kým je prázdna, nič sa neodosiela. */
  const form = document.querySelector('#objednavka-form');
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const out = form.querySelector('.odpoved'), btn = form.querySelector('button'), url = form.dataset.endpoint;
    const say = (t, ok) => { out.textContent = t; out.className = 'odpoved ' + (ok ? 'ok' : 'zle'); };
    if (!url) return say('Formulár ešte nie je prepojený s e-mailom, preto sa správa neodoslala. Zavolajte nám, prosím.', false);
    btn.disabled = true; say('Odosielame…', true);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      if (!r.ok) throw 0;
      form.reset(); say('Ďakujeme, vašu požiadavku sme dostali. Ponuku pošleme e-mailom.', true);
    } catch { say('Správu sa nepodarilo odoslať. Skúste to znova alebo nám zavolajte.', false); }
    btn.disabled = false;
  });
})();
