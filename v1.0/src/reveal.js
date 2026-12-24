// ---------------------------------------------------------------------------
// Progressive spatial-wavefront reveal.
//
// A wavefront radius expands from the plaza. Every surface compares its world
// distance to the front and blends through stages:
//   stage 0  self-drawing fine cyan-white wireframe (blueprint / holo lines)
//   stage 1  matte white clay geometry
//   stage 2  grayscale textures
//   stage 3  full color + lighting
// plus a bright leading-edge glow that makes the sweep itself readable.
//
// Injection strategy: onBeforeCompile patches for built-in materials, and the
// same GLSL snippet is hand-included in custom ShaderMaterials.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { Reveal } from './config.js';

// --- GLSL shared by every patched / custom material -------------------------
export const REVEAL_VARYING = /* glsl */`
varying vec3 vRevealWorldPos;
`;

export const REVEAL_UNIFORMS = /* glsl */`
uniform float uRevealRadius;
uniform vec3  uRevealCenter;
uniform float uRevealWidth;
uniform float uEdgeGlow;
uniform float uTime;
`;

// Vertex snippet: compute world position (instancing-safe). Inject right after
// #include <begin_vertex>.
export const REVEAL_VERTEX = /* glsl */`
{
  vec4 rWp = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    rWp = instanceMatrix * rWp;
  #endif
  vRevealWorldPos = ( modelMatrix * rWp ).xyz;
}
`;

// Fragment helpers. `revealBlend(color, extraEmissive)` returns the staged color.
// Place where gl_FragColor.rgb holds the pre-tonemapping linear color.
export const REVEAL_FRAGMENT_FN = /* glsl */`
float rHash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 revealStage(vec3 lit, vec3 emissiveAdd, vec3 worldPos, float glowMul)
{
  float q = uRevealRadius - distance(worldPos, uRevealCenter);
  float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);

  // stage weights
  float wWire = 1.0 - smoothstep(0.02, 0.34, s);
  float wClay = smoothstep(0.06, 0.34, s) * (1.0 - smoothstep(0.34, 0.60, s));
  float wGray = smoothstep(0.34, 0.60, s) * (1.0 - smoothstep(0.60, 0.96, s));
  float wCol  = smoothstep(0.60, 0.96, s);

  // --- stage 0: fine cyan-white wireframe / technical blueprint -------------
  vec3 gp = worldPos * 0.085;                       // grid frequency
  vec3 gf = abs(fract(gp) - 0.5) / max(fwidth(gp), vec3(1e-4));
  float gridLine = 1.0 - clamp(min(min(gf.x, gf.y), gf.z), 0.0, 1.0);
  // secondary finer grid
  vec3 gp2 = worldPos * 0.34;
  vec3 gf2 = abs(fract(gp2) - 0.5) / max(fwidth(gp2), vec3(1e-4));
  float gridLine2 = 1.0 - clamp(min(min(gf2.x, gf2.y), gf2.z), 0.0, 1.0);
  // distance fade: when grid cells shrink below pixel scale the lines would
  // alias into full coverage — fade them so distant volumes stay dark hologram
  float lw1 = max(max(fwidth(gp).x, fwidth(gp).y), fwidth(gp).z);
  float lw2 = max(max(fwidth(gp2).x, fwidth(gp2).y), fwidth(gp2).z);
  float fade1 = 1.0 - smoothstep(0.10, 0.30, lw1);
  float fade2 = 1.0 - smoothstep(0.22, 0.55, lw2);
  float wire = clamp(gridLine * 0.9 * fade1 + gridLine2 * 0.35 * fade2, 0.0, 1.0);
  // slow draw-on shimmer along the surface
  float shimmer = 0.82 + 0.18 * sin(uTime * 2.2 + worldPos.y * 0.35 + worldPos.x * 0.11);
  // dark holographic ground so the fine cyan lines read as self-drawing wireframe
  vec3 wireCol = vec3(0.55, 0.92, 1.05) * (0.05 + wire * 1.45) * shimmer;
  // faint translucent fill so volumes read as "drawn"
  wireCol += vec3(0.012, 0.038, 0.052);

  // --- stage 1: matte white clay --------------------------------------------
  vec3 clayCol = vec3(0.80, 0.83, 0.85) * (0.42 + 0.58 * clamp(lit.g + lit.b * 0.4, 0.0, 1.2));
  clayCol += vec3(0.05, 0.06, 0.07);

  // --- stage 2: grayscale ----------------------------------------------------
  float lum = dot(lit, vec3(0.299, 0.587, 0.114));
  vec3 grayCol = vec3(lum);

  // --- stage 3: full color ----------------------------------------------------
  vec3 colCol = lit + emissiveAdd;

  vec3 outC = wireCol * wWire + clayCol * wClay + grayCol * wGray + colCol * wCol;

  // leading-edge glow: bright cyan band riding the wavefront
  float edge = exp(-pow(abs(q) / max(uRevealWidth * 0.16, 1.0), 2.0));
  outC += vec3(0.35, 0.85, 1.05) * edge * uEdgeGlow * glowMul * (0.35 + wire * 0.9 + 0.4);

  return outC;
}
`;

