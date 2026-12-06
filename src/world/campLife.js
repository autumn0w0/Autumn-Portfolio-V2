// Life around the Ashen Camp: the clearings between the five roads, and who lives in them.
//   upper left  - a sand volleyball court (Ser Bumpwell and Old Wynn, mid-rally)
//   upper right - a little beach, half sand and half water, with Pebble the otter
//   lower right - the camp kitchen: tent, cookfire, Snorlax and a small spider
//   bottom      - an overgrown, half-ruined arcade
//   lower left  - the training yard (built in camp.js)
//   centre      - Akhilesh by the fire, with his two cats
// Zones are in screen space (sx east, sy north), like everything else in camp.js.
import * as THREE from 'three';
import { S, faceScreen, glowTexture } from './geo.js';
import { buildAdventurer } from './player.js';
import { Fire } from './effects.js';
import * as P from './props.js';
import { trialCleared } from '../game/build.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sstep = THREE.MathUtils.smoothstep;
export const toS = (x, z) => ({ sx: x * Math.SQRT1_2 - z * Math.SQRT1_2, sy: -x * Math.SQRT1_2 - z * Math.SQRT1_2 });
const at = (sx, sy) => S(sx, sy);
const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
function part(parent, geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
// a cylinder from p to q (world points), added to a batch
function stick(b, p, q, r, color) {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const dz = q[2] - p[2];
  const len = Math.hypot(dx, dy, dz);
  const geo = new THREE.CylinderGeometry(r, r * 1.15, len, 5);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len)));
  b.add(geo, color, { pos: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2] });
}

// ---------------- zones ----------------
export const COURT = { sx: -6.6, sy: 9.0, hx: 3.0, hy: 1.55, rot: -0.5 }; // turned so the net faces the camera
const CA = [Math.cos(COURT.rot), Math.sin(COURT.rot)]; // across the net, player to player
const CN = [-CA[1], CA[0]]; // along the net
const courtS = (a, n) => [COURT.sx + a * CA[0] + n * CN[0], COURT.sy + a * CA[1] + n * CN[1]];
const cAt = (a, n) => at(...courtS(a, n));
export const BEACH = { sx: 6.35, sy: 8.74, rx: 4.4, ry: 3.6 };
export const KITCHEN = { sx: 10.0, sy: -3.3, r: 3.7 };
export const ARCADE = { sx: 0, sy: -10.45, hx: 3.15, hy: 2.15 };
export const WATER_Y = -0.14;
const BU = [0.588, 0.809]; // beach "up": away from the fire
const BV = [0.809, -0.588]; // along the shore

function courtD(sx, sy) {
  const dx = sx - COURT.sx;
  const dy = sy - COURT.sy;
  return Math.max(Math.abs(dx * CA[0] + dy * CA[1]) / COURT.hx, Math.abs(dx * CN[0] + dy * CN[1]) / COURT.hy);
}
const arcadeD = (sx, sy) => Math.max(Math.abs(sx - ARCADE.sx) / ARCADE.hx, Math.abs(sy - ARCADE.sy) / ARCADE.hy);
const kitchenD = (sx, sy) => Math.hypot(sx - KITCHEN.sx, sy - KITCHEN.sy) / KITCHEN.r;
function beachUV(sx, sy) {
  const dx = sx - BEACH.sx;
  const dy = sy - BEACH.sy;
  return { u: dx * BU[0] + dy * BU[1], v: dx * BV[0] + dy * BV[1] };
}
const beachE = (u, v) => Math.hypot(v / BEACH.rx, u / BEACH.ry);
const shore = (v) => 0.1 + 0.35 * Math.sin(v * 1.1 + 0.6);
// beach-local (u, v) to screen
const beachS = (u, v) => [BEACH.sx + u * BU[0] + v * BV[0], BEACH.sy + u * BU[1] + v * BV[1]];
const beachAt = (u, v) => at(...beachS(u, v));
function depthUV(u, v) {
  return clamp01((u - shore(v)) / 0.9) * clamp01((0.96 - beachE(u, v)) / 0.16);
}
// 0 on land, rising to 1 in the deepest water
export function waterDepth(x, z) {
  const { sx, sy } = toS(x, z);
  const { u, v } = beachUV(sx, sy);
  return depthUV(u, v);
}

// How flat the ground is kept (1 = dead flat), for the terrain.
export function zoneFlat(x, z) {
  const { sx, sy } = toS(x, z);
  const { u, v } = beachUV(sx, sy);
  return Math.max(
    1 - sstep(courtD(sx, sy), 1.0, 1.5),
    1 - sstep(beachE(u, v), 1.0, 1.6),
    1 - sstep(kitchenD(sx, sy), 0.9, 1.4),
    1 - sstep(arcadeD(sx, sy), 1.0, 1.5),
  );
}
// Height added on top of the (flattened) terrain: a sandy bank and the water's bed.
export function zoneHeight(x, z) {
  const { sx, sy } = toS(x, z);
  const { u, v } = beachUV(sx, sy);
  const e = beachE(u, v);
  if (e > 1.6) return 0;
  return 0.02 * (1 - sstep(e, 1.0, 1.6)) - 0.62 * depthUV(u, v);
}
// true where scatter (grass, rocks, bushes) should stay away
export function inZone(x, z, pad = 0) {
  const { sx, sy } = toS(x, z);
  const { u, v } = beachUV(sx, sy);
  return courtD(sx, sy) < 1 + pad || beachE(u, v) < 1 + pad || kitchenD(sx, sy) < 1 + pad || arcadeD(sx, sy) < 1 + pad;
}
const SAND = new THREE.Color(0xa58c5c);
const WET = new THREE.Color(0x6e5c40);
const BED = new THREE.Color(0x22383c);
const COURT_SAND = new THREE.Color(0x9a8256);
const FLOOR = new THREE.Color(0x3f3d44);
const TRAMPLED = new THREE.Color(0x4f4232);
// Ground colour inside the zones (n2 is a 0..1 noise for ragged edges).
export function zoneColor(x, z, c, n2) {
  const { sx, sy } = toS(x, z);
  c.lerp(COURT_SAND, 1 - sstep(courtD(sx, sy), 0.92, 1.1 + n2 * 0.25));
  const { u, v } = beachUV(sx, sy);
  const e = beachE(u, v);
  c.lerp(SAND, 1 - sstep(e, 0.95, 1.08 + n2 * 0.2));
  if (e < 1.05) {
    const d = depthUV(u, v);
    c.lerp(WET, clamp01(1 - Math.abs(u - shore(v) - 0.1) / 0.55) * 0.8);
    c.lerp(BED, sstep(d, 0.1, 0.5));
  }
  c.lerp(TRAMPLED, (1 - sstep(kitchenD(sx, sy), 0.6, 1.0 + n2 * 0.3)) * 0.75);
  c.lerp(FLOOR, (1 - sstep(arcadeD(sx, sy), 0.85, 1.05 + n2 * 0.2)) * 0.8);
}

// ---------------- dialogue ----------------
// A talk handler in main.js opens whatever an interactable's talk() returns.
function cycler(lines, per) {
  let i = 0;
  return () => {
    const out = [];
    for (let k = 0; k < per; k++) out.push(lines[(i + k) % lines.length]);
    i = (i + per) % lines.length;
    return out;
  };
}
function picker(pool, n) {
  return () => {
    const rest = pool.slice();
    const out = [];
    while (out.length < n && rest.length) out.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
    return out;
  };
}

const knightLines = (() => {
  let first = true;
  const more = picker(
    [
      'Fun fact: he wrote every polygon of me by hand. In code. If you’re hiring, that’s your cue.',
      'I asked for a dragon to fight. I got a volleyball net. Honestly? Better deal.',
      'You can’t scroll this portfolio. You have to walk it. I think that’s beautiful. My knees disagree.',
      'Every time someone opens this page, the rally starts over. This is rally number ten thousand. Probably. I stopped counting at two.',
      'Don’t tell Wynn, but I practise my serve in the training yard. On the dummy. The dummy did not enjoy it.',
      'Have you been to the beach? There’s an otter. The otter is the real main character here.',
      'Go and say hi to Akhilesh by the fire. He’ll pretend he didn’t build me.',
      'Psst. Somebody dropped a note by the old wall out west, past the court. You didn’t hear it from me. You heard it from a knight in a bucket.',
      'I’m not sweating. The helmet is sweating. There’s a difference.',
    ],
    2,
  );
  return () => {
    if (first) {
      first = false;
      return [
        'Oh! A visitor. Hi. Yes, I know I’m a knight in somebody’s portfolio. Don’t make it weird.',
        'While I’m stuck in Autumn’s portfolio, I’m making the most of it by improving my volleyball skills.',
      ];
    }
    return more();
  };
})();

