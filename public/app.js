/* MESSED UP — Main Game Loop, Modes, Cooking Minigame, AI NPCs & Meta-Progression */
(() => {
  const INGREDIENTS = [
    { id: "maggi", name: "Maggi Noodles", emoji: "🍜", tag: "carb", price: 15 },
    { id: "eggs", name: "2 Eggs", emoji: "🥚", tag: "protein", price: 18 },
    { id: "bread", name: "Stale Bread", emoji: "🍞", tag: "carb", price: 12 },
    { id: "cheese", name: "Cheese Slice", emoji: "🧀", tag: "dairy", price: 20 },
    { id: "curd", name: "Cold Curd", emoji: "🥣", tag: "dairy", price: 18 },
    { id: "onion", name: "Half Onion", emoji: "🧅", tag: "veg", price: 8 },
    { id: "tomato", name: "Squished Tomato", emoji: "🍅", tag: "veg", price: 10 },
    { id: "butter", name: "Amul Butter", emoji: "🧈", tag: "fat", price: 16 },
    { id: "pickle", name: "Mango Pickle", emoji: "🫙", tag: "spice", price: 10 },
    { id: "oats", name: "Protein Oats", emoji: "🌾", tag: "protein", price: 22 },
    { id: "coffee", name: "Black Coffee", emoji: "☕", tag: "boost", price: 12 },
    { id: "chilli", name: "Green Chilli", emoji: "🌶️", tag: "spice", price: 5 },
    { id: "milk", name: "Tetra Milk", emoji: "🥛", tag: "dairy", price: 20 },
    { id: "banana", name: "Spotted Banana", emoji: "🍌", tag: "sweet", price: 8 },
    { id: "peanut_butter", name: "Peanut Butter", emoji: "🥜", tag: "protein", price: 25 },
    { id: "leftover_rice", name: "Mess Rice", emoji: "🍚", tag: "carb", price: 10 },
    { id: "roti", name: "Cold Roti", emoji: "🫓", tag: "carb", price: 8 },
    { id: "potato", name: "Lonely Potato", emoji: "🥔", tag: "veg", price: 10 },
    { id: "biscuits", name: "Parle-G Pack", emoji: "🍪", tag: "sweet", price: 10 },
    { id: "chips", name: "Masala Chips", emoji: "🍟", tag: "chaos", price: 15 },
  ];
  const ING = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

  const STORE_KEY = "messed_up_save_v1";
  const loadSave = () => {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY)) || {
        recipes: [], best: { broke: 0, rush: 0, daily: 0 }, streak: 0, lastDaily: "",
        names: { arjun: "Arjun", kabir: "Kabir", aunty: "Mess Aunty" },
      };
    } catch {
      return {
        recipes: [], best: { broke: 0, rush: 0, daily: 0 }, streak: 0, lastDaily: "",
        names: { arjun: "Arjun", kabir: "Kabir", aunty: "Mess Aunty" },
      };
    }
  };
  const writeSave = (s) => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch {}
  };
  let save = loadSave();

  const $ = (id) => document.getElementById(id);

  let state = null;
  let timerHandle = null;
  let heatRaf = null;
  let modalOpen = false;
  let toastTimer = null;
  let onModalDismiss = null;

  function todayIST() {
    const now = new Date();
    const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
    return ist.toISOString().slice(0, 10);
  }

  function formatClock(secLeft, mode, day) {
    if (mode === "rush") {
      const m = Math.floor(secLeft / 60);
      const s = Math.floor(secLeft % 60);
      return `${m}:${String(s).padStart(2, "0")}`;
    }
    // Night spans 11:00 PM -> 2:00 AM over 90 real seconds
    const progress = Math.max(0, Math.min(1, 1 - secLeft / 90));
    const totalMin = Math.floor(progress * 180);
    const hr = (23 + Math.floor(totalMin / 60)) % 24;
    const min = totalMin % 60;
    const ampm = hr >= 12 ? "PM" : "AM";
    const h12 = hr % 12 === 0 ? 12 : hr % 12;
    return `${h12}:${String(min).padStart(2, "0")} ${ampm}`;
  }

  let feedLog = [];

  function pushFeed(msg, kind = "") {
    if (!msg) return;
    feedLog.unshift({ msg: msg.slice(0, 62), kind });
    feedLog = feedLog.slice(0, 3);
    const box = $("rail-feed");
    if (!box) return;
    box.innerHTML = feedLog.map((f) => `<div class="feed-line ${f.kind}">${f.msg}</div>`).join("");
  }

  function toast(msg, kind = "") {
    const el = $("toast");
    el.textContent = msg;
    el.className = `toast ${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 3200);
    if (state?.active) pushFeed(msg, kind);
  }

  function setAiBadge(provider) {
    const el = $("ai-badge");
    if (!provider) return;
    if (provider.startsWith("groq") || provider.startsWith("gemini")) el.textContent = "KITCHEN LIVE";
    else el.textContent = "WING B";
  }

  function pickRandom(arr, n, exclude = []) {
    const pool = arr.filter((x) => !exclude.includes(x));
    const out = [];
    while (out.length < n && pool.length) {
      const idx = Math.floor(Math.random() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  function getCustomNames() {
    const n = save.names || {};
    return {
      arjun: (n.arjun || "Arjun").trim().slice(0, 14) || "Arjun",
      kabir: (n.kabir || "Kabir").trim().slice(0, 14) || "Kabir",
      aunty: (n.aunty || "Mess Aunty").trim().slice(0, 14) || "Mess Aunty",
    };
  }

  function createFreshState(mode, dailySeed = null) {
    const names = getCustomNames();
    const allIds = INGREDIENTS.map((i) => i.id);
    const starter = dailySeed ? [...dailySeed.starter_items] : pickRandom(["maggi", "bread", "onion", "tomato", "roti", "leftover_rice"], 3);
    const fridgePool = dailySeed ? [...dailySeed.fridge_items] : pickRandom(allIds, 4, starter);
    return {
      mode,
      active: true,
      day: 1,
      maxDays: mode === "broke" ? 3 : 1,
      secLeft: mode === "rush" ? 150 : 90,
      hunger: mode === "rush" ? 80 : 62,
      energy: mode === "rush" ? 85 : 70,
      dignity: 75,
      budget: dailySeed ? dailySeed.budget : (mode === "rush" ? 120 : 100),
      score: 0,
      inventory: starter.map((id) => ({ id, stolen: false })),
      fridge: fridgePool.map((id, idx) => ({
        id,
        owner: idx < 2 ? null : (idx === 2 ? "arjun" : "kabir"),
        taken: false,
      })),
      messLeftovers: pickRandom(["roti", "leftover_rice", "pickle", "potato"], 2),
      messTaken: false,
      messWashed: false,
      arjunStashDone: false,
      kabirDeskDone: false,
      favorsDone: {},
      surgeItem: dailySeed ? dailySeed.price_surge_item : pickRandom(["eggs", "cheese", "maggi", "butter", "milk"], 1)[0],
      dailyMeta: dailySeed,
      cookedDishes: [],
      thefts: 0,
      caught: 0,
      nappedToday: false,
      npcs: {
        arjun: { name: names.arjun, emoji: "🏋️", role: "Gym Bro", trust: 55, stock: ["eggs", "oats", "banana"], memory: ["Roommate since Sem 1"], owed: 0, owedDay: null, owedItems: [] },
        kabir: { name: names.kabir, emoji: "💻", role: "Nocturnal Coder", trust: 55, stock: ["maggi", "coffee", "cheese"], memory: ["Always debugging past 2 AM"], owed: 0, owedDay: null, owedItems: [] },
        aunty: { name: names.aunty, emoji: "🍲", role: "Mess Manager", trust: 60, stock: ["roti", "leftover_rice", "pickle"], memory: ["Knows every sneaky kid in Wing B"], owed: 0, owedDay: null, owedItems: [] },
      },
      caughtCooldown: 0,
    };
  }

  function updateTitleMeta() {
    $("best-broke").textContent = save.best.broke ? `BEST ${save.best.broke}` : "UNPLAYED";
    $("best-rush").textContent = save.best.rush ? `BEST ${save.best.rush}` : "UNPLAYED";
    $("best-daily").textContent = `STREAK ${save.streak || 0}`;
    $("title-cook-count").textContent = save.recipes.length;
    $("cook-count").textContent = save.recipes.length;
  }

  function updateHUD() {
    if (!state) return;
    $("hud-mode").textContent = state.mode === "daily" ? "DAILY" : state.mode === "rush" ? "BLITZ" : "BROKE";
    $("hud-day").textContent = state.mode === "rush" ? "BLITZ" : `N${state.day}/${state.maxDays}`;
    $("hud-clock").textContent = formatClock(state.secLeft, state.mode, state.day);

    const setBar = (id, numId, v) => {
      const clamped = Math.max(0, Math.min(100, Math.round(v)));
      const bar = $(id);
      bar.style.width = `${clamped}%`;
      bar.classList.toggle("low", clamped < 25);
      $(numId).textContent = clamped;
    };
    setBar("bar-hunger", "val-hunger", state.hunger);
    setBar("bar-energy", "val-energy", state.energy);
    setBar("bar-dignity", "val-dignity", state.dignity);
    $("val-budget").textContent = Math.max(0, Math.round(state.budget));
    $("val-score").textContent = Math.round(state.score);
    $("cook-count").textContent = save.recipes.length;

    // Objective prompt
    const obj = $("objective-text");
    if (state.inventory.length < 3) {
      obj.textContent = `Need ${3 - state.inventory.length} more item(s): check Fridge, Mess, Kirana, or Roommates!`;
    } else if (state.hunger < 45) {
      obj.textContent = "Hungry! Head to YOUR STOVE (bottom-left) & cook 3 items!";
    } else {
      obj.textContent = "Cook high-rated combos on your Stove to boost score!";
    }

    $("btn-next-day").classList.toggle("hidden", state.mode === "rush" || state.cookedDishes.length === 0 || state.day >= state.maxDays);

    // Inventory strip
    const strip = $("inventory-strip");
    if (!state.inventory.length) {
      strip.innerHTML = `<span class="inv-empty">Empty pockets — scavenge the corridor!</span>`;
    } else {
      strip.innerHTML = state.inventory.map((it) => {
        const meta = ING[it.id] || { emoji: "❓", name: it.id };
        return `<span class="inv-chip ${it.stolen ? "stolen" : ""}" title="${it.stolen ? "Stolen item!" : "Your item"}">${meta.emoji} ${meta.name}${it.stolen ? " ⚠️" : ""}</span>`;
      }).join("");
    }

    window.HostelWorld.setNpcTrust("arjun", state.npcs.arjun.trust);
    window.HostelWorld.setNpcTrust("kabir", state.npcs.kabir.trust);
    syncRails();
    syncInteractPrompt();
  }

  function syncRails() {
    if (!state) return;
    $("rail-mode").textContent = state.mode === "daily" ? "DAILY" : state.mode === "rush" ? "BLITZ" : "BROKE";
    const dayTag = state.mode === "rush" ? "BLITZ" : `N${state.day}/${state.maxDays}`;
    $("rail-clock").textContent = `${dayTag} · ${formatClock(state.secLeft, state.mode, state.day)}`;

    const setRailBar = (barId, valId, v) => {
      const clamped = Math.max(0, Math.min(100, Math.round(v)));
      const bar = $(barId);
      bar.style.width = `${clamped}%`;
      bar.classList.toggle("low", clamped < 25);
      $(valId).textContent = clamped;
    };
    setRailBar("rail-bar-hunger", "rail-val-hunger", state.hunger);
    setRailBar("rail-bar-energy", "rail-val-energy", state.energy);
    setRailBar("rail-bar-dignity", "rail-val-dignity", state.dignity);
    $("rail-budget").textContent = Math.max(0, Math.round(state.budget));
    $("rail-score").textContent = Math.round(state.score);
    $("rail-objective").textContent = $("objective-text").textContent;
    $("rail-cook-count").textContent = save.recipes.length;

    // Roommate trust mini-bars (live custom names + unpaid IOU badge!)
    const aNameEl = $("rail-npc-arjun")?.querySelector(".npc-mini-top span");
    const kNameEl = $("rail-npc-kabir")?.querySelector(".npc-mini-top span");
    if (aNameEl) aNameEl.innerHTML = `${state.npcs.arjun.name}${state.npcs.arjun.owed ? ` <em class="iou-pill">OWE ₹${state.npcs.arjun.owed * 20}</em>` : ""}`;
    if (kNameEl) kNameEl.innerHTML = `${state.npcs.kabir.name}${state.npcs.kabir.owed ? ` <em class="iou-pill">OWE ₹${state.npcs.kabir.owed * 20}</em>` : ""}`;
    $("rail-trust-arjun").textContent = `${state.npcs.arjun.trust}%`;
    $("rail-bar-arjun").style.width = `${state.npcs.arjun.trust}%`;
    $("rail-trust-kabir").textContent = `${state.npcs.kabir.trust}%`;
    $("rail-bar-kabir").style.width = `${state.npcs.kabir.trust}%`;

    // 3-strike caught indicator (left rail + compact mobile HUD!)
    const sRow = $("rail-strikes");
    const sDots = $("rail-strike-dots");
    const hStrike = $("hud-strikes");
    if (sRow && sDots) {
      sRow.classList.toggle("danger", state.caught >= 2);
      $("rail-strike-num").textContent = `${Math.min(3, state.caught)}/3`;
      sDots.querySelectorAll("i").forEach((dot, i) => dot.classList.toggle("hit", i < state.caught));
    }
    if (hStrike) {
      hStrike.classList.toggle("danger", state.caught >= 2);
      $("hud-strike-num").textContent = `${Math.min(3, state.caught)}/3`;
    }

    // Pockets list (never shows confusing 4/3 — shows 3+ READY or X/3 MIN!)
    const invCount = $("rail-inv-count");
    invCount.textContent = state.inventory.length >= 3 ? `${state.inventory.length} READY` : `${state.inventory.length}/3 MIN`;
    invCount.classList.toggle("ready", state.inventory.length >= 3);
    const invBox = $("rail-inventory");
    if (!state.inventory.length) {
      invBox.innerHTML = `<div class="inv-empty">empty pockets</div>`;
    } else {
      invBox.innerHTML = state.inventory.map((it) => {
        const meta = ING[it.id] || { emoji: "?", name: it.id };
        return `<button class="rail-inv-item ${it.stolen ? "stolen" : ""}" data-rail-inv="1" title="${it.stolen ? "Stolen — stay out of their light!" : state.inventory.length >= 3 ? "Click to cook at stove" : "In your pocket"}"><span>${meta.emoji} ${meta.name}</span>${it.stolen ? `<span class="item-badge steal">STOLEN</span>` : ""}</button>`;
      }).join("");
      invBox.querySelectorAll("[data-rail-inv]").forEach((b) => {
        b.addEventListener("click", () => {
          if (state?.active && !modalOpen && state.inventory.length >= 3) openStove();
        });
      });
    }

    // Cooked plates list (click any plate to open recipe book!)
    $("rail-plates-cnt").textContent = state.cookedDishes.length;
    const platesBox = $("rail-plates");
    if (!state.cookedDishes.length) {
      platesBox.innerHTML = `<div class="inv-empty">none yet — hit the stove</div>`;
    } else {
      platesBox.innerHTML = [...state.cookedDishes].reverse().map((d) => `
        <button class="rail-plate-card" data-rail-plate="1" title="${d.tasting_note || ""}">
          <div>
            <div class="rail-plate-name">${d.dish_name}</div>
            <span class="rail-plate-badge">${d.badge}</span>
          </div>
          <span class="rail-plate-score">${d.rating}</span>
        </button>`).join("");
      platesBox.querySelectorAll("[data-rail-plate]").forEach((b) => {
        b.addEventListener("click", openCookbook);
      });
    }

    $("rail-next-day").classList.toggle("hidden", state.mode === "rush" || state.cookedDishes.length === 0 || state.day >= state.maxDays);
  }

  function applyStats({ hunger = 0, energy = 0, dignity = 0, budget = 0, score = 0 }) {
    state.hunger = Math.max(0, Math.min(100, state.hunger + hunger));
    state.energy = Math.max(0, Math.min(100, state.energy + energy));
    state.dignity = Math.max(0, Math.min(100, state.dignity + dignity));
    state.budget = Math.max(0, state.budget + budget);
    state.score = Math.max(0, state.score + score);

    const pos = window.HostelWorld.getPlayerPos();
    if (hunger > 0) window.HostelWorld.addFloater(`+${Math.round(hunger)} FOOD`, pos.x, pos.y - 44, "#fde68a");
    if (budget < 0) window.HostelWorld.addFloater(`-₹${Math.abs(Math.round(budget))}`, pos.x + 28, pos.y - 26, "#fca5a5");
    if (score > 0) window.HostelWorld.addFloater(`+${Math.round(score)} PTS`, pos.x - 24, pos.y - 58, "#6ee7b7");
    updateHUD();
    checkEndConditions();
  }

  function recordCaught(npcId, stolenItemId = null, customMsg = "") {
    if (!state || !state.active) return;
    const n = state.npcs[npcId];
    state.caught += 1;
    n.trust = Math.max(0, n.trust - 18);
    const itemName = stolenItemId ? ING[stolenItemId]?.name || stolenItemId : "their stuff";
    n.memory.push(`Caught #${state.caught} w/ ${itemName} (Day ${state.day})`);
    window.SoundFX.caught();
    window.HostelWorld.triggerShake(12, 0.45);
    window.HostelWorld.alertNpc(npcId, customMsg || `GOTCHA! That's my ${itemName}!`);
    if (state.caught >= 3) {
      state.dignity = Math.max(0, state.dignity - 15);
      state.score = Math.max(0, state.score - 25);
      updateHUD();
      const aName = state.npcs.arjun.name;
      const kName = state.npcs.kabir.name;
      toast(`STRIKE 3/3! ${aName} & ${kName} tied you to your chair!`, "bad");
      endRun(false, `Caught 3 times! ${aName} & ${kName} tied you to your chair until pocket money arrives.`, true);
      return true;
    }
    applyStats({ dignity: -15, score: -25 });
    const left = 3 - state.caught;
    toast(`CAUGHT (${state.caught}/3)! ${n.name} busted you! ${left} more = tied to a chair!`, "bad");
    return false;
  }

  function checkEndConditions() {
    if (!state || !state.active) return;
    if (state.hunger <= 0) return endRun(false, "You fainted waiting for Swiggy prices to drop.");
    if (state.energy <= 0) return endRun(false, "You passed out face-down beside the induction stove.");
    if (state.dignity <= 0) return endRun(false, "The whole wing voted to lock your room from outside.");
  }

  function advanceDay() {
    if (!state || !state.active) return;
    if (state.mode === "rush" || state.day >= state.maxDays) {
      return endRun(true, state.mode === "rush" ? "Power cut hit! Final tally locked." : "Survived to Friday pocket money!");
    }
    state.day += 1;
    state.secLeft = 90;
    state.nappedToday = false;
    state.messTaken = false;
    state.messWashed = false;
    state.arjunStashDone = false;
    state.kabirDeskDone = false;
    state.favorsDone = {};
    window.HostelWorld.calmNpcs();
    // Restock roommates every night so late runs NEVER softlock!
    state.npcs.arjun.stock = pickRandom(["eggs", "oats", "banana", "peanut_butter", "milk"], 3);
    state.npcs.kabir.stock = pickRandom(["maggi", "coffee", "cheese", "chips", "biscuits"], 3);
    state.npcs.aunty.stock = pickRandom(["roti", "leftover_rice", "pickle", "potato"], 3);

    const allIds = INGREDIENTS.map((i) => i.id);
    state.fridge = pickRandom(allIds, 4).map((id, idx) => ({
      id,
      owner: idx < 2 ? null : (idx === 2 ? "arjun" : "kabir"),
      taken: false,
    }));
    state.messLeftovers = pickRandom(["roti", "leftover_rice", "pickle", "potato"], 2);
    state.surgeItem = pickRandom(["eggs", "cheese", "maggi", "butter", "milk"], 1)[0];

    // Spice up Night 2 & 3 with random wing events!
    const events = [
      { msg: "Found ₹20 under the corridor mat!", cash: 20, trust: 0 },
      { msg: `${state.npcs.kabir.name} ordered extra Maggi — restocked & chill (+8 trust)!`, cash: 0, trust: 8 },
      { msg: `Warden skipped inspection — wing relief (+10 Rep)!`, cash: 0, dignity: 10 },
      { msg: `Kirana uncle cleared change (+₹15 cash back)!`, cash: 15, trust: 0 },
    ];
    const ev = events[Math.floor(Math.random() * events.length)];
    if (ev.cash) state.budget += ev.cash;
    if (ev.dignity) state.dignity = Math.min(100, state.dignity + ev.dignity);
    if (ev.trust) {
      state.npcs.kabir.trust = Math.min(100, state.npcs.kabir.trust + ev.trust);
      state.npcs.arjun.trust = Math.min(100, state.npcs.arjun.trust + Math.floor(ev.trust / 2));
    }
    state.score += 120;
    // Check unpaid IOUs from the previous night!
    const ghosted = [];
    Object.values(state.npcs).forEach((n) => {
      if ((n.owed || 0) > 0 && n.owedDay !== null && n.owedDay < state.day) {
        n.trust = Math.max(0, n.trust - 15);
        state.dignity = Math.max(0, state.dignity - 8);
        n.memory.push(`Ghosted my borrow Day ${state.day - 1}!`);
        n.owedDay = state.day;
        ghosted.push(n.name);
      }
    });
    if (ghosted.length) {
      window.SoundFX.caught();
      toast(`Night ${state.day}: GHOSTED ${ghosted.join(" & ")}! (-15 Trust, -8 Rep each — repay ₹20 or 1 item!)`, "bad");
    } else {
      window.SoundFX.cookGood();
      toast(`Night ${state.day}: ${ev.msg} (+120 PT)`, "good");
    }
    updateHUD();
    checkEndConditions();
  }

  function startTimer() {
    clearInterval(timerHandle);
    timerHandle = setInterval(() => {
      if (!state || !state.active || modalOpen) return;
      state.secLeft -= 0.5;
      // Gentle survival drain
      const drain = state.mode === "rush" ? 0.16 : 0.24;
      state.hunger = Math.max(0, state.hunger - drain);
      state.energy = Math.max(0, state.energy - drain * 0.72);
      if (state.caughtCooldown > 0) state.caughtCooldown -= 0.5;
      if (state.secLeft <= 0) {
        advanceDay();
        return;
      }
      updateHUD();
      checkEndConditions();
    }, 500);
  }

  async function startGame(mode) {
    window.SoundFX.click();
    window.SoundFX.startMusic();
    let dailySeed = null;
    if (mode === "daily") {
      toast("✨ Generating today's AI Daily Fridge…");
      try {
        const res = await fetch("/api/daily-seed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date_str: todayIST() }),
        });
        if (res.ok) {
          dailySeed = await res.json();
          setAiBadge(dailySeed.provider);
        }
      } catch {}
    }

    state = createFreshState(mode, dailySeed);
    window.Scenes3D?.unmount();
    $("tied-3d-stage").classList.add("hidden");
    $("gameover-overlay").classList.remove("tied-mode");
    feedLog = [];
    if ($("rail-feed")) $("rail-feed").innerHTML = `<div class="inv-empty">night ${state.day} started...</div>`;
    window.HostelWorld.setNpcNames(getCustomNames());
    $("title-overlay").classList.add("hidden");
    $("mode-overlay").classList.add("hidden");
    $("gameover-overlay").classList.add("hidden");
    window.TitleArt?.stop();
    $("hud").classList.remove("hidden");
    $("dock").classList.remove("hidden");
    $("rail-left").classList.remove("hidden");
    $("rail-right").classList.remove("hidden");
    $("controls-hint").classList.remove("hidden");
    closeModal();
    window.HostelWorld.resetPlayer();
    window.HostelWorld.calmNpcs();
    window.HostelWorld.setPlayerSafe(false);
    window.HostelWorld.setFrozen(false);
    updateHUD();
    startTimer();

    if (dailySeed) {
      toast(`📅 ${dailySeed.title}: ${dailySeed.twist}`, "good");
    } else if (mode === "rush") {
      toast("⏱️ 150s till power cut! Cook the best AI dishes you can!");
    } else {
      toast(`💸 Night 1: Survive 3 nights on ₹100. Surge tonight: ${ING[state.surgeItem].name}!`);
    }
  }

  function openModal(html, opts = {}) {
    modalOpen = true;
    window.HostelWorld.setFrozen(true);
    window.HostelWorld.setPlayerSafe(Boolean(opts.safe));
    $("modal-overlay").classList.toggle("fs-mode", Boolean(opts.fullscreen));
    $("modal-card").classList.toggle("fullscreen-3d", Boolean(opts.fullscreen));
    $("modal-body").innerHTML = html;
    $("modal-overlay").classList.remove("hidden");
    syncInteractPrompt();
  }

  let activeZone = null;

  function syncInteractPrompt(zone = activeZone) {
    activeZone = zone;
    const btn = $("interact-btn");
    if (!zone || !state?.active || modalOpen) {
      btn.classList.add("hidden");
      return;
    }
    if (zone.id === "stove") {
      $("interact-label").textContent = state.inventory.length >= 3
        ? "Cook at Stove (Ready!)"
        : `Stove (${state.inventory.length}/3 items)`;
    } else {
      $("interact-label").textContent = zone.label;
    }
    btn.classList.remove("hidden");
  }

  function closeModal() {
    modalOpen = false;
    cancelAnimationFrame(heatRaf);
    if (onModalDismiss) {
      const fn = onModalDismiss;
      onModalDismiss = null;
      fn();
    }
    window.Scenes3D?.unmount();
    window.HostelWorld.setPlayerSafe(false);
    $("modal-overlay").classList.remove("fs-mode");
    $("modal-card").classList.remove("fullscreen-3d");
    $("modal-overlay").classList.add("hidden");
    $("interact-btn").blur();
    if (state && state.active) window.HostelWorld.setFrozen(false);
    syncInteractPrompt();
  }

  // ---------------- Interactive Stations ----------------

  function openFridge() {
    window.SoundFX.fridge();
    const watcher = window.HostelWorld.isNpcWatchingFridge();
    const warn = watcher
      ? `<div class="toast bad" style="position:static;transform:none;margin-bottom:10px;display:inline-block;">${watcher.name} is right outside — stealing will get you caught!</div>`
      : `<div style="font-size:12px;color:#fcd34d;margin-bottom:10px;">Coast clear for now. Tagged items trigger an AMOK search when their owner checks!</div>`;

    const cards = state.fridge.map((slot, idx) => {
      const m = ING[slot.id];
      const tag = slot.owner
        ? `<span class="item-badge steal">${state.npcs[slot.owner].name}'s</span>`
        : `<span class="item-badge free">FREE</span>`;
      return `
        <button class="item-btn ${slot.owner ? "risky" : ""}" data-fridge="${idx}" ${slot.taken ? "disabled" : ""}>
          <div class="item-main">
            <span class="item-emoji">${m.emoji}</span>
            <div><div class="item-name">${m.name}</div><div class="item-meta">${slot.taken ? "Taken" : slot.owner ? "Stealth risk" : "Unclaimed"}</div></div>
          </div>
          ${slot.taken ? "" : tag}
        </button>`;
    }).join("");

    openModal(`
      <div class="modal-header">
        <div class="modal-icon">🧊</div>
        <div><h2>Common Fridge</h2><div class="modal-sub">Take free leftovers or swipe your roommates' labeled food</div></div>
      </div>
      ${warn}
      <div class="item-grid">${cards}</div>
    `);

    $("modal-body").querySelectorAll("[data-fridge]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.fridge);
        const slot = state.fridge[idx];
        if (!slot || slot.taken) return;
        slot.taken = true;
        if (slot.owner) {
          window.HostelWorld.addRipple(480, 122, "#fb7185");
          const w = window.HostelWorld.isNpcWatchingFridge();
          const ownerNpc = state.npcs[slot.owner];
          state.thefts += 1;
          if (w && w.id === slot.owner) {
            closeModal();
            recordCaught(slot.owner, slot.id, `HEY!! Put my ${ING[slot.id].name} back!`);
            return;
          }
          // Sneaky theft succeeded — no instant trust loss until owner discovers it or catches you!
          state.inventory.push({ id: slot.id, stolen: true, stolenFrom: slot.owner });
          window.HostelWorld.markItemMissing(slot.owner);
          ownerNpc.memory.push(`Lost ${ING[slot.id].name} (Day ${state.day})`);
          window.SoundFX.pickup();
          toast(`Swiped ${ownerNpc.name}'s ${ING[slot.id].name}! Stay out of their light!`, "good");
        } else {
          state.inventory.push({ id: slot.id, stolen: false });
          window.SoundFX.pickup();
          toast(`Grabbed ${ING[slot.id].name}!`, "good");
        }
        updateHUD();
        openFridge();
      });
    });
  }

  function openKirana() {
    window.SoundFX.click();
    const shopItems = ["maggi", "eggs", "bread", "cheese", "butter", "coffee", "banana", "chips", "milk", "chilli"];
    const cards = shopItems.map((id) => {
      const m = ING[id];
      const surged = id === state.surgeItem;
      const price = surged ? m.price + 10 : m.price;
      const afford = state.budget >= price;
      return `
        <button class="item-btn" data-buy="${id}" data-price="${price}" ${afford ? "" : "disabled"}>
          <div class="item-main">
            <span class="item-emoji">${m.emoji}</span>
            <div><div class="item-name">${m.name}</div><div class="item-meta">${m.tag}</div></div>
          </div>
          <span class="item-badge ${surged ? "surge" : ""}">₹${price}${surged ? " ↑" : ""}</span>
        </button>`;
    }).join("");

    openModal(`
      <div class="modal-header">
        <div class="modal-icon">🛒</div>
        <div><h2>Wing Kirana Stall</h2><div class="modal-sub">Budget left: <strong style="color:#34d399">₹${Math.round(state.budget)}</strong> • Surge item tonight: <strong>${ING[state.surgeItem].name}</strong></div></div>
      </div>
      <div class="item-grid">${cards}</div>
    `);

    $("modal-body").querySelectorAll("[data-buy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.buy;
        const price = Number(btn.dataset.price);
        if (state.budget < price) return;
        state.inventory.push({ id, stolen: false });
        window.SoundFX.cash();
        applyStats({ budget: -price });
        toast(`Bought ${ING[id].name} for ₹${price}`, "good");
        openKirana();
      });
    });
  }

  function openMess() {
    window.SoundFX.click();
    const items = state.messLeftovers.map((id) => {
      const m = ING[id];
      return `
        <button class="item-btn" data-mess="${id}" ${state.messTaken ? "disabled" : ""}>
          <div class="item-main">
            <span class="item-emoji">${m.emoji}</span>
            <div><div class="item-name">${m.name}</div><div class="item-meta">Free leftover (1 pick/night)</div></div>
          </div>
          <span class="item-badge free">FREE</span>
        </button>`;
    }).join("");

    openModal(`
      <div class="modal-header">
        <div class="modal-icon">🍲</div>
        <div><h2>Mess Hall Counter</h2><div class="modal-sub">Grab 1 leftover, wash steel trays for cash, or talk to ${state.npcs.aunty.name}.</div></div>
      </div>
      <div class="item-grid">${items}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        <button class="primary-btn" id="btn-mess-wash" ${state.messWashed ? "disabled" : ""}>${state.messWashed ? "Trays Washed" : "Wash Trays (+₹25, +12 Trust)"}</button>
        <button class="ghost-btn" id="btn-mess-chat">Talk to ${state.npcs.aunty.name}</button>
      </div>
    `);

    $("modal-body").querySelectorAll("[data-mess]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.messTaken) return;
        const id = btn.dataset.mess;
        state.messTaken = true;
        state.inventory.push({ id, stolen: false });
        window.SoundFX.pickup();
        window.HostelWorld.showBubble("aunty", "Finish it properly, beta!");
        toast(`Grabbed leftover ${ING[id].name} from the mess!`, "good");
        updateHUD();
        closeModal();
      });
    });
    $("btn-mess-wash")?.addEventListener("click", () => {
      if (state.messWashed) return;
      const body = $("modal-body");
      window.MiniGames.playTrayScrub(body, state.npcs.aunty.name, (res) => {
        state.messWashed = true;
        const cash = res.bonus ? 30 : 25;
        const trust = res.bonus ? 16 : 12;
        state.npcs.aunty.trust = Math.min(100, state.npcs.aunty.trust + trust);
        state.npcs.aunty.memory.push(`Scrubbed steel trays clean (Day ${state.day})`);
        window.SoundFX.cash();
        applyStats({ budget: cash, energy: -10, dignity: 5, score: 35 });
        window.HostelWorld.showBubble("aunty", "So shiny! Keep ₹" + cash + " beta!");
        toast(`${res.label} +₹${cash} & +${trust} ${state.npcs.aunty.name} trust.`, "good");
        closeModal();
      });
    });
    $("btn-mess-chat")?.addEventListener("click", () => openNPC("aunty"));
  }

  function openBed() {
    openModal(`
      <div class="modal-header">
        <div class="modal-icon">🛏️</div>
        <div><h2>Power Nap?</h2><div class="modal-sub">Restores <strong>+32 Energy</strong>, costs <strong>-10 Hunger</strong> & skips a bit of time.</div></div>
      </div>
      <p style="font-size:13.5px;color:#dfd4c0;margin-bottom:14px;">${state.nappedToday ? "You already napped tonight — sleep too much and you'll miss dinner!" : "A crisp 20-minute hostel nap resets your hands for the stove."}</p>
      <div style="display:flex;gap:10px;">
        <button class="primary-btn" id="btn-do-nap" ${state.nappedToday ? "disabled" : ""}>😴 Take 20-Min Nap</button>
        <button class="ghost-btn" id="btn-cancel-nap">Stay Awake</button>
      </div>
    `);
    $("btn-cancel-nap")?.addEventListener("click", closeModal);
    $("btn-do-nap")?.addEventListener("click", () => {
      state.nappedToday = true;
      state.secLeft = Math.max(8, state.secLeft - 12);
      window.SoundFX.nap();
      applyStats({ energy: 32, hunger: -10 });
      toast("😴 Power nap done! +32 Energy.", "good");
      closeModal();
    });
  }

  // ---------------- Cooking + Heat Timing Minigame ----------------

  function openStove() {
    if (state.inventory.length < 3) {
      openModal(`
        <div class="modal-header">
          <div class="modal-icon">🍳</div>
          <div><h2>Induction Stove</h2><div class="modal-sub">Pick <strong>3 ingredients</strong> to invent a dish!</div></div>
        </div>
        <p style="font-size:14px;color:#e5d9c5;margin-bottom:14px;">You only have <strong>${state.inventory.length}/3</strong> ingredients right now. Grab more from the <strong>Common Fridge</strong>, <strong>Wing Kirana</strong>, <strong>Mess Hall</strong>, or barter with <strong>Arjun / Kabir</strong>!</p>
        <button class="primary-btn" id="btn-ok-stove">Got It</button>
      `);
      $("btn-ok-stove")?.addEventListener("click", closeModal);
      return;
    }

    let selected = [];
    let heatPhase = "pick"; // pick | heat | cooking | done
    let heatPos = 0;
    let heatDir = 1;
    const sweetStart = 46 + Math.floor(Math.random() * 14);
    const sweetWidth = 18;

    // Mount FULL-SCREEN 3D low-poly kitchen diorama once (safe from searches while cooking!)
    openModal(`
      <div class="scene3d-fullscreen" id="kitchen-3d-stage"></div>
      <div class="fs-header">
        <div class="modal-icon">🍳</div>
        <div><h2 id="stove-hdr-title">Induction Stove</h2><div class="modal-sub" id="stove-hdr-sub">Safe zone &bull; Pick 3 items to cook</div></div>
      </div>
      <button class="scene3d-toss-btn" id="btn-3d-toss" type="button">TOSS PAN</button>
      <div class="fs-bottom-dock" id="stove-ui"></div>
    `, { fullscreen: true, safe: true });
    const kitchen3d = window.Scenes3D?.mountKitchen($("kitchen-3d-stage"), []);
    const doToss = () => { window.SoundFX.sizzle(); kitchen3d?.toss(); };
    $("btn-3d-toss")?.addEventListener("click", doToss);
    $("kitchen-3d-stage")?.addEventListener("pointerdown", doToss);

    function drawPick() {
      const ui = $("stove-ui");
      if (!ui) return;
      kitchen3d?.setIngredients(selected.map((i) => state.inventory[i].id));
      const slotsHtml = [0, 1, 2].map((s) => {
        const idx = selected[s];
        if (idx === undefined) return `<div class="cook-slot"><span style="opacity:.4">Slot ${s + 1}</span></div>`;
        const m = ING[state.inventory[idx].id];
        return `<div class="cook-slot filled"><span style="font-size:22px">${m.emoji}</span><strong style="font-size:11.5px">${m.name}</strong></div>`;
      }).join("");

      const invBtns = state.inventory.map((it, i) => {
        const m = ING[it.id];
        const isSel = selected.includes(i);
        return `
          <button class="item-btn ${isSel ? "selected" : ""}" data-pick="${i}">
            <div class="item-main">
              <span class="item-emoji">${m.emoji}</span>
              <div><div class="item-name">${m.name}</div><div class="item-meta">${m.tag}${it.stolen ? " • stolen" : ""}</div></div>
            </div>
            <span class="item-badge">${isSel ? "✓" : "+"}</span>
          </button>`;
      }).join("");

      ui.innerHTML = `
        <div class="cook-slots">${slotsHtml}</div>
        <div class="item-grid">${invBtns}</div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:8px;">
          <button class="primary-btn" id="btn-start-heat" ${selected.length === 3 ? "" : "disabled"}>Start Cooking &rarr;</button>
        </div>
      `;

      ui.querySelectorAll("[data-pick]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.pick);
          if (selected.includes(i)) selected = selected.filter((x) => x !== i);
          else if (selected.length < 3) {
            selected.push(i);
            kitchen3d?.toss();
          }
          window.SoundFX.click();
          drawPick();
        });
      });

      $("btn-start-heat")?.addEventListener("click", () => {
        if (selected.length !== 3) return;
        startHeatMinigame();
      });
    }

    function startHeatMinigame() {
      const ui = $("stove-ui");
      if (!ui) return;
      heatPhase = "heat";
      heatPos = 5;
      heatDir = 1;
      kitchen3d?.setMode("heat");
      if ($("stove-hdr-sub")) $("stove-hdr-sub").textContent = "Press Space or tap PULL OFF HEAT in the sweet spot!";
      const pickedNames = selected.map((i) => `${ING[state.inventory[i].id].emoji} ${ING[state.inventory[i].id].name}`).join(" + ");
      ui.innerHTML = `
        <div style="font-size:12px;color:var(--muted);margin-bottom:6px;text-align:center;">${pickedNames}</div>
        <div class="heat-panel" style="margin-top:6px;">
          <div class="heat-label">
            <span style="color:#56c2ff">RAW</span>
            <span style="color:#4ad6a8">SWEET SPOT</span>
            <span style="color:#ff595e">BURNT!</span>
          </div>
          <div class="heat-track">
            <div class="heat-sweet" style="left:${sweetStart}%;width:${sweetWidth}%">HIT</div>
            <div class="heat-cursor" id="heat-cursor" style="left:5%"></div>
          </div>
        </div>
        <button class="primary-btn" id="btn-stop-heat" style="width:100%;font-size:14px;padding:13px;">PULL OFF HEAT (SPACE)</button>
      `;

      window.SoundFX.sizzle();
      const speed = state.mode === "rush" ? 132 : 108;
      let prev = performance.now();
      const tick = (now) => {
        if (heatPhase !== "heat") return;
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        heatPos += heatDir * speed * dt;
        if (heatPos >= 98) { heatPos = 98; heatDir = -1; }
        if (heatPos <= 2) { heatPos = 2; heatDir = 1; }
        kitchen3d?.setHeat(heatPos / 100);
        const cur = $("heat-cursor");
        if (cur) cur.style.left = `${heatPos}%`;
        heatRaf = requestAnimationFrame(tick);
      };
      heatRaf = requestAnimationFrame(tick);

      const onHeatKey = (e) => {
        if (heatPhase !== "heat") { window.removeEventListener("keydown", onHeatKey); return; }
        if (e.code === "Space" || e.code === "Enter") {
          e.preventDefault();
          window.removeEventListener("keydown", onHeatKey);
          $("btn-stop-heat")?.click();
        }
      };
      window.addEventListener("keydown", onHeatKey);

      $("btn-stop-heat").addEventListener("click", async () => {
        if (heatPhase !== "heat") return;
        window.removeEventListener("keydown", onHeatKey);
        heatPhase = "cooking";
        cancelAnimationFrame(heatRaf);
        $("btn-3d-toss")?.classList.add("hidden");
        if ($("stove-hdr-sub")) $("stove-hdr-sub").textContent = "Tasting your creation...";
        const center = sweetStart + sweetWidth / 2;
        const dist = Math.abs(heatPos - center);
        let quality = "good";
        let heatScore = 76;
        if (dist <= sweetWidth * 0.45) { quality = "perfect"; heatScore = 98; }
        else if (heatPos < sweetStart - 10) { quality = "raw"; heatScore = 28; }
        else if (heatPos > sweetStart + sweetWidth + 12) { quality = "burnt"; heatScore = 18; }
        else { heatScore = 78; }

        kitchen3d?.setMode("cooking", quality);
        kitchen3d?.toss();
        const pickedIds = selected.map((i) => state.inventory[i].id);
        [...selected].sort((a, b) => b - a).forEach((idx) => state.inventory.splice(idx, 1));
        updateHUD();

        if ($("stove-ui")) {
          $("stove-ui").innerHTML = `
            <div style="text-align:center;padding:24px 10px;">
              <h3><span class="spinner"></span>Tasting your plate...</h3>
              <p style="font-size:12px;color:#b6a89c;margin-top:6px;">Heat: <strong>${quality.toUpperCase()}</strong> (${heatScore}/100)</p>
            </div>`;
        }

        let dish;
        try {
          const res = await fetch("/api/cook", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ingredients: pickedIds,
              heat_quality: quality,
              heat_score: heatScore,
              day: state.day,
              mode: state.mode,
              stolen_count: state.thefts,
              recent_dishes: state.cookedDishes.map((d) => d.dish_name),
            }),
          });
          if (!res.ok) throw new Error(`cook_${res.status}`);
          const parsed = await res.json();
          if (!parsed || typeof parsed.rating !== "number" || !parsed.dish_name) throw new Error("bad_dish_payload");
          dish = parsed;
        } catch {
          dish = {
            dish_name: "Mystery Midnight Pan",
            rating: quality === "perfect" ? 78 : quality === "burnt" ? 28 : 56,
            taste: 60,
            stomach_risk: 40,
            hunger_gain: 30,
            energy_delta: 10,
            dignity_delta: 2,
            badge: "Offline Survival",
            tasting_note: "The Wi-Fi blinked, so you ate it straight out of the pan.",
            side_effect: "None",
            provider: "local-chef",
          };
        }

        if (!modalOpen) return;
        kitchen3d?.setMode("done", quality);
        setAiBadge(dish.provider);
        state.cookedDishes.push({ ...dish, ingredients: pickedIds, heat: quality });

        if (!save.recipes.some((r) => r.dish_name === dish.dish_name)) {
          save.recipes.unshift({
            dish_name: dish.dish_name,
            rating: dish.rating,
            badge: dish.badge,
            ingredients: pickedIds.map((id) => `${ING[id].emoji} ${ING[id].name}`).join(", "),
            note: dish.tasting_note,
          });
          save.recipes = save.recipes.slice(0, 40);
          writeSave(save);
        }

        const scoreGain = Math.round(dish.rating * (quality === "perfect" ? 3.0 : 2.2));
        if (dish.rating >= 60) window.SoundFX.cookGood();
        else { window.SoundFX.cookBad(); window.HostelWorld.triggerShake(6, 0.25); }

        const chip = (label, v) => {
          const cls = v > 0 ? "pos" : v < 0 ? "neg" : "";
          const sign = v > 0 ? "+" : "";
          return `<span class="delta-chip ${cls}">${label} ${sign}${v}</span>`;
        };

        if ($("stove-hdr-title")) $("stove-hdr-title").textContent = "Served!";
        if ($("stove-hdr-sub")) $("stove-hdr-sub").textContent = `Heat: ${quality.toUpperCase()} (${heatScore}/100) • Wing B Ticket`;

        const shareTarget = state.npcs.arjun.trust <= state.npcs.kabir.trust ? "arjun" : "kabir";
        const shareName = state.npcs[shareTarget].name;

        if ($("stove-ui")) {
          $("stove-ui").innerHTML = `
            <div class="dish-result">
              <div class="dish-top">
                <div>
                  <div class="dish-badge">${dish.badge}</div>
                  <div class="dish-name" style="margin-top:6px;">${dish.dish_name}</div>
                </div>
                <div class="dish-score">${dish.rating}<span style="font-size:12px;opacity:.65">/100</span></div>
              </div>
              <p class="dish-note">"${dish.tasting_note}"</p>
              <div class="delta-row">
                ${chip("FOOD", dish.hunger_gain)}
                ${chip("ENERGY", dish.energy_delta)}
                ${chip("REP", dish.dignity_delta)}
                <span class="delta-chip pos">+${scoreGain} PT</span>
                ${dish.side_effect && dish.side_effect !== "None" ? `<span class="delta-chip">${dish.side_effect}</span>` : ""}
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <button class="ghost-btn" id="btn-share-dish">Share w/ ${shareName} (+22T, +40 PT)</button>
              <button class="primary-btn" id="btn-eat-done">Eat All &amp; Exit</button>
            </div>
          `;
        }

        const eatAll = () => {
          onModalDismiss = null;
          applyStats({
            hunger: dish.hunger_gain,
            energy: dish.energy_delta,
            dignity: dish.dignity_delta,
            score: scoreGain,
          });
        };
        onModalDismiss = eatAll;

        $("btn-share-dish")?.addEventListener("click", () => {
          onModalDismiss = null;
          const targetNpc = state.npcs[shareTarget];
          targetNpc.trust = Math.min(100, targetNpc.trust + 22);
          targetNpc.memory.push(`Shared ${dish.dish_name} (Day ${state.day})`);
          applyStats({
            hunger: Math.round(dish.hunger_gain * 0.55),
            energy: Math.round(dish.energy_delta * 0.6),
            dignity: dish.dignity_delta + 10,
            score: scoreGain + 40,
          });
          toast(`Shared half w/ ${targetNpc.name}! +22 Trust, +10 REP, +40 PT.`, "good");
          closeModal();
        });

        $("btn-eat-done")?.addEventListener("click", () => {
          eatAll();
          closeModal();
        });
      });
    }

    drawPick();
  }

  // ---------------- AI Roommate NPCs (Persistent Memory!) ----------------

  function openNPC(npcId) {
    const npc = state.npcs[npcId];
    let lastReply = npc.trust < 40
      ? `Hmm... what do you want? Still thinking about what happened earlier.`
      : npcId === "arjun"
        ? "Yo bro! Got eggs and oats if you've got something fair to trade."
        : npcId === "kabir"
          ? "Deploying at 1 AM. Make it quick — trade, borrow, or leave."
          : "Yes beta? Be polite and I might share extra dal or rice.";

    // Mount FULL-SCREEN 3D low-poly roommate diorama once!
    openModal(`
      <div class="scene3d-fullscreen" id="npc-3d-stage"></div>
      <div class="fs-header">
        <div class="modal-icon">${npc.emoji}</div>
        <div><h2>${npc.name}</h2><div class="modal-sub">${npc.role} &bull; Remembers your past moves</div></div>
      </div>
      <div class="fs-bottom-dock" id="npc-ui"></div>
    `, { fullscreen: true, safe: npcId === "aunty" });
    const npc3d = window.Scenes3D?.mountNPC($("npc-3d-stage"), npcId, npc.trust);

    function renderNpcModal(busy = false) {
      const ui = $("npc-ui");
      if (!ui) return;
      const memHtml = npc.memory.slice(-3).map((m) => `<span class="memory-tag">${m}</span>`).join("");
      const stockOpts = npc.stock.length
        ? npc.stock.map((id) => `<option value="${id}">${ING[id].emoji} ${ING[id].name}</option>`).join("")
        : `<option value="">(Out of stock)</option>`;
      const invOpts = state.inventory.length
        ? state.inventory.map((it) => `<option value="${it.id}">${ING[it.id].emoji} ${ING[it.id].name}</option>`).join("")
        : `<option value="">(You have no items)</option>`;

      const owedCount = npc.owed || 0;
      const owedBarHtml = owedCount > 0 ? `
        <div class="iou-bar">
          <div class="iou-text">
            <strong>OWES ₹${owedCount * 20}</strong>
            <span>or ${owedCount} item${owedCount > 1 ? "s" : ""} &bull; pay before next night!</span>
          </div>
          <div class="iou-btns">
            <button class="primary-btn iou-btn" id="btn-iou-cash" ${state.budget < 20 || busy ? "disabled" : ""}>Pay ₹20</button>
            <button class="ghost-btn iou-btn" id="btn-iou-item" ${!state.inventory.length || busy ? "disabled" : ""}>Return Item</button>
          </div>
        </div>
      ` : "";

      ui.innerHTML = `
        <div class="npc-trust-row">
          <span>TRUST</span>
          <div class="trust-bar"><div class="trust-fill" style="width:${npc.trust}%"></div></div>
          <strong>${npc.trust}/100</strong>
        </div>
        <div class="memory-tags">${memHtml}</div>
        <div class="npc-bubble">${busy ? `<span class="spinner"></span>${npc.name} is thinking...` : `"${lastReply}"`}</div>
        ${owedBarHtml}
        <div class="npc-controls">
          <div class="npc-select-row">
            <select id="npc-want" title="What you want from them">${stockOpts}</select>
            <select id="npc-offer" title="What you offer to trade or return">${invOpts}</select>
          </div>
          <div class="npc-actions">
            <button class="primary-btn" data-act="trade" ${!npc.stock.length || !state.inventory.length || busy ? "disabled" : ""}>Swap Item</button>
            <button class="ghost-btn" data-act="borrow" ${!npc.stock.length || owedCount > 0 || busy ? "disabled" : ""} title="${owedCount > 0 ? "Pay back your IOU first!" : "Borrow now — pay ₹20 or 1 item before next night"}">${owedCount > 0 ? `Owes ${owedCount}` : "Borrow"}</button>
            <button class="ghost-btn" data-act="bluff" ${!npc.stock.length || busy ? "disabled" : ""}>Bluff</button>
            <button class="ghost-btn" data-act="apologize" ${busy ? "disabled" : ""}>Apologize</button>
            <button class="ghost-btn" id="npc-favor" ${state.favorsDone[npcId] || busy ? "disabled" : ""} title="Rebuild trust + earn cash even when broke">${state.favorsDone[npcId] ? "Favor Done" : "Do Favor (+₹,+Trust)"}</button>
          </div>
          <div class="npc-input-row">
            <input id="npc-custom" type="text" maxlength="140" placeholder="Or say something convincing..." ${busy ? "disabled" : ""} />
            <button class="ghost-btn" id="npc-send" ${busy ? "disabled" : ""}>Send</button>
          </div>
        </div>
      `;

      const sendAction = async (action, msg = "") => {
        const wantItem = $("npc-want")?.value || null;
        const offerItem = $("npc-offer")?.value || null;
        npc3d?.setMood("thinking", npc.trust);
        renderNpcModal(true);
        let data;
        try {
          const res = await fetch("/api/npc", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              npc_id: npcId,
              npc_name: npc.name,
              action,
              message: msg,
              offer_item: offerItem,
              want_item: wantItem,
              trust: npc.trust,
              memory: npc.memory,
              inventory: state.inventory.map((i) => i.id),
              npc_stock: npc.stock,
              budget: Math.round(state.budget),
              day: state.day,
            }),
          });
          if (!res.ok) throw new Error(`npc_${res.status}`);
          const parsed = await res.json();
          if (!parsed || !parsed.reply) throw new Error("bad_npc_payload");
          data = parsed;
        } catch {
          data = { reply: "Too sleepy right now, try again!", trust_delta: 0, give_item: null, take_item: null, cash_delta: 0, dignity_delta: 0, outcome: "chat", memory_note: "", provider: "local-npc" };
        }
        if (!modalOpen) return;
        setAiBadge(data.provider);
        lastReply = data.reply;
        npc.trust = Math.max(0, Math.min(100, npc.trust + (data.trust_delta || 0)));
        if (data.memory_note) npc.memory.push(data.memory_note);
        if (data.take_item) {
          const idx = state.inventory.findIndex((i) => i.id === data.take_item);
          if (idx >= 0) state.inventory.splice(idx, 1);
        }
        if (data.give_item) {
          const sIdx = npc.stock.indexOf(data.give_item);
          if (sIdx >= 0) npc.stock.splice(sIdx, 1);
          state.inventory.push({ id: data.give_item, stolen: false });
          window.SoundFX.pickup();
          const isBorrow = data.outcome === "borrowed" || (action === "borrow" && !data.take_item && (data.cash_delta || 0) === 0);
          if (isBorrow) {
            npc.owed = (npc.owed || 0) + 1;
            npc.owedDay = state.day;
            npc.owedItems = npc.owedItems || [];
            npc.owedItems.push(ING[data.give_item].name);
            if (!/owe|pay|return|tomorrow|next night|repay|₹/i.test(lastReply)) {
              lastReply = `${lastReply} — Pay ₹20 or return 1 item before next night!`;
            }
            toast(`Borrowed ${ING[data.give_item].name} — owe ${npc.name} ₹20 or 1 item by next night!`, "bad");
          } else {
            toast(`Got ${ING[data.give_item].name} from ${npc.name}!`, "good");
          }
        }
        // Trigger live 3D emotional reaction!
        const moodMap = {
          traded: "happy",
          gifted: "happy",
          apology_accepted: "happy",
          bluff_won: "shocked",
          borrowed: "shrug",
          refused: "angry",
          bluff_failed: "angry",
          caught: "angry",
          chat: (data.trust_delta || 0) > 0 ? "happy" : (data.trust_delta || 0) < 0 ? "angry" : "idle",
        };
        npc3d?.setMood(moodMap[data.outcome] || "idle", npc.trust);
        if (data.outcome === "bluff_failed" || data.outcome === "caught") {
          window.SoundFX.caught();
          window.HostelWorld.triggerShake(6, 0.25);
        }
        window.HostelWorld.showBubble(npcId, data.reply, 4.0);
        applyStats({ budget: data.cash_delta || 0, dignity: data.dignity_delta || 0, score: data.give_item ? 25 : 0 });
        renderNpcModal(false);
      };

      ui.querySelectorAll("[data-act]").forEach((b) => {
        b.addEventListener("click", () => sendAction(b.dataset.act));
      });
      $("btn-iou-cash")?.addEventListener("click", () => {
        if ((npc.owed || 0) <= 0 || state.budget < 20) return;
        npc.owed -= 1;
        npc.owedItems?.shift();
        if (npc.owed <= 0) npc.owedDay = null;
        npc.trust = Math.min(100, npc.trust + 12);
        npc.memory.push(`Paid back ₹20 Day ${state.day}`);
        lastReply = `Respect! Glad you actually paid me back. We're square.`;
        npc3d?.setMood("happy", npc.trust);
        window.SoundFX.cash();
        applyStats({ budget: -20, dignity: 5, score: 20 });
        toast(`Paid ${npc.name} ₹20 — debt cleared! (+12 Trust, +5 Rep)`, "good");
        renderNpcModal(false);
      });
      $("btn-iou-item")?.addEventListener("click", () => {
        if ((npc.owed || 0) <= 0 || !state.inventory.length) return;
        const retId = $("npc-offer")?.value || state.inventory[0]?.id;
        const idx = state.inventory.findIndex((i) => i.id === retId);
        if (idx < 0) return;
        const [given] = state.inventory.splice(idx, 1);
        const givenName = ING[given.id]?.name || given.id;
        npc.owed -= 1;
        npc.owedItems?.shift();
        if (npc.owed <= 0) npc.owedDay = null;
        npc.trust = Math.min(100, npc.trust + 14);
        npc.memory.push(`Returned ${givenName} Day ${state.day}`);
        lastReply = `Fair swap for what I lent you. Respect for keeping your word!`;
        npc3d?.setMood("happy", npc.trust);
        window.SoundFX.pickup();
        applyStats({ dignity: 6, score: 25 });
        toast(`Returned ${givenName} to ${npc.name} — debt cleared! (+14 Trust, +6 Rep)`, "good");
        renderNpcModal(false);
      });
      $("npc-favor")?.addEventListener("click", () => {
        if (state.favorsDone[npcId]) return;
        const ui = $("npc-ui");
        const finishFavor = (res) => {
          state.favorsDone[npcId] = true;
          const trustAdd = res.bonus ? 24 : 18;
          const baseCash = npcId === "kabir" ? 25 : 20;
          const cash = baseCash + (res.bonus ? 5 : 0);
          npc.trust = Math.min(100, npc.trust + trustAdd);
          npc.memory.push(`Clutch favor (${res.bonus ? "aced" : "done"}) Day ${state.day}`);
          lastReply = `${res.label} Here's ₹${cash}, appreciate it!`;
          npc3d?.setMood("happy", npc.trust);
          window.SoundFX.cash();
          applyStats({ budget: cash, energy: -10, dignity: 5, score: res.bonus ? 40 : 25 });
          toast(`${npc.name}: ${res.label} (+₹${cash}, +${trustAdd}T)`, "good");
          renderNpcModal(false);
        };
        if (npcId === "arjun") window.MiniGames.playGymSpot(ui, npc.name, finishFavor);
        else if (npcId === "kabir") window.MiniGames.playCssFix(ui, npc.name, finishFavor);
        else window.MiniGames.playTrayScrub(ui, npc.name, finishFavor);
      });
      $("npc-send")?.addEventListener("click", () => {
        const val = $("npc-custom").value.trim();
        if (val) sendAction("custom", val);
      });
      $("npc-custom")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const val = $("npc-custom").value.trim();
          if (val) sendAction("custom", val);
        }
      });
    }

    renderNpcModal(false);
  }

  function openCookbook() {
    const rows = save.recipes.length
      ? save.recipes.map((r) => `
          <div class="recipe-row">
            <div>
              <strong>${r.dish_name} <span class="item-badge" style="margin-left:4px">${r.badge}</span></strong>
              <small>${r.ingredients}</small>
              <small style="font-style:italic">"${r.note}"</small>
            </div>
            <strong style="color:#f59e0b;font-size:20px">${r.rating}</strong>
          </div>`).join("")
      : `<p style="color:#b6aa98;font-size:13.5px;padding:18px 0;text-align:center;">No dishes invented yet. Hit the induction stove and create something legendary (or illegal).</p>`;

    openModal(`
      <div class="modal-header">
        <div class="modal-icon">📖</div>
        <div><h2>Hostel Recipe Book</h2><div class="modal-sub">${save.recipes.length} plate(s) logged in this browser</div></div>
      </div>
      <div class="recipe-list">${rows}</div>
    `);
  }

  function openArjunStash() {
    const a = state.npcs.arjun;
    const inside = window.HostelWorld.isNpcInRoom("arjun");
    openModal(`
      <div class="modal-header">
        <div class="modal-icon">🏋️</div>
        <div><h2>${a.name}'s Gym Rack</h2><div class="modal-sub">${inside ? `Careful — ${a.name} is right inside this room!` : `${a.name} stepped out to the corridor...`}</div></div>
      </div>
      <div class="item-grid">
        <button class="item-btn" id="btn-rack-help" ${state.arjunStashDone ? "disabled" : ""}>
          <div class="item-main"><span class="item-emoji">💪</span><div><div class="item-name">Re-rack Weights</div><div class="item-meta">Legal hustle (-12 ENG)</div></div></div>
          <span class="item-badge free">+₹20 / +12T</span>
        </button>
        <button class="item-btn risky" id="btn-rack-swipe" ${state.arjunStashDone ? "disabled" : ""}>
          <div class="item-main"><span class="item-emoji">🥜</span><div><div class="item-name">Raid Protein Stash</div><div class="item-meta">${inside ? "High catch risk!" : "Grab Oats/Banana"}</div></div></div>
          <span class="item-badge steal">RISK</span>
        </button>
      </div>
    `);
    $("btn-rack-help")?.addEventListener("click", () => {
      const body = $("modal-body");
      window.MiniGames.playGymSpot(body, a.name, (res) => {
        state.arjunStashDone = true;
        const cash = res.bonus ? 25 : 20;
        const trust = res.bonus ? 16 : 12;
        a.trust = Math.min(100, a.trust + trust);
        a.memory.push(`Spotted weights (Day ${state.day})`);
        window.SoundFX.cash();
        applyStats({ budget: cash, energy: -10, dignity: 4, score: res.bonus ? 40 : 25 });
        toast(`${res.label} +₹${cash} & +${trust} ${a.name} trust.`, "good");
        closeModal();
      });
    });
    $("btn-rack-swipe")?.addEventListener("click", () => {
      state.arjunStashDone = true;
      state.thefts += 1;
      if (inside) {
        closeModal();
        recordCaught("arjun", "oats", "BRO! HANDS OFF MY RACK!");
        return;
      } else {
        const loot = Math.random() < 0.5 ? "oats" : "banana";
        state.inventory.push({ id: loot, stolen: true, stolenFrom: "arjun" });
        window.HostelWorld.markItemMissing("arjun");
        a.trust = Math.max(0, a.trust - 6);
        a.memory.push(`Gym stash felt lighter (Day ${state.day})`);
        window.SoundFX.pickup();
        toast(`Snagged ${ING[loot].name} from ${a.name}! Run before he checks!`, "good");
      }
      updateHUD();
      closeModal();
    });
  }

  function openKabirDesk() {
    const k = state.npcs.kabir;
    const inside = window.HostelWorld.isNpcInRoom("kabir");
    openModal(`
      <div class="modal-header">
        <div class="modal-icon">💻</div>
        <div><h2>${k.name}'s Dev Desk</h2><div class="modal-sub">${inside ? `${k.name} is watching his dual monitors.` : `${k.name} left his laptop unlocked...`}</div></div>
      </div>
      <div class="item-grid">
        <button class="item-btn" id="btn-desk-debug" ${state.kabirDeskDone ? "disabled" : ""}>
          <div class="item-main"><span class="item-emoji">🐛</span><div><div class="item-name">Squash 5 Bugs</div><div class="item-meta">Debug mini-game (-8 ENG)</div></div></div>
          <span class="item-badge free">+₹25 / +10T</span>
        </button>
        <button class="item-btn risky" id="btn-desk-raid" ${state.kabirDeskDone ? "disabled" : ""}>
          <div class="item-main"><span class="item-emoji">☕</span><div><div class="item-name">Swipe Drawer Snack</div><div class="item-meta">${inside ? "High catch risk!" : "Coffee or Maggi"}</div></div></div>
          <span class="item-badge steal">RISK</span>
        </button>
      </div>
    `);
    $("btn-desk-debug")?.addEventListener("click", () => {
      const body = $("modal-body");
      window.MiniGames.playCssFix(body, k.name, (res) => {
        state.kabirDeskDone = true;
        const cash = res.bonus ? 30 : 25;
        const trust = res.bonus ? 14 : 10;
        k.trust = Math.min(100, k.trust + trust);
        k.memory.push(`Fixed CSS bug (Day ${state.day})`);
        window.SoundFX.cash();
        applyStats({ budget: cash, energy: -8, dignity: 5, score: res.bonus ? 45 : 30 });
        toast(`${res.label} +₹${cash} & +${trust} ${k.name} trust.`, "good");
        closeModal();
      });
    });
    $("btn-desk-raid")?.addEventListener("click", () => {
      state.kabirDeskDone = true;
      state.thefts += 1;
      if (inside) {
        closeModal();
        recordCaught("kabir", "maggi", "GET OFF MY DESK BRO!");
        return;
      } else {
        const loot = Math.random() < 0.5 ? "coffee" : "maggi";
        state.inventory.push({ id: loot, stolen: true, stolenFrom: "kabir" });
        window.HostelWorld.markItemMissing("kabir");
        k.trust = Math.max(0, k.trust - 6);
        k.memory.push(`Drawer snack vanished (Day ${state.day})`);
        window.SoundFX.pickup();
        toast(`Swiped ${ING[loot].name} from ${k.name}! Stay out of his light!`, "good");
      }
      updateHUD();
      closeModal();
    });
  }

  function handleInteract(zoneId) {
    if (!state || !state.active || modalOpen) return;
    if (zoneId === "fridge") return openFridge();
    if (zoneId === "kirana") return openKirana();
    if (zoneId === "mess") return openMess();
    if (zoneId === "bed") return openBed();
    if (zoneId === "stove") return openStove();
    if (zoneId === "arjun_stash") return openArjunStash();
    if (zoneId === "kabir_desk") return openKabirDesk();
    if (zoneId === "arjun" || zoneId === "kabir") return openNPC(zoneId);
  }

  async function endRun(won, reason, tiedToChair = false) {
    if (!state || !state.active) return;
    state.active = false;
    clearInterval(timerHandle);
    closeModal();
    window.SoundFX.setMusicMood("chill");
    window.HostelWorld.setFrozen(true);

    // Launch live 3D tied-to-a-chair cutscene behind the Game Over card!
    const goOverlay = $("gameover-overlay");
    const tiedStage = $("tied-3d-stage");
    goOverlay.classList.toggle("tied-mode", Boolean(tiedToChair));
    tiedStage.classList.toggle("hidden", !tiedToChair);
    if (tiedToChair) {
      window.Scenes3D?.mountTiedCutscene(tiedStage);
    }

    const finalScore = Math.round(state.score + (won ? state.budget * 2 + state.hunger : 0));
    if (finalScore > (save.best[state.mode] || 0)) save.best[state.mode] = finalScore;
    if (state.mode === "daily" && won) {
      const today = todayIST();
      if (save.lastDaily !== today) {
        save.streak = (save.streak || 0) + 1;
        save.lastDaily = today;
      }
    }
    writeSave(save);
    updateTitleMeta();

    if (won) window.SoundFX.win();
    else window.SoundFX.lose();

    $("go-badge").textContent = tiedToChair ? "TIED UP • CAUGHT 3/3" : (won ? "SURVIVED" : "MESSED UP");
    $("go-title").textContent = tiedToChair ? "Tied to Your Chair!" : (won ? "Wing Legend" : "Cooking privileges revoked");
    $("go-summary").textContent = reason;
    $("go-score").textContent = finalScore;
    $("go-dishes").textContent = state.cookedDishes.length;
    $("go-budget").textContent = `₹${Math.round(state.budget)}`;
    $("go-caught").textContent = state.caught;
    $("go-tip").textContent = "Printing night receipt...";

    const bestDish = state.cookedDishes.length
      ? state.cookedDishes.reduce((a, b) => (b.rating > a.rating ? b : a))
      : null;
    if (bestDish) {
      $("go-best-dish").classList.remove("hidden");
      $("go-best-dish").innerHTML = `🏅 Best dish: <strong>${bestDish.dish_name}</strong> (${bestDish.rating}/100) — ${bestDish.badge}`;
    } else {
      $("go-best-dish").classList.add("hidden");
    }

    $("gameover-overlay").classList.remove("hidden");

    try {
      const res = await fetch("/api/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: state.mode,
          won,
          reason,
          days_survived: state.day,
          score: finalScore,
          dishes: state.cookedDishes,
          budget_left: Math.round(state.budget),
          thefts: state.thefts,
          caught: state.caught,
          arjun_trust: state.npcs.arjun.trust,
          kabir_trust: state.npcs.kabir.trust,
        }),
      });
      if (res.ok) {
        const recap = await res.json();
        if (recap && recap.title && recap.summary) {
          setAiBadge(recap.provider);
          if (!tiedToChair) {
            $("go-title").textContent = recap.title;
            $("go-summary").textContent = recap.summary;
          }
          $("go-tip").textContent = `Tip: ${recap.tip || "Balance cheap kirana staples with smart roommate trades."}`;
        } else {
          $("go-tip").textContent = "Tip: Balance cheap kirana staples with smart roommate trades.";
        }
      } else {
        $("go-tip").textContent = "Tip: Balance cheap kirana staples with smart roommate trades.";
      }
    } catch {
      $("go-tip").textContent = "Tip: Balance cheap kirana staples with smart roommate trades.";
    }
  }

  function backToMenu() {
    clearInterval(timerHandle);
    window.SoundFX.setMusicMood("chill");
    window.Scenes3D?.unmount();
    $("tied-3d-stage").classList.add("hidden");
    $("gameover-overlay").classList.remove("tied-mode");
    state = null;
    closeModal();
    $("gameover-overlay").classList.add("hidden");
    $("hud").classList.add("hidden");
    $("dock").classList.add("hidden");
    $("rail-left").classList.add("hidden");
    $("rail-right").classList.add("hidden");
    $("controls-hint").classList.add("hidden");
    $("interact-btn").classList.add("hidden");
    $("mode-overlay").classList.add("hidden");
    $("title-overlay").classList.remove("hidden");
    window.HostelWorld.setFrozen(true);
    window.TitleArt?.start();
    updateTitleMeta();
  }

  // ---------------- Bootstrap ----------------

  window.addEventListener("DOMContentLoaded", async () => {
    updateTitleMeta();
    const curNames = getCustomNames();
    $("name-arjun").value = curNames.arjun === "Arjun" ? "" : curNames.arjun;
    $("name-kabir").value = curNames.kabir === "Kabir" ? "" : curNames.kabir;
    $("name-aunty").value = curNames.aunty === "Mess Aunty" ? "" : curNames.aunty;
    $("btn-toggle-rename").addEventListener("click", () => {
      $("rename-panel").classList.toggle("hidden");
    });
    ["arjun", "kabir", "aunty"].forEach((id) => {
      $(`name-${id}`).addEventListener("input", () => {
        save.names = save.names || {};
        save.names[id] = $(`name-${id}`).value.trim().slice(0, 14);
        writeSave(save);
      });
    });
    window.TitleArt?.init($("title-art-canvas"));

    $("btn-hero-play").addEventListener("click", () => {
      window.SoundFX.click();
      window.SoundFX.startMusic();
      $("title-overlay").classList.add("hidden");
      $("mode-overlay").classList.remove("hidden");
      window.TitleArt?.stop();
    });
    $("btn-mode-back").addEventListener("click", () => {
      window.SoundFX.click();
      $("mode-overlay").classList.add("hidden");
      $("title-overlay").classList.remove("hidden");
      window.TitleArt?.start();
    });

    window.HostelWorld.init($("game-canvas"), {
      onInteract: handleInteract,
      onNearestChange: syncInteractPrompt,
      onMissingDiscovered: (npcId) => {
        if (!state?.active) return;
        const n = state.npcs[npcId];
        window.SoundFX.caught();
        window.HostelWorld.triggerShake(7, 0.3);
        toast(`${n.name} found stuff missing — searching EVERY room!`, "bad");
      },
      onCaughtSearch: (npcId) => {
        if (!state?.active || modalOpen) return;
        const n = state.npcs[npcId];
        const stolenIdx = state.inventory.findIndex((it) => it.stolen && it.stolenFrom === npcId);
        if (stolenIdx >= 0) {
          const item = state.inventory.splice(stolenIdx, 1)[0];
          recordCaught(npcId, item.id, `GOTCHA! That's my ${ING[item.id].name}!`);
        } else {
          // Clean pockets! Just a funny tense pat-down.
          window.HostelWorld.showBubble(npcId, "Hmm... pockets look clean. Don't try it.");
          toast(`${n.name} checked your pockets — clean this time!`, "");
        }
      },
      onAmokChange: (amokName, safe) => {
        const ab = $("amok-banner");
        const sp = $("safe-pill");
        const chasing = Boolean(amokName && state?.active && !safe && !modalOpen);
        window.SoundFX.setMusicMood(chasing ? "chase" : "chill");
        document.querySelector(".canvas-shell")?.classList.toggle("danger", chasing);
        if (!ab || !sp) return;
        if (amokName && state?.active) {
          ab.textContent = `${amokName.toUpperCase()} IS SEARCHING EVERY ROOM!`;
          ab.classList.remove("hidden");
        } else {
          ab.classList.add("hidden");
        }
        sp.classList.toggle("hidden", !safe || !state?.active);
      },
    });

    $("interact-btn").addEventListener("click", () => {
      if (state?.active && activeZone) handleInteract(activeZone.id);
    });

    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => startGame(btn.dataset.mode));
    });

    $("modal-close").addEventListener("click", closeModal);
    $("modal-overlay").addEventListener("click", (e) => {
      if (e.target === $("modal-overlay")) closeModal();
    });
    $("btn-cookbook").addEventListener("click", () => (state ? openCookbook() : null));
    $("btn-title-cookbook").addEventListener("click", openCookbook);
    $("btn-go-cookbook").addEventListener("click", openCookbook);
    $("btn-mute").addEventListener("click", () => {
      const muted = window.SoundFX.toggleMute();
      const label = muted ? "MUTE" : "SFX";
      $("btn-mute").textContent = label;
      $("rail-btn-mute").textContent = label;
    });
    function isFullscreen() {
      return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }
    function syncFullscreenUI() {
      const active = isFullscreen();
      ["btn-fullscreen", "rail-btn-fs"].forEach((id) => {
        const el = $(id);
        if (!el) return;
        el.classList.toggle("fs-active", active);
        el.title = active ? "Exit Fullscreen (F / Esc)" : "Fullscreen (F)";
        el.setAttribute("aria-pressed", String(active));
      });
    }
    async function toggleFullscreen() {
      try {
        if (isFullscreen()) {
          const exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) await exit.call(document);
        } else {
          const root = document.documentElement;
          const req = root.requestFullscreen || root.webkitRequestFullscreen;
          if (!req) {
            toast("Fullscreen not supported here — use Add to Home Screen", "");
            return;
          }
          await req.call(root);
        }
      } catch {
        toast("Tap once or allow fullscreen in browser", "");
      }
      syncFullscreenUI();
    }
    $("btn-fullscreen")?.addEventListener("click", toggleFullscreen);
    $("rail-btn-fs")?.addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", syncFullscreenUI);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUI);
    $("rail-btn-book").addEventListener("click", () => (state ? openCookbook() : null));
    $("rail-btn-mute").addEventListener("click", () => $("btn-mute").click());
    $("rail-btn-exit").addEventListener("click", backToMenu);
    $("rail-next-day").addEventListener("click", advanceDay);
    $("rail-npc-arjun").addEventListener("click", () => { if (state?.active && !modalOpen) openNPC("arjun"); });
    $("rail-npc-kabir").addEventListener("click", () => { if (state?.active && !modalOpen) openNPC("kabir"); });
    $("btn-restart-mini").addEventListener("click", backToMenu);
    $("btn-go-menu").addEventListener("click", backToMenu);
    $("btn-play-again").addEventListener("click", () => startGame(state?.mode || "broke"));
    $("btn-copy-card").addEventListener("click", async () => {
      const score = $("go-score").textContent;
      const dishes = $("go-dishes").textContent;
      const title = $("go-title").textContent;
      const peak = $("go-best-dish").classList.contains("hidden") ? "" : ` | ${$("go-best-dish").textContent.replace("🏅 ", "")}`;
      const text = `MESSED UP — ${title} | ${score} PT | ${dishes} plate(s)${peak} | play: https://messedup.live`;
      try {
        await navigator.clipboard.writeText(text);
        $("btn-copy-card").textContent = "Copied!";
        setTimeout(() => { $("btn-copy-card").textContent = "Copy Run Card"; }, 1800);
      } catch {
        toast(text, "");
      }
    });
    $("btn-next-day").addEventListener("click", advanceDay);

    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.code === "Escape" && modalOpen) closeModal();
      if (e.code === "KeyR" && !e.ctrlKey && !e.metaKey && !e.altKey && !modalOpen) openCookbook();
      if (e.code === "KeyF" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        toggleFullscreen();
      }
    });

    // Quietly verify API health without cryptic jargon on Title Screen
    try {
      const res = await fetch("/api/health");
      if (res.ok) {
        const h = await res.json();
        const live = h.providers?.groq || h.providers?.gemini;
        $("server-status").textContent = live
          ? "WASD / Click • E to play • AI Live • Audio on"
          : "WASD / Click • E to play • Audio on";
      }
    } catch {
      $("server-status").textContent = "WASD / Click • E to play • Audio on";
    }
  });
})();
