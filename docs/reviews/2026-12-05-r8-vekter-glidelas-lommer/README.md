# Revisjon 8: rene glidelåser og panel, oransje bånd, brystlommer og hemper

5. desember 2026, Claude (økten «Utekos Fit Studio chat»). Status: **Til vurdering, ikke publisert.** Forrige versjon er [revisjon 7](../2026-12-04-erme-langs-armen/README.md), som er publisert. Skriptene her er kopier av r7-kjeden med rettingene under. r7-filene er ikke endret.

## Bestilling

Prosjekteier, 5. desember (etter å ha zoomet inn i viseren):

- Glidelåsen er ruglete.
- Det samme gjelder panelet som faller ut nede når man åpner.
- Mangler oransje detaljer på innsiden av begge glidelåsene.
- Logoene på hempene ser ut til å forsvinne når man drar ned, og brystlommen mangler.
- «Dette er vesentlige mangler og må fikses», etter referansebilder.

## Referansebilder

- `jpg/Design uten navn (3).jpg`: oransje bånd på innsiden av glidelåsen og brystlommen.
- `jpg/Design uten navn (1).jpg`: hempe i mørk gummi med oransje stjerne og oransje snorløkke.
- `references/techdown-full-diagonal (1) (2).jpg`: loddrett brystlomme med glidelås.
- `references/parkas/frame-00.png` og `frame-10.png` (produktvideoen): frontglidelåsen er mørk utenfra når den er lukket. Det oransje sitter altså på innsiden.

## Årsaker (målt)

Alle de geometriske feilene fantes i Blender-kilden, ikke bare i eksporten. Med skjelettet slått av var glidelåser og panel rene. Kartleggingen: `scratchpad/defects/` (kantstrekk med og uten skjelett, før og etter, i 20 bilder).

| Feil | Årsak |
| --- | --- |
| Ruglete glidelåser og panel | Frontpanelet beholdt arm-, kragebein- og nakkevektene fra lukket stilling. Når det henger åpent 0,3–0,9 m fra skulderen og armen roterer 56–90°, rives kanter opptil 40–64 mm. Smådelene (glidelåstenner, glidelåsbånd og lommedeler) kopierte vektene fra ett nærmeste punkt, så vektene kom i trinn. |
| Oransje bånd | Aldri modellert. |
| Logoer på hempene | Glider, hempe og logo fikk vekter hver for seg, så logoen gled inn i hempen. Logoen lå bare 0,03 mm over hempen (median). |
| Brystlommen | Den ble flyttet stivt mens kroppen under ble formet om. 31–41 % av tennene, båndene og kantene lå under kroppens flate, opptil 4,6 mm. |

## Rettinger

- **`04_bygg_bevegelser.py`:**
  - **Frontpanelet:** alt åpningsnøklene flytter, følger bare overkroppen (spine_01–03 og bekkenet).
  - **Sømmen:** sidepanelet innen 1 cm fra frontpanelet får de samme vektene, med overgang ut til 6 cm, så den lukkede glidelåsen ikke sprekker.
  - **Kroppens vekter:** hentes fra 8 nabopunkter på figuren (gaussisk) i stedet for ett.
  - **Smådelene:** interpolerer vektene fra opptil 4 punkter på panelet.
  - **Armens påvirkning på brystet:** avtar fra 3 til 10 cm fra ermet, kragebeinets fra 5 til 16 cm.
  - **Hemper:** glider, hempe, logo og snor på samme glidelås får felles vekter, og logoene løftes 0,3 mm.
  - **Oransje bånd** på innsiden av begge frontglidelåsene: en kopi av glidelåsbåndet 0,8 mm innenfor, med samme 27 formnøkler og fargen #e35205 (som snorene).
- **`bygg_konstruksjon.py`:** de myke delene av brystlommene (tenner, bånd og kanter) skyves ut til 0,8 mm utenpå den ferdige kroppen, glattet over 6 mm. Beslagene står stivt.

## Bilder

- [r7 og r8: innsiden og glidelåsen med åpen front](bilder/r7-r8-a.jpg)
- [r7 og r8: brystlommen og panelet som henger](bilder/r7-r8-b.jpg)
- [r7 og r8: hempene og oppjustert](bilder/r7-r8-c.jpg)

## Kontroller

