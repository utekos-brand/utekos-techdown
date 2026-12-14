# Glidelåshemper i gangklippet (14. desember 2026)

Samme feil og samme retting som i hovedmodellen ([../2026-12-14-glidelaashemper/](../2026-12-14-glidelaashemper/)), nå i gangklippet «Oppjustert og gå».

## Resultat

| | Ramme 1 | Ramme 273 | Ramme 520 |
| --- | --- | --- | --- |
| r12-gange | 848 / 287 punkter inne, 6,05 / 5,37 mm | 848 / 287, 6,05 / 5,37 mm | 848 / 287, 6,05 / 5,37 mm |
| r13-gange-hemper | 0 / 0 | 0 / 0 | 0 / 0 |

Over hele tidslinjen (1–611): rammer med hempen inne i stoffet falt fra 377 / 368 til 111 / 96. Resten er de samme to tilfellene som i hovedmodellen (hendene ved kragen, og venstre hemp dratt på tvers av kroppen), der glidelåsen selv ligger under framvellende stoff.

## Fremgangsmåte og kontroll

- [`scripts/hang_zipper_pulls.py`](../../../scripts/hang_zipper_pulls.py) på `source/studies/techdown-parkas-liten-r12-gange.blend` → ny fil `source/studies/techdown-parkas-liten-r13-gange-hemper.blend`. R12-gange er urørt.
- [`scripts/verify_zipper_pulls.py`](../../../scripts/verify_zipper_pulls.py): [før](r12gange-for.json), [etter](r13gange-etter.json), [svingvinkler](swing.json).
- [`scripts/snapshot_scene.py`](../../../scripts/snapshot_scene.py): av 162 objekter er bare de 6 hempedelene endret (rammene 1, 273, 520, 611); materialene er uendret ([avgrensning.json](avgrensning.json)).
- Eksport: `build-animation --source …r13-gange-hemper.blend` besto all validering (glTF, farger, morf-lagring, animasjon); leveranse i `motions/oppjustert-gange/`.
- Ny nettfil: `site/oppjustert-gange-28dc2cb88007.bin` (pakket med `build_visitor.pack`, glTF 0 feil). Metadata (212 rammer, gulv, steg) er identisk med den gamle fila, så bare URL-en i `window.MOTIONS` er byttet i `site/index.html`.
- Visuelt kontrollert: prøverendering i 3D-videostudioet på skrivebordet i gangsegmentet (`ut/prove-gange/6.50.jpg` der).
