// The Hall of Echoes (PRD 4.5): a round hall where past jobs linger as small scenes,
// each with a glowing ghost of the developer at work. Talk to a ghost to hear about
// the job in a couple of lines; 'Read full record' opens the details.
// The room never grows: eight alcoves hold the eight most recent jobs, newest at the
// top under the rose window and older ones further round each side. Anything older
// sits at the Freelancing table, drink in hand.
// Built in screen-aligned local coordinates (x right, z down the screen) inside a group
// turned 45°, like the dungeons and the forge.
import * as THREE from 'three';
import { Batch, flatMat, rng, PAL, glowTexture } from './geo.js';
import { Fire, Ash, textSprite } from './effects.js';
import { buildAdventurer } from './player.js';
import { experience } from '../content.js';

const C = { x: 0, z: -6.5 }; // centre of the round hall
const R_WALL = 13.8;
const R_ARC = 10; // where the alcoves stand
export const SLOTS = 8; // alcoves in the hall; older jobs sit at the Freelancing table
const DOOR = [-1.2, C.z + R_WALL - 2.0, 1.2, C.z + R_WALL + 2.6]; // overlaps the round floor so the way out is open
const TALL = 3.4;
const LOW = 0.55;
const FLOOR = [0x34343a, 0x2f2f35, 0x3a3a40, 0x2b2b31];
const WALL = [0x4a4a52, 0x42424a, 0x54535b];
const WOOD = 0x5a4532;
const WOOD_D = 0x3a2e24;
const DARK = 0x26262b;
const ECHO = 0x9fd4ff;

const inRect = (x, z, r, pad = 0) => x > r[0] + pad && x < r[2] - pad && z > r[1] + pad && z < r[3] - pad;

// years an experience spans, from the dates in its roles
export function yearsOf(exp) {
  const ys = exp.roles.flatMap((r) => (r.meta.match(/\b(19|20)\d\d\b/g) || []).map(Number));
  if (!ys.length) return '';
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  return lo === hi ? `${hi}` : `${lo}–${hi}`;
}

