# P3a — Rett og jevn nederkant

Gjennomført av Codex 2. november 2026 etter prosjekteiers presisering «Helt nederst på modellen, der du har kuttet». Referansen `SoveposejakkeBlue.png` gjelder prinsippet for en pentliggende, rett nederkant på en annen modell. Den gir ikke grunnlag for å endre TechDown-farge, logo, hette, quiltmønster eller glidelåser. Originalbildet er kopiert byte-identisk og registrert i `reference.json` og prosjektets kildemanifest.

## Avgrensning og retting

Den tidligere P3a-folden hadde tilsiktet høydevariasjon rundt omkretsen. Det ga bølger i avslutningen. Den kombinerte også bøyen med kroppens lokale quiltprofil, som ga ujevn og stedvis kantete avrunding. Nå ligger den nederste ringen i ett horisontalt plan og følger en jevn oval, med en avrundet innvendig retur. Glatte overganger bevarer stoffet over og inne i folden.

Bare formnøklene `Parkas | standard` og `Parkas | kortere` på `01 | continuous quilted body` og `Body seam 0.500` er endret. De øvrige 75 produktobjektene er beskyttet. Original langform, kilde-meshdata, UV-er, materialer, transformasjoner og alle tidligere formnøkkelpunkter over Z=0.70 er uendret. Det er ikke lagt til geometri eller endret trekanter. Glidelåser, muff, hemper, grafikk, snorer, baklomme og innvendig opptrukket originalkant er beholdt. Ingen glidelåsredigering ble utført før eller etter presiseringen.

Begge parkaslengdene er rettet. Tilstandskontrollen er uendret: `0` lang, `1` standard, `2` kortere. Folden er fortsatt innvendig; stoffet er ikke kappet eller slettet. Dette er modellert geometri med provisoriske modellmål, ikke en fysisk kalibrert klessimulering. En første ovaltilpasning ga for mye utbuling i korteste variant og er beholdt under `candidate-wide-hem/`. Sluttformen holder returen innenfor den smaleste tilstøtende stoffseksjonen.

## Visuell vurdering

Før og etter er rendret med identiske kameraer, prosjektets lys/materialer og AgX -1.3 EV, Cycles 32 samples. Det er sett på front, rygg, profil og nedenfra. Den andre modellens bilde er bare brukt som formprinsipp; ingen bilder er beskåret, strukket eller omformatert.

- [Før, nederkant forfra](before-hem-front.png)
- [Etter, native nederkant forfra](native-hem-front.png)
- [Etter, faktisk GLB nederkant forfra](glb-hem-front.png)
- [Etter, sett nedenfra](glb-hem-below.png)
- [Kortere parkas](shorter-hem-front.png)

Tekniske resultater, gjentatt skifte mellom endestillingene, native gjenåpning, eksport-/farge-/reimportkontroll og nettleserdekning finnes i `verification.json` og `native-verification.json`. Kontroll av ringhøyde er en geometrisk måling, ikke prosjekteiers visuelle godkjenning.

## Kilde og gjenoppretting

Gjeldende P3-kilde er `source/studies/techdown-parkas-p3a.blend`. Hovedkilden `source/techdown.blend` beholder langmodellen og er ikke endret av denne økten. `study-before.blend`, `study-before.json` og `keys-before.json` bevarer utgangspunktet. `refine_hem.py` beskriver den avgrensede native redigeringen; `render_hem.py` gir sammenligningsbildene; `verify_hem.py` kontrollerer alle tilstander mot førfilen. Dette er dokumenterte operasjoner og kontroller, ikke automatiske bygginngrep i produktet.

Statisk standard-GLB/preview er bygget separat i `.deliveries/p3a-hem-review/`; vanlig `build/` er fortsatt langformen. P3a-snorfeste og videre funksjonsarbeid står igjen som før. Ingen animasjon, ny parkasinteraksjon eller publisering inngår.
