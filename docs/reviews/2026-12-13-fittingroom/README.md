# Utekos Fittingroom

13. desember 2026 · Codex · P3 · Til vurdering

Kunden velger høyde, kan justere figur og hudtone og kan sammenligne to plagg i samme målestokk. Ved 165, 175 og 185 cm viser guiden begge størrelsene. Under 155 cm gis ingen størrelsesanbefaling. En lukket jakke som ligger flatt, kan brukes til å finne nærmeste brystbredde. Ved lik avstand tilbys begge størrelsene. For eksempel gir 61 cm både Stor og Større.

Høyde, utseende og egne mål behandles i fanen og forsvinner ved omlasting. Den eneste utgående kundelenken åpner valgt Shopify-variant. Ingen profil, kamera, analyseverktøy eller lagring av kroppsmål er lagt til. Seks uendrede produktfoto viser plagget i bruk.

## Passform · 13. desember, siste lokale oppdatering

[Passform og kontrollbilder](passform.md) viser hvordan størrelsen og figurens mål nå styrer stoffet i tre soner. Dette erstatter den tidligere enkle tilpasningen av silhuetten. Høydeguiden og sammenligning av flat jakkebredde er fortsatt separate.

## Personlig figur og R12 · 13. desember, første utgave

Åpne «Lag din egen figur». [Min figur](r12-figur.png) har basisplagg, justerbar høyde, hudtone og egne omkretser for bryst, midje og hofter. Tre startformer kan tilpasses videre. Målene styrer elliptiske tverrsnitt i basisfiguren. Vekt er utelatt fordi den ikke angir hvor omkretsen fordeler seg. «Med TechDown» gir en begrenset visuell tilpasning av silhuetten. Verken stofftrykk, elastisitet eller plass til flere lag er beregnet. Forslag til størrelse følger fortsatt høyden. Basisfiguren og mannekengen i bevegelse bruker ulike kroppsmasker. Proporsjonene kan avvike, særlig ved ytterverdier.

Ved bytte mellom langform og parkas spilles [bildene 1–273 fra R12](r12-bevegelse.png) i valgt retning. Ved redusert bevegelse kreves eksplisitt avspilling. Det er mulig å pause, spole, snu retningen og [sammenligne to størrelser](r12-omstilling.png). Underveis måles ryggen på modellens formnøkler før størrelsesgradering. De raske, statiske endestillingene brukes ved oppstart og etter avspilling. Lys og kontrast kan endre seg litt ved byttet. Ekstra Studio-sekvenser etter bilde 273 er utenfor denne omstillingen.

Lokal rute bruker Studios eksisterende `/liten-eee51129e492.bin` på 30,9 MB, hentet ved første avspilling. Publisering bare av undermappen vil kreve at masterfilen finnes i roten. Den separate webpakken inneholder også en egen kopi og kan brukes med en statisk webserver. Enkeltfilen har alle ressursene innebygd. Sjekksummene for master, statiske modeller og produktdata er uendret. Nettstedets byggmanifest ligger i `.deliveries/fittingroom-DHt6PU/` og det selvstendige bygget i `.deliveries/fittingroom-GVC5zX/`.

51 Python-tester og 75 Node-tester besto. Ruff godkjent. Begge GLB-filer hadde null feil og advarsler. I WebKit 26.5 på 390 × 844 og Chrome 159.0.8154.58 på 1240 × 820 ble mellomstillinger kontrollert, inkludert en visuell kontroll av plagget og pikselkontroller ved bilde 3, 65, 115, 182 og 230. Ved bilde 173 ble begge størrelsesparene kontrollert. Chrome spilte også av enkeltfilen uten nettforespørsler. Kontrollert med 320 × 568 og 844 × 390, reduserte bevegelser, bortfall av masterfil og nullstilling ved omlasting. Ingen fysisk mobiltest eller offentlig publisering. Neste steg er å sammenligne med faktiske personer og plagg og kontrollere minnebruk på mobil før lansering.

## Kamera og lys · 13. desember, lokal oppdatering

Velg «Kamera og lys» nederst til venstre. «Til størrelser» beholder utsnittet og lyset. Dra for å rotere eller vippe bildet. Bruk musehjulet eller to fingre for zoom fra 1× til 6×. Piltaster, pluss, minus og Home fungerer med fokus på modellen. Kamerahøyde er høyden på midten av bildet ved figuren. Positiv vinkel ser ned på plagget. Velg automatisk rotasjon med 4–60 sekunder per runde. Dra for å stoppe.

Utsnittene følger modellen ved størrelsesbytte. Begge plagg vises i separate bildefelt med samme ortografiske kamera, målestokk og siktehøyde. Linjalen skjules ved vipping, forskjøvet utsnitt, zoom og sammenligning. Seks lysoppsett bruker tre retningslys og omgivelseslys. De er tilpasset prøverommet. Opprinnelig lysoppsett er standard. Bildene viser [ermet](kamera-erme.png), [kveldssol](kamera-lys.png) og [sammenligning](kamera-sammenligning.png).

