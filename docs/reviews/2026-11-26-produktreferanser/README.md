# Stoffolder på langformen til Utekos TechDown™

26. november 2026 · Havdyp / Maritime Blue · P1 · Til visuell vurdering

[Åpne den redigerbare Blender-studien](../../../source/studies/techdown-langform-stoffolder.blend) · [Statisk GLB](leveranse/techdown.glb) · [Før og etter mot Canon-bildet](sammenligning.jpg) · [Helfigur fra eksporten](glb-helfigur.png)

## Modellendring

Den lagrede langformen i `source/techdown.blend` er grunnlaget. På forsiden av fem dunkamre under delesømmen er stoffet trukket ujevnt inn nær sømmene. Foldene har ulik lengde og retning og avtar inn mot midten av hvert kammer. I Blender kan man velge objektet `01 | continuous quilted body`, åpne formnøklene og justere `Stoffolder | front under delesøm`. Studien åpner med verdi 1. Ved verdi 0 kommer den opprinnelige langformen tilbake.

Jeg valgte en egen statisk studie slik at endringen kan vurderes før eventuell overføring til hovedmodellen og de animerte parkasstillingene. Plassering og dybde på enkeltfoldene er anslag fra bilder. Særlig langs nederkanten har fotografiet større, mer skrå folder og mer varierende bredde enn modellen. Bildene viser også plagget med forskjellig oppheng og lengde.

## Referanser og egenskaper

| Kilde | Hva den viser | Bruk i prosjektet |
| --- | --- | --- |
| Gradert C069, størrelse Middels, 2160 × 3840, 23,47 sekunder. Uttrekk ved 1, 5, 10, 15 og 20 sekunder | Fronten i flere lengder, muffen, mansjettene og hvordan nederdelen samler seg | Sammenlign hvor stoffet strammes ved sømmen når lengden endres. Bruk det graderte lyset som visuell referanse. |
| Canon IMG_0035.CR2 og den fremkalte, frilagte utgaven | Nederkant, brede dunkamre og skrå rynker nær sømmene | Grunnlag for foldretning. |
| Canon IMG_0032, 0033, 0038, 0072, 0100, 0102, 0107 og 0113 | Sideprofil, muffeåpning, armlogo og glidere | Referanser for senere kontroll av åpninger, overarm og beslag. |
| Bmonitor C078, C084 og C087 | Armlogo og stoffet rundt den i forskjellig lys | Sjekk plassering og stoffvolum fra siden. |
| Bmonitor C089–C093 | Åpen front, synlig oransje innside ved glidelåsen og mørkt innvendig panel | Bruk ved en eventuell videreutvikling av åpen tilstand. |
| Bmonitor C099, C100, C102 og C109 | Hetten, halsåpningen og skulderovergangen i sidelys | Sammenlign hettens profil og forholdet mellom krage og skuldre. |
| Canon IMG_0051, 0061 og 0062 | Plagget på sittende personer | Viser hvordan plagget faller under bruk. |

Kildekartet dekker 57 lokalt indekserte CR2-filstier, inkludert duplikater, og 36 MOV-filer i bmonitor. Visuell gjennomgang bygger på innebygde RAW-forhåndsvisninger, én prøveramme per bmonitor-fil og fem prøverammer fra C069. Enkelte bmonitor-rammer er kraftig undereksponert. For fire filer ble starten brukt da søk til midten ikke gav en lesbar ramme. [Filstier og tidskoder](referanser.json) · [Canon-kontaktark](RAW.jpg) · [Bmonitor-kontaktark](bmonitor.jpg) · [C069 og langform](C069-og-langform.jpg)

## Kontroll og neste handling

- Native gjenåpning og statisk GLB-import bestod. Alle kroppspunktene samsvarte i begge retninger ved formnøkkelverdi 1, med største målte avstand 0 i modellkoordinater. Grunnformen, UV-ene, materialene og de 90 øvrige produktobjektene bestod før-/etter-kontrollen. Styrke 1 endrer 3 807 av kroppens 30 080 punkter. [Geometri](geometri.json) · [Punktkontroll mot eksporten](eksporterte-folder.json)
- 235 695 trekanter, null degenererte trekanter og identiske yttergrenser. glTF-validatoren rapporterte null feil og null advarsler. Ytterstoffets fargeanker og hele originalgrafikken med alfa bestod sammenligningen. [Import](leveranse/reimport-validation.json) · [Validator](leveranse/gltf-validation.json) · [Farge og logo](leveranse/color-validation.json)
- Nærbildene før, etter og etter import er rendret fra samme vinkel med samme lys. Helfigurene fra Blender og GLB er visuelt gjennomgått. Kandidaten lastet i Chrome 158, og frontvisningen viste 235 695 trekanter. Det ordinære hovedbygget, Ruff, 31 Python-tester og 30 JavaScript-tester bestod. [Kontrollbilder](sammenligning.jpg) · [Nettleser](nettleser.png)
- Neste produktkontroll er hettens profil og krageovergangen mot frontfotoet og C100/C102. Behold foldstyrken justerbar til prosjekteier har vurdert den. For P3c gjenstår aktuell Safari, fysisk mobil og prosjekteiers vurdering av farge og bevegelse.

Utekos Creative Cloud krevde ny innlogging, og Utekos Creative svarte med HTTP 429 på medieoppslaget. Lokal FFmpeg og Blender 5.2.3 utførte arbeidet. METs værdata var uten betydning for denne studien av et studiofotografert plagg.
