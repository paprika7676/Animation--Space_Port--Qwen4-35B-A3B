// ---------------------------------------------------------------------------
// Outlying sectors: north maglev + twin-tower arch bridge + station halls;
// east research spire, geodesic domes, terraced residences, data center,
// observatory; west drydock arch + cruiser, hangars, shipyard gantries;
// south launch complex + SkyNet EM array; SW energy towers + fusion plant;
// outer floating cargo terminals, container anchorages, mooring buoys.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG, PAL } from './config.js';
import { MAT } from './materials.js';
import { patchReveal } from './reveal.js';
import {
  Merger, xf, beveledBox, chamferedSlab, barGeo, trussGeometries,
  panelWallGeometries, railingGeometries, signage, louverVent, pipeGeometries,
  bracketGeometries, landingPad,
} from './hard.js';
import { buildFrigate } from './orbital.js';
import { makeHoloMaterial } from './terminal.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const stdMats = {
  ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep, ceramicWarm: MAT.ceramicWarm,
  hullWhite: MAT.hullWhite, truss: MAT.truss, trussDark: MAT.trussDark,
  steel: MAT.steel, steelDark: MAT.steelDark, deckDark: MAT.deckDark,
  neonCyan: MAT.neonCyan, neonCyanSoft: MAT.neonCyanSoft, neonWarm: MAT.neonWarm,
  neonAmber: MAT.neonAmber, neonVermilion: MAT.neonVermilion,
  amber: MAT.amber, vermilion: MAT.vermilion, warmYellow: MAT.warmYellow,
  windowCool: MAT.windowCool, windowWarm: MAT.windowWarm, glass: MAT.glass,
  louver: MAT.louver, hazard: MAT.hazard, padMark: MAT.padMark,
};

function vaultRoof(M, w, d, h, x, y, z, matKey = 'ceramic') {
  const arch = new THREE.Shape();
  arch.moveTo(-d / 2 - 2, 0);
  arch.quadraticCurveTo(0, h, d / 2 + 2, 0);
  arch.lineTo(d / 2 + 2, -2);
  arch.quadraticCurveTo(0, h - 2.4, -d / 2 - 2, -2);
  arch.closePath();
  const g = new THREE.ExtrudeGeometry(arch, { depth: w, bevelEnabled: false, curveSegments: 14 });
  g.rotateY(Math.PI / 2);
  g.translate(x - w / 2, y, z);
  M.add(g, null, matKey);
}

