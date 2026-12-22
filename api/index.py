"""MESSED UP — FastAPI AI backend (Groq + Gemini Flash + deterministic fallbacks).

Runs locally via `uv run uvicorn api.index:app --reload` and deploys cleanly to Vercel
as a Python serverless function serving `/api/*` alongside static files in `public/`.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b").strip()
GROQ_FALLBACK_MODEL = os.getenv("GROQ_FALLBACK_MODEL", "openai/gpt-oss-20b").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip()

IST = timezone(timedelta(hours=5, minutes=30))

app = FastAPI(title="MESSED UP API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Catalog (shared deterministic reference for fallbacks & daily seeds)
# ---------------------------------------------------------------------------

INGREDIENT_POOL: list[dict[str, Any]] = [
    {"id": "maggi", "name": "Maggi Noodles", "emoji": "🍜", "tag": "carb", "price": 15},
    {"id": "eggs", "name": "2 Eggs", "emoji": "🥚", "tag": "protein", "price": 18},
    {"id": "bread", "name": "Stale Bread", "emoji": "🍞", "tag": "carb", "price": 12},
    {"id": "cheese", "name": "Cheese Slice", "emoji": "🧀", "tag": "dairy", "price": 20},
    {"id": "curd", "name": "Cold Curd", "emoji": "🥣", "tag": "dairy", "price": 18},
    {"id": "onion", "name": "Half Onion", "emoji": "🧅", "tag": "veg", "price": 8},
    {"id": "tomato", "name": "Squished Tomato", "emoji": "🍅", "tag": "veg", "price": 10},
    {"id": "butter", "name": "Amul Butter", "emoji": "🧈", "tag": "fat", "price": 16},
    {"id": "pickle", "name": "Mango Pickle", "emoji": "🫙", "tag": "spice", "price": 10},
    {"id": "oats", "name": "Protein Oats", "emoji": "🌾", "tag": "protein", "price": 22},
    {"id": "coffee", "name": "Black Coffee", "emoji": "☕", "tag": "boost", "price": 12},
    {"id": "chilli", "name": "Green Chilli", "emoji": "🌶️", "tag": "spice", "price": 5},
    {"id": "milk", "name": "Tetra Milk", "emoji": "🥛", "tag": "dairy", "price": 20},
    {"id": "banana", "name": "Spotted Banana", "emoji": "🍌", "tag": "sweet", "price": 8},
    {"id": "peanut_butter", "name": "Peanut Butter", "emoji": "🥜", "tag": "protein", "price": 25},
    {"id": "leftover_rice", "name": "Mess Rice", "emoji": "🍚", "tag": "carb", "price": 10},
    {"id": "roti", "name": "Cold Roti", "emoji": "🫓", "tag": "carb", "price": 8},
    {"id": "potato", "name": "Lonely Potato", "emoji": "🥔", "tag": "veg", "price": 10},
    {"id": "biscuits", "name": "Parle-G Pack", "emoji": "🍪", "tag": "sweet", "price": 10},
    {"id": "chips", "name": "Masala Chips", "emoji": "🥔", "tag": "chaos", "price": 15},
]

ING_BY_ID = {i["id"]: i for i in INGREDIENT_POOL}


# ---------------------------------------------------------------------------
# Request / Response Models
# ---------------------------------------------------------------------------

class CookRequest(BaseModel):
    ingredients: list[str] = Field(..., min_length=3, max_length=3)
    heat_quality: Literal["perfect", "good", "raw", "burnt"] = "good"
    heat_score: int = Field(default=75, ge=0, le=100)
    day: int = Field(default=1, ge=1, le=99)
    mode: str = "broke"
    stolen_count: int = 0
    recent_dishes: list[str] = Field(default_factory=list)


class NPCRequest(BaseModel):
    npc_id: Literal["arjun", "kabir", "aunty"]
    npc_name: str | None = Field(default=None, max_length=24)
    action: Literal["greet", "borrow", "trade", "apologize", "bluff", "custom"] = "greet"
    message: str = Field(default="", max_length=220)
    offer_item: str | None = None
    want_item: str | None = None
    trust: int = Field(default=50, ge=0, le=100)
    memory: list[str] = Field(default_factory=list)
    inventory: list[str] = Field(default_factory=list)
    npc_stock: list[str] = Field(default_factory=list)
    budget: int = 100
    day: int = 1
    caught_stealing: bool = False


class DailySeedRequest(BaseModel):
    date_str: str | None = None


class RecapRequest(BaseModel):
    mode: str
    won: bool
    reason: str
    days_survived: int
    score: int
    dishes: list[dict[str, Any]] = Field(default_factory=list)
    budget_left: int = 0
    thefts: int = 0
    caught: int = 0
    arjun_trust: int = 50
    kabir_trust: int = 50


# ---------------------------------------------------------------------------
# LLM Client Helpers (Groq -> Gemini -> None)
# ---------------------------------------------------------------------------

def _extract_json(text: str) -> dict[str, Any] | None:
    """Safely extract the first JSON object from model text."""
    if not text:
        return None
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        data = json.loads(cleaned)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if not match:
            return None
        try:
            data = json.loads(match.group(0))
            return data if isinstance(data, dict) else None
        except json.JSONDecodeError:
            return None


async def _call_groq(system: str, user: str, temperature: float = 0.85, model: str | None = None) -> tuple[dict[str, Any] | None, str]:
    api_key = os.getenv("GROQ_API_KEY", GROQ_API_KEY).strip()
    if not api_key:
        return None, "missing_key"
    chosen = model or os.getenv("GROQ_MODEL", GROQ_MODEL).strip() or "openai/gpt-oss-20b"
    payload = {
        "model": chosen,
        "temperature": temperature,
        "max_tokens": 420,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    try:
        async with httpx.AsyncClient(timeout=9.0) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            if resp.status_code != 200:
                return None, f"groq_{resp.status_code}"
            content = resp.json()["choices"][0]["message"]["content"]
            parsed = _extract_json(content)
            return (parsed, f"groq:{chosen}") if parsed else (None, "groq_parse_error")
    except Exception as exc:  # noqa: BLE001
        return None, f"groq_err:{type(exc).__name__}"


async def _call_gemini(system: str, user: str, temperature: float = 0.85) -> tuple[dict[str, Any] | None, str]:
    api_key = os.getenv("GEMINI_API_KEY", GEMINI_API_KEY).strip()
    if not api_key:
        return None, "missing_key"
    chosen = os.getenv("GEMINI_MODEL", GEMINI_MODEL).strip() or "gemini-3.8-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{chosen}:generateContent?key={api_key}"
    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": user}]}],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": 480,
            "responseMimeType": "application/json",
        },
    }
    try:
        async with httpx.AsyncClient(timeout=11.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                return None, f"gemini_{resp.status_code}"
            candidates = resp.json().get("candidates", [])
            if not candidates:
                return None, "gemini_empty"
            parts = candidates[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts)
            parsed = _extract_json(text)
            return (parsed, f"gemini:{chosen}") if parsed else (None, "gemini_parse_error")
    except Exception as exc:  # noqa: BLE001
        return None, f"gemini_err:{type(exc).__name__}"


async def call_llm_json(system: str, user: str, prefer: Literal["groq", "gemini"] = "groq", temperature: float = 0.85) -> tuple[dict[str, Any] | None, str]:
    if prefer == "gemini":
        order = [
            ("gemini", lambda: _call_gemini(system, user, temperature)),
            ("groq", lambda: _call_groq(system, user, temperature)),
        ]
    else:
        order = [
            ("groq", lambda: _call_groq(system, user, temperature)),
            ("groq_alt", lambda: _call_groq(system, user, temperature, GROQ_FALLBACK_MODEL)),
            ("gemini", lambda: _call_gemini(system, user, temperature)),
        ]
    last_reason = "no_keys"
    for _, fn in order:
        data, reason = await fn()
        if data is not None:
            return data, reason
        last_reason = reason
    return None, f"fallback:{last_reason}"


def _clamp(val: Any, lo: int, hi: int, default: int) -> int:
    try:
        return max(lo, min(hi, int(round(float(val)))))
    except (TypeError, ValueError):
        return default


# ---------------------------------------------------------------------------
# Deterministic Fallbacks (keeps game 100% playable offline or on 429)
# ---------------------------------------------------------------------------

def _fallback_cook(req: CookRequest) -> dict[str, Any]:
    ids = req.ingredients
    names = [ING_BY_ID.get(i, {"name": i})["name"] for i in ids]
    tags = {ING_BY_ID.get(i, {"tag": "chaos"})["tag"] for i in ids}
    id_set = set(ids)

    synergy = 48
    special = None
    if {"maggi", "eggs", "cheese"} == id_set:
        synergy, special = 96, "Hostel Legend Ramen"
    elif {"bread", "butter", "cheese"} == id_set:
        synergy, special = 90, "3 AM Melted Miracle"
    elif {"banana", "oats", "milk"} == id_set or {"banana", "oats", "peanut_butter"} == id_set:
        synergy, special = 92, "Arjun-Approved Power Bowl"
    elif {"leftover_rice", "eggs", "onion"} == id_set:
        synergy, special = 88, "Desperate Egg Fried Rice"
    elif {"maggi", "butter", "chilli"} == id_set:
        synergy, special = 86, "Spicy Midnight Maggi"
    elif {"roti", "pickle", "curd"} == id_set or {"roti", "pickle", "onion"} == id_set:
        synergy, special = 80, "Emergency Hostel Roll"
    elif {"bread", "peanut_butter", "banana"} == id_set:
        synergy, special = 91, "Finals Week Fuel Toast"
    elif {"biscuits", "milk", "coffee"} == id_set:
        synergy, special = 82, "All-Nighter Tiramisu (Fake)"
    else:
        if "carb" in tags and "protein" in tags:
            synergy += 16
        if "dairy" in tags and "fat" in tags:
            synergy += 10
        if "veg" in tags or "spice" in tags:
            synergy += 8
        if "sweet" in tags and ("spice" in tags or "veg" in tags):
            synergy -= 24
        if "chaos" in tags and "dairy" in tags:
            synergy -= 12
        if "milk" in id_set and "pickle" in id_set:
            synergy -= 34
        if "coffee" in id_set and "maggi" in id_set:
            synergy -= 22

    heat_mod = {"perfect": 14, "good": 6, "raw": -16, "burnt": -26}[req.heat_quality]
    score = max(8, min(100, synergy + heat_mod))

    short = [n.split()[-1] for n in names]
    if special:
        dish_name = special
    elif req.heat_quality == "burnt":
        dish_name = f"Charred {short[0]}-{short[1]} Regret"
    elif req.heat_quality == "raw":
        dish_name = f"Soggy {short[0]} Crime Scene"
    elif score >= 78:
        dish_name = f"Induction {short[0]} {short[2]} Mash"
    elif score >= 50:
        dish_name = f"Midnight {short[0]} Experiment"
    else:
        dish_name = f"Curiosity-Killed {short[1]} Soup"

    hunger = _clamp(score * 0.48 + 8, 8, 56, 28)
    energy = _clamp(score * 0.30 - (14 if req.heat_quality == "burnt" else 0) + (18 if "coffee" in id_set else 0), -18, 40, 12)
    dignity = _clamp((score - 52) * 0.45 + (6 if req.heat_quality == "perfect" else 0), -20, 22, 0)

    if req.heat_quality == "burnt":
        note = "The smoke alarm blinked twice. You scraped off the top layer and prayed."
        badge = "Fire Hazard"
    elif req.heat_quality == "raw":
        note = "Still cold in the middle, warm on the edges — pure hostel roulette."
        badge = "Salmonella Gamble"
    elif score >= 88:
        note = "Wait... why does this actually slap? Kabir literally stepped out to sniff."
        badge = "Wing Gordon Ramsay"
    elif score >= 68:
        note = "Solid survival engineering. Keeps you coding past 2 AM with minimal regret."
        badge = "Hostel Certified"
    elif score >= 45:
        note = "Edible if eaten fast with hot sauce and zero eye contact."
        badge = "Struggle Plate"
    else:
        note = "Your stomach filed an HR complaint before you even took bite two."
        badge = "Biological Weapon"

    side_effect = "None"
    if req.heat_quality == "burnt":
        side_effect = "Smoke Alarm Warning (-REP)"
    elif "coffee" in id_set:
        side_effect = "Wired Until 4 AM (+Energy)"
    elif "chilli" in id_set and "curd" not in id_set:
        side_effect = "Tears of Focus (+Score)"
    elif score < 38:
        side_effect = "Instant Stomach Regret"

    return {
        "dish_name": dish_name,
        "rating": score,
        "taste": _clamp(score + (4 if "butter" in id_set or "cheese" in id_set else -3), 5, 100, score),
        "stomach_risk": _clamp(100 - score + (18 if req.heat_quality == "raw" else 0), 5, 95, 35),
        "hunger_gain": hunger,
        "energy_delta": energy,
        "dignity_delta": dignity,
        "badge": badge,
        "tasting_note": note,
        "side_effect": side_effect,
        "provider": "local-chef",
    }


def _fallback_npc(req: NPCRequest) -> dict[str, Any]:
    name_map = {"arjun": "Arjun", "kabir": "Kabir", "aunty": "Mess Aunty"}
    stock = [i for i in req.npc_stock if i in ING_BY_ID]
    want = req.want_item if req.want_item in stock else (stock[0] if stock else None)
    offer = req.offer_item if req.offer_item in req.inventory else None

    if req.caught_stealing:
        lines = {
            "arjun": "Bro!! Put my protein back before I bench-press you into the corridor.",
            "kabir": "I literally labeled it. My compiler remembers less bugs than I remember thefts.",
            "aunty": "Arey! Sneaking in the mess after 10 PM? Out before I call the warden!",
        }
        return {
            "reply": lines[req.npc_id],
            "trust_delta": -18,
            "give_item": None,
            "take_item": None,
            "cash_delta": 0,
            "dignity_delta": -12,
            "outcome": "caught",
            "memory_note": f"Caught you sneaking on Day {req.day}",
            "provider": "local-npc",
        }

    if req.action == "apologize":
        if req.trust < 70:
            lines = {
                "arjun": "Fine, bro. Share a decent meal next time and we're square.",
                "kabir": "Commit accepted. Don't force-push my fridge shelf again.",
                "aunty": "Hmph. At least you said sorry. Wash your own plate though.",
            }
            return {
                "reply": lines[req.npc_id],
                "trust_delta": 14,
                "give_item": None,
                "take_item": None,
                "cash_delta": 0,
                "dignity_delta": 2,
                "outcome": "apology_accepted",
                "memory_note": f"Apologized on Day {req.day}",
                "provider": "local-npc",
            }
        return {
            "reply": "We're already cool, focus on surviving the month!",
            "trust_delta": 4,
            "give_item": None,
            "take_item": None,
            "cash_delta": 0,
            "dignity_delta": 0,
            "outcome": "chat",
            "memory_note": "",
            "provider": "local-npc",
        }

    if req.action == "trade" and want and offer:
        w_name = ING_BY_ID[want]["name"]
        o_name = ING_BY_ID[offer]["name"]
        if req.trust >= 30:
            return {
                "reply": f"Deal! {o_name} for my {w_name} works — don't burn it.",
                "trust_delta": 9,
                "give_item": want,
                "take_item": offer,
                "cash_delta": 0,
                "dignity_delta": 3,
                "outcome": "traded",
                "memory_note": f"Fair trade ({o_name}->{w_name}) Day {req.day}",
                "provider": "local-npc",
            }
        return {
            "reply": f"No way I trust you with my {w_name} after last time. Apologize first!",
            "trust_delta": -2,
            "give_item": None,
            "take_item": None,
            "cash_delta": 0,
            "dignity_delta": -2,
            "outcome": "refused",
            "memory_note": f"Refused trade Day {req.day}",
            "provider": "local-npc",
        }

    if req.action == "borrow" and want:
        w_name = ING_BY_ID[want]["name"]
        if req.trust >= 50:
            return {
                "reply": f"Fine, take the {w_name} — pay me ₹20 or swap 1 item back before next night!",
                "trust_delta": -8,
                "give_item": want,
                "take_item": None,
                "cash_delta": 0,
                "dignity_delta": -2,
                "outcome": "borrowed",
                "memory_note": f"Lent {w_name} Day {req.day}",
                "provider": "local-npc",
            }
        return {
            "reply": f"My {w_name}? With your current reputation? Bring a trade or ₹!",
            "trust_delta": -5,
            "give_item": None,
            "take_item": None,
            "cash_delta": 0,
            "dignity_delta": -4,
            "outcome": "refused",
            "memory_note": f"Begged for {w_name} Day {req.day}",
            "provider": "local-npc",
        }

    if req.action == "bluff":
        if "stolen" in " ".join(req.memory).lower() or req.trust < 40:
            return {
                "reply": "Nice try. You literally reek of stolen Maggie masala.",
                "trust_delta": -10,
                "give_item": None,
                "take_item": None,
                "cash_delta": 0,
                "dignity_delta": -8,
                "outcome": "bluff_failed",
                "memory_note": f"Tried weak bluff Day {req.day}",
                "provider": "local-npc",
            }
        if want:
            return {
                "reply": f"Wait—if the warden really checks the fridge, take this {ING_BY_ID[want]['name']} and hide it!",
                "trust_delta": -6,
                "give_item": want,
                "take_item": None,
                "cash_delta": 0,
                "dignity_delta": 4,
                "outcome": "bluff_won",
                "memory_note": f"Fell for bluff Day {req.day}",
                "provider": "local-npc",
            }

    greetings = {
        "arjun": "Leg day wiped me out. Got protein to swap or you just here to sniff my eggs?",
        "kabir": "Debugging till 4 AM. If you touch my coffee without trading, I'm revoking your Wi-Fi.",
        "aunty": "Kitchen closes soon beta! Take what's leftover properly or pay for extra.",
    }
    if req.trust < 35:
        greetings[req.npc_id] = f"{name_map[req.npc_id]} narrows their eyes: 'Still remember what you pulled earlier...'"
    return {
        "reply": greetings[req.npc_id],
        "trust_delta": 0,
        "give_item": None,
        "take_item": None,
        "cash_delta": 0,
        "dignity_delta": 0,
        "outcome": "chat",
        "memory_note": "",
        "provider": "local-npc",
    }


def _fallback_daily_seed(date_str: str) -> dict[str, Any]:
    digest = hashlib.sha256(date_str.encode()).hexdigest()
    seed_int = int(digest[:8], 16)
    pool_ids = [i["id"] for i in INGREDIENT_POOL]

    def pick(offset: int, count: int, exclude: set[str] | None = None) -> list[str]:
        out: list[str] = []
        idx = (seed_int + offset) % len(pool_ids)
        while len(out) < count:
            item = pool_ids[idx % len(pool_ids)]
            if item not in out and (not exclude or item not in exclude):
                out.append(item)
            idx += 3
        return out

    titles = [
        "Exam Eve Power Cut",
        "Parents Delayed Pocket Money",
        "Monsoon Flooded Swiggy",
        "Mess Strike Tuesday",
        "Hackathon Midnight Pantry",
    ]
    twists = [
        "Swiggy delivery fees hit ₹99 tonight — only the corridor saves you.",
        "The mess served mystery dal again. Nobody is touching it.",
        "Kabir is hoarding the last Maggi packet until his deploy passes.",
        "Arjun threatens to check the common fridge every 10 seconds.",
        "Kirana bhaiya hiked dairy prices because the truck got stuck.",
    ]
    starter = pick(1, 3)
    fridge = pick(7, 4)
    return {
        "date": date_str,
        "title": titles[seed_int % len(titles)],
        "twist": twists[(seed_int >> 4) % len(twists)],
        "budget": 85 + (seed_int % 5) * 10,
        "starter_items": starter,
        "fridge_items": fridge,
        "price_surge_item": pool_ids[(seed_int >> 6) % len(pool_ids)],
        "provider": "local-seed",
    }


# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "ok": True,
        "providers": {
            "groq": bool(os.getenv("GROQ_API_KEY", GROQ_API_KEY).strip()),
            "gemini": bool(os.getenv("GEMINI_API_KEY", GEMINI_API_KEY).strip()),
        },
        "models": {
            "groq": os.getenv("GROQ_MODEL", GROQ_MODEL).strip(),
            "gemini": os.getenv("GEMINI_MODEL", GEMINI_MODEL).strip(),
        },
    }


@app.post("/api/daily-seed")
async def daily_seed(req: DailySeedRequest) -> dict[str, Any]:
    date_str = (req.date_str or datetime.now(IST).strftime("%Y-%m-%d"))[:10]
    fallback = _fallback_daily_seed(date_str)
    valid_ids = ", ".join(ING_BY_ID.keys())
    system = (
        "You design a daily hostel survival scenario for the browser game MESSED UP "
        "(broke Indian college student cooking at 11 PM with random fridge leftovers). "
        "Return strict JSON only."
    )
    user = (
        f"Date seed: {date_str}\n"
        f"Allowed ingredient IDs ONLY: [{valid_ids}]\n"
        "Return JSON with keys:\n"
        "- title (string, 2-4 catchy words)\n"
        "- twist (string, 1 funny relatable sentence <= 110 chars)\n"
        "- budget (int, 75 to 125)\n"
        "- starter_items (array of exactly 3 allowed IDs)\n"
        "- fridge_items (array of exactly 4 allowed IDs)\n"
        "- price_surge_item (1 allowed ID)"
    )
    data, provider = await call_llm_json(system, user, prefer="groq", temperature=0.7)
    if not data:
        return fallback

    def valid_list(raw: Any, needed: int, fb: list[str]) -> list[str]:
        if not isinstance(raw, list):
            return fb
        cleaned = [str(x) for x in raw if str(x) in ING_BY_ID]
        out: list[str] = []
        for x in cleaned + fb:
            if x not in out:
                out.append(x)
            if len(out) == needed:
                break
        return out

    surge = str(data.get("price_surge_item", ""))
    return {
        "date": date_str,
        "title": str(data.get("title", fallback["title"]))[:48],
        "twist": str(data.get("twist", fallback["twist"]))[:140],
        "budget": _clamp(data.get("budget"), 75, 130, fallback["budget"]),
        "starter_items": valid_list(data.get("starter_items"), 3, fallback["starter_items"]),
        "fridge_items": valid_list(data.get("fridge_items"), 4, fallback["fridge_items"]),
        "price_surge_item": surge if surge in ING_BY_ID else fallback["price_surge_item"],
        "provider": provider,
    }


@app.post("/api/cook")
async def cook_dish(req: CookRequest) -> dict[str, Any]:
    fb = _fallback_cook(req)
    ing_names = [ING_BY_ID.get(i, {"name": i})["name"] for i in req.ingredients]
    system = (
        "You are a blunt, funny, sleep-deprived Indian hostel senior rating a roommate's 11 PM stove creation. "
        "Sound like a real college kid — casual, dry, short, zero corporate phrasing, zero em-dashes, no clichés. "
        "Evaluate the EXACT 3 ingredients + heat result. Return strict JSON only."
    )
    user = (
        f"Ingredients: {ing_names}\n"
        f"Heat timing result: {req.heat_quality} ({req.heat_score}/100)\n"
        f"Day: {req.day} | Mode: {req.mode} | Stolen ingredients so far: {req.stolen_count}\n"
        f"Already invented dishes (avoid repeating): {req.recent_dishes[-6:]}\n\n"
        "Return JSON with exact keys:\n"
        "- dish_name (2-5 words, hilarious & specific to those 3 ingredients)\n"
        "- rating (int 1-100; burnt/gross combos low, smart combos + perfect heat high!)\n"
        "- taste (int 1-100)\n"
        "- stomach_risk (int 1-100)\n"
        "- hunger_gain (int 8-58)\n"
        "- energy_delta (int -18 to 42; coffee/protein/oats boost energy, burnt/raw drain it)\n"
        "- dignity_delta (int -20 to 24; genius meals boost dignity, crimes lower it)\n"
        "- badge (2-3 word funny badge)\n"
        "- tasting_note (1 punchy funny sentence <= 125 chars)\n"
        "- side_effect (short tag <= 34 chars, e.g. 'Wired Until 4 AM (+Energy)' or 'None')"
    )
    data, provider = await call_llm_json(system, user, prefer="groq", temperature=0.9)
    if not data:
        return fb

    return {
        "dish_name": str(data.get("dish_name", fb["dish_name"]))[:56],
        "rating": _clamp(data.get("rating"), 5, 100, fb["rating"]),
        "taste": _clamp(data.get("taste"), 5, 100, fb["taste"]),
        "stomach_risk": _clamp(data.get("stomach_risk"), 5, 95, fb["stomach_risk"]),
        "hunger_gain": _clamp(data.get("hunger_gain"), 8, 58, fb["hunger_gain"]),
        "energy_delta": _clamp(data.get("energy_delta"), -20, 42, fb["energy_delta"]),
        "dignity_delta": _clamp(data.get("dignity_delta"), -20, 24, fb["dignity_delta"]),
        "badge": str(data.get("badge", fb["badge"]))[:30],
        "tasting_note": str(data.get("tasting_note", fb["tasting_note"]))[:160],
        "side_effect": str(data.get("side_effect", fb["side_effect"]))[:40],
        "provider": provider,
    }


@app.post("/api/npc")
async def interact_npc(req: NPCRequest) -> dict[str, Any]:
    fb = _fallback_npc(req)
    default_names = {"arjun": "Arjun", "kabir": "Kabir", "aunty": "Mess Aunty"}
    display_name = (req.npc_name or default_names[req.npc_id]).strip()[:24] or default_names[req.npc_id]
    personas = {
        "arjun": f"{display_name}, loud protective hostel gym bro obsessed with protein, eggs, and gains. Uses light 'bro' slang.",
        "kabir": f"{display_name}, sarcastic nocturnal CS coder running on coffee & Maggi. Uses subtle dev jokes.",
        "aunty": f"{display_name}, sharp Indian hostel mess manager who notices EVERYTHING but respects manners and honesty.",
    }
    valid_stock = [i for i in req.npc_stock if i in ING_BY_ID]
    valid_inv = [i for i in req.inventory if i in ING_BY_ID]
    system = (
        f"You roleplay {personas[req.npc_id]} in the hostel survival game MESSED UP. "
        "Remember your past history with the player and react naturally in 1 punchy sentence (<= 135 chars). "
        "For action 'borrow': refuse if trust < 50; if lending, firmly remind them they owe ₹20 or 1 item back before next night. "
        "Decide fairly whether to trade, lend, refuse, or scold. Return strict JSON only."
    )
    user = (
        f"Day: {req.day} | Trust: {req.trust}/100 | Caught stealing right now: {req.caught_stealing}\n"
        f"Action: {req.action} | Player line: {req.message!r}\n"
        f"Player offers item: {req.offer_item} | Player wants item: {req.want_item}\n"
        f"Your current stock IDs: {valid_stock}\n"
        f"Player inventory IDs: {valid_inv}\n"
        f"Your memory of player: {req.memory[-6:]}\n\n"
        "Return JSON with exact keys:\n"
        "- reply (1 crisp funny in-character sentence <= 140 chars)\n"
        "- trust_delta (int -22 to 18)\n"
        f"- give_item (string ID from {valid_stock} or null)\n"
        f"- take_item (string ID from {valid_inv} or null)\n"
        "- cash_delta (int -30 to 20, usually 0)\n"
        "- dignity_delta (int -15 to 10)\n"
        "- outcome (one of: traded, borrowed, gifted, refused, bluff_won, bluff_failed, apology_accepted, caught, chat)\n"
        "- memory_note (short 3-7 word memory log entry or empty string)"
    )
    data, provider = await call_llm_json(system, user, prefer="groq", temperature=0.82)
    if not data:
        return fb

    give_item = data.get("give_item")
    take_item = data.get("take_item")
    if give_item not in valid_stock:
        give_item = None
    if take_item not in valid_inv:
        take_item = None
    if req.caught_stealing:
        give_item = None
        take_item = None

    allowed_outcomes = {
        "traded", "borrowed", "gifted", "refused",
        "bluff_won", "bluff_failed", "apology_accepted", "caught", "chat",
    }
    outcome = str(data.get("outcome", fb["outcome"]))
    if outcome not in allowed_outcomes:
        outcome = fb["outcome"]

    return {
        "reply": str(data.get("reply", fb["reply"]))[:165],
        "trust_delta": _clamp(data.get("trust_delta"), -22, 18, fb["trust_delta"]),
        "give_item": give_item,
        "take_item": take_item,
        "cash_delta": _clamp(data.get("cash_delta"), -30, 20, 0),
        "dignity_delta": _clamp(data.get("dignity_delta"), -15, 10, fb["dignity_delta"]),
        "outcome": outcome,
        "memory_note": str(data.get("memory_note", ""))[:60],
        "provider": provider,
    }


@app.post("/api/recap")
async def run_recap(req: RecapRequest) -> dict[str, Any]:
    best = max(req.dishes, key=lambda d: d.get("rating", 0)) if req.dishes else None
    meal_word = "meal" if len(req.dishes) == 1 else "meals"
    fb = {
        "title": "Wing Survivor" if req.won else "Evicted by Hunger",
        "summary": (
            f"Survived {req.days_survived} day(s) with ₹{req.budget_left} left and {len(req.dishes)} questionable {meal_word}."
            + (f" Peak creation: {best['dish_name']} ({best['rating']}/100)." if best else "")
        ),
        "tip": (
            "Trade early with Kabir & Arjun — stealing gets expensive fast!"
            if req.caught > 0
            else "Nail the golden heat zone on the induction stove for massive rating boosts."
        ),
        "provider": "local-recap",
    }
    system = "Write a witty 2-line end-of-run hostel survival report card for MESSED UP. Return strict JSON only."
    user = (
        f"Mode: {req.mode} | Won: {req.won} | Reason: {req.reason}\n"
        f"Days survived: {req.days_survived} | Score: {req.score} | Budget left: ₹{req.budget_left}\n"
        f"Dishes cooked: {[d.get('dish_name') for d in req.dishes[:6]]}\n"
        f"Thefts: {req.thefts} | Times caught: {req.caught} | Trust(Arjun={req.arjun_trust}, Kabir={req.kabir_trust})\n\n"
        "Return JSON with exact keys: title (2-4 words), summary (1 funny sentence <= 140 chars), tip (1 actionable tip <= 105 chars)."
    )
    data, provider = await call_llm_json(system, user, prefer="groq", temperature=0.8)
    if not data:
        return fb
    return {
        "title": str(data.get("title", fb["title"]))[:40],
        "summary": str(data.get("summary", fb["summary"]))[:165],
        "tip": str(data.get("tip", fb["tip"]))[:125],
        "provider": provider,
    }


# ---------------------------------------------------------------------------
# Local dev static serving (Vercel serves /public automatically via CDN)
# ---------------------------------------------------------------------------

PUBLIC_DIR = Path(__file__).resolve().parent.parent / "public"
if PUBLIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(PUBLIC_DIR)), name="static")

    @app.get("/")
    async def root() -> FileResponse:
        return FileResponse(str(PUBLIC_DIR / "index.html"))

    @app.get("/{asset_path:path}")
    async def serve_public(asset_path: str) -> FileResponse:
        candidate = (PUBLIC_DIR / asset_path).resolve()
        if candidate.is_file() and str(candidate).startswith(str(PUBLIC_DIR.resolve())):
            return FileResponse(str(candidate))
        return FileResponse(str(PUBLIC_DIR / "index.html"))
