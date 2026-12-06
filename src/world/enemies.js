// Enemy models and behaviours for the road trials. Each enemy is a small low-poly
// figure with flashable materials (emissive) and a `think` function run by Combat.
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: 0x000000, ...extra });
const glowMat = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

function part(group, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  group.add(o);
  return o;
}

// Walk an enemy towards (nx, nz) at its speed, sliding along walls.
function step(e, nx, nz, speed, ctx) {
  const pos = { x: e.x, z: e.z };
  const sp = speed * (e.speedMul || 1); // faster on a hard retrial
  ctx.combat.push(pos, nx * sp * ctx.dt, nz * sp * ctx.dt);
  e.x = pos.x;
  e.z = pos.z;
  e.obj.rotation.y = Math.atan2(nx, nz);
}

const TYPES = {
  // a hopping lump of cooling slag
  slime() {
    const obj = new THREE.Group();
    const body = mat(0x8a3a1e);
    const blob = part(obj, new THREE.IcosahedronGeometry(0.45, 1), body, 0, 0.35, 0);
    blob.scale.set(1, 0.75, 1);
    const core = part(obj, new THREE.IcosahedronGeometry(0.22, 0), glowMat(0xff8a3d), 0, 0.38, 0.12);
    core.castShadow = false;
    for (const s of [-1, 1]) part(obj, new THREE.BoxGeometry(0.07, 0.07, 0.04), glowMat(0xffe08a), s * 0.13, 0.5, 0.36);
    return {
      obj,
      mats: [body],
      color: 0xff8a3d,
      hp: 2,
      r: 0.45,
      kbMul: 1.2,
      contact: 1,
      think(e, c) {
        // hops: a burst of movement, then a pause
        const ph = (e.t * 1.4) % 1;
        if (ph < 0.45) step(e, c.nx, c.nz, 3.15, c); // 25% slower than the original 4.2
      },
      animate(e) {
        const ph = (e.t * 1.4) % 1;
        const h = ph < 0.45 ? Math.sin((ph / 0.45) * Math.PI) : 0;
        blob.position.y = 0.35 + h * 0.45;
        blob.scale.set(1 + (1 - h) * 0.12, 0.75 - (1 - h) * 0.1 + h * 0.15, 1 + (1 - h) * 0.12);
        core.position.y = blob.position.y + 0.03;
      },
    };
  },

  // a small horned imp that circles, then lunges
  imp() {
    const obj = new THREE.Group();
    const skin = mat(0x6a1e22);
    const body = part(obj, new THREE.ConeGeometry(0.32, 0.8, 6), skin, 0, 0.55, 0);
    const head = part(obj, new THREE.SphereGeometry(0.24, 7, 5), skin, 0, 1.05, 0.02);
    for (const s of [-1, 1]) {
      const horn = part(obj, new THREE.ConeGeometry(0.06, 0.26, 5), mat(0x2a1a14), s * 0.14, 1.27, -0.02);
      horn.rotation.z = -s * 0.5;
      part(obj, new THREE.BoxGeometry(0.07, 0.05, 0.03), glowMat(0xffd04a), s * 0.09, 1.08, 0.22);
      const arm = part(obj, new THREE.BoxGeometry(0.08, 0.4, 0.08), skin, s * 0.3, 0.6, 0.05);
      arm.rotation.z = s * 0.4;
      // little wings
      const wing = part(obj, new THREE.ConeGeometry(0.22, 0.5, 3), mat(0x3a1418), s * 0.3, 0.95, -0.2);
      wing.rotation.set(0.3, 0, -s * 1.1);
    }
    let mode = 'chase';
    let timer = 1.5 + Math.random();
    const lunge = new THREE.Vector2();
    return {
      obj,
      mats: [skin],
      color: 0xff5a3a,
      hp: 3,
      r: 0.4,
      kbMul: 1,
      contact: 1,
      think(e, c) {
        timer -= c.dt;
        if (mode === 'chase') {
          // keep a little distance, sidestepping round the wanderer
          const side = c.d < 3.2 ? 0.8 : 0;
          step(e, c.nx - c.nz * side, c.nz + c.nx * side, 2.25, c); // 25% slower than the original 3.0
          if (timer <= 0 && c.d < 6) {
            mode = 'wind';
            timer = 0.45;
          }
        } else if (mode === 'wind') {
          e.flash = 0.03; // flickers before it lunges
          e.obj.rotation.y = Math.atan2(c.nx, c.nz);
          if (timer <= 0) {
            mode = 'lunge';
            timer = 0.3;
            lunge.set(c.nx, c.nz);
          }
        } else if (mode === 'lunge') {
          step(e, lunge.x, lunge.y, 8.25, c); // 25% slower than the original 11
          if (timer <= 0) {
            mode = 'chase';
            timer = 1.6 + Math.random() * 1.2;
          }
        }
      },
      animate(e, t) {
        body.position.y = 0.55 + Math.sin(t * 9 + e.x) * 0.05;
        head.position.y = 1.05 + Math.sin(t * 9 + e.x) * 0.05;
      },
    };
  },

  // a hulking brute of rock and embers that slams the ground
  brute() {
    const obj = new THREE.Group();
    const rock = mat(0x3a3430);
    const torso = part(obj, new THREE.DodecahedronGeometry(0.75, 0), rock, 0, 1.15, 0);
    torso.scale.set(1.1, 1, 0.9);
    part(obj, new THREE.DodecahedronGeometry(0.38, 0), rock, 0, 2.0, 0.15);
    for (const s of [-1, 1]) {
      part(obj, new THREE.BoxGeometry(0.35, 0.7, 0.35), rock, s * 0.35, 0.35, 0);
      const arm = part(obj, new THREE.DodecahedronGeometry(0.36, 0), rock, s * 0.95, 1.1, 0.1);
      arm.scale.set(1, 1.5, 1);
      part(obj, new THREE.BoxGeometry(0.1, 0.06, 0.04), glowMat(0xff8a3d), s * 0.13, 2.02, 0.5);
    }
    const cracks = part(obj, new THREE.BoxGeometry(0.9, 0.08, 0.05), glowMat(0xff6a2a), 0, 1.2, 0.66);
    cracks.castShadow = false;
    let mode = 'walk';
    let timer = 2;
    return {
      obj,
      mats: [rock],
      color: 0xff7a3a,
      hp: 12,
      r: 0.85,
      kbMul: 0.2,
      contact: 2,
      think(e, c) {
        timer -= c.dt;
        if (mode === 'walk') {
          step(e, c.nx, c.nz, 1.7, c);
          if (c.d < 2.8 && timer <= 0) {
            mode = 'wind';
            timer = 0.8;
            c.combat.telegraph(e.x, e.z, 2.4, 0.8);
          }
        } else if (mode === 'wind') {
          obj.scale.y = 1 + (0.8 - timer) * 0.15;
          if (timer <= 0) {
            obj.scale.y = 1;
            mode = 'rest';
            timer = 1.1;
            c.combat.shake = Math.max(c.combat.shake, 0.3);
            c.combat.bursts.emit(e.x, 0.2, e.z, 0xff7a3a, 30, 5);
            if (Math.hypot(c.player.x - e.x, c.player.z - e.z) < 2.4 + 0.35) c.combat.hurt(2, e.x, e.z);
          }
        } else if (mode === 'rest' && timer <= 0) {
          mode = 'walk';
          timer = 1.8;
        }
      },
      animate(e, t) {
        cracks.material.color.setRGB(1, 0.42 + Math.sin(t * 4) * 0.1, 0.16);
      },
    };
  },
};

