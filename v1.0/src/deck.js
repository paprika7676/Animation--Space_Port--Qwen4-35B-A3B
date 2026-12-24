// ---------------------------------------------------------------------------
// Ground base: chamfered main deck with illuminated under-deck keel
// engineering layer, central plaza, taxiway network, landing pads, waiting
// canopies, ground-crew work zones, perimeter railings/light poles,
// outlying platforms and steel-truss skybridges, overlook mast.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG, PAL } from './config.js';
import { MAT, makePanelTexture } from './materials.js';
import { patchReveal } from './reveal.js';
import {
  Merger, xf, barGeo, beveledBox, chamferedSlab, trussGeometries,
  pipeGeometries, railingGeometries, bracketGeometries, landingPad, signage,
} from './hard.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// deck plating material with world-scale UVs
function deckMaterial() {
  const tex = makePanelTexture({ base: '#93a7ae', seam: '#5f737b', cell: 96, grime: 0.1 });
  tex.repeat.set(1 / 46, 1 / 46);
  tex.needsUpdate = true;
  return patchReveal(new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex, roughness: 0.74, metalness: 0.22,
  }));
}

// octagonal perimeter points of the main deck
function deckPerimeter(w, d, corner) {
  const hw = w / 2, hd = d / 2;
  return [
    V(-hw + corner, 0, -hd), V(hw - corner, 0, -hd),
    V(hw, 0, -hd + corner), V(hw, 0, hd - corner),
    V(hw - corner, 0, hd), V(-hw + corner, 0, hd),
    V(-hw, 0, hd - corner), V(-hw, 0, -hd + corner),
  ];
}