const wynnLines = cycler(
  [
    'Keep your eyes on the ball, not on the knight. He talks too much.',
    'Forty years on the road, and I end up as a setter. The kingdom has a sense of humour.',
    'The trick is soft hands. Same with people. Same with code, he tells me.',
    'Bumpwell thinks he’s winning. I let him think it. It keeps the rally going.',
    'There’s an otter down at the beach who plays better than both of us.',
    'Every rally ends. The good ones teach you something before they do.',
    'Akhilesh plays too, when he thinks nobody is watching. Terrible serve. Wonderful spirit.',
    'Stretch before you take the Gate road. Trust an old man on this.',
    'Sand gets everywhere. Your boots, your pack, your soul.',
    'Win or lose, we eat at the cookfire after. Snorlax always gets there first.',
    'Ten thousand rallies, and that net has never moved an inch. I respect that net.',
    'Go on, wanderer. The kingdom won’t explore itself. Well, it might. But you’d miss it.',
  ],
  3,
);

// ---------------- the volleyball court (upper left) ----------------
function netTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d');
  x.strokeStyle = 'rgba(225,218,200,0.9)';
  x.lineWidth = 4;
  for (let i = 0; i <= 256; i += 14) {
    x.beginPath();
    x.moveTo(i, 8);
    x.lineTo(i, 64);
    x.stroke();
  }
  for (let j = 10; j <= 64; j += 13) {
    x.beginPath();
    x.moveTo(0, j);
    x.lineTo(256, j);
    x.stroke();
  }
  x.fillStyle = 'rgba(236,230,214,1)';
  x.fillRect(0, 0, 256, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildCourt({ scene, b, addCol, updaters, interactables }) {
  const C = COURT;
  const line = (a1, n1, a2, n2) => {
    const a = cAt(a1, n1);
    const c = cAt(a2, n2);
    const m = cAt((a1 + a2) / 2, (n1 + n2) / 2);
    const len = Math.hypot(c.x - a.x, c.z - a.z);
    b.add(new THREE.BoxGeometry(0.07, 0.02, len + 0.07), 0xd8ccae, { pos: [m.x, 0.035, m.z], rot: [0, Math.atan2(c.x - a.x, c.z - a.z), 0], jitter: 0.02 });
  };
  line(-2.6, -1.25, 2.6, -1.25);
  line(-2.6, 1.25, 2.6, 1.25);
  line(-2.6, -1.25, -2.6, 1.25);
  line(2.6, -1.25, 2.6, 1.25);

  // net and posts
  const pa = cAt(0, -1.6);
  const pb = cAt(0, 1.6);
  for (const p of [pa, pb]) {
    b.add(new THREE.CylinderGeometry(0.055, 0.07, 1.75, 6), 0x3a2c20, { pos: [p.x, 0.875, p.z] });
    b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 6), 0x2c241c, { pos: [p.x, 0.06, p.z] });
  }
  const nc = cAt(0, 0);
  const netLen = Math.hypot(pb.x - pa.x, pb.z - pa.z);
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(netLen, 0.72),
    new THREE.MeshLambertMaterial({ map: netTexture(), transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, emissive: 0x2a2620 }),
  );
  net.position.set(nc.x, 1.3, nc.z);
  const dir = S(CN[0], CN[1]);
  net.rotation.y = Math.atan2(-dir.z, dir.x);
  scene.add(net);
  for (let k = 0; k <= 6; k++) {
    const q = cAt(0, -1.6 + (3.2 * k) / 6);
    addCol([{ x: q.x, z: q.z, r: 0.18 }]);
  }

  // a ball bag and a water jug by the sideline
  const bag = cAt(-2.8, -1.8);
  b.add(new THREE.IcosahedronGeometry(0.28, 0), 0x6a5a3e, { pos: [bag.x, 0.22, bag.z], scale: [1, 0.8, 1] });
  b.add(new THREE.SphereGeometry(0.15, 8, 6), 0xe8dcc0, { pos: [bag.x + 0.3, 0.15, bag.z - 0.1] });
  const jug = cAt(2.9, -1.7);
  b.add(new THREE.CylinderGeometry(0.13, 0.16, 0.42, 7), 0x7a5a3a, { pos: [jug.x, 0.21, jug.z] });

  // the players
  const knight = makeKnight();
  const wynn = makeWynn();
  scene.add(knight.root, wynn.root);
  const ballMat = lam(0xf0e4c4, { emissive: 0x2a2418 });
  const ball = part(scene, new THREE.SphereGeometry(0.17, 10, 8), ballMat);
  const band = part(ball, new THREE.TorusGeometry(0.17, 0.018, 4, 16), lam(0x3a6aa0), 0, 0, 0, false);
  band.rotation.x = Math.PI / 2;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  const SX = [-2.05, 2.05]; // across the net
  const face = [1, -1];
  const syOf = (i, time) => (i ? Math.sin(time * 0.71 + 2) : Math.sin(time * 0.93)) * 0.75; // along the net
  const hand = (i, time) => ({ sx: SX[i] + face[i] * 0.3, sy: syOf(i, time) });
  const H = 1.25; // seconds per pass
  const cols = [0, 1].map((i) => {
    const q = cAt(SX[i], 0);
    const c = { x: q.x, z: q.z, r: 0.42 };
    addCol([c]);
    return c;
  });
  const its = [
    { id: 'talk:knight', r: 2.3, y: 2.7, label: 'Talk to Ser Bumpwell', talk: () => ({ name: 'Ser Bumpwell', title: 'Knight of the volleyball court', lines: knightLines() }) },
    { id: 'talk:wynn', r: 2.3, y: 2.6, label: 'Talk to Old Wynn', talk: () => ({ name: 'Old Wynn', title: 'Setter, sage, sand enthusiast', lines: wynnLines() }) },
  ];
  its.forEach((it) => interactables.push(it));
  const rigs = [knight, wynn];
  const last = [0, 0];

  updaters.push((dt, t) => {
    const k = Math.floor(t / H);
    const p = t / H - k;
    const from = k % 2;
    const to = 1 - from;
    const a = hand(from, k * H);
    const c = hand(to, (k + 1) * H);
    const sx = a.sx + (c.sx - a.sx) * p;
    const sy = a.sy + (c.sy - a.sy) * p;
    const y = 2.0 + 2.5 * 4 * p * (1 - p);
    const w = cAt(sx, sy);
    ball.position.set(w.x, y, w.z);
    ball.rotation.set(t * 5, t * 3, 0);
    shadow.position.set(w.x, 0.04, w.z);
    shadow.material.opacity = 0.35 - (y - 2) * 0.06;

    rigs.forEach((r, i) => {
      const s = syOf(i, t);
      const q = cAt(SX[i], s);
      const moving = Math.abs(s - last[i]) / Math.max(dt, 1e-3);
      last[i] = s;
      // how close this player is to touching the ball
      const reach = i === from ? clamp01(1 - p / 0.16) : clamp01((p - 0.78) / 0.22);
      r.root.position.set(q.x, reach * reach * 0.14, q.z);
      r.arms.forEach((arm, j) => {
        arm.rotation.x = -0.35 - reach * 2.5;
        arm.rotation.z = (j ? -1 : 1) * (0.12 + reach * 0.15);
      });
      const step = Math.min(1, moving * 1.5);
      r.legs.forEach((leg, j) => (leg.rotation.x = Math.sin(t * 9 + j * Math.PI) * 0.45 * step));
      r.body.position.y = Math.abs(Math.sin(t * 9)) * 0.03 * step;
      r.head.rotation.x = -0.35 * reach;
      cols[i].x = q.x;
      cols[i].z = q.z;
      its[i].x = q.x;
      its[i].z = q.z;
    });
  });
}