// ===========================================================================
// NORTH — elevated maglev, twin-tower arch bridge, station halls
// ===========================================================================
function buildNorth(scene, anim) {
  const grp = new THREE.Group();
  grp.name = 'sectorNorth';

  // --- elevated maglev guideway (gentle arc across the north) ---
  const maglevCurve = new THREE.CatmullRomCurve3([
    V(-860, CFG.maglevY, -780), V(-380, CFG.maglevY, -710),
    V(120, CFG.maglevY, -706), V(640, CFG.maglevY, -730), V(900, CFG.maglevY, -790),
  ]);
  {
    const M = new Merger();
    // box girder segments along the curve
    const N = 64;
    for (let i = 0; i < N; i++) {
      const u0 = i / N, u1 = (i + 1) / N;
      const p0 = maglevCurve.getPointAt(u0), p1 = maglevCurve.getPointAt(u1);
      const tan = maglevCurve.getTangentAt((u0 + u1) / 2);
      const mid = V(0, 0, 0).addVectors(p0, p1).multiplyScalar(0.5);
      const segLen = p0.distanceTo(p1) + 0.6;
      const yaw = Math.atan2(tan.x, tan.z);
      // twin girders
      const perp = V(-tan.z, 0, tan.x);
      for (const s of [-1, 1]) {
        const gp = mid.clone().addScaledVector(perp, s * 4.2);
        const g = new THREE.BoxGeometry(3.4, 5.2, segLen);
        g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
        g.translate(gp.x, gp.y - 2.6, gp.z);
        M.add(g, null, 'truss');
      }
      // deck slab + cross ties
      const deck = new THREE.BoxGeometry(12, 1.4, segLen);
      deck.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
      deck.translate(mid.x, mid.y, mid.z);
      M.add(deck, null, 'deckDark');
      M.add(barGeo(V(mid.x - perp.x * 5, mid.y - 1, mid.z - perp.z * 5),
                   V(mid.x + perp.x * 5, mid.y - 1, mid.z + perp.z * 5), 0.7), null, 'steel');
      // neon edge strips
      for (const s of [-1, 1]) {
        const np = mid.clone().addScaledVector(perp, s * 5.6);
        M.add(barGeo(V(np.x - tan.x * segLen / 2, np.y + 0.9, np.z - tan.z * segLen / 2),
                     V(np.x + tan.x * segLen / 2, np.y + 0.9, np.z + tan.z * segLen / 2), 0.3), null, 'neonCyanSoft');
      }
    }
    // pylons down to platforms
    for (const u of [0.08, 0.24, 0.42, 0.6, 0.78, 0.94]) {
      const p = maglevCurve.getPointAt(u);
      M.add(new THREE.CylinderGeometry(4, 6, p.y, 10).translate(p.x, p.y / 2, p.z), null, 'ceramicDeep');
      M.add(beveledBox(14, 3, 14, 0.6), xf([p.x, p.y - 6.4, p.z]), 'steelDark');
      M.add(new THREE.TorusGeometry(6.4, 0.5, 6, 16).rotateX(Math.PI / 2).translate(p.x, p.y - 9, p.z), null, 'neonCyanSoft');
    }
    M.build(stdMats, grp);
  }

  // --- maglev trains (animated) ---
  const trains = [];
  for (let dir = 0; dir < 2; dir++) {
    for (let k = 0; k < 2; k++) {
      const train = new THREE.Group();
      const cars = [];
      for (let c = 0; c < 4; c++) {
        const car = new THREE.Group();
        const M = new Merger();
        M.add(beveledBox(5.6, 4.6, 26, 1.0), null, 'hullWhite');
        M.add(new THREE.BoxGeometry(5.8, 1.6, 22).translate(0, 0.6, 0), null, 'windowCool');
        M.add(beveledBox(4.4, 1.2, 24, 0.4), xf([0, -2.6, 0]), 'steelDark');
        M.add(barGeo(V(-2.9, 1.8, -12), V(-2.9, 1.8, 12), 0.3), null, c === 0 ? 'neonVermilion' : 'neonAmber');
        M.add(barGeo(V(2.9, 1.8, -12), V(2.9, 1.8, 12), 0.3), null, c === 0 ? 'neonVermilion' : 'neonAmber');
        if (c === 0) { // nose
          const nose = new THREE.CylinderGeometry(1.4, 2.8, 7, 8);
          nose.rotateX(Math.PI / 2);
          M.add(nose, xf([0, 0, -16]), 'hullWhite');
          M.add(new THREE.BoxGeometry(3.4, 1.2, 2).translate(0, 0.8, -17.5), null, 'neonCyan');
        }
        M.build(stdMats, car);
        car.userData.offset = -c * 27.5 * (dir === 0 ? 1 : -1);
        cars.push(car);
        train.add(car);
      }
      train.userData = { cars, dir, speed: 0.052 + k * 0.004, phase: k * 0.5 + dir * 0.25 };
      trains.push(train);
      grp.add(train);
    }
  }
  anim.push((t) => {
    for (const tr of trains) {
      const { cars, dir, speed, phase } = tr.userData;
      for (const car of cars) {
        let u = (t * speed + phase - car.userData.offset * 0.0007) % 1;
        if (u < 0) u += 1;
        if (dir === 1) u = 1 - u;
        const p = maglevCurve.getPointAt(u);
        const tan = maglevCurve.getTangentAt(u);
        if (dir === 1) tan.negate();
        car.position.copy(p);
        car.position.y += 3.4;
        car.lookAt(p.clone().sub(tan)); // nose (-Z) leads along travel
      }
    }
  });

  // --- twin-tower arch bridge ---
  {
    const M = new Merger();
    const t1 = V(-230, 0, -760), t2 = V(70, 0, -760);
    for (const tp of [t1, t2]) {
      M.add(chamferedSlab(40, 40, 10, 8, 2), xf([tp.x, 10, tp.z]), 'ceramicDeep');
      // tapered tower
      M.add(new THREE.CylinderGeometry(9, 15, 150, 8).translate(tp.x, 85, tp.z), null, 'ceramic');
      for (let y = 30; y <= 140; y += 28) {
        const r = 15 - (15 - 9) * ((y - 10) / 150);
        M.add(new THREE.TorusGeometry(r + 0.8, 0.5, 6, 10).rotateX(Math.PI / 2).translate(tp.x, y, tp.z), null, 'neonCyanSoft');
      }
      M.add(beveledBox(14, 8, 14, 1), xf([tp.x, 163, tp.z]), 'ceramicDeep');
      M.add(new THREE.SphereGeometry(2.6, 8, 6).translate(tp.x, 170, tp.z), null, 'neonVermilion');
    }
    // arch tube
    const archCurve = new THREE.CatmullRomCurve3([
      V(t1.x, 160, t1.z), V((t1.x + t2.x) / 2 - 40, 218, t1.z), V((t1.x + t2.x) / 2 + 40, 218, t1.z), V(t2.x, 160, t2.z),
    ]);
    M.add(new THREE.TubeGeometry(archCurve, 40, 4.4, 8, false), null, 'steel');
    // arch cross bracing
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const p = archCurve.getPointAt(u);
      const p2 = archCurve.getPointAt(Math.min(u + 0.02, 1));
      M.add(barGeo(V(p.x, p.y, p.z - 5), V(p.x, p.y, p.z + 5), 0.8), null, 'steelDark');
      if (i < 10) M.add(barGeo(p, V(p2.x, p2.y - 8, p2.z), 0.6), null, 'steelDark');
    }
    // suspended deck
    const deckCurve = new THREE.CatmullRomCurve3([
      V(t1.x, 64, t1.z), V((t1.x + t2.x) / 2, 70, t1.z), V(t2.x, 64, t2.z),
    ]);
    const DN = 26;
    for (let i = 0; i < DN; i++) {
      const p0 = deckCurve.getPointAt(i / DN), p1 = deckCurve.getPointAt((i + 1) / DN);
      const mid = V(0, 0, 0).addVectors(p0, p1).multiplyScalar(0.5);
      const seg = new THREE.BoxGeometry(13, 1.6, p0.distanceTo(p1) + 0.4);
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      seg.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
      seg.translate(mid.x, mid.y, mid.z);
      M.add(seg, null, 'deckDark');
      // hangers from arch
      const ap = archCurve.getPointAt(0.12 + (i / DN) * 0.76);
      M.add(barGeo(V(mid.x, mid.y + 1, mid.z), V(ap.x, ap.y - 4, ap.z), 0.5), null, 'steel');
      // railing posts
      M.add(barGeo(V(mid.x - 6, mid.y + 0.8, mid.z), V(mid.x - 6, mid.y + 2.4, mid.z), 0.16), null, 'steel');
      M.add(barGeo(V(mid.x + 6, mid.y + 0.8, mid.z), V(mid.x + 6, mid.y + 2.4, mid.z), 0.16), null, 'steel');
    }
    M.addAll(railingGeometries(300, { height: 2.2, spacing: 6 }), xf([(t1.x + t2.x) / 2, 65.6, t1.z - 6.2]), 'steel');
    M.addAll(railingGeometries(300, { height: 2.2, spacing: 6 }), xf([(t1.x + t2.x) / 2, 65.6, t1.z + 6.2], [0, Math.PI, 0]), 'steel');
    M.build(stdMats, grp);
  }

  // --- low-profile station halls ---
  const hallSpots = [[-150, -560, 0], [110, -600, 0.12], [-20, -680, -0.08]];
  for (let i = 0; i < hallSpots.length; i++) {
    const [hx, hz, hy] = hallSpots[i];
    const hall = new THREE.Group();
    const M = new Merger();
    const w = 96 - i * 14, d = 54 - i * 6, h = 20 - i * 2;
    vaultRoof(M, w, d, h, 0, 14, 0);
    // walls
    M.addAll(panelWallGeometries(w, 14, { panel: 8, gap: 0.3, depth: 1, jitter: 0.2 }), xf([0, 7, -d / 2], [0, Math.PI, 0]), 'ceramic');
    M.addAll(panelWallGeometries(w, 14, { panel: 8, gap: 0.3, depth: 1, jitter: 0.2 }), xf([0, 7, d / 2]), 'ceramic');
    for (const s of [-1, 1]) {
      M.addAll(panelWallGeometries(d, 14, { panel: 8, gap: 0.3, depth: 1, jitter: 0.2 }), xf([s * w / 2, 7, 0], [0, s * Math.PI / 2, 0]), 'ceramicDeep');
    }
    // glass front band + warm interior
    const band = new THREE.Mesh(new THREE.PlaneGeometry(w - 8, 7), MAT.windowWarm);
    band.position.set(0, 8, d / 2 + 0.8);
    hall.add(band);
    M.add(barGeo(V(-w / 2 + 4, 12.4, d / 2 + 0.9), V(w / 2 - 4, 12.4, d / 2 + 0.9), 0.4), null, 'neonCyan');
    M.add(new THREE.BoxGeometry(w + 4, 1.2, d + 4).translate(0, 0.6, 0), null, 'deckDark');
    M.build(stdMats, hall);
    hall.position.set(hx, 0, hz);
    hall.rotation.y = hy;
    grp.add(hall);
    if (i === 0) {
      const sgn = signage('NORTH TRANSIT HALL', 40, 9, { sub: 'MAGLEV — LINE 3', accent: '#59e6ff' });
      sgn.position.set(0, 24, d / 2 + 2);
      hall.add(sgn);
    }
  }

  scene.add(grp);
  return grp;
}