export function buildDeck(scene) {
  const grp = new THREE.Group();
  grp.name = 'deck';
  const M = new Merger();
  const mats = {
    ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep, truss: MAT.truss,
    trussDark: MAT.trussDark, steel: MAT.steel, steelDark: MAT.steelDark,
    deckDark: MAT.deckDark, hazard: MAT.hazard, neonCyanSoft: MAT.neonCyanSoft,
    neonCyan: MAT.neonCyan, neonWarm: MAT.neonWarm, amber: MAT.amber,
    vermilion: MAT.vermilion, warmYellow: MAT.warmYellow, padMark: MAT.padMark,
    louver: MAT.louver,
  };

  const DW = 1150, DD = 980, DCORNER = 130, DTHICK = 30;

  // --- main deck plate ---
  const deckMat = deckMaterial();
  const slab = new THREE.Mesh(chamferedSlab(DW, DD, DTHICK, DCORNER, 3), deckMat);
  slab.position.y = 0; // deck top surface at y=0
  slab.receiveShadow = true;
  slab.castShadow = true;
  grp.add(slab);

  // --- deck edge trim + neon strip (follows chamfered perimeter) ---
  const per = deckPerimeter(DW, DD, DCORNER);
  for (let i = 0; i < per.length; i++) {
    const a = per[i], b = per[(i + 1) % per.length];
    // trim band (ceramic, slight outward offset)
    M.add(barGeo(V(a.x, 0.4, a.z), V(b.x, 0.4, b.z), 2.6, 3.4), null, 'ceramic');
    // neon strip inset below trim (depth offset to avoid z-fighting)
    M.add(barGeo(V(a.x * 0.995, -1.6, a.z * 0.995), V(b.x * 0.995, -1.6, b.z * 0.995), 0.5, 0.5), null, 'neonCyan');
  }

  // --- perimeter railing posts (instanced) ---
  {
    const postGeo = new THREE.BoxGeometry(0.18, 2.4, 0.18);
    const positions = [];
    for (let i = 0; i < per.length; i++) {
      const a = per[i], b = per[(i + 1) % per.length];
      const len = a.distanceTo(b);
      const n = Math.max(2, Math.round(len / 3.4));
      for (let k = 0; k < n; k++) {
        const p = V(0, 0, 0).lerpVectors(a, b, k / n);
        positions.push(p);
      }
    }
    const inst = new THREE.InstancedMesh(postGeo, MAT.steel, positions.length);
    const m4 = new THREE.Matrix4();
    positions.forEach((p, i) => {
      m4.makeTranslation(p.x * 0.985, 1.2, p.z * 0.985);
      inst.setMatrixAt(i, m4);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    grp.add(inst);
    // top rail as thin bars
    for (let i = 0; i < per.length; i++) {
      const a = per[i], b = per[(i + 1) % per.length];
      M.add(barGeo(V(a.x * 0.985, 2.35, a.z * 0.985), V(b.x * 0.985, 2.35, b.z * 0.985), 0.16, 0.3), null, 'steel');
    }
  }

  // --- central plaza ---
  {
    const plazaTex = makePlazaTexture();
    const plazaMat = patchReveal(new THREE.MeshStandardMaterial({
      map: plazaTex, color: 0xffffff, roughness: 0.7, metalness: 0.25,
    }));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(95, 64), plazaMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.06;
    disc.receiveShadow = true;
    grp.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(95.5, 0.5, 8, 96), MAT.neonCyanSoft);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.15;
    grp.add(ring);
  }

  // --- taxiway network ---
  buildTaxiway(M, 90, 300, 40, 'x');        // plaza → terminal gate (camera axis)
  buildTaxiway(M, -430, -95, 60, 'x');      // west axis → shipyard
  buildTaxiway(M, -40, 95, 430, 'z');       // south axis → launch complex
  buildTaxiway(M, -20, -95, -430, 'z');     // north axis → station halls
  // ring around plaza
  {
    const ringGeo = new THREE.RingGeometry(104, 128, 72);
    const ringMat = patchReveal(new THREE.MeshStandardMaterial({
      color: 0x6e838c, roughness: 0.72, metalness: 0.3,
    }));
    const rm = new THREE.Mesh(ringGeo, ringMat);
    rm.rotation.x = -Math.PI / 2;
    rm.position.y = 0.05;
    rm.receiveShadow = true;
    grp.add(rm);
    const nr = new THREE.Mesh(new THREE.TorusGeometry(128.5, 0.35, 6, 96), MAT.neonCyanSoft);
    nr.rotation.x = Math.PI / 2; nr.position.y = 0.15;
    grp.add(nr);
  }

  // --- landing pads ---
  const padSpots = [
    [-330, -270, '01'], [340, -290, '02'], [-310, 300, '03'], [360, 330, '04'],
  ];
  for (const [x, z, id] of padSpots) {
    const pad = landingPad(30, id, id === '02' ? '#e8a33d' : '#59e6ff');
    pad.position.set(x, 0, z);
    grp.add(pad);
  }
  // apron pads beside terminal (shuttle parking)
  for (const [x, z, id] of [[235, -75, 'A1'], [235, 150, 'A2']]) {
    const pad = landingPad(24, id, '#f2c14e');
    pad.position.set(x, 0, z);
    grp.add(pad);
  }

  // --- waiting canopies (plaza + taxiway) ---
  const canopySpots = [
    [-70, -120, 0], [70, -120, 0], [-70, 120, 0], [70, 120, 0],
    [150, 75, Math.PI / 2], [150, 5, Math.PI / 2],
  ];
  for (const [x, z, ry] of canopySpots) {
    const c = waitingCanopy();
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    grp.add(c);
  }

  // --- ground-crew work zones ---
  buildCrewZone(M, grp, -180, 180, 0.4);
  buildCrewZone(M, grp, 240, -180, -0.3);
  buildCrewZone(M, grp, -240, -120, 1.2);

  // --- light poles along axes (instanced) ---
  {
    const poleGeo = new THREE.CylinderGeometry(0.35, 0.5, 16, 8);
    const headGeo = new THREE.BoxGeometry(2.6, 0.7, 1.2);
    const spots = [];
    for (let x = 110; x <= 290; x += 36) { spots.push([x, 24]); spots.push([x, 56]); }
    for (let z = -400; z <= -120; z += 56) { spots.push([-36, z]); spots.push([-4, z]); }
    for (let z = 130; z <= 420; z += 58) { spots.push([-56, z]); spots.push([-24, z]); }
    for (let x = -400; x <= -120; x += 56) { spots.push([x, 44]); spots.push([x, 76]); }
    const poles = new THREE.InstancedMesh(poleGeo, MAT.steelDark, spots.length);
    const heads = new THREE.InstancedMesh(headGeo, MAT.neonWarm, spots.length);
    const m4 = new THREE.Matrix4();
    spots.forEach(([x, z], i) => {
      m4.makeTranslation(x, 8, z); poles.setMatrixAt(i, m4);
      m4.makeTranslation(x, 16.3, z); heads.setMatrixAt(i, m4);
    });
    poles.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    poles.castShadow = true;
    grp.add(poles, heads);
  }

  // --- under-deck keel engineering layer ---
  buildKeel(M);

  // --- outlying platforms + skybridges ---
  const platforms = [
    { pos: [0, -620], size: [520, 260], name: 'north' },
    { pos: [700, -60], size: [430, 540], name: 'east' },
    { pos: [-680, 40], size: [470, 430], name: 'west' },
    { pos: [60, 660], size: [580, 380], name: 'south' },
    { pos: [-470, 480], size: [380, 340], name: 'sw' },
  ];
  for (const p of platforms) {
    const [w, d] = p.size;
    const plat = new THREE.Mesh(chamferedSlab(w, d, 24, Math.min(w, d) * 0.18, 2.5), deckMat);
    plat.position.set(p.pos[0], 0, p.pos[1]);
    plat.receiveShadow = true;
    plat.castShadow = true;
    grp.add(plat);
    // edge neon
    const per2 = deckPerimeter(w, d, Math.min(w, d) * 0.18);
    for (let i = 0; i < per2.length; i++) {
      const a = per2[i], b = per2[(i + 1) % per2.length];
      M.add(barGeo(V(p.pos[0] + a.x, 0.3, p.pos[1] + a.z), V(p.pos[0] + b.x, 0.3, p.pos[1] + b.z), 0.4, 0.4), null, 'neonCyanSoft');
    }
  }

  // skybridges: main deck ↔ each platform
  const bridges = [
    [V(-140, 0, -490), V(-140, 0, -560)],   // north-west link
    [V(140, 0, -490), V(140, 0, -560)],     // north-east link
    [V(575, 0, -60), V(640, 0, -60)],       // east
    [V(-575, 0, 40), V(-640, 0, 40)],       // west
    [V(-40, 0, 490), V(-40, 0, 560)],       // south-west link
    [V(160, 0, 490), V(160, 0, 560)],       // south link
    [V(-430, 0, 330), V(-455, 0, 400)],     // SW link
    [V(-330, 0, 430), V(-390, 0, 455)],     // SW link 2
  ];
  for (const [a, b] of bridges) {
    buildSkybridge(M, a, b);
  }

  // --- overlook mast (camera settles here) ---
  buildOverlookMast(M, grp, V(-70, 0, -165));

  // --- signage ---
  const signA = signage('CYAN ORBITAL', 46, 11, { sub: 'SPACEPORT — HALO SECTOR 7', accent: '#59e6ff' });
  signA.position.set(120, 14, 62);
  signA.rotation.y = -Math.PI / 2 - 0.35;
  grp.add(signA);
  const signB = signage('TERMINAL EAST', 30, 8, { sub: 'GATE PORTAL 04', accent: '#f2c14e' });
  signB.position.set(196, 20, 40);
  signB.rotation.y = -Math.PI / 2;
  grp.add(signB);

  // build merged statics
  M.build(mats, grp);

  scene.add(grp);
  return { group: grp };
}

// ---------------------------------------------------------------------------
function buildTaxiway(M, from, to, fixed, axis) {
  const width = 26;
  const a = axis === 'x' ? V(from, 0, fixed) : V(fixed, 0, from);
  const b = axis === 'x' ? V(to, 0, fixed) : V(fixed, 0, to);
  const len = a.distanceTo(b);
  const mid = V(0, 0, 0).addVectors(a, b).multiplyScalar(0.5);
  const dir = V(0, 0, 0).subVectors(b, a).normalize();
  const perp = V(-dir.z, 0, dir.x);

  // dark strip
  const strip = new THREE.BoxGeometry(axis === 'x' ? len : width, 0.3, axis === 'x' ? width : len);
  strip.translate(mid.x, 0.16, mid.z);
  M.add(strip, null, 'deckDark');

  // neon edge strips (depth offset above strip)
  for (const s of [-1, 1]) {
    const e0 = V(0, 0, 0).copy(mid).addScaledVector(perp, s * (width / 2 - 0.6));
    const e1 = e0.clone().addScaledVector(dir, len / 2 - 2);
    const e2 = e0.clone().addScaledVector(dir, -len / 2 + 2);
    M.add(barGeo(V(e1.x, 0.34, e1.z), V(e2.x, 0.34, e2.z), 0.4, 0.4), null, 'neonCyanSoft');
  }

  // centerline dashes
  const dashStep = 14;
  const n = Math.floor(len / dashStep);
  for (let i = 0; i < n; i++) {
    const p = V(0, 0, 0).lerpVectors(a, b, (i + 0.5) / n);
    const dash = new THREE.BoxGeometry(axis === 'x' ? 6 : 1.1, 0.12, axis === 'x' ? 1.1 : 6);
    dash.translate(p.x, 0.36, p.z);
    M.add(dash, null, 'padMark');
  }
}

function makePlazaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#8ba0a8'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = `rgba(${50 + Math.random() * 40 | 0},${70 + Math.random() * 40 | 0},${80 + Math.random() * 40 | 0},0.07)`;
    g.fillRect(Math.random() * 1024, Math.random() * 1024, 10, 10);
  }
  const cx = 512, cy = 512;
  g.strokeStyle = '#dfe9ec'; g.lineWidth = 8;
  g.beginPath(); g.arc(cx, cy, 470, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#59e6ff'; g.lineWidth = 12; g.globalAlpha = 0.8;
  g.beginPath(); g.arc(cx, cy, 400, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 1;
  g.setLineDash([26, 20]);
  g.strokeStyle = '#cfe3ea'; g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cy, 300, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(cx, cy, 180, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  // radial spokes
  g.strokeStyle = '#aebfc6'; g.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 190, cy + Math.sin(a) * 190);
    g.lineTo(cx + Math.cos(a) * 460, cy + Math.sin(a) * 460);
    g.stroke();
  }
  // compass ticks
  g.fillStyle = '#eef4f6';
  g.font = '700 44px "Segoe UI", Arial';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('N', cx, cy - 435);
  g.fillText('S', cx, cy + 435);
  g.fillText('E', cx + 435, cy);
  g.fillText('W', cx - 435, cy);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return tex;
}