Codex testet nettversjonen og enkeltfilen i Chrome 159.0.8154.58 og enkeltfilen i WebKit 26.5. Skjermbredder i Chrome var 320, 390, 844, 1024, 1280 og 1350 piksler. WebKit ble testet ved 390 × 844. Kontrollene omfattet emulert tofingerzoom i Chrome, musehjul, dra, tastatur, rotasjon, utsnitt, lys, lengde, størrelser, galleri og simulert tap av WebGL. Lysvalgene og hver skyver for lys ga synlige bildeendringer i Chrome. Etter første kontroll ble det satt av plass til etikettene under figurene og nærbildene ble utvidet bak verktøylinjen. Ny visuell kontroll viste fri plass over etikettene.

51 Python-tester, 73 Node-tester, Ruff og grunnbygg bestått. Begge GLB-filene har uendret SHA-256, null feil og null advarsler. Verifiserte alle åtte kombinasjoner med `scripts/verify_fittingroom.mjs`. Lokalt bygg i `.deliveries/fittingroom-Kxscpg/`. Enkeltfilens SHA-256 er `8a183986166783806274c60902bb455e8328f759e2958b9dee5d7695b212ee47`. De 16 filene i webpakken samsvarer med byggmanifestet. Test på fysisk telefon og eiers visuelle vurdering gjenstår. Tidligere delt nettkopi gjelder forrige versjon.

## Lokal rute på Studio-nettstedet · 13. desember

