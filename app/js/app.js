// app — wires the UI to the viewer. FBX Viewer by Balarezo Studio.
import * as THREE from 'three';
import { Viewer } from './viewer.js';
import { loadFile, SUPPORTED } from './loaders.js';
import { BoneEditor } from './bone_editor.js';
import { BoneList } from './bone_list.js';

const $ = s => document.querySelector(s);
const viewer = new Viewer($('#viewport'));
const editor = viewer.editor = new BoneEditor(viewer);
const bones = new BoneList($('#boneTree'), $('#boneSearch'), $('#boneCount'));
const state = { files: [], clips: [], clip: null };
window.__fv = { viewer, editor, state };

// ---------------------------------------------------------------- toasts
function toast(kind, title, text = '') {
  const t = document.createElement('div'); t.className = `toast glass ${kind}`;
  t.innerHTML = '<b></b><span></span>'; t.firstChild.textContent = title; t.lastChild.textContent = text;
  $('#toasts').append(t); setTimeout(() => t.remove(), 4000);
}

// ---------------------------------------------------------------- open files
async function open(fileList) {
  const files = [...fileList].filter(f => SUPPORTED.includes(f.name.split('.').pop().toLowerCase()));
  if (!files.length) return toast('warn', 'Nothing to open', 'Use FBX, GLB, glTF or OBJ files.');
  const loaded = [];
  for (const f of files) { try { loaded.push(await loadFile(f)); } catch (e) { toast('error', `Could not open ${f.name}`, e.message || String(e)); } }
  if (!loaded.length) return;
  // The model is the first file with a mesh; if there is none, the first skeleton (animation-only files).
  const main = loaded.find(l => l.meshes) || loaded.find(l => l.bones) || loaded[0];
  viewer.setModel(main.object); editor.setRig(main.object);
  state.files = loaded; state.clips = loaded.flatMap(l => l.clips);
  bones.set(main.object); showFile(main); listClips();
  $('#emptyState').hidden = true;
  if (state.clips.length) pickClip(state.clips[0]); else setTimeline(false);
  toast('success', `Opened ${loaded.length} file${loaded.length > 1 ? 's' : ''}`, main.meshes ? '' : 'No mesh found: showing the skeleton.');
}
function clearAll() {
  viewer.clear(); editor.setRig(null); bones.set(null); state.files = []; state.clips = []; state.clip = null;
  showFile(null); listClips(); setTimeline(false); $('#emptyState').hidden = false; showBone();
}

function kv(dl, rows) { dl.innerHTML = ''; for (const [k, v] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dd.title = v; dl.append(dt, dd); } }
function showFile(f) {
  if (!f) return kv($('#fileInfo'), [['Nothing loaded', '']]);
  kv($('#fileInfo'), [['Model', f.name], ['Files', String(state.files.length)], ['Meshes', String(f.meshes)], ['Triangles', f.tris.toLocaleString()], ['Bones', String($('#boneTree .bone') ? document.querySelectorAll('#boneTree .bone').length : 0)]]);
}
function listClips() {
  const box = $('#animList'); box.innerHTML = '';
  if (!state.clips.length) { box.innerHTML = '<div class="empty">No animations.</div>'; return; }
  state.clips.forEach(c => {
    const r = document.createElement('div'); r.className = 'anim'; r.title = c.userData?.file || '';
    r.innerHTML = '<span></span><span class="muted mono"></span>'; r.firstChild.textContent = c.name; r.lastChild.textContent = `${c.duration.toFixed(2)}s`;
    r.onclick = () => pickClip(c); c._row = r; box.append(r);
  });
}
function pickClip(c) {
  state.clip = c; state.clips.forEach(x => x._row?.classList.toggle('sel', x === c));
  const r = viewer.play(c); setTimeline(true); $('#playBtn').textContent = '❚❚';
  if (r?.missing) toast('warn', `${r.missing} track${r.missing > 1 ? 's' : ''} ignored`, 'Some animated bones are not in this skeleton.');
}

// ---------------------------------------------------------------- timeline
function setTimeline(on) {
  ['#playBtn', '#timeline'].forEach(s => $(s).disabled = !on);
  if (!on) { $('#frameLabel').textContent = '—'; $('#timeline').max = 0; $('#playBtn').textContent = '▶'; }
}
viewer.onFrame = (f, n) => { $('#timeline').max = n; if (document.activeElement !== $('#timeline')) $('#timeline').value = f; $('#frameLabel').textContent = `${f} / ${n} · ${viewer.fps} fps`; };
const setPlaying = p => { viewer.playing = p; $('#playBtn').textContent = p ? '❚❚' : '▶'; };
$('#playBtn').onclick = () => setPlaying(!viewer.playing);
$('#timeline').oninput = e => { setPlaying(false); viewer.setFrame(+e.target.value); };
$('#speedSel').onchange = e => viewer.speed = +e.target.value;
viewer.pause = () => setPlaying(false);