function waitingCanopy() {
  const g = new THREE.Group();
  const M = new Merger();
  const mats = { ceramic: MAT.ceramic, steel: MAT.steel, neonCyanSoft: MAT.neonCyanSoft, trussDark: MAT.trussDark };
  // roof: shallow chamfered slab
  M.add(beveledBox(26, 1.2, 12, 0.4), xf([0, 7.4, 0]), 'ceramic');
  // pylons
  for (const sx of [-10, 10]) {
    M.add(beveledBox(1.4, 7, 1.4, 0.3), xf([sx, 3.6, 0]), 'steel');
    M.addAll(bracketGeometries(2.2, 0.35), xf([sx, 6.6, 0]), 'steelDark');
  }
  // neon edge under roof lip
  M.add(barGeo(V(-12.6, 6.7, 5.6), V(12.6, 6.7, 5.6), 0.3, 0.3), null, 'neonCyanSoft');
  M.add(barGeo(V(-12.6, 6.7, -5.6), V(12.6, 6.7, -5.6), 0.3, 0.3), null, 'neonCyanSoft');
  // bench
  M.add(beveledBox(18, 0.8, 1.6, 0.2), xf([0, 2.6, -3]), 'trussDark');
  M.build(mats, g);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function buildCrewZone(M, grp, x, z, rot) {
  const m = xf([x, 0, z], [0, rot, 0]);
  // hazard-striped work pad
  const pad = new THREE.BoxGeometry(46, 0.25, 30);
  pad.translate(0, 0.13, 0);
  M.add(pad, m, 'hazard');
  // containers (instanced separately for color variety)
  const contGeo = new THREE.BoxGeometry(6.2, 2.7, 2.7);
  const colors = [0xe8a33d, 0xd4553a, 0xf2c14e, 0x8fa3ab, 0x5f7d8a];
  const inst = new THREE.InstancedMesh(contGeo, patchReveal(new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.55, metalness: 0.3, map: containerTex(),
  })), 14);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let seed = x * 13 + z * 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let slot = 0;
  for (let i = 0; i < 7; i++) {
    const cx = (rnd() - 0.5) * 36, cz = (rnd() - 0.5) * 22;
    const stack = rnd() > 0.6 ? 2 : 1;
    for (let s = 0; s < stack; s++) {
      q.setFromEuler(new THREE.Euler(0, rnd() > 0.5 ? 0 : Math.PI / 2, 0));
      m4.compose(V(cx, 1.6 + s * 2.75, cz), q, V(1, 1, 1));
      m4.premultiply(m);
      inst.setMatrixAt(slot, m4);
      inst.setColorAt(slot, new THREE.Color(colors[(i + s) % colors.length]));
      slot++;
    }
  }
  inst.count = slot;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = true;
  grp.add(inst);
  // tool cart + light mast
  M.add(beveledBox(3.4, 1.6, 2, 0.2), xf([x + 18, 1.0, z + 10], [0, rot, 0]), 'vermilion');
  M.add(barGeo(V(x - 18, 0, z - 10), V(x - 18, 12, z - 10), 0.4), null, 'steelDark');
  M.add(new THREE.BoxGeometry(1.6, 0.5, 0.8).translate(x - 18, 12.2, z - 10), null, 'neonWarm');
}

