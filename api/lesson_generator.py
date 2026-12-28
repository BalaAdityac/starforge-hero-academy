from __future__ import annotations

import logging
import os
from typing import Any

from heroes import AGE_BAND_STYLE, KID_SAFETY_SYSTEM_RULES, get_hero, is_unsafe_prompt
from schemas import MissionVideoPayload, VideoScene

logger = logging.getLogger(__name__)

# Lazy singleton google-genai client (initialized when GEMINI_API_KEY is available).
_genai_client: Any = None
_genai_checked = False


def _get_genai_client() -> Any | None:
    global _genai_client, _genai_checked
    if _genai_checked:
        return _genai_client
    _genai_checked = True
    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        logger.info("GEMINI_API_KEY not set; using curated StarForge curriculum fallback.")
        return None
    try:
        from google import genai  # type: ignore[import-not-found]

        _genai_client = genai.Client(api_key=api_key)
        return _genai_client
    except Exception as exc:
        logger.warning("Could not initialize google-genai Client: %s", exc)
        return None


def _build_safe_redirect_mission(
    hero: dict[str, Any], nasa_image_url: str, source_fact_summary: str
) -> MissionVideoPayload:
    hero_name = hero["name"]
    return MissionVideoPayload(
        mission_title="StarForge Safety Shield: Exploring the Solar System!",
        hero_intro=f"Whoa, Star Cadet! Let's steer our ship toward a super cool science adventure instead!",
        source_fact_summary=source_fact_summary,
        nasa_image_url=nasa_image_url,
        scenes=[
            VideoScene(
                scene_id=1,
                duration_seconds=10,
                headline="Shields Up, Course Redirected!",
                narration_script=(
                    f"I'm {hero_name}, and my starship compass only flies to safe, curious missions! "
                    "Instead, let's zoom through our Solar System and spot awesome cosmic wonders."
                ),
                caption_text=f"{hero_name} steered us to a safe space science mission!",
                hero_emotion="proud",
                visual_keyword="solar system planets",
                checkpoint_question="",
                option_a="",
                option_b="",
                correct_option="",
            ),
            VideoScene(
                scene_id=2,
                duration_seconds=12,
                headline="Eight Worlds Around One Star",
                narration_script=(
                    "Our Sun holds eight planets in orbit using gravity. "
                    "Four rocky worlds huddle close to the Sun, while four giant planets swirl farther away."
                ),
                caption_text="Eight planets orbit the Sun—four rocky and four giant worlds.",
                hero_emotion="excited",
                visual_keyword="orbit rings sun",
                checkpoint_question="Which force keeps Earth orbiting the Sun?",
                option_a="Gravity",
                option_b="Static electricity",
                correct_option="A",
            ),
            VideoScene(
                scene_id=3,
                duration_seconds=11,
                headline="Earth Is Our Launchpad",
                narration_script=(
                    "Earth sits right in the cozy zone where liquid water flows and plants grow. "
                    "That makes it the perfect home base for young scientists like you!"
                ),
                caption_text="Earth is just the right distance from the Sun for liquid water.",
                hero_emotion="curious",
                visual_keyword="blue planet earth",
                checkpoint_question="",
                option_a="",
                option_b="",
                correct_option="",
            ),
            VideoScene(
                scene_id=4,
                duration_seconds=12,
                headline="Ready for Your Next Question!",
                narration_script=(
                    "Anytime you want to learn about stars, math, dinosaurs, robots, or ancient worlds, "
                    "I'll fire up the engines and meet you on the launchpad!"
                ),
                caption_text="Ask about science, math, nature, or history anytime!",
                hero_emotion="proud",
                visual_keyword="rocket launch stars",
                checkpoint_question="Which mission topic fits the StarForge Academy?",
                option_a="How volcanoes work",
                option_b="Sharing your home address",
                correct_option="A",
            ),
        ],
    )


