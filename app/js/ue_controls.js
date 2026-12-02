// ue_controls — Unreal Engine style viewport navigation (perspective viewport).
//   LMB drag ............ move forward/back + turn          RMB drag ........ look around
//   RMB + W/A/S/D/Q/E ... fly (wheel while flying = speed)  MMB / LMB+RMB ... pan
//   Wheel ............... dolly                              Alt+LMB ......... orbit pivot
//   Alt+RMB ............. dolly to pivot                     Alt+MMB ......... pan
//   F ................... focus (handled by the app)        Shift ........... faster
// Same surface as OrbitControls where the app uses it: .target, .enabled, .update().
import * as THREE from 'three';

const KEYS = { w: [0, 0, -1], s: [0, 0, 1], a: [-1, 0, 0], d: [1, 0, 0], e: [0, 1, 0], q: [0, -1, 0] };

export class UEControls {
  constructor(camera, dom) {
    this.camera = camera; this.dom = dom; this.enabled = true;
    this.target = new THREE.Vector3(); this.scale = 100;      // scene size, set by the viewer on fit
    this.speed = 1; this.lookSpeed = 0.0035; this.flying = false;
    this.buttons = 0; this.alt = false; this.keys = new Set(); this.onChange = () => {};
    this._last = new THREE.Vector2(); this._t = performance.now();
    dom.addEventListener('contextmenu', e => e.preventDefault());
    dom.addEventListener('pointerdown', e => this.down(e));
    addEventListener('pointermove', e => this.move(e));
    addEventListener('pointerup', e => this.up(e));
    dom.addEventListener('wheel', e => this.wheel(e), { passive: false });
    addEventListener('keydown', e => { if (this.flying && KEYS[e.key.toLowerCase()]) { this.keys.add(e.key.toLowerCase()); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()), true);
    addEventListener('blur', () => { this.keys.clear(); this.buttons = 0; this.flying = false; });
  }

  get distance() { return this.camera.position.distanceTo(this.target); }
  forward() { return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion); }
  syncTarget(d = this.distance || this.scale) { this.target.copy(this.camera.position).addScaledVector(this.forward(), d); }

  down(e) {
    if (!this.enabled) return;
    this.buttons = e.buttons; this.alt = e.altKey; this._last.set(e.clientX, e.clientY); this._moved = false;
    this.flying = (e.buttons & 2) && !e.altKey;
    this.dom.setPointerCapture?.(e.pointerId);
  }
  up(e) { this.buttons = e.buttons; if (!(e.buttons & 2)) { this.flying = false; this.keys.clear(); } }

  move(e) {
    if (!this.enabled || !this.buttons) return;
    const dx = e.clientX - this._last.x, dy = e.clientY - this._last.y; this._last.set(e.clientX, e.clientY);
    if (!dx && !dy) return;
    const b = this.buttons, L = b & 1, R = b & 2, M = b & 4, step = this.scale * 0.004 * (e.shiftKey ? 3 : 1);
    if (this.alt) {
      if (L) this.orbit(dx, dy); else if (R) this.dolly((dx - dy) * step); else if (M) this.pan(dx, dy);
    } else if (M || (L && R)) this.pan(dx, dy);
    else if (R) this.look(dx, dy);
    else if (L) { this.look(dx, 0); this.moveFlat(-dy * step); }
    this.onChange();
  }

  wheel(e) {
    if (!this.enabled) return; e.preventDefault();
    if (this.flying) { this.speed = THREE.MathUtils.clamp(this.speed * (e.deltaY < 0 ? 1.25 : 0.8), 0.05, 20); this.onChange(); return; }
    this.dolly(-Math.sign(e.deltaY) * Math.max(this.distance * 0.12, this.scale * 0.02)); this.onChange();
  }

  euler() { return new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ'); }
  look(dx, dy) {
    const d = this.distance, eu = this.euler();
    eu.y -= dx * this.lookSpeed; eu.x = THREE.MathUtils.clamp(eu.x - dy * this.lookSpeed, -1.55, 1.55);
    this.camera.quaternion.setFromEuler(eu); this.syncTarget(d);
  }
  orbit(dx, dy) {
    const off = this.camera.position.clone().sub(this.target), sph = new THREE.Spherical().setFromVector3(off);
    sph.theta -= dx * this.lookSpeed * 1.4; sph.phi = THREE.MathUtils.clamp(sph.phi - dy * this.lookSpeed * 1.4, 0.02, Math.PI - 0.02);
    this.camera.position.copy(this.target).add(off.setFromSpherical(sph)); this.camera.lookAt(this.target);
  }
  pan(dx, dy) {
    const k = this.distance * 0.0016, right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const v = right.multiplyScalar(-dx * k).add(up.multiplyScalar(dy * k));
    this.camera.position.add(v); this.target.add(v);
  }
  dolly(amount) {
    const d = this.distance, f = this.forward(), a = Math.min(amount, d - this.scale * 0.01);
    this.camera.position.addScaledVector(f, a); if (this.alt) this.target.copy(this.target); else this.syncTarget(Math.max(d - a, this.scale * 0.05));
  }
  moveFlat(amount) {
    const f = this.forward(); f.y = 0; if (f.lengthSq() < 1e-6) return; f.normalize();
    this.camera.position.addScaledVector(f, amount); this.target.addScaledVector(f, amount);
  }

  update() {
    const now = performance.now(), dt = Math.min(0.05, (now - this._t) / 1000); this._t = now;
    if (!this.enabled || !this.flying || !this.keys.size) return;
    const v = new THREE.Vector3(); this.keys.forEach(k => v.add(new THREE.Vector3(...KEYS[k])));
    const world = new THREE.Vector3(v.x, 0, v.z).applyQuaternion(this.camera.quaternion); world.y += v.y;
    const d = this.distance, sp = this.scale * 1.2 * this.speed * dt;
    this.camera.position.addScaledVector(world.normalize(), sp); this.syncTarget(d); this.onChange();
  }
}
