// Målerevisjon av størrelsesgraderingen fra gjeldende R13-master, samt sammenligning med
// de eldre graderte GLB-ene fra 8. desember i lens-studio/storrelser/.
// Bruk: node scripts/verify_size_grading.mjs [--json ut.json]
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Box3, Ray, Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {sizeTable} from '../web/fittingroom/fit.mjs';
import {readSource, createRig} from '../web/fittingroom/garment.mjs';
import {collar, wrist, rigidGroup, centreBackHem} from '../web/fittingroom/grade.mjs';
import {geometryOnly} from './fittingroom_geometry.mjs';
import {visitorSource} from './visitor_source.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PRODUCT = JSON.parse(fs.readFileSync(join(ROOT, 'product.json'), 'utf8'));
const SPEC = JSON.parse(fs.readFileSync(join(ROOT, PRODUCT.size_specification), 'utf8'));
const SIZES = sizeTable(SPEC.storrelser);

const TEXTILE_RE = /^01 \|/;
const PULL_ONLY_RE = /(?:Orange zipper pull cord|Rubber zipper pull|Zipper pull .*original Utekos symbol)/;
const BURIED_LIMIT_MM = 1.0; // Samme terskel som BURIED = 0.001 m i scripts/hang_zipper_pulls.py

function meshTriangles(geometry) {
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

function getWorldVertices(mesh) {
  mesh.updateMatrixWorld(true);
  const pos = mesh.geometry.attributes.position;
  const out = new Array(pos.count);
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    out[i] = v.clone();
  }
  return out;
}

function worldBounds(mesh) {
  const box = new Box3();
  for (const p of getWorldVertices(mesh)) box.expandByPoint(p);
  return box;
}

function xSpanInBand(verts, yMin, yMax) {
  let minX = Infinity, maxX = -Infinity, count = 0;
  for (const p of verts) {
    if (p.y >= yMin && p.y <= yMax) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      count++;
    }
  }
  return count ? maxX - minX : null;
}

function edgesCross(points, a, b, c, direction, hit, ray) {
  for (let j = 0; j < 3; j++) {
    const start = points[j], end = points[(j + 1) % 3];
    direction.subVectors(end, start);
    const length = direction.length();
    if (length < 1e-10) continue;
    ray.set(start, direction.multiplyScalar(1 / length));
    if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceToSquared(start) <= length * length) {
      return true;
    }
  }
  return false;
}

function checkPullBodyIntersections(garment) {
  const bodies = [];
  const hardware = [];
  for (const mesh of garment.children) {
    if (!mesh.isMesh) continue;
    if (TEXTILE_RE.test(mesh.name)) bodies.push(mesh);
    else if (PULL_ONLY_RE.test(mesh.name)) hardware.push(mesh);
  }
  const direction = new Vector3(), hit = new Vector3(), ray = new Ray();
  const prep = m => {
    const verts = getWorldVertices(m);
    const idx = m.geometry.index;
    const count = idx ? idx.count : verts.length;
    const tris = [];
    for (let i = 0; i < count; i += 3) {
      const pts = [
        verts[idx ? idx.getX(i) : i],
        verts[idx ? idx.getX(i + 1) : i + 1],
        verts[idx ? idx.getX(i + 2) : i + 2],
      ];
      const box = new Box3().setFromPoints(pts);
      tris.push({pts, box});
    }
    return {name: m.name, verts, bounds: worldBounds(m), tris};
  };
  const hwData = hardware.map(prep);
  const hits = {};
  let maxDepthMm = 0;

  for (const bodyMesh of bodies) {
    const body = prep(bodyMesh);
    for (const h of hwData) {
      if (!h.bounds.intersectsBox(body.bounds)) continue;
      let triHits = 0;
      for (const bt of body.tris) {
        if (!h.bounds.intersectsBox(bt.box)) continue;
        for (const ht of h.tris) {
          if (!ht.box.intersectsBox(bt.box)) continue;
          if (
            edgesCross(ht.pts, bt.pts[0], bt.pts[1], bt.pts[2], direction, hit, ray) ||
            edgesCross(bt.pts, ht.pts[0], ht.pts[1], ht.pts[2], direction, hit, ray)
          ) {
            triHits++;
          }
        }
      }
      if (triHits > 0) {
        // Mål maks inntrengningsdybde i +Z-retningen (ut av brystet)
        let depth = 0;
        let insideVerts = 0;
        const zDir = new Vector3(0, 0, 1);
        for (const p of h.verts) {
          ray.set(p, zDir);
          for (const bt of body.tris) {
            if (p.x < bt.box.min.x || p.x > bt.box.max.x || p.y < bt.box.min.y || p.y > bt.box.max.y) continue;
            if (ray.intersectTriangle(bt.pts[0], bt.pts[1], bt.pts[2], false, hit)) {
              const d = (hit.z - p.z) * 1000;
              if (d > 0 && d < 15) {
                insideVerts++;
                if (d > depth) depth = d;
              }
            }
          }
        }
        if (depth > maxDepthMm) maxDepthMm = depth;
        hits[h.name] = {
          intersectingTriangles: triHits,
          insideVerts,
          maxDepthMm: Number(depth.toFixed(3)),
        };
      }
    }
  }
  return {
    pullPartsChecked: hwData.length,
    intersections: hits,
    maxDepthMm: Number(maxDepthMm.toFixed(3)),
  };
}

