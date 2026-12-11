// The Eternal Gate (PRD 4.6): a moonlit plaza at the edge of the kingdom, in front of
// a vast castle gate. The guardian carries the developer's contact details; the gate
// itself swings open at the end of the journey.
// Built in screen-aligned local coordinates (x right, z down the screen) inside a group
// turned 45°, like the interiors.
import * as THREE from 'three';
import { Batch, flatMat, rng, PAL, glowTexture } from './geo.js';
import * as P from './props.js';
import { Fire, Ash, Mist } from './effects.js';
import { makeGuardianKnight, bustFor } from './characters.js';
import { state, save } from '../game/state.js';
import { trialCleared } from '../game/build.js';

const PLAZA = [-8, -9, 8, 6];
const ROAD = [-1.3, PLAZA[3] - 1.5, 1.3, PLAZA[3] + 3];
const STONE = [0x55555c, 0x4c4c53, 0x5d5c62, 0x46464c];
const WALL = [0x4a4a52, 0x42424a, 0x56555c];

const inRect = (x, z, r, pad = 0) => x > r[0] + pad && x < r[2] - pad && z > r[1] + pad && z < r[3] - pad;

export function buildGate(scene, { quality = 'high' } = {}) {
  const rand = rng(1212);
  const b = new Batch(81);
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

  // ---------------- light: moonlit night ----------------
  scene.add(new THREE.HemisphereLight(0x6a78a0, 0x22201c, 2.0));
  const moon = new THREE.DirectionalLight(0xb4c4e8, 1.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);

  // ---------------- ground: a stone plaza on a cliff top ----------------
  const base = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshBasicMaterial({ color: 0x0a0b10 }));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.6;
  scene.add(base);
  const tile = new THREE.BoxGeometry(0.97, 0.3, 0.97);
  for (let x = PLAZA[0] - 2.5; x <= PLAZA[2] + 2.5; x += 1)
    for (let z = PLAZA[1] + 0.5; z < PLAZA[3] + 3; z += 1) {
      const inside = x > PLAZA[0] && x < PLAZA[2];
      if (!inside && z > PLAZA[3]) continue;
      // flagstones in the plaza, broken cliff-edge rock outside it
      if (inside || rand() < 0.65) b.add(tile, inside ? STONE[Math.floor(rand() * STONE.length)] : 0x3a3a3e, { pos: [x, -0.15 + (inside ? rand() * 0.03 : -0.05 - rand() * 0.2), z], rot: [0, (rand() - 0.5) * 0.05, 0], jitter: 0.06 });
    }
  for (let z = PLAZA[3]; z < ROAD[3]; z += 1) for (let x = -1; x <= 1; x += 1) b.add(tile, 0x4d4134, { pos: [x, -0.16, z + 0.5], jitter: 0.08 });
  // a ring of runes in the middle of the plaza
  b.add(new THREE.TorusGeometry(3.2, 0.08, 4, 48).rotateX(Math.PI / 2), 0x6a6a72, { pos: [0, 0.01, -1.5] });
  b.add(new THREE.TorusGeometry(2.4, 0.05, 4, 48).rotateX(Math.PI / 2), 0x6a6a72, { pos: [0, 0.01, -1.5] });
  // low parapets along the sides, with gaps of sheer drop beyond
  for (const side of [-1, 1]) {
    for (let z = PLAZA[1] + 3.5; z < PLAZA[3] - 0.5; z += 1.05) {
      const h = 0.6 + rand() * 0.25;
      box(0.5, h, 1.0, WALL[Math.floor(rand() * WALL.length)], [side * (PLAZA[2] + 0.25), h / 2, z], { grad: 0.4 });
    }
    for (let z = PLAZA[1] + 4; z < PLAZA[3]; z += 3.5) {
      b.add(new THREE.CylinderGeometry(0.28, 0.32, 1.3, 8), WALL[2], { pos: [side * (PLAZA[2] + 0.25), 0.65, z] });
    }
  }
  // rocks and dead grass at the cliff edges
  for (let i = 0; i < 26; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = side * (PLAZA[2] + 1 + rand() * 2.5);
    const z = PLAZA[1] + rand() * (PLAZA[3] - PLAZA[1] + 2);
    if (rand() < 0.5) P.rock(b, x, z, 0.6 + rand() * 0.8, rand, 0x3e3e44);
    else P.grassTuft(b, x, z, 0.8, rand);
  }

  // ---------------- the Eternal Gate ----------------
  const GZ = PLAZA[1] + 0.6;
  // two great towers
  for (const s of [-1, 1]) {
    const tx = s * 5;
    b.add(new THREE.CylinderGeometry(2.0, 2.3, 10, 10), WALL[0], { pos: [tx, 5, GZ - 0.6], grad: 0.5 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      box(0.6, 0.8, 0.6, WALL[1], [tx + Math.cos(a) * 1.95, 10.4, GZ - 0.6 + Math.sin(a) * 1.95]);
    }
    b.add(new THREE.ConeGeometry(2.4, 3.2, 10), 0x2a2530, { pos: [tx, 12.2, GZ - 0.6] });
    // a lit window and a long banner
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.8), emissive(0xffc070));
    w.position.set(tx, 7.4, GZ - 0.6 + 2.14);
    root.add(w);
    box(1.0, 3.2, 0.05, PAL.blood, [tx, 4.6, GZ - 0.6 + 2.2], { grad: 0.3 });
    box(1.15, 0.1, 0.12, PAL.gold, [tx, 6.25, GZ - 0.6 + 2.22]);
    b.add(new THREE.ConeGeometry(0.5, 0.5, 3), PAL.blood, { pos: [tx, 2.75, GZ - 0.6 + 2.2], rot: [0, 0, Math.PI], scale: [1, 1, 0.1] });
    colliders.push({ x: tx, z: GZ - 0.6, r: 2.4 });
  }
  // the wall and arch between them
  box(6.4, 2.4, 1.6, WALL[2], [0, 8.6, GZ - 0.4], { grad: 0.3 });
  for (let k = 0; k < 6; k++) box(0.6, 0.7, 0.6, WALL[1], [-2.6 + k * 1.04, 10.15, GZ + 0.2]);
  for (const s of [-1, 1]) box(0.8, 7.4, 1.8, WALL[1], [s * 3.1, 3.7, GZ - 0.4], { grad: 0.4 });
  box(5.4, 0.6, 1.9, WALL[0], [0, 7.7, GZ - 0.4]);
  // light beyond the gate (seen when it opens) and the two great doors
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 7.2), new THREE.MeshBasicMaterial({ map: beyondTexture(), toneMapped: false }));
  beyond.position.set(0, 3.7, GZ - 1.0);
  root.add(beyond);
  const doors = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(s * 2.65, 0, GZ - 0.2);
    root.add(hinge);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 7.2, 0.3), new THREE.MeshLambertMaterial({ color: 0x3a2a1e, flatShading: true }));
    leaf.position.set(-s * 1.3, 3.6, 0);
    leaf.castShadow = true;
    hinge.add(leaf);
    for (let k = 0; k < 4; k++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.34), new THREE.MeshLambertMaterial({ color: 0x55535a, flatShading: true }));
      band.position.set(-s * 1.3, 1 + k * 1.75, 0);
      hinge.add(band);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 16), new THREE.MeshLambertMaterial({ color: PAL.gold }));
    ring.position.set(-s * 2.2, 3.2, 0.2);
    hinge.add(ring);
    return { hinge, s };
  });
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7.0, 0.4), emissive(0xffe2a8));
  seam.position.set(0, 3.6, GZ - 0.2);
  root.add(seam);
  const seamHalo = halo(seam, 0xffd08a, 4, 0.35);
  const gateLight = light(0, 3.5, GZ + 1.6, 0xffd9a0, 6, 14);
  colliders.push({ x: -1.5, z: GZ - 0.2, r: 1.2 }, { x: 0, z: GZ - 0.2, r: 1.2 }, { x: 1.5, z: GZ - 0.2, r: 1.2 }, { x: -3.1, z: GZ - 0.4, r: 1 }, { x: 3.1, z: GZ - 0.4, r: 1 });
  // steps up to the doors
  for (let k = 0; k < 3; k++) box(6 - k * 0.6, 0.12, 0.6, STONE[k], [0, 0.06 + k * 0.12, GZ + 1.6 - k * 0.5]);

  // once pushed open, the gate stays open (even after a reload)
  let opening = !!state.gateOpened;
  let openT = opening ? 1 : 0; // 0 = shut, 1 = wide open
  updaters.push((dt, t) => {
    if (opening) openT = Math.min(1, openT + dt * 0.35);
    const e = openT * openT * (3 - 2 * openT);
    for (const d of doors) d.hinge.rotation.y = -d.s * e * 1.35;
    seam.visible = openT < 0.05;
    seamHalo.material.opacity = 0.3 + Math.sin(t * 1.2) * 0.08;
    gateLight.intensity = 6 + e * 30 + Math.sin(t * 1.1) * 0.8;
    beyond.material.color.setScalar(0.6 + e * 0.6);
  });

  // ---------------- braziers ----------------
  for (const s of [-1, 1]) {
    const bx = s * 4.2;
    const bz = 1.2;
    b.add(new THREE.CylinderGeometry(0.35, 0.25, 0.9, 8), 0x3a3836, { pos: [bx, 0.45, bz] });
    b.add(new THREE.CylinderGeometry(0.6, 0.4, 0.3, 10), 0x2a2826, { pos: [bx, 1.0, bz] });
    const f = new Fire(root, bx, bz, { size: 0.55, light: 12, range: 12, embers: 24 });
    f.group.position.y = 1.15;
    updaters.push((dt) => f.update(dt));
    colliders.push({ x: bx, z: bz, r: 0.6 });
  }

  // ---------------- the guardian ----------------
  const GX = 2.4;
  const GZ2 = GZ + 3.4;
  const guard = makeGuardianKnight(); // model, war hammer and tower shield: characters.js
  guard.root.position.set(GX, 0, GZ2);
  guard.root.rotation.y = -0.35;
  guard.root.scale.setScalar(1.25);
  root.add(guard.root);
  colliders.push({ x: GX, z: GZ2, r: 0.6 });
  updaters.push((dt, t) => {
    guard.arms[0].rotation.x = -0.25; // hammer hand
    guard.arms[1].rotation.x = -0.5; // shield arm
    guard.torso.scale.y = 1 + Math.sin(t * 1.5) * 0.01;
    guard.head.rotation.y = Math.sin(t * 0.35) * 0.25;
  });
  light(GX, 2.8, GZ2 + 1.2, 0x9fd4ff, 5, 6);
  interactables.push({ id: 'guardian', x: GX - 0.4, z: GZ2 + 1.1, r: 1.9, y: 3.2, label: 'Speak to the Guardian', bust: bustFor('guardian', guard) });
  // the Tablet of Small Secrets: a rune-cut slab beside the Guardian, only once the Last Watch is won
  {
    const TX = GX + 1.9;
    const TZ = GZ2 + 0.6;
    const tab = new THREE.Group();
    tab.position.set(TX, 0, TZ);
    tab.rotation.y = -0.5;
    root.add(tab);
    const stoneM = new THREE.MeshLambertMaterial({ color: 0x8a867c, flatShading: true });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 0.7), new THREE.MeshLambertMaterial({ color: 0x5d5a55, flatShading: true }));
    base.position.y = 0.12;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.5, 0.22), stoneM);
    slab.position.y = 1.0;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.22, 10, 1, false, 0, Math.PI), stoneM);
    top.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    top.position.y = 1.75;
    for (const m of [base, slab, top]) {
      m.castShadow = true;
      tab.add(m);
    }
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0.8, toneMapped: false });
    for (let k = 0; k < 6; k++) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.55 - (k % 3) * 0.12, 0.04, 0.02), runeMat);
      r.position.set(-0.05 + (k % 2) * 0.06, 0.55 + k * 0.17, 0.12);
      tab.add(r);
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.17, 8), runeMat);
    ring.position.set(0, 1.72, 0.12);
    tab.add(ring);
    const tabGlow = halo(tab, 0xffc98a, 2.2, 0.25);
    tabGlow.position.set(0, 1.1, 0.3);
    const tabCol = { x: TX, z: TZ, r: 0 };
    colliders.push(tabCol);
    const tabIt = { id: 'tablet', x: TX - 0.3, z: TZ + 0.9, r: 0, y: 2.2, label: 'Read the stone tablet' };
    interactables.push(tabIt);
    updaters.push((dt, t) => {
      const shown = trialCleared('gate');
      tab.visible = shown;
      tabCol.r = shown ? 0.6 : 0;
      tabIt.r = shown ? 1.6 : 0;
      if (shown) {
        runeMat.opacity = 0.6 + Math.sin(t * 1.4) * 0.25;
        tabGlow.material.opacity = 0.18 + Math.sin(t * 1.4) * 0.08;
      }
    });
  }
  const gateIt = { id: 'gate', x: -0.6, z: GZ + 2.6, r: 1.6, y: 4.0, label: 'Push open the Eternal Gate' };
  interactables.push(gateIt);
  updaters.push(() => (gateIt.label = opening ? 'Look beyond the Eternal Gate' : 'Push open the Eternal Gate'));

  // the road back to the camp, at the bottom
  for (const s of [-1, 1]) box(0.3, 1.3, 0.3, 0x3a2e24, [s * 1.8, 0.65, PLAZA[3] - 0.2]);

  root.add(b.build(flatMat()));

  const ash = new Ash(scene, quality === 'high' ? 200 : 100, 28);
  ash.points.material.color.set(0xc8d0e0);
  ash.points.material.opacity = 0.45;
  const mistSpots = [-1, 1].flatMap((s) => [-6, 0, 5].map((z) => ({ ...toWorld(s * 10.5, z), s: 9, o: 0.25 })));
  const mist = new Mist(scene, mistSpots);
  updaters.push((dt) => mist.update(dt));

  // ---------------- walk test ----------------
  const PR = 0.32;
  function walkable(wx, wz) {
    const { x, z } = toLocal(wx, wz);
    if (!inRect(x, z, PLAZA, PR) && !inRect(x, z, ROAD, PR)) return false;
    for (const c of colliders) {
      const dx = c.x - x;
      const dz = c.z - z;
      const rr = c.r + PR;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
    return true;
  }

  for (const it of interactables) Object.assign(it, toWorld(it.x, it.z));
  const exit = toWorld(0, PLAZA[3] + 2.2);
  const spawn = toWorld(0, PLAZA[3] - 0.6);

  return {
    name: 'The Eternal Gate',
    interactables,
    updaters,
    walkable,
    exits: [{ to: 'camp', x: exit.x, z: exit.z, r: 0.7 }],
    spawn: { x: spawn.x, z: spawn.z, heading: Math.atan2(-Math.SQRT1_2, -Math.SQRT1_2) },
    ambient: ash,
    openGate() {
      opening = true;
      state.gateOpened = true;
      save();
    },
    get gateOpen() {
      return opening;
    },
    clamp: (t) => {
      const l = toLocal(t.x, t.z);
      const w = toWorld(THREE.MathUtils.clamp(l.x, -2, 2), THREE.MathUtils.clamp(l.z, -6.5, 2));
      t.x = w.x;
      t.z = w.z;
    },
    tick(dt, t, player, target, motion) {
      moon.position.set(target.x - 12, 26, target.z + 4);
      moon.target.position.copy(target);
      if (motion) ash.update(dt, player.x, player.z);
    },
  };
}

// a glowing sky and distant hills beyond the doors
function beyondTexture() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 224;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, '#f6e3b4');
  sky.addColorStop(0.55, '#e8a868');
  sky.addColorStop(1, '#6a4a5a');
  g.fillStyle = sky;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(255,250,235,0.9)';
  g.beginPath();
  g.arc(c.width / 2, 120, 26, 0, Math.PI * 2);
  g.fill();
  for (let k = 0; k < 3; k++) {
    g.fillStyle = ['#7a5a62', '#5a4250', '#3a2c38'][k];
    g.beginPath();
    g.moveTo(0, c.height);
    for (let x = 0; x <= c.width; x += 8) g.lineTo(x, 150 + k * 22 - Math.sin(x * 0.05 + k * 2) * 10);
    g.lineTo(c.width, c.height);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
