# Mannekeng og oppjustert modus

2. desember 2026, Claude. Status: **Til vurdering.** Leveransen følger prosjekteiers standard: modellen skal bruke hender og kropp naturlig i bevegelsene. Prosjekteier valgte nøytral mannekeng og godkjente MPFB. Etter «Ja, gå videre» er hele plagget festet til skjelettet, slik at kroppen kan bøye seg. Eksporten og nettviseren er også utvidet for skjelett. Visuell godkjenning gjenstår.

Grunnlag: [oppjustert modus i mekanismen](../../p3/omvrenging-mekanisme.md#oppjustert-modus).

## Filer

| Fil | Innhold |
| --- | --- |
| `source/studies/techdown-parkas-liten-figur.blend` | Omvrengingsstudien med mannekengen tilpasset plaggets innside. Plagget er uendret. |
| `source/studies/techdown-parkas-liten-oppjustert.blend` | Som over, pluss oppjustert modus i bilde 400–520. Hele plagget er festet til skjelettet. |
| `figur_lag.py` | Fase 1: lager mannekengen med MPFB i en tom scene. |
| `figur_tilpass.py` | Fase 2: henter mannekengen inn og tilpasser den plagget. Skuldrene har ekstra plass. |
| `bygg_oppjustert.py` | Former, vekter, kroppsbevegelse, hender og tidslinje for oppjustert modus. |
| `bygg-rapport.json`, `gjenaapning.json` | Byggekontroller og gjenåpning uten skript. |
| [Kontrollvideo](oppjustert-kontroll.mp4) | Bilde 395–520 forfra, skrått forfra og fra siden. |
| [Nøkkelbilder](oppjustert-noekkelbilder.jpg) | Bilde 412, 440, 455, 478 og 505 fra de samme tre vinklene. |
| [Mannekengen i plagget](mannekeng-tilpasning.jpg) | Langform med og uten plagg, åpen front, løft og parkas. Arbeidet før kroppsbøy. |

## Mannekengen

- **Kilde:** MPFB 2.0.18 fra extensions.blender.org. Kontrollsummen stemte.
  - Programmet er installert i prosjektets egen Blender-konfigurasjon `.tools/blender-user`, som holdes utenfor git. Brukerens vanlige Blender-oppsett er uendret.
  - Programmet er GPL. Figurdelene er CC0 eller CC-BY.
  - Figuren er lagret i .blend-filen og trenger ikke MPFB for å vises.
- **Kropp og skjelett:** kjønnsnøytral og slank, med glatt hode uten ansikt og matt grått materiale.
  - Skjelettet er MPFBs `game_engine` med 53 bein, inkludert fingre.
  - Figuren er 1,83 m. Nakkebunnen står mot kragen og anklene ved langformens nederkant.
  - Hvert punkt har høyst fire beinvekter, som i glTF og three.js. 608 av 13 380 punkter er normert om.
- **Tilpasning:** armene er lagt i ermene og beina samlet med IK, og stillingen er gjort til hvilestilling.
  - Der kroppen ellers ville stukket gjennom plagget, er den trukket lokalt inn mot sitt eget bein, med plass til polstringen.
  - Skuldrene har 2,8 cm ekstra plass, så de ikke stikker gjennom ermet når armene løftes.
- **To faser:** MPFB lager figuren ti ganger for stor når egne kroppsmål settes inne i studiefilen. I en tom scene er skalaen riktig.

## Oppjustert modus

Rotobjektet har to egenskaper, `Oppjustert | løft` og `Oppjustert | snor`. De driver formnøklene `Oppjustert | løft 01–08/08` og `Oppjustert | snor` på plaggdelene. Skjelettet styrer kroppen og hendene.

| Bilde | Bevegelse |
| --- | --- |
| 400–416 | Ryggen bøyer seg lett fram, og hoftene går litt bak og ned. Hendene går ned til sidene og griper stoffet like under livkanalen (z 0,883). Fingrene lukker seg. |
| 415–455 | Kroppen retter seg opp mens nederdelen løftes 25 cm. Rygglengden går fra 152 til 127 cm. Overdelen over kanalen faller ut over snoren som en myk pose. |
| 455–468 | Venstre hånd holder. Høyre hånd går til snorløkka på brukerens høyre side. |
| 468–488 | Overkroppen og hodet vrir seg mot snoren, og høyre hånd trekker snoren ut. Kanalen strammes 12 %, og stillingen holder. |
| 490–518 | Fingrene åpner seg, armene går tilbake, og kroppen står rett. Plagget blir værende oppjustert. |

Slik henger det sammen:

- **Hele plagget følger kroppen.** Hovedpanelene (kropp, ermer, mansjetter og hette) har vekter etter sone:
  - Nederdelen henger fra bekkenet og følger lårene litt mot kneet.
  - Overkroppen følger ryggraden trinnvis, og hetta følger hodet.
  - Ermene får vektene fra mannekengens arm.
  - Over brysthøyde (z 1,30–1,42) overtar vektene til kroppen rett under. Kragen følger nakken, ikke hodet.
  - Vektene er glattet i rommet på tvers av raglansømmen (σ 2,5 cm), så sømmen ikke får en kant.
- **Harde beslag følger stivt.** Dette gjelder avfasede beslag (snorlåser, hettefliken, sidesnorens lås, glidelåsvognene på brystlommene) og glidelåshemper. De følger kroppen med nøkkelbilder, så den lokale geometrien er uendret.
- **Mindre deler arver vektene fra panelet de sitter på.** Dette gjelder sømmer, snorer, lommer og glidelåser. Ermedeler arver fra ermet på samme side og hettedeler fra hetta. Delen bruker nærmeste punkt på den siden av panelet den sitter på, ikke kragens innside.
- **45 kurver er gjort om til masker.** Dette gjelder sømmer, snorer og kantbånd.
  - Kurver kan ikke ha vektgrupper i Blender. Den samme bøyen kan heller ikke gjengis eksakt med hud i GLB.
  - Geometrien i bilde 1 er den samme.
  - Bevegelsen i bilde 1–520 ligger i 1 552 poseformer. Største avvik mellom formene er 0,0497 mm, innenfor eksportkravet på 0,05 mm.
  - Originalkurvene ligger i samlingen `Oppjustert | kildekurver | ikke i GLB`.
  - Logoen, merket og merkekanten er ikke gjort om. De følger armen stivt med nøkkelbilder, så logolåsen er intakt.
- **Glidelåsbanene følger et gitter.** Banene (ikke i GLB) deformeres av et gitter med samme vekter, så glidelåsvognene følger kroppen.
- **Hender og bein styres med IK.** Kragebeinet hjelper bare litt. Føttene står på gulvet med IK på leggene.
- **Bilde 1–345 er omstillingen fra omvrengingsstudien.** Mannekengen står i hvilestilling. Omvrengingens løft og snor nullstilles i bilde 400.
- **Teknisk merknad:** nye animasjonskurver på rotobjektet evalueres ikke av `frame_set` i samme Blender-økt. Skriptet merker objektet for ny evaluering og kontrollerer at løftet faktisk virker før formene samples.

## Kontroller

| Kontroll | Resultat |
| --- | --- |
| Kildefiler | Figurstudien og omvrengingsstudien er uendret (SHA-256). |
| Logolås | Merket, logoen og merkekanten er identiske i bilde 1 (`references/identity-lock.json`). |
| Plagget i bilde 1 | Festet til skjelettet avviker høyst 0,36 µm i hvilestilling. Det er tallstøy. Bare rotobjektet har nye egenskaper. |
| Gjenåpning uten skript | Ingen ugyldige drivere eller modifikatorer. Alle fire IK-begrensninger er gyldige. Høyre hånd når snoren (0,03 mm i bilde 478). |
| Rygglengde | 152 / 103 / 103 / 80 cm i bilde 1 / 157 / 273 / 345, som før. 127 cm oppjustert (bilde 455 og 520). I bilde 480 måles 128 cm fordi overkroppen er vridd. |
| Gjennomstikking | Knær, bein og skuldertopp stikker ikke gjennom i bildene 400–520. Kontrollert med måling og nærbilder. Hendene er synlige der de griper utenpå stoffet. |
| Deler på flaten | Sømmer og mansjettkanter ligger høyst 1,9 mm fra panelet sitt i bildene 440–510. |
| Vekter | Ingen hudmaske har mer enn fire påvirkninger eller vektsum ulik 1. Kontrollen ligger i byggeskriptet. |
| Degenererte trekanter | 0 i studien og i GLB. |

## Nettviseren

Lokal gjennomgang: `uv run --locked python scripts/project.py serve --animated` → http://127.0.0.1:8769/preview.html. Leveransen `.deliveries/delivery-aa7a09a1b03a4cb2a68c8bdfc8c62db4` ble bygget med `build-animation --source source/studies/techdown-parkas-liten-oppjustert.blend`. Den forrige leveransen er beholdt.

- **Ny kontroll «Oppjustert modus»:** knappen «Vis oppjustert» og en egen glidebryter for bilde 400–520.
  - Omstillingens glidebryter, «Spill av» og rygglengden gjelder fortsatt bare bilde 1–345.
- **Modusguiden:** «Oppjustert» og «Oppjustert → langform» bruker nå den ekte animasjonen.
  - Det illustrerte ryggløftet er fjernet. Grepene sitter på sidene og ved sidesnoren.
  - «Stram livet i langform» er beholdt.
  - Ruter som krever bilde 400–520, vises bare når modellen har dem.
- **Eksport:** skjelettet bakes som et eget armatur med 53 bein uten IK. Plaggdelene og mannekengen eksporteres med hud (høyst fire påvirkninger per punkt) og formnøkler.
  - Formene samples i hvilestilling, så huden legger kroppsbevegelsen oppå, slik som i Blender.
  - Tapsfri meshopt-pakking dekker nå også sparse formvektorer og animasjonsspor. Hver pakket blokk dekodes og sammenlignes byte for byte.
- **Kontrollert i nettleser:** i skrivebordsvisning (800 × 943) ble oppjustert spilt av. Rygglengden gikk fra 152 via 137 til 127 cm, og trinnteksten fulgte bevegelsen.
  - I mobilvisning (375 × 812) ble guideruten «Oppjustert» åpnet og sidegrepet dratt opp.
  - Fysisk telefon er ikke testet.

| Leveransekontroll | Resultat |
| --- | --- |
| glTF Validator | 0 feil, 0 advarsler. |
| Filstørrelse | 61,4 MB, under budsjettet på 64 MiB. |
| Blender-gjenimport, 55 bilder (1–520) | Største avvik 0,049 mm. Kravet er 0,25 mm. 235 110 produkttrekanter, 0 degenererte. |
| Three.js GLTFLoader, 26 bilder | Største avvik 0,045 mm, også ved spoling fram og tilbake. |
| Rygglengde 80–152 cm i viseren | 73 lengder består. Søket er begrenset til omstillingen. |
| Formnøkkellagring | Alle komponenter er like etter deling. |

Skjulte feil som ble funnet og rettet underveis:

- **Speilede glidelåsdeler delte maskedata.** Vekter for begge sider havnet derfor i samme data. Delene har nå egne data.
- **Avfasingen på hettas justeringsflik** hadde mikrotrekanter som tallstøy fra hud gjorde degenererte. Harde beslag og glidelåshemper følger nå stivt.
- **Blender-importøren flytter animerte hudmasker** til et nytt objekt. Kildenavnet ligger derfor også på maskedataene.
- **glTF-klippets varighet er float32.** Avspilling til bilde 520 stoppet derfor aldri. Sluttmålet klemmes nå til varigheten.

## Begrensninger

- **Skulderstoffet presses sammen** når hendene holder i livet med albuene ut (armen løftes 28–43°).
  - Overflaten blir flekkete, og overarmen kan se kraftig ut.
  - Årsaken er lineær skinning, den samme metoden three.js bruker. Det er ikke stoffsimulering.
  - Volumbevarende skinning ville ikke samsvart med nettviseren.
- **Ingen kollisjon:** formene er beregnet, ikke simulert.
  - Snorstrammingen er en visuell innsnevring, ikke kalibrert mot målt omkrets.
  - Hendene skjules delvis under posen når de holder i livet.
- **Kurvene er nå masker.** Formene følger tidslinjen med nøkkelbilder. De følger ikke lenger rotegenskapene direkte hvis noen endrer dem for hånd.
- **Mannekengen er stilisert:** den er tilpasset plagget lokalt og er ikke et mål på en virkelig kropp.
