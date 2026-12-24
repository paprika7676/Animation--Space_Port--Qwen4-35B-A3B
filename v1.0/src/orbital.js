// ---------------------------------------------------------------------------
// Orbital megastructures: heavy truss station with giant solar wings,
// rotating ring habitat, segmented parabolic radio telescope, orbital
// elevator (tether + counterweight + climber cars), open-frame drydock
// mothership cradling a frigate, tilted ring stargate with warm node pods
// and cyan energy guide ring, solar-sail probe, satellite formation and
// navigation beacon gates.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG, PAL } from './config.js';
import { MAT } from './materials.js';
import { patchReveal } from './reveal.js';
import { revealUniformBlock } from './reveal.js';
import {
  Merger, xf, beveledBox, barGeo, trussGeometries, panelWallGeometries,
  signage, pipeGeometries,
} from './hard.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// --- solar panel material with fine grid -------------------------------------
function solarMaterial() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#16262e'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#2c4a56'; g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
  }
  g.fillStyle = 'rgba(120,200,220,0.10)';
  for (let i = 0; i < 128; i += 16) for (let j = 0; j < 128; j += 16) g.fillRect(i + 2, j + 2, 12, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return patchReveal(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex, roughness: 0.32, metalness: 0.62,
  }));
}
const SOLAR_MAT = solarMaterial();

const stdMats = {
  ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep, hullWhite: MAT.hullWhite,
  truss: MAT.truss, trussDark: MAT.trussDark, steel: MAT.steel, steelDark: MAT.steelDark,
  neonCyan: MAT.neonCyan, neonCyanSoft: MAT.neonCyanSoft, neonWarm: MAT.neonWarm,
  neonAmber: MAT.neonAmber, neonVermilion: MAT.neonVermilion,
  amber: MAT.amber, vermilion: MAT.vermilion, warmYellow: MAT.warmYellow,
  windowCool: MAT.windowCool, windowWarm: MAT.windowWarm,
  solar: SOLAR_MAT, glass: MAT.glass, louver: MAT.louver,
};