// ===========================================================================
// EAST — research spire, domes, residences, data center, observatory
// ===========================================================================
function buildEast(scene, anim) {
  const grp = new THREE.Group();
  grp.name = 'sectorEast';

  // --- supertall research spire with second-level terrace ---
  {
    const sp = new THREE.Group();
    const M = new Merger();
    M.add(chamferedSlab(80, 80, 14, 16, 2.5), xf([0, 14, 0]), 'ceramicDeep');
    M.add(chamferedSlab(56, 56, 10, 12, 2), xf([0, 24, 0]), 'ceramic');
    // tapered octagonal shaft
    M.add(new THREE.CylinderGeometry(11, 20, 360, 8).translate(0, 200, 0), null, 'ceramic');
    // window strips (instanced quads up the shaft faces)
    const winGeo = new THREE.BoxGeometry(3.2, 1.8, 0.6);
    const rows = 26;
    const wins = new THREE.InstancedMesh(winGeo, MAT.windowWarm, rows * 4);
    const m4 = new THREE.Matrix4();
    let wi = 0;
    for (let r = 0; r < rows; r++) {
      const y = 40 + r * 13;
      const rad = 20 - (20 - 11) * ((y - 20) / 360) + 0.8;
      for (let f = 0; f < 4; f++) {
        const a = (f / 4) * Math.PI * 2 + Math.PI / 8;
        m4.makeRotationY(-a);
        m4.setPosition(Math.cos(a) * rad, y, Math.sin(a) * rad);
        wins.setMatrixAt(wi++, m4);
      }
    }
    wins.instanceMatrix.needsUpdate = true;
    sp.add(wins);
    // second-level terrace (y≈190)
    M.add(new THREE.CylinderGeometry(36, 28, 7, 12).translate(0, 190, 0), null, 'ceramicDeep');
    M.add(new THREE.TorusGeometry(34, 0.6, 6, 24).rotateX(Math.PI / 2).translate(0, 194.5, 0), null, 'neonWarm');
    M.addAll(railingGeometries(0.1, { height: 0.1 }), null, 'steel'); // no-op guard
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      M.add(barGeo(V(Math.cos(a) * 33, 193.5, Math.sin(a) * 33), V(Math.cos(a) * 33, 199, Math.sin(a) * 33), 0.3), null, 'steel');
    }
    M.add(new THREE.TorusGeometry(33, 0.35, 6, 32).rotateX(Math.PI / 2).translate(0, 199, 0), null, 'steel');
    // terrace canopy ring
    M.add(new THREE.CylinderGeometry(37, 37, 1.6, 12, 1, true).translate(0, 205, 0), null, 'ceramic');
    // upper shaft + crown
    M.add(new THREE.CylinderGeometry(8, 11, 150, 8).translate(0, 300, 0), null, 'ceramicDeep');
    M.add(new THREE.CylinderGeometry(4, 8, 40, 8).translate(0, 395, 0), null, 'ceramic');
    M.add(new THREE.CylinderGeometry(0.6, 1.6, 60, 6).translate(0, 440, 0), null, 'steel');
    M.add(new THREE.SphereGeometry(3, 10, 8).translate(0, 424, 0), null, 'neonCyan');
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), MAT.neonVermilion);
    beacon.position.set(0, 472, 0);
    sp.add(beacon);
    M.add(new THREE.CylinderGeometry(0.4, 0.4, 14, 6).translate(0, 464, 0), null, 'steel');
    // small dish on terrace
    const tdish = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), MAT.hullWhite);
    tdish.position.set(24, 197, 12);
    tdish.rotation.set(-0.9, 0.6, 0);
    sp.add(tdish);
    M.build(stdMats, sp);
    sp.position.set(CFG.spire.x, 0, CFG.spire.z);
    grp.add(sp);
    const sgn = signage('HELIX SPIRE', 34, 9, { sub: 'RESEARCH — LEVEL 2 TERRACE', accent: '#59e6ff' });
    sgn.position.set(0, 30, 29);
    sp.add(sgn);
    anim.push((t) => {
      const s = 0.7 + 0.6 * Math.max(0, Math.sin(t * 2.2));
      beacon.scale.setScalar(s);
      tdish.rotation.y = 0.6 + Math.sin(t * 0.2) * 0.5;
    });
  }

  // --- geodesic science domes ---
  const domeSpots = [[560, 40, 42], [665, -70, 30], [600, 160, 24]];
  for (const [dx, dz, r] of domeSpots) {
    const dome = new THREE.Group();
    // glass hemisphere (depth offset inside frame)
    const glassDome = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.97, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), MAT.glass);
    glassDome.renderOrder = 3;
    dome.add(glassDome);
    // warm interior glow disc
    const glow = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 24), MAT.windowWarm);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.4;
    dome.add(glow);
    // geodesic frame from icosahedron edges (upper half only; geometry is
    // non-indexed, so dedupe edges by quantized position)
    const ico = new THREE.IcosahedronGeometry(r, 1);
    const posAttr = ico.attributes.position;
    const edgeSet = new Set();
    const edgeGeos = [];
    const keyOf = (v) => `${Math.round(v.x * 100)}_${Math.round(v.y * 100)}_${Math.round(v.z * 100)}`;
    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i += 3) {
      pA.fromBufferAttribute(posAttr, i);
      pB.fromBufferAttribute(posAttr, i + 1);
      pC.fromBufferAttribute(posAttr, i + 2);
      for (const [u, v] of [[pA, pB], [pB, pC], [pC, pA]]) {
        if (u.y < -0.5 || v.y < -0.5) continue;
        const ka = keyOf(u), kb = keyOf(v);
        const key = ka < kb ? ka + '|' + kb : kb + '|' + ka;
        if (edgeSet.has(key)) continue;
        edgeSet.add(key);
        edgeGeos.push(barGeo(u.clone(), v.clone(), r * 0.045));
      }
    }
    const frame = new THREE.Mesh(mergeGeometries(edgeGeos.map(g => g.index ? g.toNonIndexed() : g), false), MAT.steel);
    dome.add(frame);
    // base ring + door
    const M = new Merger();
    M.add(new THREE.TorusGeometry(r, r * 0.06, 8, 28).rotateX(Math.PI / 2).translate(0, r * 0.06, 0), null, 'ceramicDeep');
    M.add(beveledBox(r * 0.5, r * 0.6, 1.4, 0.3), xf([0, r * 0.3, r * 0.98]), 'steelDark');
    M.add(barGeo(V(-r * 0.25, r * 0.62, r * 1.02), V(r * 0.25, r * 0.62, r * 1.02), 0.3), null, 'neonCyan');
    M.build(stdMats, dome);
    dome.position.set(dx, 0, dz);
    grp.add(dome);
  }

  // --- terraced residential towers with warm balconies + rooftop gardens ---
  const resSpots = [
    [830, -250, 150, 3], [870, -60, 112, 3], [810, 130, 172, 4], [730, -280, 92, 2],
  ];
  let seedR = 3;
  const rndR = () => (seedR = (seedR * 16807) % 2147483647) / 2147483647;
  const balconyGeos = [];
  const gardenGeos = [];
  for (const [rx, rz, rh, tiers] of resSpots) {
    const tw = new THREE.Group();
    const M = new Merger();
    let y = 0, w = 30;
    const tierH = rh / tiers;
    for (let ti = 0; ti < tiers; ti++) {
      M.add(chamferedSlab(w, w, tierH, 4, 1.2), xf([0, y + tierH, 0]), ti % 2 ? 'ceramic' : 'ceramicDeep');
      // balcony slabs on two faces per tier
      for (const s of [-1, 1]) {
        const bs = new THREE.BoxGeometry(w * 0.8, 0.5, 3);
        bs.translate(0, y + tierH * 0.55, s * (w / 2 + 1.4));
        balconyGeos.push({ geo: bs, m: xf([rx, 0, rz]) });
        // warm light strip under each balcony
        const strip = new THREE.BoxGeometry(w * 0.7, 0.3, 0.3);
        strip.translate(0, y + tierH * 0.55 - 0.5, s * (w / 2 + 2.6));
        balconyGeos.push({ geo: strip, m: xf([rx, 0, rz]), mat: 'neonWarm' });
      }
      y += tierH;
      w *= 0.82;
    }
    // rooftop garden on top tier
    const gw = w * 0.7;
    gardenGeos.push({ geo: new THREE.BoxGeometry(gw, 1, gw * 0.4).translate(0, y + 0.5, -w * 0.2), m: xf([rx, 0, rz]) });
    for (let g = 0; g < 4; g++) {
      const gx = (rndR() - 0.5) * gw * 0.8, gz = (rndR() - 0.5) * gw * 0.8;
      gardenGeos.push({ geo: new THREE.CylinderGeometry(0.5, 0.7, 3, 6).translate(gx, y + 2.5, gz), m: xf([rx, 0, rz]), mat: 'trussDark' });
      gardenGeos.push({ geo: new THREE.ConeGeometry(2 + rndR(), 4 + rndR() * 2, 7).translate(gx, y + 5.5, gz), m: xf([rx, 0, rz]), mat: 'garden' });
    }
    // window bands on faces
    for (let fy = 8; fy < rh - 6; fy += 9) {
      const rad = 30 * 0.5 + 2;
      const band = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.4), MAT.windowWarm);
      band.position.set(0, fy, rad);
      tw.add(band);
      const band2 = band.clone();
      band2.rotation.y = Math.PI;
      band2.position.z = -rad;
      tw.add(band2);
    }
    M.add(new THREE.SphereGeometry(1.4, 8, 6).translate(0, rh + 3, 0), null, 'neonVermilion');
    M.add(new THREE.CylinderGeometry(0.3, 0.3, 6, 6).translate(0, rh + 1.5, 0), null, 'steel');
    M.build(stdMats, tw);
    tw.position.set(rx, 0, rz);
    grp.add(tw);
  }
  // merge balcony + garden batches
  {
    const M = new Merger();
    const gardenMat = patchReveal(new THREE.MeshStandardMaterial({ color: 0x46583f, roughness: 0.9, metalness: 0 }));
    const allMats = { ...stdMats, garden: gardenMat };
    for (const b of balconyGeos) M.add(b.geo, b.m, b.mat || 'steelDark');
    for (const g of gardenGeos) M.add(g.geo, g.m, g.mat || 'ceramicDeep');
    M.build(allMats, grp);
  }

  // --- data center ---
  {
    const dc = new THREE.Group();
    const M = new Merger();
    M.add(chamferedSlab(130, 70, 26, 10, 2), xf([0, 26, 0]), 'trussDark');
    // louvered wall bands
    for (const s of [-1, 1]) {
      const lv = louverVent(110, 10, { slats: 5 });
      lv.position.set(0, 12, s * 36);
      lv.rotation.y = s < 0 ? Math.PI : 0;
      dc.add(lv);
    }
    // roof cooling fans (animated)
    const fans = [];
    for (const fx of [-40, 0, 40]) {
      const fanBase = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 4, 12), MAT.steelDark);
      fanBase.position.set(fx, 28, 0);
      dc.add(fanBase);
      const fan = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.3, 2.2), MAT.steel);
        blade.rotation.y = (b / 4) * Math.PI * 2;
        blade.rotation.x = 0.5;
        blade.position.set(Math.cos((b / 4) * Math.PI * 2) * 4, 0, Math.sin((b / 4) * Math.PI * 2) * 4);
        fan.add(blade);
      }
      fan.position.set(fx, 30.5, 0);
      fans.push(fan);
      dc.add(fan);
    }
    // status light strips (blink)
    const statusMats = [];
    for (let i = 0; i < 6; i++) {
      const sm = patchReveal(new THREE.MeshStandardMaterial({
        color: 0x140a04, emissive: i % 2 ? PAL.vermilion : PAL.amber, emissiveIntensity: 2,
      }));
      sm.userData.revealWireOnly = true;
      statusMats.push(sm);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, 0.5), sm);
      strip.position.set(-50 + i * 20, 20, 35.6);
      dc.add(strip);
    }
    M.build(stdMats, dc);
    dc.position.set(560, 0, -230);
    grp.add(dc);
    const sgn = signage('DATA CORE 7', 26, 7, { accent: '#e8a33d' });
    sgn.position.set(0, 30, 36);
    dc.add(sgn);
    anim.push((t) => {
      fans.forEach((f, i) => { f.rotation.y = t * (2.2 + i * 0.3); });
      statusMats.forEach((sm, i) => {
        sm.emissiveIntensity = 1.2 + 1.4 * (Math.sin(t * (1.3 + i * 0.4) + i * 2) > 0.2 ? 1 : 0.15);
      });
    });
  }

  // --- radio observatory array ---
  {
    const obs = new THREE.Group();
    const dishes = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const px = Math.cos(a) * 42, pz = Math.sin(a) * 42;
      const M = new Merger();
      M.add(new THREE.CylinderGeometry(5, 7, 12, 8).translate(px, 6, pz), null, 'ceramicDeep');
      M.add(new THREE.CylinderGeometry(1.6, 2, 10, 6).translate(px, 16, pz), null, 'steel');
      M.build(stdMats, obs);
      const dg = new THREE.Group();
      const dish = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), MAT.hullWhite);
      dish.rotation.x = -1.0;
      dish.position.y = 4;
      dg.add(dish);
      const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 7, 6), MAT.steel);
      feed.position.set(0, 8, 3);
      feed.rotation.x = 0.6;
      dg.add(feed);
      dg.position.set(px, 21, pz);
      dishes.push(dg);
      obs.add(dg);
    }
    // control hut
    const M = new Merger();
    M.add(beveledBox(16, 9, 12, 1), xf([0, 4.5, 0]), 'ceramic');
    const hutWin = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 12.6), MAT.windowCool);
    hutWin.position.y = 6;
    obs.add(hutWin);
    M.build(stdMats, obs);
    grp.add(obs);
    obs.position.set(860, 0, 150);
    anim.push((t) => {
      dishes.forEach((d, i) => {
        d.rotation.y = Math.sin(t * 0.1 + i) * 0.6 + i;
        d.rotation.x = Math.sin(t * 0.07 + i * 2) * 0.15;
      });
    });
  }

  scene.add(grp);
  return grp;
}

