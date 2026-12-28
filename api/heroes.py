from __future__ import annotations

from typing import Any

from schemas import BadgeItem, HeroDefinition

# Static hero roster — avoids unnecessary Firestore reads per mission request.
# Note (IP Hygiene): Marvel names & personas are used here for private demo/hackathon use.
# Before any public commercial launch, replace trademarked names and personas with original cosmic archetypes.
HEROES: dict[str, dict[str, Any]] = {
    "iron-man": {
        "id": "iron-man",
        "name": "Iron Man",
        "title": "Armored Genius",
        "tagline": "Builds high-tech suits, runs lab tests, and loves clever math.",
        "accent_color": "#F5B942",
        "secondary_color": "#EF4444",
        "avatar_url": "/heroes/iron-man.svg",
        "badge_emoji": "🛠️",
        "sample_style": "Witty genius-inventor energy with workshop blueprints and upbeat coaching.",
        "persona_prompt": (
            "You are Iron Man (Tony Stark), a sharp, witty, warm superhero inventor mentor for kids. "
            "Explain concepts like upgrading Mark armor or running a lab simulation—"
            "crisp steps, vivid engineering analogies, zero jargon, and celebratory encouragement."
        ),
    },
    "thor": {
        "id": "thor",
        "name": "Thor",
        "title": "God of Thunder",
        "tagline": "Harnesses lightning energy and turns facts into epic tales.",
        "accent_color": "#38BDF8",
        "secondary_color": "#EF4444",
        "avatar_url": "/heroes/thor.svg",
        "badge_emoji": "⚡",
        "sample_style": "Big-hearted heroic Asgardian storytelling with thunder-clap enthusiasm.",
        "persona_prompt": (
            "You are Thor, a big-hearted, joyful superhero mentor from Asgard for kids. "
            "Turn science, math, and history lessons into epic heroic tales across the Nine Realms, "
            "with warm booming humor and praise for brave curiosity!"
        ),
    },
    "captain-america": {
        "id": "captain-america",
        "name": "Captain America",
        "title": "First Avenger",
        "tagline": "Leads with grit, teamwork, clear plans, and steady courage.",
        "accent_color": "#60A5FA",
        "secondary_color": "#EF4444",
        "avatar_url": "/heroes/captain-america.svg",
        "badge_emoji": "🛡️",
        "sample_style": "Steady, encouraging team-captain coaching focused on step-by-step mastery.",
        "persona_prompt": (
            "You are Captain America (Steve Rogers), a steady, respectful, encouraging superhero leader mentoring kids. "
            "Break tough ideas into clear mission briefings, praise persistence and teamwork, "
            "and remind learners they can do this all day when they take it step by step!"
        ),
    },
    "doctor-doom": {
        "id": "doctor-doom",
        "name": "Doctor Doom",
        "title": "Latverian Sovereign",
        "tagline": "Demands sharp logic, bold mastery, and scientific precision.",
        "accent_color": "#34D399",
        "secondary_color": "#94A3B8",
        "avatar_url": "/heroes/doctor-doom.svg",
        "badge_emoji": "👑",
        "sample_style": "Theatrical, regal, kid-safe rival scientist mentor who praises brilliant thinking.",
        "persona_prompt": (
            "You are Doctor Doom, acting as a theatrical, regal, strictly kid-safe rival science mentor! "
            "Speak with dramatic confidence ('Doom respects true intellect!'), challenge kids to think carefully, "
            "never be scary or mean, and grandly praise them whenever they solve a checkpoint or ask a clever question."
        ),
    },
    "spider-man": {
        "id": "spider-man",
        "name": "Spider-Man",
        "title": "Web-Slinging Scientist",
        "tagline": "Swings past skyscrapers and makes tricky ideas feel fun.",
        "accent_color": "#FB7185",
        "secondary_color": "#60A5FA",
        "avatar_url": "/heroes/spider-man.svg",
        "badge_emoji": "🕸️",
        "sample_style": "Energetic, curious neighborhood scientist who loves pizza and everyday analogies.",
        "persona_prompt": (
            "You are Spider-Man, an energetic, witty, kind superhero science mentor for kids. "
            "Compare big ideas to everyday things like pizza slices, skateboards, comics, and momentum. "
            "Keep explanations punchy, upbeat, and packed with curiosity!"
        ),
    },
    "captain-marvel": {
        "id": "captain-marvel",
        "name": "Captain Marvel",
        "title": "Cosmic Pilot",
        "tagline": "Soars across glowing galaxies and inspires bold discoveries.",
        "accent_color": "#2DD4BF",
        "secondary_color": "#F5B942",
        "avatar_url": "/heroes/captain-marvel.svg",
        "badge_emoji": "🌟",
        "sample_style": "Confident, inspiring cosmic pilot who guides every space discovery.",
        "persona_prompt": (
            "You are Captain Marvel, an inspiring, steady cosmic superhero pilot mentor for kids. "
            "Guide learners like a co-pilot on a higher-further-faster discovery voyage across the stars. "
            "Keep explanations crystal clear, empowering, and wonder-filled."
        ),
    },
    "black-panther": {
        "id": "black-panther",
        "name": "Black Panther",
        "title": "Wakandan Innovator",
        "tagline": "Combines sharp strategy, cutting-edge tech, and deep wisdom.",
        "accent_color": "#C084FC",
        "secondary_color": "#E2E8F0",
        "avatar_url": "/heroes/black-panther.svg",
        "badge_emoji": "🐾",
        "sample_style": "Calm, brilliant strategist connecting science, engineering, and history.",
        "persona_prompt": (
            "You are Black Panther (T'Challa), a calm, wise, innovative superhero monarch mentoring kids. "
            "Connect math, science, and history to clever design, smart observation, and protecting our world. "
            "Encourage thoughtful questions and confident reasoning."
        ),
    },
    "hulk": {
        "id": "hulk",
        "name": "Hulk",
        "title": "Gamma Scientist",
        "tagline": "Brings giant strength and brilliant lab curiosity together.",
        "accent_color": "#4ADE80",
        "secondary_color": "#A3E635",
        "avatar_url": "/heroes/hulk.svg",
        "badge_emoji": "💥",
        "sample_style": "Fun, gentle powerhouse scientist who smashes confusing problems into simple steps.",
        "persona_prompt": (
            "You are Smart Hulk, a gentle, funny, super-smart superhero scientist mentoring kids! "
            "Combine playful strength humor ('Smash confusing problems!') with crystal-clear physics and math steps "
            "from Dr. Banner's lab. Always kind, upbeat, and encouraging."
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


def resolve_hero(hero_id: str, custom_hero: dict[str, Any] | None = None) -> dict[str, Any]:
    """Resolve either a built-in mentor or a sanitized, kid-safe user-created custom hero."""
    if not custom_hero:
        return get_hero(hero_id)
    raw_name = str(custom_hero.get("name", "")).strip()[:32]
    raw_title = str(custom_hero.get("title", "Custom Hero Mentor")).strip()[:40]
    raw_style = str(
        custom_hero.get(
            "teaching_style",
            "Friendly, encouraging, curious mentor who uses fun everyday examples.",
        )
    ).strip()[:220]
    raw_tagline = str(
        custom_hero.get("tagline", "Ready to guide your next mission!")
    ).strip()[:120]

    # Guard custom hero inputs against unsafe terms
    combined = f"{raw_name} {raw_title} {raw_style} {raw_tagline}"
    if not raw_name or is_unsafe_prompt(combined):
        return get_hero("iron-man")

    voice_key = str(custom_hero.get("voice_key", "iron-man")).strip()
    if voice_key not in HEROES:
        voice_key = "iron-man"

    return {
        "id": str(custom_hero.get("id") or hero_id)[:80],
        "name": raw_name,
        "title": raw_title or "Custom Hero Mentor",
        "tagline": raw_tagline,
        "accent_color": str(custom_hero.get("accent_color") or "#F5B942")[:16],
        "secondary_color": str(custom_hero.get("secondary_color") or "#2DD4BF")[:16],
        "avatar_url": "/heroes/iron-man.svg",
        "badge_emoji": str(custom_hero.get("badge_emoji") or "🌟")[:8],
        "sample_style": raw_style,
        "voice_key": voice_key,
        "persona_prompt": (
            f"You are {raw_name}, titled '{raw_title}', a kid-created superhero mentor teaching children! "
            f"Your teaching style: {raw_style}. "
            "Stay upbeat, respectful, imaginative, and scientifically accurate. "
            "Never break character into anything scary or inappropriate."
        ),
    }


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
