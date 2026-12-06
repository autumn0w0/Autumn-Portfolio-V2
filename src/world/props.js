// Low-poly prop builders. Each adds its pieces to a Batch (static, merged)
// and returns collider circles for the walk check.
import * as THREE from 'three';

const G = {
  cyl: (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg),
  cone: (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg),
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  dod: (r) => new THREE.DodecahedronGeometry(r, 0),
};

const STONE = 0x6a665f;
const STONE_DARK = 0x4b4945;
const WOOD = 0x4a3a2c;
const WOOD_DARK = 0x33281f;
const BARK = 0x3a3029;

export function pine(b, x, z, s = 1, r = Math.random) {
  b.add(G.cyl(0.1 * s, 0.17 * s, 1 * s, 5), BARK, { pos: [x, 0.5 * s, z] });
  const greens = [0x22302a, 0x2a3a31, 0x314437];
  const layers = 3 + Math.floor(r() * 2);
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const rad = (1.35 - t * 0.85) * s;
    const h = (1.7 - t * 0.5) * s;
    b.add(G.cone(rad, h, 7), greens[i % 3], {
      pos: [x, (0.9 + t * 2.4) * s + h / 2, z],
      rot: [0, r() * 3, 0],
      grad: 0.45,
    });
  }
  return [{ x, z, r: 0.45 * s }];
}

export function deadTree(b, x, z, s = 1, r = Math.random) {
  const h = 3.2 * s;
  const lean = (r() - 0.5) * 0.15;
  b.add(G.cyl(0.08 * s, 0.22 * s, h, 5), BARK, { pos: [x, h / 2, z], rot: [lean, 0, lean] });
  for (let i = 0; i < 3; i++) {
    const a = r() * Math.PI * 2;
    const y = h * (0.45 + i * 0.17);
    const len = (1.3 - i * 0.25) * s;
    b.add(G.cyl(0.03 * s, 0.07 * s, len, 4), BARK, {
      pos: [x + Math.cos(a) * len * 0.35, y + len * 0.3, z + Math.sin(a) * len * 0.35],
      rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9],
    });
  }
  return [{ x, z, r: 0.35 * s }];
}

export function oak(b, x, z, s = 1, r = Math.random) {
  b.add(G.cyl(0.15 * s, 0.26 * s, 1.8 * s, 6), BARK, { pos: [x, 0.9 * s, z] });
  const cols = [0x34493a, 0x405b45, 0x2d3f33, 0x4a5f3e];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r();
    const d = i === 0 ? 0 : 0.6 * s;
    b.add(G.ico((i === 0 ? 1.25 : 0.85) * s, 0), cols[i], {
      pos: [x + Math.cos(a) * d, (2.5 + (i === 0 ? 0.4 : r() * 0.4)) * s, z + Math.sin(a) * d],
      rot: [r(), r(), r()],
      scale: [1, 0.8, 1],
      grad: 0.4,
    });
  }
  return [{ x, z, r: 0.45 * s }];
}

export function bush(b, x, z, s = 1, r = Math.random) {
  const c = [0x2c3b30, 0x36483a, 0x3d4a32][Math.floor(r() * 3)];
  b.add(G.ico(0.55 * s, 0), c, { pos: [x, 0.35 * s, z], rot: [r(), r(), r()], scale: [1, 0.7, 1], grad: 0.4 });
  b.add(G.ico(0.38 * s, 0), c, { pos: [x + 0.4 * s, 0.25 * s, z + 0.15 * s], rot: [r(), r(), r()], scale: [1, 0.7, 1], grad: 0.4 });
  return [];
}

export function rock(b, x, z, s = 1, r = Math.random, col = STONE_DARK) {
  b.add(G.dod(0.5 * s), col, {
    pos: [x, 0.2 * s, z],
    rot: [r() * 3, r() * 3, r() * 3],
    scale: [1 + r() * 0.4, 0.55 + r() * 0.3, 1 + r() * 0.3],
    jitter: 0.12,
  });
  return s > 0.9 ? [{ x, z, r: 0.5 * s }] : [];
}

