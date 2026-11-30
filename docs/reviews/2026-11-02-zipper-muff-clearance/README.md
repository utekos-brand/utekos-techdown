# P2 — Glidelåsen fri av muffen

Gjennomført av Codex 2. november 2026 etter prosjekteiers bilde og konkrete bestilling, før oppstart av P3. Hovedkilde: `source/techdown.blend`. Visuell produktgodkjenning gjenstår.

## Årsak og retting

P2s tidligere tilpasning målte mot kroppsoverflaten alene. Muffen ligger foran kroppen og skjulte derfor deler av båndet og tannrekken. Den tidligere kontaktkontrollen fanget ikke denne separate geometrien. Brukerbildet og `before-right.png` viser feilen.

Begge bånd føres nå langs utsiden av muffens faktiske sidekanter, med en gradvis overgang fra den opprinnelige ruten. Tilpasningen tar hensyn til hele båndbredden. Dybdekontrollen bruker både kropp og muff som synlig overflate. Tennene følger samme korrigering som båndene. Dette bevarer muffens form og åpninger og unngår å legge glidelåsen oppå muffeflaten.

Kun `06 | V zipper tape -1`, `06 | V zipper tape 1` og `06 | zipper teeth` er endret. De øvrige 74 produktobjektene er sammenlignet uendret, inklusive geometri, transformasjoner, materialer og teksturavhengigheter. P1-stoff, sømmer, muff, hette, armmerke og halshemper med originalgrafikk er beskyttet. Bånd-/tannmaterialene er videreført.

Største lokale sideforskyvning er omtrent 0.01188 i modellens enheter. Minste målte sideklaring mot muffen er omtrent 0.001488. Dette er tekniske modellmål, ikke verifiserte produksjonsmål. Diskret kontroll av 1440 frontvendte prøver per bånd fant ingen skjulte prøver; minste Y-klaring mot kropp/muff er omtrent 0.00015. Prøvetakingen er ikke et matematisk bevis for kontinuerlig kollisjonsfrihet.

## Visuell kontroll og levering

Førmodell, korrigert native og faktisk reimportert GLB er rendret med identiske kameraer. De to sidene og en vinkel nedenfra viser nå sammenhengende synlig bånd og tannrekke ved muffen. Hele modellen er også rendret. Kameraoppsett finnes i `render_clearance.py`: Cycles, 24 samples, AgX, -1.3 EV, originalt prosjektstudio. Ingen referansebilder er omformatert.

- [Før, høyre side](before-right.png)
- [Etter, faktisk GLB](glb-right.png)
- [Etter, venstre side](glb-left.png)
- [Etter, nedenfra](glb-below.png)
- [Hele modellen, native](native-front.png)

Native gjenåpning, fargekontroll og reimport av GLB er bestått. Validatoren rapporterer null feil og null advarsler. 219199 trekanter, null degenererte trekanter og identiske antall/helhetsgrenser etter reimport. Ruff, 19 Python-tester og 20 JavaScript-tester er bestått. Standard prosjektbilder er også rendret. `verification.json` skiller mellom renderkontroll og nettleserkontroll, og registrerer eventuelle gjenstående manuelle kontroller.

## Evidens og videre arbeid

`before.blend` og `before.json` bevarer utgangspunktet. `repair_clearance.py` dokumenterer den avgrensede native redigeringen; det er ikke en vanlig byggkommando. `construction.json`, `muff-clearance.json`, `after.json` og `protection-check.json` dokumenterer sluttresultatet. `delivery-*` bevarer byggkontrollene, og `before-*`, `native-*`, `glb-*` bevarer bildene.

P3a er startet i en separat [arbeidsstudie og kilderegistrering](../../p3/README.md). Den faktiske oppfestingsmekanismen må dokumenteres før en troverdig parkasdeformasjon og animasjon kan lages. Hovedmodellen er fortsatt den korrigerte langformen.