let _contTex = null;
function containerTex() {
  if (_contTex) return _contTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c9d2d5'; g.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 12) {
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0, 4, 128);
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 6, 0, 3, 128);
  }
  g.fillStyle = 'rgba(30,40,46,0.75)';
  g.fillRect(16, 20, 70, 20);
  g.fillStyle = '#e8eef0';
  g.font = '700 14px monospace';
  g.fillText('CSU-7', 22, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  _contTex = tex;
  return tex;
}

// --- under-deck keel ----------------------------------------------------------
function buildKeel(M) {
  const DW = 1150, DD = 980;
  // main girders along X
  for (let z = -DD / 2 + 90; z <= DD / 2 - 90; z += 140) {
    M.addAll(trussGeometries(DW - 120, 9, 16, 12, { chord: 0.7, post: 0.45, brace: 0.35 }),
      xf([0, -46, z]), 'truss');
  }
  // cross girders along Z
  for (let x = -DW / 2 + 90; x <= DW / 2 - 90; x += 150) {
    M.addAll(trussGeometries(DD - 120, 8, 13, 9, { chord: 0.6, post: 0.4, brace: 0.32 }),
      xf([x, -42, 0], [0, Math.PI / 2, 0]), 'truss');
  }
  // pipe runs
  for (let i = 0; i < 5; i++) {
    const z = -300 + i * 150;
    M.addAll(pipeGeometries(1.6, DW - 160, { flangeEvery: 90 }), xf([0, -66, z]), 'steelDark');
  }
  // glowing service strips along girder undersides
  for (let z = -DD / 2 + 90; z <= DD / 2 - 90; z += 140) {
    M.add(new THREE.BoxGeometry(DW - 140, 0.5, 0.5).translate(0, -55.5, z), null, 'neonCyan');
  }
  // keel modules / engineering bays
  let seed = 99;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const x = (rnd() - 0.5) * (DW - 220);
    const z = (rnd() - 0.5) * (DD - 220);
    const w = 8 + rnd() * 16, h = 6 + rnd() * 10, d = 8 + rnd() * 14;
    M.add(beveledBox(w, h, d, 0.5), xf([x, -52 - h / 2, z]), rnd() > 0.5 ? 'trussDark' : 'steelDark');
    if (rnd() > 0.4) {
      M.add(new THREE.BoxGeometry(w * 0.7, 0.4, 0.4).translate(x, -52 - h - 0.4, z), null, 'neonCyanSoft');
    }
  }
  // central gravity keel spire into depth
  const spire = new THREE.CylinderGeometry(46, 10, 420, 12, 1);
  spire.translate(0, -30 - 210, 0);
  M.add(spire, null, 'trussDark');
  for (let y = -80; y > -420; y -= 68) {
    const r = 46 - (46 - 10) * ((-30 - y) / 420) + 3;
    const ring = new THREE.TorusGeometry(Math.max(r, 12), 1.1, 6, 24);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, y, 0);
    M.add(ring, null, 'neonCyanSoft');
  }
  // bottom beacon
  M.add(new THREE.SphereGeometry(6, 12, 10).translate(0, -455, 0), null, 'neonCyan');
}

