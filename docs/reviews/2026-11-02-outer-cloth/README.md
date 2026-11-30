# P1 — Ytterstoffets overflate og lysrespons

Arbeidsøkt 2. november 2026. Kilde: `source/techdown.blend`. Resultatet skal vurderes visuelt av prosjekteier; teknisk kontroll er ikke produktgodkjenning.

## Referanser og vurdering

Originalene `references/techdown-forside-full (1).jpg` og `references/techdown-closeup-logo-arm (1).jpg` er åpnet og vurdert. Frontbildet viser myk glans på fylte quiltfelt, med folder og samling ved sømmene. Armnærbildet viser fin veving. Fotoenes belysning og eksponering er ikke kalibrerte materialmålinger.

Det eksisterende materialet brukte en referansebasert normaltekstur med styrke 0.65. Den forsterket små ujevnheter i refleksene. Denne økten demper relieffets lysvirkning og justerer refleksbredden, uten å fjerne det opprinnelige detaljgrunnlaget. Ingen ny eller påstått målt veving er generert. Eksakt trådtetthet kan ikke verifiseres fra dette grunnlaget.

## Avgrensning og utførelse

Fire delte ytterstoffmaterialer er bearbeidet: kropps-/muffestoff, ermer, baklommens ytterpanel og det generelle nylonmaterialet brukt på hette/binding og deler av ermene. Dette påvirker materialene på åtte eksisterende produktobjekter. Alle 77 produktobjekters geometri, UV-er, transformasjoner og egenskaper er sammenlignet uendret. 69 produktobjekter er helt uendret, inkludert materialer. Logoer, halshemper, metall/plast, fôr, mansjetter og sømtråd er beskyttet.

- Referansebasert normalstyrke: 0.65 → 0.22. Generell nylon-normal: 0.35 → 0.18. Originalbildene og deres normalmønster er bevart.
- Referansebasert roughness er kopiert til lokale pakkede bilder. All romlig variasjon bevares gjennom den affine transformasjonen `0.445 + (r - 0.535) * 0.65`; det opprinnelige området omtrent 0.494–0.576 blir omtrent 0.418–0.472. Generell nylon bruker roughness 0.46.
- IOR 1.46 og specularnivå 0.30 gir en mer lesbar satinrefleks uten et nytt klarlakklag. Sheen er 0. Dette er visuelle materialvalg mot foto, ikke målte stoffkonstanter.
- Kildealbedo, tilhørende teksturdata og sRGB-mål `#27293D` er bevart; logoens `#b94700` og originalgrafikk er uendret. Lysere reflekser er ikke en endring av grunnfargen.

`refine_materials.py` dokumenterer operasjonen. Skal ikke kjøres ukritisk på ferdig kilde: den lager avledede roughness-kopier. Originale teksturer er bevart i Blender-filen. Nye ressurser ligger under prosjektets `assets/textures/` og er pakket.

## Sammenlignbar visuell evidens

`render_cloth.py` lager fem uavhengige kameraopptak: helhet, frontstoff, skrått stoff/erme, skulder og baklomme. `before-*` bruker kontrollkopien før endring; `native-*` bruker ferdig kilde; `glb-*` bruker faktisk GLB importert i en tom produktkolleksjon. Studio, kamera, eksponering (-1.3 EV), oppløsning og samples er like innen sammenligningen. Ingen referansebilder er beskåret eller strukket.

Supplerende `before-neutral-*` og `native-neutral-*` bruker samme kameraer med hvite lyskilder og fast -0.4 EV. Disse viser stoffet både forfra og skrått, og sammenlignes kun innen dette lysparet. Originalstudioets litt fargede lys og kildefilens eksponering er uendret. Kontrollbildene er vurderingsbilder, ikke et nytt miljø eller publisert kampanjemateriale.

## Begrensninger og videre arbeid

Geometrien er bevisst bevart. Materialarbeidet endrer ikke oppblåste eller for regelmessige partier i selve quiltformen, og kan ikke alene etablere fotografisk identitet. En eventuell videre formrettelse skal avgrenses og dokumenteres som egen oppgave. Eksisterende tekstur-/UV-oppløsning begrenser hvor fin veving som kan leses i ekstreme makrobilder. Det er ikke lagt på grov, oppdiktet veving for å skjule den begrensningen.

P2 (glidelåsbånd og tenner) er ikke startet. Nettvisningskode og publisering er ikke endret. `verification.json` registrerer endelige tekniske og visuelle kontroller samt eventuelle uverifiserte punkter.

En første kandidat med sheen 0.04 ble forkastet etter faktisk GLB-render: den installerte eksportøren skrev hvit `KHR_materials_sheen.sheenColorFactor` uten å bevare den lave vekten. Resultatet ble tydelig gråere enn native. Sluttmaterialet har derfor sheen 0, og sluttkontrollen krever fravær av denne utvidelsen på ytterstoffet. `rejected-sheen-*` er bevart feilevidens, ikke sluttresultat.

## Kontrollfiler

- `before.blend`, `before.json`, `materials-before.json`: gjenopprettbar kilde og beskyttelsesgrunnlag.
- `after.json`, `protection-check.json`, `material-changes.json`: sluttstatus og avgrenset materialendring.
- `before-*.png`, `native-*.png`, `glb-*.png`, `*-neutral-*.png`: reelle renderinger med dokumentert kamera og lys.
- `delivery-*.json`, `verification.json`: validering, sjekksummer og dekningsgrenser.

Blender MCP ble gjenopprettet etter oppstart. En ekstra forfatterøkt ble startet mens standardscenen automatisk tok MCP-porten. Den tilkoblede standardscenen ble bekreftet tom og ulagret (`dirty=false`), og hovedkilden ble deretter åpnet via MCP. Modellen ble inspisert, endret og lagret gjennom MCP; ingen eksisterende ulagrede modellendringer ble erstattet.
