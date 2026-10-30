# Læring og kilder

Kontrollert 31. oktober 2026. Oppsummeringene beskriver hva vi bruker i dette lokale prosjektet. Utviklerhåndboken inneholder også interne og fremtidige løsninger; sidenes eksistens beviser ikke støtte i installert Blender.

## Prosjekt og API

[Prosjektarkitekturen](https://developer.blender.org/docs/features/project_system/architecture/) beskriver BlenderProject, tilgang via lese-/skrivefunksjoner og TOML-basert prosjektdata. [Blender 5.3-notatene](https://developer.blender.org/docs/release_notes/5.3/core/) plasserer det nye prosjektsystemet i 5.3. Lokal kjøring viste Blender 5.2.3 LTS og ingen bpy.types.BlenderProject. Vi bruker derfor Git, en vanlig prosjektmappe, relative filstier og VS Code-workspace. En senere oppgradering kan vurderes separat.

Context7 ble brukt til å finne `/websites/blender_api` og slå opp Panel og RegionView3D. Indeksen viste 4.2/4.5-versjoner; faktisk kompatibilitet er testet i installert 5.2.3. [RegionView3D](https://docs.blender.org/api/current/bpy.types.RegionView3D.html) har eget dreiepunkt, avstand og rotasjon. Dette brukes til å sentrere modellen uten å transformere plaggobjektene. Live-testen viste at alle fem operatorene fullførte uten endrede produktobjekter.

[VS Code-veiledningen](https://developer.blender.org/docs/handbook/development_environments/vscode/) inkluderer utvikling av Blender-kjernen. [Python-tillegg i VS Code](https://developer.blender.org/docs/handbook/extensions/addon_dev_vscode/) og [VS Code Tasks](https://code.visualstudio.com/docs/debugtest/tasks) er mer direkte relevante for vårt prosjekt. Vi bruker prosessoppgaver med argumentlister, slik at filstier med mellomrom behandles riktig.

[Navigering i kildekoden](https://developer.blender.org/docs/handbook/new_developers/navigate_code/) gir en vei fra synlige operatorer og egenskaper til implementasjonen. [Code Layout](https://developer.blender.org/docs/features/code_layout/) er et orienteringskart, mens [Blenlib Functions](https://developer.blender.org/docs/features/core/blenlib/functions/) handler om C++-funksjonsobjekter. Disse gir bakgrunn ved feilsøking; de erstatter ikke bpy-API-en. [Utvikler-FAQ](https://developer.blender.org/docs/handbook/new_developers/faq/) underbygger Python til verktøy og grensesnitt, og minner om å finne første reelle feil i en logg.

## Geometri og assets

[Attributes](https://developer.blender.org/docs/features/objects/attributes/) beskriver navngitte data på geometriens domener. Vi viderefører UV-data og materialtilordning, og sammenligner dem sammen med koordinater. [Geometry Sets](https://developer.blender.org/docs/features/objects/geometry_sets/) forklarer komponenter og delt geometri. Arbeidsmodellen beholder sine native data, mens eksporten får evaluerte mesh-kopier.

[Transform](https://developer.blender.org/docs/features/objects/transform/) skiller lagrede transformasjoner fra avledet tilstand. Eksporten tar med matrix_world; visningsknappene endrer bare visningen. [Point Clouds](https://developer.blender.org/docs/features/objects/pointcloud/) er bakgrunn for blant annet scanning og prosessuell geometri. Prosjektet har ingen verifisert 3D-scan og tilfører derfor ikke en påstått scan-modell.

[Asset Catalogs](https://developer.blender.org/docs/features/asset_system/backend/asset_catalogs/) bruker stabile UUID-er og blender_assets.cats.txt uavhengig av fysisk filplassering. [Asset Indexing](https://developer.blender.org/docs/features/asset_system/backend/asset_index/) beskriver en regenererbar lokal hurtigbuffer. Vi behandler kildefiler og referansehashene som autoritative; en asset-indeks skal aldri bli eneste dokumentasjon. En egen Asset Browser-katalog gir liten gevinst med ett produkt, og er ikke nødvendig for dette oppsettet.

## Farger og rendering

[Cycles Units & Colors](https://developer.blender.org/docs/features/cycles/units/) beskriver scene-lineær rendering og lys-/avstandsenheter. Det betyr ikke at fotografibaserte modellmål automatisk er fysisk riktige. [GPU Color Management](https://developer.blender.org/docs/features/gpu/color_management/) skiller skjermens sRGB fra scene-lineære buffere. [Viewport-pipelinen](https://developer.blender.org/docs/features/gpu/viewports/color_management/) viser at visningstransformasjonen er en egen del av tegningen.

Dette brukes konkret ved å kontrollere #27293D i materialfaktorer/teksturer og #b94700 i logoens opake piksler, separat fra belyst skjermutseende. Blender leverer med AgX og -1.3 EV; nettleseren bruker ACES og 0.65. Verdiene er videreført fra arbeidsgrunnlaget, ikke en fysisk kalibrering av stoffprøven.

[Lookdev](https://developer.blender.org/docs/features/eevee/modules/lookdev/) beskriver blant annet HDRI-overstyring av scenens world. Derfor kan en viewport og en sluttrender ha ulik belysning selv med samme materiale. [Film](https://developer.blender.org/docs/features/eevee/modules/film/) beskriver bildebuffere og sampling. Tekniske innkodingskontroller suppleres av faktiske kontrollbilder og interaktiv visning.

[Layered Actions](https://developer.blender.org/docs/features/animation/animation_system/layered/) beskriver Actions, slots og lag. Nåværende levering er statisk. Animasjon, rigg og morph targets krever en ny eksportprofil og egne kontroller; sanitizeren skal ikke brukes ukritisk på slike filer.

## Metode og prosjektminne

Brukerens eksterne skills er beholdt. Fire nye prosjekt-skills bruker dette prosjektets egne krav og kontroller.

- **Create Skill:** concise SKILL.md-filer med navn, konkret bruksbeskrivelse, validering og lenker ett nivå ut til prosjektkilder. De er manuelt aktiverbare og registrert i AGENTS.md.
- **Compound Engineering:** konkret lokalt arbeidsområde, avgrensede endringer, kontrollresultater, forenklingsgjennomgang og kodegjennomgang. Ekstern kodegjennomgang er av i prosjektkonfigurasjonen; ingen kodepublisering inngår.
- **Parallel Memory:** kan hente tidligere Parallel-kjøringer. `parallel-cli` var ikke installert. Ingen slik historikk ble brukt som produktbevis, og prosjektet trenger ikke tjenesten for å fungere. Dersom den tas i bruk senere, skal gjeldende installasjon og kontotilgang verifiseres før gjenkalling.
- **Canonical Memory Verifier:** den dokumenterte, selvstendige authority-replay-demoen returnerte VERIFIED. Den viser at historisk tillatelse ikke er aktiv autorisasjon. Ingen ekstern minnepakke ble valgt av brukeren, så ingen andre pakker ble skannet eller påstått verifisert.
- **Twilio Conversation Memory:** gjelder tjenestebasert samtale-/kundeprofilsminne, med asynkrone skriv og egne ressurser. Det er ikke opprettet et slikt lager for Blender. Lokale produktkrav, kildehenvisninger og kontrollrapporter gir relevant prosjektminne uten kundedata eller en ny betalt tjeneste.

Dette er prosjektkunnskap i lokale filer; det er ikke en påstand om modelltrening eller global, automatisk hukommelse.

## Øvrige lenker

[source-index.json](source-index.json) registrerer alle 36 lenkene fra målfilen og skiller gjennomgåtte sider fra fordypningsstoff. De øvrige emnene omfatter Curves/Curve, instanser, animasjon/rigg, Cycles-design og sampling, EEVEE-pipelines og light probes, compositor, GPU-verktøy og shaders, OpenXR og GSoC. De er beholdt som relevant bakgrunn for fremtidige behov; de brukes ikke som bevis for implementerte funksjoner her.

Den tidligere sendte tips-siden lot seg ikke hente ved gjennomgangen, og er ikke tillagt påstått innhold. [Blender Tools](https://developer.blender.org/docs/handbook/tooling/blender_tools/) og [Extension Listing API](https://developer.blender.org/docs/features/extensions/api_listing/v1/) gjelder utviklerverktøy og distribusjon av tillegg. [Idea, Concept, Design](https://developer.blender.org/docs/handbook/design/ideas_concept/) brukes som metode: konkret problem og ønsket virkning først, deretter en løsning som kan kontrolleres mot produktbildene.
