/* MESSED UP — 60fps Cozy Late-Night Hostel Floor Renderer & Movement Engine */
window.HostelWorld = (() => {
  const W = 960;
  const H = 540;

  let canvas, ctx;
  let rafId = null;
  let lastTime = 0;
  let time = 0;
  let onInteract = null;
  let onNearestChange = null;
  let onCaughtSearch = null;
  let onMissingDiscovered = null;
  let onAmokChange = null;
  let playerSafe = false;
  let frozen = true;

  const keys = {};
  let clickTarget = null;
  let shakeTime = 0;
  let shakeMag = 0;
  let stepCooldown = 0;

  const player = {
    x: 225,
    y: 398,
    r: 14,
    speed: 215,
    fx: 0,
    fy: -1,
    moving: false,
    bob: 0,
  };

  // Solid walls (leaving generous doorways!)
  const walls = [
    // Outer frame
    { x: 0, y: 0, w: W, h: 28 },
    { x: 0, y: H - 26, w: W, h: 26 },
    { x: 0, y: 0, w: 28, h: H },
    { x: W - 28, y: 0, w: 28, h: H },
    // Arjun's room walls (door gap x: 132..214)
    { x: 282, y: 28, w: 12, h: 184 },
    { x: 28, y: 200, w: 104, h: 12 },
    { x: 214, y: 200, w: 80, h: 12 },
    // Kabir's room walls (door gap x: 746..828)
    { x: 666, y: 28, w: 12, h: 184 },
    { x: 666, y: 200, w: 80, h: 12 },
    { x: 828, y: 200, w: 104, h: 12 },
    // Your room walls (door gap x: 196..280)
    { x: 332, y: 330, w: 12, h: 184 },
    { x: 28, y: 330, w: 168, h: 12 },
    { x: 280, y: 330, w: 64, h: 12 },
    // Mess Hall walls (door gap x: 684..774)
    { x: 616, y: 330, w: 12, h: 184 },
    { x: 616, y: 330, w: 68, h: 12 },
    { x: 774, y: 330, w: 158, h: 12 },
    // Solid furniture collisions
    { x: 432, y: 36, w: 96, h: 58 }, // Fridge
    { x: 42, y: 366, w: 92, h: 48 }, // Stove counter
    { x: 42, y: 444, w: 112, h: 52 }, // Bed
    { x: 404, y: 448, w: 152, h: 50 }, // Kirana counter
    { x: 734, y: 434, w: 166, h: 48 }, // Mess trays
    { x: 56, y: 54, w: 96, h: 42 }, // Arjun rack
    { x: 786, y: 52, w: 118, h: 42 }, // Kabir desk
  ];

  // Interactive zones
  const zones = [
    { id: "stove", label: "Cook at Stove (3 items)", x: 118, y: 416, r: 58, color: "#f59e0b" },
    { id: "bed", label: "Power Nap (+Energy)", x: 130, y: 468, r: 52, color: "#38bdf8" },
    { id: "fridge", label: "Open Common Fridge", x: 480, y: 122, r: 64, color: "#38bdf8" },
    { id: "kirana", label: "Buy at Corridor Kirana", x: 480, y: 424, r: 66, color: "#34d399" },
    { id: "mess", label: "Mess Leftover Counter", x: 790, y: 414, r: 64, color: "#f59e0b" },
    { id: "arjun_stash", label: "Search Gym Rack", x: 104, y: 102, r: 54, color: "#ffca3a" },
    { id: "kabir_desk", label: "Use Dev Desk", x: 845, y: 100, r: 56, color: "#56c2ff" },
    { id: "arjun", label: "Talk to Arjun", x: 165, y: 138, r: 64, color: "#fb7185", isNpc: true },
    { id: "kabir", label: "Talk to Kabir", x: 785, y: 142, r: 64, color: "#a78bfa", isNpc: true },
  ];

  // Patrolling NPCs (step out into corridor periodically so stealth stealing matters!)
  const npcs = [
    {
      id: "arjun",
      name: "Arjun",
      x: 165,
      y: 128,
      fx: 0,
      fy: 1,
      shirt: "#fb7185",
      hair: "#271c19",
      speed: 74,
      trust: 55,
      route: [
        { x: 165, y: 132, wait: 3.2, room: "arjun" },
        { x: 172, y: 256, wait: 2.0 },
        { x: 372, y: 248, wait: 2.6 },
        { x: 455, y: 162, wait: 2.8, room: "fridge" }, // checks fridge!
        { x: 350, y: 258, wait: 1.5 },
        { x: 172, y: 250, wait: 1.2 },
      ],
      wp: 0,
      wait: 2.6,
      bubble: "",
      bubbleTimer: 0,
      alertTimer: 0,
      alertState: "patrol", // patrol | amok | chase
      amokTimer: 0,
      missingFlag: false,
      searchIdx: 0,
      searchCooldown: 0,
      baseSpeed: 74,
    },
    {
      id: "kabir",
      name: "Kabir",
      x: 785,
      y: 134,
      fx: 0,
      fy: 1,
      shirt: "#818cf8",
      hair: "#161622",
      speed: 68,
      trust: 55,
      route: [
        { x: 785, y: 136, wait: 3.6, room: "kabir" },
        { x: 786, y: 262, wait: 1.6 },
        { x: 560, y: 252, wait: 2.4 },
        { x: 512, y: 164, wait: 2.6, room: "fridge" }, // checks fridge!
        { x: 600, y: 262, wait: 1.4 },
        { x: 786, y: 256, wait: 1.2 },
      ],
      wp: 0,
      wait: 4.5,
      bubble: "",
      bubbleTimer: 0,
      alertTimer: 0,
      alertState: "patrol",
      amokTimer: 0,
      missingFlag: false,
      searchIdx: 0,
      searchCooldown: 0,
      baseSpeed: 68,
    },
    {
      id: "aunty",
      name: "Mess Aunty",
      x: 760,
      y: 392,
      fx: -1,
      fy: 0,
      shirt: "#f59e0b",
      hair: "#3b2f2f",
      speed: 52,
      trust: 60,
      route: [
        { x: 720, y: 392, wait: 3.4 },
        { x: 845, y: 392, wait: 3.0 },
        { x: 730, y: 282, wait: 2.2 },
      ],
      wp: 0,
      wait: 3.0,
      bubble: "",
      bubbleTimer: 0,
      alertTimer: 0,
    },
  ];

  // Particles & floating texts
  const particles = [];
  const floaters = [];
  const ripples = [];

  let nearestZone = null;

  function circleRectHit(cx, cy, r, rect) {
    const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  function resolveMove(entity, dx, dy) {
    let nx = entity.x + dx;
    let ny = entity.y;
    if (!walls.some((w) => circleRectHit(nx, ny, entity.r || 13, w))) {
      entity.x = nx;
    }
    nx = entity.x;
    ny = entity.y + dy;
    if (!walls.some((w) => circleRectHit(nx, ny, entity.r || 13, w))) {
      entity.y = ny;
    }
    entity.x = Math.max(42, Math.min(W - 42, entity.x));
    entity.y = Math.max(42, Math.min(H - 42, entity.y));
  }

  function addFloater(text, x, y, color = "#fde68a") {
    floaters.push({ text, x, y, vy: -34, life: 1.4, max: 1.4, color });
  }

  function addRipple(x, y, color = "#fb7185") {
    ripples.push({ x, y, r: 10, maxR: 155, life: 0.9, color });
  }

  function showBubble(npcId, text, dur = 3.6) {
    const npc = npcs.find((n) => n.id === npcId);
    if (!npc) return;
    npc.bubble = text.length > 42 ? text.slice(0, 41) + "…" : text;
    npc.bubbleTimer = dur;
  }

  function triggerShake(mag = 7, dur = 0.32) {
    shakeMag = mag;
    shakeTime = dur;
  }

  function isNpcWatchingFridge() {
    for (const npc of npcs) {
      if (npc.id === "aunty") continue;
      const dist = Math.hypot(npc.x - 480, npc.y - 122);
      if (dist < 175) return npc;
    }
    return null;
  }

  // Doorway-safe amok loop that visits EVERY room in the hostel!
  const AMOK_LOOP = [
    { x: 172, y: 252 }, // Corridor West
    { x: 172, y: 145 }, // Arjun's Room
    { x: 172, y: 252 }, // Corridor West
    { x: 238, y: 278 }, // Outside Your Room
    { x: 238, y: 405 }, // Inside Your Room!
    { x: 238, y: 278 }, // Back to corridor
    { x: 480, y: 268 }, // Center corridor
    { x: 480, y: 158 }, // Common Fridge
    { x: 480, y: 398 }, // Wing Kirana
    { x: 480, y: 268 }, // Center corridor
    { x: 728, y: 268 }, // Outside Mess
    { x: 785, y: 260 }, // Corridor East
    { x: 785, y: 145 }, // Kabir's Room!
    { x: 785, y: 260 }, // Back to corridor
  ];

  function isPlayerInSafeZone() {
    if (playerSafe) return true;
    // Inside Mess Hall (protected by Mess Aunty!)
    return player.x > 625 && player.y > 338;
  }

  function pointInCone(npc, tx, ty, range = 148, halfAngle = 0.52) {
    const dx = tx - npc.x;
    const dy = ty - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist > range) return false;
    if (dist < 22) return true;
    const angTo = Math.atan2(dy, dx);
    const lookAng = Math.atan2(npc.fy || 1, npc.fx || 0);
    let diff = angTo - lookAng;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > halfAngle) return false;
    // Simple 4-sample wall occlusion so concrete walls hide you!
    const roomWalls = walls.slice(0, 16);
    for (let s = 1; s <= 4; s++) {
      const f = s / 5;
      const sx = npc.x + dx * f;
      const sy = npc.y + dy * f;
      if (roomWalls.some((w) => sx >= w.x && sx <= w.x + w.w && sy >= w.y && sy <= w.y + w.h)) {
        return false;
      }
    }
    return true;
  }

  function update(dt) {
    time += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    // Steam particles above stove
    if (Math.random() < dt * 7) {
      particles.push({
        x: 78 + (Math.random() - 0.5) * 28,
        y: 382,
        vx: (Math.random() - 0.5) * 10,
        vy: -24 - Math.random() * 16,
        r: 4 + Math.random() * 4,
        life: 1.1,
        max: 1.1,
        color: "rgba(255,245,230,0.45)",
      });
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += dt * 4;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.life -= dt;
      r.r += (r.maxR / 0.9) * dt;
      if (r.life <= 0) ripples.splice(i, 1);
    }

    // Update floaters
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }

    // Update NPCs (patrol, discover missing items, run AMOK into every room, and chase!)
    let anyAmokName = "";
    for (const npc of npcs) {
      if (npc.bubbleTimer > 0) npc.bubbleTimer -= dt;
      if (npc.alertTimer > 0) npc.alertTimer -= dt;
      if (npc.searchCooldown > 0) npc.searchCooldown -= dt;

      if (npc.id !== "aunty") {
        // Check vision cone hitting player!
        const seesPlayer = !frozen && !isPlayerInSafeZone() && npc.searchCooldown <= 0 &&
          pointInCone(npc, player.x, player.y, npc.alertState === "amok" || npc.alertState === "chase" ? 175 : 148, 0.54);

        if (seesPlayer && onCaughtSearch) {
          if (npc.alertState === "amok" || npc.alertState === "chase") {
            npc.alertState = "chase";
            npc.alertTimer = 1.6;
          } else {
            // Even on normal patrol, hitting the light triggers a pocket check!
            npc.alertState = "chase";
            npc.alertTimer = 1.4;
            npc.bubble = "Hold on... what's in your pocket?!";
            npc.bubbleTimer = 1.8;
          }
        }

        // Countdown amok duration
        if (npc.alertState === "amok") {
          npc.amokTimer -= dt;
          if (npc.amokTimer <= 0) {
            npc.alertState = "patrol";
            npc.speed = npc.baseSpeed;
          }
        }
      }

      if (npc.id !== "aunty" && npc.alertState === "chase" && !frozen && !isPlayerInSafeZone()) {
        anyAmokName = npc.name;
        const dx = player.x - npc.x;
        const dy = player.y - npc.y;
        const d = Math.hypot(dx, dy);
        npc.fx = dx / (d || 1);
        npc.fy = dy / (d || 1);
        resolveMove(npc, npc.fx * 145 * dt, npc.fy * 145 * dt);
        if (d < 34 && npc.searchCooldown <= 0) {
          npc.searchCooldown = 4.2;
          npc.alertState = npc.amokTimer > 0 ? "amok" : "patrol";
          npc.speed = npc.amokTimer > 0 ? 128 : npc.baseSpeed;
          if (onCaughtSearch) onCaughtSearch(npc.id);
        }
        // Keep NPC interaction zone synced
        const z = zones.find((zz) => zz.id === npc.id);
        if (z) { z.x = npc.x; z.y = npc.y; }
        continue;
      }

      if (npc.id !== "aunty" && npc.alertState === "amok") {
        anyAmokName = npc.name;
        npc.speed = 128;
        const target = AMOK_LOOP[npc.searchIdx % AMOK_LOOP.length];
        const dx = target.x - npc.x;
        const dy = target.y - npc.y;
        const d = Math.hypot(dx, dy);
        if (d < 12) {
          npc.searchIdx = (npc.searchIdx + 1) % AMOK_LOOP.length;
        } else {
          npc.fx = dx / d;
          npc.fy = dy / d;
          resolveMove(npc, npc.fx * npc.speed * dt, npc.fy * npc.speed * dt);
        }
      } else {
        const target = npc.route[npc.wp];
        const dx = target.x - npc.x;
        const dy = target.y - npc.y;
        const d = Math.hypot(dx, dy);
        if (d < 6) {
          if (npc.missingFlag && (target.room === npc.id || target.room === "fridge") && !frozen) {
            npc.missingFlag = false;
            npc.alertState = "amok";
            npc.amokTimer = 18;
            npc.alertTimer = 3.0;
            npc.searchIdx = npc.id === "arjun" ? 0 : 11;
            npc.bubble = "HEY!! MY STUFF IS MISSING!!";
            npc.bubbleTimer = 3.6;
            if (onMissingDiscovered) onMissingDiscovered(npc.id);
          }
          npc.wait -= dt;
          if (npc.wait <= 0) {
            npc.wp = (npc.wp + 1) % npc.route.length;
            npc.wait = npc.route[npc.wp].wait;
          }
        } else if (!frozen || Math.random() < 0.7) {
          const vx = (dx / d) * npc.speed * dt;
          const vy = (dy / d) * npc.speed * dt;
          npc.fx = dx / d;
          npc.fy = dy / d;
          resolveMove(npc, vx, vy);
        }
      }

      // Keep NPC interaction zones synced with live NPC positions!
      const z = zones.find((zz) => zz.id === npc.id);
      if (z) {
        z.x = npc.x;
        z.y = npc.y;
      }
    }

    if (onAmokChange) onAmokChange(anyAmokName, isPlayerInSafeZone());

    if (frozen) return;

    // Player movement
    let ix = 0;
    let iy = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) iy -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) iy += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) ix -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) ix += 1;

    if (ix !== 0 || iy !== 0) {
      clickTarget = null;
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    } else if (clickTarget) {
      const dx = clickTarget.x - player.x;
      const dy = clickTarget.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 10) {
        const autoZone = clickTarget.zoneId;
        clickTarget = null;
        if (autoZone && onInteract) onInteract(autoZone);
      } else {
        ix = dx / d;
        iy = dy / d;
      }
    }

    player.moving = ix !== 0 || iy !== 0;
    if (player.moving) {
      player.fx = ix;
      player.fy = iy;
      player.bob += dt * 13;
      resolveMove(player, ix * player.speed * dt, iy * player.speed * dt);
      stepCooldown -= dt;
      if (stepCooldown <= 0) {
        window.SoundFX.step();
        stepCooldown = 0.24;
      }
    }

    // Nearest interactable zone
    let best = null;
    let bestD = Infinity;
    for (const z of zones) {
      const d = Math.hypot(player.x - z.x, player.y - z.y);
      if (d < z.r && d < bestD) {
        bestD = d;
        best = z;
      }
    }
    if ((best && best.id) !== (nearestZone && nearestZone.id)) {
      nearestZone = best;
      if (onNearestChange) onNearestChange(nearestZone);
    }

    // Notice stale callback call removed (handled directly in NPC loop)
  }

  function drawFloorTile(x, y, w, h, c1, c2, size = 32) {
    ctx.fillStyle = c1;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c2;
    for (let tx = x; tx < x + w; tx += size) {
      for (let ty = y; ty < y + h; ty += size) {
        if (((Math.floor(tx / size) + Math.floor(ty / size)) % 2) === 0) {
          ctx.fillRect(tx, ty, Math.min(size, x + w - tx), Math.min(size, y + h - ty));
        }
      }
    }
  }

  function drawLabel(text, x, y, bg = "rgba(15,20,32,0.78)", fg = "#f6ebd9") {
    ctx.font = "700 10px 'IBM Plex Mono', monospace";
    const tw = ctx.measureText(text).width;
    const px = x - tw / 2 - 7;
    const py = y - 10;
    ctx.fillStyle = bg;
    roundRect(px, py, tw + 14, 18, 6);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y - 1);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawCharacter(ch, isPlayer = false) {
    const bobY = isPlayer && ch.moving ? Math.sin(ch.bob) * 2.5 : Math.sin(time * 2.8 + ch.x) * 0.8;

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    ctx.ellipse(ch.x, ch.y + 11, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle vision cone for patrolling roommates (flashes bright red when AMOK/chasing!)
    if (!isPlayer && ch.id !== "aunty") {
      const hunting = ch.alertState === "amok" || ch.alertState === "chase";
      const range = hunting ? 172 : 148;
      const angle = Math.atan2(ch.fy || 1, ch.fx || 0);
      const grad = ctx.createRadialGradient(ch.x, ch.y, 10, ch.x, ch.y, range);
      if (hunting) {
        const pulse = 0.34 + Math.sin(time * 16) * 0.12;
        grad.addColorStop(0, `rgba(255, 55, 72, ${pulse})`);
        grad.addColorStop(1, "rgba(255, 55, 72, 0)");
      } else {
        grad.addColorStop(0, "rgba(255, 198, 70, 0.25)");
        grad.addColorStop(1, "rgba(255, 113, 133, 0)");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ch.x, ch.y);
      ctx.arc(ch.x, ch.y, range, angle - 0.54, angle + 0.54);
      ctx.closePath();
      ctx.fill();
    }

    // Body
    ctx.fillStyle = isPlayer ? "#f59e0b" : ch.shirt;
    roundRect(ch.x - 11, ch.y - 6 + bobY, 22, 18, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,16,12,0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Head
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath();
    ctx.arc(ch.x, ch.y - 12 + bobY, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair
    ctx.fillStyle = isPlayer ? "#1f191a" : ch.hair;
    ctx.beginPath();
    ctx.arc(ch.x, ch.y - 15 + bobY, 10.2, Math.PI, Math.PI * 2);
    ctx.fill();

    // Eyes
    const ex = (ch.fx || 0) * 2.2;
    const ey = (ch.fy || 0) * 1.6;
    ctx.fillStyle = "#181414";
    ctx.beginPath();
    ctx.arc(ch.x - 3.5 + ex, ch.y - 11 + ey + bobY, 1.5, 0, Math.PI * 2);
    ctx.arc(ch.x + 3.5 + ex, ch.y - 11 + ey + bobY, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Name tag
    if (isPlayer) {
      drawLabel("YOU", ch.x, ch.y - 31 + bobY, "rgba(245,158,11,0.92)", "#1c1208");
    } else {
      const trustCol = ch.trust >= 65 ? "#6ee7b7" : ch.trust < 38 ? "#fda4af" : "#f6ebd9";
      drawLabel(ch.name.toUpperCase(), ch.x, ch.y - 31 + bobY, "rgba(15,20,32,0.82)", trustCol);
    }

    // Exclamation mark when alerted
    if (ch.alertTimer > 0) {
      ctx.font = "800 22px 'Silkscreen', monospace";
      ctx.fillStyle = "#fb7185";
      ctx.textAlign = "center";
      ctx.fillText("!", ch.x, ch.y - 49);
    }

    // Speech bubble
    if (ch.bubbleTimer > 0 && ch.bubble) {
      ctx.font = "700 11px 'Space Grotesk', sans-serif";
      const tw = ctx.measureText(ch.bubble).width;
      const bw = Math.min(230, tw + 18);
      const bx = Math.max(36, Math.min(W - bw - 36, ch.x - bw / 2));
      const by = ch.y - 68;
      ctx.fillStyle = "rgba(252, 246, 234, 0.96)";
      roundRect(bx, by, bw, 24, 10);
      ctx.fill();
      ctx.fillStyle = "#1f1916";
      ctx.textAlign = "center";
      ctx.fillText(ch.bubble, bx + bw / 2, by + 12.5);
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * shakeMag * 2, (Math.random() - 0.5) * shakeMag * 2);
    }

    // Base outer night
    ctx.fillStyle = "#121726";
    ctx.fillRect(0, 0, W, H);

    // Room floors
    drawFloorTile(28, 28, 254, 174, "#2f2a3b", "#373144", 36); // Arjun
    drawFloorTile(294, 28, 372, 180, "#24303e", "#283645", 34); // Fridge alcove
    drawFloorTile(678, 28, 254, 174, "#22293e", "#272f46", 36); // Kabir
    drawFloorTile(28, 206, 904, 126, "#3b3532", "#423b37", 32); // Corridor
    drawFloorTile(28, 342, 304, 172, "#46372c", "#4e3d31", 32); // Your Room
    drawFloorTile(344, 342, 272, 172, "#2c3932", "#324139", 34); // Kirana
    drawFloorTile(628, 342, 304, 172, "#3f322a", "#483930", 34); // Mess

    // Warm corridor carpet runner
    ctx.fillStyle = "rgba(180, 92, 62, 0.25)";
    ctx.fillRect(62, 252, 836, 40);

    // Light pools (cozy atmosphere!)
    const lights = [
      { x: 480, y: 105, r: 165, c: "rgba(56, 189, 248, 0.16)" }, // Fridge cyan glow
      { x: 96, y: 392, r: 155, c: "rgba(245, 158, 11, 0.2)" },   // Stove warm glow
      { x: 845, y: 92, r: 150, c: "rgba(129, 140, 248, 0.2)" },  // Kabir dual monitor
      { x: 480, y: 425, r: 150, c: "rgba(52, 211, 153, 0.14)" }, // Kirana glow
      { x: 790, y: 422, r: 155, c: "rgba(245, 158, 11, 0.15)" }, // Mess heat lamp
      { x: 160, y: 112, r: 145, c: "rgba(251, 113, 133, 0.14)" },// Arjun warm lamp
    ];
    for (const l of lights) {
      const g = ctx.createRadialGradient(l.x, l.y, 12, l.x, l.y, l.r);
      g.addColorStop(0, l.c);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Walls
    for (const w of walls.slice(0, 16)) {
      ctx.fillStyle = "#191f2e";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "rgba(255, 224, 178, 0.15)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    // Furniture Props
    // 1. Common Fridge
    ctx.fillStyle = "#cbe8f6";
    roundRect(432, 36, 96, 58, 10);
    ctx.fill();
    ctx.fillStyle = "#93c5e2";
    roundRect(438, 42, 84, 40, 6);
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(450, 84, 60, 4);
    ctx.font = "22px serif";
    ctx.textAlign = "center";
    ctx.fillText("🧊", 480, 68);
    drawLabel("COMMON FRIDGE", 480, 112);

    // 2. Your Room: Induction Stove + Pan
    ctx.fillStyle = "#6b4f3a";
    roundRect(42, 366, 92, 48, 8);
    ctx.fill();
    ctx.fillStyle = "#1e2433";
    roundRect(56, 374, 44, 32, 6);
    ctx.fill();
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.5 + Math.sin(time * 8) * 0.6;
    ctx.beginPath();
    ctx.arc(78, 390, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(78, 390, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "20px serif";
    ctx.textAlign = "center";
    ctx.fillText("🍳", 114, 396);
    drawLabel("STOVE", 88, 355);

    // 3. Bed
    ctx.fillStyle = "#7c5c43";
    roundRect(42, 444, 112, 52, 8);
    ctx.fill();
    ctx.fillStyle = "#3b82f6";
    roundRect(70, 448, 80, 44, 6);
    ctx.fill();
    ctx.fillStyle = "#f5efe2";
    roundRect(46, 452, 22, 36, 6);
    ctx.fill();
    drawLabel("BED • NAP", 98, 505);

    // 4. Kirana Counter
    ctx.fillStyle = "#1f5f4d";
    roundRect(404, 448, 152, 50, 10);
    ctx.fill();
    ctx.fillStyle = "#a7f3d0";
    ctx.fillRect(412, 454, 136, 8);
    ctx.font = "20px serif";
    ctx.fillText("🛒🍜🥔☕", 480, 482);
    drawLabel("WING KIRANA", 480, 438);

    // 5. Mess Counter
    ctx.fillStyle = "#7a5b3e";
    roundRect(734, 434, 166, 48, 8);
    ctx.fill();
    const messIcons = ["🍛", "🍚", "🫓", "🫙"];
    for (let i = 0; i < 4; i++) {
      const tx = 746 + i * 36;
      ctx.fillStyle = "#cbd5e1";
      roundRect(tx, 444, 28, 28, 5);
      ctx.fill();
      ctx.font = "16px serif";
      ctx.textAlign = "center";
      ctx.fillText(messIcons[i], tx + 14, 464);
    }
    drawLabel("MESS LEFTOVERS", 817, 424);

    // 6. Arjun's gym rack
    ctx.fillStyle = "#3f2e3e";
    roundRect(56, 54, 96, 42, 8);
    ctx.fill();
    ctx.font = "20px serif";
    ctx.fillText("🏋️💪", 104, 82);
    const arjunLabel = (npcs.find((n) => n.id === "arjun")?.name || "Arjun").toUpperCase();
    drawLabel(`${arjunLabel}'S RACK`, 108, 42);

    // 7. Kabir's coder desk
    ctx.fillStyle = "#1f2937";
    roundRect(786, 52, 118, 42, 8);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(796, 58, 38, 14);
    ctx.fillStyle = "#818cf8";
    ctx.fillRect(844, 58, 48, 14);
    ctx.font = "18px serif";
    ctx.fillText("💻", 845, 86);
    const kabirLabel = (npcs.find((n) => n.id === "kabir")?.name || "Kabir").toUpperCase();
    drawLabel(`${kabirLabel}'S DESK`, 845, 42);

    // Room floor watermark & cozy corridor door mats
    drawLabel("YOUR ROOM", 242, 486, "rgba(0,0,0,0.28)", "rgba(255,235,200,0.55)");
    ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
    roundRect(142, 200, 62, 12, 4); ctx.fill();
    roundRect(756, 200, 62, 12, 4); ctx.fill();
    roundRect(206, 330, 64, 12, 4); ctx.fill();
    roundRect(694, 330, 70, 12, 4); ctx.fill();
    // Subtle ceiling sconce lights along corridor
    [220, 480, 740].forEach((lx) => {
      const g = ctx.createRadialGradient(lx, 272, 4, lx, 272, 95);
      g.addColorStop(0, "rgba(255, 224, 160, 0.14)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, 272, 95, 0, Math.PI * 2);
      ctx.fill();
    });

    // Hostel Environmental Storytelling Props (lived-in corridor & rooms!)
    // Corridor water cooler + trash bin + noticeboard
    ctx.fillStyle = "#38bdf8";
    roundRect(306, 214, 18, 22, 4); ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    roundRect(306, 232, 18, 12, 3); ctx.fill();
    ctx.fillStyle = "#92400e";
    roundRect(574, 212, 48, 10, 3); ctx.fill(); // Noticeboard on wall
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(580, 214, 9, 6);
    ctx.fillRect(594, 214, 10, 6);
    ctx.fillRect(608, 214, 8, 6);
    ctx.fillStyle = "#475569";
    roundRect(634, 214, 18, 20, 5); ctx.fill(); // Steel bin
    // Slippers outside Your Room + Mess door
    ctx.fillStyle = "#f59e0b";
    roundRect(216, 314, 9, 13, 3); ctx.fill();
    roundRect(228, 314, 9, 13, 3); ctx.fill();
    // Cozy rug & poster in Your Room
    ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
    roundRect(184, 386, 118, 72, 10); ctx.fill();
    ctx.fillStyle = "#4f46e5";
    roundRect(202, 412, 26, 18, 3); ctx.fill(); // Laptop/notebook on floor
    // Yoga mat & protein tub in Arjun's Room
    ctx.fillStyle = "rgba(251, 113, 133, 0.25)";
    roundRect(198, 72, 62, 30, 6); ctx.fill();
    ctx.fillStyle = "#111827";
    roundRect(236, 52, 22, 16, 4); ctx.fill();
    ctx.fillStyle = "#fb7185";
    ctx.fillRect(236, 56, 22, 5);
    // Beanbag & coffee mugs in Kabir's Room
    ctx.fillStyle = "rgba(129, 140, 248, 0.28)";
    ctx.beginPath(); ctx.arc(718, 86, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f5efe2";
    ctx.beginPath(); ctx.arc(798, 104, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(812, 108, 5, 0, Math.PI * 2); ctx.fill();
    // Small plastic stools near Kirana
    ctx.fillStyle = "#ef4444";
    ctx.beginPath(); ctx.arc(374, 468, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3b82f6";
    ctx.beginPath(); ctx.arc(584, 468, 9, 0, Math.PI * 2); ctx.fill();

    // Ripples
    for (const r of ripples) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.life / 0.9);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Highlight nearest zone ring
    if (nearestZone && !frozen) {
      ctx.strokeStyle = nearestZone.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(nearestZone.x, nearestZone.y, 34 + Math.sin(time * 7) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Click target marker
    if (clickTarget && !frozen) {
      ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(clickTarget.x, clickTarget.y, 8 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw characters depth-sorted
    const actors = [...npcs.map((n) => ({ y: n.y, fn: () => drawCharacter(n, false) }))];
    actors.push({ y: player.y, fn: () => drawCharacter(player, true) });
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) a.fn();

    // Steam particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating popups
    for (const f of floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.font = "700 13.5px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Soft cozy vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 620);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(8,10,18,0.48)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    ctx.restore();
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function init(c, callbacks = {}) {
    canvas = c;
    ctx = c.getContext("2d");
    onInteract = callbacks.onInteract || null;
    onNearestChange = callbacks.onNearestChange || null;
    onCaughtSearch = callbacks.onCaughtSearch || null;
    onMissingDiscovered = callbacks.onMissingDiscovered || null;
    onAmokChange = callbacks.onAmokChange || null;

    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      keys[e.code] = true;
      if ((e.code === "KeyE" || e.code === "Space") && !frozen && nearestZone && onInteract) {
        e.preventDefault();
        onInteract(nearestZone.id);
      }
    });
    window.addEventListener("keyup", (e) => { keys[e.code] = false; });

    let dragging = false;
    const setTargetFromPointer = (e, allowZone) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W;
      const y = ((e.clientY - rect.top) / rect.height) * H;
      let targetZone = null;
      if (allowZone) {
        for (const z of zones) {
          if (Math.hypot(x - z.x, y - z.y) < 46) {
            targetZone = z;
            break;
          }
        }
      }
      if (targetZone) {
        if (Math.hypot(player.x - targetZone.x, player.y - targetZone.y) < targetZone.r && onInteract) {
          onInteract(targetZone.id);
          return;
        }
        clickTarget = { x: targetZone.x, y: targetZone.y, zoneId: targetZone.id };
      } else {
        clickTarget = { x, y, zoneId: null };
      }
    };

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (frozen) return;
      dragging = true;
      setTargetFromPointer(e, true);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging || frozen) return;
      e.preventDefault();
      setTargetFromPointer(e, false);
    });
    window.addEventListener("pointerup", () => { dragging = false; });
    window.addEventListener("pointercancel", () => { dragging = false; });

    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  return {
    init,
    setFrozen(v) {
      frozen = v;
      if (v) {
        clickTarget = null;
        for (const k of Object.keys(keys)) keys[k] = false;
      }
    },
    resetPlayer() {
      player.x = 225;
      player.y = 398;
      player.fx = 0;
      player.fy = -1;
      clickTarget = null;
      nearestZone = null;
      if (onNearestChange) onNearestChange(null);
    },
    setNpcTrust(id, trust) {
      const npc = npcs.find((n) => n.id === id);
      if (npc) npc.trust = trust;
    },
    setNpcNames(map = {}) {
      for (const npc of npcs) {
        if (map[npc.id]) npc.name = map[npc.id];
      }
      const zA = zones.find((z) => z.id === "arjun");
      const zK = zones.find((z) => z.id === "kabir");
      if (zA && map.arjun) zA.label = `Talk to ${map.arjun}`;
      if (zK && map.kabir) zK.label = `Talk to ${map.kabir}`;
    },
    isNpcInRoom(id) {
      const npc = npcs.find((n) => n.id === id);
      if (!npc) return false;
      if (id === "arjun") return npc.x < 285 && npc.y < 205;
      if (id === "kabir") return npc.x > 665 && npc.y < 205;
      return false;
    },
    markItemMissing(id) {
      const npc = npcs.find((n) => n.id === id);
      if (npc) npc.missingFlag = true;
    },
    calmNpcs() {
      for (const npc of npcs) {
        npc.alertState = "patrol";
        npc.amokTimer = 0;
        npc.missingFlag = false;
        npc.searchCooldown = 0;
        npc.speed = npc.baseSpeed || npc.speed;
      }
    },
    setPlayerSafe(v) { playerSafe = v; },
    alertNpc(id, text) {
      const npc = npcs.find((n) => n.id === id);
      if (!npc) return;
      npc.alertTimer = 2.6;
      showBubble(id, text, 4.0);
    },
    getPlayerPos() { return { x: player.x, y: player.y }; },
    addFloater,
    addRipple,
    showBubble,
    triggerShake,
    isNpcWatchingFridge,
  };
})();