// ---------------- the Restless Cloister (Hall road): ghosts ----------------
// Ghosts are see-through and glow faintly; `untouchable` while faded or blinking
// (attacks pass through them, and they can't hurt you either).
let _glow;
function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return (_glow = new THREE.CanvasTexture(c));
}
const ghostMat = (color, opacity = 0.7) => new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: true, opacity, emissive: 0x000000, depthWrite: false });
function ghostEyes(obj, y, z, gap = 0.09, color = 0x9ff0ff) {
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.03), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true }));
    e.position.set(s * gap, y, z);
    obj.add(e);
  }
}
const setAlpha = (e, a) => {
  for (const m of e.mats) m.opacity = a * (m.userData.base ?? 0.7);
  for (const m of e.extra) m.opacity = a;
};
function ghostParts(obj) {
  const extra = [];
  obj.traverse((o) => (o.material?.isMeshBasicMaterial || o.material?.isSpriteMaterial) && extra.push(o.material));
  return extra;
}
// Float towards (nx, nz), sliding along walls.
function drift(e, nx, nz, speed, c) {
  step(e, nx, nz, speed, c);
}

Object.assign(TYPES, {
  // a small wisp that drifts at you, and now and then fades out of reach
  wisp() {
    const obj = new THREE.Group();
    const body = ghostMat(0xd8f6ff, 0.8);
    body.userData.base = 0.8;
    const head = part(obj, new THREE.SphereGeometry(0.34, 10, 8), body, 0, 0.95, 0);
    head.castShadow = false;
    const tail = part(obj, new THREE.ConeGeometry(0.3, 0.75, 8, 1, true), body, 0, 0.5, -0.05);
    tail.rotation.x = Math.PI + 0.25;
    tail.castShadow = false;
    ghostEyes(obj, 1.0, 0.3);
    // a soft halo so wisps read against the dark stone
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x9ff0ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    halo.scale.set(1.8, 1.8, 1);
    halo.position.y = 0.9;
    obj.add(halo);
    obj.scale.setScalar(1.25);
    let fade = 0;
    let next = 2.5 + Math.random() * 2;
    const e = {
      obj,
      mats: [body],
      color: 0x9ff0ff,
      baseEm: new THREE.Color(0x2a6878),
      hp: 2,
      r: 0.4,
      kbMul: 1.1,
      contact: 1,
      think(e, c) {
        next -= c.dt;
        if (next <= 0 && fade <= 0) {
          fade = 1.3; // fades out for a moment
          next = 3 + Math.random() * 2.5;
        }
        if (fade > 0) fade -= c.dt;
        e.untouchable = fade > 0.15 && fade < 1.15;
        drift(e, c.nx, c.nz, e.untouchable ? 2.9 : 2.0, c);
      },
      animate(e, t) {
        const y = Math.sin(t * 3 + e.x) * 0.12;
        head.position.y = 0.95 + y;
        tail.position.y = 0.5 + y;
        tail.rotation.z = Math.sin(t * 5 + e.z) * 0.2;
        halo.position.y = 0.9 + y;
        const a = fade > 0 ? 0.18 + 0.82 * Math.abs(Math.cos(Math.min(1, (1.3 - fade) / 1.3) * Math.PI)) : 1;
        setAlpha(e, e.untouchable ? Math.min(a, 0.22) : a);
      },
    };
    e.extra = ghostParts(obj);
    return e;
  },

  // a tall, tattered wailer that keeps its distance and throws spectral orbs
  wailer() {
    const obj = new THREE.Group();
    const robe = ghostMat(0x9ab8d8, 0.66);
    robe.userData.base = 0.66;
    const gown = part(obj, new THREE.ConeGeometry(0.5, 1.5, 9, 1, true), robe, 0, 0.95, 0);
    gown.castShadow = false;
    const hood = part(obj, new THREE.SphereGeometry(0.3, 9, 7), robe, 0, 1.8, 0);
    hood.scale.set(1, 1.15, 1.05);
    hood.castShadow = false;
    const face = part(obj, new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0x0a0d18, transparent: true }), 0, 1.76, 0.12);
    face.castShadow = false;
    ghostEyes(obj, 1.79, 0.29, 0.07, 0xc8b0ff);
    const arms = [-1, 1].map((s) => {
      const a = part(obj, new THREE.ConeGeometry(0.1, 0.7, 5, 1, true), robe, s * 0.42, 1.35, 0.1);
      a.rotation.z = s * 2.4;
      a.castShadow = false;
      return a;
    });
    let mode = 'float';
    let timer = 1.5 + Math.random();
    const e = {
      obj,
      mats: [robe],
      color: 0xc8b0ff,
      baseEm: new THREE.Color(0x1e2440),
      hp: 3,
      r: 0.45,
      kbMul: 0.8,
      contact: 1,
      think(e, c) {
        timer -= c.dt;
        if (mode === 'float') {
          // hold a ring around the wanderer, circling slowly
          const want = c.d > 6.2 ? 1 : c.d < 4.2 ? -1 : 0;
          drift(e, c.nx * want - c.nz * 0.5, c.nz * want + c.nx * 0.5, 1.8, c);
          e.obj.rotation.y = Math.atan2(c.nx, c.nz);
          if (timer <= 0 && c.d < 10) {
            mode = 'wail';
            timer = 0.6;
          }
        } else if (mode === 'wail') {
          e.flash = 0.03; // flickers before it throws
          e.obj.rotation.y = Math.atan2(c.nx, c.nz);
          if (timer <= 0) {
            // three slow orbs in a fan
            const dir = new THREE.Vector3(c.nx, 0, c.nz);
            for (const a of [-0.32, 0, 0.32]) c.combat.fire({ x: e.x, z: e.z }, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a), { color: 0xc8b0ff, speed: 5.2 * (e.speedMul || 1), range: 11, dmg: 1 }, 'enemy');
            mode = 'float';
            timer = 2.4 + Math.random();
          }
        }
      },
      animate(e, t) {
        const y = Math.sin(t * 2.2 + e.x) * 0.1;
        gown.position.y = 0.95 + y;
        hood.position.y = 1.8 + y;
        face.position.y = 1.76 + y;
        const lift = mode === 'wail' ? 1.2 : 0;
        arms.forEach((a, i) => {
          a.position.y = 1.35 + y;
          a.rotation.z = (i ? -1 : 1) * (2.4 - lift + Math.sin(t * 3 + i) * 0.1);
        });
        setAlpha(e, 1);
      },
    };
    e.extra = ghostParts(obj);
    return e;
  },

  // the revenant: a hulking spectre that vanishes and reappears beside you, then swings
  revenant() {
    const obj = new THREE.Group();
    const shroud = ghostMat(0x7f9cc4, 0.7);
    shroud.userData.base = 0.7;
    const gown = part(obj, new THREE.ConeGeometry(0.85, 2.3, 10, 1, true), shroud, 0, 1.25, 0);
    gown.castShadow = false;
    const hood = part(obj, new THREE.ConeGeometry(0.45, 0.9, 8), shroud, 0, 2.6, -0.05);
    hood.castShadow = false;
    const face = part(obj, new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0x05070e, transparent: true }), 0, 2.35, 0.15);
    face.castShadow = false;
    ghostEyes(obj, 2.4, 0.4, 0.11, 0x7ff0ff);
    // a spectral scythe
    const scythe = new THREE.Group();
    scythe.position.set(0.8, 1.6, 0.2);
    obj.add(scythe);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 5), new THREE.MeshLambertMaterial({ color: 0x2a2a38, transparent: true }));
    scythe.add(pole);
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 3, 10, Math.PI * 0.55), new THREE.MeshBasicMaterial({ color: 0x9ff0ff, toneMapped: false, transparent: true }));
    blade.position.set(-0.45, 1.05, 0);
    blade.rotation.z = 0.6;
    scythe.add(blade);
    let mode = 'drift';
    let timer = 2.5;
    const e = {
      obj,
      mats: [shroud],
      color: 0x7ff0ff,
      baseEm: new THREE.Color(0x14283a),
      hp: 12,
      r: 0.8,
      kbMul: 0.15,
      contact: 1,
      think(e, c) {
        timer -= c.dt;
        if (mode === 'drift') {
          drift(e, c.nx, c.nz, 1.3, c);
          if (timer <= 0) {
            mode = 'vanish';
            timer = 0.45;
          }
        } else if (mode === 'vanish') {
          e.untouchable = true;
          if (timer <= 0) {
            // reappear on a free spot beside the wanderer
            for (let k = 0; k < 10; k++) {
              const a = Math.random() * Math.PI * 2;
              const x = c.player.x + Math.cos(a) * 2.2;
              const z = c.player.z + Math.sin(a) * 2.2;
              if (c.combat.area.walkable(x, z)) {
                e.x = x;
                e.z = z;
                break;
              }
            }
            mode = 'appear';
            timer = 0.35;
          }
        } else if (mode === 'appear') {
          if (timer <= 0) {
            e.untouchable = false;
            mode = 'wind';
            timer = 0.75;
            c.combat.telegraph(e.x, e.z, 2.3, 0.75, 0x7ff0ff);
          }
        } else if (mode === 'wind') {
          e.obj.rotation.y = Math.atan2(c.nx, c.nz);
          scythe.rotation.y = -1.2 * (1 - timer / 0.75);
          if (timer <= 0) {
            mode = 'rest';
            timer = 1.2;
            scythe.rotation.y = 1.6;
            c.combat.shake = Math.max(c.combat.shake, 0.25);
            c.combat.bursts.emit(e.x, 0.6, e.z, 0x7ff0ff, 30, 5);
            if (Math.hypot(c.player.x - e.x, c.player.z - e.z) < 2.3 + 0.35) c.combat.hurt(2, e.x, e.z);
          }
        } else if (mode === 'rest') {
          scythe.rotation.y *= 0.9;
          if (timer <= 0) {
            mode = 'drift';
            timer = 3 + Math.random() * 1.5;
          }
        }
      },
      animate(e, t) {
        const y = Math.sin(t * 1.6) * 0.1;
        gown.position.y = 1.25 + y;
        hood.position.y = 2.6 + y;
        face.position.y = 2.35 + y;
        const a = mode === 'vanish' ? Math.max(0, timer / 0.45) : mode === 'appear' ? 1 - timer / 0.35 : 1;
        setAlpha(e, a);
        pole.material.opacity = a;
      },
    };
    e.extra = ghostParts(obj);
    return e;
  },
});

