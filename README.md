# Utekos TechDown™

Et eget lokalt prosjekt for den redigerbare Blender-modellen, produktreferansene, GLB-eksport og nettleservisning. Gjeldende v6 er kopiert inn som arbeidsgrunnlag. Tidligere versjoner ligger fortsatt i mappene ved siden av prosjektet.

## Start her

1. Åpne `TechDown.code-workspace` i VS Code.
2. Åpne `source/techdown.blend` i Blender. I 3D-visningen: trykk **N**, velg **Utekos**, og klikk **Sentrer hele modellen**. Knappene for skulder og baklomme viser detaljene direkte.
3. Kjør VS Code-oppgaven **TechDown: lokal forhåndsvisning**, og åpne `http://127.0.0.1:8766/preview.html`. Filen inneholder modellen og visningskoden; ingen CDN eller internettilgang trengs. Knappen **Sentrer modellen** gir hele produktet tilbake.
4. Etter tilsiktede endringer: lagre Blender-filen. I VS Code velger du **Terminal → Run Build Task** (`Cmd+Shift+B`). Oppgaven bygger `.blend`, `.glb` og forhåndsvisningen fra den lagrede kilden.

Å flytte visningen påvirker ikke selve produktets plassering. I nettleseren roterer du med vanlig dra, flytter visningen med høyreklikk og dra og zoomer med rulling. I Blender flytter **Shift + midtre museknapp** visningen. På Mac-styreflate brukes Blenders bevegelser; se [navigasjonsmanualen](https://docs.blender.org/manual/en/latest/editors/3dview/navigate/navigation.html) for oppsettet ditt.

## Miljø og kommandoer

Blender 5.2.3 LTS er kontrollert lokalt. Python 3.13 brukes til vertsverktøy; Blender kjører modellskriptene med sin egen Python. `uv.lock` og `package-lock.json` låser avhengighetene. Blender MCP er allerede tilkoblet, og Utekos-panelet er installert og aktivert på denne Mac-en.

```sh
uv sync --locked
npm ci
.venv/bin/python scripts/project.py doctor
.venv/bin/python scripts/project.py inspect
.venv/bin/python scripts/project.py build
.venv/bin/python scripts/project.py render
.venv/bin/python scripts/project.py serve
```

Visningsserveren lytter bare på `127.0.0.1:8766`. Åpne `http://127.0.0.1:8766/preview.html`. Avslutt med Ctrl+C. Denne åpnemåten er kontrollert i Safari. Direkte åpning av HTML fra disk gav en tom side i siste Safari-kontroll og anbefales derfor ikke som standard. På andre maskiner kan `BLENDER_BIN` peke på Blender-programfilen.

VS Code har også oppgaver for miljøkontroll, modellkontroll, kontrollbilder, forhåndsvisning, tester og lint. Python, Pylance og Ruff er installert lokalt. Ingen debuggerport eller bakgrunnsautomasjon er nødvendig for normal bruk.

## Filer og leveranser

| Fil/mappe | Rolle |
| --- | --- |
| `source/techdown.blend` | Redigerbar arbeidskilde, opprinnelig identisk med v6 |
| `references/` | Kopier av vedlagte produktreferanser og SHA-256-register |
| `product.json` | Produktverdier, fargemål og kontrollgrenser |
| `addon/utekos_techdown.py` | Enkelt navigasjonspanel i Blender |
| `scripts/` | Eksport, tilbakeimport, kontroller, rendering og bygging |
| `web/` | Kode og mal for lokal nettleservisning |
| `build/techdown.blend` | Redigerbar leveransekopi som er åpnet og kontrollert på nytt |
| `build/techdown.glb` | Produktgeometri med innebygde teksturer |
| `build/preview.html` | Selvstendig interaktiv produktvisning |
| `build/*validation.json` | Maskinelle kontrollresultater |
| `.agents/skills/` | Fire nye prosjektspesifikke skills |
| `docs/` | Produktkrav, arbeidsflyt, læring og verifikasjon |

`build/` peker på siste komplette leveranse i `.deliveries/`. Et nytt bygg klargjør alle filene og sjekksummene før denne lenken byttes. Tidligere generasjoner beholdes der, inkludert den første eksporten med kontrollbilder. Kjør render-oppgaven etter et nytt bygg for å lage nye kontrollbilder i gjeldende leveranse.

Genererte leveranser og lokale miljøer er utelatt fra Git. Kilden, kode, referanser og låsefiler versjoneres i prosjektets eget lokale Git-repo. Det er ikke opprettet noen ekstern Git-remote. `npm test` kjører både Python- og OrbitControls-testene; `npm run build` bruker prosjektets låste Python-miljø automatisk.

## Kontroller og begrensninger

Byggingen kontrollerer teksturdata, geometribudsjett, degenererte trekanter, uendrede kildeobjekter, gjenåpnet Blender-leveranse, GLB-standard, innkodede farger og geometri etter tilbakeimport. En mislykket kandidat erstatter ikke forrige komplette leveranse. Kontrollbildene og nettleservisningen brukes i tillegg til å vurdere synlig kvalitet.

Maritime Blue er `#27293D`; logoens oransje er `#b94700`. Lys, stoffreflekser og tone mapping påvirker skjermpikslene. Å endre fargeverdiene i `product.json` alene endrer ikke materialene i Blender.

Modellen er basert på bilder og eksisterende modellarbeid. Fysiske mål og produksjonsmønster er ikke verifisert. Brukerens visuelle produktgodkjenning og eventuell publisering i nettbutikken er egne steg.

Se [arbeidsflyt](docs/workflow.md), [produktkrav](docs/product-contract.md), [læring og kilder](docs/learning.md) og [verifikasjon](docs/verification.md).
