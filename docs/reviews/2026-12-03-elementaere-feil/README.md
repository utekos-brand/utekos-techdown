# Elementære feil etter prosjekteiers tilbakemelding 2. desember

3. desember 2026, Claude. Status: **Til vurdering.** Revisjon 2 av studiekjeden for Liten med mannekeng. Den retter punkt 1, 2, 4 og 5 i [overleveringen](../../overlevering/2026-12-02-oppjustert-mannekeng.md) og fjerner overarmslomma (GM5-01). Punkt 6 (hender i omstillingen) og punkt 3 og 7 står igjen, se nederst. Visuell godkjenning tilhører prosjekteier.

## Hva som var galt, og hva som er gjort

| Punkt | Årsak (målt) | Retting |
| --- | --- | --- |
| 5. To halvsirkulære gjenstander ved borrelåsen bak på hetta | Det var ikke snorlåsene. `Hood panel stitch ±0.038` sto inntil 12 mm fritt ut fra hetteskallet ved nakken ([før](bilder/hette-foer-topp-bak.jpg)). | Begge sømmene er fjernet ([etter](bilder/hette-etter-topp-bak.jpg)). Fit Studio GM6-03 sier også at plagget har rund krone, ikke midtstripe. Hetteskallets form er ikke endret. |
| GM5-01. Glidelås og oransje hempe på overarmslomma | Finnes ikke på plagget (prosjekteiers måling 2. desember). | `Upper-arm pocket zipper` og `Upper-arm orange pull` er fjernet. |
| 1. Hendene stakk skrått ut av ermet | Ermet er 16 cm *lengre* enn mannekengens arm. Håndleddet nådde aldri mansjetten, og hånden gikk ut gjennom ermeveggen ([før](bilder/haand-foer-front.jpg)). | Armkjeden er forlenget 23 % til ermets lengde. Håndleddet sitter i mansjettens overkant, og hånden kommer ut av mansjettåpningen med tommelen fram ([etter](bilder/haand-etter-front.jpg), [fra siden](bilder/haand-etter-side.jpg)). Mansjettens geometri er ikke endret. |
| 2. Hvit åpning med flekkete rester | Innerlaget (den vrengte nederdelen) lå 2–5 cm *inne i* mannekengen i parkas- og jakkestilling, i 50–83 % av omkretsen. Bare bulene stakk ut som rester ([før](bilder/aapen-front-foer.jpg)). | Omvrengingen er bygget på nytt med mannekengen som hindring (mekanismens krav 4). Innerlaget ligger mellom kroppen og ytterlaget, bulene presses flate der det er trangt, og snoren strammer kanten inn til kroppen ([etter](bilder/parkas-aapen-etter.jpg), [hele omstillingen](bilder/omstilling-etter.jpg)). |
| 4. Sidene sprakk når livet ble strammet | Nettviseren flyttet punkter i enkelte deler 20 % inn, gjennom mannekengen. | «Stram livet i langform» er nå ekte animasjon i bilde 346–392: høyre hånd tar sidesnoren og trekker, og stoffet strammes inn til kroppen med formnøkkelen `Liv | snor` ([bilder](bilder/livsstramming-bilde-352-392.jpg)). Skyveren og guideruten bruker denne animasjonen. |
| Oppjustert: sidene så ut til å rakne | Snorstrammingen (12 %) trakk stoffet inn i kroppen, og albuen stakk gjennom ermet når armen bøyde. | Løft og stramming holdes utenfor kroppen. Den delen av mannekengens armer som alltid er skjult i ermene, er tatt ut ([etter](bilder/oppjustert-etter.jpg)). |

## Kjeden (revisjon 2)

Hver fil bygges av et skript fra den forrige. Skriptene nekter å overskrive DEST. `techdown-parkas-liten-rygglengde.blend` er uendret (SHA-256 `37b91b3d…`). Studiene fra 2. desember er beholdt.

