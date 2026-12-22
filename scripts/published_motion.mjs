import crypto from 'node:crypto';
import fs from 'node:fs';
import {transformSync} from 'esbuild';
import {addRoutes} from '../web/next-choices.mjs';

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
// Modusendringene i filmstudioet hentes fra den publiserte forsiden (prosjekteier 22. desember 2026: «Kan man ikke lage
// en synk … slik at versjonene alltid er lik?»). Forsiden er bygget fra en nyere kilde enn web/mode-guide.mjs, så
// stegene leses ut av site/index.html, på samme måte som modellfilen. Da kan de to aldri komme fra hver sin utgave.
export function publishedRoutes(html, duration=520/24) {
  const first=html.search(/var [\w$]+=\{part:"zip",direction:"down"/);
  // Den publiserte forsiden har en vanlig funksjon, mens web/mode-guide.mjs gir en pilfunksjon når den bygges fra repoet.
  const available=/(?:function ([\w$]+)\([^)]*\)\{return |([\w$]+)=[\w$]+=>)[\w$]+\.map\([^]{0,400}?Math\.max\(\w+\.from,\w+\.to\)\/24<=/g;
  available.lastIndex=Math.max(0,first);
  const match=available.exec(html);
  if (first<0 || !match || match.index-first>20000) throw new Error('Fant ikke modusendringene i den publiserte forsiden.');
  // Funksjonen slutter ved den siste krøllparentesen sin, pilfunksjonen ved første komma eller semikolon utenfor parenteser.
  let depth=0, end=match[1] ? html.indexOf('{',match.index) : match.index;
  for (;end<html.length;end++) {
    const c=html[end];
    if ('({['.includes(c)) depth++;
    else if (')}]'.includes(c) && --depth===0 && match[1]) {end++;break;}
    else if (!depth && !match[1] && ',;'.includes(c)) break;
  }
  const routes=addRoutes(new Function(html.slice(first,end)+';return '+(match[1]??match[2])+'('+duration+',true)')());
  // Grepene: et steg er bare selve draget, og ruten begynner og slutter i en hvilestilling. Legges i forsiden av
  // scripts/patch_guide_release.mjs; en forside som ennå ikke er rettet av skriptet, får de samme.
  const grips=JSON.parse(/let plan=(\{.*?\});\n/.exec(html)?.[1] ?? JSON.stringify(
    new Function('return '+/const grips = (\{[^]*?\n\});/.exec(read('scripts/patch_guide_release.mjs'))[1])()));
  return routes.map(({route:{name,result,steps}})=>{
    const plan=grips[name];
    if (!plan || plan.at.length!==steps.length) throw new Error('Mangler grep for modusendringen '+name);
    return {name,result,rest:plan.rest,steps:steps.map(({part,direction,from,to},i)=>
      ({part,direction,from:plan.at[i]?.[0] ?? from,to:plan.at[i]?.[1] ?? to}))};
  });
}

// Studioet spiller de samme bevegelsene med web/hand-hold.mjs, web/cord-release.mjs og overgangene i web/mode-film.mjs.
// Er noe av dette endret på forsiden, stopper byggingen til web/mode-film.mjs er sett over og FLOW er satt på nytt.
export const FLOW='27fcff0c0c9d97b1';
const moves=['pose(F,w,front)','ease(k,a=0,b=1)','enter(near,from,then)','advance()','putDown()','pickUp(z)','span()'];
export function flowOf(html) {
  return crypto.createHash('sha256').update(moves.map(name=>{
    const start=html.indexOf('function '+name+'{');
    if (start<0) throw new Error('Fant ikke '+name+' i den publiserte forsiden.');
    let depth=0, end=start+('function '+name).length;
    do {const c=html[end++];if (c==='{') depth++;else if (c==='}') depth--;} while (depth && end<html.length);
    return html.slice(start,end);
  }).join('\n')).digest('hex').slice(0,16);
}
export function checkPlayable(html) {
  if (!html.includes('var makeHandHold=')) return; // bygget fra repoet, ennå ikke rettet av scripts/patch_guide_release.mjs
  for (const [file,variable,name] of [['hand-hold','makeHandHold','createHandHold'],['cord-release','makeCordRelease','createCordRelease']]) {
    const code=transformSync(`var ${variable}=(()=>{${read('web/'+file+'.mjs').replaceAll('export ','')};return ${name}})();`,{minify:true,target:'es2022'}).code.trim();
    if (!html.includes(code)) throw new Error('web/'+file+'.mjs er ikke lik den som ligger i den publiserte forsiden.');
  }
  if (flowOf(html)!==FLOW) throw new Error('Overgangene på forsiden er endret ('+flowOf(html)+'). Se over web/mode-film.mjs før studioet bygges.');
}