// --- skybridge -----------------------------------------------------------------
function buildSkybridge(M, a, b) {
  const dir = V(0, 0, 0).subVectors(b, a);
  const len = dir.length();
  const mid = V(0, 0, 0).addVectors(a, b).multiplyScalar(0.5);
  const angle = Math.atan2(dir.x, dir.z);
  const m = xf([mid.x, 0, mid.z], [0, angle, 0]);
  const W = 15;
  // deck
  M.add(new THREE.BoxGeometry(W, 1.6, len).translate(0, 0.8, 0), m, 'deckDark');
  // side trusses (built along local X, rotated to run along the bridge span)
  for (const s of [-1, 1]) {
    const tm = new THREE.Matrix4().multiplyMatrices(m, xf([s * (W / 2 + 1.1), 4.6, 0], [0, Math.PI / 2, 0]));
    M.addAll(trussGeometries(len, 2.2, 7, Math.max(3, Math.round(len / 16)), { chord: 0.4, post: 0.3, brace: 0.24 }), tm, 'truss');
  }
  // railing + neon
  M.add(barGeo(V(-W / 2 + 0.4, 2.9, -len / 2), V(-W / 2 + 0.4, 2.9, len / 2), 0.22, 0.22), m, 'steel');
  M.add(barGeo(V(W / 2 - 0.4, 2.9, -len / 2), V(W / 2 - 0.4, 2.9, len / 2), 0.22, 0.22), m, 'steel');
  M.add(barGeo(V(-W / 2 + 0.4, 0.25, -len / 2), V(-W / 2 + 0.4, 0.25, len / 2), 0.3, 0.3), m, 'neonCyanSoft');
  M.add(barGeo(V(W / 2 - 0.4, 0.25, -len / 2), V(W / 2 - 0.4, 0.25, len / 2), 0.3, 0.3), m, 'neonCyanSoft');
}

