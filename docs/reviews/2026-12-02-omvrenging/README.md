# P3b · Omvrenging etter prosjekteiers mekanisme

2. desember 2026, Claude. Status: **Til vurdering.** Bestilt av prosjekteier («Ja, bygg den»). Visuell godkjenning gjenstår.

## Hva er laget

Ny studie: `source/studies/techdown-parkas-liten-omvrenging.blend`. Den er en kopi av viserens kilde `source/studies/techdown-parkas-liten-rygglengde.blend`. Kilden er uendret; SHA-256 er kontrollert før og etter.

Grunnlag:

- [mekanismen](../../p3/omvrenging-mekanisme.md), skrevet etter prosjekteiers beskrivelse og skjermopptak 2. desember;
- [studiobildene av Liten 27. november](../2026-11-27-liten-parkas/README.md), som viser at panelet faller ned foran lårene og henger der mens nederdelen løftes.

`bygg_omvrenging.py` gjenskaper filen fra kilden. Ved en ny kjøring var alle 609 formnøkler identiske med den lagrede filen.

Tidslinjen, egenskapene på rotobjektet og driverne er de samme som før. Nøklene har samme navn, så eksport og centimeterkontroll virker uten endring. Nye koordinater:

| Fase | Bilder | Før | Nå |
| --- | --- | --- | --- |
| Åpning | 1–49 | Panelet sto ca. 50 cm ut som en stiv plate. | Panelet løsner ovenfra i takt med gliderne. Det ruller over i en myk bøy og henger loddrett foran nederdelen, med nakkespissen nederst. |
| Vipping | 61–73 | Hele bunnen ble løftet ca. 2 cm. | Kanten vippes innover rundt hele omkretsen til den peker opp. |
| Løft | 73–157 | Folden steg med halv fart av kanten fram til bilde 109. Deretter ble innerlaget presset sammen, og kanten stoppet på z 0,95. | Folden ruller oppover med bevart stofflengde hele veien. Originalkanten ender i vater på z 1,17. |
| Snor | 169–205 | Strammingen satt ved z 0,95. | Strammingen sitter der kanten er, med lette folder. Baklomme og sømmer strammes med stoffet. |
| Lukking | 217–265 | Panelet svingte tilbake som en plate. | Panelet ruller opp igjen motsatt vei. |
| Kortere lengder | 273–345 | En egen ekstra bretting av den doble nederdelen. Stoffet krysset seg selv i opptil 2320 flatepar. | Samme omvrenging ført videre: kanten dras høyere opp mot brystet (z 1,64 ved 80 cm). |

[Før og etter, samme kamera](foer-og-etter.jpg) · [Kontrollvideo, hele tidslinjen fra to vinkler](omvrenging-kontroll.mp4)

## Slik er formene beregnet

**Panelet.** Gliderens høyde leses fra den eksisterende banefølgeren for hver åpningsgrad. Over glideren er panelet løst. Det bøyes forover rundt en sirkel med radius 2,2 cm, omtrent halve panelets tykkelse, og henger deretter loddrett. Hengslet ligger der glidelåsene slutter (z 1,02). Den hengende delen holdes minst 8 mm foran det som fortsatt er festet. Kantene legger seg litt inn mot nederdelen.

**Løftet.** Hvert punkt på nederdelen får en materialkoordinat: avstanden langs stoffet fra kanten. Ved fold på høyde z_f gjelder dette:

- stoff over folden er urørt;
- stoffet i folden følger en halvsirkel;
- stoffet under folden legges på innsiden, 6 mm innenfor ytterlaget og glidelåsens bånd.

Dunkamrenes utbuling snus innover, slik den gjør når stoffet vrenges. Innerlaget strekkes høyst noen prosent per kolonne, så originalkanten ligger i vater rundt hele omkretsen.

**Lengdene.** Foldens høyde er løst numerisk slik at rygglengden blir nøyaktig 103 cm ved parkas og 97,25 / 91,5 / 85,75 / 80 cm i de fire kortere nøklene.

## Kontroller

| Kontroll | Resultat |
| --- | --- |
| Rygglengde ved bilde 1 / 157 / 273 / 345 | 152 / 103 / 103 / 80 cm, også ved gjenåpning uten skript ([gjenaapning.json](gjenaapning.json)). |
| Centimeterkontrollen | Lengden synker uten hopp fra bilde 61 til 157 og fra 273 til 345. Viseren søker innenfor disse områdene og krever dette. |
| Beskyttet geometri | Grunnform, UV-er, materialer, objektegenskaper og alle andre formnøkler er uendret. P3a-endestillingene og hettefôret er med i kontrollen. Det er kontrollert med prosjektets `garment_state`-snapshot og hash av hver nøkkel før og etter ([bygg-rapport.json](bygg-rapport.json)). |
| Gjenåpning uten skript | Alle drivere er gyldige. 96 objekter og 192 486 trekanter. |
| Stoffet mot seg selv | 0 kryssende flatepar i 26 kontrollbilder. Før: opptil 2320 ([ny](krysninger-ny.json), [før](krysninger-gammel.json)). |
| Andre deler mot stoffet | Høyst 242 par. Før: 1977. Mest baklommen mens den passerer folden (bilde 67–97), og muffen som klemmes i panelets rull (44 par, skjult bak panelet). |
| Glidelåsbånd og tenner | Flere treff enn før under åpningen (inntil 769 mot 155). Tellingen tar med de tilsiktede innfellingene i stoffkanten, og de skifter trekanter når panelet bøyes. Nærbilder av panelkanten viser ingen synlige feil. |
| Animert eksport | `uv run python scripts/project.py build-animation --source source/studies/techdown-parkas-liten-omvrenging.blend` besto: glTF-validator 0 feil og 0 advarsler, største avvik mellom Blender og GLB 0,048 mm (grense 0,25 mm), fargekontroll og original logo eksakt, morfdata og Three.js-tidslinje PASS. GLB er 58,3 MB (grense 64 MiB; før 54,9 MB). Alle 73 lengdevalg fra 80 til 152 cm treffer innen 0,005 cm. |
| Nettleser | Lokal visning (`serve --animated`, port 8769) i appens nettleser ved 1024 × 768 og 375 × 812. Omstillingsskyveren viste fallende panel, løft og parkas. Lengdefeltet ga 120 cm (åpen front, løft) og 88 cm (lukket, kort). Ingen konsollfeil. Safari og fysisk mobil er ikke prøvd. |

## Begrensninger

- Stoffet er én flate uten tykkelse. Sett rett fra siden ser det hengende panelet tynt ut som papir.
- Formene er beregnet, ikke fysisk simulert. Folder i innerlaget og det hengende panelet er forenklet.
- Hender og person er ikke med.
- Snorstrammingen er en visuell innsnevring på 14 %, ikke kalibrert mot målt omkrets.
- Den lille sidelåsen for livssnoren flyttes med stoffet uten å dreies. Det hindrer at den klemmes sammen mellom to nøkler. I kort lengde ligger den skjult mellom lagene.
- Viseren på blender.utekos.no bruker fortsatt den gamle kilden. `product.json` og `site/` er ikke endret. Et bytte krever prosjekteiers visuelle godkjenning.
- Den lokale gjennomgangen `animation/` peker nå på den nye eksporten. Den forrige ligger uendret i `.deliveries/delivery-de3137a116164257ae4db76378bcef71`.
