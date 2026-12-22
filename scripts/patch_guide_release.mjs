// Snorsteg i modusguiden: et sluppet drag skal alltid fullføres, og hånden skal slippe snoren og gå videre
// (prosjekteier 22. desember 2026, liste 6 nr. 1). Kjøres på siden slik den var i a50d25b.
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
  // Neste steg begynte mens hånden ennå holdt snoren (bilde 205/169). Nå begynner det etter at den har sluppet (217/157).
  ['t[e-1]?.part==="bottom"?{...i,from:i.from===157?169:205}:', 't[e-1]?.part==="bottom"?i:'],
  // Hånden slipper snoren av seg selv i nærbildet før guiden går videre.
  ['function H(){y<.995||(b+1===', 'function H(){if(y<.995||letGo())return;(b+1==='],
  ['function $(){if(cancelAnimationFrame(T)', `function letGo(){let z=R(),X=S().steps[b+1];if(!l||z.part!=="bottom"||!X||X.from===z.to||matchMedia("(prefers-reduced-motion: reduce)").matches)return!1;cancelAnimationFrame(T);let le=performance.now();Oe.forEach(ce=>{ce.style.opacity="0"});function ce(be){let qe=zu((be-le)/700);f.set(z.to+(X.from-z.to)*qe),o(),qe<1?T=requestAnimationFrame(ce):(T=0,b++,y=0,te())}return T=requestAnimationFrame(ce),!0}function $(){if(cancelAnimationFrame(T)`],
  ['be.textContent="",be.setAttribute("aria-label"', 'be.style.opacity="",be.textContent="",be.setAttribute("aria-label"'],
  // Er løkken dratt helt ut, slipper hånden med en gang, også om knappen fortsatt holdes inne.
  ['y=zu(v.initial+le/v.travel),V()}', 'y=zu(v.initial+le/v.travel),V(),v.pull&&y>=.995&&($(),H())}'],
];
for (const [from, to] of edits) {
  if (html.split(from).length !== 2) throw new Error('Fant ikke stedet nøyaktig én gang: ' + from);
  html = html.replace(from, () => to);
}
fs.writeFileSync(file, html);
console.log(`${edits.length} rettelser i ${file}`);