// Ser Bumpwell: a stocky knight in crimson-and-charcoal plate, slab-faced great helm with an amber visor,
// and two swords crossed on his back.
function makeKnight() {
  const r = buildAdventurer({ cloak: 0x8e2a24, trim: 0xd8a84a, leather: 0x2e2a2c, boots: 0x1e1b1c, pack: false, lantern: false });
  r.root.rotation.y = faceScreen(CA[0], CA[1] - 0.25);
  r.head.children.forEach((c) => (c.visible = false));
  // no cloak for this one: hide the rig's cloak, hem, mantle and clasp
  r.torso.children.forEach((c) => {
    const t = c.geometry && c.geometry.type;
    const g = c.geometry && c.geometry.parameters;
    if (t === 'TorusGeometry' || t === 'SphereGeometry' || (g && (g.openEnded || g.radiusBottom === 0.42))) c.visible = false;
  });

  const red = lam(0x9a2c26, { emissive: 0x1a0504 });
  const redDk = lam(0x6e1e1c, { emissive: 0x120303 });
  const char = lam(0x2e2a2c);
  const strap = lam(0x4a3428);
  const brass = lam(0xd8a84a);
  const steel = lam(0x8a8e94, { emissive: 0x101214 });

  r.torso.scale.set(1.14, 1, 1.12);

  // breastplate: a chunky faceted chest with a darker waist band
  const chest = part(r.torso, new THREE.CylinderGeometry(0.3, 0.25, 0.4, 6), red, 0, 0.48, 0.02);
  chest.rotation.y = Math.PI / 6;
  part(r.torso, new THREE.BoxGeometry(0.34, 0.16, 0.08), redDk, 0, 0.5, 0.25).rotation.x = -0.15;
  part(r.torso, new THREE.CylinderGeometry(0.25, 0.27, 0.16, 6), char, 0, 0.2, 0).rotation.y = Math.PI / 6;
  part(r.torso, new THREE.CylinderGeometry(0.3, 0.3, 0.08, 7), strap, 0, 0.06, 0); // heavy belt
  part(r.torso, new THREE.BoxGeometry(0.1, 0.09, 0.05), brass, 0, 0.06, 0.3);
  // tasset and a crimson fauld at the front
  part(r.torso, new THREE.BoxGeometry(0.22, 0.2, 0.06), red, 0, -0.06, 0.24).rotation.x = 0.12;

  // great helm: a squared slab face with a glowing amber slit
  part(r.head, new THREE.CylinderGeometry(0.22, 0.24, 0.46, 8), red, 0, 0.02, 0);
  part(r.head, new THREE.SphereGeometry(0.22, 8, 4, 0, TAU, 0, Math.PI / 2), red, 0, 0.25, 0);
  part(r.head, new THREE.BoxGeometry(0.05, 0.28, 0.46), char, 0, 0.3, 0); // crest ridge
  part(r.head, new THREE.BoxGeometry(0.34, 0.3, 0.08), redDk, 0, -0.04, 0.2); // face slab
  part(r.head, new THREE.BoxGeometry(0.36, 0.06, 0.1), char, 0, 0.06, 0.22); // brow
  part(r.head, new THREE.BoxGeometry(0.28, 0.035, 0.02), basic(0xffb050), 0, 0.02, 0.255, false); // visor slit
  for (const s of [-1, 1]) part(r.head, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 6), char, s * 0.235, 0.0, 0).rotation.z = Math.PI / 2; // rivets
  part(r.head, new THREE.CylinderGeometry(0.2, 0.25, 0.08, 8), char, 0, -0.24, 0); // gorget

  // arms: big angled pauldrons, crimson vambraces, charcoal gauntlets
  r.arms.forEach((a, i) => {
    const s = i ? 1 : -1;
    a.children[0].material = char;
    const pd = part(a, new THREE.BoxGeometry(0.3, 0.16, 0.3), red, s * 0.04, 0.03, 0);
    pd.rotation.z = s * -0.35;
    part(a, new THREE.BoxGeometry(0.32, 0.04, 0.32), char, s * 0.06, -0.06, 0).rotation.z = s * -0.35;
    part(a, new THREE.BoxGeometry(0.17, 0.22, 0.18), red, 0, -0.36, 0);
    part(a, new THREE.BoxGeometry(0.15, 0.15, 0.15), char, 0, -0.55, 0.01);
  });

  // legs: charcoal with crimson knee guards and greaves
  r.legs.forEach((l) => {
    l.children[0].material = char;
    part(l, new THREE.BoxGeometry(0.2, 0.14, 0.12), red, 0, -0.42, 0.08).rotation.x = 0.2;
    part(l, new THREE.BoxGeometry(0.21, 0.24, 0.24), redDk, 0, -0.6, 0.03);
  });

  // two swords crossed on his back, hilts up over the shoulders
  const swordRack = new THREE.Group();
  r.torso.add(swordRack);
  swordRack.position.set(0, 0.36, -0.3); // behind the torso (front is +z)

  [-1, 1].forEach((s, i) => {
    const sword = new THREE.Group();
    swordRack.add(sword);
    sword.position.z = i ? -0.03 : 0; // small offset so the blades don't overlap
    sword.rotation.z = s * 0.65;      // the X pattern

    // blade (pointing down) with a tapered tip
    part(sword, new THREE.BoxGeometry(0.07, 0.62, 0.02), steel, 0, -0.16, 0);
    const tip = part(sword, new THREE.ConeGeometry(0.05, 0.1, 4), steel, 0, -0.52, 0);
    tip.rotation.set(Math.PI, Math.PI / 4, 0);
    tip.scale.z = 0.3;
    part(sword, new THREE.BoxGeometry(0.02, 0.5, 0.025), char, 0, -0.12, 0); // fuller (groove)

    // hilt: crossguard, leather grip, brass pommel
    part(sword, new THREE.BoxGeometry(0.22, 0.04, 0.05), brass, 0, 0.17, 0);
    part(sword, new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), strap, 0, 0.26, 0);
    part(sword, new THREE.SphereGeometry(0.035, 6, 4), brass, 0, 0.35, 0);
  });

  // X-shaped harness over the chest to hold the swords
  for (const s of [-1, 1]) {
    const band = part(r.torso, new THREE.BoxGeometry(0.05, 0.62, 0.62), strap, 0, 0.38, 0);
    band.rotation.z = s * 0.6;
  }
  part(r.torso, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 8), brass, 0, 0.38, 0.32)
    .rotation.x = Math.PI / 2; // buckle where the straps cross

  return r;
}

// Old Wynn: a weathered ranger with a grey beard and a whistle.
function makeWynn() {
  const r = buildAdventurer({ cloak: 0x2f5a5e, trim: 0xc9b27a, leather: 0x5a4632, boots: 0x2a201a, pack: false, lantern: false, eyes: 0xbfe8ff });
  r.root.rotation.y = faceScreen(-CA[0], -CA[1] - 0.25);
  const beard = part(r.head, new THREE.ConeGeometry(0.11, 0.3, 6), lam(0xb8b2a6), 0, -0.2, 0.15);
  beard.rotation.x = Math.PI + 0.25;
  part(r.torso, new THREE.CylinderGeometry(0.025, 0.025, 0.09, 6), lam(0xd8c070), 0.06, 0.42, 0.27).rotation.x = Math.PI / 2;
  return r;
}

// ---------------- the beach (upper right) ----------------
function buildBeach({ scene, b, addCol, updaters, interactables, rand }) {
  // water: a rippling disc under the sand; the terrain hides everything but the pool
  const wgeo = new THREE.RingGeometry(0.001, 1, 40, 8).rotateX(-Math.PI / 2);
  const wpos = wgeo.attributes.position;
  const base = Float32Array.from(wpos.array);
  const water = new THREE.Mesh(wgeo, lam(0x2c6a80, { emissive: 0x0c2a36, transparent: true, opacity: 0.86 }));
  const c = beachAt(0, 0);
  water.position.set(c.x, WATER_Y, c.z);
  water.scale.set(BEACH.rx, 1, BEACH.ry);
  const T = S(BV[0], BV[1]);
  water.rotation.y = Math.atan2(-T.z, T.x);
  water.receiveShadow = true;
  scene.add(water);

  // foam along the shore, and a few glints on the water
  const foamMat = basic(0xdfeaf0, { transparent: true, opacity: 0.5, depthWrite: false });
  const foams = [];
  for (let v = -3.3; v <= 3.3; v += 0.42) {
    const u = shore(v) + 0.24;
    if (beachE(u, v) > 0.9) continue;
    const q = beachAt(u, v);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.08), foamMat.clone());
    f.rotation.set(-Math.PI / 2, 0, water.rotation.y + Math.atan(0.385 * Math.cos(v * 1.1 + 0.6)));
    f.position.set(q.x, WATER_Y + 0.02, q.z);
    scene.add(f);
    foams.push({ f, v, q });
  }
  const glintMat = new THREE.SpriteMaterial({ map: glowTexture('rgba(220,240,255,1)', 'rgba(150,200,255,0)', 64), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const glints = [
    [1.4, -1.0],
    [2.2, 0.8],
    [1.0, 1.6],
    [2.6, -0.4],
  ].map(([u, v], i) => {
    const s = new THREE.Sprite(glintMat.clone());
    const q = beachAt(u, v);
    s.position.set(q.x, WATER_Y + 0.08, q.z);
    s.scale.set(0.5, 0.5, 1);
    scene.add(s);
    return { s, ph: i * 1.7 };
  });

  updaters.push((dt, t) => {
    for (let i = 0; i < wpos.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      wpos.setY(i, Math.sin(x * 6 + t * 1.3) * 0.018 + Math.cos(z * 7 - t * 1.1) * 0.018);
    }
    wpos.needsUpdate = true;
    wgeo.computeVertexNormals();
    foams.forEach(({ f, v, q }) => {
      const k = Math.sin(t * 0.9 + v * 0.8);
      f.material.opacity = 0.18 + (k * 0.5 + 0.5) * 0.45;
      const push = (k * 0.5 + 0.5) * 0.12;
      const d = S(-BU[0], -BU[1]);
      f.position.set(q.x + d.x * push, WATER_Y + 0.02, q.z + d.z * push);
    });
    glints.forEach(({ s, ph }) => (s.material.opacity = Math.max(0, Math.sin(t * 1.1 + ph)) ** 8));
  });

  // on the sand: an umbrella, a towel, a sandcastle, a bucket, driftwood, shells
  const um = beachAt(-1.7, -1.4);
  b.add(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 5), 0x8a7a64, { pos: [um.x, 1.05, um.z], rot: [0.08, 0, 0.05] });
  for (let k = 0; k < 8; k++) {
    b.add(new THREE.ConeGeometry(1.15, 0.45, 2, 1, true, (k * TAU) / 8, TAU / 8), k % 2 ? 0xe2d6bc : 0xb8483a, { pos: [um.x + 0.08, 2.05, um.z + 0.04], jitter: 0.03 });
  }
  addCol([{ x: um.x, z: um.z, r: 0.15 }]);
  const tw = beachAt(-1.2, -0.3);
  const twAng = Math.atan2(-T.z, T.x);
  b.add(new THREE.BoxGeometry(1.5, 0.03, 0.8), 0x2f5f93, { pos: [tw.x, 0.04, tw.z], rot: [0, twAng, 0], jitter: 0.03 });
  b.add(new THREE.BoxGeometry(1.5, 0.035, 0.16), 0xe2d6bc, { pos: [tw.x, 0.045, tw.z], rot: [0, twAng, 0], jitter: 0.03 });
  // sandcastle
  const sc = beachAt(-0.6, 1.9);
  const sand = 0xb89e6a;
  b.add(new THREE.BoxGeometry(0.7, 0.28, 0.7), sand, { pos: [sc.x, 0.14, sc.z], rot: [0, 0.4, 0], grad: 0.3 });
  for (const [ox, oz] of [
    [0.3, 0.3],
    [-0.3, 0.3],
    [0.3, -0.3],
    [-0.3, -0.3],
  ]) {
    b.add(new THREE.CylinderGeometry(0.11, 0.13, 0.46, 6), sand, { pos: [sc.x + ox, 0.23, sc.z + oz], grad: 0.3 });
    b.add(new THREE.ConeGeometry(0.13, 0.16, 6), 0xa48a58, { pos: [sc.x + ox, 0.54, sc.z + oz] });
  }
  b.add(new THREE.CylinderGeometry(0.14, 0.17, 0.62, 6), sand, { pos: [sc.x, 0.5, sc.z], grad: 0.3 });
  b.add(new THREE.BoxGeometry(0.02, 0.22, 0.02), 0x5a4a3a, { pos: [sc.x, 0.92, sc.z] });
  b.add(new THREE.BoxGeometry(0.14, 0.08, 0.01), 0xc0503a, { pos: [sc.x + 0.07, 0.98, sc.z] });
  addCol([{ x: sc.x, z: sc.z, r: 0.5 }]);
  const bk = beachAt(-1.0, 2.6);
  b.add(new THREE.CylinderGeometry(0.15, 0.11, 0.24, 8), 0xc0503a, { pos: [bk.x, 0.12, bk.z] });
  b.add(new THREE.BoxGeometry(0.06, 0.02, 0.4), 0x3a6aa0, { pos: [bk.x + 0.25, 0.03, bk.z], rot: [0, 0.6, 0] });
  const dw = beachAt(-2.5, 1.2);
  b.add(new THREE.CylinderGeometry(0.1, 0.14, 1.6, 6), 0x6e6252, { pos: [dw.x, 0.12, dw.z], rot: [Math.PI / 2, 0.9, 0.1] });
  for (let i = 0; i < 9; i++) {
    const u = -0.3 - rand() * 2.2;
    const v = (rand() - 0.5) * 6;
    if (beachE(u, v) > 0.9) continue;
    const q = beachAt(u, v);
    if (i % 3 === 0) {
      for (let a = 0; a < 5; a++) b.add(new THREE.BoxGeometry(0.035, 0.02, 0.13), 0xc86a3a, { pos: [q.x + Math.sin((a * TAU) / 5) * 0.05, 0.03, q.z + Math.cos((a * TAU) / 5) * 0.05], rot: [0, (a * TAU) / 5, 0] });
    } else {
      b.add(new THREE.ConeGeometry(0.05, 0.08, 5), i % 2 ? 0xe8d8c8 : 0xd8a8a0, { pos: [q.x, 0.04, q.z], rot: [1.3, rand() * 3, 0] });
    }
  }

  buildOtter({ scene, updaters, interactables, towel: beachAt(-1.0, -0.3) });
}

