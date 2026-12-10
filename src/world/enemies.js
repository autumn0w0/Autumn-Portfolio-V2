// Enemy models and behaviours for the road trials. Each enemy is a small low-poly
// figure with flashable materials (emissive) and a `think` function run by Combat.
// Models: everything that moves is grouped under a `rig` so animate() can bob, lean and
// squash the whole figure while single parts (wings, tails, arms) move on their own.
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: 0x000000, ...extra });
const glowMat = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const WHITE = new THREE.Color(0xffffff);

function part(group, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  group.add(o);
  return o;
}
// glowing bits cast no shadow
function glow(group, geo, color, x = 0, y = 0, z = 0) {
  const o = part(group, geo, glowMat(color), x, y, z);
  o.castShadow = false;
  return o;
}
const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
// a material that glows faintly by itself (Combat resets emissive each frame, so animate() puts it back)
function keepGlow(e, m, hex) {
  if (e.flash > 0) m.emissive.copy(WHITE);
  else m.emissive.setHex(hex);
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
  // a hopping lump of cooling slag: a molten body under plates of dark crust
  slime() {
    const obj = new THREE.Group();
    const molten = mat(0xb4461a);
    const crust = mat(0x3a302a);
    const rig = group(obj, 0, 0.35, 0);
    const blob = part(rig, new THREE.IcosahedronGeometry(0.45, 1), molten);
    blob.scale.set(1, 0.72, 1);
    // crust plates over the top, leaving glowing seams between them
    const plates = [
      [0, 0.3, -0.05, 0.2],
      [0.24, 0.2, -0.12, 0.16],
      [-0.25, 0.21, -0.08, 0.17],
      [0.12, 0.18, 0.2, 0.13],
      [-0.14, 0.2, 0.18, 0.12],
      [0.02, 0.12, -0.34, 0.15],
    ];
    for (const [x, y, z, s] of plates) {
      const p = part(rig, new THREE.DodecahedronGeometry(s, 0), crust, x, y, z);
      p.scale.set(1.25, 0.45, 1.1);
      p.rotation.set(x * 2, x * 5 + z * 3, z * 2);
    }
    // a face in the molten front: two narrow eyes and a lopsided grin
    for (const s of [-1, 1]) {
      const eye = glow(rig, new THREE.BoxGeometry(0.1, 0.05, 0.04), 0xffe08a, s * 0.13, 0.06, 0.4);
      eye.rotation.z = s * 0.25;
    }
    const mouth = glow(rig, new THREE.BoxGeometry(0.16, 0.03, 0.03), 0xff9a4a, 0.02, -0.07, 0.41);
    mouth.rotation.z = 0.12;
    // drips of slag left round its feet
    const drips = [0, 1, 2].map((i) => {
      const a = i * 2.1 + 0.6;
      const d = glow(obj, new THREE.IcosahedronGeometry(0.07, 0), 0xff7a2a, Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42);
      d.scale.y = 0.5;
      return d;
    });
    return {
      obj,
      mats: [molten, crust],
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
      animate(e, t) {
        keepGlow(e, molten, 0x5a1a04);
        const ph = (e.t * 1.4) % 1;
        const h = ph < 0.45 ? Math.sin((ph / 0.45) * Math.PI) : 0;
        rig.position.y = 0.35 + h * 0.45;
        rig.scale.set(1 + (1 - h) * 0.12, 1 - (1 - h) * 0.14 + h * 0.2, 1 + (1 - h) * 0.12);
        mouth.scale.y = 1 + h * 2.5; // it gasps mid-hop
        drips.forEach((d, i) => (d.scale.setScalar(0.6 + Math.sin(t * 3 + i * 2) * 0.25), (d.scale.y *= 0.5)));
      },
    };
  },

  // a small horned imp with bat wings and a spaded tail that circles, then lunges
  imp() {
    const obj = new THREE.Group();
    const skin = mat(0x7a2226);
    const dark = mat(0x2a1416);
    const membrane = mat(0x4a161c, { side: THREE.DoubleSide });
    const rig = group(obj);
    // body
    const torso = part(rig, new THREE.SphereGeometry(0.24, 7, 5), skin, 0, 0.66, 0);
    torso.scale.set(1, 1.25, 0.85);
    part(rig, new THREE.SphereGeometry(0.15, 6, 4), skin, 0, 0.44, -0.02).scale.set(1.2, 0.8, 1);
    // legs: bent backwards like a goat's, on little hooves
    for (const s of [-1, 1]) {
      const thigh = part(rig, new THREE.BoxGeometry(0.1, 0.24, 0.12), skin, s * 0.12, 0.34, 0.04);
      thigh.rotation.x = -0.5;
      const shin = part(rig, new THREE.BoxGeometry(0.08, 0.22, 0.08), skin, s * 0.13, 0.14, -0.02);
      shin.rotation.x = 0.4;
      part(rig, new THREE.ConeGeometry(0.06, 0.08, 5), dark, s * 0.13, 0.03, 0.02);
    }
    // head: a round skull, pointed ears, swept-back horns, slanted eyes and a toothy grin
    const head = group(rig, 0, 1.03, 0.04);
    part(head, new THREE.SphereGeometry(0.22, 8, 6), skin);
    const jaw = part(head, new THREE.BoxGeometry(0.22, 0.1, 0.14), skin, 0, -0.12, 0.08);
    jaw.rotation.x = 0.2;
    for (const s of [-1, 1]) {
      const ear = part(head, new THREE.ConeGeometry(0.05, 0.22, 4), skin, s * 0.22, 0.02, -0.02);
      ear.rotation.z = -s * 1.25;
      const h1 = part(head, new THREE.ConeGeometry(0.06, 0.2, 5), dark, s * 0.12, 0.2, -0.04);
      h1.rotation.set(-0.5, 0, -s * 0.35);
      const h2 = part(head, new THREE.ConeGeometry(0.035, 0.16, 5), dark, s * 0.15, 0.3, -0.13);
      h2.rotation.set(-1.3, 0, -s * 0.2);
      const eye = glow(head, new THREE.BoxGeometry(0.09, 0.045, 0.03), 0xffd04a, s * 0.085, 0.03, 0.2);
      eye.rotation.z = s * 0.35;
    }
    const grin = glow(head, new THREE.BoxGeometry(0.15, 0.025, 0.02), 0xff8a3a, 0, -0.1, 0.17);
    for (const s of [-1, 1]) glow(head, new THREE.ConeGeometry(0.015, 0.04, 3), 0xfff0c8, s * 0.04, -0.075, 0.18).rotation.x = Math.PI;
    // arms reaching forward, tipped with claws
    const arms = [-1, 1].map((s) => {
      const sh = group(rig, s * 0.24, 0.8, 0.02);
      const up = part(sh, new THREE.BoxGeometry(0.08, 0.26, 0.08), skin, 0, -0.12, 0);
      up.rotation.z = s * 0.3;
      const fore = part(sh, new THREE.BoxGeometry(0.07, 0.22, 0.07), skin, s * 0.06, -0.3, 0.1);
      fore.rotation.x = -0.9;
      for (const k of [-1, 0, 1]) {
        const claw = part(sh, new THREE.ConeGeometry(0.015, 0.08, 3), dark, s * 0.06 + k * 0.025, -0.36, 0.24);
        claw.rotation.x = Math.PI / 2;
      }
      return sh;
    });
    // bat wings: a bony finger edge with the membrane stretched beneath it
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.55, 0.35);
    wingShape.lineTo(0.48, 0.12);
    wingShape.lineTo(0.38, 0.0);
    wingShape.lineTo(0.3, -0.12);
    wingShape.lineTo(0.18, -0.08);
    wingShape.lineTo(0.08, -0.2);
    wingShape.lineTo(0, -0.1);
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    const wings = [-1, 1].map((s) => {
      const w = group(rig, s * 0.1, 0.84, -0.17);
      const m = part(w, wingGeo, membrane);
      m.scale.x = s;
      const bone = part(w, new THREE.CylinderGeometry(0.015, 0.02, 0.66, 4), dark, s * 0.27, 0.17, 0);
      bone.rotation.z = -s * 1.0;
      return w;
    });
    // a long tail with a spade at the end
    const tail = group(rig, 0, 0.45, -0.16);
    let seg = tail;
    const segs = [];
    for (let i = 0; i < 4; i++) {
      const g = group(seg, 0, 0, i ? -0.14 : 0);
      part(g, new THREE.CylinderGeometry(0.025, 0.035, 0.15, 4), skin, 0, 0, -0.07).rotation.x = Math.PI / 2;
      segs.push(g);
      seg = g;
    }
    const spade = part(seg, new THREE.OctahedronGeometry(0.08, 0), dark, 0, 0, -0.18);
    spade.scale.set(1, 0.3, 1.3);
    let mode = 'chase';
    let timer = 1.5 + Math.random();
    const lunge = new THREE.Vector2();
    return {
      obj,
      mats: [skin, dark, membrane],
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
        const k = t * 9 + e.x;
        rig.position.y = Math.sin(k) * 0.05;
        // crouches while winding up, throws itself forward on the lunge
        const lean = mode === 'wind' ? -0.25 : mode === 'lunge' ? 0.6 : 0.08;
        rig.rotation.x += (lean - rig.rotation.x) * 0.25;
        const flap = mode === 'lunge' ? 1.1 : Math.sin(t * 14 + e.x) * 0.55;
        wings[0].rotation.y = 0.5 + flap;
        wings[1].rotation.y = -0.5 - flap;
        arms.forEach((a, i) => (a.rotation.x = mode === 'lunge' ? -1.2 : Math.sin(k + i * Math.PI) * 0.25));
        segs.forEach((g, i) => {
          g.rotation.y = Math.sin(t * 4 + e.z - i * 0.7) * 0.35;
          g.rotation.x = 0.25;
        });
        grin.scale.x = mode === 'wind' ? 1.3 : 1;
      },
    };
  },

  // a hulking brute of rock and embers that slams the ground
  brute() {
    const obj = new THREE.Group();
    const rock = mat(0x4a423c);
    const dark = mat(0x302a26);
    const rig = group(obj);
    // a hunched body: big chest, heavy hips, head sunk low between boulder shoulders
    const chest = group(rig, 0, 1.2, 0);
    const torso = part(chest, new THREE.DodecahedronGeometry(0.75, 0), rock);
    torso.scale.set(1.15, 0.95, 0.9);
    part(rig, new THREE.DodecahedronGeometry(0.45, 0), dark, 0, 0.62, -0.05).scale.set(1.3, 0.8, 1);
    const head = group(chest, 0, 0.55, 0.42);
    part(head, new THREE.DodecahedronGeometry(0.3, 0), rock).scale.set(1.1, 0.9, 1);
    const brow = part(head, new THREE.BoxGeometry(0.5, 0.1, 0.18), dark, 0, 0.1, 0.18);
    brow.rotation.x = 0.3;
    for (const s of [-1, 1]) glow(head, new THREE.BoxGeometry(0.1, 0.05, 0.04), 0xffb04a, s * 0.12, 0.02, 0.27);
    const maw = glow(head, new THREE.BoxGeometry(0.24, 0.04, 0.04), 0xff6a2a, 0, -0.14, 0.24);
    // a molten heart showing through cracks in the chest
    const heart = glow(chest, new THREE.OctahedronGeometry(0.17, 0), 0xffa040, 0, -0.02, 0.62);
    const veins = [];
    const vein = (p, x, y, z, w, h, rz) => {
      const v = glow(p, new THREE.BoxGeometry(w, h, 0.04), 0xff6a2a, x, y, z);
      v.rotation.z = rz;
      veins.push(v);
      return v;
    };
    vein(chest, 0.22, 0.12, 0.6, 0.36, 0.04, 0.6);
    vein(chest, -0.22, 0.1, 0.6, 0.34, 0.04, -0.7);
    vein(chest, 0.1, -0.25, 0.62, 0.28, 0.035, -0.3);
    vein(chest, -0.3, -0.22, 0.55, 0.22, 0.035, 0.4);
    // ember crystals growing out of its back
    for (const [x, y, z, s, rx, rz] of [
      [0.25, 0.45, -0.45, 1, -0.6, -0.3],
      [-0.2, 0.5, -0.5, 1.2, -0.7, 0.3],
      [0.02, 0.2, -0.68, 0.9, -1.1, 0],
      [-0.42, 0.15, -0.5, 0.7, -0.8, 0.6],
    ]) {
      const c = glow(chest, new THREE.ConeGeometry(0.09 * s, 0.42 * s, 5), 0xff8a3d, x, y, z);
      c.rotation.set(rx, 0, rz);
    }
    // arms hang from the shoulders: boulder, forearm, a huge fist near the ground
    const arms = [-1, 1].map((s) => {
      const sh = group(chest, s * 0.85, 0.35, 0.05);
      part(sh, new THREE.DodecahedronGeometry(0.42, 0), rock).scale.set(1, 0.85, 1);
      const up = part(sh, new THREE.DodecahedronGeometry(0.28, 0), dark, s * 0.1, -0.45, 0.05);
      up.scale.set(1, 1.5, 1);
      const fist = part(sh, new THREE.DodecahedronGeometry(0.36, 0), rock, s * 0.12, -0.98, 0.12);
      fist.scale.set(1.1, 0.95, 1.1);
      vein(sh, s * 0.1, -0.45, 0.28, 0.05, 0.3, s * 0.2);
      for (const k of [-1, 0, 1]) part(sh, new THREE.BoxGeometry(0.09, 0.09, 0.12), dark, s * 0.12 + k * 0.14, -1.15, 0.38);
      return sh;
    });
    // stumpy legs
    for (const s of [-1, 1]) {
      part(rig, new THREE.DodecahedronGeometry(0.26, 0), rock, s * 0.36, 0.38, 0).scale.set(1, 1.3, 1);
      part(rig, new THREE.BoxGeometry(0.38, 0.16, 0.48), dark, s * 0.38, 0.08, 0.06);
    }
    let mode = 'walk';
    let timer = 2;
    return {
      obj,
      mats: [rock, dark],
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
        const heat = 0.42 + Math.sin(t * 4) * 0.1;
        for (const v of veins) v.material.color.setRGB(1, heat, 0.16);
        heart.rotation.y = t * 1.5;
        heart.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
        maw.scale.y = mode === 'wind' ? 2.5 : 1;
        // breathing, a heavy side-to-side walk, fists raised overhead before the slam
        chest.position.y = 1.2 + Math.sin(t * 2) * 0.03;
        const raise = mode === 'wind' ? 2.6 : mode === 'rest' ? 0.4 : 0;
        arms.forEach((a, i) => {
          const sway = mode === 'walk' ? Math.sin(t * 3.4 + i * Math.PI) * 0.25 : 0;
          a.rotation.x += (-raise + sway - a.rotation.x) * 0.2;
        });
        rig.rotation.z = mode === 'walk' ? Math.sin(t * 3.4) * 0.05 : 0;
        chest.rotation.x += ((mode === 'rest' ? 0.35 : 0.12) - chest.rotation.x) * 0.15;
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
const ghostMat = (color, opacity = 0.7) => {
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, transparent: true, opacity, emissive: 0x000000, depthWrite: false });
  m.userData.base = opacity;
  return m;
};
const ghostGlowMat = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false });
// see-through parts cast no shadow
function gpart(group, geo, m, x = 0, y = 0, z = 0) {
  const o = part(group, geo, m, x, y, z);
  o.castShadow = false;
  return o;
}
function ghostEyes(obj, y, z, gap = 0.09, color = 0x9ff0ff) {
  return [-1, 1].map((s) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.03), ghostGlowMat(color));
    e.position.set(s * gap, y, z);
    e.rotation.z = s * 0.2;
    obj.add(e);
    return e;
  });
}
// a ragged hem: thin strips hanging round the bottom of a robe
function tatters(parent, radius, y, count, len, m, seed = 1) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + seed;
    const l = len * (0.6 + (((i * 7 + seed * 13) % 5) / 5) * 0.7);
    const g = group(parent, Math.cos(a) * radius, y, Math.sin(a) * radius);
    g.rotation.y = -a;
    const s = gpart(g, new THREE.ConeGeometry(0.09, l, 3, 1, true), m, 0, -l / 2, 0);
    s.rotation.x = Math.PI;
    out.push(g);
  }
  return out;
}
function halo(obj, color, size, y, opacity = 0.8) {
  const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity }));
  h.scale.set(size, size, 1);
  h.position.y = y;
  obj.add(h);
  return h;
}
const setAlpha = (e, a) => {
  for (const m of e.mats) m.opacity = a * (m.userData.base ?? 0.7);
  for (const m of e.extra) m.opacity = a * (m.userData.base ?? 1);
};
function ghostParts(obj) {
  const extra = [];
  obj.traverse((o) => (o.material?.isMeshBasicMaterial || o.material?.isSpriteMaterial) && !extra.includes(o.material) && extra.push(o.material));
  return extra;
}
// Float towards (nx, nz), sliding along walls.
function drift(e, nx, nz, speed, c) {
  step(e, nx, nz, speed, c);
}

