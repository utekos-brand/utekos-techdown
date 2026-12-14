# Glidelåshempene ligger utenfor ytterstoffet (14. desember 2026)

Eier så i produktbildene fra Utekos Photo Studio at gummihempene på V-glidelåsen gikk inn i ytterstoffet på brystet. Feilen var rettet 12. desember (`1addd6c`), men bare i nettviseren (`web/zipper-pull.mjs` og `web/zipper-clearance.mjs`). Blender-kilden var ikke rettet. Photo Studio renderer `.blend` direkte og viste derfor feilen.

## Resultat

| | Ramme 1 (full) | Ramme 273 (parkas) | Ramme 520 (oppjustert) |
| --- | --- | --- | --- |
| R12, hemp +1 | 848 punkter inne, 6,05 mm | 848 punkter inne, 6,05 mm | 848 punkter inne, 6,05 mm |
| R12, hemp −1 | 287 punkter inne, 5,37 mm | 287 punkter inne, 5,37 mm | 287 punkter inne, 5,37 mm |
| r13-hemper, begge | 0 | 0 | 0 |

Over hele animasjonen (1–520):

- **Rammer med hempen inne i stoffet:** 286 og 277 i R12, 111 og 96 etter rettingen.
- **Rammer der hempen ligger mer enn 1 mm inne:** 222 og 216 i R12, 60 og 95 etter rettingen.

![Før og etter, tre stillinger](for-etter-detail-zip.jpg)

![Utsnitt i full oppløsning, full lengde](utsnitt-for-etter.jpg)

## Fremgangsmåte

[`scripts/hang_zipper_pulls.py`](../../../scripts/hang_zipper_pulls.py) leser R12 og skriver en ny fil, `source/studies/techdown-parkas-liten-r13-hemper.blend`. Kildefila røres ikke.

- **Hva som svinger:** Snorløkka, gummihempen og symbolet svinger sammen om punktet der snora henger i glideren. Aksen er vognas egen X-akse, på tvers av glidelåsen.
- **Hvor langt:** Svingen går bare utover, og bare så langt at hvert punkt holder 0,5 mm avstand. Det er samme slakk som i nettviseren.
- **Hva det måles mot:** Kroppen, glidelåsbåndet, tennene og muffa.
- **Stoff som henger foran:** Lag som henger foran hempen blir stående foran, etter samme regel som i `web/zipper-pull.mjs`.
- **Lagring:** Vinkelen lagres som nøkkelrammer på de tre objektene. Svingen glattes over ±2 rammer og blir aldri mindre enn det rammen selv trenger.
- **Øvre grense:** Svingen er begrenset til 35°.
- **Hierarki:** Uendret, så GLB- og nettleveransen påvirkes ikke.

I de tre produktstillingene henger hempene 9,8–10,1° ut fra glidelåsen.

## Kontroll

- **Uavhengig måling:** [`scripts/verify_zipper_pulls.py`](../../../scripts/verify_zipper_pulls.py) måler hvert hjørnepunkt mot nærmeste stoffflate og flatens normal. Det er en annen metode enn retteskriptets stråler. Resultater: [r12-for.json](r12-for.json), [r13-etter.json](r13-etter.json), [swing.json](swing.json).
- **Avgrensning:** [`scripts/snapshot_scene.py`](../../../scripts/snapshot_scene.py) sammenligner alle 160 objekter i R12 og r13-hemper i rammene 1, 120, 273, 400 og 520. Bare de seks hempedelene er endret: snor, gummihemp og symbol på hver side. Materialene er uendret. I ramme 120, der ingen sving trengs, er alt identisk. Se [avgrensning.json](avgrensning.json).
- **Visuelt:** Nærbilder av glidelåsen i alle tre stillingene, før og etter, og produktserien uten mannekeng rendret på nytt fra r13-hemper.
- **Ruff:** Bestått for de tre nye skriptene.

## Gjenstående, ikke rettet her

- **Når hendene holder i kragen** (omtrent rammene 13–43 og 225–340): Toppen av snorløkka, de første 10 mm under glideren, ligger opptil 8 mm under stoffet. Kroppen buler da fram foran selve glidelåsen. Det kan ikke rettes ved å svinge hempen. Det må rettes i glidelåsbanen eller i stoffets deformasjon.
- **Når hempen dras på tvers av kroppen** (side −1, omtrent rammene 352–403 og 494–498): Hele glidelåsen ligger under stoff som buler fram. Rettingen holder da forrige vinkel i stedet for å vippe hempen. Det samme gjelder rammene 359–381, der snora ligger inne i stoffet både før og etter.
- **Disse rammene vises ikke i produktbildene.** De vises bare i animasjonen. Nettviseren retter hempene ved kjøring som før.
- **Hempesymbolet:** Eier har meldt at symbolet er feil (tilbakemelding 5.12). Det er ikke endret her.

## Produktbilder

Hele serien uten mannekeng (42 bilder: 9 vinkler × 3 stillinger på lys bakgrunn, 6 detaljer, 3 × mørk luksus) er rendret på nytt fra `r13-hemper.blend` til `~/Pictures/Utekos Photo Studio/techdown-produktbilder-2026-12-14/uten-mannekeng-r13-hemper/` (PNG med alfa), med `.bg.jpg`-varianter på nøyaktig bakgrunnsfarge og kontaktark. Fargekontroll: ΔE2000 mot Pantone 19-3831 TCX (#27293D) er 1,79–2,59 på hero/front i alle tre stillinger. Den gamle serien fra R12 ligger urørt i `uten-mannekeng/`.

## Status

- **Ny master (eiers ja 14.12, gjennomført samme dag):** `product.json` (`animation_review.source`) peker på `r13-hemper.blend`. `build-animation` eksporterte validert GLB (`build-animation-r13.log`), pakket til `site/liten-2195f1bf7dbf.bin`. `site/index.html` (nettviser) og `site/studio/studio.js` (filmstudio) peker på den. Prøverom (`scripts/fittingroom.mjs --site`) og camp (`scripts/build_camp.mjs`, filnavn oppdatert) er bygget på nytt fra den. Grep-kontrollen besto på pakket fil (`grep-r13.json`). Photo Studios preset i appen peker på r13-hemper (sha256 `c5cab9ec…2b6e`), appen er adhoc-signert på nytt, og prøverendering er kontrollert. 3D-videostudioet på skrivebordet (`~/Desktop/techdown-studio`) peker via lenken `modeller/liten-r8f.bin` på samme nettfil og er prøverendret (`ut/prove-r13/0.00.jpg`).
- **Beholdt:** R12-kilden og den gamle nettfilen `liten-eee51129e492.bin` ligger urørt som historikk. Gamle, ubrukte `app-*.js`/`camp-*.js`-bunter i `site/fittingroom/` er generert av tidligere bygg og er ikke slettet.
- **Ikke endret:** Gangklippet (`r12-gange`) har ikke fått hempesvingen; lens-avledningene i prøverommet bygger fortsatt på R12; butikkfronten (utekos-v2) er ikke rørt. Ingenting er committet — arbeidstreet har andres uavsluttede endringer, og publisering fra `site/` følger deres arbeid.