// Attach the shared uniform objects to a shader's uniform list.
function bindRevealUniforms(shader) {
  shader.uniforms.uRevealRadius = Reveal.uRevealRadius;
  shader.uniforms.uRevealCenter = Reveal.uRevealCenter;
  shader.uniforms.uRevealWidth  = Reveal.uRevealWidth;
  shader.uniforms.uEdgeGlow     = Reveal.uEdgeGlow;
  shader.uniforms.uTime         = Reveal.uTime;
}

// Patch a built-in material (Standard/Physical/Basic/Lambert/Phong...).
export function patchReveal(material, opts = {}) {
  const glowMul = opts.glowMul ?? 1.0;
  const wireOnly = opts.wireOnly ?? false; // e.g. pure neon strips: skip clay/gray dimming
  material.onBeforeCompile = (shader) => {
    bindRevealUniforms(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + REVEAL_VARYING)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + REVEAL_VERTEX);
    let frag = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + REVEAL_VARYING + REVEAL_UNIFORMS + '\n' + REVEAL_FRAGMENT_FN);
    if (wireOnly) {
      // Neon/emissive elements stay luminous through every stage (they are the "light").
      frag = frag.replace('#include <tonemapping_fragment>',
        `gl_FragColor.rgb = revealStage(gl_FragColor.rgb, vec3(0.0), vRevealWorldPos, ${glowMul.toFixed(3)});\n#include <tonemapping_fragment>`);
    } else {
      frag = frag.replace('#include <tonemapping_fragment>',
        `gl_FragColor.rgb = revealStage(gl_FragColor.rgb, vec3(0.0), vRevealWorldPos, ${glowMul.toFixed(3)});\n#include <tonemapping_fragment>`);
    }
    shader.fragmentShader = frag;
  };
  material.customProgramCacheKey = () => 'reveal-' + (material.type || '') + (wireOnly ? '-w' : '');
  return material;
}

// For custom ShaderMaterials: returns the uniform block + GLSL to include.
export function revealUniformBlock() {
  return {
    uRevealRadius: Reveal.uRevealRadius,
    uRevealCenter: Reveal.uRevealCenter,
    uRevealWidth:  Reveal.uRevealWidth,
    uEdgeGlow:     Reveal.uEdgeGlow,
    uTime:         Reveal.uTime,
  };
}

// Apply reveal to every material found in a scene graph (idempotent).
export function patchSceneReveal(root) {
  root.traverse((obj) => {
    const mat = obj.material;
    if (!mat) return;
    const list = Array.isArray(mat) ? mat : [mat];
    for (const m of list) {
      if (m.userData && m.userData.revealPatched) continue;
      if (m.isShaderMaterial || m.isRawShaderMaterial) continue; // handled manually
      if (m.isMeshBasicMaterial && m.userData && m.userData.noReveal) continue;
      patchReveal(m, { wireOnly: !!(m.userData && m.userData.revealWireOnly) });
      if (m.userData) m.userData.revealPatched = true;
    }
  });
}