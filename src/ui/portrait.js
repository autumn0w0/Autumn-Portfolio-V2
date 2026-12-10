// The HUD portrait: a head-and-shoulders picture of the Wanderer (the playable character),
// rendered once from the real 3D model into an image, so the HUD needs no live WebGL.
import * as THREE from 'three';
import { buildWanderer } from '../world/characters.js';

export function drawPortrait(el) {
  if (!el) return;
  try {
    const size = 160;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xcfd6ff, 0x2a1d12, 1.5));
    const key = new THREE.DirectionalLight(0xffe2b8, 2.4); // warm, like the bonfire
    key.position.set(-2.5, 3, 4);
    const rim = new THREE.DirectionalLight(0xe8c27a, 3.2); // gold edge from behind
    rim.position.set(3, 2.5, -4);
    const fill = new THREE.DirectionalLight(0x8fa8ff, 0.8);
    fill.position.set(3, 0.5, 3);
    scene.add(key, rim, fill);

    const w = buildWanderer();
    scene.add(w.root);
    w.root.updateMatrixWorld(true);

    // frame the head, with a little of the shoulders below it
    const box = new THREE.Box3().setFromObject(w.head);
    const c = box.getCenter(new THREE.Vector3());
    const h = Math.max(box.max.y - box.min.y, 0.3);
    const view = h * 1.4;
    const target = new THREE.Vector3(c.x, c.y - h * 0.18, c.z);
    const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
    const front = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.45); // three-quarter look
    const dist = (view * 0.5) / Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
    cam.position.copy(target).addScaledVector(front, dist).add(new THREE.Vector3(0, view * 0.06, 0));
    cam.lookAt(target);

    renderer.render(scene, cam);
    const img = new Image();
    img.alt = '';
    img.src = renderer.domElement.toDataURL('image/png');
    el.replaceChildren(img);
    el.classList.add('rendered');
    renderer.dispose();
    renderer.forceContextLoss?.();
  } catch {
    // no WebGL: keep the drawn icon
  }
}
