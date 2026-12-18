import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export function visitorPage(site) {
  const viewer = path.join(site, 'viser.html');
  return fs.existsSync(viewer) ? viewer : path.join(site, 'index.html');
}

export function visitorSource(site) {
  const viewer = visitorPage(site);
  const html = fs.readFileSync(viewer, 'utf8');
  const match = /window\.MODEL_URL\s*=\s*['"](liten-[0-9a-f]{12}\.bin)['"]/.exec(html);
  assert(match, `${viewer} has no valid TechDown MODEL_URL; supply the input GLB explicitly`);
  const source = path.join(site, match[1]);
  assert(fs.existsSync(source), `${viewer} references a missing model: ${match[1]}`);
  return source;
}
