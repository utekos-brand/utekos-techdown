# Overlevering: mannekeng, oppjustert modus og nettviser

> Fulgt opp 3. desember: punkt 1, 2, 4 og 5 er rettet i revisjon 2. Se [overleveringen 3. desember](2026-12-03-revisjon-2.md).

2. desember 2026, Claude til neste agent på samme konto. Svar prosjekteier på norsk bokmål. Les først `AGENTS.md`, `docs/development-plan.md`, [mekanismen](../p3/omvrenging-mekanisme.md) og [review for figur og oppjustert](../reviews/2026-12-02-figur-oppjustert/README.md).

## Verktøy å bruke

- **Blender MCP** (`mcp__Blender__*`) til inspeksjon og endringer, som `AGENTS.md` krever. Den inneholder også Blender-dokumentasjonen (API og manual).
- **Prosjektets skills i `.agents/skills/`:** last dem før arbeidet.
  - `utekos-product-geometry` for hetteknappene, mansjetten og glippene.
  - `utekos-blender-delivery` for leveransebygget.
  - `utekos-material-color` hvis farger berøres.
- **Den innebygde nettleseren** (`mcp__Claude_Browser__*`) til å gjenskape og kontrollere i http://127.0.0.1:8769/preview.html, både på desktop og i mobilvisning (375 × 812).
- **`utekos_production_registry`** (`asset_search`/`asset_detail`) for referansefoto før geometri fjernes eller endres. Det gjelder blant annet hetteknappene og mansjetten rundt håndleddet.
- **Context7** for gjeldende three.js-API: SkinnedMesh, GLTFLoader og AnimationMixer.
- **Nyttige plugin-skills:**
  - `utekos-digital-experience:3d-asset-engineering`, `product-visualization`, `visual-quality-assurance` og `motion-engineering`.
  - `ui-consistency:adjusting`/`verifying` ved endringer i UI, for eksempel «Rygglengde · Liten» og guiden.
- **Ikke nødvendig:** Vercel, Shopify, Supabase og markedsføringsverktøy. Arbeidet er lokalt, og publisering krever prosjekteiers godkjenning.

## Status nå

**Til vurdering.** Prosjekteier har sett leveransen og gitt tilbakemelding (se under). Ingenting er godkjent visuelt.

- **Lokal viser:** http://127.0.0.1:8769/preview.html. Den serveres fra `animation/`, som er en symlenke til `.deliveries/delivery-aa7a09a1b03a4cb2a68c8bdfc8c62db4`.
  - Serveren kjører i prosjekteiers terminalfane «TechDown viser» (`uv run --locked python scripts/project.py serve --animated`).
  - Nettleseren holder ofte på gammel `techdown.glb`. Last på nytt med `fetch('techdown.glb',{cache:'reload'})`, eller bruk en ny spørrestreng.
- **Ikke rørt:** `product.json`, `site/` (live viser), utekos-v2 og eldre versjonsmapper. Ingenting er publisert eller committet.
- **Kontroller ved overlevering:**
  - `ruff check scripts addon tests` består, og `npm test` gir 41 av 41.
  - `npm run build` er verifisert.
  - `build-animation` består: glTF 0 feil og 0 advarsler, 61,4 MB, Blender-gjenimport 0,049 mm og Three.js 0,045 mm i bilde 1–520, logolås intakt.

## Kjeden av studiefiler

Hver fil bygges av et skript fra den forrige. Kildefilene endres aldri, og skriptene nekter å overskrive DEST.

| Fil | Bygges av | Innhold |
| --- | --- | --- |
| `source/studies/techdown-parkas-liten-rygglengde.blend` | (eldre) | Kalibrert rygglengde 152 / 103 / 80 cm |
| `source/studies/techdown-parkas-liten-omvrenging.blend` | `docs/reviews/2026-12-02-omvrenging/bygg_omvrenging.py` | Riktig omvrenging, bilde 1–345 |
| `.tools/figur/mannekeng-raa.blend` | `docs/reviews/2026-12-02-figur-oppjustert/figur_lag.py` | MPFB-figur i tom scene. Krever `BLENDER_USER_RESOURCES=.tools/blender-user`. |
| `source/studies/techdown-parkas-liten-figur.blend` | `figur_tilpass.py` | Mannekengen tilpasset plaggets innside |
| `source/studies/techdown-parkas-liten-oppjustert.blend` | `bygg_oppjustert.py` | Skjelett, hud, kurver gjort om til masker, oppjustert i bilde 400–520. Brukes til `build-animation --source`. |

Kommandoer står i skriptenes docstring. Blender er `/Applications/Blender.app/Contents/MacOS/Blender` (5.2.3 LTS), kjørt med `--background --factory-startup`.

