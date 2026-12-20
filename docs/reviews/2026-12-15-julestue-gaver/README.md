# Julestua i filmstudioet: ekte gaver og TechDown-bag

15. desember 2026 · Claude · Eiers bestilling 14. desember kl. 23.49: «Bruk disse i den nåværende scenen / bakgrunnen som benyttes i blend.utekos.no/studio og tilfør denne nødvendig oppgradering», presisert til julestua.

## Hva som er endret

- De ni gaveeskene av enkle bokser i `web/studio/julestue.js` er fjernet. `web/studio/julestue-gaver.js` laster i stedet 16 gjenstander fra gavekolleksjonen: TechDown-bagen v0.4 (stående med kobbersløyfe og liggende), åtte innpakkede gaver i JUSTER. FORM. NYT.-papir og seks gaveesker i de fire palettene, to av dem med bånd.
- To varme taklys (ett over hver gavegruppe) gir gavene egne skygger. Produktets lysrigg følger figuren og nådde ikke ut dit. Hver gave på gulvet har i tillegg en myk kontaktskygge.
- Midtgangen (0,6 m til hver side av figuren) er fri, sikret med en test.

## Filer til nettleseren

| Fil | Størrelse | sha256 |
| --- | --- | --- |
| `julestue-bag.glb` | 0.68 MB | `1d39ccdd8c66` |
| `julestue-innpakket.glb` | 0.42 MB | `d71379f17ed0` |
| `julestue-baand.glb` | 0.11 MB | `9502e07267d9` |
| `julestue-esker.glb` | 0.24 MB | `492b2a37da5d` |

Til sammen 1,45 MB (produktmodellen er 31 MB). Trekanter: bag 48 092, innpakket 80 564, bånd 27 834, esker 26 912. Kilder (sha256): bag `be2441891ff2`, innpakket `29ad37d972ad`, bånd `39c8a7517071`, esker `68b02cb49e01`.

`scripts/build_julestue_gifts.mjs` retter tre ting som bare stemmer i Cycles: palettfargene er prosedyrale forløp og følger ikke med i GLB-eksporten (her settes palettens lyseste trinn), anisotropi uten UV-er gir blanke striper og svarte felt i three.js (fjernet), og eskelokkets preging peker på et ugyldig UV-sett (fjernet, wordmarket er egen geometri og beholdt). Bagens stoff har plaggets farge `#27293D` fra `product.json`.

## Kontroll

- `node docs/reviews/2026-12-15-julestue-gaver/qa.mjs` mot den bygde `site/` i hodeløs Chromium (programvaregjengivelse): julestue i 16:9, 1:1 og 9:16, bevegelsene «parkas» og «rundt» ved 3 s, samt fjellstue og produktstudio. Ingen konsollfeil, sidefeil eller 4xx i noen av dem.
- `npm test`: 49 Python-tester og 64 Node-tester besto (tre nye i `tests/test_julestue_gifts.mjs`). `ruff check scripts addon tests` uten funn.
- `npm run build` er forsøkt 20. desember og besto ikke, av en grunn som ikke har med denne endringen å gjøre:
  - Uten Blender stopper kommandoen i `doctor`: `RuntimeError: Blender not found. Set BLENDER_BIN to the Blender executable.` Blender-programmet finnes ikke i byggemiljøet, og nedlasting fra download.blender.org er sperret av nettverksreglene der.
  - Med Blender 5.3.1 som Python-modul (`bpy`) satt inn som `BLENDER_BIN` åpnes `source/techdown.blend`, men eksportsteget stopper i prosjektets egen kontroll før noe eksporteres: `RuntimeError: Protected original arm identity changed: 07 | original SVG logo decal` (`scripts/blender_job.py`, `inspect`).
  - `source/`, `scripts/blender_job.py`, `scripts/project.py`, `product.json` og `references/` er like i denne grenen og i `main`, så resultatet er det samme uten endringen. Endringen rører bare `web/studio/`, `assets/studio/`, `site/studio/`, byggeskriptene for studioet, tester og dokumentasjon.
  - Gjenstår: kjør `npm run build` på maskinen med Blender-programmet (eiers Mac) for å se om identitetskontrollen består der.
- Ikke målt: bildefrekvens på eiers Mac. Gavene legger til om lag 288 000 trekanter og to skyggekart på 1024 px.

Bilder: [før](for-julestue-16x9.webp) · [etter 16:9](etter-julestue-16x9.webp) · [1:1](etter-julestue-1x1.webp) · [9:16](etter-julestue-9x16.webp) · [parkas ved 3 s](etter-julestue-parkas-3s.webp)

## Byggefelle som er rettet

`web/studio/studio.js` på `main` importerte `web/zipper-clearance.mjs` og `web/garment-trim.mjs`, og den publiserte bunten var bygget med `scripts/morph_storage_plugin.mjs`. Ingen av dem lå i Git, bare på eiers Mac, så studioet kunne ikke bygges fra repoet. Filene er hentet uendret fra Macen (lesetilgang) sammen med `zipper-contact.mjs`, `zipper-pull.mjs`, `hood-eyelets.mjs`, `scripts/visitor_source.mjs` og tre tester. Med dem gir `node scripts/build_studio.mjs` fra `main` sine kilder nøyaktig den publiserte bunten (sha256 `5936dd5cf063…`, 1 080 182 byte).

Filmplakatene: `assets/studio/film-*.webp` i Git var eldre (11. des) enn de publiserte i `site/studio/assets/` (12. des), og byggeskriptet kopierer dem over. Etter at #3 ble bygget og slått sammen 15. des viste filmsiden derfor de gamle plakatene. Her er de publiserte plakatene fra 12. des lagt inn i `assets/studio/`, så bygging ikke lenger bytter dem ut. Macens arbeidskopi har flere upubliserte endringer (blant annet et båtmiljø) som ikke er rørt her.

## Begrensninger

- Treet er fortsatt den forenklede three.js-grana. Gavekort og hengelapper fra gavekolleksjonen er ikke lagt inn.
- I 9:16 er bare bagene og kanten av gavene synlige, som med de gamle eskene.
- Eiers visuelle vurdering gjenstår.