// ===========================================================================
// WEST — drydock arch + cruiser, hangars, shipyard gantries + hull sections
// ===========================================================================
function buildWest(scene, anim) {
  const grp = new THREE.Group();
  grp.name = 'sectorWest';

  // --- giant drydock arch ---
  {
    const M = new Merger();
    const R = 175, tube = 13;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(R, tube, 12, 48, Math.PI),
      MAT.ceramicDeep
    );
    arch.rotation.y = Math.PI / 2; // span along Z
    arch.position.set(CFG.drydockArch.x, 0, CFG.drydockArch.z);
    arch.castShadow = true;
    grp.add(arch);
    // radial cross-bracing + inner neon strip along the arch
    const innerNeon = new THREE.Mesh(
      new THREE.TorusGeometry(R - tube - 2, 0.8, 6, 48, Math.PI), MAT.neonCyanSoft);
    innerNeon.rotation.y = Math.PI / 2;
    innerNeon.position.copy(arch.position);
    grp.add(innerNeon);
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI;
      const cx = CFG.drydockArch.x, cz = CFG.drydockArch.z;
      const py = Math.sin(a) * R, pz = Math.cos(a) * R;
      // radial strut pair
      M.add(barGeo(V(cx, py - 6, cz + pz - 8), V(cx, py + 6, cz + pz + 8), 1.6), null, 'steel');
      M.add(barGeo(V(cx - 10, py * 0.92, cz + pz * 0.92), V(cx + 10, py * 0.92, cz + pz * 0.92), 1.2), null, 'steelDark');
    }
    // arch feet
    for (const s of [-1, 1]) {
      M.add(chamferedSlab(50, 40, 12, 8, 2), xf([CFG.drydockArch.x, 12, CFG.drydockArch.z + s * R]), 'ceramicDeep');
      M.add(new THREE.TorusGeometry(18, 1.2, 8, 20).rotateX(Math.PI / 2).translate(CFG.drydockArch.x, 13, CFG.drydockArch.z + s * R), null, 'neonAmber');
    }
    M.build(stdMats, grp);

    // --- cruiser under maintenance (inside the arch) ---
    const cruiser = buildFrigate(400);
    cruiser.scale.setScalar(1.25);
    cruiser.rotation.y = Math.PI / 2; // align with dock axis (Z)
    cruiser.position.set(CFG.drydockArch.x, 34, CFG.drydockArch.z);
    grp.add(cruiser);
    // cradle supports
    const MS = new Merger();
    for (let z = -160; z <= 160; z += 80) {
      MS.add(beveledBox(30, 26, 14, 1.5), xf([CFG.drydockArch.x, 13, CFG.drydockArch.z + z]), 'steelDark');
      MS.add(barGeo(V(CFG.drydockArch.x - 14, 26, CFG.drydockArch.z + z), V(CFG.drydockArch.x - 20, 34, CFG.drydockArch.z + z), 1.6), null, 'steel');
      MS.add(barGeo(V(CFG.drydockArch.x + 14, 26, CFG.drydockArch.z + z), V(CFG.drydockArch.x + 20, 34, CFG.drydockArch.z + z), 1.6), null, 'steel');
    }
    // scaffolding around the hull
    for (let z = -180; z <= 180; z += 30) {
      for (const s of [-1, 1]) {
        MS.add(barGeo(V(CFG.drydockArch.x + s * 42, 0, CFG.drydockArch.z + z), V(CFG.drydockArch.x + s * 42, 60, CFG.drydockArch.z + z), 0.8), null, 'steel');
      }
      MS.add(barGeo(V(CFG.drydockArch.x - 42, 58, CFG.drydockArch.z + z), V(CFG.drydockArch.x + 42, 58, CFG.drydockArch.z + z), 0.7), null, 'steel');
    }
    for (const s of [-1, 1]) {
      MS.add(barGeo(V(CFG.drydockArch.x + s * 42, 30, CFG.drydockArch.z - 180), V(CFG.drydockArch.x + s * 42, 30, CFG.drydockArch.z + 180), 0.7), null, 'steel');
      MS.add(barGeo(V(CFG.drydockArch.x + s * 42, 45, CFG.drydockArch.z - 180), V(CFG.drydockArch.x + s * 42, 45, CFG.drydockArch.z + 180), 0.7), null, 'steel');
    }
    // work platforms + lights
    for (const z of [-100, 0, 100]) {
      MS.add(new THREE.BoxGeometry(16, 1, 10).translate(CFG.drydockArch.x + 50, 40, CFG.drydockArch.z + z), null, 'hazard');
      MS.add(new THREE.BoxGeometry(2.4, 1.6, 1.6).translate(CFG.drydockArch.x + 50, 42, CFG.drydockArch.z + z), null, 'neonWarm');
    }
    MS.build(stdMats, grp);
    // holo diagnostic panels near the hull
    const holo = makeHoloMaterial(0x59e6ff, 1.1);
    for (const z of [-60, 60]) {
      const hp = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), holo);
      hp.position.set(CFG.drydockArch.x + 46, 48, CFG.drydockArch.z + z);
      hp.rotation.y = -Math.PI / 2;
      grp.add(hp);
    }
  }

  // --- maintenance hangars ---
  const hangarSpots = [[-800, -90, 0.1], [-780, 150, -0.12]];
  for (let i = 0; i < hangarSpots.length; i++) {
    const [hx, hz, hr] = hangarSpots[i];
    const hg = new THREE.Group();
    const M = new Merger();
    const w = 110 - i * 20, d = 70, h = 30;
    vaultRoof(M, w, d, h, 0, 0, 0, 'ceramic');
    M.addAll(panelWallGeometries(w, 16, { panel: 10, gap: 0.4, depth: 1.4, jitter: 0.25 }), xf([0, 8, -d / 2], [0, Math.PI, 0]), 'trussDark');
    for (const s of [-1, 1]) {
      M.addAll(panelWallGeometries(d, 16, { panel: 10, gap: 0.4, depth: 1.4, jitter: 0.25 }), xf([s * w / 2, 8, 0], [0, s * Math.PI / 2, 0]), 'trussDark');
    }
    // big door (recessed dark + neon trim)
    M.add(new THREE.BoxGeometry(w * 0.7, 18, 2).translate(0, 9, d / 2 - 1), null, 'trussDark');
    M.add(barGeo(V(-w * 0.35, 18.5, d / 2 + 0.4), V(w * 0.35, 18.5, d / 2 + 0.4), 0.5), null, 'neonAmber');
    M.add(new THREE.BoxGeometry(w + 6, 1.4, d + 6).translate(0, 0.7, 0), null, 'deckDark');
    M.build(stdMats, hg);
    hg.position.set(hx, 0, hz);
    hg.rotation.y = hr;
    grp.add(hg);
    const sgn = signage(`MAINT HANGAR ${i + 3}`, 30, 8, { accent: '#e8a33d' });
    sgn.position.set(0, 24, d / 2 + 2.4);
    hg.add(sgn);
  }

  // --- shipyard: gantry cranes + hull sections under construction ---
  const craneSpots = [[-540, -80], [-560, 170]];
  const trolleys = [];
  for (let i = 0; i < craneSpots.length; i++) {
    const [cx, cz] = craneSpots[i];
    const crane = new THREE.Group();
    const M = new Merger();
    const span = 80, hgt = 95;
    // portal legs on rails (rails along X)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        M.add(barGeo(V(sx * 8, 0, sz * span / 2), V(sx * 8, hgt, sz * span / 2), 3.4), null, 'steel');
        M.add(beveledBox(6, 3, 8, 0.6), xf([sx * 8, 1.5, sz * span / 2]), 'steelDark');
      }
      // cross bracing
      M.add(barGeo(V(sx * 8, 20, -span / 2), V(sx * 8, hgt - 10, span / 2), 1.4), null, 'steelDark');
      M.add(barGeo(V(sx * 8, hgt - 10, -span / 2), V(sx * 8, 20, span / 2), 1.4), null, 'steelDark');
    }
    // main beam along Z
    M.add(beveledBox(7, 7, span + 16, 1), xf([0, hgt + 3, 0]), 'amber');
    M.add(barGeo(V(-4, hgt + 8, -span / 2), V(-4, hgt + 8, span / 2), 0.8), null, 'steel');
    M.add(barGeo(V(4, hgt + 8, -span / 2), V(4, hgt + 8, span / 2), 0.8), null, 'steel');
    M.add(new THREE.BoxGeometry(9, 1, 9).translate(0, 1, -span / 2 - 6), null, 'hazard');
    M.add(new THREE.BoxGeometry(9, 1, 9).translate(0, 1, span / 2 + 6), null, 'hazard');
    M.build(stdMats, crane);
    // trolley + hook (animated along the beam)
    const trolley = new THREE.Group();
    const MT = new Merger();
    MT.add(beveledBox(9, 5, 10, 0.8), null, 'vermilion');
    MT.add(new THREE.CylinderGeometry(0.4, 0.4, 30, 6).translate(0, -17, 0), null, 'steel');
    MT.add(beveledBox(4, 4, 4, 0.5), xf([0, -33, 0]), 'steelDark');
    MT.add(new THREE.BoxGeometry(3, 0.6, 3).translate(0, 2.8, 0), null, 'neonCyan');
    MT.build(stdMats, trolley);
    trolley.position.set(0, hgt - 1, 0);
    trolleys.push({ g: trolley, phase: i * 0.5, span: span / 2 - 6 });
    crane.add(trolley);
    crane.position.set(cx, 0, cz);
    grp.add(crane);
  }
  // hull sections under construction (skeletal frames + partial plating)
  {
    const M = new Merger();
    for (const [hx, hz, hr] of [[-560, 40, 0], [-620, -160, 0.3]]) {
      const sec = new THREE.Group();
      const MS = new Merger();
      // keel
      MS.add(beveledBox(120, 5, 10, 1), xf([0, 3, 0]), 'steelDark');
      // rib arches
      for (let i = 0; i <= 6; i++) {
        const x = -55 + i * 18.5;
        const rib = new THREE.Mesh(new THREE.TorusGeometry(24, 1.4, 6, 20, Math.PI), MAT.steel);
        rib.rotation.y = Math.PI / 2; // arch spans Z, rises in Y
        rib.position.set(x, 4, 0);
        sec.add(rib);
        MS.add(barGeo(V(x, 4, -24), V(x, 4, 24), 1), null, 'steelDark');
      }
      // partial plating on the lower half
      MS.addAll(panelWallGeometries(60, 16, { panel: 10, gap: 0.3, depth: 0.8, jitter: 0.1 }), xf([-20, 10, 22], [0.4, 0, 0]), 'ceramicDeep');
      MS.addAll(panelWallGeometries(40, 12, { panel: 10, gap: 0.3, depth: 0.8, jitter: 0.1 }), xf([30, 8, -22], [-0.4, 0, 0]), 'ceramic');
      // scaffolding
      for (let x = -60; x <= 60; x += 20) {
        for (const s of [-1, 1]) {
          MS.add(barGeo(V(x, 0, s * 30), V(x, 34, s * 30), 0.7), null, 'steel');
        }
        MS.add(barGeo(V(x, 32, -30), V(x, 32, 30), 0.6), null, 'steel');
      }
      MS.build(stdMats, sec);
      sec.position.set(hx, 0, hz);
      sec.rotation.y = hr;
      grp.add(sec);
    }
    // stacked hull plates
    for (let i = 0; i < 5; i++) {
      M.add(beveledBox(30 - i * 3, 2, 16, 0.4), xf([-500 + (i % 2) * 20, 1.5 + i * 2.2, 240]), i % 2 ? 'ceramicDeep' : 'ceramic');
    }
    M.build(stdMats, grp);
  }
  anim.push((t) => {
    for (const tr of trolleys) {
      tr.g.position.z = Math.sin(t * 0.22 + tr.phase * Math.PI) * tr.span;
    }
  });

  scene.add(grp);
  return grp;
}

