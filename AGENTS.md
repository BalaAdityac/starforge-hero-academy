# AGENTS.md — Project StarForge (Lenovo G50-80 + Credit-Optimized)

## Workspace Rules
1. **Efficiency first:** keep responses concise, read targeted file ranges, make surgical edits, and verify with one targeted command before claiming completion.
2. **Planning & parallel execution:** for multi-step tasks (5+ steps), use `writing-plans` + `planning-with-files` (`task_plan.md`, `findings.md`, `progress.md`). Split independent work with `dispatching-parallel-agents` (max 2–3 concurrent on laptop) and evaluate with `subagent-driven-development` / `requesting-code-review`.
3. **Debug & learn once:** on failures, use `systematic-debugging` before retrying. After a verified fix (passing check + named failure + ruled-out dead end), save it via `self-learning`. Run `verification-before-completion` before declaring done.
4. **3D & UI craft (G50-80 safe):** use `ui-ux-pro-max` local Python BM25 search for design systems, `threejs-scene` + `threejs-*` (`performance`, `geometry`, `materials`, `lighting`, `fundamentals`, `react-three-fiber`) for lightweight WebGL2 3D, `performance` for bundle/CWV budgets, and `g50-80-eco-optimizer` budgets (no heavy WebGPU/SSAO/4K textures/Blender unless requested).
5. **Keep skill count lean:** never bulk-install mega-vaults; keep only specific needed skills in `.agents/skills/` or `~/.gemini/config/skills/`.

## Project StarForge Guardrails
- **3 screens only:** Launchpad (`web/src/screens/Launchpad.tsx`), Starship Classroom (`StarshipClassroom.tsx`), Star Map (`StarMap.tsx`).
- **Zero-PII by design:** anonymous UUID + callsign in IndexedDB (`web/src/lib/db.ts`); no real names, emails, trackers, or client-side Firestore SDK calls (`firestore.rules` stays server-only).
- **Stack:** `api/` = Python 3.12 + FastAPI + `uv` + `google-genai` (`gemini-3.5-flash-lite`) + MCP pre-fetch; `web/` = React 19 + Vite + TypeScript + Tailwind CSS 4 + `vite-plugin-pwa` + `@remotion/player`.
- **IP Hygiene:** current private demo uses Marvel mentor personas (*Iron Man*, *Spider-Man*, *Captain Marvel*, *Thor*) with original portraits; swap back to original cosmic archetypes before public commercial launch.
