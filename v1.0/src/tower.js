// ---------------------------------------------------------------------------
// Control tower — north-central deck landmark: chamfered base, panel-seamed
// tapered shaft with louvered equipment bands, glass control cab with warm
// interior, observation ring, roof radars and beacon masts.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { CFG, PAL } from './config.js';
import { MAT } from './materials.js';
import { patchReveal } from './reveal.js';
import {
  Merger, xf, beveledBox, chamferedSlab, panelWallGeometries,
  railingGeometries, signage, louverVent, bracketGeometries,
} from './hard.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildControlTower(scene) {
  const grp = new THREE.Group();
  grp.position.copy(CFG.tower);
  grp.name = 'controlTower';
  const M = new Merger();
  const mats = {
    ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep, truss: MAT.truss,
    trussDark: MAT.trussDark, steel: MAT.steel, steelDark: MAT.steelDark,
    neonCyan: MAT.neonCyan, neonCyanSoft: MAT.neonCyanSoft, neonWarm: MAT.neonWarm,
    glass: MAT.glass, deckDark: MAT.deckDark, amber: MAT.amber,
    vermilion: MAT.vermilion, louver: MAT.louver, padMark: MAT.padMark,
  };

  // --- base podium ---
  M.add(chamferedSlab(64, 64, 10, 12, 2), xf([0, 10, 0]), 'ceramicDeep');
  M.add(chamferedSlab(52, 52, 11, 10, 2), xf([0, 21, 0]), 'ceramic');
  // base neon trim
  for (const [y, s] of [[10.4, 65], [21.4, 53]]) {
    M.add(new THREE.TorusGeometry(s * 0.62, 0.4, 6, 4).rotateZ(Math.PI / 4).rotateX(Math.PI / 2).translate(0, y, 0), null, 'neonCyanSoft');
  }

  // --- shaft: tapered, panel-seamed ---
  const SHAFT_H = 150;
  // core
  const core = new THREE.CylinderGeometry(13, 19, SHAFT_H, 8, 1);
  M.add(core, xf([0, 21 + SHAFT_H / 2, 0]), 'ceramic');
  // panel seam rings up the shaft (depth-offset bands)
  for (let y = 34; y < 21 + SHAFT_H - 6; y += 22) {
    const r = 19 - (19 - 13) * ((y - 21) / SHAFT_H);
    const band = new THREE.CylinderGeometry(r + 0.55, r + 0.55, 1.6, 8);
    M.add(band, xf([0, y, 0]), 'ceramicDeep');
    if ((y / 22 | 0) % 3 === 0) {
      const glow = new THREE.CylinderGeometry(r + 0.75, r + 0.75, 0.5, 8);
      M.add(glow, xf([0, y + 1.4, 0]), 'neonCyanSoft');
    }
  }
  // vertical corner fins
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 8;
    const fin = beveledBox(2.2, SHAFT_H - 10, 5, 0.5);
    const rMid = 16.5;
    M.add(fin, xf([Math.cos(a) * rMid, 21 + SHAFT_H / 2, Math.sin(a) * rMid], [0, -a, 0]), 'ceramicDeep');
  }
  // louvered equipment bands
  for (const y of [60, 110]) {
    const r = 19 - (19 - 13) * ((y - 21) / SHAFT_H);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const vent = louverVent(9, 7);
      vent.position.set(Math.cos(a) * (r + 0.6), y, Math.sin(a) * (r + 0.6));
      vent.rotation.y = -a + Math.PI / 2;
      grp.add(vent);
    }
  }

  // --- observation deck ring below cab ---
  const OBS_Y = 21 + SHAFT_H; // 171
  M.add(new THREE.CylinderGeometry(24, 18, 6, 16), xf([0, OBS_Y + 3, 0]), 'ceramicDeep');
  M.addAll(railingGeometries(0.1, { height: 2.4, spacing: 99 }), xf([0, OBS_Y + 6, 0]), 'steel'); // placeholder no-op
  // ring railing as torus rails
  for (const [y, r] of [[OBS_Y + 8.2, 23], [OBS_Y + 6.8, 23]]) {
    M.add(new THREE.TorusGeometry(r, 0.18, 6, 40).rotateX(Math.PI / 2).translate(0, y, 0), null, 'steel');
  }
  M.add(new THREE.TorusGeometry(23.4, 0.35, 6, 48).rotateX(Math.PI / 2).translate(0, OBS_Y + 6.2, 0), null, 'neonCyan');

  // --- control cab (glass, flared, warm interior) ---
  const CAB_Y = OBS_Y + 6;
  const cabGlassMat = patchReveal(new THREE.MeshStandardMaterial({
    color: 0x9fd8e8, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.3,
    side: THREE.DoubleSide, depthWrite: false,
    emissive: 0x2a1c08, emissiveIntensity: 0.8,
  }));
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(20, 16.5, 13, 12, 1, true), cabGlassMat);
  cab.position.y = CAB_Y + 7.5;
  grp.add(cab);
  // cab floor + roof
  M.add(new THREE.CylinderGeometry(21, 21, 2, 12), xf([0, CAB_Y + 1, 0]), 'ceramicDeep');
  M.add(new THREE.CylinderGeometry(17, 21.5, 3.4, 12), xf([0, CAB_Y + 15, 0]), 'ceramic');
  // warm interior ring light (visible through glass)
  M.add(new THREE.CylinderGeometry(18.5, 18.5, 0.8, 12, 1, true), xf([0, CAB_Y + 13.6, 0]), 'neonWarm');
  M.add(new THREE.CylinderGeometry(17.5, 17.5, 0.6, 12, 1, true), xf([0, CAB_Y + 2.6, 0]), 'neonWarm');
  // mullions
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    M.add(new THREE.BoxGeometry(0.5, 13, 0.5).translate(Math.cos(a) * 18.4, CAB_Y + 7.5, Math.sin(a) * 18.4), null, 'steelDark');
  }
  // console ring inside (dark silhouettes)
  M.add(new THREE.CylinderGeometry(15.5, 15.5, 1.6, 12, 1, true), xf([0, CAB_Y + 3.6, 0]), 'trussDark');

  // --- roof: radars, masts, antenna array ---
  const ROOF_Y = CAB_Y + 16.7;
  M.add(new THREE.CylinderGeometry(6, 9, 3, 8), xf([0, ROOF_Y + 1.5, 0]), 'ceramicDeep');
  // main radar (rotates — tagged for animation)
  const radarPivot = new THREE.Group();
  radarPivot.position.set(0, ROOF_Y + 3, 0);
  const radarArm = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 1.2), MAT.steel);
  radarArm.position.y = 2.2;
  const radarDish = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), MAT.hullWhite);
  radarDish.rotation.x = Math.PI / 2.4;
  radarDish.position.set(3.6, 3.4, 0);
  const radarBase = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 2.4, 8), MAT.steelDark);
  radarBase.position.y = 1.2;
  radarPivot.add(radarBase, radarArm, radarDish);
  grp.add(radarPivot);
  // secondary radar
  const radar2 = new THREE.Group();
  radar2.position.set(-5, ROOF_Y + 3, 4);
  const d2 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 12), MAT.hullWhite);
  d2.rotation.x = 0.9; d2.position.y = 1.8;
  radar2.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 2, 6), MAT.steelDark).translateY(1));
  radar2.add(d2);
  grp.add(radar2);
  // antenna masts
  for (const [mx, mz, h] of [[6, -5, 14], [-7, -4, 10], [2, 7, 12]]) {
    M.add(new THREE.CylinderGeometry(0.25, 0.45, h, 6).translate(mx, ROOF_Y + h / 2, mz), null, 'steel');
    M.add(new THREE.SphereGeometry(0.7, 8, 6).translate(mx, ROOF_Y + h + 0.5, mz), null, 'neonVermilion');
  }
  // beacon (blinks — tagged)
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), MAT.neonVermilion);
  beacon.position.set(0, ROOF_Y + 6.5, 0);
  grp.add(beacon);
  M.add(new THREE.CylinderGeometry(0.3, 0.3, 5, 6).translate(0, ROOF_Y + 4, 0), null, 'steel');

  // --- ATC signage on shaft ---
  const sign = signage('CONTROL  ATC-7', 26, 7, { sub: 'CYAN ORBITAL SPACEPORT', accent: '#59e6ff' });
  sign.position.set(0, 95, 19.5);
  grp.add(sign);
  const sign2 = signage('SPACEPORT', 22, 6, { sub: 'HALO SECTOR 7', accent: '#f2c14e' });
  sign2.position.set(0, 45, -19.5);
  sign2.rotation.y = Math.PI;
  grp.add(sign2);

  // --- aviation obstruction lights on observation ring ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    M.add(new THREE.SphereGeometry(0.5, 8, 6).translate(Math.cos(a) * 23, OBS_Y + 9, Math.sin(a) * 23), null, 'neonWarm');
  }

  M.build(mats, grp);
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(grp);

  return {
    group: grp,
    update(t) {
      radarPivot.rotation.y = t * 0.6;
      radar2.rotation.y = -t * 0.9;
      const blink = (Math.sin(t * 2.4) > 0.55) ? 3.4 : 0.25;
      beacon.material = beacon.material; // material shared; scale pulse instead
      const s = 0.8 + 0.5 * Math.max(0, Math.sin(t * 2.4));
      beacon.scale.setScalar(s);
    },
  };
}