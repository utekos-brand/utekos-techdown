// Eksakt paritetskontroll (<= 0,25 mm) mellom native graderte .blend-studier (Blender Geometry Nodes)
// og JS-gradering (web/fittingroom/grade.mjs + garment.mjs) ved bilde 1 (full) og 273 (parka).
// Dumper Blender-evaluert geometri (scripts/dump_blend_eval.py) for Liten (r13-hemper) og {Middels, Stor,
// Større} ved bilde 1 og 273, kjører JS-gradering på Liten-geometrien, og sammenligner toppunkt for toppunkt.
// Dumpen brukes i stedet for GLB-eksport fordi glTF-eksporten splitter toppunkter på normalsømmer, og
// splittingen endrer seg når geometrien skaleres (ulikt toppunktantall i f.eks. «Hood rear adjustment tab»).
// Kontrollerer også rygglengde mot 4c-GLB-ene i build/storrelser-r13/ukomprimert/ og identitetslåsen.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Box3, Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {collar, wrist, grading, rigidGroup, pivotDelta, isMuff, centreBackHem} from '../web/fittingroom/grade.mjs';
import {geometryOnly} from './fittingroom_geometry.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender';
const PRODUCT = JSON.parse(fs.readFileSync(join(ROOT, 'product.json'), 'utf8'));
const SPEC = JSON.parse(fs.readFileSync(join(ROOT, PRODUCT.size_specification), 'utf8'));
const SIZES = sizeTable(SPEC.storrelser);
const MANIFEST = JSON.parse(fs.readFileSync(join(ROOT, 'build/storrelser-r13/manifest.json'), 'utf8'));
const OUT_DIR = join(ROOT, 'build/storrelser-r13/_parity');
fs.mkdirSync(OUT_DIR, {recursive: true});

function runDumpIdentity(blendPath, outSubdir) {
  const dir = join(OUT_DIR, outSubdir);
  execFileSync(BLENDER, [
    '-b', '-Y', '--factory-startup', '--python-exit-code', '3',
    blendPath, '--python', join(ROOT, 'scripts/dump_blend_eval.py'), '--', dir,
  ], {cwd: ROOT, encoding: 'utf8'});
  return JSON.parse(fs.readFileSync(join(dir, 'identity-check.json'), 'utf8'));
}

// Leser evaluerte verdensposisjoner (glTF Y-opp) skrevet av dump_blend_eval.py, nøklet på Blender-objektnavn.
function readDump(dir, frame) {
  const meta = JSON.parse(fs.readFileSync(join(dir, `frame-${frame}.json`), 'utf8'));
  const bin = fs.readFileSync(join(dir, `frame-${frame}.bin`));
  const out = new Map();
  for (const [name, m] of Object.entries(meta)) {
    const bytes = bin.subarray(m.offset, m.offset + m.length);
    const arr = new Float32Array(bytes.byteLength / 4);
    new Uint8Array(arr.buffer).set(bytes);
    assert.equal(arr.length, m.count * 3, `Feil lengde i dump for ${name}`);
    out.set(name, arr);
  }
  return out;
}

function bboxCenter(pts) {
  const box = new Box3();
  for (let i = 0; i < pts.length; i += 3) box.expandByPoint(new Vector3(pts[i], pts[i + 1], pts[i + 2]));
  return box.getCenter(new Vector3()).toArray();
}

const sha256 = path => createHash('sha256').update(fs.readFileSync(path)).digest('hex');

async function loadWorldMeshes(glbPath) {
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(geometryOnly(fs.readFileSync(glbPath)), '');
  gltf.scene.updateMatrixWorld(true);
  const byName = new Map();
  gltf.scene.traverse(obj => {
    if (!obj.isMesh) return;
    // glTF exporter fra Blender lager nodenavn = obj.name (evt. _primitive_0 hvis multimateriale)
    const nodeName = (obj.parent?.isMesh === false && obj.parent?.name && obj.parent.name !== 'Scene' && !obj.parent.name.startsWith('Utekos TechDown'))
      ? obj.parent.name
      : (obj.userData.name || obj.name);
    const key = nodeName.replace(/ \| P3c$/, '');
    const pos = obj.geometry.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    const v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z;
    }
    const existing = byName.get(key);
    if (existing) {
      const merged = new Float32Array(existing.length + arr.length);
      merged.set(existing, 0);
      merged.set(arr, existing.length);
      byName.set(key, merged);
    } else {
      byName.set(key, arr);
    }
  });
  return byName;
}

