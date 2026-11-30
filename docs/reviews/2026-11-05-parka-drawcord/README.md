# P3a — snor og strammer ved opptrukket originalkant

Bestilt av prosjekteier, gjennomført av Codex 5. november 2026. Omfanget er den innvendige snor-/strammerforbindelsen i P3a-studien. Hovedmodellen `source/techdown.blend` er uendret. Dette er en modellert endestilling, ikke en løfte-, stramme- eller friksjonssimulering.

## Resultat og kildegrunnlag

Den eksisterende nederkantsnoren er ført gjennom en avrundet svart strammer med faktisk gjennomgående åpning og separat synlig trykknappdel. To små tekstile utløp knytter snoren til den samme materialposisjonen på original nederkant i alle tre tilstander. Snorløkken henger ned i tyngderetningen også etter innbretting, i stedet for å peke stivt opp som den tidligere deformerte løkken.

Prosjekteier har forklart at originalkanten løftes innvendig til hoftehøyde og strammes med snor. Originale Havdyp-fotografier `references/techdown-forside-full (1).jpg` og `references/techdown-full-diagonal (1) (2).jpg` er åpnet og undersøkt; de viser nederste løkke og en avrundet svart lås. Den eksisterende sidesnoren ved midjen er en separat detalj og er bevart. Ingen nye kroker, trykknapper eller borrelås er lagt til.

Eksakt boring, trykknapp, forsterkning rundt utløpene og den skjulte innfestingen er modelleringstolkninger. Fotografiene dokumenterer ikke disse med produksjonspresisjon. Ingen fysiske mål, låsekraft, stoffstrekk, kroppspassform eller kontinuerlig kollisjonsfri bevegelse er verifisert. Originalgrafikk, farger og materialer er bevart.

## Filer og betjening

- Redigerbar studie: `source/studies/techdown-parkas-p3a.blend`.
- Separat statisk leveranse: `.deliveries/p3a-drawcord-review/techdown.blend`, `techdown.glb` og `preview.html`.
- Rotobjekt `Utekos TechDown - Havdyp`, egenskap `Parkas tilstand`: 0 lang, 1 standard parkas, 2 kortere parkas. Lagret tilstand er 1. Ingen mellomstilling eller løfteanimasjon inngår.
- Førkopi `study-before.blend`, fullstendige før-/etter-snapshots, native kontroll og konstruksjonsparametere ligger her. `first-draft/` viser den første, grovere løkken og skal ikke brukes som siste resultat.

Native-studien har 79 produktobjekter inklusive rot, 78 renderbare objekter og 14 objekter med formnøkler. Bare den eksisterende nederste snorløkken er erstattet; to små objekter er lagt til for strammer/trykknapp og tekstile utløp. De øvrige 76 eksisterende objektene er uendret i alle tilstander. Alle tidligere stoff-/sømformnøkler, inkludert den rette synlige parkaskanten, er sammenlignet punkt for punkt og er identiske med førfilen.

Langformens snor får også den nye låsen i denne studien. Studiens langform er derfor ikke lenger identisk med hovedmodellen for akkurat denne detaljen. Hovedmodellens SHA-256 er fortsatt `64f15551c7cee56a30ff23c6552136aa727212772530b5bd379969cef6bd010f`.

## Kontroller og bilder

Alle tre tilstander har 219959 trekanter av en grense på 220000 og null degenererte trekanter. 41 trekanter gjenstår i budsjettet; videre geometri krever omfordeling eller særskilt budsjettvedtak. Native gjenåpning uten autoexec, gjentatt 0 → 1 → 2 → 1 → 0 → 1, uendrede beskyttede objekter og snorforankring er kontrollert i `native-verification.json`.

510 punkter langs den frie snoren er kontrollert mot kroppsoverflaten i hver tilstand. Minste målte overflateavstand etter snorradius er omtrent 0.0100 / 0.00666 / 0.00766 i modellkoordinater. Bevisst innstikk ved utløpene er utelatt. Konservativ beregnet klaring mellom hver snorstreng og den tolvsidige boringen er minst 0.00059, basert på innskrevet radius. Ny strammer og tekstile utløp er kontrollert som lukkede manifold-mesh. Dette er lokale kontroller av de tre endestillingene, ikke dokumenterte fysiske millimetermål eller et generelt kollisjonsbevis.

`native-inside-connection.png` og `native-inside-side.png` viser den faktiske innvendige forbindelsen i standardstilling. `shorter-inside-connection.png` viser kortere stilling. `long-connection.png` viser originalkantens nye detalj i studiens langstilling. Innsiden har ekstra inspeksjonslys; ingen geometri er fjernet eller skjult i bildene. `native-front.png` viser at den synlige parkasavslutningen er bevart. GLB-bildene bruker faktisk tilbakeimportert leveranse og samme kamera/lys som standardstillingen.

Ruff, 19 Python-tester, 20 JavaScript-tester og vanlig hovedbygg er bestått. Den separate P3a-leveransen har null glTF-feil/advarsler, beståtte innkodede farger, native leveransegjenåpning og identiske geometriantall/grenser etter tilbakeimport. Hovedbygg er fortsatt langformen; det er ikke byttet til P3a.

Nettleserkontroll i denne økten er `NOT_CHECKED`: CUA meldte «browser access host is unavailable», og innhenting av Chrome-tilstand tidsavbrøt. HTML og statisk GLB finnes, men innlasting, knapper, navigasjon og mobilflate er ikke bekreftet i en faktisk nettleser denne økten. Eksisterende baklomme-knapp peker fortsatt mot langformens baklommeområde og er ikke en korrekt innvendig parkasvisning. Ingen P3c-interaksjon hevdes levert.

Status: snorforbindelsen er til prosjekteiers vurdering. P3b/P3c er fortsatt planlagt. Neste avgrensede utvikling kan være en teknisk P3b-prøve av åpne glidelåser og innvendig løft, etter ny bestilling. Før en produksjonsnær fremstilling bør den skjulte snor-/strammerkonstruksjonen sammenlignes med et nærbilde av det virkelige plagget.