def _curated_mission(
    topic: str,
    hero: dict[str, Any],
    age_band: str,
    nasa_image_url: str,
    source_fact_summary: str,
) -> MissionVideoPayload:
    t = topic.lower().strip()
    hero_name = hero["name"]
    style_flavor = {
        "iron-man": "Workshop lights are on—let's check the blueprints and power up the suit!",
        "thor": "By the thunder of Asgard, you are going to love this heroic tale!",
        "captain-america": "Listen up, team—here is our clear step-by-step briefing!",
        "doctor-doom": "Pay close attention, apprentice—Doom demands only brilliant precision!",
        "spider-man": "Whoa, swing in close—this part is seriously awesome!",
        "captain-marvel": "Higher, further, faster! Eyes on the cosmic horizon, co-pilot.",
        "black-panther": "Let us study the science like true innovators of Wakanda.",
        "hulk": "Gamma lab is open—let's SMASH this tricky idea into easy pieces!",
    }.get(hero["id"], "Ready for liftoff, explorer!")

    if "fraction" in t or "pizza" in t or "math" in t:
        return MissionVideoPayload(
            mission_title=f"Fraction Orbit Lab with {hero_name}",
            hero_intro=f"{style_flavor} Today we're slicing starship fuel tanks into fractions!",
            source_fact_summary=source_fact_summary,
            nasa_image_url=nasa_image_url,
            scenes=[
                VideoScene(
                    scene_id=1,
                    duration_seconds=11,
                    headline="What Is a Fraction?",
                    narration_script=(
                        f"{hero_name} here! A fraction simply shows equal parts of one whole thing. "
                        "Imagine one giant space pizza cut into 4 equal slices—each slice is one fourth, written as 1 over 4!"
                    ),
                    caption_text="A fraction shows equal parts of one whole (like 1/4 of a space pizza).",
                    hero_emotion="excited",
                    visual_keyword="equal pie slices",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=2,
                    duration_seconds=13,
                    headline="Numerator Meets Denominator",
                    narration_script=(
                        "The bottom number—the denominator—tells how many equal pieces make the whole. "
                        "The top number—the numerator—counts how many pieces you actually have in your tank!"
                    ),
                    caption_text="Top = pieces you have (numerator). Bottom = total equal pieces (denominator).",
                    hero_emotion="thinking",
                    visual_keyword="fuel tank meter",
                    checkpoint_question="In the fraction 3/4, how many equal pieces make the whole?",
                    option_a="3 pieces",
                    option_b="4 pieces",
                    correct_option="B",
                ),
                VideoScene(
                    scene_id=3,
                    duration_seconds=12,
                    headline="Equivalent Fractions Match Up!",
                    narration_script=(
                        "Here's a sneaky rocket trick! One half of a solar panel covers the exact same space as two fourths. "
                        "They look different, yet both mean half the panel is glowing!"
                    ),
                    caption_text="1/2 and 2/4 are equivalent—they represent the exact same amount!",
                    hero_emotion="curious",
                    visual_keyword="solar panel grid",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=4,
                    duration_seconds=13,
                    headline="Adding Same-Bottom Fractions",
                    narration_script=(
                        "When two fractions share the same bottom number, just add the tops! "
                        "One eighth of fuel plus three eighths equals four eighths—which simplifies right down to one half!"
                    ),
                    caption_text="Same bottom? Just add the top numbers: 1/8 + 3/8 = 4/8 (half!).",
                    hero_emotion="proud",
                    visual_keyword="rocket launch gauge",
                    checkpoint_question="If you eat 1/4 of a moon cake and then 2/4 more, how much did you eat?",
                    option_a="3/4 of the cake",
                    option_b="3/8 of the cake",
                    correct_option="A",
                ),
            ],
        )

    if "black hole" in t or "event horizon" in t:
        return MissionVideoPayload(
            mission_title=f"Black Hole Flyby with {hero_name}",
            hero_intro=f"{style_flavor} Strap in—we're orbiting the strongest gravity in the universe!",
            source_fact_summary=source_fact_summary,
            nasa_image_url=nasa_image_url,
            scenes=[
                VideoScene(
                    scene_id=1,
                    duration_seconds=11,
                    headline="Gravity Turned Up to Max",
                    narration_script=(
                        f"{hero_name} reporting! A black hole isn't an empty tunnel—it's a huge amount of matter packed into a tiny space. "
                        "Its gravity pulls so hard that even beams of light cannot escape!"
                    ),
                    caption_text="Black holes pack enormous mass into a tiny spot with unstoppable gravity.",
                    hero_emotion="curious",
                    visual_keyword="black hole shadow",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=2,
                    duration_seconds=13,
                    headline="The Point of No Return",
                    narration_script=(
                        "Around every black hole sits an invisible boundary called the event horizon. "
                        "Outside that line, our starship can orbit safely. Cross inside it, and nothing comes back out!"
                    ),
                    caption_text="The event horizon is the invisible border where escape becomes impossible.",
                    hero_emotion="thinking",
                    visual_keyword="glowing accretion disk",
                    checkpoint_question="Can light escape once it crosses the event horizon?",
                    option_a="No, gravity holds it back",
                    option_b="Yes, light bounces right out",
                    correct_option="A",
                ),
                VideoScene(
                    scene_id=3,
                    duration_seconds=12,
                    headline="Why Do They Glow?",
                    narration_script=(
                        "If black holes trap light, why does that famous photo glow orange? "
                        "Super-hot gas swirls fast around the outside, heating up like cosmic fireworks before vanishing!"
                    ),
                    caption_text="Hot swirling gas around the black hole makes its bright golden ring glow.",
                    hero_emotion="excited",
                    visual_keyword="orange plasma ring",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=4,
                    duration_seconds=12,
                    headline="Real Telescopes Caught One!",
                    narration_script=(
                        "Astronomers linked telescopes across planet Earth to act like one giant eye. "
                        "In 2019 they shared the first image of a black hole's shadow in galaxy M87!"
                    ),
                    caption_text="Linked telescopes on Earth captured the first black hole image in 2019!",
                    hero_emotion="proud",
                    visual_keyword="radio telescope array",
                    checkpoint_question="What shines bright around a black hole's dark shadow?",
                    option_a="Frozen icebergs",
                    option_b="Super-hot swirling gas",
                    correct_option="B",
                ),
            ],
        )

    if "photosynthesis" in t or "plant" in t:
        return MissionVideoPayload(
            mission_title=f"Starship Greenhouse: Photosynthesis",
            hero_intro=f"{style_flavor} Let's discover how tiny leaves cook food from pure starlight!",
            source_fact_summary=source_fact_summary,
            nasa_image_url=nasa_image_url,
            scenes=[
                VideoScene(
                    scene_id=1,
                    duration_seconds=11,
                    headline="Leaves Are Solar Kitchens",
                    narration_script=(
                        f"{hero_name} here in the greenhouse dome! Plants don't visit a grocery store—they make their own food! "
                        "Using sunlight, water, and carbon dioxide, leaves whip up sweet sugar for energy."
                    ),
                    caption_text="Photosynthesis turns sunlight, water, and CO₂ into food for plants.",
                    hero_emotion="excited",
                    visual_keyword="green leaf sunlight",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=2,
                    duration_seconds=13,
                    headline="Chlorophyll: The Green Collector",
                    narration_script=(
                        "Inside leaf cells lives a pigment called chlorophyll. "
                        "It gives leaves their green color and acts like miniature solar panels catching bright rays of light!"
                    ),
                    caption_text="Chlorophyll makes leaves green and captures sunlight energy.",
                    hero_emotion="curious",
                    visual_keyword="leaf cells chlorophyll",
                    checkpoint_question="Which ingredient gives plants energy to run photosynthesis?",
                    option_a="Sunlight",
                    option_b="Moon rocks",
                    correct_option="A",
                ),
                VideoScene(
                    scene_id=3,
                    duration_seconds=12,
                    headline="Fresh Oxygen Gift for Us",
                    narration_script=(
                        "As a super helpful bonus, photosynthesis releases oxygen back into the air! "
                        "That's why astronauts grow lettuce and flowers in orbit on the space station."
                    ),
                    caption_text="Plants release oxygen—helping both Earth and space crews breathe!",
                    hero_emotion="proud",
                    visual_keyword="space station plants",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=4,
                    duration_seconds=12,
                    headline="Complete the Plant Recipe",
                    narration_script=(
                        "Remember the magic recipe: roots sip water, leaves breathe in carbon dioxide and catch sunlight, "
                        "and out comes plant food plus the oxygen we breathe!"
                    ),
                    caption_text="Water + CO₂ + Sunlight → Plant Sugar + Oxygen!",
                    hero_emotion="proud",
                    visual_keyword="seedling growing sun",
                    checkpoint_question="What helpful gas do plants release during photosynthesis?",
                    option_a="Oxygen",
                    option_b="Helium",
                    correct_option="A",
                ),
            ],
        )

    if "ancient" in t or "history" in t or "pyramid" in t or "egypt" in t:
        return MissionVideoPayload(
            mission_title=f"Time-Orbiter: Ancient Star Watchers",
            hero_intro=f"{style_flavor} Let's rewind thousands of years to explore ancient history!",
            source_fact_summary=source_fact_summary,
            nasa_image_url=nasa_image_url,
            scenes=[
                VideoScene(
                    scene_id=1,
                    duration_seconds=11,
                    headline="Cities That Watched the Stars",
                    narration_script=(
                        f"{hero_name} dialing the time-orbiter back 4,500 years! "
                        "Ancient builders didn't have satellites, yet they watched constellations to track seasons and build mighty cities."
                    ),
                    caption_text="Ancient civilizations mapped stars to build calendars and cities.",
                    hero_emotion="curious",
                    visual_keyword="pyramids under stars",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=2,
                    duration_seconds=13,
                    headline="Rivers Fueled Great Ideas",
                    narration_script=(
                        "Early empires grew beside big rivers like the Nile, Tigris, and Indus. "
                        "Rich soil grew food, giving communities time to invent writing, math, and clever engineering!"
                    ),
                    caption_text="Big rivers gave fertile soil so ancient cities could invent writing and math.",
                    hero_emotion="thinking",
                    visual_keyword="ancient river valley",
                    checkpoint_question="Why did many ancient civilizations build near rivers?",
                    option_a="For fertile soil and water",
                    option_b="To plug in laptops",
                    correct_option="A",
                ),
                VideoScene(
                    scene_id=3,
                    duration_seconds=12,
                    headline="Sky Alignments With Precision",
                    narration_script=(
                        "The Great Pyramid of Giza aligns astonishingly closely with true north! "
                        "Even from outer space today, astronauts can still spot its crisp geometric shadow."
                    ),
                    caption_text="Egypt's Great Pyramid lines up closely with true north—visible from orbit!",
                    hero_emotion="excited",
                    visual_keyword="pyramid from space",
                    checkpoint_question="",
                    option_a="",
                    option_b="",
                    correct_option="",
                ),
                VideoScene(
                    scene_id=4,
                    duration_seconds=12,
                    headline="Echoes of History Today",
                    narration_script=(
                        "Our 365-day calendar, early maps, and counting systems began with curious thinkers long ago. "
                        "History shows every big invention starts with someone asking why!"
                    ),
                    caption_text="Calendars, maps, and writing all started with ancient explorers!",
                    hero_emotion="proud",
                    visual_keyword="ancient star chart",
                    checkpoint_question="What tool did ancient sailors and farmers use to track seasons?",
                    option_a="Star patterns in the sky",
                    option_b="GPS phone apps",
                    correct_option="A",
                ),
            ],
        )

    # Dynamic universal mission builder for ANY topic when running without GEMINI_API_KEY
    clean_topic = topic.strip().title()
    sentence_note = (
        "Let's keep it super simple and fun!"
        if age_band == "6-8"
        else "Let's zoom into the big science clues!"
        if age_band == "9-12"
        else "Let's connect the core concept to real-world space missions!"
    )
    return MissionVideoPayload(
        mission_title=f"Mission: {clean_topic}",
        hero_intro=f"{style_flavor} {sentence_note}",
        source_fact_summary=source_fact_summary,
        nasa_image_url=nasa_image_url,
        scenes=[
            VideoScene(
                scene_id=1,
                duration_seconds=10,
                headline=f"Welcome to {clean_topic}!",
                narration_script=(
                    f"{hero_name} here! Today our StarForge ship is locked on {clean_topic}. "
                    f"{source_fact_summary}"
                ),
                caption_text=f"Launch sequence complete! Exploring {clean_topic} together.",
                hero_emotion="excited",
                visual_keyword=clean_topic.lower(),
                checkpoint_question="",
                option_a="",
                option_b="",
                correct_option="",
            ),
            VideoScene(
                scene_id=2,
                duration_seconds=12,
                headline="Look Closer at the Clues",
                narration_script=(
                    f"Great explorers always break {clean_topic} into smaller parts. "
                    "Ask yourself: what causes it to happen, and how does it change the world around us?"
                ),
                caption_text=f"Spot patterns, causes, and real-world effects of {clean_topic}.",
                hero_emotion="thinking",
                visual_keyword="science magnifying glass",
                checkpoint_question=f"What is the best first step when exploring {clean_topic}?",
                option_a="Ask curious 'how' and 'why' questions",
                option_b="Stop looking after one second",
                correct_option="A",
            ),
            VideoScene(
                scene_id=3,
                duration_seconds=11,
                headline="Space Engineers Study It Too!",
                narration_script=(
                    f"Scientists and engineers connect ideas like {clean_topic} to real experiments, "
                    "rockets, satellites, and everyday discoveries right here on Earth."
                ),
                caption_text=f"Real explorers apply {clean_topic} to solve problems on Earth and in space.",
                hero_emotion="curious",
                visual_keyword="space observatory lab",
                checkpoint_question="",
                option_a="",
                option_b="",
                correct_option="",
            ),
            VideoScene(
                scene_id=4,
                duration_seconds=12,
                headline="Mission Debrief Complete!",
                narration_script=(
                    f"Fantastic piloting, cadet! Remember our StarForge fact: {source_fact_summary} "
                    "Use Ask the Hero anytime if you want to dig even deeper!"
                ),
                caption_text=f"You mastered the basics of {clean_topic}! Ready for your star badge?",
                hero_emotion="proud",
                visual_keyword="star badge victory",
                checkpoint_question="Which habit turns a curious kid into a StarForge Scientist?",
                option_a="Testing ideas and asking follow-up questions",
                option_b="Never sharing what you discover",
                correct_option="A",
            ),
        ],
    )