function gradeLitenVerticesLikeJs(litenMeshes, size) {
  // Reproduserer nøyaktig web/fittingroom/garment.mjs sin vertex-matematikk uten mutasjon av kilden
  const bodyPts = litenMeshes.get('01 | continuous quilted body');
  const muffPts = litenMeshes.get('05 | insulated hand muff');
  // Som garment.mjs readSource: nedkanten midt bak (grade.mjs centreBackHem), ikke laveste punkt.
  const hem = centreBackHem(bodyPts);
  let muffMinY = Infinity, muffMaxY = -Infinity;
  for (let i = 1; i < muffPts.length; i += 3) {
    muffMinY = Math.min(muffMinY, muffPts[i]);
    muffMaxY = Math.max(muffMaxY, muffPts[i]);
  }
  const mid = (muffMinY + muffMaxY) / 2;
  const seam = size.muff / 100 / (muffMaxY - muffMinY);

  const pivotSources = {
    badge: '07 | oval sleeve badge | ORIGINAL logo and wordmark',
    neck1: 'Zipper slider 1',
    'neck-1': 'Zipper slider -1',
    chest1: 'Chest pocket 1 | Zipper slider 1',
    'chest-1': 'Chest pocket -1 | Zipper slider 1',
  };
  const pivots = {};
  for (const [k, name] of Object.entries(pivotSources)) {
    const pts = litenMeshes.get(name);
    const box = new Box3();
    for (let i = 0; i < pts.length; i += 3) box.expandByPoint(new Vector3(pts[i], pts[i + 1], pts[i + 2]));
    pivots[k] = box.getCenter(new Vector3()).toArray();
  }

  return function gradeMode(mode) {
    const scale = grading(SIZES[0], size, mode, hem);
    scale.muffWidth = size.muffWidth / SIZES[0].width;
    const out = new Map();
    for (const [name, pts] of litenMeshes.entries()) {
      const dst = new Float32Array(pts.length);
      const rg = rigidGroup(name);
      if (rg) {
        const d = pivotDelta(pivots[rg], scale);
        for (let i = 0; i < pts.length; i += 3) {
          dst[i] = pts[i] + d[0];
          dst[i + 1] = pts[i + 1] + d[1];
          dst[i + 2] = pts[i + 2] + d[2];
        }
      } else {
        const muff = isMuff(name);
        for (let i = 0; i < pts.length; i += 3) {
          const x = pts[i], y = pts[i + 1], z = pts[i + 2];
          const sx = muff ? scale.muffWidth : scale.width(y);
          const sy = muff ? seam : y >= collar ? scale.hood : y >= wrist ? scale.shoulder : scale.below;
          const yf = muff ? scale.y(mid) + (y - mid) * sy : scale.y(y);
          const lift = muff ? 0.009 * Math.max(0, 1 - (y - muffMinY) / 0.07) : 0;
          dst[i] = x * sx;
          dst[i + 1] = yf;
          dst[i + 2] = z * scale.width(y) + lift;
        }
      }
      out.set(name, dst);
    }
    return out;
  };
}

// 1. Eksporter Liten master ved bilde 1 og 273
const litenBlend = join(ROOT, PRODUCT.animation_review.source);
const litenIdentity = runDumpIdentity(litenBlend, 'liten');
const litenDir = join(OUT_DIR, 'liten');
const litenFrames = {
  full: readDump(litenDir, 1),
  parka: readDump(litenDir, 273),
};
const BADGE = '07 | oval sleeve badge | ORIGINAL logo and wordmark';

const report = {
  generatedAt: new Date().toISOString(),
  toleranceMm: 0.25,
  backLength: 'A5/A6 midt bak: hettesøm 1,745 m til nedkanten på toppunktene midt bak (|x| < 0,1 mm, z < -4 cm), grade.mjs centreBackHem',
  method: 'Blender-evaluerte toppunkter (scripts/dump_blend_eval.py) for gradert studie mot JS-gradering (web/fittingroom/grade.mjs) av Liten-masteren, toppunkt for toppunkt',
  master: {file: PRODUCT.animation_review.source, sha256: sha256(litenBlend), identity: litenIdentity},
  results: [],
};