## Hva som er bygget

Detaljene står i review-README. Kort fortalt:

- **Studien:**
  - Mannekengen er MPFB 2.0.18, `game_engine`, med 53 bein og høyst fire påvirkninger per punkt.
  - Hovedpanelene (kropp, ermer, mansjetter og hette) har vekter etter sone. Over z 1,30–1,42 overtar mannekengens egne vekter, og vektene er glattet i rommet over raglansømmen.
  - Mindre deler arver vektene fra nærmeste punkt på panelet sitt. Delen bruker punktet på den siden den sitter på.
  - 45 kurver er gjort om til masker med poseformer. Det er nødvendig fordi kurver ikke kan ha vektgrupper.
  - Harde beslag og glidelåshemper følger stivt med nøkkelbilder. Logo og merke er låst og følger også stivt.
  - Glidelåsbanene følger et gitter (lattice).
- **Eksport** (`scripts/export_animation.py`):
  - Scene-egenskapen `oppjustert_figur` gir bilde 1–520, tar med mannekengen og bager skjelettet til en kopi uten IK.
  - Armaturen er alltid sist i stakken. Formene samples i hvilestilling.
  - Kildenavnet ligger både på objektet og på maskedataene, fordi Blender-importøren flytter animerte hudmasker.
- **Etterbehandling:**
  - `compress_morphs.py` og `sanitize_glb.py` tillater ett skjelett.
  - `compress_length_animation.mjs` pakker også sparse formvektorer og animasjonsspor tapsfritt med meshopt.
- **Kontroller:** `verify_animation.py` og `.mjs` har fått oppjustert-bilder. Mannekengen teller ikke i trekantbudsjettet.
- **Viser:**
  - `web/timeline.mjs` har `TRANSFORM_END`, `RAISED_*` og oppjustert-etiketter, og klemmer sluttmålet for avspilling til klippets varighet.
  - `back-length.mjs` er begrenset til bilde 1–345.
  - Kontrollen «Oppjustert modus» ligger i `template.html` og `viewer.js`.
  - Guiderutene «Oppjustert» og «Oppjustert → langform» bruker ekte animasjon (`mode-guide.mjs`, `grip-pose.mjs`). Ruter vises bare hvis modellen har bildene.

## Prosjekteiers tilbakemelding 2. desember (uløst)

Gjengitt fra prosjekteier. Kommentarene i kursiv er mine hypoteser og er ikke verifisert.

1. «Armene ser ut til å stikke ut diagonalt i en åpning som ikke eksisterer fremfor å naturlig komme ut med mansjetten rundt håndleddene.»
   - *Mulig årsak: håndleddsmålet i `figur_tilpass.py` (mansjettens ende − 0,085 · ermeaksen) og IK-hvilestillingen. Hånden kommer ut skrått og ikke gjennom mansjettåpningen. Mansjetten har tommelhull. Sammenlign med foto av mansjett på hånd.*
2. «Betydelige mangler utseendemessig når man åpner f.eks fra jakke til langform: hvit åpning med 3 flekkete horisontale rester av plagget på hver side.»
   - *Mulig årsak: med åpen front synes den hvite mannekengen. Rester av innerlag eller fôr mangler eller er bare delvis modellert i omvrengingsformene (bilde 273–345 og retur). Undersøk med nærbilder i viseren på de aktuelle bildene.*
3. «Forstår ikke hva Rygglengde · Liten skal illustrere.»
   - *UI-tekst og plassering må forklares eller fjernes. Avklar med prosjekteier.*
4. «Når du strammer livet så sprekker sidene og åpner et hvitt flekkete felt.»
   - *`web/waist.mjs` («Stram livet i langform») flytter bare punkter i utvalgte deler, i hvilestilling. Andre deler følger ikke, så det oppstår glipper. Mannekengen synes gjennom. Strammingen bør bygges som ekte animasjon eller formnøkkel med hender, som oppjustert.*
5. «Hetten bak har fortsatt to halsirkulære gjenstander på hver side av borrelåsen. Disse finnes ikke.»
   - *Sannsynligvis `Hood cord lock ±1` (eventuelt med `Hood adjustment cord ±1`). Bekreft med skjermbilde og referansefoto før fjerning. Ta snapshot av beskyttet geometri før og etter.*
6. «Slik bytter du modus viser omtrent ingenting. Figuren står stille og kun midten åpnes, deretter ingen videre funksjon.»
   - *Mannekengen har ingen bevegelse i bilde 1–345: omstillingen ble laget før figuren. Guiden kan også stoppe etter steg 1. Det må testes med mus og berøring. Standarden er at hender og kropp utfører alle bevegelser, så omstillingen trenger hender som i oppjustert.*