// ---------------------------------------------------------------------------
// Heavy truss space station with giant solar array wings
// ---------------------------------------------------------------------------
function buildTrussStation() {
  const g = new THREE.Group();
  const M = new Merger();
  // spine
  M.addAll(trussGeometries(620, 26, 26, 16, { chord: 1.1, post: 0.8, brace: 0.6 }), null, 'truss');
  // central habitat module (window band) + nodes
  M.add(new THREE.CylinderGeometry(17, 17, 130, 14).rotateZ(Math.PI / 2), xf([0, 0, 0]), 'ceramic');
  const habBand = new THREE.Mesh(new THREE.CylinderGeometry(17.6, 17.6, 26, 14, 1, true), MAT.windowCool);
  g.add(habBand);
  for (const nx of [-230, -120, 120, 230]) {
    M.add(new THREE.SphereGeometry(15, 12, 10).translate(nx, 0, 0), null, 'ceramicDeep');
    M.add(new THREE.CylinderGeometry(6, 6, 34, 10).rotateZ(Math.PI / 2).translate(nx, 0, 0), null, 'steel');
  }
  // end docking nodes
  for (const s of [-1, 1]) {
    M.add(new THREE.CylinderGeometry(10, 13, 26, 10).rotateZ(Math.PI / 2).translate(s * 322, 0, 0), null, 'ceramic');
    M.add(new THREE.TorusGeometry(9, 1.4, 8, 18).rotateY(Math.PI / 2).translate(s * 336, 0, 0), null, 'neonCyanSoft');
  }
  // radiators (white thin panels, vertical)
  for (const rx of [-70, 70]) {
    for (const s of [-1, 1]) {
      M.add(new THREE.BoxGeometry(46, 2, 64).translate(rx, s * 34, 0), null, 'hullWhite');
      M.add(barGeo(V(rx - 23, s * 13, 0), V(rx - 23, s * 34, 0), 0.8), null, 'steel');
      M.add(barGeo(V(rx + 23, s * 13, 0), V(rx + 23, s * 34, 0), 0.8), null, 'steel');
    }
  }
  // comm dish + antennas
  const dish = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), MAT.hullWhite);
  dish.rotation.x = -1.1;
  dish.position.set(-180, 26, 14);
  g.add(dish);
  M.add(barGeo(V(-180, 13, 8), V(-180, 26, 14), 1), null, 'steel');
  for (const [ax, az, h] of [[260, 10, 30], [280, -12, 22], [-280, -10, 26]]) {
    M.add(new THREE.CylinderGeometry(0.7, 1, h, 6).translate(ax, h / 2 + 13, az), null, 'steel');
    M.add(new THREE.SphereGeometry(1.6, 8, 6).translate(ax, h + 14, az), null, 'neonVermilion');
  }
  // fine armor plating patches on spine
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 14; i++) {
    const px = (rnd() - 0.5) * 560;
    const py = rnd() > 0.5 ? 14 : -14;
    const pz = (rnd() - 0.5) * 20;
    M.addAll(panelWallGeometries(14 + rnd() * 18, 10 + rnd() * 10, { panel: 6, gap: 0.3, depth: 0.8, jitter: 0.15 }),
      xf([px, py, pz], [rnd() > 0.5 ? 0 : Math.PI / 2, 0, 0]), rnd() > 0.5 ? 'ceramic' : 'ceramicDeep');
  }
  M.build(stdMats, g);

  // --- giant solar array wings (instanced panels) ---
  const wingXs = [-190, -70, 70, 190];
  const panelGeo = new THREE.BoxGeometry(19, 0.6, 19);
  const COLS = 4, ROWS = 11;
  const inst = new THREE.InstancedMesh(panelGeo, SOLAR_MAT, wingXs.length * 2 * COLS * ROWS);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let idx = 0;
  const frameGeos = [];
  for (const wx of wingXs) {
    for (const side of [-1, 1]) {
      // wing extends along Z
      const z0 = side * 26, z1 = side * 240;
      // frame
      frameGeos.push(barGeo(V(wx, 0, z0), V(wx, 0, z1), 1.6));
      frameGeos.push(barGeo(V(wx - COLS * 19 / 2, 0, z1), V(wx + COLS * 19 / 2, 0, z1), 1.2));
      frameGeos.push(barGeo(V(wx, 0, z0), V(wx - COLS * 19 / 2, 0, z0 + side * 8), 1));
      frameGeos.push(barGeo(V(wx, 0, z0), V(wx + COLS * 19 / 2, 0, z0 + side * 8), 1));
      for (let cx = 0; cx < COLS; cx++) {
        for (let rz = 0; rz < ROWS; rz++) {
          const px = wx + (cx - (COLS - 1) / 2) * 19;
          const pz = z0 + side * (14 + rz * 19.5);
          m4.makeTranslation(px, 0, pz);
          inst.setMatrixAt(idx++, m4);
        }
      }
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  g.add(inst);
  const frameMesh = new THREE.Mesh(mergeGeometries(frameGeos.map(f => f.index ? f.toNonIndexed() : f), false), MAT.steel);
  g.add(frameMesh);

  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

// ---------------------------------------------------------------------------
// Rotating ring habitat
// ---------------------------------------------------------------------------
function buildRingHabitat() {
  const g = new THREE.Group();
  const R = 260, r = 26;
  const M = new Merger();
  // main ring (horizontal: XZ plane)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, r, 14, 64), MAT.ceramic);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  // armor plating bands on the ring
  for (const [rr, tube, mat] of [[R + r * 0.7, 3, 'ceramicDeep'], [R - r * 0.75, 2.4, 'steel']]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(rr, tube, 8, 64), MAT[mat]);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  }
  // hub + spokes
  M.add(new THREE.CylinderGeometry(42, 42, 80, 14), xf([0, 0, 0]), 'ceramicDeep');
  M.add(new THREE.CylinderGeometry(20, 26, 30, 12).translate(0, 52, 0), null, 'ceramic');
  M.add(new THREE.CylinderGeometry(20, 26, 30, 12).translate(0, -52, 0), null, 'ceramic');
  const hubBand = new THREE.Mesh(new THREE.CylinderGeometry(42.8, 42.8, 18, 14, 1, true), MAT.windowWarm);
  g.add(hubBand);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    M.add(new THREE.CylinderGeometry(7, 9, R - r, 8).rotateZ(Math.PI / 2).translate((R - r) / 2 + r * 0.4, 0, 0)
      .applyMatrix4(new THREE.Matrix4().makeRotationY(a)), null, 'steel');
  }
  // ring windows (instanced, warm) around outer equator
  const winGeo = new THREE.BoxGeometry(4.6, 2.2, 1.2);
  const N = 120;
  const wins = new THREE.InstancedMesh(winGeo, MAT.windowWarm, N);
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  const lookM = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    pos.set(Math.cos(a) * (R + r * 0.92), 0, Math.sin(a) * (R + r * 0.92));
    lookM.lookAt(pos, V(0, 0, 0), V(0, 1, 0));
    quat.setFromRotationMatrix(lookM);
    m4.compose(pos, quat, scl);
    wins.setMatrixAt(i, m4);
  }
  wins.instanceMatrix.needsUpdate = true;
  g.add(wins);
  // navigation lights
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    M.add(new THREE.SphereGeometry(2.4, 8, 6).translate(Math.cos(a) * (R + r + 4), 0, Math.sin(a) * (R + r + 4)), null, i % 2 ? 'neonWarm' : 'neonCyan');
  }
  M.build(stdMats, g);
  return g;
}

