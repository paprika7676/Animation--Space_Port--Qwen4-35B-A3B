// ---------------------------------------------------------------------------
// Reusable hard-surface generators: beveled boxes, panel walls with real
// seams + depth offsets, flanged pipes, louvered vents, trusses, brackets,
// railings, signage, landing pads — plus a geometry Merger for static batching.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from './materials.js';
import { patchReveal } from './reveal.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// --- matrix helpers ----------------------------------------------------------
export function xf(pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  return new THREE.Matrix4().compose(
    V(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    V(...scale)
  );
}

// --- bar between two points (braces, rails, cables, truss members) -----------
export function barGeo(from, to, thickness, depth = null) {
  const d = depth ?? thickness;
  const dir = V(0, 0, 0).subVectors(to, from);
  const len = Math.max(dir.length(), 0.001);
  const g = new THREE.BoxGeometry(thickness, len, d);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  const m = new THREE.Matrix4().compose(
    V(0, 0, 0).addVectors(from, to).multiplyScalar(0.5), q, V(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

// --- beveled box (fine chamfers on all edges) --------------------------------
export function beveledBox(w, h, d, bevel = 0.5, chamferRatio = 0.18) {
  const c = Math.min(bevel * 2.2, Math.min(w, h) * chamferRatio);
  const hw = w / 2, hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + c, -hh);
  s.lineTo(hw - c, -hh);
  s.lineTo(hw, -hh + c);
  s.lineTo(hw, hh - c);
  s.lineTo(hw - c, hh);
  s.lineTo(-hw + c, hh);
  s.lineTo(-hw, hh - c);
  s.lineTo(-hw, -hh + c);
  s.closePath();
  const depth = Math.max(d - bevel * 2, 0.01);
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 1, curveSegments: 1, steps: 1,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

// --- chamfered slab (main deck plate, platform plates) -----------------------
export function chamferedSlab(w, d, thickness, corner = 90, bevel = 2.5) {
  const hw = w / 2, hd = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + corner, -hd);
  s.lineTo(hw - corner, -hd);
  s.lineTo(hw, -hd + corner);
  s.lineTo(hw, hd - corner);
  s.lineTo(hw - corner, hd);
  s.lineTo(-hw + corner, hd);
  s.lineTo(-hw, hd - corner);
  s.lineTo(-hw, -hd + corner);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness - bevel * 2, bevelEnabled: true, bevelThickness: bevel,
    bevelSize: bevel, bevelSegments: 1, curveSegments: 1, steps: 1,
  });
  // extrude is along +Z; rotate so thickness is along Y (top at y=0)
  g.rotateX(-Math.PI / 2);
  // after rotation the top face sits at y = thickness - bevel; drop it to 0
  g.translate(0, -(thickness - bevel), 0);
  g.computeVertexNormals();
  return g;
}

// --- panel wall: individual plates with real seams + depth jitter -------------
export function panelWallGeometries(w, h, { panel = 6, gap = 0.3, depth = 0.6, jitter = 0.18, cols = null, rows = null } = {}) {
  const nx = cols ?? Math.max(1, Math.round(w / panel));
  const ny = rows ?? Math.max(1, Math.round(h / panel));
  const pw = w / nx - gap, ph = h / ny - gap;
  const out = [];
  let seed = 1234;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      const g = beveledBox(pw, ph, depth, Math.min(0.12, depth * 0.2), 0.1);
      const x = -w / 2 + (ix + 0.5) * (w / nx);
      const y = -h / 2 + (iy + 0.5) * (h / ny);
      const z = (rnd() - 0.5) * 2 * jitter;
      g.translate(x, y, z);
      out.push(g);
    }
  }
  return out;
}

// --- truss along X ------------------------------------------------------------
export function trussGeometries(len, w, h, bays, { chord = 0.45, post = 0.3, brace = 0.24 } = {}) {
  const out = [];
  const hw = w / 2, hh = h / 2;
  // four corner chords
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const g = new THREE.BoxGeometry(len, chord, chord);
      g.translate(0, sy * hh, sz * hw);
      out.push(g);
    }
  }
  const bay = len / bays;
  for (let i = 0; i <= bays; i++) {
    const x = -len / 2 + i * bay;
    // vertical posts on both sides
    for (const sz of [-1, 1]) {
      out.push(barGeo(V(x, -hh, sz * hw), V(x, hh, sz * hw), post));
    }
    // top & bottom cross members
    out.push(barGeo(V(x, hh, -hw), V(x, hh, hw), post * 0.8));
    out.push(barGeo(V(x, -hh, -hw), V(x, -hh, hw), post * 0.8));
    // side diagonals (alternating)
    if (i < bays) {
      const x2 = x + bay;
      const flip = i % 2 === 0 ? 1 : -1;
      for (const sz of [-1, 1]) {
        out.push(barGeo(V(x, -hh * flip, sz * hw), V(x2, hh * flip, sz * hw), brace));
      }
      // top-face X bracing every other bay
      if (i % 2 === 0) {
        out.push(barGeo(V(x, hh, -hw), V(x2, hh, hw), brace * 0.8));
        out.push(barGeo(V(x, hh, hw), V(x2, hh, -hw), brace * 0.8));
      }
    }
  }
  return out;
}