export function buildHall(scene, { quality = 'high' } = {}) {
  const rand = rng(515);
  const b = new Batch(61);
  const colliders = [];
  const interactables = [];
  const updaters = [];

  const root = new THREE.Group();
  root.rotation.y = Math.PI / 4;
  scene.add(root);
  const toWorld = (x, z) => ({ x: (x + z) * Math.SQRT1_2, z: (z - x) * Math.SQRT1_2 });
  const toLocal = (x, z) => ({ x: (x - z) * Math.SQRT1_2, z: (x + z) * Math.SQRT1_2 });
  const glow = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);
  const emissive = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const box = (w, h, d, c, pos, opt = {}) => b.add(new THREE.BoxGeometry(w, h, d), c, { pos, grad: 0.35, ...opt });
  const halo = (parent, color, size, opacity = 0.5) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(size, size, 1);
    parent.add(s);
    return s;
  };
  const light = (x, y, z, c, i, range = 12) => {
    const l = new THREE.PointLight(c, i, range, 1.5);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  };
  // a flat glowing picture (screen, board, page) facing +z, then turned by ry
  const screen = (w, h, tex, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    root.add(m);
    return m;
  };

  // ---------------- light ----------------
  scene.add(new THREE.HemisphereLight(0x5d6888, 0x1e1a18, 1.9));
  const moon = new THREE.DirectionalLight(0xa9b8dc, 0.6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);

  // ---------------- floor and walls ----------------
  const base = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshBasicMaterial({ color: 0x07070a }));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.25;
  scene.add(base);
  const tile = new THREE.BoxGeometry(0.97, 0.2, 0.97);
  for (let x = -R_WALL; x <= R_WALL; x += 1)
    for (let z = C.z - R_WALL; z <= C.z + R_WALL; z += 1) {
      const d = Math.hypot(x - C.x, z - C.z);
      if (d > R_WALL + 0.3) continue;
      // concentric rings of darker stone
      const ring = Math.floor(d / 2.2) % 2;
      b.add(tile, FLOOR[ring ? 3 : Math.floor(rand() * 3)], { pos: [x, -0.1 + rand() * 0.03, z], rot: [0, (rand() - 0.5) * 0.04, 0], jitter: 0.05 });
    }
  for (let z = DOOR[1] + 1.2; z < DOOR[3]; z += 1) for (let x = -0.5; x <= 0.5; x += 1) b.add(tile, FLOOR[0], { pos: [x, -0.1, z] });

  // the round wall: tall at the back, low at the front so it never hides the player
  const nWall = Math.round(2 * Math.PI * (R_WALL + 0.3));
  for (let k = 0; k < nWall; k++) {
    const phi = (k / nWall) * Math.PI * 2;
    if (Math.abs(phi - Math.PI) < 0.11) continue; // the door
    const x = C.x + (R_WALL + 0.3) * Math.sin(phi);
    const z = C.z - (R_WALL + 0.3) * Math.cos(phi);
    const front = z > C.z + 3;
    const hh = front ? LOW * (0.7 + rand() * 0.6) : TALL * (0.94 + rand() * 0.1);
    box(1.08, hh, 0.6, WALL[Math.floor(rand() * WALL.length)], [x, hh / 2, z], { rot: [0, -phi, 0], grad: 0.5 });
    if (!front && k % 7 === 0) {
      const cx = C.x + (R_WALL - 0.15) * Math.sin(phi);
      const cz = C.z - (R_WALL - 0.15) * Math.cos(phi);
      b.add(new THREE.CylinderGeometry(0.3, 0.34, TALL, 8), WALL[2], { pos: [cx, TALL / 2, cz], grad: 0.4 });
    }
  }
  for (const s of [-1, 1]) box(0.45, 0.9, 0.6, WALL[0], [s * 1.45, 0.45, C.z + R_WALL + 0.3]);

  // rose window at the back, above the newest memory
  const rose = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({ map: roseTexture(), toneMapped: false }));
  rose.position.set(0, 3.0, C.z - R_WALL + 0.02);
  root.add(rose);
  halo(rose, 0x7fb6ff, 6, 0.25);
  light(0, 3, C.z - R_WALL + 2.5, 0x86b4ff, 12, 12);

  // the pool of echoes at the centre
  b.add(new THREE.CylinderGeometry(2.1, 2.25, 0.5, 24), WALL[2], { pos: [C.x, 0.25, C.z], grad: 0.3 });
  b.add(new THREE.TorusGeometry(2.1, 0.12, 4, 32).rotateX(Math.PI / 2), WALL[0], { pos: [C.x, 0.5, C.z] });
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.95, 32), new THREE.MeshBasicMaterial({ map: poolTexture(), color: 0x7fb6ff, toneMapped: false, transparent: true, opacity: 0.9 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(C.x, 0.46, C.z);
  root.add(water);
  halo(water, ECHO, 6, 0.25).position.y = 0.6;
  const poolLight = light(C.x, 1.6, C.z, ECHO, 10, 12);
  const wisps = [];
  for (let k = 0; k < 6; k++) {
    const w = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: ECHO, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    w.scale.set(0.35, 0.35, 1);
    root.add(w);
    wisps.push({ w, ph: k / 6 });
  }
  updaters.push((dt, t) => {
    water.rotation.z = t * 0.08;
    poolLight.intensity = 9 + Math.sin(t * 1.3) * 1.5;
    for (const { w, ph } of wisps) {
      const p = (t * 0.18 + ph) % 1;
      const a = ph * Math.PI * 2 + t * 0.3;
      w.position.set(C.x + Math.cos(a) * 1.2 * (1 - p * 0.5), 0.6 + p * 3, C.z + Math.sin(a) * 1.2 * (1 - p * 0.5));
      w.material.opacity = Math.sin(p * Math.PI) * 0.7;
    }
  });
  colliders.push({ x: C.x, z: C.z, r: 2.3 });

  // ---------------- the memories ----------------
  // experience is listed most recent first: the first SLOTS get alcoves, the rest the shelf
  const recent = experience.map((e, i) => i).slice(0, SLOTS);
  const older = experience.map((e, i) => i).slice(SLOTS);
  const ghosts = [];

  const ghostMat = new THREE.MeshBasicMaterial({ color: ECHO, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  function makeGhost(x, z, facing, pose, { scale = 1, faint = false } = {}) {
    const fig = buildAdventurer({ pack: false, lantern: false, eyes: 0xffffff });
    const mats = [];
    fig.root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = false;
      // eyes stay solid white; everything else is see-through
      if (o.material.color && o.material.color.getHex() === 0xffffff) return;
      o.material = ghostMat.clone();
      mats.push(o.material);
    });
    fig.root.position.set(x, 0, z);
    fig.root.rotation.y = facing;
    fig.root.scale.setScalar(scale);
    root.add(fig.root);
    const aura = halo(fig.root, ECHO, 2.6, 0.22);
    aura.position.y = 1.0;
    // a cool light of its own, so the memory around the ghost can be seen
    let lamp = null;
    if (!faint) {
      lamp = new THREE.PointLight(0xbfdcff, quality === 'high' ? 7 : 5, 6, 1.3);
      lamp.position.set(x, 1.9, z);
      root.add(lamp);
    }
    const g = { fig, mats, pose, aura, lamp, faint, glow: 0, ph: rand() * 6, x, z };
    ghosts.push(g);
    return g;
  }

  // Each scene is built around (cx, cz), facing the camera: screens and boards stand at
  // the back (−z) facing +z, and the ghost works in front of them, so the memory reads
  // over its shoulder. s = +1 on the left side of the hall, −1 on the right; secondary
  // props go towards the wall (−s).
  const desk = (cx, cz, w = 1.8, c = WOOD) => {
    box(w, 0.08, 0.8, c, [cx, 0.8, cz]);
    for (const dx of [-w / 2 + 0.1, w / 2 - 0.1]) box(0.08, 0.8, 0.7, WOOD_D, [cx + dx, 0.4, cz]);
    colliders.push({ x: cx - w / 4, z: cz, r: 0.55 }, { x: cx + w / 4, z: cz, r: 0.55 });
  };
  const monitor = (x, z, w, h, tex) => {
    box(w + 0.08, h + 0.08, 0.06, DARK, [x, 0.86 + 0.25 + h / 2, z]);
    box(0.08, 0.3, 0.08, DARK, [x, 0.97, z]);
    screen(w, h, tex, x, 0.86 + 0.25 + h / 2, z + 0.035);
  };
  const scenes = {
    // desk with two monitors and a blinking server rack
    katalyse(cx, cz, s) {
      desk(cx, cz - 0.9, 2.6);
      for (const dx of [-0.55, 0.55]) monitor(cx + dx, cz - 1.15, 0.82, 0.5, codeTex());
      box(0.9, 2.0, 0.8, DARK, [cx - s * 1.7, 1.0, cz - 1.7]);
      const blink = [];
      for (let k = 0; k < 6; k++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), emissive(k % 3 ? 0x5ad1ff : 0x8fe3b0));
        led.position.set(cx - s * 1.7 - 0.15 + (k % 2) * 0.3, 0.5 + Math.floor(k / 2) * 0.5, cz - 1.29);
        root.add(led);
        blink.push(led);
      }
      updaters.push((dt, t) => blink.forEach((l, k) => (l.visible = Math.sin(t * (3 + k) + k) > -0.3)));
      colliders.push({ x: cx - s * 1.7, z: cz - 1.7, r: 0.6 });
      return { gx: cx, gz: cz - 0.1, face: Math.PI, pose: 'type' };
    },
    // a board of rising bars, a table stacked with books
    manga(cx, cz, s) {
      box(2.2, 1.7, 0.1, WOOD_D, [cx, 1.5, cz - 1.5]);
      screen(2.0, 1.5, chartTex(), cx, 1.5, cz - 1.44);
      box(1.0, 0.75, 0.8, WOOD, [cx - s * 1.6, 0.38, cz - 0.4]);
      for (let k = 0; k < 4; k++) box(0.34, 0.08, 0.25, [0x812f35, 0x405b45, 0xc6a15b, 0x34343b][k], [cx - s * 1.6, 0.8 + k * 0.08, cz - 0.4], { rot: [0, k * 0.2, 0] });
      colliders.push({ x: cx, z: cz - 1.5, r: 0.6 }, { x: cx - s * 1.6, z: cz - 0.4, r: 0.55 });
      return { gx: cx + s * 0.3, gz: cz - 0.5, face: Math.PI, pose: 'point' };
    },
    // a chalkboard of formulas and a desk of papers
    iit(cx, cz, s) {
      box(2.4, 1.5, 0.1, 0x2a2420, [cx, 1.6, cz - 1.5]);
      screen(2.2, 1.3, formulaTex(), cx, 1.6, cz - 1.44);
      box(1.1, 0.75, 0.7, WOOD, [cx - s * 1.6, 0.38, cz - 0.2]);
      for (let k = 0; k < 3; k++) box(0.3, 0.01, 0.4, PAL.parchment, [cx - s * 1.6 - 0.3 + k * 0.3, 0.77, cz - 0.2], { rot: [0, k * 0.3, 0], jitter: 0 });
      colliders.push({ x: cx, z: cz - 1.5, r: 0.6 }, { x: cx - s * 1.6, z: cz - 0.2, r: 0.5 });
      return { gx: cx - s * 0.3, gz: cz - 0.75, face: Math.PI, pose: 'write' };
    },
    // a podium in front of a projection screen; the ghost faces the visitor
    google(cx, cz, s) {
      box(2.4, 1.5, 0.08, DARK, [cx, 1.8, cz - 1.6]);
      screen(2.2, 1.3, slideTex(), cx, 1.8, cz - 1.55);
      box(0.6, 1.0, 0.5, WOOD, [cx - s * 0.9, 0.5, cz - 0.5]);
      colliders.push({ x: cx, z: cz - 1.6, r: 0.6 }, { x: cx - s * 0.9, z: cz - 0.5, r: 0.4 });
      return { gx: cx + s * 0.2, gz: cz - 0.7, face: 0, pose: 'present' };
    },
    // a laptop on a desk and a camera on a tripod
    rise(cx, cz, s) {
      desk(cx, cz - 1.0, 1.6);
      box(0.5, 0.03, 0.35, DARK, [cx, 0.86, cz - 1.0]);
      const lap = screen(0.5, 0.34, chartTex(), cx, 1.05, cz - 1.17);
      lap.rotation.x = -0.25;
      for (let k = 0; k < 3; k++) b.add(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 4), DARK, { pos: [cx - s * 1.6 + Math.cos(k * 2.1) * 0.22, 0.6, cz - 0.6 + Math.sin(k * 2.1) * 0.22], rot: [Math.sin(k * 2.1) * 0.3, 0, -Math.cos(k * 2.1) * 0.3] });
      box(0.35, 0.25, 0.3, DARK, [cx - s * 1.6, 1.35, cz - 0.6]);
      colliders.push({ x: cx - s * 1.6, z: cz - 0.6, r: 0.35 });
      return { gx: cx, gz: cz - 0.2, face: Math.PI, pose: 'type' };
    },
    // a gaming desk with a wide monitor and a glowing edge, a red chair to one side
    marvel(cx, cz, s) {
      desk(cx, cz - 1.0, 2.0, DARK);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.02), emissive(0xd76b35));
      strip.position.set(cx, 0.76, cz - 0.6);
      root.add(strip);
      monitor(cx, cz - 1.25, 1.4, 0.62, gameTex());
      box(0.6, 0.12, 0.6, 0x812f35, [cx - s * 1.3, 0.55, cz - 0.2]);
      box(0.6, 0.9, 0.12, 0x812f35, [cx - s * 1.3, 1.0, cz - 0.45]);
      colliders.push({ x: cx - s * 1.3, z: cz - 0.3, r: 0.4 });
      return { gx: cx, gz: cz - 0.2, face: Math.PI, pose: 'controller' };
    },
    // a desk with a line chart on screen and a trophy
    whiteshadows(cx, cz, s) {
      desk(cx, cz - 1.0, 1.8, WOOD_D);
      monitor(cx - 0.2, cz - 1.2, 0.9, 0.52, chartTex(true));
      b.add(new THREE.CylinderGeometry(0.12, 0.06, 0.25, 8), PAL.gold, { pos: [cx + 0.6, 1.0, cz - 1.0] });
      b.add(new THREE.CylinderGeometry(0.08, 0.1, 0.1, 8), PAL.gold, { pos: [cx + 0.6, 0.86, cz - 1.0] });
      return { gx: cx - 0.2, gz: cz - 0.2, face: Math.PI, pose: 'type' };
    },
    // a noticeboard of listings, a few chairs; the ghost faces the visitor
    dypcet(cx, cz, s) {
      box(2.0, 1.2, 0.1, WOOD, [cx, 1.5, cz - 1.5]);
      for (let k = 0; k < 5; k++) box(0.28, 0.34, 0.02, PAL.parchment, [cx - 0.7 + k * 0.35, 1.3 + (k % 2) * 0.4, cz - 1.43], { jitter: 0.03 });
      for (let k = 0; k < 2; k++) {
        box(0.42, 0.06, 0.42, WOOD, [cx - s * 1.5, 0.45, cz - 0.8 + k * 0.8]);
        box(0.42, 0.5, 0.06, WOOD_D, [cx - s * 1.5, 0.7, cz - 1.0 + k * 0.8]);
        colliders.push({ x: cx - s * 1.5, z: cz - 0.8 + k * 0.8, r: 0.3 });
      }
      colliders.push({ x: cx, z: cz - 1.5, r: 0.6 });
      return { gx: cx + s * 0.3, gz: cz - 0.7, face: 0, pose: 'present' };
    },
    // an easel with a page of wireframes
    birch(cx, cz, s) {
      for (const dx of [-0.4, 0.4]) b.add(new THREE.BoxGeometry(0.06, 2.0, 0.06), WOOD, { pos: [cx + dx, 1.0, cz - 1.1], rot: [-0.12, 0, dx * 0.25] });
      box(0.9, 1.0, 0.05, 0xe8e2d4, [cx, 1.4, cz - 1.05], { rot: [-0.12, 0, 0] });
      const page = screen(0.82, 0.92, wireTex(), cx, 1.4, cz - 1.01);
      page.rotation.x = -0.12;
      colliders.push({ x: cx, z: cz - 1.1, r: 0.45 });
      return { gx: cx + s * 0.35, gz: cz - 0.25, face: Math.PI, pose: 'draw' };
    },
    // a rail of printed shirts and a print table
    redwolf(cx, cz, s) {
      box(2.2, 0.06, 0.06, 0x55535a, [cx, 1.8, cz - 1.4]);
      for (const dx of [-1.05, 1.05]) box(0.06, 1.8, 0.06, 0x55535a, [cx + dx, 0.9, cz - 1.4]);
      const cols = [0x812f35, 0x2a2a30, 0xd8c7a0, 0x405b45, 0xc6a15b];
      for (let k = 0; k < 5; k++) {
        box(0.36, 0.6, 0.08, cols[k], [cx - 0.8 + k * 0.4, 1.45, cz - 1.4]);
        box(0.62, 0.14, 0.08, cols[k], [cx - 0.8 + k * 0.4, 1.68, cz - 1.4]);
      }
      box(1.1, 0.8, 0.7, WOOD, [cx - s * 1.7, 0.4, cz - 0.3]);
      colliders.push({ x: cx, z: cz - 1.4, r: 0.6 }, { x: cx - s * 1.7, z: cz - 0.3, r: 0.55 });
      return { gx: cx, gz: cz - 0.6, face: Math.PI, pose: 'hold' };
    },
    // a tilted drawing desk with comic panels and a lamp
    comicsense(cx, cz, s) {
      box(1.3, 0.75, 0.9, WOOD, [cx, 0.38, cz - 1.0]);
      b.add(new THREE.BoxGeometry(1.2, 0.04, 0.9), 0xe8e2d4, { pos: [cx, 0.95, cz - 1.0], rot: [0.4, 0, 0] });
      const page = screen(1.05, 0.8, comicTex(), cx, 0.98, cz - 0.98);
      page.rotation.x = -Math.PI / 2 + 0.4;
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 4), DARK, { pos: [cx - s * 0.55, 1.2, cz - 1.35] });
      const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 6), emissive(0xffd08a));
      lamp.position.set(cx - s * 0.4, 1.55, cz - 1.3);
      root.add(lamp);
      colliders.push({ x: cx, z: cz - 1.0, r: 0.65 });
      return { gx: cx, gz: cz - 0.1, face: Math.PI, pose: 'draw' };
    },
    // anything else: a writing desk
    other(cx, cz, s) {
      desk(cx, cz - 1.0, 1.4);
      box(0.4, 0.01, 0.3, PAL.parchment, [cx, 0.85, cz - 1.0], { jitter: 0 });
      return { gx: cx, gz: cz - 0.2, face: Math.PI, pose: 'write' };
    },
  };
  const sceneFor = (org) => {
    const k = org.toLowerCase().replace(/[^a-z]/g, '');
    return Object.keys(scenes).find((s) => s !== 'other' && k.includes(s)) || 'other';
  };

  // a company name, floating low in front of a scene
  const nameplate = (text, x, z) => {
    const label = textSprite(text, { color: '#e3c27f', font: '600 30px Cinzel, serif', h: 0.62 });
    label.material.depthTest = false;
    label.renderOrder = 5;
    label.position.set(x, 0.32, z);
    root.add(label);
    return label;
  };

  // Alcove angles, measured from the top of the room: the newest in the middle,
  // then alternating left and right as they get older.
  const ANGLES = [0, 0.42, 0.86, 1.38, 1.95]; // wider apart further round, where alcoves stack up on screen
  const slotAngle = (k) => (k === 0 ? 0 : (k % 2 ? -1 : 1) * ANGLES[Math.ceil(k / 2)]);
  const slotPos = (a) => ({ x: C.x + R_ARC * Math.sin(a), z: C.z - R_ARC * Math.cos(a) });

  recent.forEach((idx, k) => {
    const exp = experience[idx];
    const a = slotAngle(k);
    const { x: cx, z: cz } = slotPos(a);
    const s = a <= 0 ? 1 : -1; // secondary props go outwards
    const g = scenes[sceneFor(exp.org)](cx, cz, s);
    makeGhost(g.gx, g.gz, g.face, g.pose);
    nameplate(exp.org, cx, cz + 1.0);
    interactables.push({ id: `echo:${idx}`, x: cx + s * 0.5, z: cz + 0.55, r: 1.9, y: 2.6, label: `Talk to the echo at ${exp.org}` });
  });

  // older memories: ghosts sitting round the Freelancing table, in the next alcove round
  if (older.length) {
    const { x: tx, z: tz } = slotPos(slotAngle(SLOTS));
    const T = { x: tx - 0.6, z: tz + 0.2 };
    // round table, stools, mugs, a candle, a barrel and a hanging sign
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 16), WOOD, { pos: [T.x, 0.85, T.z] });
    b.add(new THREE.CylinderGeometry(0.12, 0.3, 0.8, 8), WOOD_D, { pos: [T.x, 0.4, T.z] });
    colliders.push({ x: T.x, z: T.z, r: 1.0 });
    const candle = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.11, 5), emissive(0xffc56b));
    box(0.08, 0.16, 0.08, 0xd8c7a0, [T.x, 0.98, T.z], { jitter: 0 });
    candle.position.set(T.x, 1.11, T.z);
    root.add(candle);
    light(T.x, 1.8, T.z + 0.4, 0xffb060, 9, 7);
    // seats spread round the back half of the table, so every ghost faces the camera
    const n = older.length;
    const seats = older.map((idx, k) => {
      const a = n === 1 ? Math.PI : Math.PI * 0.55 + (k / (n - 1)) * Math.PI * 0.9 + (n > 4 ? (k % 2) * 0.2 : 0);
      return { idx, a, x: T.x + Math.sin(a) * 1.45, z: T.z + Math.cos(a) * 1.45 };
    });
    for (const st of seats) {
      const exp = experience[st.idx];
      b.add(new THREE.CylinderGeometry(0.22, 0.25, 0.45, 8), WOOD_D, { pos: [st.x, 0.23, st.z] });
      const mx = T.x + Math.sin(st.a) * 0.6;
      const mz = T.z + Math.cos(st.a) * 0.6;
      box(0.13, 0.18, 0.13, 0x6a4a32, [mx, 0.99, mz], { jitter: 0.05 });
      box(0.1, 0.03, 0.1, 0xf2e6c4, [mx, 1.09, mz], { jitter: 0 });
      const g = makeGhost(st.x, st.z, st.a + Math.PI, 'sit', { faint: true });
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8), new THREE.MeshBasicMaterial({ color: ECHO, transparent: true, opacity: 0.6, depthWrite: false }));
      mug.position.set(0, -0.6, 0.08);
      g.fig.arms[1].add(mug);
      const label = nameplate(exp.org, st.x, st.z);
      label.position.y = 1.9;
      label.scale.multiplyScalar(0.8);
      colliders.push({ x: st.x, z: st.z, r: 0.35 });
      interactables.push({ id: `echo:${st.idx}`, x: st.x + Math.sin(st.a) * 0.7, z: st.z + Math.cos(st.a) * 0.7, r: 1.2, y: 2.6, label: `Join the echo of ${exp.org}` });
    }
    box(0.8, 1.0, 0.8, 0x553f2c, [T.x + 1.9, 0.5, T.z - 1.0], { grad: 0.3 });
    colliders.push({ x: T.x + 1.9, z: T.z - 1.0, r: 0.5 });
    // the sign: a board on a short post at the front corner of the table
    const SX = T.x - 2.7;
    const SZ = T.z + 1.1;
    box(0.12, 1.1, 0.12, WOOD_D, [SX, 0.55, SZ]);
    const sign = new THREE.Group();
    sign.position.set(SX, 1.25, SZ);
    root.add(sign);
    const boardTex = signTexture('Freelancing');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.6), new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.DoubleSide, toneMapped: false }));
    sign.add(board);
    updaters.push((dt, t) => (sign.rotation.z = Math.sin(t * 0.7) * 0.02));
    colliders.push({ x: SX, z: SZ, r: 0.25 });
  }

  // the Book of Echoes, on a lectern by the door
  const BX = -2.6;
  const BZ = C.z + R_WALL - 2.4;
  box(0.2, 1.1, 0.2, WOOD_D, [BX, 0.55, BZ]);
  box(0.9, 0.08, 0.7, WOOD, [BX, 1.15, BZ], { rot: [-0.35, 0, 0] });
  box(0.75, 0.1, 0.52, 0x3a2a40, [BX, 1.23, BZ - 0.03], { rot: [-0.35, 0, 0] });
  const pages = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.42), emissive(0xe9dcb8));
  pages.position.set(BX, 1.31, BZ - 0.05);
  pages.rotation.x = -Math.PI / 2 - 0.35;
  root.add(pages);
  halo(pages, ECHO, 1.2, 0.3);
  colliders.push({ x: BX, z: BZ, r: 0.4 });
  interactables.push({ id: 'book', x: BX + 0.5, z: BZ - 0.8, r: 1.4, y: 2.2, label: 'Open the Book of Echoes' });

  // torches either side of the door
  for (const s of [-1, 1]) {
    const tz = C.z + R_WALL - 1.0;
    const f = new Fire(root, s * 2.0, tz, { size: 0.32, light: 7, range: 10, embers: 8 });
    f.group.position.y = 1.4;
    box(0.12, 1.3, 0.12, 0x2a2420, [s * 2.0, 0.65, tz]);
    updaters.push((dt) => f.update(dt));
    colliders.push({ x: s * 2.0, z: tz, r: 0.25 });
  }

  root.add(b.build(flatMat()));

  const motes = new Ash(scene, quality === 'high' ? 160 : 80, 24);
  motes.points.material.color.set(0x9fc4e8);
  motes.points.material.opacity = 0.4;

  // ---------------- ghost animation ----------------
  function animateGhost(g, t, dt) {
    const r = g.fig;
    const p = t + g.ph;
    r.root.position.y = 0.08 + Math.sin(p * 1.4) * 0.06; // drifting just above the floor
    r.legs.forEach((l, i) => (l.rotation.x = Math.sin(p * 0.8 + i) * 0.05));
    switch (g.pose) {
      case 'type':
        r.arms[0].rotation.x = -1.1 + Math.sin(p * 14) * 0.06;
        r.arms[1].rotation.x = -1.1 + Math.cos(p * 13) * 0.06;
        r.head.rotation.x = 0.15;
        break;
      case 'point':
        r.arms[1].rotation.x = -1.5 + Math.sin(p * 0.9) * 0.15;
        r.arms[0].rotation.x = -0.2;
        r.head.rotation.y = Math.sin(p * 0.5) * 0.2;
        break;
      case 'write':
        r.arms[1].rotation.x = -1.7 + Math.sin(p * 3) * 0.12;
        r.arms[1].rotation.z = Math.sin(p * 1.5) * 0.2;
        break;
      case 'present':
        r.arms[1].rotation.x = -0.9 + Math.sin(p * 1.6) * 0.35;
        r.arms[0].rotation.x = -0.6 + Math.cos(p * 1.3) * 0.2;
        r.head.rotation.y = Math.sin(p * 0.7) * 0.35;
        break;
      case 'controller':
        r.arms[0].rotation.x = -1.0 + Math.sin(p * 9) * 0.04;
        r.arms[1].rotation.x = -1.0 + Math.cos(p * 8) * 0.04;
        r.body.rotation.x = 0.12;
        break;
      case 'draw':
        r.arms[1].rotation.x = -1.2 + Math.sin(p * 2.2) * 0.12;
        r.arms[1].rotation.z = Math.cos(p * 2.2) * 0.12;
        r.head.rotation.x = 0.25;
        break;
      case 'hold':
        r.arms[0].rotation.x = -1.0;
        r.arms[1].rotation.x = -1.0;
        r.body.rotation.y = Math.sin(p * 0.6) * 0.15;
        break;
      case 'sit': {
        // seated on a stool, lifting a mug now and then
        r.root.position.y = -0.3;
        r.legs.forEach((l) => (l.rotation.x = -1.45));
        const sip = Math.max(0, Math.sin(p * 0.55)) ** 6;
        r.arms[1].rotation.x = -0.9 - sip * 1.1;
        r.arms[0].rotation.x = -0.7;
        r.head.rotation.x = 0.1 - sip * 0.35;
        r.head.rotation.y = Math.sin(p * 0.3) * 0.3 * (1 - sip);
        break;
      }
    }
    // ghosts brighten as the visitor comes near
    const o = (g.faint ? 0.22 : 0.3) + g.glow * 0.35 + Math.sin(p * 3.1) * 0.04;
    for (const m of g.mats) m.opacity = o;
    g.aura.material.opacity = (g.faint ? 0.08 : 0.15) + g.glow * 0.35;
    if (g.lamp) g.lamp.intensity = (quality === 'high' ? 6 : 4) + g.glow * 5;
  }

  // ---------------- walk test ----------------
  const PR = 0.32;
  function walkable(wx, wz) {
    const { x, z } = toLocal(wx, wz);
    if (Math.hypot(x - C.x, z - C.z) > R_WALL - 0.3 - PR && !inRect(x, z, DOOR, PR)) return false;
    for (const c of colliders) {
      const dx = c.x - x;
      const dz = c.z - z;
      const rr = c.r + PR;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
    return true;
  }

  for (const it of interactables) Object.assign(it, toWorld(it.x, it.z));
  const exit = toWorld(0, C.z + R_WALL + 1.4);
  const spawn = toWorld(0, C.z + R_WALL - 1.4);

  return {
    name: 'The Hall of Echoes',
    interactables,
    updaters,
    walkable,
    exits: [{ to: 'camp', x: exit.x, z: exit.z, r: 0.6 }],
    spawn: { x: spawn.x, z: spawn.z, heading: Math.atan2(-Math.SQRT1_2, -Math.SQRT1_2) },
    ambient: motes,
    clamp: (t) => {
      const l = toLocal(t.x, t.z);
      const w = toWorld(THREE.MathUtils.clamp(l.x, -4, 4), THREE.MathUtils.clamp(l.z, C.z - 6.5, C.z + 8));
      t.x = w.x;
      t.z = w.z;
    },
    tick(dt, t, player, target, motion) {
      moon.position.set(target.x + 10, 24, target.z + 12);
      moon.target.position.copy(target);
      if (motion) motes.update(dt, player.x, player.z);
      const p = toLocal(player.x, player.z);
      for (const g of ghosts) {
        const want = Math.hypot(g.x - p.x, g.z - p.z) < (g.faint ? 2.2 : 3.4) ? 1 : 0;
        g.glow += (want - g.glow) * Math.min(1, dt * 4);
        animateGhost(g, t, dt);
      }
    },
  };
}

