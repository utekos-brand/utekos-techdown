# TechDown i prøverommet

16. desember 2026 · P3c · Codex

## Bekreftede plaggmål

Eier bekreftet målingene fra 2. desember som fasit 16. desember. Den publiserte [størrelsesguiden](https://utekos.no/handlehjelp/storrelsesguide#techdown), produktets størrelsesvindu, NBCC og produktets strukturerte mål bruker samme datakilde i butikkversjon 749a94a. Hovedguiden og produktvinduet er kontrollert på utekos.no ved 320, 390 og 1410 pikslers bredde mot plaggfilen. Dette avklarer spørsmålet om målegrunnlag fra forrige kontroll.

| TechDown | Rygg i langform | Brystbredde, flatt | Erme |
| --- | ---: | ---: | ---: |
| Liten | 152 | 54 | 83 |
| Middels | 160 | 56 | 89 |
| Stor | 162 | 58 | 92 |
| Større | 170 | 64 | 96 |

Alle mål er i cm. Mål ermet fra hettesømmen midt bak i nakken, over skulderen og langs ermet til ytterkanten av mansjetten. Brystbredden er to ganger A1. A5 er rygglengden og A3 er ermelengden.

## Figur og scene

- Dame og Herre finnes rett under visningsvalget. Minimumshøyden er satt til 155 cm etter første høydeintervall i guiden. Enkeltmål og samlet bredde har felles nedre grenser. De tre grensene er praktiske valg for denne figuren, uten medisinsk eller statistisk betydning. Opprinnelige mål kommer tilbake ved lavere høyde frem til kunden endrer dem selv.
- Buksebeina går inn i åpningen langs en jevn kurve. Tilpasning nær nederkanten skjer i visningen uten å endre målene, plaggfilen eller buksen i grunnstillingen.
- Eira Studio er en bearbeidet CC0-variant. Den kombinerer skuldre og bekledning fra Eira med øynene fra eira-5eee5cfbff71.glb i figurarkivet. Kjør `node scripts/fittingroom_portrait.mjs <filsti>` fra prosjektroten med denne kildefilen for å gjenskape assets/characters/EiraStudio.glb. Kilden kontrolleres før tilpasning av teksturkoordinater, hår, bryn og munn. Den opprinnelige Eira og Ask er bevart.
- FittingRoom-concept.blend i det lokale 3D-biblioteket (448fef9b4541) er en romskisse med to statiske figurer. Mål på vegg, spiler, tekstilfelt og kobberlister er hentet med Blender i en separat sesjon. WebGL-versjonen i studio.mjs har fri midtsone, sideplasserte spiler og et lavt podium. Det er en tilpasset versjon av rommet. Nettleseren laster ingen ekstra scene eller statiske figurer.
- Format for kontroll av skjermflyten var å velge modell, justere høyde og mål, bytte mellom Min figur og Med TechDown og kontrollere at omkretsene, målestokken og valg av størrelse stemmer. Playwright ble brukt fordi nettlesertilleggets ferdighet manglet i økten. Kontrollene omfatter også manuell størrelse, sammenligning og visning uten 3D.
- Ruff, 51 Python-tester, 99 Node-tester, to nettlesertester, butikkbygg, TypeScript og 29 interne MDX-lenker besto. Eira Studio, Parkas og Langform ble validert uten glTF-feil eller advarsler. Separat standardeksport av den uendrede Blender-kilden stopper på eksisterende trekantgrense. Webversjonen bruker den eksisterende R13-filen. Master, graderingsregler og plaggdata er kontrollert med SHA-256. Fysisk prøving og eiers vurdering gjenstår.

## Kontroll av den delte forhåndsvisningen

Vercel e48ecff, dpl_7P6wAFf9R6Y1VpB2ysLjz5uKMemh, er en separat forhåndsvisning. WebKit 390 × 844 og Chromium 1440 × 900 lastet begge figurene på den delte lenken uten rapporterte programfeil. Ved 157 cm og 82 cm hoftevidde ble målene bevart etter økning til 210 cm og retur. Ved 210 cm ble de minste omkretsene 103, 83 og 108 cm for bryst, midje og hofter. Måleskalaen var lik før og etter påkledning. Maksimal bredde ble kontrollert på damefiguren ved 210 cm. Mobiltesten omfattet også langform, ermeveiledning og glidelås. Ved 320 × 670, 390 × 844 og 844 × 390 ble høydemerket kontrollert lokalt uten overlapp med avspilling og galleri.

[Kontrollsummer for uendrede kilder](studio.sha256)