export function grassTuft(b, x, z, s = 1, r = Math.random) {
  const c = [0x3f5440, 0x4a5a3a, 0x56603e][Math.floor(r() * 3)];
  for (let i = 0; i < 3; i++) {
    b.add(G.cone(0.05 * s, 0.45 * s, 3), c, {
      pos: [x + (r() - 0.5) * 0.25, 0.2 * s, z + (r() - 0.5) * 0.25],
      rot: [(r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6],
    });
  }
  return [];
}

export function pillar(b, x, z, h = 3, broken = false, r = Math.random) {
  b.add(G.box(1.1, 0.35, 1.1), STONE_DARK, { pos: [x, 0.17, z], rot: [0, r(), 0] });
  b.add(G.cyl(0.38, 0.44, h, 8), STONE, { pos: [x, 0.35 + h / 2, z], grad: 0.35 });
  if (!broken) {
    b.add(G.box(1.0, 0.3, 1.0), STONE, { pos: [x, 0.35 + h + 0.15, z], rot: [0, 0.3, 0] });
  } else {
    // a jagged break and a fallen chunk nearby
    b.add(G.dod(0.35), STONE, { pos: [x + 0.05, 0.35 + h, z], scale: [1, 0.6, 1], rot: [r(), r(), r()] });
    const a = r() * Math.PI * 2;
    b.add(G.cyl(0.36, 0.4, 1.1, 8), STONE, {
      pos: [x + Math.cos(a) * 1.3, 0.36, z + Math.sin(a) * 1.3],
      rot: [Math.PI / 2, a, 0.1],
    });
  }
  return [{ x, z, r: 0.6 }];
}

// A broken wall running along screen-space direction (dx, dz) in world units.
export function wall(b, x, z, len, h, angle, r = Math.random) {
  const cols = [];
  const n = Math.max(2, Math.round(len / 0.9));
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5;
    const px = x + dx * t * len;
    const pz = z + dz * t * len;
    const hh = h * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + r() * 2))) * (i === 0 || i === n - 1 ? 0.6 : 1);
    b.add(G.box(len / n + 0.02, hh, 0.6), i % 2 ? STONE : 0x625e57, {
      pos: [px, hh / 2, pz],
      rot: [0, -angle, 0],
      grad: 0.35,
    });
    if (r() > 0.6) b.add(G.box(0.5, 0.3, 0.45), STONE_DARK, { pos: [px + dz * 0.6, 0.15, pz - dx * 0.6], rot: [0, r() * 2, 0] });
    cols.push({ x: px, z: pz, r: 0.5 });
  }
  return cols;
}

export function slab(b, x, z, s = 1, r = Math.random) {
  b.add(G.box(1.2 * s, 0.12, 0.9 * s), 0x57544f, { pos: [x, 0.04, z], rot: [0, r() * 3, (r() - 0.5) * 0.05] });
  return [];
}

export function tent(b, x, z, angle) {
  // triangular prism lying on its side; its open end faces `angle`
  const body = new THREE.CylinderGeometry(1.5, 1.5, 2.8, 3).rotateX(-Math.PI / 2);
  b.add(body, 0x6b5a45, { pos: [x, 0.75, z], rot: [0, angle, 0], grad: 0.3 });
  const fx = Math.sin(angle);
  const fz = Math.cos(angle);
  const door = new THREE.CylinderGeometry(0.8, 0.8, 0.04, 3).rotateX(-Math.PI / 2);
  b.add(door, 0x15110e, { pos: [x + fx * 1.42, 0.4, z + fz * 1.42], rot: [0, angle, 0], jitter: 0 });
  const pole = new THREE.CylinderGeometry(0.05, 0.05, 3.3, 4).rotateX(Math.PI / 2);
  b.add(pole, WOOD_DARK, { pos: [x, 2.27, z], rot: [0, angle, 0] });
  return [
    { x, z, r: 1.1 },
    { x: x + fx * 0.9, z: z + fz * 0.9, r: 1.0 },
    { x: x - fx * 0.9, z: z - fz * 0.9, r: 1.0 },
  ];
}

export function bedroll(b, x, z, angle) {
  const roll = new THREE.CapsuleGeometry(0.32, 1.3, 2, 6).rotateX(Math.PI / 2);
  b.add(roll, 0x6e3439, { pos: [x, 0.15, z], rot: [0, angle, 0], scale: [1, 0.45, 1] });
  const pillow = new THREE.CylinderGeometry(0.2, 0.2, 0.7, 6).rotateZ(Math.PI / 2);
  b.add(pillow, 0x8a7a5c, { pos: [x + Math.sin(angle) * 0.85, 0.2, z + Math.cos(angle) * 0.85], rot: [0, angle, 0] });
  return [];
}

export function logSeat(b, x, z, angle) {
  b.add(G.cyl(0.24, 0.27, 1.7, 7), WOOD, { pos: [x, 0.24, z], rot: [0, angle, Math.PI / 2] });
  return [{ x, z, r: 0.55 }];
}

export function crate(b, x, z, s = 1, angle = 0) {
  b.add(G.box(0.8 * s, 0.8 * s, 0.8 * s), 0x5a4532, { pos: [x, 0.4 * s, z], rot: [0, angle, 0] });
  b.add(G.box(0.84 * s, 0.1 * s, 0.84 * s), WOOD_DARK, { pos: [x, 0.75 * s, z], rot: [0, angle, 0] });
  return [{ x, z, r: 0.55 * s }];
}

