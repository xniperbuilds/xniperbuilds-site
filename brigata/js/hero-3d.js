/**
 * Brigata Real WebGL2 3D Hero — Sculpted Chorus B Mark + Orbiting Agent Formation
 * Uses locally vendored Three.js r187, lazy-loaded after first paint so LCP stays fast.
 * Falls back cleanly to static mark-3d-512.webp when WebGL2 is unavailable or
 * prefers-reduced-motion: reduce is active.
 */

const FRAME = document.getElementById("hero-canvas-frame");
const CANVAS = document.getElementById("hero-webgl");
const INSPECT_LABEL = document.getElementById("hero-inspect-label");
const FORMATION_BTNS = Array.from(document.querySelectorAll("[data-formation]"));

const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function hasWebGL2() {
  try {
    const test = document.createElement("canvas");
    return Boolean(test.getContext("webgl2"));
  } catch {
    return false;
  }
}

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

let activeFormation = "orbit";
let manualFormationOverride = false;

function syncFormationButtons(mode) {
  FORMATION_BTNS.forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.formation === mode ? "true" : "false");
  });
}

FORMATION_BTNS.forEach((btn) => {
  btn.addEventListener("click", () => {
    activeFormation = btn.dataset.formation || "orbit";
    manualFormationOverride = true;
    syncFormationButtons(activeFormation);
    if (INSPECT_LABEL) {
      const names = {
        orbit: "Orbit mode — 5 agents sweeping tilted planes around the Chorus B core",
        formation: "Formation mode — agents aligned on the command deck chevron",
        isolated: "Isolated copies — Chorus B layers separated along worktree depth",
        calm: "Calm mode — low-velocity drift for quiet focus",
      };
      INSPECT_LABEL.textContent = names[activeFormation] || names.orbit;
    }
  });
});

