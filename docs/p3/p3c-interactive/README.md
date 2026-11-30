Nyeste ressursoppfølging: [tapsfri overføring og minne](../p3c-resources-2026-11-08/README.md). Tidligere størrelses-/minnetall nedenfor beskriver første prøve.

# Første lokale interaktive parkasprøve

Oppfølging 8. november: [Faktisk Chromium- og berøringskontroll med responsive rettelser](../p3c-browser-2026-11-08/README.md) er nyeste web-evidens. Safari og fysisk mobil er fortsatt ikke kontrollert. Teksten nedenfor bevarer første prøves kontrollgrense fra 7. november.

7. november 2026, Codex. Status: **Til vurdering som teknisk prøve**. Full nettleser-/mobilaksept gjenstår. Bestilt etter at prosjekteier ba om ny logoplassering og videreføring av neste trinn i planen.

`source/studies/techdown-parkas-p3c.blend` viderefører P3b-mekanismen uendret, med korrigert original armlogo. `source/techdown.blend` er fortsatt hovedmodellen i langform. Studien har 273 bilderuter ved 24 fps: åpne glidelåsene, løfte nederdelen innvendig, stramme snoren, fordele formen og lukke glidelåsene. Ingen kropp, hender, ny oppfestet tilstand eller fysisk klessimulering er lagt til.

## Åpne og styre prøven

```sh
.venv/bin/python scripts/project.py serve --animated
```

Åpne <http://127.0.0.1:8769/preview.html>. **Spill av**, **Stopp**, **Langform**, **Parkasmodus** og skyvekontrollen styrer samme eksporterte overgang. Langform reverserer fra gjeldende tid. Ingen automatisk avspilling. Ved redusert bevegelse hopper tilstandsknappene til endene. Visningsknappene inkluderer armlogo; modellen kan roteres og sentreres. Skyvekontrollen er en sekvenskontroll, ikke fri stoffysikk eller kontinuerlig valg av ferdig parkaslengde.

Bygg på nytt med `.venv/bin/python scripts/project.py build-animation`. Leveransen ligger separat i `animation/`; standard `build/` er fortsatt statisk. Hver ny leveranse får egen generasjon, og tidligere verifiserte filer beholdes. HTML laster samme lokale GLB i stedet for en stor innebygget base64-kopi. HTTP-lesing av siste HTML og GLB er kontrollert mot filenes SHA-256.

## Gjennomført kontroll

- Native kilde og leveranse gjenåpnet uten autoexec; produktet er beskyttet. Siste levende Blender MCP-lesing viser P3c, ren fil, bilde 1 og alle 95 produktobjekter identiske med korrigert P3b.
- Faktisk animert GLB tilbakeimportert ved 27 start-, slutt- og mellomruter: 236909 trekanter, null degenererte; største vertexavvik 0.0000466822 modellkoordinater innen den eksplisitte prøvegrensen 0.00025. Dette er ikke en fysisk produksjonstoleranse.
- Faktisk Three.js GLTFLoader og samme tidslinjeklasse sammenlignet med native prøver, også gjentatt og reversert. Største prøveavvik 0.0000330412. Testen bruker plassholderteksturer og beviser geometrioverføring, ikke WebGL-utseende.
- Validator: null feil og advarsler. Originalt 1800 × 2000-logo-RGBA er eksakt, inklusive alfa. Ytterstoffets kodede sRGB er fortsatt `#27293D`, original logo `#b94700`.
- Ruff, 26 Python-tester, 27 JavaScript-tester, nytt statisk hovedbygg og diffkontroll består. Ny animert eksportprofil er eksplisitt; statisk etterbehandling avviser fortsatt animasjoner og morfemål.
- Filstørrelse 63389916 byte, omtrent 60.45 MiB, innen den dokumenterte lokale 64 MiB-prøvegrensen. Nøyaktig sparsom float32-representasjon fjerner unødvendig morph-data uten kvantisering eller endring av teksturer. Filen er fortsatt stor for produksjonsbruk på mobil.

Klippet har én eksportert animasjon på 11.375 sekunder. Blender eksporterer absolutte nøkkeltider `frame / 24`; første nøkkel er 1/24, ikke null. Dette er kontrollert mot faktisk Three.js-innleser.

## Synlig resultat og gjenværende grenser

Native og faktisk animert GLB er rendret med samme nøytrale profil ved langform, løft og parkas, 1600 × 2000. [Native løft](native-lift.png), [GLB løft](glb-lift.png), [native parkas](native-parka.png) og [GLB parkas](glb-parka.png) er visuelt undersøkt parvis. Første kontrollkamera klippet nederkanten; bildene er rendret på nytt med utsnitt beregnet fra hele den evaluerte stillingen, uten å endre produktet. `*-keyframes.json` bekrefter hele produktet innenfor kameraet. Skarpe originalgrafikkbilder finnes i [logoreview](../../reviews/2026-11-07-arm-position/README.md).

Chrome og Safari lastet prøven i faktisk nettleser. Safari viste 92 draw calls, 236909 trekanter og de nye kontrollene. Spill av-klikk aktiverte stoppknappen, men fremdrift ble ikke observert før vindustilgangen falt ut. Siste HTML med utsnittsjusteringer er levert og testet matematisk; full faktisk avspilling, reversering, skyving, navigasjon og mobilbetjening i denne siste HTML-versjonen er **NOT_CHECKED**. Se [nettlesergrense](browser-review.json). Matematisk utsnittskontroll ved 1440 × 900 og smal 390 × 426-kameraflate er ingen mobilgodkjenning.

Neste konkrete handling er full gjennomgang av den siste lokale nettvisningen på skrivebord og mobil, med faktisk avspilling, snuing, skyving og logo-/fargelesbarhet. Deretter kan ressursbruk optimaliseres ut fra observerte behov. Prosjekteiers godkjenning av bevegelse og sluttform gjenstår. Nye `Full`-videoer er registrert som referanser for fire brukstrinn; påkledning og egen oppfestet tilstand må avgrenses som senere oppgaver. P4/P5 og publisering er fortsatt planlagt.

Se [samlet kontrollmanifest](verification.json), [endelig filidentitet](final-artifacts.json), `animation-validation.json`, `three-animation-validation.json`, `tests-final.log` og `build-animation.log`.
