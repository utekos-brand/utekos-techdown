// Stoffet i langform er 15 cm lengre enn avstanden til gulvet. Det overflødige løftes opp og legger seg i folder over kanten.
// Før ble løftet målt på fôrkanten alene og var likt rundt hele plagget. Når kanten trekkes ned, ruller fôret ut av bretten og ligger
// opptil 13 cm høyere enn ytterstoffet. Ytterstoffet ble derfor klemt flatt mot gulvet, spratt ut igjen, og løftet seg så
// foran, der føttene kom til syne (prosjekteier 22. desember 2026: «noe merkelig med hvordan bunnen på plagget animerer»).
// Nå måles det laveste stoffet i hver retning rundt plagget, så hver del av kanten stopper når den når gulvet og blir liggende.
const PARTS = 32;
const REACH = .24; // så mye av plaggets nederste stoff kan være lavest mens bretten rulles ut
const STEP = 3;    // hvert tredje punkt er tett nok, målt mot alle punktene

/** meshes: fôrkant og ytterstoff. cord: snorløkken i kanten. floor: gulvets høyde. point: en Vector3 å regne i. */
export function createHemFloor(meshes, cord, floor, point) {
  const place = (mesh, i) => mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
  let bottom = Infinity;
  const count = mesh => mesh.geometry.attributes.position.count;
  for (const mesh of meshes) for (let i = 0; i < count(mesh); i++) bottom = Math.min(bottom, place(mesh, i).y);
  const picked = [];
  for (const mesh of meshes) {
    const step = count(mesh) > 1000 ? STEP : 1;
    for (let i = 0; i < count(mesh); i += step) if (place(mesh, i).y < bottom + REACH) picked.push([mesh, i]);
  }
  const at = new Float32Array(picked.length * 3), low = new Float32Array(PARTS);
  const lift = {value:new Float32Array(PARTS)}, centre = {value:[0, 0]}, mean = {value:0}, back = {value:0};
  function update() {
    back.value = Infinity;
    for (const mesh of cord) for (let i = 0; i < count(mesh); i++) back.value = Math.min(back.value, place(mesh, i).z);
    let left = Infinity, right = -Infinity, rear = Infinity, front = -Infinity;
    picked.forEach(([mesh, i], k) => {
      const {x, y, z} = place(mesh, i);
      at[k * 3] = x; at[k * 3 + 1] = y; at[k * 3 + 2] = z;
      left = Math.min(left, x); right = Math.max(right, x); rear = Math.min(rear, z); front = Math.max(front, z);
    });
    const cx = (left + right) / 2, cz = (rear + front) / 2;
    centre.value = [cx, cz];
    low.fill(Infinity);
    for (let k = 0; k < at.length; k += 3) {
      const part = Math.floor((Math.atan2(at[k] - cx, at[k + 2] - cz) / (2 * Math.PI) + .5) * PARTS) % PARTS;
      low[part] = Math.min(low[part], at[k + 1]);
    }
    const need = Array.from(low, y => y === Infinity ? 0 : Math.max(0, floor + .002 - y));
    // Jevnes ut mot naboene, så stoffet ikke får trapper.
    for (let k = 0; k < PARTS; k++) lift.value[k] = (need[(k + PARTS - 1) % PARTS] + 2 * need[k] + need[(k + 1) % PARTS]) / 4;
    mean.value = need.reduce((sum, y) => sum + y) / PARTS;
  }
  update();
  // Kalles når et materiale kompileres. Snoren har samme materiale som de andre små plastdelene.
  const attach = (shader, name = '') => {
    Object.assign(shader.uniforms, {hemLift:lift, hemCentre:centre, hemMean:mean, hemCordBack:back, hemCord:{value:name.startsWith('Zippers and hardware') ? 1 : 0}});
    shader.vertexShader = head + shader.vertexShader;
  };
  return {update, attach};
}

const head = `uniform float hemLift[${PARTS}];
uniform vec2 hemCentre;
uniform float hemMean;
uniform float hemCord;
uniform float hemCordBack;
// Nede ved gulvet følger løftet hver del av kanten. Lenger opp er det likt rundt, så sømmer og lommer holder seg rette.
float hemLiftAt(vec2 at,float above){
  vec2 way=at-hemCentre;
  float turn=(dot(way,way)>1e-8?atan(way.x,way.y):0.)/6.283185307+.5;
  float part=turn*${PARTS}.-.5+${PARTS}.;
  int one=int(mod(floor(part),${PARTS}.)),two=int(mod(floor(part)+1.,${PARTS}.));
  float here=mix(hemLift[one],hemLift[two],fract(part));
  return mix(here,hemMean,smoothstep(0.,.14,above+here));
}
// Flyttingen av et punkt som er above meter over gulvet. Snorløkken henger under kanten. Den legger seg fram på gulvet,
// i stedet for å klemmes til en klump.
vec3 hemMove(vec3 at,float above){
  float up=hemLiftAt(at.xz,above);
  float lifted=above+up*(1.-smoothstep(.28,.79,above+up));
  float under=max(0.,-lifted)*hemCord;
  return vec3(0.,max(.001+min(under,clamp(at.z-hemCordBack,0.,.012)),lifted)-above,under);
}
`;
