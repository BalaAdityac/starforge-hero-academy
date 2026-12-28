# AGENTS.md — Project StarForge (Lenovo G50-80 + Credit-Optimized)

## Workspace Rules
1. **Efficiency first:** keep responses concise, read targeted file ranges, make surgical edits, and verify with one targeted command before claiming completion.
2. **Planning & parallel execution:** for multi-step tasks (5+ steps), use `writing-plans` + `planning-with-files` (`task_plan.md`, `findings.md`, `progress.md`). Split independent work with `dispatching-parallel-agents` (max 2–3 concurrent on laptop) and evaluate with `subagent-driven-development` / `requesting-code-review`.
3. **Debug & learn once:** on failures, use `systematic-debugging` before retrying. After a verified fix (passing check + named failure + ruled-out dead end), save it via `self-learning`. Run `verification-before-completion` before declaring done.
4. **3D, Video, Audio & UI craft (G50-80 safe):**
   - `ui-ux-pro-max` local Python BM25 search for design systems.
   - `threejs-scene` + `threejs-*` (`performance`, `geometry`, `materials`, `lighting`, `fundamentals`, `react-three-fiber`) for lightweight WebGL2 3D.
   - `gsap-core`, `gsap-timeline`, `gsap-react`, `gsap-performance` for transform/opacity-only 60fps UI & comic choreography (never animate layout properties; disable in Calm Mode).
   - `edge-tts-remotion` for free neural character-matched voiceovers (`POST /api/tts` cached MP3s with Web Speech fallback) + `sound-effects` for offline procedural Web Audio SFX.
   - `gamification-toolkit`, `udl-lesson-auditor`, `checking-for-understanding-protocol-designer`, `adaptive-hint-sequence-designer` for mastery ranks, streaks, UDL accessibility, checkpoints, and gentle retry hints.
   - `performance` + `g50-80-eco-optimizer` budgets (no heavy WebGPU/SSAO/4K textures/Blender unless requested).
5. **Keep skill count lean:** never bulk-install mega-vaults; keep only specific needed skills in `.agents/skills/` (currently 28 lean skills) or `~/.gemini/config/skills/`.

## Project StarForge Guardrails
- **3 screens only:** Launchpad (`web/src/screens/Launchpad.tsx`), Starship Classroom (`StarshipClassroom.tsx`), Star Map (`StarMap.tsx`).
- **Zero-PII by design:** anonymous UUID + callsign in IndexedDB (`web/src/lib/db.ts`); no real names, emails, trackers, or client-side Firestore SDK calls (`firestore.rules` stays server-only).
- **Stack:** `api/` = Python 3.12 + FastAPI + `uv` + `edge-tts` + `google-genai` (`gemini-3.5-flash-lite`) + MCP pre-fetch; `web/` = React 19 + Vite + TypeScript + Tailwind CSS 4 + `vite-plugin-pwa` + `@remotion/player` + `gsap` + `three`.
- **IP Hygiene:** current private demo uses 8 Marvel mentor personas (*Iron Man, Thor, Captain America, Doctor Doom, Spider-Man, Captain Marvel, Black Panther, Hulk*) with custom comic SVG posters and character-matched neural voices (not voice clones); swap before public commercial launch.
