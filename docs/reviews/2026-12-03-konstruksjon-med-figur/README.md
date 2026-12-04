# Studiekjeden med mannekeng på konstruksjonsstudien (revisjon 4)

3. desember 2026, Claude. Status: **Til vurdering.** Visuell godkjenning tilhører prosjekteier. Ingenting er publisert eller sjekket inn.

Prosjekteier svarte 3. desember «Ja» på «Skal jeg flytte kjeden til konstruksjonsstudien nå, med ny identitetslås for armmerket?». Revisjon 4 er derfor [revisjon 3](../2026-12-03-figur-157-modusskifte/README.md) bygget på grunnformen etter plaggmålene, [`techdown-parkas-liten-konstruksjon.blend`](../2026-12-03-liten-konstruksjonsmaal/README.md) (SHA-256 `cb47551f…`, uendret før og etter).

## Hva som er nytt i forhold til revisjon 3

| Del | Revisjon 3 (gammel grunnform) | Revisjon 4 |
| --- | --- | --- |
| Grunnform | Kalibrert bare på rygglengde. | Plaggmålene fra 2. desember: kamre, snorkanal, bredder, erme, mansjett, muff, baklomme og hette. Se måltabellen i [konstruksjonsstudien](../2026-12-03-liten-konstruksjonsmaal/README.md). |
| Merket på armen | Senter z 1,414. | I ermekammer 2, senter z 1,523, etter produktfotoene ([bilde](bilder/merke-mansjett-hode-hals.jpg)). Flyttet stivt i konstruksjonsstudien; ikke endret her. |
| Mansjett | 6,6 cm høy, kryssformet tommelhull. | 9,9 cm høy med rett tommelåpning (2,9 cm). |
| Erme | Fire kamre under merket skjøvet sammen 17,2 cm. | Partiet under merket (nedre del av kammer 2 og kammer 3–5) skjøvet sammen 18,9 cm, til 59 % lengde. |
| Figurens høyde i plagget | Nakkebunnen på z 1,670. | Nakkebunnen på z 1,720, så haken står i kragekanten. Se under. |
| Føtter | Tærne pekte innover og føttene krysset hverandre. | Føttene står under hoftene og peker fram (7° utover). |
| Hengende frontpanel | Nedre ende (kragen) krøllet inn mot beina. | Henger flatt, høyst 2,5 cm bak panelets midtflate. |
| Identitetslås | Én lås for alle filer. | Egen variant for konstruksjonsstudien. Hovedmodellens lås er urørt. |

Bevegelsene og tidslinjen er de samme som i revisjon 3: langform → parkas (bilde 1–273), parkas → jakke (273–345), livsstramming (346–392) og oppjustert (400–520). Se [bildene](bilder/modusskifte-bilde-8-157.jpg), [fortsettelsen](bilder/modusskifte-bilde-190-333.jpg) og [liv og oppjustert](bilder/liv-og-oppjustert-bilde-358-488.jpg). De fire stillingene: [oversikt](bilder/fire-stillinger.jpg).

## Figuren står høyere i plagget

Kragen står 4,7 cm høyere foran i den nye grunnformen (kragekant z 1,792). Med figuren på samme høyde som i revisjon 3 gikk hodet gjennom kragen foran. Figuren er derfor hevet 5 cm, så haken hviler i kragekanten og plaggets skuldre ligger nærmere figurens. Det var mitt valg, ikke et mål. Prosjekteier bekreftet høyden senere samme dag («Ja, riktig høyde»). Følgene:

- **Føttene står 15,8 cm over langformens nederkant** (gulv z 0,383, nederkant z 0,225; før 10,8 cm). Viseren har ikke gulv.
- **Ermene er skjøvet sammen 18,9 cm.** Ermet er 61 cm fra armhulen til mansjettkanten, og armene er 15 % lengre enn figurens egne (før 14 %).
- **Snorkanalen ligger ved låret.** Kanalen (z 0,935–0,960) ligger 56 cm over gulvet. Hendene henger høyere enn gripepunktene. Høyre hånd tar derfor sidesnoren 3,5 cm under låsen, ikke i løkkas nederste punkt, og kroppen lener seg til siden som før.
- **Eggformen under kragekanten er trukket inntil 0,9 cm inn**, så den ligger innenfor kragen. Det kan ses som en svak fordypning når fronten er åpen.

## Identitetslåsen

