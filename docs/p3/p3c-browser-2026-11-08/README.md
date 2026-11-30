# P3c nettleser- og berøringskontroll

8. november 2026, Codex. Status: **Til vurdering**. Den bestilte videreføringen omfatter faktisk betjening, responsiv visning og ressurskartlegging av P3c. Originalt produkt, farger og grafikk er beskyttet; ingen native modellendring eller ny mekanisme inngår.

## Resultat

Siste lokale prøve er kontrollert i faktisk Chromium 157.0.8103.38 gjennom Playwright MCP. Dette løste den tidligere begrensningen med native vindustilgang. Den er tilgjengelig på <http://127.0.0.1:8769/preview.html>. Den statiske hovedvisningen er fortsatt separat på port 8766.

- To hele runder frem til parkas og tilbake til langform består. Begge endene stopper korrekt. Spill av/stopp, gjentatt bruk, skyving med mus og Home/End/piltaster består også etter endestillingene.
- I en egen Chromium-kontekst med mobilvisningsflate, DPR 2 og berøring er avspilling, stopp, skyving og visningsknapper kontrollert. Hele overgangen til parkas tok 11.432 sekunder mot 11.375 sekunders animasjon. Redusert bevegelse hopper direkte til endene uten avspilling.
- Faktiske emulerte touch-hendelser kontrollerer én fingers rotasjon, tofingers klyping og tofingers flytting. Kamera, avstand og målpunkt ble målt før/etter. Det gir grunnlag for den nye norske berøringsveiledningen.
- Visningene 320 × 568, 390 × 844, 844 × 390, 768 × 1024 og 1440 × 900 er kontrollert. Ingen horisontal overflyt. Ved smal eller delt visning overlapper ikke canvas kontrollene. Skrivebordsvisningen beholder paneler over bakgrunnen.
- Google Sans Flex 120pt-fontfilen er uendret og lastet i nettleseren. ExtraBold/Medium, norske tekster og ™ er bevart. [Armlogo i faktisk nettvisning](desktop-badge-final.png) er visuelt undersøkt, sammen med mobil- og helvisningene. Ingen grafikk er tegnet på nytt, skalert på plagget eller forenklet.
- Ruff, 26 Python-/27 JavaScript-tester, nytt statisk hovedbygg og diffkontroll består. Det nye hovedbygget åpner i faktisk nettleser med 235695 trekanter, innebygget modell og skjult animasjonspanel.

## To feil som ble rettet

Først kunne canvas dekke deler av kontrollpanelet på kort skjerm, fordi en fast minste canvas-høyde og stablingsrekkefølgen ikke tok hensyn til faktisk UI-høyde. På liggende mobil kunne kontrollpanelet i tillegg dekke selve plagget.

Nettvisningen beregner nå ledig plass fra målte bokser for overskrift, veiledning, sekvenspanel og navigasjon. På smal skjerm ligger de under hverandre; ved lav eller middels bred visning har produktet et eget område til høyre. ResizeObserver tar hensyn til skriftlasting og tekst som brytes. Kontrollene har egen stablingsrekkefølge, og alle knapper beholder minst 44 pikslers høyde. Fokusmarkeringen bruker Utekos-paletten; den midlertidige blå standardmarkeringen ved berøring er fjernet. En tom lokal favicon hindrer en uvedkommende 404-forespørsel.

Før-/etterbilder er urørte skjermbilder i faktisk viewportformat. [Liten skjerm etter retting](layout-320x568-after.png), [liggende format etter retting](layout-844x390-after.png) og [parkas med berøringsveiledning](mobile-published-parka.png) er undersøkt. Siste bilde er fra den endelige lokale leveransen; «published» i filnavnet viser bare byttet av lokal leveransegenerasjon, ingen ekstern publisering.

## Ressursbruk og grenser

Animert GLB er fortsatt 63389916 byte, omtrent 60.45 MiB, med 236909 produkttrekanter. Den er byte-identisk med forrige verifiserte GLB; native leveransekopi og alle fire native kildefiler er også uendret. Originale teksturdata, alfa og farger følger dermed samme identitetskontroll. Bare HTML/visningskode er oppdatert, og den forrige generasjonen er bevart. Nettleserens SHA-256-lesing av siste HTML stemmer med leveransegenerasjonen. Se [filidentitet](delivery.json).

Whole-product-visningen hadde 92 draw calls. Observert JavaScript-heap var rundt 170–176 MB i disse lokale Chromium-prøvene. Dette er øyeblikksmålinger, ikke total GPU-/prosessbruk eller dokumentert toppminne. Draw calls og tegnede trekanter faller ved detaljvisninger på grunn av frustum culling; produktets 236909 trekanter er uendret. Overføringstider fra localhost sier ikke noe om mobilnett eller en fysisk telefons ytelse. Ingen produksjonsytelse er godkjent.

**Fysisk telefon, iOS/Safari, batteri/temperatur og nettverksforhold er ikke kontrollert.** Berøringsemulering skal ikke omtales som dette. Endelig fotografisk fargelikhet og prosjekteiers visuelle godkjenning av form/bevegelse gjenstår. Den bevarte mørkeblå albedoen er ikke fysisk fargekalibrering av skjermen.

Neste konkrete utviklingsoppgave er en avgrenset tapsfri optimalisering av overføring og minne, med samme native/GLB-sammenligning og originalgrafikkport. Kontroller deretter faktisk Safari og fysisk mobil før produksjonsintegrasjon. Påkledning, egen oppfestet-modus, miljø og publisering er fortsatt senere avgrensninger.

## Evidens

[Samlet kontrollmanifest](verification.json), `before.json`, `delivery.json`, `p3c-desktop-final.json`, `p3c-mobile-final.json`, `p3c-mobile-published.json`, `p3c-layout-final.json`, `p3c-published-static-check.json`, `tests.log`, `ruff.log` og `static-build.log` skiller test, egen bildevurdering og gjenværende eiergodkjenning. De daterte reviewene fra 7. november er historisk evidens og beholdes.
