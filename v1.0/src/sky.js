// ---------------------------------------------------------------------------
// Deep space backdrop: starfield + Milky Way dome shader, colossal golden
// ringed gas giant (procedural cloud bands + storms), multi-layered fine
// rings, atmosphere rim. All custom shaders carry the reveal wavefront.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { CFG, PAL } from './config.js';
import { REVEAL_UNIFORMS, REVEAL_VARYING, REVEAL_FRAGMENT_FN, revealUniformBlock } from './reveal.js';

const NOISE_GLSL = /* glsl */`
vec3 rHash33(vec3 p){
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
float vnoise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = rHash33(i + vec3(0,0,0)).x;
  float n100 = rHash33(i + vec3(1,0,0)).x;
  float n010 = rHash33(i + vec3(0,1,0)).x;
  float n110 = rHash33(i + vec3(1,1,0)).x;
  float n001 = rHash33(i + vec3(0,0,1)).x;
  float n101 = rHash33(i + vec3(1,0,1)).x;
  float n011 = rHash33(i + vec3(0,1,1)).x;
  float n111 = rHash33(i + vec3(1,1,1)).x;
  return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
             mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
}
float fbm(vec3 p, int oct){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++){
    if (i >= oct) break;
    s += a * vnoise(p);
    p = p * 2.02 + vec3(11.3, 7.1, 3.7);
    a *= 0.5;
  }
  return s;
}
`;

