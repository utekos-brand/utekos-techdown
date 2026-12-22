// Snorsteg i modusguiden: et sluppet drag skal alltid fullføres (prosjekteier 22. desember 2026, liste 6 nr. 1).
// Kilden til den publiserte forsiden (snorgrep og 3D-terreng) er ikke i repoet, bare den bygde siden.
// Rettelsen gjøres derfor i site/index.html. Skriptet stopper hvis et av stedene ikke finnes nøyaktig én gang.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const file = process.argv[2] ?? fileURLToPath(new URL('../site/index.html', import.meta.url));
let html = fs.readFileSync(file, 'utf8');
const edits = [
  // Slippes løkken etter at draget har begynt, går resten av seg selv (før: først fra 82 %).
  ['le=v.pull&&(!v.moved||y>=.82);', 'le=v.pull&&(!v.moved||y>.05);'],
  // Mister nettleseren pekeren underveis (berøring, pekeplate), fullføres grepet på samme måte.
  ['X=>{v?.id===X.pointerId&&($(),N())}',
    'X=>{if(v?.id!==X.pointerId)return;let le=v.pull&&y>.05;$(),le?y<.995?Ie():H():N()}'],
  // Endrer vinduet størrelse underveis (adresselinjen på mobil), fortsetter bevegelsen.
  ['resize(){u.hidden||($(),te())}', 'resize(){if(u.hidden)return;let z=!!T||!!v?.pull&&y>.05;$(),te(),z&&Ie()}'],
];
for (const [from, to] of edits) {
  if (html.split(from).length !== 2) throw new Error('Fant ikke stedet nøyaktig én gang: ' + from);
  html = html.replace(from, () => to);
}
fs.writeFileSync(file, html);
console.log(`${edits.length} rettelser i ${file}`);
