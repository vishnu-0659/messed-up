/* MESSED UP — Tactile 8–12s Micro-Games for Roommate Favors & Mess Chores */
window.MiniGames = (() => {
  // -------------------------------------------------------------------------
  // 1. ARJUN — Bench-Spot Lift Challenge (Lift the DROPPING red side back up!)
  // -------------------------------------------------------------------------
  function playGymSpot(container, name, onDone) {
    let reps = 0;
    const goal = 5;
    let barTilt = 0; // negative = LEFT drops down, positive = RIGHT drops down
    let droppingSide = Math.random() < 0.5 ? -1 : 1;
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
        <div class="mg-hint">One side drops red — tap <strong>LIFT</strong> on that side (<kbd>A</kbd> / <kbd>D</kbd>) to push it level!</div>
        <div class="gym-track">
          <div class="gym-center"></div>
          <div class="gym-bar" id="gym-bar">
            <span class="gym-plate left" id="plate-l"></span>
            <span class="gym-plate right" id="plate-r"></span>
          </div>
        </div>
        <div class="gym-btns">
          <button type="button" class="primary-btn mg-side" id="gym-left">&uarr; LIFT LEFT (A)</button>
          <button type="button" class="primary-btn mg-side" id="gym-right">&uarr; LIFT RIGHT (D)</button>
        </div>
      </div>
    `;

    const leftBtn = container.querySelector("#gym-left");
    const rightBtn = container.querySelector("#gym-right");
    const plateL = container.querySelector("#plate-l");
    const plateR = container.querySelector("#plate-r");
    const barEl = container.querySelector("#gym-bar");
    const repEl = container.querySelector("#mg-rep");

    function updateLights() {
      const leftDrop = droppingSide < 0;
      leftBtn.classList.toggle("mg-hot", leftDrop);
      rightBtn.classList.toggle("mg-hot", !leftDrop);
      plateL.classList.toggle("dropping", leftDrop);
      plateR.classList.toggle("dropping", !leftDrop);
    }
    updateLights();

    function cleanup() {
      active = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    }

    function lift(side) {
      if (!active) return;
      if (side === droppingSide) {
        reps += 1;
        window.SoundFX.pickup();
        barTilt = 0;
        repEl.textContent = `${reps}/${goal} REPS`;
        if (reps >= goal) {
          cleanup();
          const sec = (performance.now() - started) / 1000;
          const bonus = mistakes === 0 && sec < 9;
          window.SoundFX.cookGood();
          onDone({ bonus, mistakes, label: bonus ? "PR Spotted! Perfect Form!" : "Solid spot!" });
          return;
        }
        droppingSide = Math.random() < 0.5 ? -1 : 1;
        updateLights();
      } else {
        mistakes += 1;
        window.SoundFX.cookBad();
        barTilt = droppingSide * 1.0; // tilts even further down!
      }
    }

    const onKey = (e) => {
      if (!active) return;
      if (e.code === "KeyA" || e.code === "ArrowLeft") lift(-1);
      if (e.code === "KeyD" || e.code === "ArrowRight") lift(1);
    };
    window.addEventListener("keydown", onKey);
    leftBtn.addEventListener("click", () => lift(-1));
    rightBtn.addEventListener("click", () => lift(1));

    let prev = performance.now();
    const loop = (now) => {
      if (!active || !container.isConnected) { cleanup(); return; }
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      barTilt = Math.max(-1, Math.min(1, barTilt + droppingSide * dt * 0.9));
      // CSS rotate(+deg) dips RIGHT side DOWN; rotate(-deg) dips LEFT side DOWN!
      barEl.style.transform = `rotate(${barTilt * 14}deg)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  // -------------------------------------------------------------------------
  // 2. KABIR — Squash 5 Bugs in His Terminal Before Deploy!
  // -------------------------------------------------------------------------
  function playCssFix(container, name, onDone) {
    const codeLines = [
      "const chai = boilWater();",
      "await deploy('wing-b-app');",
      "return maggi.masala();",
      "if (deadline) panic();",
    ];
    let squashed = 0;
    const goal = 5;
    let bugLine = Math.floor(Math.random() * codeLines.length);
    let bugX = 52;
    let done = false;
    let timer = null;
    const started = performance.now();

    function render() {
      container.innerHTML = `
        <div class="mg-wrap">
          <div class="mg-head">
            <strong>DEBUG ${name.toUpperCase()}'S CODE!</strong>
            <span class="mg-badge" id="bug-cnt">${squashed}/${goal} FIXED</span>
          </div>
          <div class="mg-hint">Tap the red <strong>BUG</strong> popping up inside his terminal!</div>
          <div class="term-box" id="term-box">
            ${codeLines.map((line, i) => `
              <div class="term-line ${i === bugLine ? "broken" : "ok"}">
                <span class="ln">${i + 1}</span>
                <code>${line}</code>
              </div>
            `).join("")}
            <button type="button" class="bug-btn" id="bug-btn" style="top:${bugLine * 25 + 6}%;left:${bugX}%;">BUG</button>
          </div>
        </div>
      `;

      const bugBtn = container.querySelector("#bug-btn");
      bugBtn?.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (done) return;
        squashed += 1;
        window.SoundFX.pickup();
        if (squashed >= goal) {
          done = true;
          clearInterval(timer);
          const sec = (performance.now() - started) / 1000;
          const bonus = sec < 8;
          window.SoundFX.cookGood();
          container.innerHTML = `
            <div class="mg-wrap" style="text-align:center;padding:16px;">
              <strong style="font-family:'Silkscreen',monospace;color:#4ad6a8;font-size:13px;">ALL TESTS PASSING!</strong>
            </div>
          `;
          setTimeout(() => onDone({ bonus, mistakes: 0, label: bonus ? "Zero bugs — shipped fast!" : "PR merged!" }), 260);
          return;
        }
        bugLine = (bugLine + 1 + Math.floor(Math.random() * 2)) % codeLines.length;
        bugX = 18 + Math.floor(Math.random() * 62);
        render();
      });
    }

    timer = setInterval(() => {
      if (done || !container.isConnected) { clearInterval(timer); return; }
      bugLine = Math.floor(Math.random() * codeLines.length);
      bugX = 18 + Math.floor(Math.random() * 62);
      render();
    }, 1800);

    render();
  }

  // -------------------------------------------------------------------------
  // 3. MESS AUNTY — Scrub 4 Greasy Steel Trays Spotless!
  // -------------------------------------------------------------------------
  function playTrayScrub(container, name, onDone) {
    const clean = [0, 0, 0, 0];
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