// ---------------------------------------------------------------------------
// Segmented parabolic radio telescope
// ---------------------------------------------------------------------------
function buildRadioTelescope() {
  const g = new THREE.Group();
  const M = new Merger();
  // base + yoke
  M.add(new THREE.CylinderGeometry(34, 44, 26, 12).translate(0, -95, 0), null, 'ceramicDeep');
  M.add(new THREE.CylinderGeometry(16, 22, 70, 10).translate(0, -50, 0), null, 'ceramic');
  for (const s of [-1, 1]) {
    M.add(beveledBox(14, 90, 20, 1.2), xf([s * 40, 0, 0], [0, 0, s * 0.18]), 'ceramic');
    M.add(barGeo(V(s * 40, 40, 0), V(s * 20, 62, 0), 2.2), null, 'steel');
  }
  M.add(new THREE.CylinderGeometry(10, 10, 96, 10).rotateZ(Math.PI / 2).translate(0, 44, 0), null, 'steelDark');
  M.build(stdMats, g);

  // dish pivot (tracks slowly)
  const pivot = new THREE.Group();
  pivot.position.set(0, 44, 0);
  const dishG = new THREE.Group();
  const R = 190, DEPTH = 74;
  // parabolic profile via lathe
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    pts.push(new THREE.Vector2(t * R, t * t * DEPTH));
  }
  const dishGeo = new THREE.LatheGeometry(pts, 40);
  dishGeo.rotateX(Math.PI); // open upward → facing +Y after orient
  const dish = new THREE.Mesh(dishGeo, patchReveal(new THREE.MeshStandardMaterial({
    color: 0xf2f5f6, roughness: 0.34, metalness: 0.12, side: THREE.DoubleSide,
  })));
  dish.rotation.x = -Math.PI / 2 + 0.5; // tilt toward sky
  dishG.add(dish);
  // segment lines: concentric rings + radial ribs on the dish surface
  const segGeos = [];
  for (let k = 1; k <= 5; k++) {
    const t = k / 5.4;
    const ring = new THREE.TorusGeometry(t * R, 0.9, 6, 40);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, t * t * DEPTH + 0.6, 0);
    segGeos.push(ring);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const ribPts = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      ribPts.push(V(Math.cos(a) * t * R, t * t * DEPTH + 0.8, Math.sin(a) * t * R));
    }
    for (let s = 0; s < ribPts.length - 1; s++) segGeos.push(barGeo(ribPts[s], ribPts[s + 1], 1.1));
  }
  const segMesh = new THREE.Mesh(mergeGeometries(segGeos.map(x => x.index ? x.toNonIndexed() : x), false), MAT.ceramicDeep);
  segMesh.rotation.x = -Math.PI / 2 + 0.5;
  dishG.add(segMesh);
  // feed struts + receiver
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const tip = V(Math.cos(a) * R * 0.8, DEPTH * 0.62 + 26, Math.sin(a) * R * 0.8);
    const baseP = V(Math.cos(a) * R * 0.35, DEPTH * 0.12, Math.sin(a) * R * 0.35);
    segGeos.length = 0;
    const strut = barGeo(baseP, tip, 1.4);
    const sm = new THREE.Mesh(strut, MAT.steel);
    sm.rotation.x = -Math.PI / 2 + 0.5;
    dishG.add(sm);
  }
  const receiver = new THREE.Mesh(new THREE.CylinderGeometry(6, 9, 16, 10), MAT.ceramicDeep);
  receiver.position.set(0, DEPTH * 0.62 + 30, 0);
  receiver.rotation.x = -Math.PI / 2 + 0.5;
  dishG.add(receiver);
  const feedGlow = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8), MAT.neonCyan);
  feedGlow.position.set(0, DEPTH * 0.62 + 22, 0);
  dishG.add(feedGlow);
  pivot.add(dishG);
  g.add(pivot);

  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return { group: g, pivot };
}

