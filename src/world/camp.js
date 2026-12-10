// The Ashen Camp: the central hub of the Forgotten Kingdom.
// Builds terrain, props, distant landmarks, lights and the camp's characters,
// and returns what the game loop needs (colliders, interactables, updaters).
import * as THREE from 'three';
import { Batch, flatMat, fbm, rng, S, faceScreen, PAL, glowTexture } from './geo.js';
import * as P from './props.js';
import { Fire, Ash, Mist, veil, textSprite } from './effects.js';
import { buildAdventurer, makeDagger } from './player.js';
import { locations } from '../content.js';
import { state } from '../game/state.js';
import { buildCampLife, life, zoneFlat, zoneHeight, zoneColor, inZone, waterDepth } from './campLife.js';

export const CAMP_R = 15; // free-walk radius
const PATH_W = 1.25; // half-width of walkable road
const ROAD_END = 16.8; // roads are walkable up to here, then the mist veil

// Roads in screen space (sx, sy): from the camp towards each location.
const roads = locations
  .filter((l) => l.id !== 'camp')
  .map((l) => ({ id: l.id, a: [0, 0], b: l.road }));

function distSeg(px, py, [ax, ay], [bx, by]) {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}
function roadDist(sx, sy) {
  let d = Infinity;
  for (const r of roads) d = Math.min(d, distSeg(sx, sy, r.a, r.b));
  return d;
}

// world <-> screen helpers (the S() transform is a pure rotation)
const toS = (x, z) => ({ sx: x * Math.SQRT1_2 - z * Math.SQRT1_2, sy: -x * Math.SQRT1_2 - z * Math.SQRT1_2 });

// The training yard: a fenced clearing in the lower-left gap between the Academy and Dungeons
// roads, with a straw dummy and an archery target to try weapons on. Screen-space ellipse.
const YARD = { sx: -11.2, sy: -6.2, rx: 3.4, ry: 2.6 };
// < 1 inside the yard, 1 on its edge
function yardE(x, z) {
  const { sx, sy } = toS(x, z);
  return Math.hypot((sx - YARD.sx) / YARD.rx, (sy - YARD.sy) / YARD.ry);
}

