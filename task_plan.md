# Project StarForge — Enhancement Plan

Goal: Enhance Project StarForge using the installed `.agents/skills/` stack while keeping Lenovo G50-80 hardware budgets and token/credit efficiency strictly enforced.

## Steps
1. **Plan & UX Discovery (`planning-with-files`, `ui-ux-pro-max`)**: Run local stdlib BM25 search (0 LLM tokens) for UI/color/UX guidance and inspect `threejs-performance` budgets.
2. **Lightweight 3D Backdrop (`g50-80-eco-optimizer`, `threejs-scene`, `threejs-performance`, `threejs-fundamentals`)**: Add `three` (zero R3F overhead) and build a single lazy-loaded WebGL2 `OrbitalCanvas.tsx` (≤ 4 draw calls, < 3k triangles, DPR ≤ 1.5, pauses on `document.hidden` & `calmMode`, mentor-accent reactive planet & ring, clean WebGL disposal + CSS fallback).
3. **Performance & Code Splitting (`performance`)**: Fix Vite's 698 kB single-chunk warning via `React.lazy` routes (`StarshipClassroom`, `StarMap`, `OrbitalCanvas`) and `rollupOptions.output.manualChunks` (`react-vendor`, `remotion-vendor`, `three-vendor`).
4. **Classroom UX & Accessibility Polish (`ui-ux-pro-max`)**: Add keyboard shortcuts (`Space`, `ArrowLeft`/`ArrowRight`, `a` for Ask Hero), live speaking pulse indicator when `Read to Me` is active, and mission hero-filter chips on `StarMap`.
5. **Verification (`verification-before-completion`, `requesting-code-review`)**: Run `npm run build` (verify chunk sizes & PWA precache), run targeted API check, rebuild `api/static`, and update `progress.md`.
