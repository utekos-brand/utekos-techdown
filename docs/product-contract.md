# Produktkrav

Kildene er brukerens produktbilder og originale logo, dokumentert i references/manifest.json, samt videreført v6-modell. Dokumenter skilles fra nye brukerkommandoer.

SVG-filen «Design uten navn (23)» inneholder bildeelementer, ikke vektorbaner for logoen. Den opprinnelige vektorlogoen brukt i modellen ligger i «Design uten navn (19) copy.svg». Begge er bevart uendret, sammen med den eksakte oransje logoteksturen og produktbilder fra front, skrått forfra, bakside, arm og hals/glidelås.

- Variant: mørkeblå TechDown, Havdyp / Maritime Blue. Ytterstoffets sRGB-mål er #27293D. Logoens opake grafikk er #b94700.
- Bevar originalt wordmark og symbol, alfaform, merkemontasje, mansjetter, hette og detaljer. V2-modellen ble tidligere godkjent som grunnform; senere rettelser er videreført i v6. V6 er arbeidsgrunnlag, ikke en ny påstått sluttgodkjenning.
- Baklommen følger produktets bredde, med liten senkning i åpningen. Ikke gjeninnfør den tidligere dype V-formen eller separat innsnevret panel uten at søm/binding følger korrekt geometri.
- Skulderkappen skal slutte sammen med ermet. Bevar nedre erme og UV-er ved lokal skulderendring. Åpne mansjettkanter er tilsiktet; åpne skulderkanter er ikke det.
- En fullstendig sirkulær badge ble tidligere etterspurt, men brukeren bekreftet deretter den leverte Blender-formen og ba om fargeendring. Prosjektoppsettet skal derfor bevare den gjeldende native formen. Avklar konkret før eventuell ny badgeformendring.
- Blender X: venstre/høyre. Front -Y, bak +Y, opp +Z. GLB er Y-up. Ikke bruk en skjermvisnings retning som automatisk bevis for produktets bakside.
- Produktkolleksjon: TechDown | product geometry. Studio og vurderingskameraer følger ikke GLB.
- Budsjett: maksimalt 237000 trekanter, null degenererte trekanter. Teknisk budsjettvedtak av Codex 2026-11-05 for prosjekteiers bestilte to brystlommer: 16496 nye trekanter, inkludert to uendrede kopier av halsens glidere, snorer, gripehemper og originalsymboler. Hovedkandidat har 235695, P3a-kandidat 236455; grensen er avrundet til nærmeste tusen over det målte behovet. Dette erstatter tidligere 220000 uten å forenkle beskyttet geometri eller grafikk. Se `reviews/2026-11-05-chest-pockets/construction.json` og utviklingsplanen. Native/GLB-grenser innen 0.00001 i nåværende modellkoordinater. Dette er tekniske toleranser, ikke dokumenterte produksjonsmål.

Fargemål, geometri, materiale og presentasjon må kontrolleres separat. Maskinelle kontroller beviser ikke fotografisk likhet eller fysisk passform.

## Stoffspesifikasjon fra prosjekteier 8. desember 2026

Oppgitt av prosjekteier i chat 2026-12-08 («Har ikke så mye mer enn det ifm specs»). Leverandørens eget spesifikasjonsark er ikke sett.

| Lag | Stoff | Vekt | Behandling |
|---|---|---|---|
| Ytterstoff | 20D 400T ripstop nylon | ca. 40 g/m² | vannavstøtende |
| Fôr | 20D 380T nylon | ca. 39 g/m² | ikke oppgitt |
| Fyll | «down cotton (imitated down fiber)», syntetisk dunimitasjon; nettbutikken kaller isolasjonen CloudWeave™ | 600 g totalt i Middels; øvrige størrelser gradert, tall ikke oppgitt | – |

- Konstruksjon, prosjekteier 2026-12-08: «To lag stoff innvendig i fôret – samme konstruksjon som mange dunjakker bruker». Lest som at fyllet ligger i kamre mellom to stofflag (ytterstoff og fôr). Om kamrene er gjennomsydd eller har innvendige vegger er ikke oppgitt.
- Prosjekteier 2026-12-08: «Middels har 600g som fyllvekt. Alle størrelser, både i mål og innhold, har en logisk og gradvis justering.» Ikke regn ut fyllvekt for andre størrelser før tallene er oppgitt.
- Ikke oppgitt: fiberinnhold utover nylon, om den vannavstøtende behandlingen er PFC-fri, vannsøyle, vindtetthet, fyllvekt for Liten, Stor og Større, fyll per sone, fyllets tykkelse, isolasjonsverdi for plagget.
- Ikke bruk «ca.»-vektene som eksakte tall i kundetekst. Ikke utled varmeevne eller temperaturområde fra stoffdataene.

