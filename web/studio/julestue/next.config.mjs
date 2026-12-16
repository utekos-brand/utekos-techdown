import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const site = resolve('../../../site');
const model = readFileSync(join(site, 'index.html'), 'utf8').match(/liten-[a-f0-9]{12}\.bin/)?.[0];
if (!model || !existsSync(join(site, model))) throw new Error('Fant ikke studioets TechDown-modell.');

export default {
  output: 'export',
  outputFileTracingRoot: resolve('../../..'),
  basePath: '/studio/julestue',
  trailingSlash: true,
  env: { NEXT_PUBLIC_MODEL: '/' + model },
  devIndicators: false,
  webpack(config) {
    // Share Three.js with the studio modules outside the app directory.
    config.resolve.alias['three/addons'] = resolve('node_modules/three/examples/jsm');
    config.resolve.alias["three$"] = resolve("node_modules/three/build/three.module.js");
    return config;
  },
};