| Fil i `source/studies/` | Skript | Innhold |
| --- | --- | --- |
| `techdown-parkas-liten-r2-deler.blend` | `01_fjern_deler.py` | Rygglengdestudien uten de fire delene. Bare de fire objektene er endret. |
| `techdown-parkas-liten-r2-figur.blend` | `02_figur_tilpass.py` | Mannekengen (fra `.tools/figur/mannekeng-raa.blend`) med ny armtilpasning. |
| `techdown-parkas-liten-r2-omvrenging.blend` | `03_bygg_omvrenging.py` | Omvrengingen med kroppen som hindring. Rygglengde 152 / 103 / 80 cm som før. |
| `techdown-parkas-liten-r2-oppjustert.blend` | `04_bygg_oppjustert.py` | Livsstramming i bilde 346–399 og oppjustert i 400–520. Kilde for `build-animation --source`. |

Kommandoene står i hvert skripts docstring. Blender 5.2.3 LTS, `--background --factory-startup`. Rekkefølgen er ny: figuren kommer før omvrengingen, fordi innerlaget legges utenpå kroppen.

## Kontroller i studiene

Gjennomstikking er målt radielt: mannekengens ytterste radius mot plaggets innerste per vinkel og høyde (`maal_gjennomstikking.py`, celler på 7,5° × 1,5 cm, så noen millimeter er målestøy). Tallene er største verdi i centimeter. Negativt tall betyr klaring.

| Bilde | Før (2. desember) | Etter |
| --- | --- | --- |
| 1 langform | −1,0 | −1,0 |
| 157 parkas, åpen front | 4,1 | 0,3 |
| 217 parkas, strammet | 4,1 | 0,3 |
| 273 parkas | 4,1 | 0,3 |
| 345 jakke | 4,8 | 1,8 (ved armhulen, se begrensninger) |
| 368 livet strammes | finnes ikke | −0,8 |
| 455 oppjustert, løftet | −0,5 | −0,7 |
| 488 oppjustert, strammet | 1,4 | 0,0 |

Data: [før](gjennomstikking-foer.json), [etter](gjennomstikking-etter.json).

- **Deler:** bare de fire fjernede objektene er endret (`01-fjern-deler-rapport.json`).
- **Figur:** håndleddet treffer målet innen 0,01 mm, og håndens akse følger mansjettens akse (`02-figur-tilpass-rapport.json`).
- **Omvrenging:** rygglengde 152,0 / 103,0 / 80,0 cm i bilde 1 / 273 / 345. Løftet og jakkebrettet er monotone. Beskyttede objekter og andre nøkler er uendret (`03-bygg-omvrenging-rapport.json`).
- **Oppjustert:** bilde 346 er identisk med bilde 1. Logolåsen er intakt. Ingen hudmaske har mer enn fire påvirkninger eller vektsum ulik 1 (`04-bygg-oppjustert-rapport.json`).

## Leveranse og nettviser

Lokal gjennomgang: http://127.0.0.1:8769/preview.html (serveren i fanen «TechDown viser»). Leveransen er `.deliveries/delivery-80d9be07e79e47668b0587247bc33331`, bygget med `build-animation --source source/studies/techdown-parkas-liten-r2-oppjustert.blend`. Leveransen fra 2. desember (`delivery-aa7a09a1…`) er beholdt. `product.json`, `site/` og `source/techdown.blend` er ikke endret, og ingenting er publisert eller sjekket inn.

| Leveransekontroll | Resultat |
| --- | --- |
| glTF Validator | 0 feil, 0 advarsler. |
| Filstørrelse | 62,8 MB (62 840 156 byte), under budsjettet på 64 MiB. |
| Blender-gjenimport, 64 bilder (1–520, også 346–392) | Største avvik 0,066 mm. Kravet er 0,25 mm. 233 462 produkttrekanter, 0 degenererte. |
| Three.js GLTFLoader, 32 bilder | Største avvik 0,061 mm, også ved spoling fram og tilbake. |
| Rygglengde 80–152 cm i viseren | 73 lengder består, største avvik 0,005 cm. |
| Farge og logo | Består. Originalgrafikken er identisk piksel for piksel. Logolåsen er intakt. |
| Formnøkkellagring | Alle komponenter er like etter deling. |
| Ruff, Python- og JavaScript-tester | Består. 31 Python-tester og 43 JavaScript-tester. |

