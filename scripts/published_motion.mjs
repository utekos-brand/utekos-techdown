// Modusendringene i filmstudioet hentes fra den publiserte forsiden (prosjekteier 22. desember 2026: «Kan man ikke lage
// en synk … slik at versjonene alltid er lik?»). Forsiden er bygget fra en nyere kilde enn web/mode-guide.mjs, så
// stegene leses ut av site/index.html, på samme måte som modellfilen. Da kan de to aldri komme fra hver sin utgave.
export function publishedRoutes(html, duration=520/24) {
  const first=html.search(/var [\w$]+=\{part:"zip",direction:"down"/);
  const available=/function ([\w$]+)\([^)]*\)\{return [\w$]+\.map\([^]{0,400}?Math\.max\(\w+\.from,\w+\.to\)\/24<=/g;
  available.lastIndex=Math.max(0,first);
  const match=available.exec(html);
  if (first<0 || !match || match.index-first>20000) throw new Error('Fant ikke modusendringene i den publiserte forsiden.');
  let depth=0, end=html.indexOf('{',match.index);
  do {const c=html[end++];if (c==='{') depth++;else if (c==='}') depth--;} while (depth && end<html.length);
  const routes=new Function(html.slice(first,end)+';return '+match[1]+'('+duration+',true)')();
  return routes.map(({route:{name,result,steps}})=>({name,result,
    steps:steps.map(({part,direction,from,to})=>({part,direction,from,to}))}));
}

// Nye bevegelser utover selve klippet (hender som holder, snor som legges ned) må også spilles av studioet.
export function checkPlayable(html) {
  if (/createHandHold|makeHandHold|makeCordRelease/.test(html))
    throw new Error('Forsiden har fått nye håndbevegelser. Legg dem inn i web/mode-film.mjs før studioet bygges.');
}
