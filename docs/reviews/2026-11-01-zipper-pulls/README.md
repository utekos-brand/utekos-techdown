# Logo og gripehemper paa de to halsglidelaasene

Arbeidskilde: `source/techdown.blend`. Visuell godkjenning er ikke etablert av et teknisk bygg.

## Referanser og omfang

Hovedreferansen er `references/techdown-closeup-glidelas-hals-transparent-bg.png`, supplert av front-/skraabildet `references/techdown-full-diagonal (1) (2).jpg`. Bildene viser en avrundet, avsmalnende gripehempe, oransje snor med to parallelle ender og et opphoeyd Utekos-symbol uten ordmerke.

Seks eksisterende objekter er bearbeidet: de to `Rubber zipper pull`, de to `Orange zipper pull cord` og de to `Zipper slider`. To egne symbolmesh er lagt til. 69 eksisterende produktobjekter er uendret, inkludert lange glidelaasbaand/tenner, ermelommens hempe, armmerket, stoff, UV-er, quiltsommer, hette og baklomme.

Begge gripehempene har naa en avrundet draapeprofil, myke kanter og en matt polymeroverflate. Snorene moeter en aapen festeboeyle paa glideren og gaar som to ender inn i toppen av hempen. Gliderens to plater og festeboeyle er samlet i det eksisterende sliderobjektet.

## Original logo

Symbolet er hentet fra den originale symbolgruppen i `references/Design uten navn (19) copy.svg`. Originalfilen er uendret. `original-symbol.svg` bevarer den isolerte gruppen med samme banedata og originalt canvas. Ingen ny logo er tegnet. Skaleringen i logoens plan er uniform, og symbolet er ikke speilvendt. Ordmerket er utelatt paa hempene slik fotografiet viser.

Den faktiske symbolkonturen er egen meshgeometri med lavt relieff. Oransje er kodet som sRGB `#b94700`, konvertert til lineaere shaderverdier. Det opprinnelige delte armlogomaterialet er bevart. De nye symbolene bruker en egen opak shader, uten armlogoens tekstur-/alfamaske.

SVG-importens numeriske smaakanter er renset med modellavstand 1e-7 og lokal triangulering; ingen degenererte trekanter er tillatt i leveransen. Originale banedata er tilgjengelige for videre arbeid.

## Materialer og begrensninger

Snorens tangent-normal finnes i `assets/textures/zipper-cord-braid-normal.png`, er merket Non-Color og pakket i Blender-filen og GLB. Moensteret er en prosedyrebasert visuell tilnaerming til flettet snor; det er ikke en maalt rekonstruksjon av vevingen i produktet.

Form, stoerrelse, relieffdybde, snorfoering og skjulte baksider er modelleringstolkninger fra fotografier. Eksakte produksjonsmaal, baksidens dekor og en fullstendig knutekonstruksjon er ikke dokumentert. Det er ikke lagt til udokumenterte fabrikatmerker. Denne oekten retter gripehempene og innfestingen; de lange glidelaasenes utforming er et eget arbeid.

## Evidens

- `before.blend`, `before.json`: kontrollkopi og snapshot foer inngrepet.
- `after.json`, `geometry-check.json`: endelig avgrensning og beskyttelsessammenligning.
- `before-*.png`, `native-*.png`, `glb-*.png`: samme review-kameraer og studiobelysning. GLB-bilder bruker faktisk tilbakeimportert modell.
- `delivery-*.json`, `verification.json`: leveransekontroller og sjekksummer.
- `repair.py`, `cord_normal.py`: lokale Blender-operasjoner og opprinnelse for detaljene. De er ikke byggkommandoer som skal kjoeres om igjen paa ferdig kilde.

Den levende Blender-prosessen hadde en gammel modul med samme navn i Python-cachen. Sluttkontrollen laster derfor eksplisitt prosjektets `scripts/garment_state.py` via filsti; kontrollen bekreftet samme 69 beskyttede objekter. Ingen ny kode eller ressurs avhenger av en soestermappe.

Fri panorering/zoom i Safari er ikke kontrollert paa nytt; native museautomatisering returnerte `noWindowsAvailable` i foregaaende kontroll, mens knapper og skjermbilder fungerer. Nettvisningskode er uendret, og de automatiske OrbitControls-testene bestod.