// ===========================================================================
// SOUTH — launch complex + SkyNet EM array
// ===========================================================================
function buildSouth(scene, anim, fxAnchors) {
  const grp = new THREE.Group();
  grp.name = 'sectorSouth';

  // --- launch mount + heavy-lift vehicle ---
  const rx = CFG.rocket.x, rz = CFG.rocket.z;
  {
    const M = new Merger();
    // mount platform + flame trench
    M.add(chamferedSlab(90, 90, 10, 16, 2.5), xf([rx, 10, rz]), 'ceramicDeep');
    M.add(new THREE.BoxGeometry(30, 6, 30).translate(rx, 13, rz), null, 'trussDark');
    M.add(new THREE.CylinderGeometry(16, 22, 8, 12, 1, true).translate(rx, 14, rz), null, 'steelDark');
    // hold-down clamps
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      M.add(beveledBox(4, 6, 4, 0.5), xf([rx + Math.cos(a) * 14, 12, rz + Math.sin(a) * 14]), 'vermilion');
    }
    M.add(new THREE.TorusGeometry(30, 0.6, 6, 24).rotateX(Math.PI / 2).translate(rx, 10.6, rz), null, 'neonAmber');
    M.build(stdMats, grp);

    // --- launch vehicle ---
    const rocket = new THREE.Group();
    const MR = new Merger();
    const R1 = 7.5;
    // stage 1
    MR.add(new THREE.CylinderGeometry(R1, R1, 92, 16).translate(0, 46 + 14, 0), null, 'hullWhite');
    // accent stripes + roll pattern
    MR.add(new THREE.CylinderGeometry(R1 + 0.15, R1 + 0.15, 6, 16).translate(0, 30, 0), null, 'vermilion');
    MR.add(new THREE.CylinderGeometry(R1 + 0.15, R1 + 0.15, 3, 16).translate(0, 88, 0), null, 'trussDark');
    MR.add(new THREE.CylinderGeometry(R1 + 0.15, R1 + 0.15, 2, 16).translate(0, 60, 0), null, 'amber');
    // interstage
    MR.add(new THREE.CylinderGeometry(R1 * 0.92, R1, 8, 16).translate(0, 110, 0), null, 'ceramicDeep');
    // stage 2 + fairing
    MR.add(new THREE.CylinderGeometry(R1 * 0.88, R1 * 0.88, 46, 16).translate(0, 137, 0), null, 'hullWhite');
    const fairing = new THREE.CylinderGeometry(2.2, R1 * 0.88, 30, 16);
    MR.add(fairing.translate(0, 175, 0), null, 'hullWhite');
    MR.add(new THREE.SphereGeometry(2.2, 12, 8).translate(0, 190, 0), null, 'hullWhite');
    // engine bells
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i === 0 ? 0 : 4.6;
      const bx = i === 0 ? 0 : Math.cos(a) * r, bz = i === 0 ? 0 : Math.sin(a) * r;
      MR.add(new THREE.CylinderGeometry(1.6, 2.4, 6, 10).translate(bx, 12, bz), null, 'steelDark');
      MR.add(new THREE.CylinderGeometry(1.2, 1.2, 0.6, 10).translate(bx, 9.2, bz), null, 'neonAmber');
    }
    // grid fins + vent stacks
    for (const s of [-1, 1]) {
      MR.add(new THREE.BoxGeometry(1, 8, 5).translate(s * (R1 + 0.6), 100, 0), null, 'steel');
    }
    MR.build(stdMats, rocket);
    rocket.position.set(rx, 2, rz);
    grp.add(rocket);
    const rsgn = signage('CSU-7 HEAVY', 16, 5, { accent: '#d4553a' });
    rsgn.position.set(0, 70, R1 + 0.4);
    rocket.add(rsgn);
    fxAnchors.rocketVent.push(V(rx, 8, rz), V(rx - 8, 14, rz + 8), V(rx + 8, 14, rz - 8));
  }

  // --- exposed-truss umbilical tower with swing arms ---
  {
    const tx = rx - 42, tz = rz;
    const tower = new THREE.Group();
    const M = new Merger();
    // vertical truss (build along X then rotate)
    const trussGeos = trussGeometries(210, 14, 14, 14, { chord: 0.9, post: 0.6, brace: 0.5 });
    for (const g of trussGeos) {
      g.rotateZ(Math.PI / 2); // now along Y
      g.translate(0, 105, 0);
      M.add(g, null, 'truss');
    }
    // service platforms
    for (const y of [40, 90, 140, 185]) {
      M.add(new THREE.BoxGeometry(20, 1, 20).translate(0, y, 0), null, 'hazard');
      M.add(barGeo(V(-10, y + 2.4, -10), V(10, y + 2.4, -10), 0.3), null, 'neonCyanSoft');
      M.add(barGeo(V(-10, y + 2.4, 10), V(10, y + 2.4, 10), 0.3), null, 'neonCyanSoft');
    }
    // vent stacks at top
    for (const s of [-1, 1]) {
      M.add(new THREE.CylinderGeometry(1.6, 2, 10, 8).translate(s * 5, 214, 0), null, 'steelDark');
    }
    M.add(new THREE.SphereGeometry(1.6, 8, 6).translate(0, 216, 0), null, 'neonVermilion');
    M.build(stdMats, tower);
    tower.position.set(tx, 0, tz);
    grp.add(tower);
    fxAnchors.towerVent.push(V(tx, 218, tz), V(tx - 5, 220, tz), V(tx + 5, 220, tz));

    // swing arms (animated slight sway)
    const arms = [];
    for (const [y, len] of [[62, 34], [112, 30], [152, 26]]) {
      const arm = new THREE.Group();
      const MA = new Merger();
      MA.add(beveledBox(len, 3.4, 4.4, 0.7), xf([len / 2, 0, 0]), 'steel');
      MA.add(barGeo(V(2, 2, 0), V(len - 2, 2, 0), 0.5), null, 'neonCyanSoft');
      MA.add(beveledBox(5, 5, 6, 0.6), xf([len - 2, -1, 0]), 'ceramicDeep'); // cradle head
      MA.add(new THREE.CylinderGeometry(2.4, 2.4, 5, 10).rotateZ(Math.PI / 2).translate(1, 0, 0), null, 'steelDark'); // pivot
      MA.build(stdMats, arm);
      arm.position.set(tx + 7, y, tz);
      arm.rotation.y = 0; // reaches toward +X (rocket)
      arms.push(arm);
      grp.add(arm);
    }
    anim.push((t) => {
      arms.forEach((a, i) => {
        a.rotation.y = Math.sin(t * 0.3 + i * 1.7) * 0.03;
        a.rotation.z = Math.sin(t * 0.22 + i) * 0.012;
      });
    });
  }

  // --- SkyNet electromagnetic launch array ---
  {
    const sx = CFG.skynet.x, sz = CFG.skynet.z;
    const base = new THREE.Group();
    const M = new Merger();
    M.add(chamferedSlab(560, 400, 12, 60, 3), xf([sx, 12, sz]), 'ceramicDeep');
    M.add(new THREE.CylinderGeometry(270, 280, 6, 48).translate(sx, 13, sz), null, 'deckDark');
    M.add(new THREE.TorusGeometry(272, 0.8, 6, 64).rotateX(Math.PI / 2).translate(sx, 16.5, sz), null, 'neonCyan');
    M.add(new THREE.TorusGeometry(180, 0.6, 6, 56).rotateX(Math.PI / 2).translate(sx, 16.5, sz), null, 'neonCyanSoft');
    // hazard ring around the array
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      M.add(new THREE.BoxGeometry(14, 0.4, 5).applyMatrix4(
        new THREE.Matrix4().makeRotationY(-a)).translate(sx + Math.cos(a) * 250, 16.4, sz + Math.sin(a) * 250), null, 'hazard');
    }
    M.build(stdMats, base);
    grp.add(base);

    // central spire
    const spire = new THREE.Group();
    const MS = new Merger();
    MS.add(new THREE.CylinderGeometry(5, 12, 130, 10).translate(0, 65, 0), null, 'ceramic');
    MS.add(new THREE.CylinderGeometry(9, 9, 8, 10).translate(0, 8, 0), null, 'steelDark');
    for (let y = 30; y <= 110; y += 26) {
      const r = 12 - (12 - 5) * (y / 130);
      MS.add(new THREE.TorusGeometry(r + 1.2, 0.5, 6, 14).rotateX(Math.PI / 2).translate(0, y, 0), null, 'neonCyanSoft');
    }
    MS.add(new THREE.SphereGeometry(5.5, 12, 10).translate(0, 134, 0), null, 'neonCyan');
    MS.build(stdMats, spire);
    spire.position.set(sx, 16, sz);
    grp.add(spire);
    fxAnchors.skynetBeam = V(sx, 152, sz);

    // counter-rotating concentric rings with cable mesh + glowing nodes
    const ringDefs = [
      { r: 120, y: 26, tube: 4.5, speed: 0.10, nodes: 12 },
      { r: 180, y: 40, tube: 5.5, speed: -0.14, nodes: 16 },
      { r: 240, y: 54, tube: 6.5, speed: 0.08, nodes: 20 },
    ];
    const ringGroups = [];
    for (const rd of ringDefs) {
      const rg = new THREE.Group();
      const MR = new Merger();
      MR.add(new THREE.TorusGeometry(rd.r, rd.tube, 10, 64).rotateX(Math.PI / 2), null, 'steel');
      // armor plates on the ring
      for (let i = 0; i < rd.nodes; i++) {
        const a = (i / rd.nodes) * Math.PI * 2;
        MR.add(new THREE.BoxGeometry(16, rd.tube * 2.4, 10).applyMatrix4(
          new THREE.Matrix4().makeRotationY(-a)).translate(Math.cos(a) * rd.r, 0, Math.sin(a) * rd.r), null, 'ceramicDeep');
      }
      // radial cables from spire base to ring + glowing nodes at intersections
      const nodeGeos = [];
      for (let i = 0; i < rd.nodes; i++) {
        const a = (i / rd.nodes) * Math.PI * 2 + 0.1;
        const px = Math.cos(a) * rd.r, pz = Math.sin(a) * rd.r;
        MR.add(barGeo(V(px * 0.12, -rd.y + 20, pz * 0.12), V(px, 0, pz), 0.9), null, 'steelDark');
        nodeGeos.push(new THREE.SphereGeometry(2.2, 8, 6).translate(px, 0, pz));
        MR.add(new THREE.SphereGeometry(1.1, 6, 5).translate(px * 0.55, -rd.y * 0.4 + 12, pz * 0.55), null, 'neonAmber');
      }
      MR.build(stdMats, rg);
      // glowing nodes (instanced, cyan)
      const nodeMesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(2.4, 10, 8), MAT.neonCyan.clone(), rd.nodes);
      // clone so we can pulse emissive independently
      nodeMesh.material.userData.revealWireOnly = true;
      patchReveal(nodeMesh.material);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < rd.nodes; i++) {
        const a = (i / rd.nodes) * Math.PI * 2 + 0.1;
        m4.makeTranslation(Math.cos(a) * rd.r, 0, Math.sin(a) * rd.r);
        nodeMesh.setMatrixAt(i, m4);
      }
      nodeMesh.instanceMatrix.needsUpdate = true;
      rg.add(nodeMesh);
      rg.position.set(sx, rd.y + 16, sz);
      rg.userData.speed = rd.speed;
      ringGroups.push(rg);
      grp.add(rg);
    }
    // crisscross cable mesh between adjacent rings (static chords)
    {
      const MC = new Merger();
      for (let k = 0; k < ringDefs.length - 1; k++) {
        const r0 = ringDefs[k], r1 = ringDefs[k + 1];
        for (let i = 0; i < 10; i++) {
          const a0 = (i / 10) * Math.PI * 2;
          const a1 = ((i + 1.5) / 10) * Math.PI * 2;
          MC.add(barGeo(
            V(sx + Math.cos(a0) * r0.r, r0.y + 16, sz + Math.sin(a0) * r0.r),
            V(sx + Math.cos(a1) * r1.r, r1.y + 16, sz + Math.sin(a1) * r1.r), 0.5), null, 'steelDark');
        }
      }
      MC.build(stdMats, grp);
    }
    anim.push((t) => {
      for (const rg of ringGroups) rg.rotation.y = t * rg.userData.speed;
    });

    // control bunker
    const bunker = new THREE.Group();
    const MB = new Merger();
    MB.add(chamferedSlab(46, 34, 16, 8, 2), xf([0, 16, 0]), 'ceramic');
    MB.add(new THREE.BoxGeometry(36, 4, 35).translate(0, 12, 0), null, 'windowCool');
    MB.add(new THREE.CylinderGeometry(0.5, 0.8, 18, 6).translate(12, 24, 8), null, 'steel');
    MB.add(new THREE.SphereGeometry(1.4, 8, 6).translate(12, 33, 8), null, 'neonVermilion');
    MB.build(stdMats, bunker);
    bunker.position.set(sx + 300, 0, sz + 60);
    grp.add(bunker);
    const bsgn = signage('SKYNET ARRAY — EM LAUNCH 7', 44, 10, { sub: 'HEAVY-LIFT ELECTROMAGNETIC CATAPULT', accent: '#59e6ff' });
    bsgn.position.set(0, 22, 18);
    bunker.add(bsgn);
  }

  scene.add(grp);
  return grp;
}

