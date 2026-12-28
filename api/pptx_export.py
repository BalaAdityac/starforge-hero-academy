from __future__ import annotations

import io
import logging
import re
from typing import Any

import httpx
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

logger = logging.getLogger(__name__)

# Safe Office fonts per Anthropic pptx skill (true-to-width across PowerPoint & LibreOffice):
HEAD_FONT = "Cambria"
BODY_FONT = "Calibri"

# Curated palettes sourced directly from Anthropic theme-factory skill themes.
PPTX_THEMES: dict[str, dict[str, str]] = {
    "midnight-galaxy": {
        "name": "Midnight Galaxy",
        "bg": "161028",
        "surface": "261C40",
        "surface_alt": "322554",
        "accent": "F5B942",
        "secondary": "A490C2",
        "text": "F4F4FC",
        "muted": "CFC9E6",
        "dark_text": "161028",
    },
    "tech-innovation": {
        "name": "Tech Innovation",
        "bg": "10141E",
        "surface": "1B2233",
        "surface_alt": "252F47",
        "accent": "00D4FF",
        "secondary": "60A5FA",
        "text": "FFFFFF",
        "muted": "CBD5E1",
        "dark_text": "0B1020",
    },
    "ocean-depths": {
        "name": "Ocean Depths",
        "bg": "101D2B",
        "surface": "1A2E40",
        "surface_alt": "234054",
        "accent": "2DD4BF",
        "secondary": "A8DADC",
        "text": "F1FAEE",
        "muted": "C4E3E5",
        "dark_text": "0D1C26",
    },
    "golden-hour": {
        "name": "Golden Hour",
        "bg": "201814",
        "surface": "322620",
        "surface_alt": "44332A",
        "accent": "F4A900",
        "secondary": "E08A7B",
        "text": "FDF6EC",
        "muted": "E5D2BE",
        "dark_text": "201814",
    },
}


def _rgb(hex_str: str) -> RGBColor:
    clean = hex_str.lstrip("#")
    return RGBColor(int(clean[0:2], 16), int(clean[2:4], 16), int(clean[4:6], 16))


def _clean_title(text: str) -> str:
    """Anthropic pptx rule: never end a slide title with a period."""
    return text.strip().rstrip(".")


def _split_explanation_points(narration: str, caption: str) -> list[str]:
    """Turn spoken explanation into concise, readable bullet points (max 3)."""
    combined = narration.strip() if len(narration.strip()) > len(caption.strip()) else caption.strip()
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", combined) if s.strip()]
    if not sentences:
        return [caption.strip() or "Explore this key idea step by step."]
    return [s[:140] for s in sentences[:3]]


def _set_bg(slide: Any, color: RGBColor) -> None:
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def _add_card(
    slide: Any,
    x: float,
    y: float,
    w: float,
    h: float,
    fill_color: RGBColor,
    rounded: bool = True,
) -> Any:
    """Clean tinted card surface (no edge accent stripes per Anthropic pptx rules)."""
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    shape = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.fill.background()
    if rounded:
        try:
            shape.adjustments[0] = 0.06
        except Exception:
            pass
    return shape


def _add_circle_badge(
    slide: Any,
    x: float,
    y: float,
    size: float,
    label: str,
    fill_color: RGBColor,
    text_color: RGBColor,
    font_size: int = 13,
) -> Any:
    """Repeating visual motif: clean circular numbered/icon badge."""
    circle = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(size), Inches(size))
    circle.fill.solid()
    circle.fill.fore_color.rgb = fill_color
    circle.line.fill.background()
    tf = circle.text_frame
    tf.word_wrap = False
    tf.margin_left = Inches(0)
    tf.margin_right = Inches(0)
    tf.margin_top = Inches(0)
    tf.margin_bottom = Inches(0)
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = label
    r.font.name = BODY_FONT
    r.font.size = Pt(font_size)
    r.font.bold = True
    r.font.color.rgb = text_color
    return circle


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
    font_name: str = BODY_FONT,
) -> Any:
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.04)
    tf.margin_right = Inches(0.04)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)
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


def _add_bullets(
    slide: Any,
    items: list[str],
    x: float,
    y: float,
    w: float,
    h: float,
    font_size: int,
    color: RGBColor,
) -> Any:
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.04)
    tf.margin_right = Inches(0.04)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.LEFT
        p.space_after = Pt(10)
        run = p.add_run()
        run.text = item
        run.font.name = BODY_FONT
        run.font.size = Pt(font_size)
        run.font.color.rgb = color
    return tb


