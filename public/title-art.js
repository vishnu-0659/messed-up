/* MESSED UP — Live Low-Poly Ramen Cooking Animation for the Main Title Screen.
 * Zero external deps, HiDPI crisp, interactive cursor lighting, pauses during gameplay.
 */
window.TitleArt = (() => {
  let canvas, ctx;
  let rafId = null;
  let running = false;
  let t = 0;
  let last = 0;
  let mouseX = 0;
  let mouseY = 0;

  const steam = [];
  const embers = [];

  for (let i = 0; i < 14; i++) {
    steam.push({
      x: (Math.random() - 0.5) * 92,
      y: Math.random() * -110,
      vy: 20 + Math.random() * 18,
      size: 10 + Math.random() * 14,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.9,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.18,
    });
  }

  for (let i = 0; i < 18; i++) {
    embers.push({
      x: (Math.random() - 0.5) * 260,
      y: (Math.random() - 0.5) * 160,
      vy: 8 + Math.random() * 16,
      size: 2.5 + Math.random() * 3.5,
      phase: Math.random() * Math.PI * 2,
      color: i % 3 === 0 ? "#ffca3a" : i % 3 === 1 ? "#ff7a3d" : "#fff5dc",
    });
  }

  function tri(a, b, c, fill, stroke = "rgba(13,10,18,0.68)", lw = 1.6) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(c[0], c[1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }

  function poly(pts, fill, stroke = "rgba(13,10,18,0.75)", lw = 2) {
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }

  function drawScene() {
    const W = 420;
    const H = 260;
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2 + mouseX * 6;
    const cy = 152 + mouseY * 4;
    const bob = Math.sin(t * 2.1) * 3.2;

    // Warm midnight halo + subtle rotating low-poly sun/burner burst
    const halo = ctx.createRadialGradient(cx, cy - 10, 12, cx, cy - 10, 155);
    halo.addColorStop(0, "rgba(255, 202, 58, 0.34)");
    halo.addColorStop(0.45, "rgba(255, 110, 60, 0.14)");
    halo.addColorStop(1, "rgba(24, 20, 31, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    // Subtle faceted backdrop diamond behind the bowl
    ctx.save();
    ctx.translate(cx, cy - 22);
    ctx.rotate(Math.sin(t * 0.45) * 0.06);
    poly([[-108, 0], [0, -86], [108, 0], [0, 74]], "rgba(255,202,58,0.06)", "rgba(255,202,58,0.18)", 1.5);
    poly([[-76, 4], [0, -64], [76, 4], [0, 56]], "rgba(255,89,94,0.05)", "rgba(255,140,80,0.15)", 1.2);
    ctx.restore();

    // Floating low-poly spice / stove embers
    for (const e of embers) {
      const ey = ((e.y - t * e.vy + 140) % 210) - 105;
      const ex = e.x + Math.sin(t * 1.4 + e.phase) * 10;
      const s = e.size;
      ctx.save();
      ctx.translate(cx + ex, cy - 26 + ey);
      ctx.rotate(t * 1.2 + e.phase);
      ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 3.2 + e.phase);
      poly([[0, -s], [s * 0.9, 0], [0, s], [-s * 0.9, 0]], e.color, null, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Ground contact shadow + subtle induction burner ring!
    ctx.fillStyle = "rgba(8, 6, 12, 0.52)";
    poly(
      [[cx - 82, cy + 72], [cx - 46, cy + 56], [cx + 46, cy + 56], [cx + 82, cy + 72], [cx + 42, cy + 88], [cx - 42, cy + 88]],
      "rgba(8, 6, 12, 0.55)", null, 0
    );
    ctx.save();
    ctx.strokeStyle = `rgba(255, 110, 48, ${0.45 + 0.25 * Math.sin(t * 5.2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 72, 68 + Math.sin(t * 5.2) * 2, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Low-poly chopsticks drifting subtly behind/above rim
    ctx.save();
    ctx.translate(cx, cy + bob);
    const chopTilt = Math.sin(t * 1.7) * 0.035;
    ctx.rotate(chopTilt);
    poly([[8, -28], [108, -98], [114, -91], [15, -21]], "#fde68a", "#0d0a12", 1.8);
    poly([[18, -18], [122, -74], [127, -66], [24, -10]], "#f59e0b", "#0d0a12", 1.8);
    // Highlight facets on chopsticks
    tri([8, -28], [108, -98], [62, -62], "#fff7d6", null, 0);
    ctx.restore();

    // Low-poly rising steam triangles/hexes (behind rim peak, drifting up)
    for (const s of steam) {
      const sy = -34 - ((t * s.vy - s.y) % 108);
      const lifeRatio = 1 - Math.abs(sy + 34) / 108;
      const sx = s.x * (0.72 + (1 - lifeRatio) * 0.45) + Math.sin(t * 1.8 + s.phase) * 9;
      const r = s.size * (0.7 + (1 - lifeRatio) * 0.55);
      ctx.save();
      ctx.translate(cx + sx, cy + sy + bob * 0.5);
      ctx.rotate(s.rot + t * s.vrot);
      ctx.globalAlpha = Math.max(0, lifeRatio * s.alpha * 1.45);
      poly([[0, -r], [r * 0.86, -r * 0.3], [r * 0.6, r * 0.85], [-r * 0.72, r * 0.7], [-r * 0.9, -r * 0.25]], "#fff7e2", null, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Bowl back dark interior ellipse (faceted polygon)
    const rimY = cy - 16 + bob;
    poly(
      [[cx - 94, rimY], [cx - 56, rimY - 20], [cx, rimY - 25], [cx + 56, rimY - 20], [cx + 94, rimY], [cx, rimY + 12]],
      "#2b1a14", "#0d0a12", 2.2
    );

    // Rich amber broth facets
    poly(
      [[cx - 84, rimY - 1], [cx - 48, rimY - 14], [cx, rimY - 17], [cx + 48, rimY - 14], [cx + 84, rimY - 1], [cx, rimY + 10]],
      "#d97706", null, 0
    );

    // Animated low-poly Maggi noodles peeking & gently simmering!
    const noodleLift = Math.sin(t * 3.4) * 2.5;
    const nw = [
      [cx - 68, rimY - 4],
      [cx - 48, rimY - 22 + noodleLift],
      [cx - 26, rimY - 10 - noodleLift * 0.5],
      [cx - 2, rimY - 26 + noodleLift],
      [cx + 22, rimY - 9 - noodleLift * 0.4],
      [cx + 46, rimY - 23 + noodleLift * 0.9],
      [cx + 68, rimY - 4],
    ];
    for (let i = 0; i < nw.length - 1; i++) {
      const a = nw[i];
      const b = nw[i + 1];
      const shade = i % 2 === 0 ? "#fde047" : "#facc15";
      tri(a, b, [b[0] - 8, rimY + 6], shade, "#0d0a12", 1.5);
      tri(a, [b[0] - 8, rimY + 6], [a[0] + 6, rimY + 8], "#fbbf24", "#0d0a12", 1.3);
    }

    // Low-poly sunny-side-up egg right on top (matches our logo!)
    const ex = cx - 24;
    const ey = rimY - 16 + Math.sin(t * 2.8) * 1.6;
    poly(
      [[ex - 26, ey + 4], [ex - 16, ey - 10], [ex + 4, ey - 14], [ex + 22, ey - 7], [ex + 26, ey + 6], [ex + 8, ey + 14], [ex - 14, ey + 12]],
      "#fff8e8", "#0d0a12", 1.8
    );
    tri([ex - 16, ey - 10], [ex + 4, ey - 14], [ex + 2, ey + 2], "#fffdf7", null, 0);
    // Faceted egg yolk
    poly(
      [[ex - 9, ey - 1], [ex - 4, ey - 8], [ex + 5, ey - 8], [ex + 10, ey - 1], [ex + 5, ey + 6], [ex - 4, ey + 6]],
      "#ff6b2b", "#0d0a12", 1.6
    );
    tri([ex - 4, ey - 8], [ex + 5, ey - 8], [ex, ey - 2], "#fbbf24", null, 0);

    // Scallion / green chilli low-poly flecks
    poly([[cx + 26, rimY - 13], [cx + 34, rimY - 18], [cx + 39, rimY - 10]], "#4ad6a8", "#0d0a12", 1.2);
    poly([[cx + 12, rimY - 9], [cx + 19, rimY - 14], [cx + 22, rimY - 6]], "#34d399", "#0d0a12", 1.2);
    poly([[cx + 42, rimY - 8], [cx + 50, rimY - 12], [cx + 52, rimY - 4]], "#ff595e", "#0d0a12", 1.2);

    // Faceted Low-Poly Bowl Body (warm Maggi amber -> burnt chili terracotta)
    const lx = mouseX * 1;
    const shadeShift = (hex, alt) => (lx > 0.25 ? alt : hex);

    // Top ring vertices
    const r0 = [cx - 96, rimY];
    const r1 = [cx - 50, rimY + 12];
    const r2 = [cx, rimY + 16];
    const r3 = [cx + 50, rimY + 12];
    const r4 = [cx + 96, rimY];

    // Mid ring vertices
    const mY = rimY + 38;
    const m0 = [cx - 80, mY];
    const m1 = [cx - 38, mY + 10];
    const m2 = [cx, mY + 14];
    const m3 = [cx + 38, mY + 10];
    const m4 = [cx + 80, mY];

    // Foot base vertices
    const bY = rimY + 66;
    const b0 = [cx - 42, bY];
    const b1 = [cx - 16, bY + 6];
    const b2 = [cx + 16, bY + 6];
    const b3 = [cx + 42, bY];

    // Upper triangles
    tri(r0, r1, m0, shadeShift("#fbbf24", "#f59e0b"));
    tri(r1, m1, m0, "#f59e0b");
    tri(r1, r2, m1, "#fbbf24");
    tri(r2, m2, m1, shadeShift("#f59e0b", "#ea580c"));
    tri(r2, r3, m2, "#ea580c");
    tri(r3, m3, m2, "#d95f18");
    tri(r3, r4, m3, "#d94e1f");
    tri(r4, m4, m3, "#b83b1a");

    // Lower triangles
    tri(m0, m1, b0, "#d97706");
    tri(m1, b1, b0, "#c2410c");
    tri(m1, m2, b1, "#ea580c");
    tri(m2, b2, b1, "#b83b1a");
    tri(m2, m3, b2, "#9a3412");
    tri(m3, b3, b2, "#7c2d12");
    tri(m3, m4, b3, "#8b2f12");

    // Bowl foot pedestal
    tri(b0, b1, [cx - 32, bY + 16], "#7c2d12");
    tri(b1, [cx - 32, bY + 16], [cx, bY + 18], "#6b250f");
    tri(b1, b2, [cx, bY + 18], "#9a3412");
    tri(b2, b3, [cx, bY + 18], "#5c200d");
    tri(b3, [cx + 32, bY + 16], [cx, bY + 18], "#4a190a");

    // Crisp specular edge strip on upper rim left
    tri(r0, [cx - 72, rimY + 2], [cx - 50, rimY + 12], "#fef08a", "#0d0a12", 1.5);
    poly([r0, r1, r2, r3, r4, [cx + 98, rimY - 5], [cx + 50, rimY + 6], [cx, rimY + 9], [cx - 50, rimY + 6], [cx - 98, rimY - 5]], "#fde68a", "#0d0a12", 2);
  }

  function loop(ts) {
    if (!running) return;
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    t += dt;
    drawScene();
    rafId = requestAnimationFrame(loop);
  }

  function init(c) {
    canvas = c;
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 420 * dpr;
    canvas.height = 260 * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    window.addEventListener("pointermove", (e) => {
      if (!running) return;
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    });

    start();
  }

  function start() {
    if (!canvas || running) return;
    running = true;
    last = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return { init, start, stop };
})();