// Pebble, a small otter: two minutes on the sand, then two minutes floating in the water, and round again.
function buildOtter({ scene, updaters, interactables, towel }) {
  const root = new THREE.Group();
  const core = new THREE.Group();
  root.add(core);
  scene.add(root);
  const fur = lam(0x6b4a32);
  const cream = lam(0xc8ac88);
  const dark = basic(0x0c0806);
  // built lying down: head to +Z, tail to -Z
  part(core, new THREE.SphereGeometry(1, 10, 8), fur).scale.set(0.18, 0.16, 0.34);
  part(core, new THREE.SphereGeometry(1, 8, 6), cream, 0, -0.05, 0.05).scale.set(0.14, 0.12, 0.28);
  const head = new THREE.Group();
  head.position.set(0, 0.05, 0.36);
  core.add(head);
  part(head, new THREE.SphereGeometry(0.14, 9, 7), fur);
  part(head, new THREE.SphereGeometry(0.075, 7, 5), cream, 0, -0.04, 0.1).scale.set(1.2, 0.85, 0.9);
  part(head, new THREE.BoxGeometry(0.06, 0.035, 0.03), dark, 0, -0.01, 0.17, false);
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.022, 6, 4), dark, s * 0.065, 0.045, 0.115, false);
    part(head, new THREE.SphereGeometry(0.035, 6, 4), fur, s * 0.1, 0.1, -0.02);
  }
  const paws = [-1, 1].map((s) => part(core, new THREE.SphereGeometry(0.045, 6, 4), fur, s * 0.1, -0.13, 0.22));
  for (const s of [-1, 1]) part(core, new THREE.SphereGeometry(0.05, 6, 4), fur, s * 0.1, -0.13, -0.22);
  const tail = part(core, new THREE.ConeGeometry(0.075, 0.42, 6), fur, 0, -0.03, -0.5);
  tail.rotation.x = -Math.PI / 2;
  const pebble = part(core, new THREE.DodecahedronGeometry(0.045, 0), lam(0x8a8a90), 0, -0.17, 0.2);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 20).rotateX(-Math.PI / 2), basic(0xdfeaf0, { transparent: true, opacity: 0.4, depthWrite: false }));
  scene.add(ripple);

  const PERIOD = 240; // 2 min on land, 2 min in the water
  const LAND = 116;
  const WALK = 4;
  const entryU = shore(0.2) + 0.35;
  const entry = beachAt(entryU, 0.2);
  const loop = (ph) => {
    const a = ph * TAU;
    const u = entryU + 0.95 - 0.95 * Math.cos(a);
    const v = 0.2 + 1.9 * Math.sin(a);
    return { u, v };
  };
  const it = {
    id: 'talk:pebble',
    x: towel.x,
    z: towel.z,
    r: 2.0,
    y: 1.3,
    label: 'Say hello to Pebble',
    talk: () =>
      inWater
        ? {
            name: 'Pebble',
            title: 'Floating in the shallows',
            lines: ['Pebble is floating on its back in the water, holding its pebble, far out of reach.', 'It’ll paddle back to the sand soon. It always does.'],
          }
        : { name: 'Pebble', title: 'A small otter who loves the water', lines: pebbleLines() },
  };
  interactables.push(it);
  let inWater = false;

  updaters.push((dt, t) => {
    const ph = (t + 30) % PERIOD; // start the visit on the sand
    let x;
    let z;
    let y = 0;
    let heading = 0;
    inWater = false;
    core.rotation.set(0, 0, 0);
    if (ph < LAND) {
      // sitting up on the towel, looking about, now and then grooming
      x = towel.x;
      z = towel.z;
      heading = faceScreen(-0.4, -1);
      core.rotation.x = -1.2;
      core.position.y = 0.47 + Math.sin(t * 2) * 0.01;
      head.rotation.y = Math.sin(t * 0.5) * 0.7;
      head.rotation.x = 0.9;
      const groom = Math.sin(t * 0.37) > 0.7;
      paws.forEach((p, j) => (p.position.z = 0.22 + (groom ? Math.abs(Math.sin(t * 8 + j)) * 0.12 : 0)));
    } else if (ph < LAND + WALK || ph > PERIOD - WALK) {
      // waddling between the towel and the water
      const k = ph < LAND + WALK ? (ph - LAND) / WALK : 1 - (ph - (PERIOD - WALK)) / WALK;
      x = towel.x + (entry.x - towel.x) * k;
      z = towel.z + (entry.z - towel.z) * k;
      heading = Math.atan2(entry.x - towel.x, entry.z - towel.z) + (ph > LAND + WALK ? Math.PI : 0);
      core.position.y = 0.17 + Math.abs(Math.sin(t * 12)) * 0.04;
      core.rotation.z = Math.sin(t * 12) * 0.15;
      head.rotation.set(0, 0, 0);
    } else {
      // floating on its back, drifting round the pool
      inWater = true;
      const s = (ph - LAND - WALK) / (PERIOD - LAND - 2 * WALK);
      const lp = (s * 4) % 1;
      const a = loop(lp);
      const n = loop(lp + 0.01);
      const q = beachAt(a.u, a.v);
      const qn = beachAt(n.u, n.v);
      x = q.x;
      z = q.z;
      heading = Math.atan2(qn.x - q.x, qn.z - q.z);
      core.rotation.z = Math.PI + Math.sin(t * 1.5) * 0.12;
      core.position.y = WATER_Y + 0.08 + Math.sin(t * 2) * 0.02;
      head.rotation.set(-0.3, 0, 0);
      paws.forEach((p, j) => (p.position.z = 0.24 + Math.sin(t * 3 + j) * 0.02));
      y = 0;
    }
    root.position.set(x, y, z);
    root.rotation.y = heading;
    pebble.visible = true;
    shadow.visible = !inWater;
    shadow.position.set(x, 0.04, z);
    ripple.visible = inWater;
    ripple.position.set(x, WATER_Y + 0.03, z);
    ripple.scale.setScalar(1 + ((t * 0.6) % 1) * 0.8);
    ripple.material.opacity = 0.45 * (1 - ((t * 0.6) % 1));
    it.x = x;
    it.z = z;
    it.r = inWater ? 3.2 : 2.0;
    it.label = inWater ? 'Watch Pebble float' : 'Say hello to Pebble';
  });
}
const pebbleLines = cycler(
  [
    'Pebble sniffs your boots, decides you’re alright, and offers you a small, very important pebble.',
    'Otters hold hands while they sleep so they don’t drift apart. Pebble holds its pebble instead.',
    'It squeaks at the water, then at you, then at the water again. The message is clear: swimming is the best thing in the world.',
    'Pebble has made it very clear that the towel is its towel.',
  ],
  1,
);

