# Figur på 157 cm, mansjett, hals og hender i modusskiftet

3. desember 2026, Claude. Status: **Til vurdering.** Revisjon 3 av studiekjeden for Liten med mannekeng, etter prosjekteiers tilbakemelding på revisjon 2 samme dag. Visuell godkjenning tilhører prosjekteier.

## Tilbakemeldingen og hva som er gjort

| Prosjekteier 3. desember | Årsak (målt) | Retting |
| --- | --- | --- |
| «Mansjettene har "sprukket" – skal ikke være en fullstendig åpning ved tommelen.» | Håndleddet sto 5,6 cm inne i mansjetten. Håndroten og tommelen er bredere enn mansjetten og gikk gjennom veggen ([før](bilder/mansjett-foer.jpg)). | Håndleddet står 2 cm inne i mansjetten, så hele hånden er nedenfor kanten. Mansjetten er hel, med det lille tommelhullet som før ([etter](bilder/hals-mansjett-etter.jpg)). |
| «Ser bakenforliggende "tråd" bak halsen når man drar ned fronten, som et bånd eller tau rundt halsen.» | Nedre del av `Hood opening | bound fabric edge` krysser halsen mellom glidelåsene. Den sto igjen da frontpanelet ble åpnet ([før](bilder/hals-foer.jpg)). | Den delen følger nå frontpanelet med de samme åpningsnøklene. Kanten er delt ved glidelåsene, så den ikke strekkes ([etter](bilder/hals-mansjett-etter.jpg)). |
| «Personen kan være 157 høy.» | Figuren var 183 cm. | Figuren er 157 cm. Parkasen (103 cm) går forbi knærne, jakken (80 cm) til midt på låret, og langformen er lengre enn kroppen ([fire stillinger](bilder/figur-157-fire-stillinger.jpg)). |
| «Fortsatt mange animasjoner ifm. modusskifte som mangler.» | Mannekengen sto stille i bilde 1–345. | Hender og kropp utfører langform → parkas i bilde 1–273, etter [mekanismen](../../p3/omvrenging-mekanisme.md) ([bilder](bilder/modusskifte-bilde-8-488.jpg)), og parkas → jakke i bilde 273–345 ([bilder](bilder/parkas-til-jakke-bilde-273-345.jpg)). |

## Det som følger av 157 cm

- **Ermene er skjøvet sammen.** Ermet er ca. 27 cm lengre enn armen til en person på 157 cm. På en bruker ligger et for langt erme i folder over mansjetten (jf. `references/parkas/user-2026-11-02/parkas-demonstration.mp4`). De fire ermekamrene under merket er forkortet 17,2 cm langs ermet (til 60 % lengde) og er inntil 1,1 cm fyldigere. Mansjetten og sømmene følger med. Kamrene over, merket og logoen er urørt, og identitetslåsen består. Dette er en tilpasning til figuren, ikke et mål på plagget.
- **Armene er 14 % lengre enn figurens egne.** Resten av forskjellen. Før var de 23 % lengre på en figur på 183 cm.
- **Føttene står 10,8 cm over langformens nederkant** (gulv z 0,333, nederkant z 0,225). Plagget er lengre enn kroppen, slik oppjustert modus forutsetter. Viseren har ikke gulv.
- **Hodet er en glatt eggform helt ned under haken.** Før sto nese og munn igjen under eggformen.

## Bevegelsene (bilde 1–345)

| Bilde | Plagget | Hender og kropp |
| --- | --- | --- |
| 1–13 | Glidelåsene står stille (ny). | Begge hendene løftes til glidelåshempene ved kragen. |
| 13–49 | Glidelåsene åpnes. | Hendene følger hempene ned. |
| 49–61 | Åpent. | Kroppen bøyer seg (24°), og hendene føres ned på innsiden. |
| 61–157 | Nederkanten vippes inn og dras opp på innsiden. | Hendene arbeider nede på innsiden. Når kanten kommer opp, tar de den og følger den til livet. Kroppen retter seg. |
| 157–205 | Snoren strammes. | Venstre hånd holder kanten, høyre tar snorløkka og strammer. |
| 205–265 | Glidelåsene lukkes. | Hendene tar hempene nederst og følger dem opp. |
| 265–273 | Parkas. | Hendene slippes ned. |
| 273–297 | Glidelåsene åpnes (fra 281). | Hendene løftes til hempene og følger dem ned. |
| 297–323 | Kanten dras høyere opp på innsiden (303–323). Rygglengden går fra 103 til 80 cm. | Hendene tar kanten på innsiden og drar den opp mot brystet. |
| 323–345 | Glidelåsene lukkes (327–339). Jakke. | Hendene tar hempene nederst, følger dem opp og slippes ned. |

