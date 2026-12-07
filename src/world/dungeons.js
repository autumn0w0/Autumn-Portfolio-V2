// The Forgotten Dungeons (PRD 4.4): an entry hall and one chamber per project.
// The whole dungeon is built in screen-aligned local coordinates (x to the right,
// z down the screen) inside a group turned 45°, so every corridor runs straight
// up, down, left or right and the arrow keys lead through the doorways.
// Walls at the top and sides are tall; walls at the bottom stay low so they never
// hide the player.
import * as THREE from 'three';
import { Batch, flatMat, rng, PAL, glowTexture } from './geo.js';
import * as P from './props.js';
import { Fire, Ash } from './effects.js';
import { projects } from '../content.js';

const TALL = 2.7;
const LOW = 0.55;
const FLOOR = [0x3b3936, 0x35332f, 0x413d38, 0x2f2d2a];
const WALL = [0x4b4844, 0x423f3b, 0x55514b];

// Rects are [x0, z0, x1, z1].
const ROOMS = {
  hall: [-5, -5, 5, 5],
  rala: [-18.5, -4.5, -9.5, 4.5],
  pulseboard: [-4.5, -18.5, 4.5, -9.5],
  pneumonia: [-18.5, -18.5, -9.5, -9.5],
  botsmith: [9.5, -4.5, 18.5, 4.5],
  warden: [9.5, -18.5, 18.5, -9.5],
  deepfake: [-4.5, -32.5, 4.5, -23.5],
  kravings: [-18.5, -32.5, -9.5, -23.5],
};
const CORRIDORS = [
  { r: [-9.5, -1.2, -5, 1.2], axis: 'x' }, // hall → rala
  { r: [-1.2, -9.5, 1.2, -5], axis: 'z' }, // hall → pulseboard
  { r: [-15.2, -9.5, -12.8, -4.5], axis: 'z' }, // rala → pneumonia
  { r: [-9.5, -15.2, -4.5, -12.8], axis: 'x' }, // pulseboard → pneumonia
  { r: [5, -1.2, 9.5, 1.2], axis: 'x' }, // hall → botsmith
  { r: [4.5, -15.2, 9.5, -12.8], axis: 'x' }, // pulseboard → warden
  { r: [-1.2, -23.5, 1.2, -18.5], axis: 'z' }, // pulseboard → deepfake
  { r: [-9.5, -29.2, -4.5, -26.8], axis: 'x' }, // deepfake → kravings
];

const center = (r) => ({ x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2 });
const inRect = (x, z, r, pad = 0) => x > r[0] + pad && x < r[2] - pad && z > r[1] + pad && z < r[3] - pad;

