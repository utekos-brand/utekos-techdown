# P2 — Lange glidelåsbånd og tannrekker

Gjennomført av Codex 2. november 2026 på prosjekteiers konkrete bestilling. Arbeidskilde: `source/techdown.blend`. Teknisk verifikasjon og egen visuell vurdering er adskilt fra prosjekteiers visuelle produktgodkjenning.

## Utgangspunkt og autorisasjon

Prosjekteier ba eksplisitt om å ignorere/slette egne ulagrede Blender-handlinger og gå videre med P2, eventuelt fullføre P1 først. Den levende filen ble kontrollert (`dirty=true`) før lagret P1 ble gjenåpnet uten å lagre de ulagrede handlingene. Gjenåpnet produkt-snapshot stemte nøyaktig med P1s sluttkontroll. P1-materialpasset var allerede ferdig og beholdes uten nye materialendringer.

Originalen `references/techdown-closeup-glidelas-hals-transparent-bg.png` er åpnet og vurdert sammen med produktets tidligere frontreferanse. Nærbildet viser tett, forskjøvet tannstruktur, mørke reflekterende tenner og et vevd bånd. Tidligere modell hadde én rekke spredte bokser over et glatt bånd og synlige ujevnheter i overgangen ved quiltfeltene.

## Avgrensning og resultat

Kun tre eksisterende objekter er endret:

- `06 | V zipper tape -1`
- `06 | V zipper tape 1`
- `06 | zipper teeth`

Alle øvrige 74 produktobjekter er sammenlignet uendret, inklusive materialer og teksturavhengigheter. Det omfatter P1-stoffet, sømmene, hetten, baklommen, armmerket og de to halsglidernes hemper, snorer, glidere og originalsymboler. Det delte opprinnelige hardwarematerialet er bevart; bånd og tenner har egne materialer. Ingen produktobjekter er flyttet, lagt til eller fjernet.

Begge bånd følger den opprinnelige X/Z-ruten og tilpasses den faktiske kroppsoverflaten med raycast. Hvert bånd har to tekstilhalvdeler og en smal kanal langs midten, med modellerte ytterkanter. 181 tverrsnitt følger lengden. Undersiden mot plagget er bevisst åpen sheet-geometri; den er ikke et hull i selve plagget. Materialet er tosidig i GLB.

De nye tannrekkene har parvise, forskjøvede tenner med lav avrundet krone og fot som møter båndet. Det er 249 tenner per rad på den ene siden og 248 på den andre, beregnet fra respektive buelengde, med omtrent 0.0031 i modellens lengdeenheter per rad. Dette er en referansebasert visuell tolkning, ikke verifiserte produksjonsmål, et påstått fabrikat eller en simulering av en fysisk glidelåsmekanisme.

`assets/textures/zipper-tape-weave-normal.png` er en lokal, pakket 512 × 512 tangentnormal for et fint vevuttrykk. UV-repetisjon 10 × 700 og normalstyrke 0.35 beholdes i GLB gjennom `KHR_texture_transform`. Mønster og trådtetthet er visuelle modellvalg, ikke målt veving fra produktet. Matte tekstilbånd og mørke, svakt blanke polymertenner er vurdert separat.

## Tilpasning og teknisk retting

Første kandidat hadde to GLB-advarsler om manglende tangentrom på båndene. Årsaken var endeflatenes n-gons; rette UV-er og lokal triangulering gir nå eksplisitte tangenter. Null-advarselskravet er beholdt. Feilevidens finnes i `candidate-export/`.

En tettere kontaktkontroll avdekket at enkelte polygonspenn kunne krysse bratte quiltsømmer selv om hjørnene lå på utsiden. Lokal tilpasning løfter de berørte profilene og lar tennene følge samme korrigering, uten endring av kropp eller sømmer. En stabil tverrakse hindrer at tannrekken vrir seg med hver lokal stoffnormal. Åpne båndhalvdelers normalretning er eksplisitt kontrollert. `surface-sampling.json` registrerer 1440 frontvendte trekantprøver på hvert bånd, med minste Y-klaring omtrent 0.00015 og ingen prøver mer enn 0.0001 bak kroppsoverflaten. Største avstand til nærmeste kroppsoverflate i disse prøvene er omtrent 0.00170 og 0.00134 i modellens enheter. Dette er diskret overflatekontroll, ikke en garanti for kontinuerlig kollisjonsfrihet eller fysiske millimetermål. Båndet spenner noe over dype samlinger ved quilting, og dette vurderes også i reelle skrårenderinger. En flatere utjevningskandidat ble forkastet fordi den fikk for stor avstand til stoffet.

Sluttgeometrien har 219199 trekanter av prosjektets grense på 220000 og null degenererte trekanter. Native/GLB-antall og grenser skal stemme; hele plaggets ytre grenser er uendret. Det er lite ledig geometri i gjeldende budsjett. Senere funksjonsarbeid må vurdere fordeling/forenkling eller eksplisitt vedta et nytt budsjett; grensen er ikke opphevet.

## Evidens og gjenoppretting

- `before.blend`, `before.json`, `tracks-before.json`: lagret P1 og kontrollgrunnlag før P2.
- `refine_tracks.py`, `construction.json`: lokal konstruksjon og parametere. Skriptet er en dokumentert redigeringsoperasjon, ikke en ordinær byggkommando.
- `after.json`, `protection-check.json`, `surface-sampling.json`: sluttstatus, beskyttelse og kontaktprøver.
- `before-*.png`, `native-*.png`, `glb-*.png`: faktisk før/etter og reimportert GLB, med identiske kameraer og videreført studio (-1.3 EV, AgX, 32 samples). Fem motiver: hele plagget, begge toppene, skrått midtparti og nedre avslutning.
- `candidate-*` og `draft-*`: tidligere kandidater, ikke sluttresultat.
- `delivery-*.json`, `verification.json`: endelig levering, kildehash og dekningsgrenser.

P3–P5 er ikke startet. Ingen publisering eller storefront-endring inngår.
