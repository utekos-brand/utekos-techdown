# Utekos TechDown™

Et eget prosjekt for den redigerbare Blender-modellen, produktreferansene, GLB-eksport og nettleservisning. Gjeldende v6 er kopiert inn som arbeidsgrunnlag. Tidligere versjoner ligger fortsatt i mappene ved siden av prosjektet.

## Nettvisning

[TechDown Liten i 3D](https://blender.utekos.no) publiseres av Vercel fra `site/` på `main` i det private [GitHub-repoet](https://github.com/utekos-brand/utekos-techdown). Oppdater sidens HTML og modellfil samlet etter en ny validert eksport.

```sh
npm ci
.venv/bin/python scripts/project.py build-animation
python3 scripts/build_visitor.py site --standalone
```

Legg til `site/index.html` og `.bin`-filen den refererer til, og fjern forrige modellfil fra `site/` ved innsjekk. Rå Final Cut-klipp i `references/final-cut/` oppbevares lokalt.

## Start her

Start den interaktive viseren med `.venv/bin/python scripts/project.py serve --animated` og åpne [Liten i 3D](http://127.0.0.1:8769/preview.html). Dra en av hempene ved halsen ned for å åpne begge hovedglidelåsene. Dra opp for å lukke. Du kan slippe underveis og rotere plagget for å se frontpanelet og håndmuffen fra siden. Dette virker i langform og standard parkas. Skyveknappen «Åpne fronten» kan også betjenes med tastatur.

Velg **Rygglengde · Liten** med skyveren eller skriv et heltall fra 80 til 152 cm. Mål fra hettesømmen midt bak til den synlige bretten. I standard parkas er referansen ca. 103 cm. Jakkelengden er 80 cm. Mellomlengdene viser en digital modell av brettingen.

Standard animasjonsbygg bruker [den kalibrerte Liten-studien](source/studies/techdown-parkas-liten-rygglengde.blend). [Kontroll av hetten, muffen og parkasbevegelsen i forrige studie](docs/reviews/2026-11-26-parkas-hette-muffe/README.md).

Les [den offisielle utviklingsplanen](docs/development-plan.md) før prosjektarbeid. Den angir prioritering, fasestatus og neste handling. Alle som arbeider her skal følge og oppdatere den ved oppstart, vesentlige funn og overlevering. Utviklingen er nå i en første P3c-prøve. P3a-endestillingene er bevart i `source/studies/techdown-parkas-p3a.blend`, mens `source/studies/techdown-parkas-p3b.blend` har native åpning, mykere heng, innvendig løft og snorstramming. `source/studies/techdown-parkas-p3c.blend` viderefører samme mekanisme for lokal nettbetjening. Hovedmodellen er fortsatt langformen.

Separat [P3b-prøve med mykere heng og snorstramming](docs/p3/p3b-drape-cinch/README.md) finnes i `source/studies/techdown-parkas-p3b.blend`. Den er en native teknisk prøve; hovedmodellen og P3a er bevart.

Ny prioritet 6. november: [farge- og logotrohet](docs/reviews/2026-11-06-color-logo-fidelity/README.md) før videre animasjon. Originalgrafikken er beskyttet i native og eksportkontrollen. Kontrollrender bruker en felles nøytral profil med høyoppløst helbilde og eget armlogonærbilde. Tidligere 640 × 800-filmer er bare bevegelsesprøver; visuell godkjenning av produktfarger og identitet gjenstår.

7. november: [hele armlogoen er flyttet til overarmens utside](docs/reviews/2026-11-07-arm-position/README.md), med bevart originalgrafikk. [P3c-prøven](docs/p3/p3c-interactive/README.md) har lokal avspilling, stopp, langform/parkas og skyvekontroll. Datakontrollene består; full UI-/mobilgodkjenning gjenstår. Nye videoer av påkledning, langform, parkas og oppfestet-modus er bevart som referanser. De fire brukstrinnene er ikke alle ferdig modellerte animasjoner.

8. november: [P3c er kontrollert i faktisk Chromium og berøringsemulering](docs/p3/p3c-browser-2026-11-08/README.md). Overlapp mellom modell og kontroller på liten/liggende skjerm er rettet. Frem/tilbake, stopp, skyving, navigasjon og touch-gesturer består. Originale native kilder og animert GLB er uendret. Safari/fysisk mobil og produksjonsytelse gjenstår; neste avgrensning er tapsfri ressursoptimalisering.

Siste ressursøkt 8. november: [tapsfri P3c-optimalisering](docs/p3/p3c-resources-2026-11-08/README.md) reduserer GLB-overføring 40.7 % og målt buffer-lagring 39.3 %, med uendret rå GLB/native kilder og pikselidentiske kontrollbilder. Lokal server håndterer gzip automatisk. Safari/fysisk mobil og visuell eiergodkjenning gjenstår.

Siste produktretting 5. november: [to brystlommer med originale hemper og symboler](docs/reviews/2026-11-05-chest-pockets/README.md), lagt til i både hovedkilde og parkasstudie. Prosjekteier har bekreftet én lomme på hver side utenfor de lange glidelåsene. Nøyaktig størrelse og samlet visuelt resultat er til vurdering; eksisterende geometri er bevart.

1. Åpne `TechDown.code-workspace` i VS Code.
2. Åpne `source/techdown.blend` i Blender. I 3D-visningen: trykk **N**, velg **Utekos**, og klikk **Sentrer hele modellen**. Knappene for skulder og baklomme viser detaljene direkte.
3. Kjør VS Code-oppgaven **TechDown: lokal forhåndsvisning**, og åpne `http://127.0.0.1:8766/preview.html`. Filen inneholder modellen og visningskoden; ingen CDN eller internettilgang trengs. Knappen **Sentrer modellen** gir hele produktet tilbake.
4. Etter tilsiktede endringer: lagre Blender-filen. I VS Code velger du **Terminal → Run Build Task** (`Cmd+Shift+B`). Oppgaven bygger `.blend`, `.glb` og forhåndsvisningen fra den lagrede kilden.

Å flytte visningen påvirker ikke selve produktets plassering. I nettleseren roterer du med vanlig dra, flytter visningen med høyreklikk og dra og zoomer med rulling. I Blender flytter **Shift + midtre museknapp** visningen. På Mac-styreflate brukes Blenders bevegelser; se [navigasjonsmanualen](https://docs.blender.org/manual/en/latest/editors/3dview/navigate/navigation.html) for oppsettet ditt.

## Modeller for Snapchat Lens Studio

`npm run lens-studio` lager de tre stillingene fra førstevisningen (full lengde, oppjustert og parkas) i `lens-studio/`, som Lens Studio kan importere. Lens Studio leser bare glTF-utvidelsene `KHR_draco_mesh_compression`, `KHR_materials_clearcoat`, `KHR_materials_transmission`, `KHR_materials_sheen`, `KHR_materials_unlit` og `KHR_texture_transform` ([Lens Studio: glTF-import](https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/gltf-import)). Nettmodellenes meshopt, kvantisering og WebP er derfor fjernet; teksturene er PNG. Skriptet stopper hvis en fil krever en annen utvidelse.

`node scripts/lens_studio.mjs site/liten-*.bin lens-studio 0.5` lager i tillegg en forenklet variant med omtrent halvparten av trekantene, for svakere telefoner. Lens-prosjektet bruker den forenklede varianten (sammenlignet visuelt 8. desember 2026).

Med `--no-mannequin` fjernes mannekengen (hode og hender, materialet «Mannekeng | …») før pakking (`scripts/lens_strip.py`), slik at bare plagget vises. Filnavnene får `-nm`. Skriptet stopper hvis ingen mannekengdel finnes. Lens-prosjektet bruker denne varianten (2,74 MB).

Teksturene skaleres til største side 768 piksler (`scripts/lens_textures.py`, endres med `--max-side=N`). Utekos-merket beholder eksakt merkefarge: bare alfakanalen skaleres. Normalkart normaliseres etter skalering. Filnavnene får `-t768`.

I Lens Studio: importer filen med **Convert meters to centimeters** på, og sett Draco-komprimering for meshene (pakkeinnstilling `mesh: Draco Compression`, PNG beholder Performance Compression). Les Lens-størrelsen der: Snap avviser Lenser over 8 MB og anbefaler under 2 MB ([innsendingskrav](https://developers.snap.com/lens-studio/publishing/submitting/submission-guidelines)).

Lens Studio-prosjektet ligger i `~/Documents/utekos-techdown-lens` (utenfor dette repoet): forenklet førstevisning uten mannekeng (2,74 MB), Device Tracking i Surface-modus med Native AR, bakkamera ved oppstart og Manipulate (flytt, roter, skaler 0,5–1,5×) på `TechDown Anchor`.

## Miljø og kommandoer

Blender 5.2.3 LTS er kontrollert lokalt. Python 3.13 brukes til vertsverktøy; Blender kjører modellskriptene med sin egen Python. `uv.lock` og `package-lock.json` låser avhengighetene. Blender MCP er allerede tilkoblet, og Utekos-panelet er installert og aktivert på denne Mac-en.

```sh
uv sync --locked
npm ci
.venv/bin/python scripts/project.py doctor
.venv/bin/python scripts/project.py inspect
.venv/bin/python scripts/project.py build
.venv/bin/python scripts/project.py render
.venv/bin/python scripts/project.py serve
.venv/bin/python scripts/project.py build-animation
.venv/bin/python scripts/project.py serve --animated
```

Visningsserveren lytter bare på `127.0.0.1:8766`. Åpne `http://127.0.0.1:8766/preview.html`. Avslutt med Ctrl+C. Denne åpnemåten er kontrollert i Safari. Direkte åpning av HTML fra disk gav en tom side i siste Safari-kontroll og anbefales derfor ikke som standard. På andre maskiner kan `BLENDER_BIN` peke på Blender-programfilen.

VS Code har også oppgaver for miljøkontroll, modellkontroll, kontrollbilder, forhåndsvisning, tester og lint. Python, Pylance og Ruff er installert lokalt. Ingen debuggerport eller bakgrunnsautomasjon er nødvendig for normal bruk.

### Lette modeller for landingssider

`npm run first-view` lager tre modeller i `first-view/` fra den publiserte `site/liten-*.bin`, én per modus slik butikken beskriver dem. Hver viser én stilling uten formnøkler og animasjon. De brukes av 3D-seksjonen i utekos-v2 (`public/3d/`), der hele visningen er for tung som seksjon på en side. En annen modellfil kan gis som argument: `node scripts/first_view.mjs sti/til/liten-<hash>.bin`.

| Modus | Bilde | Fil |
| --- | --- | --- |
| Full lengde (førstevisningen) | 1 | `techdown-liten-forstevisning-<hash>.glb` |
| Oppjustert | 520 | `techdown-liten-oppjustert-<hash>.glb` |
| Parkas | 273 | `techdown-liten-parkas-<hash>.glb` |

1. `scripts/build_first_view.mjs <kilde> <ut> [bilde]` baker bildet med samme matematikk som three.js (morf, hud og interpolasjon mellom nøkler: lineær, og slerp for rotasjon). For bilde 1 er gjennomsnittlig avvik mot hele modellen 0,001–0,003 av 255 i fem vinkler.
2. `gltfpack -cc -vp 16 -vn 10` komprimerer med meshopt og kvantisering. 16-bit posisjoner gir under 0,05 % kantpiksler med avvik over 16/255; 14-bit gav 0,1 %.
3. `scripts/webp_textures.mjs` gjør om teksturene til WebP (`EXT_texture_webp`). Merket kodes alltid tapsfritt, så det er piksellikt.
4. glTF-validatoren skal gi 0 feil og 0 advarsler for hver fil; ellers stopper kjøringen.

Resultatet 7. desember 2026, fra publisert `liten-0c272f88a70f.bin` (r8f): 1 578 788, 1 600 676 og 1 598 144 byte (mot 30,7 MB for hele modellen), med hashene `872c9fe04f81`, `8205bd779ae0` og `f95a1692f277`. Kjøringen er deterministisk; bilde 1 gir samme fil som før bildevalget kom inn. `first-view/manifest.json` registrerer kildefilens SHA-256 og hver modell. Når hele modellen publiseres på nytt, må modellene og stillbildene i utekos-v2 lages på nytt.

## Filer og leveranser

| Fil/mappe | Rolle |
| --- | --- |
| `source/techdown.blend` | Redigerbar arbeidskilde, opprinnelig identisk med v6 |
| `references/` | Kopier av vedlagte produktreferanser og SHA-256-register |
| `product.json` | Produktverdier, fargemål og kontrollgrenser |
| `addon/utekos_techdown.py` | Enkelt navigasjonspanel i Blender |
| `scripts/` | Eksport, tilbakeimport, kontroller, rendering og bygging |
| `web/` | Kode og mal for lokal nettleservisning |
| `build/techdown.blend` | Redigerbar leveransekopi som er åpnet og kontrollert på nytt |
| `build/techdown.glb` | Produktgeometri med innebygde teksturer |
| `build/preview.html` | Selvstendig interaktiv produktvisning |
| `build/*validation.json` | Maskinelle kontrollresultater |
| `.agents/skills/` | Fire nye prosjektspesifikke skills |
| `docs/` | Produktkrav, arbeidsflyt, læring og verifikasjon |

`build/` peker på siste komplette leveranse i `.deliveries/`. Et nytt bygg klargjør alle filene og sjekksummene før denne lenken byttes. Tidligere generasjoner beholdes der, inkludert den første eksporten med kontrollbilder. Kjør render-oppgaven etter et nytt bygg for å lage nye kontrollbilder i gjeldende leveranse.

Genererte leveranser og lokale miljøer er utelatt fra Git. Kilden, kode, referanser og låsefiler versjoneres i prosjektets eget lokale Git-repo. Det er ikke opprettet noen ekstern Git-remote. `npm test` kjører både Python- og OrbitControls-testene; `npm run build` bruker prosjektets låste Python-miljø automatisk.

## Kontroller og begrensninger

Byggingen kontrollerer teksturdata, geometribudsjett, degenererte trekanter, uendrede kildeobjekter, gjenåpnet Blender-leveranse, GLB-standard, innkodede farger og geometri etter tilbakeimport. En mislykket kandidat erstatter ikke forrige komplette leveranse. Kontrollbildene og nettleservisningen brukes i tillegg til å vurdere synlig kvalitet.

Maritime Blue er `#27293D`; logoens oransje er `#b94700`. Lys, stoffreflekser og tone mapping påvirker skjermpikslene. Å endre fargeverdiene i `product.json` alene endrer ikke materialene i Blender.

Modellen er basert på bilder og eksisterende modellarbeid. Fysiske mål og produksjonsmønster er ikke verifisert. Brukerens visuelle produktgodkjenning og eventuell publisering i nettbutikken er egne steg.

Se [arbeidsflyt](docs/workflow.md), [produktkrav](docs/product-contract.md), [læring og kilder](docs/learning.md) og [verifikasjon](docs/verification.md).
