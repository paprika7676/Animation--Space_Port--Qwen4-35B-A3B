// ---------------------------------------------------------------------------
// Unified material library + procedural canvas textures (panels, seams,
// signage, windows). All textures get mipmaps + anisotropic filtering.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { PAL } from './config.js';
import { patchReveal } from './reveal.js';

let MAX_ANISO = 4;
export function setAnisotropy(v) { MAX_ANISO = Math.max(1, v | 0); }

function finishTexture(tex, { srgb = true, repeat = null } = {}) {
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = MAX_ANISO;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (repeat) tex.repeat.set(repeat[0], repeat[1]);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// --- procedural panel/seam texture ------------------------------------------
export function makePanelTexture({ base = '#dfe9ec', seam = '#9fb2b8', cell = 128, grime = 0.06, bolts = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);

  // subtle large-scale tonal variation
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 40 + Math.random() * 150;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.02 + Math.random() * 0.05;
    grd.addColorStop(0, Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(40,60,70,${a})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // panel grid seams
  g.strokeStyle = seam;
  const step = cell;
  g.lineWidth = 2;
  for (let x = 0; x <= 512; x += step) {
    g.globalAlpha = 0.55 + Math.random() * 0.3;
    g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, 512); g.stroke();
  }
  for (let y = 0; y <= 512; y += step) {
    g.globalAlpha = 0.55 + Math.random() * 0.3;
    g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(512, y + 0.5); g.stroke();
  }
  // secondary fine seams
  g.lineWidth = 1;
  g.globalAlpha = 0.28;
  for (let x = step / 2; x <= 512; x += step) {
    g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, 512); g.stroke();
  }
  g.globalAlpha = 1;

  // bolts at panel corners
  if (bolts) {
    g.fillStyle = 'rgba(70,85,92,0.55)';
    for (let x = 0; x <= 512; x += step) {
      for (let y = 0; y <= 512; y += step) {
        for (const [ox, oy] of [[8, 8], [step - 8, 8], [8, step - 8], [step - 8, step - 8]]) {
          g.beginPath(); g.arc(x + ox, y + oy, 1.6, 0, Math.PI * 2); g.fill();
        }
      }
    }
  }

  // grime streaks
  if (grime > 0) {
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * 512;
      g.globalAlpha = grime * Math.random();
      g.fillStyle = '#3a4a52';
      g.fillRect(x, Math.random() * 512, 1 + Math.random() * 3, 20 + Math.random() * 120);
    }
    g.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  return finishTexture(tex, { srgb: true });
}

// --- louvered vent texture ---------------------------------------------------
export function makeLouverTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2c383e';
  g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 10) {
    g.fillStyle = '#141c20';
    g.fillRect(0, y, 128, 4);
    g.fillStyle = '#4a5a62';
    g.fillRect(0, y + 4, 128, 2);
  }
  return finishTexture(new THREE.CanvasTexture(c), { srgb: true });
}

// --- window band texture (emissive interior light through windows) -----------
export function makeWindowTexture({ warm = true, cols = 8, rows = 4 } = {}) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a1216';
  g.fillRect(0, 0, 256, 128);
  const cw = 256 / cols, ch = 128 / rows;
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      if (Math.random() < 0.22) continue; // dark window
      const px = x * cw + 2, py = y * ch + 2, pw = cw - 4, ph = ch - 4;
      const warmMix = Math.random();
      let col;
      if (warm) {
        col = warmMix < 0.7 ? '#ffcf92' : (warmMix < 0.9 ? '#ffe6bd' : '#9adfe8');
      } else {
        col = warmMix < 0.6 ? '#bfeef8' : '#7fd8ea';
      }
      g.fillStyle = col;
      g.globalAlpha = 0.75 + Math.random() * 0.25;
      g.fillRect(px, py, pw, ph);
      // interior hint: slightly darker band at bottom (furniture/people)
      g.globalAlpha = 0.25;
      g.fillStyle = '#30281c';
      g.fillRect(px, py + ph * 0.62, pw, ph * 0.38);
    }
  }
  g.globalAlpha = 1;
  return finishTexture(new THREE.CanvasTexture(c), { srgb: true });
}

