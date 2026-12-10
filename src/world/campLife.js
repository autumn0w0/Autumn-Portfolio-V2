// Life around the Ashen Camp: the clearings between the five roads, and who lives in them.
//   upper left  - a sand volleyball court (Sir Wade and Monsieur LeBeau, mid-rally)
//   upper right - a little beach, half sand and half water, with Nibbles the shark
//   lower right - the camp kitchen: tent, cookfire and Tank the tortoise
//   bottom      - an overgrown, half-ruined arcade, guarded by an ancient robot spider
//   lower left  - the training yard (built in camp.js)
//   centre      - Akhilesh by the fire, with his two cats
// Zones are in screen space (sx east, sy north), like everything else in camp.js.
import * as THREE from 'three';
import { S, faceScreen, glowTexture } from './geo.js';
import { buildAdventurer } from './player.js';
import { Fire, textSprite } from './effects.js';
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
      'Yeah, I know. I’m stuck inside Akhilesh’s portfolio. Trust me, I’ve filed several complaints. None have been answered.',
      'Fun fact: Akhilesh built every polygon of me by hand. In code. If you’re hiring, that’s your cue. I accept payment in tacos.',
      'I asked for a dragon to fight. I got a volleyball net. Honestly? Character development.',
      'You can’t scroll through this portfolio. You have to walk it. Beautiful concept. Terrible for my knees.',
      'Every time someone opens this page, the rally starts over. This is rally number ten thousand. I stopped counting after three.',
      'Don’t tell Monsieur LeBeau, but I practise my serves in the training yard. The training dummy has requested a restraining order.',
      'Go say hi to Akhilesh by the fire. He built this entire kingdom, and somehow forgot to give me a salary.',
      'I asked the developer for guns. He gave me a volleyball. I asked for freedom. He gave me another dialogue line.'
    ],
    2,
  );
  return () => {
    if (first) {
      first = false;
      return [
         'Oh! A visitor. Hey! Yes, I know I’m a knight trapped inside Akhilesh’s portfolio. Trust me, I’m still processing that too.',
         'Well, while I’m stuck in someone’s portfolio, I might as well make the most of it. So I’ve decided to become the greatest volleyball player this kingdom has ever seen.'
      ];
    }
    return more();
  };
})();

