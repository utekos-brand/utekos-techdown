# Studio runde 2 · 15. desember 2026 · Claude

Eiers tilbakemelding 15.12 kl. 08.50 (via prosjektets koordinator): hette av/på «helt totalt feil», mangler jakkemodus opp og ned, må kunne bevege modellen med mus eller finger, og Julestuen skal ha Utekos-gaver, Stapper og bilder på veggen.

## Gjort

- **Hette av/på** (`web/studio/hood.js`): glidelåsen foran åpnes ikke lenger (før: hele fronten åpnet seg og overkroppen ble blottet, se `hette-av-foer.jpg`). Begge hender griper hettekanten, fører den opp over issen og bak; hetta rulles rundt bakre kragesøm og legges på ryggen. `hette-av.jpg`, `hette-paa.jpg`.
- **Jakkemodus**: nye klipp «Parkas → jakke» og «Jakke → parkas» (bilde 273–345 i modellens tidslinje). `jakke.jpg`.
- **Sammenhengende klipp, steg 1–5**: «Sammenhengende · fullengde, jakke, parkas, fullengde, oppfestet» (bilde 0→273→345→273→0, så 400→520), med korte pauser. `sammenhengende.jpg` (30 s). Steg 6–11 (til sofa/stol, sitte, snor, hette, lene seg, hender i muffen) gjenstår.
- **Mus og finger** (`web/studio/drag.js`): dra = drei, to fingre/høyre knapp/Shift = flytt, knip/hjul = avstand, dobbeltklikk = utgangsstilling. Skriver til de vanlige glidebryterne. Kontrollert i Chromium (verdier endres, ingen konsollfeil).
- **Julestue-dekor** (forberedt, ikke bakt): `scripts/pack_julestue_studio.py` og `web/studio/julestue.js` tar imot et nytt `EX_Dekor` med farge- og lyskart når det finnes. Blender-skriptene for runde 2 ligger i prosjektfilene (`julestue/blender-runde2/`).

## Grenser

- Hetta sett bakfra viser foret når den ligger nede (`hette-av-side-bak.jpg`). Forfra og fra siden ser den riktig ut. Eier er bedt om en referansevideo.
- Hendene er løst med IK; fingre kan gå gjennom stoffet i korte øyeblikk.
- Julestuen er ikke bakt på nytt ennå (venter på bilde av Utekos Dun og Macen).
- Ikke publisert. Merge = publisering, krever eiers ja.

Tester: `npm test` 55/55, ruff grønn.

## Hette, versjon 2 (etter eiers videoer IMG_3334–3338)

- `hette-av-v2.jpg` og `hette-paa-v2.jpg`: forfra (øverst) og fra siden (nederst) gjennom bevegelsen.
- `hette-av-bakfra-v2.jpg`: hetta nede sett bakfra. Ytterstoffet vender ut; foret er ikke lenger synlig.
- Grense: siden hetta ikke har tøysimulering, glir den over fra vippet bakover til sammenfalt bylt i andre halvdel av bevegelsen.