Parkas → jakke kom til etter prosjekteiers «Ja» samme dag. Jakkebrettet er flyttet fra bilde 273–345 (lukket front) til 303–323 (åpen front), så åpning, brett og lukking får plass i de samme 72 bildene. Bevegelsen går derfor fort ved avspilling. Rygglengdene i bilde 273 og 345 er de samme (103 og 80 cm).

Livsstramming (346–392) og oppjustert (400–520) er bygget på nytt for figuren: grepet er flyttet til z 0,925, og kroppen lener seg mer for å nå sidesnoren.

- **Frontpanelet henger rett ned mens kroppen bøyer seg.** Panelet hører til brystet og ville ellers svinge inn i beina. Formnøkkelen `Bøy | panel` retter det ([bilder](bilder/boey-og-panel-bilde-49-211.jpg)). Kroppen bøyer seg bare mens panelet er åpent.
- **Skulderen ligger i ro.** Kragebeinet er tatt ut av armenes IK-kjede. Med det i kjeden falt skulderen inn mot brystet.
- **Rygglengden måles uten kroppens bevegelse.** Målet er plaggets, i oppreist holdning (`web/back-length.mjs`, `scripts/verify_back_length.py`). Alle 73 lengder kontrolleres som før.

## Kjeden (revisjon 3)

Hver fil bygges av et skript fra den forrige. Skriptene nekter å overskrive DEST. `techdown-parkas-liten-r2-deler.blend` er uendret (SHA-256 `298b40d6…`). Studiene fra revisjon 2 er beholdt.

| Fil i `source/studies/` | Skript | Innhold |
| --- | --- | --- |
| `techdown-parkas-liten-r3-deler.blend` | `01_ermer_hals.py` | Ermene skjøvet sammen; hettekanten følger frontpanelet. Bare ermedelene og hettekanten er endret. |
| `techdown-parkas-liten-r3-figur.blend` | `02_figur_tilpass.py` | Mannekeng på 157 cm, ny hånd i mansjett, nytt hode. |
| `techdown-parkas-liten-r3-omvrenging.blend` | `03_bygg_omvrenging.py` | Omvrengingen med den nye figuren som hindring. Rygglengde 152 / 103 / 80 cm. |
| `techdown-parkas-liten-r3-bevegelser.blend` | `04_bygg_bevegelser.py` | Hender og kropp i 1–273, livsstramming, oppjustert. Kilde for `build-animation --source`. |

## Kontroller

Gjennomstikking (største verdi i cm, negativt er klaring; `gjennomstikking.json`): langform −1,9 eller bedre; parkas 0,5; jakke 0,3; livsstramming −0,9; oppjustert −0,5. Før panelrettingen ga det hengende panelet 8–9 cm i bilde 157 og 217. I jakkebrettet (bilde 313 og 323) er største verdi 0,2 cm; kroppen bøyer seg ikke der, for med bøy gikk den inntil 2,3 cm gjennom innerlaget.

Håndleddet treffer målet innen 0,2 cm i 18 av 25 kontrollerte bilder (2,2 cm i bilde 297, hempene nederst). Avvikene ellers: 4,1 cm i bilde 358 (hånden finner sidesnoren), 2,2 cm i 217 og 1,6 cm i 49 (hempene nederst), 1,6 cm i 90, 1,5 cm i 412 og 0,4 cm i 378.

| Leveransekontroll | Resultat |
| --- | --- |
| glTF Validator | 0 feil, 0 advarsler. |
| Filstørrelse | 61,9 MB (61 872 624 byte), under budsjettet på 64 MiB. |
| Blender-gjenimport, 84 bilder | Største avvik 0,109 mm. Kravet er 0,25 mm. 233 430 produkttrekanter. |
| Three.js GLTFLoader | Består, også ved spoling fram og tilbake. |
| Rygglengde 80–152 cm | 73 lengder består, største avvik 0,005 cm. |
| Farge og logo | Består. Logolåsen er intakt. |
| Ruff, Python- og JavaScript-tester | Består. 31 Python-tester og 45 JavaScript-tester. |

Leveransen er `.deliveries/delivery-48b411a0e1504510abc1b424c313b8fb`. Leveransene fra 2. desember og revisjon 2 er beholdt. `product.json`, `site/`, `source/techdown.blend` og `references/identity-lock.json` er ikke endret, og ingenting er publisert eller sjekket inn.

Kontrollert i den innebygde nettleseren (Chromium), 3. desember, uten feil i konsollen:

