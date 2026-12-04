# Ermet langs armen, skulder og hals etter produktbildet (revisjon 7)

4.–5. desember 2026, Claude (økten «Utekos Fit Studio chat»). Status: **Til vurdering.** Planen er godkjent av prosjekteier. Forrige versjon er [revisjon 5](../2026-12-03-mansjett-over-haanden/README.md), som er publisert. Revisjon 6 ([2026-12-04-skulder-og-taer](../2026-12-04-skulder-og-taer/)) ble avbrutt etter trinn 2 og erstattes av denne.

## Bestilling

Prosjekteier ba om dette:

- Finn et reelt bilde som tas til betraktning sammen med målene, slik at vi unngår ekstreme avvik på toppen av armen og skulderen, rundt halsen og hull bak.
- En versjon uten åpenbare visuelle feil fra alle vinkler.

Beslutninger 4. desember:

- Rettingene publiseres før de nye bevegelsene.
- Hver bevegelse får sin egen modellfil.
- «Inn og ut» betyr raskt ut gjennom frontglidelåsene.
- Figuren sitter i en campingstol.

## Bilder

- [Butikkbilde, r5 og r7 forfra, skrått og bakfra](bilder/foto-r5-r7-overkropp.jpg)
- Omriss mot butikkbildene. Grå er felles, blå er bare modellen, oransje er bare bildet, og rød strek er bildets kant:
  - [bakfra](bilder/omriss-bakbilde-r7.png)
  - [parkas forfra](bilder/omriss-parkas-foran-r7.png)
  - [langform forfra](bilder/omriss-langform-foran-r7.png)

Bildene er gjengitt med enkel belysning, ikke produktlys.

## Referansebildet

Referansebildene er butikkbildene av plagget på utstillingsfigur. Alle tre ligger allerede i prosjektet, med SHA-256 i [`references/silhouette-calibration.json`](../../../references/silhouette-calibration.json):

- `references/techdown-forside-full (1).jpg`: langform forfra
- `references/parkas/techdown-short-back.webp`: parkas bakfra
- `references/parkas/techdown-parkas-front.webp`: parkas forfra

Det nye skriptet [`scripts/photo_silhouette.py`](../../../scripts/photo_silhouette.py) gjør dette:

1. Henter ut plaggets omriss fra bildet.
2. Gjengir modellens omriss ortografisk fra samme side.
3. Skalerer etter hettas bredde og passer inn høyden etter hettas form.
4. Måler avstanden mellom omrissene per side i fem bånd under hettetoppen: hette, hals, skulder, overarm og underarm.

Bildet gir form og proporsjoner. Målene gir de fysiske lengdene.

**Kontroll av verktøyet.** Den gamle fotobaserte studien (`techdown-parkas-liten-rygglengde.blend`) består på alle tre bildene. r5 og r6 feiler ved hals, skulder og overarm.

**Toleransene er foreslått, ikke godkjent.** Modellen kan ligge høyst 1,5 cm utenfor bildets omriss. Innenfor tillates 2,5 cm ved hals og overarm og 3,5 cm ved skulder, fordi bildet er tatt med perspektiv på en fylt figur og ser fyldigere ut. Grensene er satt slik at den fotobaserte studien består.

**De to bildeseriene er ikke enige om skulderhøyden.** Langformbildet viser skuldrene ca. 4 cm lavere under hetta enn de to parkasbildene, trolig fordi kragen er lukket høyere i det bildet. r7 ligger innenfor begge parkasbildene. Langformbildet viser 2,7–3,0 cm utenfor ved skulderen, mot 7,8–8,5 cm i r5.

## Hva som var galt, og hva som er gjort

