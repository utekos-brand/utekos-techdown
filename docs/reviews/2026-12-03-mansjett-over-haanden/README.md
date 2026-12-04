# Mansjetten over hånden med tommelen gjennom åpningen (revisjon 5)

3. desember 2026, Claude. Status: **Til vurdering. I den lokale viseren** (http://127.0.0.1:8769/preview.html) etter prosjekteiers «Ja, bygg inn». Forrige versjon er [revisjon 4](../2026-12-03-konstruksjon-med-figur/README.md). Ingenting er publisert eller sjekket inn.

Prosjekteier bekreftet 3. desember figurhøyden i revisjon 4 («Ja, riktig høyde»). Revisjon 5 er revisjon 4 med mansjetten båret slik prosjekteiers bilder `references/liten/user-2026-12-03/06` og `07` viser: trukket over hånden til knokene, med tommelen ut gjennom tommelåpningen. Prosjekteier fikk nærbildene først og svarte «Ja, bygg inn». Leveransen er deretter bygget og kontrollert.

## Bilder

- [Hånden i mansjetten, fem vinkler](bilder/mansjett-over-haanden.jpg) (venstre hånd fire ganger, høyre én)
- [Ermet og hele figuren](bilder/erme-og-helfigur.jpg)
- [Grepene i bevegelse, bilde 13–313](bilder/grep-i-bevegelse-13-313.jpg): hempene, frontpanelet, snorløkka, lukking, jakkebrettet
- [Grepene i bevegelse, bilde 358–488](bilder/grep-i-bevegelse-358-488.jpg): sidesnoren og oppjustert
- [Hendene nede på innsiden, bilde 61–157](bilder/grep-paa-innsiden-61-157.jpg)
- Viseren: [snorløkka på skrivebord](bilder/viser-guide-snor-desktop.jpg), [oppjustert på skrivebord](bilder/viser-guide-oppjustert-desktop.jpg), [snorløkka på mobil](bilder/viser-guide-snor-mobil.jpg), [parkas på mobil](bilder/viser-guide-parkas-mobil.jpg)

Bildene er gjengitt med enkel belysning, ikke produktlys.

## Hva som er endret fra revisjon 4

| Del | Revisjon 4 | Revisjon 5 |
| --- | --- | --- |
| Håndleddet i mansjetten | 2 cm over mansjettkanten. | 8,6 cm over mansjettkanten, så kanten ligger ved knokene. |
| Tommelen | Fri, nedenfor mansjetten. | Ut gjennom tommelåpningen. Hånden er dreid 15° så tommelens akse går midt i åpningen (0,2 cm fra midten). |
| Tommelåpningen | Rett spalte, 2,9 × 0,8 cm, tom. | Utvidet rundt tommelen til ca. 2 × 3,4 cm. Spaltens ender utenfor tommelen er lukket. |
| Mansjettens tverrsnitt | Rundt, ca. 6 cm. | Bredere langs håndflaten (× 1,40) og flatere på tvers (× 0,70) fra 5 cm under toppen. Omkretsen er 20,3 cm (før 19,2). Øverst er den rund som før. |
| Ermet under merket | Skjøvet sammen 18,9 cm, til 59 % lengde. | Skjøvet sammen 12,1 cm, til 74 % lengde. |
| Tommelens bøy i grepene | Alle tre ledd. | Bare ytterleddet, fordi tommelen ligger i åpningen. |

Alt annet er som i revisjon 4: grunnformen, merket, figurens høyde, bevegelsene og tidslinjen.

## Hvordan det er gjort

- **Hånden ligger midt i mansjetten.** Håndleddets mål ligger på linjen mellom midten av de to kantringene. Før lå det ved de laveste punktene i den skrå nederkanten, 1,9 cm til siden.
- **Åpningen utvides med en jevn forskyvning ut fra tommelens akse** (avstanden d blir (d⁴ + R⁴)^¼, der R er tommelens radius pluss 2 mm). Ingen flater brettes. To tidligere forsøk, der bare kantpunktene ble flyttet, ga en glipe over tommelen og takkete kanter og er forkastet.
- **Tommelen og tommelroten i åpningen tilpasses ikke plagget.** Resten av hånden inne i mansjetten holdes innenfor den.
- **Mansjetten og mansjettkantene endres i trinn 2**, fordi formen avhenger av hånden. Det er en bæreform, som det sammenskjøvne ermet, ikke et plaggmål.

## Kjeden

Som revisjon 4, med nye filer `source/studies/techdown-parkas-liten-r5-*.blend` og skriptene her. Kilden er `techdown-parkas-liten-konstruksjon.blend` (SHA-256 `cb47551f…`, uendret).

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
R=docs/reviews/2026-12-03-mansjett-over-haanden
S=source/studies/techdown-parkas-liten
$B --background --factory-startup $S-konstruksjon.blend --python $R/01_deler_ermer_hals.py -- $S-r5-deler.blend $R/01-deler-ermer-hals-rapport.json
$B --background --factory-startup $S-r5-deler.blend --python $R/02_figur_tilpass.py -- .tools/figur/mannekeng-raa.blend $S-r5-figur.blend $R/02-figur-tilpass-rapport.json
$B --background --factory-startup $S-r5-figur.blend --python $R/03_bygg_omvrenging.py -- $PWD/$S-r5-omvrenging.blend $PWD/$R/03-bygg-omvrenging-rapport.json
$B --background --factory-startup $S-r5-omvrenging.blend --python $R/04_bygg_bevegelser.py -- $PWD/$S-r5-bevegelser.blend $PWD/$R/04-bygg-bevegelser-rapport.json
```

## Kontroller

Gjort:

- Alle fire trinn bygger. Rygglengde 152,0 / 103,0 / 80,0 cm i bilde 1 / 273 / 345. Merkets tre hasher stemmer med varianten `liten_konstruksjon`. Ingen flater uten areal i mannekengen, ingen vektfeil.
- Håndleddet treffer målene som i revisjon 4: avvik 5,2 cm i bilde 358 (hånden finner sidesnoren), 1,8 cm i 378, 1,6 cm i 412 og 1,4 cm i 90; ellers under 0,1 cm.
- Armene er 14,5 % lengre enn figurens egne (revisjon 4: 14,7 %).
- Egen visuell vurdering av bildene over: mansjetten dekker hånden til knokene på begge hender, tommelen kommer ut av åpningen uten glipe eller takker, og mansjetten følger hånden i alle grepene jeg har gjengitt.
- `ruff check` på skriptene består.

Leveransen (`.deliveries/delivery-1d24a29e2f9c4b3097e3ce69d68f7dc8`, fra `techdown-parkas-liten-r5-bevegelser.blend`, SHA-256 `f7f86601…`):

| Leveransekontroll | Resultat |
| --- | --- |
| glTF Validator | 0 feil, 0 advarsler. |
| Filstørrelse | 61,3 MB (61 337 992 byte), under budsjettet på 64 MiB. |
| Blender-gjenimport, 84 bilder | Største avvik 0,052 mm. Kravet er 0,25 mm. 233 430 produkttrekanter, ingen flater uten areal. |
| Three.js GLTFLoader | Består, også ved spoling fram og tilbake. |
| Rygglengde 80–152 cm | 73 lengder består, største avvik 0,005 cm. |
| Farge og merke | Består. Merkets hasher stemmer med varianten `liten_konstruksjon`. |
| Ruff, Python- og JavaScript-tester | Består. 33 Python-tester og 45 JavaScript-tester. |

Gjennomstikking (kroppen mot plagget, `gjennomstikking.json`) er som i revisjon 4: klaring overalt unntatt 1,1 cm ved brystet under bøyen (bilde 90) og 2,3 cm ved armhulehøyde i jakkestilling (baklommen, inne i plagget).

Kontrollert i den innebygde nettleseren (Chromium), 3. desember, uten feil i konsollen:

- **Skrivebord (1024 × 768):** «Langform → parkas» (fire grep), «Parkas → jakke» (tre grep), «Oppjustert» (to grep) og «Stram livet i langform», alle med tastatur til sluttstillingen. Mansjetten over hånden og tommelen i åpningen vises i viseren.
- **Emulert mobil (375 × 812):** «Langform → parkas», alle fire grep med tastatur, uten vannrett rulling.

Ikke gjort:

- Safari og fysisk telefon, dra med mus eller berøring i guiden, rutene tilbake til langform, og avspilling av hele tidslinjen i nettleseren.
- Ingen måling av gjennomstikking for hånden i mansjetten; den er vurdert i bildene. Viseren zoomer ikke tett nok inn til å vurdere åpningens kant der; nærbildene er fra Blender.

## Begrensninger

- **Tommelen er kuttet rett av åpningens kant.** Kanten ligger 2 mm utenfor tommelen, og stoffet har ingen tykkelse eller fald rundt åpningen.
- **Hånden er presset litt sammen inne i mansjetten** (inntil 2,2 cm), der den ikke synes.
- **Høyre åpning er litt smalere enn venstre** (1,75 mot 2,15 cm på tvers), fordi tommelens akse treffer 0,2 cm til siden for midten.
- **Mansjetten er stiv mot hånden.** Den følger hånden og underarmen, men strekkes ikke når tommelens ytterledd bøyes.
- Begrensningene fra [revisjon 4](../2026-12-03-konstruksjon-med-figur/README.md#begrensninger-og-det-som-står-igjen) gjelder ellers, unntatt punktet om mansjetten.