// ---------------------------------------------------------------------------
// Open-frame drydock mothership cradling a frigate
// ---------------------------------------------------------------------------
export function buildFrigate(len = 420) {
  const g = new THREE.Group();
  const M = new Merger();
  const L = len;
  // hull: tapered box-ish spine
  M.add(beveledBox(L, 26, 34, 3), xf([0, 0, 0]), 'ceramic');
  // nose
  const nose = new THREE.CylinderGeometry(4, 17, L * 0.16, 8);
  nose.rotateZ(Math.PI / 2);
  M.add(nose, xf([-L * 0.56, 0, 0]), 'ceramic');
  // spine ridge + dorsal
  M.add(beveledBox(L * 0.9, 10, 12, 1.5), xf([0, 16, 0]), 'ceramicDeep');
  // engine block
  M.add(beveledBox(L * 0.18, 34, 44, 3), xf([L * 0.46, 0, 0]), 'steelDark');
  for (const sz of [-12, 0, 12]) {
    const eng = new THREE.CylinderGeometry(7, 8.4, 14, 10);
    eng.rotateZ(Math.PI / 2);
    M.add(eng, xf([L * 0.56, -2, sz]), 'steel');
    const glow = new THREE.CylinderGeometry(5.6, 5.6, 1.6, 10);
    glow.rotateZ(Math.PI / 2);
    M.add(glow, xf([L * 0.56 + 7.4, -2, sz]), 'neonCyan');
  }
  // side pods
  for (const s of [-1, 1]) {
    M.add(beveledBox(L * 0.4, 14, 12, 2), xf([L * 0.1, -4, s * 24]), 'ceramicDeep');
    M.add(barGeo(V(-L * 0.1, -4, s * 24), V(L * 0.3, -4, s * 24), 1.6), null, 'steel');
  }
  // window strip
  const strip = new THREE.Mesh(new THREE.BoxGeometry(L * 0.7, 3, 35.5), MAT.windowCool);
  strip.position.set(-L * 0.05, 6, 0);
  g.add(strip);
  // hull plating + greebles
  let seed = 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 12; i++) {
    const px = (rnd() - 0.5) * L * 0.8;
    M.addAll(panelWallGeometries(16 + rnd() * 22, 8 + rnd() * 10, { panel: 7, gap: 0.3, depth: 0.9, jitter: 0.12 }),
      xf([px, rnd() > 0.5 ? 13.5 : -13.5, (rnd() - 0.5) * 10], [rnd() > 0.5 ? 0 : Math.PI, 0, 0]), 'ceramicDeep');
  }
  // turret details
  for (const tx of [-L * 0.3, 0, L * 0.28]) {
    M.add(new THREE.CylinderGeometry(5, 6.4, 6, 8).translate(tx, 15, 0), null, 'steelDark');
    M.add(barGeo(V(tx, 15, 0), V(tx - 14, 16.5, 0), 1.6), null, 'steel');
  }
  M.build(stdMats, g);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}

function buildMothership() {
  const g = new THREE.Group();
  const M = new Merger();
  const L = 760, W = 190;
  // keel spine (heavy truss)
  M.addAll(trussGeometries(L, 40, 34, 19, { chord: 2.2, post: 1.6, brace: 1.2 }), xf([0, -70, 0]), 'truss');
  // keel hull plating
  M.addAll(panelWallGeometries(L * 0.8, 44, { panel: 22, gap: 0.5, depth: 2.4, jitter: 0.5 }),
    xf([0, -70, 22], [0, 0, 0]), 'ceramicDeep');
  M.addAll(panelWallGeometries(L * 0.8, 44, { panel: 22, gap: 0.5, depth: 2.4, jitter: 0.5 }),
    xf([0, -70, -22], [0, Math.PI, 0]), 'ceramicDeep');
  // keel window band + floodlight strips
  const kb = new THREE.Mesh(new THREE.BoxGeometry(L * 0.6, 6, 46), MAT.windowWarm);
  kb.position.set(0, -62, 0);
  g.add(kb);
  for (let x = -L / 2 + 40; x <= L / 2 - 40; x += 76) {
    M.add(new THREE.BoxGeometry(10, 2.4, 2.4).translate(x, -92, 20), null, 'neonWarm');
    M.add(new THREE.BoxGeometry(10, 2.4, 2.4).translate(x, -92, -20), null, 'neonWarm');
  }
  // cradle ribs: inverted-U frames rising from keel
  const ribXs = [];
  for (let i = 0; i <= 8; i++) ribXs.push(-L / 2 + 60 + (i / 8) * (L - 120));
  for (const x of ribXs) {
    // two angled posts + top cross arms
    M.add(barGeo(V(x, -56, -W / 2), V(x, 66, -W / 2 + 34), 5));
    M.add(barGeo(V(x, -56, W / 2), V(x, 66, W / 2 - 34), 5));
    M.add(barGeo(V(x, 66, -W / 2 + 34), V(x, 66, W / 2 - 34), 5));
    // cradle arms curving inward at mid height
    M.add(barGeo(V(x, 10, -W / 2 + 16), V(x, 26, -W / 2 + 52), 3.4));
    M.add(barGeo(V(x, 10, W / 2 - 16), V(x, 26, W / 2 - 52), 3.4));
    // rib detailing
    M.add(barGeo(V(x, -20, -W / 2 + 8), V(x, 40, -W / 2 + 26), 2.2));
    M.add(barGeo(V(x, -20, W / 2 - 8), V(x, 40, W / 2 - 26), 2.2));
  }
  // longitudinal stringers between ribs
  for (const [y, z] of [[66, -W / 2 + 34], [66, W / 2 - 34], [26, -W / 2 + 52], [26, W / 2 - 52]]) {
    M.add(barGeo(V(-L / 2 + 60, y, z), V(L / 2 - 60, y, z), 2.6));
  }
  // bow bridge superstructure
  M.add(beveledBox(90, 40, 60, 4), xf([-L / 2 + 30, 84, 0]), 'ceramic');
  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(70, 8, 62), MAT.windowCool);
  bridgeWin.position.set(-L / 2 + 30, 96, 0);
  g.add(bridgeWin);
  M.add(barGeo(V(-L / 2 + 30, 104, 0), V(-L / 2 + 30, 140, 0), 2), null, 'steel');
  M.add(new THREE.SphereGeometry(4, 8, 6).translate(-L / 2 + 30, 142, 0), null, 'neonVermilion');
  // stern engine pods (outside the cradle)
  for (const s of [-1, 1]) {
    M.add(new THREE.CylinderGeometry(26, 30, 70, 12).rotateZ(Math.PI / 2).translate(L / 2 - 10, -40, s * 70), null, 'steelDark');
    const pg = new THREE.CylinderGeometry(20, 20, 3, 12);
    pg.rotateZ(Math.PI / 2);
    M.add(pg, xf([L / 2 + 26, -40, s * 70]), 'neonCyan');
  }
  // work lights along cradle (warm accents)
  for (let x = -L / 2 + 100; x <= L / 2 - 100; x += 120) {
    M.add(new THREE.BoxGeometry(3, 3, 3).translate(x, 70, -W / 2 + 34), null, 'neonAmber');
    M.add(new THREE.BoxGeometry(3, 3, 3).translate(x, 70, W / 2 - 34), null, 'neonAmber');
  }
  M.build(stdMats, g);

  // frigate cradled in the belly
  const frigate = buildFrigate(L * 0.62);
  frigate.position.set(10, 8, 0);
  g.add(frigate);

  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return { group: g, frigate };
}

