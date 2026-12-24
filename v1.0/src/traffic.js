// ---------------------------------------------------------------------------
// Living motion: pedestrians strolling plazas/skybridges/concourse, ground
// vehicles on service roads, and multi-lane spacecraft traffic with engine
// glow along smooth sky routes (including the beacon-gate lane).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG, PAL } from './config.js';
import { MAT } from './materials.js';
import { patchReveal } from './reveal.js';
import { Merger, xf, beveledBox, barGeo } from './hard.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------
// path walker helper: moves instances along curves with ping-pong or loop
// ---------------------------------------------------------------------------
class PathWalker {
  constructor(curve, { loop = true, speed = 0.02, offset = 0 } = {}) {
    this.curve = curve;
    this.loop = loop;
    this.speed = speed;
    this.offset = offset;
  }
  sample(t, outPos, outTan) {
    let u = (t * this.speed + this.offset);
    if (this.loop) {
      u = ((u % 1) + 1) % 1;
    } else {
      const period = 2;
      u = ((u % period) + period) % period;
      if (u > 1) u = 2 - u;
    }
    outPos.copy(this.curve.getPointAt(u));
    this.curve.getTangentAt(u, outTan);
    if (!this.loop) {
      const period = 2;
      let uu = (t * this.speed + this.offset) % period;
      if (uu < 0) uu += period;
      if (uu > 1) outTan.negate();
    }
    return u;
  }
}