async function measureR13() {
  const sourcePath = visitorSource(join(ROOT, 'site'));
  const workDir = join(ROOT, 'build/storrelser-r13/_verify');
  fs.mkdirSync(workDir, {recursive: true});
  const loader = new GLTFLoader();
  const results = [];
  const baseSpans = {};

  for (const [mode, frame] of [['full', 1], ['parka', 273]]) {
    const raw = join(workDir, `${mode}.glb`);
    execFileSync(process.execPath, ['scripts/build_first_view.mjs', sourcePath, raw, String(frame)], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    const baked = fs.readFileSync(raw);
    const gltf = await loader.parseAsync(geometryOnly(Buffer.from(baked)), '');
    const src = readSource(gltf);
    const origRigidBounds = new Map();
    for (const part of src.parts) {
      if (part.rigid) origRigidBounds.set(part.name, part.geometry.boundingBox.getSize(new Vector3()).toArray());
    }

    for (const size of SIZES) {
      const rig = createRig(src, SIZES[0], size, mode);
      const garment = rig.group.children[0];
      garment.updateMatrixWorld(true);

      let triangles = 0;
      let bodyBox = null;
      let muffBox = null;
      let bodyVerts = null;
      let rigidCount = 0;
      let maxRigidDeltaM = 0;
      const rigidFailures = [];

      for (const part of garment.children) {
        if (!part.isMesh) continue;
        triangles += meshTriangles(part.geometry);
        const box = worldBounds(part);
        if (part.name.startsWith('01 |')) {
          bodyBox = box;
          bodyVerts = getWorldVertices(part);
        }
        if (part.name.startsWith('05 |')) {
          muffBox = box;
        }
        if (rigidGroup(part.name)) {
          rigidCount++;
          const span = box.getSize(new Vector3()).toArray();
          const orig = origRigidBounds.get(part.name);
          const delta = Math.max(...span.map((v, i) => Math.abs(v - orig[i])));
          if (delta > maxRigidDeltaM) maxRigidDeltaM = delta;
          if (delta > 1e-6 || Math.abs(part.scale.x - 1) > 1e-6) {
            rigidFailures.push({name: part.name, delta});
          }
        }
      }

      // A5/A6 måles midt bak (grade.mjs centreBackHem); laveste punkt rapporteres separat.
      const backLengthCm = (collar - centreBackHem(bodyVerts.flatMap(v => [v.x, v.y, v.z]))) * 100;
      const lowestPointLengthCm = (collar - bodyBox.min.y) * 100;
      const targetBackLengthCm = size[mode];
      const backLengthErrorMm = Math.abs(backLengthCm - targetBackLengthCm) * 10;

      const muffHeightCm = (muffBox.max.y - muffBox.min.y) * 100;
      const targetMuffCm = size.muff;
      const muffErrorMm = Math.abs(muffHeightCm - targetMuffCm) * 10;

      const chestSpanM = xSpanInBand(bodyVerts, wrist, collar);
      const hemSpanM = xSpanInBand(bodyVerts, bodyBox.min.y - 0.001, bodyBox.min.y + 0.015);
      if (size.code === 'liten') {
        baseSpans[mode] = {chest: chestSpanM, hem: hemSpanM};
      }
      const expectedChestRatio = size.width / SIZES[0].width;
      const expectedHemRatio = size.bottom / SIZES[0].bottom;
      const actualChestRatio = chestSpanM / baseSpans[mode].chest;
      const actualHemRatio = hemSpanM / baseSpans[mode].hem;

      const clearance = checkPullBodyIntersections(garment);
      const pass =
        backLengthErrorMm <= 0.1 &&
        muffErrorMm <= 0.1 &&
        Math.abs(actualChestRatio - expectedChestRatio) <= 0.01 &&
        Math.abs(actualHemRatio - expectedHemRatio) <= 0.02 &&
        rigidCount === 19 &&
        rigidFailures.length === 0 &&
        triangles <= PRODUCT.limits.triangles &&
        clearance.maxDepthMm <= BURIED_LIMIT_MM;

      results.push({
        source: 'r13',
        mode,
        frame,
        size: size.code,
        sizeName: size.name,
        triangles,
        triangleLimit: PRODUCT.limits.triangles,
        backLengthCm: Number(backLengthCm.toFixed(4)),
        backLengthMethod: 'midt bak',
        lowestPointLengthCm: Number(lowestPointLengthCm.toFixed(4)),
        targetBackLengthCm,
        backLengthErrorMm: Number(backLengthErrorMm.toFixed(4)),
        muffHeightCm: Number(muffHeightCm.toFixed(4)),
        targetMuffCm,
        muffErrorMm: Number(muffErrorMm.toFixed(4)),
        chestRatioExpected: Number(expectedChestRatio.toFixed(4)),
        chestRatioActual: Number(actualChestRatio.toFixed(4)),
        hemRatioExpected: Number(expectedHemRatio.toFixed(4)),
        hemRatioActual: Number(actualHemRatio.toFixed(4)),
        rigidCount,
        maxRigidDeltaM: Number(maxRigidDeltaM.toExponential(3)),
        rigidFailures,
        pullPartsChecked: clearance.pullPartsChecked,
        pullMaxDepthMm: clearance.maxDepthMm,
        pullBodyIntersections: clearance.intersections,
        pass,
      });
      rig.dispose();
    }
  }
  return {sourcePath, results};
}

async function measureLegacyLensSizes() {
  const dir = join(ROOT, 'lens-studio/storrelser');
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort();
  const loader = new GLTFLoader();
  const legacy = [];
  const refBadge = {};
  const refGrip = {};

  for (const file of files) {
    const m = file.match(/^techdown-(middels|stor|storre)-gradert-(full|parka)-/);
    if (!m) continue;
    const [, code, mode] = m;
    const size = SIZES.find(s => s.code === code);
    const buf = fs.readFileSync(join(dir, file));
    const gltf = await loader.parseAsync(geometryOnly(buf), '');
    gltf.scene.updateMatrixWorld(true);

    let triangles = 0;
    const bodyBox = new Box3();
    const badgeBox = new Box3();
    const gripBox = new Box3();
    let hasBody = false, hasBadge = false, hasGrip = false;

    gltf.scene.traverse(obj => {
      if (!obj.isMesh) return;
      triangles += meshTriangles(obj.geometry);
      const box = worldBounds(obj);
      const matName = obj.material?.name || '';
      if (matName.startsWith('Havdyp | reference-derived body cloth')) {
        bodyBox.union(box);
        hasBody = true;
      }
      if (matName.startsWith('Logo v2 |')) {
        badgeBox.union(box);
        hasBadge = true;
      }
      if (matName.startsWith('Zipper grips |')) {
        gripBox.union(box);
        hasGrip = true;
      }
    });

    const backLengthCm = hasBody ? Number(((collar - bodyBox.min.y) * 100).toFixed(4)) : null;
    const badgeSpanMm = hasBadge ? badgeBox.getSize(new Vector3()).toArray().map(v => Number((v * 1000).toFixed(2))) : null;
    const gripSpanMm = hasGrip ? gripBox.getSize(new Vector3()).toArray().map(v => Number((v * 1000).toFixed(2))) : null;
    if (code === 'middels' && badgeSpanMm) refBadge[mode] = badgeSpanMm;
    if (code === 'middels' && gripSpanMm) refGrip[mode] = gripSpanMm;

    legacy.push({
      source: 'legacy-2026-12-08',
      file,
      bytes: buf.length,
      mode,
      size: code,
      triangles,
      backLengthCm,
      targetBackLengthCm: size[mode],
      badgeSpanMm,
      badgeHeightRatioVsMiddels: badgeSpanMm && refBadge[mode] ? Number((badgeSpanMm[1] / refBadge[mode][1]).toFixed(4)) : null,
      gripSpanMm,
      gripHeightRatioVsMiddels: gripSpanMm && refGrip[mode] ? Number((gripSpanMm[1] / refGrip[mode][1]).toFixed(4)) : null,
    });
  }
  return legacy;
}

const r13 = await measureR13();
const legacy = await measureLegacyLensSizes();
const output = {
  generatedAt: new Date().toISOString(),
  sourceModel: r13.sourcePath.replace(ROOT, ''),
  r13: r13.results,
  legacy,
};

const jsonIdx = process.argv.indexOf('--json');
if (jsonIdx !== -1 && process.argv[jsonIdx + 1]) {
  const outPath = process.argv[jsonIdx + 1];
  fs.mkdirSync(dirname(outPath), {recursive: true});
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n');
}

console.log(JSON.stringify(output, null, 2));
const failed = r13.results.filter(r => !r.pass);
if (failed.length) {
  console.error(`FAIL: ${failed.length} R13 size checks failed`);
  process.exitCode = 1;
}
