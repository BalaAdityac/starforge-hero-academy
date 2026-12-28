# Project StarForge — Hero Space Academy

Zero-PII, offline-first children's space-themed mini-LMS built across **3 screens**:
1. **Launchpad** — Anonymous callsign (no real name/email), age band (`6–8`, `9–12`, `13+`), cosmic hero mentor picker, and topic launcher.
2. **Starship Classroom** — Interactive React video stage powered by `@remotion/player`, real NASA space imagery, Web Speech API narration (*"Read to Me"*), auto-pausing 2-option quiz checkpoints, and voice/text *"Ask the Hero"* Q&A drawer.
3. **Star Map** — XP progress bar, planet badges (`Mercury` → `Saturn`), and IndexedDB **Offline Replay Vault** for zero-Wi-Fi replays.

## Architecture
- **Frontend (`web/`):** React 19 + Vite + TypeScript + Tailwind CSS 4 + `vite-plugin-pwa` (`registerType: 'prompt'`, Workbox caching, `navigateFallbackDenylist: [/^\/api\//]`) + `@remotion/player` + IndexedDB.
- **Backend (`api/`):** Python 3.12 + FastAPI + `uv` + Pydantic v2 + `google-genai` structured output (`response_mime_type='application/json'`, `response_schema=MissionVideoPayload`) + MCP pre-fetch tools (NASA Image & Video Library + verified facts + stateless Streamable HTTP `MCPServer` XP tools) + Cloud Firestore Native mode (with automatic local JSON fallback when GCP isn't configured yet).

## Local Development

### 1. Start the Backend (`api/`)
```bash
cd api
uv sync
# Optional: export GEMINI_API_KEY=... for live Gemini lesson generation
# (Without a key, StarForge uses built-in curated missions + NASA image pre-fetch.)
uv run uvicorn main:app --reload --port 8080
```

### 2. Start the Frontend (`web/`)
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/**` to `http://127.0.0.1:8080`.

### 3. Production Build & PWA Check
```bash
cd web
npm run build
```

## API Endpoints
| Route | Purpose |
| :--- | :--- |
| `GET /api/health` | Service status, active storage backend, Gemini configuration flag |
| `GET /api/heroes` | Static hero mentor roster (cached via Workbox `StaleWhileRevalidate`) |
| `POST /api/missions/generate` | MCP pre-fetch → Gemini structured output → persist 1 mission doc |
| `POST /api/missions/{id}/ask` | Kid-safe in-character Q&A with safety redirection |
| `POST /api/missions/{id}/submit` | Server-side quiz grading + atomic XP & planet badge updates |
| `GET /api/explorers/{id}/progress` | Explorer XP, planet badges, and last 20 mission summaries |

## Deployment (Google Cloud Run + Firebase Hosting)
```bash
# 1. Deploy FastAPI backend (with startup CPU boost & ingress=all for Hosting rewrites)
gcloud run deploy starforge-api \
  --source api \
  --region us-east1 \
  --cpu-boost \
  --ingress=all \
  --allow-unauthenticated

# 2. Deploy PWA frontend + /api/** rewrite
cd web && npm run build && cd ..
firebase deploy
```

## Licensing & Privacy Notes
- **Superhero Mentor Personas (IP Hygiene Note):** Private demo uses *Iron Man*, *Spider-Man*, *Captain Marvel*, and *Thor* personas with custom stylized space-hero portraits (no trademarked Marvel logos). Before any public commercial launch, replace trademarked names and personas with original cosmic hero archetypes in `api/heroes.py` and `web/src/types.ts`.
- **Remotion License:** Free for individuals and companies up to 3 people; 4+ people require a paid Company License.
- **Zero-PII by Design:** Anonymous UUID + playful callsign stored locally in IndexedDB; zero emails, names, ads, or trackers.
