# Animation — Space Port

A highly detailed, interactive **pure-code Three.js** sci-fi experience: the
**Cyan Orbital Spaceport**. Procedural hard-surface architecture, orbital
megastructures, a golden ringed gas giant, a spatial-wavefront progressive
reveal, and a continuous one-shot cinematic flythrough that hands off to
free-look exploration.

Every texture, material, model and effect is generated in code — canvas
textures, procedural shaders, parametric geometry. There are no external
assets and no build step.

## Repository layout

```
/
├── README.md          ← you are here (repo index)
├── CHANGELOG.md       ← version history
└── v1.0/              ← first version (frozen; future updates get v1.x/ folders)
    ├── index.html     ← entry point (import map → vendored three)
    ├── src/           ← 15 ES modules: world, sky, reveal, camera, FX, traffic…
    ├── vendor/three/  ← three@0.170.0 (build + addon closure used by the project)
    ├── shots/         ← curated frame captures
    └── README.md      ← project documentation (module map, rendering notes)
```

## Run it

No npm install, no build step — any static file server works:

```bash
cd v1.0
python3 -m http.server 8123 --bind 127.0.0.1
# open http://127.0.0.1:8123/index.html
```

three.js is vendored under `v1.0/vendor/three/`, so the folder is fully
self-contained.

## The experience

- **0–27 s — progressive reveal.** A spatial wavefront sweeps out from the
  central plaza. Every surface passes through *self-drawing cyan-white
  wireframe → matte white clay → grayscale → full color + lighting*, with a
  bright leading edge. The wave crosses the ground base, the orbital
  megastructures, the golden gas giant and the Milky Way in that order.
- **One-shot cinematic.** The camera starts high facing the gas giant and the
  plaza, pushes along the sightline, dives into the plaza, glides down the
  taxiway through the terminal gate portal and the enclosed glass jet bridge
  into the concourse (check-in islands, holographic flight displays, café
  lounge, travelers), rises past the control tower, and settles on a high
  overlook framing the stargate, the rocket + SkyNet array, the mothership and
  the tower cluster.
- **Free look.** After the settle: drag to orbit, wheel to zoom, right-drag to
  pan. `Space` skips to the end, `R` (or the button) replays the cinematic.

## Gallery

| | |
|---|---|
| ![Blueprint opening](v1.0/shots/01-blueprint-open.png) | ![Wavefront sweep](v1.0/shots/02-wavefront-sweep.png) |
| ![Gas giant reveal](v1.0/shots/03-giant-reveal.png) | ![Central plaza](v1.0/shots/04-plaza.png) |
| ![Taxiway glide](v1.0/shots/05-taxiway-gate.png) | ![Glass jet bridge](v1.0/shots/06-jetbridge.png) |
| ![Concourse interior](v1.0/shots/07-concourse.png) | ![Tower & maglev](v1.0/shots/08-tower-maglev.png) |
| ![Overlook finale](v1.0/shots/09-overlook-finale.png) | ![Stargate & mothership](v1.0/shots/10-stargate-mothership.png) |

## Versioning policy

Each released version lives in its own top-level folder (`v1.0/`, future
`v1.1/`, …). A version folder is frozen once published; updates and fixes are
uploaded as new versioned folders and recorded in `CHANGELOG.md`. The repo
root `README.md` links to the latest version.

## Further documentation

Inside each version folder: [`v1.0/README.md`](v1.0/README.md) documents the
module map, the reveal/camera systems, the rendering chain (MSAA → GTAO →
soft-threshold bloom → ACES), instancing/merging strategy and the debug hooks
(`window.__sp`).