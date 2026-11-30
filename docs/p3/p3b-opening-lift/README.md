# P3b: glidelåsåpning og innvendig løft

Dette er historisk evidens for første prøve. Arbeidsfilen er siden videreutviklet
med [mykere heng og snorstramming](../p3b-drape-cinch/README.md). Første native
prøve er bevart i `../p3b-drape-cinch/before.blend`; hasher og kontrollvideo på
denne siden gjelder den tidligere versjonen.

Bestilt 5. november 2026: «OK. Fortsett planen.» Ansvarlig: Codex.

Første avgrensede prøve skal vise at begge lange glidelåser faktisk kan åpnes,
og at original nederkant kan løftes opp på innsiden. Deretter kan stramming,
stoffordeling og lukking føyes til innen P3b. Menneske/hender, miljø og P3c er
senere arbeid. Eierens forklaring i [P3-grunnlaget](../README.md) styrer mekanismen.

Hovedmodellen og P3a-endestillingene er beskyttet. En P3b-kandidat skal ha egen
native fil; eksisterende geometri, originalgrafikk, materialer og formnøkler
utenfor den nødvendige endringssonen skal sammenlignes før og etter.
Trekantgrensen er fortsatt 237000. Ingen automatisk budsjettøkning inngår.

## Oppstart og kontrollgrense

De lagrede kildehashene matcher siste verifiserte brystlommeleveranse:

- Hovedkilde: `07b1949a7759dfff0b0920bb64df07a3cb0f4a10d0cbd917dbaf217097e5ee7d`.
- P3a: `8c73aaa589e806db33f1d8370ebf93d7b88117224d585b291b16c0eca7fb0456`.

Live MCP svarer ved oppstart med «Broken pipe» / «Not connected to Blender».
CUA får tidsavbrudd ved Blender-vinduet. Eksisterende Blender-prosess bevares;
ingen ukjente ulagrede endringer forkastes. Separat native bakgrunnslesing av
P3a er mulig og rapporterer korrekt fil, 119 sceneobjekter og ren lagret kilde.
Dette var den første oppstartens tilstand. Etter «prøv selv» svarte MCP normalt.
En ren tom scene ble kontrollert, P3a åpnet og live-snapshot sammenlignet uten
avvik før separat P3b-kilde ble opprettet. Ingen kilde eller ukjent arbeid ble
overskrevet under gjenopprettingen.

`inspect_readiness.py` leser P3a uten lagring og skriver `readiness.json` og et
beskyttelsessnapshot. Kartleggingen skal avklare hva som må deles langs
glidelåsene før en åpningsanimasjon kan være reell. Å flytte glidere oppå en
lukket kropp eller interpolere P3a-endestillinger alene oppfyller ikke prøven.

## Prøvens akseptanse

- Begge glidelåskjeder, tilhørende bånd og stoffkant åpnes sammen.
- Original glider, hempe og symbol følger kjeden med bevart utseende.
- Innvendig løft følger original nederkant og tilhørende sømmer, fôr og snor.
- Start, relevante mellomstillinger og slutt inspiseres fra flere vinkler.
- Beskyttede deler og opprinnelige kilder er uendret; null degenererte trekanter.
- Native gjenåpning og relevant statisk eksport kontrolleres. Animert GLB og
  nettavspilling forutsetter senere eksplisitt eksportutvidelse i P3c.

## Resultat av kartleggingen

Native lesing med Blender 5.2.3 LTS er bestått. `readiness.json` viser:

- 93 produktobjekter; kroppen har 30080 vertices i 235 horisontale ringer.
- Kroppens 256 randkanter ligger ved opprinnelig neder-/overkant. Ingen
  glidelåsspalte er bygget i den sammenhengende kroppen.
- Syv raycast-prøver langs hver kjede treffer et lukket kroppspolygon under
  glidelåsen. Prøvene og polygonindeksene er lagret; dette er en lokal kontroll.
- Begge glidelåsbånd har allerede to separate halvdeler med 181 profiler hver.
  De kan derfor beholdes som kilde for adskilt kjedebevegelse.
- Alle 14 objekters eksisterende formnøkler er koordinathashet, og et komplett
  geometri-/UV-/materialsnapshot er lagret i `p3a-before.json`.
- 13440 kroppsvertices ved/over Z 0.995 er identifisert som utgangspunkt for
  beskyttelse. Selve glidelåsåpningen vil kreve en eksplisitt avgrenset sone
  gjennom denne regionen; den gamle P3a-grensen kan ikke kopieres blindt.

Korrekt neste inngrep er en topologisk deling av stoffet langs kjedene i en
separat kandidat, med UV-bevaring og avhengig bevegelse av stoffkant, bånd,
tenner og glidere. Deretter kan et innvendig løft prøves uten å skjule eller
skalere bort nederdelen. Eksisterende tilstandsknapper er ikke en animasjonsrigg.

## Native prøve

`source/studies/techdown-parkas-p3b.blend` er arbeidsfilen for prøven. Åpne den
og spill tidslinjen fra bilde 1 med mellomromstasten. Tidslinjemarkører viser
fasene; gå tilbake til bilde 1 for å spille samme prøve på nytt.

| Bilderute | Tilstand |
| --- | --- |
| 1 | Lukket langform |
| 49 | Begge glidelåser åpne |
| 61 | Innvendig løft starter |
| 157 | Original nederkant løftet til den bevarte innvendige hofteposisjonen |
| 169 | Lukking starter |
| 217–225 | Lukket P3a-standardform |

