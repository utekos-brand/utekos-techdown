// QA: rendrer et studiomiljø i hodeløs Chromium og lagrer lerretet som PNG.
// Bruk: node qa.mjs <base-url> <utfil.png> [spørring] [tid i sekunder]
// Krever Playwright (PW_PATH kan peke på pakken) og en lokal server som viser site/.
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const [base,out,query='environment=julestue&shot=hold&framing=whole&format=wide&look=soft',time='0']=process.argv.slice(2);
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1400,height:900}});
const errors=[];
page.on('pageerror',e=>errors.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
await page.goto(`${base}/studio/?${query}`,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>window.renderAt && !document.getElementById('settings').disabled,null,{timeout:480000});
const t0=Date.now();
const data=await page.evaluate(t=>{window.renderAt(t);const c=document.querySelector('canvas');return {url:c.toDataURL('image/png'),w:c.width,h:c.height};},+time);
const fs=await import('node:fs');
fs.writeFileSync(out,Buffer.from(data.url.split(',')[1],'base64'));
console.log('lagret',out,data.w+'x'+data.h,'render',Date.now()-t0,'ms');
console.log('feil:',errors.length?errors.join('\n'):'ingen');
await browser.close();