// --- flanged pipe along X -----------------------------------------------------
export function pipeGeometries(radius, len, { flangeEvery = 10, flangeR = null, segments = 10 } = {}) {
  const out = [];
  const body = new THREE.CylinderGeometry(radius, radius, len, segments, 1, true);
  body.rotateZ(Math.PI / 2);
  out.push(body);
  if (flangeEvery > 0) {
    const fr = flangeR ?? radius * 1.45;
    const n = Math.max(1, Math.floor(len / flangeEvery));
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + (i / n) * len;
      const f = new THREE.CylinderGeometry(fr, fr, radius * 0.36, segments);
      f.rotateZ(Math.PI / 2);
      f.translate(x, 0, 0);
      out.push(f);
    }
  }
  return out;
}

// --- louvered vent (group: frame + backing + slats, layered depths) -----------
export function louverVent(w, h, { slats = 6 } = {}) {
  const g = new THREE.Group();
  const back = new THREE.Mesh(beveledBox(w, h, 0.4, 0.1), MAT.trussDark);
  back.position.z = -0.5;
  const frameGeos = [
    barGeo(V(-w / 2, -h / 2, 0), V(-w / 2, h / 2, 0), 0.35),
    barGeo(V(w / 2, -h / 2, 0), V(w / 2, h / 2, 0), 0.35),
    barGeo(V(-w / 2, -h / 2, 0), V(w / 2, -h / 2, 0), 0.35),
    barGeo(V(-w / 2, h / 2, 0), V(w / 2, h / 2, 0), 0.35),
  ];
  const frame = new THREE.Mesh(mergeGeometries(frameGeos, false), MAT.steel);
  g.add(back, frame);
  const slatGeos = [];
  for (let i = 0; i < slats; i++) {
    const y = -h / 2 + (i + 0.5) * (h / slats);
    const s = new THREE.BoxGeometry(w - 0.5, h / slats * 0.62, 0.16);
    s.rotateX(-0.6);
    s.translate(0, y, -0.1);
    slatGeos.push(s);
  }
  const slatsMesh = new THREE.Mesh(mergeGeometries(slatGeos, false), MAT.louver);
  g.add(slatsMesh);
  return g;
}

// --- railing run along X ------------------------------------------------------
export function railingGeometries(length, { height = 2.3, spacing = 3.2 } = {}) {
  const out = [];
  const n = Math.max(2, Math.round(length / spacing));
  for (let i = 0; i <= n; i++) {
    const x = -length / 2 + (i / n) * length;
    out.push(barGeo(V(x, 0, 0), V(x, height, 0), 0.16));
  }
  out.push(barGeo(V(-length / 2, height, 0), V(length / 2, height, 0), 0.14, 0.3));
  out.push(barGeo(V(-length / 2, height * 0.55, 0), V(length / 2, height * 0.55, 0), 0.1, 0.22));
  const kick = new THREE.BoxGeometry(length, 0.5, 0.14);
  kick.translate(0, 0.25, 0);
  out.push(kick);
  return out;
}

// --- structural bracket / gusset ----------------------------------------------
export function bracketGeometries(size = 3, t = 0.4) {
  const out = [];
  out.push(new THREE.BoxGeometry(size, t, size * 0.8).translate(0, 0, 0));
  const rib = new THREE.BoxGeometry(size * 0.9, t * 0.7, t * 2.4);
  rib.rotateZ(-0.7);
  rib.translate(size * 0.18, size * 0.3, 0);
  out.push(rib);
  return out;
}

