// Styr modellen direkte i kamerabildet med mus eller finger. Bevegelsene skriver til de vanlige
// glidebryterne (vinkel, plassering, avstand, siktehøyde), så klipp, opptak og lenker får samme verdier.
//   Dra med én finger / venstre musknapp: drei modellen.
//   Dra med to fingre / høyre musknapp / Shift + dra: flytt modellen sidelengs og opp eller ned i bildet.
//   Knip med to fingre / musehjul: gå nærmere eller lenger unna.
//   Dobbeltklikk / dobbelttrykk: tilbake til utgangsstillingen.
const RESET = {angle: '-12', place: '0', distance: '100', 'aim-height': '0'};

export function attachDrag(canvas, $, {enabled = () => true} = {}) {
  const set = (id, value) => {
    const el = $(id), v = Math.min(+el.max, Math.max(+el.min, Math.round(value)));
    if (String(v) === el.value) return;
    el.value = v;
    el.dispatchEvent(new Event('input', {bubbles: true}));
  };
  const pointers = new Map();
  let base = null;

  const snapshot = () => {
    const pts = [...pointers.values()];
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    const spread = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    return {cx, cy, spread, count: pts.length, angle: +$('angle').value, place: +$('place').value,
      distance: +$('distance').value, aim: +$('aim-height').value};
  };

  canvas.addEventListener('pointerdown', e => {
    if (!enabled()) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey});
    base = snapshot();
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId) || !base) return;
    const p = pointers.get(e.pointerId); p.x = e.clientX; p.y = e.clientY;
    const now = snapshot(), w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const dx = (now.cx - base.cx) / w, dy = (now.cy - base.cy) / h;
    const pan = base.count > 1 || [...pointers.values()].some(q => q.pan);
    if (pan) {
      set('place', base.place + dx * 170);
      set('aim-height', base.aim + dy * 180);
    } else {
      set('angle', ((base.angle + dx * 360 + 540) % 360) - 180);
    }
    if (base.count > 1 && base.spread > 10 && now.spread > 10) set('distance', base.distance * base.spread / now.spread);
  });
  const end = e => {
    if (!pointers.delete(e.pointerId)) return;
    base = pointers.size ? snapshot() : null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    if (!enabled()) return;
    e.preventDefault();
    set('distance', +$('distance').value * Math.exp(e.deltaY * .0015));
  }, {passive: false});
  canvas.addEventListener('dblclick', () => {
    if (!enabled()) return;
    for (const [id, v] of Object.entries(RESET)) set(id, +v);
  });
}
