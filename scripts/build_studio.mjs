import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {verifiedMorphStorage} from './morph_storage_plugin.mjs';
import {checkPlayable, publishedRoutes} from './published_motion.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=path.resolve(process.argv[2] || path.join(root,'site'));
const front=fs.readFileSync(path.join(site,'index.html'),'utf8');
const file=front.match(/liten-[0-9a-f]+\.bin/)?.[0];
if(!file || !fs.existsSync(path.join(site,file))) throw new Error('Bygg produktvisningen først.');
checkPlayable(front);
const routes=publishedRoutes(front);
const out=path.join(site,'studio');
fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(root,'web/studio/console.css'),path.join(out,'console.css'));
// Modellen hentes med en gang siden åpnes, ikke først når skriptet er lest.
fs.writeFileSync(path.join(out,'index.html'),fs.readFileSync(path.join(root,'web/studio/index.html'),'utf8')
  .replace('</head>',`<link rel="preload" as="fetch" crossorigin href="../${file}"></head>`));
fs.mkdirSync(path.join(out,'filmer'),{recursive:true});
fs.copyFileSync(path.join(root,'web/studio/filmer/index.html'),path.join(out,'filmer/index.html'));
const assets=path.join(root,'assets/studio');
fs.mkdirSync(path.join(out,'assets'),{recursive:true});
for(const file of fs.readdirSync(assets).filter(file=>/\.(webp|hdr)$/.test(file))) {
  fs.copyFileSync(path.join(assets,file),path.join(out,'assets',file));
}
// Hytteterrassens stue: bygget og bakt i Blender med scripts/hytte/stue.py og bake.py
if(fs.existsSync(path.join(assets,'hytte'))) fs.cpSync(path.join(assets,'hytte'),path.join(out,'assets','hytte'),{recursive:true});
// Gangen mellom stedene (hytteterrassen) bruker den samme verifiserte bevegelsen som produktviseren.
const motions=/window\.MOTIONS\s*=\s*(\[.*?\]);/.exec(front);
const walk=motions?JSON.parse(motions[1]).find(m=>m.id==='oppjustert-gange'):null;
if(walk && !fs.existsSync(path.join(site,walk.url)))throw new Error('Gangen mangler: '+walk.url);
await build({entryPoints:[path.join(root,'web/studio/studio.js')],bundle:true,minify:true,target:'es2022',plugins:[verifiedMorphStorage({slots:true})],outfile:path.join(out,'studio.js'),define:{MODEL_FILE:JSON.stringify(file),MODEL_BYTES:String(fs.statSync(path.join(site,file)).size),WALK_MOTION:JSON.stringify(walk??null),MODE_ROUTES:JSON.stringify(routes)}});
