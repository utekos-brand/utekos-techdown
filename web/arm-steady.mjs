// Armene i klippet går i rykk mens nederkanten løftes og slippes ned (bilde 57–131, målt 27. desember 2026): albuen
// flytter seg 30–35 mm på ett bilde ti ganger, vekselvis høyre og venstre, mens hånden nesten står stille. Guiden spiller
// disse bildene dobbelt så fort som klippet, så ermet hopper 40–50 mm fra ett bilde til det neste.
// Vinklene i armene glattes over tid i selve klippet når modellen lastes, i guiden på forsiden og i filmstudioet.
// Hendene blir stående der de står i klippet (høyst 11 mm fra), albuen flytter seg høyst 5 mm per bilde i rykkene.
// Et klipp glattes bare én gang, også når flere tidslinjer lages av det samme klippet.
// Ingen import: modulen legges også inn i den bygde forsiden.
const done = new WeakSet();
export const STEADY = {from:50, to:140, sigma:3.5, edge:5};
const ARMS = /^(?:(?:upperarm|lowerarm)(?:_twist_[abc])?|hand)_[rl]\.quaternion$/;
export function steadyArms(clips, {from, to, sigma, edge} = STEADY) {
  const reach = Math.ceil(3 * sigma), weights = Array.from({length:2 * reach + 1}, (_, k) => Math.exp(-(((k - reach) / sigma) ** 2) / 2));
  const soft = x => {x = Math.min(1, Math.max(0, x));return x * x * (3 - 2 * x);};
  for (const clip of clips) for (const track of clip.tracks) {
    if (!ARMS.test(track.name) || done.has(track)) continue;
    const {times, values} = track, first = Math.round(times[0] * 24), at = frame => frame - first;
    // Bare klipp med en nøkkel i hvert bilde; et annet klipp (gangen) røres ikke.
    if (times.length < at(to + reach) + 1 || at(from - reach) < 0 || Math.abs(times[at(to)] * 24 - to) > 1e-3) continue;
    done.add(track);
    const raw = values.slice(), q = [0, 0, 0, 0];
    for (let frame = from + 1; frame < to; frame++) {
      const mid = at(frame) * 4;
      q.fill(0);
      for (let k = 0; k <= 2 * reach; k++) {
        const i = (at(frame) + k - reach) * 4;
        const same = raw[i] * raw[mid] + raw[i + 1] * raw[mid + 1] + raw[i + 2] * raw[mid + 2] + raw[i + 3] * raw[mid + 3] < 0 ? -1 : 1;
        for (let c = 0; c < 4; c++) q[c] += raw[i + c] * weights[k] * same;
      }
      // Mykt inn og ut av området, så ingenting hopper der glattingen begynner og slutter.
      const w = soft((frame - from) / edge) * soft((to - frame) / edge), length = Math.hypot(...q);
      for (let c = 0; c < 4; c++) q[c] = raw[mid + c] * (1 - w) + q[c] / length * w;
      const norm = Math.hypot(...q);
      for (let c = 0; c < 4; c++) values[mid + c] = q[c] / norm;
    }
  }
  return clips;
}