// ---------------------------------------------------------------------------
// Stargate: tilted giant ring, warm node pods, cyan energy guide ring
// ---------------------------------------------------------------------------
function buildStargate() {
  const g = new THREE.Group();
  const R = 300, r = 16;
  const M = new Merger();
  // main ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, r, 14, 72), MAT.ceramicDeep);
  g.add(ring);
  // armor plating plates around the ring (instanced)
  const plateGeo = beveledBox(34, 10, 22, 1.2);
  const PN = 28;
  const plates = new THREE.InstancedMesh(plateGeo, MAT.ceramic, PN);
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const lookM = new THREE.Matrix4();
  for (let i = 0; i < PN; i++) {
    const a = (i / PN) * Math.PI * 2;
    pos.set(Math.cos(a) * (R + r * 0.5), Math.sin(a) * (R + r * 0.5), 0);
    lookM.lookAt(V(0, 0, 0), pos, V(0, 0, 1));
    quat.setFromRotationMatrix(lookM);
    // orient plate tangent to ring
    const tangent = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a + Math.PI / 2);
    quat.multiply(tangent);
    m4.compose(pos, quat, one);
    plates.setMatrixAt(i, m4);
  }
  plates.instanceMatrix.needsUpdate = true;
  g.add(plates);
  // warm node pods
  const podGeo = beveledBox(16, 12, 26, 1.5);
  const NOD = 12;
  const pods = new THREE.InstancedMesh(podGeo, MAT.ceramicWarm, NOD);
  const podGlowGeo = new THREE.BoxGeometry(10, 5, 2);
  const podGlows = new THREE.InstancedMesh(podGlowGeo, MAT.neonWarm, NOD);
  for (let i = 0; i < NOD; i++) {
    const a = (i / NOD) * Math.PI * 2 + 0.13;
    pos.set(Math.cos(a) * (R + r + 8), Math.sin(a) * (R + r + 8), 0);
    lookM.lookAt(V(0, 0, 0), pos, V(0, 0, 1));
    quat.setFromRotationMatrix(lookM);
    quat.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a + Math.PI / 2));
    m4.compose(pos, quat, one);
    pods.setMatrixAt(i, m4);
    const gp = pos.clone().multiplyScalar(1.045);
    m4.compose(gp, quat, one);
    podGlows.setMatrixAt(i, m4);
  }
  pods.instanceMatrix.needsUpdate = true;
  podGlows.instanceMatrix.needsUpdate = true;
  g.add(pods, podGlows);
  // structural spokes to hub nodes
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    M.add(barGeo(V(Math.cos(a) * 60, Math.sin(a) * 60, 0), V(Math.cos(a) * (R - r), Math.sin(a) * (R - r), 0), 5), null, 'steel');
  }
  M.add(new THREE.CylinderGeometry(46, 46, 30, 10).rotateX(Math.PI / 2), null, 'ceramicDeep');
  M.build(stdMats, g);

  // cyan energy guide ring (animated additive shader)
  const energyMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...revealUniformBlock(), uColor: { value: new THREE.Color(0x59e6ff) } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWP;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp; }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uColor; uniform float uTime;
      uniform float uRevealRadius; uniform vec3 uRevealCenter; uniform float uRevealWidth;
      varying vec2 vUv; varying vec3 vWP;
      void main(){
        float pulse = 0.55 + 0.45 * sin(vUv.x * 6.2831 * 9.0 - uTime * 2.6);
        float shimmer = 0.85 + 0.15 * sin(uTime * 7.0 + vUv.x * 40.0);
        vec3 col = uColor * (0.7 + pulse * 1.6) * shimmer;
        float q = uRevealRadius - distance(vWP, uRevealCenter);
        float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
        float rev = smoothstep(0.05, 0.5, s);
        gl_FragColor = vec4(col * rev, (0.5 + pulse * 0.5) * rev);
      }
    `,
  });
  const energy = new THREE.Mesh(new THREE.TorusGeometry(R - 34, 4.5, 10, 96), energyMat);
  g.add(energy);
  // inner shimmer disc (very faint event-horizon plane)
  const discMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: revealUniformBlock(),
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWP;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp; }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime;
      uniform float uRevealRadius; uniform vec3 uRevealCenter; uniform float uRevealWidth;
      varying vec2 vUv; varying vec3 vWP;
      void main(){
        vec2 c = vUv - 0.5;
        float rr = length(c) * 2.0;
        float swirl = sin(atan(c.y, c.x) * 5.0 + rr * 14.0 - uTime * 1.4) * 0.5 + 0.5;
        float a = (1.0 - smoothstep(0.55, 1.0, rr)) * 0.10 * (0.4 + 0.6 * swirl);
        float q = uRevealRadius - distance(vWP, uRevealCenter);
        float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
        a *= smoothstep(0.05, 0.5, s);
        gl_FragColor = vec4(vec3(0.25, 0.7, 0.85) * a * 2.0, a);
      }
    `,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R - 40, 48), discMat);
  g.add(disc);

  return { group: g, energy, disc };
}