const wynnLines = cycler(
  [
    "Keep your eyes on the ball, ma belle, not on the knight. He talks enough for both of us. Trust me, cher.",

    "Forty years on the road, and here I am... a volleyball setter. Ah, la vie! At least I've still got my charm.",

    "The trick is soft hands, mon ami. Works with cards, works with people... and works wonders with the ladies.",

    "Bumpwell thinks he's winning. I let him think it. A gentleman knows when to let another man have his little victories.",

    "There's a shark down at the beach who plays better than both of us. Magnifique teeth, terrible manners. Quel dommage!",

    "Ah, Rouage! Now there's a fellow with a few screws loose. Wonderful chap, though. Got a heart bigger than his toolbox.",

    "Sir Wade keeps blabbering about being trapped in some portfolio. I keep telling him to enjoy the game. He never listens.",

    "Well, hello there, gorgeous. Name's Remy. But for you, cher, you can call me whenever you like."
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

  // The match: they rally back and forth; now and then one of them misses, the ball drops on their side,
  // the winner celebrates, and they walk round the net and swap ends. The winner serves the next rally.
  const sideOf = [1, -1]; // which end of the court each player is on: [Sir Wade, Monsieur LeBeau]
  const SX = sideOf.map((s) => s * 2.05); // across the net
  const face = sideOf.map((s) => -s);
  const facing = (i) => faceScreen(-sideOf[i] * CA[0], -sideOf[i] * CA[1] - 0.25);
  const syOf = (i, time) => (i ? Math.sin(time * 0.71 + 2) : Math.sin(time * 0.93)) * 0.75; // along the net
  const hand = (i, time) => ({ sx: SX[i] + face[i] * 0.3, sy: syOf(i, time) });
  const H = 1.25; // seconds per pass
  const MIN_PASSES = 5; // a rally lasts at least this many passes
  const MISS_CHANCE = 0.1; // chance each pass after that is missed
  const DROP = 2.4; // seconds of bouncing ball and celebrating
  const SWAP = 5; // seconds to walk round the net
  const cols = [0, 1].map((i) => {
    const q = cAt(SX[i], 0);
    const c = { x: q.x, z: q.z, r: 0.42 };
    addCol([c]);
    return c;
  });
  const its = [
    { id: 'talk:knight', r: 2.3, y: 2.7, label: 'Talk to Sir Wade', bust: knight.root, talk: () => ({ name: 'Sir Wade', title: 'Knight of the fourth-Wall', lines: knightLines() }) },
    { id: 'talk:wynn', r: 2.3, y: 2.6, label: 'Talk to Monsieur LeBeau', bust: wynn.root, talk: () => ({ name: 'Monsieur LeBeau', title: 'The Cajun Cardmaster', lines: wynnLines() }) },
  ];
  its.forEach((it) => interactables.push(it));
  const rigs = [knight, wynn];
  const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  const heading = [facing(0), facing(1)];
  const posA = [SX[0], SX[1]]; // where each player stands: a = across the net, n = along it
  const posN = [0, 0];
  const lastPos = [null, null];

  // put player i at court spot (a, n) and pose them
  const place = (i, a, n, dt, t, { reach = 0, walk = 0, cheer = 0, slump = 0, turnTo = null } = {}) => {
    const r = rigs[i];
    const q = cAt(a, n);
    const lp = lastPos[i] || q;
    const speed = Math.hypot(q.x - lp.x, q.z - lp.z) / Math.max(dt, 1e-3);
    lastPos[i] = q;
    posA[i] = a;
    posN[i] = n;
    const want = turnTo !== null ? turnTo : speed > 0.3 && walk ? Math.atan2(q.x - lp.x, q.z - lp.z) : facing(i);
    heading[i] = lerpAng(heading[i], want, Math.min(1, dt * 8));
    r.root.rotation.y = heading[i];
    if (r.light) r.light.intensity = 9 + Math.sin(t * 13 + i * 2) * 0.6 + Math.sin(t * 7.1 + i) * 0.4;
    const hop = cheer ? Math.abs(Math.sin(t * 8)) * 0.14 * cheer : 0;
    r.root.position.set(q.x, reach * reach * 0.14 + hop, q.z);
    r.arms.forEach((arm, j) => {
      arm.rotation.x = -0.35 - reach * 2.5 - cheer * (2.5 + Math.sin(t * 10 + j) * 0.2) + slump * 0.45;
      arm.rotation.z = (j ? -1 : 1) * (0.12 + reach * 0.15 + cheer * 0.25);
    });
    const step = Math.max(walk, Math.min(1, speed * 1.2));
    r.legs.forEach((leg, j) => (leg.rotation.x = Math.sin(t * 9 + j * Math.PI) * 0.45 * step));
    r.body.position.y = Math.abs(Math.sin(t * 9)) * 0.03 * step;
    r.head.rotation.x = -0.35 * reach + slump * 0.45;
    r.head.rotation.y = slump * Math.sin(t * 6) * 0.3;
    cols[i].x = q.x;
    cols[i].z = q.z;
    its[i].x = q.x;
    its[i].z = q.z;
  };
  const setBall = (sx, sy, y, t, spin = 1) => {
    const w = cAt(sx, sy);
    ball.position.set(w.x, y, w.z);
    ball.rotation.set(t * 5 * spin, t * 3 * spin, 0);
    shadow.position.set(w.x, 0.04, w.z);
    shadow.material.opacity = Math.max(0.05, 0.35 - (y - 0.17) * 0.06);
  };
  // a walk along court waypoints [[a, n], ...], f from 0 to 1
  const along = (pts, f) => {
    const seg = pts.slice(1).map((p, k) => Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]));
    let d = f * seg.reduce((x, y) => x + y, 0);
    for (let k = 0; k < seg.length; k++) {
      if (d <= seg[k] || k === seg.length - 1) {
        const u = seg[k] ? Math.min(1, d / seg[k]) : 1;
        return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u];
      }
      d -= seg[k];
    }
    return pts[pts.length - 1];
  };

  let mode = 'rally';
  let mt = 0; // time in the current mode
  let serve = 0; // who serves the first pass of the rally
  let passK = -1;
  let miss = null; // { from, to, target } when the current pass will be missed
  let loser = -1;
  let land = null; // where the missed ball came down, and which way it was going
  let paths = null;

  updaters.push((dt, t) => {
    mt += dt;

    if (mode === 'rally') {
      const k = Math.floor(mt / H);
      if (k !== passK) {
        if (miss) {
          // the missed ball has landed
          loser = miss.to;
          land = miss;
          mode = 'drop';
          mt = 0;
        } else {
          passK = k;
          const from = (k + serve) % 2;
          const to = 1 - from;
          if (k >= MIN_PASSES && Math.random() < MISS_CHANCE) {
            const c = hand(to, (k + 1) * H);
            const side = c.sy > 0 ? -1 : 1; // drop it on the open side, away from him
            miss = { from, to, start: hand(from, k * H), target: { sx: SX[to] - face[to] * 0.5, sy: c.sy + side * 1.0 } };
          }
        }
      }
    }

    if (mode === 'rally') {
      const k = passK;
      const p = clamp01(mt / H - k);
      const from = (k + serve) % 2;
      const to = 1 - from;
      const a = hand(from, k * H);
      const c = miss ? miss.target : hand(to, (k + 1) * H);
      const y = miss ? 2.0 + (0.17 - 2.0) * p + 2.5 * 4 * p * (1 - p) : 2.0 + 2.5 * 4 * p * (1 - p);
      setBall(a.sx + (c.sx - a.sx) * p, a.sy + (c.sy - a.sy) * p, y, t);
      ball.scale.setScalar(Math.min(1, mt / 0.3)); // pops back in at the serve
      for (let i = 0; i < 2; i++) {
        const reach = i === from ? clamp01(1 - p / 0.16) : clamp01((p - 0.78) / 0.22);
        place(i, SX[i], syOf(i, mt), dt, t, { reach });
      }
    } else if (mode === 'drop') {
      // the ball bounces and rolls; the winner cheers, the loser hangs his head
      const d = mt;
      const dx = land.target.sx - land.start.sx;
      const dy = land.target.sy - land.start.sy;
      const dl = Math.hypot(dx, dy) || 1;
      const roll = 0.8 * (1 - Math.exp(-d * 2));
      setBall(land.target.sx + (dx / dl) * roll, land.target.sy + (dy / dl) * roll, 0.17 + Math.abs(Math.sin(d * 7)) * 0.6 * Math.exp(-d * 2.5), t, Math.exp(-d * 2));
      for (let i = 0; i < 2; i++) {
        const won = i !== loser;
        place(i, posA[i], posN[i], dt, t, { cheer: won ? clamp01(1.6 - d) : 0, slump: won ? 0 : clamp01(d * 3) * clamp01((DROP - d) * 2) });
      }
      if (mt >= DROP) {
        // plan the walk round the net: one round each end, so they don't bump into each other
        paths = [0, 1].map((i) => {
          const aNew = -sideOf[i] * 2.05;
          const nS = i === 0 ? 2.15 : -2.15;
          return [
            [posA[i], posN[i]],
            [posA[i], nS],
            [aNew, nS],
            [aNew, syOf(i, 0)],
          ];
        });
        mode = 'swap';
        mt = 0;
      }
    } else if (mode === 'swap') {
      const f = sstep(mt / SWAP, 0, 1);
      for (let i = 0; i < 2; i++) {
        const [a, n] = along(paths[i], f);
        place(i, a, n, dt, t, { walk: f < 1 ? 1 : 0 });
      }
      ball.scale.setScalar(clamp01((SWAP - mt) / 0.4)); // tidied away before the next serve
      if (mt >= SWAP) {
        for (let i = 0; i < 2; i++) {
          sideOf[i] = -sideOf[i];
          SX[i] = sideOf[i] * 2.05;
          face[i] = -sideOf[i];
        }
        serve = 1 - loser; // the winner serves
        mode = 'rally';
        mt = 0;
        passK = -1;
        miss = null;
      }
    }
  });
}

// The same lantern the player carries, but hung from the belt so it stays put while they play.
function hipLantern(r) {
  const lan = r.light && r.light.parent;
  if (!lan) return;
  r.torso.add(lan);
  lan.position.set(0.3, 0.02, 0.16);
  lan.rotation.set(0, 0, 0.08);
}

// Sir Wade: a stocky knight in crimson-and-charcoal plate, slab-faced great helm with an amber visor,
// and two swords crossed on his back.
function makeKnight() {
  const r = buildAdventurer({ cloak: 0x8e2a24, trim: 0xd8a84a, leather: 0x2e2a2c, boots: 0x1e1b1c, pack: false, lantern: true });
  r.root.rotation.y = faceScreen(-CA[0], -CA[1] - 0.25);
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

  hipLantern(r);
  return r;
}

