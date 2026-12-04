# Omstilling fra langform til parkas: mekanismen

2. desember 2026, Claude. Grunnlag for all videre modellering og animasjon av omstillingen.

## Kilder

- Prosjekteiers skriftlige beskrivelse 2. desember 2026. Den har forrang.
- Prosjekteiers skjermopptak samme dag: `Skjermopptak 2026-12-02 kl. 18.08.35.mov` (hele demonstrasjonen, 2:13, plagget på kleshenger) og `kl. 18.12.38.mov` (utdrag 0:37–1:11). Filene ligger på prosjekteiers skrivebord og er ikke kopiert inn.
- Samme hovedforklaring fra 2. november står i [P3-grunnlaget](README.md).

Prosjekteier presiserer at bevegelsen er uvanlig. Andre plagg er derfor ikke brukbare som referanse.

## Konstruksjon

- Nederdelen er et lukket rør med sirkulær, åpen bunn: en blanding av sovepose og lang parkas.
- Nederkanten har snor med snorstrammer sentralt.
- To glidelåser på midten gir tilgang til innsiden. Under glidelåsene er røret lukket hele veien rundt.

## Bevegelsen trinn for trinn

1. Åpne de to glidelåsene på midten, om de er lukket.
2. Bøy deg litt, og før hendene ned langs innsiden av plagget, langs egne bein.
3. Grip nederkanten to steder, helst litt på innsiden. Ha gjerne én hånd ved snorstrammeren, så du finner den igjen når du skal stramme.
4. Vipp hele kanten innover mens du står bøyd. Noen centimeter langs hele omkretsen peker nå opp på innsiden. Kanten som pekte mot bakken, peker nå rett opp.
5. Dra hele kanten opp på innsiden, mellom egne bein og plagget, til ønsket høyde: hofte, mage, ribbein eller over brystet. Valget avhenger av kroppsform, størrelse og bruk.
6. Stram snoren så hardt at kanten sitter og ikke sklir ned.
7. Lukk glidelåsene. Juster nederdelen så den blir jevn og sitter som ønsket.

Tilbake eller til en annen lengde: åpne glidelåsen litt og slakk snoren. Dra så lett ned i bunnkanten flere steder rundt, dra innerdelen ned fra brystet, eller gjør begge deler.

## Formen dette gir

Dette er dokumentert av prosjekteier:

- Alt skjer rundt begge beina samlet, slik som før omstillingen. Stoffet går ikke mellom beina og brettes ikke rundt ett bein.
- Delen som dekket underkroppen, blir dobbel. Ytterlaget er plagget slik det hang. Innerlaget er nederdelen som er vrengt opp på innsiden.
- Den opprinnelige nederkanten blir øverste kant av innerlaget, inne i plagget. Der sitter snoren som holder alt oppe.
- Den nye synlige nederkanten er folden.

Utledet av beskrivelsen. Dette er en beregning, ikke en måling:

- Stofflengden er den samme. Løftes nederkanten et stykke Δ, flytter folden seg Δ/2 opp.
- Liten har 152 cm rygglengde i langform og ca. 103 cm i vanlig parkas. Da er 49 cm stoff vrengt opp, og nederkanten har flyttet seg ca. 98 cm. Den ligger da ca. 54 cm under ryggmålets startpunkt. For en voksen er det omtrent ved livet eller hoften, innenfor høydene prosjekteier nevner. Beregningen ser bort fra stoffet som går med i folden og sammenpressingen ved snoren.
- Rett etter trinn 4 er innerlaget bare noen centimeter. Fra da av er hver mellomstilling en gyldig vrengt form med folden på et nytt nivå. En glidende overgang mellom ferdig langform og ferdig parkas er ikke riktig.

## Krav til modell og animasjon

1. Hele omkretsen av nederkanten beveger seg sammen. Grep i to punkter alene er ikke nok.
2. Vippingen i trinn 4 er en egen fase før løftet.
3. Folden går rundt begge beina. Ingen del av stoffet føres mellom beina.
4. Innerlaget ligger mellom kroppen og ytterlaget og krysser ikke ytterlaget.
5. Folden stiger med halv fart av nederkanten.
6. Stoffet er mykt mens glidelåsene er åpne og følger hendene.
7. Strammingen samler øverste kant av innerlaget. Lukkingen og justeringen gir en jevn nederkant.

## Avvik i tidligere arbeid

- **P3-proxy-01 (Claude, 2. desember).** Innvendig løft var riktig retning. Grepet var to fremre flekker i nederkanten, med 21 og 25 punkter. Resten av omkretsen hang fritt, og kanten ble ikke vippet først. Stoffet ble dratt opp foran og presset sammen ved hoftene. Se [prøvens README](../../../TechDown-fidelitet/studier/P3-proxy-01/README.md).
- **P3b (Codex, 5. november).** Folden flyttes oppover i stoffets materialkoordinater, med 16 beregnede mellomformer. Det er riktig prinsipp, jf. krav 5. I kontrollvideoen `p3b-drape-cinch/p3b-refined.mp4` svinger frontpanelet mellom glidelåsene ut til siden som en stiv plate. I opptakene er stoffet mykt og følger hendene. Det er ikke kontrollert om P3b har en egen vippefase.

## Oppjustert modus

Prosjekteiers beskrivelse 2. desember 2026. Den har forrang.

Formål: plagget skal ikke subbe i bakken, og beina skal få rom til å bevege seg. Det er raskt å komme seg ut og bevege seg ved behov, for eksempel til toalettet, kjøleskapet eller en telefon som ringer. En sovepose må man derimot jobbe seg ut av. Løsningen er effektiv, ikke elegant.

1. Ta tak et sted på begge sidene av plagget og løft nederdelen opp («hippse»).
2. Trekk snorstrammeren på siden, så stillingen holder seg.
3. Den nedre delen av overdelen faller litt ut over der snoren sitter. Det gir et annet utseende akkurat der.

Høyden varierer; det finnes ingen fasit. «Stram livet i langform» kan finnes i tillegg. Oppjustert er denne bevegelsen etter at nederdelen er løftet.

Viserens nåværende «Oppjustert» er bare et illustrert løft av ryggstoffet (`web/waist.mjs`). Den følger ikke denne beskrivelsen.

## Standard for bevegelsene

Sluttmålet er at modellen bruker hender og kropp på en naturlig måte til å gjennomføre alle bevegelsene. Dette er standarden for videre arbeid. Prosjekteier, 2. desember 2026.
