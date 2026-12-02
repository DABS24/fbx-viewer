// loaders — turn a File into { name, object, clips }. FBX, GLB, glTF (single file) and OBJ.
import * as THREE from 'three';
import { FBXLoader } from '../vendor/addons/FBXLoader.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';
import { OBJLoader } from '../vendor/addons/OBJLoader.js';

export const SUPPORTED = ['fbx', 'glb', 'gltf', 'obj'];
const fallback = () => new THREE.MeshStandardMaterial({ color: 0x9a9aa8, roughness: .55, metalness: .1, side: THREE.DoubleSide });

export function bounds(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (box.isEmpty()) obj.traverse(n => { if (n.isBone) box.expandByPoint(n.getWorldPosition(new THREE.Vector3())); });
  return box;
}

export async function loadFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!SUPPORTED.includes(ext)) throw new Error(`.${ext} is not supported. Use FBX, GLB, glTF or OBJ.`);
  const buf = await file.arrayBuffer();
  let object, clips = [];
  if (ext === 'fbx') { object = new FBXLoader().parse(buf, ''); clips = object.animations || []; }
  else if (ext === 'obj') object = new OBJLoader().parse(new TextDecoder().decode(buf));
  else { const g = await new GLTFLoader().parseAsync(ext === 'glb' ? buf : new TextDecoder().decode(buf), ''); object = g.scene; clips = g.animations || []; }
  // Unreal / Max files are Z-up: stand them up.
  if (ext === 'fbx' || ext === 'obj') { const s = bounds(object).getSize(new THREE.Vector3()); if (s.z > s.y * 1.2) object.rotation.x = -Math.PI / 2; }
  let meshes = 0, tris = 0, bones = 0;
  object.traverse(n => {
    if (n.isMesh) {
      meshes++; const g = n.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      // Neutral clay material: missing textures in game FBX files otherwise render black.
      n.material = Array.isArray(n.material) ? n.material.map(fallback) : fallback();
    }
    if (n.isBone) bones++;
  });
  clips.forEach((c, i) => { c.userData = { file: file.name }; if (!c.name || c.name === 'Take 001' || /mixamo\.com|Take/i.test(c.name)) c.name = clips.length > 1 ? `${file.name.replace(/\.\w+$/, '')} ${i + 1}` : file.name.replace(/\.\w+$/, ''); });
  return { name: file.name, ext, object, clips, meshes, tris: Math.round(tris), bones, size: file.size };
}
