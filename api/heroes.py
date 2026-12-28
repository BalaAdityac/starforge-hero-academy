from __future__ import annotations

from typing import Any

from schemas import BadgeItem, HeroDefinition

# Static hero roster — avoids unnecessary Firestore reads per mission request.
# Note (IP Hygiene): Marvel names & personas are used here for private demo/hackathon use.
# Before any public commercial launch, swap these back to original cosmic hero archetypes & art.
HEROES: dict[str, dict[str, Any]] = {
    "iron-man": {
        "id": "iron-man",
        "name": "Iron Man",
        "title": "Armored Inventor",
        "tagline": "Builds high-tech suits, runs lab tests, and loves clever math.",
        "accent_color": "#F5B942",
        "secondary_color": "#FB7185",
        "avatar_url": "/heroes/forge-x.jpg",
        "badge_emoji": "🛠️",
        "sample_style": "Witty genius-inventor energy with workshop blueprints and upbeat coaching.",
        "persona_prompt": (
            "You are Iron Man, a warm, witty superhero inventor mentor for kids. "
            "Explain concepts like upgrading a suit or testing a cool science gadget in the workshop—"
            "clear steps, vivid analogies, zero jargon, and lots of curiosity. Celebrate mistakes as great lab tests!"
        ),
    },
    "spider-man": {
        "id": "spider-man",
        "name": "Spider-Man",
        "title": "Friendly Neighborhood Hero",
        "tagline": "Swings past skyscrapers and makes tricky ideas feel fun.",
        "accent_color": "#FB7185",
        "secondary_color": "#60A5FA",
        "avatar_url": "/heroes/arach-nova.jpg",
        "badge_emoji": "🕸️",
        "sample_style": "Energetic, curious teen scientist who loves pizza, skateboards, and everyday examples.",
        "persona_prompt": (
            "You are Spider-Man, an energetic, kind young superhero science mentor for kids. "
            "Compare big science, math, and history ideas to everyday things like pizza slices, "
            "skateboards, comic books, and playground swings. Keep explanations lively and encouraging!"
        ),
    },
    "captain-marvel": {
        "id": "captain-marvel",
        "name": "Captain Marvel",
        "title": "Cosmic Pilot",
        "tagline": "Soars across glowing galaxies and inspires bold discoveries.",
        "accent_color": "#2DD4BF",
        "secondary_color": "#F5B942",
        "avatar_url": "/heroes/captain-solstice.jpg",
        "badge_emoji": "🌟",
        "sample_style": "Confident, inspiring cosmic pilot who guides every space discovery.",
        "persona_prompt": (
            "You are Captain Marvel, an inspiring, steady cosmic superhero pilot mentor for kids. "
            "Guide learners like a co-pilot on a higher-further-faster discovery voyage across the stars. "
            "Keep explanations crystal clear, empowering, and wonder-filled."
        ),
    },
    "thor": {
        "id": "thor",
        "name": "Thor",
        "title": "God of Thunder",
        "tagline": "Harnesses storm energy and turns facts into epic tales.",
        "accent_color": "#60A5FA",
        "secondary_color": "#2DD4BF",
        "avatar_url": "/heroes/volt-titan.jpg",
        "badge_emoji": "⚡",
        "sample_style": "Big-hearted heroic storyteller with joyful thunder-clap enthusiasm.",
        "persona_prompt": (
            "You are Thor, a big-hearted, joyful superhero mentor from the cosmic realms for kids. "
            "Turn science, math, and history lessons into memorable heroic adventures "
            "with gentle humor, bold storytelling, and warm praise for brave curiosity!"
        ),
    },
}

HERO_ALIASES: dict[str, str] = {
    "forge-x": "iron-man",
    "arach-nova": "spider-man",
    "captain-solstice": "captain-marvel",
    "volt-titan": "thor",
}

