from __future__ import annotations

import io
import logging
from typing import Any

import httpx
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

logger = logging.getLogger(__name__)

# Curated palettes sourced directly from Anthropic theme-factory skill themes.
PPTX_THEMES: dict[str, dict[str, str]] = {
    "midnight-galaxy": {
        "name": "Midnight Galaxy",
        "bg": "1B1530",
        "surface": "2B1E3E",
        "accent": "F5B942",
        "secondary": "A490C2",
        "text": "F4F4FC",
        "muted": "C8C4E0",
        "dark_text": "161126",
    },
    "tech-innovation": {
        "name": "Tech Innovation",
        "bg": "121622",
        "surface": "1E2433",
        "accent": "00D4FF",
        "secondary": "3B82F6",
        "text": "FFFFFF",
        "muted": "CBD5E1",
        "dark_text": "0B1020",
    },
    "ocean-depths": {
        "name": "Ocean Depths",
        "bg": "14202E",
        "surface": "1D3142",
        "accent": "2DD4BF",
        "secondary": "A8DADC",
        "text": "F1FAEE",
        "muted": "C2E2E4",
        "dark_text": "0D1C26",
    },
    "golden-hour": {
        "name": "Golden Hour",
        "bg": "261E19",
        "surface": "3A2E27",
        "accent": "F4A900",
        "secondary": "E08A7B",
        "text": "FDF6EC",
        "muted": "DECBB7",
        "dark_text": "241A13",
    },
}


def _rgb(hex_str: str) -> RGBColor:
    clean = hex_str.lstrip("#")
    return RGBColor(int(clean[0:2], 16), int(clean[2:4], 16), int(clean[4:6], 16))


def _set_bg(slide: Any, color: RGBColor) -> None:
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def _add_rect(
    slide: Any,
    x: float,
    y: float,
    w: float,
    h: float,
    fill_color: RGBColor,
    border_color: RGBColor | None = None,
    border_pt: float = 0,
    rounded: bool = True,
) -> Any:
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    if border_color and border_pt > 0:
        shape.line.color.rgb = border_color
        shape.line.width = Pt(border_pt)
    else:
        shape.line.fill.background()
    if rounded:
        try:
            shape.adjustments[0] = 0.08
        except Exception:
            pass
    return shape