// Wynn: a wandering knight in a long brown coat over charcoal plate, a steel helm with a black
// face plate and glowing red eyes, a steel staff slung across his back, and four small purple
// suns orbiting him. Hands empty.
function makeWynn() {
  const r = buildAdventurer({ cloak: 0x7a4a2c, trim: 0x5a3420, leather: 0x2e2c34, boots: 0x24222a, pack: false, lantern: true });
  r.root.rotation.y = faceScreen(CA[0], CA[1] - 0.25);
  r.head.children.forEach((c) => (c.visible = false));
  // hide the rig's cloak, hem, mantle and clasp: the long coat below replaces them
  r.torso.children.forEach((c) => {
    const t = c.geometry && c.geometry.type;
    const g = c.geometry && c.geometry.parameters;
    if (t === 'TorusGeometry' || t === 'SphereGeometry' || (g && (g.openEnded || g.radiusBottom === 0.42))) c.visible = false;
  });

  const coat = lam(0x7a4a2c);
  const coatDk = lam(0x5a3420);
  const char = lam(0x3a3842);
  const charDk = lam(0x26242c);
  const steel = lam(0x8a8e96, { emissive: 0x101214 });
  const steelDk = lam(0x5e626a);
  const leather = lam(0x6a4428);
  const black = basic(0x0a0a0c);
  const redEye = basic(0xff2a1a);

  r.torso.scale.set(1.14, 1, 1.12);

  // ---- armor under the coat: segmented charcoal plate ----
  const chest = part(r.torso, new THREE.CylinderGeometry(0.29, 0.25, 0.4, 6), char, 0, 0.48, 0.02);
  chest.rotation.y = Math.PI / 6;
  part(r.torso, new THREE.BoxGeometry(0.26, 0.12, 0.06), charDk, 0, 0.36, 0.25); // chest plate edge
  part(r.torso, new THREE.CylinderGeometry(0.25, 0.27, 0.18, 6), charDk, 0, 0.2, 0).rotation.y = Math.PI / 6; // waist plates
  part(r.torso, new THREE.CylinderGeometry(0.28, 0.28, 0.07, 7), leather, 0, 0.07, 0); // belt
  part(r.torso, new THREE.BoxGeometry(0.2, 0.2, 0.06), charDk, 0, -0.06, 0.23).rotation.x = 0.1; // front tasset

  // ---- long open coat: side panels, lapels, high collar, long skirt ----
  for (const s of [-1, 1]) {
    // side/front panels leave the middle open so the armor shows
    part(r.torso, new THREE.BoxGeometry(0.15, 0.5, 0.52), coat, s * 0.25, 0.42, 0);
    // lapel folded back
    const lapel = part(r.torso, new THREE.BoxGeometry(0.1, 0.3, 0.04), coatDk, s * 0.17, 0.52, 0.27);
    lapel.rotation.z = s * 0.25;
    // collar wings
    const wing = part(r.torso, new THREE.BoxGeometry(0.06, 0.26, 0.22), coat, s * 0.24, 0.74, -0.04);
    wing.rotation.z = s * -0.25;
    // long skirt panels down to the knees, flaring slightly
    const skirt = part(r.torso, new THREE.BoxGeometry(0.2, 0.66, 0.48), coat, s * 0.2, -0.24, 0);
    skirt.rotation.z = s * 0.07;
    part(r.torso, new THREE.BoxGeometry(0.03, 0.62, 0.02), coatDk, s * 0.11, -0.24, 0.24); // front edge
  }
  part(r.torso, new THREE.BoxGeometry(0.52, 0.5, 0.1), coat, 0, 0.42, -0.23);   // back panel
  part(r.torso, new THREE.BoxGeometry(0.5, 0.66, 0.1), coatDk, 0, -0.24, -0.22); // back skirt
  const collar = part(r.torso, new THREE.BoxGeometry(0.52, 0.26, 0.07), coat, 0, 0.76, -0.2);
  collar.rotation.x = -0.3; // tall collar rising behind the helm

  // ---- helm: rounded steel dome, black face plate, glowing red eyes ----
  part(r.head, new THREE.CylinderGeometry(0.23, 0.24, 0.3, 8), steel, 0, 0.0, 0);
  const dome = part(r.head, new THREE.SphereGeometry(0.23, 8, 5, 0, TAU, 0, Math.PI / 2), steel, 0, 0.15, 0);
  dome.scale.y = 1.15;
  part(r.head, new THREE.BoxGeometry(0.06, 0.3, 0.48), steelDk, 0, 0.22, 0); // center ridge
  part(r.head, new THREE.BoxGeometry(0.38, 0.06, 0.1), steelDk, 0, 0.1, 0.2); // brow
  part(r.head, new THREE.BoxGeometry(0.32, 0.16, 0.06), black, 0, 0.0, 0.215, false); // eye band
  part(r.head, new THREE.BoxGeometry(0.15, 0.16, 0.06), black, 0, -0.14, 0.215, false); // T-shaped mouth plate
  for (const s of [-1, 1]) {
    // angry slanted red eyes
    const eye = part(r.head, new THREE.BoxGeometry(0.07, 0.035, 0.02), redEye, s * 0.07, 0.01, 0.25, false);
    eye.rotation.z = s * 0.3;
    // cheek guards beside the face plate
    part(r.head, new THREE.BoxGeometry(0.06, 0.26, 0.12), steel, s * 0.19, -0.08, 0.15);
    // round ear discs
    part(r.head, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), steelDk, s * 0.24, 0.0, -0.02).rotation.z = Math.PI / 2;
  }
  part(r.head, new THREE.CylinderGeometry(0.18, 0.24, 0.1, 8), charDk, 0, -0.24, 0); // gorget

  // ---- arms: big coat sleeves, dark cuffs, charcoal gauntlets (hands empty) ----
  r.arms.forEach((a, i) => {
    const s = i ? 1 : -1;
    a.children[0].material = coat;
    part(a, new THREE.BoxGeometry(0.26, 0.2, 0.26), coat, s * 0.03, -0.02, 0); // shoulder bulk
    part(a, new THREE.BoxGeometry(0.2, 0.3, 0.2), coat, 0, -0.28, 0);          // sleeve
    part(a, new THREE.BoxGeometry(0.21, 0.07, 0.21), coatDk, 0, -0.44, 0);    // cuff
    part(a, new THREE.BoxGeometry(0.17, 0.17, 0.17), charDk, 0, -0.56, 0.01); // gauntlet
  });

  // ---- legs: charcoal plate with knee guards and heavy boots ----
  r.legs.forEach((l) => {
    l.children[0].material = char;
    part(l, new THREE.BoxGeometry(0.19, 0.13, 0.12), charDk, 0, -0.42, 0.08).rotation.x = 0.2;
    part(l, new THREE.BoxGeometry(0.21, 0.24, 0.24), charDk, 0, -0.6, 0.03);
    part(l, new THREE.BoxGeometry(0.22, 0.08, 0.3), charDk, 0, -0.7, 0.06); // boot toe
  });

  // ---- steel staff slung diagonally across his back ----
  const staff = new THREE.Group();
  r.torso.add(staff);
  staff.position.set(0, 0.3, -0.32); // behind the coat (front is +z)
  staff.rotation.z = -0.7;           // top end over his left shoulder (viewer's right)

  part(staff, new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), steel, 0, 0, 0); // shaft
  for (const y of [-0.8, 0.8]) part(staff, new THREE.CylinderGeometry(0.045, 0.045, 0.14, 6), steelDk, 0, y, 0); // end caps
  for (const y of [-0.42, 0.42]) part(staff, new THREE.CylinderGeometry(0.044, 0.044, 0.1, 6), leather, 0, y, 0); // grip wraps

  // cord dangling from the upper wrap, counter-rotated so it hangs straight down
  const cord = new THREE.Group();
  staff.add(cord);
  cord.position.set(0, 0.42, 0.02);
  cord.rotation.z = 0.7;
  part(cord, new THREE.BoxGeometry(0.015, 0.22, 0.015), leather, 0.02, -0.11, 0);
  part(cord, new THREE.BoxGeometry(0.03, 0.05, 0.03), steelDk, 0.02, -0.24, 0); // metal tip

  // ---- four small purple suns orbiting him ----
  const orbit = new THREE.Group();
  r.root.add(orbit); // on the root, so the torso scale and walk animation don't affect it

  const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xf2d8ff }); // white-hot center
  const innerMat = glowMat(0xc070ff, 0.55);  // bright violet glow
  const outerMat = glowMat(0x7a3cff, 0.2);   // wide soft halo
  const rayMat = glowMat(0xd090ff, 0.45);    // light rays

  const SUN_COUNT = 4;
  const ORBIT_RADIUS = 0.8;   // distance from his body
  const ORBIT_HEIGHT = 0.95;  // around chest height
  const ORBIT_SPEED = 0.6;    // radians per second
  const suns = [];

  for (let k = 0; k < SUN_COUNT; k++) {
    const sun = new THREE.Group();
    orbit.add(sun);

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), coreMat);
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 1), innerMat);
    const outer = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), outerMat);
    sun.add(core, inner, outer);

    // rays: crossed thin spikes that spin around the core
    const rays = new THREE.Group();
    sun.add(rays);
    for (let j = 0; j < 4; j++) {
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.018), rayMat);
      ray.rotation.z = (j / 4) * Math.PI;
      rays.add(ray);
    }

    [core, inner, outer, ...rays.children].forEach((m) => (m.frustumCulled = false));
    suns.push({ sun, inner, outer, rays, angle: (k / SUN_COUNT) * TAU, phase: k * 1.7 });
  }

  // animates itself every frame it's drawn, so you don't need to touch your game loop
  suns[0].sun.children[0].onBeforeRender = () => {
    const t = performance.now() / 1000;
    for (const s of suns) {
      const a = s.angle + t * ORBIT_SPEED;
      s.sun.position.set(
        Math.cos(a) * ORBIT_RADIUS,
        ORBIT_HEIGHT + Math.sin(a) * 0.18 + Math.sin(t * 1.3 + s.phase) * 0.05, // tilted ring + bob
        Math.sin(a) * ORBIT_RADIUS
      );
      const pulse = 1 + 0.12 * Math.sin(t * 3 + s.phase);
      s.inner.scale.setScalar(pulse);
      s.outer.scale.setScalar(1 + 0.2 * Math.sin(t * 2.2 + s.phase));
      s.rays.rotation.set(t * 0.8, t * 1.4 + s.phase, t * 1.1); // rays spin in 3D
      s.rays.scale.setScalar(0.85 + 0.25 * Math.sin(t * 4 + s.phase));
    }
  };

  hipLantern(r);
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

  buildShark({ scene, updaters, interactables, towel: beachAt(-1.0, -0.3) });
}

