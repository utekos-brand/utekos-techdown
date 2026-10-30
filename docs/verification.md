# Verifikasjon

Kontrollert lokalt 31. oktober 2026. Dette dokumentet skiller maskinelle resultater fra visuell vurdering og brukerens produktgodkjenning.

## Gjennomførte kontroller

| Kontroll | Observert resultat |
| --- | --- |
| Blender-runtime | 5.2.3 LTS, protokoll 15, MCP-tillegg 1.8, telemetri av |
| Kildekopi | SHA-256 identisk med opprinnelig v6: 6f5b6be7afc9ddcd20e1bb49d63f4c04306251f2b8d4802fe1f7c0da0edf9f02 |
| Vedlagte referanser | Kopier stemmer med manifestets SHA-256 |
| Native inspeksjon | 74 geometriobjekter, 209680 trekanter, 0 degenererte trekanter |
| Beskyttet kilde | Uendret snapshot før/etter eksport |
| Native leveranse | Åpnet på nytt, samme produkt-snapshot og tilgjengelige teksturdata |
| GLB Validator | 0 feil, 0 advarsler |
| GLB tilbakeimport | Samme 74 geometriobjekter og 209680 trekanter; største grenseavvik 0.0 |
| Materialverdier | Stoffets teksturmedian/flate faktor tilsvarer RGB 39,41,61; logoens opake piksler RGB 185,71,0; alfa BLEND |
| Native rendering | Fire kontrollbilder generert: front, bakside, skulder og baklomme |
| Blender-panel | FRONT, BACK, SHOULDER, POCKET og CENTER returnerte FINISHED; 0 endrede produktobjekter |
| VS Code-konfigurasjon | Workspace/settings/tasks/extensions er gyldig JSON; Python, Pylance og Ruff installert |
| Prosjekt-skills | Nøyaktig fire; gyldige navn/beskrivelser; under 500 linjer; interne kildelenker finnes; registrert i AGENTS.md |
| Safari | Modellen lastet og tegnet; hele produktet og skulderknappen kontrollert visuelt; 390 × 844 viser hele produktet og alle knapper |

De maskinelle byggresultatene ligger i build/export-validation.json, build/reimport-validation.json, build/color-validation.json, build/gltf-validation.json og build/checksums.json. Kontrollbildene heter build/review-*.png. Gjenta kontroller etter en relevant kilde- eller kodeendring.

## Kvalitetsgjennomgang

Forenklingsgjennomgangen brukte tre separate perspektiver. Resultatet ble felles visningsliste i tillegget, fortløpende beregning av geometrigrenser, materialcache innen hvert snapshot og tegning ved faktiske visningsendringer. Ingen geometriforandring inngikk.

Compound Engineering-kodegjennomgangen fullførte med ni perspektiver og en uavhengig validering av tre funn. Kvitteringen er lagret i [reviews/2026-10-31-project-review.json](reviews/2026-10-31-project-review.json). Alle tre er rettet: npm-kommandoene bruker låst Python-miljø, hele leveransen byttes via én lenke, og visningsknappene tømmer gammel rotasjons-/panbevegelse før de stiller kameraet. Ingen berettigede funn er utsatt.

Sluttkjøringen består: 19 Python-tester og 20 OrbitControls-integrasjonstester. Testene dekker blant annet fargeavvik, endret alfa, uventet fargemultiplikator, feil/avbrudd før og etter leveransebytte, migrering, alternativ kilde, og alle fem visninger etter rotasjon og flytting. Feilene i leveransebytte og visningsinerti ble reprodusert før rettingen. Build er også kjørt gjennom npm fra et skall uten aktivert virtuelt miljø, med alle Blender-/GLB-/fargekontroller bestått.

## Bevisgrenser

VS Code-vinduet ble inspisert, og prosjektfilen/oppgavene er kontrollert. Brukeren arbeidet samtidig i programmets innstillinger, så det eksisterende arbeidsområdet ble ikke byttet. Prosjektet kan åpnes med TechDown.code-workspace; selve kjøreoppgavene verifiseres også ved deres tilsvarende CLI-kommandoer.

Safari-kontrollen er en desktop-nettleser med smal viewport, ikke en test på fysisk telefon. Kildealbedo er kontrollert uavhengig av visningslys; ingen skjerm-/stoffprøvekalibrering er påstått. Fysisk passform, produktmål, ny visuell sluttgodkjenning og publisering i nettbutikken inngår ikke som bekreftede resultater.

Direkte filåpning av siste HTML i Safari gav tom side. Det er ikke fastslått om dette skyldes lokalfiltilgang eller en annen nettlesertilstand. Senere UI-kontroll fikk gjentatte `timeoutReached` fra Computer Use-serveren, også etter ny økt. Den dokumenterte standarden er derfor lokal HTTP-visning. Denne ble kontrollert visuelt før den siste rettingen av kamerainerti; siste generasjons HTTP-innhold og SHA-256 er kontrollert separat, og kameraendringen er kontrollert med installert OrbitControls i 20 tester. Det hevdes ikke en vellykket siste visuell gjenåpning eller test av alle nettlesere.

Ingen ekstra operativ overvåking er nødvendig: prosjektet lager lokale artefakter og har ingen produksjonsendring eller automatisk publisering.
