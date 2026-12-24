# Cyan Orbital Spaceport

A highly detailed, interactive **pure-code Three.js** sci-fi spaceport: procedural
hard-surface architecture, orbital megastructures, a golden ringed gas giant, a
spatial-wavefront progressive reveal, and a continuous one-shot cinematic
flythrough that hands off to free-look exploration.

No external assets — every texture, material, model and effect is generated in
code (canvas textures, procedural shaders, parametric geometry).

## Run

```bash
cd cyan-spaceport
python3 -m http.server 8123 --bind 127.0.0.1   # or any static server
# open http://127.0.0.1:8123/index.html
```

Any static file server works. three@0.170.0 is vendored under `vendor/three/`
(build + the addon closure used by the project), so **no npm install is
needed** to run the experience. A `node_modules/` copy may exist locally for
development; it is gitignored and unused at runtime.

## Experience

- **0–27 s** — progressive reveal: a spatial wavefront sweeps out from the
  central plaza. Surfaces pass through *self-drawing cyan-white wireframe →
  matte white clay → grayscale → full color + lighting*, with a bright leading
  edge. The wave crosses the ground base, the orbital megastructures, the
  golden gas giant and the Milky Way in that order.
- **Camera one-shot** — starts high facing the gas giant and the plaza, pushes
  along the sightline, dives into the plaza, glides down the taxiway through
  the terminal gate portal and the enclosed glass jet bridge into the concourse
  (check-in islands, holographic flight displays, café lounge, travelers),
  rises past the control tower, and settles on a high overlook framing the
  stargate, rocket + SkyNet array, mothership and tower cluster.
- **After the settle** — free look: drag to orbit, wheel to zoom, right-drag to
  pan. `R` or the *Replay Cinematic* button restarts the one-shot; `Space`
  skips to the end.

## Module map (`src/`)

| file | role |
|---|---|
| `config.js` | layout anchors, palette, reveal/cinema timing, shared uniforms |
| `reveal.js` | wavefront distance-field GLSL injected into every material |
| `materials.js` | unified material library + procedural canvas textures |
| `hard.js` | hard-surface generators: beveled boxes, chamfered slabs, panel walls, trusses, flanged pipes, louvers, brackets, railings, signage, pads, `Merger` |
| `sky.js` | starfield/Milky Way dome, golden gas giant (bands, storms, limb), layered fine rings |
| `deck.js` | main deck, plaza, taxiways, pads, canopies, crew zones, keel layer, platforms, skybridges, overlook mast |
| `tower.js` | control tower (cab, radars, beacon) |
| `terminal.js` | terminal, curtain wall, banners, gate portal, jet bridges, concourse, shuttles, holo displays |
| `orbital.js` | truss station + solar wings, ring habitat, radio telescope, orbital elevator + climbers, mothership + frigate, stargate, sail probe, satellites, beacon gates |
| `sectors.js` | north maglev/bridge/halls, east spire/domes/residences/data/observatory, west drydock/shipyard, south launch complex + SkyNet array, SW energy/fusion, outer floating terminals & buoys |
| `traffic.js` | pedestrians, ground vehicles, multi-lane spacecraft traffic |
| `fx.js` | GPU particle plumes (cryo venting, steam), SkyNet charging beam |
| `camera.js` | C¹-continuous Hermite tracks for position / look-at / focal length |
| `post.js` | MSAA (multisampled HDR target) → GTAO → soft-threshold bloom → tone-mapped output |
| `main.js` | bootstrap, lighting, clock, reveal drive, cinema→free-look handoff |

## Rendering notes

- Reveal is a single shared wavefront uniform set referenced by every patched
  material (`onBeforeCompile`) and by hand-included GLSL in custom shaders.
- Repeated elements (windows, railing posts, containers, solar panels, stargate
  plates/pods, SkyNet nodes, buoys) use `InstancedMesh`; static decoration is
  merged per material via `Merger`/`BufferGeometryUtils`.
- Textures get mipmaps + anisotropic filtering; layered window panes, light
  strips and backing panels carry deliberate depth offsets to stay crisp.
- Lighting: warm key sun with soft shadows, teal hemisphere fill, golden bounce
  from the gas giant, cool anti-sun fill; neon/emissive surfaces carry the night
  side through selective bloom.

## Debug hooks

`window.__sp` exposes `{ state, scene, camera, renderer, controls, rig,
setTime(t), resume(), skip(), revealRadius(), info() }` — `setTime` pauses the
clock for deterministic frame capture.

Curated frame captures live in `shots/`.