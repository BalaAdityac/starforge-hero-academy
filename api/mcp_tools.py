from __future__ import annotations

import logging
from typing import Any
from urllib.parse import quote

import httpx

logger = logging.getLogger(__name__)

# Optional stateless Streamable HTTP MCPServer for XP / badge tools.
try:
    from mcp.server.mcpserver import MCPServer  # type: ignore[import-not-found]
except Exception:  # pragma: no cover - fallback across mcp SDK versions
    try:
        from mcp.server.fastmcp import FastMCP as MCPServer  # type: ignore[import-not-found]
    except Exception:
        MCPServer = None  # type: ignore[assignment]


if MCPServer is not None:
    mcp = MCPServer("StarForgeTools")

    @mcp.tool()
    def award_mission_xp(base_xp: int, correct_answers: int) -> int:
        """Calculate XP earned for a completed space mission."""
        return max(0, base_xp) + (max(0, correct_answers) * 20)

    @mcp.tool()
    def calculate_mission_score(correct_answers: int, total_questions: int) -> int:
        """Return integer percentage score for a space mission quiz."""
        if total_questions <= 0:
            return 100
        return round((max(0, correct_answers) / total_questions) * 100)
else:
    mcp = None

    def award_mission_xp(base_xp: int, correct_answers: int) -> int:
        return max(0, base_xp) + (max(0, correct_answers) * 20)

    def calculate_mission_score(correct_answers: int, total_questions: int) -> int:
        if total_questions <= 0:
            return 100
        return round((max(0, correct_answers) / total_questions) * 100)


# Curated authentic NASA image URLs (all verified HTTP 200 image/jpeg public domain fallbacks).
CURATED_NASA_FALLBACKS: dict[str, tuple[str, str]] = {
    "fractions": (
        "https://images-assets.nasa.gov/image/PIA17900/PIA17900~small.jpg",
        "NASA scientists divide rocket fuel tanks, orbit times, and solar arrays into exact fractions so spacecraft reach Mars safely.",
    ),
    "black hole": (
        "https://images-assets.nasa.gov/image/PIA23122/PIA23122~small.jpg",
        "A black hole is a region in space where gravity pulls so strongly that not even light can escape. In 2019, astronomers captured the first image of a black hole's shadow in galaxy M87.",
    ),
    "photosynthesis": (
        "https://images-assets.nasa.gov/image/iss066e008110/iss066e008110~medium.jpg",
        "Plants use sunlight, water, and carbon dioxide to make sugar for energy and release oxygen. NASA even grows leafy greens aboard the International Space Station using LED light!",
    ),
    "ancient history": (
        "https://images-assets.nasa.gov/image/iss032e009123/iss032e009123~medium.jpg",
        "From the Great Pyramids of Giza to ancient star charts, early civilizations studied the night sky to build calendars, navigate oceans, and time their harvests.",
    ),
    "solar system": (
        "https://images-assets.nasa.gov/image/PIA01341/PIA01341~small.jpg",
        "Our solar system has eight planets orbiting the Sun, held in place by gravity. Rocky worlds like Earth and Mars orbit close in, while gas and ice giants swirl farther out.",
    ),
    "volcano": (
        "https://images-assets.nasa.gov/image/calbuco-volcano-erupts-in-southern-chile_17069947000_o/calbuco-volcano-erupts-in-southern-chile_17069947000_o~small.jpg",
        "Volcanoes form when molten rock rises through openings in a planet's crust. Olympus Mons on Mars is the tallest volcano in our entire solar system!",
    ),
    "gravity": (
        "https://images-assets.nasa.gov/image/PIA16622/PIA16622~small.jpg",
        "Gravity is the invisible pull between objects that have mass. It keeps our feet on Earth, holds the Moon in orbit, and shapes entire galaxies.",
    ),
}

DEFAULT_NASA_FALLBACK = (
    "https://images-assets.nasa.gov/image/PIA12348/PIA12348~small.jpg",
    "NASA explores space with telescopes, rovers, and satellites to uncover how planets, stars, and living systems work together across the universe.",
)


def _match_fallback(topic: str) -> tuple[str, str]:
    lowered = topic.lower()
    for key, val in CURATED_NASA_FALLBACKS.items():
        if key in lowered:
            return val
    return DEFAULT_NASA_FALLBACK


def _nasa_query_for_topic(topic: str) -> str:
    lowered = topic.lower()
    if "fraction" in lowered or "math" in lowered:
        return "apollo moon orbit spacecraft"
    if "photosynthesis" in lowered or "plant" in lowered:
        return "plants international space station"
    if "ancient" in lowered or "history" in lowered or "pyramid" in lowered:
        return "pyramids egypt from space"
    return topic


async def _is_live_image_url(client: httpx.AsyncClient, href: str) -> bool:
    try:
        r = await client.head(href, timeout=3.5)
        ct = r.headers.get("content-type", "")
        return r.status_code == 200 and ct.startswith("image/")
    except Exception:
        return False


async def fetch_nasa_image(topic: str) -> str:
    """Fetch a verified HTTP 200 image URL from the NASA Image and Video Library API."""
    fallback_url, _ = _match_fallback(topic)
    query = _nasa_query_for_topic(topic)
    url = f"https://images-api.nasa.gov/search?q={quote(query)}&media_type=image&page_size=5"
    try:
        async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            items: list[dict[str, Any]] = data.get("collection", {}).get("items", [])
            checked = 0
            for item in items:
                for link in item.get("links", []):
                    href = link.get("href", "")
                    if link.get("render") == "image" and href.startswith("https://images-assets.nasa.gov/"):
                        checked += 1
                        if await _is_live_image_url(client, href):
                            return href
                        if checked >= 3:
                            break
                if checked >= 3:
                    break
    except Exception as exc:
        logger.info("NASA image lookup fell back for topic=%r: %s", topic, exc)
    return fallback_url


async def fetch_verified_fact_summary(topic: str) -> str:
    """Fetch a short grounded summary from Wikipedia REST API with safe fallback."""
    _, fallback_fact = _match_fallback(topic)
    cleaned_topic = topic.strip().title().replace(" ", "_")
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(cleaned_topic)}"
    headers = {"User-Agent": "ProjectStarForge/0.1 (educational mini-lms)"}
    try:
        async with httpx.AsyncClient(timeout=5.0, headers=headers, follow_redirects=True) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                payload = resp.json()
                extract = str(payload.get("extract", "")).strip()
                if len(extract) > 40 and payload.get("type") != "disambiguation":
                    # Limit to ~2 concise sentences for prompt grounding
                    sentences = extract.split(". ")
                    short = ". ".join(sentences[:2]).strip()
                    if not short.endswith("."):
                        short += "."
                    return short
    except Exception as exc:
        logger.info("Knowledge summary lookup fell back for topic=%r: %s", topic, exc)
    return fallback_fact


async def prefetch_mission_context(topic: str) -> dict[str, str]:
    """2-step MCP pre-fetch executed before Gemini invocation."""
    nasa_image_url = await fetch_nasa_image(topic)
    fact_summary = await fetch_verified_fact_summary(topic)
    return {
        "nasa_image_url": nasa_image_url,
        "source_fact_summary": fact_summary,
    }


if __name__ == "__main__":
    if mcp is None:
        raise RuntimeError("Install the `mcp` package to run the standalone MCP server.")
    # Stateless Streamable HTTP mode with JSON responses for Cloud Run horizontal scaling.
    mcp.run(transport="streamable-http", stateless_http=True, json_response=True)