| Feil (målt) | Årsak | Retting i r7 |
| --- | --- | --- |
| Figuren synes mellom erme og kropp, forfra og bakfra (også i publisert r5) | Ermet var et loddrett rør ved \|x\| 0,257, mens armen går skrått fra skulder til håndledd og lå i glipen. Tilpasningen klemte armen flat mellom kroppens vegg og ermet. | Ermets senterlinje følger armen: skrå, x 0,205 ved armhulen og 0,255 nederst (`bygg_konstruksjon.py`, `c_new`). Kroppens side presses inn under armen der ermet ligger an, 4 mm innenfor ermet og høyst 3,3 cm. I figurtrinnet ligger albuen på ermets midtlinje, armen tilpasses bare ermet, og en siste lokal runde holder armen 12 mm innenfor (`02_figur_tilpass.py`). |
| Ermene 3,4–5 cm for langt ute (r5, r6) | Det loddrette røret | Som over. Omrisset ligger nå innenfor 1,5 cm utenfor på begge parkasbildene. |
| «Solhatt» på skulderen (r5), kuppel med knekk (r6) | Ermets avrundede topp sto ut over en flat skulderhylle, og innoverbuen ble ikke fullført (u 72 mot topp 65 cm). | Kroppens skulderkammer dekker ermets kammer 1 ned til første ermesøm, som på butikkbildet: kamrene går over skulderen, og ermet kommer fram ved første søm. Senterlinjen bøyer jevnt (16°), avrundingen er aldri bredere enn sømmen, og bredden ved skulderen interpoleres monotont uten knekker. |
| Smalt, rynket halsrør (r6) | Sidene ble smalnet inn under hettesømmen (K_OUT 0,92 ved 1,725), og hettens nedre kant ble løftet uten å bli bredere. | Jevn overgang (K_OUT 1,22 → 1,00), og hette og krage er 1,4 cm bredere på sidene der hettekanten møter kragen. Fronten og glidelåstoppene er uendret (15,43 cm). |
| Tærne gjennom nedre del foran | Foten er lengre enn rommet foran ankelen i røret. | Stoffet legger seg over tærne: kroppens flate skyves ut langs normalen, høyst 2,9 cm, med jevn avtrapping, og alle formnøkler får samme forskyvning. |
| Glipe mellom ermets nederkant og mansjetten (også i r5) | Ermets kant sto 1,1–1,5 cm utenfor mansjetten. | Nederste 3,5 cm av ermet samles inn til 1 mm utenfor mansjetten. |
| Skulderbladet og brystkassens side stakk gjennom når figuren bøyer seg (bilde 90) | Ryggen strekkes ved bøyen, og siden er presset inn under armen. | Ekstra plass for figuren i tilpasningen: 3,4 cm i øvre rygg og 4,5 cm på siden under armen. Dette er skjult. |

## Mål (owner-målinger, E-PHYS-018), konstruksjonsstudien r7

Målt med [`kontroll.py`](kontroll.py). Tre definisjoner er gjort strengere, og de gamle verdiene står ved siden av i JSON-en:

- Armhulen er det høyeste punktet på ermets underside som ligger utenfor kroppen.
- Overarmsbredden måles vinkelrett på ermet.
- GM4-20 måles fra halssømmen til ermets toppkant.

| Mål | Plagg | r7 | r5-konstruksjon |
| --- | --- | --- | --- |
| GM3-01 flat bryst ved armhulen | 54 | 53,8 | 53,4 (ny def.) / 54,4 (gammel) |
| GM4-14 overarm 2,5 cm under armhulen | 18 | 18,2 (vinkelrett) | 17,7 (vinkelrett) / 18,3 (gammel) |
| GM4-20 halssøm → skuldersøm | 13 | 13,1 | 8,3 (til ermets topp) / 13,0 (til øverste ring) |
| Armhule → mansjettkant | 57 (åpent spørsmål, 62,5 etter kammersummen) | 62,0 | 65,0 (ny def.) / 61,2 (gammel) |
| Rygglengde langform / parkas / jakke | 152 / 103 / 80 | 152,0 | 152,0 |
| Ermekamre | 5 | 5 (kammer 1 under skulderkammeret) | 5 |

Fullstendige tall: [`kontroll/konstruksjonsmaal-r7.json`](kontroll/konstruksjonsmaal-r7.json) og [`kontroll/konstruksjonsmaal-r5.json`](kontroll/konstruksjonsmaal-r5.json).