- **Kantstrekk (revner) med skjelett** mot uten (`kontroll/revner-r7.json` og `revner-r8.json`, 20 bilder): verste revne er 47 mm i r8 mot 64 mm i r7. Det hengende panelet og glidelåsene er rene. Verst er det fortsatt ved armhulen, der strekket delvis er ekte når armen løftes. Bilde 358–412 (livssnor og grep) har 41 mm mot 35 mm i r7.
- **Synlig figur** (`kontroll/synlighet-r8/`, 16 bilder × 36 visninger): 0 piksler i 13 bilder.
  - Bilde 358 og 378: 7 piksler hver (r7: 10–11).
  - Bilde 90: 354 piksler. Det er anklene sett nedenfra like under nederkanten (z 0,355–0,379), ikke stoff som er gjennomsiktig.
- **Merkelåsen holder** (`04-bygg-bevegelser-rapport.json`). I bilde 1 er bare logoene på hempene endret (løftet 0,3 mm).
- **Gangfilen fra r8:**
  - 1–4 piksler i bilde 404–424, 0 i gangen.
  - Standfoten glir 1,8 og 1,3 mm.
  - Laveste punkt er 11 mm under gulvet i bilde 417. Det gjelder baklommens ytterpanel i grepet og er ikke rettet.
- **Kontrollverktøyet:** `scripts/figure_visibility.py` måler nå nederkanten uten panelet som henger ned foran når glidelåsene er åpne.

## Kjente begrensninger

- **Oppjustert (bilde 450–488):** skulderstoffet krøller fortsatt når armene holdes ut. Det er en svakhet ved lineær skinning og krever egne korreksjonsformer.
- **Det oransje båndets bredde og plassering** følger glidelåsbåndet og er anslått fra bildet, ikke målt.
- **Merket på armen** roterer 50–90° bakover når hendene går fram (bilde 13–313), som på en ekte arm. Albuemålene endrer dette med høyst 25°.

## r8b: brystlomme, glidelås ved muffen og bevegelsen i oppjustert

6. desember 2026, Claude. Status: **Bygget lokalt, til vurdering. Ikke publisert.** Forrige lokale r8-bygg ligger i `source/studies/.r8a-2026-12-05/`.

### Bestilling

Prosjekteier, 6. desember (med to skjermbilder):

- «Dam» rundt plagget på gulvet, og beina synes gjennom plagget.
- Løftet til oppjustert er urealistisk: begge hender gjør det samme, «som om det er en snor på begge sider». I praksis holder hånden lengst unna snorlåsen og presser den inn mot plagget, nærmeste hånd trekker snoren ut, og hodet vris lett ned mot låsen.
- Glidelåsen er «direkte stygg og ødelagt» i enkelte scener nederst ved muffen. «Denne og alle andre tilfeller av slikt utseende må fikses.»
- Brystlommen er for lang: «Hele partiet som vrir seg 45 grader innover skal helt vekk.»

### Årsaker (målt)

| Feil | Årsak |
| --- | --- |
| Glidelåsen ved muffen | I løftet fulgte hvert punkt på smådelene (tenner, bånd, oransje bånd) ett nærmeste stoffpunkt. Over folden har naboene ulik vinkel, så tennene spredte seg og båndet stakk ut (synlig ved «Slipper taket», bilde 489). |
| Brystlommen | Delen under kammersømmen (z ca. 1,555) følger kammerets bue og vrir seg innover. |
| Hendene | Begge hender tok sidene og løftet likt (bilde 400–455), og først etterpå tok høyre hånd snoren. |
| «Dam» og ben (gangfilen) | Stoffet som henger 21 cm under sålene, ble klemt flatt mot gulvet og bredt 30 % utover. Kneløftet i grepet (bekkenet 1,2 cm ned) bøyde knærne inn i stoffet. |

### Rettinger

