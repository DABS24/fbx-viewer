// bone_editor — select a bone, rotate / move it with a gizmo. Edits are stored as offsets on top of the
// animated pose, so they stay while an animation plays. Nothing is written to files.
import * as THREE from 'three';
import { TransformControls } from '../vendor/addons/TransformControls.js';

export class BoneEditor {
  constructor(viewer) {
    this.viewer = viewer; this.bone = null; this.offsets = new Map(); this.rest = new Map(); this.base = null;
    this.onChange = () => {};
    const tc = this.tc = new TransformControls(viewer.camera, viewer.renderer.domElement);
    tc.setMode('rotate'); tc.setSpace('local'); tc.setSize(.85);
    viewer.scene.add(tc.getHelper());
    tc.addEventListener('dragging-changed', e => { viewer.controls.enabled = !e.value; if (e.value) viewer.pause?.(); });
    tc.addEventListener('objectChange', () => this.capture());
    this.marker = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: .9 }));
    this.marker.renderOrder = 1000; this.marker.visible = false; viewer.scene.add(this.marker);
  }

  setRig(root) {
    this.select(null); this.offsets.clear(); this.rest.clear();
    root?.traverse(n => { if (n.isBone) this.rest.set(n, { q: n.quaternion.clone(), p: n.position.clone() }); });
  }

  select(bone) {
    this.bone = bone; this.base = bone ? { q: bone.quaternion.clone(), p: bone.position.clone() } : null;
    if (bone) this.tc.attach(bone); else this.tc.detach();
    this.marker.visible = !!bone; this.onChange();
  }

  // Called every frame BEFORE the animation poses the rig: put edited bones back to their source pose
  // (rest pose; animated tracks will overwrite it) so offsets never accumulate.
  restore() {
    for (const b of this.offsets.keys()) { const r = this.rest.get(b); r && (b.quaternion.copy(r.q), b.position.copy(r.p)); }
  }
  get dragging() { return this.tc.dragging; }
  // Called every frame AFTER the animation has posed the rig.
  apply() {
    if (this.bone) this.base = { q: this.bone.quaternion.clone(), p: this.bone.position.clone() };
    for (const [b, o] of this.offsets) {
      b.quaternion.multiply(o.q); b.position.add(o.p);
    }
    if (this.bone) {
      const p = this.bone.getWorldPosition(new THREE.Vector3()); this.marker.position.copy(p);
      this.marker.scale.setScalar((this.viewer.controls.scale || 100) * .006);
    }
  }

  capture() {
    const b = this.bone; if (!b || !this.base) return;
    const q = this.base.q.clone().invert().multiply(b.quaternion), p = b.position.clone().sub(this.base.p);
    this.offsets.set(b, { q, p }); this.onChange();
  }

  reset(bone = this.bone) {
    if (!bone) return; this.offsets.delete(bone);
    if (this.base && bone === this.bone) { bone.quaternion.copy(this.base.q); bone.position.copy(this.base.p); }
    if (!this.viewer.hasAnimation()) { const r = this.rest.get(bone); r && (bone.quaternion.copy(r.q), bone.position.copy(r.p)); }
    this.onChange();
  }
  resetAll() { [...this.offsets.keys()].forEach(b => this.reset(b)); }
  isEdited(bone) { return this.offsets.has(bone); }
  setMode(m) { this.tc.setMode(m); } setSpace(s) { this.tc.setSpace(s); }
}
