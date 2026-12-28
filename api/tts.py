from __future__ import annotations

import hashlib
import logging
import os
import pathlib
from typing import Any

from heroes import get_hero

logger = logging.getLogger(__name__)

TTS_CACHE_DIR = pathlib.Path(
    os.environ.get("STARFORGE_TTS_CACHE", "./data/tts_cache")
)

# Verified live Microsoft Edge Neural voices matched to each Marvel mentor's character archetype.
# Note: These are realistic character-matched neural voices (not voice clones of actors).
HERO_VOICE_CAST: dict[str, dict[str, str]] = {
    "iron-man": {
        "voice": "en-US-AndrewMultilingualNeural",
        "rate": "+6%",
        "pitch": "-2Hz",
        "style_label": "Witty Armored Inventor",
    },
    "thor": {
        "voice": "en-AU-WilliamMultilingualNeural",
        "rate": "-5%",
        "pitch": "-8Hz",
        "style_label": "Booming Asgardian Hero",
    },
    "captain-america": {
        "voice": "en-US-ChristopherNeural",
        "rate": "+0%",
        "pitch": "-2Hz",
        "style_label": "Steady Team Captain",
    },
    "doctor-doom": {
        "voice": "en-GB-OliverNeural",
        "rate": "-9%",
        "pitch": "-14Hz",
        "style_label": "Regal Latverian Sovereign",
    },
    "spider-man": {
        "voice": "en-US-RogerNeural",
        "rate": "+11%",
        "pitch": "+6Hz",
        "style_label": "Lively Neighborhood Hero",
    },
    "captain-marvel": {
        "voice": "en-US-AriaNeural",
        "rate": "+4%",
        "pitch": "+0Hz",
        "style_label": "Confident Cosmic Pilot",
    },
    "black-panther": {
        "voice": "en-KE-ChilembaNeural",
        "rate": "-3%",
        "pitch": "-6Hz",
        "style_label": "Calm Wakandan Innovator",
    },
    "hulk": {
        "voice": "en-US-EricNeural",
        "rate": "-7%",
        "pitch": "-12Hz",
        "style_label": "Gentle Gamma Scientist",
    },
}


def get_voice_config(hero_id: str) -> dict[str, str]:
    hero = get_hero(hero_id)
    return HERO_VOICE_CAST.get(hero["id"], HERO_VOICE_CAST["iron-man"])


def list_voice_cast() -> list[dict[str, Any]]:
    return [
        {"hero_id": hid, **cfg}
        for hid, cfg in HERO_VOICE_CAST.items()
    ]


async def synthesize_hero_speech(hero_id: str, text: str) -> tuple[bytes, str]:
    """Synthesize character-tuned neural MP3 speech via edge-tts with SHA-256 disk cache."""
    clean_text = " ".join(text.strip().split())[:600]
    if not clean_text:
        raise ValueError("Speech text must not be empty.")

    cfg = get_voice_config(hero_id)
    cache_key = hashlib.sha256(
        f"{cfg['voice']}|{cfg['rate']}|{cfg['pitch']}|{clean_text}".encode("utf-8")
    ).hexdigest()[:24]

    TTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = TTS_CACHE_DIR / f"{cache_key}.mp3"

    if cache_path.is_file() and cache_path.stat().st_size > 256:
        return cache_path.read_bytes(), cfg["voice"]

    import edge_tts  # type: ignore[import-not-found]

    communicate = edge_tts.Communicate(
        text=clean_text,
        voice=cfg["voice"],
        rate=cfg["rate"],
        pitch=cfg["pitch"],
    )
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            data = chunk.get("data")
            if isinstance(data, bytes):
                chunks.append(data)

    audio_bytes = b"".join(chunks)
    if len(audio_bytes) < 256:
        raise RuntimeError("TTS returned empty audio payload.")

    try:
        cache_path.write_bytes(audio_bytes)
    except Exception as exc:
        logger.warning("Could not write TTS cache file: %s", exc)

    return audio_bytes, cfg["voice"]
