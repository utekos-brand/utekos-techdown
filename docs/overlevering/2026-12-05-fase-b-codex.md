# Overlevering til Codex: fase B, bevegelse 2 (oppjustert med gange)

5. desember 2026, Claude (økten «Utekos Fit Studio chat»). Prosjekteier ba om en overlevering for å fortsette i en ny Codex-chat.

## Start her

Arbeidet ligger på grenen `fase-b/oppjustert-gange` (lokal, ikke pushet). `main` er uendret og lik det som er publisert. En push av grenen kan starte en forhåndsvisning i Vercel; push bare når prosjekteier ber om det.

1. Les `AGENTS.md`, `docs/development-plan.md` (øverste oppføringer) og denne filen.
2. Bruk Codex-pluginen `utekos-blender@plugins-cli` (se [Verktøy i Codex](#verktøy-i-codex)). Skillen `$utekos-blender` har reglene for Blender-arbeid i prosjektet.
3. Svar prosjekteier på norsk, direkte, med dokumentasjon først. Skill mellom det som er gjort, testet og ikke verifisert.
4. Neste konkrete oppgave er [Steg 1](#neste-steg-i-rekkefølge): rette gulvformen på baklommen.

## Bestillingen og beslutningene

Prosjekteier, 4. desember (ordrett): «Jeg må ha denne klar i en versjon som er uten åpenbare feil visuelt fra alle vinkler, i tillegg til: Kan gjøre 3-i-1 transformasjonene med mennesklige bevegelser»

1. Fullkropp → parkas med egne armer: dra ned glidelåsen, bøye seg, dra innunder nederkanten og føre plagget opp.
2. Oppjustert: løfte i sidene, stramme snoren, posen over snorlåsen, vise at føttene er frie med ekte skritt.
3. Stå og sitte avslappet i fullkroppsmodus.
4. Hette av og på.
5. Hendene i muffen. Gå raskt ut og inn av plagget.

Beslutninger (4. og 5. desember):

- Rettingene publiseres først, så bevegelsene én og én.
- Én modellfil per bevegelse, som lastes ved behov.
- «Inn og ut» betyr raskt ut og inn gjennom frontglidelåsene.
- Figuren sitter i en campingstol.
- Rekkefølge i fase B: B2 oppjustert og gange → B4 hette → B5 muff og inn/ut → B3 stå og sitte → B1 parkas. Storyboard er port før hver bevegelse.
- B2-storyboardet er godkjent («Ja, godkjent»). Det gjelder løft til ca. 23 cm over sålene og fire skritt på ca. 45 cm. Se `docs/reviews/2026-12-05-fase-b-oppjustert-gange/README.md`.

Planen ligger i `~/.claude/plans/floating-greeting-island-of-21e40c8e-2627-40fe-bed0-117b30990956.md`. Den er en kopi; denne filen og utviklingsplanen er styrende.

## Status

| Del | Status |
| --- | --- |
| Fase A (r7) | Publisert 5. des. (`83cbcfd`). Domenet er byte for byte likt `site/`. Prosjekteier har ikke gitt visuell godkjenning. |
| B2 storyboard | Godkjent, innsjekket (`3a75b73`). |
| B2 bygg og eksport | Bygget og eksportert lokalt. Har to kjente feil (se under). Innsjekket på grenen `fase-b/oppjustert-gange`, **ikke publisert.** |
| B2 viser | Bevegelsesvelger, spiller, gulv og kameragrense er laget og prøvd i lokal nettleser (skrivebord og emulert mobil). Innsjekket på grenen. |
| Codex-plugin | `utekos-blender` er laget i `codex/utekos-blender/`, installert og slått på. |

### Det som er bygget i B2 (fil `docs/reviews/2026-12-05-fase-b-oppjustert-gange/04_bygg_bevegelser.py`)

Variant av r7-skriptet. Kjøres med `delta_max=0.38 gange=1`. Bildene 400–611:

- **Løft:** 0,38 m. Nederkanten står 22,8 cm over sålene (21,7 cm i gangen).
- **Gulv:** ved sålene, `scene['gulv_z']` = 0,3766. Formen `Gulv | hviler`, drevet av løftet, legger langformens kant på gulvet i stedet for gjennom det (16–22 cm forskyvning).
- **Gange:** bilde 521–611.
  - Venstre fot starter, med fire skritt på 45 cm, 15 bilder per skritt og 1,35 m totalt.
  - Stopp i 593.
  - Bekkenet driver nedre del: benvekter 0 i gangen.
  - Fot-IK med vannrette føtter (Copy Rotation) og armpendel ±9°.
  - Glidelåsvognene følger brystet med Child Of fra bilde 520.
- **Skrittformer:** `Gange | bilde N`, beregnet hvert 2. bilde (46 former). Hver dekker bena i bildet og nabobildene (±1), med 2,5 cm klaring, i bekkenets hvilerom.
  - Feltet er glatt over høyde (1,2 cm-bånd) og retning (5°). Bånd uten data interpoleres.
  - Omkretsen bevares der det går. Klaringen rundt bena går foran.
  - Andre lag (fôr, sømmer, baklomme, snorer) får samme felt pluss kroppens korreksjon.
  - Formene blandes med trekantvekter på egenskapene på rotobjektet.
- **Scene-egenskaper:** `bevegelse` = `oppjustert-gange`, `bevegelse_bilder` = [400, 611], `bevegelse_steg` (steg-tekstene), `gulv_z`.

### Kildefil og leveranse som finnes nå

- `source/studies/techdown-parkas-liten-r7-oppjustert-gange.blend`, SHA-256 `a9337561d17913b935eaa3dcbda0cddc7bb34762145d76f4ec9cc18b5b3f87c6`. Den er bygget **før** de siste tre rettingene i skriptet (gulv-bøy, vannrette føtter fra bilde 400, fullt løft i siste skritt).
- `motions/oppjustert-gange/` (ignorert av git, lenke til `.deliveries/`) er eksportert fra den kilden:
  - glTF 0 feil og 0 advarsler
  - 232 406 trekanter, 42,7 MiB
  - avvik ved gjenimport 0,065 mm, Three.js 0,042 mm, 54 kontrollbilder
- Besøksfilen er bygget til `scratchpad/site-test/` (midlertidig): `oppjustert-gange-986a3c075bcb.bin` (24,7 MB) og `liten-258a7dcb9b62.bin`. Grunnmodellen er byte for byte lik den publiserte.
- `site/` er satt tilbake til publisert tilstand. Den første bevegelsesfilen, med kneet gjennom stoffet, er fjernet derfra.

### Kontroller på kilden `a9337561…`

- **Synlighet, bilde 521–611** (alle 91 bilder, oppløsning 400): 0 forbudte piksler. Se `scratchpad/vis9` (walk9, samme skript) og `kontroll/synlighet-400-611-foer-regelretting.json`, der gangbildene er 0.
- **Synlighet, bilde 400–520** (hvert 4. bilde, oppløsning 600, rettet regel): 1–6 piksler i bilde 404–424, ved halsen inne i kragen når hodet bøyes. Se `kontroll/synlighet-400-520.json`. Dette er en kjent begrensning, ikke rettet.
- **Gangekontroll** (`kontroll_gange.py`, `kontroll/gange.json`):
  - Standfoten sklir 1,77 mm (venstre) og **7,96 mm (høyre, bilde 593)**.
  - **Laveste punkt er 21 mm under gulvet** i bilde 417 (baklommens ytterpanel).
  - Begge er rettet i skriptet, men ikke i kilden. Se feil 1.

## Kjente feil (må rettes før publisering)

**Feil 1: gulvformen «Gulv | bøy» sender baklommens ytterpanel 235 mm under gulvet** (bilde 418). Den finnes bare i den nyeste skriptversjonen (prøvebygg `scratchpad/try/walk11.blend`, rapport `kontroll/gange-walk11-etter-gulv-boey.json`).

- **Bakgrunn:**
  - I grepet (bilde 404–416) senker bekkenet seg 1,2 cm (`REACH`-nøklene, pelvis z −0,012). Kanten som hviler på gulvet går da 8–10 mm under.
  - Formen `Gulv | bøy` skal løfte den like mye, med vekt per bilde etter hvor dypt plagget ellers går under.
  - Samme bygg retter også glidningen (1,77 og 1,33 mm) og tærne under gulvet (vannrette føtter fra bilde 400).
- **Målt:**
  - Nøkkelen er høyst 10,7 mm i grunnformens rom, og objektet har identitetsmatrise.
  - Ved bilde 418 er panelet −234,9 mm med nøkkelen på og −8,1 mm med nøkkelen dempet.
  - Panelet har `SOLIDIFY` (0,85 mm, offset −1, `use_even_offset` = True, `use_rim` = True) og `ARMATURE`.
- **Hypotese (ikke verifisert):** `use_even_offset` gir en lang pigg der nøkkelen bretter panelet nederst. Per-punkt-klemmingen (`dz = gulv − z`) lager en skarp knekk.
- **Prøv først:**
  1. Mål panelet ved bilde 418 med Solidify av. Er det rundt −8 mm, er hypotesen bekreftet.
  2. Gjør `Gulv | bøy` til et glatt felt i stedet for klemming per punkt. Det kan være en stiv løfting av nederste 10–15 cm med `smoothstep`-avtrapping i høyden. Alternativt kan baklommen få forskyvningen fra nærmeste kroppspunkt, slik skrittformene gjør.
  3. Ikke endre Solidify-innstillingen. Den er produktgeometri.
- **Krav:**
  - `kontroll_gange.py`: laveste punkt > −1 mm, glidning < 2 mm.
  - `figure_visibility.py`: 0 piksler i bilde 521–611.

**Feil 2: halsen inne i kragen synes med 1–6 piksler** i bilde 404–424, sett skrått ovenfra (el 35°, az 30/330). Hodet bøyes mot grepet. Det var der også i r7-tidslinjen. Mulige tiltak:

- tillate halsrot/bryst innenfor kragens åpning (må begrunnes)
- en liten løfting av kragen
- mindre hodebøy

Prosjekteier har ikke tatt stilling.

## Endringer på grenen `fase-b/oppjustert-gange` (ikke på `main`)

- **Eksport og kontroll:**
  - `scripts/export_animation.py`: bevegelsesfiler eksporteres som egen GLB med bilde 1..n. Grunnformen tas i første bilde med de animerte nøklene på null. `animation-export.json` får `motion`, `source_frames`, `floor_z` og `steps`.
  - `scripts/verify_animation.py` og `scripts/verify_animation.mjs` er tilpasset bevegelser (bildeforskyvning, utvalg, innramming første/midt/siste bilde).
  - `scripts/project.py`: `build-animation` leverer en bevegelse til `motions/<navn>`. `__MOTIONS__` er `[]` i forhåndsvisning.
  - `scripts/build_visitor.py`: `--motion motions/<navn>` (kan gjentas) gir egen hashet `.bin` og `window.MOTIONS`. `MOTION_LABELS` er påkrevd, og bare verifiserte leveranser godtas.
  - `scripts/figure_visibility.py`:
    - Ben er bare tillatt under nederkanten (+8 cm).
    - Med gulv brukes kameravinklene 5/10/35° i stedet for −15/10/35°.
    - z-verdiene i rapporten var snudd og er rettet.
- **Viseren:**
  - `web/motions.mjs` (ny) har manifestkontroll, steg-tekst, omriss over hele bevegelsen og gulv.
  - `web/viewer.js` har knappen «Oppjustert og gå», lasting ved behov, `maxPolarAngle` π/2 med gulv og tilbake til plagget.
  - I `web/template.html` er `#motions` lagt til.
  - I `web/zipper-drag.mjs` er dra av mens en bevegelse er aktiv.
- **Tester:** `tests/test_motions.mjs` og `tests/test_motion_delivery.py` er nye. 38 Python- og 50 JS-tester besto sist.
- `.gitignore`: `/motions`.
- **B2-mappen** `docs/reviews/2026-12-05-fase-b-oppjustert-gange/`:
  - `04_bygg_bevegelser.py`
  - `kontroll_gange.py`
  - `kontroll/`
  - `04-oppjustert-gange-rapport.json` og `.log` (fra kilden `a9337561…`)
  - Statuslinjen i README er oppdatert.
- **Codex-pluginen:** `codex/utekos-blender/`.
- Ikke tatt med på grenen, og utenfor git fra før (rør ikke uten grunn): `docs/reviews/2026-12-04-skulder-og-taer/` og r6-studiene i `source/studies/`.

## Neste steg i rekkefølge

1. **Rett feil 1**, og eventuelt feil 2 etter avklaring. Prøv i scratch:

   ```bash
   B=/Applications/Blender.app/Contents/MacOS/Blender; R=docs/reviews/2026-12-05-fase-b-oppjustert-gange; S=source/studies/techdown-parkas-liten
   ```

   ```bash
   $B --background --factory-startup $S-r7-omvrenging.blend --python $R/04_bygg_bevegelser.py -- /tmp/walk.blend /tmp/walk.json delta_max=0.38 gange=1
   ```

   ```bash
   $B --background --factory-startup --disable-autoexec /tmp/walk.blend --python $R/kontroll_gange.py -- /tmp/gange.json
   ```

   ```bash
   $B --background --factory-startup --disable-autoexec /tmp/walk.blend --python scripts/figure_visibility.py -- /tmp/vis frames=$(python3 -c "print(','.join(map(str,list(range(400,521,4))+list(range(521,612)))))")
   ```

   Bygget tar ca. 1 minutt. Synlighetskontrollen for 122 bilder tar ca. 10 minutter.
2. **Bygg kilden på nytt** til `$S-r7-oppjustert-gange.blend` med rapport i `$R/04-oppjustert-gange-rapport.json`. Noter SHA-256.
3. **Kjør leveransen:** `.venv/bin/python scripts/project.py build-animation --source $S-r7-oppjustert-gange.blend`. Den gir `motions/oppjustert-gange/`, og grenser er ≤64 MiB, ≤237 000 trekanter og ≤0,25 mm.
4. **Kontroller:** `.venv/bin/ruff check scripts addon tests` og `npm test`. Lagre synlighets- og gangerapportene i `$R/kontroll/`. Lag kontaktark fra 8 vinkler for bilde 400, 455, 520, 541, 559, 578 og 611 i `$R/bilder/`.
5. **Bygg besøkssiden lokalt:** `.venv/bin/python scripts/build_visitor.py site --standalone --motion motions/oppjustert-gange`. `liten-258a7dcb9b62.bin` skal være uendret.
   - Server: `python3 -m http.server 8772 --directory site`.
   - Lukk guiden, trykk «Oppjustert og gå» og sjekk spill, scrubbing, «Tilbake», skrivebord og mobil (375 × 812), med 0 konsollfeil.
6. **Oppdater dokumentasjonen:** B2-README (seksjonen «Bygget», med tall og bilder) og `docs/development-plan.md`.
7. **Publiser bare etter prosjekteiers ja.** Commit med identiteten `utekos-brand` (`git -c user.name=utekos-brand -c user.email=<eiers registrerte adresse i tidligere commits> ...`; se `git log -3 --format='%an <%ae>'`), push `main`, og sjekk domenet byte for byte mot `site/`.
8. **Deretter B4 (hette av og på):** storyboard først, som port.

## Verktøy i Codex

- **Plugin:** `utekos-blender@plugins-cli`. Kilden ligger i `codex/utekos-blender/` og er registrert i `~/.agents/plugins/marketplace.json`.
  - Den er installert med `codex plugin add utekos-blender@plugins-cli`, og `~/.codex/config.toml` har `enabled = true`.
  - Sikkerhetskopier ble laget før endringen: `~/.agents/plugins/marketplace.<tid>.backup.json` og `~/.codex/config.toml.bak-<tid>-before-utekos-blender`.
- **MCP-serveren `blender-lab`:** samme Blender Lab-server (blender-mcp) som Claude-utvidelsen bruker, startet fra utvidelsens miljø.
  - Håndtrykk og `tools/list` er testet: 26 verktøy.
  - Den krever at Blender kjører med Blender Lab MCP-tillegget og at serveren i tillegget er startet (localhost:9876). Uten det svarer verktøyene med tilkoblingsfeil.
  - Byggekjeden trenger den ikke; den kjører Blender i bakgrunnen.
- **Gammel oppføring:** `~/.codex/config.toml` har fra før en egen, avslått server som heter `blender` (`uvx mcp-for-blender`, et annet prosjekt). Den er ikke endret. Pluginen bruker derfor navnet `blender-lab`.
- **Skillen `$utekos-blender`:** når MCP og når bakgrunnskjeden skal brukes, serverens egne regler og prosjektreglene. Prosjektets egne skills ligger i `.agents/skills/`.
- **Midlertidige filer:** scratch-mappen fra denne økten (`/private/tmp/claude-501/...`) kan forsvinne. Alt som trengs for å fortsette, ligger i repoet.

## Begrensninger og åpne spørsmål til prosjekteier

- Ingen toleranser er godkjent: fotokontroll, halsen i kragen og armlengden 57 mot 62,5 cm.
- Ikke testet: Safari og fysisk telefon.
- Skrittene er korte og forsiktige, slik storyboardet sier. Skrittformene viser at kanten strammes rundt bena ved fullt skritt; omkretsen holdes der det går.
- Lineær skinning: skulderstoffet presses når albuene holdes ut (kjent fra r5).