Object.assign(TYPES, {
  // a small wisp that drifts at you, and now and then fades out of reach:
  // a round head trailing a twisting, flame-like tail, with a bright heart inside
  wisp() {
    const obj = new THREE.Group();
    const body = ghostMat(0xd8f6ff, 0.75);
    const rig = group(obj, 0, 0.95, 0);
    gpart(rig, new THREE.SphereGeometry(0.34, 10, 8), body).scale.set(1, 0.95, 1);
    // the tail: three cones, each smaller and further back, curling as it moves
    const tail = [];
    let prev = rig;
    for (let i = 0; i < 3; i++) {
      const g = group(prev, 0, i ? -0.3 : -0.18, i ? -0.05 : -0.02);
      const c = gpart(g, new THREE.ConeGeometry(0.27 - i * 0.07, 0.5 - i * 0.08, 7), body, 0, -0.2, 0);
      c.rotation.x = Math.PI;
      tail.push(g);
      prev = g;
    }
    const heart = gpart(rig, new THREE.IcosahedronGeometry(0.13, 0), ghostGlowMat(0x9ff0ff), 0, -0.02, 0);
    ghostEyes(rig, 0.05, 0.31, 0.11);
    const mouth = gpart(rig, new THREE.TorusGeometry(0.024, 0.01, 4, 8), ghostGlowMat(0x9ff0ff), 0, -0.1, 0.32);
    // two sparks circling it
    const sparks = [0, 1].map(() => gpart(obj, new THREE.OctahedronGeometry(0.04, 0), ghostGlowMat(0xe8ffff)));
    // a soft halo so wisps read against the dark stone
    const hal = halo(obj, 0x9ff0ff, 1.8, 0.9);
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
        rig.position.y = 0.95 + y;
        hal.position.y = 0.9 + y;
        tail.forEach((g, i) => {
          g.rotation.z = Math.sin(t * 5 + e.z - i * 0.9) * (0.25 + i * 0.1);
          g.rotation.x = 0.25 + Math.sin(t * 3.5 - i) * 0.12;
        });
        heart.rotation.set(t * 2, t * 3, 0);
        heart.scale.setScalar(1 + Math.sin(t * 6) * 0.15);
        mouth.scale.setScalar(1 + Math.max(0, Math.sin(t * 2.3 + e.x)) * 0.5);
        sparks.forEach((s, i) => {
          const a = t * 2.4 + i * Math.PI;
          s.position.set(Math.cos(a) * 0.5, 0.95 + y + Math.sin(t * 3 + i) * 0.15, Math.sin(a) * 0.5);
          s.rotation.y = t * 4;
        });
        const a = fade > 0 ? 0.18 + 0.82 * Math.abs(Math.cos(Math.min(1, (1.3 - fade) / 1.3) * Math.PI)) : 1;
        setAlpha(e, e.untouchable ? Math.min(a, 0.22) : a);
      },
    };
    e.extra = ghostParts(obj);
    return e;
  },

  // a tall, tattered wailer that keeps its distance and throws spectral orbs:
  // a peaked hood over a dark face, a ragged gown, bony hands and two drifting candles
  wailer() {
    const obj = new THREE.Group();
    const robe = ghostMat(0x9ab8d8, 0.66);
    const shawl = ghostMat(0x7a90b8, 0.72);
    const rig = group(obj);
    gpart(rig, new THREE.ConeGeometry(0.5, 1.5, 9, 1, true), robe, 0, 0.95, 0);
    const hem = tatters(rig, 0.45, 0.24, 9, 0.38, robe, 2);
    gpart(rig, new THREE.ConeGeometry(0.42, 0.45, 9, 1, true), shawl, 0, 1.5, 0);
    // hood with a drooping peak, the face a hollow
    const hoodG = group(rig, 0, 1.8, 0);
    gpart(hoodG, new THREE.SphereGeometry(0.3, 9, 7), robe).scale.set(1, 1.15, 1.05);
    const peak = gpart(hoodG, new THREE.ConeGeometry(0.16, 0.4, 6), robe, 0, 0.22, -0.2);
    peak.rotation.x = -1.0;
    gpart(hoodG, new THREE.SphereGeometry(0.2, 8, 6), ghostGlowMat(0x0a0d18), 0, -0.04, 0.12);
    ghostEyes(hoodG, -0.01, 0.29, 0.07, 0xc8b0ff);
    // its mouth opens wide when it wails
    const mouth = gpart(hoodG, new THREE.SphereGeometry(0.05, 6, 4), ghostGlowMat(0xc8b0ff), 0, -0.12, 0.29);
    mouth.scale.set(0.8, 0.4, 0.3);
    // long sleeves ending in thin, pale fingers
    const arms = [-1, 1].map((s) => {
      const a = group(rig, s * 0.3, 1.5, 0.08);
      const sleeve = gpart(a, new THREE.ConeGeometry(0.12, 0.7, 5, 1, true), robe, 0, -0.32, 0);
      sleeve.rotation.x = Math.PI;
      for (const k of [-1, 0, 1]) {
        const f = gpart(a, new THREE.BoxGeometry(0.025, 0.16, 0.025), ghostGlowMat(0xe8e0ff), k * 0.04, -0.74, 0);
        f.rotation.z = k * 0.2;
      }
      return a;
    });
    // two candles that drift round it
    const wax = ghostMat(0xe8e0d0, 0.8);
    const candles = [0, 1].map(() => {
      const g = group(obj);
      gpart(g, new THREE.CylinderGeometry(0.05, 0.05, 0.18, 6), wax);
      const flame = gpart(g, new THREE.ConeGeometry(0.035, 0.1, 5), ghostGlowMat(0xd8c0ff), 0, 0.14, 0);
      return { g, flame };
    });
    let mode = 'float';
    let timer = 1.5 + Math.random();
    const e = {
      obj,
      mats: [robe, shawl, wax],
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
        rig.position.y = y;
        const wail = mode === 'wail';
        hoodG.rotation.x = wail ? -0.35 : 0.08;
        mouth.scale.set(0.8, wail ? 1.6 : 0.4, 0.3);
        arms.forEach((a, i) => {
          const s = i ? 1 : -1;
          a.rotation.z = s * (wail ? 2.2 : 0.35 + Math.sin(t * 3 + i) * 0.1);
          a.rotation.x = wail ? -0.3 : -0.15;
        });
        hem.forEach((g, i) => (g.rotation.x = Math.sin(t * 3 + i * 1.3) * 0.25));
        candles.forEach(({ g, flame }, i) => {
          const a = t * 0.9 + i * Math.PI;
          g.position.set(Math.cos(a) * 0.75, 1.2 + Math.sin(t * 1.7 + i * 2) * 0.15, Math.sin(a) * 0.75);
          flame.scale.y = 1 + Math.sin(t * 13 + i) * 0.25;
        });
        setAlpha(e, 1);
      },
    };
    e.extra = ghostParts(obj);
    return e;
  },

  // the revenant: a hulking spectre that vanishes and reappears beside you, then swings.
  // A crowned hood, ghostly pauldrons, a ribcage glowing through the shroud, a lantern and a scythe.
  revenant() {
    const obj = new THREE.Group();
    const shroud = ghostMat(0x7f9cc4, 0.68);
    const armor = ghostMat(0x52607e, 0.85);
    const rig = group(obj);
    gpart(rig, new THREE.ConeGeometry(0.85, 2.3, 10, 1, true), shroud, 0, 1.25, 0);
    const hem = tatters(rig, 0.8, 0.2, 11, 0.5, shroud, 3);
    // ribs glowing through the shroud
    const ribs = [];
    for (let i = 0; i < 4; i++) {
      const r = gpart(rig, new THREE.TorusGeometry(0.24 - i * 0.025, 0.018, 3, 10, Math.PI * 1.2), ghostGlowMat(0x7ff0ff), 0, 1.95 - i * 0.14, 0.12);
      r.rotation.set(Math.PI / 2, 0, -Math.PI * 0.1 + Math.PI / 2 - Math.PI * 0.6);
      ribs.push(r);
    }
    gpart(rig, new THREE.BoxGeometry(0.04, 0.6, 0.04), ghostGlowMat(0x7ff0ff), 0, 1.75, 0.02);
    // pauldrons of old, ghostly armour
    for (const s of [-1, 1]) {
      const p = gpart(rig, new THREE.SphereGeometry(0.3, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), armor, s * 0.55, 2.12, 0);
      p.scale.set(1.15, 0.8, 1);
      p.rotation.z = -s * 0.35;
      for (const k of [0, 1]) {
        const sp = gpart(rig, new THREE.ConeGeometry(0.05, 0.26, 4), armor, s * (0.55 + k * 0.12), 2.32, -0.05 + k * 0.08);
        sp.rotation.z = -s * 0.6;
      }
    }
    // the hood, crowned with thin spikes, over a black face
    const hoodG = group(rig, 0, 2.5, -0.02);
    gpart(hoodG, new THREE.ConeGeometry(0.45, 0.9, 8), shroud, 0, 0.1, -0.03);
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + (i / 4) * 1.8;
      const c = gpart(hoodG, new THREE.ConeGeometry(0.04, 0.32 - Math.abs(a) * 0.08, 4), armor, Math.sin(a) * 0.3, 0.3, -0.05 + Math.cos(a) * 0.15);
      c.rotation.z = -a * 0.4;
    }
    gpart(hoodG, new THREE.SphereGeometry(0.28, 8, 6), ghostGlowMat(0x05070e), 0, -0.15, 0.17);
    const eyes = ghostEyes(hoodG, -0.1, 0.42, 0.11, 0x7ff0ff);
    // a lantern swinging from the left hand
    const lanternArm = group(rig, -0.75, 1.9, 0.15);
    gpart(lanternArm, new THREE.ConeGeometry(0.16, 0.6, 5, 1, true), shroud, 0, -0.25, 0).rotation.x = Math.PI;
    const lantern = group(lanternArm, 0, -0.6, 0.05);
    gpart(lantern, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 3), ghostGlowMat(0x9fb0c8), 0, -0.15, 0);
    const box = group(lantern, 0, -0.4, 0);
    gpart(box, new THREE.CylinderGeometry(0.1, 0.12, 0.2, 6, 1, true), armor);
    gpart(box, new THREE.ConeGeometry(0.12, 0.1, 6), armor, 0, 0.15, 0);
    const lanternFlame = gpart(box, new THREE.OctahedronGeometry(0.07, 0), ghostGlowMat(0xb8ffff));
    const lanternHalo = halo(box, 0x7ff0ff, 0.9, 0, 0.7);
    // a spectral scythe: a wrapped shaft, a long curved blade with a bright edge
    const scythe = group(obj, 0.8, 1.6, 0.2);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x2a2a38, transparent: true, flatShading: true, emissive: 0x000000 });
    poleMat.userData.base = 1;
    part(scythe, new THREE.CylinderGeometry(0.045, 0.04, 2.5, 6), poleMat);
    for (const y of [-0.6, -0.3, 0.4]) part(scythe, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 6), armor, 0, y, 0).castShadow = false;
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.quadraticCurveTo(-0.55, 0.25, -1.15, -0.25);
    bladeShape.quadraticCurveTo(-0.6, 0.05, 0, -0.16);
    bladeShape.lineTo(0, 0);
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.03, bevelEnabled: false, curveSegments: 8 });
    bladeGeo.translate(0, 0, -0.015);
    gpart(scythe, bladeGeo, ghostGlowMat(0x9ff0ff), 0, 1.15, 0);
    gpart(scythe, new THREE.OctahedronGeometry(0.08, 0), ghostGlowMat(0xd8ffff), 0, 1.22, 0);
    halo(scythe, 0x7ff0ff, 1.4, 1.1, 0.35);
    let mode = 'drift';
    let timer = 2.5;
    const e = {
      obj,
      mats: [shroud, armor, poleMat],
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
        rig.position.y = y;
        scythe.position.y = 1.6 + y;
        hoodG.rotation.x = mode === 'wind' ? -0.25 : 0.05;
        hem.forEach((g, i) => (g.rotation.x = Math.sin(t * 2.4 + i * 1.1) * 0.22));
        lantern.rotation.z = Math.sin(t * 2.1) * 0.3;
        lantern.rotation.x = Math.sin(t * 1.7 + 1) * 0.2;
        lanternFlame.rotation.y = t * 3;
        lanternHalo.material.opacity = 0.55 + Math.sin(t * 9) * 0.12;
        const pulse = 0.75 + Math.sin(t * 3) * 0.25;
        ribs.forEach((r) => r.material.color.setRGB(0.5 * pulse, 0.94 * pulse, pulse));
        eyes.forEach((m) => (m.scale.x = mode === 'wind' ? 1.5 : 1));
        const a = mode === 'vanish' ? Math.max(0, timer / 0.45) : mode === 'appear' ? 1 - timer / 0.35 : 1;
        setAlpha(e, a);
        lanternHalo.material.opacity *= a;
      },
    };
    e.extra = ghostParts(obj);
    return e;
  },
});