// Nibbles, a chubby little shark: two minutes on the sand, then two minutes cruising the water, and round again.
function buildShark({ scene, updaters, interactables, towel }) {
  const root = new THREE.Group();
  const core = new THREE.Group();
  root.add(core);
  scene.add(root);
  const grey = lam(0x7f93a3);
  const greyDk = lam(0x5d6f80);
  const cream = lam(0xe6dfc8);
  const eyeMat = basic(0x0c0a10);
  const shine = basic(0xffffff);
  const mouthMat = basic(0x5a1a26);
  const toothMat = basic(0xf6f2e8);
  // built standing: head to +Z, tail to -Z, core origin at the middle of the body

  // ---- body and belly ----
  part(core, new THREE.SphereGeometry(1, 10, 8), grey).scale.set(0.27, 0.25, 0.36);
  part(core, new THREE.SphereGeometry(1, 8, 6), cream, 0, -0.08, 0.04).scale.set(0.22, 0.19, 0.3);

  // gills: three slits on each side
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const g = part(core, new THREE.BoxGeometry(0.012, 0.12, 0.025), greyDk, s * 0.25, 0.0, 0.12 - i * 0.045);
      g.rotation.y = s * 0.3;
    }
  }

  // ---- head: big round face, cream jaw, toothy smile, shiny eyes ----
  const head = new THREE.Group();
  head.position.set(0, 0.04, 0.26);
  core.add(head);
  part(head, new THREE.SphereGeometry(0.23, 10, 8), grey).scale.set(1.05, 0.9, 0.9);
  part(head, new THREE.SphereGeometry(0.19, 9, 7), cream, 0, -0.08, 0.07).scale.set(1.05, 0.65, 0.85);

  // smile: short dark segments following the curve of the jaw, rising at the corners, with teeth
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.042;
    const y = -0.05 + i * i * 0.007;
    const zz = 0.07 + 0.16 * Math.sqrt(Math.max(0, 1 - (x / 0.2) ** 2 - 0.06)) - 0.004;
    const seg = part(head, new THREE.BoxGeometry(0.046, 0.04, 0.02), mouthMat, x, y, zz, false);
    seg.rotation.y = Math.asin(Math.min(1, x / 0.2)) * 0.8;
    seg.rotation.z = i * 0.12;
    const top = part(head, new THREE.ConeGeometry(0.012, 0.026, 3), toothMat, x, y + 0.01, zz + 0.008, false);
    top.rotation.x = Math.PI; // upper teeth point down
    if (i !== 0) part(head, new THREE.ConeGeometry(0.01, 0.02, 3), toothMat, x, y - 0.014, zz + 0.008, false); // lower teeth
  }
  for (const s of [-1, 1]) {
    // big glossy eyes with a white highlight
    part(head, new THREE.SphereGeometry(0.055, 8, 6), eyeMat, s * 0.14, 0.04, 0.15, false);
    part(head, new THREE.SphereGeometry(0.015, 5, 4), shine, s * 0.14 + 0.012, 0.065, 0.195, false);
    // nostrils
    part(head, new THREE.BoxGeometry(0.02, 0.008, 0.01), greyDk, s * 0.045, 0.0, 0.21, false);
  }

  // ---- fins ----
  const dorsal = part(core, new THREE.ConeGeometry(0.13, 0.34, 4), grey, 0, 0.32, -0.04);
  dorsal.scale.x = 0.25;
  dorsal.rotation.x = -0.5; // swept back
  const dorsal2 = part(core, new THREE.ConeGeometry(0.05, 0.12, 4), grey, 0, 0.21, -0.3);
  dorsal2.scale.x = 0.25;
  dorsal2.rotation.x = -0.5;
  for (const s of [-1, 1]) {
    // pectoral fins sticking out, down and back
    const pf = part(core, new THREE.ConeGeometry(0.07, 0.24, 4), grey, s * 0.27, -0.07, 0.06);
    pf.scale.x = 0.3;
    pf.rotation.set(0, s * 0.5, s * -(Math.PI / 2 + 0.4));
  }

  // ---- tail: tapering stock and a two-lobed fin, on a pivot so it can wag ----
  const tail = new THREE.Group();
  tail.position.set(0, 0.02, -0.28);
  core.add(tail);
  part(tail, new THREE.ConeGeometry(0.13, 0.34, 6), grey, 0, 0, -0.14).rotation.x = -Math.PI / 2;
  const upper = part(tail, new THREE.ConeGeometry(0.07, 0.3, 4), grey, 0, 0.1, -0.32);
  upper.scale.x = 0.25;
  upper.rotation.x = -0.6; // up and back
  const lower = part(tail, new THREE.ConeGeometry(0.06, 0.2, 4), cream, 0, -0.07, -0.3);
  lower.scale.x = 0.25;
  lower.rotation.x = Math.PI + 0.6; // down and back

  // ---- four stubby legs with little toes, pivoted at the hip ----
  const legs = [];
  for (const [s, lz] of [[-1, 0.15], [1, 0.15], [-1, -0.15], [1, -0.15]]) {
    const g = new THREE.Group();
    g.position.set(s * 0.14, -0.15, lz);
    core.add(g);
    part(g, new THREE.CylinderGeometry(0.065, 0.055, 0.16, 6), grey, 0, -0.08, 0);
    part(g, new THREE.BoxGeometry(0.12, 0.05, 0.14), greyDk, 0, -0.17, 0.02); // foot
    for (const k of [-1, 0, 1]) part(g, new THREE.BoxGeometry(0.025, 0.03, 0.03), greyDk, k * 0.035, -0.18, 0.1); // toes
    legs.push(g);
  }
  const STAND_Y = 0.35; // feet on the ground

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 20).rotateX(-Math.PI / 2), basic(0xdfeaf0, { transparent: true, opacity: 0.4, depthWrite: false }));
  scene.add(ripple);

  const PERIOD = 90; // 30 s on land, then about a minute in the water
  const LAND = 30;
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
    id: 'talk:nibbles',
    x: towel.x,
    z: towel.z,
    r: 2.0,
    y: 1.3,
    label: 'Say hello to Nibbles',
    bust: { obj: root, frame: 1, fit: true },
    talk: () =>
      inWater
        ? {
            name: 'Nibbles',
            title: 'Cruising the shallows',
            lines: ['Nibbles is circling the shallows with its fin up, trying very hard to look scary.', 'It isn’t working. It waves a fin at you when it passes.'],
          }
        : { name: 'Nibbles', title: 'A small land shark who loves the beach', lines: nibblesLines() },
  };
  interactables.push(it);
  let inWater = false;

  updaters.push((dt, t) => {
    const ph = (t + 15) % PERIOD; // start on the sand; into the water about 15 s after loading
    let x;
    let z;
    let heading = 0;
    inWater = false;
    core.rotation.set(0, 0, 0);
    if (ph < LAND) {
      // standing on the towel, looking about, now and then wiggling happily
      x = towel.x;
      z = towel.z;
      heading = faceScreen(-0.4, -1);
      const happy = Math.sin(t * 0.37) > 0.7;
      core.position.y = STAND_Y + Math.sin(t * 2) * 0.008 + (happy ? Math.abs(Math.sin(t * 8)) * 0.03 : 0);
      head.rotation.set(Math.sin(t * 0.8) * 0.08, Math.sin(t * 0.5) * 0.5, 0);
      tail.rotation.y = Math.sin(t * (happy ? 10 : 3)) * (happy ? 0.4 : 0.2);
      legs.forEach((l) => (l.rotation.x = 0));
    } else if (ph < LAND + WALK || ph > PERIOD - WALK) {
      // waddling between the towel and the water
      const k = ph < LAND + WALK ? (ph - LAND) / WALK : 1 - (ph - (PERIOD - WALK)) / WALK;
      x = towel.x + (entry.x - towel.x) * k;
      z = towel.z + (entry.z - towel.z) * k;
      heading = Math.atan2(entry.x - towel.x, entry.z - towel.z) + (ph > LAND + WALK ? Math.PI : 0);
      core.position.y = STAND_Y + Math.abs(Math.sin(t * 10)) * 0.03;
      core.rotation.z = Math.sin(t * 10) * 0.06;
      head.rotation.set(0, 0, 0);
      tail.rotation.y = Math.sin(t * 8) * 0.3;
      legs.forEach((l, j) => (l.rotation.x = Math.sin(t * 10 + (j === 0 || j === 3 ? 0 : Math.PI)) * 0.5)); // diagonal gait
    } else {
      // swimming loops, mostly underwater: fin, back and eyes above the surface
      inWater = true;
      const s = (ph - LAND - WALK) / (PERIOD - LAND - 2 * WALK);
      const lp = (s * 2) % 1; // two laps of the pool
      const a = loop(lp);
      const n = loop(lp + 0.01);
      const q = beachAt(a.u, a.v);
      const qn = beachAt(n.u, n.v);
      x = q.x;
      z = q.z;
      heading = Math.atan2(qn.x - q.x, qn.z - q.z);
      core.position.y = WATER_Y - 0.06 + Math.sin(t * 2) * 0.02;
      core.rotation.z = Math.sin(t * 1.5) * 0.06; // gentle banking
      head.rotation.set(0, Math.sin(t * 1.2) * 0.1, 0);
      tail.rotation.y = Math.sin(t * 6) * 0.45;
      legs.forEach((l, j) => (l.rotation.x = Math.sin(t * 6 + j * (Math.PI / 2)) * 0.6)); // paddling
    }
    root.position.set(x, 0, z);
    root.rotation.y = heading;
    shadow.visible = !inWater;
    shadow.position.set(x, 0.04, z);
    ripple.visible = inWater;
    ripple.position.set(x, WATER_Y + 0.03, z);
    ripple.scale.setScalar(1 + ((t * 0.6) % 1) * 0.8);
    ripple.material.opacity = 0.45 * (1 - ((t * 0.6) % 1));
    it.x = x;
    it.z = z;
    it.r = inWater ? 3.2 : 2.0;
    it.label = inWater ? 'Watch Nibbles swim' : 'Say hello to Nibbles';
  });
}
const nibblesLines = cycler(
  [
    'Nibbles grins at you with every single tooth. It means it as a compliment.',
    'Most sharks never stop swimming. Nibbles stops all the time, mostly for naps on the towel.',
    'It sniffs your boots, wiggles its whole tail, and decides you can stay.',
    'Nibbles has made it very clear that the towel is its towel.',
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
  // a sack of potatoes and a basket of apples by Tank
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

  buildTank({ scene, addCol, updaters, interactables, pos: at(9.4, -5.2) });
}
const potLines = cycler(
  [
    'Something is bubbling in the pot. It smells like every one of Akhilesh’s favourite foods at once.',
    'A note is pinned to the table: “Whoever finishes the stew makes the next one. This means you, Tank.”',
    'You try a spoonful. It is very good. You feel ready for at least one more dungeon.',
  ],
  1,
);

// small helpers for limbs drawn between two points (a unit cylinder, aimed and stretched each frame)
const _UP = new THREE.Vector3(0, 1, 0);
const _dv = new THREE.Vector3();
function limb(parent, r1, r2, m) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, 1, 5).translate(0, 0.5, 0), m);
  o.castShadow = true;
  parent.add(o);
  return o;
}
function aim(o, a, b) {
  _dv.subVectors(b, a);
  const len = _dv.length();
  o.position.copy(a);
  o.quaternion.setFromUnitVectors(_UP, _dv.divideScalar(len));
  o.scale.set(1, len, 1);
}

