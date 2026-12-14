import assert from 'node:assert/strict';

export function geometryOnly(buffer) {
  // Preserve the original BIN and bufferViews. Image decoding is browser-only.
  const length=buffer.readUInt32LE(12);
  const doc=JSON.parse(buffer.toString('utf8',20,20+length));
  doc.materials=doc.materials.map(({name})=>({name}));
  const json=JSON.stringify(doc);
  assert.ok(json.length<=length);
  buffer.fill(32,20,20+length);
  buffer.write(json,20);
  return buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);
}
