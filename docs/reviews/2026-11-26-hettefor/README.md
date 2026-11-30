# Folder i hettefôret på Utekos TechDown™

26. november 2026 · Havdyp / Maritime Blue · Statisk langform til visuell vurdering

[Redigerbar Blender-modell](../../../source/studies/techdown-langform-hettefor.blend) · [Før og etter](for-og-etter.jpg) · [Statisk GLB](leveranse/techdown.glb)

Fôret har fått korte, asymmetriske folder ved kinnene og små samlinger i nakken. Retning og plassering er anslått fra prosjektets [frontfoto](../../../references/techdown-forside-full%20%281%29.jpg). Foldedybden er en modelleringstolkning. Stoffet i fotografiet har skarpere knekk enkelte steder, særlig langs åpningskanten.

På objektet `04 | hood dark inner lining` styrer formnøkkelen **Folder i fôret | kinn og nakke** bare denne endringen. Verdien 1 viser den nye formen, mens 0 gjengir [forrige langform](../../../source/studies/techdown-langform-hette-krage.blend).

## Visuell og teknisk kontroll

Før og etter bruker samme to kameraretninger som hette-/kragestudien, med tettere utsnitt og samme studiobelysning. Sammenligningsarket er lysnet likt med 1,35 EV. De opprinnelige kontrollbildene finnes [forfra](etter-front.png), [skrått forfra](etter-trekvart.png) og [etter GLB-import](glb-front.png).

- 91 øvrige produktobjekter, materialene, UV-ene og topologien er sammenlignet mot forrige versjon. 352 punkter langs fôrets ytterkant og første rad innenfor er låst. Kontrollen fant ingen nye gjennomskjæringer i fôret eller mot ytterhetten og brettekanten. [Geometri](geometri.json)
- Blender-filen er åpnet på nytt. Største punktavvik mellom det ferdige fôret og tilbakeimportert GLB var under 0,000001 modellenhet. Modellen har 236 004 trekanter. [Punktkontroll](eksportert-for.json) · [Tilbakeimport](leveranse/reimport-validation.json)
- GLB-validatoren rapporterte null feil og null advarsler. Farge og originalgrafikk bestod kontrollene. Modellen åpnet i Chrome. Prosjektets ordinære bygg, Ruff, 31 Python-tester og 30 JavaScript-tester bestod. [Validator](leveranse/gltf-validation.json) · [Farge og logo](leveranse/color-validation.json) · [Nettleser](nettleser.json)