export function buildDungeons(scene, { quality = 'high' } = {}) {
  const rand = rng(77);
  const b = new Batch(31);
  const colliders = [];
  const interactables = [];
  const updaters = [];
  const addCol = (l) => colliders.push(...l);

  const root = new THREE.Group();
  root.rotation.y = Math.PI / 4;
  scene.add(root);
  const toWorld = (x, z) => ({ x: (x + z) * Math.SQRT1_2, z: (z - x) * Math.SQRT1_2 });
  const toLocal = (x, z) => ({ x: (x - z) * Math.SQRT1_2, z: (x + z) * Math.SQRT1_2 });

  // ---------------- light ----------------
  scene.add(new THREE.HemisphereLight(0x55608a, 0x2a2018, 2.1));
  // cold light falling down the stairs from the world above, and a warm glow in the hall
  const daylight = new THREE.PointLight(0xa9b8dc, 16, 12, 1.4);
  daylight.position.set(0, 3.2, 6.2);
  root.add(daylight);
  const hallGlow = new THREE.PointLight(0xc6a15b, 9, 12, 1.5);
  hallGlow.position.set(0, 2.6, 0);
  root.add(hallGlow);
  const shaft = new THREE.DirectionalLight(0x9aa8d0, 0.55);
  shaft.position.set(10, 24, 12);
  shaft.castShadow = true;
  shaft.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  Object.assign(shaft.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 });
  shaft.shadow.bias = -0.0008;
  shaft.shadow.normalBias = 0.03;
  scene.add(shaft, shaft.target);

  // ---------------- floor ----------------
  const base = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: 0x060607 }));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.25;
  scene.add(base);

  const tile = new THREE.BoxGeometry(0.97, 0.2, 0.97);
  const tiled = (r) => {
    for (let x = r[0] + 0.5; x < r[2]; x += 1)
      for (let z = r[1] + 0.5; z < r[3]; z += 1) {
        if (rand() < 0.04) continue; // a missing stone here and there
        b.add(tile, FLOOR[Math.floor(rand() * FLOOR.length)], {
          pos: [x, -0.1 + rand() * 0.035, z],
          rot: [(rand() - 0.5) * 0.02, (rand() - 0.5) * 0.04, (rand() - 0.5) * 0.02],
          jitter: 0.05,
        });
      }
  };
  Object.values(ROOMS).forEach(tiled);
  CORRIDORS.forEach((c) => tiled(c.r));

  // ---------------- walls ----------------
  const block = (x, z, w, d, h, c) => b.add(new THREE.BoxGeometry(w, h, d), c, { pos: [x, h / 2, z], grad: 0.5, jitter: 0.07 });

  // A wall along x (z fixed) or along z (x fixed), skipping openings.
  function wallLine(axis, fixed, from, to, h, openings) {
    for (let a = from; a < to - 0.01; a += 1) {
      const mid = a + 0.5;
      if (openings.some(([o0, o1]) => mid > o0 && mid < o1)) continue;
      const hh = h === TALL ? h * (0.88 + rand() * 0.18) : h * (0.7 + rand() * 0.6);
      const c = WALL[Math.floor(rand() * WALL.length)];
      if (axis === 'x') block(mid, fixed, 1.02, 0.55, hh, c);
      else block(fixed, mid, 0.55, 1.02, hh, c);
      if (h === TALL && rand() < 0.25) {
        // a jutting stone
        if (axis === 'x') block(mid, fixed + 0.3, 0.5, 0.2, 0.3, WALL[2]);
        else block(fixed + 0.3, mid, 0.2, 0.5, 0.3, WALL[2]);
      }
    }
  }
  const openingsOn = (axis, fixed, rect) => {
    const out = [];
    for (const c of CORRIDORS) {
      const r = c.r;
      if (axis === 'x' && (Math.abs(r[1] - fixed) < 0.01 || Math.abs(r[3] - fixed) < 0.01) && r[0] < rect[2] && r[2] > rect[0]) out.push([r[0], r[2]]);
      if (axis === 'z' && (Math.abs(r[0] - fixed) < 0.01 || Math.abs(r[2] - fixed) < 0.01) && r[1] < rect[3] && r[3] > rect[1]) out.push([r[1], r[3]]);
    }
    return out;
  };
  for (const r of Object.values(ROOMS)) {
    wallLine('x', r[1] - 0.27, r[0], r[2], TALL, openingsOn('x', r[1], r)); // far
    wallLine('z', r[0] - 0.27, r[1], r[3], TALL, openingsOn('z', r[0], r)); // side
    const bottomOpen = openingsOn('x', r[3], r);
    if (r === ROOMS.hall) bottomOpen.push([-1.3, 1.3]); // the stairs
    wallLine('x', r[3] + 0.27, r[0], r[2], LOW, bottomOpen); // near
    wallLine('z', r[2] + 0.27, r[1], r[3], TALL, openingsOn('z', r[2], r)); // side
    // corner pillars
    for (const [x, z, h] of [
      [r[0] - 0.27, r[1] - 0.27, TALL + 0.4],
      [r[2] + 0.27, r[1] - 0.27, TALL + 0.4],
      [r[0] - 0.27, r[3] + 0.27, LOW + 0.3],
      [r[2] + 0.27, r[3] + 0.27, LOW + 0.3],
    ])
      block(x, z, 0.85, 0.85, h, WALL[0]);
  }
  for (const c of CORRIDORS) {
    const r = c.r;
    if (c.axis === 'x') {
      wallLine('x', r[1] - 0.27, r[0], r[2], TALL, []);
      wallLine('x', r[3] + 0.27, r[0], r[2], LOW, []);
    } else {
      wallLine('z', r[0] - 0.27, r[1], r[3], TALL, []);
      wallLine('z', r[2] + 0.27, r[1], r[3], TALL, []);
    }
  }

  // Torches fixed to far walls
  const torch = (x, z, dx, dz) => {
    b.add(new THREE.BoxGeometry(0.16, 0.5, 0.16), 0x2a2420, { pos: [x + dx * 0.15, 1.6, z + dz * 0.15] });
    const f = new Fire(root, x + dx * 0.32, z + dz * 0.32, { size: 0.3, light: 8, range: 11, embers: 8 });
    f.group.position.y = 1.85;
    updaters.push((dt) => f.update(dt));
  };

  // ---------------- entry hall ----------------
  const H = ROOMS.hall;
  // stairs rising out of the bottom of the hall, back towards the camp
  for (let i = 0; i < 6; i++) {
    const h = 0.22 + i * 0.3;
    b.add(new THREE.BoxGeometry(2.4, h, 0.6), WALL[i % 3], { pos: [0, h / 2, 4.4 + i * 0.55], grad: 0.3 });
  }
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.4, 2.0, 3.6), WALL[0], { pos: [s * 1.45, 1.0, 6.0], grad: 0.4 });
  interactables.push({ id: 'exit:camp', x: 0, z: 3.4, r: 1.6, y: 2.2, label: 'Climb back to the Ashen Camp' });

  // the chamber index: a standing tablet in the far corner
  const tab = { x: -2.6, z: -4.1 };
  b.add(new THREE.BoxGeometry(1.6, 2.1, 0.32), 0x5a554e, { pos: [tab.x, 1.05, tab.z], grad: 0.4 });
  b.add(new THREE.BoxGeometry(2.0, 0.3, 0.7), WALL[0], { pos: [tab.x, 0.15, tab.z] });
  const runes = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), new THREE.MeshBasicMaterial({ map: tabletTexture(), transparent: true, toneMapped: false }));
  runes.position.set(tab.x, 1.1, tab.z + 0.17);
  root.add(runes);
  addCol([{ x: tab.x, z: tab.z, r: 0.9 }]);
  interactables.push({ id: 'index', x: tab.x, z: tab.z, r: 2.7, y: 2.7, label: 'Read the chamber index' });

  // a faint rune circle in the middle of the hall
  const circle = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 5.4),
    new THREE.MeshBasicMaterial({ map: runeCircleTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xc6a15b }),
  );
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = 0.02;
  root.add(circle);
  updaters.push((dt, t) => {
    circle.rotation.z = t * 0.05;
    circle.material.opacity = 0.45 + Math.sin(t * 0.8) * 0.15;
  });
  torch(-4.2, H[1] + 0.05, 0, 1);
  torch(H[0] + 0.05, 2.8, 1, 0);
  torch(H[2] - 0.05, 2.8, -1, 0);
  torch(2.8, H[1] + 0.05, 0, 1);
  addCol(P.barrel(b, 3.9, -3.9));
  addCol(P.crate(b, 3.9, -2.7, 0.8, 0.3));
  addCol(P.pillar(b, -3.7, 3.4, 2.0, true, rand));
  addCol(P.pillar(b, 3.7, 3.4, 2.6, false, rand));
  for (let i = 0; i < 10; i++) {
    const x = (rand() - 0.5) * 9;
    const z = (rand() - 0.5) * 9;
    if (Math.abs(x) < 1.6 || Math.abs(z) < 1.6) continue; // keep the paths to the doors clear
    P.rock(b, x, z, 0.25 + rand() * 0.25, rand, 0x46423d);
  }

  // ---------------- chambers ----------------
  const chambers = {};
  const glow = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64);
  const emissive = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const accentLight = (x, z, c, y = 2.2, i = 14) => {
    const l = new THREE.PointLight(c, i, 13, 1.5);
    l.position.set(x, y, z);
    root.add(l);
    return l;
  };
  // A doorway with two posts, each topped by a coloured lamp, at a corridor mouth.
  // (No lintel across the top: it would hide the player walking underneath.)
  const arch = (x, z, axis, color) => {
    const along = axis === 'x';
    for (const s of [-1, 1]) {
      const px = along ? x : x + s * 1.45;
      const pz = along ? z + s * 1.45 : z;
      b.add(new THREE.BoxGeometry(0.6, 2.6, 0.6), WALL[2], { pos: [px, 1.3, pz], grad: 0.4 });
      b.add(new THREE.BoxGeometry(0.75, 0.2, 0.75), WALL[0], { pos: [px, 2.7, pz] });
      colliders.push({ x: px, z: pz, r: 0.35 });
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), emissive(color));
      lamp.position.set(px, 3.05, pz);
      root.add(lamp);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.set(1.3, 1.3, 1);
      lamp.add(halo);
      updaters.push((dt, t) => (lamp.rotation.y = t + s));
    }
  };

  // Rala.ai — the Duelist's Arena: a sunken ring and a hovering crystal that watches every move.
  {
    const r = ROOMS.rala;
    const c = center(r);
    const CY = 0x5ad1ff;
    arch(r[2] + 0.3, 0, 'x', CY);
    b.add(new THREE.CylinderGeometry(3.3, 3.5, 0.18, 24), 0x2a2826, { pos: [c.x, 0.02, c.z], jitter: 0.04 });
    b.add(new THREE.TorusGeometry(3.4, 0.14, 4, 32).rotateX(Math.PI / 2), 0x5a554e, { pos: [c.x, 0.12, c.z] });
    b.add(new THREE.CylinderGeometry(0.55, 0.75, 0.9, 8), WALL[2], { pos: [c.x, 0.45, c.z] });
    colliders.push({ x: c.x, z: c.z, r: 0.8 });
    // crimson banners on the far walls
    for (const [x, z, ry] of [
      [c.x - 2.2, r[1] + 0.02, 0],
      [c.x + 2.2, r[1] + 0.02, 0],
      [r[0] + 0.02, c.z - 2.2, Math.PI / 2],
      [r[0] + 0.02, c.z + 2.2, Math.PI / 2],
    ]) {
      b.add(new THREE.BoxGeometry(1.0, 1.9, 0.05), PAL.blood, { pos: [x, 1.6, z], rot: [0, ry, 0], grad: 0.3 });
      b.add(new THREE.BoxGeometry(1.15, 0.08, 0.1), PAL.gold, { pos: [x, 2.58, z], rot: [0, ry, 0] });
    }
    // two training dummies facing each other across the ring
    for (const s of [-1, 1]) {
      const dx = c.x + s * 2.2;
      const dz = c.z + s * 1.2;
      b.add(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 5), 0x3a2e24, { pos: [dx, 0.8, dz] });
      b.add(new THREE.CylinderGeometry(0.28, 0.32, 0.7, 7), 0x8a7a5c, { pos: [dx, 1.15, dz] });
      b.add(new THREE.SphereGeometry(0.2, 7, 5), 0x8a7a5c, { pos: [dx, 1.7, dz] });
      b.add(new THREE.BoxGeometry(1.0, 0.07, 0.07), 0x3a2e24, { pos: [dx, 1.35, dz], rot: [0, s * 0.6, 0] });
      colliders.push({ x: dx, z: dz, r: 0.4 });
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: CY, toneMapped: false, transparent: true, opacity: 0.9 }));
    crystal.scale.set(1, 1.5, 1);
    crystal.position.set(c.x, 2.1, c.z);
    root.add(crystal);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.025, 4, 48), emissive(CY));
    ring.position.copy(crystal.position);
    root.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.018, 4, 48), emissive(0xd76b35));
    ring2.position.copy(crystal.position);
    root.add(ring2);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: CY, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(3, 3, 1);
    crystal.add(halo);
    const L = accentLight(c.x, c.z, CY, 2.4, 16);
    updaters.push((dt, t) => {
      crystal.position.y = 2.1 + Math.sin(t * 1.3) * 0.12;
      crystal.rotation.y = t * 0.8;
      ring.rotation.set(Math.PI / 2 + Math.sin(t * 0.7) * 0.4, t * 0.9, 0);
      ring2.rotation.set(Math.PI / 2 + Math.cos(t * 0.5) * 0.5, -t * 0.6, 0);
      ring.position.y = ring2.position.y = crystal.position.y;
      L.intensity = 14 + Math.sin(t * 2.1) * 2;
    });
    torch(r[0] + 0.05, c.z, 1, 0);
    chambers.rala = { rect: r, x: c.x, z: c.z };
    interactables.push({ id: 'project:rala', x: c.x, z: c.z, r: 3.0, y: 3.3, label: 'Gaze into the watching crystal' });
  }

  // PulseBoard.ai — the Vault of Living Charts: bars of light rising from a rune table.
  {
    const r = ROOMS.pulseboard;
    const c = center(r);
    const AM = 0xf0b45a;
    arch(0, r[3] + 0.3, 'z', AM);
    b.add(new THREE.BoxGeometry(2.6, 0.9, 1.6), 0x4a3a2c, { pos: [c.x, 0.45, c.z], grad: 0.4 });
    b.add(new THREE.BoxGeometry(2.8, 0.1, 1.8), 0x2c241d, { pos: [c.x, 0.93, c.z] });
    colliders.push({ x: c.x, z: c.z, r: 1.3 });
    const bars = [];
    const heights = [0.5, 0.9, 0.7, 1.3, 1.1, 1.6];
    heights.forEach((h, i) => {
      const t = (i - 2.5) * 0.36;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1, 0.22), new THREE.MeshBasicMaterial({ color: i % 2 ? AM : 0xd76b35, transparent: true, opacity: 0.85, toneMapped: false }));
      bar.position.set(c.x + t, 1, c.z);
      root.add(bar);
      bars.push({ bar, h, ph: i * 0.9 });
    });
    // a trend line drawn above the bars
    const pts = heights.map((h, i) => {
      const t = (i - 2.5) * 0.36;
      return new THREE.Vector3(c.x + t, 1.15 + h + 0.25, c.z);
    });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.8 }));
    root.add(line);
    const L = accentLight(c.x, c.z, AM, 2.6, 13);
    updaters.push((dt, t) => {
      bars.forEach(({ bar, h, ph }, i) => {
        const hh = h * (0.85 + Math.sin(t * 1.2 + ph) * 0.15);
        bar.scale.y = hh;
        bar.position.y = 1 + hh / 2;
        const p = line.geometry.attributes.position;
        p.setY(i, 1 + hh + 0.25);
        p.needsUpdate = true;
      });
      L.intensity = 12 + Math.sin(t * 1.7) * 1.5;
    });
    // shelves of ledgers and scroll piles along the far walls
    for (let i = 0; i < 2; i++) {
      const x = i ? r[2] - 1.6 : r[0] + 1.6; // the middle stays open for the passage south
      b.add(new THREE.BoxGeometry(2.0, 2.2, 0.5), 0x3a2e24, { pos: [x, 1.1, r[1] + 0.3], grad: 0.4 });
      for (let k = 0; k < 3; k++)
        for (let j = 0; j < 5; j++)
          b.add(new THREE.BoxGeometry(0.16, 0.42, 0.34), [0x6e3439, 0x405b45, 0x8a7a5c, 0x34343b][(i + j + k) % 4], { pos: [x - 0.7 + j * 0.34, 0.45 + k * 0.62, r[1] + 0.42] });
      colliders.push({ x, z: r[1] + 0.4, r: 0.6 });
    }
    for (let i = 0; i < 4; i++) {
      const x = r[0] + 1.2 + rand() * 1.5;
      const z = r[1] + 2 + i * 1.6;
      b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 6).rotateZ(Math.PI / 2), PAL.parchment, { pos: [x, 0.12, z], rot: [0, rand() * 3, 0] });
    }
    torch(r[2] - 0.05, c.z + 1.5, -1, 0);
    chambers.pulseboard = { rect: r, x: c.x, z: c.z };
    interactables.push({ id: 'project:pulseboard', x: c.x, z: c.z, r: 3.0, y: 3.6, label: 'Study the living charts' });
  }

  // Pneumonia Classification — the Healer's Sanctum: a lightboard showing a ribcage scan.
  {
    const r = ROOMS.pneumonia;
    const c = center(r);
    const BL = 0xa8d8ff;
    arch(r[2] + 0.3, -14, 'x', BL);
    arch(-14, r[3] + 0.3, 'z', BL);
    // the lightboard stands against the far corner, facing the room
    const fx = c.x;
    const fz = r[1] + 0.5;
    b.add(new THREE.BoxGeometry(3.0, 3.0, 0.2), 0x2c2a28, { pos: [fx, 1.75, fz] });
    b.add(new THREE.BoxGeometry(0.18, 1.0, 0.18), 0x2c2a28, { pos: [fx, 0.4, fz] });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: xrayTexture(), toneMapped: false }));
    board.position.set(fx, 1.75, fz + 0.11);
    root.add(board);
    colliders.push({ x: fx, z: fz, r: 1.0 });
    // stone slab and alchemist's shelves
    b.add(new THREE.BoxGeometry(2.2, 0.8, 1.0), 0x5a554e, { pos: [c.x + 2.2, 0.4, c.z + 1.4], grad: 0.4 });
    b.add(new THREE.BoxGeometry(2.0, 0.12, 0.9), 0xcfc4ae, { pos: [c.x + 2.2, 0.86, c.z + 1.4] });
    colliders.push({ x: c.x + 1.7, z: c.z + 1.4, r: 0.6 }, { x: c.x + 2.7, z: c.z + 1.4, r: 0.6 });
    const vials = [];
    for (let i = 0; i < 2; i++) {
      const x = r[0] + 0.35;
      const z = r[1] + 4.2 + i * 2.4;
      b.add(new THREE.BoxGeometry(0.5, 2.0, 1.8), 0x3a2e24, { pos: [x, 1.0, z], grad: 0.4 });
      colliders.push({ x, z, r: 0.7 });
      for (let k = 0; k < 2; k++)
        for (let j = 0; j < 4; j++) {
          const v = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 6), emissive([0x8fe3b0, 0xa8d8ff, 0xf0b45a][(i + j + k) % 3]));
          v.position.set(x + 0.15, 0.75 + k * 0.7, z - 0.6 + j * 0.4);
          root.add(v);
          vials.push(v);
        }
    }
    const L = accentLight(fx, fz + 1.6, BL, 2.2, 14);
    updaters.push((dt, t) => {
      board.material.color.setScalar(0.85 + Math.sin(t * 0.9) * 0.08);
      L.intensity = 12 + Math.sin(t * 1.1) * 1.5;
    });
    torch(r[2] - 0.05, c.z, -1, 0);
    chambers.pneumonia = { rect: r, x: c.x, z: c.z };
    interactables.push({ id: 'project:pneumonia', x: fx, z: fz + 1.4, r: 3.0, y: 3.7, label: 'Examine the healer’s lightboard' });
  }

  // BotSmith — the Golem Foundry: a stone golem on the workbench, wired to a floating graph of glowing nodes.
  {
    const r = ROOMS.botsmith;
    const c = center(r);
    const VI = 0x8b7cff;
    arch(r[0] - 0.3, 0, 'x', VI);
    // the workbench and the golem sitting on it
    b.add(new THREE.BoxGeometry(3.0, 0.8, 1.6), 0x4a3a2c, { pos: [c.x, 0.4, c.z + 0.6], grad: 0.4 });
    b.add(new THREE.BoxGeometry(3.2, 0.1, 1.8), 0x2c241d, { pos: [c.x, 0.85, c.z + 0.6] });
    colliders.push({ x: c.x - 0.8, z: c.z + 0.6, r: 0.9 }, { x: c.x + 0.8, z: c.z + 0.6, r: 0.9 });
    const G = 0x6a655c;
    b.add(new THREE.BoxGeometry(0.9, 0.9, 0.6), G, { pos: [c.x, 1.35, c.z + 0.6], grad: 0.4, jitter: 0.05 }); // body
    b.add(new THREE.BoxGeometry(0.5, 0.42, 0.45), G, { pos: [c.x, 2.05, c.z + 0.6], jitter: 0.05 }); // head
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.26, 0.75, 0.3), G, { pos: [c.x + s * 0.62, 1.2, c.z + 0.6], rot: [0, 0, s * 0.15] }); // arms
      b.add(new THREE.BoxGeometry(0.3, 0.3, 0.6), G, { pos: [c.x + s * 0.25, 1.0, c.z + 1.05] }); // legs over the edge
    }
    const eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.02), emissive(VI));
      e.position.set(c.x + s * 0.12, 2.08, c.z + 0.84);
      root.add(e);
      eyes.push(e);
    }
    // tools on the bench
    b.add(new THREE.BoxGeometry(0.5, 0.12, 0.2), 0x3a3a40, { pos: [c.x - 1.15, 0.96, c.z + 0.9] });
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 5).rotateZ(Math.PI / 2), 0x5a4030, { pos: [c.x + 1.1, 0.95, c.z + 0.3] });
    // the flow canvas: nodes floating against the far wall, joined by wires, with a spark running along them
    const nodes = [
      [-3.0, 2.4], [-1.6, 1.6], [-1.6, 3.0], [0, 2.3], [1.6, 1.5], [1.6, 3.1], [3.0, 2.3],
    ].map(([dx, y]) => new THREE.Vector3(c.x + dx, y, r[1] + 0.6));
    const links = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 6]];
    nodes.forEach((p, i) => {
      const n = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.08), emissive(i === 3 ? 0xd76b35 : VI));
      n.position.copy(p);
      root.add(n);
    });
    const wireMat = new THREE.LineBasicMaterial({ color: 0xc8c0ff, transparent: true, opacity: 0.55 });
    for (const [a, z] of links) root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([nodes[a], nodes[z]]), wireMat));
    const route = [0, 1, 3, 4, 6]; // the path a message takes through the flow
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    spark.scale.set(0.5, 0.5, 1);
    root.add(spark);
    const L = accentLight(c.x, c.z - 1.5, VI, 2.6, 14);
    updaters.push((dt, t) => {
      const u = (t * 0.6) % (route.length - 1);
      const k = Math.floor(u);
      spark.position.lerpVectors(nodes[route[k]], nodes[route[k + 1]], u - k);
      spark.position.z += 0.08;
      const on = 0.6 + Math.max(0, Math.sin(t * 2.4)) * 0.4;
      eyes.forEach((e) => e.material.color.setHex(VI).multiplyScalar(on));
      L.intensity = 12 + Math.sin(t * 1.5) * 1.5;
    });
    // an anvil and a crate of spare parts
    b.add(new THREE.BoxGeometry(0.5, 0.5, 0.4), 0x2c2a28, { pos: [r[2] - 1.2, 0.25, c.z - 2.2] });
    b.add(new THREE.BoxGeometry(0.9, 0.25, 0.45), 0x3a3a40, { pos: [r[2] - 1.2, 0.62, c.z - 2.2] });
    colliders.push({ x: r[2] - 1.2, z: c.z - 2.2, r: 0.55 });
    addCol(P.crate(b, r[2] - 1.0, c.z + 2.8, 0.8, 0.2));
    torch(r[2] - 0.05, c.z, -1, 0);
    chambers.botsmith = { rect: r, x: c.x, z: c.z };
    interactables.push({ id: 'project:botsmith', x: c.x, z: c.z + 0.6, r: 3.0, y: 3.0, label: 'Inspect the waking golem' });
  }

  // Warden AI — the Warden's Watch: a great dial that weighs the risk of whatever is brought before it.
  {
    const r = ROOMS.warden;
    const c = center(r);
    const RD = 0xe36b5a;
    arch(r[0] - 0.3, -14, 'x', RD);
    // the dial stands against the far wall on a plinth
    const fx = c.x;
    const fz = r[1] + 0.7;
    b.add(new THREE.BoxGeometry(3.2, 0.6, 1.0), WALL[0], { pos: [fx, 0.3, fz] });
    b.add(new THREE.CylinderGeometry(1.55, 1.55, 0.25, 32).rotateX(Math.PI / 2), 0x2c2a28, { pos: [fx, 2.0, fz] });
    const dial = new THREE.Mesh(new THREE.CircleGeometry(1.4, 48), new THREE.MeshBasicMaterial({ map: gaugeTexture(), toneMapped: false }));
    dial.position.set(fx, 2.0, fz + 0.14);
    root.add(dial);
    const needle = new THREE.Group();
    needle.position.set(fx, 1.72, fz + 0.18);
    const nd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.02), emissive(0xfff0c8));
    nd.position.y = 0.5;
    needle.add(nd);
    root.add(needle);
    colliders.push({ x: fx - 0.9, z: fz, r: 0.7 }, { x: fx + 0.9, z: fz, r: 0.7 });
    // five shields on the side walls, one per module
    const mods = [0x8fe3b0, 0xa8d8ff, 0xf0b45a, 0xc8a0ff, RD];
    mods.forEach((col, i) => {
      const west = i < 2; // keep the doorway in the middle of the west wall clear
      const side = west ? r[0] + 0.05 : r[2] - 0.05;
      const z = west ? c.z - 2.6 + i * 5.2 : c.z - 2.4 + (i - 2) * 2.4;
      const ry = Math.PI / 2;
      b.add(new THREE.BoxGeometry(0.85, 1.1, 0.08), 0x4a4640, { pos: [side, 1.6, z], rot: [0, ry, 0], grad: 0.3 });
      b.add(new THREE.BoxGeometry(0.5, 0.65, 0.1), col, { pos: [side + (west ? 0.03 : -0.03), 1.62, z], rot: [0, ry, 0] });
    });
    // a sentinel on each side of the dial
    for (const s of [-1, 1]) {
      const sx = fx + s * 2.6;
      const sz = fz + 0.9;
      b.add(new THREE.BoxGeometry(0.6, 1.5, 0.5), 0x5a554e, { pos: [sx, 0.75, sz], grad: 0.4 });
      b.add(new THREE.BoxGeometry(0.42, 0.42, 0.42), 0x5a554e, { pos: [sx, 1.72, sz] });
      b.add(new THREE.BoxGeometry(0.08, 2.2, 0.08), 0x3a3a40, { pos: [sx + s * 0.42, 1.1, sz + 0.1] }); // spear
      b.add(new THREE.ConeGeometry(0.1, 0.3, 4), 0x9a9aa0, { pos: [sx + s * 0.42, 2.35, sz + 0.1] });
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.02), emissive(RD));
      eye.position.set(sx, 1.76, sz + 0.22);
      root.add(eye);
      colliders.push({ x: sx, z: sz, r: 0.5 });
    }
    // reports piled on a lectern
    b.add(new THREE.BoxGeometry(0.7, 1.0, 0.6), 0x3a2e24, { pos: [c.x + 2.2, 0.5, c.z + 2.2], grad: 0.4 });
    b.add(new THREE.BoxGeometry(0.55, 0.12, 0.45), PAL.parchment, { pos: [c.x + 2.2, 1.06, c.z + 2.2], rot: [0, 0.2, 0] });
    colliders.push({ x: c.x + 2.2, z: c.z + 2.2, r: 0.5 });
    const L = accentLight(fx, fz + 1.8, RD, 2.4, 12);
    updaters.push((dt, t) => {
      // the needle sweeps across the bands and settles, again and again
      const sweep = Math.sin(t * 0.5) * 0.5 + 0.5;
      needle.rotation.z = 2.2 - sweep * 4.4 + Math.sin(t * 7) * 0.02;
      L.intensity = 10 + sweep * 4;
    });
    torch(c.x + 2.6, r[1] + 0.05, 0, 1);
    chambers.warden = { rect: r, x: c.x, z: c.z };
    interactables.push({ id: 'project:warden', x: fx, z: fz + 1.6, r: 3.0, y: 3.8, label: 'Read the Warden’s dial' });
  }

  // Deepfake Audio Detector — the Chamber of False Voices: a wall of sound, a waveform of light, two masks.
  {
    const r = ROOMS.deepfake;
    const c = center(r);
    const LV = 0xc8a0ff;
    arch(0, r[3] + 0.3, 'z', LV);
    arch(r[0] - 0.3, -28, 'x', LV);
    // a spectrogram glowing on the far wall
    const spec = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.9), new THREE.MeshBasicMaterial({ map: spectrogramTexture(), toneMapped: false }));
    spec.position.set(c.x, 1.7, r[1] + 0.06);
    root.add(spec);
    b.add(new THREE.BoxGeometry(4.9, 2.2, 0.1), 0x2c2a28, { pos: [c.x, 1.7, r[1] + 0.01] });
    // a stone basin with a waveform of light rising over it: true voice on one side, false on the other
    b.add(new THREE.CylinderGeometry(1.5, 1.7, 0.6, 20), WALL[2], { pos: [c.x, 0.3, c.z], jitter: 0.04 });
    b.add(new THREE.CylinderGeometry(1.3, 1.3, 0.05, 20), 0x1c2430, { pos: [c.x, 0.61, c.z] });
    colliders.push({ x: c.x, z: c.z, r: 1.6 });
    const bars = [];
    for (let i = 0; i < 15; i++) {
      const t = (i - 7) * 0.17;
      const real = i < 7;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 1, 0.09),
        new THREE.MeshBasicMaterial({ color: i === 7 ? 0xffffff : real ? 0x8fe3b0 : 0xe36b5a, transparent: true, opacity: 0.85, toneMapped: false }),
      );
      bar.position.set(c.x + t, 1.4, c.z);
      root.add(bar);
      bars.push({ bar, i, real });
    }
    // two masks on posts: one calm, one cracked
    for (const s of [-1, 1]) {
      const mx = c.x + s * 3.0;
      const mz = c.z + 1.6;
      b.add(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 5), 0x3a2e24, { pos: [mx, 0.7, mz] });
      b.add(new THREE.SphereGeometry(0.32, 10, 8).scale(0.85, 1.1, 0.45), s < 0 ? 0xe8e0cc : 0x6a5a6e, { pos: [mx, 1.65, mz] });
      for (const e of [-1, 1]) b.add(new THREE.BoxGeometry(0.09, 0.05, 0.05), 0x15151a, { pos: [mx + e * 0.1, 1.72, mz + 0.14] });
      if (s > 0) b.add(new THREE.BoxGeometry(0.03, 0.35, 0.03), 0x15151a, { pos: [mx + 0.05, 1.6, mz + 0.15], rot: [0, 0, 0.4] }); // the crack
      colliders.push({ x: mx, z: mz, r: 0.35 });
    }
    // old horns and bells, the voices it has heard
    for (let i = 0; i < 3; i++) {
      const x = r[2] - 0.6;
      const z = c.z - 2.4 + i * 1.6;
      b.add(new THREE.ConeGeometry(0.35, 0.8, 10, 1, true).rotateZ(Math.PI / 2), PAL.gold, { pos: [x, 0.35, z], rot: [0, 0.3 * i, 0] });
    }
    colliders.push({ x: r[2] - 0.6, z: c.z - 0.8, r: 0.5 }, { x: r[2] - 0.6, z: c.z + 0.8, r: 0.5 });
    const L = accentLight(c.x, c.z, LV, 2.4, 13);
    updaters.push((dt, t) => {
      for (const { bar, i, real } of bars) {
        const k = i - 7;
        // the real voice moves smoothly, the false one jitters
        const h = real
          ? 0.35 + Math.abs(Math.sin(t * 2.2 + k * 0.7)) * 0.75
          : 0.35 + Math.abs(Math.sin(t * 2.2 + k * 0.7)) * 0.75 * (0.75 + 0.25 * Math.sin(t * 17 + k * 3.1));
        bar.scale.y = h;
        bar.position.y = 0.9 + h / 2;
      }
      L.intensity = 11 + Math.sin(t * 1.9) * 1.5;
    });
    torch(r[2] - 0.05, c.z + 2.6, -1, 0);
    chambers.deepfake = { rect: r, x: c.x, z: c.z };
    interactables.push({ id: 'project:deepfake', x: c.x, z: c.z, r: 3.1, y: 3.0, label: 'Listen to the false voices' });
  }

  // Kravings — the Hearth of Cravings: a bubbling cauldron, a long table of bowls, herbs hung to dry.
  {
    const r = ROOMS.kravings;
    const c = center(r);
    const OR = 0xf08a4a;
    arch(r[2] + 0.3, -28, 'x', OR);
    // the cauldron over a fire
    const kx = c.x - 1.2;
    const kz = c.z - 1.2;
    const fire = new Fire(root, kx, kz, { size: 0.45, light: 10, range: 10, embers: 10 });
    updaters.push((dt) => fire.update(dt));
    b.add(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), 0x23211f, { pos: [kx, 1.15, kz] });
    b.add(new THREE.TorusGeometry(0.62, 0.06, 4, 16).rotateX(Math.PI / 2), 0x3a3a40, { pos: [kx, 1.55, kz] });
    const stew = new THREE.Mesh(new THREE.CircleGeometry(0.58, 20), emissive(0xd98a3a));
    stew.rotation.x = -Math.PI / 2;
    stew.position.set(kx, 1.5, kz);
    root.add(stew);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      b.add(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 4), 0x3a2e24, { pos: [kx + Math.cos(a) * 0.75, 0.75, kz + Math.sin(a) * 0.75], rot: [Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25] });
    }
    colliders.push({ x: kx, z: kz, r: 1.0 });
    // steam
    const steam = [];
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xe8e0d0, transparent: true, opacity: 0.25, depthWrite: false }));
      root.add(p);
      steam.push({ p, ph: i / 6 });
    }
    // a long table of bowls
    const tx = c.x + 1.6;
    const tz = c.z + 1.8;
    b.add(new THREE.BoxGeometry(1.2, 0.75, 3.2), 0x4a3a2c, { pos: [tx, 0.38, tz], grad: 0.4 });
    b.add(new THREE.BoxGeometry(1.35, 0.08, 3.4), 0x5a4532, { pos: [tx, 0.78, tz] });
    const foods = [0xd98a3a, 0x8fbf5a, 0xc8503a, 0xf0d070];
    for (let i = 0; i < 4; i++) {
      const bz = tz - 1.2 + i * 0.8;
      b.add(new THREE.CylinderGeometry(0.22, 0.14, 0.14, 10), 0xcfc4ae, { pos: [tx, 0.89, bz] });
      b.add(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 10), foods[i], { pos: [tx, 0.95, bz] });
    }
    colliders.push({ x: tx, z: tz - 0.9, r: 0.8 }, { x: tx, z: tz + 0.9, r: 0.8 });
    for (const s of [-1, 1]) addCol(P.logSeat(b, tx - 1.0, tz + s * 0.9, Math.PI / 2) || []);
    // herbs hung to dry along the far wall, and sacks of grain
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 6, 4).rotateZ(Math.PI / 2), 0x3a2e24, { pos: [c.x, 2.4, r[1] + 0.35] });
    for (let i = 0; i < 9; i++) {
      const x = c.x - 2.8 + i * 0.7;
      b.add(new THREE.ConeGeometry(0.12, 0.5, 5).rotateX(Math.PI), [0x5a7a45, 0x7a8a50, 0x8a5a3a][i % 3], { pos: [x, 2.1, r[1] + 0.35] });
    }
    for (let i = 0; i < 3; i++) {
      const x = r[0] + 0.8 + i * 0.75;
      b.add(new THREE.SphereGeometry(0.38, 8, 6).scale(1, 1.2, 1), 0xa8916a, { pos: [x, 0.4, r[3] - 0.9] });
    }
    colliders.push({ x: r[0] + 1.55, z: r[3] - 0.9, r: 1.0 });
    addCol(P.barrel(b, r[0] + 0.9, r[1] + 0.9));
    const L = accentLight(kx, kz, OR, 2.2, 10);
    updaters.push((dt, t) => {
      for (const s of steam) {
        const u = (t * 0.35 + s.ph) % 1;
        s.p.position.set(kx + Math.sin(u * 6 + s.ph * 9) * 0.2, 1.6 + u * 1.6, kz);
        s.p.scale.setScalar(0.4 + u * 0.9);
        s.p.material.opacity = 0.28 * (1 - u);
      }
      stew.material.color.setHex(0xd98a3a).multiplyScalar(0.85 + Math.sin(t * 3) * 0.1);
      L.intensity = 9 + Math.sin(t * 5) * 1.2;
    });
    torch(r[0] + 0.05, c.z + 1.5, 1, 0);
    chambers.kravings = { rect: r, x: c.x, z: c.z };
    interactables.push({ id: 'project:kravings', x: kx, z: kz, r: 3.0, y: 3.0, label: 'Taste from the cauldron' });
  }

  // scattered rubble in the chambers
  for (const key of Object.keys(ROOMS).filter((k) => k !== 'hall')) {
    const r = ROOMS[key];
    for (let i = 0; i < 8; i++) {
      const x = r[0] + 0.6 + rand() * (r[2] - r[0] - 1.2);
      const z = r[1] + 0.6 + rand() * (r[3] - r[1] - 1.2);
      if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.5)) continue;
      P.rock(b, x, z, 0.2 + rand() * 0.25, rand, 0x46423d);
    }
  }

  root.add(b.build(flatMat()));

  const dust = new Ash(scene, quality === 'high' ? 200 : 100, 26);
  dust.points.material.color.set(0x9a8f7a);
  dust.points.material.opacity = 0.35;

  // ---------------- walk test ----------------
  const PR = 0.32;
  // Corridors are stretched 1 unit into the rooms at each end, so the walkable
  // areas overlap and the player can pass through the doorways.
  const rects = [
    ...Object.values(ROOMS),
    ...CORRIDORS.map(({ r, axis }) => (axis === 'x' ? [r[0] - 1, r[1], r[2] + 1, r[3]] : [r[0], r[1] - 1, r[2], r[3] + 1])),
  ];
  function walkable(wx, wz) {
    const { x, z } = toLocal(wx, wz);
    if (!rects.some((r) => inRect(x, z, r, PR))) return false;
    for (const c of colliders) {
      const dx = c.x - x;
      const dz = c.z - z;
      const rr = c.r + PR;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
    return true;
  }

  // Which chamber is the player in? (for the discovery banner)
  const roomAt = (wx, wz) => {
    const { x, z } = toLocal(wx, wz);
    return Object.keys(ROOMS).find((k) => inRect(x, z, ROOMS[k]));
  };

  // interactables and exits are compared with the player in world space
  for (const it of interactables) Object.assign(it, toWorld(it.x, it.z));
  const exit = toWorld(0, 4.55);
  const spawn = toWorld(0, 2.4);
  const upScreen = Math.atan2(-Math.SQRT1_2, -Math.SQRT1_2);

  return {
    name: 'The Forgotten Dungeons',
    exits: [{ to: 'camp', x: exit.x, z: exit.z, r: 0.5 }],
    interactables,
    updaters,
    walkable,
    roomAt,
    chambers,
    spawn: { x: spawn.x, z: spawn.z, heading: upScreen },
    clamp: (t) => {
      const l = toLocal(t.x, t.z);
      const w = toWorld(THREE.MathUtils.clamp(l.x, -14.5, 14.5), THREE.MathUtils.clamp(l.z, -28.5, 1.5));
      t.x = w.x;
      t.z = w.z;
    },
    tick(dt, t, player, target, motion) {
      shaft.position.set(target.x + 10, 24, target.z + 12);
      shaft.target.position.copy(target);
      if (motion) dust.update(dt, player.x, player.z);
    },
    ambient: dust,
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
  t.anisotropy = 4;
  return t;
}

function runeCircleTexture() {
  return canvasTex(512, 512, (g, w) => {
    g.translate(w / 2, w / 2);
    g.strokeStyle = 'rgba(255,220,150,0.9)';
    g.lineWidth = 3;
    for (const r of [240, 222, 150, 132]) {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.lineWidth = 2;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      g.save();
      g.rotate(a);
      g.beginPath();
      g.moveTo(0, -222);
      g.lineTo(0, i % 4 ? -210 : -196);
      g.stroke();
      if (i % 6 === 0) {
        g.beginPath();
        g.moveTo(-8, -180);
        g.lineTo(0, -166);
        g.lineTo(8, -180);
        g.stroke();
      }
      g.restore();
    }
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(Math.cos(a) * 132, Math.sin(a) * 132);
    }
    g.closePath();
    g.stroke();
  });
}