// ---------------- the camp kitchen (lower right) ----------------
function buildKitchen({ scene, b, addCol, updaters, interactables, rand }) {
  // the tent, moved here from the old resting spot, opening towards the fire
  const tp = at(12.6, -3.6);
  addCol(P.tent(b, tp.x, tp.z, faceScreen(-1, 0.28)));
  const br = at(10.9, -3.0);
  P.bedroll(b, br.x, br.z, faceScreen(0.3, 1));
  for (const [sx, sy, s, a] of [
    [12.2, -1.5, 0.9, 0.4],
    [12.9, -2.0, 0.65, 1.1],
    [12.4, -5.6, 0.8, 0.2],
  ]) {
    const q = at(sx, sy);
    addCol(P.crate(b, q.x, q.z, s, a));
  }
  const ba = at(11.3, -5.7);
  addCol(P.barrel(b, ba.x, ba.z));

  // the cookfire: stone ring, tripod and a bubbling pot
  const cf = at(8.6, -2.2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.add(new THREE.DodecahedronGeometry(0.16, 0), i % 2 ? 0x6a665f : 0x4b4945, { pos: [cf.x + Math.cos(a) * 0.5, 0.08, cf.z + Math.sin(a) * 0.5], rot: [rand(), rand(), rand()] });
  }
  b.add(new THREE.CylinderGeometry(0.42, 0.45, 0.05, 8), 0x2a2522, { pos: [cf.x, 0.03, cf.z] });
  const fire = new Fire(scene, cf.x, cf.z, { size: 0.36, light: 10, range: 9, embers: 14 });
  updaters.push((dt) => fire.update(dt));
  const apex = [cf.x, 1.55, cf.z];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    stick(b, [cf.x + Math.cos(a) * 0.75, 0, cf.z + Math.sin(a) * 0.75], apex, 0.035, 0x3a2c20);
  }
  b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.62, 4), 0x2a2420, { pos: [cf.x, 1.22, cf.z] });
  b.add(new THREE.CylinderGeometry(0.3, 0.24, 0.32, 9), 0x2a2a2e, { pos: [cf.x, 0.76, cf.z], grad: 0.3 });
  b.add(new THREE.TorusGeometry(0.3, 0.025, 4, 12), 0x3a3a3e, { pos: [cf.x, 0.92, cf.z], rot: [Math.PI / 2, 0, 0] });
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.27, 12), basic(0xa8642c));
  soup.rotation.x = -Math.PI / 2;
  soup.position.set(cf.x, 0.9, cf.z);
  scene.add(soup);
  addCol([{ x: cf.x, z: cf.z, r: 0.75 }]);
  const steamMat = new THREE.SpriteMaterial({ map: glowTexture('rgba(230,225,215,0.7)', 'rgba(200,200,200,0)', 64), transparent: true, depthWrite: false });
  const steam = [0, 1, 2].map(() => {
    const s = new THREE.Sprite(steamMat.clone());
    scene.add(s);
    return s;
  });
  updaters.push((dt, t) => {
    soup.material.color.setRGB(0.66 + Math.sin(t * 4) * 0.04, 0.39, 0.17);
    steam.forEach((s, i) => {
      const p = (t * 0.3 + i / 3) % 1;
      s.position.set(cf.x + Math.sin(t + i * 2) * 0.12, 1.0 + p * 1.3, cf.z + Math.cos(t * 0.8 + i) * 0.1);
      const k = 0.3 + p * 0.6;
      s.scale.set(k, k, 1);
      s.material.opacity = Math.sin(p * Math.PI) * 0.35;
    });
  });

  // the prep table, with the good stuff on it
  const tb = at(10.3, -1.2);
  const ta = faceScreen(1, 0.05);
  const ca = Math.cos(ta);
  const sa = Math.sin(ta);
  const onT = (lx, lz) => [tb.x + lx * ca + lz * sa, tb.z - lx * sa + lz * ca];
  b.add(new THREE.BoxGeometry(1.5, 0.08, 0.75), 0x5a4532, { pos: [tb.x, 0.78, tb.z], rot: [0, ta, 0] });
  for (const [lx, lz] of [
    [-0.65, -0.3],
    [0.65, -0.3],
    [-0.65, 0.3],
    [0.65, 0.3],
  ]) {
    const [x, z] = onT(lx, lz);
    b.add(new THREE.BoxGeometry(0.08, 0.76, 0.08), 0x33281f, { pos: [x, 0.38, z] });
  }
  const food = (lx, lz, geo, col, y, o = {}) => {
    const [x, z] = onT(lx, lz);
    b.add(geo, col, { pos: [x, 0.82 + y, z], ...o });
  };
  food(-0.45, 0.05, new THREE.SphereGeometry(0.2, 8, 6), 0xb07a3c, 0.07, { scale: [1.5, 0.6, 0.8], rot: [0, ta, 0] }); // bread
  for (const [lx, lz] of [
    [-0.05, -0.2],
    [0.08, -0.08],
    [-0.1, 0.0],
  ])
    food(lx, lz, new THREE.SphereGeometry(0.07, 7, 5), 0xa83228, 0.07); // apples
  food(0.4, 0.1, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 9, 1, false, 0, Math.PI * 1.6), 0xd8b04a, 0.06); // cheese
  food(0.3, -0.22, new THREE.SphereGeometry(0.12, 7, 5), 0x7a8a98, 0.04, { scale: [2, 0.5, 0.7], rot: [0, ta, 0] }); // fish
  food(0.6, -0.22, new THREE.ConeGeometry(0.08, 0.12, 3), 0x6a7a88, 0.04, { rot: [0, 0, Math.PI / 2] });
  food(0.62, 0.22, new THREE.CylinderGeometry(0.06, 0.055, 0.14, 7), 0x6a4a30, 0.07); // mug
  addCol([
    { x: onT(-0.45, 0)[0], z: onT(-0.45, 0)[1], r: 0.45 },
    { x: onT(0.45, 0)[0], z: onT(0.45, 0)[1], r: 0.45 },
  ]);
  // a sack of potatoes and a basket of apples by Snorlax
  const sk = at(11.4, -1.0);
  b.add(new THREE.IcosahedronGeometry(0.3, 0), 0x8a7450, { pos: [sk.x, 0.27, sk.z], scale: [1, 1.1, 1], grad: 0.3 });
  const bs = at(8.4, -4.4);
  b.add(new THREE.CylinderGeometry(0.28, 0.22, 0.24, 8), 0x7a5a32, { pos: [bs.x, 0.12, bs.z] });
  for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(0.07, 6, 4), i % 3 ? 0xa83228 : 0x9aa83a, { pos: [bs.x + Math.cos(i) * 0.12, 0.27 + (i % 2) * 0.04, bs.z + Math.sin(i) * 0.12] });
  addCol([{ x: bs.x, z: bs.z, r: 0.32 }]);
  const ls = at(7.4, -3.4);
  addCol(P.logSeat(b, ls.x, ls.z, faceScreen(1.2, 1) + Math.PI / 2));

  interactables.push({
    id: 'talk:pot',
    x: cf.x,
    z: cf.z,
    r: 1.9,
    y: 1.9,
    label: 'Look into the cookpot',
    talk: () => ({
      name: 'The cookpot',
      title: 'Always bubbling',
      lines: potLines(),
    }),
  });

  buildSpider({ scene, updaters, interactables, apex });
}
const potLines = cycler(
  [
    'Something is bubbling in the pot. It smells like every one of Akhilesh’s favourite foods at once.',
    'A note is pinned to the table: “Whoever finishes the stew makes the next one. This means you, Snorlax.”',
    'You try a spoonful. It is very good. You feel ready for at least one more dungeon.',
  ],
  1,
);