// Tank: a huge low-poly teal-blue creature sitting down,
// wearing a blue sleep mask with red eye-patches, fast asleep.
function buildTank({ scene, addCol, updaters, interactables, pos }) {
  const root = new THREE.Group();
  root.position.set(pos.x, 0, pos.z);
  root.rotation.y = faceScreen(-0.2, -1);
  scene.add(root);

  const teal = lam(0x1f5363);
  const cream = lam(0xe5d3b3);
  const padBrown = lam(0x8c6244);
  const clawMat = lam(0xf2efe9);
  const maskBlue = lam(0x3b4885);
  const maskRed = lam(0xa83232);
  const dark = basic(0x14120c);

  // ---- torso: big, round, low-poly sitting body + cream belly ----
  const body = new THREE.Group();
  body.position.y = 1.05;
  root.add(body);

  const torso = part(body, new THREE.IcosahedronGeometry(1.15, 1), teal);
  torso.scale.set(1.05, 0.95, 0.95);

  const belly = part(body, new THREE.IcosahedronGeometry(0.95, 1), cream, 0, -0.05, 0.34);
  belly.scale.set(0.92, 0.88, 0.72);

  // ---- head: tucked into the shoulders with pointed ears & tiny fangs ----
  const head = new THREE.Group();
  head.position.set(0, 1.15, 0.12);
  body.add(head);

  const cranium = part(head, new THREE.IcosahedronGeometry(0.68, 1), teal);
  cranium.scale.set(1.08, 0.92, 0.95);

  const face = part(head, new THREE.IcosahedronGeometry(0.56, 1), cream, 0, -0.1, 0.24);
  face.scale.set(1.02, 0.8, 0.78);

  // pointed ears
  for (const s of [-1, 1]) {
    const ear = part(head, new THREE.ConeGeometry(0.22, 0.42, 4), teal, s * 0.42, 0.52, -0.02);
    ear.rotation.z = -s * 0.35;
    ear.rotation.y = s * 0.4;
  }

  // flat mouth & two tiny upward fangs
  part(head, new THREE.BoxGeometry(0.32, 0.018, 0.02), dark, 0, -0.22, 0.68, false);
  for (const s of [-1, 1]) {
    part(head, new THREE.ConeGeometry(0.025, 0.06, 4), clawMat, s * 0.11, -0.19, 0.67, false);
  }

  // ---- sleep mask: blue visor, strap around the head, and red eye-patches ----
  const mask = new THREE.Group();
  mask.position.set(0, 0.08, 0.18);
  head.add(mask);

  const visor = part(mask, new THREE.BoxGeometry(0.92, 0.28, 0.24), maskBlue, 0, 0, 0.38);
  visor.scale.set(1, 1, 0.8);
  // strap wrapping around the back of the head
  part(mask, new THREE.CylinderGeometry(0.66, 0.66, 0.09, 12, 1, true), maskBlue, 0, 0.02, -0.18);

  for (const s of [-1, 1]) {
    const patch = part(mask, new THREE.BoxGeometry(0.22, 0.1, 0.08), maskRed, s * 0.23, 0.01, 0.48);
    patch.rotation.y = s * 0.15;
  }

  // ---- arms: resting on the sides of his belly, with small white claws ----
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.95, 0.25, 0.25);
    arm.rotation.set(0.45, s * 0.25, s * 0.55);
    body.add(arm);

    const limb = part(arm, new THREE.IcosahedronGeometry(0.42, 1), teal);
    limb.scale.set(0.75, 1.35, 0.8);

    for (const k of [-1, 0, 1]) {
      const claw = part(arm, new THREE.ConeGeometry(0.035, 0.11, 4), clawMat, k * 0.1, -0.55, 0.15 + Math.abs(k) * -0.02);
      claw.rotation.x = Math.PI - 0.3;
    }
  }

  // ---- feet: big round soles facing forward with brown pads & 3 claws each ----
  for (const s of [-1, 1]) {
    const foot = new THREE.Group();
    foot.position.set(s * 0.82, 0.42, 0.85);
    foot.rotation.set(-0.2, s * 0.35, 0);
    root.add(foot);

    const sole = part(foot, new THREE.IcosahedronGeometry(0.46, 1), cream);
    sole.scale.set(1, 1.05, 0.55);

    const pad = part(foot, new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10), padBrown, 0, -0.05, 0.24);
    pad.rotation.x = Math.PI / 2;

    for (const k of [-1, 0, 1]) {
      const claw = part(foot, new THREE.ConeGeometry(0.055, 0.16, 4), clawMat, k * 0.16, 0.44, 0.05);
      claw.rotation.x = 0.2;
      claw.rotation.z = -k * 0.2;
    }
  }

  // ground shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // floating Zs above his head
  root.updateMatrixWorld(true);
  const zAnchor = root.localToWorld(new THREE.Vector3(0.35, 2.8, 0.2));
  const zs = [0, 1, 2].map(() => {
    const z = textSprite('Z', { h: 0.45 });
    scene.add(z);
    return z;
  });

  updaters.push((dt, t) => {
    const br = Math.sin(t * 1.1); // slow, heavy breathing
    body.scale.set(1 + br * 0.02, 1 + br * 0.025, 1 + br * 0.02);
    head.rotation.x = 0.05 + br * 0.03;
    head.rotation.z = Math.sin(t * 0.4) * 0.03;

    zs.forEach((z, i) => {
      const p = (t * 0.32 + i / 3) % 1;
      z.position.set(zAnchor.x + p * 0.45, zAnchor.y + p * 1.1, zAnchor.z - p * 0.25);
      z.material.opacity = Math.sin(p * Math.PI) * 0.9;
      const s = 0.24 + p * 0.3;
      z.scale.set(s, s, 1);
    });
  });

  addCol([{ x: pos.x, z: pos.z, r: 1.35 }]);
  interactables.push({
    id: 'talk:tank',
    x: pos.x,
    z: pos.z,
    r: 2.7,
    y: 2.4,
    label: 'Look at Tank',
    bust: { obj: root, frame: 0.85 },
    talk: () => ({ name: 'Tank', title: 'Professionally asleep', lines: tankLines() }),
  });
}