async def generate_mission_payload(
    topic: str,
    hero_id: str,
    age_band: str,
    nasa_image_url: str,
    source_fact_summary: str,
    custom_hero: dict[str, Any] | None = None,
) -> tuple[MissionVideoPayload, str]:
    """Generate a structured MissionVideoPayload using google-genai (with safe fallback)."""
    from heroes import resolve_hero

    hero = resolve_hero(hero_id, custom_hero)
    if is_unsafe_prompt(topic):
        return (
            _build_safe_redirect_mission(hero, nasa_image_url, source_fact_summary),
            "safety-guard",
        )

    client = _get_genai_client()
    if client is not None:
        try:
            from google.genai import types  # type: ignore[import-not-found]

            model_name = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
            system_instruction = (
                f"{hero['persona_prompt']}\n"
                f"{KID_SAFETY_SYSTEM_RULES}\n"
                f"{AGE_BAND_STYLE.get(age_band, AGE_BAND_STYLE['9-12'])}\n"
                "Create an exciting 4-scene interactive Space Mission video lesson. "
                "Include at least 2 checkpoint quizzes (scene 2 and scene 4) with short clear options A and B. "
                "For scenes without a quiz, leave checkpoint_question, option_a, option_b, and correct_option as empty strings."
            )
            prompt = (
                f"Topic: {topic}\n"
                f"Age band: {age_band}\n"
                f"Verified fact summary to weave accurately into the lesson: {source_fact_summary}\n"
                f"Use this exact nasa_image_url in your output: {nasa_image_url}"
            )
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=MissionVideoPayload,
                    max_output_tokens=2048,
                    temperature=0.7,
                ),
            )
            parsed = getattr(response, "parsed", None)
            if isinstance(parsed, MissionVideoPayload) and len(parsed.scenes) >= 2:
                # Guarantee the authentic MCP-fetched URL & verified fact summary stay intact.
                parsed.nasa_image_url = nasa_image_url
                parsed.source_fact_summary = source_fact_summary
                return parsed, "gemini"
            logger.warning("Gemini response.parsed was None or incomplete; using fallback.")
        except Exception as exc:
            logger.warning("Gemini generation failed for topic=%r: %s", topic, exc)

    return (
        _curated_mission(topic, hero, age_band, nasa_image_url, source_fact_summary),
        "starforge-demo",
    )