// ---------------------------------------------------------------------------
export function buildTraffic(scene, orbital) {
  const grp = new THREE.Group();
  grp.name = 'traffic';
  const updaters = [];

  // --- pedestrian geometry (body + head, merged) ---
  const pedGeos = [];
  {
    const body = new THREE.CapsuleGeometry(0.42, 1.05, 4, 8);
    body.translate(0, 1.15, 0);
    pedGeos.push(body);
    const head = new THREE.SphereGeometry(0.3, 8, 6);
    head.translate(0, 2.1, 0);
    pedGeos.push(head);
    // legs hint
    const legs = new THREE.BoxGeometry(0.5, 0.7, 0.34);
    legs.translate(0, 0.35, 0);
    pedGeos.push(legs);
  }
  const pedGeo = mergeGeometries(pedGeos.map(g => g.index ? g.toNonIndexed() : g), false);
  const pedMat = patchReveal(new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.85, metalness: 0.02,
  }));
  const PED_COUNT = 84;
  const peds = new THREE.InstancedMesh(pedGeo, pedMat, PED_COUNT);
  peds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  peds.castShadow = true;
  grp.add(peds);

  // pedestrian paths
  const pedPaths = [];
  // plaza loop
  {
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 72 + Math.sin(i * 2.7) * 14;
      pts.push(V(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    pedPaths.push(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.6));
  }
  // taxiway sidewalks (both sides)
  pedPaths.push(new THREE.CatmullRomCurve3([
    V(96, 0, 26), V(150, 0, 25), V(196, 0, 26), V(150, 0, 27), V(96, 0, 26),
  ], false, 'catmullrom', 0.5));
  pedPaths.push(new THREE.CatmullRomCurve3([
    V(96, 0, 55), V(150, 0, 56), V(190, 0, 55), V(150, 0, 54), V(96, 0, 55),
  ], false, 'catmullrom', 0.5));
  // south skybridge stroll
  pedPaths.push(new THREE.CatmullRomCurve3([
    V(-40, 1.6, 480), V(-40, 1.6, 520), V(-36, 1.6, 555), V(-44, 1.6, 520), V(-40, 1.6, 480),
  ], false, 'catmullrom', 0.5));
  // terminal concourse interior (world space)
  pedPaths.push(new THREE.CatmullRomCurve3([
    V(312, 0, 30), V(350, 0, 18), V(390, 0, 30), V(420, 0, 52),
    V(390, 0, 70), V(350, 0, 62), V(312, 0, 50), V(312, 0, 30),
  ], true, 'catmullrom', 0.6));
  // north station hall promenade
  pedPaths.push(new THREE.CatmullRomCurve3([
    V(-200, 0, -540), V(-100, 0, -560), V(20, 0, -545), V(120, 0, -570),
    V(20, 0, -590), V(-100, 0, -575), V(-200, 0, -540),
  ], true, 'catmullrom', 0.6));

  const walkers = [];
  const coatColors = [0x37505c, 0x5c4632, 0x4a5a63, 0x6b5a44, 0x2e4450, 0x7a6a52, 0x8a4a3a, 0x3a5a52];
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const lookM = new THREE.Matrix4();
  for (let i = 0; i < PED_COUNT; i++) {
    const path = pedPaths[i % pedPaths.length];
    const w = new PathWalker(path, {
      loop: path.closed,
      speed: 0.008 + Math.random() * 0.010,
      offset: Math.random(),
    });
    walkers.push({ walker: w, bobPhase: Math.random() * Math.PI * 2, scale: 0.92 + Math.random() * 0.16 });
    peds.setColorAt(i, new THREE.Color(coatColors[i % coatColors.length]));
  }
  if (peds.instanceColor) peds.instanceColor.needsUpdate = true;

  updaters.push((t) => {
    for (let i = 0; i < PED_COUNT; i++) {
      const wd = walkers[i];
      wd.walker.sample(t, pos, tan);
      const bob = Math.abs(Math.sin(t * 4.2 + wd.bobPhase)) * 0.12;
      pos.y += bob;
      lookM.lookAt(pos, V(pos.x + tan.x, pos.y, pos.z + tan.z), V(0, 1, 0));
      quat.setFromRotationMatrix(lookM);
      scl.setScalar(wd.scale);
      m4.compose(pos, quat, scl);
      peds.setMatrixAt(i, m4);
    }
    peds.instanceMatrix.needsUpdate = true;
  });

  // --- ground vehicles on service roads ---
  const vehGeos = [];
  {
    const body = beveledBox(4.6, 1.5, 2.3, 0.3);
    body.translate(0, 1.0, 0);
    vehGeos.push({ g: body, m: 'body' });
    const cab = beveledBox(2.0, 1.1, 2.0, 0.25);
    cab.translate(-0.8, 2.1, 0);
    vehGeos.push({ g: cab, m: 'glass' });
    const stripe = new THREE.BoxGeometry(4.7, 0.3, 2.35);
    stripe.translate(0, 1.55, 0);
    vehGeos.push({ g: stripe, m: 'accent' });
    // wheels hint
    for (const [wx, wz] of [[-1.5, -1.1], [-1.5, 1.1], [1.5, -1.1], [1.5, 1.1]]) {
      const wh = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 8);
      wh.rotateX(Math.PI / 2);
      wh.translate(wx, 0.42, wz);
      vehGeos.push({ g: wh, m: 'dark' });
    }
  }
  const vehMatLib = {
    body: MAT.vehicleBody, glass: MAT.glass, accent: MAT.vehicleAccent, dark: MAT.trussDark,
  };
  const vehM = new Merger();
  for (const { g, m } of vehGeos) vehM.add(g, null, m);
  const vehProto = new THREE.Group();
  vehM.build(vehMatLib, vehProto);
  // clone proto into individual meshes for instancing simplicity: use one InstancedMesh per material part
  const VEH_COUNT = 12;
  const vehInst = {};
  for (const key of Object.keys(vehMatLib)) {
    const src = vehProto.children.find(c => c.material === vehMatLib[key]);
    if (!src) continue;
    const im = new THREE.InstancedMesh(src.geometry, vehMatLib[key], VEH_COUNT);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.castShadow = true;
    vehInst[key] = im;
    grp.add(im);
  }
  // vehicle routes: plaza ring road, taxiway service road, perimeter
  const vehRoutes = [
    new THREE.CatmullRomCurve3([
      V(140, 0, 0), V(100, 0, 100), V(0, 0, 140), V(-100, 0, 100),
      V(-140, 0, 0), V(-100, 0, -100), V(0, 0, -140), V(100, 0, -100), V(140, 0, 0),
    ], true, 'catmullrom', 0.5),
    new THREE.CatmullRomCurve3([
      V(100, 0, 30), V(160, 0, 28), V(230, 0, 32), V(280, 0, 60),
      V(230, 0, 90), V(160, 0, 60), V(100, 0, 50), V(100, 0, 30),
    ], true, 'catmullrom', 0.5),
    new THREE.CatmullRomCurve3([
      V(-40, 0, 100), V(-42, 0, 260), V(-38, 0, 420), V(-60, 0, 470),
      V(-90, 0, 420), V(-80, 0, 260), V(-70, 0, 100), V(-40, 0, 100),
    ], true, 'catmullrom', 0.5),
  ];
  const vehWalkers = [];
  for (let i = 0; i < VEH_COUNT; i++) {
    vehWalkers.push(new PathWalker(vehRoutes[i % vehRoutes.length], {
      loop: true, speed: 0.014 + Math.random() * 0.012, offset: Math.random(),
    }));
  }
  updaters.push((t) => {
    for (let i = 0; i < VEH_COUNT; i++) {
      const w = vehWalkers[i];
      w.sample(t, pos, tan);
      lookM.lookAt(pos, V(pos.x + tan.x, pos.y, pos.z + tan.z), V(0, 1, 0));
      quat.setFromRotationMatrix(lookM);
      scl.setScalar(1);
      m4.compose(pos, quat, scl);
      for (const key of Object.keys(vehInst)) vehInst[key].setMatrixAt(i, m4);
    }
    for (const key of Object.keys(vehInst)) vehInst[key].instanceMatrix.needsUpdate = true;
  });

  // --- spacecraft traffic ---
  function makeShipProto(kind) {
    const g = new THREE.Group();
    const M = new Merger();
    if (kind === 'freighter') {
      M.add(beveledBox(64, 12, 16, 2.4), null, 'hull');
      M.add(beveledBox(20, 9, 12, 2), xf([-26, 6, 0]), 'ceramicDeep'); // spine block
      M.add(new THREE.CylinderGeometry(5, 6.4, 10, 10).rotateZ(Math.PI / 2).translate(34, 0, 0), null, 'steelDark');
      for (const s of [-1, 1]) {
        M.add(beveledBox(30, 5, 6, 1.2), xf([4, -2, s * 10]), 'ceramic');
        M.add(new THREE.BoxGeometry(24, 3, 3).translate(4, 4, s * 10), null, 'windowCool');
      }
      // container payload
      for (let i = 0; i < 4; i++) {
        M.add(beveledBox(10, 6, 7, 0.8), xf([-14 + i * 11, -8, 0]), i % 2 ? 'amber' : 'vermilion');
      }
      // engines
      for (const s of [-1, 1]) {
        const eng = new THREE.CylinderGeometry(3.4, 4, 6, 10);
        eng.rotateZ(Math.PI / 2);
        M.add(eng, xf([36, -1, s * 5]), 'steel');
        const glow = new THREE.CylinderGeometry(2.6, 2.6, 1, 10);
        glow.rotateZ(Math.PI / 2);
        M.add(glow, xf([39.4, -1, s * 5]), 'neonCyan');
      }
      M.add(new THREE.BoxGeometry(40, 2.4, 16.6).translate(-4, 2, 0), null, 'windowCool');
    } else if (kind === 'courier') {
      M.add(beveledBox(26, 6, 7, 1.4), null, 'hull');
      const nose = new THREE.CylinderGeometry(1.2, 3.4, 8, 8);
      nose.rotateZ(Math.PI / 2);
      M.add(nose, xf([-15, 0, 0]), 'hull');
      M.add(beveledBox(8, 3.4, 5, 0.8), xf([-6, 3, 0]), 'glass');
      for (const s of [-1, 1]) {
        M.add(beveledBox(9, 1.4, 4, 0.5), xf([3, 0, s * 5], [0, 0, s * 0.2]), 'ceramicDeep');
      }
      const eng = new THREE.CylinderGeometry(2.2, 2.8, 4, 8);
      eng.rotateZ(Math.PI / 2);
      M.add(eng, xf([14, 0, 0]), 'steelDark');
      const glow = new THREE.CylinderGeometry(1.7, 1.7, 0.8, 8);
      glow.rotateZ(Math.PI / 2);
      M.add(glow, xf([16.2, 0, 0]), 'neonCyan');
      M.add(barGeo(V(-10, 3.4, 0), V(8, 3.4, 0), 0.4), null, 'neonAmber');
    } else { // heavy tug
      M.add(beveledBox(40, 16, 18, 3), null, 'ceramicDeep');
      M.add(beveledBox(16, 12, 14, 2.4), xf([-14, 8, 0]), 'ceramic');
      M.add(new THREE.BoxGeometry(12, 4, 14.6).translate(-14, 10, 0), null, 'windowWarm');
      for (const z of [-5, 5]) {
        const eng = new THREE.CylinderGeometry(4, 5, 8, 10);
        eng.rotateZ(Math.PI / 2);
        M.add(eng, xf([22, -2, z]), null, 'steelDark');
        const glow = new THREE.CylinderGeometry(3, 3, 1.2, 10);
        glow.rotateZ(Math.PI / 2);
        M.add(glow, xf([26, -2, z]), 'neonAmber');
      }
      M.add(new THREE.TorusGeometry(10, 1.4, 8, 18).rotateY(Math.PI / 2).translate(-22, 0, 0), null, 'steel');
      M.add(new THREE.BoxGeometry(26, 3, 18.6).translate(2, 3, 0), null, 'windowCool');
    }
    M.build({
      hull: MAT.hullWhite, ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep,
      steel: MAT.steel, steelDark: MAT.steelDark, glass: MAT.glass,
      amber: MAT.amber, vermilion: MAT.vermilion,
      neonCyan: MAT.neonCyan, neonAmber: MAT.neonAmber,
      windowCool: MAT.windowCool, windowWarm: MAT.windowWarm,
    }, g);
    return g;
  }

  const shipProtos = {
    freighter: makeShipProto('freighter'),
    courier: makeShipProto('courier'),
    tug: makeShipProto('tug'),
  };

  // sky lanes
  const lanes = [];
  if (orbital && orbital.laneCurve) lanes.push({ curve: orbital.laneCurve, kinds: ['courier', 'freighter', 'courier'] });
  lanes.push({
    curve: new THREE.CatmullRomCurve3([
      V(60, 90, -480), V(-160, 380, -1300), V(-460, 820, -2300), V(-800, 1300, -3400),
    ]),
    kinds: ['courier', 'tug'],
  });
  lanes.push({
    curve: new THREE.CatmullRomCurve3([
      V(-2600, 760, 420), V(-1400, 380, 260), V(-620, 160, 120), V(-240, 70, 40),
    ]),
    kinds: ['freighter', 'courier'],
  });

  const ships = [];
  let shipIdx = 0;
  for (const lane of lanes) {
    for (let i = 0; i < lane.kinds.length; i++) {
      const proto = shipProtos[lane.kinds[i]];
      const ship = proto.clone(true);
      const scale = 0.8 + ((shipIdx * 37) % 10) / 14;
      ship.scale.setScalar(scale);
      ships.push({
        obj: ship, lane,
        speed: 0.010 + ((shipIdx * 53) % 7) / 400,
        offset: (shipIdx * 0.37) % 1,
        dir: shipIdx % 2 === 0 ? 1 : -1,
        bank: ((shipIdx * 29) % 5 - 2) * 0.06,
      });
      grp.add(ship);
      shipIdx++;
    }
  }
  const sp = new THREE.Vector3();
  const st = new THREE.Vector3();
  updaters.push((t) => {
    for (const s of ships) {
      let u = (t * s.speed * s.dir + s.offset);
      u = ((u % 1) + 1) % 1;
      s.lane.curve.getPointAt(u, sp);
      s.lane.curve.getTangentAt(u, st);
      if (s.dir < 0) st.negate();
      s.obj.position.copy(sp);
      const ahead = sp.clone().add(st);
      s.obj.lookAt(ahead);
      s.obj.rotateY(Math.PI / 2); // ships modeled along +X
      s.obj.rotateZ(s.bank + Math.sin(t * 0.5 + s.offset * 9) * 0.02);
    }
  });

  scene.add(grp);
  return {
    group: grp,
    update(t) { for (const fn of updaters) fn(t); },
  };
}