// A small spider who has strung a web from the tripod and dangles over the soup.
function buildSpider({ scene, updaters, interactables, apex }) {
  const g = new THREE.Group();
  scene.add(g);
  const body = lam(0x2a2018);
  const amber = lam(0xb07a2a);
  part(g, new THREE.SphereGeometry(0.075, 8, 6), body, 0, 0, -0.06).scale.set(1, 0.9, 1.2);
  part(g, new THREE.BoxGeometry(0.06, 0.012, 0.08), amber, 0, 0.065, -0.07, false);
  part(g, new THREE.SphereGeometry(0.048, 7, 5), body, 0, 0, 0.05);
  for (const s of [-1, 1]) part(g, new THREE.SphereGeometry(0.012, 5, 3), basic(0xffb040), s * 0.02, 0.02, 0.09, false);
  const legs = [];
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * 0.03, 0, 0.06 - i * 0.035);
      pv.rotation.y = s * (0.5 + i * 0.35) - (s > 0 ? 0 : Math.PI);
      g.add(pv);
      const l = part(pv, new THREE.BoxGeometry(0.13, 0.012, 0.012), body, 0.065, -0.02, 0, false);
      l.rotation.z = -0.6;
      legs.push(pv);
    }
  // the thread, and a little web between two tripod legs
  const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -1, 0)]), new THREE.LineBasicMaterial({ color: 0xd8d8e0, transparent: true, opacity: 0.6 }));
  thread.position.set(apex[0] + 0.2, apex[1] - 0.05, apex[2] + 0.2);
  scene.add(thread);
  const web = [];
  const wc = new THREE.Vector3(apex[0] - 0.05, apex[1] - 0.3, apex[2] + 0.12);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    web.push(wc.clone(), wc.clone().add(new THREE.Vector3(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0)));
  }
  for (const rr of [0.08, 0.15, 0.21])
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const b2 = ((k + 1) / 8) * TAU;
      web.push(wc.clone().add(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0)), wc.clone().add(new THREE.Vector3(Math.cos(b2) * rr, Math.sin(b2) * rr, 0)));
    }
  const webLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(web), new THREE.LineBasicMaterial({ color: 0xd8d8e0, transparent: true, opacity: 0.35 }));
  const vd = S(0, -1);
  webLines.lookAt(webLines.position.clone().add(new THREE.Vector3(vd.x, 0.3, vd.z)));
  scene.add(webLines);

  updaters.push((dt, t) => {
    const drop = 0.28 + (Math.sin(t * 0.5) * 0.5 + 0.5) * 0.22;
    g.position.set(thread.position.x, thread.position.y - drop - 0.1, thread.position.z);
    g.rotation.set(0, t * 0.4, 0);
    g.scale.setScalar(2);
    thread.scale.y = drop;
    legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 6 + i) * 0.25));
  });
  interactables.push({
    id: 'talk:spider',
    x: thread.position.x + 0.6,
    z: thread.position.z + 0.6,
    r: 1.2,
    y: 2.0,
    label: 'Watch the little spider',
    talk: () => ({
      name: 'A small spider',
      title: 'Lives above the soup',
      lines: ['A little spider has strung a web from the tripod and lowers itself towards the pot, very slowly.', 'It is either guarding the soup or extremely interested in it. Snorlax doesn’t seem to mind either way.'],
    }),
  });
}

// ---------------- the overgrown arcade (bottom) ----------------
function neonSprite(text, color) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d');
  x.font = '700 84px Cinzel, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.shadowColor = color;
  x.shadowBlur = 26;
  x.fillStyle = color;
  x.fillText(text, 256, 68);
  x.shadowBlur = 6;
  x.fillStyle = '#fff4fb';
  x.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(3.2, 0.8, 1);
  return s;
}

function screenTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 48;
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return { c, x: c.getContext('2d'), t };
}

function cabinet(colour, screenMat) {
  const g = new THREE.Group();
  const m = lam(colour);
  const dark = lam(0x121218);
  part(g, new THREE.BoxGeometry(0.78, 1.55, 0.7), m, 0, 0.775, 0);
  for (const s of [-1, 1]) part(g, new THREE.BoxGeometry(0.02, 1.2, 0.5), lam(0x4fd8d0, { emissive: 0x0a2a28 }), s * 0.4, 0.8, 0.02);
  const rec = part(g, new THREE.BoxGeometry(0.64, 0.52, 0.06), dark, 0, 1.18, 0.34);
  rec.rotation.x = -0.22;
  const scr = part(g, new THREE.PlaneGeometry(0.54, 0.42), screenMat, 0, 1.18, 0.375, false);
  scr.rotation.x = -0.22;
  part(g, new THREE.BoxGeometry(0.8, 0.22, 0.24), lam(0xd8408a, { emissive: 0x401028 }), 0, 1.62, 0.24);
  const cp = part(g, new THREE.BoxGeometry(0.8, 0.08, 0.34), m, 0, 0.93, 0.44);
  cp.rotation.x = 0.35;
  part(g, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5), dark, -0.18, 1.01, 0.45);
  part(g, new THREE.SphereGeometry(0.03, 6, 4), lam(0xc02a2a), -0.18, 1.07, 0.45);
  [0xf0c040, 0x3a8ad0, 0x40c060].forEach((c, i) => part(g, new THREE.CylinderGeometry(0.025, 0.025, 0.02, 6), lam(c), 0.05 + i * 0.09, 0.995, 0.46 - i * 0.005));
  return { g, scr };
}

