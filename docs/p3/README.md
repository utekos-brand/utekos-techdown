# P3a — Parkasmodus: oppstart og kildegrunnlag

Startet 2. november 2026 etter prosjekteiers bestilling. Oppdatert 5. november 2026 etter gjennomført snor-/strammerforbindelse. Native endestillinger, rettet synlig nederkant og innvendig snorforbindelse er modellert og kontrollert; P3a er fortsatt til vurdering. P3a-filen inneholder ingen løfteanimasjon. En separat [P3b-prøve](p3b-drape-cinch/README.md) er nå modellert med åpning, innvendig løft og lukking. Ingen interaktiv nettfunksjon er levert.

## Bekreftet mekanisme fra prosjekteier

Prosjekteiers nye forklaring er konstruksjonsgrunnlaget: åpne begge glidelåser, bøy deg ned, før armene på innsiden, grip nederkanten og trekk den opp på innsiden til omtrent hoftehøyde. Stram snorstrammeren passe, fordel og form det oppsamlede stoffet, og lukk glidelåsene igjen. Synlig parkaslengde er i stor grad valgfri. Det er ikke dokumentert et separat trykknapp-, krok- eller borrelåsfeste; slike fester er ikke lagt til.

Fire bilder og en video er bevart byte-identisk under `references/parkas/user-2026-11-02/`, med opphav og SHA-256 i `sources.json` og prosjektets manifest. De fire vedlagte bildene er vurdert som sluttformreferanser. Bildet med filnavn som begynner «ChatGPT Image» brukes som komposisjons-/formreferanse, ikke som bevis for skjult produksjonskonstruksjon. De øvrige bildene viser front, rygg og en side i bevegelse. Ingen er omformatert. Tolv uendrede videoprøver er hentet; prøver 01, 04, 07 og 10 er undersøkt. Videoen viser også et annet plagg med oransje fôr; dens hardware/fôr er ikke overført til Havdyp-modellen. Prosjekteiers forklaring har forrang der videoen er ufullstendig eller misvisende.

## Dokumentert og undersøkt

- Produktsiden https://utekos.no/produkter/utekos-techdown?farge=havdyp&storrelse=stor lenker til originalt parkasbilde forfra og kortere bakfra. Begge er hentet uendret, åpnet og vurdert. De finnes i `references/parkas/`, med URL og hash i kilderegisteret. Bildene er 1000 × 1500; ingen ny ratio er laget.
- Frontbildet viser en kortere avslutning omtrent ved mansjettenes nivå, med muff, hette og overdel beholdt. Bakbildet viser kortere rygg og samlet nedre kant. Dette dokumenterer en synlig sluttform, ikke hvordan underdelen ligger innvendig eller hvor den er festet.
- Den lenkede produktvideoen er 10.6 sekunder, 1440 × 1800. Tolv tidsprøver er hentet uten beskjæring eller skalering med det lokale `extract_frames.swift`. Undersøkte prøver 00, 04, 08 og 11 viser detaljnærbilder, ikke en full oppfestingsdemonstrasjon. Videoen er ikke brukt som bevis for en festemekanisme.
- Siden https://utekos.no/skreddersy-varmen omtaler oppjustert modus og parkasmodus separat. Det må ikke antas at de bruker samme bevegelse eller feste.
- `native-readiness.json` dokumenterer nåværende mesh, avhengige sømmer, fôr, snorer og baklomme. Modellen har ingen rigg eller formnøkler. Oppgitte Z-soner er tekniske analyseområder, ikke verifiserte foldelinjer.

## Native arbeidsstudie

`source/studies/techdown-parkas-p3a.blend` er en separat kopi av den korrigerte langmodellen. Fem originale produktfotografier er pakket som referanser i en egen samling utenfor produktgeometrien. Referansene beholder sideforholdet; størrelsen i arbeidsrommet er ikke fysisk kalibrert. Et tekstfelt i filen inneholder dette notatet. Referanseobjektene er utelatt fra rendering og eksport.

Modellen har tre diskrete native endestillinger. Velg rotobjektet `Utekos TechDown - Havdyp`, åpne Object Properties → Custom Properties og sett `Parkas tilstand`:

| Verdi | Endestilling |
| --- | --- |
| 0 | Opprinnelig langform |
| 1 | Standard innbrettet parkas; lagret visning |
| 2 | Kortere innbrettet parkas |

Tolv eksisterende mesh-/kurveobjekter fikk native formnøkler i første endestillingsøkt. Den nyeste snorforbindelsen har i tillegg to små objekter med formnøkler, totalt fjorten. Hele nederdelen vendes innover gjennom en avrundet fold; original nederkant havner ved samme tekniske hoftehøyde i begge parkasstillingene. Baklomme, binding, sømmer, nedre fôr og nederste snorløkke følger stoffet innvendig. Ingen nederdel er slettet, skjult eller skalert bort. Kortere stilling har mer samlet innvendig stoff. Dette er en referansebasert formtolkning med bevarte UV-er, ikke en fysisk kalibrert simulering av stoffets strekk, tykkelse eller friksjon. De to lengdene er arbeidsprøver, ikke en dokumentert grense for produktets justering.

