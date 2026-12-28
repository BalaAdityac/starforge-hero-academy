from __future__ import annotations

import json
import logging
import os
import pathlib
import re
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from heroes import compute_badges, get_hero, list_public_heroes
from lesson_generator import (
    answer_hero_question,
    generate_mission_payload,
    generate_pdf_mission_payload,
)
from mcp_tools import award_mission_xp, calculate_mission_score, prefetch_mission_context
from pdf_reader import PDFExtractionError, extract_pdf_text
from schemas import (
    AskHeroRequest,
    AskHeroResponse,
    ExplorerProgressResponse,
    GenerateMissionRequest,
    HeroDefinition,
    MissionRecord,
    MissionSummary,
    SubmitMissionRequest,
    SubmitMissionResponse,
)
from store import store
from tts import list_voice_cast, synthesize_hero_speech

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class TTSRequest(BaseModel):
    hero_id: str = "iron-man"
    text: str = Field(min_length=1, max_length=600)

app = FastAPI(
    title="Project StarForge API",
    version="0.1.0",
    description="Zero-PII Space-Themed Children's Hero Mini-LMS Backend",
)

# Dev CORS only; production uses same-origin Firebase Hosting /api/** rewrite or unified Cloud Run container.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "storage": store.backend_name,
        "gemini_configured": bool(
            os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        ),
    }


@app.get("/api/heroes", response_model=list[HeroDefinition])
def get_heroes() -> list[HeroDefinition]:
    """Return the static superhero mentor roster (cached client-side by Workbox)."""
    return list_public_heroes()


@app.get("/api/voices")
def get_voices() -> list[dict[str, str]]:
    """Return the character-matched neural voice cast powered by edge-tts."""
    return list_voice_cast()


@app.post("/api/tts")
async def generate_tts(req: TTSRequest) -> Response:
    """Return realistic cached character-tuned MP3 speech for a superhero mentor."""
    try:
        audio_bytes, voice_name = await synthesize_hero_speech(req.hero_id, req.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.warning("TTS synthesis failed for hero=%s: %s", req.hero_id, exc)
        raise HTTPException(status_code=503, detail="Neural voice temporarily unavailable") from exc
    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={
            "Cache-Control": "public, max-age=86400",
            "X-StarForge-Voice": voice_name,
        },
    )


_IMAGE_PROXY_CACHE: dict[str, tuple[bytes, str]] = {}