function buildArcade({ scene, b, addCol, updaters, interactables, rand }) {
  const A = ARCADE;
  const back = A.sy + A.hy - 0.1; // north wall, nearest the fire
  const front = A.sy - A.hy + 0.1;
  const wallR = Math.atan2(S(1, 0).z, S(1, 0).x);
  const wallU = Math.atan2(S(0, 1).z, S(0, 1).x);
  const w = (sx, sy, len, h, ang) => {
    const q = at(sx, sy);
    addCol(P.wall(b, q.x, q.z, len, h, ang, rand));
  };
  w(A.sx - 2.05, back, 2.1, 1.7, wallR);
  w(A.sx + 2.05, back, 2.1, 1.7, wallR);
  w(A.sx - A.hx + 0.1, A.sy + 0.6, 2.4, 1.1, wallU);
  w(A.sx + A.hx - 0.1, A.sy + 0.9, 1.8, 1.0, wallU);
  w(A.sx + 1.6, front, 1.4, 0.45, wallR);
  const pl = at(A.sx - A.hx + 0.2, front + 0.2);
  addCol(P.pillar(b, pl.x, pl.z, 1.0, true, rand));
  const pr = at(A.sx + A.hx - 0.1, back);
  addCol(P.pillar(b, pr.x, pr.z, 2.6, false, rand));
  // broken floor tiles
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++) {
      if (rand() < 0.3) continue;
      const q = at(A.sx + i * 1.05 + (rand() - 0.5) * 0.1, A.sy - 0.2 + j * 1.05 + (rand() - 0.5) * 0.1);
      b.add(new THREE.BoxGeometry(0.98, 0.04, 0.98), (i + j) % 2 ? 0x2c2c38 : 0x4a4652, { pos: [q.x, 0.03, q.z], rot: [0, Math.PI / 4 + (rand() - 0.5) * 0.15, (rand() - 0.5) * 0.04] });
    }

  // the cabinets: four against the back wall facing out, one toppled, plus a claw machine and a pinball table
  const live = screenTexture();
  const screens = [];
  const cabs = [
    [-2.25, 0x2a2a48],
    [-1.35, 0x48203a],
    [1.35, 0x203a3c],
    [2.25, 0x3a2a20],
  ];
  cabs.forEach(([sx, col], i) => {
    const mat = i === 2 ? basic(0xffffff, { map: live.t }) : basic(0x203040);
    const { g, scr } = cabinet(col, mat);
    const q = at(A.sx + sx, back - 0.75);
    g.position.set(q.x, 0, q.z);
    g.rotation.y = faceScreen(0, -1) + (rand() - 0.5) * 0.12;
    scene.add(g);
    addCol([{ x: q.x, z: q.z, r: 0.48 }]);
    screens.push({ mat, i, scr });
    // vines over the top and down a side
    for (let k = 0; k < 4; k++)
      b.add(new THREE.BoxGeometry(0.07, 0.06 + rand() * 0.5, 0.07), k % 2 ? 0x34503a : 0x2a4430, { pos: [q.x + (rand() - 0.5) * 0.6, 1.4 + rand() * 0.25, q.z + (rand() - 0.5) * 0.5], rot: [rand() * 0.4, rand(), rand() * 0.4] });
    b.add(new THREE.IcosahedronGeometry(0.2, 0), 0x3a5a3a, { pos: [q.x + 0.2, 1.62, q.z - 0.1], scale: [1.2, 0.5, 1], rot: [rand(), rand(), rand()] });
  });
  // toppled cabinet, screen dark and cracked
  {
    const { g } = cabinet(0x30304a, basic(0x0a0c10));
    const q = at(A.sx - 1.3, front + 0.75);
    g.position.set(q.x, 0.4, q.z);
    g.rotation.set(0, faceScreen(1, 0.3), Math.PI / 2);
    scene.add(g);
    addCol([
      { x: q.x, z: q.z, r: 0.5 },
      { x: q.x + S(0.6, 0.18).x, z: q.z + S(0.6, 0.18).z, r: 0.45 },
    ]);
    P.grassTuft(b, q.x + 0.5, q.z - 0.3, 1.1, rand);
  }
  // claw machine
  const cl = new THREE.Group();
  {
    const q = at(A.sx + 2.3, A.sy - 0.9);
    cl.position.set(q.x, 0, q.z);
    cl.rotation.y = faceScreen(-1, 0);
    scene.add(cl);
    part(cl, new THREE.BoxGeometry(0.9, 0.8, 0.9), lam(0x5a2a5a), 0, 0.4, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.9, 0.86), new THREE.MeshLambertMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.18, depthWrite: false }));
    glass.position.y = 1.25;
    cl.add(glass);
    part(cl, new THREE.BoxGeometry(0.92, 0.18, 0.92), lam(0xe0c050, { emissive: 0x3a2a08 }), 0, 1.79, 0);
    [0xe07a9a, 0x7ac0e0, 0xe0d07a, 0x9ae07a, 0xc09ae0, 0xe0a07a].forEach((c, i) => part(cl, new THREE.SphereGeometry(0.11, 7, 5), lam(c), -0.25 + (i % 3) * 0.25, 0.9 + Math.floor(i / 3) * 0.12, -0.15 + Math.floor(i / 3) * 0.25));
    addCol([{ x: q.x, z: q.z, r: 0.6 }]);
  }
  const claw = new THREE.Group();
  cl.add(claw);
  part(claw, new THREE.CylinderGeometry(0.01, 0.01, 0.4, 4), lam(0xb0b0b8), 0, 0.2, 0, false);
  for (let k = 0; k < 3; k++) {
    const pr2 = part(claw, new THREE.BoxGeometry(0.015, 0.12, 0.015), lam(0xb0b0b8), Math.cos((k * TAU) / 3) * 0.04, -0.03, Math.sin((k * TAU) / 3) * 0.04, false);
    pr2.rotation.z = Math.cos((k * TAU) / 3) * 0.4;
    pr2.rotation.x = -Math.sin((k * TAU) / 3) * 0.4;
  }
  // pinball table
  {
    const pg = new THREE.Group();
    const q = at(A.sx - 2.25, A.sy - 0.9);
    pg.position.set(q.x, 0, q.z);
    pg.rotation.y = faceScreen(1, 0);
    scene.add(pg);
    for (const [lx, lz] of [
      [-0.3, -0.6],
      [0.3, -0.6],
      [-0.3, 0.6],
      [0.3, 0.6],
    ])
      part(pg, new THREE.BoxGeometry(0.06, 0.75, 0.06), lam(0x1a1a20), lx, 0.37, lz);
    const tbl = part(pg, new THREE.BoxGeometry(0.7, 0.16, 1.4), lam(0x2a3a6a), 0, 0.82, 0);
    tbl.rotation.x = 0.1;
    const play = part(pg, new THREE.PlaneGeometry(0.6, 1.3), basic(0x2a1a50), 0, 0.91, 0, false);
    play.rotation.x = -Math.PI / 2 + 0.1;
    screens.push({ mat: play.material, i: 9 });
    part(pg, new THREE.BoxGeometry(0.7, 0.55, 0.12), lam(0x2a3a6a), 0, 1.15, -0.72);
    addCol([
      { x: q.x, z: q.z, r: 0.45 },
      { x: q.x + S(0, 0.5).x, z: q.z + S(0, 0.5).z, r: 0.4 },
      { x: q.x - S(0, 0.5).x, z: q.z - S(0, 0.5).z, r: 0.4 },
    ]);
  }

  // the neon sign over the doorway, and its glow
  const sign = neonSprite('ARCADE', '#ff4fd8');
  const sq = at(A.sx, back);
  sign.position.set(sq.x, 2.55, sq.z);
  scene.add(sign);
  for (const s of [-1, 1]) {
    const q = at(A.sx + s * 1.1, back);
    b.add(new THREE.BoxGeometry(0.08, 2.4, 0.08), 0x2a2420, { pos: [q.x, 1.2, q.z] });
  }
  const pink = new THREE.PointLight(0xff4fd8, 5, 6.5, 1.6);
  pink.position.set(sq.x, 2.2, sq.z);
  scene.add(pink);
  const tq = at(A.sx, A.sy + 0.4);
  const teal = new THREE.PointLight(0x4fd8d0, 4, 5.5, 1.6);
  teal.position.set(tq.x, 1.5, tq.z);
  scene.add(teal);

  // overgrowth: a young tree through the floor, moss, grass
  const yt = at(A.sx + 0.9, front + 0.55);
  addCol(P.oak(b, yt.x, yt.z, 0.55, rand));
  for (let i = 0; i < 16; i++) {
    const q = at(A.sx + (rand() - 0.5) * A.hx * 1.9, A.sy + (rand() - 0.5) * A.hy * 1.8);
    if (rand() < 0.6) P.grassTuft(b, q.x, q.z, 0.8 + rand() * 0.5, rand);
    else b.add(new THREE.IcosahedronGeometry(0.22, 0), 0x2f4a34, { pos: [q.x, 0.06, q.z], scale: [1.4, 0.35, 1.2], rot: [0, rand() * 3, 0] });
  }

  // the one cabinet that still works: a little bouncing-ball game, and INSERT COIN
  let lastDraw = -1;
  const ballS = { x: 20, y: 10, vx: 23, vy: 17 };
  updaters.push((dt, t) => {
    const flick = Math.random() < 0.012 ? 0.15 : 1;
    sign.material.opacity = (0.82 + Math.sin(t * 13) * 0.05) * flick;
    pink.intensity = 5 * flick;
    teal.intensity = 3.6 + Math.sin(t * 3) * 0.6;
    screens.forEach(({ mat, i }) => {
      if (i === 2) return;
      const dead = i === 1 && Math.sin(t * 0.7) > 0.2;
      const hue = (t * 0.04 + i * 0.27) % 1;
      mat.color.setHSL(hue, 0.6, dead ? 0.03 : 0.22 + (Math.random() < 0.04 ? 0.25 : 0));
    });
    claw.position.set(Math.sin(t * 0.6) * 0.25, 1.62 - (Math.sin(t * 0.35) > 0.9 ? 0.4 : 0), Math.cos(t * 0.45) * 0.2);
    if (t - lastDraw < 1 / 15) return;
    const step = lastDraw < 0 ? 0 : t - lastDraw;
    lastDraw = t;
    const g = live.x;
    ballS.x += ballS.vx * step;
    ballS.y += ballS.vy * step;
    if (ballS.x < 6 || ballS.x > 58) ballS.vx *= -1;
    if (ballS.y < 4 || ballS.y > 34) ballS.vy *= -1;
    ballS.x = Math.min(58, Math.max(6, ballS.x));
    ballS.y = Math.min(34, Math.max(4, ballS.y));
    g.fillStyle = '#081018';
    g.fillRect(0, 0, 64, 48);
    g.fillStyle = '#4fd8d0';
    g.fillRect(2, Math.min(30, Math.max(2, ballS.y - 4)), 2, 9);
    g.fillRect(60, Math.min(30, Math.max(2, ballS.y - 5)), 2, 9);
    g.fillStyle = '#ffe070';
    g.fillRect(Math.round(ballS.x), Math.round(ballS.y), 3, 3);
    g.fillStyle = '#2a4050';
    for (let y = 2; y < 40; y += 4) g.fillRect(31, y, 1, 2);
    if (Math.floor(t * 1.6) % 2 === 0) {
      g.fillStyle = '#ff4fd8';
      g.font = '8px monospace';
      g.textAlign = 'center';
      g.fillText('INSERT COIN', 32, 45);
    }
    live.t.needsUpdate = true;
  });

  const cab = at(A.sx + 1.35, back - 1.45);
  interactables.push({
    id: 'talk:cabinet',
    x: cab.x,
    z: cab.z,
    r: 1.5,
    y: 2.1,
    label: 'Play the old cabinet',
    talk: () => ({ name: 'An old arcade cabinet', title: 'Still plugged in, somehow', lines: cabinetLines() }),
  });
  const cq = at(A.sx + 1.55, A.sy - 0.9);
  interactables.push({
    id: 'talk:claw',
    x: cq.x,
    z: cq.z,
    r: 1.3,
    y: 2.2,
    label: 'Try the claw machine',
    talk: () => ({ name: 'The claw machine', title: 'Rigged since the old kingdom', lines: clawLines() }),
  });
}
const cabinetLines = cycler(
  [
    'The screen flickers awake. HIGH SCORES: 1. AKH 999,990. 2. AKH 998,410. 3. ZZZ 000,012.',
    'Next to the third score, somebody has scratched: “Snorlax fell asleep on the start button.”',
    'Carved into the side of the cabinet, in small careful letters: “one more run”.',
    'You press START. CONTINUE? 9... 8... 7... You feel this cabinet has seen many late nights.',
    'GAME OVER flashes across the screen, and then, very small: THANKS FOR PLAYING. It sounds sincere.',
  ],
  1,
);
const clawLines = cycler(
  [
    'You drop the claw. It closes gently around a plush, lifts it, and lets it go a moment before the chute. Classic.',
    'A sun-faded sign on the glass reads: “WIN A PRIZE. PROBABLY NOT.”',
    'This time the claw grabs something! It turns out to be another claw machine token.',
  ],
  1,
);

