# P3b: mykere heng og snorstramming

Bestilt 5. november 2026 etter prosjekteiers svar: «Ja, svært godt utgangspunkt!
Bare å fortsette slik du beskriver». Første P3b-prøve er dermed bekreftet som
godt utgangspunkt. Dette er ikke registrert som sluttgodkjenning av animasjonen.
Ansvarlig: Codex. Hovedkilden og P3a bevares.

Prioritetsendring 6. november 2026: Prosjekteier avviser fargetap og slurvete
armlogo. Filmene nedenfor i 640 × 800 er derfor bare bevegelsesprøver, uten
visuell godkjenning av farge eller identitet. [Ny farge-/logokontroll](../../reviews/2026-11-06-color-logo-fidelity/README.md)
med høyoppløste native-/GLB-bilder og identitetsporter gjelder før videre
animasjon. P3b-kilden er ikke endret av kontrolløkten.

## Endringen

Arbeidsfilen er fortsatt `source/studies/techdown-parkas-p3b.blend`. Den første
prøven er bevart som `before.blend`, med geometri-/materialsnapshot og alle
formnøkkelhasher i `before.json` og `before-keys.json`. Kun åpningens formnøkler,
den innvendige kantens midlertidige løshet, nederkantsnor og tilhørende lås er
berørt. Kildemesh, UV-er, originalgrafikk og materialer er uendret.

Frontpanelet bøyes nå langs en integrert, myk tangentkurve. Den frie enden
faller ned i stedet for å stå utover som en stiv plate. En liten tverrsenkning
gir stoffet en mykere midte. Frontpanelets sømmer, muff, innvendige glidelåsbånd
og tannrader følger samme deformasjon; originalgliderne følger fortsatt sine
bevarte native baner. Dette er styrt, redigerbar drapering, ikke fysisk
kalibrert klessimulering. Konstruksjonsprøven bruker opptil 150 graders
tangentvending, bøyningslengde 0.20 og en liten tverrsenkning på 0.008 i
modellenhetene; parametrene er registrert i `construction.json`.

Original nederkant løftes først opp innvendig til den eksisterende
hofteposisjonen. Den er litt løsere før snortrinnet. Deretter samles den
innvendige kanten, låseknappen trykkes inn, fri snor trekkes gjennom låsen, og
knappen slippes. Den synlige, rette parkasavslutningen og sluttkoordinatene for
stoffet er bevart. Snorløkken blir lengre etter oppstramming.

Snormengden som trekkes ut er balansert mot den målte reduksjonen i den
modellerte kantens omkrets: omtrent 0.044688 i provisoriske modellenheter.
Løkkens nederste punkt flyttes omtrent 0.022824 ned. Tallene beskriver modellen,
ikke målte produksjonsmål. Eksakt skjult snorføring, innvendig stoffkonstruksjon
og låsens funksjonsgeometri er fortsatt en dokumentert tolkning.

## Se og rediger prøven

Åpne P3b-filen, gå til bilde 1 og spill tidslinjen med mellomromstasten.
Rotobjektets tre animerte egenskaper er `P3b | glidelås åpning`,
`P3b | innvendig løft` og `P3b | snorstramming`. De drives av en redigerbar native
action. Snortrinnet er kontrollert etter fullt standardløft; vilkårlige
kombinasjoner av kontrollene og fri fysisk trekking er ikke verifisert. `P3b | aktiv` veksler mellom prøven og de bevarte P3a-endestillingene.

| Bilderute | Hendelse |
| --- | --- |
| 1 | Lukket langform |
| 49 | Åpne glidelåser og mykt, nedhengende frontpanel |
| 61–157 | Original nederkant føres opp innvendig |
| 169–205 | Lås trykkes, snor trekkes, kant samles, lås slippes |
| 217–265 | Glidelåsene lukkes |
| 273 | Avsluttende hold i parkasform |

Hele sekvensen har 273 bilderuter ved 24 fps. [Helklippet](p3b-refined.mp4) er ferdig: 11.375 sekunder ved 24 fps og
640 × 800. Ni uendrede nøkkelbilder er undersøkt.
[Snortrinnets nærklipp](p3b-cinch.mp4) er ferdig, 2.542 sekunder ved 24 fps,
og fem uendrede nøkkelbilder er undersøkt.
Nærbildet bruker kamera inne i den åpne modellen og et dokumentert ekstra
innvendig fylllys. Ingen stoffdeler er skjult eller skåret bort i modellen for
å vise snoren. Klippet har ingen menneskehender eller kropp.

## Kontrollgrunnlag

`native-verification.json` dokumenterer:

- Gjenåpning uten autoexec og geometri i alle 273 bilderuter.
- 236909 trekanter av uendret grense 237000; null degenererte i hele sekvensen.
- 56 beskyttede produktobjekter, alle materialer, alle gamle P3a-formkoordinater
  og 29692 urørte kroppspolygoners eksakte UV-er bevart.
- Gjentatt/reversert tidslinjekontroll og retur til de opprinnelige tre
  endestillingene; største koordinatavvik under 0.00000006 i modellenhetene.
- Femten mellomstillinger med null funnet overlapp mellom kroppsstoffområder
  som ikke er naboer i materialet.

`cinch-verification.json` måler den faktiske evaluerte geometrien i løs,
halvveis og stram tilstand. Kantomkretsen avtar fra omtrent 0.783927 til
0.739240, og den evaluerte snorløkken forlenges nedover. Låseknappen er trykket
inn under trekkingen og sluppet i sluttstillingen. `construction.json` viser
avgrensningen og lengdebalansen; øvrige formnøkkelkoordinater er sammenlignet.

Dette er ikke kontinuerlig fysisk kollisjonssertifisering eller måling av
stoffstrekk, friksjon og fyll. Andre produktdeler og en menneskekropp er ikke
dekket av kroppsstoffets lokale overlappstest.

Separate statiske GLB-prøver ligger i `.deliveries/p3b-drape-open/` og
`.deliveries/p3b-drape-final/`. Dagens eksportløype er fortsatt statisk;
animasjon er ikke levert til nett. Native og faktiske GLB-renderinger,
leveranseporter, kildehasher og videokontroll er registrert i `verification.json`.
Begge statiske GLB-er består med null validatorfeil/advarsler, riktig innkodet
farge og eksakte antall/grenser ved reimport. Full UI-avspilling av videoene og
nettleserbetjening er ikke observert; CUA svarer fortsatt med utilgjengelig
nettleservert. Ruff, 19 Python-/20 JavaScript-tester, hovedbygg og diffkontroll
er bestått. Hovedmodellens vanlige bygg beholdes som langform.

## Videre vurdering

Neste vurdering gjelder den konkrete opplevelsen av heng, tempo og
snortrinnet mot det virkelige plagget. Skjult konstruksjon og polstring langs
åpne kanter er fortsatt forenklet. P3c, menneskehender, kropp og miljø er ikke
startet i denne økten. Før animert nettvisning kreves fortsatt egen
eksport-/valideringsprofil og avspilling i nettvisningen.

Mutasjonsskriptet `refine_motion.py` gjelder det bevarte før-snapshotet og skal
ikke kjøres om igjen på den videreutviklede kilden. Native kontroller og
formnøkler kan redigeres direkte; ta en ny førkopi og oppdater planen først.

Status ved overlevering: Native P3b med mykere heng og snorstramming er Til
vurdering. Ingen ny modell- eller filmjobb står igjen. Første prøve og førkopier
er beholdt. P3c forblir planlagt og er ikke startet.
