# MESSED UP

> **11:47 PM. ₹100 left till Friday. Don't wake Arjun.**

Built solo for **Larpathon (Dec 22, 2026)** — *"Turn Your Real Problem Into a Playable Game."*

- **Play Live:** [messedup.live](https://messedup.live) *(backup: [messed-up-two.vercel.app](https://messed-up-two.vercel.app))*
- **Stack:** Vanilla HTML5 Canvas · Three.js (r147, vendored locally) · Web Audio API · Python FastAPI on Vercel · Groq + Gemini Flash
- **License:** MIT

---

## The Real Problem
Late-night hostel life means staring at a near-empty fridge with three random leftovers, stretching ₹100 till Friday, navigating roommates who definitely remember whether you stole their eggs, and figuring out what you can actually cook on one induction stove before hunger or energy hits zero.

## How Every Real Problem Became a Game Mechanic

| Real Hostel Problem | In-Game Mechanic | How You Handle It |
| --- | --- | --- |
| Empty fridge & ₹100 budget | Tight `₹` wallet + Kirana **surge pricing** | Mix free Mess leftovers, smart trades, room hustles & cheap staples |
| Roommates guarding labeled food | **Wall-occluded sight cones** + pocket searches | Stay out of the light, or hide in **Safe Zones** (Stove, Mess Hall, Nap) |
| Getting caught stealing | **AMOK multi-room chase** + crimson search cone | Once they discover missing items, they sprint through **every room** hunting you! |
| Burning bridges on Night 3 | **Persistent NPC memory** + redemption favors | Play **3 themed micro-games** (bench-spot, squash bugs, scrub trays) to win back cash & trust |
| Weird 3-ingredient leftovers | **Full-screen 3D cooking diorama** + heat bar | Toss food in 3D, nail the sweet spot, let the AI judge & roast your plate |
| Midnight panic vs. chill vibe | **Adaptive Web Audio music** | 86 BPM lo-fi jazz (`Gm9 → C13 → Fmaj9 → Dm9`) snaps to **152 BPM heartbeat chase** during alerts! |

---

## Highlights
- **Dedicated Animated Title Screen (`public/title-art.js`):** Real-time faceted low-poly cooking ramen animation (cursor-reactive lighting, bobbing golden noodles, sunny-side egg, rising steam, burner glow) matching the custom SVG tab icon (`public/favicon.svg`).
- **Full-Screen 3D Cooking Diorama (`public/scenes3d.js`):** Checkered terracotta/cream kitchen, moonlit window, brick backsplash lit by flickering flames, mint fridge, chef hat, **`TOSS PAN`** mid-air flipping food, golden sizzling sparks, and smoke/confetti bursts.
- **Full-Screen 3D Roommate Trade Scenes:** Face-to-face with **Arjun**, **Kabir**, and **Mess Aunty** (or **rename them after your real roommates**!) in custom 3D rooms with eye blinking, happy jumps + gems, angry red rim-light shakes, shocked hops, and thinking tilts.
- **3 Favor & Chore Micro-Games (`public/minigames.js`):**
  - *Gym Rack / Arjun:* **`SPOT!`** — lift the red dropping barbell plate (`A` / `D` or tap)
  - *Dev Desk / Kabir:* **`SQUASH 5 BUGS!`** — zap red bugs jumping across his terminal
  - *Mess Hall / Aunty:* **`SCRUB TRAYS`** — wipe 4 stained steel trays spotless
- **3 Replayable Modes:**
  - **01 Broke Till Friday** — Survive 3 nights on ₹100 (with nightly restocks & random events)
  - **02 Daily Fridge** — Same seeded pantry & twist for everyone each day (tracks streak)
  - **03 Power Cut Blitz** — 150-second high-score sprint
- **Desktop + Mobile Polished:** Interactive 3-column arcade cockpit (`>= 1120px`) with live `PLATES COOKED` mini-tickets, `POCKETS` shortcuts, and clickable roommate trust bars; compact zero-tap-flash drag-to-move layout on phones.
- **Local Meta-Progression:** Persistent **Recipe Book**, high scores per mode, daily streaks, and custom roommate names stored in `localStorage`.

---

## AI Architecture (`api/index.py`)
AI sits at the heart of the game's humor, state, and replayability — **zero lag per frame, never a quiz or chatbot**:
- **`POST /api/cook`:** Evaluates your exact 3 ingredients + stove heat result → invents a hilarious dish name, rating, badge, tasting note, stat deltas, and side effect.
- **`POST /api/npc`:** Roleplays your roommates (including custom names!) with persistent memory of thefts, trades, apologies, bluffs, and favors.
- **`POST /api/daily-seed`:** Generates today's Daily Fridge scenario, twist, starter items, and surge item.
- **`POST /api/recap`:** Writes a witty end-of-run survival report card.
- **Resilient failover chain:** `groq:qwen/qwen3.8-27b` → `groq:openai/gpt-oss-20b` → `gemini-3.8-flash` → deterministic local rules (so the game **never crashes** even under heavy load or offline).

## Run Locally
```bash
git clone https://github.com/vishnu-0659/messed-up.git
cd messed-up
cp .env.example .env   # optional: add GROQ_API_KEY and/or GEMINI_API_KEY
uv sync --python 3.13
uv run uvicorn api.index:app --reload
```
Open `http://127.0.0.1:8000` in your browser.
