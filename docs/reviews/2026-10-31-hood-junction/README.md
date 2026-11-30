# Hette og hals: lokal utbedring 31. oktober 2026

Arbeidskilden er `source/techdown.blend`. Omfanget er forbindelsen mellom hettens nedre del og halskanten. Havdyp / Maritime Blue er kontrollert mot prosjektets originale produktbilder. Ingen nye bildevedlegg var tilgjengelige i denne samtalen.

## Endring

Den tidligere hetten sluttet som en avrundet skaal inne i halsringen. Nedre ytterflate og foor er aapnet lokalt ved Z=1.78 og viderefoert til eksisterende halskant. Ytterflatens 95 rotpunkter sammenfaller med kroppens halskant, med maalt maksimal punktavstand 0. Ansiktsaapningen er bevart. Eksisterende halsbelegg er tilpasset som en brettet retur. Nedre deler av kantbaandet og to hettesommer foelger den nye overgangen.

Seks objekter er endret; 69 andre produktobjekter er uendret i kilde/evaluert geometri, UV-er, transformasjoner og materialavhengigheter der snapshot-verktoyet dekker disse. Materialavhengigheter og transformasjoner er ogsaa uendret paa de seks redigerte objektene. Logo, badge, ermer, baklomme og glidelaasdetaljer er beskyttet. Kantpolygoner med fem hjorner er triangulert lokalt for aa sikre eksporterte tangenter.

Skjult somkonstruksjon er en modelleringstolkning. Ingen fysiske maal eller produksjonsmonster er verifisert. Overgangsbaandet og det eksisterende lyse somuttrykket er fortsatt synlig. Dette er en avgrenset geometriutbedring; fotografisk materiallikhet er ikke sluttgodkjent.

## Evidens

- `before.blend`: kontrollkopi foer endring.
- `before.json` / `after.json`: beskyttede tilstander.
- `geometry-check.json`: omfang, sammenligning og tilpasning til halskant.
- `before-front.png` / `before-back.png`: opprinnelig modell.
- `native-front.png` / `native-back.png`: reparert native modell foer lokal triangulering av kantpolygoner; samme flateform som endelig kilde.
- `glb-front.png` / `glb-back.png`: faktisk tilbakeimportert, endelig GLB.
- `verification.json` og `delivery-*.json`: endelige kontroller og sjekksummer.

`repair.py` og `finish.py` dokumenterer hovedinngrepene og er ikke generelle byggkommandoer. Etterarbeid via Blender MCP korrigerte UV-fortsettelsen og triangulerte bare de nye kantpolygonene. Ikke kjor reparasjonen paa den allerede reparerte kilden. `export-check/` bevarer evidens fra kandidaten med tangentadvarsel; endelig leveranse er `build/`, med null validatorfeil og null advarsler.

Safari viste faktisk GLB over HTTP. Sentrering, front, bak, skulder, baklomme og visning ved 390x844 er kontrollert. Fri rotasjon, panorering og zoom er ikke ferdig kontrollert manuelt: siste UI-operasjon returnerte `noWindowsAvailable`. OrbitControls sine 20 automatiserte regresjonstester bestod. Ved 390px krysser hjelpeteksten modellens nedre silhuett; visningskoden er ikke endret i denne okten.

## Videre maal

Anbefalt rekkefolge er produktgodkjent grunnmodell, eget material-/sompass, glidelaasdetaljer, separat logoposisjon og deretter bevegelse. Parkasmodus kan bygges som en kontrollert deformasjon med dokumenterte festepunkter og mellomstillinger. Dette krever nye poseringer/deformasjonskontroller og en utvidet eksport-/visningsprofil. Prosjektets eksisterende GLB-etterbehandling er uttrykkelig statisk og stotter ikke skins, morph targets eller animasjoner.

Miljoscener, lyssetting og produktfilmer kan utarbeides i egne Blender-scener. Fabrikkmonster, passform og fysisk realistisk fribevegelse er egne krav og bevises ikke av dagens bildereferanser.