// --- signage texture (canvas-drawn text / glyphs) -----------------------------
export function makeSignTexture(text, { fg = '#aef0ff', bg = '#0a161c', accent = '#59e6ff', w = 512, h = 128, sub = null } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // frame
  g.strokeStyle = accent;
  g.globalAlpha = 0.65;
  g.lineWidth = 3;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.globalAlpha = 1;
  // tick marks
  g.fillStyle = accent;
  for (let x = 16; x < w - 16; x += 24) {
    g.globalAlpha = 0.35;
    g.fillRect(x, h - 12, 10, 3);
    g.fillRect(x, 9, 10, 3);
  }
  g.globalAlpha = 1;
  g.fillStyle = fg;
  g.font = `600 ${Math.floor(h * 0.34)}px "Segoe UI", Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = accent;
  g.shadowBlur = 14;
  g.fillText(text, w / 2, sub ? h * 0.40 : h / 2);
  if (sub) {
    g.font = `300 ${Math.floor(h * 0.16)}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = accent;
    g.shadowBlur = 8;
    g.fillText(sub, w / 2, h * 0.72);
  }
  return finishTexture(new THREE.CanvasTexture(c), { srgb: true });
}

// --- container texture (accent colors + stencil marks) -----------------------
export function makeContainerTexture(color = '#c8752f') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 128);
  // corrugation
  for (let x = 0; x < 256; x += 12) {
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(x, 0, 4, 128);
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(x + 6, 0, 3, 128);
  }
  // stencil block
  g.fillStyle = 'rgba(240,244,240,0.85)';
  g.fillRect(18, 22, 66, 18);
  g.fillStyle = 'rgba(20,26,30,0.9)';
  g.font = '700 13px monospace';
  g.fillText('CSU-7', 24, 36);
  g.fillStyle = 'rgba(240,244,240,0.5)';
  g.fillRect(18, 92, 90, 6);
  return finishTexture(new THREE.CanvasTexture(c), { srgb: true });
}

// ---------------------------------------------------------------------------
// Material library
// ---------------------------------------------------------------------------
const panelTexCeramic = makePanelTexture({ base: '#e2ecef', seam: '#a7bcc3', cell: 128 });
const panelTexDeck    = makePanelTexture({ base: '#93a7ae', seam: '#5f737b', cell: 96, grime: 0.1 });
const panelTexDark    = makePanelTexture({ base: '#3d4b52', seam: '#242f35', cell: 96, grime: 0.08 });
const louverTex       = makeLouverTexture();
const windowWarmTex   = makeWindowTexture({ warm: true, cols: 10, rows: 5 });
const windowCoolTex   = makeWindowTexture({ warm: false, cols: 10, rows: 5 });

function std(params, revealOpts) {
  const m = new THREE.MeshStandardMaterial(params);
  patchReveal(m, revealOpts);
  return m;
}

