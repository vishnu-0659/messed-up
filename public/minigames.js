/* MESSED UP — Tactile 8–12s Micro-Games for Roommate Favors & Mess Chores */
window.MiniGames = (() => {
  // -------------------------------------------------------------------------
  // 1. ARJUN — Dumbbell Re-Rack / Bench-Spot Tap Challenge (5 quick reps)
  // -------------------------------------------------------------------------
  function playGymSpot(container, name, onDone) {
    let reps = 0;
    const goal = 5;
    let bar = 0; // -1..1 tilt
    let targetSide = Math.random() < 0.5 ? -1 : 1; // which side is slipping!
    let raf = null;
    let active = true;
    let mistakes = 0;
    const started = performance.now();

    container.innerHTML = `
      <div class="mg-wrap">
        <div class="mg-head">
          <strong>SPOT ${name.toUpperCase()}!</strong>
          <span class="mg-badge" id="mg-rep">0/${goal} REPS</span>
        </div>
        <div class="mg-hint">Bar is slipping — tap the glowing side (<kbd>A</kbd> / <kbd>D</kbd> or click) to level it!</div>
        <div class="gym-track">
          <div class="gym-bar" id="gym-bar"></div>
          <div class="gym-center"></div>
        </div>
        <div class="gym-btns">
          <button type="button" class="primary-btn mg-side" id="gym-left">&larr; PUSH LEFT</button>
          <button type="button" class="primary-btn mg-side" id="gym-right">PUSH RIGHT &rarr;</button>
        </div>
      </div>
    `;

    const leftBtn = container.querySelector("#gym-left");
    const rightBtn = container.querySelector("#gym-right");
    const barEl = container.querySelector("#gym-bar");
    const repEl = container.querySelector("#mg-rep");

    function updateLights() {
      leftBtn.classList.toggle("mg-hot", targetSide < 0);
      rightBtn.classList.toggle("mg-hot", targetSide > 0);
    }
    updateLights();

    function cleanup() {
      active = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    }

    function push(side) {
      if (!active) return;
      if (side === targetSide) {
        reps += 1;
        window.SoundFX.pickup();
        bar = 0;
        repEl.textContent = `${reps}/${goal} REPS`;
        if (reps >= goal) {
          cleanup();
          const sec = (performance.now() - started) / 1000;
          const bonus = mistakes === 0 && sec < 9;
          window.SoundFX.cookGood();
          onDone({ bonus, mistakes, label: bonus ? "PR Spotted! Perfect Form!" : "Solid spot!" });
          return;
        }
        targetSide = Math.random() < 0.5 ? -1 : 1;
        updateLights();
      } else {
        mistakes += 1;
        window.SoundFX.cookBad();
        bar = Math.max(-1, Math.min(1, bar + side * 0.45));
      }
    }

    const onKey = (e) => {
      if (!active) return;
      if (e.code === "KeyA" || e.code === "ArrowLeft") push(-1);
      if (e.code === "KeyD" || e.code === "ArrowRight") push(1);
    };
    window.addEventListener("keydown", onKey);
    leftBtn.addEventListener("click", () => push(-1));
    rightBtn.addEventListener("click", () => push(1));

    let prev = performance.now();
    const loop = (now) => {
      if (!active || !container.isConnected) { cleanup(); return; }
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      bar = Math.max(-1, Math.min(1, bar + targetSide * dt * 0.85));
      barEl.style.transform = `translateX(${bar * 42}%) rotate(${bar * 11}deg)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // -------------------------------------------------------------------------
  // 2. KABIR — "Center the Div" 3-Step Live CSS Bug Fix
  // -------------------------------------------------------------------------
  function playCssFix(container, name, onDone) {
    const steps = [
      {
        bug: "display: block;",
        options: ["display: flex;", "display: vanish;", "display: pray;"],
        answer: 0,
        applyClass: "step-1",
      },
      {
        bug: "justify-content: left;",
        options: ["justify-content: vibe;", "justify-content: center;", "justify-content: stretch;"],
        answer: 1,
        applyClass: "step-2",
      },
      {
        bug: "align-items: baseline;",
        options: ["align-items: yolo;", "align-items: floor;", "align-items: center;"],
        answer: 2,
        applyClass: "step-3",
      },
    ];
    let idx = 0;
    let mistakes = 0;

    function render() {
      const s = steps[idx];
      container.innerHTML = `
        <div class="mg-wrap">
          <div class="mg-head">
            <strong>FIX ${name.toUpperCase()}'S CSS</strong>
            <span class="mg-badge">BUG ${idx + 1}/3</span>
          </div>
          <div class="css-preview" id="css-prev">
            <div class="css-target">CENTER</div>
            <div class="css-div ${idx > 0 ? "s1" : ""} ${idx > 1 ? "s2" : ""}">div</div>
          </div>
          <div class="css-bug-line">Broken: <code>${s.bug}</code></div>
          <div class="css-opts">
            ${s.options.map((opt, i) => `<button type="button" class="ghost-btn css-opt" data-i="${i}"><code>${opt}</code></button>`).join("")}
          </div>
        </div>
      `;
      container.querySelectorAll(".css-opt").forEach((b) => {
        b.addEventListener("click", () => {
          const pick = Number(b.dataset.i);
          if (pick === s.answer) {
            window.SoundFX.pickup();
            idx += 1;
            if (idx >= steps.length) {
              const bonus = mistakes === 0;
              window.SoundFX.cookGood();
              onDone({ bonus, mistakes, label: bonus ? "Zero errors — ship it!" : "Bug fixed, PR merged!" });
            } else {
              render();
            }
          } else {
            mistakes += 1;
            window.SoundFX.cookBad();
            b.classList.add("mg-wrong");
          }
        });
      });
    }
    render();
  }

  // -------------------------------------------------------------------------
  // 3. MESS AUNTY — Scrub 4 Greasy Steel Trays Spotless!
  // -------------------------------------------------------------------------
  function playTrayScrub(container, name, onDone) {
    const clean = [0, 0, 0, 0]; // 0..100 each
    let scrubbing = false;
    let done = false;

    container.innerHTML = `
      <div class="mg-wrap">
        <div class="mg-head">
          <strong>SCRUB ${name.toUpperCase()}'S TRAYS!</strong>
          <span class="mg-badge" id="mg-tray-cnt">0/4 CLEAN</span>
        </div>
        <div class="mg-hint">Swipe or tap the dirty steel trays until all 4 shine!</div>
        <div class="tray-grid">
          ${[0, 1, 2, 3].map((i) => `
            <button type="button" class="tray-tile" data-tray="${i}">
              <span class="tray-stain" id="stain-${i}"></span>
              <span class="tray-label" id="tlbl-${i}">DIRTY</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;

    function scrubOne(i, amount = 28) {
      if (done || clean[i] >= 100) return;
      clean[i] = Math.min(100, clean[i] + amount);
      const stain = container.querySelector(`#stain-${i}`);
      const lbl = container.querySelector(`#tlbl-${i}`);
      const tile = container.querySelector(`[data-tray="${i}"]`);
      if (stain) stain.style.opacity = String(Math.max(0, 1 - clean[i] / 100));
      if (clean[i] >= 100) {
        tile?.classList.add("clean");
        if (lbl) lbl.textContent = "SPARKLING";
        window.SoundFX.pickup();
      } else {
        window.SoundFX.sizzle();
      }
      const count = clean.filter((v) => v >= 100).length;
      const cntEl = container.querySelector("#mg-tray-cnt");
      if (cntEl) cntEl.textContent = `${count}/4 CLEAN`;
      if (count === 4) {
        done = true;
        window.SoundFX.cookGood();
        setTimeout(() => onDone({ bonus: true, mistakes: 0, label: "All 4 trays spotless!" }), 220);
      }
    }

    container.querySelectorAll("[data-tray]").forEach((tile) => {
      const i = Number(tile.dataset.tray);
      tile.addEventListener("pointerdown", () => { scrubbing = true; scrubOne(i, 34); });
      tile.addEventListener("pointerenter", () => { if (scrubbing) scrubOne(i, 40); });
    });
    const stop = () => { scrubbing = false; };
    window.addEventListener("pointerup", stop, { once: false });
  }

  return { playGymSpot, playCssFix, playTrayScrub };
})();