async def answer_hero_question(
    question: str,
    hero_id: str,
    topic: str,
    scene_context: str,
    age_band: str,
    custom_hero: dict[str, Any] | None = None,
) -> tuple[str, str, bool, str]:
    """Answer a child's follow-up question in character with strict safety redirection."""
    from heroes import resolve_hero

    hero = resolve_hero(hero_id, custom_hero)
    if is_unsafe_prompt(question):
        return (
            f"Good catch checking in, cadet! My StarForge visor keeps our missions super safe and kid-friendly, so let's skip that one. "
            f"Ask me something curious about {topic}, space rockets, or how things work in science!",
            "thinking",
            True,
            "safety-guard",
        )

    client = _get_genai_client()
    if client is not None:
        try:
            from google.genai import types  # type: ignore[import-not-found]

            model_name = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
            system_instruction = (
                f"{hero['persona_prompt']}\n"
                f"{KID_SAFETY_SYSTEM_RULES}\n"
                f"{AGE_BAND_STYLE.get(age_band, AGE_BAND_STYLE['9-12'])}\n"
                "Answer in 2 to 3 short, friendly spoken sentences suitable for reading aloud."
            )
            prompt = (
                f"Mission topic: {topic}\n"
                f"Current scene context: {scene_context}\n"
                f"Kid's question: {question}"
            )
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    max_output_tokens=300,
                    temperature=0.6,
                ),
            )
            text = (getattr(response, "text", None) or "").strip()
            if text:
                return text, "excited", False, "gemini"
        except Exception as exc:
            logger.warning("Gemini /ask failed: %s", exc)

    # Helpful deterministic hero fallback
    q_low = question.lower()
    if "why" in q_low:
        ans = (
            f"Awesome 'why' question! With {topic}, scientists look for cause and effect—one small change sets off the next step, "
            "just like pushing a domino on our starship deck!"
        )
    elif "example" in q_low or "real" in q_low:
        ans = (
            f"Great thinking! You can spot {topic} in action every day—from kitchen snacks to satellites orbiting Earth right above us."
        )
    elif "hard" in q_low or "confused" in q_low or "help" in q_low:
        ans = (
            f"Zero stress, cadet! Even top astronauts replay tricky scenes. Focus on just the headline idea of this scene about {topic}, "
            "and test yourself with the next quick checkpoint!"
        )
    else:
        ans = (
            f"Ooh, clever question about {topic}! In this scene, think about how the key pieces work together: "
            f"{scene_context[:140] or 'every big discovery starts with tiny clues'}. Keep exploring!"
        )
    return ans, "curious", False, "starforge-demo"


