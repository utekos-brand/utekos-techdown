# Helhetsvurdering av Utekos TechDown™ i langform

26. november 2026 · Havdyp / Maritime Blue · Visuell vurdering av [den siste Blender-filen](../../../source/studies/techdown-langform-hettefor.blend)

[Frontfoto, Blender og studioplagg](front-sammenligning.jpg) · [Detalj av håndmuffen](muffe-sammenligning.jpg)

## Hva som bør rettes

1. **Håndmuffen.** C132 viser en smal, rynket overkant over et sammenhengende fylt panel. Blender har en markant tverrgående fordypning lenger ned i panelet. I 2 156 stråleprøver foran på muffen ligger stoffet foran kroppen i samtlige treff. Et vertikalt snitt midt på muffen viser at dybden avtar rundt z = 1,155 og øker igjen over linjen. Den feilplasserte fordypningen finnes altså i muffens geometri. Første endring bør være å flytte samlingen opp mot overkanten og la panelet få et sammenhengende volum ned til nedre søm. Åpningsdybden bør vurderes skrått fra logosiden. [Snittkontroll](muffe-snitt.json)
2. **Ermene.** På produktbildene har dunkamrene ulikt spenn og stoffet smalner inn mot håndleddet. Modellen er rundere og jevnere oppblåst over underarmene. I frontfotoet er median silhuettbredde i høydebåndet 48–54 % fra toppen 27,4 % av plagghøyden. I den ortografiske modellen er den 29,9 %. Tallet omfatter begge armer og luft mellom delene. Oppheng og armstilling påvirker det, så det kan ikke brukes direkte som prosentvis endring av ermevidden.
3. **Nederkanten.** I frontfotoet faller midten lavere enn sidene. I modellen avsluttes nederkanten vannrett. Den fremre konturens fall, målt fra midten til punkter ved 76–84 % av halvbredden på begge sider, er omtrent 7,3 % av lokal plaggbredde på fotoet og tilnærmet null i modellen. Liveopphenget gir en annen drapering. Modelleringen kan skille en nøytral langform fra fallet i et bestemt oppheng. Den tidligere parkasstudien har en separat brettet kant.

Hettens omriss, høyden på delesømmen og nederdelens hovedbredde er nær frontfotoet. Medianbredden mellom 66 og 95 % av plagghøyden er 20,9 % på fotoet og 20,8 % i modellen. På nært hold har både front og fôr et glattere lys- og foldemønster enn produktet. Behold dagens fargeanker under formarbeidet. Fysisk fargelikhet krever sammenlignbart lys og eksponering.

**En synlig produktdetalj:** Canon IMG_0033 viser en liten innsydd etikett ved sidesømmen like ved ermet. [Makrofilmen fra prosjektet](../../../../video/FLAG_iOS.MOV) viser norsk flaggmotiv på en brettet tekstiletikett. Den er ikke synlig i de undersøkte modellvisningene. Kandidatens GLB har ingen node, tekstur eller materiale som er navngitt som flagg eller etikett. Før modellering bør posisjonen fastsettes i et bredere bilde som viser merket og resten av plagget samtidig.

## Kilder og målegrunnlag

- Kamera-MCP svarte på statuslesing. Kamera A rapporterte iPhone 12, bakre 1×-linse og 25 bilder/s. Et ferskt bilde kl. 11.18.28 lokal tid kom via studioets USB-speiling. Skjermen viste «ON AIR». Ingen kamera-, linse- eller transportinnstillinger ble skrevet. [Faktisk studioskjerm](studio-111828.jpg)
- Det rene studiobildet til sammenligningen kommer fra `A001_11261110_C132 bmonitor (57).mov`, ved 1,50 s. Hetten henger annerledes enn på produktfotoet. [C132-stillbilde](C132-1s50.jpg)
- [Frontfoto med hetten oppe](../../../references/techdown-forside-full%20%281%29.jpg), [rendret front](modell-front.png), [trekvart](modell-trekvart.png) og [bakside](modell-bak.png). Blender ble åpnet i en egen bakgrunnsprosess. Filens SHA-256 er `3ed76b3916d96a7c1fd6022f2b05de053cccc42ddeeb45089acb347d602357db`.
- [Profilmål](profilmaal.json) gjelder projiserte silhuetter. Fotoet ble maskert med luminans under 118/255 og Blender med alfa minst 160/255. Toppen er første rad med bredde minst 12 % av største bredde. Nederst brukes siste rad med bredde minst 28 %, slik at den løse snoren faller utenfor. Målene er referanser for visuell tilpasning av denne posen, ikke fysiske plaggmål.
