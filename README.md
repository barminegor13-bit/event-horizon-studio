# EVENT HORIZON — Relativistic Black Hole Studio

> Real-time WebGL2 / GLSL raymarched relativistic black hole & gravitational lensing studio with procedural Web Audio cosmic soundscape, live astrophysics telemetry, and 4K PNG / WebM capture.

![WebGL2](https://img.shields.io/badge/WebGL2-GLSL%20300%20es-f5a64b?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-6-646cff?style=flat-square)
![Zero Dependencies](https://img.shields.io/badge/Runtime%20Dependencies-0-10b981?style=flat-square)

---

## Highlights

- **Geodesic Gravitational Lensing (Pure GLSL)** — Null-geodesic raymarching around a spinning Kerr-inspired black hole, bending the far side of the accretion disk over and under the shadow, producing photon rings and Einstein-ring starfield distortion.
- **Volumetric Accretion Disk & Relativistic Doppler Beaming** — Multi-octave turbulent plasma sheared by differential Keplerian rotation, brightened and blue-shifted on the approaching limb and red-shifted on the receding limb.
- **Multi-Pass HDR Post-Processing** — Half-float HDR framebuffer (`RGBA16F`), soft-knee bright-pass extraction, ping-pong separable Gaussian bloom, subtle anamorphic lens streaks, radial chromatic aberration, and ACES Filmic tone mapping.
- **Interactive Gravitational Wave Pulses** — Trigger expanding spacetime ripples (`Space`) that physically perturb light rays and produce an accompanying relativistic chirp in the audio engine.
- **5 Curated Astrophysical Presets** — Smoothly morphing camera & shader presets:
  1. **Gargantua** — Extreme-spin golden supermassive black hole
  2. **Sagittarius A\*** — Turbulent crimson-amber Milky Way core
  3. **M87\* Quasar** — Active galactic nucleus with collimated relativistic polar jets
  4. **Cygnus X-1** — High-spin cyan-violet X-ray binary corona
  5. **Aether Void** — Experimental emerald-amethyst gravitational lens
- **Live Relativistic Telemetry** — Real-time calculation of Schwarzschild radius ($R_s$), Kerr ISCO orbital velocity ($\%c$), observer gravitational time dilation ($\sqrt{1 - R_s/r}$), and Hawking temperature ($T_H$).
- **Procedural Web Audio Cosmic Synth** — Zero external audio files; generates a deep gravitational sub-drone, detuned fifth pad, and filtered plasma noise modulated by observer proximity (gravitational redshift).
- **One-Click Capture** — Export crisp PNG snapshots or record 60 FPS WebM video directly from the canvas.

---

## Controls

| Input | Action |
|---|---|
| **Left Drag** | Orbit camera around the singularity |
| **Scroll Wheel / W, S** | Zoom toward / away from the event horizon |
| **A, D / Arrow Keys** | Smooth orbital flight |
| **Double Click** | Reset camera angle |
| **`Space`** | Emit Gravitational Wave pulse |
| **`1` – `5`** | Morph between astrophysical presets |
| **`M`** | Toggle Cosmic Synth Audio |
| **`C`** | Toggle Cinematic Autopilot Orbit |
| **`P`** | Freeze / resume spacetime |
| **`H`** | Hide / show Observatory HUD (pure fullscreen) |

---

## Architecture

```text
src/
├── shaders/
│   ├── fullscreen.vert.ts     # Attribute-less fullscreen triangle vertex shader
│   ├── blackhole.frag.ts      # Null-geodesic raymarcher, FBM disk, Doppler, jets, sky
│   └── post.frag.ts           # Bright-pass, separable Gaussian bloom, ACES composite
├── engine/
│   ├── BlackHoleRenderer.ts   # WebGL2 multi-pass HDR pipeline & FBO management
│   ├── CameraController.ts    # Exponentially damped spherical orbit & autopilot
│   ├── Physics.ts             # Relativistic telemetry (Rs, ISCO, time dilation, T_H)
│   └── AudioEngine.ts         # Procedural Web Audio API cosmic drone & wave synth
├── data/
│   └── presets.ts             # 5 astrophysical presets with palettes & camera rigs
├── ui/
│   └── StudioHUD.ts           # Glassmorphic observatory HUD, sliders, PNG/WebM capture
├── styles.css
└── main.ts
```

---

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```