// ---------------- canvas textures ----------------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let seed = 7;
const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function codeTex() {
  return canvasTex(160, 100, (g, w, h) => {
    g.fillStyle = '#0d1520';
    g.fillRect(0, 0, w, h);
    const cols = ['#5ad1ff', '#8fe3b0', '#c6a15b', '#d8c7a0'];
    for (let y = 8; y < h - 4; y += 9) {
      let x = 8 + Math.floor(r() * 3) * 10;
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const len = 10 + r() * 40;
        g.fillStyle = cols[Math.floor(r() * cols.length)];
        g.fillRect(x, y, len, 4);
        x += len + 6;
      }
    }
  });
}

function chartTex(line = false) {
  return canvasTex(200, 140, (g, w, h) => {
    g.fillStyle = line ? '#0f1a14' : '#1a1712';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(216,199,160,0.25)';
    for (let y = 20; y < h; y += 24) {
      g.beginPath();
      g.moveTo(10, y);
      g.lineTo(w - 10, y);
      g.stroke();
    }
    const vals = [0.3, 0.45, 0.4, 0.6, 0.55, 0.75, 0.85];
    if (line) {
      g.strokeStyle = '#8fe3b0';
      g.lineWidth = 4;
      g.beginPath();
      vals.forEach((v, i) => g.lineTo(18 + i * 27, h - 14 - v * (h - 30)));
      g.stroke();
    } else {
      vals.forEach((v, i) => {
        g.fillStyle = i % 2 ? '#c6a15b' : '#d76b35';
        g.fillRect(16 + i * 26, h - 12 - v * (h - 30), 18, v * (h - 30));
      });
    }
  });
}

