from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class VideoScene(BaseModel):
    """Flat, Gemini-safe scene schema for @remotion/player rendering."""

    scene_id: int = Field(description="1-based scene number in order")
    duration_seconds: int = Field(
        description="Scene length in seconds between 8 and 18"
    )
    headline: str = Field(
        description="Short punchy 3 to 6 word title displayed on the space stage"
    )
    narration_script: str = Field(
        description="Warm spoken explanation in the hero's voice tailored to the child's age band"
    )
    caption_text: str = Field(
        description="Short readable subtitle matching the narration (1 to 2 sentences)"
    )
    hero_emotion: str = Field(
        description='One of: "excited", "thinking", "curious", "proud"'
    )
    visual_keyword: str = Field(
        description="2 to 4 word space or science phrase used to cue visuals"
    )
    checkpoint_question: str = Field(
        description="Friendly 2-option check-in question at the end of this scene, or empty string if no quiz"
    )
    option_a: str = Field(description="Short answer choice A, or empty string")
    option_b: str = Field(description="Short answer choice B, or empty string")
    correct_option: str = Field(
        description='Either "A", "B", or "" when there is no checkpoint question'
    )


class MissionVideoPayload(BaseModel):
    """Top-level structured lesson payload returned by Gemini and stored in Firestore."""

    mission_title: str = Field(description="Exciting mission name for the child")
    hero_intro: str = Field(
        description="One upbeat opening sentence spoken by the superhero mentor"
    )
    source_fact_summary: str = Field(
        description="Short verified factual summary grounded by MCP pre-fetch"
    )
    nasa_image_url: str = Field(
        description="Authentic NASA image URL returned by MCP pre-fetch"
    )
    scenes: list[VideoScene] = Field(
        min_length=4,
        max_length=6,
        description="4 to 6 ordered animated explainer scenes with at least 2 quiz checkpoints",
    )


class HeroDefinition(BaseModel):
    id: str
    name: str
    title: str
    tagline: str
    accent_color: str
    secondary_color: str
    avatar_url: str
    badge_emoji: str
    sample_style: str


class CustomHeroSpec(BaseModel):
    """User-created superhero mentor passed per mission (zero-PII, client-stored in IndexedDB)."""

    id: str = Field(min_length=2, max_length=80)
    name: str = Field(min_length=2, max_length=32)
    title: str = Field(default="Custom Hero Mentor", min_length=2, max_length=40)
    tagline: str = Field(default="Ready to guide your next mission!", max_length=120)
    accent_color: str = Field(default="#F5B942", max_length=16)
    secondary_color: str = Field(default="#2DD4BF", max_length=16)
    badge_emoji: str = Field(default="🌟", max_length=8)
    teaching_style: str = Field(
        default="Friendly, encouraging, curious mentor who uses fun everyday examples.",
        max_length=220,
    )
    voice_key: str = Field(default="iron-man", max_length=32)


class GenerateMissionRequest(BaseModel):
    explorer_id: str = Field(min_length=3, max_length=120)
    callsign: str = Field(default="Comet-47", min_length=2, max_length=32)
    age_band: Literal["6-8", "9-12", "13+"] = "9-12"
    hero_id: str = "iron-man"
    topic: str = Field(min_length=2, max_length=80)
    custom_hero: CustomHeroSpec | None = None


class MissionRecord(BaseModel):
    mission_id: str
    explorer_id: str
    hero_id: str
    topic: str
    age_band: str
    nasa_image_url: str
    source_fact_summary: str
    payload: MissionVideoPayload
    custom_hero: CustomHeroSpec | None = None
    source_pdf_name: str = ""
    source_pdf_pages: int = 0
    score: int = 0
    correct_answers: int = 0
    total_questions: int = 0
    xp_awarded: int = 0
    completed: bool = False
    ai_source: str = "gemini"
    created_at: str


class AskHeroRequest(BaseModel):
    question: str = Field(min_length=1, max_length=300)
    scene_context: str = Field(default="", max_length=600)
    age_band: Literal["6-8", "9-12", "13+"] = "9-12"


class AskHeroResponse(BaseModel):
    hero_id: str
    hero_name: str
    hero_emotion: str
    answer: str
    safe_redirect: bool = False
    ai_source: str = "gemini"


class SubmitMissionRequest(BaseModel):
    explorer_id: str = Field(min_length=3, max_length=120)
    callsign: str = Field(default="Comet-47", min_length=2, max_length=32)
    age_band: Literal["6-8", "9-12", "13+"] = "9-12"
    answers: dict[str, str] = Field(
        default_factory=dict,
        description="Mapping of scene_id (string) to selected option ('A' or 'B')",
    )


class BadgeItem(BaseModel):
    id: str
    name: str
    planet: str
    description: str
    color: str
    xp_required: int
    unlocked: bool


class SubmitMissionResponse(BaseModel):
    mission_id: str
    correct_answers: int
    total_questions: int
    score: int
    xp_awarded: int
    total_xp: int
    missions_completed: int
    newly_unlocked_badges: list[BadgeItem]
    badges: list[BadgeItem]


class MissionSummary(BaseModel):
    mission_id: str
    hero_id: str
    topic: str
    mission_title: str
    nasa_image_url: str
    score: int
    xp_awarded: int
    completed: bool
    created_at: str


class ExplorerProgressResponse(BaseModel):
    explorer_id: str
    callsign: str
    age_band: str
    total_xp: int
    missions_completed: int
    badges: list[BadgeItem]
    recent_missions: list[MissionSummary]