function tabletTexture() {
  return canvasTex(256, 320, (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(232,192,122,0.95)';
    g.fillStyle = 'rgba(232,192,122,0.95)';
    g.lineWidth = 3;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.font = '600 24px Cinzel, serif';
    g.textAlign = 'center';
    g.fillText('CHAMBERS', w / 2, 64);
    for (let i = 0; i < 3; i++) {
      const y = 110 + i * 64;
      g.beginPath();
      g.moveTo(40, y);
      g.lineTo(w - 40, y);
      g.stroke();
      g.fillRect(44, y + 16, 60 + ((i * 37) % 80), 6);
      g.fillRect(44, y + 30, 100 - ((i * 23) % 50), 6);
    }
  });
}

// A stylized scan on a lightboard: clean lines, no detail beyond a ribcage outline.
function xrayTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    const bg = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
    bg.addColorStop(0, '#8fb8d6');
    bg.addColorStop(1, '#2c4a62');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(240,250,255,0.85)';
    g.lineCap = 'round';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(w / 2, 70);
    g.lineTo(w / 2, 440);
    g.stroke();
    g.lineWidth = 7;
    for (let i = 0; i < 7; i++) {
      const y = 120 + i * 40;
      const span = 120 + Math.sin((i / 6) * Math.PI) * 50;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(w / 2, y);
        g.bezierCurveTo(w / 2 + s * span * 0.6, y - 26, w / 2 + s * span, y + 6, w / 2 + s * span * 0.9, y + 36);
        g.stroke();
      }
    }
    // a soft marked region, as a classifier might highlight it
    g.strokeStyle = 'rgba(255,190,110,0.95)';
    g.lineWidth = 4;
    g.setLineDash([12, 10]);
    g.beginPath();
    g.ellipse(w / 2 + 95, 300, 62, 48, 0.2, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(240,250,255,0.5)';
    g.lineWidth = 3;
    g.strokeRect(10, 10, w - 20, h - 20);
  });
}

