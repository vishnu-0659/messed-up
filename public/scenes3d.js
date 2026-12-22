/* MESSED UP — Real-Time Low-Poly 3D Cooking & Roommate Trade Dioramas (Three.js r147)
 * Flat-shaded faceted aesthetic with dynamic burner light, food tossing, and NPC emotional reactions.
 */
window.Scenes3D = (() => {
  let activeCleanup = null;

  const FOOD_COLORS = {
    maggi: 0xfacc15,
    eggs: 0xfff8e8,
    bread: 0xd9a066,
    cheese: 0xfbbf24,
    curd: 0xf8fafc,
    onion: 0xd8b4fe,
    tomato: 0xef4444,
    butter: 0xfde047,
    pickle: 0x84cc16,
    oats: 0xd6c4a0,
    coffee: 0x4b2e1e,
    chilli: 0x22c55e,
    milk: 0xe2e8f0,
    banana: 0xfde047,
    peanut_butter: 0xb45309,
    leftover_rice: 0xfefce8,
    roti: 0xd4a373,
    potato: 0xc29b61,
    biscuits: 0xc68b59,
    chips: 0xf97316,
  };

  function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: opts.roughness ?? 0.82,
      metalness: opts.metalness ?? 0.05,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
    });
  }

  function box(w, h, d, color, opts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function makeRenderer(container, bg = 0x161c2a) {
    if (!window.THREE || !container) return null;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch {
      return null;
    }
    const w = Math.max(280, container.clientWidth || window.innerWidth);
    const h = Math.max(200, container.clientHeight || window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(bg, 1);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    return { renderer, w, h };
  }

  function makeCheckeredFloor(cols, rows, tile, c1, c2) {
    const g = new THREE.Group();
    const ox = -((cols - 1) * tile) / 2;
    const oz = -((rows - 1) * tile) / 2;
    for (let x = 0; x < cols; x++) {
      for (let z = 0; z < rows; z++) {
        const m = box(tile - 0.015, 0.16, tile - 0.015, (x + z) % 2 === 0 ? c1 : c2);
        m.position.set(ox + x * tile, -0.08, oz + z * tile);
        m.castShadow = false;
        g.add(m);
      }
    }
    return g;
  }

  function makeCharacter(cfg) {
    const root = new THREE.Group();

    // Legs
    const legL = box(0.2, 0.48, 0.2, cfg.pants || 0x262b3d);
    legL.position.set(-0.13, 0.24, 0);
    const legR = box(0.2, 0.48, 0.2, cfg.pants || 0x262b3d);
    legR.position.set(0.13, 0.24, 0);
    root.add(legL, legR);

    // Shoes
    const shoeL = box(0.22, 0.1, 0.3, 0x151822);
    shoeL.position.set(-0.13, 0.05, 0.05);
    const shoeR = box(0.22, 0.1, 0.3, 0x151822);
    shoeR.position.set(0.13, 0.05, 0.05);
    root.add(shoeL, shoeR);

    // Torso
    const body = box(cfg.buff ? 0.7 : 0.56, 0.66, 0.36, cfg.shirt || 0xf59e0b);
    body.position.set(0, 0.8, 0);
    root.add(body);

    // Arms (pivoted at shoulders)
    const armL = new THREE.Group();
    armL.position.set(cfg.buff ? -0.44 : -0.36, 1.05, 0);
    const armLMesh = box(0.18, 0.5, 0.18, cfg.shirt || 0xf59e0b);
    armLMesh.position.y = -0.22;
    const handL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), mat(cfg.skin || 0xe8b58d));
    handL.position.y = -0.48;
    armL.add(armLMesh, handL);
    root.add(armL);

    const armR = new THREE.Group();
    armR.position.set(cfg.buff ? 0.44 : 0.36, 1.05, 0);
    const armRMesh = box(0.18, 0.5, 0.18, cfg.shirt || 0xf59e0b);
    armRMesh.position.y = -0.22;
    const handR = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), mat(cfg.skin || 0xe8b58d));
    handR.position.y = -0.48;
    armR.add(armRMesh, handR);
    root.add(armR);

    // Head group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.38, 0);
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), mat(cfg.skin || 0xe8b58d));
    head.castShadow = true;
    headGroup.add(head);

    // Hair / cap
    const hair = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.345, 0),
      mat(cfg.hair || 0x1e1820)
    );
    hair.position.set(0, 0.165, -0.03);
    hair.scale.set(1.06, 0.78, 1.08);
    headGroup.add(hair);

    // Optional accessories
    if (cfg.headband) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 5, 10), mat(cfg.headband));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.08;
      headGroup.add(band);
    }
    if (cfg.glasses) {
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.04), mat(0x111827));
      frameL.position.set(-0.11, 0.03, 0.29);
      const frameR = frameL.clone();
      frameR.position.x = 0.11;
      const bridge = box(0.08, 0.03, 0.03, 0x111827);
      bridge.position.set(0, 0.04, 0.3);
      headGroup.add(frameL, frameR, bridge);
    }
    if (cfg.headphones) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 4, 12, Math.PI), mat(0x38bdf8));
      band.position.y = 0.06;
      const earL = box(0.08, 0.18, 0.16, 0x38bdf8);
      earL.position.set(-0.34, 0.02, 0);
      const earR = earL.clone();
      earR.position.x = 0.34;
      headGroup.add(band, earL, earR);
    }
    if (cfg.bindi) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.032, 0), mat(0xef4444));
      b.position.set(0, 0.11, 0.30);
      headGroup.add(b);
      const bun = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), mat(0x2a1f1e));
      bun.position.set(0, 0.08, -0.32);
      headGroup.add(bun);
    }
    if (cfg.chefHat) {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 8), mat(0xfbf7ee));
      brim.position.y = 0.27;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.29, 0), mat(0xfbf7ee));
      puff.position.y = 0.45;
      puff.scale.set(1.06, 0.82, 1.06);
      headGroup.add(brim, puff);
    }

    // Eyes & Eyebrows
    const eyeL = box(0.055, 0.065, 0.03, 0x111115);
    eyeL.position.set(-0.1, 0.02, 0.295);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    const browL = box(0.11, 0.03, 0.03, 0x1b1414);
    browL.position.set(-0.1, 0.11, 0.30);
    const browR = browL.clone();
    browR.position.x = 0.1;
    const mouth = box(0.12, 0.035, 0.03, 0x5c2424);
    mouth.position.set(0, -0.1, 0.295);
    headGroup.add(eyeL, eyeR, browL, browR, mouth);

    root.add(headGroup);
    return { root, headGroup, armL, armR, browL, browR, mouth, eyeL, eyeR, body };
  }

  function makeFoodMesh(id) {
    const g = new THREE.Group();
    const c = FOOD_COLORS[id] || 0xf59e0b;
    if (id === "eggs") {
      const white = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.05, 7), mat(0xfff9ec));
      const yolk = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), mat(0xff6b1a, { roughness: 0.4 }));
      yolk.position.set(0.02, 0.06, 0);
      yolk.scale.set(1, 0.55, 1);
      g.add(white, yolk);
    } else if (id === "maggi") {
      for (let i = 0; i < 4; i++) {
        const strand = new THREE.Mesh(new THREE.TorusGeometry(0.15 + i * 0.02, 0.045, 5, 8), mat(0xfacc15));
        strand.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.4;
        strand.position.set((Math.random() - 0.5) * 0.16, 0.04 + i * 0.025, (Math.random() - 0.5) * 0.14);
        g.add(strand);
      }
    } else if (id === "bread" || id === "cheese" || id === "butter" || id === "roti") {
      const slice = box(id === "butter" ? 0.22 : 0.34, id === "butter" ? 0.16 : 0.07, 0.3, c);
      slice.rotation.y = Math.random() * 0.8;
      g.add(slice);
    } else if (id === "tomato" || id === "onion" || id === "potato") {
      const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), mat(c));
      orb.position.y = 0.1;
      g.add(orb);
    } else if (id === "chilli") {
      const pod = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 6), mat(0x22c55e));
      pod.rotation.z = Math.PI / 2.2;
      pod.position.y = 0.06;
      g.add(pod);
    } else if (id === "banana") {
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 5, 7, Math.PI * 0.9), mat(0xfde047));
      b.rotation.x = Math.PI / 2;
      g.add(b);
    } else {
      const chunk = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), mat(c));
      chunk.scale.set(1.2, 0.7, 1.0);
      chunk.position.y = 0.07;
      g.add(chunk);
    }
    return g;
  }

  function unmount() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  }

  // =========================================================================
  // 1. 3D LOW-POLY COOKING KITCHEN DIORAMA
  // =========================================================================
  function mountKitchen(container, initialIngredients = []) {
    unmount();
    const setup = makeRenderer(container, 0x161b29);
    if (!setup) return null;
    const { renderer, w, h } = setup;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 60);
    camera.position.set(0.35, 3.0, 6.9);
    camera.lookAt(0.15, 0.95, -0.35);

    // Ambient + moonlight + dynamic burner light!
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.52));
    const moonDir = new THREE.DirectionalLight(0xcbd5ff, 0.85);
    moonDir.position.set(-4, 6, 4);
    moonDir.castShadow = true;
    moonDir.shadow.mapSize.set(1024, 1024);
    scene.add(moonDir);

    const flameLight = new THREE.PointLight(0xff7a22, 2.2, 7.5);
    flameLight.position.set(0.45, 1.55, 0.3);
    scene.add(flameLight);

    // Extended checkered cream & terracotta floor + wide hostel wall backdrop (fills 1440x810!)
    const floor = makeCheckeredFloor(15, 9, 0.72, 0xf2e4cc, 0xb85c48);
    scene.add(floor);

    // Wide teal back wall
    const backWall = box(11.4, 3.6, 0.2, 0x4b7470);
    backWall.position.set(0, 1.75, -2.0);
    backWall.castShadow = false;
    scene.add(backWall);

    // Brick backsplash row behind stove
    for (let i = 0; i < 12; i++) {
      const b1 = box(0.44, 0.18, 0.06, i % 2 === 0 ? 0xf3d7b3 : 0xe3a884);
      b1.position.set(-2.3 + i * 0.46, 1.05, -1.87);
      const b2 = box(0.44, 0.18, 0.06, i % 2 === 0 ? 0xe5b18c : 0xf4dec1);
      b2.position.set(-2.1 + i * 0.46, 1.26, -1.87);
      scene.add(b1, b2);
    }

    // Night window + glowing moon
    const winFrame = box(1.26, 0.96, 0.08, 0xf1d6b3);
    winFrame.position.set(-1.35, 2.1, -1.88);
    const winSky = box(1.1, 0.8, 0.09, 0x162038, { emissive: 0x0f172a, emissiveIntensity: 0.4 });
    winSky.position.set(-1.35, 2.1, -1.87);
    const winBarV = box(0.06, 0.84, 0.11, 0xf1d6b3);
    winBarV.position.set(-1.35, 2.1, -1.86);
    const winBarH = box(1.14, 0.06, 0.11, 0xf1d6b3);
    winBarH.position.set(-1.35, 2.1, -1.86);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.17, 10), mat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 0.9 }));
    moon.position.set(-1.12, 2.28, -1.81);
    scene.add(winFrame, winSky, winBarV, winBarH, moon);

    // Wall clock + spice shelf
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 10), mat(0xf7dcc3));
    clock.rotation.x = Math.PI / 2;
    clock.position.set(1.15, 2.35, -1.86);
    const hand = box(0.03, 0.17, 0.09, 0x1c1412);
    hand.position.set(1.11, 2.41, -1.82);
    hand.rotation.z = 0.5;
    scene.add(clock, hand);

    const shelf = box(1.3, 0.07, 0.34, 0x9c6644);
    shelf.position.set(2.05, 2.28, -1.72);
    scene.add(shelf);
    [0xd94e3b, 0xf59e0b, 0x4ade80, 0xc084fc].forEach((c, idx) => {
      const jar = box(0.22, 0.34, 0.22, c);
      jar.position.set(1.62 + idx * 0.28, 2.48, -1.72);
      scene.add(jar);
    });

    // Range hood above stove
    const hoodTop = box(0.45, 0.95, 0.45, 0x94a3b8);
    hoodTop.position.set(0.45, 2.8, -1.35);
    const hoodCone = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.68, 0.45, 4), mat(0xb0bccb));
    hoodCone.rotation.y = Math.PI / 4;
    hoodCone.position.set(0.45, 2.22, -1.2);
    scene.add(hoodTop, hoodCone);

    // Mint Common Fridge on right with sticky note & magnets!
    const fridge = box(1.05, 2.2, 0.9, 0xbfd8d5);
    fridge.position.set(2.35, 1.1, -1.35);
    const handle1 = box(0.05, 0.45, 0.08, 0x64748b);
    handle1.position.set(1.94, 1.72, -0.88);
    const handle2 = box(0.05, 0.6, 0.08, 0x64748b);
    handle2.position.set(1.94, 0.85, -0.88);
    const note = box(0.22, 0.26, 0.03, 0xfef3c7);
    note.position.set(2.42, 1.68, -0.89);
    const mag1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), mat(0xef4444));
    mag1.position.set(2.42, 1.82, -0.87);
    scene.add(fridge, handle1, handle2, note, mag1);

    // Left counter cabinet
    const cabinet = box(1.35, 0.92, 0.82, 0x7c4b75);
    cabinet.position.set(-1.55, 0.46, -1.25);
    const cTop = box(1.42, 0.09, 0.88, 0xe8e2d8);
    cTop.position.set(-1.55, 0.96, -1.25);
    scene.add(cabinet, cTop);

    // Stove / Induction unit
    const stove = box(1.18, 0.96, 1.0, 0x94a3b8);
    stove.position.set(0.45, 0.48, -0.15);
    const stoveTop = box(1.22, 0.08, 1.04, 0x1e2432);
    stoveTop.position.set(0.45, 0.98, -0.15);
    const ovenGlass = box(0.76, 0.36, 0.05, 0x6e3a1f, { emissive: 0x3b1a0a, emissiveIntensity: 0.45 });
    ovenGlass.position.set(0.45, 0.42, 0.36);
    scene.add(stove, stoveTop, ovenGlass);
    for (let i = 0; i < 4; i++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 6), mat(0xf97316));
      knob.rotation.x = Math.PI / 2;
      knob.position.set(0.12 + i * 0.22, 0.8, 0.36);
      scene.add(knob);
    }

    // Flames cluster on burner!
    const flameGroup = new THREE.Group();
    flameGroup.position.set(0.45, 1.03, -0.1);
    const flames = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const fl = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.34, 5),
        mat(i % 2 === 0 ? 0xff6b1a : 0xfacc15, { emissive: 0xff5e1a, emissiveIntensity: 1.0 })
      );
      fl.position.set(Math.cos(a) * 0.21, 0.14, Math.sin(a) * 0.21);
      flameGroup.add(fl);
      flames.push(fl);
    }
    scene.add(flameGroup);

    // Frying pan group (animated when tossing!)
    const panPivot = new THREE.Group();
    panPivot.position.set(-0.22, 1.18, -0.05);
    const panBody = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.42, 0.17, 10), mat(0x1f2533, { metalness: 0.35, roughness: 0.5 }));
    panBody.position.set(0.67, 0.02, -0.05);
    panBody.castShadow = true;
    const handle = box(0.65, 0.07, 0.11, 0x3f2a1d);
    handle.position.set(0.0, 0.05, -0.02);
    handle.rotation.z = -0.1;
    panPivot.add(panBody, handle);
    scene.add(panPivot);

    // Food items group (tosses into the air above the pan!)
    const foodMeshes = [];
    const foodLayer = new THREE.Group();
    scene.add(foodLayer);

    function setIngredients(ids) {
      foodMeshes.forEach((f) => foodLayer.remove(f.mesh));
      foodMeshes.length = 0;
      (ids || []).slice(0, 3).forEach((id, idx) => {
        const mesh = makeFoodMesh(id);
        const angle = (idx / Math.max(1, ids.length)) * Math.PI * 2;
        const ox = Math.cos(angle) * 0.16;
        const oz = Math.sin(angle) * 0.14;
        mesh.position.set(0.45 + ox, 1.28, -0.1 + oz);
        foodLayer.add(mesh);
        foodMeshes.push({ mesh, bx: 0.45 + ox, bz: -0.1 + oz, y: 1.28, vy: 0, rotV: 0, phase: idx * 1.4 });
      });
    }
    setIngredients(initialIngredients);

    // Steam & smoke particles
    const puffs = [];
    function spawnPuff(color = 0xfaf3e0, size = 0.13, spread = 0.45) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(size, 0),
        mat(color, { transparent: true, opacity: 0.65 })
      );
      m.position.set(0.45 + (Math.random() - 0.5) * spread, 1.38, -0.1 + (Math.random() - 0.5) * 0.35);
      scene.add(m);
      puffs.push({ mesh: m, vy: 0.85 + Math.random() * 0.55, vx: (Math.random() - 0.5) * 0.28, life: 1.25 });
    }

    // Player Chef character holding the pan!
    const chef = makeCharacter({ shirt: 0xf59e0b, hair: 0x1d161b, chefHat: true, skin: 0xe8b58d });
    chef.root.position.set(-0.68, 0, 0.06);
    chef.root.rotation.y = Math.PI / 2 - 0.2;
    chef.armR.rotation.x = -1.1;
    chef.armL.rotation.x = -0.85;
    scene.add(chef.root);

    let heatLevel = 0.45; // 0..1
    let tossAnim = 0;
    let mode = "pick"; // pick | heat | cooking | done
    let resultQuality = "";
    let t = 0;
    let rafId = null;
    let last = performance.now();
    let puffCd = 0;

    // Sizzling golden sparks burst around the pan!
    const sparks = [];
    function spawnSparks(count = 10, color = 0xfde047) {
      for (let i = 0; i < count; i++) {
        const sp = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.055 + Math.random() * 0.04, 0),
          mat(color, { emissive: color, emissiveIntensity: 1.0 })
        );
        sp.position.set(0.45 + (Math.random() - 0.5) * 0.55, 1.28, -0.1 + (Math.random() - 0.5) * 0.45);
        scene.add(sp);
        sparks.push({
          mesh: sp,
          vx: (Math.random() - 0.5) * 2.8,
          vy: 2.2 + Math.random() * 2.4,
          vz: (Math.random() - 0.5) * 2.2,
          life: 0.55 + Math.random() * 0.35,
        });
      }
    }

    function toss() {
      tossAnim = 0.62;
      foodMeshes.forEach((f, i) => {
        f.vy = 4.5 + Math.random() * 1.1;
        f.rotV = (i % 2 === 0 ? 1 : -1) * (10 + Math.random() * 6);
      });
      spawnSparks(12, 0xffca3a);
      for (let i = 0; i < 6; i++) spawnPuff(0xffedd5, 0.13, 0.6);
    }

    let camKick = 0;

    function animate(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (camKick > 0) camKick = Math.max(0, camKick - dt * 2.4);

      // All-out cinematic camera sway + dynamic zoom during heat/toss!
      const targetZ = mode === "heat" ? 5.65 : mode === "done" ? 6.0 : 6.95;
      const targetY = mode === "heat" ? 2.55 : 2.95;
      camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 4);
      camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 4);
      camera.position.x = 0.32 + Math.sin(t * 0.55) * 0.48 + (Math.random() - 0.5) * camKick * 0.25;
      camera.lookAt(0.15, 0.92 + (tossAnim > 0 ? 0.22 : 0), -0.35);

      // Flame intensity reacts to heat level + toss!
      const flare = tossAnim > 0 ? 1.85 : 0.7 + heatLevel * 1.35;
      flameLight.intensity = flare * (2.0 + Math.sin(t * 20) * 0.55);
      flameLight.color.setHex(mode === "done" && resultQuality === "burnt" ? 0xef4444 : heatLevel > 0.78 ? 0xff4d1a : 0xff9f2e);
      flames.forEach((fl, i) => {
        fl.scale.set(1 + (tossAnim > 0 ? 0.2 : 0), flare * (0.8 + 0.42 * Math.sin(t * 19 + i * 1.3)), 1);
        fl.rotation.z = Math.sin(t * 13 + i) * 0.2;
      });

      // Pan toss motion
      if (tossAnim > 0) {
        tossAnim = Math.max(0, tossAnim - dt);
        const p = Math.sin((tossAnim / 0.62) * Math.PI);
        panPivot.rotation.z = p * 0.42;
        panPivot.position.y = 1.18 + p * 0.32;
        chef.armR.rotation.x = -1.1 - p * 0.6;
        chef.headGroup.rotation.x = -p * 0.22;
      } else {
        panPivot.rotation.z = Math.sin(t * 4.5) * (0.018 + heatLevel * 0.025);
        panPivot.position.y = 1.18;
        chef.armR.rotation.x = -1.1 + Math.sin(t * 2.5) * 0.05;
        chef.headGroup.rotation.x = 0;
      }

      // Food toss physics
      foodMeshes.forEach((f) => {
        if (f.y > 1.28 || f.vy !== 0) {
          f.y += f.vy * dt;
          f.vy -= 11.2 * dt;
          f.mesh.rotation.x += f.rotV * dt;
          f.mesh.rotation.z += f.rotV * 0.6 * dt;
          if (f.y <= 1.28) {
            f.y = 1.28;
            f.vy = 0;
            f.rotV = 0;
            spawnSparks(5, 0xfbbf24);
            f.mesh.rotation.set(0, f.mesh.rotation.y, 0);
          }
        } else if (mode === "heat" || mode === "cooking") {
          f.y = 1.28 + Math.abs(Math.sin(t * 15 + f.phase)) * 0.045;
          if (Math.random() < dt * heatLevel * 6) spawnSparks(1, 0xffa500);
        }
        f.mesh.position.set(f.bx, f.y, f.bz);
      });

      // Sparks physics
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life -= dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.vy -= 8.5 * dt;
        sp.mesh.rotation.x += dt * 7;
        sp.mesh.scale.setScalar(Math.max(0.01, sp.life * 1.4));
        if (sp.life <= 0) {
          scene.remove(sp.mesh);
          sparks.splice(i, 1);
        }
      }

      // Steam / smoke / celebration puffs
      puffCd -= dt;
      if (puffCd <= 0) {
        if (mode === "done" && resultQuality === "burnt") {
          spawnPuff(0x334155, 0.2, 0.55);
          puffCd = 0.13;
        } else if (mode === "done" && resultQuality === "perfect") {
          spawnPuff(0xfde047, 0.1, 0.7);
          puffCd = 0.16;
        } else {
          spawnPuff(0xf8efe0, 0.1 + heatLevel * 0.07, 0.42);
          puffCd = 0.28 - heatLevel * 0.14;
        }
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life -= dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.rotation.y += dt * 1.4;
        p.mesh.material.opacity = Math.max(0, p.life * 0.55);
        p.mesh.scale.setScalar(1 + (1.25 - p.life) * 0.6);
        if (p.life <= 0) {
          scene.remove(p.mesh);
          puffs.splice(i, 1);
        }
      }

      // Chef idle bob
      chef.headGroup.rotation.y = Math.sin(t * 1.6) * 0.12;
      chef.root.position.y = Math.sin(t * 2.5) * 0.025;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    }
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      const nw = Math.max(240, container.clientWidth || w);
      const nh = Math.max(160, container.clientHeight || h);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    activeCleanup = () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };

    return {
      setIngredients,
      toss,
      setHeat(pos01) { heatLevel = Math.max(0, Math.min(1, pos01)); },
      setMode(m, quality = "") {
        mode = m;
        resultQuality = quality;
        if (m === "heat") { toss(); }
        if (m === "done" && quality === "perfect") {
          spawnSparks(22, 0xfacc15);
          spawnSparks(14, 0x4ad6a8);
          for (let i = 0; i < 12; i++) spawnPuff(i % 2 ? 0xfacc15 : 0x4ad6a8, 0.14, 1.1);
          toss();
        }
        if (m === "done" && quality === "burnt") {
          camKick = 0.85;
          for (let i = 0; i < 12; i++) spawnPuff(0x283141, 0.28, 0.85);
        }
      },
    };
  }

  // =========================================================================
  // 2. 3D LOW-POLY ROOMMATE CONVERSATION DIORAMA (Arjun / Kabir / Aunty)
  // =========================================================================
  function mountNPC(container, npcId, initialTrust = 55) {
    unmount();
    const setup = makeRenderer(container, 0x161422);
    if (!setup) return null;
    const { renderer, w, h } = setup;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 50);
    camera.position.set(0, 1.9, 5.4);
    camera.lookAt(0, 0.85, 0);

    const themes = {
      arjun: {
        wall: 0x3b2d47, floor1: 0x3e3244, floor2: 0x2f2536, light: 0xfb7185,
        shirt: 0xfb7185, hair: 0x241918, buff: true, headband: 0xfef08a,
      },
      kabir: {
        wall: 0x1f2840, floor1: 0x26314c, floor2: 0x1d253b, light: 0x56c2ff,
        shirt: 0x818cf8, hair: 0x161622, glasses: true, headphones: true,
      },
      aunty: {
        wall: 0x463226, floor1: 0xf2e4cc, floor2: 0xb85c48, light: 0xf59e0b,
        shirt: 0xf59e0b, hair: 0x2f2422, bindi: true,
      },
    };
    const th = themes[npcId] || themes.arjun;

    scene.add(new THREE.AmbientLight(0xf1f5f9, 0.58));
    const key = new THREE.DirectionalLight(0xfff1d6, 0.9);
    key.position.set(3, 5, 4);
    key.castShadow = true;
    scene.add(key);

    const rim = new THREE.PointLight(th.light, 2.1, 8);
    rim.position.set(0, 2.3, -1.2);
    scene.add(rim);

    // Wide room floor & wall (fills widescreen cleanly!)
    scene.add(makeCheckeredFloor(13, 8, 0.72, th.floor1, th.floor2));
    const wall = box(10.2, 3.4, 0.18, th.wall);
    wall.position.set(0, 1.65, -1.7);
    wall.castShadow = false;
    scene.add(wall);

    // Character-specific background props!
    if (npcId === "arjun") {
      // Gym dumbbell rack
      const rack = box(1.2, 0.16, 0.5, 0x1e2430);
      rack.position.set(1.4, 0.65, -1.2);
      const bar = box(0.9, 0.07, 0.07, 0x94a3b8);
      bar.position.set(1.4, 0.85, -1.2);
      const wL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 6), mat(0x111827));
      wL.rotation.z = Math.PI / 2;
      wL.position.set(1.0, 0.85, -1.2);
      const wR = wL.clone();
      wR.position.x = 1.8;
      scene.add(rack, bar, wL, wR);
    } else if (npcId === "kabir") {
      // Glowing dual dev monitors
      const desk = box(1.7, 0.78, 0.65, 0x2a2433);
      desk.position.set(1.25, 0.39, -1.18);
      const mon1 = box(0.68, 0.44, 0.06, 0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.7 });
      mon1.position.set(0.95, 1.12, -1.25);
      mon1.rotation.y = -0.25;
      const mon2 = box(0.68, 0.44, 0.06, 0x818cf8, { emissive: 0x818cf8, emissiveIntensity: 0.7 });
      mon2.position.set(1.66, 1.12, -1.15);
      mon2.rotation.y = -0.5;
      scene.add(desk, mon1, mon2);
    } else {
      // Steel mess trays
      const counter = box(1.8, 0.88, 0.7, 0x7c5c43);
      counter.position.set(1.2, 0.44, -1.15);
      for (let i = 0; i < 3; i++) {
        const tray = box(0.4, 0.1, 0.38, 0xcbd5e1, { metalness: 0.5, roughness: 0.35 });
        tray.position.set(0.75 + i * 0.46, 0.93, -1.15);
        scene.add(tray);
      }
      scene.add(counter);
    }

    // YOU (foreground left, facing the roommate!)
    const you = makeCharacter({ shirt: 0xf59e0b, hair: 0x1d161b, skin: 0xe8b58d });
    you.root.position.set(-1.12, 0, 0.35);
    you.root.rotation.y = Math.PI / 2 - 0.32;
    scene.add(you.root);

    // NPC (center-right facing YOU + camera!)
    const npc = makeCharacter(th);
    npc.root.position.set(0.42, 0, 0.05);
    npc.root.rotation.y = -0.45;
    scene.add(npc.root);

    // Reaction bursts (floating 3D low-poly icons!)
    const fx = [];
    function burst(color, count = 8, up = 2.6) {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.09 + Math.random() * 0.06, 0),
          mat(color, { emissive: color, emissiveIntensity: 0.45 })
        );
        m.position.set(0.42 + (Math.random() - 0.5) * 0.5, 1.72, 0.15 + (Math.random() - 0.5) * 0.3);
        scene.add(m);
        fx.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 1.8,
          vy: up * (0.65 + Math.random() * 0.5),
          vz: (Math.random() - 0.5) * 1.0,
          life: 1.15,
        });
      }
    }

    let mood = initialTrust < 38 ? "angry" : "idle";
    let moodTimer = 0;
    let trust = initialTrust;
    let t = 0;
    let mx = 0;
    let rafId = null;
    let last = performance.now();

    const onMove = (e) => { mx = (e.clientX / window.innerWidth - 0.5) * 2; };
    window.addEventListener("pointermove", onMove);

    function animate(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (moodTimer > 0) {
        moodTimer -= dt;
        if (moodTimer <= 0 && mood !== "thinking") mood = trust < 38 ? "angry" : "idle";
      }

      // Reset subtle baseline
      you.root.position.y = Math.sin(t * 2.2) * 0.025;
      npc.root.position.y = Math.sin(t * 2.5 + 1) * 0.02;
      npc.headGroup.rotation.set(0, mx * 0.18, 0);
      npc.armL.rotation.set(0, 0, 0.12);
      npc.armR.rotation.set(0, 0, -0.12);
      npc.browL.rotation.z = 0;
      npc.browR.rotation.z = 0;
      npc.mouth.scale.set(1, 1, 1);
      rim.color.setHex(th.light);

      if (mood === "thinking") {
        npc.headGroup.rotation.z = 0.22 + Math.sin(t * 3) * 0.05;
        npc.armR.rotation.x = -0.9;
        npc.mouth.scale.set(0.55, 1.3, 1);
      } else if (mood === "happy") {
        npc.root.position.y = Math.abs(Math.sin(t * 9)) * 0.24;
        npc.armL.rotation.z = 2.4 + Math.sin(t * 10) * 0.25;
        npc.armR.rotation.z = -2.4 - Math.sin(t * 10) * 0.25;
        npc.mouth.scale.set(1.5, 1.7, 1);
        rim.color.setHex(0x4ad6a8);
      } else if (mood === "angry") {
        npc.headGroup.rotation.y = Math.sin(t * 22) * 0.24;
        npc.browL.rotation.z = -0.4;
        npc.browR.rotation.z = 0.4;
        npc.armL.rotation.z = 0.65;
        npc.armR.rotation.z = -0.65;
        npc.mouth.scale.set(1.1, 1.8, 1);
        rim.color.setHex(0xff4d5a);
      } else if (mood === "shocked") {
        npc.root.position.y = Math.abs(Math.sin(t * 6)) * 0.18;
        npc.headGroup.rotation.x = -0.18;
        npc.armL.rotation.z = 1.65;
        npc.armR.rotation.z = -1.65;
        npc.mouth.scale.set(0.75, 2.3, 1);
        rim.color.setHex(0xfacc15);
      } else if (mood === "shrug") {
        npc.headGroup.rotation.z = -0.18;
        npc.armL.rotation.x = -0.6;
        npc.armR.rotation.x = -0.6;
        npc.armL.rotation.z = 0.55;
        npc.armR.rotation.z = -0.55;
      }

      // Reaction particles physics
      for (let i = fx.length - 1; i >= 0; i--) {
        const p = fx[i];
        p.life -= dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= 5.2 * dt;
        p.mesh.rotation.x += dt * 4;
        p.mesh.rotation.y += dt * 3;
        p.mesh.scale.setScalar(Math.max(0.01, p.life));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          fx.splice(i, 1);
        }
      }

      // All-out cinematic reaction camera zoom + blinking!
      const blink = Math.sin(t * 2.1) > 0.97 ? 0.15 : 1;
      npc.eyeL.scale.y = blink;
      npc.eyeR.scale.y = blink;
      const targetZ = mood === "angry" ? 4.35 : mood === "happy" ? 4.75 : mood === "shocked" ? 4.55 : 5.45;
      camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 4.5);
      camera.position.x = Math.sin(t * 0.5) * 0.32 + (mood === "angry" ? (Math.random() - 0.5) * 0.09 : 0);
      camera.lookAt(-0.1, mood === "happy" ? 1.02 : 0.82, 0);
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    }
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      const nw = Math.max(240, container.clientWidth || w);
      const nh = Math.max(160, container.clientHeight || h);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    activeCleanup = () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      renderer.dispose();
    };

    return {
      setMood(m, newTrust = trust) {
        mood = m;
        trust = newTrust;
        moodTimer = m === "thinking" || m === "idle" ? 0 : 2.6;
        if (m === "happy") burst(0x4ad6a8, 10, 2.5);
        else if (m === "angry") burst(0xff4d5a, 9, 2.1);
        else if (m === "shocked") burst(0xfacc15, 9, 2.8);
        else if (m === "shrug") burst(0x93c5fd, 5, 1.8);
      },
    };
  }

  // =========================================================================
  // 3. 3D TIED-TO-A-CHAIR CUTSCENE (Caught 3 Times Combined!)
  // =========================================================================
  function mountTiedCutscene(container) {
    unmount();
    const setup = makeRenderer(container, 0x1a1322);
    if (!setup) return null;
    const { renderer, w, h } = setup;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 50);
    camera.position.set(0, 2.25, 6.25);
    camera.lookAt(0, 0.45, 0);

    scene.add(new THREE.AmbientLight(0xf1e8ff, 0.56));
    const key = new THREE.DirectionalLight(0xffe7c2, 0.9);
    key.position.set(3, 6, 4);
    key.castShadow = true;
    scene.add(key);

    const alarmLight = new THREE.PointLight(0xff4d5a, 2.4, 9);
    alarmLight.position.set(0, 2.8, 1.4);
    scene.add(alarmLight);

    // Your Room floor & walls (extra wide so no dark edge appears at 16:9+ pan)
    scene.add(makeCheckeredFloor(24, 12, 0.72, 0x4f3e32, 0x3b2d24));
    const wall = box(24, 4.8, 0.18, 0x3f2e28);
    wall.position.set(0, 2.2, -1.9);
    wall.castShadow = false;
    scene.add(wall);

    // Wooden desk chair in the center
    const chair = new THREE.Group();
    const seat = box(0.76, 0.1, 0.72, 0x8b5a2b);
    seat.position.set(0, 0.52, 0);
    const back = box(0.76, 0.88, 0.1, 0x6f451f);
    back.position.set(0, 0.98, -0.31);
    chair.add(seat, back);
    [[-0.31, -0.29], [0.31, -0.29], [-0.31, 0.29], [0.31, 0.29]].forEach(([lx, lz]) => {
      const leg = box(0.08, 0.52, 0.08, 0x5c3818);
      leg.position.set(lx, 0.26, lz);
      chair.add(leg);
    });
    scene.add(chair);

    // YOU tied to the chair!
    const you = makeCharacter({ shirt: 0xf59e0b, hair: 0x1d161b, skin: 0xe8b58d });
    you.root.position.set(0, 0.3, 0.08);
    you.armL.rotation.z = 0.28;
    you.armR.rotation.z = -0.28;
    you.browL.rotation.z = 0.35;
    you.browR.rotation.z = -0.35;
    you.mouth.scale.set(0.85, 1.9, 1);
    scene.add(you.root);

    // Thick coiled rope rings wrapping you & the chair!
    const ropeMat = mat(0xd4a359, { roughness: 0.95 });
    [0.72, 0.92, 1.12].forEach((ry, idx) => {
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.46 + (idx === 1 ? 0.02 : 0), 0.055, 6, 12), ropeMat);
      rope.rotation.x = Math.PI / 2;
      rope.rotation.y = (idx - 1) * 0.12;
      rope.position.set(0, ry, -0.02);
      scene.add(rope);
    });
    // Knot right in front!
    const knot = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), ropeMat);
    knot.position.set(0, 0.92, 0.45);
    scene.add(knot);

    // Spinning dizzy stars orbiting your head!
    const stars = [];
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.1, 0),
        mat(i % 2 === 0 ? 0xfacc15 : 0xff595e, { emissive: i % 2 === 0 ? 0xfacc15 : 0xff595e, emissiveIntensity: 0.7 })
      );
      scene.add(st);
      stars.push(st);
    }

    // Arjun (left) & Kabir (right) celebrating/laughing around you!
    const arjun = makeCharacter({ shirt: 0xfb7185, hair: 0x241918, buff: true, headband: 0xfef08a });
    arjun.root.position.set(-1.35, 0, 0.25);
    arjun.root.rotation.y = 0.72;
    scene.add(arjun.root);

    const kabir = makeCharacter({ shirt: 0x818cf8, hair: 0x161622, glasses: true, headphones: true });
    kabir.root.position.set(1.35, 0, 0.25);
    kabir.root.rotation.y = -0.72;
    scene.add(kabir.root);

    let t = 0;
    let rafId = null;
    let last = performance.now();

    function animate(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      // Wiggling helplessly tied to the chair!
      const wiggle = Math.sin(t * 14) * 0.09;
      chair.rotation.z = wiggle * 0.55;
      you.root.rotation.z = wiggle;
      you.headGroup.rotation.y = Math.sin(t * 8) * 0.22;

      // Both roommates bouncing & waving victoriously!
      arjun.root.position.y = Math.abs(Math.sin(t * 6.5)) * 0.16;
      arjun.armL.rotation.z = 2.4 + Math.sin(t * 10) * 0.3;
      arjun.armR.rotation.z = -2.4 - Math.sin(t * 10) * 0.3;
      arjun.mouth.scale.set(1.4, 1.8, 1);

      kabir.root.position.y = Math.abs(Math.sin(t * 6.5 + 1.2)) * 0.16;
      kabir.armL.rotation.z = 0.55;
      kabir.armR.rotation.z = -2.4 + Math.sin(t * 9) * 0.25;
      kabir.mouth.scale.set(1.4, 1.7, 1);

      // Orbiting dizzy stars
      stars.forEach((st, i) => {
        const a = t * 3.8 + (i / stars.length) * Math.PI * 2;
        st.position.set(Math.cos(a) * 0.52, 2.08 + Math.sin(a * 2) * 0.08, Math.sin(a) * 0.42 + 0.08);
        st.rotation.y = a;
        st.rotation.x = a * 0.7;
      });

      // Red/amber bust alarm light pulse
      alarmLight.color.setHex(Math.sin(t * 8) > 0 ? 0xff4d5a : 0xffaa33);
      alarmLight.intensity = 2.2 + Math.sin(t * 10) * 0.7;

      // Dramatic orbiting camera framed so characters sit above the Game Over card
      camera.position.x = Math.sin(t * 0.7) * 0.85;
      camera.position.y = 2.15 + Math.sin(t * 0.5) * 0.16;
      camera.lookAt(0, 0.42, 0);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    }
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      const nw = Math.max(240, container.clientWidth || window.innerWidth);
      const nh = Math.max(160, container.clientHeight || window.innerHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    activeCleanup = () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
    return true;
  }

  return { mountKitchen, mountNPC, mountTiedCutscene, unmount };
})();