// --- overlook mast ---------------------------------------------------------------
function buildOverlookMast(M, grp, pos) {
  const H = 430;
  // tapered truss mast: 4 legs converging + rings + braces
  const legs = 4;
  const r0 = 9, r1 = 3.2;
  const legGeos = [];
  for (let i = 0; i < legs; i++) {
    const a0 = (i / legs) * Math.PI * 2 + Math.PI / 4;
    const a1 = a0;
    const p0 = V(Math.cos(a0) * r0, 0, Math.sin(a0) * r0);
    const p1 = V(Math.cos(a1) * r1, H, Math.sin(a1) * r1);
    legGeos.push(barGeo(p0, p1, 1.1));
  }
  // rings + diagonals
  const rings = 14;
  for (let k = 1; k <= rings; k++) {
    const y = (k / (rings + 1)) * H;
    const r = r0 + (r1 - r0) * (y / H);
    const pts = [];
    for (let i = 0; i <= legs; i++) {
      const a = (i / legs) * Math.PI * 2 + Math.PI / 4;
      pts.push(V(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    for (let i = 0; i < legs; i++) {
      legGeos.push(barGeo(pts[i], pts[i + 1], 0.4));
      // diagonal to next ring level
      if (k < rings) {
        const y2 = ((k + 1) / (rings + 1)) * H;
        const r2 = r0 + (r1 - r0) * (y2 / H);
        const a = ((i + (k % 2)) / legs) * Math.PI * 2 + Math.PI / 4;
        legGeos.push(barGeo(pts[i], V(Math.cos(a) * r2, y2, Math.sin(a) * r2), 0.3));
      }
    }
  }
  const mastGeo = mergeSimple(legGeos);
  const mast = new THREE.Mesh(mastGeo, MAT.truss);
  mast.position.copy(pos);
  mast.castShadow = true;
  grp.add(mast);
  // observation platform at top
  const plat = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(11, 9, 1.6, 24), MAT.ceramicDeep);
  disc.position.y = H + 1;
  const rail = new THREE.Mesh(new THREE.TorusGeometry(10.4, 0.25, 6, 32), MAT.neonCyan);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = H + 3.4;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), MAT.neonVermilion);
  beacon.position.y = H + 6;
  const mastTop = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 6, 8), MAT.steel);
  mastTop.position.y = H + 4;
  plat.add(disc, rail, beacon, mastTop);
  plat.position.copy(pos);
  plat.traverse(o => { if (o.isMesh) o.castShadow = true; });
  grp.add(plat);
  // aviation light blink handled in fx via userData
  grp.userData.beacon = beacon;
}

function mergeSimple(geos) {
  return mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g), false);
}
