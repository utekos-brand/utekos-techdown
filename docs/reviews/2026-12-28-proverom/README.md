# Prøverommet på utekos.no: lys, skygge og mannekeng

28. desember 2026 · forhåndsvisning, ikke publisert

Det publiserte prøverommet (utekos.no/fittingroom/visning) bygges i utekos-v2 (`scripts/fittingroom/`, utgave 7d28be7) med motoren fra `web/fittingroom` her. Rommet er et bilde (`fjord.jpg`) med figuren tegnet oppå. Endringene under gjør at figuren står i rommets lys, og gir et valg mellom mannekeng og person. Ingenting er skjøvet til utekos-v2.

## Hva som er endret

- Lys (utekos-v2 `viewer.mjs`): hovedlyset kommer fra vindusveggen til venstre som i rombildet, med en kant av det samme bakfra og varmt gjenskinn fra rommet foran. Plagget måler #28293D på den belyste siden (før #2D2E42), mot Pantone 19-3831 = #27293D.
- Skygge (utekos-v2 `viewer.mjs`): kontaktskyggen er som før, og i tillegg faller en myk skygge bort fra vinduet. Den er av når to figurer står side om side, og toner ut før kanten av tegneflaten.
- Mannekeng (motoren `avatar.mjs` og `figure.mjs`, utekos-v2 `app.mjs`): `state.sculpted` støper hode og hender i ett materiale, uten hår og bryn, med mørk ull og mørke støvler. Målene og formen er kundens, som for personen. Skallen trekkes inn bak tinningene, ellers skjærer hetta den. Uten `sculpted` er motoren uendret. I forhåndsvisningen er mannekengen standard, og `?figur=person` gir personen med hudtoner.

## Slik bygges forhåndsvisningen

```sh
git clone --filter=blob:none --sparse --depth 1 https://github.com/Team-Kelc-AS/utekos-v2.git
cd utekos-v2 && git sparse-checkout set scripts/fittingroom public/fittingroom
git apply <denne mappen>/utekos-v2-proverom.patch
TECHDOWN_STUDIO=<denne grenen> STANDALONE=/tmp/proverom.html node scripts/fittingroom/build.mjs
```

Bygget skriver også `public/fittingroom/studio/index.html` og `studio.js` i utekos-v2. De skal ikke skyves uten eiers ja, siden main der er publisert.

## Hvor forhåndsvisningen ligger

`site/forhandsvisning/proverom/studio/index.html` på denne grenen er bygget med oppskriften over (mannekeng som standard, `?figur=person` for personen). Mappen er bare til gjennomsyn og skal fjernes før grenen flettes til main.

## Kontrollert

Hodeløs Chromium, 1440 × 900, 1024 × 768 og 390 × 844: de fire plaggvalgene, «Min figur», Dame og Herre, sammenligning av to størrelser, uten sidefeil. Ikke kontrollert: `scripts/fittingroom/verify.mjs` i utekos-v2 (krever lokal Next.js), Safari, fysisk mobil, Apple-versjonen, glidelås og omstilling i bevegelse.

## Rommet i 3D

`scripts/proverom/rom.py` bygger rommet i Blender og rendrer det i Cycles: vindusvegg i eik mot vinterfjorden med snøfjell og graner, pusset vegg, sementgulv, svevende eikebenk med ullpledd, og lav sol gjennom greiner som står utenfor bildet. Det erstatter det KI-genererte `fjord.jpg` (1024 × 1536), som ble mykt på store skjermer.

Kameraet er regnet ut fra avtalen i `placeRoom()`: bakveggen møter gulvet 72,4 % ned i bildet, hjørnet står 19,2 % inn, og vinduslinjen går ned til 82,4 % i venstre kant. Skriptet måler linjene i den ferdige scenen og stopper hvis de bommer med mer enn 0,2 % av bildet. Derfor står `viewer.mjs` og `studio.css` urørt: bare bildefilen byttes.

```sh
blender -b --factory-startup -P scripts/proverom/rom.py -- <ut-mappe> --height 3072 --samples 256
```

Skriptet skriver `rom.jpg` og `rom.json` (målt avtale og innstillinger). `--check` måler bare avtalen uten å rendre. Grantreet hentes fra 3D-biblioteket (BlenderKit: bare i rendrede bilder, aldri som modellfil eller geometri i repoet). Uten biblioteket tegnes enkle kjegler.

Bildet i forhåndsvisningen er 2048 × 3072 og 345 kB (dagens er 1024 × 1536 og 353 kB), rendret lokalt (Metal, 256 prøver, ti minutter, 8,6 GB minne) fordi poden ikke hadde ledig GPU. Skyggene på vegg og gulv kommer fra et gitter av greiner utenfor bildet, og utsikten er dempet for kameraet gjennom glasset, slik en fotograf eksponerer ute og inne hver for seg. Lyset inn i rommet er uendret av det.

Det ferdige bildet ligger her som `fjord.jpg`. I utekos-v2 legges det inn slik, i tillegg til patchen over:

```sh
cp <denne mappen>/fjord.jpg public/fittingroom/studio/fjord.jpg
```

Fra en ny rendring lages nettbildet med `ffmpeg -i <ut-mappe>/rom.jpg -q:v 3 -pix_fmt yuvj444p fjord.jpg` (SSIM 0,986 mot rendringen).

Første rendring ble satt inn i prøverommet og sammenlignet med dagens bilde i utsnittet en pc viser (radene 44–86 % av bildet). Den var skarp, men flatere. Derfor har puss og sement fått flekker på håndsbredde og fint korn, sola ujevne skygger, granene snø i klatter, og lia faller brattere så fjorden synes over grantoppene.

Kontrollert med det nye rommet i hodeløs Chromium: 1440 × 900 (2x), 1920 × 1080, 1024 × 768 og 390 × 844 (2x), de fire plaggvalgene, sammenligning av to størrelser og `?figur=person`, uten sidefeil. Ikke kontrollert: Safari og fysisk mobil.

## Ikke gjort

En master i 4096 × 6144 fra poden, og et eget, mindre bilde til mobil hvis filstørrelsen skal ned (`build.mjs` kjenner i dag bare ett filnavn).
