# Konstruksjonsmål for Liten: ny grunnform

3. desember 2026, Claude (økten «Handoff 3D Liten»). **Til vurdering.** Ingenting er visuelt godkjent, publisert eller committet. `product.json`, `site/`, `animation/`, `references/identity-lock.json` og alle eksisterende .blend-filer er uendret.

Grunnlag: prosjekteiers plaggmål 2. desember, samlet i `utekos-fit-studio-discovery/HANDOFF-3D-LITEN.md` (ID-ene GM3-, GM4-, GM5-, GM6-). **Ingen toleranser er godkjent.** Tabellen viser derfor mål, før og etter, uten å kalle noe «innenfor».

## Filer

| Fil | Innhold |
| --- | --- |
| `source/studies/techdown-parkas-liten-konstruksjon.blend` | Ny grunnform i bilde 1. Bygget fra `techdown-parkas-liten-rygglengde.blend` (SHA-256 `37b91b3d…`, uendret før og etter). Formnøklene er bare flyttet med grunnformen og er ikke gyldige alene. |
| `source/studies/techdown-parkas-liten-konstruksjon-omvrenging.blend` | Samme grunnform med åpning, omvrenging, snorstramming og jakkebrett beregnet på nytt (bilde 1–345). |
| `bygg_konstruksjon.py` | Bygger grunnformen. Alle valg står som parametre øverst. |
| `bygg_omvrenging.py` | Kopi av `../2026-12-02-omvrenging/bygg_omvrenging.py` der bare kildekontrollen er endret. |
| `kontroll.py` | Tilleggsmålinger og kvalitetskontroll (leser bare). |
| `bygg-rapport.json`, `omvrenging-rapport.json` | Byggets egne tall. |
| `kontroll-rygglengde.json`, `kontroll-konstruksjon.json`, `kontroll-konstruksjon-omvrenging.json` | Før og etter med samme metode. |
| `fit-studio-metode/` | Fit Studio-skriptene (`measure_construction.py`, `measure_garment.py`, `measure_stations.py`) kjørt uendret på den nye filen. |
| `for-og-etter.jpg`, `detaljer.jpg`, `moduser.jpg` | Kontrollbilder (Workbench, ikke produktlys). |
| `merke-plassering.jpg` | Produktfoto og modell side om side: armmerkets plassering. |

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
R=docs/reviews/2026-12-03-liten-konstruksjonsmaal
$B --background --factory-startup source/studies/techdown-parkas-liten-rygglengde.blend \
  --python $R/bygg_konstruksjon.py -- source/studies/techdown-parkas-liten-konstruksjon.blend $R/bygg-rapport.json
$B --background --factory-startup source/studies/techdown-parkas-liten-konstruksjon.blend \
  --python $R/bygg_omvrenging.py -- source/studies/techdown-parkas-liten-konstruksjon-omvrenging.blend $R/omvrenging-rapport.json
$B --background --factory-startup source/studies/techdown-parkas-liten-konstruksjon.blend \
  --python $R/kontroll.py -- $R/kontroll-konstruksjon.json
