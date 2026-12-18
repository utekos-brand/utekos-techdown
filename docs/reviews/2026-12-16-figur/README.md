# Egen figur i prøverommet

**Nyeste kontroll** · [Studio og bekreftede plaggmål i versjon e48ecff](studio.md). Se også [figur ved påkledning i versjon 66485d6](pakledning.md). Den tidligere forhåndsvisningen, kontrollene og kontrollsummene nedenfor gjelder versjon 1ef6471.

16. desember 2026 · P3c · Codex · Lokal kontroll og forhåndsvisning for eier.

[Stående mobil](mobil.png) · [Liggende mobil](liggende.png) · [Liten skjerm](liten.png) · [Nettbrett](nettbrett.png) · [Passform på mobil](passform.png)

Vercel-testen av butikkversjon 1ef6471 ble kontrollert i WebKit ved 390 × 844 og Chromium ved 1440 × 900. [Sammenligning på datamaskin](sammenligning.png). Åtte nettlesertester besto lokalt. Forhåndsvisningen har ID dpl_E7XqxpDtwdVVbErNsKHzLBmhLSab og ligger separat fra en annen test på preview.utekos.no. Produksjonen er uendret for prøverommet.

## Hva kunden kan prøve

- Velg høyde og kroppsbredde. Bredde justerer omkrets for bryst, midje og hofter i samme forhold ut fra de siste målene kunden oppga. Hvert felt har egne grenser. Når kunden flytter bryteren tilbake, får figuren tilbake de opprinnelige målene.
- Velg «Min figur» og tilpass startform, kjønn, brystprofil, mål i centimeter og hudtone. «Med TechDown» lar kunden justere de samme målene med plagget på. «Prøv plagget» viser størrelser og passform. To størrelser kan sammenlignes på samme figur.
- Ved feil i 3D-visningen kan kunden fortsatt bruke høyde, bredde og enkeltmål til å sammenligne størrelser. Målene behandles lokalt. Bare valgt variant legges til i produktlenken.

## Grunnlag og kontroll

Butikkens inngang til prøverommet ligger i public/fittingroom. Den produseres fra web/fittingroom med scripts/fittingroom.mjs --storefront. For å beholde de publiserte modellene ble butikkeksporten bygget isolert med versjonen av scripts/build_first_view.mjs fra HEAD i forfatterprosjektet. Den lokale arbeidskopien hadde andre endringer i den filen. Kontrollbygg av tidligere kode samsvarte byte for byte med butikkfilene for prøverommet. Campingscenen ble holdt utenfor.

R13, Eira, Ask og produktmål er uendret. [Sjekksummer](kilder.sha256) og [kontroll](kilder.sha256.log). Begge plaggfilene besto glTF-validering uten feil eller advarsler. Ingen Blender-filer eller geometri ble redigert eller publisert. Relevante bygg er butikkeksporten og Next.js. Full Blender-eksport ble ikke kjørt.

Ruff, 51 Python-tester og 95 Node-tester besto. Nettlesertestene omfatter egne mål, endring av proporsjoner, gjenoppretting etter ekstrem bredde, ugyldig inndata, separat visning av figuren, prøving, sammenligning, nullstilling og reservevisning. Testet med Playwright i Chromium og WebKit. Fysisk telefon og fysisk passform er ikke testet.

## Før endelig vurdering

Passformen er veiledende. Den bruker omkrets beregnet fra plaggmål og tar ikke fullt ut hensyn til fyll, stoff og klær under. Bekreft målekilder og målepunkter med eier før endring av størrelsesdata.

| Mål i cm | Prøverom | Butikkguide |
| --- | --- | --- |
| Rygglengde Middels | 160 | 162 |
| Rygglengde Stor | 162 | 166 |
| Flat brystbredde Større | 64 | 61 |
| Erme fra midt bak, fra Liten til Større | 83 / 89 / 92 / 96 | 78 / 82 / 87 / 92 |

Kilder er references/maal/techdown-storrelser.json og butikkens src/lib/products/techDownSizes.ts.