export function buildCamp(scene, { quality = 'high' } = {}) {
  const rand = rng(42);
  const colliders = [];
  const interactables = [];
  const updaters = [];
  const addCol = (list) => colliders.push(...list);

  // ---------------- lights ----------------
  const hemi = new THREE.HemisphereLight(0x6a7596, 0x2a231c, 1.9);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xa9b8dc, 1.9);
  moon.position.set(-14, 26, 6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  const sc = moon.shadow.camera;
  sc.left = -22;
  sc.right = 22;
  sc.top = 22;
  sc.bottom = -22;
  sc.near = 1;
  sc.far = 70;
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.03;
  scene.add(moon);
  scene.add(moon.target);

  // ---------------- terrain ----------------
  const size = 84;
  const seg = 112;
  const plane = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).toNonIndexed();
  const pos = plane.attributes.position;
  const heightAt = (x, z) => {
    const r = Math.hypot(x, z);
    const { sx, sy } = toS(x, z);
    const rd = roadDist(sx, sy);
    let h = (fbm(x * 0.15 + 9, z * 0.15 + 3, 3) - 0.5) * 0.35;
    const hill = THREE.MathUtils.smoothstep(r, 17.5, 29) * (1.2 + fbm(x * 0.08, z * 0.08, 3) * 4.5);
    const roadFlat = THREE.MathUtils.smoothstep(rd, 1.8, 4.5);
    h += hill * roadFlat;
    if (r < 2.2) h *= r / 2.2;
    h *= THREE.MathUtils.smoothstep(yardE(x, z), 1.05, 1.9); // the yard is flat
    h *= 1 - zoneFlat(x, z); // so are the clearings between the roads
    return h + zoneHeight(x, z);
  };
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  const cols = new Float32Array(pos.count * 3);
  const cGrass = [new THREE.Color(0x2e3a2e), new THREE.Color(0x384634), new THREE.Color(0x44503a), new THREE.Color(0x3a3f30)];
  const cDirt = new THREE.Color(0x4d4134);
  const cDirt2 = new THREE.Color(0x5b4c3b);
  const cAsh = new THREE.Color(0x2b2724);
  const cStone = new THREE.Color(0x55524c);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const r = Math.hypot(cx, cz);
    const { sx, sy } = toS(cx, cz);
    const n = fbm(cx * 0.12, cz * 0.12, 4);
    const n2 = fbm(cx * 0.5 + 40, cz * 0.5, 2);
    tmp.copy(cGrass[Math.min(3, Math.floor(n * 4.2))]);
    tmp.lerp(cGrass[3], THREE.MathUtils.smoothstep(r, 17, 27) * 0.6);
    const rd = roadDist(sx, sy);
    const dirt = Math.max(1 - THREE.MathUtils.smoothstep(rd, PATH_W - 0.2, PATH_W + 0.9 + n2 * 0.8), 1 - THREE.MathUtils.smoothstep(r, 3.6, 5.6 + n2));
    tmp.lerp(n2 > 0.55 ? cDirt2 : cDirt, dirt);
    // a worn stone ring around the fire
    if (r > 1.7 && r < 2.6 && n2 > 0.35) tmp.lerp(cStone, 0.7);
    if (r < 1.7) tmp.lerp(cAsh, 0.85);
    // trampled earth in the training yard
    tmp.lerp(n2 > 0.5 ? cDirt2 : cDirt, 1 - THREE.MathUtils.smoothstep(yardE(cx, cz), 0.75, 1.15 + n2 * 0.3));
    // sand, water, kitchen earth and arcade floor in the clearings
    zoneColor(cx, cz, tmp, n2);
    const k = 0.92 + rand() * 0.16;
    for (let j = 0; j < 3; j++) {
      cols[(i + j) * 3] = tmp.r * k;
      cols[(i + j) * 3 + 1] = tmp.g * k;
      cols[(i + j) * 3 + 2] = tmp.b * k;
    }
  }
  plane.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  plane.computeVertexNormals();
  const ground = new THREE.Mesh(plane, flatMat());
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------------- props ----------------
  const b = new Batch(11);
  const at = (sx, sy) => S(sx, sy);
  const free = (x, z, rad) => colliders.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + rad);

  // Bonfire
  addCol(P.bonfireBase(b, 0, 0, rand));
  const fire = new Fire(scene, 0, 0, { size: 1, light: 34, range: 22, embers: 70, shadow: quality === 'high' });
  updaters.push((dt) => fire.update(dt));
  interactables.push({ id: 'bonfire', x: 0, z: 0, r: 3.0, y: 2.4, label: 'Rest at the bonfire' });

  // Log seats around the fire
  const seatNPC = at(2.2, -0.7);
  addCol(P.logSeat(b, seatNPC.x, seatNPC.z, faceScreen(0.7, 2.2) + Math.PI / 2));
  const seat2 = at(-0.6, -2.4);
  addCol(P.logSeat(b, seat2.x, seat2.z, faceScreen(1, 0) + Math.PI / 2 + 0.15));

  // The Ashen Dagger, stuck in a stump by the fire: the wanderer's first weapon
  const dg = at(2.0, 2.6);
  b.add(new THREE.CylinderGeometry(0.42, 0.5, 0.6, 8), 0x4a3a2c, { pos: [dg.x, 0.3, dg.z], grad: 0.4 });
  b.add(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 8), 0x8a7458, { pos: [dg.x, 0.61, dg.z] }); // cut face
  addCol([{ x: dg.x, z: dg.z, r: 0.55 }]);
  if (!state.items.dagger) {
    const dagger = makeDagger();
    dagger.scale.setScalar(1.8);
    dagger.position.set(dg.x + 0.05, 0.62, dg.z);
    dagger.rotation.set(0.25, faceScreen(1, 0), -0.18); // point buried in the wood, leaning a little
    scene.add(dagger);
    const dglint = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture('rgba(220,235,255,1)', 'rgba(160,190,255,0)', 64), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    dglint.position.set(dg.x, 1.45, dg.z);
    dglint.scale.set(0.7, 0.7, 1);
    scene.add(dglint);
    updaters.push((dt, t) => {
      dglint.material.opacity = 0.2 + Math.max(0, Math.sin(t * 1.8 + 1)) ** 6 * 0.8;
    });
    interactables.push({ id: 'dagger', x: dg.x, z: dg.z, r: 1.8, y: 1.6, label: 'Take the dagger', mesh: dagger, glint: dglint });
  }

  // Training yard (lower left): a straw dummy and an archery target that take hits but never break
  const targets = [];
  {
    const yc = at(YARD.sx, YARD.sy);
    // low fence round the far side; open towards the camp
    const toCamp = Math.atan2(-YARD.sy, -YARD.sx);
    let prev = null;
    for (let a = toCamp + 1.25; a <= toCamp + Math.PI * 2 - 1.25 + 1e-3; a += 0.36) {
      const q = at(YARD.sx + Math.cos(a) * (YARD.rx + 0.35), YARD.sy + Math.sin(a) * (YARD.ry + 0.35));
      b.add(new THREE.BoxGeometry(0.14, 0.9, 0.14), 0x3a2c20, { pos: [q.x, 0.45, q.z], rot: [0, rand(), (rand() - 0.5) * 0.12] });
      if (prev) {
        const mx = (prev.x + q.x) / 2;
        const mz = (prev.z + q.z) / 2;
        const len = Math.hypot(q.x - prev.x, q.z - prev.z);
        const ang = Math.atan2(q.x - prev.x, q.z - prev.z);
        for (const y of [0.35, 0.7]) b.add(new THREE.BoxGeometry(0.07, 0.09, len + 0.1), 0x4a3a2c, { pos: [mx, y, mz], rot: [0, ang, 0] });
      }
      prev = q;
    }
    // hay bales and a torch
    const hay = 0xb08a4a;
    for (const [sx, sy, rot] of [
      [-14.0, -6.9, 0.3],
      [-13.6, -7.7, 1.2],
    ]) {
      const q = at(sx, sy);
      b.add(new THREE.BoxGeometry(0.9, 0.55, 0.6), hay, { pos: [q.x, 0.28, q.z], rot: [0, rot, 0], grad: 0.3 });
      b.add(new THREE.BoxGeometry(0.92, 0.05, 0.62), 0x6a5030, { pos: [q.x, 0.32, q.z], rot: [0, rot, 0] });
      addCol([{ x: q.x, z: q.z, r: 0.5 }]);
    }
    const tq = at(-12.4, -8.3);
    addCol(P.torchPost(b, tq.x, tq.z));
    const yf = new Fire(scene, tq.x, tq.z, { size: 0.34, light: 10, range: 12, embers: 10 });
    yf.group.position.y = 1.9;
    updaters.push((dt) => yf.update(dt));

    // the straw dummy
    const dq = at(-10.2, -7.1);
    const dummy = makeDummy();
    dummy.obj.position.set(dq.x, 0, dq.z);
    dummy.obj.rotation.y = faceScreen(1.2, 0.9);
    scene.add(dummy.obj);
    addCol([{ x: dq.x, z: dq.z, r: 0.42 }]);
    targets.push({ ...dummy, x: dq.x, z: dq.z, r: 0.62, color: 0xe0c070, name: 'dummy' });

    // the archery target, facing back across the yard
    const aq = at(-13.6, -4.7);
    const board = makeTargetBoard();
    board.obj.position.set(aq.x, 0, aq.z);
    board.obj.rotation.y = faceScreen(1, -0.85);
    scene.add(board.obj);
    addCol([{ x: aq.x, z: aq.z, r: 0.5 }]);
    targets.push({ ...board, x: aq.x, z: aq.z, r: 0.75, color: 0xff6a4a, name: 'target' });
    void yc;
  }

  // Anky the ankylosaurus, Akhilesh's favourite dinosaur, asleep in the open grass between
  // the training yard and the north-west ruins, facing the bonfire. He wakes when you come near.
  {
    const q = at(-8.8, -0.7);
    const anky = makeAnkylosaurus(() => life.player);
    anky.obj.position.set(q.x, Math.max(0, heightAt(q.x, q.z)), q.z);
    anky.obj.rotation.y = Math.atan2(q.z, -q.x); // his head (+x) points at the bonfire at the centre
    scene.add(anky.obj);
    updaters.push(anky.update);
    // colliders along his body
    const fwd = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), anky.obj.rotation.y);
    addCol([-1.0, 0, 0.9].map((d) => ({ x: q.x + fwd.x * d, z: q.z + fwd.z * d, r: 0.75 })));
    interactables.push({
      id: 'talk:anky',
      x: q.x,
      z: q.z,
      r: 2.4,
      y: 2.0,
      label: 'Say hello to Anky',
      bust: { obj: anky.obj, front: [1, 0, 0], on: anky.head, face: anky.head, size: 1.45, drop: -0.04, turn: -0.4 },
      talk: () => ({ name: 'Anky the ankylosaurus', title: 'Bonk Potato', lines: ankyLines() }),
    });
  }

  // (The tent and bedrolls moved to the camp kitchen, lower right: see campLife.js.)

  // Noticeboard beside the north road
  const nb = at(-3.7, 4.3);
  addCol(P.noticeboard(b, nb.x, nb.z, faceScreen(0.3, -1)));
  interactables.push({ id: 'noticeboard', x: nb.x, z: nb.z, r: 2.1, y: 2.9, label: 'Read the noticeboard' });

  // Ruins
  const ruin = (sx, sy, h, broken) => {
    const p = at(sx, sy);
    addCol(P.pillar(b, p.x, p.z, h, broken, rand));
  };
  // the clearings between the roads are lived in now; the old ruins stand at the edge of the wood
  ruin(-2.4, 13.9, 2.6, true);
  ruin(13.2, 1.2, 3.2, false);
  ruin(-13.0, 1.0, 1.6, true);
  const w1 = at(-12.0, 7.4);
  addCol(P.wall(b, w1.x, w1.z, 3.6, 2.0, Math.PI / 4 + 0.9, rand));
  [
    [-1.6, 12.4],
    [12.6, 1.4],
    [-12.6, 2.2],
  ].forEach(([sx, sy]) => {
    const p = at(sx, sy);
    P.slab(b, p.x, p.z, 1, rand);
  });

  // Hidden note, tucked by the old wall out west, past the volleyball court
  const note = at(-12.4, 8.4);
  const noteMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshLambertMaterial({ color: PAL.parchment, side: THREE.DoubleSide }));
  noteMesh.rotation.set(-Math.PI / 2, 0, 0.6);
  noteMesh.position.set(note.x, 0.03, note.z);
  noteMesh.receiveShadow = true;
  scene.add(noteMesh);
  P.rock(b, note.x + 0.5, note.z - 0.2, 0.6, rand);
  const glint = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture('rgba(255,235,190,1)', 'rgba(255,200,120,0)', 64), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glint.position.set(note.x, 0.25, note.z);
  glint.scale.set(0.6, 0.6, 1);
  scene.add(glint);
  updaters.push((dt, t) => {
    glint.material.opacity = 0.15 + Math.max(0, Math.sin(t * 1.4)) ** 6 * 0.85;
  });
  interactables.push({ id: 'note', x: note.x, z: note.z, r: 1.5, y: 1.0, label: 'Pick up the note', hidden: true, mesh: noteMesh, glint });

  // Roads: signposts, torches, veils
  for (const l of locations) {
    if (l.id === 'camp') continue;
    const [ex, ey] = l.road;
    const len = Math.hypot(ex, ey);
    const ux = ex / len;
    const uy = ey / len;
    // signpost at the edge of the camp, just beside the road
    const sp = at(ux * 14.0 + uy * 1.7, uy * 14.0 - ux * 1.7);
    const signAngle = faceScreen(ux, uy) - Math.PI / 2;
    addCol(P.signpost(b, sp.x, sp.z, signAngle));
    interactables.push({ id: `sign:${l.id}`, x: sp.x, z: sp.z, r: 2.0, y: 2.5, label: `Read the signpost`, loc: l.id });
    // veil of mist where the road leaves the camp
    const vp = at(ux * (ROAD_END + 1.2), uy * (ROAD_END + 1.2));
    veil(scene, vp.x, vp.z, 5);
    // torch on the other side of the road
    if (l.torch) {
      const tq = at(ux * 6.8 - uy * 1.6, uy * 6.8 + ux * 1.6);
      addCol(P.torchPost(b, tq.x, tq.z));
      const tf = new Fire(scene, tq.x, tq.z, { size: 0.32, light: 7, range: 10, embers: 10 });
      tf.group.position.y = 1.9;
      updaters.push((dt) => tf.update(dt));
    }
  }

  // ---------------- characters ----------------
  // Akhilesh and his cats at the fire, and life in the clearings between the roads
  buildCampLife({ scene, b, addCol, updaters, interactables, rand });

  // (Bramble the bear now sleeps by the cookpot: see buildBear in campLife.js)

  // ---------------- forest and scatter ----------------
  const fb = new Batch(23);
  const fr = rng(7);
  const onRoad = (x, z, pad) => {
    const { sx, sy } = toS(x, z);
    return roadDist(sx, sy) < pad;
  };
  let placed = 0;
  for (let tries = 0; placed < 210 && tries < 4000; tries++) {
    const a = fr() * Math.PI * 2;
    const r = 15.4 + Math.pow(fr(), 0.8) * 16;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (onRoad(x, z, 2.6 + (r > 16 ? 0.8 : 0))) continue;
    if (yardE(x, z) < 1.45) continue;
    if (!free(x, z, 0.6)) continue;
    const y = heightAt(x, z) - 0.15;
    // trees between the camp and the camera stay low so they never hide the player
    const front = toS(x, z).sy;
    if (front < -11 && fr() < 0.45) continue;
    const s = (0.85 + fr() * 0.7) * (front < -11 ? 0.5 : front < -7 ? 0.75 : 1);
    const kind = fr();
    const make = kind < 0.62 ? P.pine : kind < 0.8 ? P.oak : P.deadTree;
    fb.yOff = y;
    const c = make(fb, x, z, s, fr);
    fb.yOff = 0;
    addCol(c);
    placed++;
  }
  // camp-edge clutter
  for (let i = 0; i < 120; i++) {
    const a = fr() * Math.PI * 2;
    const r = 4 + fr() * 11.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (onRoad(x, z, 1.8) || yardE(x, z) < 1.15 || inZone(x, z, 0.15)) continue;
    if (!free(x, z, 0.7)) continue;
    const k = fr();
    if (k < 0.35) P.grassTuft(fb, x, z, 1, fr);
    else if (k < 0.6) addCol(P.rock(fb, x, z, 0.5 + fr() * 0.7, fr));
    else if (r > 10.5) P.bush(fb, x, z, 0.8 + fr() * 0.6, fr);
    else P.grassTuft(fb, x, z, 0.8, fr);
  }
  for (let i = 0; i < 160; i++) {
    const a = fr() * Math.PI * 2;
    const r = 2.5 + fr() * 13;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (onRoad(x, z, 1.2) || yardE(x, z) < 0.9 || inZone(x, z, 0) || !free(x, z, 0.4)) continue;
    P.grassTuft(fb, x, z, 0.7 + fr() * 0.5, fr);
  }

  const propMat = flatMat();
  scene.add(b.build(propMat));
  scene.add(fb.build(propMat));

  // ---------------- distant landmarks ----------------
  const landmarkLights = buildLandmarks(scene, heightAt);
  updaters.push(...landmarkLights);

  // ---------------- atmosphere ----------------
  const ash = new Ash(scene, quality === 'high' ? 320 : 160);
  const mistSpots = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const r = i % 2 ? 11 : 18;
    mistSpots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 11 + (i % 3) * 3, o: i % 2 ? 0.12 : 0.22 });
  }
  const mist = new Mist(scene, mistSpots);
  updaters.push((dt) => mist.update(dt));

  // ---------------- walk test ----------------
  const PR = 0.35;
  function walkable(x, z) {
    const r = Math.hypot(x, z);
    if (r > CAMP_R && yardE(x, z) > 0.86) {
      const { sx, sy } = toS(x, z);
      if (!(roadDist(sx, sy) < PATH_W && r < ROAD_END)) return false;
    }
    if (waterDepth(x, z) > 0.18) return false; // no wading into the pool
    for (const c of colliders) {
      const dx = c.x - x;
      const dz = c.z - z;
      const rr = c.r + PR;
      if (dx * dx + dz * dz < rr * rr) return false;
    }
    return true;
  }

  // Roads that are open lead somewhere: walking into their mist changes area.
  const exits = [];
  const arrivals = {};
  for (const l of locations) {
    if (!l.open) continue;
    const [ex, ey] = l.road;
    const len = Math.hypot(ex, ey);
    const ux = ex / len;
    const uy = ey / len;
    const e = at(ux * 16.1, uy * 16.1);
    exits.push({ to: l.id, x: e.x, z: e.z, r: 1.3 });
    const a = at(ux * 13.4, uy * 13.4);
    arrivals[l.id] = { x: a.x, z: a.z, heading: faceScreen(-ux, -uy) };
  }

  const sp = at(0.5, -2.8);
  return {
    name: 'The Ashen Camp',
    updaters,
    interactables,
    walkable,
    targets,
    heightAt,
    roads,
    exits,
    arrivals,
    spawn: { x: sp.x, z: sp.z, heading: Math.atan2(-sp.x, -sp.z) },
    ambient: ash,
    clamp(t) {
      const r = Math.hypot(t.x, t.z);
      if (r > 10.5) t.multiplyScalar(10.5 / r);
    },
    tick(dt, t, player, target, motion) {
      life.player = player;
      moon.position.set(target.x - 14, 26, target.z + 6);
      moon.target.position.copy(target);
      if (motion) ash.update(dt, player.x, player.z);
    },
  };
}