Endringer i viseren:

- **«Stram livet i langform»** styrer bilde 346–392 når modellen har mannekengen. Helt til venstre er bilde 0, så hempene og frontskyveren virker. Skjermlesere får «Slakk», «Finner sidesnoren», «Strammer livet» og «Livet er stramt». Modeller uten disse bildene (besøksbygget i `site/`) bruker den gamle illustrasjonen som før.
- **Guideruten «Stram livet i langform»** bruker samme animasjon, med kameraet trukket ut så hånden og mansjetten er med.
- **«Oppjustert modus»** helt til venstre går også til bilde 0.
- **`window.reviewView(posisjon, mål)`** setter et fast kamera for kontrollbilder.

Kontrollert i den innebygde nettleseren (Chromium), 3. desember:

- **Skrivebord (1024 × 768):** livsskyveren ved 60 og 100 ([guide](bilder/viser-livssnor-guide-desktop.jpg)), parkas med åpen front ([bilde](bilder/viser-parkas-aapen-front.png)), jakke med åpen front i guiden ([før](bilder/viser-jakke-aapen-front-foer.png), [etter](bilder/viser-jakke-aapen-front-etter.png)), oppjustert forfra og bakfra ([foran](bilder/viser-oppjustert-front.png), [bak](bilder/viser-oppjustert-bak.png)) og hetta bakfra ([bilde](bilder/viser-hette-bak.png)). Sidesnoren ble dratt med mus i guiden. Ingen feil i konsollen.
- **Mobilvisning (375 × 812, emulert):** guideruten «Stram livet i langform» ble dratt til «Livssnoren er stram» ([bilde](bilder/viser-livssnor-mobil-375x812.jpg)).
- **Uavhengig gjennomgang av viserkoden** (egen agent) fant to mindre feil. Begge er rettet: skyveren på 0 låste frontkontrollene, og skjermleserteksten var en prosent av tidslinjen.
- **Ikke testet:** Safari/WebKit og fysisk telefon.

## Begrensninger og det som står igjen

- **Punkt 6, hender og kropp i omstillingen (bilde 1–345), er ikke bygget.** Mannekengen står fortsatt stille mens fronten åpnes og nederdelen løftes. Guiden går videre når grepet dras helt ut; neste grep står nede ved nederkanten. Å bøye kroppen ned til nederkanten med lineær hud og 61 MB av 64 MiB brukt krever egne valg, se overleveringen.
- **Armene er 23 % lengre enn MPFB-figurens.** Det er en tilpasning til ermet slik det er modellert. Fit Studio måler at det fysiske ermet er enda lengre (57 mot 52,2 cm fra armhulen). Med en figur som er riktig for Liten, og riktige ermemål, må dette gjøres på nytt.
- **Mannekengens skuldre, nakke og overarmer er sterkt presset sammen** for å få plass i plagget ([uten plagg](bilder/mannekeng-uten-plagg.jpg)). Slik var den også 2. desember. Det synes ved kragen når fronten er åpen.
- **Plagget er for trangt for figuren.** Modellens nederdel har flat bredde 48,4 cm mot 58 cm fysisk (GM4-05). Derfor ligger innerlaget tett mellom kropp og ytterlag med flate buler. Riktig bredde gir reell plass.
- **Jakkestilling ved armhulen:** innerlaget rekker opp til skuldrene (z 1,62), og armene må krysse det. Skjult når fronten er lukket.
- **Albuene står langt ut i løftet,** og skulderstoffet presses sammen (lineær hud, som før).
- **Ingen kollisjon eller stoffsimulering.** Formene er beregnet.
- **Punkt 3 og 7** («Rygglengde · Liten» og parkaslengden på figuren) er ikke endret. De krever prosjekteiers avklaring.