## Synlighet fra alle vinkler

Det nye skriptet [`scripts/figure_visibility.py`](../../../scripts/figure_visibility.py) fargelegger figuren etter beinet som styrer hvert punkt.

- **Tillatt:** hode, hals, hender og håndledd i mansjettåpningen, og ben under en løftet nederkant.
- **Forbudt:** alt annet, i rødt.

Skriptet gjengir 16 nøkkelbilder fra 12 retninger × 3 høyder og teller røde piksler. Mens frontpanelet er åpent (bilde 14–264 og 282–338), synes kroppen gjennom åpningen som den skal, så da telles bare visningene bakfra.

**Kontroll av verktøyet.** Publisert r5 gir 1148 røde piksler i bilde 1.

**Resultat for r7** ([`kontroll/synlighet-r7/figure-visibility.json`](kontroll/synlighet-r7/figure-visibility.json)):

- 0 røde piksler i 13 av 16 bilder.
- Bilde 13: 1 piksel.
- Bilde 358 og 378: 10 og 11 piksler ved halsroten. Det kommer av det kjente sidelenet når høyre hånd strekker seg mot sidesnoren.

## Kjeden

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
R=docs/reviews/2026-12-04-erme-langs-armen
S=source/studies/techdown-parkas-liten
$B --background --factory-startup $S-rygglengde.blend --python $R/bygg_konstruksjon.py -- $PWD/$S-konstruksjon-r7.blend $PWD/$R/bygg-rapport.json
$B --background --factory-startup $S-konstruksjon-r7.blend --python $R/01_deler_ermer_hals.py -- $S-r7-deler.blend $R/01-deler-ermer-hals-rapport.json
$B --background --factory-startup $S-r7-deler.blend --python $R/02_figur_tilpass.py -- .tools/figur/mannekeng-raa.blend $S-r7-figur.blend $R/02-figur-tilpass-rapport.json
$B --background --factory-startup $S-r7-figur.blend --python $R/03_bygg_omvrenging.py -- $PWD/$S-r7-omvrenging.blend $PWD/$R/03-bygg-omvrenging-rapport.json
$B --background --factory-startup $S-r7-omvrenging.blend --python $R/04_bygg_bevegelser.py -- $PWD/$S-r7-bevegelser.blend $PWD/$R/04-bygg-bevegelser-rapport.json
```

- **Kilde:** `techdown-parkas-liten-konstruksjon-r7.blend`, SHA-256 `7c0cb853…`, låst i trinn 1.
- **Identitetslåsen:** ny variant `liten_konstruksjon_r7` i `references/identity-lock.json`.
  - Merket er bare flyttet som et stivt legeme: lokale punkter og UV-er er identiske med `liten_konstruksjon`, og skalaen er 1 ± 1e-7.
  - Låsen holder i alle fem filene i kjeden. r5 og hovedmodellens lås er urørt.
  - `garment_state.identity_objects` gir feil hvis en fil passer flere varianter.

## Kjente begrensninger

- **Høyre hånd og sidesnoren.** Hånden er 6,4 cm fra sidesnoren i bilde 358 (r5: 5,2) og 3,1 cm i bilde 378. Halsroten synes da i 10 piksler.
  - Et mindre sidelene ble prøvd. Det ga større avstand og flere synlige piksler, og ble forkastet.
  - Dette bygges om med knebøy i fase B.
- **Fortsatt fra r5:** tommelen er kuttet ved åpningen, og stoffet har ingen tykkelse. Baklommen og brystet ved bilde 90 er ikke målt på nytt i denne runden.
- **Figuren klemmes skjult i tilpasningen.** Den er presset inn opptil 5 cm i skulder og overarm og 6 cm i brystkassen, høyest 99. persentil. Det synes ikke, men armen er tynnere enn figurens egen der.
- **Ikke testet:** Safari og fysisk telefon.
- **Ikke godkjent:** prosjekteier har ikke gitt visuell godkjenning, og ingen toleranser er godkjent.