Sekvensen er 225 bilderuter ved 24 fps. Rotobjektet har to animerte native
egenskaper, `P3b | glidelås åpning` og `P3b | innvendig løft`, og bryteren
`P3b | aktiv`. Egenskapene styres av en redigerbar native action. De opprinnelige
P3a-formkoordinatene er fortsatt lagret; de aktiveres med opprinnelig tilstand
når P3b-bryteren er av. Det er ingen nødvendig skripthandler eller ekstern rigg.

- Kroppen er delt langs kjedene med interpolerte koordinater og UV-er. Alle
  30080 opprinnelige kroppspunkter finnes fortsatt, sammen med nye kantpunkter.
  Innvendig halsfacing har samme deling. Ingen underdel er slettet eller skjult.
- Sømmer som ellers ville brobygget den åpne spalten, stopper nå under båndene.
  Muffen følger frontpanelet. De to innerste bånd-/tannradene følger samme
  deformasjon; de ytre radene blir stående på overdelens yttersider.
- Hver opprinnelige glider, snor, gripehempe og symbol er samlet under en native
  banefølger. Mesh-/kurvedata og materialer er bevart; grafikken er ikke tegnet
  om eller speilet. Baneguider ligger utenfor produktkolleksjonen og GLB.
- Løftet bruker 16 beregnede mellomformer med en avrundet vendefold som flyttes
  oppover i stoffets materialkoordinater. Dette er ikke en enkel lineær
  interpolasjon mellom de to ferdige lengdene. Original nederkant, baklomme,
  fôr og snor følger med innvendig. Sluttkoordinatene matcher P3a-standard.

## Kontroller og leveranser

`native-verification.json` dokumenterer gjenåpning uten autoexec, alle 225
bilderuters geometri og gjentatt/reversert kontroll av tidslinjen. Prøven har
236909 trekanter, null degenererte og 91 igjen til uendret grense 237000.
56 øvrige produktobjekter, materialene, alle gamle endestillingskoordinater og
29692 urørte kroppspolygoners eksakte UV-er er kontrollert bevart.

Elleve undersøkte bilderuter har null funnet overlapp mellom kroppsstoffområder
som ikke er naboer i materialet. Alle bilderuter kontrolleres for degenererte
trekanter; dette er ikke et bevis for kontinuerlig kollisjonsfrihet mellom alle
produktdeler eller en kropp. `construction.json` angir de tillatte endringene.

Hovedbygg er fortsatt langformen. Separate statiske leveranser ligger i
`.deliveries/p3b-open-review/` og `.deliveries/p3b-trial-review/`. Begge består
validator med null feil/advarsler, fargekontroll, native gjenåpning og eksakte
antall/grenser ved reimport. Rapporter er bevart i `open-delivery/` og
`parka-delivery/`, samlet i `delivery-verification.json`.

Faktiske native bilder fra åpning, løft og sluttform er undersøkt sammen med
`glb-open-open-front.png` og `glb-final-parka.png`. Renderinger viser den faktiske
geometrien. Nettleserforsøket med den lokale statiske visningen feilet med
«browser access host is unavailable»; nettleserbetjening og mobil er
`NOT_CHECKED`. HTML eller HTTP-svar er ikke brukt som bevis for rendering.

`ruff check scripts addon tests docs/p3/p3b-opening-lift`, `npm test` (19 Python
og 20 JavaScript), `npm run build` og `git diff --check` er bestått. [Kontrollvideoen](p3b-mechanism-trial.mp4) er ferdig rendret i native Blender
med fast kamera: 640 × 800, 24 fps og 9.375 sekunder. Åtte uendrede nøkkelbilder
er hentet og undersøkt; metadata finnes i `video-verification.json`. Full
UI-avspilling er ikke observert. Videoens kilde er bevart som `video-source.blend`;
nyeste arbeidsfil har i tillegg en styringsretting når P3b er av, uten endring
i den aktive bevegelsen.

## Funn og gjenværende arbeid

Første riggutkast hadde for lange driveruttrykk; Blender begrenser dem til 255
tegn. Det er erstattet av native Follow Path. Den feilende kopien er bevart som
`first-rig-recovery.blend`. Første GLB ga en tangentadvarsel på de nye
femkantene; native trianguleringsmodifikator på kutteflatene løste det uten
ekstra trekanter eller tap av UV-/formnøkkeldata. Den opprinnelige advarselen
er bevart i `first-gltf-warning.json`; siste leveranseporter er grønne.

Dette er en avgrenset teknisk prøve, ikke en ferdig produksjonsanimasjon.
Frontpanelets åpne heng er bevisst kontrollert og fortsatt for stivt til en
endelig demonstrasjon. Naturligere drapering, stoffordeling og eksplisitt
snorstramming er neste P3b-forbedring. Håndkontakt og kropp inngår ikke her.
Åpne kanters polstringstykkelse og skjult konstruksjon er forenklet.

Fysiske mål, materialstrekk/friksjon og kontinuerlig kollisjonsfrihet er ikke
kalibrert. Statisk GLB støtter fortsatt ikke animert nettavspilling; P3c er
ikke startet. Prøven er til vurdering, og hele P3b er fortsatt Pågår.
