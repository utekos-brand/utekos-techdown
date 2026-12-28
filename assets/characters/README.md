# Utekos · Eira og Ask · Eira 02, Ask 01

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

- Eira 01 1e9493ed0fe9796cc42f88a41bda6ed3ea9a4409af523e24e94df6a64d3352d2 (erstattet, brukes fortsatt av campingscenen)
- Eira 02 e1d37d3d28f904bdc7a4bfe272f779795e840614a2fd3e743de15aa6c4010f20
- EiraStudio 02 2813b1f5484eb357b2c57d8f491738cc2e2321465f791273e05c61d17731e53d
- Ask 7420f818b4969246e723f77aaffc662192361309600971eac28f8ee210b9e325

## Eira 02 · 18. desember 2026

Eira har fått egne klær og hår fra den samme CC0-pakken. Den forrige versjonen hadde herreskjorte og en kort bob.

- Klær: `female_casualsuit01`, t-skjorte og smale jeans. T-skjorten er farget om til lys havre (#d7cdbf) med `recolor_tee.py`. Trykket og den oransje kantingen fra MakeHuman er fjernet. Strikkestrukturen fra de ensfargede flatene er beholdt.
- Hår: `long01`, kortet til under skulderbladene i `bake.mjs`. Hårtuppene er beholdt. `scripts/fittingroom_portrait.mjs` gir håret en varm brunfarge.
- Armer: t-skjorten har korte ermer, så Hands-delen inneholder nå armene under ermet. Armene følger samme armstilling som ermet. Delnavnene og antallet deler er uendret, og riggen i `characters.py` vekter armene som overarm og underarm.
- Sko: `shoes03`, med smalere skaft så de holder seg inne i jeansen.
- Kroppsform, høyde og referansemål (168 cm, 91/76/98) er uendret, slik at prøverommets mål gjelder som før.

Gjenskap Eira 02 i en arbeidskopi med hele `makehuman_system_assets_cc0.zip` lagt inn som `system.zip`. SHA-256 for arkivet er b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107.

```sh
mkdir -p tex && unzip -p system.zip clothes/female_casualsuit01/female_casualsuit01_diffuse.png > orig.png
python3 recolor_tee.py orig.png tex/female_casualsuit01_diffuse.png d7cdbf
ONLY=female node bake.mjs
# fra prosjektroten:
node scripts/fittingroom_portrait.mjs "<figurarkiv>/eira-5eee5cfbff71.glb"
```

Ask er ikke bygget på nytt.

## Atelier · 28. desember 2026

`Atelier.glb` er mannekengen til filmstudioet: figuren fra den publiserte TechDown-modellen med skulpturert hode, ullundertøy med høy hals og støvler. Kropp, hender, skjelett og vekter er masterens egne, så figuren følger alle bevegelsene som før. Hodet er Eiras hode uten hår og bryn, og støvlene er Eiras `shoes03`, begge fra CC0-pakken over. Filen har tre flater som studioet farger selv: `Atelier | hud`, `Atelier | ull` og `Atelier | støvel`. Den har ingen teksturer og ingen UV.

Nettleseren binder figuren til masterens skjelett etter beinnavn (`web/atelier-figure.mjs`). Masteren, riggen og plagget endres ikke, og den opprinnelige figuren kan fortsatt velges i studioet. `tests/test_atelier_figure.mjs` kontrollerer at bindestillingen og hendene er uendret.

Forsiden bruker samme fil (`site/studio/assets/atelier.glb`) i den lyse overflaten. Kilden til forsiden ligger ikke i repoet, så koblingen legges inn i den bygde siden med `node scripts/patch_atelier_front.mjs`. Skriptet kan kjøres flere ganger, og må kjøres på nytt når `web/atelier-figure.mjs` endres eller forsiden bygges på nytt. Der figurens punkter er masterens egne, arver de vektene fra figuren slik forsiden har rettet den (`web/figure-repair.mjs`), så hendene følger mansjettene. Kan filen ikke lastes, vises den opprinnelige figuren. `tests/test_atelier_front.mjs` kontrollerer bindingen og koblingen.

Bygg på nytt med Node og Blender 5.2:

```sh
node scripts/figur/extract_figure.mjs site/liten-<hash>.bin /tmp/figur-kilde.glb
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python scripts/figur/build_atelier.py -- /tmp/figur-kilde.glb assets/characters/Eira.glb assets/characters/Atelier.glb
```
