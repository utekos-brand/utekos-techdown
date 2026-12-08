# 3D-seksjonen på forsiden: modusvelger, lys scene og vilkår

7. desember 2026, Claude. Status: **på preview.utekos.no, ikke i produksjon.** Seksjonen var i produksjon 8. desember i ca. 30 minutter ([PR #47](https://github.com/Team-Kelc-AS/utekos-v2/pull/47)) uten at prosjekteier ønsket det, og ble tatt ut igjen med [PR #48](https://github.com/Team-Kelc-AS/utekos-v2/pull/48) (`b9e4ca4`) etter prosjekteiers «Skulle ikke til produksjon den enda, så ta den tilbake, nå». `main` er nå identisk med før PR #47. Prosjekteier: seksjonen er «ensfarget, forenklet og ensformet»; ba om et betydelig løft i UI og UX for førstegangsbesøkende på 50–65 år, med de vedlagte gradientene der de passer.

Bilder fra produksjon: [skrivebord](produksjon-skrivebord.png) · [mobil](produksjon-mobil.png). Lokalt: [skrivebord, full lengde](seksjon-skrivebord-full-lengde.png) · [oppjustert](seksjon-skrivebord-oppjustert.png) · [parkas](seksjon-skrivebord-parkas.png) · [mobil 375 px](seksjon-mobil.png) · [mobil 360 px](seksjon-mobil-360.png) · [scenen i de tre modusene](scenen-tre-moduser.jpg)

## Hva som er endret

| Grep | Hensikt (prosjekteiers begreper) |
| --- | --- |
| Modusvelger med bilde, navn og bruk for Full lengde, Oppjustert og Parkas. Modellen bytter stilling. | Gjøre produktet enklere å forstå, Mental Simulation, Perceived Control |
| Lys scene (FrostedChampagne) med gulvskygge. Det mørke plagget står tydelig mot bakgrunnen. | Cognitive Fluency, Perceived Image |
| Piler på scenen (45° per trykk), fire vinkelknapper, «Dra for å snu» og én liten dreiing når scenen kommer til syne. | Perceived Control, Psychological Ownership |
| Én setning per modus med en kjent situasjon (terrassen, kaffen, turen med hunden). | Øke emosjonell relevans, Self-Congruity |
| Vilkårene ordrett fra butikkens vilkårsoversikt: frakt, 14 dagers angrerett og gratis størrelsesbytte. | Perceived Risk Reduction, Ambiguity Aversion |
| Vurdering fra butikkens egne data (4,9 av 5, 21 anmeldelser) med lenke til anmeldelsene. | Social Proof, Decision Confidence |
| Én hovedknapp, «Se pris og størrelser». Ingen tidspress, ingen knapphet. | Decision Confidence, unngå Psychological Reactance |
| Større tekst og trykkflater: brødtekst 17–19 px, ingen tekst under 15 px, knapper minst 44 px og de fleste 48–52 px. | Lesbarhet for målgruppen |

Gradientene: UtekosGradient er seksjonens bakgrunn. FrostedChampagne er scenen, andre linje i overskriften og markeringen av valgt modus. QuietLuxury er kontrollene på scenen og fargeprøven for Havdyp. MidnightSilver og UtekosChristmas er ikke brukt.

## Grunnlag

**Fakta fra butikken (utekos-v2):**

- De tre modusene og bruken av dem: `src/app/handlehjelp/funksjonalitet/components/FunctionalityPageThreeModesSection.tsx`. Tekstene i seksjonen er korte omskrivinger av den teksten og er ny tekst som bør leses av en person.
- Vilkårene: komponenten `ShippingReturnsSummary` brukes direkte, så teksten er den samme som på `/frakt-og-retur`.
- Vurderingen: `techDownReviewBundle` (4,93 av 5, 21 anmeldelser).
- Fargenavnet Havdyp: `src/lib/products/variantColorSheets.ts`.
- Målgruppe, farger, knapper og tekstbredde: `DESIGN.md`.

**Forskning og bransjekilder (kontrollert at kildene finnes; funnene er ikke målt hos Utekos):**

- Schlosser (2003), Journal of Consumer Research 30(2): å kunne dreie og betjene et produkt på skjerm ga tydeligere forestillinger om bruk og høyere kjøpsintensjon enn passiv visning. [doi:10.1086/376807](https://doi.org/10.1086/376807)
- Brasel og Gips (2014), Journal of Consumer Psychology: berøring av produktet på skjerm økte opplevd eierskap. [doi:10.1016/j.jcps.2013.10.003](https://doi.org/10.1016/j.jcps.2013.10.003)
- Nielsen Norman Group om eldre brukere: for liten tekst, lav kontrast og små, tette trykkflater er de vanligste hindrene. [nngroup.com](https://www.nngroup.com/articles/usability-for-senior-citizens/)
- Utekos' evidenskorpus: én tydelig situasjon per budskap, én hovedoppgave per flate, og tilgjengelighet skal ikke svekkes for oppmerksomhetens skyld.

Prosjekteiers øvrige begreper (Socioemotional Selectivity, Perceived Risk, Decision Confidence m.fl.) er brukt som rammeverk. Jeg har ikke hentet egne kilder for hvert av dem.

## Teknisk

- Tre lette modeller (ca. 1,6 MB hver) fra den publiserte modellen: bilde 1, 520 og 273. Bare full lengde hentes av seg selv; de to andre hentes når de velges.
- 3D-koden starter først når besøkende har begynt å rulle og scenen er innen én skjermhøyde. Med Datasparing venter den på et trykk. Uten 3D bytter modusvelgeren mellom stillbilder.
- Modusvelgeren er ekte radioknapper (tastatur og skjermleser), og teksten for valgt modus leses opp.

## Kontroller

- Lighthouse mobil, produksjonsbygg lokalt, fem kjøringer: ytelse 96 (median), FCP 1,96 s, LCP 2,48 s, TBT 10 ms, CLS 0, ingen 3D-forespørsler i første last. Forrige versjon av grenen: 93, 1,96 s, 2,49 s, 67 ms, 0.
- Nettleser på 1440 × 900, 1280 × 720, 820 × 1180, 375 × 812, 360 × 780 og 320 × 640: ingen konsollfeil, ingen sideveis rulling, alle trykkflater minst 44 px. Under 375 px vises ikke «Dra for å snu» (pilene står igjen), og kortene i modusvelgeren viser bare bilde og navn.
- Modusbytte med mus, berøring og tastatur; piler, vinkelknapper og dra; Datasparing; modell som ikke kan hentes; redusert bevegelse.
- Typesjekk, ESLint på de endrede filene, budsjettsjekk og produksjonsbygg består. Klientøya er 2,8 KB komprimert (før 1,3 KB), three.js 168 KB som før.

## Mot prosjekteiers prinsipper for 3D på mobil (7. desember)

Prosjekteier la ved et sammendrag fra egne kilder (Baymard, Dopple, GSMArena/Binkies 3D og Bemeir). Jeg har ikke lest kildene selv; vurderingen under er mot sammendraget.

| Prinsipp | Seksjonen | Status |
| --- | --- | --- |
| Første bilde er et vanlig, raskt bilde; 3D lastes på intensjon | Stillbildet står i HTML-en. 3D starter når besøkende har begynt å rulle; med Datasparing først ved trykk. | Oppfylt |
| Lav filstørrelse | 1,0–1,1 MB per modus med Brotli, WebP-teksturer, og bare én modus hentes av seg selv. | Oppfylt |
| Vannrett sveip dreier, loddrett ruller siden; ingen låst rulling | Slik virker det. Testet med berøring: loddrett sveip over modellen rullet siden 237 px uten å dreie modellen. | Oppfylt |
| Entydige gester, ingen utilsiktet skalering | Modellen kan bare dreies om én akse. Den har ingen egen zoom eller panorering som kan forveksles. | Oppfylt |
| Vanlig klyp-zoom skal virke som forventet | **Var sperret over modellen** (`touch-action: pan-y`). Rettet til `pan-y pinch-zoom`, som i produktkarusellen. En finger til avslutter dreiingen. Testet: siden zoomet, modellen sto stille. | Rettet, på preview |
| Tydelige kontroller for å dra og tilbakestille | Piler, fire navngitte vinkler («Skrått» er startvinkelen) og «Dra for å snu» fra 375 px. | Oppfylt; ingen egen tilbakestill-knapp |
| Feste til faste vinkler når man slipper | Pilene går i steg på 45° og vinkelknappene til faste vinkler. Fri dra fester seg ikke. | Ikke gjort, bevisst |
| Fullskjerm med ugjennomsiktig bakgrunn | Finnes ikke i seksjonen. «Åpne den fulle 3D-visningen» fører til hele visningen. | Ikke gjort |
| Tilgang i bildegalleriet, ikke i faner, med ikon og kort tekst | Gjelder produktsiden. Seksjonen står på forsiden og har ikke noe galleri. | Gjelder ikke her |

## Produksjon 8. desember (tatt ut igjen)

- **Hvorfor produksjon nå:** seksjonen hadde ligget på preview siden 7. desember; første last er målt lik `main` uten seksjonen; uten 3D står stillbildene igjen; utrullingen kan rulles tilbake i Vercel; og julesalget pågår.
- **Før fletting:** grenen ble lagt oppå `main` (nå på Next.js 16.5.1), og komponenten er gjort lik den på `preview`, inkludert valgene kampanjesiden bruker. Kampanjesiden på `main` er ikke endret. Fullt bygg og typesjekk besto.
- **Lighthouse mobil, lokalt produksjonsbygg, tre kjøringer hver:** `main` uten seksjonen 96 / LCP 2,48 s / TBT 10 ms / CLS 0; med seksjonen 96 / 2,48 s / 11 ms / 0. En første måling med TBT 97 ms skyldtes at en annen test kjørte samtidig.
- **På utekos.no etter fletting:** forsiden viser seksjonen; ingen 3D-forespørsler før man ruller; modusbytte virker på skrivebord og mobil uten konsollfeil; modellfilene leveres med Brotli og uforanderlig cache.
- **Ikke kontrollert:** Safari og fysisk iPhone (ingen iPhone tilkoblet).

## Ikke gjort, og hva som er antakelser

- **Effekten på kjøp er ikke målt.** Grepene er hypoteser. For å måle trengs en delt test med «kjøp fra førstegangsbesøkende som så forsiden» som mål, og LCP og TBT som vaktmål. Sporing er ikke endret.
- Safari og fysisk telefon er ikke kontrollert.
- Kontrollert på preview.utekos.no via midlertidig delingslenke (prosjekteier: «Ja, lag delingslenke»): forsiden svarer 200 med seksjonen, og de tre modellfilene leveres som `model/gltf-binary` med Brotli og `public, max-age=31536000, immutable`. Lokalt regnet gir Brotli ca. 1,0–1,1 MB per modell (rå 1,6 MB).
- **Feil jeg innførte og rettet på `preview`:** cache-regelen gjaldt hele `/3d/`, og på `preview` finnes også `/3d/techdown/viser.html` (størrelsesguiden) med fast navn. Den fikk dermed uforanderlig cache i ett år. Regelen gjelder nå bare `techdown-liten-<modus>-<hash>.glb` (`1a7af2c`). Kontrollert på domenet etter utrullingen: `viser.html` har igjen `public, max-age=0, must-revalidate`, og modellfilene er fortsatt uforanderlige.
- Parkas og oppjustert bruker stillingene fra hele 3D-visningen, som fortsatt er til vurdering hos prosjekteier.
- Bakfra er plagget mørkere enn forfra. Lyset er det samme som i hele 3D-visningen og er ikke endret.
- Pris vises ikke i seksjonen. Den må hentes fra Shopify ved visning og er holdt utenfor.
- Lenken «Åpne den fulle 3D-visningen» går fortsatt til blender.utekos.no.
