// ---------------------------------------------------------------------------
// FX: GPU particle plumes (cryogenic venting, cooling-tower steam), the
// SkyNet charging beam, and base glow discs. All particles are procedural
// (shader-driven, no textures) and carry the reveal wavefront.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { revealUniformBlock } from './reveal.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------
// Plume particle system: one Points object per emitter, parameters per particle.
// ---------------------------------------------------------------------------
function makePlume({
  origin, count = 110, height = 60, radius = 6, rise = 1.0, swirl = 1.0,
  size = 9, color = 0xdfeef2, alpha = 0.32, life = 6.0, spread = 1.0, additive = false,
}) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3); // unused (shader computes)
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seeds[i * 4 + 0] = Math.random();            // birth phase
    seeds[i * 4 + 1] = 0.6 + Math.random() * 0.8; // speed multiplier
    seeds[i * 4 + 2] = Math.random() * Math.PI * 2; // swirl phase
    seeds[i * 4 + 3] = Math.random();             // lateral offset seed
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.boundingSphere = new THREE.Sphere(origin.clone(), height + radius + 40);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      ...revealUniformBlock(),
      uOrigin: { value: origin.clone() },
      uHeight: { value: height },
      uRadius: { value: radius },
      uRise: { value: rise },
      uSwirl: { value: swirl },
      uSize: { value: size },
      uAlpha: { value: alpha },
      uLife: { value: life },
      uSpread: { value: spread },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime;
      uniform vec3 uOrigin;
      uniform float uHeight, uRadius, uRise, uSwirl, uSize, uLife, uSpread;
      varying float vFade;
      varying float vSeed;
      varying vec3 vWP;
      void main(){
        float life = uLife * aSeed.y;
        float p = fract(uTime / life + aSeed.x);   // 0..1 progress
        float rise = p * uHeight * uRise;
        float ang = aSeed.z + p * uSwirl * 3.0 + uTime * 0.3;
        float rad = uRadius * (0.3 + p * uSpread) * (0.4 + aSeed.w * 0.9);
        vec3 wp = uOrigin + vec3(cos(ang) * rad, rise, sin(ang) * rad);
        // wind drift
        wp.x += p * p * uHeight * 0.22;
        wp.z += sin(aSeed.z * 3.0) * p * uHeight * 0.10;
        vWP = wp;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        float grow = 0.5 + p * 1.6;
        gl_PointSize = uSize * grow * (240.0 / max(-mv.z, 1.0));
        gl_Position = projectionMatrix * mv;
        vFade = smoothstep(0.0, 0.12, p) * (1.0 - smoothstep(0.55, 1.0, p));
        vSeed = aSeed.w;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uColor;
      uniform float uAlpha;
      uniform float uRevealRadius; uniform vec3 uRevealCenter; uniform float uRevealWidth;
      varying float vFade;
      varying float vSeed;
      varying vec3 vWP;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        float a = (1.0 - smoothstep(0.4, 1.0, d));
        a *= a;
        // reveal gating: plumes materialize with the wavefront
        float q = uRevealRadius - distance(vWP, uRevealCenter);
        float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
        float rev = smoothstep(0.05, 0.5, s);
        gl_FragColor = vec4(uColor * (0.85 + vSeed * 0.3), a * vFade * uAlpha * rev);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 10;
  return pts;
}

// ---------------------------------------------------------------------------
export function buildFX(scene, fxAnchors) {
  const grp = new THREE.Group();
  grp.name = 'fx';

  // cryogenic venting at the launch vehicle base
  for (const o of fxAnchors.rocketVent) {
    grp.add(makePlume({
      origin: o, count: 90, height: 46, radius: 7, rise: 0.55, swirl: 0.7,
      size: 13, color: 0xe8f4f8, alpha: 0.30, life: 5.0, spread: 1.5,
    }));
  }
  // vent stacks on the umbilical tower
  for (const o of fxAnchors.towerVent) {
    grp.add(makePlume({
      origin: o, count: 46, height: 30, radius: 2.6, rise: 0.8, swirl: 1.2,
      size: 8, color: 0xdceef4, alpha: 0.26, life: 4.2, spread: 1.2,
    }));
  }
  // cooling-tower steam
  for (const o of fxAnchors.coolingTowers) {
    grp.add(makePlume({
      origin: o, count: 130, height: 120, radius: 14, rise: 1.0, swirl: 0.5,
      size: 26, color: 0xe6eef0, alpha: 0.20, life: 9.0, spread: 1.8,
    }));
  }

  // --- SkyNet charging beam ---
  if (fxAnchors.skynetBeam) {
    const beamGeo = new THREE.CylinderGeometry(14, 5.5, 760, 20, 24, true);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        ...revealUniformBlock(),
        uColor: { value: new THREE.Color(0x59e6ff) },
      },
      vertexShader: /* glsl */`
        varying vec2 vUv; varying vec3 vWP; varying vec3 vN;
        void main(){
          vUv = uv;
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWP = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        uniform vec3 uColor; uniform float uTime;
        uniform float uRevealRadius; uniform vec3 uRevealCenter; uniform float uRevealWidth;
        varying vec2 vUv; varying vec3 vWP; varying vec3 vN;
        void main(){
          // soft radial edges via view-angle fresnel
          vec3 vd = normalize(cameraPosition - vWP);
          float face = abs(dot(normalize(vN), vd));
          float edge = pow(1.0 - face, 1.4);
          // rising energy stripes
          float stripes = 0.6 + 0.4 * sin(vUv.y * 90.0 - uTime * 5.0);
          float core = 0.35 + 0.65 * pow(face, 2.0);
          // vertical fade: strong at base, dissolving upward
          float vfade = (1.0 - smoothstep(0.15, 0.95, vUv.y)) * smoothstep(0.0, 0.06, vUv.y);
          float flick = 0.9 + 0.1 * sin(uTime * 13.0 + vUv.y * 20.0);
          float q = uRevealRadius - distance(vWP, uRevealCenter);
          float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
          float rev = smoothstep(0.05, 0.5, s);
          float a = (edge * 0.5 + core * 0.5) * stripes * vfade * flick * 0.5 * rev;
          gl_FragColor = vec4(uColor * (0.8 + stripes * 0.6), a);
        }
      `,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.copy(fxAnchors.skynetBeam).add(V(0, 380, 0));
    beam.renderOrder = 11;
    grp.add(beam);

    // base glow disc
    const discMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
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
          vec2 c = vUv - 0.5;
          float rr = length(c) * 2.0;
          float pulse = 0.75 + 0.25 * sin(uTime * 2.2);
          float rings = 0.7 + 0.3 * sin(rr * 24.0 - uTime * 4.0);
          float a = (1.0 - smoothstep(0.2, 1.0, rr)) * 0.35 * pulse * rings;
          float q = uRevealRadius - distance(vWP, uRevealCenter);
          float s = clamp(q / max(uRevealWidth, 1.0), 0.0, 1.0);
          a *= smoothstep(0.05, 0.5, s);
          gl_FragColor = vec4(uColor * a * 1.6, a);
        }
      `,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(46, 32), discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.copy(fxAnchors.skynetBeam).add(V(0, -134, 0));
    disc.renderOrder = 11;
    grp.add(disc);
  }

  scene.add(grp);
  return { group: grp, update(t) { /* particle shaders use uTime uniform */ } };
}