# Ermeprofil og lengder på Utekos TechDown™

26. november 2026 · Havdyp / Maritime Blue · Til visuell vurdering

[Før og etter mot studioplagget](for-og-etter.jpg) · [Nyeste langform i Blender](../../../source/studies/techdown-langform-ermeprofil.blend) · [Langform i nettleseren](leveranse/preview.html)

## Fra albuen til mansjetten

[Frontbildet fra C132](../2026-11-26-helhetsvurdering/C132-1s50.jpg) viser hvordan den svarte mansjetten stikker frem under ytterstoffet. [C133 fra logosiden](../2026-11-26-handmuffe/C133-88-1s.jpg) viser det fyldigere kammeret høyere oppe, skrått drag ved sømmen og det flatere kammeret mot håndleddet. [Produktfotoet](../../../references/techdown-forside-full%20%281%29.jpg) støtter innsnevringen i en rettere frontstilling. Oppheng, rotasjon og lys varierer mellom bildene.

Begge underarmer er tilpasset med gradvis avtakende fylde. Fallet ved den nederste sømmen er justert, og strikk, tommelåpninger og kantstikninger følger den nye profilen. På logosiden er modellbredden redusert omtrent 11 % midt på underarmen og 26 % i snittet gjennom nederste dunkammer. Disse tallene gjelder to lokale tverrsnitt i modellen. Fotografiene gir ingen fysisk målestokk. Stoffet i Blender har fortsatt jevnere småfolder enn studioplagget.

Før og etter bruker samme kamera, ortografiske målestokk og lys i hver vinkel. Begge studiene har endringer i de samme 16 erme- og sømobjektene. I langformen besto de 76 andre plaggobjektene kontrollen. Overarmen over endringsområdet, armlogoen, de tidligere hettestudiene og håndmuffen er bevart i den nye langformen. [Modellbredder og berørte deler](ermeprofil.json) · [Tilbakeimport av langform](leveranse/reimport-validation.json)

## Lengdevisning

[Spill av filmen](fra-langform-til-parkas.mp4) · [Tre lengder ved samme målestokk](tre-lengder.jpg) · [Interaktiv avspilling](lengdevisning/preview.html) · [Animert Blender-fil](../../../source/studies/techdown-parkas-ermeprofil.blend)

Den animerte filen er en egen kopi av prosjektets P3c-parkasstudie med samme underarmsjustering. Hette, muffe og nederdel i denne filen følger parkasstudien. Den statiske langformen viderefører de nyeste endringene i disse delene. De to Blender-filene har hvert sitt formål.

Animasjonen viser hvordan fronten åpnes, nederdelen løftes innvendig, snoren strammes og fronten lukkes i standard parkasform. Det korte alternativet er en separat redigerbar sluttstilling i Blender. Sluttbildet sammenligner alle tre fasongene med lik kameravinkel og målestokk. Den interaktive tidslinjen kan spilles, stoppes og trekkes fra langform til standard parkas. [Nederkant i modellenhetene](lengder.json) · [Endringskontroll i parkasstudien](parkas-ermeprofil.json)

Filmen bruker hver tredje rute i den native 24-bilders tidslinjen. Avspillingsfilen gjengir disse prøvene med prosjektets opprinnelige timing og har ekstra lesetid ved start og slutt. I nettleseren vises bevegelsen fra den faktiske animerte GLB-en.

Neste modellsteg er å samle den nye hetten og muffen med parkasbevegelsen og kontrollere at muffeåpning og glidelåsbånd følger hverandre gjennom åpning, løft og lukking.

## Leveransekontroll

- Den statiske GLB-en ble tilbakeimportert med 235 744 trekanter og samme yttergrenser. [Statisk nettleserkontroll](leveranse-nettleser.json)
- Den animerte GLB-en ble tilbakeimportert ved 27 posisjoner med 236 909 trekanter. glTF-valideringen og kontrollen av kodede farger besto for begge leveranser. [Native og GLB ved mellomrutene](lengdevisning/animation-validation.json)
- Avspilling, pause, retur og skyving til midten og slutten ble kontrollert i Chromium. [Avspilling i nettleser](lengdevisning-nettleser.json) · [Filmens varighet og koding](filmkontroll.json)