// ---------------------------------------------------------------------------
// Sky dome: stars + Milky Way band + reveal stages.
// ---------------------------------------------------------------------------
export function buildSkyDome() {
  const geo = new THREE.SphereGeometry(8200, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      ...revealUniformBlock(),
      uSunDir: { value: CFG.sunDir.clone() },
    },
    vertexShader: /* glsl */`
      ${REVEAL_VARYING}
      varying vec3 vDir;
      void main(){
        vDir = position;
        vRevealWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      ${REVEAL_VARYING}
      ${REVEAL_UNIFORMS}
      ${REVEAL_FRAGMENT_FN}
      ${NOISE_GLSL}
      varying vec3 vDir;
      uniform vec3 uSunDir;

      float stars(vec3 d, float scale, float thresh, float bright){
        vec3 sd = d * scale;
        vec3 c = floor(sd);
        vec3 h = rHash33(c);
        if (h.x < thresh) return 0.0;
        vec3 fp = fract(sd) - 0.5;
        float dd = length(fp - (h - 0.5) * 0.6);
        float s = smoothstep(0.16, 0.0, dd) * (h.y * 0.7 + 0.3);
        // twinkle
        s *= 0.8 + 0.2 * sin(uTime * (1.5 + h.z * 3.0) + h.x * 40.0);
        return s * bright;
      }

      void main(){
        vec3 d = normalize(vDir);

        // --- base deep-space gradient (very dark teal-blue) ---
        float up = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 base = mix(vec3(0.012, 0.020, 0.028), vec3(0.004, 0.008, 0.014), up);
        // faint teal airglow near "below" (deck direction)
        base += vec3(0.010, 0.030, 0.038) * pow(clamp(-d.y, 0.0, 1.0), 3.0);

        // --- Milky Way band ---
        vec3 bandN = normalize(vec3(0.42, 0.78, -0.46)); // band pole
        float bandDist = abs(dot(d, bandN));
        float band = exp(-pow(bandDist / 0.16, 2.0));
        // dust lanes & clouds along the band
        vec3 bp = d * 6.0;
        float cloud = fbm(bp + vec3(3.1, 1.7, 9.2), 5);
        float dust  = fbm(bp * 2.3 + vec3(8.4, 2.2, 4.9), 4);
        float mw = band * (0.35 + 0.65 * cloud);
        mw *= 0.55 + 0.45 * smoothstep(0.25, 0.75, dust);
        vec3 mwCol = mix(vec3(0.10, 0.12, 0.16), vec3(0.16, 0.15, 0.13), cloud);
        // warm core tint
        mwCol += vec3(0.10, 0.07, 0.04) * pow(band, 3.0) * dust;
        // dense faint stars inside band
        float bandStars = stars(d, 220.0, 0.82, 0.5) * (0.4 + band * 1.6);

        // --- starfield layers ---
        float st = stars(d, 90.0, 0.90, 1.0)
                 + stars(d, 170.0, 0.88, 0.6)
                 + stars(d, 320.0, 0.86, 0.35)
                 + bandStars;
        // star color variation
        vec3 starCol = vec3(0.85, 0.92, 1.0);
        vec3 col = base + mwCol * mw * 1.35 + starCol * st;
        // a few warm giants
        col += vec3(1.0, 0.8, 0.6) * stars(d, 55.0, 0.965, 1.4);

        // --- reveal staging ---
        vec3 lit = col;
        vec3 outC = revealStage(lit, vec3(0.0), vRevealWorldPos, 1.0);
        // stage-0 blueprint grid on the dome itself (star-chart look)
        float q = uRevealRadius - distance(vRevealWorldPos, uRevealCenter);
        float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
        float wWire = 1.0 - smoothstep(0.02, 0.34, s);
        vec3 gd = d * 14.0;
        vec3 gf = abs(fract(gd) - 0.5) / max(fwidth(gd), vec3(1e-4));
        float gridLine = 1.0 - clamp(min(min(gf.x, gf.y), gf.z), 0.0, 1.0);
        outC = mix(outC, vec3(0.006, 0.020, 0.030) + vec3(0.16, 0.42, 0.52) * gridLine * 0.4, wWire * 0.9);

        gl_FragColor = vec4(outC, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Golden gas giant: procedural bands, storms, limb/terminator shading.
// ---------------------------------------------------------------------------
export function buildGasGiant() {
  const grp = new THREE.Group();
  grp.position.copy(CFG.gasGiant);

  const R = 1050;
  const planetMat = new THREE.ShaderMaterial({
    uniforms: {
      ...revealUniformBlock(),
      uSunDir: { value: CFG.sunDir.clone() },
      uR: { value: R },
    },
    vertexShader: /* glsl */`
      ${REVEAL_VARYING}
      varying vec3 vLocal;
      varying vec3 vWorldN;
      varying vec3 vWorldPos;
      void main(){
        vLocal = position;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vRevealWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      ${REVEAL_VARYING}
      ${REVEAL_UNIFORMS}
      ${REVEAL_FRAGMENT_FN}
      ${NOISE_GLSL}
      varying vec3 vLocal;
      varying vec3 vWorldN;
      varying vec3 vWorldPos;
      uniform vec3 uSunDir;
      uniform float uR;

      void main(){
        vec3 n = normalize(vWorldN);
        vec3 vd = normalize(cameraPosition - vWorldPos);
        vec3 ld = normalize(vLocal);

        // differential rotation: shear longitude by latitude & time
        float lat = ld.y;
        float drift = uTime * 0.010 * (1.0 - 0.55 * lat * lat);
        float ca = cos(drift), sa = sin(drift);
        vec3 rot = vec3(ld.x * ca - ld.z * sa, ld.y, ld.x * sa + ld.z * ca);

        // band structure: latitude stripes with turbulent warp
        vec3 bp = vec3(rot.x * 2.6, rot.y * 9.0, rot.z * 2.6);
        float warp = fbm(bp * 0.8 + vec3(0.0, uTime * 0.006, 0.0), 4);
        float turb = fbm(bp + vec3(warp * 1.6, 0.0, warp * 1.2), 5);
        float stripes = sin(rot.y * 21.0 + warp * 6.0 + turb * 4.5);
        float stripes2 = sin(rot.y * 47.0 + turb * 7.0 + warp * 2.0) * 0.35;
        // fine striations
        float stri = fbm(vec3(rot.x * 5.0, rot.y * 26.0, rot.z * 5.0) + vec3(0.0, uTime * 0.004, 0.0), 3);
        float bands = clamp(0.5 + 0.40 * stripes + 0.16 * stripes2 + (stri - 0.5) * 0.30, 0.0, 1.0);

        // golden palette
        vec3 cDeep  = vec3(0.36, 0.20, 0.09);
        vec3 cMid   = vec3(0.72, 0.47, 0.22);
        vec3 cGold  = vec3(0.91, 0.70, 0.40);
        vec3 cCream = vec3(0.97, 0.87, 0.66);
        vec3 cWhite = vec3(0.98, 0.94, 0.84);
        float t = bands;
        vec3 col = mix(cDeep, cMid, smoothstep(0.05, 0.32, t));
        col = mix(col, cGold, smoothstep(0.28, 0.55, t));
        col = mix(col, cCream, smoothstep(0.55, 0.80, t));
        col = mix(col, cWhite, smoothstep(0.86, 0.99, t));

        // great storm ovals (two vortices)
        for (int i = 0; i < 2; i++){
          float fi = float(i);
          vec3 sc = normalize(vec3(fi < 0.5 ? 0.55 : -0.75, fi < 0.5 ? -0.28 : 0.18, fi < 0.5 ? 0.78 : -0.5));
          vec3 toP = ld - sc;
          // rotate into local frame
          vec3 up = vec3(0.0, 1.0, 0.0);
          vec3 tx = normalize(cross(up, sc));
          vec3 tz = cross(sc, tx);
          vec2 lp = vec2(dot(toP, tx), dot(toP, tz));
          float ang = atan(lp.y, lp.x);
          float rr = length(lp);
          float swirl = ang + rr * (6.0 + fi * 2.0) - uTime * (0.10 + fi * 0.04);
          float oval = smoothstep(0.30 - fi * 0.08, 0.05, rr) * (0.6 + 0.4 * sin(swirl * 2.0));
          vec3 stormCol = fi < 0.5 ? vec3(0.80, 0.42, 0.20) : vec3(0.85, 0.62, 0.35);
          col = mix(col, stormCol, oval * 0.75);
        }

        // shading: soft terminator + limb darkening
        float sun = dot(n, normalize(uSunDir));
        float diff = clamp(sun * 0.5 + 0.5, 0.0, 1.0);
        diff = pow(diff, 1.35);
        float limb = clamp(dot(n, vd), 0.0, 1.0);
        col *= 0.25 + 0.95 * diff;
        col *= 0.55 + 0.45 * pow(limb, 0.6);
        // night-side faint city-less glow: keep a whisper of ambient gold
        col += vec3(0.05, 0.035, 0.02) * (1.0 - diff) * 0.6;

        vec3 lit = col;
        vec3 outC = revealStage(lit, vec3(0.0), vRevealWorldPos, 1.0);
        gl_FragColor = vec4(outC, 1.0);
      }
    `,
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 72), planetMat);
  planet.rotation.z = 0.12;
  grp.add(planet);

  // atmosphere rim glow (additive fresnel, sun side)
  const atmoMat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
    uniforms: { ...revealUniformBlock(), uSunDir: { value: CFG.sunDir.clone() } },
    vertexShader: /* glsl */`
      ${REVEAL_VARYING}
      varying vec3 vN; varying vec3 vWP;
      void main(){
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz; vRevealWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      ${REVEAL_VARYING}
      ${REVEAL_UNIFORMS}
      ${REVEAL_FRAGMENT_FN}
      varying vec3 vN; varying vec3 vWP;
      uniform vec3 uSunDir;
      void main(){
        vec3 vd = normalize(cameraPosition - vWP);
        float fres = pow(1.0 - clamp(dot(normalize(vN), vd), 0.0, 1.0), 3.2);
        float sun = clamp(dot(normalize(vN), normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = vec3(1.0, 0.78, 0.45) * fres * (0.25 + 0.9 * sun) * 0.85;
        float q = uRevealRadius - distance(vWP, uRevealCenter);
        float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
        col *= smoothstep(0.0, 0.5, s);
        gl_FragColor = vec4(col, fres * 0.9 * smoothstep(0.0, 0.5, s));
      }
    `,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 64, 48), atmoMat);
  grp.add(atmo);

  // --- multi-layered fine rings ---
  const ringMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      ...revealUniformBlock(),
      uSunDir: { value: CFG.sunDir.clone() },
      uInner: { value: R * 1.28 },
      uOuter: { value: R * 2.42 },
    },
    vertexShader: /* glsl */`
      ${REVEAL_VARYING}
      varying vec3 vLocal; varying vec3 vWP; varying vec3 vN;
      void main(){
        vLocal = position;
        vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz; vRevealWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      ${REVEAL_VARYING}
      ${REVEAL_UNIFORMS}
      ${REVEAL_FRAGMENT_FN}
      ${NOISE_GLSL}
      varying vec3 vLocal; varying vec3 vWP; varying vec3 vN;
      uniform vec3 uSunDir;
      uniform float uInner; uniform float uOuter;
      void main(){
        float r = length(vLocal.xy);
        float t = (r - uInner) / (uOuter - uInner);
        if (t < 0.0 || t > 1.0) discard;

        // layered fine band families
        float b1 = vnoise(vec3(r * 0.9, 3.7, 0.0));
        float b2 = vnoise(vec3(r * 2.7, 8.1, 0.0));
        float b3 = vnoise(vec3(r * 7.3, 1.3, 0.0));
        float bands = 0.45 * b1 + 0.33 * b2 + 0.22 * b3;

        // major gaps (Cassini-like)
        float gap1 = smoothstep(0.015, 0.05, abs(t - 0.42));
        float gap2 = smoothstep(0.010, 0.04, abs(t - 0.66));
        float gap3 = smoothstep(0.020, 0.06, abs(t - 0.87));
        float gaps = gap1 * gap2 * gap3;

        // edge fades
        float edge = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.90, t);

        float density = clamp(bands * 1.5 - 0.25, 0.0, 1.0) * gaps * edge;

        // ice/gold color by radius + subtle variation
        vec3 cIce  = vec3(0.82, 0.80, 0.74);
        vec3 cTan  = vec3(0.76, 0.62, 0.44);
        vec3 cGold = vec3(0.88, 0.72, 0.46);
        vec3 col = mix(cTan, cIce, b1);
        col = mix(col, cGold, b2 * 0.5);

        // lighting: rings lit by sun, planet-shadow band skipped for clarity;
        // add viewing-angle brightening (forward scatter)
        vec3 vd = normalize(cameraPosition - vWP);
        vec3 n = normalize(vN);
        float scat = pow(clamp(dot(vd, -n) * 0.5 + 0.5, 0.0, 1.0), 2.0);
        col *= 0.55 + 0.6 * scat;

        float alpha = density * 0.92;
        vec3 lit = col;
        vec3 outC = revealStage(lit, vec3(0.0), vWP, 1.0);
        gl_FragColor = vec4(outC, alpha);
      }
    `,
  });
  const ringGeo = new THREE.RingGeometry(R * 1.28, R * 2.42, 220, 6);
  const rings = new THREE.Mesh(ringGeo, ringMat);
  rings.rotation.x = -Math.PI / 2 + 0.40;
  rings.rotation.y = 0.0;
  rings.rotation.z = 0.16;
  grp.add(rings);

  // faint ring-plane haze for depth layering
  const hazeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: revealUniformBlock(),
    vertexShader: /* glsl */`
      ${REVEAL_VARYING}
      varying vec3 vLocal;
      void main(){ vLocal = position; vRevealWorldPos = (modelMatrix * vec4(position,1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      ${REVEAL_VARYING}
      ${REVEAL_UNIFORMS}
      ${REVEAL_FRAGMENT_FN}
      varying vec3 vLocal;
      void main(){
        float r = length(vLocal.xy);
        float t = smoothstep(1.15, 1.4, r / 1050.0) * smoothstep(2.7, 2.3, r / 1050.0);
        vec3 col = vec3(0.5, 0.42, 0.3) * t * 0.10;
        float q = uRevealRadius - distance(vRevealWorldPos, uRevealCenter);
        float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
        gl_FragColor = vec4(col * smoothstep(0.0, 0.6, s), t * 0.10 * smoothstep(0.0, 0.6, s));
      }
    `,
  });
  const haze = new THREE.Mesh(new THREE.RingGeometry(R * 1.2, R * 2.8, 120, 2), hazeMat);
  haze.rotation.copy(rings.rotation);
  grp.add(haze);

  grp.userData.spin = planet;
  return grp;
}