function formulaTex() {
  return canvasTex(220, 130, (g, w, h) => {
    g.fillStyle = '#1d2a24';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(240,240,230,0.85)';
    g.font = 'italic 16px Georgia, serif';
    ['μ = Σx / n', 'σ² = Σ(x − μ)² / n', 'p < 0.05', 'F1 = 2PR / (P + R)'].forEach((t, i) => g.fillText(t, 12 + (i % 2) * 16, 26 + i * 27));
  });
}

function slideTex() {
  return canvasTex(220, 130, (g, w, h) => {
    g.fillStyle = '#e9e4d8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#34343b';
    g.fillRect(14, 16, 120, 12);
    g.fillStyle = '#7a7a82';
    for (let i = 0; i < 4; i++) g.fillRect(22, 44 + i * 18, 70 + ((i * 29) % 50), 6);
    g.fillStyle = '#c6a15b';
    g.beginPath();
    g.arc(170, 78, 26, 0, Math.PI * 2);
    g.fill();
  });
}

function gameTex() {
  return canvasTex(220, 110, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#2b3550');
    sky.addColorStop(1, '#d76b35');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#141418';
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) g.lineTo(x, h * 0.65 - Math.sin(x * 0.05) * 12);
    g.lineTo(w, h);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(w / 2, h / 2, 6, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#8fe3b0';
    g.fillRect(10, 10, 60, 6);
  });
}

