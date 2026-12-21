# Studio Stars – web

Statický web, netreba nič inštalovať. Otvorte `index.html` v prehliadači alebo celý priečinok nahrajte na hosting.

## Čo treba doplniť pred spustením

- **Telefón:** `123-456-7890` je v pôvodnom texte len vzorové číslo. Nahraďte ho vo všetkých súboroch `.html` (aj v odkazoch `tel:1234567890`).
- **Formulár:** vo všetkých stránkach s formulárom doplňte do `data-endpoint=""` adresu služby, ktorá správu pošle na váš e-mail (napr. Formspree, Web3Forms alebo webhook z n8n). Kým je prázdna, formulár návštevníkovi oznámi, že sa správa neodoslala.
- **Ochrana osobných údajov:** doplňte obchodné meno, IČO a text podľa vášho právnika.

## Kde čo je

- `js/printer.js`, `js/press.js`, `js/embroidery.js` – 3D modely a animácie (tlačiareň, tepelný lis, vyšívací stroj)
- `js/stage.js` – svetlá, kamera a tiene
- `js/demo.js` – vloženie fotky a ovládanie ukážky
- `js/site.js` – menu, mapa a formulár
- `css/style.css` – vzhľad, hlavná oranžová je premenná `--o`
- `tools/stills.html` – z 3D modelov vyrába obrázky v priečinku `img/` (na webe sa nepoužíva)