`npm run fittingroom:site` bygger og validerer modellene, kontrollerer plaggmålene og legger den statiske visningen i `site/fittingroom/`. Kjør `npm run fittingroom:preview` for [lokal visning](http://127.0.0.1:8795/fittingroom/). Kommandoene publiserer ingenting. Adressene til alle nødvendige filer starter i samme mappe på eget domene. Den tidligere Google Storage-lenken var en tidsbegrenset test av én enkeltfil. Den inngår ikke i rutens drift.

Codex kontrollerte 16 filer mot manifestet i `.deliveries/fittingroom-jrDiBl/`. Chrome 159 og WebKit 26.5 viste begge lengder og galleriet uten eksterne forespørsler. Kontrollerte også at filene lastes når serveren leverer HTML direkte på en adresse uten avsluttende skråstrek. Begge GLB-filene har samme kontrollsummer som i kamerautgaven. Ruff og alle 124 testene besto. Ingen offentlig endring.

Ved kontroll av den offentlige tabellen 13. desember var rygglengdene for Middels og Stor 162 og 166 cm, mot 160 og 162 i prøverommet. Brystbredden for Større var 61 mot 64 cm. Tabellen viste 78/82/87/92 cm for ermer, prøverommet 83/89/92/96 cm fra midt bak. Kontroller målepunktene og avklar offentlig bruk før lansering.

## Tilgang 13. desember før kameraoppdateringen

På [butikkens forhåndsvisning](https://preview.utekos.no/handlehjelp/proverom#proverom) ga «Vis i 3D» meldingen «3D-visningen er klar». Uten innlogging ble forespørselen sendt til Vercel. Både `utekos.no/handlehjelp/proverom` og `blender.utekos.no/fittingroom/` svarte 404.

Den separate Fittingroom-filen er prøvd med tidsbegrenset tilgang. Nettleseren viste Middels og Stor ved 172 cm. Filen fra nett hadde samme SHA-256 som den lokale kopien. Uten signatur svarte tjenesten 403. QR-koden ble lest tilbake og kontrollert mot adressen. Tilgangen utløper 13. desember kl. 22.41 norsk tid. Lenken og QR-koden holdes utenfor versjonskontroll.

[Offentlig tabell for TechDown](https://utekos.no/handlehjelp/storrelsesguide#tech-down-measurements) viser 162 cm for Middels og 166 cm for Stor. Den separate Fittingroom-utgaven bruker de interne målene 160 og 162 cm. Liten og Større har samme lengder i begge kilder.

## Modell og mål

[Interne målinger og komponentkrav](../../../references/maal/techdown-storrelser.json) styrer begge visningene. Ingen fabrikktabell er mottatt. De siste interne rygglengdene er brukt der tidligere kilder avviker. Avstem størrelsestabellen i butikken før offentlig lansering.

| Størrelse | Rygg langform | Rygg parkas | Bredde flatt | Erme fra midt bak | Muffehøyde | Fyll |
| --- | --- | --- | --- | --- | --- | --- |
| Liten | 152 cm | 103 cm | 54 cm | 83 cm | 14 cm | 520 g |
| Middels | 160 cm | 114 cm | 56 cm | 89 cm | 14 cm | 620 g |
| Stor | 162 cm | 116 cm | 58 cm | 92 cm | 15 cm | 720 g |
| Større | 170 cm | 118 cm | 64 cm | 96 cm | 15 cm | 820 g |

Nettvisningen bruker bilde 1 og 273 fra R12, `liten-eee51129e492.bin`. De større plaggene er gradert fra Liten. Hette, erme, bryst, nedre vidde og lengde har egne forholdstall. Riggen flytter 19 delobjekter ved armmerket og fire glidelåshemper som grupper i original størrelse. Stor og Større deler muffebredde. Absolutt muffebredde er foreløpig avledet. Høyden er kontrollert som loddrett spenn i modellen. Fysisk sømbue og stofftykkelse er ikke verifisert. Fyllvekt er registrert og gir ingen beregnet fylde.

Lengdekontrollen måler fra oppgitt nakkepunkt til underkant av kroppspanelet i 3D. Bryst og erme i tabellen kommer fra de flate plaggmålene. Figuren er en stilisert mannekeng. Bygning og hudtone er visuelle valg. Størrelsesguiden følger høyde og separat sammenligning med egen jakke. Den beregner ikke trykk eller bevegelsesrom. Langform henger utstrakt, også når den går forbi føttene.

## Lokal bygging

Kjør `npm run fittingroom` i prosjektet. Den siste linjen angir en ny mappe `public`. Sett `PUBLIC` i skallet til den stien. Webutgaven kan serveres i egen undermappe med avsluttende skråstrek og relative adresser. Bruk tilgangskontroll ved privat nettesting. Robots-direktivet hindrer ikke direkte tilgang. Utviklingsserveren er bundet til 127.0.0.1.

```sh
node scripts/verify_fittingroom.mjs "$PUBLIC"
node scripts/fittingroom_offline.mjs "$PUBLIC"
node scripts/fittingroom_lens.mjs "$PUBLIC"
```

Bare innholdet i `public` hører til webpakken. Test-HTML, valideringsrapporter og Lens Studio-filer ligger separat. Nettpakken bruker to selvstendige GLB-filer med Meshopt og WebP. Ved filfeil eller manglende 3D-støtte vises produktfoto, plaggmål og størrelseslenke.

## Kontroll

- 51 Python-tester og 70 Node-tester bestått. Ruff godkjent. Separat `npm run build` for grunnprosjektet ga godkjent eksport, materialfarger og gjenimport.
- To webfiler og åtte plaggfiler for Lens Studio med null glTF-feil og null advarsler. Filhashene for nettleveransen og dimensjonene i de åtte kombinasjonene er kontrollert. [Åtte plagg](lens-assets.png).
- Chromium ved 320, 390, 844, 1024 og 1440 piksler og WebKit ved 390 × 844. Både skjermbredde, sammenligning, tastatur, galleri, høydegrenser og valg av variant ble kontrollert i Chromium. [Mobil](wk.png) og [sammenligning uten nett](offline.png).
- Alle fire variantlenker svarte 200 og viste riktig størrelse i butikk. Hurtig bytte etter ankomst, handlekurv og kjøp inngikk ikke i testen. Se [tidligere observasjon om raskt bytte](../../../lens-studio/shopping/README.md).
- Visuell godkjenning fra prosjekteier, sammenligning mot personer i de fire fysiske plaggene og prøving på faktiske telefoner gjenstår. Ingen offentlig publisering, endring i aktiv master, film, butikk eller kampanje.

## Kanaler ved første kontroll

Senere ble WebAR deaktivert, katalogen opprettet og fire produkter merket i en egen, privat [Shopping Lens](../2026-12-13-shopping-lens/README.md).

Snap viste en eksisterende Utekos TechDown til vurdering med synlighet Public. Valget var låst ved kontrollen. En separat WebAR-versjon sto som Published. Ingen ny innsending. Det er ikke fastslått at Snap behandler samme fil som den eldre lokale Lens-pakken. [Synlighetsvalg hos Snap](https://docs.lensstudio.com/publish/submit-and-review/lens-visibility-settings).

For [Shopping Lens](https://docs.lensstudio.com/resources/examples/surface-objects) viste de tilgjengelige Snap-tilkoblingene ingen katalog for Kelc AS. Fire tilstander ble testet lokalt, med ukjent produkt og feilformatert hendelse som negative tester. Import, tilordning, pakket størrelse, test og godkjenning av en ny katalogutgave i Lens Studio gjenstår.

De fire variantene i Shopify samsvarte med Meta-katalogen og var publisert, kvalifisert og på lager ved kontroll. Dette gjelder produktene. Prøverommet og eventuell annonsering er egne publiseringsvalg.
