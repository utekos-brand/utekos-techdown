# Hytteterrasse · siste kveldssol (15. desember 2026, Claude)

Nytt, selvstendig miljø i filmstudioet etter regiprompten «Vi tar den siste koppen ute». Kun lokalt. Ikke publisert, ingen endringer i nettbutikken.

## Lokale lenker (lagrede innstillinger)

Kjør `node scripts/build_studio.mjs` og `python3 -m http.server 8765` fra `site/`.

| Format | Lenke |
| --- | --- |
| 16:9, 1920×1080 | `http://localhost:8765/studio/?environment=hytteterrasse&format=wide&look=daylight&shot=hold&orbit=-6&angle=-28&distance=100` |
| 9:16, 1080×1920 | `http://localhost:8765/studio/?environment=hytteterrasse&format=tall&look=daylight&shot=hold&orbit=-2&angle=-26&distance=135&aim-height=-30` |
| 1:1, 1080×1080 | `http://localhost:8765/studio/?environment=hytteterrasse&format=square&look=daylight&shot=hold&orbit=-4&angle=-30&distance=110&aim-height=-6` |
| 8 s klipp 9:16 | som 9:16, med `shot=full&duration=8` |

Møbelplasseringen og settforskyvningen per format ligger i `LAYOUT` i `web/studio/hytteterrasse.js` og velges automatisk ut fra sideforholdet.

## Leveranse

Faktiske renderinger fra nettleseren (SwiftShader, Chromium):

- [16:9](hytteterrasse-16x9.jpg) · [9:16](hytteterrasse-9x16.jpg) · [1:1](hytteterrasse-1x1.jpg)
- [8 s «Parkas → fullengde», 9:16, 30 fps](hytteterrasse-parkas-fullengde-9x16.mp4) og [kontaktark 0–8 s](hytteterrasse-kontaktark-9x16.jpg)
- Gråmodeller fra andreplassen: [A](gramodell-a.jpg) (valgt, vann til høyre, merket synlig) og [B](gramodell-b.jpg). `?gramodell=1` gir gråmodellen.
- [Testark](tester.jpg): hette av/på, overkropp, nær, 360°, bytte til Julestue og Produktstudio og tilbake.

Ingen bilder er planlagte eller manipulerte i etterkant; alt er rå canvas-utdata.

## Hva som ble endret etter visuell gjennomgang

- Varmt lys fra døra flommet over fronten. Døråpningen ble flyttet, kilden trukket inn i rommet og styrken senket, så lyset bare streifer én side, en kopp og et armlen.
- Innendørs punktlys lekket gjennom veggen og ga oransje stikk på plagget. Rekkevidden ble kortet ned.
- Fjellet var en flat flekk. Kammen fikk støy, raviner og et lyst bånd som nå ligger bak skuldrene.
- Svaberget så ut som asfalt. Lysere stein med sprekker.
- Terrenget steg over dekket. Det er nå klemt under dekkets fotavtrykk.
- Koppene hadde stoffmønster i bump. Fjernet.
- Møblene samles tettere i 9:16 og 1:1, og hele settet forskyves sideveis per format.
- Møblene slås sammen per materiale: 488 → 388 tegnekall.

## Tester

- Skrubbing: samme tid gir samme bilde (t = 4 s mot bilde 120 i klippet: snittavvik 0,4 av 255, JPEG-nivå).
- Miljøbytte Hytteterrasse → Julestue → Produktstudio → Hytteterrasse: identiske piksler før og etter. Produktstudio etter bytte bruker studioets egen lyspreset, slik `lights.js` alltid gjør.
- Hette av/på, overkropp, nær og 360°-dreining rendres uten feil. Ingen konsollfeil.
- `npm test`: 61 av 61.
- Ytelse (SwiftShader, ikke GPU): lasting med miljø ca. 27–28 s (Julestue 22 s), rendertid ca. 13 ms per bilde (Julestue 12 ms), 388 tegnekall inkl. skyggepass (Julestue 254).
- Opptak (Ta opp-knappen) er ikke kjørt med MediaRecorder i hodeløs nettleser; klippet er laget ved å trinne `renderAt` og kode med ffmpeg.

## Opphav og rettigheter

All geometri, alle teksturer og himmelen er generert prosedyralt i `hytteterrasse.js` (canvas og three.js). Ingen eksterne ressurser, fotografier, tekst eller logoer. Det finnes ingen Blender-kilde; JS-modulen er den redigerbare kilden. Produktmaster, rigg, UV-er og materialer er urørt.

## Avvik og åpne punkter

- Merket på venstre overarm krever at figuren vender skjermvenstre (mot døra). Det strider mot «lett vendt mot vannet». Merket er prioritert.
- Stående figur er beholdt. `seat.js` finnes, men sittestillingen er ikke verifisert.
- Furuene er fortsatt noe stiliserte (skjermkort med tekstur).
- Damp fra kaffen er ikke laget.
- Armlenet i forgrunnen vises bare i noen utsnitt; 1:1 er minst finjustert.
- Klippet ble rendret før møblene ble slått sammen. Sammenslåingen endrer ikke utseendet (kontrollert i stillbilder).
- Ikke kontrollert på fysisk mobil, Safari eller ekte GPU.

