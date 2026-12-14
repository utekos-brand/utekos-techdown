import {
  CanvasTexture, CircleGeometry, MathUtils, Mesh, MeshBasicMaterial,
  OrthographicCamera, PlaneGeometry, Scene, SRGBColorSpace, Vector2, Vector3,
} from 'three';

const TITLE = 'YKK® DUAL V-ZIP™';
const CAPTION = 'Ventilasjon uten å åpne hele fronten';

function material(options = {}) {
  return new MeshBasicMaterial({
    color: 0xffffff, transparent: true, depthTest: false, depthWrite: false,
    toneMapped: false, ...options,
  });
}

// Only the glyphs are rasterized. The pointer projects the moving world-space
// attachment every frame and both layers are drawn into the recording canvas.
export function createZipperCallout(renderer) {
  const scene = new Scene();
  const overlay = new OrthographicCamera(0, 1, 1, 0, .1, 10);
  overlay.position.z = 1;
  const quad = new PlaneGeometry(1, 1);
  const disc = new CircleGeometry(1, 24);
  const textMesh = () => new Mesh(quad, material());
  const title = textMesh(), caption = textMesh();
  const rule = new Mesh(quad, material({color: 0xbbbdc0}));
  const origin = new Mesh(disc, material()), endpoint = new Mesh(disc, material());
  scene.add(rule, origin, endpoint, title, caption);
  const size = new Vector2(), projected = new Vector3();
  const ctx = document.createElement('canvas').getContext('2d');
  let width = 0, height = 0, anchorX, anchorY, stroke, radius;

  function label(mesh, lines, left, top, pixels, bold, color) {
    const font = (bold ? '700 ' : '400 ') + pixels + 'px Arial, sans-serif';
    ctx.font = font;
    const textWidth = Math.ceil(Math.max(...lines.map(line => ctx.measureText(line).width))) + 4;
    const leading = pixels * 1.2;
    const textHeight = Math.ceil(leading * lines.length) + 4;
    const bitmap = document.createElement('canvas');
    bitmap.width = textWidth * 2;
    bitmap.height = textHeight * 2;
    const g = bitmap.getContext('2d');
    g.scale(2,2);
    g.font = font;
    g.fillStyle = color;
    g.textBaseline = 'top';
    lines.forEach((line, n) => g.fillText(line, 1, 1 + leading * n));
    const texture = new CanvasTexture(bitmap);
    texture.colorSpace = SRGBColorSpace;
    texture.generateMipmaps = false;
    mesh.material.map?.dispose();
    mesh.material.map = texture;
    mesh.material.needsUpdate = true;
    mesh.position.set(left + textWidth/2, height - top - textHeight/2, 0);
    mesh.scale.set(textWidth, textHeight, 1);
    return textWidth;
  }
  function layout(w, h) {
    width = w; height = h;
    overlay.right = w; overlay.top = h; overlay.updateProjectionMatrix();
    const wide = w/h >= 1.3;
    const left = w * (wide ? .112 : .066);
    const top = h * (wide ? .373 : .19);
    const titleSize = Math.round(w * (wide ? .020 : .040));
    const captionSize = Math.round(titleSize * .81);
    const gap = titleSize * 1.19;
    const titleWidth = label(title, [TITLE], left, top, titleSize, true, '#ffffff');
    const lines = wide ? [CAPTION] : ['Ventilasjon uten å åpne', 'hele fronten'];
    const subWidth = label(caption, lines, left, top + gap, captionSize, false, '#dadbdd');
    anchorX = left + (wide ? Math.max(titleWidth, subWidth) + w*.011 : .02*w);
    anchorY = height - (wide ? top + gap + captionSize*.42 : top + gap + captionSize*2.4 + w*.024);
    radius = Math.max(1.7, Math.min(w,h)*.0044);
    stroke = Math.max(1, Math.min(w,h)*.00145);
    origin.scale.setScalar(radius);
    endpoint.scale.setScalar(radius);
  }

  return {
    draw(camera, tip, progress) {
      if (progress < .15) return;
      renderer.getDrawingBufferSize(size);
      if (size.x !== width || size.y !== height) layout(size.x, size.y);
      projected.copy(tip).project(camera);
      if (projected.z < -1 || projected.z > 1) return;
      const x = width*(projected.x+1)/2, y = height*(projected.y+1)/2;
      const reveal = MathUtils.smoothstep(progress,.176,.248);
      const endX = MathUtils.lerp(x,anchorX,reveal), endY = MathUtils.lerp(y,anchorY,reveal);
      const dx = x-endX, dy = y-endY;
      rule.position.set((x+endX)/2,(y+endY)/2,0);
      rule.rotation.z = Math.atan2(dy,dx);
      rule.scale.set(Math.hypot(dx,dy),stroke,1);
      rule.material.opacity = .76 * reveal;
      origin.position.set(endX,endY,0);
      origin.material.opacity = reveal;
      endpoint.position.set(x,y,0);
      endpoint.material.opacity = MathUtils.smoothstep(progress,.15,.19);
      title.material.opacity = MathUtils.smoothstep(progress,.24,.34);
      caption.material.opacity = MathUtils.smoothstep(progress,.35,.45);
      const autoClear = renderer.autoClear;
      try {
        renderer.autoClear = false;
        renderer.render(scene,overlay);
      } finally {
        renderer.autoClear = autoClear;
      }
    },
    dispose() {
      title.material.map?.dispose(); caption.material.map?.dispose();
      for (const mesh of scene.children) mesh.material.dispose();
      quad.dispose(); disc.dispose();
    },
  };
}
