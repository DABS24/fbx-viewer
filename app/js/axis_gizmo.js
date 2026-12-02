// axis_gizmo — small orientation gizmo drawn in the bottom-left corner of the viewport (like Unreal).
// Shows Unreal axes: X forward (red), Y right (green), Z up (blue). three.js is Y-up, so UE Z = three +Y, UE Y = three -Z.
import * as THREE from 'three';

const AXES = [['X', new THREE.Vector3(1, 0, 0), '#E5484D'], ['Y', new THREE.Vector3(0, 0, -1), '#46A758'], ['Z', new THREE.Vector3(0, 1, 0), '#3E8EFF']];

function sprite(text, color) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = '700 30px Inter, Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); s.scale.setScalar(.55); return s;
}

export class AxisGizmo {
  constructor(size = 110) {
    this.size = size; this.scene = new THREE.Scene(); this.root = new THREE.Group(); this.scene.add(this.root);
    this.camera = new THREE.OrthographicCamera(-1.35, 1.35, 1.35, -1.35, 0, 10); this.camera.position.set(0, 0, 5);
    for (const [name, dir, color] of AXES) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), dir.clone().multiplyScalar(.9)]);
      this.root.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color, depthTest: false })));
      const s = sprite(name, color); s.position.copy(dir).multiplyScalar(1.12); this.root.add(s);
      const n = sprite('', color); n.scale.setScalar(.16); n.material.opacity = .55; n.material.transparent = true;
      n.position.copy(dir).multiplyScalar(-1); this.root.add(n);
    }
  }
  render(renderer, mainCamera) {
    this.root.quaternion.copy(mainCamera.quaternion).invert();
    const s = this.size, m = 10;
    renderer.clearDepth(); renderer.setScissorTest(true);
    renderer.setScissor(m, m, s, s); renderer.setViewport(m, m, s, s);
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false); const v = renderer.getSize(new THREE.Vector2()); renderer.setViewport(0, 0, v.x, v.y);
  }
}