- **`bygg_konstruksjon.py`:** brystlommen kuttes ved kammersømmen. Hele tenner fjernes; bånd og kanter kuttes under sømmen. Glider, hempe og logo står over kuttet og er urørt. Lengde: 12,4 → 7,6 cm og 12,3 → 8,2 cm. Ny kilde-SHA i `01_deler_ermer_hals.py`: `f911e42a…`.
- **`04_bygg_bevegelser.py` (også gangfilen):**
  - **Smådeler i løftet:** følger et vektet snitt av de 6 nærmeste stoffpunktene (vekt 1/(d + 3 mm)²), ikke ett.
  - **Ny bevegelse:**
    - venstre hånd (lengst unna) krysser foran magen og tar snorlåsen på høyre side (404–440), holder den og presser den lett inn
    - høyre hånd løfter siden like bak låsen (400–452), tar snorløkka lavere og fra utsiden (452–460) og trekker den ut (460–488)
    - overkroppen vris og bøyes lett mot låsen, og hodet bøyes og vris ned mot den
    - ingen knebøy
    - venstre albue peker bakover og ned, for med albuen ut til siden vred overarmen seg i ermet og stakk gjennom over merket
  - **Tidslinjen:**
    - løft 416–452, snor 460–488
    - etiketter: «Tar tak ved snorlåsen», «Løfter nederdelen», «Tar snoren», «Strammer sidesnoren», «Slipper taket», «Oppjustert»
- **Viseren:** guiden «Oppjustert» har én ring på snorlåsen, med ny tekst og grensen 452. `timeline.mjs`, `mode-guide.mjs`, `grip-pose.mjs` og testene er oppdatert.

### Bilder

- [Brystlommen før (øverst) og etter](bilder/r8b-brystlomme-for-etter.jpg)
- [Glidelåsen ved muffen, bilde 489 og 470, før (venstre) og etter](bilder/r8b-glidelas-muffe-for-etter.jpg)
- [Gangfilen: gulvet før og etter](../2026-12-05-fase-b-oppjustert-gange/bilder/r8b-gulv-for-etter.jpg)
- [Gangfilen: hendene, bilde 400–516](../2026-12-05-fase-b-oppjustert-gange/bilder/r8b-hender-400-516.jpg)
- [Gangfilen: låsen og snoren, nærbilder](../2026-12-05-fase-b-oppjustert-gange/bilder/r8b-laas-og-snor.jpg)

### Kontroller

- **Synlig figur:**
  - grunnmodellen (`kontroll/synlighet-r8b/`, 18 bilder × 36 visninger): 0 piksler i 12 bilder
    - bilde 412: 2 piksler; 430 og 452: 1 piksel hver
    - bilde 90: 354 piksler (anklene nedenfra, som før); 358 og 378: 7 piksler hver (som før)
  - gangfilen (47 bilder): 0–6 piksler per bilde, 42 i alt
  - første r8b-bygg hadde 112 piksler i bilde 432 (overarmen). Det ble rettet med albueretningen.
- **Håndledd mot mål:**
  - 0 cm fra bilde 452 i begge filer
  - venstre hånd er på vei ved bilde 430 (2,3 og 5,5 cm)
  - i grunnmodellen er venstre hånd 2,3 cm fra låsen ved bilde 440, mens fingrene lukker seg
- **Gange:** standfoten glir 1,8 og 1,3 mm, og laveste punkt er 0,0 mm over gulvet.
- **Eksport:**
  - grunnmodellen: glTF 0 feil og 0 advarsler, 63,8 MB, 235 512 trekanter
  - gangfilen: 47,4 MB
  - merkelåsen holder
- **Tester og bygg:** ruff, 38 Python- og 54 JS-tester og `npm run build` består.
- **Nettleser:** skrivebord og mobil (375 × 812), 0 konsollfeil. Guiden viser ringen på låsen, og gangfilen lastes og spoles.
- **Kildefiler:** `…-r8-bevegelser.blend` er `48e16e72…`, `…-r8-oppjustert-gange.blend` er `d787f04b…`.

### Kjente begrensninger

- I overgangen fra gulv til løft (bilde 425–440) står det små kantete buler foran ved føttene i noen bilder, mens tærne kommer til syne under kanten.
- Det oransje båndets bredde er fortsatt anslått.

## r8c: oransje bånd bare på sidekantene, og armmerket på utsiden av armen

6. desember 2026, Claude. Status: **Publisert sammen med r8b, til vurdering.**

### Bestilling

Prosjekteier, 6. desember: oransje på innsiden av glidelåsen, logoplasseringen i bestemte stillinger og brystlommens glidelås skulle justeres etter referansebildene. «Du har plassert oransje på innsiden av den midtdelen som faller ned – der er det ikke oransje.» Referansebildene er lagret i `references/liten/user-2026-12-06/`.