// Silhouettes of the other five locations, seen through the trees and fog.
function buildLandmarks(scene, heightAt) {
  const b = new Batch(99);
  const glowMat = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  const updaters = [];
  const stone = 0x3e3d44;
  const stoneD = 0x2c2b31;
  const roof = 0x2a2530;

  const base = (l) => {
    const p = S(...l.landmark);
    return { x: p.x, z: p.z, y: Math.max(0, heightAt(p.x, p.z) - 0.3) };
  };
  const byId = Object.fromEntries(locations.map((l) => [l.id, l]));

  // Academy of Knowledge: towers and a floating, glowing book
  {
    const { x, z, y } = base(byId.academy);
    b.add(new THREE.BoxGeometry(7, 4, 5), stone, { pos: [x, y + 2, z], rot: [0, Math.PI / 4, 0], grad: 0.4 });
    b.add(new THREE.CylinderGeometry(1.5, 1.8, 12, 8), stone, { pos: [x, y + 6, z], grad: 0.5 });
    b.add(new THREE.ConeGeometry(2.1, 4.5, 8), roof, { pos: [x, y + 14.2, z] });
    b.add(new THREE.CylinderGeometry(1, 1.2, 8, 8), stoneD, { pos: [x + 3, y + 4, z - 1], grad: 0.5 });
    b.add(new THREE.ConeGeometry(1.4, 3.2, 8), roof, { pos: [x + 3, y + 9.6, z - 1] });
    const book = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 1), glowMat(0xf1dcae));
    book.position.set(x - 2.5, y + 9, z + 1.5);
    scene.add(book);
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 0.05), glowMat(0xd9a75a));
      const a = (i / 4) * Math.PI * 2;
      w.position.set(x + Math.cos(a) * 1.62, y + 7 + (i % 2) * 2.5, z + Math.sin(a) * 1.62);
      w.rotation.y = -a + Math.PI / 2;
      scene.add(w);
    }
    updaters.push((dt, t) => {
      book.position.y = y + 9 + Math.sin(t * 0.8) * 0.4;
      book.rotation.y = t * 0.3;
    });
  }

  // Forge of Creation: a squat workshop with a glowing chimney
  {
    const { x, z, y } = base(byId.forge);
    b.add(new THREE.BoxGeometry(6, 3.2, 4.5), stone, { pos: [x, y + 1.6, z], rot: [0, Math.PI / 4, 0], grad: 0.4 });
    const r = new THREE.CylinderGeometry(3.4, 3.4, 6.4, 3).rotateX(-Math.PI / 2);
    b.add(r, roof, { pos: [x, y + 4.3, z], rot: [0, Math.PI / 4 + Math.PI / 2, 0], scale: [1, 0.55, 1] });
    b.add(new THREE.BoxGeometry(1.2, 7, 1.2), stoneD, { pos: [x + 1.6, y + 4.5, z + 1.6] });
    const ember = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), glowMat(0xff7a2e));
    ember.position.set(x + 1.6, y + 8.1, z + 1.6);
    scene.add(ember);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.1), glowMat(0xd76b35));
    const f = S(-1, -0.2);
    mouth.position.set(x + f.x * 2.6, y + 0.9, z + f.z * 2.6);
    mouth.rotation.y = Math.PI / 4;
    scene.add(mouth);
    updaters.push((dt, t) => {
      const k = 0.8 + Math.sin(t * 6) * 0.1 + Math.sin(t * 13) * 0.1;
      ember.material.color.setRGB(1 * k, 0.48 * k, 0.18 * k);
      mouth.material.color.setRGB(0.84 * k, 0.42 * k, 0.2 * k);
    });
  }

  // Forgotten Dungeons: a rocky outcrop around a dark doorway
  {
    const { x, z, y } = base(byId.dungeons);
    const rr = rng(5);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      b.add(new THREE.DodecahedronGeometry(2.2 + rr() * 1.6, 0), i % 2 ? stone : stoneD, {
        pos: [x + Math.cos(a) * 2.6, y + 1.5 + rr() * 2.5, z + Math.sin(a) * 2.6],
        rot: [rr() * 3, rr() * 3, rr() * 3],
        scale: [1, 1.3, 1],
      });
    }
    const door = S(0.9, -0.2);
    const dx = x + door.x * 3.4;
    const dz = z + door.z * 3.4;
    b.add(new THREE.BoxGeometry(0.6, 3.6, 0.6), stoneD, { pos: [dx + 1.1, y + 1.8, dz - 1.1] });
    b.add(new THREE.BoxGeometry(0.6, 3.6, 0.6), stoneD, { pos: [dx - 1.1, y + 1.8, dz + 1.1] });
    b.add(new THREE.BoxGeometry(3.6, 0.6, 0.7), stoneD, { pos: [dx, y + 3.7, dz], rot: [0, Math.PI / 4, 0] });
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), glowMat(0x2f4a3c));
    hole.position.set(dx - door.x * 0.2, y + 1.6, dz - door.z * 0.2);
    hole.rotation.y = Math.atan2(door.x, door.z);
    scene.add(hole);
    updaters.push((dt, t) => {
      const k = 0.75 + Math.sin(t * 0.9) * 0.25;
      hole.material.color.setRGB(0.16 * k, 0.32 * k, 0.24 * k);
    });
  }

  // Hall of Echoes: columns under a heavy roof
  {
    const { x, z, y } = base(byId.hall);
    b.add(new THREE.BoxGeometry(8, 0.8, 6), stoneD, { pos: [x, y + 0.4, z], rot: [0, Math.PI / 4, 0] });
    for (let i = 0; i < 4; i++)
      for (const side of [-1, 1]) {
        const o = S(-3 + i * 2, side * 2.2);
        b.add(new THREE.CylinderGeometry(0.4, 0.45, 5, 8), stone, { pos: [x + o.x, y + 3.3, z + o.z], grad: 0.4 });
      }
    b.add(new THREE.BoxGeometry(8.6, 0.8, 6.4), stone, { pos: [x, y + 6.2, z], rot: [0, Math.PI / 4, 0] });
    const pr = new THREE.CylinderGeometry(3.6, 3.6, 8.6, 3).rotateX(-Math.PI / 2);
    b.add(pr, roof, { pos: [x, y + 7.6, z], rot: [0, Math.PI / 4 + Math.PI / 2, 0], scale: [1, 0.35, 1] });
  }

  // Eternal Gate: two towers and a great door with light through the seam
  {
    const { x, z, y } = base(byId.gate);
    const side = S(1, 0);
    for (const s of [-1, 1]) {
      const tx = x + side.x * s * 4.5;
      const tz = z + side.z * s * 4.5;
      b.add(new THREE.CylinderGeometry(1.8, 2.1, 14, 8), stone, { pos: [tx, y + 7, tz], grad: 0.5 });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        b.add(new THREE.BoxGeometry(0.6, 0.8, 0.6), stoneD, { pos: [tx + Math.cos(a) * 1.7, y + 14.4, tz + Math.sin(a) * 1.7] });
      }
    }
    b.add(new THREE.BoxGeometry(7.4, 3, 1.6), stone, { pos: [x, y + 11, z], rot: [0, Math.PI / 4, 0] });
    b.add(new THREE.BoxGeometry(5.6, 9.5, 0.6), 0x2b231d, { pos: [x, y + 4.75, z], rot: [0, Math.PI / 4, 0] });
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 9.2, 0.7), glowMat(0xe8c07a));
    seam.position.set(x, y + 4.7, z);
    seam.rotation.y = Math.PI / 4;
    scene.add(seam);
    updaters.push((dt, t) => {
      const k = 0.7 + Math.sin(t * 0.7) * 0.3;
      seam.material.color.setRGB(0.91 * k, 0.75 * k, 0.48 * k);
    });
  }

  const mesh = b.build(flatMat(), { cast: true, receive: true });
  scene.add(mesh);
  return updaters;
}


