# Horisontale quiltsommer, 1. november 2026

Kilde: `source/techdown.blend`. Referanser er prosjektets originale frontbilde, baksidebilde og armnaerbilde for Havdyp / Maritime Blue. Bildene viser diskrete, tonale sommer i fordypningene mellom quiltfeltene. Eksakte traaddimensjoner kan ikke fastslaas fra bildene.

## Diagnose og avgrensning

Den eksisterende traadens grunnfarge var allerede moerk blaa. Uavhengig variasjon i somkurvene gjorde at de vekselvis sank inn i stoffet og stakk flere millimeter ut i modellkoordinater. Sammen med stor diameter og lyse speilreflekser gav dette lyse, oppstykkede streker. Modellen bruker forelopige maal; tallene er ikke dokumenterte fysiske produktmaal.

28 eksisterende somobjekter er redigert: 12 kroppssommer, 12 ermesommer, to horisontale muffsomer og to sammenfoeyningssommer ved nederdelen. 47 oevrige produktobjekter er uendret etter snapshot-sammenligning. Stoffmesh, UV-er, stoerre quiltform, logo, glidelaasdetaljer, hettereparasjon, mansjetter og baklommens binding/sting er bevart.

## Rettelse

- Kroppssommer foelger de faktiske native kantrekkene; mellomliggende snitt foelger triangulert overflate.
- Ermesommer foelger de maalte lokale radiusminimumene i eksisterende 64-punkts quiltrader. Haandleddssommen foelger den faktiske aapne ermekanten.
- Muffsommene foelger native oevre/nedre stoffkanter.
- Traadene har modellradius 0.00016, 0.00018 eller 0.00022, avhengig av somtype, og er delvis senket i stoffet.
- En egen materialkopi beholder navy-grunnfargen, med roughness 0.85 og specular IOR level 0.2. Originalt delt traadmateriale er uendret for beskyttede detaljer.

Dette er et visuelt forfatningsvalg basert paa referansene, ikke en verifisert som-/produksjonsspesifikasjon. Generell forbedring av ytterstoff og glidelaasdetaljer er utenfor denne endringen.

## Kontroller og filer

`before.blend` er kontrollkopien fra live Blender, inkludert eksisterende ulagret scene-/visningsstatus. Produktets snapshot var identisk med forrige dokumenterte arbeidstilstand foer inngrepet. `before.json`, `after.json` og `geometry-check.json` bevarer sammenligning og maalinger.

`repair.py` dokumenterer hovedrettelsen og `refine_sleeves.py` den etterfoelgende tilpasningen til native quiltfordypninger. De er engangsoperasjoner i Blender, ikke vanlige byggkommandoer. Ikke kjor dem paa nytt paa den ferdige modellen.

`before-*.png`, `native-*.png` og `glb-*.png` er kontrollbilder fra samme kameraer og studiobelysning. GLB-bildene er rendret fra faktisk tilbakeimportert leveranse. Begge skuldre og baklommen er tatt med. `delivery-*.json` og `verification.json` bevarer endelige leveransekontroller og sjekksummer.

Safari-kontrollen viste hele modellen og front/bak/skulder/baklomme samt 390x844-layout. Visningskoden er uendret. Manuell fri rotasjon, panorering og zoom er ikke ferdig kontrollert fordi native UI-inndata returnerte `noWindowsAvailable`; knappestyring og skjermbilder fungerte. De 20 automatiske OrbitControls-testene bestod. Ved 390px krysser eksisterende hjelpetekst modellens nedre silhuett.

Teknisk kontroll er adskilt fra brukerens visuelle godkjenning.