`references/identity-lock.json` har fått `variants.liten_konstruksjon` med de tre hashene for merket, logoen og merkekanten i konstruksjonsstudien. Hashene er regnet ut på nytt i `techdown-parkas-liten-konstruksjon.blend` og i `techdown-parkas-liten-r4-bevegelser.blend` og er like i begge, og like kandidatverdiene i `../2026-12-03-liten-konstruksjonsmaal/kontroll-konstruksjon.json`.

- **Hovedmodellens lås (`objects`) er uendret.** `npm run build` bruker den for `source/techdown.blend`, der merket står som før. Hadde jeg byttet den, ville hovedbygget stoppet.
- **Varianten gjelder bare filer med scene-egenskapen `liten_konstruksjon`.** Oppslaget ligger i `identity_objects()` i `scripts/garment_state.py` og brukes av `scripts/blender_job.py`, `scripts/export_animation.py` og trinn 4 her.
- **To nye tester** i `tests/test_project.py` låser hovedlåsens verdier og krever at hver variant låser de samme tre delene.

## Kjeden (revisjon 4)

Hver fil bygges av et skript fra den forrige. Skriptene kontrollerer kilden og nekter å overskrive DEST. Trinn 1 stopper hvis konstruksjonsstudien har fått ny SHA-256. Studiene fra revisjon 2 og 3 er beholdt.