// ---------------------------------------------------------------------------
// Solar-sail probe + satellite formation + beacon gates + elevator
// ---------------------------------------------------------------------------
function buildSolarSailProbe() {
  const g = new THREE.Group();
  const M = new Merger();
  M.add(new THREE.CylinderGeometry(5, 5, 12, 8).rotateZ(Math.PI / 2), null, 'steel');
  M.add(new THREE.CylinderGeometry(2, 3, 26, 6).rotateZ(Math.PI / 2).translate(16, 0, 0), null, 'steelDark');
  // RTG booms
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    M.add(barGeo(V(0, 0, 0), V(Math.cos(a) * 20, Math.sin(a) * 20, 6), 0.8), null, 'steel');
    M.add(new THREE.CylinderGeometry(1.6, 1.6, 6, 8).translate(Math.cos(a) * 20, Math.sin(a) * 20, 8), null, 'amber');
  }
  M.build(stdMats, g);
  // sails: three thin triangles
  const sailMat = patchReveal(new THREE.MeshStandardMaterial({
    color: 0xf4ecd8, roughness: 0.22, metalness: 0.35, side: THREE.DoubleSide,
    emissive: 0x2a2418, emissiveIntensity: 0.25,
  }));
  const sailGeo = new THREE.BufferGeometry();
  const s = 1;
  const verts = new Float32Array([
    0, 0, 0,  64 * s, 10 * s, 26 * s,  58 * s, -6 * s, -30 * s,
  ]);
  sailGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  sailGeo.computeVertexNormals();
  sailGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2));
  const sails = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.rotation.x = (i / 3) * Math.PI * 2;
    sails.add(sail);
  }
  g.add(sails);
  g.userData.sails = sails;
  return g;
}

