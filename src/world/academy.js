// The Academy of Knowledge (PRD 4.2): a tall library. Each stage of education is a
// glowing tome floating over its own lectern (oldest on the left), certifications hang
// as wax-sealed scrolls on the back wall, and the research paper rests on a pedestal in
// the middle. The Archivist waits by the door.
// Built in screen-aligned local coordinates (x right, z down the screen) inside a group
// turned 45°, like the other interiors.
import * as THREE from 'three';
import { Batch, flatMat, rng, PAL, glowTexture } from './geo.js';
import { Fire, Ash, textSprite } from './effects.js';
import { buildAdventurer } from './player.js';
import { profile } from '../content.js';

const ROOM = [-9, -9, 9, 6];
const DOOR = [-1.2, ROOM[3] - 1.5, 1.2, ROOM[3] + 2.6];
const TALL = 3.8;
const LOW = 0.55;
const FLOOR = [0x4a3a2c, 0x433528, 0x524030, 0x3d3025];
const WALL = [0x4e4741, 0x453f39, 0x58504a];
const WOOD = 0x5a4532;
const WOOD_D = 0x3a2e24;
const BOOKS = [0x812f35, 0x405b45, 0x34343b, 0x6a5038, 0x2f3d58, 0x8a7a5c, 0x5a3a5a];
const TOME_COLORS = [0x8fe3b0, 0x7fb6ff, 0xe8c07a]; // oldest → newest

const inRect = (x, z, r, pad = 0) => x > r[0] + pad && x < r[2] - pad && z > r[1] + pad && z < r[3] - pad;
export const shortDegree = (d) => d.split(' ')[0];

