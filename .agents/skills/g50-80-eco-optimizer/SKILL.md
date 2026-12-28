---
name: g50-80-eco-optimizer
description: Enforces hardware-safe WebGL2 3D budgets, low CPU/RAM usage, and token/credit optimization tuned for Lenovo G50-80 laptops (dual-core Broadwell CPU, 4-8 GB RAM, Intel HD 5500 / entry AMD R5). Use when adding 3D scenes, animations, shaders, builds, or running multi-step agent tasks.
---
# G50-80 Eco Optimizer

Target hardware profile: **Lenovo G50-80** (dual-core Broadwell CPU, 4–8 GB RAM, Intel HD 5500 / entry AMD R5).

## 1. WebGL2 / 3D Rendering Budgets
- Use **WebGL2** only (`antialias: true` optional, `powerPreference: "default"`). Avoid WebGPU, raytracing, SSAO, volumetric fog, FFT ocean passes, or multi-pass bloom pipelines.
- Cap device pixel ratio: `Math.min(window.devicePixelRatio, 1.5)`.
- Keep draw calls **≤ 50** per frame using `InstancedMesh`, `BatchedMesh`, or merged geometries.
- Keep triangle count **≤ 50k** active triangles; textures **≤ 1024×1024** (prefer procedural canvas/code-built geometry over large GLB assets).
- Avoid dynamic shadow cascades; use a single soft directional key light + hemisphere/ambient fill or baked gradients.
- Respect `prefers-reduced-motion` and Calm Mode: pause animation loops when tab is hidden (`document.hidden`) or modal overlays are open.

## 2. CPU, RAM & Build Hygiene
- Never install or spawn heavy background watchers, Blender/MCP Blender servers, Rust frame-capture recorders, or parallel headless Chromium loops.
- Limit concurrent subagents/parallel workers to **2–3 max**.
- Clean temporary build caches and avoid duplicating giant static assets or `node_modules`.
- Prefer browser-native APIs (Web Speech API, IndexedDB, CSS transitions) and Remotion Player client-side rendering over local MP4 encoding.

## 3. Token & Credit Optimization
- Read targeted line ranges instead of re-reading unchanged full files.
- Batch independent file edits and reads in parallel turns.
- Use local deterministic tools first (e.g., `ui-ux-pro-max` stdlib Python BM25 search instead of LLM brainstorming).
- Track multi-step tasks on disk (`task_plan.md`, `findings.md`, `progress.md`) rather than repeating long plans in chat.
- Verify fixes with one targeted command before claiming completion; stop retry loops with `systematic-debugging`.
