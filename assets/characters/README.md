# Utekos · Eira og Ask · versjon 01

To voksne figurer til prøverom og miljøer. Eira er modellert med 168 cm som referansehøyde, Ask med 182 cm. Det er arbeidsnavn. Standardverdiene i prøverommet er felles for å kunne sammenligne dem med samme mål.

## Bruk

- GLB-filene har meter som enhet, Y opp og origo på bakken mellom føttene. Hver fil inneholder sju teksturerte deler. Bevar navnene Skin, Hair, Brow, Eyes, Outfit, Hands og Boots. Fittingroom bruker de samme filene til helfigur og til hodet i R12.
- Blender-filen har én redigerbar samling per person. Bruk samlingene hver for seg med Append. Velg den tilhørende riggen og Pose Mode for å stille inn kropp og hode. Det er 18 bein per figur. Klær, hår, hender og sko har egne materialer. Teksturene er pakket inn.
- Grunnriggen er for positurer. Det finnes ingen ansiktsrigg eller ferdige gange- eller taleanimasjoner. Test ledd, mansjetter og krage i hver ny positur. Webfilene er i hvileposisjon og har ingen rigg.
- Prøverommet bruker egne mål og omformer figurene i nettleseren. I TechDown-visningen følger hoder og plagg den eksisterende R12-animasjonen. Den underliggende produktfiguren brukes for armer, hender og bein. Kroppsprofilen styrer blant annet fasongen på fronten og hoftene. Det er en visuell tilnærming, uten nye fysiske målinger.

## Kilde og reproduksjon

Utgangspunktet for geometri og teksturer er [MakeHuman Community](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md) og [systemressursene under CC0](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Tilpasninger omfatter blanding av voksenformer, hår, øyne, farger, teksturutsnitt, bekledning, armstilling og rigg. Figurene er ikke eksklusive basemodeller. Lisensdokumentet er vedlagt.

Kildepakken inneholder kun ressursene som trengs til byggingen. base.obj og seks morfmål kommer fra MPFB2 ved 0bf1118c5918b60c6f86c7ad7f05fa3cf1012613 under src/mpfb/data/3dobjs og src/mpfb/data/targets/macrodetails. Endelsen .target.gz er kortet til .gz. system.zip er et utdrag av makehuman_system_assets_cc0.zip. SHA-256 for originalarkivet er b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107.

Kjør disse kommandoene i en egen utpakket arbeidskopi med Node, unzip og Blender 5.2. Skriptene skriver nye filer i arbeidskopien.

```sh
npm ci
node bake.mjs
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python characters.py -- "$PWD/Utekos-karakterer.blend"
```

Kontrollsummer for GLB ved levering

- Eira 1e9493ed0fe9796cc42f88a41bda6ed3ea9a4409af523e24e94df6a64d3352d2
- Ask 7420f818b4969246e723f77aaffc662192361309600971eac28f8ee210b9e325
