from __future__ import annotations

import asyncio
import hashlib
import logging
import os
import pathlib
from typing import Any

from heroes import get_hero

logger = logging.getLogger(__name__)

_INFLIGHT_LOCKS: dict[str, asyncio.Lock] = {}


def _get_lock(key: str) -> asyncio.Lock:
    lock = _INFLIGHT_LOCKS.get(key)
    if lock is None:
        lock = asyncio.Lock()
        _INFLIGHT_LOCKS[key] = lock
    return lock

TTS_CACHE_DIR = pathlib.Path(
    os.environ.get("STARFORGE_TTS_CACHE", "./data/tts_cache")
)

# Verified live Microsoft Edge Neural voices matched to each Marvel mentor's archetype.
# Note: These are realistic character-matched neural voices (not unauthorized actor clones).
# Optional studio upgrade: set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_<HERO_ID>
# (e.g., ELEVENLABS_VOICE_IRON_MAN) to synthesize with your own authorized ElevenLabs voices.
HERO_VOICE_CAST: dict[str, dict[str, str]] = {
    "iron-man": {
        "voice": "en-US-AndrewMultilingualNeural",
        "rate": "+5%",
        "pitch": "-2Hz",
        "style_label": "Witty Armored Inventor",
        "env_key": "ELEVENLABS_VOICE_IRON_MAN",
    },
    "thor": {
        "voice": "en-AU-WilliamMultilingualNeural",
        "rate": "-6%",
        "pitch": "-10Hz",
        "style_label": "Booming Asgardian Hero",
        "env_key": "ELEVENLABS_VOICE_THOR",
    },
    "captain-america": {
        "voice": "en-US-GuyNeural",
        "rate": "-2%",
        "pitch": "-3Hz",
        "style_label": "Steady Team Captain",
        "env_key": "ELEVENLABS_VOICE_CAPTAIN_AMERICA",
    },
    "doctor-doom": {
        "voice": "en-GB-OliverNeural",
        "rate": "-10%",
        "pitch": "-16Hz",
        "style_label": "Regal Latverian Sovereign",
        "env_key": "ELEVENLABS_VOICE_DOCTOR_DOOM",
    },
    "spider-man": {
        "voice": "en-US-BrianMultilingualNeural",
        "rate": "+10%",
        "pitch": "+5Hz",
        "style_label": "Lively Neighborhood Hero",
        "env_key": "ELEVENLABS_VOICE_SPIDER_MAN",
    },
    "captain-marvel": {
        "voice": "en-US-AvaMultilingualNeural",
        "rate": "+3%",
        "pitch": "-1Hz",
        "style_label": "Confident Cosmic Pilot",
        "env_key": "ELEVENLABS_VOICE_CAPTAIN_MARVEL",
    },
    "black-panther": {
        "voice": "en-KE-ChilembaNeural",
        "rate": "-4%",
        "pitch": "-7Hz",
        "style_label": "Calm Wakandan Innovator",
        "env_key": "ELEVENLABS_VOICE_BLACK_PANTHER",
    },
    "hulk": {
        "voice": "en-US-ChristopherNeural",
        "rate": "-8%",
        "pitch": "-14Hz",
        "style_label": "Gentle Gamma Scientist",
        "env_key": "ELEVENLABS_VOICE_HULK",
    },
}


def get_voice_config(hero_id: str) -> dict[str, str]:
    hero = get_hero(hero_id)
    return HERO_VOICE_CAST.get(hero["id"], HERO_VOICE_CAST["iron-man"])


def _get_elevenlabs_voice_id(cfg: dict[str, str]) -> str | None:
    if not os.environ.get("ELEVENLABS_API_KEY", "").strip():
        return None
    env_key = cfg.get("env_key", "")
    voice_id = os.environ.get(env_key, "").strip() if env_key else ""
    return voice_id or None


