# Julestuen

Next.js eksporterer spilleren til `site/studio/julestue/`. Filene ligger på samme statiske vert som Filmstudio. Begge bruker samme pakkede TechDown-modell fra `site/index.html`, samme rom, lysrigg og sofabevegelse.

## Lokalt bygg

Kjør fra prosjektroten med Node og pnpm tilgjengelig.

```sh
npm ci
node scripts/build_studio.mjs
cd web/studio/julestue
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm build
cd ../../..
python3 -m http.server 8897 --bind 127.0.0.1 --directory site
```

Åpne [spilleren](http://127.0.0.1:8897/studio/julestue/) eller [sofaklippet i Filmstudio](http://127.0.0.1:8897/studio/?environment=julestue&shot=sofa). Ved bytte av master må begge visningene bygges på nytt. Stillbildene i `assets/studio/julestue*.webp` er skjermbilder av 3D-scenen ved 18 sekunder, uten betjening.

## Kontroll

`node --test tests/test_sofa.mjs` fra roten kontrollerer kne, ankel, fald og tilbakeføring av opprinnelige vekter i modellen. Sjekk også bevegelsen fra siden ved 8–14 sekunder. Dra for å dreie kameraet eller bruk «Kamera og lys». Med fokus i 3D-visningen styrer mellomrom avspilling og piltastene flytter et halvt sekund. Home og End går til start og slutt.
