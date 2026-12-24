// ---------------------------------------------------------------------------
// Cyan Orbital Spaceport — global configuration, palette and shared state.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

export const CFG = {
  // --- world layout anchors (Y up, north = -Z, east = +X) ---
  plaza:        new THREE.Vector3(0, 0, 0),
  tower:        new THREE.Vector3(-20, 0, -210),   // control tower, north-central deck
  terminal:     new THREE.Vector3(330, 0, 40),     // two-story terminal, east
  gatePortal:   new THREE.Vector3(196, 0, 40),     // terminal gate portal on taxiway axis
  jetBridgeMid: new THREE.Vector3(262, 26, 40),    // enclosed glass jet bridge midpoint
  maglevY:      64,                                 // elevated maglev deck height (north)
  skynet:       new THREE.Vector3(150, 0, 640),    // SkyNet EM launch array center (south)
  rocket:       new THREE.Vector3(-40, 0, 585),    // heavy-lift launch vehicle (south)
  drydockArch:  new THREE.Vector3(-620, 0, 60),    // west giant drydock arch
  spire:        new THREE.Vector3(760, 0, -140),   // east supertall research spire
  energyCluster:new THREE.Vector3(-430, 0, 430),   // SW energy-research towers + fusion plant
  gasGiant:     new THREE.Vector3(-260, 430, -4300),
  sunDir:       new THREE.Vector3(0.55, 0.42, 0.42).normalize(),

  // --- reveal wavefront ---
  reveal: {
    center:   new THREE.Vector3(0, 30, 0),  // plaza
    maxRadius: 9200,                       // beyond sky dome radius
    duration: 27.0,                        // seconds for full sweep
    curveExp: 1.85,                        // radius(t) = maxR * (t/T)^exp  (accelerating sweep)
    bandWidth: 420,                        // world-space width of the stage transition band
    edgeGlow: 1.0,
  },

  // --- cinematic timing ---
  cinema: {
    duration: 88.0,      // total one-shot length (s)
    settleFade: 6.0,     // fade-to-free-look blend at the end
  },

  // --- camera ---
  fov: { start: 46, mid: 55, end: 42 },
};

// Palette — "unified base, selective accents"
export const PAL = {
  ceramic:      0xdfe9ec,  // glacier cyan-white ceramic armor
  ceramicWarm:  0xe8ecea,
  ceramicDeep:  0xb9c9cf,
  truss:        0x39474d,  // dark teal-gray exposed trusses
  trussDark:    0x232e33,
  steel:        0x6a7a80,
  steelDark:    0x3a464c,
  hullWhite:    0xeef2f3,  // giant white segmented structures
  neonCyan:     0x59e6ff,  // crisp cyan neon
  neonCyanDeep: 0x1fb6d8,
  warmLight:    0xffc27a,  // warm interior light
  warmSoft:     0xffd9a0,
  amber:        0xe8a33d,  // industrial amber accents
  vermilion:    0xd4553a,  // vermilion accents
  warmYellow:   0xf2c14e,  // warm yellow accents
  glassTint:    0x9fd8e8,
  deckTop:      0x8fa3ab,  // deck plating (cool gray-teal)
  deckDark:     0x54666e,
  padMark:      0xcfe3ea,
  glowTeal:     0x2e6f7d,
  rockDark:     0x11181d,
  gold1:        0xf5d9a0,
  gold2:        0xd9a55e,
  gold3:        0x8a5a30,
  goldBand:     0xf7e7c4,
};

// Shared reveal uniforms — one source of truth, referenced by every material.
export const Reveal = {
  uRevealRadius: { value: -600 },
  uRevealCenter: { value: CFG.reveal.center.clone() },
  uRevealWidth:  { value: CFG.reveal.bandWidth },
  uEdgeGlow:     { value: CFG.reveal.edgeGlow },
  uTime:         { value: 0 },
};

export function revealRadiusAt(t) {
  const R = CFG.reveal;
  const x = Math.min(Math.max(t / R.duration, 0), 1);
  return -600 + (R.maxRadius + 600) * Math.pow(x, R.curveExp);
}

// Global animation clock helpers (shared by every animated system).
export const Clock = { t: 0, dt: 0 };

export const tmpV = new THREE.Vector3();
export const tmpV2 = new THREE.Vector3();
export const tmpM = new THREE.Matrix4();
export const tmpQ = new THREE.Quaternion();
export const tmpE = new THREE.Euler();
export const tmpS = new THREE.Vector3(1, 1, 1);
export const tmpC = new THREE.Color();