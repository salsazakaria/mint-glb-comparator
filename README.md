# Mint — GLB Comparator & Topology Diff Studio

A 100% client-side, zero-upload split-screen 3D `.glb` comparator and topology diff studio styled in the [Mint v3](https://mint-v3.netlify.app/) design system.

## Features

- **Single-Canvas Synchronized Split-Screen (`three`):** One `THREE.WebGLRenderer`, one shared `PerspectiveCamera` + `OrbitControls`, and one local `RoomEnvironment` PMREM texture rendering `sceneA` and `sceneB` via `setViewport()` + `setScissorTest(true)` for zero camera-sync drift.
- **Built-in Procedural Demo Pair:** Loads `Clean_Topology.glb` (6 named meshes: `Base`, `Frame`, `Lid`, `Latch_L`, `Latch_R`, `Core`; ~1,200 triangles; 3 PBR materials) side by side with `Melted_Blob.glb` (single dense ~18,252-triangle noisy mesh) immediately on startup.
- **Dual Drop Zones & Scale Modes:** Drag and drop `.glb` files onto the left or right pane (or drop two files at once). Toggle between **True Scale (1:1)** real-world meters and **Normalized Fit** (`1.0m` max dimension), with automatic floor-snapping (`Y = 0`) and `Box3` centering.
- **Topology Inspection Modes:** Switch between **PBR**, **Clay**, and **Normals** (`1` / `2` / `3`) while toggling an independent zero-z-fighting **Wireframe Overlay** (`W`) with `polygonOffset`. Original PBR materials are preserved in a `WeakMap`.
- **Metric Diff Bar:** Real-time comparison of triangles, named parts/meshes (with expandable parts inspector), materials, real-world dimensions (`W × H × D` in meters), and file size.
- **1600 × 900 PNG Comparison Card Export:** Client-side offscreen Canvas compositor with editable model labels, active shading/scale tags, per-side metrics strip, and `Compared with Mint.gg` watermark.

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```