// ===========================================================================
// SOUTHWEST — energy research towers + fusion station
// ===========================================================================
function buildSouthWest(scene, anim, fxAnchors) {
  const grp = new THREE.Group();
  grp.name = 'sectorSW';

  // --- energy-research tower cluster with coil rings ---
  const towerSpots = [[-520, 380, 220], [-430, 480, 168], [-360, 380, 130]];
  const coilMats = [];
  for (let i = 0; i < towerSpots.length; i++) {
    const [tx, tz, th] = towerSpots[i];
    {
      const tw = new THREE.Group();
      const M = new Merger();
      M.add(chamferedSlab(40, 40, 10, 8, 2), xf([0, 10, 0]), 'ceramicDeep');
      M.add(new THREE.CylinderGeometry(6, 13, th, 10).translate(0, th / 2 + 8, 0), null, 'ceramic');
      M.add(new THREE.CylinderGeometry(3, 6, 30, 8).translate(0, th + 22, 0), null, 'ceramicDeep');
      M.add(new THREE.SphereGeometry(2.4, 8, 6).translate(0, th + 40, 0), null, 'neonCyan');
      // coil rings (pulse)
      const coilMat = patchReveal(new THREE.MeshStandardMaterial({
        color: 0x0a2a33, emissive: PAL.neonCyanDeep, emissiveIntensity: 1.6, roughness: 0.4, metalness: 0.2,
      }));
      coilMat.userData.revealWireOnly = true;
      coilMats.push(coilMat);
      for (let y = 36; y < th; y += 34) {
        const r = 13 - (13 - 6) * ((y - 8) / th) + 3;
        const coil = new THREE.Mesh(new THREE.TorusGeometry(r, 1.1, 8, 20), coilMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = y;
        tw.add(coil);
      }
      M.build(stdMats, tw);
      tw.position.set(tx, 0, tz);
      grp.add(tw);
    }
  }
  anim.push((t) => {
    coilMats.forEach((m, i) => {
      m.emissiveIntensity = 1.1 + 0.9 * (0.5 + 0.5 * Math.sin(t * 1.8 - i * 1.2));
    });
  });
  const esgn = signage('ENERGY RESEARCH — HALO', 40, 9, { accent: '#59e6ff' });
  esgn.position.set(-430, 26, 505);
  grp.add(esgn);

  // --- fusion power station with steaming cooling towers ---
  {
    const fp = new THREE.Group();
    const M = new Merger();
    // hyperboloid cooling towers
    const towerProfile = [];
    for (let i = 0; i <= 16; i++) {
      const y = (i / 16) * 110;
      // hyperbolic radius: waist at y=78
      const r = 34 - 16 * Math.sin((y / 110) * Math.PI * 0.62 + 0.28) + (y > 90 ? (y - 90) * 0.12 : 0);
      towerProfile.push(new THREE.Vector2(Math.max(r, 14), y));
    }
    const towerGeo = new THREE.LatheGeometry(towerProfile, 26);
    const concreteMat = patchReveal(new THREE.MeshStandardMaterial({
      color: 0x9aa4a8, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide,
    }));
    for (const [ox, oz, s] of [[0, 0, 1], [-58, 34, 0.8]]) {
      const ct = new THREE.Mesh(towerGeo, concreteMat);
      ct.scale.setScalar(s);
      ct.position.set(ox, 0, oz);
      ct.castShadow = true;
      fp.add(ct);
      // rim ring + inner glow
      const rim = new THREE.Mesh(new THREE.TorusGeometry(towerProfile[16].x * s + 0.6, 1 * s, 8, 26), MAT.ceramicDeep);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(ox, 110 * s, oz);
      fp.add(rim);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(towerProfile[16].x * s * 0.9, 20),
        patchReveal(new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: 0x3a2410, emissiveIntensity: 0.8, side: THREE.DoubleSide })));
      inner.rotation.x = -Math.PI / 2;
      inner.position.set(ox, 108 * s, oz);
      fp.add(inner);
      fxAnchors.coolingTowers.push(V(fp.position.x + ox, 0, 0)); // placeholder, fixed below
    }
    fxAnchors.coolingTowers.length = 0;
    // turbine hall
    M.add(chamferedSlab(120, 60, 24, 12, 2), xf([30, 24, -70]), 'trussDark');
    M.add(new THREE.BoxGeometry(100, 6, 61).translate(30, 18, -70), null, 'windowWarm');
    M.add(barGeo(V(-28, 25, -100), V(88, 25, -100), 0.5), null, 'neonCyan');
    // containment accent dome
    M.add(new THREE.SphereGeometry(18, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(-60, 0, -60), null, 'ceramic');
    M.add(new THREE.TorusGeometry(19, 1, 8, 20).rotateX(Math.PI / 2).translate(-60, 1, -60), null, 'neonAmber');
    M.build(stdMats, fp);
    fp.position.set(-580, 0, 560);
    grp.add(fp);
    // steam anchors in world space
    fxAnchors.coolingTowers.push(V(-580, 112, 560), V(-638, 90, 594));
    const fsgn = signage('FUSION STATION HELIOS', 40, 9, { sub: 'HELION-3 CONFINEMENT', accent: '#e8a33d' });
    fsgn.position.set(30, 30, -38);
    fp.add(fsgn);
  }

  scene.add(grp);
  return grp;
}