| Fil i `source/studies/` | Skript | Innhold |
| --- | --- | --- |
| `techdown-parkas-liten-r4-deler.blend` | `01_deler_ermer_hals.py` | `Hood panel stitch ±0.038` fjernet, ermene skjøvet sammen under merket, hettekanten følger frontpanelet. 92 produktobjekter. |
| `techdown-parkas-liten-r4-figur.blend` | `02_figur_tilpass.py` | Mannekeng på 157 cm fra `.tools/figur/mannekeng-raa.blend`. Håndleddet 2 cm inne i mansjetten. |
| `techdown-parkas-liten-r4-omvrenging.blend` | `03_bygg_omvrenging.py` | Omvrengingen med figuren som hindring. Rygglengde 152 / 103 / 80 cm. |
| `techdown-parkas-liten-r4-bevegelser.blend` | `04_bygg_bevegelser.py` | Hender og kropp, livsstramming, oppjustert. Kilde for `build-animation --source`. |

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
R=docs/reviews/2026-12-03-konstruksjon-med-figur
S=source/studies/techdown-parkas-liten
$B --background --factory-startup $S-konstruksjon.blend --python $R/01_deler_ermer_hals.py -- $S-r4-deler.blend $R/01-deler-ermer-hals-rapport.json
$B --background --factory-startup $S-r4-deler.blend --python $R/02_figur_tilpass.py -- .tools/figur/mannekeng-raa.blend $S-r4-figur.blend $R/02-figur-tilpass-rapport.json
$B --background --factory-startup $S-r4-figur.blend --python $R/03_bygg_omvrenging.py -- $PWD/$S-r4-omvrenging.blend $PWD/$R/03-bygg-omvrenging-rapport.json
$B --background --factory-startup $S-r4-omvrenging.blend --python $R/04_bygg_bevegelser.py -- $PWD/$S-r4-bevegelser.blend $PWD/$R/04-bygg-bevegelser-rapport.json
.venv/bin/python scripts/project.py build-animation --source $S-r4-bevegelser.blend
```

Høyder som før var faste tall for den gamle grunnformen, leses nå fra modellen: snorkanalen (z 0,9475), hvor langt opp oppjustert virker (z 1,3965), gripehøyden (z 0,9615), nakkesonen og frontpanelets topp. Viserens gripepunkt for oppjustert (`web/grip-pose.mjs`) leser også kanalens høyde fra modellen.

## Kontroller

Gjennomstikking (kroppen mot plagget; største verdi i cm, negativt er klaring; `gjennomstikking.json`): langform −2,2 eller bedre; under bøyen (bilde 90) 1,0 i 3 % av cellene ved brystet; parkas −0,1; jakkebrettet (bilde 313) −0,3; jakke 2,3 ved armhulehøyde (baklommen, se begrensninger); livsstramming −1,0; oppjustert −1,5.

Håndleddet treffer målet innen 0,1 cm i 21 av 25 kontrollerte bilder. Avvikene: 5,0 cm i bilde 358 (hånden finner sidesnoren), 1,7 cm i 378 (snoren stram), 1,5 cm i 412 (grepet i oppjustert) og 1,3 cm i 90.

| Leveransekontroll | Resultat |
| --- | --- |
| glTF Validator | 0 feil, 0 advarsler. |
| Filstørrelse | 61,4 MB (61 360 760 byte), under budsjettet på 64 MiB. |
| Blender-gjenimport, 84 bilder | Største avvik 0,067 mm. Kravet er 0,25 mm. 233 430 produkttrekanter, ingen flater uten areal. |
| Three.js GLTFLoader | Består, også ved spoling fram og tilbake. |
| Rygglengde 80–152 cm | 73 lengder består, største avvik 0,005 cm. 152,0 / 103,0 / 80,0 i bilde 1 / 273 / 345. |
| Farge | Består. |
| Merket på armen | De tre hashene stemmer med varianten `liten_konstruksjon` i hvert trinn og i eksporten. |
| Hovedbygget (`npm run build`) | Består med uendret lås. `source/techdown.blend` har samme SHA-256 før og etter (`0920c6fb…`). |
| Ruff, Python- og JavaScript-tester | Består. 33 Python-tester (to nye) og 45 JavaScript-tester. |

Leveransen er `.deliveries/delivery-0544bfbb3d6449a1b8250c61fcfe6372`, bygget fra `techdown-parkas-liten-r4-bevegelser.blend` (SHA-256 `8bec0159…`). Tidligere leveranser er beholdt. Det første leveransebygget stoppet på ti flater uten areal i mannekengens hals; trinn 2 fjerner dem nå og kontrollerer selv. `product.json`, `site/`, `source/techdown.blend` og utekos-v2 er ikke endret.

Kontrollert i den innebygde nettleseren (Chromium), 3. desember, uten feil i konsollen:

- **Skrivebord (1024 × 768):** guiden «Langform → parkas» (fire grep), «Parkas → jakke» (tre grep), «Oppjustert» (to grep) og «Stram livet i langform», alle styrt med tastatur til sluttstillingen ([snor](bilder/viser-guide-snor-desktop.jpg), [jakke](bilder/viser-guide-jakke-desktop.jpg), [oppjustert](bilder/viser-guide-oppjustert-desktop.jpg)). Visningen «Armlogo» viser merket på den nye plassen ([bilde](bilder/viser-armlogo-desktop.jpg)).
- **Emulert mobil (375 × 812):** «Langform → parkas», alle fire grep med tastatur, uten vannrett rulling ([snor](bilder/viser-guide-snor-mobil.jpg), [parkas](bilder/viser-guide-parkas-mobil.jpg)).

Ikke kontrollert: Safari og fysisk telefon, dra med mus eller berøring i guiden, «Jakke → langform», «Parkas → langform» og «Oppjustert → langform», og avspilling av hele tidslinjen i nettleseren. Bildene i `bilder/` fra Blender er gjengitt med enkel belysning, ikke produktlys.

## Begrensninger og det som står igjen

- **Mansjetten trukket over hånden med tommelen gjennom åpningen er ikke modellert.** Hånden kommer ut av mansjettåpningen, og tommelåpningen står tom over håndleddet. Prosjekteiers bilder 3. desember viser begge måtene å bære mansjetten på.
- **Ermene er skjøvet sammen til 59 % under merket.** Det følger av figurhøyden og ermelengden på 61 cm. Armhule → mansjettkant er 61,2 cm i konstruksjonsstudien mot målt 57; spørsmålet står åpent der.
- **Baklommen krysser kroppens side i jakkestilling**, inntil 2,3 cm ved armhulehøyde (z 1,6). Den ligger inne i plagget og er ikke synlig utenfra.
- **Høyre hånd er 5,0 cm fra sidesnoren i bilde 358**, når den finner snoren, og 1,7 cm når snoren er stram (bilde 378).
- **Parkas → jakke går fort** (72 bilder, 3 sekunder), og hendene går helt opp til kragen. Uendret fra revisjon 3.
- **Kroppen lener seg mye til siden i livsstrammingen**, og hele overdelen følger stivt med.
- **Åpne spørsmål i konstruksjonsstudien gjelder fortsatt:** hvor 43 cm mellom glidelåsene er målt, glidelåslengden (69,3 mot målt 76), og hettens krone.
- **«Rygglengde · Liten» er uendret** og viser mellomlengdene midt i bevegelsen.
- **Hovedmodellen `source/techdown.blend` er ikke endret** og er ikke størrelseskalibrert.