function wireTex() {
  return canvasTex(140, 160, (g, w, h) => {
    g.fillStyle = '#efe9dc';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a3a44';
    g.lineWidth = 2;
    g.strokeRect(10, 10, w - 20, 20);
    g.strokeRect(10, 38, w - 20, 50);
    g.beginPath();
    g.moveTo(10, 38);
    g.lineTo(w - 10, 88);
    g.moveTo(w - 10, 38);
    g.lineTo(10, 88);
    g.stroke();
    for (let i = 0; i < 3; i++) g.strokeRect(10 + i * 42, 98, 36, 50);
  });
}

function comicTex() {
  return canvasTex(180, 140, (g, w, h) => {
    g.fillStyle = '#f2ecdf';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1c1c20';
    g.lineWidth = 3;
    g.strokeRect(8, 8, 76, 58);
    g.strokeRect(92, 8, 80, 58);
    g.strokeRect(8, 74, 164, 58);
    g.fillStyle = '#c6a15b';
    g.beginPath();
    g.arc(46, 40, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#812f35';
    g.fillRect(110, 30, 40, 28);
    g.fillStyle = '#fff';
    g.strokeStyle = '#1c1c20';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(120, 96, 34, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  });
}

function signTexture(text) {
  return canvasTex(256, 90, (g, w, h) => {
    g.fillStyle = '#6a5038';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a2018';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#e3c27f';
    g.font = '700 40px Cinzel, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

function poolTexture() {
  return canvasTex(256, 256, (g) => {
    const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grad.addColorStop(0, '#dff1ff');
    grad.addColorStop(0.5, '#4f7fb8');
    grad.addColorStop(1, '#14223a');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(230,245,255,0.45)';
    g.lineWidth = 3;
    for (const r of [30, 58, 86, 112]) {
      g.beginPath();
      g.arc(128, 128, r, 0.3, Math.PI * 1.6);
      g.stroke();
    }
  });
}

function roseTexture() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#0b1626';
    g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    const cols = ['#3d6fb0', '#6fa0d8', '#8a3e52', '#c6a15b'];
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i / 12) * Math.PI * 2);
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.ellipse(0, -72, 20, 46, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#c6a15b';
    g.beginPath();
    g.arc(0, 0, 26, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#141414';
    g.lineWidth = 6;
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i / 12) * Math.PI * 2 + Math.PI / 12);
      g.beginPath();
      g.moveTo(0, -26);
      g.lineTo(0, -124);
      g.stroke();
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, 124, 0, Math.PI * 2);
    g.stroke();
  });
}