function buildSatelliteFormation() {
  const g = new THREE.Group();
  const M = new Merger();
  const sats = [];
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 6; i++) {
    const sat = new THREE.Group();
    const m2 = new Merger();
    m2.add(beveledBox(7, 5, 5, 0.6), null, 'ceramic');
    m2.add(new THREE.BoxGeometry(16, 0.4, 6).translate(0, 0, 8), null, 'solar');
    m2.add(new THREE.BoxGeometry(16, 0.4, 6).translate(0, 0, -8), null, 'solar');
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), MAT.hullWhite);
    dish.rotation.x = -1.2;
    dish.position.set(2, 3.4, 0);
    sat.add(dish);
    m2.add(barGeo(V(0, 2.5, 0), V(2, 3.4, 0), 0.4), null, 'steel');
    m2.add(new THREE.SphereGeometry(0.8, 6, 5).translate(-3.6, 0, 0), null, 'neonCyan');
    m2.build(stdMats, sat);
    sat.position.set((rnd() - 0.5) * 260, (rnd() - 0.5) * 140, (rnd() - 0.5) * 260);
    sat.userData.phase = rnd() * Math.PI * 2;
    sats.push(sat);
    g.add(sat);
  }
  g.userData.sats = sats;
  return g;
}

function buildBeaconGate(radius = 16) {
  const g = new THREE.Group();
  const M = new Merger();
  M.add(new THREE.TorusGeometry(radius, 1.3, 8, 28), null, 'steel');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    M.add(new THREE.SphereGeometry(1.5, 8, 6).translate(Math.cos(a) * radius, Math.sin(a) * radius, 0), null, 'neonCyan');
    M.add(barGeo(V(Math.cos(a) * (radius - 4), Math.sin(a) * (radius - 4), 0), V(Math.cos(a) * (radius + 4), Math.sin(a) * (radius + 4), 0), 0.7), null, 'steelDark');
  }
  M.build(stdMats, g);
  return g;
}

