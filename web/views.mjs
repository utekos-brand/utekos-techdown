export const VIEW_PRESETS = {
  reset: {position: [1.9, 1.6, 4.5], target: [0, 1.03, 0]},
  front: {position: [0, 1.03, 4.8], target: [0, 1.03, 0]},
  back: {position: [0, 1.03, -4.8], target: [0, 1.03, 0]},
  pocket: {position: [0, .25, -1.1], target: [0, .25, -.09]},
  shoulder: {position: [.62, 1.98, .45], target: [.18, 1.58, .005]},
};

export function setView(camera, controls, view) {
  const enableDamping = controls.enableDamping;
  controls.enableDamping = false;
  try {
    // Consume residual rotation and pan before applying the requested view.
    controls.update();
    camera.position.set(...view.position);
    controls.target.set(...view.target);
    controls.update();
  } finally {
    controls.enableDamping = enableDamping;
  }
}