// ===========================================================================
// OUTER — floating cargo terminals, container anchorages, mooring buoys
// ===========================================================================
function buildOuter(scene, anim) {
  const grp = new THREE.Group();
  grp.name = 'sectorOuter';

  // floating cargo terminals tethered below the deck perimeter
  const terminals = [
    { p: V(-350, -70, 640), tetherTo: V(-260, -8, 490) },
    { p: V(540, -85, 400), tetherTo: V(430, -8, 300) },
    { p: V(-640, -75, -380), tetherTo: V(-520, -8, -300) },
  ];
  const contGeos = [];
  const contMats = [];
  let seed = 77;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const tm of terminals) {
    const ct = new THREE.Group();
    const M = new Merger();
    M.add(chamferedSlab(96, 64, 8, 14, 2), xf([0, 0, 0]), 'deckDark');
    M.add(new THREE.TorusGeometry(40, 0.6, 6, 24).rotateX(Math.PI / 2).translate(0, 4.4, 0), null, 'neonCyanSoft');
    // mooring masts
    for (const s of [-1, 1]) {
      M.add(barGeo(V(s * 40, 4, 0), V(s * 40, 22, 0), 1.2), null, 'steel');
      M.add(new THREE.SphereGeometry(1.2, 8, 6).translate(s * 40, 23, 0), null, 'neonVermilion');
    }
    // container stacks
    for (let i = 0; i < 10; i++) {
      const cx = (rnd() - 0.5) * 70, cz = (rnd() - 0.5) * 44;
      const stack = 1 + (rnd() * 2 | 0);
      for (let s = 0; s < stack; s++) {
        const g = new THREE.BoxGeometry(12, 5, 5);
        g.translate(cx, 6.5 + s * 5.2, cz);
        contGeos.push(g);
        contMats.push(['amber', 'vermilion', 'warmYellow', 'ceramicDeep'][(rnd() * 4) | 0]);
      }
    }
    // tether cable to deck
    M.add(barGeo(V(0, 4, 0), tm.tetherTo.clone().sub(tm.p), 0.8), null, 'steelDark');
    M.add(barGeo(V(30, 4, 20), tm.tetherTo.clone().sub(tm.p).add(V(10, 0, 10)), 0.5), null, 'steelDark');
    M.build(stdMats, ct);
    // containers batched
    const MC = new Merger();
    contGeos.forEach((g, i) => MC.add(g, null, contMats[i]));
    contGeos.length = 0; contMats.length = 0;
    MC.build(stdMats, ct);
    ct.position.copy(tm.p);
    grp.add(ct);
    anim.push((t) => {
      ct.position.y = tm.p.y + Math.sin(t * 0.4 + tm.p.x) * 1.6;
      ct.rotation.z = Math.sin(t * 0.3 + tm.p.z) * 0.01;
    });
  }

  // container anchorages (barge platforms with mooring posts)
  for (const [ax, az, ay] of [[-160, 800, -95], [720, -240, -90], [-820, 260, -100]]) {
    const barge = new THREE.Group();
    const M = new Merger();
    M.add(chamferedSlab(120, 70, 6, 16, 1.5), xf([0, 0, 0]), 'trussDark');
    for (let i = 0; i < 8; i++) {
      const px = -48 + (i % 4) * 32, pz = -18 + (i / 4 | 0) * 36;
      M.add(barGeo(V(px, 3, pz), V(px, 14, pz), 1), null, 'steel');
      M.add(new THREE.SphereGeometry(0.9, 6, 5).translate(px, 15, pz), null, 'neonWarm');
      if (i < 6) {
        M.add(beveledBox(14, 5, 6, 0.4), xf([px + 8, 5.5, pz]), i % 2 ? 'amber' : 'ceramicDeep');
      }
    }
    M.build(stdMats, barge);
    barge.position.set(ax, ay, az);
    grp.add(barge);
    anim.push((t) => {
      barge.position.y = ay + Math.sin(t * 0.35 + ax * 0.01) * 1.2;
    });
  }

  // mooring buoys ring around the perimeter
  const buoys = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const rad = 880 + (i % 3) * 90;
    const by = -30 - (i % 4) * 34;
    const buoy = new THREE.Group();
    const M = new Merger();
    M.add(new THREE.SphereGeometry(3.4, 10, 8), null, 'steelDark');
    M.add(new THREE.CylinderGeometry(0.4, 0.4, 6, 6).translate(0, 5, 0), null, 'steel');
    M.add(barGeo(V(-2.6, 0, 0), V(2.6, 0, 0), 0.5), null, 'steel');
    M.build(stdMats, buoy);
    const light = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), MAT.neonAmber.clone());
    light.material.userData.revealWireOnly = true;
    patchReveal(light.material);
    light.position.y = 8.4;
    buoy.add(light);
    buoy.position.set(Math.cos(a) * rad, by, Math.sin(a) * rad);
    buoy.userData = { phase: i * 0.9, baseY: by };
    buoys.push(buoy);
    grp.add(buoy);
  }
  anim.push((t) => {
    for (const b of buoys) {
      b.position.y = b.userData.baseY + Math.sin(t * 0.5 + b.userData.phase) * 2.4;
      b.rotation.y = t * 0.1 + b.userData.phase;
      const s = 0.6 + 0.8 * Math.max(0, Math.sin(t * 2 + b.userData.phase * 3));
      b.children[1].scale.setScalar(0.8 + s * 0.4);
    }
  });

  scene.add(grp);
  return grp;
}

// ===========================================================================
export function buildSectors(scene) {
  const anim = [];
  const fxAnchors = {
    rocketVent: [], towerVent: [], coolingTowers: [], skynetBeam: null,
  };
  buildNorth(scene, anim);
  buildEast(scene, anim);
  buildWest(scene, anim);
  buildSouth(scene, anim, fxAnchors);
  buildSouthWest(scene, anim, fxAnchors);
  buildOuter(scene, anim);
  return {
    update(t) { for (const fn of anim) fn(t); },
    fxAnchors,
  };
}