### Hva referansene viser

- **Oransje bånd:** på sidepanelenes glidelåskant, fra muffen helt opp i kragen. Det synes forfra når glidelåsen er åpen, er ca. 1,5–2 cm bredt og ligger innenfor tennene (`apen-front-oransje-sidekanter.jpg`, `oransje-sidekant-og-armmerke.jpg`, `apen-paa-stol.jpg`).
- **Midtpanelet:** kanten er svart, uten oransje (`midtpanel-nede-uten-oransje.jpg`).
- **Lukket glidelås:** mørk. Oransje synes bare der glidelåsen står åpen over glideren (`glidelas-og-brystlomme-naerbilde.jpg`).
- **Armmerket:** på utsiden av overarmen (`parkas-paa-person.jpg`, `oransje-sidekant-og-armmerke.jpg`). I viseren lå det bak på overarmen (`viser-merke-bakfra.webp`).

### Årsaker (målt)

| Feil | Årsak |
| --- | --- |
| Oransje på midtpanelet | I r8 var båndet en kopi av hele glidelåsbåndet. Båndet har to halvdeler: 686 punkter følger midtpanelet (flyttes opptil 0,47 m av åpningen), og 762 sitter på sidepanelet (flyttes ikke). Kopien fikk begge. Den lå dessuten 0,8 mm bak båndet og synes ikke forfra på sidekanten. |
| Merket bak på armen | Merket og ermet fulgte hele overarmens vridning. Med albuen ut til siden vrir overarmen seg, og merket vendte opptil 122° bakover fra armens utside (bilde 409). I omstillingen var det 92–101° bakover i bilde 9–29 og 245–265. |

### Rettinger (`04_bygg_bevegelser.py`, begge filer)

- **Oransje bånd:**
  - nytt bånd langs sidepanelets halvdel av glidelåsbåndet, fra muffen til kragen (0,68 m)
  - 21 mm bredt: 5 mm under båndet og 16 mm som bøyer seg 40° inn i åpningen bak tennene
  - beregnet på nytt i alle 27 formnøklene, så det følger plagget
  - midtpanelet har ikke oransje
- **Ermet og merket:** to hjelpeben per arm følger overarmens retning fullt, men bare 25 % og 60 % av vridningen.
  - øvre del av ermet og merket følger det første
  - overgangen mot albuen følger det andre
  - nederst ved albuen følger ermet overarmen helt, som før
  - figurens arm er uendret
- Brystlommen er kuttet i r8b (over). Den r8b-versjonen var ikke publisert, så prosjekteier så fortsatt den lange lommen på domenet.

### Kontroller

- **Merkets vinkel bakover fra armens utside** (hvert 4. bilde): i omstillingen (1–345) høyst 31° mot 101° før. I oppjustert (404–512) følger ermet armen fullt, fordi dempet vridning der åpnet en glipe bak i armhulen (1567 piksler i bilde 430). Der vrir merket seg fortsatt opptil 122° når venstre arm krysser kroppen. Det rettes i neste runde.
- **Synlig figur og gange:** som r8b (grunnmodellen 0–2 piksler i oppjustert, gangfilen 0–6). Eksport: glTF 0/0, trekantgrensen holder.
- **Merkelåsen holder.** Merket er uendret og flyttes bare stivt.
- **Lukket glidelås:** intet oransje synes.

### Bilder

- [Oransje bånd: r8 (øverst) og r8c, bilde 49, 90 og 157](bilder/r8c-oransje-baand-for-etter.jpg). Workbench viser båndet grått; fargen i modellfilen er #e35205.
- [Armmerket: r8 (øverst) og r8c, bakfra og fra siden](bilder/r8c-armmerke-for-etter.jpg)
- [Lukket glidelås og åpen krage: r8 (venstre) og r8c](bilder/r8c-lukket-og-krage-for-etter.jpg)

### Etter publisering: merket i oppjustert (forsøk, ikke tatt i bruk)

6. desember, Claude. Målt mens venstre hånd holder snorlåsen (bilde 452–488):

| Forsøk | Merket bakover | Synlig figur (bilde 430–488) |
| --- | --- | --- |
| Publisert: ermet følger armen fullt | 66° | 0–3 px |
| Albueretning (fire varianter) | 54–84° | 0–115 px |
| Dempet vridning 85 % / 95 % | 55° | 11–16 px |
| Dempet vridning 70 % / 85 % | 43° | 57–331 px |
| Dempet vridning 40 % + fullt skulderbånd | 20° | 158–1172 px |