const tankLines = cycler(
  [
    'Tank is completely out. The sleep mask is doing its job, though the red patches look a little intense.',
    'Every inhale pulls the nearby leaves in an inch. Every exhale pushes them back out.',
    'You could probably move a boulder easier than you could wake him up.',
  ],
  1,
);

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

  buildGuardian({ scene, addCol, updaters, interactables });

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
// The Guardian: an angular red-and-blue mechanical spider with a segmented abdomen,
// glowing red optics, and eight articulated legs, patrolling the arcade floor.
function buildGuardian({ scene, addCol, updaters, interactables }) {
  const A = ARCADE;
  const P0 = at(A.sx - 2.25, A.sy + 0.1);
  const P1 = at(A.sx - 1.15, A.sy + 0.1);
  const LOOK = at(A.sx - 0.8, A.sy - A.hy - 2); // out over the ruins, towards whoever is watching
  const SCALE = 1.2;

  const red = lam(0xd62839);
  const blue = lam(0x23438e);
  const gunmetal = lam(0x4a4d52);
  const darkMetal = lam(0x282a2e);
  const RED_EYE = new THREE.Color(0xff2a2a);
  const AMBER = new THREE.Color(0xffa030);

  const bot = new THREE.Group();
  bot.scale.setScalar(SCALE);
  scene.add(bot);
  const BODY_Y = 0.62;
  const body = new THREE.Group();
  body.position.y = BODY_Y;
  bot.add(body);

  // abdomen: segmented red drum with dark metal bands and small dorsal spikes
  const abd = part(body, new THREE.CylinderGeometry(0.32, 0.38, 0.48, 8), red, 0, 0.08, -0.42);
  abd.rotation.x = Math.PI / 2 - 0.25;
  part(body, new THREE.TorusGeometry(0.36, 0.03, 4, 8), darkMetal, 0, 0.12, -0.3).rotation.x = -0.25;
  part(body, new THREE.TorusGeometry(0.32, 0.028, 4, 8), darkMetal, 0, 0.02, -0.56).rotation.x = -0.25;
  for (const s of [-1, 1]) {
    part(body, new THREE.ConeGeometry(0.032, 0.12, 4), gunmetal, s * 0.13, 0.36, -0.34).rotation.x = -0.3;
    part(body, new THREE.ConeGeometry(0.028, 0.1, 4), gunmetal, s * 0.11, 0.32, -0.48).rotation.x = -0.35;
  }

  // head / thorax: angular blue armor with a gunmetal top plate
  part(body, new THREE.CylinderGeometry(0.24, 0.28, 0.34, 6), blue, 0, 0.02, 0.12).rotation.x = Math.PI / 2;
  part(body, new THREE.BoxGeometry(0.2, 0.06, 0.36), gunmetal, 0, 0.18, 0.12);

  // central glowing red eye + two smaller side eyes on each cheek
  const eyeMat = basic(0xff2a2a);
  part(body, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), gunmetal, 0, 0.02, 0.34).rotation.x = Math.PI / 2;
  part(body, new THREE.CircleGeometry(0.055, 10), eyeMat, 0, 0.02, 0.37, false);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      part(body, new THREE.CylinderGeometry(0.032, 0.032, 0.04, 8), gunmetal, s * (0.14 + k * 0.07), 0.04 + k * 0.02, 0.31 - k * 0.05).rotation.x = Math.PI / 2;
      part(body, new THREE.SphereGeometry(0.022, 6, 4), eyeMat, s * (0.14 + k * 0.07), 0.04 + k * 0.02, 0.33 - k * 0.05, false);
    }
  }

  // sharp gunmetal mandibles with red collars
  const mand = [-1, 1].map((s) => {
    const pv = new THREE.Group();
    pv.position.set(s * 0.1, -0.09, 0.32);
    body.add(pv);
    part(pv, new THREE.CylinderGeometry(0.028, 0.028, 0.05, 6), red, 0, -0.02, 0.03).rotation.x = Math.PI / 2 + 0.5;
    part(pv, new THREE.ConeGeometry(0.026, 0.22, 4), gunmetal, 0, -0.07, 0.1).rotation.x = Math.PI / 2 + 0.6;
    return pv;
  });

  const eyeLight = new THREE.PointLight(0xff2a2a, 2.2, 4, 2);
  eyeLight.position.set(0, 0.03, 0.52);
  body.add(eyeLight);

  // scanning beam
  const beam = new THREE.Group();
  beam.position.set(0, 0.02, 0.38);
  body.add(beam);
  const beamMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 1.6, 10, 1, true).translate(0, -0.8, 0),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.add(beamMesh);

  // eight angular legs: gunmetal hip, red femur, gear-disc knee, tapering blue tibia
  const BASE = [
    [0.86, 0.74],
    [1.02, 0.28],
    [1.02, -0.22],
    [0.86, -0.68],
  ];
  const legs = [];
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      part(body, new THREE.SphereGeometry(0.055, 6, 4), gunmetal, s * 0.22, -0.02, 0.24 - i * 0.13);
      legs.push({
        i,
        s,
        group: (i + (s > 0 ? 1 : 0)) % 2,
        femur: limb(bot, 0.05, 0.042, red),
        tibia: limb(bot, 0.042, 0.012, blue),
        knee: part(bot, new THREE.CylinderGeometry(0.065, 0.065, 0.06, 10), darkMetal),
      });
    }

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  bot.add(shadow);

  const col = { x: P0.x, z: P0.z, r: 0.7 };
  addCol([col]);
  const it = {
    id: 'talk:guardian',
    x: P0.x,
    z: P0.z,
    r: 2.4,
    y: 1.9,
    label: 'Face the old guardian',
    bust: { obj: bot, frame: 1 },
    talk: () => ({ name: 'The Guardian', title: 'Mechanical arachnid', lines: guardianLines() }),
  };
  interactables.push(it);

  const hip = new THREE.Vector3();
  const knee = new THREE.Vector3();
  const foot = new THREE.Vector3();
  const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  let heading = headingTo(P0, LOOK);

  // 20 second loop: walk the beat, stop and stand watch (rearing up), walk back, watch again
  const WALK = 5;
  const WATCH = 5;
  updaters.push((dt, t) => {
    const c = t % (2 * (WALK + WATCH));
    let x;
    let z;
    let want;
    let walking = false;
    let watch = -1; // 0..1 through a watch, -1 while walking
    if (c < WALK) {
      const k = sstep(c / WALK, 0, 1);
      x = P0.x + (P1.x - P0.x) * k;
      z = P0.z + (P1.z - P0.z) * k;
      want = headingTo(P0, P1);
      walking = true;
    } else if (c < WALK + WATCH) {
      x = P1.x;
      z = P1.z;
      want = headingTo(P1, LOOK);
      watch = (c - WALK) / WATCH;
    } else if (c < 2 * WALK + WATCH) {
      const k = sstep((c - WALK - WATCH) / WALK, 0, 1);
      x = P1.x + (P0.x - P1.x) * k;
      z = P1.z + (P0.z - P1.z) * k;
      want = headingTo(P1, P0);
      walking = true;
    } else {
      x = P0.x;
      z = P0.z;
      want = headingTo(P0, LOOK);
      watch = (c - 2 * WALK - WATCH) / WATCH;
    }
    heading = lerpAng(heading, want, Math.min(1, dt * 3));
    bot.position.set(x, 0, z);
    bot.rotation.y = heading;
    const step = walking ? 1 : 0;
    // rear up in the middle of each watch
    const threat = watch >= 0 ? Math.max(0, Math.sin(((watch - 0.3) / 0.4) * Math.PI)) * (watch > 0.3 && watch < 0.7 ? 1 : 0) : 0;

    body.position.y = BODY_Y + Math.sin(t * 2.2) * 0.01 + (walking ? Math.abs(Math.sin(t * 7)) * 0.025 : 0) + threat * 0.14;
    body.rotation.x = -threat * 0.35;
    body.rotation.z = walking ? Math.sin(t * 7) * 0.03 : 0;
    mand.forEach((m, j) => (m.rotation.y = (j ? 1 : -1) * (0.1 + threat * 0.45 + (threat > 0 ? Math.max(0, Math.sin(t * 14)) * 0.2 : 0))));
    // the beam sweeps while walking, scans slowly side to side while watching
    beam.rotation.y = walking ? Math.sin(t * 1.6) * 0.6 : Math.sin(t * 0.9) * 0.9 * (1 - threat);
    beamMesh.rotation.x = -Math.PI / 2 + 0.4 - threat * 0.3;
    // eyes flare from red to amber when it rears
    eyeMat.color.copy(RED_EYE).lerp(AMBER, threat);
    eyeLight.color.copy(eyeMat.color);
    beamMesh.material.color.copy(eyeMat.color);
    beamMesh.material.opacity = 0.08 + 0.05 * Math.sin(t * 5) ** 2 + threat * 0.12;
    eyeLight.intensity = 2 + 0.5 * Math.sin(t * 2.5) + threat * 3;

    legs.forEach((L) => {
      const { i, s } = L;
      const ph = t * 7 + L.group * Math.PI;
      hip.set(s * 0.22, body.position.y - 0.02, 0.24 - i * 0.13);
      foot.set(s * BASE[i][0], 0.02, BASE[i][1] + Math.sin(ph) * 0.14 * step);
      foot.y += Math.max(0, Math.cos(ph)) * 0.12 * step;
      if (i === 0 && threat > 0) {
        foot.y += threat * 1.0;
        foot.z += threat * 0.25;
        foot.x -= s * threat * 0.3;
      }
      knee.lerpVectors(hip, foot, 0.45);
      knee.y += 0.36 + (i === 0 ? threat * 0.25 : 0);
      knee.x += s * 0.14;
      aim(L.femur, hip, knee);
      aim(L.tibia, knee, foot);
      L.knee.position.copy(knee);
      L.knee.quaternion.copy(L.femur.quaternion);
    });

    col.x = x;
    col.z = z;
    it.x = x;
    it.z = z;
  });
}
const guardianLines = cycler(
    [
      'I was built by the Spider Order to guard these halls. Long after they vanished, my watch continues.',

      'The ancient tunes must never fade. Every machine, every game, every memory... under my protection.',

      'Scanning... no hostile intent detected. You may pass, little human. Try not to break anything. I have enough repairs to do.',

      'My creators are long gone, but their greatest invention remains. No, not me. The arcade, of course. Though I am rather impressive.'
    ],
  1,
);

const cabinetLines = cycler(
  [
    'The screen flickers awake. HIGH SCORES: 1. AKH 999,990. 2. AKH 998,410. 3. ZZZ 000,012.',
    'Next to the third score, somebody has scratched: “Tank fell asleep on the start button.”',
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
  const it = { id: 'npc', x: seat.x, z: seat.z, r: 2.2, y: 2.2, label: 'Talk to Akhilesh', bust: { obj: akh.root, face: akh.head } };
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
      bust: { obj: tux.g, frame: 1, focus: [0, 0, 0.15] },
      talk: () => ({ name: 'The tuxedo cat', title: 'Dressed for a formal occasion, always', lines: tuxLines() }),
    },
    {
      id: 'talk:orange',
      x: oq.x,
      z: oq.z,
      r: 1.3,
      y: 1.1,
      label: 'Pet the orange cat',
      bust: { obj: org.g, frame: 1.1, focus: [0, 0, 0.22] },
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