@app.get("/api/image-proxy")
async def proxy_nasa_image(url: str) -> Response:
    """Same-origin cached proxy strictly for public NASA archive images (fixes WebGL2 CORS)."""
    import httpx

    cleaned = url.strip()
    if not cleaned.startswith("https://images-assets.nasa.gov/"):
        raise HTTPException(status_code=400, detail="Only NASA archive image URLs are allowed")

    cached = _IMAGE_PROXY_CACHE.get(cleaned)
    if cached is not None:
        raw, ctype = cached
        return Response(
            content=raw,
            media_type=ctype,
            headers={"Cache-Control": "public, max-age=86400"},
        )

    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
            resp = await client.get(cleaned)
            resp.raise_for_status()
            ctype = resp.headers.get("content-type", "image/jpeg").split(";")[0].strip()
            if not ctype.startswith("image/"):
                raise HTTPException(status_code=502, detail="Upstream URL did not return an image")
            raw = resp.content
    except HTTPException:
        raise
    except Exception as exc:
        logger.info("Image proxy failed for %s: %s", cleaned, exc)
        raise HTTPException(status_code=502, detail="Could not load NASA image") from exc

    if len(_IMAGE_PROXY_CACHE) >= 40:
        _IMAGE_PROXY_CACHE.pop(next(iter(_IMAGE_PROXY_CACHE)))
    _IMAGE_PROXY_CACHE[cleaned] = (raw, ctype)
    return Response(
        content=raw,
        media_type=ctype,
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/api/pptx-themes")
def get_pptx_themes() -> list[dict[str, str]]:
    """Return theme-factory presentation themes supported for .pptx deck export."""
    from pptx_export import list_pptx_themes

    return list_pptx_themes()


@app.post("/api/missions/export-pptx")
async def export_mission_pptx(req: dict[str, Any]) -> Response:
    """Export any mission (stored or offline-cached payload) as a real .pptx PowerPoint deck."""
    from heroes import resolve_hero
    from pptx_export import build_mission_pptx

    mission = req.get("mission")
    if not isinstance(mission, dict) or not mission.get("payload"):
        raise HTTPException(status_code=400, detail="Valid mission payload is required")
    theme_id = str(req.get("theme_id") or "midnight-galaxy")
    hero = resolve_hero(str(mission.get("hero_id") or "iron-man"), mission.get("custom_hero"))
    try:
        pptx_bytes = await build_mission_pptx(
            mission=mission,
            hero_name=str(hero.get("name", "Hero Mentor")),
            hero_title=str(hero.get("title", "Space Guide")),
            theme_id=theme_id,
        )
    except Exception as exc:
        logger.warning("PPTX export failed: %s", exc)
        raise HTTPException(status_code=500, detail="Could not generate PPTX deck") from exc

    safe_slug = "".join(ch if ch.isalnum() or ch in "-_" else "-" for ch in str(mission.get("topic") or "mission").lower())[:32].strip("-") or "mission"
    return Response(
        content=pptx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        headers={
            "Content-Disposition": f'attachment; filename="starforge-{safe_slug}.pptx"',
        },
    )


@app.post("/api/missions/generate", response_model=MissionRecord)
async def create_mission(req: GenerateMissionRequest) -> MissionRecord:
    """2-step MCP pre-fetch -> Gemini structured output -> store 1 doc -> return mission JSON."""
    from heroes import resolve_hero

    custom_hero_dict = req.custom_hero.model_dump() if req.custom_hero else None
    hero = resolve_hero(req.hero_id, custom_hero_dict)
    context = await prefetch_mission_context(req.topic)
    payload, ai_source = await generate_mission_payload(
        topic=req.topic,
        hero_id=hero["id"],
        age_band=req.age_band,
        nasa_image_url=context["nasa_image_url"],
        source_fact_summary=context["source_fact_summary"],
        custom_hero=custom_hero_dict,
    )

    quiz_scenes = [s for s in payload.scenes if s.checkpoint_question and s.correct_option in {"A", "B"}]
    mission_id = str(uuid.uuid4())
    record = MissionRecord(
        mission_id=mission_id,
        explorer_id=req.explorer_id,
        hero_id=hero["id"],
        topic=req.topic.strip(),
        age_band=req.age_band,
        nasa_image_url=payload.nasa_image_url,
        source_fact_summary=payload.source_fact_summary,
        payload=payload,
        custom_hero=req.custom_hero,
        score=0,
        correct_answers=0,
        total_questions=len(quiz_scenes),
        xp_awarded=0,
        completed=False,
        ai_source=ai_source,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    store.save_mission(record.model_dump())

    # Ensure explorer exists without counting a mission completed yet.
    store.upsert_explorer(
        explorer_id=req.explorer_id,
        callsign=req.callsign.strip() or "Comet-47",
        age_band=req.age_band,
        xp_delta=0,
        completed_delta=0,
        badge_ids=[],
    )
    return record


@app.post("/api/missions/from-pdf", response_model=MissionRecord)
async def create_mission_from_pdf(
    file: UploadFile = File(...),
    explorer_id: str = Form(...),
    callsign: str = Form("Comet-47"),
    age_band: str = Form("9-12"),
    hero_id: str = Form("iron-man"),
    topic_hint: str = Form(""),
    custom_hero_json: str = Form(""),
) -> MissionRecord:
    """Extract text from an uploaded PDF (never saved raw) and build a Marvel comic lesson."""
    from heroes import resolve_hero

    filename = (file.filename or "study-notes.pdf").strip()[:120]
    raw_bytes = await file.read()
    try:
        pdf_text, total_pages, preview = extract_pdf_text(raw_bytes, filename=filename)
    except PDFExtractionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    custom_hero_dict = None
    custom_hero_model = None
    if custom_hero_json.strip():
        try:
            from schemas import CustomHeroSpec

            parsed_ch = json.loads(custom_hero_json)
            custom_hero_model = CustomHeroSpec(**parsed_ch)
            custom_hero_dict = custom_hero_model.model_dump()
        except Exception:
            custom_hero_dict = None
            custom_hero_model = None

    safe_age = age_band if age_band in {"6-8", "9-12", "13+"} else "9-12"
    hero = resolve_hero(hero_id, custom_hero_dict)

    # Derive a clean topic label for NASA image search & Star Map display
    clean_file_label = re.sub(r"\.pdf$", "", filename, flags=re.IGNORECASE).replace("_", " ").replace("-", " ").strip()
    derived_topic = (topic_hint.strip() or clean_file_label or "PDF Study Mission")[:80]

    context = await prefetch_mission_context(derived_topic)
    payload, ai_source = await generate_pdf_mission_payload(
        pdf_name=filename,
        pdf_text=pdf_text,
        preview=preview,
        topic_hint=topic_hint,
        hero_id=hero["id"],
        age_band=safe_age,
        nasa_image_url=context["nasa_image_url"],
        custom_hero=custom_hero_dict,
    )

    quiz_scenes = [s for s in payload.scenes if s.checkpoint_question and s.correct_option in {"A", "B"}]
    mission_id = str(uuid.uuid4())
    record = MissionRecord(
        mission_id=mission_id,
        explorer_id=explorer_id,
        hero_id=hero["id"],
        topic=derived_topic,
        age_band=safe_age,
        nasa_image_url=payload.nasa_image_url,
        source_fact_summary=payload.source_fact_summary,
        payload=payload,
        custom_hero=custom_hero_model,
        source_pdf_name=filename,
        source_pdf_pages=total_pages,
        score=0,
        correct_answers=0,
        total_questions=len(quiz_scenes),
        xp_awarded=0,
        completed=False,
        ai_source=ai_source,
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    store.save_mission(record.model_dump())

    store.upsert_explorer(
        explorer_id=explorer_id,
        callsign=callsign.strip() or "Comet-47",
        age_band=safe_age,
        xp_delta=0,
        completed_delta=0,
        badge_ids=[],
    )
    return record


@app.post("/api/missions/{mission_id}/ask", response_model=AskHeroResponse)
async def ask_hero(mission_id: str, req: AskHeroRequest) -> AskHeroResponse:
    """Answer a child's follow-up question in character with strict safety rules."""
    from heroes import resolve_hero

    mission = store.get_mission(mission_id)
    if mission is None:
        raise HTTPException(status_code=404, detail="Mission not found")
    custom_hero_dict = mission.get("custom_hero")
    hero = resolve_hero(mission.get("hero_id", "iron-man"), custom_hero_dict)
    answer, emotion, safe_redirect, ai_source = await answer_hero_question(
        question=req.question,
        hero_id=hero["id"],
        topic=mission.get("topic", "space science"),
        scene_context=req.scene_context,
        age_band=req.age_band,
        custom_hero=custom_hero_dict,
    )
    return AskHeroResponse(
        hero_id=hero["id"],
        hero_name=hero["name"],
        hero_emotion=emotion,
        answer=answer,
        safe_redirect=safe_redirect,
        ai_source=ai_source,
    )


@app.post("/api/missions/{mission_id}/submit", response_model=SubmitMissionResponse)
def submit_mission(mission_id: str, req: SubmitMissionRequest) -> SubmitMissionResponse:
    """Validate checkpoint answers server-side and atomically update explorer XP & badges."""
    mission = store.get_mission(mission_id)
    if mission is None:
        raise HTTPException(status_code=404, detail="Mission not found")
    if mission.get("explorer_id") and mission.get("explorer_id") != req.explorer_id:
        raise HTTPException(status_code=403, detail="Mission belongs to a different explorer")

    scenes = mission.get("payload", {}).get("scenes", [])
    quiz_scenes = [
        s for s in scenes if s.get("checkpoint_question") and s.get("correct_option") in {"A", "B"}
    ]
    total_q = len(quiz_scenes)
    correct = 0
    for s in quiz_scenes:
        sid = str(s.get("scene_id"))
        if req.answers.get(sid, "").upper() == str(s.get("correct_option")).upper():
            correct += 1

    score = calculate_mission_score(correct, total_q)
    already_completed = bool(mission.get("completed", False))
    xp_awarded = award_mission_xp(base_xp=50, correct_answers=correct)

    before_explorer = store.get_explorer(req.explorer_id)
    before_xp = int(before_explorer.get("total_xp", 0))
    before_unlocked = {b.id for b in compute_badges(before_xp) if b.unlocked}

    # Award full XP only on first completion to prevent duplicate farming on replays.
    xp_delta = 0 if already_completed else xp_awarded
    completed_delta = 0 if already_completed else 1

    mission["score"] = max(int(mission.get("score", 0)), score)
    mission["correct_answers"] = max(int(mission.get("correct_answers", 0)), correct)
    mission["total_questions"] = total_q
    mission["xp_awarded"] = max(int(mission.get("xp_awarded", 0)), xp_awarded)
    mission["completed"] = True
    store.save_mission(mission)

    prospective_badges = compute_badges(before_xp + xp_delta)
    badge_ids = [b.id for b in prospective_badges if b.unlocked]

    updated = store.upsert_explorer(
        explorer_id=req.explorer_id,
        callsign=req.callsign.strip() or "Comet-47",
        age_band=req.age_band,
        xp_delta=xp_delta,
        completed_delta=completed_delta,
        badge_ids=badge_ids,
    )
    after_badges = compute_badges(int(updated.get("total_xp", 0)))
    newly_unlocked = [b for b in after_badges if b.unlocked and b.id not in before_unlocked]

    return SubmitMissionResponse(
        mission_id=mission_id,
        correct_answers=correct,
        total_questions=total_q,
        score=score,
        xp_awarded=xp_delta,
        total_xp=int(updated.get("total_xp", 0)),
        missions_completed=int(updated.get("missions_completed", 0)),
        newly_unlocked_badges=newly_unlocked,
        badges=after_badges,
    )


@app.get("/api/explorers/{explorer_id}/progress", response_model=ExplorerProgressResponse)
def get_explorer_progress(explorer_id: str) -> ExplorerProgressResponse:
    """Return explorer XP, planet badges, and last 20 mission summaries for the Star Map."""
    explorer = store.get_explorer(explorer_id)
    total_xp = int(explorer.get("total_xp", 0))
    badges = compute_badges(total_xp)
    recent_raw = store.list_recent_missions(explorer_id, limit=20)
    recent_summaries = [
        MissionSummary(
            mission_id=m["mission_id"],
            hero_id=m.get("hero_id", "iron-man"),
            topic=m.get("topic", ""),
            mission_title=m.get("payload", {}).get("mission_title", m.get("topic", "Space Mission")),
            nasa_image_url=m.get("nasa_image_url", ""),
            score=int(m.get("score", 0)),
            xp_awarded=int(m.get("xp_awarded", 0)),
            completed=bool(m.get("completed", False)),
            created_at=m.get("created_at", ""),
        )
        for m in recent_raw
    ]
    return ExplorerProgressResponse(
        explorer_id=explorer_id,
        callsign=explorer.get("callsign", "Comet-47"),
        age_band=explorer.get("age_band", "9-12"),
        total_xp=total_xp,
        missions_completed=int(explorer.get("missions_completed", 0)),
        badges=badges,
        recent_missions=recent_summaries,
    )


# Optional static frontend hosting when bundled into ./static
STATIC_DIR = pathlib.Path(__file__).parent / "static"
if STATIC_DIR.is_dir():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        target = (STATIC_DIR / full_path).resolve()
        if full_path and target.is_file() and STATIC_DIR.resolve() in target.parents:
            return FileResponse(target)
        return FileResponse(STATIC_DIR / "index.html")