// ---------------- the hearth (centre): Akhilesh and his cats ----------------
function makeCat({ fur, white = null, stripe = null, loaf = false }) {
  const g = new THREE.Group();
  const F = lam(fur);
  const W = white ? lam(white) : F;
  const eye = basic(0xc8e060);
  const head = new THREE.Group();
  g.add(head);
  let body;
  if (!loaf) {
    body = part(g, new THREE.SphereGeometry(1, 9, 7), F, 0, 0.2, 0);
    body.scale.set(0.15, 0.21, 0.17);
    part(g, new THREE.SphereGeometry(1, 9, 7), F, 0, 0.1, -0.04).scale.set(0.17, 0.12, 0.19);
    part(g, new THREE.SphereGeometry(1, 7, 5), W, 0, 0.25, 0.1).scale.set(0.09, 0.13, 0.08);
    for (const s of [-1, 1]) {
      part(g, new THREE.CylinderGeometry(0.03, 0.03, 0.18, 5), F, s * 0.06, 0.1, 0.11);
      part(g, new THREE.SphereGeometry(0.035, 6, 4), W, s * 0.06, 0.02, 0.13);
    }
    head.position.set(0, 0.47, 0.05);
  } else {
    body = part(g, new THREE.SphereGeometry(1, 9, 7), F, 0, 0.12, 0);
    body.scale.set(0.16, 0.12, 0.25);
    head.position.set(0, 0.17, 0.22);
  }
  part(head, new THREE.SphereGeometry(0.115, 9, 7), F).scale.set(1.05, 0.95, 1);
  part(head, new THREE.SphereGeometry(0.055, 7, 5), W, 0, -0.035, 0.09).scale.set(1.2, 0.8, 0.8);
  part(head, new THREE.BoxGeometry(0.025, 0.018, 0.015), lam(0xd88a90), 0, -0.01, 0.13, false);
  for (const s of [-1, 1]) {
    const ear = part(head, new THREE.ConeGeometry(0.045, 0.09, 4), F, s * 0.065, 0.1, -0.01);
    ear.rotation.z = -s * 0.3;
    if (loaf) part(head, new THREE.BoxGeometry(0.035, 0.008, 0.01), basic(0x1a1008), s * 0.042, 0.01, 0.105, false);
    else part(head, new THREE.BoxGeometry(0.03, 0.022, 0.01), eye, s * 0.042, 0.015, 0.105, false);
  }
  if (stripe)
    for (let i = 0; i < 3; i++) {
      const st = part(g, new THREE.BoxGeometry(loaf ? 0.2 : 0.24, 0.015, 0.035), lam(stripe), 0, loaf ? 0.238 : 0.38 - i * 0.07, loaf ? -0.1 + i * 0.09 : -0.08);
      if (!loaf) st.scale.x = 1 - i * 0.12;
    }
  // the tail curls round the body
  const tail = new THREE.Group();
  g.add(tail);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 - 0.2 + (i / (n - 1)) * (loaf ? 2.4 : 2.0);
    const rr = loaf ? 0.22 : 0.2;
    part(tail, new THREE.SphereGeometry(0.036 - i * 0.002, 6, 4), i > n - 3 && white && !loaf ? W : F, Math.cos(a) * rr, 0.04 + (loaf ? 0.04 : i * 0.01), Math.sin(a) * rr);
  }
  return { g, head, body, tail };
}

function buildHearth({ scene, b, addCol, updaters, interactables }) {
  // Akhilesh, in the same grey as Autumn, sitting on his log by the fire
  const seat = at(2.2, -0.7);
  const akh = buildAdventurer({ cloak: 0x707076, trim: 0xd0d4da, leather: 0x4a4a50, boots: 0x26262a, pack: false, lantern: false, eyes: 0xffa040 });
  akh.root.position.set(seat.x, -0.33, seat.z);
  akh.root.rotation.y = faceScreen(-2.2, 0.7);
  akh.legs.forEach((l) => (l.rotation.x = -1.05));
  akh.body.rotation.x = 0.12;
  akh.arms.forEach((a) => (a.rotation.x = -0.75));
  scene.add(akh.root);
  const col = { x: seat.x, z: seat.z, r: 0.55 };
  addCol([col]);

  // a note left on the log while he is away at the Gate
  const noteMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), new THREE.MeshLambertMaterial({ color: 0xd8c7a0, side: THREE.DoubleSide }));
  noteMesh.rotation.set(-Math.PI / 2, 0, 0.4);
  noteMesh.position.set(seat.x, 0.52, seat.z);
  scene.add(noteMesh);

  // the cats: a tuxedo sitting up beside him, an orange one asleep on the end of the log
  const tux = makeCat({ fur: 0x1c1c22, white: 0xe8e4dc });
  const tq = at(2.85, -1.6);
  tux.g.position.set(tq.x, 0, tq.z);
  tux.g.scale.setScalar(1.35);
  tux.g.rotation.y = faceScreen(-0.5, -1);
  scene.add(tux.g);
  addCol([{ x: tq.x, z: tq.z, r: 0.3 }]);
  const org = makeCat({ fur: 0xd2782e, white: 0xf0d0a0, stripe: 0xa4541c, loaf: true });
  const oq = at(2.5, 0.12);
  org.g.position.set(oq.x, 0.46, oq.z);
  org.g.scale.setScalar(1.35);
  org.g.rotation.y = faceScreen(-1, -0.4);
  scene.add(org.g);

  const away = () => ['forge', 'academy', 'dungeons', 'hall'].every(trialCleared) && !trialCleared('gate');
  const it = { id: 'npc', x: seat.x, z: seat.z, r: 2.2, y: 2.2, label: 'Talk to Akhilesh' };
  const noteIt = {
    id: 'talk:akhnote',
    x: seat.x,
    z: seat.z,
    r: 0,
    y: 1.0,
    label: 'Read the note on the log',
    talk: () => ({
      name: 'A note on the log',
      title: 'In a hurried hand',
      lines: ['“Gone to the Eternal Gate. Someone has to guard the last road, and it may as well be me.”', '“Feed the cats if I’m late. Don’t let the orange one near the fire. — A.”'],
    }),
  };
  interactables.push(
    it,
    noteIt,
    {
      id: 'talk:tux',
      x: tq.x,
      z: tq.z,
      r: 1.3,
      y: 1.0,
      label: 'Pet the tuxedo cat',
      talk: () => ({ name: 'The tuxedo cat', title: 'Dressed for a formal occasion, always', lines: tuxLines() }),
    },
    {
      id: 'talk:orange',
      x: oq.x,
      z: oq.z,
      r: 1.3,
      y: 1.1,
      label: 'Pet the orange cat',
      talk: () => ({ name: 'The orange cat', title: 'Asleep, and planning to stay that way', lines: orangeLines() }),
    },
  );

  let wasAway = null;
  updaters.push((dt, t) => {
    const gone = away();
    if (gone !== wasAway) {
      wasAway = gone;
      akh.root.visible = !gone;
      noteMesh.visible = gone;
      col.r = gone ? 0 : 0.55;
      it.r = gone ? 0 : 2.2;
      noteIt.r = gone ? 1.6 : 0;
    }
    // Akhilesh breathes, watches the fire, and looks up at whoever comes close
    const pl = life.player;
    let look = 0;
    if (pl && !gone) {
      const d = Math.hypot(pl.x - seat.x, pl.z - seat.z);
      if (d < 4) {
        const want = Math.atan2(pl.x - seat.x, pl.z - seat.z) - akh.root.rotation.y;
        look = THREE.MathUtils.clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1.1, 1.1);
      }
    }
    akh.head.rotation.y += (look - akh.head.rotation.y) * Math.min(1, dt * 4);
    akh.head.rotation.x = look ? -0.05 : 0.18;
    akh.torso.scale.y = 1 + Math.sin(t * 1.3) * 0.012;
    // the cats
    tux.tail.rotation.y = Math.sin(t * 1.4) * 0.25;
    tux.head.rotation.y = Math.sin(t * 0.4) * 0.5 + (Math.sin(t * 0.13) > 0.8 ? 0.6 : 0);
    tux.head.rotation.z = Math.sin(t * 0.9) > 0.95 ? 0.15 : 0;
    org.body.scale.y = 0.12 * (1 + Math.sin(t * 1.6) * 0.06);
    org.tail.rotation.y = Math.sin(t * 0.5) * 0.06;
  });
}
const tuxLines = cycler(
  [
    'The tuxedo cat sits very upright, as if it’s in charge of the fire. It probably is.',
    'It accepts exactly three pets, then looks at you as if to say: that will do.',
    'It slow-blinks at you. In cat, that means you can stay.',
  ],
  1,
);
const orangeLines = cycler(
  [
    'The orange cat is curled into a warm loaf on the end of the log, purring loud enough to hear over the fire.',
    'You pet it. It stretches one paw towards the fire, then thinks better of it, and goes back to sleep.',
    'One eye opens. It sees you. The eye closes again. You have been approved.',
  ],
  1,
);

// ---------------- entry point ----------------
export const life = { player: null };
export function buildCampLife(ctx) {
  buildCourt(ctx);
  buildBeach(ctx);
  buildKitchen(ctx);
  buildArcade(ctx);
  buildHearth(ctx);
}
