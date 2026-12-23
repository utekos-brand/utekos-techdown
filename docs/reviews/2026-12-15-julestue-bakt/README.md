# Julestue med bakt lys – før og etter

15. desember 2026 · Claude · Filmmiljø Julestue · Til vurdering, ikke publisert.

| Før (main 35fe464) | Etter (denne grenen) | Blender-forhåndsvisning |
|---|---|---|
| ![før](foer.jpg) | ![etter](etter.jpg) | ![blender](blender.jpg) |

Høyformat etter: [etter-hoyformat.jpg](etter-hoyformat.jpg).

## Hva er gjort
- Lyset i `~/blender/utekos-julestue-miljo` er bakt i Cycles på eiers Mac (26 min, Metal) med det eksisterende
  `export_julestue_studio.py`. Rådata ligger lokalt i `studio/raa/` (ikke i repoet).
- `scripts/pack_julestue_studio.py` pakker rådata til `assets/studio/julestue/` (3,4 MB): rom med bakt lys per
  hjørne (gltfpack/meshopt, 1,7 MB), kvister som instanser med bakt lys per kvist, lyskart for vegg, gulv og teppe,
  utsikt og et refleksjonskart.
- `web/studio/julestue.js` er skrevet om: ingen lyskilder i rommet, bakt lys som emisjon, glans fra
  refleksjonskartet og studiolysene. `deck.js` laster miljøet asynkront (én linje).
- Gulvets direkte glans fra studiolysene er dempet (×0,15); ellers ble gulvet nærmest kamera et hvitt bånd.

## Målinger (SwiftShader på CPU, 1920×1080, samme kamera; bare relative tall)
| | Før | Etter |
|---|---|---|
| Lyskilder i rommet | 4 punktlys | 0 |
| Draw calls | 70 | 71 |
| Trekanter | 131 264 | 1 202 483 |
| Tid per bilde | 1288 ms | 1643 ms |
| Første bilde | 2940 ms | 3263 ms |
| Bygging av miljøet | 74 ms | ca. 570 ms (nedlasting og dekoding) |
| Nedlasting | ingen filer | 3,4 MB |

Hele studioet med plagg er klart på ca. 13 s i SwiftShader både før og etter, uten konsollfeil.
Ekte GPU-tid er ikke målt. Bildet er langt nærmere Blender, men det er ikke en visuell godkjenning.

## Grenser og neste handling
- `export_julestue_studio.py` krasjer på linje 258 (`islands()`, reshape 162 mot 42 hjørner) etter bakingen.
  `punkter.json` ble skrevet med et hjelpeskript uten å endre kilden; gamle `lys_*.npy` ligger i
  `studio/raa-backup-2026-12-15/`.
- Eier ser på før/etter og sier ja før noe publiseres.