export function barrel(b, x, z) {
  b.add(G.cyl(0.36, 0.32, 0.95, 9), 0x553f2c, { pos: [x, 0.47, z] });
  b.add(G.cyl(0.38, 0.38, 0.06, 9), 0x2a2420, { pos: [x, 0.75, z], jitter: 0 });
  b.add(G.cyl(0.38, 0.38, 0.06, 9), 0x2a2420, { pos: [x, 0.2, z], jitter: 0 });
  return [{ x, z, r: 0.45 }];
}

export function noticeboard(b, x, z, angle) {
  const dx = Math.cos(angle);
  const dz = -Math.sin(angle);
  for (const s of [-1, 1]) b.add(G.box(0.14, 2.2, 0.14), WOOD_DARK, { pos: [x + dx * s * 0.85, 1.1, z + dz * s * 0.85], rot: [0, angle, 0] });
  b.add(G.box(1.9, 1.15, 0.1), WOOD, { pos: [x, 1.35, z], rot: [0, angle, 0] });
  b.add(G.box(2.2, 0.1, 0.5), WOOD_DARK, { pos: [x, 2.22, z], rot: [0, angle, 0] });
  const papers = [
    [-0.5, 1.55, 0.5, 0.55],
    [0.15, 1.45, 0.45, 0.65],
    [0.62, 1.6, 0.35, 0.4],
    [-0.3, 1.0, 0.6, 0.35],
    [0.5, 1.05, 0.4, 0.38],
  ];
  const fx = Math.sin(angle) * 0.07;
  const fz = Math.cos(angle) * 0.07;
  papers.forEach(([o, y, w, h], i) =>
    b.add(G.box(w, h, 0.02), i % 2 ? 0xcbb88f : 0xd8c7a0, {
      pos: [x + dx * o + fx, y, z + dz * o + fz],
      rot: [0, angle, (i - 2) * 0.05],
      jitter: 0.03,
    }),
  );
  return [
    { x: x + dx * 0.7, z: z + dz * 0.7, r: 0.35 },
    { x: x - dx * 0.7, z: z - dz * 0.7, r: 0.35 },
    { x, z, r: 0.35 },
  ];
}

export function signpost(b, x, z, angle) {
  b.add(G.box(0.16, 2.0, 0.16), WOOD_DARK, { pos: [x, 1.0, z] });
  b.add(G.box(1.1, 0.3, 0.07), WOOD, { pos: [x + Math.cos(angle) * 0.35, 1.65, z - Math.sin(angle) * 0.35], rot: [0, angle, 0] });
  b.add(G.cone(0.2, 0.3, 3), WOOD, {
    pos: [x + Math.cos(angle) * 0.98, 1.65, z - Math.sin(angle) * 0.98],
    rot: [0, angle, -Math.PI / 2],
    scale: [1, 1, 0.25],
  });
  return [{ x, z, r: 0.3 }];
}

export function torchPost(b, x, z) {
  b.add(G.cyl(0.07, 0.1, 1.8, 5), WOOD_DARK, { pos: [x, 0.9, z] });
  b.add(G.cyl(0.16, 0.1, 0.25, 6), 0x2a2420, { pos: [x, 1.85, z] });
  return [{ x, z, r: 0.25 }];
}

export function bonfireBase(b, x, z, r = Math.random) {
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    b.add(G.dod(0.28), i % 2 ? STONE : STONE_DARK, {
      pos: [x + Math.cos(a) * 0.95, 0.14, z + Math.sin(a) * 0.95],
      rot: [r(), r(), r()],
      scale: [1.1, 0.7, 1],
    });
  }
  // ash bed
  b.add(G.cyl(0.85, 0.9, 0.08, 10), 0x2a2522, { pos: [x, 0.04, z] });
  // crossed logs, charred at the ends
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + 0.3;
    b.add(G.cyl(0.11, 0.13, 1.4, 6), 0x2a201a, {
      pos: [x, 0.25, z],
      rot: [0, a, Math.PI / 2 - 0.35],
    });
  }
  // a plain straight sword driven into the ashes
  b.add(G.box(0.07, 1.25, 0.02), 0x8a8c90, { pos: [x + 0.05, 0.95, z], rot: [0.08, 0.6, 0.06], jitter: 0.02 });
  b.add(G.box(0.36, 0.05, 0.06), 0x3a3530, { pos: [x + 0.09, 1.58, z - 0.03], rot: [0.08, 0.6, 0.06] });
  b.add(G.box(0.05, 0.28, 0.05), 0x2a2420, { pos: [x + 0.1, 1.74, z - 0.04], rot: [0.08, 0.6, 0.06] });
  return [{ x, z, r: 1.25 }];
}