async function bootBrigata3D() {
  if (!FRAME || !CANVAS) return;
  if (REDUCED_MOTION || !hasWebGL2()) {
    if (INSPECT_LABEL) {
      INSPECT_LABEL.textContent = REDUCED_MOTION
        ? "Static Chorus B mark active — reduced motion respected"
        : "Static Chorus B mark active";
    }
    return;
  }

  const THREE = await import("../vendor/three/three.module.js");
  const { RoomEnvironment } = await import("../vendor/three/RoomEnvironment.js");
  const { OrbitControls } = await import("../vendor/three/OrbitControls.js");

  const renderer = new THREE.WebGLRenderer({
    canvas: CANVAS,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  // Calibrated Studio Softbox Light-Tent via RoomEnvironment + PMREMGenerator
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();

  const addSoftbox = (w, h, hex, intensity, pos, rot) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  addSoftbox(10, 3.2, 0xfffaf4, 1.42, [0, 8.8, 4.5], [Math.PI / 2.2, 0, 0]);
  addSoftbox(3.4, 11, 0xdbeafe, 1.35, [-9.5, 2.0, 3.5], [0, Math.PI / 2.3, 0]);
  addSoftbox(3.6, 10, 0xe8ecf8, 1.30, [9.5, 1.6, -1.8], [0, -Math.PI / 2.2, 0]);

  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.82;
  pmrem.dispose();
  envScene.dispose();

  // Key, Rim & Beacon Lights
  const keyLight = new THREE.DirectionalLight(0xf6f5ff, 1.65);
  keyLight.position.set(4.2, 5.8, 7.2);
  scene.add(keyLight);

  const cyanRim = new THREE.PointLight(0x38bdf8, 9.5, 18, 1.6);
  cyanRim.position.set(-4.6, 1.4, 3.6);
  scene.add(cyanRim);

  const violetFill = new THREE.PointLight(0x5b4be0, 8.0, 18, 1.6);
  violetFill.position.set(5.0, -1.6, 3.6);
  scene.add(violetFill);

  // Camera + Responsive Portrait FOV
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  camera.position.set(0, 0.18, 7.8);

  const controls = new OrbitControls(camera, CANVAS);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.minPolarAngle = Math.PI * 0.32;
  controls.maxPolarAngle = Math.PI * 0.68;
  controls.minAzimuthAngle = -Math.PI * 0.36;
  controls.maxAzimuthAngle = Math.PI * 0.36;

  // Root Assembly
  const rig = new THREE.Group();
  scene.add(rig);

  // Helper: Rounded Speech-Bubble Shape in 2D -> Sculpted Beveled 3D ExtrudeGeometry
  function makeRoundedBubbleShape(w, h, r, tailSide) {
    const s = new THREE.Shape();
    const x0 = -w / 2;
    const y0 = -h / 2;
    const x1 = w / 2;
    const y1 = h / 2;
    s.moveTo(x0 + r, y0);
    if (tailSide === "right") {
      s.lineTo(x1 - r * 0.95, y0);
      s.quadraticCurveTo(x1 + 0.12, y0 - 0.18, x1 + 0.22, y0 - 0.14);
      s.quadraticCurveTo(x1 + 0.02, y0 + 0.18, x1, y0 + r * 0.85);
    } else {
      s.lineTo(x1 - r, y0);
      s.quadraticCurveTo(x1, y0, x1, y0 + r);
    }
    s.lineTo(x1, y1 - r);
    s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1);
    s.quadraticCurveTo(x0, y1, x0, y1 - r);
    if (tailSide === "left") {
      s.lineTo(x0, y0 + r * 0.85);
      s.quadraticCurveTo(x0 - 0.04, y0 + 0.06, x0 - 0.16, y0 - 0.12);
      s.quadraticCurveTo(x0 + 0.14, y0 - 0.06, x0 + r * 0.85, y0);
    } else {
      s.lineTo(x0, y0 + r);
      s.quadraticCurveTo(x0, y0, x0 + r, y0);
    }
    return s;
  }

  // Materials (Real PBR MeshPhysicalMaterial — no anisotropy without tangents, no thick fisheye glass)
  const spineMat = new THREE.MeshPhysicalMaterial({
    color: 0x221b6a,
    metalness: 0.45,
    roughness: 0.22,
    clearcoat: 0.98,
    clearcoatRoughness: 0.10,
    envMapIntensity: 1.25,
  });

  const upperMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b3bd4,
    metalness: 0.26,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    sheen: 0.22,
    sheenColor: new THREE.Color(0x8b7bf7),
    envMapIntensity: 1.22,
  });

  const lowerMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f2fc,
    metalness: 0.04,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.15,
  });

  const pillPaperMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f5fa,
    metalness: 0.05,
    roughness: 0.18,
    clearcoat: 0.9,
  });

  const pillCyanMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    metalness: 0.12,
    roughness: 0.16,
    clearcoat: 1.0,
  });

  const markGroup = new THREE.Group();
  rig.add(markGroup);

  const inspectables = [];

  // Part 1: Thread Spine (left vertical stem of Chorus B)
  const spineGroup = new THREE.Group();
  const spineGeo = new THREE.ExtrudeGeometry(makeRoundedBubbleShape(0.84, 2.74, 0.39, "left"), {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.15,
    bevelSize: 0.12,
    bevelSegments: 10,
    curveSegments: 24,
  });
  spineGeo.center();
  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  spineMesh.userData = {
    label: "Thread Spine — One local SQLite deck holding every run & private wall",
    baseEmissive: 0x000000,
    hoverEmissive: 0x2a2078,
  };
  spineGroup.add(spineMesh);
  spineGroup.position.set(-0.92, -0.02, -0.18);
  markGroup.add(spineGroup);
  inspectables.push(spineMesh);

  // Part 2: Upper Note Bubble (top bowl of Chorus B + 2 message bars)
  const upperGroup = new THREE.Group();
  const upperGeo = new THREE.ExtrudeGeometry(makeRoundedBubbleShape(1.86, 1.24, 0.56, "right"), {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.12,
    bevelSegments: 10,
    curveSegments: 28,
  });
  upperGeo.center();
  const upperMesh = new THREE.Mesh(upperGeo, upperMat);
  upperMesh.userData = {
    label: "Upper Note Bubble — Plan-First gate & task commands",
    baseEmissive: 0x000000,
    hoverEmissive: 0x3428a6,
  };
  upperGroup.add(upperMesh);

  const bar1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.72, 10, 18), pillPaperMat);
  bar1.rotation.z = Math.PI / 2;
  bar1.position.set(-0.08, 0.18, 0.35);
  upperGroup.add(bar1);

  const bar2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.44, 10, 18), pillCyanMat);
  bar2.rotation.z = Math.PI / 2;
  bar2.position.set(-0.22, -0.14, 0.35);
  upperGroup.add(bar2);

  upperGroup.position.set(0.24, 0.72, 0.08);
  markGroup.add(upperGroup);
  inspectables.push(upperMesh);

  // Part 3: Lower Crew Bubble (front lower bowl + 3 sculpted crew beads)
  const lowerGroup = new THREE.Group();
  const lowerGeo = new THREE.ExtrudeGeometry(makeRoundedBubbleShape(2.08, 1.38, 0.62, "right"), {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.17,
    bevelSize: 0.13,
    bevelSegments: 10,
    curveSegments: 28,
  });
  lowerGeo.center();
  const lowerMesh = new THREE.Mesh(lowerGeo, lowerMat);
  lowerMesh.userData = {
    label: "Lower Crew Bubble — Read-only Group Chat & isolated worktrees",
    baseEmissive: 0x000000,
    hoverEmissive: 0x26224a,
  };
  lowerGroup.add(lowerMesh);

  const beadSpecs = [
    { x: -0.46, color: 0x38bdf8, emissive: 0x0d5c8f, ei: 0.42 },
    { x: 0.0, color: 0x8b7bf7, emissive: 0x4534c4, ei: 0.3 },
    { x: 0.46, color: 0x241d66, emissive: 0x161142, ei: 0.25 },
  ];
  const beadMats = beadSpecs.map((b) => {
    const bMat = new THREE.MeshPhysicalMaterial({
      color: b.color,
      emissive: b.emissive,
      emissiveIntensity: b.ei,
      metalness: 0.22,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.185, 28, 28), bMat);
    bead.position.set(b.x, 0.0, 0.39);
    lowerGroup.add(bead);
    return bMat;
  });

  lowerGroup.position.set(0.32, -0.64, 0.34);
  markGroup.add(lowerGroup);
  inspectables.push(lowerMesh);

  // Precision Orbital Rings
  const ringSpecs = [
    { radius: 2.85, tiltX: 1.24, tiltZ: -0.22, color: 0x7dd3fc, opacity: 0.32 },
    { radius: 3.35, tiltX: 1.18, tiltZ: 0.26, color: 0x8b7bf7, opacity: 0.26 },
    { radius: 3.85, tiltX: 1.32, tiltZ: -0.08, color: 0xf6f5fa, opacity: 0.14 },
  ];
  const ringMeshes = ringSpecs.map((r) => {
    const mat = new THREE.MeshBasicMaterial({
      color: r.color,
      transparent: true,
      opacity: r.opacity,
    });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r.radius, 0.011, 10, 128), mat);
    torus.rotation.set(r.tiltX, 0, r.tiltZ);
    rig.add(torus);
    return torus;
  });

  // 5 Orbiting Coding-Agent Nodes (initial angles frame the mark cleanly with zero occlusion at t=0)
  const agentSpecs = [
    { name: "Claude Code — Isolated Worktree", color: 0x38bdf8, radius: 3.15, tiltX: 1.22, tiltZ: -0.20, angle: 0.18, speed: 0.54, formPos: [-3.35, 0.72, 0.35] },
    { name: "OpenAI Codex — Plan-First Gate", color: 0x8b7bf7, radius: 3.55, tiltX: 1.16, tiltZ: 0.24, angle: 2.88, speed: 0.46, formPos: [-2.15, 1.38, -0.15] },
    { name: "Gemini CLI — Group Chat Reviewer", color: 0x4ade80, radius: 3.15, tiltX: 1.22, tiltZ: -0.20, angle: 3.52, speed: 0.50, formPos: [2.35, 1.28, 0.12] },
    { name: "Cursor CLI — Auto Backup Ready", color: 0xb0a4ff, radius: 3.55, tiltX: 1.16, tiltZ: 0.24, angle: 5.88, speed: 0.42, formPos: [3.45, 0.14, 0.40] },
    { name: "Local Ollama — Offline Fallback", color: 0xfcd34d, radius: 3.95, tiltX: 1.30, tiltZ: -0.06, angle: 2.25, speed: 0.36, formPos: [0.12, -1.92, 0.52] },
  ];

  const agentNodes = agentSpecs.map((spec, idx) => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: spec.color,
      emissive: spec.color,
      emissiveIntensity: 0.36,
      metalness: 0.35,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.18, 28, 28), mat);
    sphere.userData = {
      label: `Agent Node · ${spec.name}`,
      baseEmissive: spec.color,
      hoverEmissive: spec.color,
      isAgent: true,
    };

    // Halo ring around each agent node
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.012, 8, 40),
      new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0.45 })
    );
    sphere.add(halo);

    rig.add(sphere);
    inspectables.push(sphere);

    const euler = new THREE.Euler(spec.tiltX, 0, spec.tiltZ);
    return {
      mesh: sphere,
      halo,
      spec,
      euler,
      angle: spec.angle,
      isoPos: new THREE.Vector3(-2.6 + idx * 1.3, idx % 2 === 0 ? 1.75 : -1.75, 0.55),
      formVec: new THREE.Vector3(...spec.formPos),
      curPos: new THREE.Vector3(),
      targetPos: new THREE.Vector3(),
    };
  });

  // Optical formation tether lines (fade in cleanly when Formation locks)
  const tetherGeom = new THREE.BufferGeometry();
  const tetherPositions = new Float32Array(agentNodes.length * 2 * 3);
  tetherGeom.setAttribute("position", new THREE.BufferAttribute(tetherPositions, 3));
  const tetherMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.0 });
  const tetherLines = new THREE.LineSegments(tetherGeom, tetherMat);
  rig.add(tetherLines);

  // Theme-reactive palette sync (reads CSS custom properties, re-reads on brigata:themechange)
  let ringOpacityBoost = 1, themeTargets = null, themeLerpLeft = 0;

  function readThemePalette() {
    const cs = getComputedStyle(document.documentElement);
    const c = (v) => new THREE.Color(cs.getPropertyValue(v).trim() || "#5b4be0");
    const acc = c("--accent"), deep = c("--accent-deep"), dark = c("--accent-dark"), v = c("--violet"), cy = c("--cyan"), cys = c("--cyan-soft");
    const beads = [cy, v, dark], agents = [cy, v, c("--lime"), c("--violet-light"), c("--amber")], rings = [cys, v, c("--3d-ring-3")];
    return {
      isLight: cs.getPropertyValue("--3d-mode").trim() === "light",
      agents, hover: [deep.getHex(), acc.getHex(), dark.getHex()],
      pairs: [
        [spineMat.color, c("--3d-spine")], [upperMat.color, c("--3d-upper")], [upperMat.sheenColor, v],
        [lowerMat.color, c("--3d-lower")], [pillPaperMat.color, c("--3d-pill-1")], [pillCyanMat.color, cys], [pillCyanMat.emissive, cy],
        [tetherMat.color, cys], [cyanRim.color, cy], [violetFill.color, acc],
        ...beadMats.flatMap((m, i) => [[m.color, beads[i]], [m.emissive, beads[i].clone().multiplyScalar(0.35)]]),
        ...ringMeshes.map((rm, i) => [rm.material.color, rings[i]]),
        ...agentNodes.flatMap((n, i) => [[n.mesh.material.color, agents[i]], [n.mesh.material.emissive, agents[i]], [n.halo.material.color, agents[i]]]),
      ],
    };
  }

  function syncColors(pal, k) {
    pal.pairs.forEach(([dst, src]) => (k >= 1 ? dst.copy(src) : dst.lerp(src, k)));
  }

  function applyThemePalette(pal, instant) {
    themeTargets = pal;
    const L = pal.isLight;
    ringOpacityBoost = L ? 1.55 : 1;
    renderer.toneMappingExposure = L ? 0.92 : 0.98;
    keyLight.intensity = L ? 1.48 : 1.65;
    cyanRim.intensity = L ? 6.4 : 9.5;
    violetFill.intensity = L ? 5.8 : 8.0;
    lowerMat.roughness = L ? 0.21 : 0.14;
    [spineMesh, upperMesh, lowerMesh].forEach((m, i) => { m.userData.hoverEmissive = pal.hover[i]; });
    agentNodes.forEach((n, i) => { n.mesh.userData.baseEmissive = n.mesh.userData.hoverEmissive = pal.agents[i].getHex(); });
    themeLerpLeft = instant ? 0 : 0.55;
    if (instant) syncColors(pal, 1);
  }

  function stepThemeLerp(dt) {
    if (!themeTargets || themeLerpLeft <= 0) return;
    themeLerpLeft = Math.max(0, themeLerpLeft - dt);
    syncColors(themeTargets, themeLerpLeft === 0 ? 1 : 1 - Math.exp(-9.5 * dt));
  }

  applyThemePalette(readThemePalette(), true);
  window.addEventListener("brigata:themechange", () => applyThemePalette(readThemePalette(), !inView));

  // Pointer & Raycaster
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-9, -9);
  const smoothPointer = { x: 0, y: 0 };
  let hoveredMesh = null;
  let pointerInside = false;

  CANVAS.addEventListener("pointermove", (e) => {
    const rect = CANVAS.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerInside = true;
  });

  CANVAS.addEventListener("pointerleave", () => {
    pointerInside = false;
    pointer.set(-9, -9);
  });

  // Scroll-reactive auto formation (unless user explicitly clicked a mode button)
  function updateScrollFormation() {
    if (manualFormationOverride) return;
    const h = window.innerHeight || 900;
    const y = window.scrollY;
    const next = y > h * 0.24 ? "formation" : "orbit";
    if (next !== activeFormation) {
      activeFormation = next;
      syncFormationButtons(activeFormation);
    }
  }
  window.addEventListener("scroll", updateScrollFormation, { passive: true });

  // Resize with Portrait Mobile FOV Adaptation
  function handleResize() {
    const w = FRAME.clientWidth || 640;
    const h = FRAME.clientHeight || 400;
    const aspect = w / Math.max(h, 1);
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    if (aspect < 0.85) {
      camera.fov = Math.min(54, Math.round(34 / Math.pow(aspect, 0.42)));
      camera.position.z = 8.6;
    } else if (aspect < 1.35) {
      camera.fov = 38;
      camera.position.z = 8.2;
    } else {
      camera.fov = 34;
      camera.position.z = 7.8;
    }
    camera.updateProjectionMatrix();
  }
  handleResize();
  window.addEventListener("resize", handleResize);

  // Pause rAF when Hero is offscreen
  let inView = true;
  const visObserver = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 }
  );
  visObserver.observe(FRAME);

  // Main Animation Loop (clamped performance.now delta)
  let lastNow = performance.now();
  let elapsed = 0;
  let revealed = false;

  const spineHome = new THREE.Vector3(-0.92, -0.02, -0.18);
  const upperHome = new THREE.Vector3(0.24, 0.72, 0.08);
  const lowerHome = new THREE.Vector3(0.32, -0.64, 0.34);

  function tick(now) {
    requestAnimationFrame(tick);
    if (!inView || document.hidden) {
      lastNow = now;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;

    // Gentle cursor-reactive attitude + breathing
    const tgtPx = pointerInside ? pointer.x : 0;
    const tgtPy = pointerInside ? pointer.y : 0;
    smoothPointer.x = damp(smoothPointer.x, tgtPx, 5.5, dt);
    smoothPointer.y = damp(smoothPointer.y, tgtPy, 5.5, dt);

    const idleScale = activeFormation === "calm" ? 0.35 : 1;
    markGroup.rotation.y = damp(markGroup.rotation.y, smoothPointer.x * 0.24 + Math.sin(elapsed * 0.6) * 0.06 * idleScale, 4.5, dt);
    markGroup.rotation.x = damp(markGroup.rotation.x, -smoothPointer.y * 0.16 + Math.cos(elapsed * 0.5) * 0.03 * idleScale, 4.5, dt);
    markGroup.position.y = Math.sin(elapsed * 1.15) * 0.075 * idleScale;

    // Separated Z-layers in Isolated mode
    const iso = activeFormation === "isolated" ? 1 : 0;
    spineGroup.position.x = damp(spineGroup.position.x, spineHome.x - 0.32 * iso, 5.2, dt);
    spineGroup.position.z = damp(spineGroup.position.z, spineHome.z - 0.52 * iso, 5.2, dt);
    upperGroup.position.y = damp(upperGroup.position.y, upperHome.y + 0.18 * iso, 5.2, dt);
    upperGroup.position.z = damp(upperGroup.position.z, upperHome.z + 0.22 * iso, 5.2, dt);
    lowerGroup.position.y = damp(lowerGroup.position.y, lowerHome.y - 0.18 * iso, 5.2, dt);
    lowerGroup.position.z = damp(lowerGroup.position.z, lowerHome.z + 0.68 * iso, 5.2, dt);

    // Orbital ring opacity shifts gracefully in formation / isolated modes
    const ringTargetOpacity = activeFormation === "orbit" ? 1 : activeFormation === "calm" ? 0.55 : 0.22;
    ringMeshes.forEach((rm, i) => {
      const targetOp = Math.min(0.65, ringSpecs[i].opacity * ringTargetOpacity * ringOpacityBoost);
      rm.material.opacity = damp(rm.material.opacity, targetOp, 4.2, dt);
      rm.rotation.y += dt * (activeFormation === "calm" ? 0.03 : 0.08) * (i % 2 === 0 ? 1 : -1);
    });
    stepThemeLerp(dt);

    // Update 5 Agent Nodes
    agentNodes.forEach((node, idx) => {
      const speedMul = activeFormation === "calm" ? 0.26 : 1;
      node.angle += node.spec.speed * speedMul * dt;

      if (activeFormation === "formation") {
        node.targetPos.copy(node.formVec);
        node.targetPos.y += Math.sin(elapsed * 1.4 + idx) * 0.08;
      } else if (activeFormation === "isolated") {
        node.targetPos.copy(node.isoPos);
        node.targetPos.y += Math.sin(elapsed * 1.2 + idx * 0.9) * 0.1;
      } else {
        const local = new THREE.Vector3(
          Math.cos(node.angle) * node.spec.radius,
          Math.sin(node.angle) * node.spec.radius,
          0
        );
        local.applyEuler(node.euler);
        node.targetPos.copy(local);
      }

      if (elapsed < 0.06) {
        node.curPos.copy(node.targetPos);
      } else {
        node.curPos.x = damp(node.curPos.x, node.targetPos.x, 5.2, dt);
        node.curPos.y = damp(node.curPos.y, node.targetPos.y, 5.2, dt);
        node.curPos.z = damp(node.curPos.z, node.targetPos.z, 5.2, dt);
      }
      node.mesh.position.copy(node.curPos);
      node.halo.lookAt(camera.position);

      const pAttr = tetherGeom.attributes.position.array;
      const baseIdx = idx * 6;
      pAttr[baseIdx] = 0.05;
      pAttr[baseIdx + 1] = 0.0;
      pAttr[baseIdx + 2] = 0.1;
      pAttr[baseIdx + 3] = node.curPos.x;
      pAttr[baseIdx + 4] = node.curPos.y;
      pAttr[baseIdx + 5] = node.curPos.z;
    });
    tetherGeom.attributes.position.needsUpdate = true;
    tetherMat.opacity = damp(tetherMat.opacity, activeFormation === "formation" ? 0.34 : 0.0, 4.5, dt);

    // Throttled Pointer Raycast Inspection
    if (pointerInside) {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(inspectables, false);
      const hitObj = hits.length ? hits[0].object : null;
      if (hitObj !== hoveredMesh) {
        if (hoveredMesh && hoveredMesh.material) {
          if (hoveredMesh.userData.isAgent) {
            hoveredMesh.material.emissiveIntensity = 0.36;
          } else {
            hoveredMesh.material.emissive.setHex(hoveredMesh.userData.baseEmissive);
            hoveredMesh.material.emissiveIntensity = 0.0;
          }
        }
        hoveredMesh = hitObj;
        if (hoveredMesh && hoveredMesh.material) {
          if (hoveredMesh.userData.isAgent) {
            hoveredMesh.material.emissiveIntensity = 1.05;
          } else {
            hoveredMesh.material.emissive.setHex(hoveredMesh.userData.hoverEmissive);
            hoveredMesh.material.emissiveIntensity = 0.35;
          }
          if (INSPECT_LABEL) {
            INSPECT_LABEL.textContent = hoveredMesh.userData.label;
          }
          CANVAS.style.cursor = "grab";
        } else {
          CANVAS.style.cursor = "";
        }
      }
    }

    controls.update();
    renderer.render(scene, camera);

    if (!revealed) {
      revealed = true;
      FRAME.classList.add("webgl-ready");
    }
  }

  requestAnimationFrame(tick);
}

// Lazy-boot after initial paint so hero static WebP paints immediately for LCP
if ("requestIdleCallback" in window) {
  window.requestIdleCallback(() => {
    bootBrigata3D().catch(() => {});
  }, { timeout: 600 });
} else {
  window.setTimeout(() => {
    bootBrigata3D().catch(() => {});
  }, 120);
}
