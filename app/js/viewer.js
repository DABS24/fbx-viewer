// viewer — scene, camera (Unreal-style navigation), axis gizmo, grid, model + animation playback.
import * as THREE from 'three';
import { UEControls } from './ue_controls.js';
import { AxisGizmo } from './axis_gizmo.js';
import { bounds } from './loaders.js';

export class Viewer {
  constructor(el) {
    this.el = el; this.toggles = { mesh: true, bones: true, wire: false, grid: true };
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(devicePixelRatio); r.autoClear = false; el.prepend(r.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(40, 1, .1, 1e6);
    this.camera.position.set(250, 180, 400); this.camera.lookAt(0, 90, 0);
    this.controls = new UEControls(this.camera, r.domElement); this.controls.target.set(0, 90, 0); this.controls.scale = 180;
    this.gizmo = new AxisGizmo();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2030, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(300, 600, 400); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xD23A3A, 1.1); rim.position.set(-400, 300, -500); this.scene.add(rim);
    this.setGrid(400);
    this.clock = new THREE.Clock(); this.mixer = null; this.action = null; this.playing = false; this.speed = 1; this.fps = 30;
    this.model = null; this.skeleton = null; this.editor = null; this.onFrame = () => {};
    new ResizeObserver(() => this.resize()).observe(el); this.resize(); this.loop();
  }

  setGrid(size) {
    this.grid && this.scene.remove(this.grid);
    this.grid = new THREE.GridHelper(size, 20, 0x4a4a58, 0x26262e); this.grid.visible = this.toggles.grid; this.scene.add(this.grid);
  }
  resize() { const b = this.el.getBoundingClientRect(); this.renderer.setSize(b.width, b.height); this.camera.aspect = b.width / Math.max(1, b.height); this.camera.updateProjectionMatrix(); }

  setModel(obj) {
    this.clear();
    this.model = obj; this.scene.add(obj);
    const sk = this.skeleton = new THREE.SkeletonHelper(obj);
    sk.material.depthTest = false; sk.material.vertexColors = false; sk.material.color.set(0xE25555); sk.renderOrder = 998;
    this.scene.add(sk); this.apply(); this.focus();
  }
  clear() {
    this.stop(); [this.model, this.skeleton].forEach(o => o && this.scene.remove(o)); this.model = this.skeleton = null;
  }

  focus(obj = this.model) {
    if (!obj) return;
    const box = obj.isBone ? new THREE.Box3().setFromCenterAndSize(obj.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(1, 1, 1).multiplyScalar(this.controls.scale * .35)) : bounds(obj);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const h = Math.max(size.x, size.y, size.z) || 100;
    if (!obj.isBone) { this.controls.scale = h; this.setGrid(h * 4); this.camera.near = h / 500; this.camera.far = h * 200; this.camera.updateProjectionMatrix(); }
    const dir = this.camera.position.clone().sub(this.controls.target); if (dir.lengthSq() < 1e-6) dir.set(.5, .3, 1); dir.normalize();
    const dist = h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 1.35;
    this.controls.target.copy(c); this.camera.position.copy(c).addScaledVector(dir, dist); this.camera.lookAt(c);
  }

  setToggle(k, on) { this.toggles[k] = on; this.apply(); }
  apply() {
    const T = this.toggles; this.grid.visible = T.grid; if (this.skeleton) this.skeleton.visible = T.bones;
    this.model?.traverse(n => { if (n.isMesh) { n.visible = T.mesh; [].concat(n.material).forEach(m => m.wireframe = T.wire); } });
  }

  // ---- animation
  hasAnimation() { return !!this.action; }
  play(clip) {
    this.stop(); if (!this.model || !clip) return;
    const names = new Set(); this.model.traverse(n => n.isBone && names.add(n.name));
    const tracks = clip.tracks.filter(t => names.has(t.name.split('.')[0]));
    this.missing = clip.tracks.length - tracks.length;
    const c = new THREE.AnimationClip(clip.name, clip.duration, tracks);
    this.mixer = new THREE.AnimationMixer(this.model); this.action = this.mixer.clipAction(c); this.action.play();
    this.duration = clip.duration; this.fps = Viewer.guessFps(clip); this.playing = true;
    return { matched: tracks.length, missing: this.missing };
  }
  stop() { this.mixer?.stopAllAction(); this.mixer = null; this.action = null; this.duration = 0; this.playing = false; }
  pause() { this.playing = false; }
  get frameCount() { return Math.max(1, Math.round(this.duration * this.fps)); }
  get frame() { return this.action ? Math.min(this.frameCount, Math.round((this.action.time % (this.duration || 1)) * this.fps)) : 0; }
  setFrame(f) { if (!this.action) return; this.playing = false; this.action.time = Math.max(0, Math.min(this.frameCount, f)) / this.fps; }
  static guessFps(clip) {
    const t = clip.tracks.find(k => k.times.length > 2)?.times; if (!t) return 30;
    const dt = (t[t.length - 1] - t[0]) / (t.length - 1), fps = 1 / dt;
    return [24, 25, 30, 48, 50, 60, 120].reduce((a, b) => Math.abs(b - fps) < Math.abs(a - fps) ? b : a, 30);
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    const dt = this.clock.getDelta(), ed = this.editor, dragging = ed?.dragging;
    if (!dragging) {
      ed?.restore();
      if (this.mixer) this.mixer.update(this.playing ? dt * this.speed : 0);
      ed?.apply();
    }
    if (this.action) this.onFrame(this.frame, this.frameCount);
    this.controls.update();
    this.renderer.clear(); this.renderer.render(this.scene, this.camera); this.gizmo.render(this.renderer, this.camera);
  }
}
