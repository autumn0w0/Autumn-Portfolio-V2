// Animated effects: fire, embers, drifting ash, ground mist and glows.
import * as THREE from 'three';
import { glowTexture, mistTexture, PAL } from './geo.js';

let _glow;
const glow = () => (_glow ||= glowTexture('rgba(255,200,130,1)', 'rgba(255,90,20,0)'));
let _dot;
const dot = () => (_dot ||= glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 32));

const flameMat = (color, opacity) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

// A flickering fire: stacked additive cones, a glow sprite, a point light and embers.
export class Fire {
  constructor(scene, x, z, { size = 1, light = 30, range = 18, embers = 60, shadow = false } = {}) {
    this.size = size;
    this.group = new THREE.Group();
    this.group.position.set(x, 0.15 * size, z);
    scene.add(this.group);

    this.flames = [];
    const specs = [
      [0.55, 1.5, 0xd76b35, 0.55],
      [0.42, 1.25, 0xff8c3a, 0.6],
      [0.3, 1.0, 0xffc56b, 0.7],
      [0.16, 0.7, 0xfff0c8, 0.85],
    ];
    specs.forEach(([r, h, c, o], i) => {
      const g = new THREE.ConeGeometry(r * size, h * size, 7, 1, true);
      g.translate(0, (h * size) / 2, 0);
      const m = new THREE.Mesh(g, flameMat(c, o));
      m.userData = { base: h, phase: i * 1.7 };
      this.group.add(m);
      this.flames.push(m);
    });
    // side tongues
    for (let i = 0; i < 4; i++) {
      const g = new THREE.ConeGeometry(0.16 * size, 0.8 * size, 5, 1, true);
      g.translate(0, 0.4 * size, 0);
      const m = new THREE.Mesh(g, flameMat(0xffa04a, 0.55));
      const a = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.32 * size, 0, Math.sin(a) * 0.32 * size);
      m.userData = { base: 0.8, phase: i * 2.3 + 0.5 };
      this.group.add(m);
      this.flames.push(m);
    }

    this.sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow(), color: 0xffa060, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    this.sprite.scale.set(4.5 * size, 4.5 * size, 1);
    this.sprite.position.y = 0.8 * size;
    this.group.add(this.sprite);

    this.light = null;
    if (light > 0) {
      this.light = new THREE.PointLight(0xff8a3d, light, range, 1.6);
      this.light.position.set(0, 1.2 * size, 0);
      if (shadow) {
        this.light.castShadow = true;
        this.light.shadow.mapSize.set(512, 512);
        this.light.shadow.bias = -0.004;
        this.light.shadow.camera.near = 0.3;
        this.light.shadow.camera.far = range;
      }
      this.group.add(this.light);
      this.baseLight = light;
    }

    this.embers = embers ? new Embers(this.group, embers, size) : null;
    this.t = Math.random() * 10;
  }

  update(dt) {
    this.t += dt;
    const t = this.t;
    for (const f of this.flames) {
      const p = f.userData.phase;
      const s = 0.85 + Math.sin(t * 9 + p) * 0.1 + Math.sin(t * 15.3 + p * 2) * 0.06;
      f.scale.set(1 + Math.sin(t * 7 + p) * 0.07, s, 1 + Math.cos(t * 6 + p) * 0.07);
      f.rotation.y = t * 0.8 + p;
    }
    const flick = 0.82 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23.7) * 0.06 + Math.sin(t * 5.3) * 0.05;
    if (this.light) this.light.intensity = this.baseLight * flick;
    this.sprite.material.opacity = 0.45 + flick * 0.12;
    this.embers?.update(dt);
  }
}

