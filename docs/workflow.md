# Arbeidsflyt

Dette prosjektet bruker installert Blender og offentlig Python-API. VS Code organiserer filer og kjøreoppgaver. Ingen lokal kompilering av Blender-kjernen er nødvendig.

## Endringer

Alle prosjektøkter følger [den offisielle utviklingsplanen](development-plan.md). Les planen før arbeidet; oppdater fase, status, dato, ansvarlig, avgrensning og neste handling når en bestilt oppgave startes. Registrer vesentlige funn og endringer underveis. Før overlevering oppdateres status, evidenslenker, begrensninger og neste handling. Brukerens nye prioritering registreres som en beslutning og har forrang. Dokumentasjonsarbeid starter ikke automatisk en modellfase; teknisk kontroll erstatter ikke visuell godkjenning.

1. Se Git-status og hvilken fil som faktisk er åpen i Blender. Bevar ulagret arbeid før filbytte. Lag en kontrollkopi før større modellinngrep.
2. Les relevant skill og produktkrav. Inspiser de originale referansene. Avgrens hvilke objekter/regioner som kan endres.
3. Registrer `garment_state.snapshot()` før og etter. Sammenlign geometri, UV-er, transformasjoner og materialavhengigheter for beskyttede deler.
4. Gjør rettelsen i den native modellen og vurder den fra flere sider. Lagre tilsiktede endringer i source/techdown.blend.
5. Kjør build, render og visuell kontroll. Ved alternativ lagret fil: `scripts/project.py build --source /sti/til/modell.blend`.

## Bygging

Host-CLI starter en separat Blender-prosess med autoexec av og tydelig feilkode. En midlertidig eksportscene får evaluerte mesh-kopier og material-/bildekopier. Native modifikatorer beholdes i leveransens .blend. Teksturer pakkes og begrenses i GLB-kopien.

GLB-kontrollen bruker Khronos glTF Validator. En liten avgrenset etterbehandling fjerner ubrukte tangenter/UV-attributter på materialer som ikke bruker dem, og pakker om bufferne uten geometriforandring. Dette verktøyet støtter kun prosjektets statiske GLB-profil med én buffer, uten skins, morph targets eller animasjoner. Det skal feile hvis profilen utvides.

Deretter kontrolleres innkodede materialverdier, .blend-filen åpnes på nytt, og GLB importeres til en tom scene. Geometrimengde og grenser sammenlignes. Alle filer og sjekksummer klargjøres i én generasjon under .deliveries/. Først etter alle kontrollene byttes build-lenken atomisk til denne generasjonen. Den tidligere komplette leveransen beholdes. Byggfeil viser slutten av Blender-loggen i terminalen.

Ved første oppgradering fra en vanlig build-mappe flyttes den gamle mappen til en legacy-generasjon og erstattes av lenken. Fangbare feil eller avbrudd gjenoppretter mappen. Denne engangsmigreringen har et kort intervall mellom mappeflytting og lenkeinstallasjon. Senere generasjonsbytter krever bare én atomisk lenkeerstatning.

Et bygg leser lagret kilde. Det tar ikke med ulagrede Blender-endringer. Ikke bygg samtidig som noen lagrer samme kildefil; SHA-256-kontrollen oppdager endring under prosessen.

## Visning og tillegg

### Separat P3c-prøve

`scripts/project.py build-animation` bygger den bestilte P3c-kilden med native morf-/transformspor til en separat, atomisk lokal `animation/`-leveranse. Eksporten baker den eksisterende kontrollerte mekanismen, tilpasser prøver for bøyde kurver og tykkelsesmodifikatorer, og representerer eksakte null-/ikke-null-vektorer sparsomt uten kvantisering. Eksplisitt `sanitize_glb.py --animated` beholder animasjonens accessor-referanser; standardprofilen skal fortsatt avvise animasjon. Bilder, logo og materialverdier endres ikke av denne komprimeringen.

Native gjenåpning, 27 faktiske tilbakeimporterte tilstander, originalgrafikk/farger, geometri og budsjett kontrolleres før publisering av den lokale mappen. Den faktiske installerte Three.js-innleseren og styringskoden sammenlignes mot native vertexprøver, med gjentatt/reversert søking og matematisk utsnittskontroll. GLB-tidene fra denne Blender-eksportøren er `frame / 24`, med første nøkkel på 1/24 sekund; ikke forskyv kontrollprøvene til `(frame - 1) / 24`.

`scripts/project.py serve --animated` serverer `http://127.0.0.1:8769/preview.html`. HTML og GLB ligger sammen; HTML holder ikke en stor ekstra base64-kopi av den animerte modellen. Statisk `build/` og den innebygde statiske forhåndsvisningen bevares. Oppgi full nettleser-/mobilkontroll som egen evidensport, også når alle datakontroller består.

Tillegget installeres fra addon/utekos_techdown.py via Blender Preferences → Add-ons → Install from Disk. Aktiver Utekos TechDown. Det er allerede installert på denne Mac-en. Et senere kodebytte krever reinstallering og ny aktivering.

Knappene endrer RegionView3D og krever en faktisk 3D-visningskontekst. Ved MCP-kjøring brukes `bpy.context.temp_override(window=window, area=view_area)`. Ikke flytt plaggobjektene for å sentrere skjermvisningen.

GLB leveres lokalt med HTML som inneholder modell, skrifttype og visningskode. Start `npm run preview` og åpne `http://127.0.0.1:8766/preview.html`. Denne servermåten er kontrollert i Safari, mens direkte filåpning der gav tom side. Se hele produktet, skulder og baklomme. Test rotering, flytting, zoom og smalt vindu. Visuell godkjenning og innføring i nettbutikken håndteres særskilt.

## Prosjektkunnskap

Fire lokale skills finnes i .agents/skills. De bruker prosjektets dokumenter og verktøy og erstatter ikke installerte eksterne skills. Lokale dokumenter er tilstrekkelig minne for dette asset-prosjektet. Se learning.md for vurderingen av Parallel Memory, Canonical Memory Verifier og Twilio.

## Responsiv P3c-kontroll fra 8. november

Nettvisningen måler overskrift, veiledning, sekvenspanel og navigasjon før canvas får plass. ResizeObserver følger skriftlasting og linjebryting. Kontroller kort portrett og liggende format, i tillegg til vanlig mobilbredde, og prøv samme kode på statisk visning med skjult sekvenspanel. Registrer faktisk nettlesermotor, versjon og emulering separat fra fysisk mobil/Safari. Bruk siste [nettleserreview](p3/p3c-browser-2026-11-08/README.md) som dokumentert utgangspunkt; localhost-tid og JS-heap er ikke mobilnett- eller GPU-akseptanse.

## Tapsfri P3c-ressursprofil

`preview()` bruker `scripts/bundle_viewer.mjs` med en SHA-256-bundet kobling til den pinnede Three.js-modulen. Morph-attributtene deler rendererens eksisterende float32-buffer. Bevar eksakte komponenter, CPU-bounds, pixel-sammenligning og grafikkontekst-gjenoppretting ved endring. Kildemodul eller manglende kobling skal gi byggefeil. `verify_morph_storage.mjs` er del av animert bygg.

`delivery_transport.py` lager/verifiserer gzip-sidefiler og transportmanifest. Sjekksummer omfatter sidefilene. Lokal server forhandler gzip og beholder råfil for klienter som avslår. Ved produksjonsintegrasjon må tilsvarende Content-Encoding/Vary og dekomprimert identitet verifiseres der; lokal server er ikke en publisering. Se [ressursreview](p3/p3c-resources-2026-11-08/README.md) for målegrenser.
