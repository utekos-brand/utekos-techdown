# Armlogo på midten av overarmens utside

7. november 2026, Codex. Status: **Til vurdering**. Bestillingen var å skyve den eksisterende logoen lenger bak til midten av overarmen, og deretter fortsette neste plantrinn. «Markant forbedring» bekrefter forrige forbedring, ikke automatisk denne nye plasseringen eller hele produktet.

Hele badge-enheten er flyttet og orientert samlet mot overarmens utside. Midtpunktet følger midten mellom nåværende ermes fremre og bakre flate. Tre objekters verdensmatriser er de eneste produktendringene i hver eksisterende kilde: originalgrafikk, underlag og sydd kant. Størrelse, lokal geometri, evaluerte lokale mesh, UV-er, materialer og originalbildet er uendret. Ingen del av wordmarket er tegnet på nytt eller strukket.

Samme rettelse er lagret i hovedmodell, P3a og P3b; P3c er deretter opprettet fra korrigert P3b. Førkopier og før-/etter-snapshots finnes her. 88/90/92 andre produktobjekter er identiske i henholdsvis hovedmodell/P3a/P3b. `*-placement.json` angir eksakte koordinater, kildehasher og avgrensning. Den konkret bestilte plasseringsendringen er registrert i identitetslåsen; tidligere lås er bevart. Det gir ingen generell adgang til å endre låsen ved senere avvik.

## Bilder og kontroll

- [Faktisk GLB fra ermesiden](glb-side.png) viser plasseringen midt på utsiden.
- [Native originalgrafikk](native-badge.png) og [faktisk GLB-originalgrafikk](glb-badge.png), begge 1200 × 1400, viser bevart wordmark og symbol. Begge er visuelt undersøkt.
- [Native helbilde](native-front.png), 3200 × 4000, viser samlet produkt og at logoen nå ses mer fra kanten forfra. [GLB forfra](glb-front.png) er en separat eksportkontroll.
- Felles nøytral profil: Standard, 0 EV, 96 adaptive samples, ingen denoising. Originale kildematerialer og studio er bevart. Kameranormalen for logodetaljen følger nå utsiden i X etter rotasjonen.

Nytt statisk hovedbygg består native gjenåpning, beskyttet kilde, eksakt RGBA-/oppløsningskontroll, validator med null feil/advarsler, 235695 trekanter og null degenererte. Tilbakeimport har samme antall og null grenseavvik. Se [kontrollmanifest](verification.json), `delivery-*.json` og `main-final-build.log`.

Siste ombygging har identisk kilde, GLB-JSON, posisjoner, normaler, UV-er, indeksdata og teksturbytes mot den renderte generasjonen. Én tangentkomponent varierer omtrent 0.0001 mellom eksportene; dette er registrert i `render-delivery-comparison.json`. Den endelige eksporten består leveranseportene separat.

Teknisk bevaring og egen bildevurdering er gjennomført. Fysisk plassering er tilpasset modellens nåværende erme, uten målte produksjonskoordinater. Endelig visuell godkjenning av plassering og fargelikhet tilhører prosjekteier.

## Nye prosessreferanser

`Full (1).mp4` og `Full.mp4` er bevart byte-identisk under `references/parkas/user-2026-11-07/`, med hash og opphav i `sources.json` og manifestet. Begge er 2160 × 3840, 30 fps og 38.967 sekunder. Seksten uendrede prøver fra hver er hentet uten beskjæring eller omformatering. Primærprøver 0, 5, 7, 9, 10, 12, 14 og 15 samt alternativprøver 9 og 14 er visuelt undersøkt. Full videoavspilling er ikke påstått.

Referansene viser påkledning, langform, justering til parkas og en egen oppfestet behandling/sluttform. Brukerens tidligere forklaring om innvendig løft og snorstramming gjelder fortsatt. Skjult hardware eller den nye oppfestede tilstanden er ikke ferdig konstruert fra disse prøvene. Videre arbeid ligger i [P3c-prøven](../../p3/p3c-interactive/README.md).