7. «Hvis UI jeg har åpen nå skal vise parkasform så er den litt kort: skal være forbi knærne. Vi har oppdaterte og mer komplette mål som kan være nyttig, men er andre elementære feil og ufullstendigheter som må fikses først.»
   - *Parkas er kalibrert til 103 cm rygglengde, men figuren er 1,83 m og skalert til kragen og nederkanten. Forholdet mellom figur og plagg (Liten) er antatt. Be om de oppdaterte målene når de elementære feilene er rettet.*

Prosjekteier prioriterer de elementære feilene og ufullstendighetene (punkt 1, 2, 4, 5 og 6) før nye mål.

## Fysiske mål for Liten (fra Fit Studio-økten)

Overlevert 2. desember fra økten «Utekos Fit Studio technical discovery» (`local_ca00e593-…`). Grunnlaget er prosjekteiers målinger av studioplagget i Liten, sammenlignet med `techdown-parkas-liten-rygglengde.blend` i bilde 1. Geometrien i bilde 1 er den samme som i oppjustert-studien.

- **Kilde:** `/Users/kristofferohnstadhjelmeland/blender/utekos-fit-studio-discovery/HANDOFF-3D-LITEN.md`. Detaljene står i `GEOMETRY_MEASUREMENTS.json` (`comparisons_2026_12_02_rev2`–`rev4`, ID-er GM4-, GM5- og GM6-) og i `maaling/liten-detaljmaal-2026-12-02.json` (prosjekteiers egne formuleringer).
- **Status:** målene er mål å styre etter, ikke instrukser. **Ingen toleranser er godkjent.** Fit Studio-økten endrer aldri .blend-filer.
- **Etter endringer:** si fra til prosjekteier, så kjører Fit Studio-økten `scripts/measure_construction.py` på nytt (der ligger også `measure_garment.py` og `measure_stations.py`).

Største avvik, fysisk mot modell, i cm (flat bredde betyr plagget liggende flatt):

| Del | Fysisk | Modell | ID |
| --- | --- | --- | --- |
| Glidelås og oransje hempe på overarmslomma | **finnes ikke** | synlig, også i site-GLB | GM5-01 |
| Frontglidelåsene (omvendt V), avstand midt på brystet | 43 | 24–29 (for bratte) | GM6-01/02 |
| Nederste glidelåstann → nederkant foran | 89,5 | 77,0 | GM4-07 |
| Kamre under snoren → nederkant | 15,5 / 16 / 16 / 15,5 / **8 ved kanten** | 10,8 / 10,3 / 16,2 / 16,2 / 15,1 | GM4-03 |
| Høyde på snorkanalen | 2,5 | 0,4 | GM4-04 |
| Flat bredde ved snorkanalen / 5 cm over kanten | 58 / 61 | 48,4 / 51,6 | GM4-05/06 |
| Flat bryst, armhule til armhule | 54 | 50,7 | GM3-01 |
| Ermekamre, bredde midt (fra mansjetten og opp) | 11 / 14 / 14,5 / 14,5 | 15,2 / 18,7 / 21,2 / 22,7 | GM5-03/04 |
| Ermekamre, lengde (Q5, Q4, Q3) | 11 / 15 / 15 | 12,4 / 10,1 / 10,9 | GM5-05 |
| Armlengde, armhule → ytre mansjettkant | 57 | 52,2 | GM4-13 |
| Halssøm → skuldersøm | 13 | 7,8 (ermet går for nær halsen) | GM4-20 |
| Mansjetthøyde / åpning (flat bredde) | 10 (11 lett strukket) / 10 | 6,6 / 12,0 | GM4-15, GM2-08 |
| Tommelhull | rundt hull, 3 cm, **uten kryss** | kryssformet | GM4-16 |
| Håndmuffe, øvre / nedre kant | 23,5 / 29 | 29,0 / 26,6 (formen er snudd) | GM4-17/18 |
| Baklomme, høyde / bredde | 27 / 57 | 21,1 / 41,4 | GM2-06, GM3-03 |
| Hette: halstopp → midten av rund krone (innvendig) / høyde midt bak | 29 / 32 | 25,1–28,6 / 27,9. Modellen har midtstripe, ikke rund krone. | GM6-03, GM2-03 |

**Allerede riktig:**
- Kammerantall: 6 over og 5 under snoren, 6 per erme.
- Glidelåsen på brystlomma (13) og de oransje snorene på begge brystlommene.
- Avstanden mellom glidelåstoppene (14,5).
- Rygglengde 152.