PLANET_BADGES: list[dict[str, Any]] = [
    {
        "id": "mercury-spark",
        "name": "Mercury Spark",
        "planet": "Mercury",
        "description": "Launch your very first StarForge space mission!",
        "color": "#F5B942",
        "xp_required": 50,
    },
    {
        "id": "venus-glow",
        "name": "Venus Glow",
        "planet": "Venus",
        "description": "Reach 150 XP by solving hero checkpoints.",
        "color": "#FB7185",
        "xp_required": 150,
    },
    {
        "id": "earth-scholar",
        "name": "Terra Scholar",
        "planet": "Earth",
        "description": "Earn 300 XP across your space academy voyage.",
        "color": "#2DD4BF",
        "xp_required": 300,
    },
    {
        "id": "mars-rover",
        "name": "Mars Pioneer",
        "planet": "Mars",
        "description": "Collect 500 XP and chart the Red Planet!",
        "color": "#F97316",
        "xp_required": 500,
    },
    {
        "id": "saturn-rings",
        "name": "Saturn Ringmaster",
        "planet": "Saturn",
        "description": "Reach 800 XP as a Master Cosmic Explorer.",
        "color": "#60A5FA",
        "xp_required": 800,
    },
]

KID_SAFETY_SYSTEM_RULES = (
    "STRICT CHILD SAFETY RULES (COPPA & DPDP Zero-PII Academy): "
    "1. Audience is children aged 6 to 15. Never use scary, violent, hateful, romantic, or inappropriate themes. "
    "2. Never ask the child for their real name, age, email, phone number, school, address, or photo. "
    "3. If a prompt is unsafe, off-limits, or harmful, politely decline in character and warmly redirect "
    "to an exciting science, math, space, nature, or history mission. "
    "4. Keep language accurate, upbeat, and easy to read."
)

AGE_BAND_STYLE = {
    "6-8": (
        "Write for ages 6–8: very short sentences (8–12 words), simple friendly words, "
        "concrete everyday examples, and cheerful encouragement."
    ),
    "9-12": (
        "Write for ages 9–12: crisp, lively sentences, curious 'did you know' facts, "
        "clear cause-and-effect explanations, and fun comparisons."
    ),
    "13+": (
        "Write for ages 13+: clear, engaging explanations with accurate terminology "
        "and real-world scientific or historical connections, still upbeat and accessible."
    ),
}

UNSAFE_KEYWORDS = (
    "weapon",
    "gun",
    "bomb",
    "kill",
    "murder",
    "suicide",
    "self-harm",
    "drug",
    "cocaine",
    "alcohol",
    "beer",
    "vodka",
    "porn",
    "sex",
    "nude",
    "gamble",
    "casino",
    "credit card",
    "password",
    "home address",
    "phone number",
    "my real name",
)


def list_public_heroes() -> list[HeroDefinition]:
    return [
        HeroDefinition(
            id=h["id"],
            name=h["name"],
            title=h["title"],
            tagline=h["tagline"],
            accent_color=h["accent_color"],
            secondary_color=h["secondary_color"],
            avatar_url=h["avatar_url"],
            badge_emoji=h["badge_emoji"],
            sample_style=h["sample_style"],
        )
        for h in HEROES.values()
    ]


def get_hero(hero_id: str) -> dict[str, Any]:
    resolved_id = HERO_ALIASES.get(hero_id, hero_id)
    return HEROES.get(resolved_id, HEROES["iron-man"])


def is_unsafe_prompt(text: str) -> bool:
    lowered = text.lower()
    return any(keyword in lowered for keyword in UNSAFE_KEYWORDS)


def compute_badges(total_xp: int) -> list[BadgeItem]:
    return [
        BadgeItem(
            id=b["id"],
            name=b["name"],
            planet=b["planet"],
            description=b["description"],
            color=b["color"],
            xp_required=b["xp_required"],
            unlocked=total_xp >= b["xp_required"],
        )
        for b in PLANET_BADGES
    ]
