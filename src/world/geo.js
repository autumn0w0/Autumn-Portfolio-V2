// Shared helpers: palette, noise, seeded random, screen-space placement and
// a Batch that merges many low-poly pieces into one flat-shaded mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PAL = {
  abyss: 0x101014,
  ash: 0x34343b,
  gold: 0xc6a15b,
  ember: 0xd76b35,
  forest: 0x405b45,
  blood: 0x812f35,
  parchment: 0xd8c7a0,
};

// ---- seeded random ----
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- value noise ----
function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
export function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = x - xi;
  const v = y - yi;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}
export function fbm(x, y, oct = 4) {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    s += amp * vnoise(x * f, y * f);
    norm += amp;
    f *= 2;
    amp *= 0.5;
  }
  return s / norm;
}

// ---- screen-space placement ----
// The camera looks from the south-east at 45° yaw, so "north" is straight up
// the screen. S(sx, sy) turns screen-aligned coordinates into world x/z.
export const R = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2); // screen right (east)
export const U = new THREE.Vector3(-Math.SQRT1_2, 0, -Math.SQRT1_2); // screen up (north)
export function S(sx, sy) {
  return { x: R.x * sx + U.x * sy, z: R.z * sx + U.z * sy };
}
export function toScreen(x, z) {
  return { sx: x * R.x + z * R.z, sy: x * U.x + z * U.z };
}
// Facing angle (rotation.y) for a model whose front is +Z, to look along screen direction.
export function faceScreen(dsx, dsy) {
  const w = S(dsx, dsy);
  return Math.atan2(w.x, w.z);
}

// ---- batching ----
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class Batch {
  constructor(seed = 7) {
    this.parts = [];
    this.rand = rng(seed);
  }

  // Adds a geometry with a base colour; every face gets a small random tint,
  // which reads as a hand-painted, faceted surface.
  add(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, jitter = 0.08, grad = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const sc = typeof scale === 'number' ? [scale, scale, scale] : scale;
    _m.compose(_p.set(pos[0], pos[1] + (this.yOff || 0), pos[2]), _q.setFromEuler(_e.set(...rot)), _s.set(...sc));
    // Optional vertical gradient (darker at the bottom), applied before transform.
    const posA = g.attributes.position;
    let minY = Infinity;
    let maxY = -Infinity;
    if (grad) {
      for (let i = 0; i < posA.count; i++) {
        const y = posA.getY(i);
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const col = new THREE.Color(color);
    const n = posA.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      const k = 1 + (this.rand() - 0.5) * jitter * 2;
      for (let j = 0; j < 3; j++) {
        let gk = 1;
        if (grad) {
          const t = (posA.getY(i + j) - minY) / Math.max(1e-6, maxY - minY);
          gk = 1 - grad + grad * t;
        }
        arr[(i + j) * 3] = col.r * k * gk;
        arr[(i + j) * 3 + 1] = col.g * k * gk;
        arr[(i + j) * 3 + 2] = col.b * k * gk;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.applyMatrix4(_m);
    this.parts.push(g);
    if (geo !== g) geo.dispose?.();
    return this;
  }

  // Adds a geometry already placed by a matrix (e.g. a mesh's matrixWorld), in one colour.
  addMatrix(geo, color, matrix, jitter = 0.06) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const col = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      const k = 1 + (this.rand() - 0.5) * jitter * 2;
      for (let j = 0; j < 3 && i + j < n; j++) {
        arr[(i + j) * 3] = col.r * k;
        arr[(i + j) * 3 + 1] = col.g * k;
        arr[(i + j) * 3 + 2] = col.b * k;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.applyMatrix4(matrix);
    this.parts.push(g);
    return this;
  }

  build(material, { cast = true, receive = true } = {}) {
    if (!this.parts.length) return null;
    const g = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }
}

export const flatMat = (opts = {}) =>
  new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...opts });

// Soft round glow texture for sprites and particles.
export function glowTexture(inner = 'rgba(255,220,160,1)', outer = 'rgba(255,120,40,0)', size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft cloudy texture for drifting mist.
export function mistTexture(size = 256, seed = 3) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  const off = seed * 17.3;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const dx = i / size - 0.5;
      const dy = j / size - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) * 2;
      const fall = Math.max(0, 1 - r);
      const n = fbm(i / 40 + off, j / 40 + off, 4);
      const a = Math.max(0, n - 0.35) * 1.6 * fall * fall;
      const k = (j * size + i) * 4;
      img.data[k] = 190;
      img.data[k + 1] = 196;
      img.data[k + 2] = 210;
      img.data[k + 3] = Math.min(255, a * 255);
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