def _fallback_pdf_mission(
    pdf_name: str,
    pdf_text: str,
    preview: str,
    hero: dict[str, Any],
    nasa_image_url: str,
) -> MissionVideoPayload:
    """Chunk real extracted PDF sentences into a 4-panel comic lesson when Gemini is unavailable."""
    import re

    clean_name = re.sub(r"\.pdf$", "", pdf_name, flags=re.IGNORECASE).replace("_", " ").replace("-", " ").strip() or "Your Study Scroll"
    flat = re.sub(r"\[Page \d+\]\s*", "", pdf_text)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", flat) if len(s.strip()) > 25]
    if not sentences:
        sentences = [preview or f"Key facts from {clean_name}."]

    chunks = []
    step = max(1, len(sentences) // 4)
    for i in range(4):
        piece = " ".join(sentences[i * step : (i + 1) * step + 1]).strip()
        if not piece:
            piece = sentences[min(i, len(sentences) - 1)]
        chunks.append(piece[:220])

    hero_name = hero["name"]
    return MissionVideoPayload(
        mission_title=f"Comic Issue: {clean_name} with {hero_name}",
        hero_intro=f"{hero_name} scanned your PDF '{clean_name}'—let's turn every page into an action-packed comic lesson!",
        source_fact_summary=preview or chunks[0],
        nasa_image_url=nasa_image_url,
        scenes=[
            VideoScene(
                scene_id=1,
                duration_seconds=11,
                headline="Origin Issue: Big Idea!",
                narration_script=f"{hero_name} here! First key idea from your notes: {chunks[0]}",
                caption_text=chunks[0],
                hero_emotion="excited",
                visual_keyword="opening dossier",
                checkpoint_question="",
                option_a="",
                option_b="",
                correct_option="",
            ),
            VideoScene(
                scene_id=2,
                duration_seconds=13,
                headline="Power Clues Inside!",
                narration_script=f"Zoom in on the next discovery from your PDF: {chunks[1]}",
                caption_text=chunks[1],
                hero_emotion="curious",
                visual_keyword="study notes clue",
                checkpoint_question="Which habit helps you lock in facts from a study PDF?",
                option_a="Turning each idea into a short comic takeaway",
                option_b="Skipping straight past every page",
                correct_option="A",
            ),
            VideoScene(
                scene_id=3,
                duration_seconds=12,
                headline="Action Breakdown!",
                narration_script=f"Here is the next piece of the puzzle: {chunks[2]}",
                caption_text=chunks[2],
                hero_emotion="thinking",
                visual_keyword="comic blueprint",
                checkpoint_question="",
                option_a="",
                option_b="",
                correct_option="",
            ),
            VideoScene(
                scene_id=4,
                duration_seconds=13,
                headline="Final Panel Mastery!",
                narration_script=f"Final panel recap from {clean_name}: {chunks[3]} Great work, explorer!",
                caption_text=chunks[3],
                hero_emotion="proud",
                visual_keyword="mission victory",
                checkpoint_question="What should you do right after finishing this comic mission?",
                option_a="Read the printable Comic Notes & explain one fact aloud",
                option_b="Close your eyes and forget everything",
                correct_option="A",
            ),
        ],
    )


async def generate_pdf_mission_payload(
    pdf_name: str,
    pdf_text: str,
    preview: str,
    topic_hint: str,
    hero_id: str,
    age_band: str,
    nasa_image_url: str,
    custom_hero: dict[str, Any] | None = None,
) -> tuple[MissionVideoPayload, str]:
    """Turn an uploaded study PDF into a Marvel comic-book styled MissionVideoPayload."""
    from heroes import resolve_hero

    hero = resolve_hero(hero_id, custom_hero)
    if is_unsafe_prompt(f"{pdf_name} {topic_hint}"):
        return (
            _build_safe_redirect_mission(hero, nasa_image_url, preview),
            "safety-guard",
        )

    client = _get_genai_client()
    if client is not None:
        try:
            from google.genai import types  # type: ignore[import-not-found]

            model_name = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
            system_instruction = (
                f"{hero['persona_prompt']}\n"
                f"{KID_SAFETY_SYSTEM_RULES}\n"
                f"{AGE_BAND_STYLE.get(age_band, AGE_BAND_STYLE['9-12'])}\n"
                "You are transforming a student's uploaded PDF study sheet into an electrifying, "
                "Marvel motion-comic style 4 to 5 scene interactive lesson! "
                "Use ONLY facts grounded in the provided PDF text (plus kid-friendly analogies to explain them). "
                "Give each scene a punchy comic-book headline (3-5 words), vibrant spoken narration in the hero's exact voice, "
                "a crisp 1-2 sentence comic speech-box caption for printable Comic Study Notes, "
                "and include at least 2 checkpoint quizzes (e.g., scene 2 and scene 4) testing REAL facts directly from the PDF! "
                "For non-quiz scenes, leave checkpoint_question, option_a, option_b, and correct_option as empty strings. "
                "Set source_fact_summary to a crisp 2-sentence master takeaway summarizing the whole PDF."
            )
            focus_line = f"Student focus request: {topic_hint}\n" if topic_hint.strip() else ""
            prompt = (
                f"PDF Filename: {pdf_name}\n"
                f"{focus_line}"
                f"Age band: {age_band}\n"
                f"Use this exact nasa_image_url: {nasa_image_url}\n\n"
                f"=== UPLOADED PDF TEXT ===\n{pdf_text[:10000]}"
            )
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=MissionVideoPayload,
                    max_output_tokens=2400,
                    temperature=0.65,
                ),
            )
            parsed = getattr(response, "parsed", None)
            if isinstance(parsed, MissionVideoPayload) and len(parsed.scenes) >= 2:
                parsed.nasa_image_url = nasa_image_url
                if not parsed.source_fact_summary.strip():
                    parsed.source_fact_summary = preview
                return parsed, "gemini"
            logger.warning("Gemini PDF response.parsed was None or incomplete; using fallback.")
        except Exception as exc:
            logger.warning("Gemini PDF generation failed for %r: %s", pdf_name, exc)

    return (
        _fallback_pdf_mission(pdf_name, pdf_text, preview, hero, nasa_image_url),
        "starforge-pdf-fallback",
    )
