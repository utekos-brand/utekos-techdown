import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {verifiedMorphStorage} from './morph_storage_plugin.mjs';
import {visitorSource} from './visitor_source.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=path.resolve(process.argv[2] || path.join(root,'site'));
const file=path.basename(visitorSource(site));
const out=path.join(site,'studio');
fs.mkdirSync(out,{recursive:true});
for(const file of ['index.html','console.css']) fs.copyFileSync(path.join(root,'web/studio',file),path.join(out,file));
fs.mkdirSync(path.join(out,'filmer'),{recursive:true});
fs.copyFileSync(path.join(root,'web/studio/filmer/index.html'),path.join(out,'filmer/index.html'));
const assets=path.join(root,'assets/studio');
fs.mkdirSync(path.join(out,'assets'),{recursive:true});
for(const file of fs.readdirSync(assets).filter(file=>/\.(webp|hdr|wav|glb)$/.test(file))) {
  fs.copyFileSync(path.join(assets,file),path.join(out,'assets',file));
}
// Julestuen: bakt i Blender og pakket med scripts/pack_julestue_studio.py
fs.cpSync(path.join(assets,'julestue'),path.join(out,'assets','julestue'),{recursive:true});
await build({entryPoints:[path.join(root,'web/studio/studio.js')],bundle:true,minify:true,target:'es2022',plugins:[verifiedMorphStorage()],outfile:path.join(out,'studio.js'),define:{MODEL_FILE:JSON.stringify(file)}});
