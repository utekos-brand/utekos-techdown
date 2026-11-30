# Tapsfri P3c-overføring og minne

8. november 2026, Codex. Status: **Til vurdering**. «ok fortsett» bestilte neste avgrensede planoppgave: tapsfri optimalisering av samme interaktive parkasovergang. Ingen native produkt-, grafikk-, material- eller animasjonsendring inngår.

## Målt resultat

| Måling | Før | Etter | Reduksjon |
| --- | ---: | ---: | ---: |
| GLB-overføring, kodet HTTP-innhold | 63389916 byte | 37569042 byte | 40.7 % |
| ArrayBuffer-lagring i Chromium etter eksplisitt GC | 162457957 byte | 98568626 byte | 39.3 % |
| ArrayBuffer-lagring før/etter grafikkontekst gjenopprettes | 98568626 byte | 98568630 byte | Ingen ny stor buffer beholdt |

Før-/ettermålingen bruker samme Chromium 157.0.8103.38, 1440 × 900, DPR 1, samme data og stillinger. Buffer-målingen kommer fra `Runtime.getHeapUsage.backingStorageSize`, ikke total GPU-/prosessbruk, toppminne eller fysisk mobil. Tall fra den tidligere reviewens `performance.memory` er en annen måling og skal ikke sammenlignes direkte med disse.

GLB-filen på disk er fortsatt 63389916 byte. HTTP-gzip dekodes automatisk til **eksakt samme GLB-bytes** i nettleseren. Ingen vertices, normaler, animasjonsverdier, teksturer eller originalpiksler er kvantisert eller redusert.

## Endringer

`scripts/delivery_transport.py` lager deterministiske gzip-sidefiler for HTML/GLB og verifiserer SHA-256 etter dekomprimering. Den lokale serveren forhandler `Accept-Encoding`, setter `Content-Encoding`, korrekt lengde og `Vary`, og kontrollerer sidefilen mot leveransemanifestet. Gzip-avslag respekteres; feil sidefil gir synlig HTTP-feil. Kunder uten gzip får den opprinnelige filen. Standard lokal kommando og port er uendret.

`web/morph-storage.mjs` lar geometriens CPU-attributter være eksakte, stridede visninger av rendererens eksisterende float32-teksturbuffer. Bounds, raycasting og tidslinjen kan fortsatt lese alle originale verdier; den andre kopien frigjøres. Samme buffer gjenbrukes ved gjenoppretting av grafikkonteksten. GPU-teksturens størrelse, trekkantall og shaderberegning er uendret.

`scripts/bundle_viewer.mjs` kobler dette inn i den faktisk brukte, ferdigbygde Three.js-modulen. Pakken i `node_modules` endres ikke. Koblingen er bundet til modulens nøyaktige SHA-256 og unike innsettingspunkter; bygg feiler hvis modulen endres eller koblingen ikke blir brukt. En Three.js-oppdatering krever dermed gjennomgang av adapteren.

Grafikkonteksttesten avdekket også at det renderte miljølyset forsvant etter tap av konteksten. `web/viewer.js` bygger nå opp samme miljølys på nytt og frigjør midlertidige PMREM-ressurser. Ingen materialalbedo, lysinnstillinger eller eksponering er endret. Den avviste mørke prøven er beholdt i `rejected-restored-parka.png`, med tilhørende kontrollresultat.

## Kontroll

- 15970224 posisjons-/normalkomponenter i 28 faktiske GLTFLoader-geometrier er sammenlignet med `Object.is` før/etter deling. Alle er identiske, inklusive signert null; attributtene peker på samme rendererbuffer. Se `morph-storage-validation.json`.
- [Langform](after-long.png), [løft](after-lift.png), [parkas](after-parka.png) og [gjenopprettet parkas](restored-parka.png) er visuelt undersøkt. Alle RGBA-piksler i de fire kontrollbildene er identiske med tilhørende førbilde. Bildene er hele 1440 × 900-skjermbilder uten omformatering.
- Faktisk nettleser bekrefter 37569042 kodede byte og 63389916 dekodede byte, `Content-Encoding: gzip`, `Vary: Accept-Encoding` og riktig HTML-hash på port 8769. Native leveranse, GLB og alle fire native kilder har uendrede hasher. Tidligere leveransegenerasjon er bevart.
- Frem-/tilbakeavspilling, skyving og rotasjonens datagrunnlag består. Etter faktisk simulert WebGL-konteksttap er både lys, bilde og reversert avspilling kontrollert. Ingen applikasjonsfeil ble observert i sluttprøven.
- Berøringsemulering ved 390 × 844, DPR 2, består avspilling, skyving, retur til langform og logovisning. [Armlogo i siste mobil-emulering](mobile-logo-final.png) er undersøkt. Native grafikk og alfa er uendret; dette er ingen ny fotografisk fargekalibrering.
- Ruff, 31 Python-/30 JavaScript-tester, nytt statisk hovedbygg og diffkontroll består. Nye tester dekker ekte HTTP-forhandling, eksakt gzip-dekoding, HEAD, eksplisitt gzip-avslag og feil sidefil, samt eksakte morph-verdier, CPU-bounds og ny pakking. Den statiske hovedvisningen er kontrollert i faktisk nettleser med innebygget modell, 235695 trekanter og skjult animasjonspanel.

Den første minneprøven traff ikke modulen som faktisk ble bundlet og ga ingen reduksjon; den er avløst av den verifiserte koblingen. En foreslått oppdeling i statiske/bevegelige regioner ga ingen tapsfri gevinst i profilen og er ikke implementert. Ingen av disse prøvene endret produktet.

## Leveranse og neste handling

Åpne <http://127.0.0.1:8769/preview.html>. `scripts/project.py serve --animated` bruker komprimert overføring automatisk når klienten støtter gzip. `build-animation` inkluderer kontroll av delt morfelagring, gzip og nye sjekksummer. Den statiske serveren er fortsatt på port 8766.

Se [samlet manifest](verification.json), [leveranseidentitet](delivery.json), `transport.json`, `browser-before.json`, `browser-final.json`, `browser-final-mobile.json`, `pixel-comparison.json`, `tests.log`, `ruff.log` og `static-build.log`.

**Aktuell Safari, fysisk telefon, batteri/temperatur og reelt mobilnett er ikke kontrollert.** Gzip reduserer trafikk, men dokumenterer ikke en bestemt nedlastingstid eller at alle mobiler har tilstrekkelig minne. Nettleseremulering og eksakte kontrollbilder erstatter ikke prosjekteiers visuelle sluttgodkjenning. Neste konkrete handling er Safari-gjennomgang av samme siste leveranse og deretter fysisk mobil før produksjonsintegrasjon. Ingen ny oppfestet-/påkledningsanimasjon, miljø eller ekstern publisering er startet.
