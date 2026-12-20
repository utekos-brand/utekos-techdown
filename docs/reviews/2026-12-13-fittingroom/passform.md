# Passform i Fittingroom

13. desember 2026 · Codex · P3c · Til vurdering lokalt

[Åpne prøverommet](http://127.0.0.1:8795/fittingroom/). Velg «Lag din egen figur», deretter «Med TechDown». Juster høyde og tre omkretser. Størrelsesknappene og «Sammenlign» bruker samme figur.

## Kontroller i nettleseren

- Middels, 172 cm med [84/74/88 cm](fit-parka-slim.png) og [109/106/114 cm](fit-parka-wide.png) ved bryst, midje og hofter.
- 172 cm med 109/106/114 cm i [Liten og Større forfra](fit-both.png) og [fra siden](fit-side.png).
- [WebKit i mobilbredde ved bilde 173](fit-omstilling.png) med 115/96/119 cm. Merket er forankret i et punkt på det animerte ermet. Tidligere kunne det løsne visuelt under albuebøy.
- I enkeltfilen i Chrome ved 1360 × 900 økte jeg ett og ett mål fra 84/74/88 til henholdsvis 109, 111 og 114 cm på Middels. Maksimal økning i bredden av den blå silhuetten var 20, 18 og 21 piksler i parkas og 18, 17 og 20 i langform. Målingen inkluderer ermer. Dette bekrefter visuell respons.
- Chrome 159 og WebKit 26.5 testet frem og tilbake, pause og spoling i R12, enkeltvis og sammen. Ved 320 × 568 ble redusert bevegelse, manglende animasjonsfil og nullstilling testet. Kontrollene fant ingen eksterne forespørsler og ingen lagring av kroppsmål etter omlasting.

## Grunnlag og usikkerhet

A1 fra `references/maal/techdown-storrelser.json` gir 54/56/58/64 cm flat bredde. A2 ved slakk sidesnor er 115/119/123/136 cm fra eiers rettelse 28. november i utviklingsplanen. Se også A2, A7 og L22 i `references/maal/techdown-liten.json`. Snoren ligger lavere enn kroppens midje. Plaggvidde i hvert snitt interpoleres fra dobbel flat brystbredde til A2 etter avstand fra nakken, gradert etter ermelengden. Mellomstørrelsene er gradering av R12 Liten.

`web/fittingroom/drape.mjs` bruker elliptiske snitt fra basisfiguren, glattet ytterprofil fra R12, begrenset kompresjon, endring i stoffets vei over kroppen og avtakende folder. Samme beregning styrer begge endestillinger og animasjonen. Den viste rygglengden er målt plaggmål. Visningen begrenser utvidelsen ved anslått plaggvidde og varsler når kroppsmålet når denne grensen. Ved overskridelse kan visningen derfor ikke gjengi kroppen i full bredde inne i plagget.

Grensene ved 0, 10 og 20 cm differanse er foreløpige visuelle anslag. Fyll, luft, kroppens dybde, stoff mot kropp og klær under er ikke fysisk målt i denne tilpasningen. Det er ingen dynamisk stoffsimulering eller garanti for bevegelsesrom. Faktisk telefon, fysisk passform og eiers vurdering gjenstår. Neste kontroll er å måle samme persons bryst, midje og hofter og prøve to nabostørrelser med samme klær under, slakk snor og bilder forfra og fra siden.

## Teknisk kontroll

Ruff, 51 Python-tester og 80 Node-tester besto. `npm run build` bekreftet gjenåpning, fargekontroll, original logo, 90 objekter, 235 695 trekanter og null avvik i yttergrenser ved ny import. GLB-validering ga null feil og advarsler. Den separate produktviseren ble kontrollert på port 8766. `npm run fittingroom:site` og separat nettpakke bekreftet rygg, muffe og 19 stive deler i alle åtte kombinasjoner. SHA-256 var uendret for produktfil, original Blender-fil, R12, begge GLB-er, målekilde og stoffmateriale. Alle 17 filer i ZIP ble kontrollert mot manifestet. Ingen publisering.

- Fittingroom-passform.html · `55a4a739d589e472b035eb12e11ab1828067d541b1baf34a94dc82de7cd4d367`
- Fittingroom-passform-web.zip · `738d5bb29d9ef0ff138d223fc45ae2acb56cbf05507f71d682fe0bc75de08be4`
