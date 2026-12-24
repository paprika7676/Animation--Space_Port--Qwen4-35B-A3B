// ---------------------------------------------------------------------------
// Cyan Orbital Spaceport — main bootstrap: renderer, lighting, scene assembly,
// post-processing, reveal wavefront clock, one-shot cinematic camera, and the
// interactive free-look handoff.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CFG, Reveal, revealRadiusAt } from './config.js';
import { setAnisotropy } from './materials.js';
import { buildPost } from './post.js';
import { createCameraRig } from './camera.js';
import { buildSkyDome, buildGasGiant } from './sky.js';
import { buildDeck } from './deck.js';
import { buildControlTower } from './tower.js';
import { buildTerminal } from './terminal.js';
import { buildOrbital } from './orbital.js';
import { buildSectors } from './sectors.js';
import { buildTraffic } from './traffic.js';
import { buildFX } from './fx.js';

const errBox = document.getElementById('err');
function showErr(e) {
  errBox.style.display = 'block';
  errBox.textContent += (e && (e.stack || e.message) || String(e)) + '\n';
  console.error(e);
}
window.addEventListener('error', (ev) => showErr(ev.error || ev.message));

// --- renderer ---------------------------------------------------------------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);
setAnisotropy(renderer.capabilities.getMaxAnisotropy());

// --- scene / camera ----------------------------------------------------------
const scene = new THREE.Scene();
scene.background = null;
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 12000);
camera.position.set(46, 335, 860);

// --- lighting ------------------------------------------------------------------
const sun = new THREE.DirectionalLight(0xfff2dd, 2.7);
sun.position.copy(CFG.sunDir).multiplyScalar(2200);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 600;
sun.shadow.camera.far = 4200;
const SB = 1050;
sun.shadow.camera.left = -SB;
sun.shadow.camera.right = SB;
sun.shadow.camera.top = SB;
sun.shadow.camera.bottom = -SB;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 1.6;
scene.add(sun, sun.target);

const hemi = new THREE.HemisphereLight(0x3d5a66, 0x0b1114, 0.74);
scene.add(hemi);

// golden bounce from the gas giant
const giantFill = new THREE.DirectionalLight(0xffb877, 0.5);
giantFill.position.set(-0.2, 0.12, -1).multiplyScalar(1000);
scene.add(giantFill);

// cool fill from the anti-sun side (keep shadows readable in space)
const coolFill = new THREE.DirectionalLight(0x6fb7cc, 0.28);
coolFill.position.set(-1, 0.35, 0.6).multiplyScalar(1000);
scene.add(coolFill);

// --- build the world -------------------------------------------------------------
const sky = buildSkyDome();
scene.add(sky);
const giant = buildGasGiant();
scene.add(giant);

const deck = buildDeck(scene);
const tower = buildControlTower(scene);
const terminal = buildTerminal(scene);
const orbital = buildOrbital(scene);
const sectors = buildSectors(scene);
const traffic = buildTraffic(scene, orbital);
const fx = buildFX(scene, sectors.fxAnchors);

// --- post-processing ----------------------------------------------------------------
const post = buildPost(renderer, scene, camera);

// --- camera rig + free-look -----------------------------------------------------------
const rig = createCameraRig(camera);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enabled = false;
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.92;
controls.minDistance = 8;
controls.maxDistance = 5200;

// --- state ----------------------------------------------------------------------------
const state = {
  mode: 'cinema',          // cinema | free
  cinemaT: 0,
  worldT: 0,
  titleShown: false,
  paused: false,
};

const body = document.body;
const boot = document.getElementById('boot');

function enterFreeLook(finalPose, currentLook) {
  state.mode = 'free';
  if (finalPose) {
    camera.position.copy(finalPose.position);
    camera.fov = finalPose.fov;
    camera.updateProjectionMatrix();
    controls.target.copy(finalPose.target);
  } else {
    // seamless handoff: keep the camera exactly where the cinematic left it
    controls.target.copy(currentLook || rig.finalPose().target);
  }
  controls.enabled = true;
  controls.update();
  body.classList.remove('cinema');
  body.classList.remove('title-on');
  body.classList.add('free');
}

function restartCinema() {
  state.mode = 'cinema';
  state.cinemaT = 0;
  controls.enabled = false;
  body.classList.add('cinema');
  body.classList.remove('free');
  state.titleShown = false;
}

document.getElementById('replay').addEventListener('click', restartCinema);
window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space') {
    ev.preventDefault();
    if (state.mode === 'cinema') {
      state.cinemaT = CFG.cinema.duration; // skip to the end
    }
  } else if (ev.key === 'r' || ev.key === 'R') {
    restartCinema();
  }
});

// --- resize -------------------------------------------------------------------------
window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  post.resize(w, h);
});

// --- debug hooks -------------------------------------------------------------------------
window.__sp = {
  state,
  scene, camera, renderer, THREE, controls, rig,
  setTime(t) {
    state.cinemaT = t;
    state.worldT = t;
    state.paused = true;
    if (state.mode === 'free') { state.mode = 'cinema'; controls.enabled = false; body.classList.add('cinema'); body.classList.remove('free'); }
  },
  resume() { state.paused = false; },
  skip() { state.cinemaT = CFG.cinema.duration; },
  revealRadius: () => Reveal.uRevealRadius.value,
  info: () => renderer.info.render,
};

// --- main loop ------------------------------------------------------------------------------
const clock = new THREE.Clock();
let booted = false;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!state.paused) state.worldT += dt;

  // world animation clock (continuous, even in free look)
  Reveal.uTime.value = state.worldT;

  if (state.mode === 'cinema') {
    if (!state.paused) state.cinemaT += dt;
    const look = rig.update(Math.min(state.cinemaT, CFG.cinema.duration + 4));
    if (state.cinemaT >= CFG.cinema.duration) {
      enterFreeLook(null, look);
    }
    // title card window
    if (!state.titleShown && state.cinemaT > 1.4 && state.cinemaT < 9.5) {
      body.classList.add('title-on');
      state.titleShown = true;
    } else if (state.titleShown && state.cinemaT > 9.5) {
      body.classList.remove('title-on');
      state.titleShown = false;
    }
  } else {
    controls.update();
  }

  // reveal wavefront
  Reveal.uRevealRadius.value = revealRadiusAt(state.mode === 'free' ? CFG.reveal.duration + 10 : state.cinemaT);

  // subsystem updates
  tower.update(state.worldT);
  terminal.update(state.worldT);
  orbital.update(state.worldT);
  sectors.update(state.worldT);
  traffic.update(state.worldT);
  fx.update(state.worldT);
  if (giant.userData.spin) giant.userData.spin.rotation.y = state.worldT * 0.004;

  post.composer.render();

  if (!booted) {
    booted = true;
    setTimeout(() => boot.classList.add('gone'), 350);
  }
}

// kick off
rig.update(0);
frame();