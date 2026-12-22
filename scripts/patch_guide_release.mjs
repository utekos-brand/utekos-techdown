// Snorsteg i modusguiden: et sluppet drag skal alltid fullføres, og hånden skal slippe snoren og gå videre
// (prosjekteier 22. desember 2026, liste 6 nr. 1). Kjøres på siden slik den var i a50d25b.
// Kilden til den publiserte forsiden (snorgrep og 3D-terreng) er ikke i repoet, bare den bygde siden.
// Rettelsen gjøres derfor i site/index.html. Skriptet stopper hvis et av stedene ikke finnes nøyaktig én gang.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';

const file = process.argv[2] ?? fileURLToPath(new URL('../site/index.html', import.meta.url));
let html = fs.readFileSync(file, 'utf8');
const minify = code => transformSync(code, {minify:true, target:'es2022'}).code.trim();
const source = fs.readFileSync(new URL('../web/cord-release.mjs', import.meta.url), 'utf8').replaceAll('export ', '');
const release = minify(`var makeCordRelease=(()=>{${source};return createCordRelease})();`);
// Navnene fra den bygde guiden: b=steg, y=andel, T=animasjon, Oe=gripepunkter, t=kamera, r=kontroller, o=tegn, te=oppdater, N=plasser.
const letGo = `var rel,relAt=0,relView=null;
function camera(v){t.position.copy(v.p);r.target.copy(v.g);return r.update()}
function endRelease(){if(!relAt)return;rel?.stop(relAt);relAt=0;r.enabled=!0;if(relView)camera(relView);relView=null;Oe.forEach(g=>{g.style.opacity=""})}
function letGo(){
  let z=R(),X=S().steps[b+1];
  if(!l||z.part!=="bottom"||!X||X.from===z.to||matchMedia("(prefers-reduced-motion: reduce)").matches)return!1;
  cancelAnimationFrame(T);
  let first=performance.now(),hide=()=>Oe.forEach(g=>{g.style.opacity="0"});
  if(z.to===205&&X.from===217&&rel===undefined)rel=makeCordRelease(e,i);
  hide();
  if(z.to!==205||X.from!==217||!rel){
    let slack=now=>{let k=zu((now-first)/900);k=k*k*(3-2*k);f.set(z.to+(X.from-z.to)*k);o();
      if(k<1)T=requestAnimationFrame(slack);else{T=0;b++;y=0;te()}};
    T=requestAnimationFrame(slack);return!0;
  }
  f.clear();rel.start();relAt=205;ne.hidden=!0;
  let near,far;
  let move=now=>{
    let k=Math.min(rel.duration,Math.max(0,(now-first)/1e3));
    if(!far&&k>=rel.leave[0]){
      near={p:t.position.clone(),g:r.target.clone()};
      rel.stop(217);b++;y=0;te();rel.resume();relAt=217;r.enabled=!1;
      far=relView={p:t.position.clone(),g:r.target.clone()};
      hide();ne.hidden=!0;
    }
    rel.set(k);
    let drawn=!1;
    if(far){
      let q=(k-rel.leave[0])/(rel.duration-rel.leave[0]);q=q*q*q*(q*(6*q-15)+10);
      let g=near.g.clone().lerp(far.g,q),A=near.p.clone().sub(near.g),B=far.p.clone().sub(far.g);
      let reach=A.length()**(1-q)*B.length()**q,dir=A.normalize().lerp(B.normalize(),q).normalize();
      drawn=camera({g,p:g.clone().addScaledVector(dir,reach)});
    }
    drawn||o();
    if(k<rel.duration)T=requestAnimationFrame(move);else{T=0;endRelease();o()}
  };
  T=requestAnimationFrame(move);return!0;
}
`;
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
  // Hånden legger løkken ned i bretten, slipper den og går til fronten før guiden går videre (web/cord-release.mjs).
  // Halvveis byttes steget, og kameraet trekker seg mykt ut mens hendene flytter seg.
  ['function H(){y<.995||(b+1===', 'function H(){if(y<.995||letGo())return;(b+1==='],
  ['function dA({timeline:i,model:e,', () => `${release}function dA({timeline:i,model:e,`],
  ['function $(){if(cancelAnimationFrame(T)', () => `${letGo}function $(){if(cancelAnimationFrame(T),endRelease()`],
  ['function N(){if(u.hidden||E){', 'function N(){if(u.hidden||E||relAt){'],
  ['be.textContent="",be.setAttribute("aria-label"', 'be.style.opacity="",be.textContent="",be.setAttribute("aria-label"'],
  // Er løkken dratt helt ut, slipper hånden med en gang, også om knappen fortsatt holdes inne.
  ['y=zu(v.initial+le/v.travel),V()}', 'y=zu(v.initial+le/v.travel),V(),v.pull&&y>=.995&&($(),H())}'],
];
for (const [from, to] of edits) {
  if (html.split(from).length !== 2) throw new Error('Fant ikke stedet nøyaktig én gang: ' + from);
  html = html.replace(from, typeof to === 'function' ? to : () => to);
}
fs.writeFileSync(file, html);
console.log(`${edits.length} rettelser i ${file}`);