- **Skrivebord (1024 × 768):** guiden «Langform → parkas», alle fire grep. Hempen ble dratt med mus ([hemper](bilder/viser-guide-hemper-desktop.jpg), [hender inn](bilder/viser-guide-hender-inn-desktop.jpg), [snor](bilder/viser-guide-snor-desktop.jpg)); resten med tastatur.
- **«Parkas → jakke», skrivebord og mobilvisning** (alle grep på bygget før bøyen i jakkebrettet ble fjernet; de to første grepene er gjentatt på sluttbygget på skrivebord, uten konsollfeil): alle tre grep fullført, hempen dratt med mus, resten med tastatur ([hemper](bilder/viser-guide-jakke-hemper-desktop.jpg), [kant](bilder/viser-guide-jakke-kant-desktop.jpg), [ferdig på mobil](bilder/viser-guide-jakke-ferdig-mobil-375x812.jpg)).
- **Mobilvisning (375 × 812, emulert), «Langform → parkas»:** hempen ble dratt, og guiden gikk videre til snoren ([hemper](bilder/viser-guide-hemper-mobil-375x812.jpg), [snor](bilder/viser-guide-snor-mobil-375x812.jpg)).
- **Ikke testet:** Safari/WebKit og fysisk telefon. Livsstramming og oppjustert er kontrollert i Blender-bilder, ikke i nettleseren denne gangen.

## Endringer utenfor studiene

- `web/timeline.mjs`: nye trinnnavn for modeller med mannekeng, blant annet «Tar glidelåshempene», «Fører hendene ned på innsiden» og trinnene i parkas → jakke. Modeller uten mannekeng har navnene som før.
- `web/mode-guide.mjs`: «Parkas → jakke» og «Jakke → langform» bruker egne bilder med hender når modellen har mannekeng. Uten mannekeng åpnes fronten ved siden av tidslinjen, som før.
- `web/back-length.mjs`, `scripts/verify_back_length.py`: rygglengden måles uten kroppens bevegelse.
- `scripts/verify_animation.py`: målet på posert geometri tas bare i de oppreiste bildene (1, 273, 345, 346) for modeller med mannekeng; tjue nye kontrollbilder i 1–345.
- `scripts/verify_animation.mjs`: fem nye bilder. `web/grip-pose.mjs`: gripehøyden i oppjustert er 0,925.

## Begrensninger og det som står igjen

- **Parkas → jakke går fort.** Åpning, brett og lukking deler 72 bilder (3 sekunder). Snoren løsnes og strammes ikke i denne bevegelsen. Hendene går helt opp til kragen når kanten er dratt opp.
- **Hendene når ikke nederkanten nede ved føttene.** De føres ned på innsiden til hoftehøyde og tar kanten når den kommer opp dit. Den dype bøyen i mekanismens trinn 2–3 er ikke modellert; plagget har ikke stoffsimulering.
- **Det hengende frontpanelet har ujevne kanter** og henger ned foran beina i parkas med åpen front, som i revisjon 2.
- **Ermekamrene er tydelig sammenpresset.** Se punktet om 157 cm over. Riktig ermemål og riktig bredde på plagget (konstruksjonsstudien) endrer dette.
- **Mannekengens skuldre og nakke er presset sammen** for å få plass i plagget, som før. Det synes ikke med plagget på.
- **Revisjon 3 står på den gamle grunnformen.** Konstruksjonsstudien er ikke slått sammen. Da må ermeforkortelsen regnes på nytt, og identitetslåsen byttes samtidig.
- **Punkt 3 («Rygglengde · Liten»)** er ikke endret. Mellomlengdene vises nå midt i bevegelsen, med åpen front og hendene på innsiden.

## Prosjekteiers bilder 3. desember

Prosjekteier sendte 16 bilder av plagget på kroppen, med tommestokk: hette, bryst, skulder, erme og mansjett. De ligger i `references/liten/user-2026-12-03/` med `sources.json`. Ingen mål er avlest og tatt i bruk herfra.

- **Mansjetten bæres på to måter:** ved håndleddet med hele hånden ute, eller trukket over hånden med tommelen gjennom tommelhullet, som er en spalte i mansjetten. Revisjon 3 viser den første. Den andre er ikke modellert; modellens mansjett er 6,6 cm høy med et lite tommelhull.
- **Ermet ligger ikke sammenskjøvet på prosjekteiers arm.** Det støtter at de sammenpressede kamrene i revisjon 3 er en følge av figuren på 157 cm og den gamle grunnformens ermemål, ikke av plagget.
- **Bildene hører hjemme i konstruksjonsstudien** (skulder, erme, mansjett, hette). Den andre økten er varslet.