Ved første endestillingsøkt ble 64 øvrige produktobjekter sammenlignet uendret. I tillegg ble 13440 øvre kroppsvertices bevart nøyaktig, opprinnelige meshdata/UV-er/materialer bevart som basis, og retur til langform kontrollert mot før-snapshot. Rotobjektet fikk kun tilstandskontrollen. Den første studien hadde 77 objekter inklusive rot og 219199 trekanter. Etter snorforbindelsen er det 79 objekter og 219959 trekanter; det finnes fortsatt ingen armatur. Studiens langform har nå forbedret nederkantsnor med lås; hovedmodellens langform er uendret.

Native gjenåpning og gjentatt skifte 0 → 1 → 2 → 1 → 0 → 1 er bestått uten autoexec. Begge korte former har null degenererte trekanter. 3840 prøver på innvendig stoff har minste avstand til ytre kropp omtrent 0.0266 / 0.0260 i modellens enheter. Prøvene utelukker den tilsiktede sammenhengende bretten og beviser ikke kontinuerlig kollisjonsfrihet. Se `fold-study/native-verification.json` og `fold-study/construction.json`. `study-inspection.json` gjelder den tidligere referanseoppstarten og er ikke sluttkontroll for den deformerte studien.

Native bilder fra front, rygg, side, skrått og nedenfra ligger i `fold-study/`. `section-inside.png` er en diagnostisk halvsnitt-render med ekstra lys innvendig; snittet finnes bare i renderprosessen, ikke i den lagrede modellen. Det viser at innvendig stoff, opprinnelig nederkant og baklomme er beholdt.

Den nyeste nederkantrettingen ligger i [review for rett og jevn nederkant](../reviews/2026-11-02-parka-hem/README.md). Begge parkaslengder har fått en rett avslutning og jevn oval avrunding. Bare to objekters formnøkler er berørt; øvrige 75 objekter og original langform er uendret. Det tidligere bevisste bølgemønsteret i nederkanten er fjernet etter prosjekteiers presisering.

Nyeste separate statiske standard-GLB med samme leveranseporter ligger i `.deliveries/p3a-chest-review/`. Den fryser endestilling 1; ingen formnøkler eller animasjon sendes til nettvisningen. Hovedmodellens vanlige `build/` beholdes som langform. Første endestillingsøkt er dokumentert i `fold-study/verification.json`; snorforbindelsen finnes i [snorreview](../reviews/2026-11-05-parka-drawcord/README.md).

Etter ny bestilling 5. november er to brystlommer med samme originale gripehemper, snorer, glidere og symboler lagt til i både hovedkilde og P3a. Alle 79 tidligere studieobjekter og alle formnøkler er bevart. Studien har nå 93 produktobjekter inklusive rot og 236455 trekanter innen dokumentert ny teknisk grense 237000. Lommene ligger på den uendrede overdelen og følger derfor alle tre endestillinger. Nyeste kildehash, kontroller og begrensninger finnes i [brystlommereview](../reviews/2026-11-05-chest-pockets/README.md). Tidligere oppgitte hasher og antall i denne siden beskriver de historiske trinnene, ikke nyeste kilde.

## Konkret neste inngrep

Snorforbindelsen er gjennomført 5. november: den nederste løkken går gjennom en avrundet, boret svart lås og følger originalkantens materialposisjon i alle tre tilstander. Løkken henger ned innvendig etter bretting. 76 eksisterende objekter og samtlige stoff-/sømformnøkler er uendret i denne økten. Presis skjult konstruksjon er fortsatt en modelleringstolkning. Visuell vurdering av sluttformen og et nærbilde av virkelig innvendig snorføring kan avklare den før produksjonsnær demonstrasjon. Nettlesergjennomgang er ikke utført i siste økt på grunn av utilgjengelig nettlesertilgang; faktisk GLB er teknisk kontrollert og renderes separat.

P3b-kartlegging er startet 5. november etter «OK. Fortsett planen.»; se [status og topologifunn](p3b-opening-lift/README.md). Live MCP er gjenopprettet, og egen P3b-kilde inneholder en native teknisk prøve. Korrekt rekkefølge er fortsatt: glidelåser åpnes, nederkanten gripes og føres opp innvendig, snoren strammes, stoffet fordeles og glidelåsene lukkes. Den native endestillingsbryteren er ikke denne bevegelsen og må ikke markedsføres som en løfteanimasjon. P3b er videreutviklet med mykere heng og eksplisitt snorstramming; [nyeste review](p3b-drape-cinch/README.md) gjelder nåværende native kilde. Den første prøven er bevart som sammenligningsgrunnlag. 7. november er [første P3c-prøve](p3c-interactive/README.md) implementert på konkret bestilling, med separat animert eksportprofil og lokal nettbetjening. Teknisk prøve er Til vurdering; full siste UI-/mobilkontroll gjenstår. Standard hovedbygg er fortsatt statisk. Nye Full-videoer dokumenterer fire brukstrinn; påkledning og egen oppfestet tilstand er ikke ferdig modellert.

8. november: [Siste P3c-nettleserreview](p3c-browser-2026-11-08/README.md) dokumenterer faktisk Chromium, berøringsemulering og responsive feilrettelser. Tidligere UI-tilgangsbegrensning er løst for denne motoren. Fysisk mobil/Safari og produksjonsressurser gjenstår; ingen native modellendring er gjort.

Nyeste ressursstatus 8. november: [tapsfri P3c-optimalisering](p3c-resources-2026-11-08/README.md), med uendret rå GLB/native kilder. Aktuell Safari og fysisk mobil er neste kontroll.
