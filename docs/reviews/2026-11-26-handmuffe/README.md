# Håndmuffen på Utekos TechDown™

26. november 2026 · Havdyp / Maritime Blue · Langform til visuell vurdering

[Studioplagget, før og etter](for-og-etter.jpg) · [Redigerbar Blender-fil](../../../source/studies/techdown-langform-handmuffe.blend) · [GLB](leveranse/techdown.glb) · [Interaktiv forhåndsvisning](leveranse/preview.html)

[Frontbildet fra C132](../2026-11-26-helhetsvurdering/C132-1s50.jpg) viser et sammenhengende fylt panel og en smal rynket samling øverst. [C133 ved ett sekund](C133-88-1s.jpg) og [den eksisterende studiospeilingen](studio-aapning.jpg) viser en mørk åpning innenfor den lange glidelåsen. Den er bredest omkring midten og smalner mot endene. Speilingen ble lest mens opptaket gikk.

Den nye studien bygger på [langformen med hettefôr](../../../source/studies/techdown-langform-hettefor.blend). Midtfuren i muffen er løftet ut, og samlingen ligger nå nær toppsømmen. De to rette markeringene langs kanten er erstattet med modellerte stoffkanter og inntrukket mørkt fôr. Logosiden er observert. Motsatt side er speilet ut fra den, og den synlige dybden er anslått. Referansene viser utsiden av åpningen. Innvendig lommekonstruksjon og fysiske mål er uavklart.

Før og etter bruker samme kamerastandpunkt og lys. Bilder av det fysiske plagget har forskjellig perspektiv og lys fra Blender. På nært hold er stoffet i modellen fremdeles glattere, og sidekanten har mindre uregelmessig drag enn i C133. Neste prioritet for hele plagget er underarmens fall og innsnevringen inn mot mansjetten.

## Kontroll

- Tre plaggobjekter ble endret. De øvrige 89 besto prosjektsammenligningen. Panelet beholdt sin topologi, materialtilordning og UV-er. Alle 2 156 sentrale prøver traff muffen foran kroppen, og geometrikontrollen fant ingen kryss med glidelåsbåndene. [Geometrimålinger](geometri.json)
- Blender-filen ble gjenåpnet og GLB-filen importert på nytt. Begge hadde 235 744 trekanter, null degenererte trekanter og identiske yttergrenser. glTF-kontrollen ga null feil og advarsler. Fargevalideringen besto. [Kontroll ved gjenåpning og import](leveranse/reimport-validation.json) · [glTF-kontroll](leveranse/gltf-validation.json) · [Fargevalidering](leveranse/color-validation.json)
- Den eksporterte geometrien ble rendret forfra og på skrå i Blender. Den lokale forhåndsvisningen lastet hele modellen i Chromium. [GLB forfra](glb-front.png) · [GLB på skrå](glb-side.png) · [Nettleserkontroll](nettleser.json)