// --- signage (canvas texture + backing + neon frame) ---------------------------
export function signage(text, w, h, { sub = null, accent = '#59e6ff', fg = '#dff8ff', bg = '#08141a' } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.max(64, Math.round(512 * h / w));
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = accent; g.globalAlpha = 0.7; g.lineWidth = 4;
  g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.globalAlpha = 1;
  g.fillStyle = fg;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = accent; g.shadowBlur = 16;
  const fs = Math.floor(c.height * (sub ? 0.36 : 0.44));
  g.font = `600 ${fs}px "Segoe UI", Arial, sans-serif`;
  g.fillText(text, c.width / 2, sub ? c.height * 0.38 : c.height / 2);
  if (sub) {
    g.font = `300 ${Math.floor(c.height * 0.17)}px "Segoe UI", Arial, sans-serif`;
    g.fillStyle = accent; g.shadowBlur = 8;
    g.fillText(sub, c.width / 2, c.height * 0.74);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;

  const grp = new THREE.Group();
  const back = new THREE.Mesh(beveledBox(w + 1.2, h + 1.2, 0.8, 0.2), MAT.trussDark);
  back.position.z = -0.6;
  const faceMat = patchReveal(new THREE.MeshStandardMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.5,
    color: 0x223038, roughness: 0.5, metalness: 0.1,
  }));
  faceMat.userData.revealWireOnly = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  face.position.z = 0.05;
  const frameGeos = [
    barGeo(V(-w / 2 - 0.8, -h / 2 - 0.8, 0), V(w / 2 + 0.8, -h / 2 - 0.8, 0), 0.3),
    barGeo(V(-w / 2 - 0.8, h / 2 + 0.8, 0), V(w / 2 + 0.8, h / 2 + 0.8, 0), 0.3),
    barGeo(V(-w / 2 - 0.8, -h / 2 - 0.8, 0), V(-w / 2 - 0.8, h / 2 + 0.8, 0), 0.3),
    barGeo(V(w / 2 + 0.8, -h / 2 - 0.8, 0), V(w / 2 + 0.8, h / 2 + 0.8, 0), 0.3),
  ];
  const frame = new THREE.Mesh(mergeGeometries(frameGeos, false), MAT.neonCyanSoft);
  grp.add(back, face, frame);
  return grp;
}

// --- landing pad with markings --------------------------------------------------
export function padTexture(id = '07', accent = '#59e6ff') {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#7e939b'; g.fillRect(0, 0, 512, 512);
  // plating noise
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${40 + Math.random() * 30 | 0},${60 + Math.random() * 30 | 0},${70 + Math.random() * 30 | 0},0.08)`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 8, 8);
  }
  g.strokeStyle = '#dfe9ec'; g.lineWidth = 6;
  g.beginPath(); g.arc(256, 256, 200, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = accent; g.lineWidth = 10;
  g.beginPath(); g.arc(256, 256, 160, 0, Math.PI * 2); g.stroke();
  g.setLineDash([18, 14]);
  g.beginPath(); g.arc(256, 256, 120, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  // cross hairs
  g.strokeStyle = '#dfe9ec'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(256, 60); g.lineTo(256, 130); g.stroke();
  g.beginPath(); g.moveTo(256, 382); g.lineTo(256, 452); g.stroke();
  g.beginPath(); g.moveTo(60, 256); g.lineTo(130, 256); g.stroke();
  g.beginPath(); g.moveTo(382, 256); g.lineTo(452, 256); g.stroke();
  g.fillStyle = '#eef4f6';
  g.font = '700 64px "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(id, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return tex;
}

export function landingPad(radius = 26, id = '07', accent) {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.04, 1.6, 48), MAT.deckDark);
  base.position.y = 0.8;
  const topMat = patchReveal(new THREE.MeshStandardMaterial({
    map: padTexture(id, accent), color: 0xffffff, roughness: 0.75, metalness: 0.2,
  }));
  const top = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.985, 48), topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 1.62;
  // perimeter neon ring (depth offset above pad surface)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.99, 0.35, 8, 64), MAT.neonCyanSoft);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.8;
  grp.add(base, top, ring);
  base.receiveShadow = true; top.receiveShadow = true;
  return grp;
}

// ---------------------------------------------------------------------------
// Merger — batch static geometry by material key.
// ---------------------------------------------------------------------------
export class Merger {
  constructor() { this.buckets = new Map(); }

  add(geo, matrix, matKey) {
    let g = geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (g.index) g = g.toNonIndexed();
    const keep = ['position', 'normal', 'uv'];
    for (const name of Object.keys(g.attributes)) {
      if (!keep.includes(name)) g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    let arr = this.buckets.get(matKey);
    if (!arr) { arr = []; this.buckets.set(matKey, arr); }
    arr.push(g);
  }

  addAll(geos, matrix, matKey) {
    for (const g of geos) this.add(g, matrix, matKey);
  }

  build(materials, parent, { shadows = true } = {}) {
    const meshes = [];
    for (const [key, geos] of this.buckets) {
      if (!geos.length) continue;
      const merged = mergeGeometries(geos, false);
      merged.computeVertexNormals();
      const mesh = new THREE.Mesh(merged, materials[key] ?? MAT.ceramic);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
      meshes.push(mesh);
      for (const g of geos) g.dispose();
    }
    this.buckets.clear();
    return meshes;
  }
}

// Convenience: merge an array of geometries with a transform.
export function mergedGeos(geos, matrix = null) {
  const list = geos.map(g => {
    let c = g.clone();
    if (matrix) c.applyMatrix4(matrix);
    if (c.index) c = c.toNonIndexed();
    return c;
  });
  const m = mergeGeometries(list, false);
  list.forEach(g => g.dispose());
  return m;
}