```

Skriptene nekter å overskrive DEST. `bygg_konstruksjon.py` godtar også `techdown-parkas-liten-r2-deler.blend` som kilde.

## Mål, før og etter (cm)

«Etter» er målt i `kontroll-konstruksjon.json` der ikke annet står.

| Del | Fysisk | Før | Etter | ID |
| --- | --- | --- | --- | --- |
| Glidelås og hempe på overarmen | finnes ikke | til stede | fjernet (94 objekter) | GM5-01 |
| Kamre under snoren, fra kanten og opp | 8 / 15,5 / 16 / 16 / 15,5 | 15,1 / 16,2 / 16,2 / 10,3 / 10,8 | 8,0 / 15,5 / 16,0 / 16,0 / 15,5 | GM4-03 |
| Høyde på snorkanalen | 2,5 | 0,4 | 2,5 | GM4-04 |
| Flat bredde i snorkanalen | 58 | 46,3–46,8 | 57,1–57,7 | GM4-05 |
| Flat bredde 5 cm over kanten | 61 | 51,5 | 60,6 | GM4-06 |
| Nederste glidelåstann → kanten | 89,5 | 77,0 | 89,5 | GM4-07 |
| Flat bryst ved armhulen | 54 | 50,7–53,5 | 53,9–54,3 (z 1,45–1,50) | GM3-01 |
| Armhule → ytre mansjettkant | 57 | 42,7 (Fit Studio-metoden: 52,2) | 61,2 (Fit Studio-metoden: 65,8) | GM4-13 |
| Flat ermebredde 2,5 cm under armhulen | 18 | 20,5 | 18,3 | GM4-14 |
| Mansjetthøyde | 10 | 6,6 | 9,9 | GM4-15 |
| Mansjettåpning, flat | 10 | 12,1 | 10,0 | GM2-08 |
| Tommelhull | rett åpning, 3 cm, uten kryss | kryss, 2,6 × 1,5 | rett åpning, 2,9 × 0,9 | GM4-16 |
| Halssøm → skuldersøm (øverste ermesøm) | 13 | 27,4 (til ermets topp: 7,9) | 13,0 | GM4-20 |
| Muff, øvre kant søm til søm (langs kurven) | 23,5 | 30,1 | 23,5 | GM4-17 |
| Muff, nedre kant søm til søm (langs kurven) | 29 | 27,4 | 29,1 | GM4-18 |
| Baklomme, høyde | 27 | 21,3 | 27,0 | GM2-06 |
| Baklomme, bredde langs ryggen | 57 | 53,3–55,4 (korde 41,4) | 55,4–57,2 (korde 43,1) | GM3-03 |
| Hettehøyde midt bak | 32 | 27,9 | 32,6 | GM2-03 |
| Halstopp → innvendig hettetopp | 29 | 28,6 | 28,4 | GM6-03 |
| Ermekamre, lengde midt på ermet (kammer 1→5) | 11 / 14,5 / 14,5 / 14 / 11 | 9,8 / 11,0 / 11,0 / 10,4 / 11,6 | 11,0 / 14,5 / 14,5 / 13,9 / 11,2 | L13–L17 |
| Ermekamre, lengde langs oversiden (kammer 1→5) | 10 / 15 / 14,5 / 14 / 11,5 | som over | som over (sømmene står vinkelrett på ermet) | L12–L17 |
| Ermekamre, lengde langs undersiden (kammer 2 fra armhulen, 3, 4, 5) | 11,5 / 15 / 15 / 11 | 3,3 / 11,0 / 10,4 / 11,6 | 11,1 / 14,5 / 13,9 / 11,2 | L14–L17 |
| Avstand mellom frontglidelåsene, bue over fronten | 43 «midt på brystet» | 25,0–28,7 midt på glidelåsen, størst 35,9 nederst | 27,6–30,5 midt på glidelåsen, størst 38,4 nederst | GM6-01 |
| Frontglidelås, sideveis løp per side (avledet) | ≈28 | ≈20 | ≈20 | GM6-02 |

Uendret og fortsatt riktig: 6 kamre over og 5 under snoren, 5 ermekamre under skulderpartiet, rygglengde 152,0, brystlommeglidelås 12,4–13,0 (flyttet stivt), oransje snorer, glidelåstopper 15,4 fra hverandre.

Følger av endringene, ikke egne mål i overleveringen:

- Halstoppen foran ligger 4,7 cm over hettesømmen midt bak (før 0). Frontlengden langs stoffet er 160,5 (Fit Studio-metoden; fysisk 158–160, før 156,1).
- Frontglidelåsen langs tennene er 69,3 per side (før 76,5; målt 76, størrelsesskjema 72).
- Bredde erme til erme er 63,4 (før 57,1).
- De fire kamrene over glidelåssømmen er 14,9 / 14,9 / 14,0 / 12,1. Øverste kammer er 6,7 bak og 11,4 foran.

## Tolkninger og valg (ikke målte fakta)

1. **Glidelåsen ender på første søm over snorkanalen.** 89,5 = 71 + 2,5 + 16, og studiobildet `../2026-11-26-maalereferanse/bmonitor-20261127T222219197Z-15850.jpg` viser gliderne på den sømmen. Kammeret mellom kanal og glidelåsende er derfor 16 cm.
2. **Kamrene over er ikke målt enkeltvis.** De er skalert likt (0,93) så summen stemmer med rygglengde 152 og frontlengde 160.
3. **Halstoppen foran er høyere enn hettesømmen bak.** Frontlengde 158–160 mot rygglengde 152. Løftet (4,7 cm) er valgt så frontlengden langs stoffet blir 160. Hetten følger med, og hettehøyde 32 og 29 cm til hettetoppen faller da på plass uten egne grep.
4. **Omkrets = 2 × flat bredde.** Bredden sett forfra følger produktfotoet (`references/techdown-forside-full (1).jpg`). Resten av omkretsen er lagt i dybden, så nederdelen er blitt rundere (43 × 32 cm mot 39 × 24).
5. **Kammermålene på ermet er lengder langs ermet, ikke bredder på tvers (prosjekteier 3. desember).** På liggende plagg er hvert kammer målt langs oversiden («topp»), midten og undersiden. Ved armhulen er undersiden 0. Min tidligere tolkning (bredde på et luftig kammer, med tillegg for loft) er feil og er tatt ut. Sømringene i modellen står vinkelrett på ermet, så hvert kammer har én lengde; midtmålet styrer. Den eneste målte bredden på ermet er B3 (18 flatt, 2,5 cm under armhulen) og mansjettåpningen (10). Ermets bredde ellers er ikke målt; den følger kildemodellen skalert til B3.
6. **Ermet har fem kamre; mansjetten er ikke et kammer, og kammer 1 er det øverste (prosjekteier 3. desember).** Partiet over øverste ermesøm er skulderpartiet (7 cm i modellen), ikke et kammer; den sømmen er derfor brukt som skuldersøm i tabellen. Kammerlengdene er satt direkte etter målene, uten skalering. Da blir armhule → mansjettkant 61,2 og ikke 57: undersiden summerer til 11,5 + 15 + 15 + 11 = 52,5 før mansjetten (10).
7. **Ermet henger fritt under armhulen** (minste avstand til kroppen 1,2 cm) og fester seg i et skulderåk. Før lå ermet inne i kroppen i hele lengden. Kroppen er derfor smalere under armhulen (ca. 34–36 cm) enn ved skuldrene. Ermet er løftet etter produktfotoet: armhulen ligger på z 1,522 og mansjettkanten på z 0,910, rett under snorkanalen.
8. **Muffens høyde (23,5) og plassering over glidelåssømmen (2 cm) er beholdt.** De er ikke målt.
9. **Armmerket er plassert etter produktfotoet, ikke etter gammel høyde.** Prosjekteier ba 3. desember om en vurdering mot et ekte bilde. I `references/techdown-full-diagonal (1) (2).jpg` og `references/techdown-forside-full (1).jpg` sitter merket i ermekammer 2 (under første ermesøm), i øvre del av kammeret (18–33 % ned), på utsiden av armen og omtrent i armhulehøyde. Modellen har nå merket der: 28 % ned i kammer 2, senter z 1,523 (armhulen 1,522). Det er flyttet stivt og ligger 0,23 / 0,24 cm utenfor ermeflaten oppe og nede (kilden: 0,22 / 0,25). Se `merke-plassering.jpg`. Prosjekteier svarte 3. desember: «Plasseringen av merket på armen er ok» (registrert av Fit Studio-økten som E-PHYS-012).

## Ikke løst

- **GM6-01 / GM6-02, frontglidelåsene.** Avstanden sett forfra stemmer med produktfotoet og studiobildet (ca. 26 cm midt på, 31–33 nederst), men buen over fronten er 28–31 cm midt på og 38 nederst, ikke 43. De fem zip-målene (14,5 øverst, 43 midt på, 76 langs tennene, 89,5 til kanten, frontlengde 160) passer sammen på et flatt plagg, men gir da glidelåsender bredere enn plagget (71 cm mot 58). Jeg har ikke flyttet glidelåsene sideveis. Trenger avklaring: i hvilken høyde og på hvilken måte er 43 målt?
- **Glidelåslengden** er blitt 69,3 fordi 89,5 og frontlengden nå styrer endepunktene. Målt 76, skjema 72.
- **Hettens konstruksjon.** Modellen har fortsatt midtfelt, ikke rund krone. Jeg har ikke referansefoto av hettetoppen.
- **Silhuetten ved armene** er 6,5 cm bredere enn før og bredere enn produktfotoet (ca. 54–57).
- **Muffdybde og loft** kan fortsatt ikke måles i en statisk enkeltflate (GM5-07, GM4-22).
- **Armhule → mansjettkant** er 61,2 mot 57. Kammerlengdene og mansjetten (begge bekreftet av prosjekteier) summerer til 62,5, så de to målene kan ikke begge stemme slik de er lest. Kammer 1 og 2 har ulik lengde langs over- og undersiden på plagget (10 / 11 / 0 og 15 / 14,5 / 11,5); modellen har rette sømringer og én lengde per kammer.
- **Hovedmodellen `source/techdown.blend`** er ikke endret. Den er ikke størrelseskalibrert.

## Kontroller

Gjort:

- Kilden `techdown-parkas-liten-rygglengde.blend` har samme SHA-256 før og etter alle kjøringer.
- Begge nye filer åpnes på nytt i Blender 5.2.3: 94 produktobjekter, 192 486 trekanter (uendret), 0 ugyldige drivere, bilde 1–345. 16 flater uten areal i `Hood rear adjustment tab` fantes fra før.
- Omvrengingen består byggeskriptets egne kontroller: rygglengde 152,0 / 103,0 / 80,0 i bilde 1 / 273 / 345, jevn forkorting, ingen andre nøkler endret. Jakkebretten ligger på z 0,961, altså i snorkanalens overkant (0,935–0,960).
- Merket på armen er flyttet stivt til plasseringen i produktfotoet (punkt 9). Lokal geometri, UV og materialer er identiske (`badge_local_geometry` i kontrollfilene).
- `ruff check` på skriptene i denne mappen består.
- Egen visuell vurdering av `for-og-etter.jpg`, `detaljer.jpg` og `moduser.jpg`: formen henger sammen uten hull eller gjennomstikk jeg kan se i disse vinklene. Ermene står rettere og lenger ut enn på fotoet, og toppen av ermet har en synlig vulst. Baklommens åpning har loddrette folder midt bak.

Ikke gjort:

- Ingen GLB-eksport, glTF-validering, nettleser- eller mobilkontroll. `build-animation` bytter `animation/`-lenken som den andre økten bruker, og eksporten stopper på identitetslåsen (se under).
- Ingen kontroll av bilde 400–520 (oppjustert med mannekeng). De formene tilhører r2-kjeden.
- Ingen produktlys-render og ingen fargekontroll. Materialer og UV er ikke rørt, men kvilteteksturen er strukket der flaten er strukket.
- `npm test` og `npm run build` er ikke kjørt: ingen kode i `scripts/`, `web/` eller `tests/` er endret.

## Prosjekteiers bilder på kropp, 3. desember

Seksten bilder av Liten båret av prosjekteier, med tommestokk, ligger i `references/liten/user-2026-12-03/` (lagt inn av r3-økten, se `sources.json` der). Jeg har sett på alle. Tommestokken ligger for det meste foran plagget og skrått mot kamera, og ermet er skjøvet sammen på armen, så bildene gir ikke nye konstruksjonsmål. Modelltallene under er målt read-only med `kontroll_bilder.py` (`kontroll-bilder-2026-12-03.json`); filen `cb47551f…` er uendret.

| Bilde | Det bildet viser | Modellen | Vurdering |
|---|---|---|---|
| 15 | Tommestokken ligger på skulderen med 0 ved kragen; skuldersømmen krysser ved ca. 13–13,5 | 13,0 | Støtter målet 13 (GM4-20). Eneste avlesning jeg stoler på. |
| 04, 05 | Tommelåpningen er en spalte på langs i mansjettens søm, uten kryss | Spalte 2,9 cm, 7–8° fra ermeaksen, 3,2 cm fra mansjettkanten og 5,2 cm fra ermeenden, på forsiden | Form og retning stemmer. Avstanden fra kanten kan ikke leses av bildene. |
| 06, 07 | Med tommelen gjennom spalten dekker mansjetten hånden til knokene | – | Forenlig med 3,2 cm fra kanten. Ikke målt. |
| 01 | Hetta er minst ca. 23 cm bred utvendig i øyehøyde; tommestokken ligger foran ansiktet, så reell bredde er større | Største utvendige bredde 23,4 | Tyder på at modellens hette er noe smal. Usikkert: prosjekteier har lue under, og det finnes ikke noe mål for hettebredde i måltabellen. |
| 01, 02 | Frontglidelåsene går raskt utover fra toppene; grovt anslag 23–26 cm fra hverandre omtrent 10 cm under toppene | 19,7 ved 10 cm, 25,0 ved 30 cm under toppene | Tyder på at låsene sprer seg tidligere enn i modellen. Anslaget har ukjent dybde og vidvinkel og er ikke et mål. Det avgjør ikke hvor 43 cm er målt. |
| 10, 11, 16 | Ermet på armen med tommestokk fra skulderen og langs undersiden | – | Ermet er skjøvet sammen på armen. Kan ikke brukes for 57 cm eller kammerlengder. |
| 09, 12 | Mansjett og nederste ermekammer | – | Tommestokken ligger skrått; ingen avlesning. |

Ingenting i modellen er endret på grunnlag av bildene. Spørsmålene om 57, 43 og 76 står fortsatt åpne.

## For sammenslåing med r2-kjeden

- Status senere 3. desember (lagt inn av r4-økten): kjeden er kjørt på konstruksjonsstudien som revisjon 4, etter prosjekteiers «Ja». Se `../2026-12-03-konstruksjon-med-figur/README.md`. Identitetslåsen har fått varianten `liten_konstruksjon` med kandidatverdiene herfra; hovedmodellens lås er urørt. Trinn 1 i r4 stopper hvis `techdown-parkas-liten-konstruksjon.blend` får ny SHA-256 (nå `cb47551f…`). Punktene under er historikk.

- Status 3. desember: r2-økten har levert revisjon 2 på den gamle grunnformen (`techdown-parkas-liten-r2-oppjustert.blend`, se `../../overlevering/2026-12-03-revisjon-2.md`). r2-kjeden er **ikke** kjørt på konstruksjonsstudien. Den venter på prosjekteiers avgjørelse om identitetslåsen og figurhøyden.
- `techdown-parkas-liten-konstruksjon-omvrenging.blend` er bygget uten mannekeng. Med figur må omvrengingen bygges med `../2026-12-03-elementaere-feil/03_bygg_omvrenging.py`, som bruker mannekengen som hindring. Ellers ligger innerlaget inne i kroppen. r2-tidslinjen har også livsstramming i bilde 346–392, som min fil ikke har.
- Status senere 3. desember: mannekengkjeden bygges i revisjon 3 (`../2026-12-03-figur-157-modusskifte/`, `techdown-parkas-liten-r3-*.blend`), fortsatt på den gamle grunnformen. Der er figuren 157 cm og ermet skjøvet sammen under merket. Når kjeden kjøres på konstruksjonsformen, må den forkortelsen regnes på nytt for mansjettkant z 0,910 og de nye kammerlengdene, og identitetslåsen byttes samtidig. Opplyst av r3-økten, ikke kontrollert av meg.
- Konstruksjonsformen har rett tommelåpning uten kryss. Prosjekteiers tilbakemelding om mansjetter som er «sprukket» ved tommelen gjelder den gamle grunnformen.
- Kjør r2-skriptene med `techdown-parkas-liten-konstruksjon.blend` som kilde. Kildekontrollen i dem må peke dit.
- **Identitetslåsen stopper eksporten.** Merkets verdensmatrise er endret, så de tre hashene i `references/identity-lock.json` stemmer ikke for de nye filene. Nye verdier står under `identity_lock_candidates` i `kontroll-konstruksjon.json`. Jeg har ikke endret låsefilen, fordi r2-kjeden på den gamle grunnformen fortsatt bruker de gamle verdiene. Låsen må byttes samtidig som r2-kjeden kjøres på den nye grunnformen. Plasseringen er vurdert mot produktfotoet etter prosjekteiers beskjed 3. desember (punkt 9): senter z 1,523 på overarmens utside, mot 1,414 før.
- Mannekengens armer må tilpasses på nytt: armhulen ligger på z 1,52 (før 1,30) og mansjettkanten på z 0,91.
- Fit Studio-skriptets «armhule → mansjett» inneholder 4,5–8 cm metodeavvik (banen hopper til motsatt side av mansjettkanten og via begge kantringene). Se `sleeve` i kontrollfilene for den rette avstanden.

## Neste handling

Prosjekteier ser på `for-og-etter.jpg` og `moduser.jpg` og svarer på tre ting: (1) hvor 43 cm mellom glidelåsene er målt, (2) hvordan 57 cm fra armhule til mansjettkant er målt, siden kamrene og mansjetten gir 62,5. Merkets plassering er godkjent av prosjekteier (E-PHYS-012). Deretter kjøres r2-kjeden på den nye grunnformen og Fit Studio måler på nytt.
