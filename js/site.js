/* Menu, mapa a objednávkový formulár. */
(() => {
  const menu = document.querySelector('#menu'), nav = document.querySelector('#nav'), sub = document.querySelector('#sluzby-menu'), list = document.querySelector('#sluzby-zoznam');
  const set = (b, v) => b.setAttribute('aria-expanded', v);
  menu.addEventListener('click', () => { const v = menu.getAttribute('aria-expanded') !== 'true'; set(menu, v); nav.classList.toggle('open', v); });
  sub.addEventListener('click', () => { const v = sub.getAttribute('aria-expanded') !== 'true'; set(sub, v); list.classList.toggle('open', v); });
  document.addEventListener('click', e => { if (!e.target.closest('.sub')) { set(sub, false); list.classList.remove('open'); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { set(sub, false); list.classList.remove('open'); set(menu, false); nav.classList.remove('open'); } });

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
    if (!url) return say('Formulár ešte nie je prepojený s e-mailom, preto sa správa neodoslala. Zavolajte nám, prosím, na číslo v pätičke.', false);
    btn.disabled = true; say('Odosielame…', true);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      if (!r.ok) throw 0;
      form.reset(); say('Ďakujeme, vašu požiadavku sme dostali. Ponuku pošleme e-mailom.', true);
    } catch { say('Správu sa nepodarilo odoslať. Skúste to znova alebo nám zavolajte.', false); }
    btn.disabled = false;
  });
})();