## Bindende farge- og logoport fra 6. november 2026

Prosjekteiers avvisning av fargetap og slurvete armlogo går foran videre animasjon. Originalgrafikk, alfaform, oppløsning, UV-er, plassering og merkematerialer er beskyttet. `references/identity-lock.json` låser native armlogo/badge til den uendrede historiske modellen; dette er vern av eksisterende identitet, ikke en ny visuell godkjenning. Bygg skal feile ved avvik. Ikke oppdater låsen for å omgå en feil. Ny identitetsendring krever konkret bestilling og dokumentert ny sammenligning.

Eksportkontrollen sammenligner hele den dekodede originalgrafikken i 1800 × 2000 piksel for piksel, inklusive alfa. En korrekt oransjefarge i en feil eller forenklet figur er ikke tilstrekkelig. Originalens filhash kontrolleres også.

Farge-/logovurdering skal inneholde helbilde og et eget skarpt logonærbilde i samme dokumenterte lysprofil, fra native og faktisk GLB. Standard kontrollprofil ligger i `scripts/fidelity_render.py`; den endrer bare presentasjon under rendering. Originalalbedo og modellfilenes studio beholdes. Standardfronten er 3200 × 4000, logonærbildet 1200 × 1400 uten denoising; minst 256 projiserte piksler i begge retninger kreves for identitetsnærbildet. Størrelsen beviser ikke korrekt synlighet; bildet skal fortsatt undersøkes visuelt. Ingen logo forstørres på plagget for å oppfylle dette.

Tidligere 640 × 800-filmer er bevegelsesprøver. De gir ikke grunnlag for visuell godkjenning av farge eller logo. Endelig film må vurderes etter eksport og komprimering i faktisk leveringsstørrelse. Nøytrale kontrollbilder er ikke fysisk fargekalibrering, og godkjenner ikke automatisk annen belysning eller nettvisning.

## Bestilt plassering og animert prøve fra 7. november 2026

Prosjekteier bestilte hele armlogo-/badge-enheten flyttet bakover til midten av overarmens utside. Tre objekters plassering/orientering er endret rigid i hovedmodell, P3a og P3b. Originale kildemesh, evaluerte lokale mesh, UV-er, størrelse, teksturdata og materialer er bevart. Den konkrete bestillingen autoriserer ny plasseringsbaseline i `identity-lock.json`; både gammel lås og før-/etter-sammenligninger er bevart i `reviews/2026-11-07-arm-position/`. Dette er ikke adgang til fri oppdatering av låsen ved senere avvik.

P3c bruker en separat kilde og leveranse, `source/studies/techdown-parkas-p3c.blend` og `animation/`. Standard `build/` forblir statisk. Den eksplisitte animerte profilen tillater morfemål, vektanimasjon og rigide transformasjoner, inklusive sparsomme float32-data uten kvantisering; skins støttes ikke. Den skal bestå samme originalgrafikk-/fargeport og 237000-grense, med null degenererte og null GLB-feil/advarsler.

Lokale prøvegrenser er dokumentert i `product.json.animation_review`: 64 MiB filstørrelse og maksimalt 0.00025 modellkoordinater i verifisert avstand til native vertices; adaptiv poseinterpolasjon sikter mot 0.00005. Dette er en egen animert prøveprofil for den eksisterende mekanismen, ikke svekkelse av den statiske grensen 0.00001 eller målte produksjonstoleranser. Kontroller native gjenåpning, mellomstillinger, faktiske Three.js-morf-/transformspor, gjentatt/reversert styring og synlige resultater. Matematiske utsnittstester erstatter ikke mobil-/nettleserbedømming.

Animert HTML laster GLB fra samme lokale mappe for å unngå store base64-kopier i nettleserminnet. Ingen CDN eller opplasting trengs; bruk den lokale serveren. Den statiske HTML-leveransen beholder innebygget modell. Påkledning på menneske og den nye videoens egen oppfestede tilstand er ikke fremstilt som ferdige animasjoner.

## Tapsfri nettressursprofil fra 8. november

Gzip-sidefiler skal dekodes til råfilens eksakte SHA-256. Deling av CPU-morfeattributter med rendererens teksturbuffer skal bevare alle float32-verdier, inkludert normaler og signert null. Ingen kvantisering, teksturendring eller ny geometrisk toleranse er tillatt i denne profilen. Den verifiserte adapteren er bundet til Three.js-modulens hash og skal gjennomgås ved oppdatering. Kontroller også CPU-bounds, faktiske piksler, kontekstgjenoppretting og originalgrafikk. Buffer-målinger og emulering er ikke fysisk mobil-/GPU-akseptanse.
