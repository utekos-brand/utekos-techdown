// Bytter innebygde PNG-teksturer i en GLB mot WebP (EXT_texture_webp, påkrevd: alle nettlesere som kan WebGL2
// leser WebP). Merket kodes alltid tapsfritt (-lossless -exact), så identiteten er piksellik. Andre teksturer får
// tapsfri koding når den er minst like liten, ellers tapsbeheftet med høy kvalitet. Komprimerte bufferViews
// (EXT_meshopt_compression) kopieres uendret.
// Bruk: node scripts/webp_textures.mjs <inn.glb> <ut.glb> [--quality 90]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const args = process.argv.slice(2);
const [input, output] = args;
assert(input && output && input !== output, 'Oppgi inn- og utfil');
const quality = Number(args[args.indexOf('--quality') + 1] ?? 90) || 90;
const LOGO = /^utekos-logo/;

const raw = fs.readFileSync(input);
const jsonLength = raw.readUInt32LE(12);
const doc = JSON.parse(raw.subarray(20, 20 + jsonLength));
const bin = raw.subarray(20 + jsonLength + 8, 20 + jsonLength + 8 + raw.readUInt32LE(20 + jsonLength));
const EXT = 'EXT_texture_webp', MESHOPT = 'EXT_meshopt_compression';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'webp-'));
function cwebp(png, flags) {
  const src = path.join(tmp, 'in.png'), dst = path.join(tmp, 'out.webp');
  fs.writeFileSync(src, png);
  execFileSync('cwebp', ['-quiet', ...flags, src, '-o', dst]);
  return fs.readFileSync(dst);
}
const slice = (offset = 0, length) => bin.subarray(offset, offset + length);
const replaced = new Map(), report = [];
for (const [index, image] of doc.images.entries()) {
  assert.equal(image.mimeType, 'image/png', image.name);
  const png = slice(doc.bufferViews[image.bufferView].byteOffset, doc.bufferViews[image.bufferView].byteLength);
  const lossless = cwebp(png, ['-lossless', '-exact', '-z', '9']);
  let chosen = lossless, mode = 'lossless';
  if (!LOGO.test(image.name)) {
    const lossy = cwebp(png, ['-q', String(quality), '-sharp_yuv', '-m', '6']);
    if (lossy.length < lossless.length) { chosen = lossy; mode = 'q' + quality; }
  }
  replaced.set(image.bufferView, chosen);
  image.mimeType = 'image/webp';
  report.push({image: index, name: image.name, png: png.length, webp: chosen.length, mode});
}
for (const texture of doc.textures) {
  texture.extensions = {...texture.extensions, [EXT]: {source: texture.source}};
  delete texture.source;
}
doc.extensionsUsed = [...new Set([...(doc.extensionsUsed ?? []), EXT])];
doc.extensionsRequired = [...new Set([...(doc.extensionsRequired ?? []), EXT])];

// Ny BIN-blokk: alt som ligger i buffer 0 kopieres i opprinnelig rekkefølge med 4-byte-justering.
const chunks = [];
let offset = 0;
function append(bytes) {
  const pad = (4 - offset % 4) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const start = offset;
  chunks.push(bytes);
  offset += bytes.length;
  return start;
}
for (const [index, view] of doc.bufferViews.entries()) {
  const ext = view.extensions?.[MESHOPT];
  if (ext) {
    assert.equal(ext.buffer, 0);
    ext.byteOffset = append(slice(ext.byteOffset, ext.byteLength));
    continue;
  }
  assert.equal(view.buffer, 0);
  const bytes = replaced.get(index) ?? slice(view.byteOffset, view.byteLength);
  view.byteOffset = append(bytes);
  view.byteLength = bytes.length;
}
doc.buffers[0].byteLength = offset;
const json = Buffer.from(JSON.stringify(doc));
const jsonPadded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
json.copy(jsonPadded);
const body = Buffer.concat([...chunks, Buffer.alloc((4 - offset % 4) % 4)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + body.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonPadded.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(body.length, 0); bh.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(output, Buffer.concat([header, jh, jsonPadded, bh, body]));
fs.rmSync(tmp, {recursive: true, force: true});
console.log(JSON.stringify({images: report, bytes: fs.statSync(output).size}, null, 1));
