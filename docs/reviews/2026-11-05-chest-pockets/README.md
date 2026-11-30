# Brystlommer med originale hemper og symboler

Bestilt av prosjekteier 5. november 2026 og gjennomført av Codex. Dette prioriterer produktdetaljer foran neste P3b-steg. Resultatet er til visuell vurdering, ikke registrert som prosjekteiers godkjenning.

## Utførelse og kildegrunnlag

To loddrette, lukkede brystlommer er lagt til utenfor de lange glidelåsene og over muffen. Hver side har smale tekstile kanter, to vevde glidelåsbånd, separate forskjøvne tenner og en komplett kopi av eksisterende halsglider, oransje snor, gripehempe og Utekos-symbol.

Hempe, snor, glider og symbol bruker de samme native mesh-/kurvedataene og materialene som `Zipper slider 1`, `Orange zipper pull cord 1`, `Rubber zipper pull 1` og `Zipper pull 1 | original Utekos symbol`. Bare en stiv rotasjon og forflytning er lagt til. Ingen omskaping, speilvending, logoettertegning eller ujevn skalering er brukt. Originalsymbol fra `references/Design uten navn (19) copy.svg` og oransje `#b94700` er bevart.

Originale Havdyp-fotografier `references/techdown-forside-full (1).jpg` og `references/techdown-full-diagonal (1) (2).jpg` er åpnet og undersøkt sammen med tidligere halshempereview. Bildene dokumenterer produktvariant og eksisterende hempeutseende, men avklarer ikke brystlommenes fulle plassering, lengde og skjulte konstruksjon. Prosjekteiers uttrykkelige opplysning om to brystlommer med samme hemper er funksjonsgrunnlaget. Prosjekteier har etter presiseringsspørsmålet bekreftet: «Ja, én på hver side utenfor de lange glidelåsene». Prinsippplasseringen, som spurt over muffen, er dermed bekreftet. Nøyaktige koordinater, lengde og bredde er fortsatt bildebaserte forfattervalg; dette er ikke fysisk målverifikasjon eller visuell sluttgodkjenning av modellen.

Modellkoordinatene er Z 1.345–1.555, med svakt skrått senter ved X omtrent ±0.147–0.151. Båndbredde er 0.0074 og samlet bredde med tekstile kanter omtrent 0.014. Dette er forfatterparametere, ikke dokumenterte produksjonsmål. Bånd og kanter er tilpasset den eksisterende overflaten uten å endre kroppen. Lommene fremstilles lukket: det er ikke skåret åpning i kroppens mesh, modellert innvendig lommepose eller laget åpne-/lukkebevegelse i denne økten.

## Kilder og beskyttelse

- Hovedkilde: `source/techdown.blend`; 14 nye objekter, alle 77 eksisterende produktobjekter uendret.
- P3a-kilde: `source/studies/techdown-parkas-p3a.blend`; samme 14 nye komponenter, alle 79 eksisterende produktobjekter og alle tidligere formnøkler uendret.
- Hovedleveranse: vanlig `build/` med `.blend`, `.glb` og lokal nettvisning.
- Separat standard parkasleveranse: `.deliveries/p3a-chest-review/` med samme porter og statisk endestilling 1.
- Førkopier, full live recovery, før-/etter-snapshots og punktvise formnøkkelkontroller finnes i dette reviewområdet.

En importkontroll fanget først feil listereferanse og deretter identitetsmatriser fra objekter som ennå ikke var lenket til en scene. Dette ble rettet ved å beholde importerte transformkanaler under omparenting. Feilet mellomtilstand er bevart som recovery; endelig P3a er sammenlignet identisk med hovedkildens 14 nye komponenter. Ingen feil kandidat er fremstilt som verifisert leveranse.

## Geometribudsjett og kontroller

De to uendrede komplette hempeenhetene krever 11424 trekanter. Totalt tillegg for lommene er 16496. Hovedmodellen har 235695 og parkasstudien 236455 trekanter. Codex har dokumentert et avgrenset teknisk budsjettvedtak på 237000, nærmeste tusen over målt behov. Tidligere 220000 er eksplisitt erstattet i `product.json`, produktkrav og utviklingsplan; ingen annen kontrollgrense er svekket, og beskyttet geometri er ikke forenklet for å gjøre plass.

Native gjenåpning, null degenererte trekanter, identiske tidligere formnøkler, eksakte delte hempe-/symboldata, positiv orientering og gjentatt P3a 0 → 1 → 2 → 1 → 0 → 1 er kontrollert i `native-verification.json`. Frie snorer/hemper/symboler har positive avstander til frontprojisert kroppsflate i alle prøvede vertices, minste omtrent 0.0063 modellkoordinater. Det er en lokal endestillingskontroll, ikke et kontinuerlig kollisjons- eller fysisk passformbevis.

Ruff, 19 Python-tester og 20 JavaScript-tester består. Vanlig hovedbygg og separat P3a-bygg består glTF med null feil/advarsler, innkodede farger, native leveransegjenåpning, kildebeskyttelse og reimport med identiske antall/grenser. Rapporter og sjekksummer er bevart her.

`native-front/right/left/whole.png` og `glb-front/right/left/whole.png` viser samme kameraer og lys; GLB-bildene bruker faktisk tilbakeimportert leveranse. `study-front/whole.png` viser brystlommene i native parkasstilling. Standard review-bilder av skulder og baklomme er tilleggskontroll av beskyttede deler.

Nettleser er `NOT_CHECKED`: nytt forsøk på lokal IAB-visning ga «browser access host is unavailable». Den lokale hovedvisningen serveres på `http://127.0.0.1:8766/preview.html`; HTTP-svar alene er ikke bevis for faktisk rendering, navigasjon eller mobiloppsett. Ingen fjernpublisering er gjort.

Neste konkrete handling er prosjekteiers vurdering av brystlommenes nøyaktige lengde, bredde og finplassering, gjerne mot et frontnærbilde av det virkelige plagget. Én lomme på hver side utenfor de lange glidelåsene er bekreftet. Hempene og symbolene trenger ikke redesignes for en slik plasseringstilpasning.
