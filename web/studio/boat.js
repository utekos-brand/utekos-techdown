import * as T from 'three';
import {material, finish, mesh, box, beam, hash} from './set-materials.js';

// Boat at a timber pier: the figure sits on the mid thwart facing the bow
// (toward the studio camera), feet on the soleboards. Seat and floor heights
// are shared with the seated pose in seat.js/studio.js.
export const BOAT_SEAT_TOP = .38;
export const BOAT_FLOOR_TOP = .02;
export const BOAT_WATER_Y = -.12;

// Lofted hull stations: [z, half-beam, sheer (gunwale) height, keel height].
// Bow at +z (toward camera), flat transom stern at -z.
const STATIONS = [
  [-2.35, .74, .44, -.16], [-2.00, .84, .40, -.28], [-1.20, .90, .37, -.34],
  [-.30, .92, .36, -.36], [.60, .90, .37, -.35], [1.30, .82, .40, -.30],
  [1.90, .60, .46, -.14], [2.25, .28, .52, .18], [2.42, .05, .56, .48],
];
function sectionPoint([, hb, sheer, keel], t) {
  const a = Math.abs(t);
  return new T.Vector3(
    hb * Math.sign(t) * Math.pow(Math.sin(a * Math.PI / 2), .85),
    keel + (sheer - keel) * Math.pow(1 - Math.cos(a * Math.PI / 2), 1.15),
    0);
}
function hullGeometry(paint) {
  const across = 9, positions = [], uvs = [], indices = [];
  STATIONS.forEach((station, s) => {
    for (let k = 0; k < across; k++) {
      const p = sectionPoint(station, k / (across - 1) * 2 - 1);
      positions.push(p.x, p.y, station[0]);
      uvs.push((p.x + station[0]) * .5, p.y * .5);
    }
  });
  for (let s = 0; s < STATIONS.length - 1; s++) for (let k = 0; k < across - 1; k++) {
    const a = s * across + k, b = a + across;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
function sheerCurve(side, lift = .012) {
  return new T.CatmullRomCurve3(STATIONS.map((station, i) => {
    const p = sectionPoint(station, side);
    p.y += lift; p.z = station[0]; return p;
  }));
}
function waterlineCurve(side) {
  return new T.CatmullRomCurve3(STATIONS.map(station => {
    const p = sectionPoint(station, side * .8);
    p.x += side * .006; p.z = station[0]; return p;
  }));
}
function rope(group, from, to, sag = .09, radius = .018) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to);
  const mid = a.clone().lerp(b, .5); mid.y -= sag;
  const curve = new T.CatmullRomCurve3([a, mid, b]);
  return mesh(group, new T.TubeGeometry(curve, 24, radius, 7), material('#a59578', {roughness: .95}));
}
function addBoat(group) {
  const paint = material('#ddd5c3', {roughness: .48, side: T.DoubleSide});
  const oak = finish('oak'), cedar = finish('cedar');
  const hull = mesh(group, hullGeometry(paint), paint);
  hull.castShadow = true;
  // Flat transom closing the stern station.
  const stern = STATIONS[0], centre = new T.Vector3(0, (stern[2] + stern[3]) / 2, stern[0]);
  const fan = [];
  for (let k = 0; k < 8; k++) {
    const a = sectionPoint(stern, k / 4 - 1), b = sectionPoint(stern, (k + 1) / 4 - 1);
    fan.push(centre.x, centre.y, centre.z, a.x, a.y, stern[0], b.x, b.y, stern[0]);
  }
  const transomGeo = new T.BufferGeometry();
  transomGeo.setAttribute('position', new T.Float32BufferAttribute(fan, 3));
  transomGeo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(fan.length / 3 * 2), 2));
  transomGeo.computeVertexNormals();
  mesh(group, transomGeo, paint);
  // Foredeck closing the bow, with a small hatch.
  const deckPts = STATIONS.slice(5).map(station => [sectionPoint(station, -1), sectionPoint(station, 1)]);
  const deckGeo = new T.BufferGeometry();
  const dp = [], duv = [], di = [];
  deckPts.forEach(([l, r], i) => {
    const z = STATIONS[5 + i][0];
    dp.push(l.x * .97, l.y - .015, z, r.x * .97, r.y - .015, z);
    duv.push(0, z, 1, z);
    if (i) { const a = (i - 1) * 2; di.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); }
  });
  deckGeo.setAttribute('position', new T.Float32BufferAttribute(dp, 3));
  deckGeo.setAttribute('uv', new T.Float32BufferAttribute(duv, 2));
  deckGeo.setIndex(di); deckGeo.computeVertexNormals();
  mesh(group, deckGeo, material('#cfc6b2', {roughness: .6, side: T.DoubleSide}));
  box(group, 0, .475, 1.78, .44, .05, .52, oak);
  // Varnished gunwale rails and a dark waterline stripe follow the sheer.
  for (const side of [-1, 1]) {
    mesh(group, new T.TubeGeometry(sheerCurve(side), 72, .033, 10), oak);
    mesh(group, new T.TubeGeometry(waterlineCurve(side), 72, .014, 8), material('#27423c', {roughness: .55}));
  }
  // Soleboards the feet rest on.
  for (let i = 0; i < 5; i++) box(group, -.34 + i * .17, .0, -.1, .155, .04, 3.5, cedar);
  // Thwarts (benches): the figure sits on the mid thwart, aligned with seat.js.
  for (const [z, top] of [[-.02, BOAT_SEAT_TOP], [1.28, .37], [-1.58, .39]]) {
    box(group, 0, top - .023, z, 1.5, .045, .34, oak);
    for (const side of [-1, 1]) {
      const knee = box(group, side * .68, top / 2 + .02, z, .07, top - .02, .1, oak);
      knee.rotation.z = -side * .18;
    }
  }
  // Oar shipped along the port side, blade aft.
  const oar = new T.Group(); oar.position.set(-.56, .16, -.1); oar.rotation.set(.03, .05, .02); group.add(oar);
  beam(oar, [0, 0, -1.75], [0, .01, 1.15], .026, oak, 10);
  const blade = box(oar, 0, 0, -1.98, .13, .02, .5, oak);
  blade.rotation.y = .02;
  // Coiled rope and a bucket aft: worked-in details that stay clear of the seat.
  for (let i = 0; i < 3; i++) {
    const coil = mesh(group, new T.TorusGeometry(.17 - i * .012, .022, 8, 36), material('#a59578', {roughness: .95}), -.42, .435 + i * .038, -1.58);
    coil.rotation.x = Math.PI / 2;
  }
  const bucket = mesh(group, new T.CylinderGeometry(.11, .085, .2, 20, 1, true), material('#5d6a66', {metalness: .6, roughness: .4, side: T.DoubleSide}), .48, .51, -1.58);
  bucket.castShadow = true;
  // Cleats fore and aft for the mooring lines.
  const steel = material('#3a3f3d', {metalness: .8, roughness: .35});
  for (const [x, y, z] of [[.62, .42, -2.05], [-.62, .42, -2.05], [.16, .55, 2.2]]) {
    box(group, x, y, z, .16, .025, .04, steel);
    box(group, x, y - .02, z, .03, .05, .03, steel);
  }
}
function addPier(group) {
  const cedar = finish('cedar'), oak = finish('oak');
  const deckTop = .52, x0 = 1.30, x1 = 2.90, z0 = -3.2, z1 = 2.6;
  for (let z = z0, i = 0; z < z1; z += .245, i++) {
    const plank = box(group, (x0 + x1) / 2, deckTop - .03 + (hash(i, 3) - .5) * .004, z + .11, x1 - x0, .06, .225, cedar);
    const uv = plank.geometry.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 2.2, uv.getY(j) * .3 + hash(i, 5));
  }
  for (const x of [x0 + .12, x1 - .12]) box(group, x, deckTop - .1, (z0 + z1) / 2, .09, .09, z1 - z0, oak);
  const postMat = material('#4c4034', {roughness: .9});
  for (const z of [-3.0, -.2, 2.4]) for (const x of [x0 + .08, x1 - .08]) {
    mesh(group, new T.CylinderGeometry(.07, .075, 1.45, 12), postMat, x, deckTop - .72, z);
  }
  // Bollards the mooring lines run to.
  const steel = material('#33383a', {metalness: .75, roughness: .4});
  for (const z of [-1.15, 1.6]) {
    mesh(group, new T.CylinderGeometry(.05, .06, .34, 14), steel, 1.48, deckTop + .17, z);
    mesh(group, new T.CylinderGeometry(.085, .085, .04, 14), steel, 1.48, deckTop + .35, z);
  }
  // Fenders hanging on the pier face between boat and pier.
  const fenderMat = material('#e3ddca', {roughness: .65});
  for (const z of [-.45, .95]) {
    const fender = mesh(group, new T.CapsuleGeometry(.085, .3, 6, 14), fenderMat, 1.16, .16, z);
    fender.rotation.z = .06;
    beam(group, [1.3, deckTop, z], [1.16, .36, z], .012, material('#a59578', {roughness: .95}), 6);
  }
  // Life ring on a post above the deck at the far end of the pier.
  mesh(group, new T.CylinderGeometry(.045, .05, 1.1, 10), postMat, 2.8, deckTop + .5, -2.5);
  const ringGroup = new T.Group();
  ringGroup.position.set(2.8, deckTop + .62, -2.28);
  ringGroup.rotation.y = Math.PI / 2.4;
  group.add(ringGroup);
  mesh(ringGroup, new T.TorusGeometry(.26, .07, 12, 36), material('#e8e2d2', {roughness: .55}));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + .4;
    const tab = box(ringGroup, Math.cos(a) * .26, Math.sin(a) * .26, 0, .15, .1, .155, material('#b94700', {roughness: .55}));
    tab.rotation.z = a + Math.PI / 2;
  }
  // Crate, bucket and rope coil on the deck, clear of the boat side.
  const crate = box(group, 2.35, deckTop + .17, 1.95, .55, .34, .45, oak);
  crate.rotation.y = .18;
  box(group, 2.35, deckTop + .36, 1.95, .58, .035, .48, oak).rotation.y = .18;
  mesh(group, new T.CylinderGeometry(.13, .1, .24, 18, 1, true), material('#5d6a66', {metalness: .6, roughness: .4, side: T.DoubleSide}), 1.85, deckTop + .12, .55);
  for (let i = 0; i < 2; i++) {
    const coil = mesh(group, new T.TorusGeometry(.19 - i * .015, .024, 8, 36), material('#a59578', {roughness: .95}), 2.45, deckTop + .03 + i * .04, -.6);
    coil.rotation.x = Math.PI / 2;
  }
}
export function boatWater(group) {
  const mat = new T.ShaderMaterial({transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 pos;void main(){vec4 w=modelMatrix*vec4(position,1.);pos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 pos;
    void main(){vec2 p=pos.xz;float l=sin(p.y*11.+sin(p.x*2.1)+sin(p.x*.63+p.y*.78))*.5+.5;
    float detail=1.-smoothstep(.07,.56,fwidth(p.y*11.));float rip=pow(l,8.)*detail;
    float d=smoothstep(4.,40.,-p.y);vec3 c=mix(vec3(.09,.18,.20),vec3(.35,.45,.47),d)+.059*rip;
    gl_FragColor=vec4(c,.94);}`});
  const surface = mesh(group, new T.PlaneGeometry(170, 120), mat, 0, BOAT_WATER_Y, -18);
  surface.rotation.x = -Math.PI / 2; surface.castShadow = false;
}
// Boat + pier form one turntable subgroup, so the studio \"angle\" and continuous
// spin rotate the figure together with its seat instead of through the hull.
export function createBoatAndPier() {
  const group = new T.Group();
  addBoat(group);
  addPier(group);
  // Mooring lines from the boat cleats to the pier bollards, with a natural sag.
  rope(group, [.62, .44, -2.05], [1.48, .86, -1.15], .1);
  rope(group, [.16, .56, 2.2], [1.48, .86, 1.6], .07);
  return group;
}
