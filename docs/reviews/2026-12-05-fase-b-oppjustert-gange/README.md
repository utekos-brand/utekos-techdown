# Fase B, bevegelse 2: oppjustert med gange. Storyboard til godkjenning

5. desember 2026, Claude (økten «Utekos Fit Studio chat»). Status: **Bygget, til vurdering.** Prosjekteier godkjente storyboardet, løftet til ca. 23 cm og fire skritt på ca. 45 cm («Ja, godkjent»). Resultatet står under [Bygget](#bygget).

Prosjekteier bestilte følgende 4. desember: «Heve plagget ved å ta tak i sidene og løfte det litt opp fra bakken og litt lenger opp på hoftene, stramme snoren på siden og se hvordan plagget danner en slags poseformet form [...] og demonstrerer at føttene nå har mobilitet og enkelt kan spasere uten å snuble og ha rekkevidde per skritt.»

Rekkefølgen i fase B (plan godkjent 4. desember) er oppjustert først. Den finnes delvis fra før (bilde 400–520).

## Storyboard

Storyboardet er laget fra prosjekteiers video `references/parkas/user-2026-11-07/full-process-primary.mp4` (31,5–38,5 s) og den publiserte r7:

- [Ark 1: utgangspunkt og grep](bilder/storyboard-1.jpg)
- [Ark 2: løft og stram sidesnoren](bilder/storyboard-2.jpg)
- [Ark 3: slipp og gange, med skrittberegning](bilder/storyboard-3.jpg)

| Steg | Video | Plan | Avvik i r7 i dag |
| --- | --- | --- | --- |
| 1. Utgangspunkt | 31,5 s | Langform. Plagget hviler på gulvet over føttene. | Nederkanten henger 15,2 cm under sålene, og det er ikke noe gulv. |
| 2. Grep i sidene | 32,3 s | Begge hender tar tak ved hoftene, rett under snorkanalen. | Finnes (bilde 400–412). |
| 3. Løft | 33,2 s | Nedre del løftes til nederkanten er ca. 23 cm over sålene, midt på leggen. Hendene holder sidene mens de løfter. | Nederkanten løftes til 9,8 cm. Hendene slipper og står ut fra kroppen. |
| 4. Stram sidesnoren | 34,8 s | Venstre hånd holder, og høyre trekker snorlåsen. Øvre del faller over snoren og danner posen. | Hånden er 6,4 cm fra snoren og kroppen lener seg kraftig. Prosjekteier har godtatt logikken, men ikke utseendet. |
| 5. Slipp | 37,1 s | Hendene slipper og hviler langs siden. | Finnes (bilde 490–516). |
| 6. Gange | 37,9–38,4 s | Fire skritt fram på ca. 45 cm, armene svinger lett, nederkanten følger bena uten å stramme. Så stopp. | Finnes ikke. |

## Skrittlengden

Den kommer fra plaggets omkrets, ikke fra et anslag:

- **Nederkantens omkrets** er 121 cm (flat bredde 60,6 cm 5 cm over kanten, `kontroll/konstruksjonsmaal-r7.json`).
- **Figuren:**
  - hofteleddet står 82,5 cm over sålene
  - leggen har radius 4–6,6 cm i høyden 10–30 cm
  - stoffets tykkelse er regnet som 3 cm
- **Regnemåte:** nederkanten må gå rundt begge bena i skrittet, og stoffet strekker seg ikke. Da blir det største skrittet ca. 42 cm med kanten 10 cm over sålene, ca. 50 cm med 25 cm og ca. 44 cm med 30 cm. Ved 30 cm er leggen tykkere.
- **Forslag:** kanten ca. 23 cm over sålene og skritt på ca. 45 cm. Da bruker nederkanten 117 av 121 cm.
- **Til sammenligning:** et vanlig skritt for en person på 157 cm er ca. 60–65 cm. Bevegelsen viser altså kortere, trygge skritt, ikke vanlig gange.

## Det som må bygges (B0 og bevegelsen)

- **Egen modellfil for bevegelsen.** Viseren må kunne laste den ved behov, og grunnfilen lastes først (beslutning 2).
- **Gulv ved sålene.** Langformens nederkant legger seg på gulvet i stedet for å henge gjennom det. Dette gjelder alle bevegelser i langform.
- **Ben i riggen.** Hofte, kne og ankel animeres. Føttene står fast på gulvet, med hæl og tå.
- **Nedre del følger bena.** Den styres av bekkenet i stedet for å deles mellom lårene, som revner røret i dag. Skrittformene holder nederkantens omkrets konstant.
- **Grepet om sidesnoren.** Lett knebøy, og hånden ligger på snorlåsen innen 1,5 cm.
- **Kontroller:** som i r7, i tillegg til at standfoten ikke sklir (under 2 mm per bilde) og at ingenting går gjennom gulvet.

## Spørsmål til prosjekteier

Byggingen starter når disse er avklart:

1. Storyboardet: rekkefølgen og de seks stegene.
2. Løftet: nederkanten ca. 23 cm over sålene i stedet for 9,8 cm. Høyden varierer (E-PHYS-010), og videoen viser omtrent midt på leggen.
3. Gangen: fire skritt på ca. 45 cm, deretter stopp.

## r8b: gulvet uten «dam», og ny bevegelse ved snorlåsen (6. desember)

Status: **Bygget lokalt, til vurdering. Ikke publisert.**

- **Gulvet («Gulv | hviler»):**
  - de nederste 55 cm presses jevnt sammen i høyden, minst til 65 % av høyden, i stedet for at stoffet klemmes flatt og brer seg utover
  - laveste punkt måles per retning rundt kanten, så hele kanten når gulvet og dekker føttene, også foran
  - tåbulen fra trinn 02 fjernes, og et glatt felt (retning × høyde) holder stoffet utenfor føttene, opptil 5,4 cm
- **Bevegelsen** er som i [r8b-delen av r8-reviewen](../2026-12-05-r8-vekter-glidelas-lommer/README.md#r8b-brystlomme-glidelås-ved-muffen-og-bevegelsen-i-oppjustert): én hånd på låsen og én på snoren, hodet ned mot låsen, ingen knebøy.
- **Kontroller:**
  - `kontroll/gange-r8b.json`: standfoten glir 1,8 og 1,3 mm, laveste punkt 0,0 mm over gulvet
  - `kontroll/synlighet-r8b/`: 0–6 piksler per bilde, 42 i alt over 47 bilder
- **Bilder:** [gulvet før og etter](bilder/r8b-gulv-for-etter.jpg) · [hendene](bilder/r8b-hender-400-516.jpg) · [låsen og snoren](bilder/r8b-laas-og-snor.jpg)
