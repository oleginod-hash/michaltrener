# Studio Stars – web

Statický web bez inštalácie. Otvorte `index.html` v prehliadači alebo nahrajte celý priečinok na hosting.

## Ako to funguje

Úvod je výber stroja ako výber postavy v hre: vľavo fólia s fotkou, v strede stroj, vpravo výrobok.

1. Návštevník prepína stroje šípkami, klávesnicou, dlaždicami alebo potiahnutím prsta.
2. Vyberie si výrobok a nahrá fotku. Výrobok ide do stroja, z boku priletí fólia s fotkou, stroj pracuje a vyjde hotový kus.
3. Tlačidlo **Vybrať** posunie stránku na sekciu daného stroja a informácie sa pod ňou postupne rozbalia.

| Stroj | Výrobky |
| --- | --- |
| Tlačiareň (Bannery) | banner, tapeta, nálepka |
| Hot press (Sublimácia) | tričko, taška, zápisník |
| Vyšívací stroj (Výšivka) | šiltovka, mikina, nášivka |

Fotka sa spracuje iba v prehliadači, nikam sa neposiela.

## Čo treba doplniť pred spustením

- **Telefón:** `123-456-7890` je zástupné číslo. Je v `index.html` a `ochrana-osobnych-udajov.html`.
- **Formulár:** v `index.html` pri `id="objednavka-form"` vložte do `data-endpoint` adresu služby, ktorá správu pošle na váš e-mail (napr. Formspree, Web3Forms alebo webhook z n8n). Kým je prázdna, formulár správu neodošle a povie to návštevníkovi.
- **Ochrana osobných údajov:** doplňte obchodné meno a IČO a nechajte si text skontrolovať.
- **Displej lisu:** 200 °C a 45 s sú ukážkové hodnoty. Menia sa v `js/press.js`.

## Súbory

- `index.html` – celá stránka, `ochrana-osobnych-udajov.html` – ochrana údajov
- `css/style.css` – vzhľad, farby sú hore v `:root`
- `js/app.js` – výber stroja, fotka, rozbaľovanie sekcií
- `js/site.js` – menu, mapa, formulár
- `js/stage.js` – 3D scéna, svetlo, kamera, fólia
- `js/press.js`, `js/printer.js`, `js/embroidery.js`, `js/textile.js` – stroje a výrobky
- `tools/stills.html` – pomocná stránka, z ktorej vznikli obrázky v `img/`
- `vendor/three.min.js` – knižnica three.js (MIT), `fonts/` – písma Big Shoulders a Instrument Sans (OFL)

Farby: jemná oranžová `#F39A66`, kobaltová `#24389C`, atramentová `#17246B`, biela `#FFF6EF`.
