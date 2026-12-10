// A low-poly muscle coupe for the lounge's showroom: matte black with Camaro-style yellow stripes.
// Purely decorative. Built along +x (the nose), on the ground at y = 0, about 4.3 long.
import * as THREE from 'three';

const W = 1.88; // body width
const HALF = W / 2;

// a side profile (x, y) extruded across the car's width, centred on z = 0
function slab(pts, width, mat, bevel = 0.04) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1
  });
  g.translate(0, 0, -width / 2);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// a thin strip lying on a run of top points, `w` wide, centred on z
function stripe(pts, z, w, mat) {
  const up = pts.map(([x, y]) => [x, y + 0.046]);
  const down = [...pts].reverse().map(([x, y]) => [x, y + 0.012]);
  const m = slab([...up, ...down], w, mat, 0.005);
  m.position.z = z;
  m.castShadow = false;
  return m;
}

export function buildCar() {
  const car = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.45, metalness: 0.35, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.75, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.12, metalness: 0.65, flatShading: true });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c21a, roughness: 0.4, flatShading: true });
  const silver = new THREE.MeshStandardMaterial({ color: 0x8a8d94, roughness: 0.35, metalness: 0.7, flatShading: true });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.9, flatShading: true });
  const rim = new THREE.MeshStandardMaterial({ color: 0x25252b, roughness: 0.35, metalness: 0.75, flatShading: true });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xe6fbff, toneMapped: false });
  const tail = new THREE.MeshBasicMaterial({ color: 0xff2424, toneMapped: false });

  const add = (geo, mat, x, y, z, rot) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(...rot);
    m.castShadow = true;
    m.receiveShadow = true;
    car.add(m);
    return m;
  };

  // 1. CORE BODY (slightly narrower waist so the fenders flare out)
  const hood = [[2.06, 0.78], [1.35, 0.89], [0.72, 0.94]];
  const deck = [[-1.62, 0.99], [-2.08, 0.96]];
  car.add(slab([
    [-2.14, 0.30], [2.12, 0.30], [2.25, 0.44], [2.22, 0.64],
    ...hood, [-0.15, 0.95], ...deck, [-2.18, 0.64]
  ], W - 0.16, paint, 0.04));

  // 2. MUSCULAR FENDER HAUNCHES & DOOR CREASE
  // Front & rear flared fenders
  for (const s of [-1, 1]) {
    const zFender = s * (HALF - 0.12);
    // Front haunch
    add(new THREE.BoxGeometry(1.18, 0.42, 0.22), paint, 1.38, 0.62, zFender, [0, 0, -0.05]);
    // Rear haunch (taller, kicked up)
    add(new THREE.BoxGeometry(1.15, 0.46, 0.24), paint, -1.35, 0.68, zFender, [0, 0, 0.08]);
    // Side intake vent ahead of rear wheel
    add(new THREE.BoxGeometry(0.18, 0.24, 0.06), trim, -0.86, 0.52, s * (HALF - 0.06), [0, s * 0.15, 0]);
    // Silver door handle
    add(new THREE.BoxGeometry(0.18, 0.035, 0.04), silver, -0.35, 0.84, s * (HALF - 0.06));
  }

  // Hood power bulge
  add(new THREE.BoxGeometry(1.1, 0.05, 0.72), paint, 1.38, 0.89, 0, [0, 0, -0.11]);

  // 3. GREENHOUSE (raked windshield, low roof, fastback, pillars, shark-fin)
  const roof = [[-0.08, 1.33], [-0.95, 1.33]];
  car.add(slab([[0.72, 0.94], ...roof, [-1.62, 0.99]], W - 0.44, glass, 0.02));

  // Roof panel
  add(new THREE.BoxGeometry(0.92, 0.05, W - 0.42), paint, -0.52, 1.36, 0);
  // Shark-fin antenna
  add(new THREE.ConeGeometry(0.04, 0.1, 4), trim, -0.88, 1.42, 0, [0, Math.PI / 4, -0.3]);

  // A, B, and thick C pillars
  for (const s of [-1, 1]) {
    const pz = s * (HALF - 0.23);
    add(new THREE.BoxGeometry(0.08, 0.46, 0.06), paint, 0.34, 1.14, pz, [0, 0, -0.95]);  // A-pillar
    add(new THREE.BoxGeometry(0.08, 0.36, 0.05), trim, -0.35, 1.15, pz, [0, 0, -0.1]);   // B-pillar
    add(new THREE.BoxGeometry(0.24, 0.38, 0.08), paint, -1.25, 1.15, pz, [0, 0, -0.78]); // C-pillar
  }

  // 4. CAMARO-STYLE STRIPES (wide centre stripe + twin outer pinstripes)
  const roofPts = roof.map(([x, y]) => [x, y + 0.02]);
  const stripeSets = [
    { z: 0, w: 0.42 },      // wide centre
    { z: 0.26, w: 0.045 },  // right pinstripe
    { z: -0.26, w: 0.045 }  // left pinstripe
  ];
  for (const { z, w } of stripeSets) {
    car.add(stripe(hood, z, w, yellow));
    car.add(stripe(roofPts, z, w, yellow));
    car.add(stripe(deck, z, w, yellow));
  }

  // 5. AGGRESSIVE NOSE (upper/lower grilles, bowtie emblem, L-shaped DRLs, splitter)
  // Upper slim grille & yellow bowtie emblem
  add(new THREE.BoxGeometry(0.06, 0.07, 1.15), trim, 2.24, 0.68, 0);
  add(new THREE.BoxGeometry(0.03, 0.045, 0.12), yellow, 2.27, 0.68, 0);

  // Lower wide slatted grille
  add(new THREE.BoxGeometry(0.08, 0.22, 1.34), trim, 2.21, 0.44, 0);
  for (const gy of [0.39, 0.44, 0.49]) {
    add(new THREE.BoxGeometry(0.1, 0.02, 1.28), paint, 2.22, gy, 0);
  }

  // Signature angular L-shaped glowing headlights
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.08, 0.035, 0.34), lamp, 2.22, 0.70, s * 0.64, [0, s * 0.28, -0.08]);
    add(new THREE.BoxGeometry(0.16, 0.035, 0.06), lamp, 2.12, 0.72, s * 0.80, [0, s * 0.15, 0.18]);
  }

  // Sharp front splitter
  add(new THREE.BoxGeometry(0.32, 0.045, W - 0.04), trim, 2.15, 0.28, 0);

  // 6. TAIL & PEDESTAL SPOILER
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.06, 0.09, 0.48), tail, -2.20, 0.78, s * 0.56);
  }
  // Wing-style spoiler on struts
  add(new THREE.BoxGeometry(0.28, 0.04, W - 0.16), paint, -2.02, 1.12, 0, [0, 0, 0.08]);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.10, 0.14, 0.06), trim, -1.98, 1.04, s * 0.52);
  }

  // 7. SIDE SKIRTS & ANGULAR MIRRORS
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(2.15, 0.10, 0.08), trim, 0, 0.32, s * (HALF - 0.02));
    add(new THREE.BoxGeometry(0.20, 0.08, 0.18), paint, 0.46, 0.99, s * (HALF - 0.02), [0, s * -0.25, 0]);
  }

  // 8. WHEELS (fat tyres, yellow sidewall accents, 7-spoke Y-rims, yellow calipers)
  const tyreG = new THREE.CylinderGeometry(0.41, 0.41, 0.30, 20).rotateX(Math.PI / 2);
  const rimG = new THREE.CylinderGeometry(0.28, 0.28, 0.04, 20).rotateX(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10).rotateX(Math.PI / 2);
  const spokeG = new THREE.BoxGeometry(0.026, 0.52, 0.025);
  const letterG = new THREE.BoxGeometry(0.09, 0.025, 0.01);

  for (const wx of [1.36, -1.34]) {
    for (const s of [-1, 1]) {
      const wz = s * (HALF - 0.11);
      add(tyreG, tyre, wx, 0.41, wz);
      const face = wz + s * 0.15;
      add(rimG, rim, wx, 0.41, face);
      add(hubG, trim, wx, 0.41, face + s * 0.02);

      // Multi-spoke Y-style pattern (7 pairs)
      for (let k = 0; k < 7; k++) {
        const angle = (k / 7) * Math.PI;
        add(spokeG, trim, wx, 0.41, face + s * 0.025, [0, 0, angle]);
        add(spokeG, trim, wx, 0.41, face + s * 0.025, [0, 0, angle + 0.14]);
      }

      // Yellow brake caliper
      add(new THREE.BoxGeometry(0.15, 0.11, 0.05), yellow, wx + 0.11, 0.50, face - s * 0.04);

      // Yellow sidewall lettering accents
      for (let a = 0; a < 3; a++) {
        const theta = (a / 3) * Math.PI * 2 + 0.4;
        add(
          letterG,
          yellow,
          wx + Math.cos(theta) * 0.34,
          0.41 + Math.sin(theta) * 0.34,
          face + s * 0.005,
          [0, 0, theta + Math.PI / 2]
        );
      }
    }
  }

  return car;
}