for (const code of ['middels', 'stor', 'storre']) {
  const size = SIZES.find(s => s.code === code);
  const blendPath = join(ROOT, `source/studies/techdown-parkas-${code}-r13-gradert.blend`);
  const identity = runDumpIdentity(blendPath, code);
  const studyDir = join(OUT_DIR, code);
  const blendSha = sha256(blendPath);

  for (const [mode, frame] of [['full', 1], ['parka', 273]]) {
    const studyMeshes = readDump(studyDir, frame);
    const expectedMeshes = gradeLitenVerticesLikeJs(litenFrames[mode], size)(mode);
    assert.deepEqual([...studyMeshes.keys()].sort(), [...expectedMeshes.keys()].sort(), `Objektsett avviker for ${code}`);

    let worstMm = 0;
    let worstObj = null;
    let totalVertices = 0;
    const outliers = [];

    for (const [name, expPts] of expectedMeshes.entries()) {
      const actPts = studyMeshes.get(name);
      assert.ok(actPts && actPts.length === expPts.length, `Vertex-antall avvik for ${name}: ${actPts?.length} vs ${expPts.length}`);
      let objMax = 0;
      for (let i = 0; i < expPts.length; i += 3) {
        const dx = actPts[i] - expPts[i];
        const dy = actPts[i + 1] - expPts[i + 1];
        const dz = actPts[i + 2] - expPts[i + 2];
        const mm = Math.sqrt(dx * dx + dy * dy + dz * dz) * 1000;
        if (mm > objMax) objMax = mm;
        totalVertices++;
      }
      if (objMax > worstMm) { worstMm = objMax; worstObj = name; }
      if (objMax > 0.25) outliers.push({name, maxMm: Number(objMax.toFixed(4))});
    }

    // Rygglengden midt bak (A5/A6) i studien, i 4c-GLB-en i build/storrelser-r13/ukomprimert/ og mot målet
    const entry = MANIFEST.entries.find(e => e.size === code && e.mode === mode);
    const glbMeshes4c = await loadWorldMeshes(join(ROOT, 'build/storrelser-r13', entry.ukomprimert.file));
    const bodyBlend = studyMeshes.get('01 | continuous quilted body');
    const back4cCm = (collar - centreBackHem(glbMeshes4c.get('01 | continuous quilted body'))) * 100;
    const backBlendCm = (collar - centreBackHem(bodyBlend)) * 100;
    let bodyBlendMinY = Infinity;
    for (let i = 1; i < bodyBlend.length; i += 3) bodyBlendMinY = Math.min(bodyBlendMinY, bodyBlend[i]);
    const backLenDiffMm = Math.abs(back4cCm - backBlendCm) * 10;
    const backTargetErrMm = Math.abs(backBlendCm - size[mode]) * 10;

    const row = {
      size: code,
      mode,
      frame,
      objectsCompared: expectedMeshes.size,
      verticesCompared: totalVertices,
      worstVertexErrorMm: Number(worstMm.toFixed(5)),
      worstObject: worstObj,
      centreBackLengthCm: Number(backBlendCm.toFixed(4)),
      centreBackTargetCm: size[mode],
      centreBackTargetErrorMm: Number(backTargetErrMm.toFixed(4)),
      lowestPointLengthCm: Number(((collar - bodyBlendMinY) * 100).toFixed(4)),
      backLengthVs4cDiffMm: Number(backLenDiffMm.toFixed(4)),
      outliers,
      blend: {file: `source/studies/techdown-parkas-${code}-r13-gradert.blend`, sha256: blendSha},
      identityDeltaLocations: Object.fromEntries(Object.entries(identity).map(([k, v]) => [k, v.delta_location])),
      identity: Object.fromEntries(Object.entries(identity).map(([k, v]) => [k, {
        exactLockMatch: v.exact_lock_match,
        sourceMeshEqualsLiten: v.source_mesh_sha === litenIdentity[k].source_mesh_sha,
        evaluatedLocalEqualsLiten: v.evaluated_local_sha === litenIdentity[k].evaluated_local_sha,
        materialsCount: v.materials_count,
      }])),
      badgePivotDeltaCheck: (() => {
        const hem = centreBackHem(litenFrames[mode].get('01 | continuous quilted body'));
        const d = pivotDelta(bboxCenter(litenFrames[mode].get(BADGE)), grading(SIZES[0], size, mode, hem));
        const expectedBlender = [d[0], -d[2], d[1]]; // glTF (x, y, z) -> Blender (x, -z, y)
        const actual = identity[BADGE].delta_location;
        const diffMm = Math.max(...expectedBlender.map((v, i) => Math.abs(v - actual[i]) * 1000));
        return {expectedDeltaLocationBlender: expectedBlender.map(v => Number(v.toFixed(6))), actualDeltaLocationBlender: actual, maxDiffMm: Number(diffMm.toFixed(4))};
      })(),
      pass: outliers.length === 0 && backLenDiffMm <= 0.25 && backTargetErrMm <= 1,
    };
    report.results.push(row);
    console.log(`${code} ${mode} (f${frame}): verts=${totalVertices}, maxErr=${row.worstVertexErrorMm} mm (${worstObj}), midt bak=${row.centreBackLengthCm} cm, backDiff4c=${row.backLengthVs4cDiffMm} mm, pass=${row.pass}`);
    assert.ok(row.pass, `Paritet feilet for ${code} ${mode}: ${JSON.stringify(outliers)}`);
  }
}

fs.writeFileSync(join(ROOT, 'docs/reviews/2026-12-17-storrelser-r13/paritet.json'), JSON.stringify(report, null, 2) + '\n');