def _add_footer(slide: Any, text: str, slide_num: int, total_slides: int, muted: RGBColor) -> None:
    _add_text(slide, text, 0.55, 5.14, 7.6, 0.3, 10, muted, align=PP_ALIGN.LEFT)
    _add_text(slide, f"{slide_num} / {total_slides}", 8.45, 5.14, 1.0, 0.3, 10, muted, align=PP_ALIGN.RIGHT)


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


def _crop_image_for_box(raw: bytes | None, target_w_in: float, target_h_in: float) -> io.BytesIO | None:
    if not raw:
        return None
    try:
        from PIL import Image

        target_ratio = target_w_in / max(0.1, target_h_in)
        with Image.open(io.BytesIO(raw)) as img:
            rgb = img.convert("RGB")
            iw, ih = rgb.size
            cur_ratio = iw / max(1, ih)
            if cur_ratio > target_ratio:
                new_w = int(ih * target_ratio)
                left = (iw - new_w) // 2
                rgb = rgb.crop((left, 0, left + new_w, ih))
            else:
                new_h = int(iw / target_ratio)
                top = (ih - new_h) // 2
                rgb = rgb.crop((0, top, iw, top + new_h))
            rgb.thumbnail((1080, 760))
            out = io.BytesIO()
            rgb.save(out, format="JPEG", quality=86)
            out.seek(0)
            return out
    except Exception as exc:
        logger.info("PPTX image crop skipped: %s", exc)
        return None


def list_pptx_themes() -> list[dict[str, str]]:
    return [{"id": tid, **cfg} for tid, cfg in PPTX_THEMES.items()]


