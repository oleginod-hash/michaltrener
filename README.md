# Studio Stars – web

Statický web bez inštalácie. Otvorte `index.html` v prehliadači alebo nahrajte celý priečinok na hosting.

## Mini-hra na úvode

1. **Stroj, výrobok, fotka.** Pás dole má tri dieliky, ktoré do seba zapadajú. Návštevník vyberie stroj a výrobok a nahrá fotku. Pri výšivke na tričko píše iba text.
2. **Miesto a veľkosť.** Motív sa dá položiť na pripravené miesto, ťahať prstom alebo myšou a zväčšiť posuvníkom, rohom či dvoma prstami. Funguje aj klávesnica: šípky, `+` a `−`.
3. **Výroba.** Stroj motív vyrobí a ukáže hotový kus. Tlačidlo „Chcem takýto…“ prenesie náhľad, miesto a veľkosť do formulára.

| Stroj | Výrobky |
| --- | --- |
| Bannery | banner |
| Sublimácia | tričko, hrnček |
| Výšivka | tričko (text), šiltovka, kruhová nášivka |

Fotka sa spracuje iba v prehliadači, nikam sa neposiela. Kto má v systéme vypnuté animácie, uvidí výrobu bez pohybov kamery. Kde 3D nefunguje, ostane úvodný obrázok a odkaz na formulár.

## Farby

Šesť nálad: **A Ranné svetlo** (predvolená), **B Hmla**, **C Dielňa**, **D Námornícka a oranžová**, **E Petrolejová a koralová**, **F Slivková a jantárová**. D, E a F majú vlastné farby loga v `logo/farby/`. Prepína ich `data-farby` na značke `<html>` v `index.html` aj `ochrana-osobnych-udajov.html`: `a` až `f`. Vyskúšať sa dajú aj v adrese, napríklad `index.html?farby=b`.

## Čo treba doplniť pred spustením

- **Telefón:** `123-456-7890` je zástupné číslo. Je v `index.html` a `ochrana-osobnych-udajov.html`, vždy v texte aj v odkaze `tel:`.
- **Formulár:** v `index.html` pri `id="objednavka-form"` vložte do `data-endpoint` adresu služby, ktorá správu pošle na váš e-mail (napr. Formspree, Web3Forms alebo webhook z n8n). Kým je prázdna, formulár správu neodošle a povie to návštevníkovi.
- **Ochrana osobných údajov:** doplňte obchodné meno a IČO a nechajte si text skontrolovať.
- **Obrázok pri zdieľaní:** po nasadení zmeňte v `index.html` pri `og:image` adresu na celú, napríklad `https://vasa-domena.sk/img/og.jpg`.
- **Fotky:** obrázky v `img/` sú počítačové vizualizácie. Keď budete mať vlastné fotky, uložte ich pod rovnakým názvom a v rovnakom pomere strán.

## Logo

Priečinok `logo/`: farebné, jednofarebné, biele a na tmavý podklad (SVG, PNG), tlačové PDF, samostatný znak a verzia so stehmi pre výšivku.

## Súbory

- `index.html`, `ochrana-osobnych-udajov.html` – stránky
- `css/style.css` – vzhľad, farby sú hore v `:root` a v `[data-farby]`
- `js/hra.js` – kroky mini-hry, umiestnenie motívu, prenos do formulára
- `js/site.js` – menu, rozbaľovanie sekcií, mapa, formulár
- `js/jadro.js` – vykresľovanie, svetlo, materiály; `js/stroje.js` – stroje a priebeh výroby; `js/vyrobky.js` – výrobky a fólia; `js/stehy.js` – výpočet stehov
- `js/modely/` – 3D modely strojov, načítajú sa až keď ich treba
- `vendor/three.min.js` – knižnica three.js (MIT), `fonts/` – písma s licenciou OFL