// The Warden's dial: risk bands from low (green) to critical (red), 0 to 100.
function gaugeTexture() {
  return canvasTex(512, 512, (g, w) => {
    const cx = w / 2;
    const cy = w / 2 + 40;
    g.fillStyle = '#1c1a18';
    g.beginPath();
    g.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2);
    g.fill();
    const bands = ['#5fbf7a', '#e0c050', '#e08a40', '#d8503f']; // 0–24 · 25–49 · 50–74 · 75–100
    const a0 = Math.PI * 0.8;
    const span = Math.PI * 1.4;
    g.lineWidth = 46;
    bands.forEach((col, i) => {
      g.strokeStyle = col;
      g.beginPath();
      g.arc(cx, cy, 170, a0 + (span * i) / 4 + 0.02, a0 + (span * (i + 1)) / 4 - 0.02);
      g.stroke();
    });
    g.strokeStyle = 'rgba(232,192,122,0.9)';
    g.lineWidth = 3;
    for (let i = 0; i <= 20; i++) {
      const a = a0 + (span * i) / 20;
      const r0 = i % 5 ? 132 : 120;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * 142, cy + Math.sin(a) * 142);
      g.stroke();
    }
    g.fillStyle = 'rgba(232,192,122,0.95)';
    g.font = '600 30px Cinzel, serif';
    g.textAlign = 'center';
    g.fillText('0', cx + Math.cos(a0) * 100, cy + Math.sin(a0) * 100 + 10);
    g.fillText('100', cx + Math.cos(a0 + span) * 96, cy + Math.sin(a0 + span) * 96 + 10);
    g.font = '600 34px Cinzel, serif';
    g.fillText('RISK', cx, cy + 92);
    g.beginPath();
    g.arc(cx, cy, 16, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(232,192,122,0.6)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w / 2, w / 2, w / 2 - 8, 0, Math.PI * 2);
    g.stroke();
  });
}