def _add_text(
    slide: Any,
    text: str,
    x: float,
    y: float,
    w: float,
    h: float,
    font_size: int,
    color: RGBColor,
    bold: bool = False,
    italic: bool = False,
    align: Any = PP_ALIGN.LEFT,
    font_name: str = "Calibri",
) -> Any:
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.06)
    tf.margin_right = Inches(0.06)
    tf.margin_top = Inches(0.04)
    tf.margin_bottom = Inches(0.04)
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.name = font_name
    run.font.size = Pt(font_size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    return tb


async def _fetch_nasa_bytes(url: str) -> bytes | None:
    if not url or not url.startswith("https://images-assets.nasa.gov/"):
        return None
    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
            resp = await client.get(url)
            if resp.status_code == 200 and resp.headers.get("content-type", "").startswith("image/"):
                return resp.content
    except Exception as exc:
        logger.info("PPTX NASA image embed skipped: %s", exc)
    return None


def _normalize_image_for_pptx(raw: bytes | None) -> io.BytesIO | None:
    if not raw:
        return None
    try:
        from PIL import Image

        with Image.open(io.BytesIO(raw)) as img:
            rgb = img.convert("RGB")
            rgb.thumbnail((960, 720))
            out = io.BytesIO()
            rgb.save(out, format="JPEG", quality=86)
            out.seek(0)
            return out
    except Exception as exc:
        logger.info("PPTX image normalization skipped: %s", exc)
        return None


def list_pptx_themes() -> list[dict[str, str]]:
    return [{"id": tid, **cfg} for tid, cfg in PPTX_THEMES.items()]


async def build_mission_pptx(
    mission: dict[str, Any],
    hero_name: str,
    hero_title: str,
    theme_id: str = "midnight-galaxy",
) -> bytes:
    """Build a polished 16:9 structured PowerPoint deck for any StarForge mission."""
    theme = PPTX_THEMES.get(theme_id, PPTX_THEMES["midnight-galaxy"])
    bg = _rgb(theme["bg"])
    surface = _rgb(theme["surface"])
    accent = _rgb(theme["accent"])
    secondary = _rgb(theme["secondary"])
    text_col = _rgb(theme["text"])
    muted = _rgb(theme["muted"])
    dark_text = _rgb(theme["dark_text"])

    payload = mission.get("payload", {})
    title = str(payload.get("mission_title") or mission.get("topic") or "StarForge Space Mission")
    intro = str(payload.get("hero_intro") or "")
    fact_summary = str(payload.get("source_fact_summary") or mission.get("source_fact_summary") or "")
    nasa_url = str(mission.get("nasa_image_url") or payload.get("nasa_image_url") or "")
    scenes: list[dict[str, Any]] = list(payload.get("scenes") or [])
    topic = str(mission.get("topic") or "Space Science")

    raw_img = await _fetch_nasa_bytes(nasa_url)

    pres = Presentation()
    pres.slide_width = Inches(10.0)
    pres.slide_height = Inches(5.625)
    blank = pres.slide_layouts[6]

    # --- Slide 1: Cover Slide ---
    s1 = pres.slides.add_slide(blank)
    _set_bg(s1, bg)
    _add_rect(s1, 0.55, 0.65, 2.9, 0.42, accent, rounded=True)
    _add_text(s1, "STARFORGE MISSION DECK", 0.55, 0.66, 2.9, 0.4, 12, dark_text, bold=True, align=PP_ALIGN.CENTER)

    cover_img = _normalize_image_for_pptx(raw_img)
    if cover_img is not None:
        _add_rect(s1, 5.75, 0.85, 3.7, 3.9, surface, border_color=accent, border_pt=2.5, rounded=True)
        s1.shapes.add_picture(cover_img, Inches(5.9), Inches(1.0), width=Inches(3.4))
        _add_text(s1, "Source: NASA Image Archive", 5.9, 4.32, 3.4, 0.32, 10, muted, italic=True, align=PP_ALIGN.CENTER)

    _add_text(s1, title, 0.55, 1.35, 4.95, 1.75, 34, text_col, bold=True)
    _add_text(s1, f"Led by {hero_name}  |  {hero_title}", 0.55, 3.25, 4.95, 0.48, 16, accent, bold=True)
    _add_text(s1, intro[:240], 0.55, 3.85, 4.95, 1.0, 14, muted)
    _add_text(s1, f"Topic: {topic}   •   Theme: {theme['name']}", 0.55, 5.05, 8.9, 0.35, 11, secondary)
    s1.notes_slide.notes_text_frame.text = f"Welcome to {title}, presented by {hero_name}. {intro}"

    # --- Slide 2: Mission Briefing ---
    s2 = pres.slides.add_slide(blank)
    _set_bg(s2, bg)
    _add_text(s2, "Mission Briefing & Fact File", 0.6, 0.5, 8.8, 0.65, 28, text_col, bold=True)
    _add_rect(s2, 0.6, 1.3, 5.6, 3.5, surface, border_color=secondary, border_pt=1.5, rounded=True)
    _add_text(s2, "WHAT YOU WILL EXPLORE", 0.85, 1.55, 5.1, 0.35, 12, accent, bold=True)
    _add_text(s2, fact_summary or f"Explore {topic} through {len(scenes)} interactive comic panels.", 0.85, 2.0, 5.1, 2.4, 17, text_col)

    _add_rect(s2, 6.5, 1.3, 2.9, 1.6, surface, border_color=accent, border_pt=1.5, rounded=True)
    _add_text(s2, str(len(scenes)), 6.5, 1.48, 2.9, 0.8, 42, accent, bold=True, align=PP_ALIGN.CENTER)
    _add_text(s2, "Teaching Slides", 6.5, 2.32, 2.9, 0.38, 13, muted, bold=True, align=PP_ALIGN.CENTER)

    quiz_count = sum(1 for sc in scenes if sc.get("checkpoint_question") and sc.get("correct_option") in {"A", "B"})
    _add_rect(s2, 6.5, 3.2, 2.9, 1.6, surface, border_color=secondary, border_pt=1.5, rounded=True)
    _add_text(s2, str(quiz_count), 6.5, 3.38, 2.9, 0.8, 42, secondary, bold=True, align=PP_ALIGN.CENTER)
    _add_text(s2, "Quiz Checkpoints", 6.5, 4.22, 2.9, 0.38, 13, muted, bold=True, align=PP_ALIGN.CENTER)
    _add_text(s2, f"{hero_name} • StarForge Hero Academy", 0.6, 5.08, 8.8, 0.32, 11, muted)
    s2.notes_slide.notes_text_frame.text = fact_summary

    # --- Content Slides (1 message per slide + narration in Speaker Notes) ---
    for idx, sc in enumerate(scenes, start=1):
        sl = pres.slides.add_slide(blank)
        _set_bg(sl, bg)

        _add_rect(sl, 0.6, 0.45, 1.6, 0.38, accent, rounded=True)
        _add_text(sl, f"PANEL {idx} / {len(scenes)}", 0.6, 0.46, 1.6, 0.36, 11, dark_text, bold=True, align=PP_ALIGN.CENTER)

        emotion = str(sc.get("hero_emotion") or "excited").upper()
        _add_rect(sl, 2.35, 0.45, 1.45, 0.38, surface, border_color=secondary, border_pt=1, rounded=True)
        _add_text(sl, emotion, 2.35, 0.46, 1.45, 0.36, 11, secondary, bold=True, align=PP_ALIGN.CENTER)

        _add_text(sl, str(sc.get("headline") or f"Scene {idx}"), 0.6, 1.0, 5.2, 1.05, 27, text_col, bold=True)

        _add_rect(sl, 0.6, 2.2, 5.15, 2.05, surface, border_color=accent, border_pt=1.5, rounded=True)
        _add_text(sl, str(sc.get("caption_text") or sc.get("narration_script") or ""), 0.82, 2.4, 4.7, 1.65, 16, text_col)

        kw = str(sc.get("visual_keyword") or topic)
        _add_text(sl, f"Visual Focus: {kw}", 0.6, 4.42, 5.15, 0.38, 12, secondary, italic=True)

        slide_img = _normalize_image_for_pptx(raw_img)
        if slide_img is not None:
            _add_rect(sl, 6.05, 1.0, 3.35, 3.7, surface, border_color=secondary, border_pt=1.5, rounded=True)
            sl.shapes.add_picture(slide_img, Inches(6.18), Inches(1.15), width=Inches(3.09))
            _add_text(sl, kw[:32], 6.18, 4.25, 3.09, 0.32, 11, muted, align=PP_ALIGN.CENTER)
        else:
            _add_rect(sl, 6.05, 1.0, 3.35, 3.7, surface, border_color=accent, border_pt=1.5, rounded=True)
            _add_text(sl, kw.upper(), 6.25, 2.35, 2.95, 1.0, 20, accent, bold=True, align=PP_ALIGN.CENTER)

        _add_text(sl, f"{hero_name} • {title}", 0.6, 5.08, 8.8, 0.32, 10, muted)

        notes = str(sc.get("narration_script") or "")
        q_text = str(sc.get("checkpoint_question") or "")
        if q_text:
            notes += f"\n\nCHECKPOINT QUIZ: {q_text}\nA) {sc.get('option_a', '')}\nB) {sc.get('option_b', '')}\nAnswer: {sc.get('correct_option', '')}"
        sl.notes_slide.notes_text_frame.text = notes

    # --- Quiz Recap Slide ---
    quiz_scenes = [sc for sc in scenes if sc.get("checkpoint_question") and sc.get("correct_option") in {"A", "B"}]
    if quiz_scenes:
        sq = pres.slides.add_slide(blank)
        _set_bg(sq, bg)
        _add_text(sq, "Checkpoint Quiz Review", 0.6, 0.45, 8.8, 0.65, 28, text_col, bold=True)
        y = 1.25
        for i, qsc in enumerate(quiz_scenes[:3], start=1):
            _add_rect(sq, 0.6, y, 8.8, 1.12, surface, border_color=accent, border_pt=1.2, rounded=True)
            _add_text(sq, f"Q{i}. {qsc.get('checkpoint_question', '')}", 0.85, y + 0.1, 8.3, 0.48, 15, text_col, bold=True)
            ans_key = str(qsc.get("correct_option") or "A")
            ans_val = qsc.get("option_a") if ans_key == "A" else qsc.get("option_b")
            _add_text(sq, f"A) {qsc.get('option_a', '')}    B) {qsc.get('option_b', '')}    |    Answer: {ans_key} ({ans_val})", 0.85, y + 0.62, 8.3, 0.36, 12, accent)
            y += 1.28
        _add_text(sq, "Zero-PII Offline Mission Deck • StarForge Hero Academy", 0.6, 5.08, 8.8, 0.32, 11, muted)

    buf = io.BytesIO()
    pres.save(buf)
    return buf.getvalue()