// ---------------- training yard pieces ----------------
// Both wobble when hit (Combat sets hitT and hitX/hitZ) and spring back.
const lam = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: 0x000000 });
function piece(group, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  group.add(o);
  return o;
}

function wobble(pivot) {
  return (e) => {
    const k = e.hitT || 0;
    const sw = Math.sin(k * 26) * k * 0.55;
    // tip away from the blow, in the dummy's own frame
    const ry = e.obj.rotation.y;
    const lx = (e.hitX || 0) * Math.cos(ry) - (e.hitZ || 0) * Math.sin(ry);
    const lz = (e.hitX || 0) * Math.sin(ry) + (e.hitZ || 0) * Math.cos(ry);
    pivot.rotation.x = lz * sw;
    pivot.rotation.z = -lx * sw;
  };
}

function makeDummy() {
  const obj = new THREE.Group();
  const wood = lam(0x4a3626);
  const straw = lam(0xc9a45a);
  const sack = lam(0x9a8460);
  const rope = new THREE.MeshLambertMaterial({ color: 0x5a4028, flatShading: true });
  piece(obj, new THREE.CylinderGeometry(0.42, 0.5, 0.12, 8), wood, 0, 0.06, 0); // base
  const pivot = new THREE.Group();
  pivot.position.y = 0.1;
  obj.add(pivot);
  piece(pivot, new THREE.CylinderGeometry(0.06, 0.07, 1.9, 6), wood, 0, 0.95, 0); // post
  const body = piece(pivot, new THREE.CylinderGeometry(0.3, 0.27, 0.85, 8), straw, 0, 1.15, 0);
  body.scale.z = 0.8;
  for (const y of [0.85, 1.45]) piece(pivot, new THREE.CylinderGeometry(0.31, 0.31, 0.06, 8), rope, 0, y, 0).scale.z = 0.8;
  const arms = piece(pivot, new THREE.CylinderGeometry(0.07, 0.07, 1.3, 6), straw, 0, 1.45, 0);
  arms.rotation.z = Math.PI / 2;
  piece(pivot, new THREE.SphereGeometry(0.22, 8, 6), sack, 0, 1.8, 0);
  // a painted face so you know which way it looks
  const paint = new THREE.MeshBasicMaterial({ color: 0x2a1a12 });
  for (const s of [-1, 1]) piece(pivot, new THREE.BoxGeometry(0.05, 0.05, 0.02), paint, s * 0.08, 1.84, 0.2).castShadow = false;
  piece(pivot, new THREE.BoxGeometry(0.14, 0.03, 0.02), paint, 0, 1.72, 0.2).castShadow = false;
  // straw tufts sticking out
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const t = piece(pivot, new THREE.ConeGeometry(0.04, 0.22, 3), straw, Math.cos(a) * 0.62, 1.45 + (i % 2) * 0.04, Math.sin(a) * 0.05);
    t.rotation.z = Math.cos(a) > 0 ? -1.4 : 1.4;
  }
  return { obj, mats: [straw, sack], animate: wobble(pivot) };
}

