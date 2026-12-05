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
