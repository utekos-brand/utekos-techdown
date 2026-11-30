# Farge- og logotrohet

6. november 2026, Codex. Prosjekteier avviser fargetap og slurvete armlogo. Denne prioriteten går foran videre animasjon. Resultatet er **Til vurdering**: bevaring og kontroll er gjennomført; samlet visuell fargelikhet er ikke erklært godkjent.

## Hva kontrollen viser

Den originale armlogoens geometri, UV-er, transformasjon, materialer og tekstur er identiske i kontrollerte snapshots fra 2. november, brystlommeøkten og begge P3b-øktene. `historical-artwork-audit.json` bevarer sammenligningen. Dette avviser ikke det synlige problemet: de tidligere helfilmene i 640 × 800 gir bokstavene bare noen få piksler, og denoising kan viske ut detaljene.

Originalgrafikken er `references/utekos-logo-orange.png`, 1800 × 2000. Hele den dekodede RGBA-filen i både dagens hoved-GLB og siste P3b-slutt-GLB matcher originalen eksakt, inklusive alfa. Original filhash er `1c01eba4582f5273a3f1e8ece0a7f70dee0654148c9f370f7c90b898fb60d67d`; dekodet RGBA-hash er `2010dc732960e8b2b48194cf6b68c8e2c5534af1502038d8f2beb070829d1f4b`.

Havdyp-kildealbedo er fortsatt sRGB `#27293D`, og opak logografikk `#b94700`. Materialenes teksturdata er bevart. Lys, refleksjoner og tone mapping gir andre skjermpiksler. Kontrollene med opprinnelig lys, nøytralisert lys/AgX, nøytralisert lys/Standard og et retningsbestemt nøytralt studio er bevart som `before-*`, `neutral-*` og `directional-*`. Disse er diagnostikk, ikke nye produktfarger eller dokumentert optisk kalibrering.

Ingen av de tre native kildefilene er endret i denne økten. Hovedkilde, P3a og P3b er SHA-256-kontrollert mot oppstart. Alle 95 produktobjekter i levende P3b matcher før-snapshotet. Logoen er ikke tegnet om, forenklet, flyttet, gjort selvlysende eller forstørret for å passere kontrollen.

## Rettet kontroll- og leveringsløype

- `scripts/verify_colors.py` sammenligner nå originaloppløsning og hver RGBA-piksel, samt originalfilens hash. Riktig oransje alene kan ikke godkjenne feil figur eller skadet wordmark.
- `references/identity-lock.json` beskytter eksisterende native armlogo, badge og kant, inklusive geometri, UV-er, transformasjon og material-/bildedata. `inspect`, `build` og `render` feiler ved avvik. Låsen bygger på den historiske uendrede identiteten; den er ikke ny visuell godkjenning. Ikke oppdater den for å omgå feil.
- `scripts/fidelity_render.py` er den felles kontrollprofilen: tre hvite areallys, svak nøytral verden, Standard/0 EV, 96 adaptive samples med minimum 16 og terskel 0.025, uten denoising. Den endrer bare renderprosessens midlertidige presentasjon. Modellfilenes studio, geometri og materialer bevares.
- Standard kontrollfront er 3200 × 4000; originalgrafikken projiseres til omtrent 58 × 65 piksler. Derfor er et selvstendig 1200 × 1400-nærbilde obligatorisk. Der fyller selve grafikken omtrent 577 × 644 piksler. Nærbildet feiler under 256 piksler i en av retningene eller utenfor bilderammen. Målingen beviser ikke synlighet gjennom annen geometri; bildene må også ses.
- Tidligere 640 × 800-filmer klassifiseres som bevegelsesprøver. De skal ikke brukes til å godkjenne identitet eller produktfarge. Endelig film må kontrolleres etter komprimering i faktisk leveringsstørrelse.

## Faktiske kontrollbilder

Begge bildeparene er renderet fra reelle data under samme profil og kamera, uten bildeetterbehandling:

| Utsnitt | Native | Faktisk eksportert GLB |
| --- | --- | --- |
| Hele langformen | [3200 × 4000](native-front.png) | [3200 × 4000](glb-front.png) |
| Original armlogo | [1200 × 1400](native-badge.png) | [1200 × 1400](glb-badge.png) |

Også [bakside](native-back.png), [skulder/glidelåser](native-shoulder.png) og [baklomme](native-pocket.png) er renderet og visuelt undersøkt. Armfotoet `references/techdown-closeup-logo-arm (1).jpg` og originalgrafikken er undersøkt. Native og GLB viser tilsvarende fargegjengivelse og skarpt originalt wordmark i nærbildet. Lysere stoffreflekser er fortsatt synlige; dette resultatet etablerer ikke fotografisk identitet eller endelig godkjent fargeutseende.

## Verifikasjon og grenser

Ruff, 22 Python-tester, 20 JavaScript-tester og hovedbygg består. Tre nye regresjonstester avviser endret alfaform, slettet wordmark-piksel og lavoppløst erstatning selv med korrekt oransje. Native gjenåpning, originalidentitet i hovedkilde/P3a/P3b og GLB-tilbakeimport består. Hovedleveransen har 235695 trekanter, null degenererte, null GLB-feil/advarsler og null målt avvik i grenser etter tilbakeimport. [Verifikasjon og kildehasher](verification.json).

Nettleserverten svarer «The browser access host is unavailable». Nettleserens faktiske fargegjengivelse, mobilvisning og betjening er derfor `NOT_CHECKED`. Nettvisningen bruker fortsatt sin egen ACES-/eksponeringsløype; denne økten endrer ikke uverifisert nettvisningskode. Den lokale forhåndsvisningen serveres på `http://127.0.0.1:8766/preview.html`.

Neste handling er prosjekteiers visuelle vurdering av det skarpe armlogonærbildet og helbildet mot det virkelige Havdyp-produktet. Eventuelle gjenværende fargeavvik avgrenses til lys/materialrespons før videre animasjon. P3c og nye miljøer er ikke startet.