async def build_mission_pptx(
    mission: dict[str, Any],
    hero_name: str,
    hero_title: str,
    theme_id: str = "midnight-galaxy",
) -> bytes:
    """
    Build a polished, varied-layout 16:9 PowerPoint presentation following
    Anthropic's pptx skill standards:
    - Safe paired typography (Cambria serif headers + Calibri sans body)
    - Minimum 0.5" margins, 0.3-0.5" spacing, left-aligned body copy
    - Zero accent stripes or decorative lines under titles
    - Varied slide layouts (Cover, Briefing Stats, Split Right, Half-Bleed Left,
      Concept Callout, Quiz Review, Summary Takeaways)
    - Embedded verified NASA JPEG imagery & full explanations in Speaker Notes
    """
    theme = PPTX_THEMES.get(theme_id, PPTX_THEMES["midnight-galaxy"])
    bg = _rgb(theme["bg"])
    surface = _rgb(theme["surface"])
    surface_alt = _rgb(theme["surface_alt"])
    accent = _rgb(theme["accent"])
    secondary = _rgb(theme["secondary"])
    text_col = _rgb(theme["text"])
    muted = _rgb(theme["muted"])
    dark_text = _rgb(theme["dark_text"])

    payload = mission.get("payload", {})
    title = _clean_title(str(payload.get("mission_title") or mission.get("topic") or "StarForge Space Mission"))
    intro = str(payload.get("hero_intro") or "").strip()
    fact_summary = str(payload.get("source_fact_summary") or mission.get("source_fact_summary") or "").strip()
    nasa_url = str(mission.get("nasa_image_url") or payload.get("nasa_image_url") or "")
    scenes: list[dict[str, Any]] = list(payload.get("scenes") or [])
    topic = str(mission.get("topic") or "Space Science").strip()

    quiz_scenes = [sc for sc in scenes if sc.get("checkpoint_question") and sc.get("correct_option") in {"A", "B"}]
    total_slides = 2 + len(scenes) + (1 if quiz_scenes else 0) + 1
    footer_label = f"{hero_name}  ·  {title}"

    raw_img = await _fetch_nasa_bytes(nasa_url)

    pres = Presentation()
    pres.slide_width = Inches(10.0)
    pres.slide_height = Inches(5.625)
    blank = pres.slide_layouts[6]

    # --- Slide 1: Cover Slide (Left Title + Right Framed NASA Feature) ---
    s1 = pres.slides.add_slide(blank)
    _set_bg(s1, bg)
    _add_circle_badge(s1, 0.55, 0.72, 0.52, "SF", accent, dark_text, font_size=14)
    _add_text(s1, "StarForge Mission Deck", 1.2, 0.81, 3.8, 0.36, 13, secondary, bold=True)

    _add_text(s1, title, 0.55, 1.48, 4.75, 1.7, 36, text_col, bold=True, font_name=HEAD_FONT)
    _add_text(s1, f"Guided by {hero_name} — {hero_title}", 0.55, 3.28, 4.75, 0.42, 16, accent, bold=True)
    _add_text(s1, intro[:210], 0.55, 3.78, 4.75, 0.95, 14, muted)

    cover_img = _crop_image_for_box(raw_img, 3.7, 3.7)
    if cover_img is not None:
        _add_card(s1, 5.65, 0.72, 3.8, 3.9, surface)
        s1.shapes.add_picture(cover_img, Inches(5.8), Inches(0.87), width=Inches(3.5), height=Inches(3.3))
        _add_text(s1, "NASA Image & Video Library", 5.8, 4.24, 3.5, 0.28, 10, muted, italic=True, align=PP_ALIGN.CENTER)
    else:
        _add_card(s1, 5.65, 0.72, 3.8, 3.9, surface)
        _add_text(s1, topic, 5.95, 2.25, 3.2, 1.0, 26, accent, bold=True, align=PP_ALIGN.CENTER, font_name=HEAD_FONT)

    _add_text(s1, f"Topic: {topic}  |  Theme: {theme['name']}", 0.55, 5.1, 8.9, 0.3, 10, secondary)
    s1.notes_slide.notes_text_frame.text = (
        f"Welcome to {title}, presented by {hero_name}.\n\nOpening line:\n{intro}"
    )

    # --- Slide 2: Mission Briefing (Summary Left + Giant Stat Callouts Right) ---
    s2 = pres.slides.add_slide(blank)
    _set_bg(s2, bg)
    _add_text(s2, "Mission briefing", 0.55, 0.5, 8.9, 0.65, 32, text_col, bold=True, font_name=HEAD_FONT)

    _add_card(s2, 0.55, 1.38, 5.45, 3.35, surface)
    _add_circle_badge(s2, 0.85, 1.65, 0.44, "i", secondary, dark_text, font_size=14)
    _add_text(s2, "What you will learn", 1.42, 1.72, 4.3, 0.36, 18, text_col, bold=True, font_name=HEAD_FONT)
    _add_text(
        s2,
        fact_summary or f"Explore {topic} across {len(scenes)} visual teaching slides with guided explanations.",
        0.85,
        2.28,
        4.85,
        2.15,
        15,
        muted,
    )

    # Two bold stat callout cards
    _add_card(s2, 6.35, 1.38, 3.1, 1.52, surface_alt)
    _add_text(s2, str(len(scenes)), 6.6, 1.5, 2.6, 0.85, 48, accent, bold=True, align=PP_ALIGN.CENTER, font_name=HEAD_FONT)
    _add_text(s2, "Core concept slides", 6.6, 2.38, 2.6, 0.35, 13, muted, bold=True, align=PP_ALIGN.CENTER)

    _add_card(s2, 6.35, 3.21, 3.1, 1.52, surface_alt)
    _add_text(s2, str(len(quiz_scenes)), 6.6, 3.33, 2.6, 0.85, 48, secondary, bold=True, align=PP_ALIGN.CENTER, font_name=HEAD_FONT)
    _add_text(s2, "Interactive checkpoints", 6.6, 4.21, 2.6, 0.35, 13, muted, bold=True, align=PP_ALIGN.CENTER)

    _add_footer(s2, footer_label, 2, total_slides, muted)
    s2.notes_slide.notes_text_frame.text = f"Mission Objective: Learn {topic}.\n\nBackground Summary:\n{fact_summary}"

    # --- Content Slides (Rotating 3 Distinct Layouts per Anthropic pptx rules) ---
    for idx, sc in enumerate(scenes, start=1):
        sl = pres.slides.add_slide(blank)
        _set_bg(sl, bg)
        slide_num = 2 + idx
        layout_kind = (idx - 1) % 3

        headline = _clean_title(str(sc.get("headline") or f"Key Idea {idx}"))
        narration = str(sc.get("narration_script") or "").strip()
        caption = str(sc.get("caption_text") or "").strip()
        kw = str(sc.get("visual_keyword") or topic).strip()
        points = _split_explanation_points(narration, caption)

        if layout_kind == 0:
            # Layout A: Two-column split (Text + Explanation left, Framed photo right)
            _add_circle_badge(sl, 0.55, 0.52, 0.48, str(idx), accent, dark_text, font_size=14)
            _add_text(sl, headline, 1.18, 0.46, 5.1, 0.72, 30, text_col, bold=True, font_name=HEAD_FONT)

            _add_card(sl, 0.55, 1.42, 5.2, 3.22, surface)
            _add_text(sl, "Core explanation", 0.82, 1.62, 4.6, 0.34, 15, accent, bold=True)
            _add_bullets(sl, points, 0.82, 2.08, 4.65, 1.95, 14, text_col)
            _add_text(sl, f"Visual cue: {kw}", 0.82, 4.18, 4.65, 0.3, 11, secondary, italic=True)

            pic = _crop_image_for_box(raw_img, 3.35, 2.95)
            _add_card(sl, 6.05, 1.42, 3.4, 3.22, surface_alt)
            if pic is not None:
                sl.shapes.add_picture(pic, Inches(6.2), Inches(1.57), width=Inches(3.1), height=Inches(2.55))
                _add_text(sl, kw[:36], 6.2, 4.2, 3.1, 0.3, 10, muted, italic=True, align=PP_ALIGN.CENTER)
            else:
                _add_text(sl, kw, 6.25, 2.55, 3.0, 0.8, 22, accent, bold=True, align=PP_ALIGN.CENTER, font_name=HEAD_FONT)

        elif layout_kind == 1:
            # Layout B: Half-bleed visual panel LEFT, Explanation steps RIGHT
            pic = _crop_image_for_box(raw_img, 3.65, 3.9)
            _add_card(sl, 0.55, 0.62, 3.65, 4.05, surface_alt)
            if pic is not None:
                sl.shapes.add_picture(pic, Inches(0.68), Inches(0.75), width=Inches(3.39), height=Inches(3.4))
                _add_text(sl, f"Focus: {kw}", 0.68, 4.24, 3.39, 0.3, 10, muted, italic=True, align=PP_ALIGN.CENTER)
            else:
                _add_text(sl, kw, 0.8, 2.2, 3.15, 0.9, 24, accent, bold=True, align=PP_ALIGN.CENTER, font_name=HEAD_FONT)

            _add_circle_badge(sl, 4.55, 0.58, 0.48, str(idx), secondary, dark_text, font_size=14)
            _add_text(sl, headline, 5.18, 0.52, 4.28, 0.82, 28, text_col, bold=True, font_name=HEAD_FONT)

            step_y = 1.56
            for p_idx, pt_text in enumerate(points[:3], start=1):
                _add_card(sl, 4.55, step_y, 4.9, 0.92, surface)
                _add_circle_badge(sl, 4.74, step_y + 0.25, 0.42, str(p_idx), accent, dark_text, font_size=12)
                _add_text(sl, pt_text, 5.3, step_y + 0.14, 3.95, 0.68, 14, text_col)
                step_y += 1.06

        else:
            # Layout C: Big Key Takeaway Top Card + Split Insight Cards Bottom
            _add_circle_badge(sl, 0.55, 0.52, 0.48, str(idx), accent, dark_text, font_size=14)
            _add_text(sl, headline, 1.18, 0.46, 8.2, 0.72, 32, text_col, bold=True, font_name=HEAD_FONT)

            _add_card(sl, 0.55, 1.38, 8.9, 1.25, surface_alt)
            _add_text(sl, caption or points[0], 0.85, 1.58, 8.3, 0.88, 17, text_col)

            _add_card(sl, 0.55, 2.9, 5.15, 1.78, surface)
            _add_text(sl, "Why it matters", 0.82, 3.08, 4.6, 0.34, 15, accent, bold=True)
            _add_text(
                sl,
                points[1] if len(points) > 1 else (narration[:180] or points[0]),
                0.82,
                3.48,
                4.6,
                1.05,
                14,
                muted,
            )

            _add_card(sl, 6.0, 2.9, 3.45, 1.78, surface)
            pic = _crop_image_for_box(raw_img, 1.35, 1.35)
            if pic is not None:
                sl.shapes.add_picture(pic, Inches(6.2), Inches(3.12), width=Inches(1.35), height=Inches(1.35))
                _add_text(sl, "Visual clue", 7.72, 3.2, 1.55, 0.3, 12, secondary, bold=True)
                _add_text(sl, kw, 7.72, 3.55, 1.55, 0.8, 14, text_col)
            else:
                _add_text(sl, "Visual clue", 6.28, 3.15, 2.9, 0.34, 14, secondary, bold=True)
                _add_text(sl, kw, 6.28, 3.58, 2.9, 0.8, 18, text_col, bold=True, font_name=HEAD_FONT)

        _add_footer(sl, footer_label, slide_num, total_slides, muted)

        notes = f"Slide {idx}: {headline}\n\nSpeaker Explanation ({hero_name}):\n{narration or caption}"
        q_text = str(sc.get("checkpoint_question") or "").strip()
        if q_text:
            notes += (
                f"\n\nCheckpoint Question:\n{q_text}\n"
                f"A) {sc.get('option_a', '')}\nB) {sc.get('option_b', '')}\n"
                f"Correct Answer: {sc.get('correct_option', '')}"
            )
        sl.notes_slide.notes_text_frame.text = notes

    # --- Quiz Checkpoints Review Slide ---
    cur_slide_num = 2 + len(scenes)
    if quiz_scenes:
        cur_slide_num += 1
        sq = pres.slides.add_slide(blank)
        _set_bg(sq, bg)
        _add_text(sq, "Checkpoint quiz review", 0.55, 0.46, 8.9, 0.65, 32, text_col, bold=True, font_name=HEAD_FONT)
        y = 1.32
        for i, qsc in enumerate(quiz_scenes[:3], start=1):
            _add_card(sq, 0.55, y, 8.9, 1.12, surface)
            _add_circle_badge(sq, 0.78, y + 0.32, 0.48, f"Q{i}", accent, dark_text, font_size=12)
            _add_text(sq, str(qsc.get("checkpoint_question") or ""), 1.44, y + 0.14, 7.7, 0.46, 15, text_col, bold=True)
            ans_key = str(qsc.get("correct_option") or "A")
            ans_val = qsc.get("option_a") if ans_key == "A" else qsc.get("option_b")
            _add_text(
                sq,
                f"A) {qsc.get('option_a', '')}    B) {qsc.get('option_b', '')}    —    Answer: {ans_key} ({ans_val})",
                1.44,
                y + 0.64,
                7.7,
                0.36,
                12,
                secondary,
            )
            y += 1.26
        _add_footer(sq, footer_label, cur_slide_num, total_slides, muted)
        sq.notes_slide.notes_text_frame.text = "Use these checkpoint questions to confirm understanding before concluding the mission."

    # --- Final Slide: 3-Column Takeaways & Next Steps ---
    sf = pres.slides.add_slide(blank)
    _set_bg(sf, bg)
    _add_text(sf, "Key takeaways & next mission", 0.55, 0.5, 8.9, 0.65, 32, text_col, bold=True, font_name=HEAD_FONT)

    col_w = 2.78
    gap = 0.28
    for c_idx, sc in enumerate(scenes[:3]):
        cx = 0.55 + c_idx * (col_w + gap)
        _add_card(sf, cx, 1.42, col_w, 2.38, surface)
        _add_circle_badge(sf, cx + 0.24, 1.66, 0.44, str(c_idx + 1), accent if c_idx == 0 else secondary, dark_text, font_size=13)
        _add_text(sf, _clean_title(str(sc.get("headline") or f"Takeaway {c_idx + 1}")), cx + 0.24, 2.24, col_w - 0.48, 0.56, 15, text_col, bold=True, font_name=HEAD_FONT)
        _add_text(sf, str(sc.get("caption_text") or "")[:115], cx + 0.24, 2.86, col_w - 0.48, 0.8, 13, muted)

    _add_card(sf, 0.55, 4.08, 8.9, 0.78, surface_alt)
    _add_text(
        sf,
        f"Ask {hero_name} a follow-up question in StarForge, or launch a new Space Mission to earn your next planet badge!",
        0.82,
        4.28,
        8.35,
        0.4,
        14,
        accent,
        bold=True,
    )
    _add_footer(sf, footer_label, total_slides, total_slides, muted)
    sf.notes_slide.notes_text_frame.text = f"Wrap up {title}. Review the 3 takeaways aloud and invite students to ask follow-up questions."

    buf = io.BytesIO()
    pres.save(buf)
    return buf.getvalue()
