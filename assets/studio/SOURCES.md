# Vinterpaviljongen

Skog og lys kommer fra [Snowy Forest Path 01](https://polyhaven.com/a/snowy_forest_path_01) av Oliksiy Yakovlyev (CC0). Skogutsnittet bruker 90 × 57,6 grader fra 17 000 × 8 500-bildet, med fargene fra fotografens tonemappede utgave. Lysrefleksjonene kommer fra samme EXR.

Gulvets farge, normaler og ruhet kommer fra [Wood Floor Deck](https://polyhaven.com/a/wood_floor_deck) (CC0). Rekkverk, badestamp og terrasse er modellert for studioet.

# Hytteterrassen og stua

Alt som er bakt inn i `hytte/` (terrasse, dekk, utemøbler, svaberg, stue og møbler) er modellert for studioet med skriptene i `scripts/hytte/`, og lyset er bakt i Blender Cycles.

Fjord, fjell, brygge, båt, bobil og granskog vises bare som et rendret panorama (`ute-panorama-*.webp`). Båten og grantrærne i panoramaet kommer fra eiers lokale 3D-bibliotek og ligger ikke i repoet som modeller.

Strikkemønsteret på putene og ullpleddene er rendret fra materialene `fabric_025` og `fabric_002` som følger med Adobe Substance 3D Designer 16 (eiers lisens), med egne farger. Kartene ligger bare lokalt og er bakt inn i fargeatlasene.

# Julestua: gaver og TechDown-bag

`julestue-bag.glb`, `julestue-innpakket.glb`, `julestue-baand.glb` og `julestue-esker.glb` er lette utgaver av Utekos sin egen gavekolleksjon (fase 02, 14. desember 2026): TechDown-bagen v0.4, innpakkede gaver i JUSTER. FORM. NYT.-papir, kobberbånd v0.2 og gaveesker i de fire palettene. Kildene er Blender-filer i `~/Movies/Utekos-Live-Julestuen/library/objects/` og ligger ikke i dette repoet. Filene lages med `node scripts/build_julestue_gifts.mjs <mappe med gavekolleksjonens GLB-er>`.