// ---------------- the Rune Archive (Academy road): ink and paper ----------------
Object.assign(TYPES, {
  // a scuttling blot of spilt ink: splashes for spines, big eyes, a quill stuck in its back
  inkling() {
    const obj = new THREE.Group();
    const ink = mat(0x1a1830);
    const gloss = mat(0x2c2a52);
    // a glossy puddle it drags along
    const puddle = part(obj, new THREE.CircleGeometry(0.5, 10), mat(0x0e0c1a), 0, 0.02, 0);
    puddle.rotation.x = -Math.PI / 2;
    puddle.castShadow = false;
    const rig = group(obj, 0, 0.3, 0);
    const blob = part(rig, new THREE.SphereGeometry(0.34, 9, 7), ink);
    blob.scale.set(1.15, 0.72, 1.15);
    part(rig, new THREE.SphereGeometry(0.12, 6, 4), gloss, -0.12, 0.18, 0.08).scale.set(1, 0.4, 1); // a shine
    // splash spines along its back
    const spines = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const g = group(rig, Math.cos(a) * 0.22, 0.12, Math.sin(a) * 0.22 - 0.04);
      g.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
      const s = part(g, new THREE.ConeGeometry(0.06, 0.24, 4), ink, 0, 0.1, 0);
      part(g, new THREE.SphereGeometry(0.045, 5, 3), ink, 0, 0.24, 0);
      spines.push({ g, s });
    }
    // big round eyes with dark pupils
    const pupils = [-1, 1].map((s) => {
      glow(rig, new THREE.SphereGeometry(0.085, 8, 6), 0xd8ecff, s * 0.13, 0.08, 0.27);
      return glow(rig, new THREE.SphereGeometry(0.04, 6, 4), 0x0a0814, s * 0.13, 0.08, 0.35);
    });
    // a quill, nib first, stuck in its back
    const quill = group(rig, 0.1, 0.2, -0.15);
    quill.rotation.set(-0.6, 0, -0.35);
    part(quill, new THREE.ConeGeometry(0.025, 0.12, 4), mat(0xc8a050), 0, -0.04, 0).rotation.x = Math.PI;
    part(quill, new THREE.CylinderGeometry(0.012, 0.012, 0.36, 4), mat(0xe8e0c8), 0, 0.17, 0);
    const vane = part(quill, new THREE.PlaneGeometry(0.1, 0.3), mat(0xe8e0c8, { side: THREE.DoubleSide }), 0.04, 0.22, 0);
    vane.rotation.y = 0.4;
    const drips = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const d = part(obj, new THREE.SphereGeometry(0.1, 6, 4), ink, Math.cos(a) * 0.4, 0.08, Math.sin(a) * 0.4);
      d.scale.y = 0.5;
      drips.push(d);
    }
    return {
      obj,
      mats: [ink, gloss],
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
        const w = Math.sin(t * 12 + e.x);
        rig.scale.set(1 + w * 0.06, 1 - w * 0.07, 1);
        rig.position.y = 0.3 + Math.max(0, w) * 0.04;
        spines.forEach(({ g }, i) => (g.scale.y = 1 + Math.sin(t * 8 + i * 1.7) * 0.2));
        drips.forEach((d, i) => (d.position.y = 0.08 + Math.max(0, Math.sin(t * 10 + i)) * 0.06));
        // blinks now and then
        const blink = (t * 0.7 + e.z) % 3 < 0.08;
        pupils.forEach((p) => (p.scale.y = blink ? 0.1 : 1));
      },
    };
  },

  // an open book flapping its pages, circling and throwing paper darts:
  // gilded covers, a ribbon for a tail, an eye drawn on its pages and loose sheets swirling round it
  pageflyer() {
    const obj = new THREE.Group();
    const cover = mat(0x5a2a2a);
    const page = mat(0xe9dcb8);
    const gold = mat(0xc89a48);
    const book = group(obj, 0, 1.3, 0);
    const wings = [-1, 1].map((s) => {
      const w = group(book);
      part(w, new THREE.BoxGeometry(0.5, 0.04, 0.62), cover, s * 0.25, 0, 0);
      part(w, new THREE.BoxGeometry(0.44, 0.04, 0.56), page, s * 0.23, 0.03, 0);
      part(w, new THREE.BoxGeometry(0.42, 0.03, 0.54), mat(0xd8c8a0), s * 0.22, 0.055, 0); // a few more pages
      for (const z of [-1, 1]) part(w, new THREE.BoxGeometry(0.1, 0.05, 0.1), gold, s * 0.46, -0.005, z * 0.27); // corner caps
      // inked lines on the page
      for (let k = 0; k < 4; k++) glow(w, new THREE.BoxGeometry(0.26, 0.005, 0.015), 0x5a4a3a, s * 0.24, 0.075, -0.16 + k * 0.08);
      return w;
    });
    part(book, new THREE.BoxGeometry(0.08, 0.1, 0.64), cover, 0, -0.01, 0);
    for (const z of [-0.2, 0, 0.2]) part(book, new THREE.BoxGeometry(0.1, 0.11, 0.04), gold, 0, -0.01, z); // spine bands
    // the eye on the pages: it watches you
    const eyeG = group(book, 0, 0.09, 0.04);
    glow(eyeG, new THREE.SphereGeometry(0.1, 8, 6), 0xfff0d0).scale.set(1.2, 0.35, 0.8);
    const pupil = glow(eyeG, new THREE.SphereGeometry(0.045, 6, 4), 0xc04a1a, 0, 0.03, 0.02);
    pupil.scale.y = 0.4;
    const rune = glow(book, new THREE.OctahedronGeometry(0.09), 0xf0b45a, 0, 0.32, 0);
    // a ribbon bookmark trailing behind
    const ribbon = group(book, 0.05, 0, -0.32);
    const rb = [];
    let prev = ribbon;
    for (let i = 0; i < 3; i++) {
      const g = group(prev, 0, 0, i ? -0.12 : 0);
      part(g, new THREE.BoxGeometry(0.05, 0.01, 0.13), mat(0xa02a2a), 0, 0, -0.06);
      rb.push(g);
      prev = g;
    }
    // loose pages swirling round it
    const loose = [0, 1, 2].map(() => {
      const p = part(obj, new THREE.PlaneGeometry(0.16, 0.2), mat(0xe9dcb8, { side: THREE.DoubleSide }));
      p.castShadow = false;
      return p;
    });
    // a faint rune ring beneath it
    const ring = glow(obj, new THREE.TorusGeometry(0.45, 0.012, 3, 24), 0xf0b45a, 0, 0.5, 0);
    ring.rotation.x = Math.PI / 2;
    let timer = 1.5 + Math.random();
    let mode = 'circle';
    return {
      obj,
      mats: [cover, page, gold],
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
        const flap = mode === 'aim' ? 0.1 : Math.sin(t * 9 + e.x) * 0.5;
        wings[0].rotation.z = 0.3 + flap;
        wings[1].rotation.z = -0.3 - flap;
        const by = 1.3 + Math.sin(t * 2 + e.z) * 0.12;
        book.position.y = by;
        book.rotation.x = mode === 'aim' ? 0.5 : 0.15; // tips its pages at you to aim
        rune.rotation.y = t * 3;
        pupil.position.x = Math.sin(t * 1.3 + e.x) * 0.04;
        eyeG.scale.y = mode === 'aim' ? 1.5 : 1;
        rb.forEach((g, i) => (g.rotation.x = Math.sin(t * 6 - i * 0.8) * 0.35));
        loose.forEach((p, i) => {
          const a = t * 1.6 + (i * Math.PI * 2) / 3;
          p.position.set(Math.cos(a) * 0.7, by - 0.1 + Math.sin(t * 2.5 + i * 2) * 0.2, Math.sin(a) * 0.7);
          p.rotation.set(t * 2 + i, t * 3 + i, t + i);
        });
        ring.position.y = by - 0.8;
        ring.rotation.z = t;
        ring.material.color.setRGB(0.94, 0.7 + Math.sin(t * 3) * 0.1, 0.35);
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