// A spectrogram: time runs left to right, pitch bottom to top. The right half is marked as a false voice.
function spectrogramTexture() {
  return canvasTex(512, 212, (g, w, h) => {
    g.fillStyle = '#0e0c18';
    g.fillRect(0, 0, w, h);
    const r = rng(9);
    const cols = 96;
    const rows = 40;
    const cw = w / cols;
    const rh = h / rows;
    for (let x = 0; x < cols; x++)
      for (let y = 0; y < rows; y++) {
        const f = y / rows; // 0 = low pitch (bottom)
        const harmonic = Math.max(0, Math.sin(f * 26 + Math.sin(x * 0.18) * 2)) ** 3;
        const energy = (1 - f) * 0.55 + harmonic * 0.6 * (0.6 + Math.sin(x * 0.3) * 0.4) + r() * 0.12;
        const fake = x > cols / 2 && f > 0.6 && r() < 0.5; // tell-tale noise high up
        const v = Math.min(1, energy + (fake ? 0.35 : 0));
        g.fillStyle = `rgb(${Math.floor(60 + v * 195)},${Math.floor(20 + v * v * 170)},${Math.floor(110 + v * 60)})`;
        g.fillRect(x * cw, h - (y + 1) * rh, cw + 0.5, rh + 0.5);
      }
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.setLineDash([8, 6]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w / 2, 0);
    g.lineTo(w / 2, h);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(227,107,90,0.95)';
    g.lineWidth = 3;
    g.strokeRect(w / 2 + 6, 6, w / 2 - 12, h * 0.42);
  });
}
