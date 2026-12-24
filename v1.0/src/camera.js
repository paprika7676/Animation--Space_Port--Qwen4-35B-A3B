// ---------------------------------------------------------------------------
// One-shot cinematic camera: time-parameterized C1-continuous Hermite tracks
// for position, look-at target and focal length (fov). Velocity is smooth by
// construction (shared tangents), so the intro push flows seamlessly into the
// tour and the settle.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { CFG } from './config.js';

// --- scalar C1 track through keyed values ------------------------------------
function scalarTrack(keys) {
  const n = keys.length;
  const ts = keys.map(k => k.t);
  const vs = keys.map(k => k.v);
  // tangents (finite differences; one-sided at the ends)
  const ms = new Array(n);
  for (let i = 0; i < n; i++) {
    if (i === 0) ms[i] = (vs[1] - vs[0]) / Math.max(ts[1] - ts[0], 1e-4);
    else if (i === n - 1) ms[i] = (vs[n - 1] - vs[n - 2]) / Math.max(ts[n - 1] - ts[n - 2], 1e-4);
    else ms[i] = (vs[i + 1] - vs[i - 1]) / Math.max(ts[i + 1] - ts[i - 1], 1e-4);
  }
  return (t) => {
    if (t <= ts[0]) return vs[0];
    if (t >= ts[n - 1]) return vs[n - 1];
    // find segment
    let i = 0;
    while (i < n - 2 && t > ts[i + 1]) i++;
    const h = ts[i + 1] - ts[i];
    const s = (t - ts[i]) / h;
    const s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;
    return h00 * vs[i] + h10 * h * ms[i] + h01 * vs[i + 1] + h11 * h * ms[i + 1];
  };
}

function vecTrack(keys) {
  const tx = scalarTrack(keys.map(k => ({ t: k.t, v: k.v.x })));
  const ty = scalarTrack(keys.map(k => ({ t: k.t, v: k.v.y })));
  const tz = scalarTrack(keys.map(k => ({ t: k.t, v: k.v.z })));
  const out = new THREE.Vector3();
  return (t) => out.set(tx(t), ty(t), tz(t));
}

// ---------------------------------------------------------------------------
// The one-shot: high vantage facing the golden gas giant + central plaza →
// push along the sightline as the wavefront reveal unfolds → dive into the
// plaza → glide down the taxiway through the terminal gate, glass jet bridge
// and concourse → rise past the control tower → settle on a high overlook
// framing stargate, rocket + SkyNet array, mothership and tower cluster.
// ---------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const POS_KEYS = [
  { t: 0.0,  v: V(46, 335, 860) },   // high vantage, south of plaza, facing the giant
  { t: 6.0,  v: V(30, 305, 720) },
  { t: 12.0, v: V(10, 252, 540) },   // pushing forward along the sightline
  { t: 17.0, v: V(-4, 178, 350) },
  { t: 22.0, v: V(-2, 104, 190) },   // diving into the central plaza
  { t: 26.0, v: V(0, 52, 92) },
  { t: 30.0, v: V(6, 20, 44) },      // taxiway level
  { t: 36.0, v: V(78, 15, 41) },     // gliding straight down the taxiway
  { t: 42.0, v: V(152, 14, 40) },
  { t: 46.0, v: V(196, 19, 40) },    // through the terminal gate portal
  { t: 48.0, v: V(216, 21, 40) },    // ramping onto the glass jet bridge
  { t: 50.0, v: V(238, 22, 40) },    // inside the jet bridge
  { t: 54.0, v: V(284, 24, 40) },    // inside the jet bridge
  { t: 58.0, v: V(332, 24, 40) },    // terminal entrance → concourse
  { t: 62.0, v: V(372, 20, 28) },    // concourse: check-in islands, holo displays
  { t: 66.0, v: V(408, 24, 6) },     // café lounge corner
  { t: 70.0, v: V(372, 74, -66) },   // rising out of the atrium
  { t: 74.0, v: V(238, 158, -148) },
  { t: 78.0, v: V(58, 240, -206) },  // rising past the control tower
  { t: 82.0, v: V(-30, 262, -190) },
  { t: 86.0, v: V(-64, 275, -158) }, // settle: high overlook
];

const TGT_KEYS = [
  { t: 0.0,  v: V(-150, 320, -1600) }, // golden gas giant, low in the north
  { t: 7.0,  v: V(-80, 210, -700) },
  { t: 14.0, v: V(-10, 90, -160) },    // sightline drops toward the plaza
  { t: 20.0, v: V(0, 34, -20) },
  { t: 26.0, v: V(10, 22, 30) },       // plaza → taxiway axis
  { t: 34.0, v: V(140, 16, 40) },
  { t: 42.0, v: V(240, 16, 40) },      // down the taxiway
  { t: 48.0, v: V(280, 22, 40) },      // gate portal ahead
  { t: 54.0, v: V(330, 22, 40) },      // jet bridge → entrance
  { t: 60.0, v: V(392, 16, 20) },      // concourse interior down the axis
  { t: 66.0, v: V(378, 12, -34) },     // pan across the café lounge corner
  { t: 71.0, v: V(300, 90, -120) },    // turn toward the tower
  { t: 76.0, v: V(60, 170, -190) },    // past the control tower cab
  { t: 82.0, v: V(-40, 200, 300) },    // swinging to the overlook composition
  { t: 88.0, v: V(-127, 262, 559) },   // stargate / SkyNet / rocket / mothership / towers
];

const FOV_KEYS = [
  { t: 0.0,  v: 48 },
  { t: 16.0, v: 52 },
  { t: 26.0, v: 55 },   // plaza dive: wide
  { t: 34.0, v: 42 },   // taxiway: compressed glide
  { t: 58.0, v: 46 },   // concourse interior
  { t: 70.0, v: 52 },   // rise
  { t: 80.0, v: 52 },
  { t: 88.0, v: 56 },   // overlook: wide balanced composition
];

export function createCameraRig(camera) {
  const pos = vecTrack(POS_KEYS);
  const tgt = vecTrack(TGT_KEYS);
  const fov = scalarTrack(FOV_KEYS);
  const look = new THREE.Vector3();

  function update(t) {
    camera.position.copy(pos(t));
    look.copy(tgt(t));
    camera.lookAt(look);
    const f = fov(t);
    if (Math.abs(camera.fov - f) > 1e-3) {
      camera.fov = f;
      camera.updateProjectionMatrix();
    }
    return look;
  }

  function finalPose() {
    const p = pos(CFG.cinema.duration + 4);
    const l = tgt(CFG.cinema.duration + 4);
    return { position: p.clone(), target: l.clone(), fov: fov(CFG.cinema.duration + 4) };
  }

  return { update, finalPose };
}