function makeTargetBoard() {
  const obj = new THREE.Group();
  const wood = lam(0x4a3626);
  const pivot = new THREE.Group();
  pivot.position.y = 0.05;
  obj.add(pivot);
  // an A-frame stand
  for (const s of [-1, 1]) {
    const leg = piece(pivot, new THREE.BoxGeometry(0.09, 1.7, 0.09), wood, s * 0.45, 0.8, -0.12);
    leg.rotation.z = s * 0.18;
  }
  const back = piece(pivot, new THREE.BoxGeometry(0.08, 1.5, 0.08), wood, 0, 0.7, -0.45);
  back.rotation.x = -0.4;
  // the boss: straw ring, then painted rings out to the gold
  const face = new THREE.Group();
  face.position.set(0, 1.25, 0);
  face.rotation.x = -0.12;
  pivot.add(face);
  const rings = [
    [0.62, 0xc9a45a, 0.16],
    [0.55, 0xece2cc, 0.17],
    [0.44, 0x2a2a34, 0.175],
    [0.33, 0x3a6ab0, 0.18],
    [0.23, 0xc0392b, 0.185],
    [0.12, 0xf0c040, 0.19],
  ];
  const mats = [];
  rings.forEach(([r, c, d], i) => {
    const m = lam(c);
    mats.push(m);
    const disc = piece(face, new THREE.CylinderGeometry(r, r, i ? 0.02 : 0.16, 20), m, 0, 0, i ? d - 0.08 : 0);
    disc.rotation.x = Math.PI / 2;
  });
  return { obj, mats, animate: wobble(pivot) };
}