## Runde 2

16. desember 2026, Claude. Eiers tilbakemelding 15. desember: 16:9 som hovedformat, mulig å gå inn i et eksklusivt innemiljø med sofa, båt ved brygge, svart bobil i kameraretningen og møbler, ved, hus, fjell og sjø i luksusstandard.

- **Bygget i Blender.** Terrasse, dekk, utemøbler, svaberg og stua bygges av skriptene i `scripts/hytte/` med Blender 5.3 som Python-modul. Lyset bakes i Cycles til lyskart (`bake.py`), og `pakk.mjs` komprimerer modellene til `assets/studio/hytte/`.
- **Langt unna.** Fjord, fjell, brygge med båt, bobil og granskog er et Cycles-panorama (180°) rendret fra kameraets plass (`landskap.py`). Båten og grantrærne kommer fra eiers lokale bibliotek og ligger bare i panoramaet, etter eiers valg 15. desember.
- **Inne.** «Gå inn i hytta» flytter kameraet inn i stua med sofa, sofabord, peis, vedstabel og lampe.
- **Tekstiler.** Strikk og pledd er rendret fra materialer i Adobe Substance 3D Designer (se `assets/studio/SOURCES.md`).

| 16:9 | 9:16 | 1:1 |
| --- | --- | --- |
| ![16:9](runde-2/wide.jpg) | ![9:16](runde-2/tall.jpg) | ![1:1](runde-2/square.jpg) |

![Inne i hytta, 16:9](runde-2/inne.jpg)

### Skarpere plagg

Eier påpekte at plagget var uskarpt i 9:16. Årsakene var tre: foldeskyggen som studioet legger på stoffet laget striper, bildet hadde ingen kantutjevning ut over nettleserens egen, og teksturene ble filtrert uten anisotropi på skrå flater. Nå rendres bildet i dobbel oppløsning og skaleres ned med lett skjerping. Produktmaster, rigg, UV-er og materialer er urørt.

![Brystlomme før og etter](runde-2/brystlomme-for-etter.jpg)

## Runde 3

Kvalitetsløft på komponentene etter eiers «Bare å fortsette økning av kvalitet på samtlige komponenter».

- Hvilestolene: ryggen og ryggputa lente forover over setet. Nå lener de bakover, som på en ekte Adirondack-stol.
- Ullpleddet over stolryggen er lagt med stoffsimulering i Blender og har rutete ull fra Substance. Pleddene på benken har samme stoff.
- Veden i stua har endeved med tørkesprekker, mørkere kant mot barken, brunlig kjerne i noen kubber og egen tone per kubbe.
- Sømmen nederst på venstre sofaarm er borte. Sofarammen skar gjennom armen.
- Bobilvinduet er tonet glass med dempet gardinlys bak, ikke lenger en flat, lys plate.

![Stoler og bobil før og etter](runde-3/stoler-bobil-for-etter.jpg)

![Stua før og etter](runde-3/stue-for-etter.jpg)

![Veden i stua på nært hold](runde-3/ved-naerbilde.jpg)

| 16:9 | 9:16 | 1:1 |
| --- | --- | --- |
| ![16:9](runde-3/16x9.jpg) | ![9:16](runde-3/9x16.jpg) | ![1:1](runde-3/1x1.jpg) |

![Inne i hytta, 16:9](runde-3/inne.jpg)

## Runde 4

16. desember. Eier ba om rolige flammer i peisen og at figuren skal gå fysisk mellom stedene.

- **Gange inn og ut.** Settet står fast; figuren og kameraet flyttes. Med «Går inn gjennom døra» eller «Går ut på terrassen» spiller figuren den verifiserte bevegelsen «Oppjustert og gå» (samme fil som produktviseren, stoffsimulert i hvert bilde): plagget løftes, så går figuren fire skritt gjennom skyvedøra. Kameraet står skrått foran figuren og trekker seg rolig bakover, så plagget sees forfra. Korte klipp hopper over starten av løftet; lange klipp får stillstand før og etter.

  ![Går inn](runde-4/gar-inn.jpg)
  ![Går ut](runde-4/gar-ut.jpg)

- **Rolig ild.** Flammene i ovnen stiger sakte, svaier og puster i høyden; lyset fra ilden og lyktene puster rolig i stedet for å flimre.

  ![Ilden i ovnen, tre tidspunkter](runde-4/peis.jpg)

- **Svaberget (skript klart, ikke bakt).** Nytt bergmateriale i `scripts/hytte/landskap.py`: to sprekkesett med mose og gress i sprekkene, gneisbånd og kvartsårer, skorpelav i kolonier, oransje messinglav og svart strandlav over vannkanten. Løse steiner får lav, ikke sprekker (`stein`-attributt i `mellom.py`). Prøverender fra Blender under. Terrenget (`bake.py --only terreng`) og panoramaet (`landskap.py`) må bakes på nytt før studioet viser det.

  ![Svaberget, prøverender i Blender](runde-4/svaberg-proeve.jpg)