// ---------------------------------------------------------------------------
// Aggregate builder
// ---------------------------------------------------------------------------
export function buildOrbital(scene) {
  const root = new THREE.Group();
  root.name = 'orbital';

  // 1. truss station — north-northwest sky
  const station = buildTrussStation();
  station.position.set(-1400, 1150, -2600);
  station.rotation.set(0.1, 0.5, -0.08);
  root.add(station);

  // 2. ring habitat — northwest sky
  const habitat = buildRingHabitat();
  habitat.position.set(-2050, 980, -1500);
  habitat.rotation.z = 0.12;
  root.add(habitat);

  // 3. radio telescope — east sky
  const telescope = buildRadioTelescope();
  telescope.group.position.set(1950, 1020, -700);
  root.add(telescope.group);

  // 4. orbital elevator: anchor on north platform, tether to counterweight
  const anchor = new THREE.Group();
  {
    const M = new Merger();
    M.add(chamferAnchorSlab(), xf([0, 4, 0]), 'ceramicDeep');
    M.add(beveledBox(16, 60, 16, 1.5), xf([0, 34, 0]), 'ceramic');
    M.add(beveledBox(22, 10, 22, 1.5), xf([0, 68, 0]), 'steelDark');
    M.add(new THREE.TorusGeometry(9, 1.6, 8, 18).rotateX(Math.PI / 2).translate(0, 74, 0), null, 'neonCyan');
    M.add(barGeo(V(-10, 60, 0), V(-10, 74, 0), 1.2), null, 'steel');
    M.add(barGeo(V(10, 60, 0), V(10, 74, 0), 1.2), null, 'steel');
    M.build(stdMats, anchor);
    anchor.position.set(-200, 0, -640);
  }
  root.add(anchor);
  const tetherCurve = new THREE.CatmullRomCurve3([
    V(-200, 76, -640), V(-360, 760, -1250), V(-660, 1650, -2250),
    V(-950, 2600, -3300), V(-1100, 3300, -3900),
  ]);
  const tether = new THREE.Mesh(
    new THREE.TubeGeometry(tetherCurve, 90, 1.6, 6, false),
    MAT.steelDark
  );
  root.add(tether);
  // climber cars
  const climbers = [];
  for (let i = 0; i < 4; i++) {
    const cl = new THREE.Group();
    const M = new Merger();
    M.add(beveledBox(9, 6, 7, 0.8), null, 'ceramic');
    M.add(new THREE.BoxGeometry(10, 1, 8).translate(0, -3.4, 0), null, 'neonCyan');
    M.add(barGeo(V(0, 3, 0), V(0, 7, 0), 0.8), null, 'steel');
    M.build(stdMats, cl);
    cl.userData.offset = i / 4;
    climbers.push(cl);
    root.add(cl);
  }
  // counterweight station at tether end
  const counterweight = new THREE.Group();
  {
    const M = new Merger();
    M.add(new THREE.CylinderGeometry(40, 40, 90, 12).rotateZ(Math.PI / 2), null, 'ceramicDeep');
    M.add(new THREE.CylinderGeometry(24, 30, 40, 10).translate(0, 60, 0), null, 'ceramic');
    const cwBand = new THREE.Mesh(new THREE.CylinderGeometry(40.8, 40.8, 20, 12, 1, true), MAT.windowWarm);
    counterweight.add(cwBand);
    for (const s of [-1, 1]) {
      M.add(new THREE.BoxGeometry(70, 1.2, 44).translate(0, 0, s * 80), null, 'solar');
      M.add(barGeo(V(0, 0, s * 40), V(0, 0, s * 60), 1.6), null, 'steel');
    }
    M.add(new THREE.TorusGeometry(52, 3, 8, 24).rotateY(Math.PI / 2), null, 'steel');
    M.build(stdMats, counterweight);
    counterweight.position.set(-1100, 3300, -3900);
    counterweight.rotation.z = 0.3;
  }
  root.add(counterweight);

  // 5. mothership — south-southwest sky (final-overlook framing)
  const mothership = buildMothership();
  mothership.group.position.set(-620, 720, 1220);
  mothership.group.rotation.y = 0.5;
  root.add(mothership.group);

  // 6. stargate — high south sky
  const stargate = buildStargate();
  stargate.group.position.set(100, 900, 1750);
  stargate.group.rotation.set(-0.55, 0.4, 0.28);
  root.add(stargate.group);

  // 7. solar-sail probe — southeast sky
  const sailProbe = buildSolarSailProbe();
  sailProbe.position.set(1300, 1500, 900);
  root.add(sailProbe);

  // 8. satellite formation — north sky
  const satForm = buildSatelliteFormation();
  satForm.position.set(650, 1650, -2400);
  root.add(satForm);

  // 9. beacon gates along the southeast traffic lane
  const laneCurve = new THREE.CatmullRomCurve3([
    V(260, 90, 260), V(560, 240, 700), V(950, 430, 1250),
    V(1300, 620, 1800), V(1700, 800, 2500),
  ]);
  const gates = [];
  for (const t of [0.22, 0.4, 0.58, 0.76, 0.92]) {
    const gate = buildBeaconGate(18);
    const p = laneCurve.getPointAt(t);
    const tan = laneCurve.getTangentAt(t);
    gate.position.copy(p);
    gate.lookAt(p.clone().add(tan));
    gates.push(gate);
    root.add(gate);
  }

  scene.add(root);

  return {
    group: root,
    laneCurve,
    update(t) {
      // station slow attitude drift
      station.rotation.x = 0.1 + Math.sin(t * 0.05) * 0.12;
      station.rotation.y = 0.5 + t * 0.008;
      // ring habitat spin
      habitat.rotation.y = t * 0.10;
      // telescope tracking
      telescope.pivot.rotation.y = Math.sin(t * 0.07) * 0.5;
      telescope.group.rotation.y = -0.4 + Math.sin(t * 0.05) * 0.1;
      // climbers along tether
      for (const cl of climbers) {
        const u = (t * 0.014 + cl.userData.offset) % 1;
        const p = tetherCurve.getPointAt(u);
        const tan = tetherCurve.getTangentAt(u);
        cl.position.copy(p);
        cl.lookAt(p.clone().add(tan));
        cl.rotateX(Math.PI / 2);
      }
      // mothership gentle bob + roll
      mothership.group.position.y = 720 + Math.sin(t * 0.25) * 5;
      mothership.group.rotation.z = Math.sin(t * 0.18) * 0.012;
      // stargate energy pulse handled by shader; slow ring precession
      stargate.group.rotation.z = 0.28 + Math.sin(t * 0.04) * 0.05;
      // sail probe spin
      sailProbe.userData.sails.rotation.x = t * 0.4;
      sailProbe.rotation.y = t * 0.1;
      // satellite formation drift + individual bob
      satForm.rotation.y = t * 0.02;
      for (const s of satForm.userData.sats) {
        s.position.y += Math.sin(t * 0.6 + s.userData.phase) * 0.02;
        s.rotation.y = t * 0.3 + s.userData.phase;
      }
      // beacon gate blink
      for (let i = 0; i < gates.length; i++) {
        const s = 0.8 + 0.4 * Math.max(0, Math.sin(t * 3 + i * 1.3));
        gates[i].scale.setScalar(0.98 + s * 0.03);
      }
      // counterweight slow spin
      counterweight.rotation.x = t * 0.05;
    },
  };
}

function chamferAnchorSlab() {
  // small chamfered base plate for the elevator anchor
  const s = 30;
  const shape = new THREE.Shape();
  const c = 8;
  shape.moveTo(-s + c, -s); shape.lineTo(s - c, -s); shape.lineTo(s, -s + c);
  shape.lineTo(s, s - c); shape.lineTo(s - c, s); shape.lineTo(-s + c, s);
  shape.lineTo(-s, s - c); shape.lineTo(-s, -s + c); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 8, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -8, 0);
  return g;
}