// Visual-novel bust: the speaker's own 3D model, cloned into a small portrait scene and
// framed on the upper body. The clone shares geometry and materials with the original and
// copies its joints every frame, so the bust breathes, blinks and fidgets like the real one.
import * as THREE from 'three';

let renderer, scene, cam, canvas;
let pairs = [];
let twin = new Map(); // original part -> its copy
let rig = null; // the clone's holder
let src = null;
let raf = 0;
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

function init() {
  if (renderer) return true;
  canvas = document.querySelector('#dialogue .dlg-bust');
  if (!canvas) return false;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return false;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
  scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x2a1d12, 1.5));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.4); // warm, from the front-left, like the bonfire
  key.position.set(-2.5, 3, 4);
  const rim = new THREE.DirectionalLight(0xe8c27a, 3.2); // gold edge from behind
  rim.position.set(3, 2.5, -4);
  const fill = new THREE.DirectionalLight(0x8fa8ff, 0.8);
  fill.position.set(3, 0.5, 3);
  scene.add(key, rim, fill);
  return true;
}

// meshes that count for framing: no glows, sprites, lines or particles
const solid = (o) =>
  o.visible && o.isMesh && !o.isSprite && !o.isPoints && !(o.material && (o.material.blending === THREE.AdditiveBlending || o.material.opacity < 0.08));

function frame(opts) {
  const box = new THREE.Box3();
  rig.updateMatrixWorld(true);
  rig.traverse((o) => {
    if (!solid(o)) return;
    o.geometry.computeBoundingBox?.();
    if (o.geometry.boundingBox) box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 2, 0.5));
  const h = box.max.y - box.min.y;
  let view = h * (opts.frame ?? 0.72); // how much of the figure, from the top down
  const top = box.max.y + h * 0.04;
  const c = box.getCenter(new THREE.Vector3());
  if (opts.focus) c.add(new THREE.Vector3(...opts.focus).applyQuaternion(rig.quaternion).multiplyScalar(rig.userData.k));
  let target = new THREE.Vector3(c.x, top - view * 0.5, c.z);
  if (opts.on) {
    // frame a given part (usually the head) instead: it sits in the upper part of the picture
    const part = twin.get(opts.on);
    const pb = new THREE.Box3();
    part?.traverse((o) => solid(o) && pb.expandByObject(o));
    if (!pb.isEmpty()) {
      view = opts.size ?? view;
      target = pb.getCenter(new THREE.Vector3());
      target.y -= view * (opts.drop ?? 0.18);
    }
  }
  // the model's front, turned a little toward the viewer's right for a three-quarter look
  // (or the front of a part that turns on its own, such as a head that follows the player)
  const faceQ = opts.face ? opts.face.getWorldQuaternion(new THREE.Quaternion()) : rig.quaternion;
  const front = new THREE.Vector3(...(opts.front || [0, 0, 1])).applyQuaternion(faceQ).setY(0).normalize();
  front.applyAxisAngle(new THREE.Vector3(0, 1, 0), opts.turn ?? -0.5);
  const dist = (view * 0.5) / Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
  cam.position.copy(target).addScaledVector(front, dist).add(new THREE.Vector3(0, view * 0.04, 0));
  cam.lookAt(target);
  cam.updateMatrixWorld();
  // fit (for long or wide creatures): never cut the model off at the frame's sides: back the camera off until its outline fits
  // across (a long dinosaur or a wide shark), up to a limit, so the crop is only ever at the bottom
  const corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
  let pull = 1;
  for (let k = 0; k < (opts.fit ? 3 : 0); k++) {
    let wide = 0;
    let high = -1;
    for (const c of corners) {
      const p = c.clone().project(cam);
      if (p.y < -1) continue; // below the picture (legs behind the text box): no need to fit
      wide = Math.max(wide, Math.abs(p.x));
      high = Math.max(high, p.y);
    }
    const need = Math.max(wide / 0.82, high / 0.94); // the sides fade out past ~0.86
    if (need <= 1.01 || pull >= (opts.maxPull ?? 2.4)) break;
    const f = Math.min(need, (opts.maxPull ?? 2.4) / pull);
    pull *= f;
    cam.position.sub(target).multiplyScalar(f).add(target);
    cam.updateMatrixWorld();
  }
  // anything that would float above the text box drops so its feet sit at the bottom edge
  // (moving the camera up slides the picture down, so the top never gets cut)
  const foot = new THREE.Vector3(target.x, box.min.y, target.z).project(cam).y;
  // a fitted creature stands right on the text box's top edge instead of sinking behind it
  const floor = opts.fit ? -0.3 : -0.8;
  if (opts.ground !== false && !opts.on && (foot > floor || (opts.fit && foot < floor))) {
    const halfH = cam.position.distanceTo(target) * Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
    const d = (foot - floor) * halfH;
    cam.position.y += d;
    target.y += d;
    cam.lookAt(target);
    cam.updateMatrixWorld();
  }
}

function fit() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
  }
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}

function loop() {
  raf = requestAnimationFrame(loop);
  if (!rig || !src) return;
  for (const [a, b] of pairs) {
    b.position.copy(a.position);
    b.quaternion.copy(a.quaternion);
    b.scale.copy(a.scale);
    b.visible = a.visible && !b.userData.bustHide;
  }
  fit();
  renderer.render(scene, cam);
}

// spec: an Object3D, or { obj, front, face, frame, turn, focus }
//   front: the model's forward axis (default +z); face: a part whose forward the camera follows;
//   frame: share of the figure's height in view, from the top; turn: three-quarter angle; focus: local offset
//   fit: back off until the whole outline fits across (maxPull limits it)
//   on + size (+ drop): centre on one part, such as the head, showing `size` world units
export function showBust(spec) {
  hideBust();
  const opts = spec?.isObject3D ? { obj: spec } : spec || {};
  const obj = opts.obj;
  const host = document.getElementById('dialogue');
  host?.classList.toggle('has-bust', !!obj);
  if (!obj || !init()) {
    host?.classList.remove('has-bust');
    return;
  }
  src = obj;
  const copy = obj.clone(true);
  const a = [];
  const b = [];
  obj.traverse((o) => a.push(o));
  copy.traverse((o) => b.push(o));
  pairs = a.map((o, k) => [o, b[k]]).slice(1).filter(([, c]) => c);
  twin = new Map(a.map((o, k) => [o, b[k]]));
  copy.traverse((o) => {
    if (o.isLight) o.intensity *= 0.6; // its own lights stay, softly
    // glows and sprites would smear additive haze over the transparent portrait
    if (o.isSprite || o.isPoints || o.material?.blending === THREE.AdditiveBlending) o.userData.bustHide = true;
  });
  // stand the copy at the origin, turned as the original is, at the original's world scale
  obj.updateWorldMatrix(true, false);
  obj.matrixWorld.decompose(_v, _q, _s);
  copy.position.set(0, 0, 0);
  copy.quaternion.identity();
  copy.scale.set(1, 1, 1);
  rig = new THREE.Group();
  rig.quaternion.copy(_q);
  rig.scale.copy(_s);
  rig.userData.k = _s.x;
  copy.traverse((o) => o.userData.bustHide && (o.visible = false));
  rig.add(copy);
  scene.add(rig);
  fit();
  frame(opts);
  canvas.classList.remove('in');
  void canvas.offsetWidth;
  canvas.classList.add('in');
  cancelAnimationFrame(raf);
  loop();
}

export function hideBust() {
  cancelAnimationFrame(raf);
  raf = 0;
  if (rig) scene.remove(rig);
  rig = null;
  src = null;
  pairs = [];
}