def list_voice_cast() -> list[dict[str, Any]]:
    cast: list[dict[str, Any]] = []
    for hid, cfg in HERO_VOICE_CAST.items():
        has_el = _get_elevenlabs_voice_id(cfg) is not None
        cast.append(
            {
                "hero_id": hid,
                "voice": cfg["voice"],
                "rate": cfg["rate"],
                "pitch": cfg["pitch"],
                "style_label": cfg["style_label"],
                "provider": "elevenlabs" if has_el else "edge-tts",
                "elevenlabs_env": cfg["env_key"],
            }
        )
    return cast


async def _synthesize_elevenlabs(voice_id: str, text: str) -> bytes:
    """Call ElevenLabs Multilingual v2 API when authorized API key + voice ID are configured."""
    import httpx

    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
    headers = {
        "xi-api-key": api_key,
        "accept": "audio/mpeg",
        "content-type": "application/json",
    }
    payload = {
        "text": text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": 0.45,
            "similarity_boost": 0.78,
            "style": 0.35,
            "use_speaker_boost": True,
        },
    }
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        return resp.content


async def synthesize_hero_speech(hero_id: str, text: str) -> tuple[bytes, str]:
    """Synthesize character-tuned neural MP3 speech with optional ElevenLabs hook and SHA-256 disk cache."""
    clean_text = " ".join(text.strip().split())[:600]
    if not clean_text:
        raise ValueError("Speech text must not be empty.")

    cfg = get_voice_config(hero_id)
    el_voice_id = _get_elevenlabs_voice_id(cfg)
    provider_tag = f"elevenlabs:{el_voice_id}" if el_voice_id else f"edge:{cfg['voice']}"

    cache_key = hashlib.sha256(
        f"{provider_tag}|{cfg['rate']}|{cfg['pitch']}|{clean_text}".encode("utf-8")
    ).hexdigest()[:24]

    TTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = TTS_CACHE_DIR / f"{cache_key}.mp3"

    if cache_path.is_file() and cache_path.stat().st_size > 256:
        return cache_path.read_bytes(), (provider_tag if el_voice_id else cfg["voice"])

    if el_voice_id:
        try:
            audio_bytes = await _synthesize_elevenlabs(el_voice_id, clean_text)
            if len(audio_bytes) >= 256:
                try:
                    cache_path.write_bytes(audio_bytes)
                except Exception as exc:
                    logger.warning("Could not write ElevenLabs TTS cache file: %s", exc)
                return audio_bytes, provider_tag
        except Exception as exc:
            logger.warning("ElevenLabs synthesis failed for %s; falling back to edge-tts: %s", hero_id, exc)

    # Edge-TTS fallback (or primary when ElevenLabs is not configured)
    edge_key = hashlib.sha256(
        f"edge:{cfg['voice']}|{cfg['rate']}|{cfg['pitch']}|{clean_text}".encode("utf-8")
    ).hexdigest()[:24]
    edge_cache_path = TTS_CACHE_DIR / f"{edge_key}.mp3"
    if edge_cache_path.is_file() and edge_cache_path.stat().st_size > 256:
        return edge_cache_path.read_bytes(), cfg["voice"]

    async with _get_lock(edge_key):
        # Double-check after waiting for any concurrent preload/play request
        if edge_cache_path.is_file() and edge_cache_path.stat().st_size > 256:
            return edge_cache_path.read_bytes(), cfg["voice"]

        import edge_tts  # type: ignore[import-not-found]

        async def _fetch_edge() -> bytes:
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
            return b"".join(chunks)

        audio_bytes = b""
        last_err: Exception | None = None
        for attempt in range(2):
            try:
                audio_bytes = await asyncio.wait_for(_fetch_edge(), timeout=12.0)
                if len(audio_bytes) >= 256:
                    break
            except Exception as exc:
                last_err = exc
                logger.warning("edge-tts attempt %d failed for %s: %s", attempt + 1, hero_id, exc)
                if attempt == 0:
                    await asyncio.sleep(0.25)

        if len(audio_bytes) < 256:
            raise RuntimeError(f"TTS returned empty audio payload ({last_err}).")

        try:
            edge_cache_path.write_bytes(audio_bytes)
        except Exception as exc:
            logger.warning("Could not write TTS cache file: %s", exc)

        return audio_bytes, cfg["voice"]
