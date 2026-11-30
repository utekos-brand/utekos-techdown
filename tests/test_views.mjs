import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry, Mesh, PerspectiveCamera, Vector3} from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {fitProductView, setView, trackPoseBounds, VIEW_PRESETS} from '../web/views.mjs';

const tolerance = 1e-10;

test('front and back fill the viewport in both jacket and long form', () => {
  for (const height of [1.15, 1.82]) {
    const garment = new Mesh(new BoxGeometry(.5, height, .2));
    garment.position.y = 2 - height / 2;
    const measure = trackPoseBounds(garment);
    for (const aspect of [.6, 1.6]) for (const preset of [VIEW_PRESETS.front, VIEW_PRESETS.back]) {
      const camera = new PerspectiveCamera(34, aspect, .01, 100);
      const view = fitProductView(garment, camera, preset, measure());
      camera.position.fromArray(view.position);
      camera.lookAt(new Vector3(...view.target));
      camera.updateMatrixWorld();
      const positions = garment.geometry.attributes.position;
      const points = Array.from({length:positions.count}, (_,i) =>
        new Vector3().fromBufferAttribute(positions,i).applyMatrix4(garment.matrixWorld).project(camera));
      assert.ok(points.every(p => Math.abs(p.y) < 1 && Math.abs(p.x) < 1));
      assert.ok(Math.max(...points.map(p=>p.y)) - Math.min(...points.map(p=>p.y)) > 1.84);
    }
    garment.geometry.dispose();
  }
});

function createControls() {
  const element = {
    clientWidth: 1200,
    clientHeight: 800,
    style: {},
    addEventListener() {},
    removeEventListener() {},
    getRootNode() { return this; },
  };
  const camera = new PerspectiveCamera(34, 1.5, .01, 100);
  camera.position.set(1.9, 1.6, 4.5);
  const controls = new OrbitControls(camera, element);
  controls.target.set(0, 1.03, 0);
  controls.minDistance = .07;
  controls.maxDistance = 8;
  controls.update();
  controls.enableDamping = true;
  return {camera, controls};
}

function induceResidual(camera, controls, motion) {
  // Use the installed controls' mouse handlers to create real damped input.
  if (motion !== 'pan') {
    controls._handleMouseDownRotate({clientX: 0, clientY: 0});
    controls._handleMouseMoveRotate({clientX: 150, clientY: 55});
  }
  if (motion !== 'rotation') {
    camera.updateMatrixWorld();
    controls._handleMouseDownPan({clientX: 0, clientY: 0});
    controls._handleMouseMovePan({clientX: 110, clientY: 70});
  }
  const previousPosition = camera.position.clone();
  const previousTarget = controls.target.clone();
  controls.update();
  assert.ok(camera.position.distanceTo(previousPosition) > 1e-4,
    'the input must leave camera motion for later frames');
  if (motion !== 'rotation') {
    assert.ok(controls.target.distanceTo(previousTarget) > 1e-4,
      'the input must leave pan motion for later frames');
  }
}

function assertView(camera, controls, view) {
  assert.ok(camera.position.distanceTo(new Vector3(...view.position)) < tolerance,
    `camera drifted to ${camera.position.toArray()}`);
  assert.ok(controls.target.distanceTo(new Vector3(...view.target)) < tolerance,
    `target drifted to ${controls.target.toArray()}`);
}

for (const [name, view] of Object.entries(VIEW_PRESETS)) {
  for (const motion of ['rotation', 'pan', 'rotation and pan']) {
    test(`${name} remains fixed after ${motion} inertia`, () => {
      const {camera, controls} = createControls();
      try {
        induceResidual(camera, controls, motion);
        let changes = 0;
        controls.addEventListener('change', () => { changes++; });
        setView(camera, controls, view);
        assert.equal(controls.enableDamping, true);
        assertView(camera, controls, view);
        assert.ok(changes > 0, 'the preset must still emit change for drawing');
        for (let frame = 0; frame < 200; frame++) controls.update();
        assertView(camera, controls, view);
      } finally {
        controls.dispose();
      }
    });
  }

  test(`${name} preserves disabled damping`, () => {
    const {camera, controls} = createControls();
    try {
      induceResidual(camera, controls, 'rotation and pan');
      controls.enableDamping = false;
      setView(camera, controls, view);
      assert.equal(controls.enableDamping, false);
      for (let frame = 0; frame < 200; frame++) controls.update();
      assertView(camera, controls, view);
    } finally {
      controls.dispose();
    }
  });
}