// ---------------- the Rune Archive (Academy road): ink and paper ----------------
Object.assign(TYPES, {
  // a scuttling blot of spilt ink with two bright eyes
  inkling() {
    const obj = new THREE.Group();
    const ink = mat(0x1a1830, { emissive: 0x000000 });
    const blob = part(obj, new THREE.SphereGeometry(0.34, 9, 7), ink, 0, 0.3, 0);
    blob.scale.set(1.15, 0.7, 1.15);
    const drips = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const d = part(obj, new THREE.SphereGeometry(0.11, 6, 4), ink, Math.cos(a) * 0.38, 0.08, Math.sin(a) * 0.38);
      d.scale.y = 0.5;
      drips.push(d);
    }
    for (const s of [-1, 1]) part(obj, new THREE.SphereGeometry(0.06, 6, 4), glowMat(0x9fd4ff), s * 0.12, 0.42, 0.26).castShadow = false;
    return {
      obj,
      mats: [ink],
      color: 0x6a8cff,
      hp: 2,
      r: 0.38,
      kbMul: 1.2,
      contact: 1,
      think(e, c) {
        // darts in short bursts
        const ph = (e.t * 2.2) % 1;
        step(e, c.nx, c.nz, ph < 0.6 ? 2.7 : 0.9, c); // 25% slower than the original 3.6 / 1.2
      },
      animate(e, t) {
        blob.scale.set(1.15 + Math.sin(t * 12 + e.x) * 0.06, 0.7 - Math.sin(t * 12 + e.x) * 0.05, 1.15);
        drips.forEach((d, i) => (d.position.y = 0.08 + Math.max(0, Math.sin(t * 10 + i)) * 0.06));
      },
    };
  },

  // an open book flapping its pages, circling and throwing paper darts
  pageflyer() {
    const obj = new THREE.Group();
    const cover = mat(0x5a2a2a);
    const page = mat(0xe9dcb8);
    const book = new THREE.Group();
    book.position.y = 1.3;
    obj.add(book);
    const wings = [-1, 1].map((s) => {
      const w = new THREE.Group();
      book.add(w);
      part(w, new THREE.BoxGeometry(0.5, 0.04, 0.62), cover, s * 0.25, 0, 0);
      part(w, new THREE.BoxGeometry(0.44, 0.05, 0.56), page, s * 0.23, 0.03, 0);
      return w;
    });
    part(book, new THREE.BoxGeometry(0.06, 0.08, 0.64), cover, 0, 0, 0);
    const rune = part(book, new THREE.OctahedronGeometry(0.09), glowMat(0xf0b45a), 0, 0.2, 0);
    rune.castShadow = false;
    let timer = 1.5 + Math.random();
    let mode = 'circle';
    return {
      obj,
      mats: [cover, page],
      color: 0xf0b45a,
      hp: 3,
      r: 0.45,
      kbMul: 0.9,
      contact: 1,
      think(e, c) {
        timer -= c.dt;
        if (mode === 'circle') {
          const want = c.d > 6 ? 1 : c.d < 3.8 ? -1 : 0;
          step(e, c.nx * want - c.nz * 0.8, c.nz * want + c.nx * 0.8, 2.2, c);
          if (timer <= 0) {
            mode = 'aim';
            timer = 0.5;
          }
        } else {
          e.flash = 0.03;
          e.obj.rotation.y = Math.atan2(c.nx, c.nz);
          if (timer <= 0) {
            c.combat.fire({ x: e.x, z: e.z }, new THREE.Vector3(c.nx, 0, c.nz), { color: 0xf0d090, speed: 5.6 * (e.speedMul || 1), range: 11, dmg: 1 }, 'enemy'); // 25% slower than the original 7.5
            mode = 'circle';
            timer = 2.2 + Math.random();
          }
        }
      },
      animate(e, t) {
        const flap = Math.sin(t * 9 + e.x) * 0.5;
        wings[0].rotation.z = 0.3 + flap;
        wings[1].rotation.z = -0.3 - flap;
        book.position.y = 1.3 + Math.sin(t * 2 + e.z) * 0.12;
        rune.rotation.y = t * 3;
      },
    };
  },
});

export function makeEnemy(type) {
  const e = TYPES[type]();
  e.type = type;
  e.maxHp = e.hp;
  e.kx = 0;
  e.kz = 0;
  e.flash = 0;
  return e;
}
