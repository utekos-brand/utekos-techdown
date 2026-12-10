import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=path.resolve(process.argv[2] || path.join(root,'site'));
const file=fs.readFileSync(path.join(site,'index.html'),'utf8').match(/liten-[0-9a-f]+\.bin/)?.[0];
if(!file || !fs.existsSync(path.join(site,file))) throw new Error('Bygg produktvisningen først.');
const out=path.join(site,'studio');
fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(root,'web/studio/index.html'),path.join(out,'index.html'));
fs.copyFileSync(path.join(root,'assets/backgrounds/camping-fjord-bobil.webp'),path.join(out,'camping.webp'));
await build({entryPoints:[path.join(root,'web/studio/studio.js')],bundle:true,minify:true,target:'es2022',outfile:path.join(out,'studio.js'),define:{MODEL_FILE:JSON.stringify(file)}});