class Embers {
  constructor(parent, n, size) {
    this.n = n;
    this.size = size;
    const pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        map: dot(),
        color: 0xffa050,
        size: 0.14 * size,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.points.frustumCulled = false;
    parent.add(this.points);
    for (let i = 0; i < n; i++) this.reset(i, Math.random() * 2.5);
  }
  reset(i, life = 0) {
    const p = this.points.geometry.attributes.position.array;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.4 * this.size;
    p[i * 3] = Math.cos(a) * r;
    p[i * 3 + 1] = 0.4 * this.size;
    p[i * 3 + 2] = Math.sin(a) * r;
    this.vel[i * 3] = (Math.random() - 0.5) * 0.4;
    this.vel[i * 3 + 1] = (0.8 + Math.random() * 1.4) * this.size;
    this.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
    this.life[i] = life;
  }
  update(dt) {
    const p = this.points.geometry.attributes.position.array;
    for (let i = 0; i < this.n; i++) {
      this.life[i] += dt;
      if (this.life[i] > 2.6) {
        this.reset(i);
        continue;
      }
      const l = this.life[i];
      p[i * 3] += (this.vel[i * 3] + Math.sin(l * 3 + i) * 0.3) * dt;
      p[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      p[i * 3 + 2] += (this.vel[i * 3 + 2] + Math.cos(l * 2.5 + i) * 0.3) * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

// Grey ash drifting down around the player, wrapped into a box that follows them.
export class Ash {
  constructor(scene, n = 260, span = 30) {
    this.n = n;
    this.span = span;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * span;
      pos[i * 3 + 1] = Math.random() * 9;
      pos[i * 3 + 2] = (Math.random() - 0.5) * span;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({ map: dot(), color: 0xb9b3a8, size: 0.09, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.t = 0;
  }
  update(dt, cx, cz) {
    this.t += dt;
    const p = this.points.geometry.attributes.position.array;
    const h = this.span / 2;
    for (let i = 0; i < this.n; i++) {
      let x = p[i * 3] + (0.35 + Math.sin(this.t * 0.7 + i) * 0.25) * dt;
      let y = p[i * 3 + 1] - (0.25 + (i % 5) * 0.06) * dt;
      let z = p[i * 3 + 2] + Math.cos(this.t * 0.5 + i * 0.3) * 0.2 * dt;
      if (y < 0) y += 9;
      if (x - cx > h) x -= this.span;
      if (x - cx < -h) x += this.span;
      if (z - cz > h) z -= this.span;
      if (z - cz < -h) z += this.span;
      p[i * 3] = x;
      p[i * 3 + 1] = y;
      p[i * 3 + 2] = z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

// Low drifting mist: a few large soft sprites lying near the ground.
export class Mist {
  constructor(scene, spots) {
    const tex = mistTexture(256, 5);
    this.items = spots.map(({ x, z, s = 10, o = 0.22, y = 0.6 }, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(s, s),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: o, depthWrite: false, color: 0x9aa3b8 }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      m.renderOrder = 2;
      scene.add(m);
      return { m, x, z, ph: i * 1.3, o };
    });
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    for (const it of this.items) {
      it.m.position.x = it.x + Math.sin(this.t * 0.07 + it.ph) * 1.5;
      it.m.position.z = it.z + Math.cos(this.t * 0.05 + it.ph) * 1.5;
      it.m.rotation.z = this.t * 0.01 + it.ph;
      it.m.material.opacity = it.o * (0.8 + Math.sin(this.t * 0.3 + it.ph) * 0.2);
    }
  }
}

// Upright veil of fog sprites marking a road that isn't open yet.
export function veil(scene, x, z, n = 4) {
  const tex = mistTexture(256, 9);
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x8d93a5, transparent: true, opacity: 0.5, depthWrite: false }));
    s.position.set(x + (Math.random() - 0.5) * 2.5, 1 + Math.random() * 1.5, z + (Math.random() - 0.5) * 2.5);
    s.scale.set(5, 4, 1);
    g.add(s);
  }
  scene.add(g);
  return g;
}

// Text drawn to a canvas, as a camera-facing sprite (used for "Z").
export function textSprite(text, { color = '#d8c7a0', font = '700 96px Cinzel, serif', h = 0.5 } = {}) {
  const c = document.createElement('canvas');
  const m = c.getContext('2d');
  m.font = font;
  // single letters get a square canvas; longer text a canvas as wide as it needs
  const wide = text.length > 2;
  c.width = wide ? Math.ceil((m.measureText(text).width + 28) / 4) * 4 : 128;
  c.height = wide ? 64 : 128;
  const x = c.getContext('2d');
  x.font = font;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  if (wide) {
    x.shadowColor = 'rgba(0,0,0,0.95)';
    x.shadowBlur = 8;
  }
  x.fillStyle = color;
  x.fillText(text, c.width / 2, wide ? 34 : 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(h * (c.width / c.height), h, 1);
  return s;
}

// A small gold diamond that bobs above whatever the player can interact with.
export function marker() {
  const g = new THREE.OctahedronGeometry(0.16, 0);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PAL.gold, toneMapped: false }));
  m.scale.set(1, 1.6, 1);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glow(), color: 0xc6a15b, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  halo.scale.set(1.1, 1.1, 1);
  m.add(halo);
  m.visible = false;
  return m;
}