export function buildAcademy(scene, { quality = 'high' } = {}) {
  const rand = rng(909);
  const b = new Batch(71);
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
  const nameplate = (text, x, y, z, h = 0.6) => {
    const label = textSprite(text, { color: '#e3c27f', font: '600 30px Cinzel, serif', h });
    label.material.depthTest = false;
    label.renderOrder = 5;
    label.position.set(x, y, z);
    root.add(label);
    return label;
  };

  // ---------------- light ----------------
  scene.add(new THREE.HemisphereLight(0x6a6680, 0x2a2018, 1.9));
  const sun = new THREE.DirectionalLight(0xffe0b0, 0.55);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // ---------------- floor, walls, shelves ----------------
  const base = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshBasicMaterial({ color: 0x080706 }));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.25;
  scene.add(base);
  // wooden floor in long boards
  for (let x = ROOM[0] + 0.5; x < ROOM[2]; x += 1)
    for (let z = ROOM[1] + 0.25; z < ROOM[3]; z += 0.5)
      b.add(new THREE.BoxGeometry(0.98, 0.2, 0.48), FLOOR[Math.floor(rand() * FLOOR.length)], { pos: [x + ((Math.round(z * 2) % 2) * 0.5 - 0.25), -0.1, z], jitter: 0.05 });
  for (let z = DOOR[1] + 1.5; z < DOOR[3]; z += 1) for (let x = -0.5; x <= 0.5; x += 1) b.add(new THREE.BoxGeometry(0.97, 0.2, 0.97), WALL[0], { pos: [x, -0.1, z] });
  // a long rug down the middle
  box(3.0, 0.03, 12.5, 0x2f3d58, [0, 0.015, -1.5], { grad: 0, jitter: 0.04 });
  for (const s of [-1, 1]) box(0.1, 0.035, 12.5, PAL.gold, [s * 1.45, 0.02, -1.5], { grad: 0, jitter: 0.02 });

  const wallLine = (axis, fixed, from, to, h, gaps = []) => {
    for (let a = from; a < to - 0.01; a += 1) {
      const mid = a + 0.5;
      if (gaps.some(([g0, g1]) => mid > g0 && mid < g1)) continue;
      const hh = h === LOW ? h * (0.7 + rand() * 0.6) : h;
      const c = WALL[Math.floor(rand() * WALL.length)];
      if (axis === 'x') box(1.02, hh, 0.6, c, [mid, hh / 2, fixed], { grad: 0.5 });
      else box(0.6, hh, 1.02, c, [fixed, hh / 2, mid], { grad: 0.5 });
    }
  };
  wallLine('x', ROOM[1] - 0.3, ROOM[0], ROOM[2], TALL);
  wallLine('z', ROOM[0] - 0.3, ROOM[1], ROOM[3], TALL);
  wallLine('z', ROOM[2] + 0.3, ROOM[1], ROOM[3], TALL);
  wallLine('x', ROOM[3] + 0.3, ROOM[0], ROOM[2], LOW, [[-1.3, 1.3]]);
  for (const s of [-1, 1]) box(0.45, 0.9, 0.6, WOOD_D, [s * 1.45, 0.45, ROOM[3] + 0.3]);

  // Bookshelves: a case of rows of coloured spines. along = 'x' backs onto a wall at z,
  // along = 'z' backs onto a wall at x (facing in by `face`).
  const shelf = (along, cx, cz, len, h, face = 1) => {
    const depth = 0.5;
    const rows = Math.floor(h / 0.55);
    if (along === 'x') {
      box(len, h, depth, WOOD_D, [cx, h / 2, cz]);
      for (let r = 0; r < rows; r++) {
        const y = 0.12 + r * 0.55;
        box(len, 0.06, depth + 0.04, WOOD, [cx, y, cz + 0.02]);
        for (let x = cx - len / 2 + 0.1; x < cx + len / 2 - 0.1; ) {
          const w = 0.08 + rand() * 0.08;
          const bh = 0.3 + rand() * 0.15;
          if (rand() > 0.08) box(w, bh, 0.34, BOOKS[Math.floor(rand() * BOOKS.length)], [x + w / 2, y + 0.03 + bh / 2, cz + 0.1], { rot: [0, 0, rand() < 0.06 ? 0.3 : 0], jitter: 0.06 });
          x += w + 0.015;
        }
      }
    } else {
      box(depth, h, len, WOOD_D, [cx, h / 2, cz]);
      for (let r = 0; r < rows; r++) {
        const y = 0.12 + r * 0.55;
        box(depth + 0.04, 0.06, len, WOOD, [cx + face * 0.02, y, cz]);
        for (let z = cz - len / 2 + 0.1; z < cz + len / 2 - 0.1; ) {
          const w = 0.08 + rand() * 0.08;
          const bh = 0.3 + rand() * 0.15;
          if (rand() > 0.08) box(0.34, bh, w, BOOKS[Math.floor(rand() * BOOKS.length)], [cx + face * 0.1, y + 0.03 + bh / 2, z + w / 2], { jitter: 0.06 });
          z += w + 0.015;
        }
      }
    }
  };
  shelf('x', -6.2, ROOM[1] + 0.3, 5.4, 3.3);
  shelf('x', 6.2, ROOM[1] + 0.3, 5.4, 3.3);
  shelf('z', ROOM[0] + 0.3, -4.5, 7, 3.3, 1);
  shelf('z', ROOM[2] - 0.3, -4.5, 7, 3.3, -1);
  shelf('z', ROOM[0] + 0.3, 3.0, 3.6, 2.2, 1);
  shelf('z', ROOM[2] - 0.3, 3.0, 3.6, 2.2, -1);
  colliders.push(
    ...[-8, -6.2, -4.4, 4.4, 6.2, 8].map((x) => ({ x, z: ROOM[1] + 0.4, r: 0.7 })),
    ...[-7.5, -5.5, -3.5, -1.5, 1.6, 3.0, 4.4].flatMap((z) => [
      { x: ROOM[0] + 0.35, z, r: 0.55 },
      { x: ROOM[2] - 0.35, z, r: 0.55 },
    ]),
  );

  // cold light from high windows
  light(0, 3.2, ROOM[1] + 2.5, 0xa9b8dc, 9, 11);

  // ---------------- certificates: wax-sealed scrolls on the back wall ----------------
  const certs = profile.certifications;
  // they hang on the bare wall between the two back bookcases (|x| < 3.5)
  const span = Math.min(5.4, (certs.length - 1) * 1.3);
  certs.forEach((c, i) => {
    const x = certs.length === 1 ? 0 : -span / 2 + (i / (certs.length - 1)) * span;
    const z = ROOM[1] + 0.08;
    box(1.1, 0.08, 0.08, WOOD, [x, 3.2, z + 0.05]);
    const scroll = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.25), new THREE.MeshLambertMaterial({ map: certTexture(c.title, c.institution, c.year), side: THREE.DoubleSide }));
    scroll.position.set(x, 2.5, z + 0.04);
    root.add(scroll);
    b.add(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8).rotateZ(Math.PI / 2), 0xc9b48a, { pos: [x, 1.87, z + 0.05] });
    const seal = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), emissive(0xb0303a));
    seal.position.set(x + 0.28, 2.05, z + 0.06);
    root.add(seal);
    halo(seal, 0xff8a6a, 0.6, 0.35);
    updaters.push((dt, t) => (scroll.rotation.y = Math.sin(t * 0.6 + i) * 0.04));
    interactables.push({ id: `cert:${i}`, x, z: ROOM[1] + 2.3, r: 1.5, y: 3.6, label: `Read the scroll: ${c.title}` });
  });

  // ---------------- education: floating tomes over lecterns ----------------
  const edu = profile.education.map((e, i) => i).reverse(); // oldest first, left to right
  const LZ = -3.4;
  edu.forEach((idx, k) => {
    const e = profile.education[idx];
    const n = edu.length;
    const x = n === 1 ? 0 : -5 + (k / (n - 1)) * 10;
    const newest = k === n - 1;
    const C = TOME_COLORS[Math.min(TOME_COLORS.length - 1, Math.round((k / Math.max(1, n - 1)) * (TOME_COLORS.length - 1)))];
    // lectern
    box(0.22, 1.0, 0.22, WOOD_D, [x, 0.5, LZ]);
    box(0.8, 0.12, 0.8, WOOD_D, [x, 0.06, LZ]);
    box(0.95, 0.08, 0.7, WOOD, [x, 1.05, LZ], { rot: [0.3, 0, 0] });
    colliders.push({ x, z: LZ, r: 0.55 });
    // the tome: two open covers, glowing pages, slowly turning in the air
    const tome = new THREE.Group();
    const s = newest ? 1.35 : 1;
    tome.scale.setScalar(s);
    tome.position.set(x, 2.1, LZ);
    root.add(tome);
    const cover = new THREE.MeshLambertMaterial({ color: [0x405b45, 0x2f3d58, 0x6e3439][k % 3], flatShading: true });
    for (const side of [-1, 1]) {
      const half = new THREE.Group();
      half.rotation.z = side * 0.25;
      tome.add(half);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.66), cover);
      c.position.x = side * 0.24;
      half.add(c);
      const pg = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.6), new THREE.MeshBasicMaterial({ color: 0xf2e6c4, toneMapped: false }));
      pg.position.set(side * 0.23, 0.05, 0);
      half.add(pg);
    }
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.66), new THREE.MeshLambertMaterial({ color: PAL.gold }));
    tome.add(spine);
    halo(tome, C, 2.4, 0.45);
    // little runes circling the tome
    const motes = [];
    for (let m = 0; m < 4; m++) {
      const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), emissive(C));
      tome.add(d);
      motes.push(d);
    }
    const ph = k * 1.3;
    updaters.push((dt, t) => {
      tome.position.y = 2.1 + Math.sin(t * 1.1 + ph) * 0.12;
      tome.rotation.y = Math.sin(t * 0.4 + ph) * 0.5;
      tome.rotation.x = 0.35;
      motes.forEach((d, m) => {
        const a = t * 1.4 + (m / motes.length) * Math.PI * 2;
        d.position.set(Math.cos(a) * 0.7, 0.2 + Math.sin(a * 2) * 0.1, Math.sin(a) * 0.7);
      });
    });
    light(x, 2.6, LZ + 0.6, C, newest ? 9 : 6, 6);
    nameplate(shortDegree(e.degree), x, 0.3, LZ + 0.85, newest ? 0.75 : 0.62);
    nameplate(e.year, x, 0.3, LZ + 1.35, 0.42).material.opacity = 0.8;
    interactables.push({ id: `tome:${idx}`, x, z: LZ + 1.3, r: 1.8, y: 3.2, label: `Open the tome: ${shortDegree(e.degree)}` });
  });

  // ---------------- research: a scroll on a pedestal ----------------
  if (profile.research.length) {
    const RZ = 1.0;
    b.add(new THREE.CylinderGeometry(0.5, 0.6, 0.25, 10), WALL[0], { pos: [0, 0.13, RZ] });
    b.add(new THREE.CylinderGeometry(0.32, 0.4, 0.8, 10), WALL[2], { pos: [0, 0.65, RZ], grad: 0.4 });
    b.add(new THREE.CylinderGeometry(0.5, 0.4, 0.12, 10), WALL[0], { pos: [0, 1.1, RZ] });
    colliders.push({ x: 0, z: RZ, r: 0.65 });
    const sc = new THREE.Group();
    sc.position.set(0, 1.55, RZ);
    root.add(sc);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.55), new THREE.MeshBasicMaterial({ map: paperTexture(), toneMapped: false, side: THREE.DoubleSide }));
    paper.rotation.x = -0.5;
    sc.add(paper);
    for (const s of [-1, 1]) {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), new THREE.MeshLambertMaterial({ color: 0xc9b48a }));
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, s * 0.27 * Math.cos(0.5), -s * 0.27 * Math.sin(0.5));
      sc.add(roll);
    }
    const quill = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.6, 5), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }));
    quill.position.set(0.42, 0.2, 0.1);
    quill.rotation.z = -0.6;
    sc.add(quill);
    halo(sc, 0xffe2a8, 2.4, 0.5);
    const sparks = [];
    for (let m = 0; m < 6; m++) {
      const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffe2a8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      d.scale.set(0.15, 0.15, 1);
      sc.add(d);
      sparks.push(d);
    }
    updaters.push((dt, t) => {
      sc.position.y = 1.55 + Math.sin(t * 1.3) * 0.06;
      quill.rotation.z = -0.6 + Math.sin(t * 3) * 0.1;
      sparks.forEach((d, m) => {
        const p = (t * 0.3 + m / sparks.length) % 1;
        d.position.set(Math.sin(m * 2.1) * 0.4, p * 1.0, Math.cos(m * 2.1) * 0.3);
        d.material.opacity = Math.sin(p * Math.PI) * 0.8;
      });
    });
    light(0, 2.4, RZ + 0.8, 0xffd9a0, 8, 6);
    nameplate('Research', 0, 0.3, RZ + 0.95, 0.62);
    interactables.push({ id: 'research', x: 0, z: RZ + 1.2, r: 1.6, y: 2.6, label: 'Read the research scroll' });
  }

  // ---------------- the Archivist ----------------
  const AX = -3.4;
  const AZ = 3.2;
  const arch = buildAdventurer({ cloak: 0x4a3f5a, trim: PAL.gold, leather: 0x3a3048, pack: false, lantern: false, eyes: 0xffe2a8 });
  arch.root.position.set(AX, 0, AZ);
  arch.root.rotation.y = Math.PI * 0.35;
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6), new THREE.MeshLambertMaterial({ color: 0xd8d4cc, flatShading: true }));
  beard.rotation.x = Math.PI;
  beard.position.set(0, -0.2, 0.17);
  arch.head.add(beard);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.24), new THREE.MeshLambertMaterial({ color: 0x6e3439 }));
  book.position.set(0, -0.58, 0.12);
  arch.arms[0].add(book);
  // a staff with a small lamp
  const staff = new THREE.Group();
  staff.position.set(0, -0.55, 0.05);
  arch.arms[1].add(staff);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.6, 6), new THREE.MeshLambertMaterial({ color: WOOD_D }));
  pole.position.y = 0.3;
  staff.add(pole);
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), emissive(0xffd08a));
  lamp.position.y = 1.15;
  staff.add(lamp);
  halo(lamp, 0xffc070, 0.9, 0.6);
  root.add(arch.root);
  colliders.push({ x: AX, z: AZ, r: 0.45 });
  updaters.push((dt, t) => {
    arch.arms[0].rotation.x = -1.1;
    arch.arms[1].rotation.x = -0.35 + Math.sin(t * 0.8) * 0.04;
    arch.head.rotation.x = 0.15 + Math.sin(t * 0.5) * 0.05;
    arch.head.rotation.y = Math.sin(t * 0.3) * 0.3;
    arch.torso.scale.y = 1 + Math.sin(t * 1.6) * 0.01;
  });
  light(AX + 0.5, 2.2, AZ + 0.4, 0xffc070, 5, 6);
  interactables.push({ id: 'archivist', x: AX + 0.6, z: AZ + 0.3, r: 1.8, y: 2.3, label: 'Speak to the Archivist', bust: arch.root });

  // ---------------- floating books and candles ----------------
  const flyers = [];
  for (let k = 0; k < 7; k++) {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.26), new THREE.MeshLambertMaterial({ color: BOOKS[k % BOOKS.length] }));
    g.add(c);
    const pg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.065, 0.22), new THREE.MeshBasicMaterial({ color: 0xe9dcb8, toneMapped: false }));
    g.add(pg);
    root.add(g);
    flyers.push({ g, r: 2.5 + (k % 3) * 1.6, y: 3.0 + (k % 2) * 0.5, ph: k * 0.9, cx: k % 2 ? -3 : 3, cz: -2 });
  }
  const candles = [];
  for (let k = 0; k < 9; k++) {
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), new THREE.MeshLambertMaterial({ color: 0xe8e0cc }));
    g.add(stick);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5), emissive(0xffc56b));
    f.position.y = 0.15;
    g.add(f);
    halo(f, 0xffb060, 0.45, 0.5);
    g.position.set(-7 + (k % 5) * 3.5, 3.1 + (k % 3) * 0.25, -7 + Math.floor(k / 5) * 6.5);
    root.add(g);
    candles.push({ g, base: g.position.y, ph: k });
  }
  updaters.push((dt, t) => {
    for (const f of flyers) {
      const a = t * 0.25 + f.ph;
      f.g.position.set(f.cx + Math.cos(a) * f.r, f.y + Math.sin(t * 1.2 + f.ph) * 0.15, f.cz + Math.sin(a) * f.r * 0.6);
      f.g.rotation.set(Math.sin(t + f.ph) * 0.3, -a, Math.cos(t * 0.8 + f.ph) * 0.2);
    }
    for (const c of candles) c.g.position.y = c.base + Math.sin(t * 0.9 + c.ph) * 0.08;
  });
  light(-4, 3.2, -1, 0xffc070, 6, 10);
  light(4, 3.2, -1, 0xffc070, 6, 10);

  // entrance torches
  for (const s of [-1, 1]) {
    const tz = ROOM[3] - 0.5;
    const f = new Fire(root, s * 2.0, tz, { size: 0.3, light: 6, range: 9, embers: 6 });
    f.group.position.y = 1.4;
    box(0.12, 1.3, 0.12, 0x2a2420, [s * 2.0, 0.65, tz]);
    updaters.push((dt) => f.update(dt));
    colliders.push({ x: s * 2.0, z: tz, r: 0.25 });
  }

  root.add(b.build(flatMat()));

  const dust = new Ash(scene, quality === 'high' ? 160 : 80, 24);
  dust.points.material.color.set(0xe8d8b0);
  dust.points.material.opacity = 0.35;

  // ---------------- walk test ----------------
  const PR = 0.32;
  function walkable(wx, wz) {
    const { x, z } = toLocal(wx, wz);
    if (!inRect(x, z, ROOM, PR) && !inRect(x, z, DOOR, PR)) return false;
    for (const c of colliders) {
      const dx = c.x - x;
      const dz = c.z - z;
      const rr = c.r + PR;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
    return true;
  }

  for (const it of interactables) Object.assign(it, toWorld(it.x, it.z));
  const exit = toWorld(0, ROOM[3] + 1.6);
  const spawn = toWorld(0, ROOM[3] - 1.2);

  return {
    name: 'The Academy of Knowledge',
    interactables,
    updaters,
    walkable,
    exits: [{ to: 'camp', x: exit.x, z: exit.z, r: 0.6 }],
    spawn: { x: spawn.x, z: spawn.z, heading: Math.atan2(-Math.SQRT1_2, -Math.SQRT1_2) },
    ambient: dust,
    clamp: (t) => {
      const l = toLocal(t.x, t.z);
      const w = toWorld(THREE.MathUtils.clamp(l.x, -3, 3), THREE.MathUtils.clamp(l.z, -4, 1.5));
      t.x = w.x;
      t.z = w.z;
    },
    tick(dt, t, player, target, motion) {
      sun.position.set(target.x + 10, 24, target.z + 12);
      sun.target.position.copy(target);
      if (motion) dust.update(dt, player.x, player.z);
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
  t.anisotropy = 4;
  return t;
}

// wrap text into lines that fit a width
function wrap(g, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function certTexture(title, issuer, year) {
  return canvasTex(256, 336, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#e6d7b0');
    bg.addColorStop(1, '#cdb98c');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8c7344';
    g.lineWidth = 4;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#3a2a1a';
    g.textAlign = 'center';
    g.font = '600 15px Cinzel, serif';
    g.fillText('CERTIFIED', w / 2, 48);
    g.font = '600 21px Spectral, Georgia, serif';
    wrap(g, title, w - 50)
      .slice(0, 5)
      .forEach((l, i) => g.fillText(l, w / 2, 92 + i * 26));
    g.font = 'italic 16px Spectral, Georgia, serif';
    wrap(g, issuer, w - 60).forEach((l, i) => g.fillText(l, w / 2, 250 + i * 20));
    g.font = '600 18px Cinzel, serif';
    g.fillText(year, w / 2, 300);
  });
}

function paperTexture() {
  return canvasTex(200, 160, (g, w, h) => {
    g.fillStyle = '#efe3c2';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2a1a';
    g.fillRect(30, 18, 140, 8);
    g.fillStyle = 'rgba(58,42,26,0.6)';
    for (let i = 0; i < 9; i++) g.fillRect(20, 42 + i * 12, i % 4 === 3 ? 90 : 160, 4);
  });
}
