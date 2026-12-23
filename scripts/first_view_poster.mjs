// Lager stillbildene som vises på forsiden mens 3D-visningen lastes, fra selve visningen.
// Kjøres på nytt når startstillingen, plagget eller miljøet endres:
//   node scripts/first_view_poster.mjs http://localhost:8000/ site
// Krever Playwright med Chromium og Pillow fra prosjektets .venv.
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';

// Vertsverktøy bruker prosjektets .venv, der Pillow er installert.
const venv = path.join(import.meta.dirname, '../.venv/bin/python');
const python = fs.existsSync(venv) ? venv : 'python3';
const [url, folder] = process.argv.slice(2);
const {chromium} = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1296, height: 540}, deviceScaleFactor: 2});
await page.goto(url);
await page.waitForFunction(() => window.assetStats?.loaded && !document.querySelector('#first-view'), null, {timeout: 90000, polling: 200});
// Scenen fyller vinduet. Kameraet styres av høyden, så utsnittet passer til alle bredder.
await page.addStyleTag({content: '#stage{position:fixed!important;inset:0!important;z-index:99}#stage::after,#stage>:not(canvas){display:none!important}'});
await page.waitForTimeout(3000);
const png = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'forside-')), 'forside.png');
await page.screenshot({path: png});
await browser.close();
execFileSync(python, ['-c', `
from PIL import Image
import sys
a=Image.open(sys.argv[1]).convert('RGB');w,h=a.size
a.save(sys.argv[2]+'/forside-liggende.webp',quality=80,method=6)
a.crop(((w-h)//2,0,(w+h)//2,h)).save(sys.argv[2]+'/forside-staende.webp',quality=80,method=6)`, png, folder]);
