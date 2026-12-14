// QA: rendrer studioets miljøer i hodestøst Chrome og lagrer skjermbilder.
// Bruk: node qa.mjs <miljø> <utfil.png>   (forutsetter lokal server på 127.0.0.1:8795)
import {createRequire} from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_PATH || '/Users/kristofferohnstadhjelmeland/.nvm/versions/node/v24.17.0/lib/node_modules/@playwright/mcp/node_modules/playwright';
const {chromium} = require(pwPath);

const env = process.argv[2] || 'julestue';
const out = process.argv[3] || 'qa-julestue.png';
const format = process.argv[4] || 'square';
const url = `http://127.0.0.1:8795/studio/?environment=${env}&shot=hold&framing=whole&format=${format}&look=soft`;

const browser = await chromium.launch({channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal']});
const page = await browser.newPage({viewport: {width: 920, height: 760}});
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });

await page.goto(url, {waitUntil: 'load', timeout: 120000});
await page.waitForFunction(
  () => window.renderAt && !document.getElementById('settings').disabled,
  null, {timeout: 240000});
await page.evaluate(() => window.renderAt(0));
await page.waitForTimeout(600);
await page.screenshot({path: path.resolve(out)});
console.log('lagret', out);
console.log('feil:', errors.length ? errors.join('\n') : 'ingen');
await browser.close();
