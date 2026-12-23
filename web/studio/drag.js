// Drei plagget direkte i kamerabildet med mus, finger eller penn.
// Vinkelen skrives til «Startvinkel», så klipp og opptak starter i den vinkelen man har dreid til.
// Loddrett sveip med finger tilhører siden (touch-action: pan-y i console.css), så mobilen kan fortsatt rulle forbi bildet.
export const wrapAngle = degrees => ((Math.round(degrees) + 180) % 360 + 360) % 360 - 180;

export function attachDrag(stage, slider, {enabled = () => true, onTurn = () => {}, onHold = () => {}} = {}) {
  let held = null;
  const release = event => {
    if (event.pointerId !== held?.id) return;
    held = null;
    delete stage.dataset.turning;
    onHold(false);
  };
  stage.addEventListener('pointerdown', event => {
    // Bare første finger eller venstre musknapp dreier.
    if (held || !event.isPrimary || event.button !== 0 || !enabled()) return;
    held = {id: event.pointerId, x: event.clientX, angle: +slider.value};
    stage.setPointerCapture(event.pointerId);
    stage.dataset.turning = '';
    onHold(true);
  });
  stage.addEventListener('pointermove', event => {
    if (event.pointerId !== held?.id || !enabled()) return;
    // Et drag over hele bildets bredde er én runde.
    const angle = wrapAngle(held.angle + (event.clientX - held.x) * 360 / Math.max(360, stage.clientWidth));
    if (angle === +slider.value) return;
    slider.value = angle;
    onTurn();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, release);
}
