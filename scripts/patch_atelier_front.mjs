// Atelier-mannekengen på forsiden. Kilden til den publiserte forsiden ligger ikke i repoet, bare den bygde siden,
// så figuren kobles inn i site/index.html på samme måte som scripts/patch_guide_release.mjs gjør sine rettelser.
// Skriptet kan kjøres flere ganger og stopper hvis et av stedene i den bygde siden ikke finnes nøyaktig én gang.
//
// Figuren lastes fra studio/assets/atelier.glb (samme fil som filmstudioet) og bindes til skjelettet i hovedmodellen
// og i hver bevegelsesmodell. Passer den ikke skjelettet, eller kan den ikke lastes, vises den opprinnelige figuren.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {transformSync} from 'esbuild';

const file = process.argv[2] ?? fileURLToPath(new URL('../site/index.html', import.meta.url));
const FINISH = 'stone';
let html = fs.readFileSync(file, 'utf8');
const minify = code => transformSync(code, {minify: true, target: 'es2022'}).code.trim();
const one = (pattern, what) => {
  const found = [...html.matchAll(pattern)];
  if (found.length !== 1) throw new Error(`${what}: fant ${found.length} steder, ventet ett.`);
  return found[0];
};

// Navnene i den bygde siden leses ut av koden rundt, så skriptet tåler at siden bygges på nytt med andre navn.
const [, loader] = one(/([\w$]+)=new [\w$]+\(\)\.setMeshoptDecoder\(/g, 'GLTF-laster');
const [, physical] = one(/([\w$]+)=class extends [\w$]+\{constructor\(\w\)\{super\(\),this\.isMeshPhysicalMaterial=!0/g, 'MeshPhysicalMaterial');
const [, redraw] = one(/redraw:\(\)=>([\w$]+)\(\),reducedMotion/g, 'tegnefunksjon');
const [, renderer] = one(/([\w$]+)\.shadowMap\.autoUpdate=!1/g, 'renderer');

const START = '/*atelier*/', END = '/*atelier slutt*/';
const source = fs.readFileSync(new URL('../web/atelier-figure.mjs', import.meta.url), 'utf8').replaceAll('export ', '');
const code = minify(`var makeAtelier=(()=>{${source};return createAtelier})();
var attachAtelier=(()=>{
  let file;
  return scene=>{
    let original;
    scene.traverse(node=>{if(node.isSkinnedMesh && node.material.name?.startsWith('Mannekeng')) original??=node;});
    if(!original) return;
    // Figuren skjules mens Atelier lastes, så egghodet ikke blinker forbi. Går noe galt, kommer den tilbake.
    original.visible=false;
    file??=fetch('studio/assets/atelier.glb').then(reply=>{if(!reply.ok) throw new Error(reply.status);return reply.arrayBuffer();});
    file.then(data=>${loader}.parseAsync(data.slice(0),'')).then(gltf=>{
      const made=makeAtelier(scene,gltf.scene,{MeshPhysicalMaterial:${physical}});
      if(!made) throw new Error('Atelier passer ikke skjelettet');
      made.show(${JSON.stringify(FINISH)});
      window.assetStats={...window.assetStats,atelier:made.inherited};
    }).catch(error=>{original.visible=true;window.assetStats={...window.assetStats,atelier:String(error)};})
      .finally(()=>{${renderer}.shadowMap.needsUpdate=!0;${redraw}();});
  };
})();`);

const before = html.indexOf(START), after = html.indexOf(END);
if (before >= 0 && after > before) html = html.slice(0, before) + html.slice(after + END.length);
const [model] = one(/var [\w$]+=i=>\{if\(\$?[\w$]+=i\.scene,/g, 'modellens mottak');
html = html.replace(model, () => `${START}${code}${END}${model}`);

// Hovedmodellen: etter at forsidens rettelser av figur og ermer er gjort, så Atelier arver håndleddene derfra.
const main = '(repairFigure(i.scene),makeSleeveBadge(i.scene))';
const mainHooked = '(repairFigure(i.scene),attachAtelier(i.scene),makeSleeveBadge(i.scene))';
if (!html.includes(mainHooked)) {
  if (html.split(main).length !== 2) throw new Error('Fant ikke stedet der figuren rettes i hovedmodellen.');
  html = html.replace(main, mainHooked);
}
// Bevegelsesmodellene («Oppjustert og gå») har sin egen figur.
const motion = /prepare\(i,e,t\)\{(?!attachAtelier)/g;
if (!html.includes('prepare(i,e,t){attachAtelier(i.scene),')) {
  one(motion, 'klargjøring av bevegelsesmodell');
  html = html.replace(motion, 'prepare(i,e,t){attachAtelier(i.scene),');
}
fs.writeFileSync(file, html);
console.log(JSON.stringify({file, loader, physical, redraw, renderer, bytes: code.length}));
