# Reklamenivå: hva ekte filmer gjør, og hva vi bygger om

28. desember 2026. Eier så ny mannekeng, miljøene i studioet og prøverommet og svarte at det er «svært langt unna» nivået i en profesjonell TV-reklame, og at jeg selv må finne og se ekte filmer. Dette er gjennomgangen og metodebyttet den førte til.

## Filmene

Sett i hodeløs Chromium, tolv enkeltbilder fra hver, jevnt fordelt. Ingenting er lastet ned, og ingen bilder fra filmene ligger i repoet. Tidene under er sekunder inn i filmen.

| Film | Kanal | Lengde | Hva den er |
| --- | --- | --- | --- |
| [New Generation Weightless Down Jacket Redefined](https://www.youtube.com/watch?v=yazEySwqr5I) | Bosideng Official | 30 s | TV-reklame for dunjakke |
| [Craftsmanship](https://www.youtube.com/watch?v=QSA0PYonI98) | Canada Goose | 30 s | Håndverk, nærbilder av stoff og merke |
| [Color in the City, FW 26](https://www.youtube.com/watch?v=xqCUPUsKW2c) | Canada Goose og Musinsa | 31 s | Motefilm i by |
| [Holiday 23](https://www.youtube.com/watch?v=w7tQBYRILUY) | Canada Goose | 57 s | Julefilm, kulisser og tegnefilm |
| [Moncler Grenoble FW24](https://www.youtube.com/watch?v=zkxP0BwXjT4) | Moncler | 15 s | Kampanjefilm |
| [Moncler Grenoble, Fall/Winter 2022](https://www.youtube.com/watch?v=eyAc4cSM6vI) | Moncler | 60 s | Skikjører på vulkan i Chile |
| [Hydrenalite Down Hoodie](https://www.youtube.com/watch?v=y3uLg_DTOcw) | The North Face | 38 s | Produktgjennomgang i verksted |
| [Introducing Circaloft](https://www.youtube.com/watch?v=hR572cbM9Ec) | The North Face | 30 s | Teknologilansering, by og natur |
| [Winter Wherever](https://www.youtube.com/watch?v=zfcEUr_FXm8) | Sport Chek | 15 s | TV-reklame for vinterklær, flere merker |
| [Helfare Hydro 2.5L Jacket, all-CGI product film](https://www.youtube.com/watch?v=FWQQgU5pjuw) | Inertia Studios | 50 s | Helt dataskapt produktfilm for turjakke |

«It's More Than a Jacket» (The North Face) lot seg ikke lese bilde for bilde og er ikke med.

Den siste er den viktigste for oss: den er laget helt i 3D, som vårt, og holder reklamenivå.

## Hva filmene har felles

1. **Ingen mannekeng.** Ni filmer bruker ekte mennesker. Den dataskapte viser plagget alene, fylt som om en usynlig person bærer det, med hetten oppe og tom, og Sport Chek avslutter med det samme: jakken alene på ensfarget bakgrunn (10–13 s). Slik er også Utekos sine egne produktbilder av TechDown tatt (`references/master/01-helhet-forfra`, `03-helhet-skraa`).
2. **Ett formet lys.** Mørke omgivelser, ett tydelig hovedlys fra siden eller bakfra, dyp skygge på motsatt side og en tynn lys kant som skiller plagget fra bakgrunnen (Bosideng 6–29 s, Helfare 27–36 s, Moncler 2022 3 s).
3. **Stoffet er hovedpersonen.** Makrobilder der vev, sømmer, rynker og merke fyller bildet (Canada Goose Craftsmanship 9–26 s, Helfare 6 og 31 s, The North Face Hydrenalite 1 og 17 s).
4. **Ekte eller skannet natur med dis.** Isbre, fjell, skog. I den dataskapte: skannede furuer, bregner, stein og mose, med tåke mellom stammene og motlys (Helfare 1, 14, 22 og 44 s).
5. **Kamera tett på.** Lange brennvidder, kort dybdeskarphet, lave vinkler. Hel figur midt i bildet forekommer nesten ikke.
6. **Korte klipp.** 1–3 sekunder per bilde, med bevegelse i kamera eller motiv i hvert.
7. **Gradering.** Dempet palett med én mettet farge (rødt hos Canada Goose, plaggets farge hos Bosideng), dype svarte, lett korn.

## Våre bilder ved siden av

| | Ekte film | Forsiden, studioet og prøverommet 28.12 |
| --- | --- | --- |
| Figur | Menneske, eller plagget alene | Mannekeng med hvitt hode midt i bildet |
| Lys | Ett hovedlys, dyp skygge, lys kant | Jevnt lys fra alle kanter, ingen skygge som former |
| Stoff | Rynker ved sømmene, vev, sateng-glans | Glatte kamre, matt og utvasket |
| Omgivelser | Ekte eller skannet, med dis og dybde | Selvbygde landskap og rom uten detaljer i liten skala |
| Kamera | Tett på, uskarp bakgrunn | Hel figur på avstand, alt skarpt |
| Bilde | Banesporet eller filmet | Sanntidsbilde i nettleseren |

Finpussing av sanntidsbildet lukker ikke dette gapet. Mannekengen og de selvbygde omgivelsene er selve årsaken til at bildet leses som dataspill.

## Metodebyttet

- **Plagget uten mannekeng** som i referansefilmen og i Utekos sine produktbilder. Masteren har hettefôr, halsfôr, mansjetter og fôr i nederkanten, så plagget holder som tomt.
- **Banesporet bilde (Cycles) for film.** Sanntidsstudioet blir forhåndsvisning av bevegelse og kamera, filmbildene rendres.
- **Stoff som på produktbildene.** Rynker på tvers av sømmene (styrt av hvor flaten svinger innover), ujevn fylling og myke folder flytter flaten på ordentlig (forskyvning på en tettere flate), og vevd rutenett på 2,5 mm legges på fra tre kanter og tones bort på avstand. Fargen røres ikke. Masterfilen lagres aldri: stoffet, lyset og den tettere flaten finnes bare i minnet mens bildet rendres.
- **Studio først:** mørk grå bakvegg med en lysdam, ett stort mykt hovedlys fra siden, høyt glanslys bakfra, kjølig kant fra motsatt side, nesten ikke fyll.
- **Natur etterpå** med skannede trær, stein og bakke (Poly Haven, CC0) og dis. Krever eiers ja til nedlasting.

## Bildene

`scripts/film/studio_film.py` slik det sto i commit 3373139, masteren v3, bilde 1 (langform):

```sh
blender -b source/master/techdown-master-v3.blend -P scripts/film/studio_film.py -- <ut-mappe> \
  --shot kamre --w 1920 --h 1080 --samples 200 --lys .3 --krøll .0022 --ph .003 --p1 .494 --sub 2
```

Skriptet heter senere `scripts/film/techdown_film.py`, og stoffet er endret etter disse bildene (se «Etter eiers ja» nederst). Bildene her gjenskapes derfor med skriptet fra commit 3373139, ikke med dagens.

`--shot` er `hel`, `skra`, `overkropp`, `kamre`, `merke`, `glidelas` eller `hette`. Skarpheten settes der siktelinjen treffer stoffet. `--sub 2` brukes i nærbildene, `--sub 1` ellers. I `merke` speiles lyset så merket står på den belyste siden.

| Bilde | Fil |
| --- | --- |
| Helfigur, høydeformat | `skra.jpg` |
| Overkropp | `overkropp.jpg` |
| Kamre og søm | `kamre.jpg` |
| Ermemerke | `merke.jpg` |
| Glidelås og snorlås | `glidelas.jpg` |
| Hette | `hette.jpg` |
| Forsiden 28.12 ved siden av nytt bilde | `for-etter.jpg` |

Belyst stoff måler #24293f midt i `overkropp` og #2c3248 i `skra`, mot Pantone 19-3831 #27293D. Masterfilen er uendret (SHA-256 c99b01789b913850… før og etter). Tid på Macen: 1,5–3,5 minutter per bilde i 1920×1080 med 200 prøver, mens maskinen var tungt belastet av annet arbeid.

### To runder

Første sett (runde 11) ble holdt mot referansene og forkastet før det ble vist: helfiguren holdt, men i nærbildene var stoffet stripete som pels. Årsaken var støy strukket i høyden lagt over hele flaten, og at alt bare var skygge (relieff), ikke form. Ekte TechDown-nylon er glatt mellom sømmene, med korte rynker ved sømmene og synlig rutenett i veven (`references/master/09-erme-og-kamre`). Andre sett (runde 13) bygger på det.

### Holdt mot referansene

- **Nærmere:** ingen mannekeng, ett formet lys med brede glanslys per kammer, mørk grå bakgrunn med fall, rutenett og sømrynker i nærbildene, kort dybdeskarphet, tette utsnitt.
- **Fortsatt bak:** referansefilmen har folder fra stoffsimulering (plagget henger og beveger seg), vår form er masterens glatte kamre med forskyvning oppå. På mellomavstand er stoffet derfor fortsatt glattere enn ekte. Ingen omgivelser utenfor studio. Ingen bevegelse eller klipp ennå.

## Ikke gjort

- Film: ingen sekvens er rendret ennå. 15 sekunder er 360 bilder.
- Studioet og forsiden på nett er uendret. Samme uttrykk skal inn der: uten mannekeng som standard, samme lys, og relieffet bakt til teksturer.
- Naturmiljø: ikke påbegynt, venter på nedlasting.
- Prøverommet trenger en figur for å vise passform. Der står valget mellom mannekeng og person fortsatt åpent hos eier.
- Eier har ikke sett eller godkjent bildene.


## Etter eiers ja (28.12. kveld)

Eier svarte ja til retningen, til nedlasting av ti CC0-pakker fra polyhaven.com og til den dyrere renderpoden for filmen når utseendet er godkjent. Deretter:

- **Stoffet.** Holdt mot det ekte produktbildet (`references/master/03-helhet-skraa`) så hovedbildet fortsatt ut som oppblåst plast: harde lysstriper og glatte kamre. Ruheten er satt tilbake til masterens egen (`--ruhet 1.`, før 0,64). Sømrynkene følger nå sømmene: skriptet finner sømmene der flaten er innsvinget, lar nærheten til søm bre seg utover flaten og legger langstrakte rynker på tvers av sømmen, sterkest inntil den. Retningen lagres uten fortegn, så mønsteret ikke får skjøter. Inntil stikninger holdes stoffet i ro, så trådene ikke synker ned i det. Tre prøverunder i nærbilde (kamre, overkropp) før det var rent; første forsøk ga igjen pelsaktige streker og ble forkastet.
- **Skogen.** `--miljo skog` bygger skannet skogbunn, gran i tre former (290 trær), stein, stubbe, vindfall og ca. 480 bregner, med dis som ligger som en banke bak plagget, himmellys fra `misty_pines`, høy sol og en lyskaster bakfra under trekronene. Fire prøverunder i lav oppløsning (800×450): første var flat og grå, andre viste en lampe som lysende flate og vasket ut plagget i disen, tredje var for mørk, fjerde er dagslys i tåkeskog med plagget tydelig marineblått. Ikke holdt mot referansene i full oppløsning ennå, og ikke vist eier.
- **Blender på Macen er stoppet.** Eier skrev kl. 22.41 UTC «Ikke åpne Blender.app». Fem av skogrendringene var da allerede avsluttet utenfra. All videre rendring går på renderpoden med `scripts/film/kjor-pod.sh`.
- **Filene fra Poly Haven** ligger utenfor repoet i `~/blender/polyhaven-cc0/` (61 filer, 668 MB, MD5 kontrollert). To av dem har en innebygd tekstblokk med skript; skriptet henter bare objekter og materialer og stopper hvis en tekstblokk følger med.