**Moduser:**
- Jakkemodus bretter ved snorkanalen. Ryggen er 152 − 80 = 72, omtrent nederdelens 71 cm pluss kanalen.
- Endringer i nederdelens sømmer eller i kanalen flytter bretten. Omstillingene til jakke og parkas må da kontrolleres på nytt. Det gjelder også omvrengingen og oppjustert, fordi formnøklene er bygget på dagens nederdel.
- Fit Studio-økten regnet oppjustert som utsatt, fordi definisjonen ikke var avklart. **Prosjekteier har avklart dette 2. desember:** logikken og gjennomføringen i oppjustert er omtrent riktig (grep i sidene, løft av nederdelen, stramming av sidesnoren, posen over snoren). Utseendet er ikke godkjent. To ting skal **ikke** tolkes som riktige eller godtas:
  - Hendene stikker skrått ut av armen i stedet for å komme ut gjennom mansjetten rundt håndleddet.
  - Plagget ser ut til å rakne i sidene. Det gjelder de hvite, flekkete feltene ved løft og stramming.
- Fit Studio-økten har bekreftet definisjonen og registrert den som evidens E-PHYS-010: et variabelt løft som sidesnoren holder, uten fast lengde. Fit-motoren får ingen rygglengde for oppjustert, og verdiene fra størrelsesskjemaets A8 brukes ikke. Løftet fra 152 til 127 cm i studien er registrert som byggets gjennomføring, ikke som et plaggmål.

**Fit-motoren:** den bruker bare tall fra størrelsesskjemaet, ikke 3D-modellen. 3D-arbeidet skal ikke endre de tallene.

**Kobling til dette arbeidet:**
- Overarmslomma (`Upper-arm pocket zipper`, `Upper-arm orange pull`) er i oppjustert-studien gjort om til masker med hud. Når den fjernes, må den også ut av kjeden av studiefiler og ut av eksporten.
- Sammen med punkt 1 (mansjett og hånd) og punkt 5 (hetteknappene) i tilbakemeldingen gjelder disse målene først og fremst grunnmodellen `source/techdown.blend`, ikke bare studiene. Avklar med prosjekteier hvilket nivå endringene skal gjøres på.

## Andre kjente begrensninger

- **Skulderstoffet presses sammen og blir flekkete** når albuene holdes ut. Årsaken er lineær skinning, den samme som i three.js. Volumbevarende skinning ville ikke samsvart med viseren.
- **Ingen kollisjon eller stoffsimulering.** Strammingen er visuell og ikke kalibrert mot målt omkrets.
- **De konverterte kurvene følger nøkkelbilder.** De følger ikke rotegenskapene direkte hvis noen endrer dem for hånd.
- **Ikke testet:** fysisk telefon, og WebKit på oppjustert.

## Fallgruver jeg traff (spar tid)

- **Nye animasjonskurver evalueres ikke.** Kurver i en eksisterende handling evalueres ikke av `frame_set` i samme Blender-økt. Kjør `obj.update_tag(refresh={'OBJECT','DATA','TIME'})` og kontroller verdien.
- **Gitterpunkter har 1 enhets avstand lokalt.** Bruk `co`-området til å skalere objektet.
- **`Action.fcurve_ensure_for_datablock` finnes ikke** i 5.2.
- **Kurver kan ikke ha vektgrupper.** Eksporten krever at armaturen ligger sist i stakken.
- **Speilede deler kan dele maskedata.** Gjør dem til enkeltbruker før du setter vekter.
- **glTF-validatoren stopper også på advarsler.** Hudmasker må være rotnoder.
- **Byggeskriptet har kontroller som stopper bygget:** identitetslås, vekter (høyst 4 påvirkninger, sum 1) og avvik i hvilestilling. Ikke svekk dem.
- **Arbeidsfiler og prøverender ligger i sesjonens scratchpad.** De kan være slettet. Alt som må beholdes, ligger i `docs/reviews/2026-12-02-figur-oppjustert/`.

## Forslag til neste steg

1. Reproduser hvert punkt i tilbakemeldingen i viseren. Ta skjermbilder på desktop og mobil, og noter bilde og element.
2. Rett i denne rekkefølgen:
   - Punkt 5 og overarmslomma (GM5-01): fjern deler som ikke finnes, etter bekreftelse.
   - Punkt 1 og mansjetten (GM4-15/16): mansjett og hånd.
   - Punkt 2 og 4: de hvite glippene.
   - Punkt 6: hender og kropp i omstillingen.
   - Konstruksjonsmålene fra Fit Studio, særlig nederdelen og snorkanalen. De flytter jakkebretten, så omstillingene må kontrolleres på nytt etterpå.
   - Avklar punkt 3 og 7 med prosjekteier.
3. Bygg ny studie i kjeden, kjør `build-animation --source …` og test i nettleser. Oppdater review og `docs/development-plan.md`.
