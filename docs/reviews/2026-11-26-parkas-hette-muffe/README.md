# Hette og håndmuffe i parkasbevegelsen

26. november 2026 · Utekos TechDown™ · Havdyp / Maritime Blue

[Åpne og lukk fronten i 3D](leveranse/preview.html) · [Redigerbar Blender-fil](../../../source/studies/techdown-parkas-hette-muffe.blend) · [Animert GLB](leveranse/techdown.glb) · [Bilder gjennom bevegelsen](aapning-og-lukking.jpg)

## Overføring og betjening

Parkasmodellen bygger på den animerte studien med justerte underarmer. Hetteskall, justerbare fôrfolder, brettet hettekant, snorer og låser, krage- og skulderovergang samt håndmuffen er tatt fra siste langform. Den delte, bevegelige parkasfronten beholder sin topologi. Den nye muffen og begge stoffkantene følger samme bøy som innsiden av glidelåsbåndene. Alle 16 direkte overførte deler samsvarer med langformen i lukket utgangsstilling for evaluert geometri, materialer og plassering. 78 andre plaggobjekter i parkasstudien besto sammenligningen. [Overførte deler](overforing.json) · [Samsvar med langformen](samsvar-langform.json)

Skyv **Åpne fronten** mot høyre. Fronten blir stående, og du kan rotere eller zoome inn. Kontrollen følger begge glidelåsene sammen og lar lengden ligge fast i langform eller standard parkas. Under selve lengdejusteringen står fronten åpen. Den øverste tidslinjen og avspillingsknappene viser hele prosessen. Begge kontrollene bruker den samme eksporterte animasjonen. [Nettleserkontroll](nettleser.json)

## Hva som ble kontrollert

I den gjenåpnede Blender-filen ble begge muffekantene undersøkt ved alle 273 bilderuter, også under delvis åpning og lukking. På hver side ble 29 festepunkter sammenlignet med de tilsvarende punktene på panelet. Største avvik var 0,000000243 modellenheter. Avstanden mellom stoffkantens punkter og de samme punktene på det bevegelige glidelåsbåndet endret seg maksimalt 0,00135 modellenheter. Kontrollen fant null kryss mellom muffestoffet og båndene eller tennene. Muffeåpningene kom tilbake til utgangskoordinatene da parkasfronten lukket seg. Tallene beskriver digital geometri i denne bevegelsen. [Målingene for alle rutene](kontroll.json)

Den animerte GLB-en ble importert tilbake og målt ved 27 posisjoner. Kontrollen fant 236 958 trekanter, null degenererte trekanter og et maksimalt punktavvik på 0,000047 modellenheter. glTF- og fargevalideringen besto. Eksportøren beholder hettens konstante fôrfolder i den evaluerte formen slik at foldene eksporteres én gang. [GLB mot Blender](leveranse/animation-validation.json) · [Kontroll med Three.js](leveranse/three-animation-validation.json)

## Avstand til en fysisk kalibrert konfigurator

| Funksjon | Hva modellen støtter nå | Hva som gjenstår |
| --- | --- | --- |
| Åpne fronten og se inn | Styrt, sammenkoblet bevegelse av glidelåsene ved to faste lengder. Åpen front kan inspiseres. | Dokumenter innsiden på det fysiske plagget, inkludert sømmer, innfestinger og snorføring. Verifiser mellomstillinger og eventuell asymmetrisk åpning. |
| Stramme i livet | I den eksisterende sekvensen samles den innbrettede nederkanten ved hoften, og snoren og låsen beveger seg. | Fastslå hvordan dette svarer til den faktiske livsjusteringen. Mål og modeller selvstendig stramming og slipp ved hver tillatt lengde. |
| Velge modus | Langform og standard parkas i nettvisningen. Egen kortere parkasstilling i Blender. | Verifiser jakke og oppjustert modus med bilder av både utside og innfestinger. Koble hver bekreftet tilstand til et brukervalg. |
| Velge centimeter | Lengder og tekniske grenser finnes i modellkoordinater. | Fastsett plaggstørrelse og et repeterbart målepunkt. Mål korteste og lengste brukbare lengde, kalibrer mellomstillinger og test uavhengige kontrollmål mot plagget. |
| Realistisk kombinasjon av funksjoner | Én kontrollert omstilling med verifisert muffe. | Prøv åpning, stramming og lengde sammen ved ytterstillinger og utvalgte mellomstillinger. Kontroller stoffmengde, fold, kollisjoner og hvordan plagget bæres. |

Neste konkrete trinn er en måleserie for ett plagg i kjent størrelse. Bruk samme referansepunkt ved nakken og samme høydemål til synlig nederkant hver gang. Dokumenter fullengde, standard parkas, jakke og oppjustert stilling med front, side og innside i hvert oppsett. Fastsett hvordan justeringen holdes på plass og hvilke mellomlengder plagget faktisk kan holde.

## Studioreferanse for åpning av fronten på Liten

Ved [jevn åpning](../2026-11-26-maalereferanse/bmonitor-20261127T222219197Z-15850.jpg) henger panelet ned mellom gliderne. [Den tidligere skrå stillingen](../2026-11-26-maalereferanse/bmonitor-20261127T221816675Z-11727.jpg) skyldes ifølge prosjekteier at gliderne var trukket ned ulikt langt. Bruk jevn åpning som referanse når begge glidere styres sammen.

[Blender-versjon med innpakket studioreferanse](../../../source/studies/techdown-parkas-liten-studioreferanse.blend) åpner på bilde 25 ved halv åpning, med frontfotoet ved siden av modellen og en markør på tidslinjen. Gjenåpning bekreftet at fotoet er byteidentisk med originalen og at 96 produktobjekter besto sammenligning med animasjonskilden i samme stilling. [Rendret bilde 25](liten-bilde-25.png) viser at den modellerte bretten blir liggende høyt og fronten fremstår glattere enn i studio. På plagget er oransje kanter synlige langs begge sider av den åpnede delen. [Sideprofil med ermet løftet](../2026-11-26-maalereferanse/liten-jevn-aapning-side.jpg) viser avstand mellom fritt panel og plaggkropp. Dybden er ikke målt i centimeter.
