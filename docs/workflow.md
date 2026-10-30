# Arbeidsflyt

Dette prosjektet bruker installert Blender og offentlig Python-API. VS Code organiserer filer og kjøreoppgaver. Ingen lokal kompilering av Blender-kjernen er nødvendig.

## Endringer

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

Tillegget installeres fra addon/utekos_techdown.py via Blender Preferences → Add-ons → Install from Disk. Aktiver Utekos TechDown. Det er allerede installert på denne Mac-en. Et senere kodebytte krever reinstallering og ny aktivering.

Knappene endrer RegionView3D og krever en faktisk 3D-visningskontekst. Ved MCP-kjøring brukes `bpy.context.temp_override(window=window, area=view_area)`. Ikke flytt plaggobjektene for å sentrere skjermvisningen.

GLB leveres lokalt med HTML som inneholder modell, skrifttype og visningskode. Start `npm run preview` og åpne `http://127.0.0.1:8766/preview.html`. Denne servermåten er kontrollert i Safari, mens direkte filåpning der gav tom side. Se hele produktet, skulder og baklomme. Test rotering, flytting, zoom og smalt vindu. Visuell godkjenning og innføring i nettbutikken håndteres særskilt.

## Prosjektkunnskap

Fire lokale skills finnes i .agents/skills. De bruker prosjektets dokumenter og verktøy og erstatter ikke installerte eksterne skills. Lokale dokumenter er tilstrekkelig minne for dette asset-prosjektet. Se learning.md for vurderingen av Parallel Memory, Canonical Memory Verifier og Twilio.