Glipen er figurens hud bak overarmen, mellom ermet og kroppen. Merket kan ikke dempes uten at glipen åpner seg. Neste mulige grep er å fjerne figurens skjulte overarmshud, så glipen viser mørkt fôr. Det er ikke prøvd ferdig: figurens grunnform og skjelett ligger ikke på samme sted, så utvalget må lages på nytt. Skriptene og kildefilene er tilbakestilt til den publiserte versjonen (`d293e2a`).

## r8d: merket på utsiden også i oppjustert

6. desember 2026, Claude, etter prosjekteiers «Ja, prøv det». Status: **Publisert, til vurdering.**

- **Ermet i oppjustert** (bilde 404–512): skulderbåndet følger armen fullt, så armhulen holder seg lukket. Merket følger 40 % av vridningen og overgangen mot albuen 70 %. I omstillingen er alt som i r8c (25 %).
- **Figuren:** siden bak armhulen er alltid dekket av plagget og er tatt ut av mannekengen. Glipen mellom ermet og kroppen viser da plaggets innside, ikke hud. Åpen front (bilde 49 og 90) er kontrollert uten hull i figuren.
- **Merkets vinkel bakover fra armens utside:**
  - omstillingen: høyst 31°
  - oppjustert: høyst 43° mens hånden er på vei til låsen (bilde 409), 20–28° mens den holder (430–488)
  - før r8d var det 66° mens hånden holder, og opptil 122°
- **Synlig figur:**
  - grunnmodellen i oppjustert: 0–2 piksler
  - gangfilen: 0–3 piksler, 16 i alt
  - bilde 90, 358 og 378 er som før
- **Gange:** standfoten glir 1,8 og 1,3 mm.
- **Eksport og tester:** glTF 0/0, trekantgrensen holder, merkelåsen holder. 38 + 54 tester og bygget består, og nettleseren viser 0 konsollfeil.
- [Bilder: glipen i bilde 430 og 474, åpen front i bilde 49 og 90, merket i bilde 461](bilder/r8d-merke-oppjustert-og-glipe.jpg)

## r8e: liste 3 fra prosjekteier (6. desember)

Status: **Publisert, til vurdering** (etter «Vent til strekene er fikset»). Punktene, tolkningene og status per punkt står i [docs/tilbakemeldinger.md](../../tilbakemeldinger.md). Skjermbildene ligger i `references/liten/user-2026-12-06-liste3/`.

- **Rettet:**
  - hull i armmerket (ermet presses 0,8 mm inn under merket; merkelåsen er urørt)
  - borrelåsfliken bak på hetta har ytterstoffet utvendig
  - rett snitt i brystlommens glidelås
  - lengdene er fjernet fra sluttekstene
  - tettere mansjett
  - ringene ved «Dra ned» følger hempenes midtpunkt
  - de grå mansjettringene er fjernet
  - det oransje båndet er glattere og følger glidelåsen stivt
- **Delvis rettet:** de trappete kantene. Kroppens åpningskant og nederkant er glattet i konstruksjonen i alle formnøklene: 7,3 → 1,8 mm og 9,2 → 1,5 mm avvik fra jevn linje.
- **De svarte strekene i åpen front (3.8):** dette var min egen feil fra r8d. Figurens skjulte hud bak armhulen var fjernet for langt fram, så man så gjennom brystet til innsiden av ryggen. Nå fjernes bare hud som ikke kan ses gjennom åpningen forfra. Mens venstre hånd krysser kroppen i oppjustert (404–436), følger ermet armen fullt, så glipen ved armhulen ikke åpner seg. Merket ligger ca. 20° bakover mens hånden holder låsen, og vrir seg bakover bare kort mens hånden krysser kroppen. [Bilde](bilder/r8e-streker-borte.jpg)
- **Kontroller:**
  - synlig figur: grunnmodellen 0–6 piksler per bilde (15 i alt; bilde 90 er nå 0 mot 354), gangfilen 0–4 (15 i alt)
  - gange: standfoten glir 1,8 og 1,3 mm
  - merkelåsen holder
  - glTF: 0 feil og 0 advarsler, 232 116 trekanter
  - 38 + 55 tester og bygget består, og nettleseren viser 0 konsollfeil
