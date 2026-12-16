import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Vercel serves site/ directly. Keep the app relative to the existing studio
// and use its product GLB, room and poster files instead of bundling copies.
const dest = resolve('../../../site/studio/julestue');
if (existsSync(dest) && !readFileSync(dest + '/index.html', 'utf8').includes('/studio/julestue/_next/')) {
  throw new Error('Ukjent side i ' + dest);
}
mkdirSync(dest, { recursive: true });
for (const path of ['_next/static', 'index.txt', '__next._tree.txt', '__next.__PAGE__.txt', 'index.html']) {
  if (existsSync('out/' + path)) cpSync('out/' + path, dest + '/' + path, { recursive: true });
}
