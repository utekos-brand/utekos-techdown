# Hette, krage og skuldre på Utekos TechDown™

26. november 2026 · Havdyp / Maritime Blue · Statisk langform til visuell vurdering

[Redigerbar modell](../../../source/studies/techdown-langform-hette-krage.blend) · [Før og etter](for-og-etter.jpg) · [Referansebilder](referanser.jpg) · [Statisk GLB](leveranse/techdown.glb)

## Referanse og form

Frontfotoet viser begge skuldrene og en avrundet hette med synlig kantbredde. C100 viser hvordan den hevede kragen ligger under hetteåpningen. I C102 tegner sidelyset en sammenhengende skrålinje fra kragen til ermekuppelen. Referansearket viser tre tidsprøver fra hvert klipp. Hengeren som er synlig i C102 er holdt utenfor plaggets geometri.

Den nye filen bygger på den lagrede [langformen med stoffolder](../../../source/studies/techdown-langform-stoffolder.blend). Ytterhettens høyde delt på bredde er endret fra 1,41 til 1,19. Kronen er senket og går litt lenger frem over åpningen. Et smalt, brettet stoffstykke følger de faktiske kantene på ytterhetten og fôret. Den øvre delen av begge ermekuplene fortsetter inn mot kragen, og halsens eksisterende snorer og snorlåser er flyttet sammen til nye festepunkter. Foldene i fôret og kragen er modellert etter bildene. Dybde og skjult sømkonstruksjon er fotografiske anslag. Fôret i modellen har fremdeles bredere og glattere folder enn i frontfotoet.

## Kontroller

- Før og etter er rendret i samme tre kameravinkler med samme utsnitt, belysning og eksponering. [Front](etter-front.png) · [Trekvart](etter-trekvart.png) · [Bakfra](etter-bak.png)
- Alle 95 festepunkter langs ytterhettens halskant ligger på kroppens halsring innenfor 0,000001 modellenhet. 77 øvrige produktobjekter er identiske i sammenligningen. Nederdelens tidligere formnøkkel beholder samtlige punktforskyvninger og åpner med verdi 1. [Geometri](geometri.json) · [Målt silhuett](silhuett.json)
- Den statiske GLB-filen har 236 004 trekanter, inkludert 309 i den nye brettekanten. Native gjenåpning, tilbakeimport og farge-/logokontroll bestod. Validatoren fant null feil og null advarsler. Det ordinære hovedbygget, Ruff, 31 Python-tester og 30 JavaScript-tester bestod. [Tilbakeimport](leveranse/reimport-validation.json) · [Farge og logo](leveranse/color-validation.json) · [Validator](leveranse/gltf-validation.json)
