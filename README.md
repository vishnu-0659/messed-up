# MESSED UP 🍜

> **11:47 PM. ₹100 left till Friday. Your roommate's eggs are in the common fridge.**

Built solo for **Larpathon (Dec 22, 2026)** — *"Turn Your Real Problem Into a Playable Game."*

## The Real Problem
Late-night hostel life means opening a near-empty fridge with random leftovers, stretching a tiny monthly budget, dealing with roommates who remember whether you stole their food, and figuring out what you can actually cook on one induction stove before hunger or energy hits zero.

## How the Game Tackles It
**MESSED UP** turns that exact daily chaos into a cozy, replayable 2D browser survival game with **AI genuinely at the heart of the mechanics** (not a quiz, not a chatbot):

- **Explore a living 2D hostel wing** (`WASD` / Arrow keys / click-to-move):
  - **Your Room** — Induction Stove (heat-timing cooking minigame!) & Bed (power naps)
  - **Common Fridge** — Grab free leftovers or sneak tagged roommate items while dodging sight cones
  - **Arjun's Room (Gym Bro)** & **Kabir's Room (Nocturnal Coder)** — AI roommates with **persistent memory** of your thefts, trades, apologies, and bluffs
  - **Wing Kirana Stall** — Buy staples on a tight ₹ budget with shifting **surge pricing**
  - **Mess Hall Counter** — Grab polite leftovers or talk to Mess Aunty
- **3 Game Modes:**
  - **End of Month Broke** — Survive 3 nights on ₹100
  - **Daily Fridge** — Same AI-generated pantry & twist for everyone each day (with streak tracking)
  - **Midnight Cravings** — 150-second blitz before the warden cuts corridor power
- **Meta-Progression:** Local **Recipe Book** saving every weird AI-invented dish, high scores per mode, and daily streaks.

## AI Architecture
- **Dual-provider routing (`api/index.py`, FastAPI):**
  - **Groq** (`openai/gpt-oss-20b` → `qwen/qwen3.8-27b`) for snappy real-time AI Chef judging (`/api/cook`), stateful roommate NPC reactions (`/api/npc`), and end-of-run report cards (`/api/recap`).
  - **Google Gemini Flash** (`gemini-3.8-flash`) for structured daily world generation (`/api/daily-seed`) and backup failover.
  - **Graceful deterministic fallback** so gameplay never breaks on rate limits or offline mode.
- **Zero-lag frontend:** 60fps HTML5 Canvas + procedural Web Audio API sound effects (zero external asset failures).

## Run Locally
```bash
git clone https://github.com/vishnu-0659/messed-up.git
cd messed-up
cp .env.example .env   # optional: add GROQ_API_KEY and/or GEMINI_API_KEY
uv run uvicorn api.index:app --reload
```
Open `http://127.0.0.1:8000` in your browser.

## License
MIT
