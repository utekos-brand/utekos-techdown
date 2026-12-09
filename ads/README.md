# Annonsesekvenser for Meta og Snapchat

Fire korte produktsekvenser fra r8f-kilden (`source/studies/techdown-parkas-liten-r8-bevegelser.blend`), uten tekst eller grafikk. Storyboardet ble godkjent av prosjekteier 9. desember 2026 (sekvens 4: alternativ A, tre sluttstillinger).

| Sekvens | Lengde | Kildebilder (24 fps) |
| --- | --- | --- |
| `1-oppjustert` | 4,5 s | 404 → 520, holder sluttstillingen siste 0,5 s |
| `2-parkas` | 5,0 s | 14 → 273, raskest midt i løftet, holder siste 0,6 s |
| `3-glidelaaser` | 4,0 s | 10 → 56 i sakte film, holder siste 0,7 s |
| `4-tre-konfigurasjoner` | 5,0 s | 1, 520 og 273 med klipp i én sammenhengende kamerabane |

Tidskart, kamerabaner og formater står i [sequences.json](sequences.json). Alle kurver er monotone (ingen overskyting eller retningsskifte), og `scripts/ads.py check` stopper hvis en sekvens bryter kravene.

## Kjøring

```sh
.venv/bin/python scripts/ads.py scenes            # redigerbare scener: ads/scenes/techdown-annonse-<sekvens>.blend
.venv/bin/python scripts/ads.py preview           # 0,25 skala, 24 samples, begge formater
.venv/bin/python scripts/ads.py sheet ads/out/preview
.venv/bin/python scripts/ads.py encode ads/out/preview
.venv/bin/python scripts/ads.py final             # 1440 × 2560 og 1440 × 1800, 256 samples
.venv/bin/python scripts/ads.py encode ads/out/final
```

Ferdige bilder hoppes over, så en avbrutt rendering fortsetter der den stoppet. `encode` lager H.264 High, yuv420p, BT.709, progressiv, fast 30 fps (`-fps_mode cfr`, keyint 30) og kontrollerer resultatet med ffprobe (`verify.json`).

## Hva scenen endrer

Bare presentasjon: egen bakgrunn (mørk sømløs studio), fem flatelys (hovedlys, fyll, to kantlys og glød på bakveggen), mørk verden, egne kamera per format og et matt grafittmateriale på mannekengen, koblet på objektnivå. Plaggets geometri, materialer, teksturer og animasjon er uendret. Kildefilen åpnes og lagres aldri; SHA-256 kontrolleres før og etter. Fargestyring følger `product.json` (Standard, eksponering 0).

## Grenser

- Bare eksisterende animasjon. Glidelåsene åpnes samtidig; hver for seg eller toveis er ikke modellert. Det finnes ingen bevegelse fra oppjustert til parkas.
- Tidsomregningen fra 24 til 30 fps evaluerer kilden i brøkdeler av bilder (`frame_set` med `subframe`).
