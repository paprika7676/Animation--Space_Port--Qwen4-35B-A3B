// ---------------------------------------------------------------------------
// Post-processing chain: MSAA (multisampled HDR target) → GTAO → soft-threshold
// bloom → tone-mapped output.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function buildPost(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const w = Math.max(2, size.x | 0), h = Math.max(2, size.y | 0);

  // MSAA: multisampled half-float target for the whole composer chain.
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    samples: 4,
    colorSpace: THREE.LinearSRGBColorSpace,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Ambient occlusion
  const gtao = new GTAOPass(scene, camera, w, h);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({
    radius: 1.4,
    distanceExponent: 1.4,
    thickness: 1.0,
    scale: 1.6,
    samples: 16,
    distanceFallOff: 1.0,
    screenSpaceRadius: false,
  });
  gtao.updatePdMaterial({
    lumaPhi: 8, depthPhi: 2.0, normalPhi: 3.0,
    rings: 2, radius: 4, samples: 16,
  });
  composer.addPass(gtao);

  // Soft-threshold bloom: high threshold so only neon/emissive/hot surfaces
  // bloom; wide radius keeps it soft rather than crunchy.
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.6, 0.85, 0.84);
  composer.addPass(bloom);

  const output = new OutputPass();
  composer.addPass(output);

  function resize(width, height) {
    const W = Math.max(2, width | 0), H = Math.max(2, height | 0);
    composer.setSize(W, H);
    gtao.setSize(W, H);
    bloom.setSize(W, H);
  }

  return { composer, gtao, bloom, renderPass, resize };
}