// ---------------- Anky the ankylosaurus ----------------
// Original low-poly model: a broad armoured body, rows of plates and side spikes, a small
// head, four stubby legs and a tail ending in a bony club. Built along +x (head forward).
// He sleeps curled up by the fire, with Zzz drifting up, and wakes when the player comes
// near: he stands, opens his eyes and turns his head to watch them. Once they leave, he
// settles back down.
let ankyTurn = 0;
const ANKY_LINES = [
  'Anky the ankylosaurus blinks awake, yawns an enormous yawn, and decides you’re a friend.',
  'Armour from nose to tail and a club on the end of it. Nothing in the training yard is brave enough to spar with Anky.',
  'Akhilesh’s favourite dinosaur. He doesn’t do much. He doesn’t need to.',
  'Anky swings his tail, very slowly, at a fly. The fly is fine. The fence post is not.',
  'He likes the warmth of the bonfire. Most nights he falls asleep facing it.',
];
function ankyLines() {
  const line = ANKY_LINES[ankyTurn % ANKY_LINES.length];
  ankyTurn++;
  return [line];
}
function makeAnkylosaurus(getPlayer) {
  const WAKE_R = 3.4; // he wakes when the player is this close
  const SLEEP_R = 5.5; // and dozes off again a few seconds after they go past this
  const obj = new THREE.Group();
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 });
  const skin = mat(0x6e7a4e);
  const belly = mat(0x9a9468);
  const plate = mat(0x4e4a38);
  const bone = mat(0xb8ab88);
  const eyeMat = mat(0x15151a);
  const add = (parent, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const body = new THREE.Group();
  obj.add(body);
  add(body, new THREE.SphereGeometry(1, 12, 8).scale(1.15, 0.48, 0.78), skin, 0, 0, 0);
  add(body, new THREE.SphereGeometry(1, 10, 6).scale(1.0, 0.3, 0.62), belly, 0, -0.16, 0);
  for (let i = 0; i < 6; i++) {
    const x = -0.85 + i * 0.34;
    const h = 0.42 - Math.abs(x) * 0.12;
    for (const zz of [-0.36, 0, 0.36]) add(body, new THREE.ConeGeometry(0.12, 0.16, 5), plate, x, h + (zz === 0 ? 0.04 : -0.06), zz * (1 - Math.abs(x) * 0.25));
  }
  for (let i = 0; i < 5; i++) {
    const x = -0.8 + i * 0.4;
    for (const side of [-1, 1]) add(body, new THREE.ConeGeometry(0.08, 0.32, 4), bone, x, 0.02, side * 0.74, (side * Math.PI) / 2, 0, 0);
  }
  // the head, low and wide, with little horns at the back
  const head = new THREE.Group();
  head.position.set(1.15, -0.05, 0);
  body.add(head);
  add(head, new THREE.BoxGeometry(0.46, 0.28, 0.42), skin, 0.18, 0, 0);
  add(head, new THREE.BoxGeometry(0.2, 0.18, 0.3), skin, 0.46, -0.04, 0);
  const eyes = [];
  for (const side of [-1, 1]) {
    add(head, new THREE.ConeGeometry(0.06, 0.16, 4), bone, 0.02, 0.1, side * 0.22, side * 0.9, 0, 0);
    eyes.push(add(head, new THREE.BoxGeometry(0.05, 0.05, 0.04), eyeMat, 0.32, 0.06, side * 0.2));
  }
  // four stubby legs: they fold under him while he sleeps
  const legs = [];
  for (const [x, z] of [
    [0.6, 0.42],
    [0.6, -0.42],
    [-0.6, 0.45],
    [-0.6, -0.45],
  ]) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.5, z);
    obj.add(leg);
    add(leg, new THREE.CylinderGeometry(0.15, 0.17, 0.5, 6), skin, 0, -0.25, 0);
    legs.push(leg);
  }
  // the tail, in two pivoting pieces, ending in a bony club
  const tail = new THREE.Group();
  tail.position.set(-1.05, 0.0, 0);
  body.add(tail);
  add(tail, new THREE.CylinderGeometry(0.1, 0.24, 0.8, 6), skin, -0.4, 0, 0, 0, 0, Math.PI / 2);
  const tail2 = new THREE.Group();
  tail2.position.set(-0.78, 0, 0);
  tail.add(tail2);
  add(tail2, new THREE.CylinderGeometry(0.06, 0.1, 0.6, 6), skin, -0.3, 0, 0, 0, 0, Math.PI / 2);
  add(tail2, new THREE.SphereGeometry(0.2, 8, 6).scale(1.2, 0.8, 1.3), bone, -0.66, 0, 0);
  for (const side of [-1, 1]) add(tail2, new THREE.SphereGeometry(0.11, 6, 5), bone, -0.66, 0, side * 0.2);

  // Zzz drifting up while he sleeps
  const zs = [0, 1, 2].map((k) => {
    const z = textSprite('z', { color: '#d8e2f0', font: '700 96px Cinzel, serif', h: 0.3 + k * 0.08 });
    z.material.transparent = true;
    z.material.depthWrite = false;
    obj.add(z);
    return { z, ph: k / 3 };
  });
  // a little "!" when he wakes
  const bang = textSprite('!', { color: '#ffd27a', font: '700 120px Cinzel, serif', h: 0.38 });
  bang.material.transparent = true;
  bang.material.opacity = 0;
  bang.position.set(1.3, 1.6, 0);
  obj.add(bang);

  let t = Math.random() * 10;
  let awake = 0; // 0 asleep … 1 standing
  let wantAwake = false;
  let farFor = 0;
  let bangT = 0;
  const local = new THREE.Vector3();
  const update = (dt) => {
    t += dt;
    // is the player close?
    const p = getPlayer && getPlayer();
    let lookY = 0;
    if (p) {
      local.set(p.x, 0, p.z);
      obj.worldToLocal(local);
      const d = Math.hypot(local.x, local.z);
      if (d < WAKE_R) {
        if (!wantAwake) bangT = 1.2; // just woke up
        wantAwake = true;
        farFor = 0;
      } else if (d > SLEEP_R) {
        farFor += dt;
        if (farFor > 3) wantAwake = false;
      }
      // turn his head towards the player (only so far)
      lookY = THREE.MathUtils.clamp(Math.atan2(-local.z, local.x - 1.2), -0.8, 0.8);
    }
    awake += ((wantAwake ? 1 : 0) - awake) * Math.min(1, dt * (wantAwake ? 2.5 : 0.8));
    const a = awake;
    const ease = a * a * (3 - 2 * a);

    // body: low on the ground asleep, up on his legs awake
    body.position.y = 0.32 + 0.3 * ease;
    const breath = a < 0.5 ? Math.sin(t * 0.9) * 0.05 : Math.sin(t * 1.4) * 0.025; // slow, deep breaths asleep
    body.scale.y = 1 + breath;
    for (const leg of legs) {
      leg.scale.y = 0.35 + 0.65 * ease;
      leg.position.y = 0.18 + 0.32 * ease;
    }
    // head: resting on the ground asleep; awake, it grazes now and then and watches the player
    const graze = Math.max(0, Math.sin(t * 0.35)) ** 3 * (p ? 0.3 : 1);
    head.rotation.z = -0.32 * (1 - ease) - graze * 0.4 * ease;
    head.rotation.y = lookY * ease + Math.sin(t * 0.5) * 0.08 * ease;
    // eyes shut asleep, open awake (with a blink now and then)
    const blink = Math.sin(t * 2.3) > 0.97 ? 0.15 : 1;
    for (const e of eyes) e.scale.y = 0.15 + 0.85 * ease * blink;
    // tail: curled round him asleep, swaying awake
    tail.rotation.y = 0.75 * (1 - ease) + Math.sin(t * 0.7) * 0.25 * ease;
    tail2.rotation.y = 0.6 * (1 - ease) + Math.sin(t * 0.7 - 0.8) * 0.3 * ease;
    // Zzz rise and fade while asleep
    for (const { z, ph } of zs) {
      const u = (t * 0.35 + ph) % 1;
      z.position.set(1.35 + u * 0.4, 0.75 + u * 1.1, Math.sin(u * 6 + ph * 5) * 0.15);
      z.material.opacity = Math.sin(u * Math.PI) * 0.85 * (1 - ease);
    }
    // the "!" pops up for a moment when he wakes
    if (bangT > 0) bangT -= dt;
    bang.material.opacity = Math.max(0, Math.min(1, bangT * 2)) * (bangT < 1.2 ? 1 : 0);
    bang.position.y = 1.55 + Math.max(0, bangT - 0.9) * 0.6;
  };
  return { obj, head, update };
}