- [Før (øverst) og etter, del 1](bilder/r8e-for-etter-1.jpg) · [del 2](bilder/r8e-for-etter-2.jpg)

## r8f: føttene og baklommen (6. desember)

Status: **Publisert, til vurdering** (prosjekteier 6. desember: «Ja, publiser»). Prosjekteier, etter å ha sett 3D-seksjonen for forsiden: «Igjen: tyter føtter gjennom plagget nederst; skal ikke se sånn ut.» Punktene står som 4.1 og 4.2 i [docs/tilbakemeldinger.md](../../tilbakemeldinger.md). Forrige bygg (r8e, publisert) ligger i `source/studies/.r8e-2026-12-06/`.

- **Føttene (4.1), `02_figur_tilpass.py`:**
  - **Årsak:** foten er 22,8 cm og rommet i nederdelen 32,6 cm, men ankelen sto 1 cm bak midten. Tærne nådde 1,8 cm forbi forsiden, og r7 løste det ved å skyve stoffet 2,9 cm ut over dem. Det ga to buler forfra og en kul fra siden.
  - **Retting:** ankelen flyttes 4 cm bakover (`ankle_back`), og foten rettes opp så sålen står flatt. Hele foten har nå 2,3 cm klaring til stoffet, og tilpasningen flytter ikke lenger fotens punkter (før 3,3 cm). Stoffet formes ikke etter føttene: `toe_cover` er 0 punkter, og bygget stopper hvis foten når stoffet.
  - **Følge:** ankelen står 2,3 cm bak hofteleddet (før 1,7 cm foran). Beina er synlige i parkas, jakke og oppjustert; se bildet fra siden.
- **Baklommen (4.2), `02_figur_tilpass.py`:** innerbelegget («inner mouth facing», nesten svart) lå opptil 2,5 mm utenpå lommens ytterpanel og sto som svarte prikker under åpningen sett bakfra. Det legges 0,8 mm innenfor panelet i hver av de 22 formnøklene, langs panelets normal i den nøkkelen. Hjørner, kantmidter og flatemidter kontrolleres (205 punkter flyttet i langform).
- **Gangfilen** er bygget på nytt fra samme kilde (`delta_max=0.38 gange=1`, som r8e).

Bilder:

- [Nederkanten i Blender, før og etter, og føttene i parkas](bilder/r8f-for-etter-nederkant.jpg) · [fra siden i parkas, jakke og oppjustert](bilder/r8f-for-etter-fra-siden.jpg)
- [Førstevisningen (three.js), nederkanten før og etter](bilder/r8f-forstevisning-nederkant-for-etter.jpg) · [hele plagget](bilder/r8f-forstevisning-hel-for-etter.jpg) · [nederkanten rundt i åtte vinkler](bilder/r8f-forstevisning-nederkant-rundt.jpg)

Kontroller:

- **Synlig figur** (`kontroll/synlighet-r8f/`, 16 bilder × 36 visninger): 25 piksler i alt mot 15 i r8e. De 10 nye er i bilde 430, sett nedenfra (−15°) bakfra til siden: hælen ses gjennom plaggets åpne underside, ikke gjennom stoff. Bilde 1–345 har 0. Gangfilen: 15 i alt, som før.
- **Baklommen bakfra i førstevisningen:** 233 → 12 svært mørke piksler i utsnittet rundt åpningen. De 12 ligger i kantbåndets tekstur, ingen under åpningen. Strålekontroll bakfra i Blender (0,5 mm rutenett): belegget treffes ikke lenger under kantbåndet.
- **Gange:** standfoten glir 1,7 og 1,4 mm, og ingenting går under gulvet.
- **Merkelåsen holder.** glTF 0 feil og 0 advarsler for begge filene, 232 116 trekanter, 62,7 MB og 47,5 MB.
- 38 Python- og 55 JavaScript-tester består, og ruff er uten funn.
- **Nettsiden:** bygget med `liten-0c272f88a70f.bin` og `oppjustert-gange-3e5ca8e9765f.bin`. Lastet lokalt på 1440 × 900 og 375 × 812 uten konsollfeil.
- **Ikke gjort:** Safari og fysisk telefon, og prosjekteiers visuelle godkjenning.