// ---------------------------------------------------------------- bones
const fmt = v => v.toFixed(2);
function showBone() {
  const b = editor.bone; $('#resetBoneBtn').disabled = !b;
  bones.mark(b, x => editor.isEdited(x));
  if (!b) return kv($('#boneInfo'), [['Pick a bone in the list', '']]);
  const e = new THREE.Euler().setFromQuaternion(b.quaternion), d = THREE.MathUtils.radToDeg;
  kv($('#boneInfo'), [['Name', b.name], ['Parent', b.parent?.isBone ? b.parent.name : '—'],
    ['Location', `${fmt(b.position.x)}, ${fmt(b.position.y)}, ${fmt(b.position.z)}`],
    ['Rotation', `${fmt(d(e.x))}°, ${fmt(d(e.y))}°, ${fmt(d(e.z))}°`], ['Edited', editor.isEdited(b) ? 'Yes' : 'No']]);
}
bones.onSelect = b => editor.select(b === editor.bone ? null : b);
editor.onChange = () => showBone();
setInterval(() => editor.bone && viewer.playing && showBone(), 250);
document.querySelectorAll('#modeSeg button').forEach(btn => btn.onclick = () => setMode(btn.dataset.mode));
document.querySelectorAll('#spaceSeg button').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('#spaceSeg button').forEach(x => x.classList.toggle('on', x === btn)); editor.setSpace(btn.dataset.space); });
function setMode(m) { document.querySelectorAll('#modeSeg button').forEach(x => x.classList.toggle('on', x.dataset.mode === m)); editor.setMode(m); }
$('#resetBoneBtn').onclick = () => editor.reset();

// ---------------------------------------------------------------- view toggles, focus, theme, help
document.querySelectorAll('[data-toggle]').forEach(b => b.onclick = () => { b.classList.toggle('on'); viewer.setToggle(b.dataset.toggle, b.classList.contains('on')); });
$('#focusBtn').onclick = () => viewer.focus();
const syncTheme = () => $('#themeBtn').textContent = document.documentElement.dataset.theme === 'light' ? 'Light' : 'Dark';
$('#themeBtn').onclick = () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('fv.theme', r.dataset.theme); } catch (e) {} syncTheme(); };
syncTheme();
$('#helpBtn').onclick = () => $('#help').showModal();
$('#openBtn').onclick = () => $('#fileInput').click();
$('#fileInput').onchange = e => { open(e.target.files); e.target.value = ''; };
$('#clearBtn').onclick = clearAll;

// drag & drop anywhere
let dragDepth = 0;
addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; $('#drop').hidden = false; });
addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#drop').hidden = true; } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dragDepth = 0; $('#drop').hidden = true; open(e.dataTransfer.files); });

// camera speed readout while flying
viewer.controls.onChange = () => {
  const c = viewer.controls; if (!c.flying) return;
  $('#camSpeed').textContent = `Camera speed ${c.speed.toFixed(2)}×`; $('#camSpeed').hidden = false;
  clearTimeout(viewer._sp); viewer._sp = setTimeout(() => $('#camSpeed').hidden = true, 900);
};

// keyboard
addEventListener('keydown', e => {
  if (e.target.closest('input,select,textarea') && e.key !== 'Escape') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); return $('#fileInput').click(); }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const map = {
    f: () => viewer.focus(editor.bone || viewer.model), e: () => setMode('rotate'), w: () => setMode('translate'),
    Escape: () => editor.select(null), Backspace: () => editor.reset(), ' ': () => !$('#playBtn').disabled && setPlaying(!viewer.playing),
    ArrowLeft: () => viewer.action && (setPlaying(false), viewer.setFrame(viewer.frame - 1)), ArrowRight: () => viewer.action && (setPlaying(false), viewer.setFrame(viewer.frame + 1)),
    m: () => document.querySelector('[data-toggle=mesh]').click(), b: () => document.querySelector('[data-toggle=bones]').click(), g: () => document.querySelector('[data-toggle=grid]').click(),
  };
  if (map[k]) { e.preventDefault(); map[k](); }
});