export const MAT = {
  // base armor
  ceramic:     std({ color: PAL.ceramic, map: panelTexCeramic, roughness: 0.42, metalness: 0.12 }),
  ceramicWarm: std({ color: PAL.ceramicWarm, map: panelTexCeramic, roughness: 0.5, metalness: 0.08 }),
  ceramicDeep: std({ color: PAL.ceramicDeep, map: panelTexCeramic, roughness: 0.46, metalness: 0.15 }),
  hullWhite:   std({ color: PAL.hullWhite, roughness: 0.36, metalness: 0.1 }),

  // structure
  truss:       std({ color: PAL.truss, map: panelTexDark, roughness: 0.62, metalness: 0.55 }),
  trussDark:   std({ color: PAL.trussDark, roughness: 0.68, metalness: 0.5 }),
  steel:       std({ color: PAL.steel, roughness: 0.45, metalness: 0.75 }),
  steelDark:   std({ color: PAL.steelDark, roughness: 0.5, metalness: 0.7 }),

  // deck
  deckTop:     std({ color: PAL.deckTop, map: panelTexDeck, roughness: 0.72, metalness: 0.25 }),
  deckDark:    std({ color: PAL.deckDark, map: panelTexDark, roughness: 0.7, metalness: 0.4 }),
  padMark:     std({ color: PAL.padMark, roughness: 0.8, metalness: 0.05 }),

  // accents
  amber:       std({ color: PAL.amber, roughness: 0.5, metalness: 0.25 }),
  vermilion:   std({ color: PAL.vermilion, roughness: 0.5, metalness: 0.25 }),
  warmYellow:  std({ color: PAL.warmYellow, roughness: 0.5, metalness: 0.2 }),

  // glass — layered with depth offsets from backing panels
  glass:       std({ color: PAL.glassTint, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
  glassWarm:   std({ color: 0xffe0b0, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, emissive: 0x33210c, emissiveIntensity: 0.6 }),

  // louvers / vents
  louver:      std({ color: 0x9fb0b6, map: louverTex, roughness: 0.6, metalness: 0.5 }),

  // window bands (emissive interiors)
  windowWarm:  std({ color: 0x11181c, map: windowWarmTex, emissive: 0xffc27a, emissiveMap: windowWarmTex, emissiveIntensity: 1.6, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide }),
  windowCool:  std({ color: 0x0c1418, map: windowCoolTex, emissive: 0x9fe8f5, emissiveMap: windowCoolTex, emissiveIntensity: 1.35, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide }),

  // neon / emissive (revealWireOnly: stay luminous through all stages)
  neonCyan:    (() => { const m = std({ color: 0x06222a, emissive: PAL.neonCyan, emissiveIntensity: 3.2, roughness: 0.4, metalness: 0.0 }); m.userData.revealWireOnly = true; return m; })(),
  neonCyanSoft:(() => { const m = std({ color: 0x06222a, emissive: PAL.neonCyanDeep, emissiveIntensity: 1.8, roughness: 0.4, metalness: 0.0 }); m.userData.revealWireOnly = true; return m; })(),
  neonWarm:    (() => { const m = std({ color: 0x241a08, emissive: PAL.warmLight, emissiveIntensity: 2.6, roughness: 0.4, metalness: 0.0 }); m.userData.revealWireOnly = true; return m; })(),
  neonAmber:   (() => { const m = std({ color: 0x241a08, emissive: PAL.amber, emissiveIntensity: 2.2, roughness: 0.4, metalness: 0.0 }); m.userData.revealWireOnly = true; return m; })(),
  neonVermilion:(() => { const m = std({ color: 0x241008, emissive: PAL.vermilion, emissiveIntensity: 2.0, roughness: 0.4, metalness: 0.0 }); m.userData.revealWireOnly = true; return m; })(),

  // markings
  hazard:      (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#e8a33d'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#1c2226';
    g.save(); g.translate(32, 32); g.rotate(Math.PI / 4);
    for (let i = -4; i <= 4; i++) g.fillRect(i * 16 - 4, -48, 8, 96);
    g.restore();
    return std({ color: 0xffffff, map: finishTexture(new THREE.CanvasTexture(c), { srgb: true }), roughness: 0.7, metalness: 0.15 });
  })(),

  // pedestrian / vehicle bodies
  pedCoat:     std({ color: 0x37505c, roughness: 0.85, metalness: 0.0 }),
  pedCoat2:    std({ color: 0x5c4632, roughness: 0.85, metalness: 0.0 }),
  vehicleBody: std({ color: 0xcfd8db, roughness: 0.4, metalness: 0.3 }),
  vehicleAccent: std({ color: PAL.vermilion, roughness: 0.45, metalness: 0.3 }),
};

