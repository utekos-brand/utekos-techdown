import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export function visitorSource(site) {
  const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  const match = /window\.MODEL_URL\s*=\s*['"](liten-[0-9a-f]{12}\.bin)['"]/.exec(html);
  assert(match, 'site/index.html has no valid TechDown MODEL_URL; supply the input GLB explicitly');
  const source = path.join(site, match[1]);
  assert(fs.existsSync(source), `site/index.html references a missing model: ${match[1]}`);
  return source;
}
