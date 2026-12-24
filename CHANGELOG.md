# Changelog

All notable releases of the Cyan Orbital Spaceport experience. Each version is
published as a frozen top-level folder (`vX.Y/`); this file records what each
one contains.

## v1.0 — 2026-12-24

First version. Pure-code Three.js (vendored r170, no build step, no external
assets).

- **Art direction** — glacier cyan-white ceramic armor, dark teal-gray trusses,
  cyan neon strips, warm interior glow; selective amber / vermilion / warm-yellow
  accents. Reusable hard-surface generators: beveled boxes, chamfered slabs,
  panel walls with real seams, flanged pipes, louvered vents, brackets,
  railings, canvas signage.
- **Deep space** — procedural golden gas giant (cloud bands, storm ovals, limb
  shading, multi-layered fine rings), Milky Way + starfield dome.
- **Orbital megastructures** — truss station with instanced solar wings,
  rotating ring habitat, segmented parabolic radio telescope, orbital elevator
  (tether + counterweight + climber cars), open-frame mothership cradling a
  frigate, tilted ring stargate with warm node pods + cyan energy ring,
  solar-sail probe, satellite formation, navigation beacon gates, multi-lane
  spacecraft traffic.
- **Ground base & districts** — chamfered main deck with illuminated keel
  layer and truss skybridges to five outlying platforms; control tower;
  two-story terminal (glass curtain wall, banners, gate portal, glass jet
  bridges, concourse with check-in islands, holo displays, café, travelers);
  north maglev + trains + twin-tower arch bridge + station halls; east research
  spire with terrace, geodesic domes, terraced residences, data center,
  observatory; west drydock arch with cruiser under maintenance, hangars,
  gantry cranes, hull sections under construction; south launch complex
  (heavy-lift vehicle, umbilical tower, swing arms, cryo venting) beside the
  counter-rotating SkyNet EM array with cable mesh, glowing nodes and charging
  beam; SW energy towers + fusion plant with steam; outer floating cargo
  terminals, container anchorages, mooring buoys.
- **Rendering** — unified material library; InstancedMesh for repeated elements;
  static geometry merged per material; MSAA (multisampled HDR target) → GTAO →
  soft-threshold bloom → ACES output; mipmaps + anisotropic filtering; depth
  offsets on layered panes/strips.
- **Living motion** — one shared clock: ring counter-rotation, radars, cooling
  fans, gantry trolleys, vapor/steam plumes, maglev trains, ships, pedestrians,
  ground vehicles, elevator climbers.
- **Reveal & camera** — spatial-wavefront progressive reveal injected into
  every material shader (wireframe → clay → grayscale → color); C¹-continuous
  Hermite camera tracks for position / look-at / focal length; seamless
  handoff to free-look; skip / replay controls.
- **Verification** — zero console errors across a full paused sweep of the
  90-second timeline plus free-look exercise; frame captures in `v1.0/shots/`.