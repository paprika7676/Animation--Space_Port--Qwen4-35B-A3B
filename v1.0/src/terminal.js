// ---------------------------------------------------------------------------
// Terminal East — two-story streamlined terminal with glass curtain walls,
// warm banners, gate portal, enclosed glass jet bridge, concourse interior
// (check-in islands, holographic flight displays, café lounge, travelers),
// apron pads with parked shuttles + connecting jet bridges, and the reusable
// shuttle generator.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { CFG, PAL } from './config.js';
import { MAT } from './materials.js';
import { patchReveal } from './reveal.js';
import { revealUniformBlock } from './reveal.js';
import {
  Merger, xf, beveledBox, chamferedSlab, panelWallGeometries,
  railingGeometries, signage, louverVent, barGeo, trussGeometries, landingPad,
  bracketGeometries,
} from './hard.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// --- holographic display material (animated scanlines + data cells) ----------
export function makeHoloMaterial(color = 0x59e6ff, intensity = 1.5) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      ...revealUniformBlock(),
      uColor: { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWP;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uColor; uniform float uIntensity; uniform float uTime;
      uniform float uRevealRadius; uniform vec3 uRevealCenter; uniform float uRevealWidth;
      varying vec2 vUv; varying vec3 vWP;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        // data cells flickering like a flight-display board
        vec2 cell = floor(vUv * vec2(14.0, 7.0));
        float row = floor(uTime * 0.7);
        float c = h21(cell + row * 0.37);
        float cellOn = step(0.35, c);
        float cellBright = 0.35 + 0.65 * h21(cell * 1.7 + floor(uTime * 2.0));
        // scanlines
        float scan = 0.75 + 0.25 * sin(vUv.y * 160.0 - uTime * 6.0);
        // edge fade
        vec2 ef = smoothstep(vec2(0.0), vec2(0.06), vUv) * smoothstep(vec2(1.0), vec2(0.94), vUv);
        float edge = ef.x * ef.y;
        // header bar
        float header = smoothstep(0.86, 0.88, vUv.y) * (1.0 - smoothstep(0.985, 1.0, vUv.y));
        vec3 col = uColor * (cellOn * cellBright * 0.8 + header * 1.4) * scan * uIntensity;
        float flick = 0.92 + 0.08 * sin(uTime * 31.0 + vUv.y * 8.0);
        float alpha = (cellOn * 0.5 + header * 0.9 + 0.08) * edge * flick;
        // reveal: fade in with the wavefront
        float q = uRevealRadius - distance(vWP, uRevealCenter);
        float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
        float rev = smoothstep(0.05, 0.5, s);
        gl_FragColor = vec4(col * rev, alpha * rev);
      }
    `,
  });
}

// ---------------------------------------------------------------------------
// Shuttle generator (parked apron shuttles + traffic reuse)
// ---------------------------------------------------------------------------
export function buildShuttle({ accent = PAL.vermilion, scale = 1, parked = true, neon = PAL.neonCyan } = {}) {
  const g = new THREE.Group();
  const M = new Merger();
  const accentMat = accent === PAL.vermilion ? MAT.vermilion : (accent === PAL.amber ? MAT.amber : MAT.warmYellow);
  const neonMat = neon === PAL.neonCyan ? MAT.neonCyan : MAT.neonAmber;
  const mats = {
    hull: MAT.hullWhite, ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep,
    steel: MAT.steel, steelDark: MAT.steelDark, trussDark: MAT.trussDark,
    accent: accentMat, neon: neonMat, glassDark: MAT.glass, louver: MAT.louver,
  };

  // fuselage along X (nose at -X)
  const body = new THREE.CylinderGeometry(4.4, 4.4, 34, 18, 1);
  body.rotateZ(Math.PI / 2);
  M.add(body, null, 'hull');
  // nose ogive
  const nose = new THREE.SphereGeometry(4.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  nose.scale(2.4, 1, 1);
  nose.rotateZ(Math.PI / 2);
  M.add(nose, xf([-17, 0, 0]), 'hull');
  // tail taper + engines
  const tail = new THREE.CylinderGeometry(4.4, 2.6, 9, 18, 1);
  tail.rotateZ(Math.PI / 2);
  M.add(tail, xf([21.5, 0, 0]), 'hull');
  for (const sz of [-2.4, 2.4]) {
    const eng = new THREE.CylinderGeometry(1.9, 2.2, 4.5, 12);
    eng.rotateZ(Math.PI / 2);
    M.add(eng, xf([25, -0.6, sz]), 'steelDark');
    const glow = new THREE.CylinderGeometry(1.55, 1.55, 0.6, 12);
    glow.rotateZ(Math.PI / 2);
    M.add(glow, xf([27.1, -0.6, sz]), 'neon');
  }
  // accent stripe along fuselage + belly
  M.add(new THREE.BoxGeometry(36, 0.7, 9.2).translate(0, 1.2, 0), null, 'accent');
  M.add(new THREE.BoxGeometry(30, 0.5, 5).translate(2, -4.2, 0), null, 'ceramicDeep');
  // cockpit glass
  const cockpit = new THREE.SphereGeometry(2.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  cockpit.scale(1.8, 0.8, 1);
  M.add(cockpit, xf([-14, 3.1, 0]), 'glassDark');
  // delta wings (extruded swept triangles)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(14, -16);
  wingShape.lineTo(17, -16);
  wingShape.lineTo(6, 0);
  wingShape.closePath();
  for (const s of [-1, 1]) {
    const wg = new THREE.ExtrudeGeometry(wingShape, { depth: 1.1, bevelEnabled: false });
    wg.rotateX(Math.PI / 2);
    if (s < 0) wg.scale(1, 1, -1);
    M.add(wg, xf([2, -1.4, s * 3.6], [0, 0, 0]), 'ceramic');
    // wing neon tip
    M.add(barGeo(V(16, -1.2, s * 19.4), V(16.6, -0.6, s * 19.8), 0.3), null, 'neon');
  }
  // tail fin (accent) + dorsal
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(9, 0); finShape.lineTo(13, 9.5); finShape.lineTo(7, 9.5);
  finShape.closePath();
  const fin = new THREE.ExtrudeGeometry(finShape, { depth: 0.9, bevelEnabled: false });
  M.add(fin, xf([16, 3.4, -0.45]), 'accent');
  M.add(barGeo(V(23, 12.9, 0), V(29.2, 12.9, 0), 0.28), null, 'neon');
  const dfin = new THREE.ExtrudeGeometry(finShape, { depth: 0.7, bevelEnabled: false });
  dfin.scale(0.5, 0.5, 0.5);
  M.add(dfin, xf([10, 4.2, -0.35]), 'ceramicDeep');
  // ventral fins
  for (const s of [-1, 1]) {
    const vf = new THREE.ExtrudeGeometry(finShape, { depth: 0.6, bevelEnabled: false });
    vf.scale(0.4, 0.4, 0.4);
    vf.rotateX(s * Math.PI / 2);
    M.add(vf, xf([19, -3.4, s * 2.6]), 'ceramicDeep');
  }
  // landing gear
  if (parked) {
    const gearAt = [[-12, 0], [6, -3.4], [6, 3.4]];
    for (const [gx, gz] of gearAt) {
      M.add(new THREE.CylinderGeometry(0.45, 0.55, 4.6, 8).translate(gx, -6.4, gz), null, 'steel');
      M.add(new THREE.CylinderGeometry(1.5, 1.7, 0.8, 10).translate(gx, -8.6, gz), null, 'steelDark');
    }
  }
  // hull detail: panel seams + vents + door
  M.addAll(panelWallGeometries(20, 6, { panel: 5, gap: 0.2, depth: 0.3, jitter: 0.06, cols: 5, rows: 2 }),
    xf([-2, 0, 4.45], [0, 0, 0]), 'ceramicDeep');
  M.add(beveledBox(3.2, 5.4, 0.6, 0.15), xf([-8, 0.4, 4.5]), 'steelDark'); // door
  M.add(new THREE.BoxGeometry(3.6, 0.3, 0.3).translate(-8, 3.3, 4.6), null, 'neon');
  // dorsal spine antenna
  M.add(new THREE.BoxGeometry(8, 0.4, 0.8).translate(-2, 4.6, 0), null, 'steelDark');

  M.build(mats, g);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.scale.setScalar(scale);
  return g;
}

// --- enclosed jet bridge segment (glass tube + rings + floor + pylons) --------
function buildJetBridge(len, { radius = 7, pylons = true } = {}) {
  const g = new THREE.Group();
  const M = new Merger();
  const mats = {
    glass: MAT.glass, steel: MAT.steel, steelDark: MAT.steelDark,
    deckDark: MAT.deckDark, neonCyanSoft: MAT.neonCyanSoft, neonWarm: MAT.neonWarm,
    ceramic: MAT.ceramic, truss: MAT.truss,
  };
  // glass tube along X
  const tube = new THREE.CylinderGeometry(radius, radius, len, 18, 1, true);
  tube.rotateZ(Math.PI / 2);
  const tubeMesh = new THREE.Mesh(tube, MAT.glass);
  tubeMesh.renderOrder = 5;
  g.add(tubeMesh);
  // structural rings
  const n = Math.max(2, Math.round(len / 13));
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (i / n) * len;
    M.add(new THREE.TorusGeometry(radius + 0.25, 0.42, 8, 20).rotateY(Math.PI / 2).translate(x, 0, 0), null, 'steel');
  }
  // floor slab + edges (camera walks above)
  M.add(new THREE.BoxGeometry(len, 0.7, radius * 1.5).translate(0, -radius * 0.62, 0), null, 'ceramicDeep');
  for (const s of [-1, 1]) {
    M.add(barGeo(V(-len / 2, -radius * 0.62 + 0.5, s * radius * 0.7), V(len / 2, -radius * 0.62 + 0.5, s * radius * 0.7), 0.22, 0.22), null, 'steel');
    M.add(barGeo(V(-len / 2, -radius * 0.62 + 0.2, s * radius * 0.55), V(len / 2, -radius * 0.62 + 0.2, s * radius * 0.55), 0.25, 0.25), null, 'neonCyanSoft');
  }
  // ceiling spine light
  M.add(barGeo(V(-len / 2, radius * 0.8, 0), V(len / 2, radius * 0.8, 0), 0.3, 0.5), null, 'neonWarm');
  // end frames
  for (const s of [-1, 1]) {
    M.add(new THREE.TorusGeometry(radius + 0.5, 0.7, 8, 20).rotateY(Math.PI / 2).translate(s * len / 2, 0, 0), null, 'ceramic');
  }
  // support pylons from ground
  if (pylons) {
    const px = [-len * 0.28, len * 0.28];
    for (const x of px) {
      M.addAll(trussGeometries(radius * 2.6, 3, 3, 3, { chord: 0.35, post: 0.28, brace: 0.22 }),
        xf([x, -radius - 8, 0], [0, 0, Math.PI / 2]), 'truss');
      M.add(beveledBox(5, 1.6, 5, 0.3), xf([x, -radius - 0.4, 0]), 'steelDark');
    }
  }
  M.build(mats, g);
  g.traverse(o => { if (o.isMesh && o.material !== MAT.glass) { o.castShadow = true; } });
  return g;
}

// ---------------------------------------------------------------------------
// Main terminal builder
// ---------------------------------------------------------------------------
export function buildTerminal(scene) {
  const grp = new THREE.Group();
  grp.position.set(CFG.terminal.x, 0, CFG.terminal.z);
  grp.name = 'terminal';
  // local frame: terminal center at (0,0,0); west facade at x = -30 (world 300)
  const M = new Merger();
  const mats = {
    ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep, ceramicWarm: MAT.ceramicWarm,
    hullWhite: MAT.hullWhite, truss: MAT.truss, trussDark: MAT.trussDark,
    steel: MAT.steel, steelDark: MAT.steelDark, deckDark: MAT.deckDark,
    neonCyan: MAT.neonCyan, neonCyanSoft: MAT.neonCyanSoft, neonWarm: MAT.neonWarm,
    neonAmber: MAT.neonAmber, amber: MAT.amber, vermilion: MAT.vermilion,
    warmYellow: MAT.warmYellow, glass: MAT.glass, glassWarm: MAT.glassWarm,
    windowWarm: MAT.windowWarm, windowCool: MAT.windowCool, louver: MAT.louver,
    hazard: MAT.hazard, padMark: MAT.padMark,
  };

  const W = 200, D = 220, H1 = 17; // footprint, ground-floor height
  const HX = W / 2, HZ = D / 2;

  // --- walls: south/north/east as panel walls; west = glass curtain ---
  // south wall (z = -HZ)
  M.addAll(panelWallGeometries(W, H1 * 2, { panel: 10, gap: 0.35, depth: 1.2, jitter: 0.25 }),
    xf([0, H1, -HZ], [0, Math.PI, 0]), 'ceramic');
  // north wall
  M.addAll(panelWallGeometries(W, H1 * 2, { panel: 10, gap: 0.35, depth: 1.2, jitter: 0.25 }),
    xf([0, H1, HZ]), 'ceramic');
  // east wall (service side)
  M.addAll(panelWallGeometries(D, H1 * 2, { panel: 10, gap: 0.35, depth: 1.2, jitter: 0.25 }),
    xf([HX, H1, 0], [0, Math.PI / 2, 0]), 'ceramicDeep');
  // spandrel bands (ceramicDeep) between floors on S/N walls
  for (const s of [-1, 1]) {
    M.add(new THREE.BoxGeometry(W, 2.2, 1.6).translate(0, H1 + 1.1, s * HZ), null, 'ceramicDeep');
    M.add(new THREE.BoxGeometry(W, 0.5, 0.5).translate(0, H1 + 2.4, s * (HZ + 0.4)), null, 'neonCyanSoft');
  }
  // upper-level window bands on S/N walls (warm interiors)
  for (const s of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.PlaneGeometry(W - 20, 8), MAT.windowWarm);
    band.position.set(0, H1 + 7.5, s * (HZ + 0.7));
    band.rotation.y = s < 0 ? Math.PI : 0;
    grp.add(band);
    // mullions over band (depth offset)
    for (let x = -HX + 12; x <= HX - 12; x += 12) {
      M.add(new THREE.BoxGeometry(0.5, 8.4, 0.5).translate(x, H1 + 7.5, s * (HZ + 1.0)), null, 'steelDark');
    }
  }
  // east wall service windows (cool light)
  {
    const band = new THREE.Mesh(new THREE.PlaneGeometry(D - 40, 6), MAT.windowCool);
    band.position.set(HX + 0.7, H1 + 8, 0);
    band.rotation.y = -Math.PI / 2;
    grp.add(band);
  }

  // --- west glass curtain wall (x = -HX) with entrance opening at z≈0 ---
  const cwZ0 = -HZ + 8, cwZ1 = HZ - 8;
  // glass panes (depth-offset from mullions)
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(cwZ1 - cwZ0, H1 * 2 - 4), MAT.glass);
  curtain.rotation.y = Math.PI / 2;
  curtain.position.set(-HX - 0.4, H1, 0);
  curtain.renderOrder = 4;
  grp.add(curtain);
  // warm interior glow plane behind glass (concourse light spill)
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(cwZ1 - cwZ0 - 6, H1 * 2 - 10), MAT.windowWarm);
  glowPlane.rotation.y = -Math.PI / 2;
  glowPlane.position.set(-HX + 6, H1, 0);
  grp.add(glowPlane);
  // mullion grid
  for (let z = cwZ0; z <= cwZ1; z += 9) {
    if (Math.abs(z) < 13) continue; // entrance opening
    M.add(new THREE.BoxGeometry(0.7, H1 * 2 - 2, 0.7).translate(-HX - 0.9, H1, z), null, 'steel');
  }
  for (let y = 4; y <= H1 * 2 - 2; y += 7.5) {
    M.add(new THREE.BoxGeometry(0.6, 0.6, cwZ1 - cwZ0).translate(-HX - 0.9, y, 0), null, 'steel');
  }
  // entrance frame (opening z -12..12, two levels)
  M.add(beveledBox(3, H1 * 2 + 3, 3, 0.4), xf([-HX - 1, H1, -13.5]), 'ceramicDeep');
  M.add(beveledBox(3, H1 * 2 + 3, 3, 0.4), xf([-HX - 1, H1, 13.5]), 'ceramicDeep');
  M.add(beveledBox(3, 3, 30, 0.4), xf([-HX - 1, H1 * 2 + 1.5, 0]), 'ceramicDeep');
  M.add(barGeo(V(-HX - 2.6, H1 * 2 + 3.2, -15), V(-HX - 2.6, H1 * 2 + 3.2, 15), 0.4), null, 'neonCyan');
  // open door leaves (slid aside)
  M.add(new THREE.BoxGeometry(0.5, H1 - 2, 6).translate(-HX - 0.2, (H1 - 2) / 2, -16), null, 'glass');
  M.add(new THREE.BoxGeometry(0.5, H1 - 2, 6).translate(-HX - 0.2, (H1 - 2) / 2, 16), null, 'glass');

  // --- barrel-vault roof (streamlined) ---
  {
    const arch = new THREE.Shape();
    arch.moveTo(-HZ - 4, 0);
    arch.quadraticCurveTo(0, 26, HZ + 4, 0);
    arch.lineTo(HZ + 4, -3);
    arch.quadraticCurveTo(0, 23, -HZ - 4, -3);
    arch.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(arch, { depth: W + 8, bevelEnabled: false, curveSegments: 18 });
    roofGeo.rotateY(Math.PI / 2); // extrude along X
    roofGeo.translate(-(W + 8) / 2, H1 * 2 + 2, 0);
    const roof = new THREE.Mesh(roofGeo, MAT.ceramic);
    roof.castShadow = true;
    grp.add(roof);
    // skylight ridge strip along the apex (emissive glass, depth offset above shell)
    const sky = new THREE.Mesh(new THREE.BoxGeometry(W - 30, 0.8, 8), MAT.glassWarm);
    sky.position.set(0, H1 * 2 + 28.8, 0);
    grp.add(sky);
    M.add(barGeo(V(-(W / 2 - 16), H1 * 2 + 28.4, -4.4), V(W / 2 - 16, H1 * 2 + 28.4, -4.4), 0.35), null, 'neonWarm');
    M.add(barGeo(V(-(W / 2 - 16), H1 * 2 + 28.4, 4.4), V(W / 2 - 16, H1 * 2 + 28.4, 4.4), 0.35), null, 'neonWarm');
    // roof ribs
    for (let x = -W / 2 + 14; x <= W / 2 - 14; x += 24) {
      const ribShape = new THREE.Shape();
      ribShape.moveTo(-HZ - 4, 0);
      ribShape.quadraticCurveTo(0, 27.5, HZ + 4, 0);
      const rib = new THREE.ExtrudeGeometry(ribShape, { depth: 1.2, bevelEnabled: false, curveSegments: 14 });
      rib.rotateY(Math.PI / 2);
      M.add(rib, xf([x, H1 * 2 + 2, 0]), 'ceramicDeep');
    }
    // rooftop HVAC + vents
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) {
      const x = (rnd() - 0.5) * (W - 50), z = (rnd() - 0.5) * (D - 70);
      if (Math.abs(z) < 14) continue;
      const yRoof = H1 * 2 + 2 + 24 * Math.sqrt(Math.max(0, 1 - (z / (HZ + 4)) ** 2)) * 0.9;
      M.add(beveledBox(6 + rnd() * 6, 3 + rnd() * 3, 6 + rnd() * 5, 0.4), xf([x, yRoof + 1.5, z]), 'ceramicDeep');
    }
  }

  // --- warm banners on the west facade ---
  const bannerColors = [PAL.vermilion, PAL.amber, PAL.warmYellow, 0xc46a4a];
  for (let i = 0; i < 8; i++) {
    const z = -HZ + 22 + i * ((D - 44) / 7);
    if (Math.abs(z) < 18) continue;
    const col = bannerColors[i % bannerColors.length];
    const bMat = patchReveal(new THREE.MeshStandardMaterial({
      color: col, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide,
      emissive: col, emissiveIntensity: 0.18,
    }));
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(5, 16), bMat);
    banner.rotation.y = Math.PI / 2;
    banner.position.set(-HX - 2.4, H1 + 4, z);
    grp.add(banner);
    M.add(barGeo(V(-HX - 2.4, H1 + 12.4, z - 2.6), V(-HX - 2.4, H1 + 12.4, z + 2.6), 0.2), null, 'steelDark');
  }

  // --- interior: floor, mezzanines, columns ---
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 6, D - 6), MAT.deckTop);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.12;
  floor.receiveShadow = true;
  grp.add(floor);
  // floor guide lines toward entrance + warm axis strips
  for (const z of [-6, 6]) {
    M.add(new THREE.BoxGeometry(W - 20, 0.1, 0.5).translate(0, 0.2, z), null, 'padMark');
  }
  for (const z of [-11, 11]) {
    M.add(new THREE.BoxGeometry(W - 24, 0.14, 0.4).translate(0, 0.24, z), null, 'neonWarm');
  }
  // warm interior point lights (concourse glow)
  for (const [lx, ly, lz] of [[-46, 15, 0], [6, 13, -34], [6, 13, 34], [62, 12, -66], [62, 12, 60]]) {
    const pl = new THREE.PointLight(0xffc27a, 620, 150, 2);
    pl.position.set(lx, ly, lz);
    grp.add(pl);
  }
  // mezzanine slabs (north/south edges, atrium open in the middle)
  for (const s of [-1, 1]) {
    const mz0 = s < 0 ? -HZ + 4 : 26;
    const mz1 = s < 0 ? -26 : HZ - 4;
    const mw = mz1 - mz0;
    M.add(new THREE.BoxGeometry(W - 10, 1.8, mw).translate(0, H1, (mz0 + mz1) / 2), null, 'ceramicDeep');
    // mezzanine edge neon + railing + warm under-glow over the atrium
    M.add(barGeo(V(-(W / 2 - 6), H1 + 1.2, s * 26), V(W / 2 - 6, H1 + 1.2, s * 26), 0.35), null, 'neonCyanSoft');
    M.add(barGeo(V(-(W / 2 - 8), H1 - 0.7, s * 23), V(W / 2 - 8, H1 - 0.7, s * 23), 0.45), null, 'neonWarm');
    M.addAll(railingGeometries(W - 12, { height: 2.2, spacing: 4 }),
      xf([0, H1 + 0.9, s * 25.4], [0, s < 0 ? 0 : Math.PI, 0]), 'steel');
    // mezzanine support columns
    for (let x = -HX + 24; x <= HX - 24; x += 42) {
      M.add(new THREE.CylinderGeometry(1.1, 1.3, H1, 10).translate(x, H1 / 2, s * 40), null, 'ceramic');
      M.add(new THREE.TorusGeometry(1.5, 0.22, 6, 14).rotateX(Math.PI / 2).translate(x, H1 - 2, s * 40), null, 'neonCyanSoft');
    }
  }
  // atrium columns (avoiding the camera axis z≈0±12)
  for (const x of [-HX + 30, -30, 30, HX - 30]) {
    for (const z of [-46, 46]) {
      M.add(new THREE.CylinderGeometry(1.6, 2, H1 * 2, 12).translate(x, H1, z), null, 'ceramic');
      M.add(new THREE.TorusGeometry(2.2, 0.25, 6, 16).rotateX(Math.PI / 2).translate(x, H1 * 2 - 3, z), null, 'neonCyanSoft');
      M.addAll(bracketGeometries(3, 0.4), xf([x, H1 * 2 - 6, z]), 'steelDark');
    }
  }

  // --- check-in islands ---
  for (const [iz, label] of [[-14, 'CHECK-IN 12'], [14, 'CHECK-IN 13']]) {
    // counters
    M.add(beveledBox(56, 3.4, 7, 0.5), xf([10, 1.7, iz]), 'ceramic');
    M.add(beveledBox(56, 0.8, 7.6, 0.2), xf([10, 3.8, iz]), 'ceramicDeep');
    M.add(barGeo(V(-17, 4.3, iz - 3.4), V(37, 4.3, iz - 3.4), 0.3), null, 'neonCyanSoft');
    // counter under-glow
    M.add(barGeo(V(-17, 0.45, iz - 3.8), V(37, 0.45, iz - 3.8), 0.3), null, 'neonWarm');
    M.add(barGeo(V(-17, 0.45, iz + 3.8), V(37, 0.45, iz + 3.8), 0.3), null, 'neonWarm');
    // kiosks
    for (let k = 0; k < 4; k++) {
      const kx = -12 + k * 14;
      M.add(beveledBox(2.4, 4.6, 1.6, 0.3), xf([kx, 2.3, iz + (iz < 0 ? -6 : 6)]), 'steelDark');
      M.add(new THREE.BoxGeometry(2, 1.4, 0.2).translate(kx, 3.6, iz + (iz < 0 ? -6.9 : 6.9)), null, 'neonCyanSoft');
    }
    // island sign
    const sgn = signage(label, 18, 4.4, { accent: '#f2c14e', fg: '#fff3d9' });
    sgn.position.set(10, 9.5, iz);
    grp.add(sgn);
    M.add(barGeo(V(-16, 4.2, iz), V(-16, 9.5, iz), 0.25), null, 'steel');
    M.add(barGeo(V(36, 4.2, iz), V(36, 9.5, iz), 0.25), null, 'steel');
  }

  // --- holographic flight displays (offset from the camera axis, above islands) ---
  const holoMat = makeHoloMaterial(0x59e6ff, 0.95);
  for (const [hx, hz, w, h] of [[-24, -16, 14, 7], [10, 18, 18, 8], [42, -16, 14, 7]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), holoMat);
    panel.position.set(hx, H1 + 11, hz);
    panel.rotation.y = Math.PI / 2; // face west (toward arriving camera)
    grp.add(panel);
    // frame
    M.add(barGeo(V(hx, H1 + 11 - h / 2 - 0.3, hz - w / 2), V(hx, H1 + 11 - h / 2 - 0.3, hz + w / 2), 0.25), null, 'steelDark');
    // suspension rods to roof
    M.add(barGeo(V(hx, H1 + 11 + h / 2, hz - w / 2 + 1), V(hx, H1 * 2 + 20, hz - w / 2 + 1), 0.18), null, 'steel');
    M.add(barGeo(V(hx, H1 + 11 + h / 2, hz + w / 2 - 1), V(hx, H1 * 2 + 20, hz + w / 2 - 1), 0.18), null, 'steel');
  }
  // departures wall board (east interior wall)
  const depBoard = new THREE.Mesh(new THREE.PlaneGeometry(60, 14), makeHoloMaterial(0xf2c14e, 1.2));
  depBoard.position.set(HX - 3.5, H1 + 9, 0);
  depBoard.rotation.y = -Math.PI / 2;
  grp.add(depBoard);

  // --- café lounge (north corner, near the camera's concourse exit path) ---
  {
    const cx = HX - 34, cz = -(HZ - 40);
    // warm floor patch
    const patch = new THREE.Mesh(new THREE.CircleGeometry(20, 28), patchReveal(new THREE.MeshStandardMaterial({
      color: 0x4a3826, roughness: 0.85, metalness:0.05, emissive: 0x2a1a08, emissiveIntensity: 0.35,
    })));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(cx, 0.18, cz);
    grp.add(patch);
    // tables + parasols
    let seed = 31;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2, r = 5 + rnd() * 12;
      const tx = cx + Math.cos(a) * r, tz = cz + Math.sin(a) * r;
      M.add(new THREE.CylinderGeometry(0.3, 0.4, 2.6, 8).translate(tx, 1.3, tz), null, 'steelDark');
      M.add(new THREE.CylinderGeometry(2.2, 2.2, 0.3, 14).translate(tx, 2.7, tz), null, 'ceramicWarm');
      // parasol canopy (warm accent)
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(3, 1.6, 8), i % 2 ? MAT.amber : MAT.vermilion);
      canopy.position.set(tx, 5.4, tz);
      grp.add(canopy);
      M.add(new THREE.CylinderGeometry(0.12, 0.12, 3, 6).translate(tx, 4.2, tz), null, 'steel');
    }
    // bar counter
    M.add(beveledBox(16, 3.6, 4, 0.4), xf([cx - 14, 1.8, cz + 12], [0, 0.5, 0]), 'ceramicDeep');
    M.add(barGeo(V(cx - 21, 4, cz + 9), V(cx - 7, 4, cz + 15), 0.3), null, 'neonWarm');
    // café sign
    const csign = signage('CAFÉ  HALO', 12, 3.6, { accent: '#ffc27a', fg: '#ffe9c9', bg: '#1a1008' });
    csign.position.set(cx - 10, 8, cz + 16);
    csign.rotation.y = -0.9;
    grp.add(csign);
  }

  // --- ceiling light strips over the atrium ---
  for (const z of [-30, 0, 30]) {
    M.add(barGeo(V(-HX + 14, H1 * 2 - 1.5, z), V(HX - 14, H1 * 2 - 1.5, z), 0.5, 0.8), null, 'neonWarm');
  }

  // --- terminal signage ---
  const roofSign = signage('TERMINAL EAST', 56, 12, { sub: 'CYAN ORBITAL SPACEPORT — GATES 10–24', accent: '#59e6ff' });
  roofSign.position.set(-HX - 1.6, H1 * 2 + 7, 0);
  roofSign.rotation.y = -Math.PI / 2;
  grp.add(roofSign);
  const gateSign = signage('GATE 12 → 24', 24, 6, { accent: '#f2c14e' });
  gateSign.position.set(-HX - 2.8, H1 + 8, -30);
  gateSign.rotation.y = -Math.PI / 2;
  grp.add(gateSign);

  M.build(mats, grp);
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(grp);

  // --- gate portal (world space, on the taxiway axis) ---
  const portal = new THREE.Group();
  portal.position.copy(CFG.gatePortal);
  const PM = new Merger();
  const pmats = {
    ceramic: MAT.ceramic, ceramicDeep: MAT.ceramicDeep, truss: MAT.truss,
    steel: MAT.steel, steelDark: MAT.steelDark, neonCyan: MAT.neonCyan,
    neonCyanSoft: MAT.neonCyanSoft, hazard: MAT.hazard, amber: MAT.amber,
  };
  for (const s of [-1, 1]) {
    PM.add(beveledBox(7, 24, 7, 0.8), xf([0, 12, s * 19]), 'ceramic');
    PM.add(beveledBox(9, 3, 9, 0.5), xf([0, 1.5, s * 19]), 'ceramicDeep');
    PM.add(barGeo(V(-3.8, 2, s * 19), V(-3.8, 22, s * 19), 0.4), null, 'neonCyanSoft');
    PM.add(barGeo(V(3.8, 2, s * 19), V(3.8, 22, s * 19), 0.4), null, 'neonCyanSoft');
    // hazard base stripes
    PM.add(new THREE.BoxGeometry(9.4, 0.3, 9.4).translate(0, 3.1, s * 19), null, 'hazard');
  }
  PM.add(beveledBox(8, 7, 46, 0.8), xf([0, 25.5, 0]), 'ceramicDeep');
  PM.add(barGeo(V(-4.3, 22.4, -22), V(-4.3, 22.4, 22), 0.5), null, 'neonCyan');
  PM.add(barGeo(V(4.3, 22.4, -22), V(4.3, 22.4, 22), 0.5), null, 'neonCyan');
  // scanner sweep bar (animated via userData)
  const scanner = new THREE.Mesh(new THREE.BoxGeometry(0.6, 18, 1.2), MAT.neonCyan);
  scanner.position.set(0, 12, -18);
  portal.add(scanner);
  PM.build(pmats, portal);
  portal.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(portal);
  const pSign = signage('GATE PORTAL 04', 26, 6.5, { sub: 'TERMINAL EAST →', accent: '#59e6ff' });
  pSign.position.set(-4.6, 25.5, 0);
  pSign.rotation.y = -Math.PI / 2;
  portal.add(pSign);

  // --- main jet bridge: portal → terminal upper entrance ---
  const jb = buildJetBridge(112, { radius: 7, pylons: true });
  jb.position.set(256, 23, CFG.terminal.z);
  scene.add(jb);
  // terminal-side entrance collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 6, 16, 1, true), MAT.ceramicDeep);
  collar.rotation.z = Math.PI / 2;
  collar.position.set(CFG.terminal.x - 32, 23, CFG.terminal.z);
  scene.add(collar);

  // --- apron shuttles + their jet bridges ---
  const shuttleSpots = [
    { pos: [235, -75], rot: 0.35, accent: PAL.vermilion, bridgeZ: -75 },
    { pos: [235, 150], rot: -0.3, accent: PAL.amber, bridgeZ: 150 },
  ];
  for (const sp of shuttleSpots) {
    const sh = buildShuttle({ accent: sp.accent, scale: 1.15, parked: true });
    sh.position.set(sp.pos[0], 9.6, sp.pos[1]);
    sh.rotation.y = sp.rot + Math.PI; // nose facing west-ish
    scene.add(sh);
    // connecting jet bridge from terminal west facade to shuttle door
    const from = V(CFG.terminal.x - 30, 12, sp.bridgeZ);
    const to = V(sp.pos[0] + 14, 10, sp.pos[1] + (sp.bridgeZ > 0 ? -10 : 10));
    const d = V(0, 0, 0).subVectors(to, from);
    const len = d.length();
    const ang = Math.atan2(d.x, d.z);
    const br = buildJetBridge(len, { radius: 4.6, pylons: true });
    br.position.copy(V(0, 0, 0).addVectors(from, to).multiplyScalar(0.5));
    br.rotation.y = ang - Math.PI / 2;
    // tilt slightly to match heights
    br.rotation.z = Math.atan2(to.y - from.y, Math.hypot(d.x, d.z));
    scene.add(br);
  }

  // animated bits
  return {
    group: grp,
    update(t) {
      // scanner sweep across the portal
      scanner.position.z = Math.sin(t * 0.8) * 17;
    },
  };
}