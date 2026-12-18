import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

test('R13 size grading preserves back length, muff height, width ratios, 19 rigid parts, and pull clearance', () => {
  const out = execFileSync(process.execPath, ['scripts/verify_size_grading.mjs'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  const data = JSON.parse(out);
  assert.equal(data.r13.length, 8);
  for (const row of data.r13) {
    assert.equal(row.pass, true, `${row.size} ${row.mode} failed size grading check`);
    assert.ok(row.backLengthErrorMm <= 0.1, `${row.size} ${row.mode} backLengthErrorMm=${row.backLengthErrorMm}`);
    assert.ok(row.muffErrorMm <= 0.1, `${row.size} ${row.mode} muffErrorMm=${row.muffErrorMm}`);
    assert.equal(row.rigidCount, 19);
    assert.deepEqual(row.rigidFailures, []);
    assert.ok(row.triangles <= row.triangleLimit);
    assert.ok(row.pullMaxDepthMm <= 1.0, `${row.size} ${row.mode} pullMaxDepthMm=${row.pullMaxDepthMm}`);
  }
  assert.ok(fs.existsSync(join(ROOT, data.sourceModel)));
});
