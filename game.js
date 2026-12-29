(() => {
  const canvas = document.getElementById("orreryCanvas");
  const ctx = canvas.getContext("2d");

  // UI Elements
  const levelSubtitle = document.getElementById("levelSubtitle");
  const movesCountEl = document.getElementById("movesCount");
  const alignedCountEl = document.getElementById("alignedCount");
  const hintTextEl = document.getElementById("hintText");
  const couplingBadgeEl = document.getElementById("couplingBadge");
  const btnMotor = document.getElementById("btnMotor");
  const motorIcon = document.getElementById("motorIcon");
  const btnReset = document.getElementById("btnReset");
  const btnLevels = document.getElementById("btnLevels");
  const btnMute = document.getElementById("btnMute");
  const heatControl = document.getElementById("heatControl");
  const heatSlider = document.getElementById("heatSlider");
  const heatReadout = document.getElementById("heatReadout");

  const winModal = document.getElementById("winModal");
  const winTitle = document.getElementById("winTitle");
  const winDesc = document.getElementById("winDesc");
  const winMoves = document.getElementById("winMoves");
  const winPar = document.getElementById("winPar");
  const btnReplay = document.getElementById("btnReplay");
  const btnNextLevel = document.getElementById("btnNextLevel");

  const levelModal = document.getElementById("levelModal");
  const levelGrid = document.getElementById("levelGrid");
  const btnCloseLevels = document.getElementById("btnCloseLevels");

  // State
  let width = 0;
  let height = 0;
  let cx = 0;
  let cy = 0;
  let maxRadius = 0;

  let currentLevelIdx = 0;
  let planets = [];
  let circuitLatches = [];
  let unstableTiles = [];
  let moves = 0;
  let motorRunning = false;
  let levelWon = false;

  let selectedPlanetIdx = -1;
  let hoveredPlanetIdx = -1;
  let isDragging = false;
  let lastDragAngle = 0;
  let dragAccumulated = 0;
  let solarHeat = 0.3;
  let lastHeatState = "WARM";

  function getHeatThresholdState(heat) {
    if (heat < 0.3) return { label: "COLD", color: "#f3d07a" };
    if (heat < 0.65) return { label: "WARM", color: "#fbbf24" };
    return { label: "CRITICAL", color: "#ff7b29" };
  }

  function updateHeatDisplay() {
    const state = getHeatThresholdState(solarHeat);
    const pct = Math.round(solarHeat * 100);
    if (heatReadout) {
      heatReadout.textContent = `${pct}% ${state.label}`;
      heatReadout.style.color = state.color;
    }
    if (state.label !== lastHeatState) {
      lastHeatState = state.label;
      window.orreryAudio.playGearTick(state.label === "CRITICAL" ? 1.5 : 1.0);
    }
  }

  // Player Character (Clockwork Automaton)
  const player = {
    ringIdx: 0,
    angle: 270,
    visualRadius: 0,
    hopTimer: 0,
    facing: 1, // 1 = clockwise, -1 = counter-clockwise
    onBimetallicTip: false
  };
  const keysHeld = new Set();

  const ALIGN_TOLERANCE = 7; // degrees
  const stars = [];
  const particles = [];
  const dustMotes = [];
  const bgGears = [
    { rx: -0.34, ry: -0.26, rFrac: 0.22, teeth: 24, speed: 0.08 },
    { rx: 0.36, ry: -0.22, rFrac: 0.16, teeth: 18, speed: -0.12 },
    { rx: -0.30, ry: 0.28, rFrac: 0.18, teeth: 20, speed: -0.1 },
    { rx: 0.32, ry: 0.26, rFrac: 0.24, teeth: 28, speed: 0.07 }
  ];

  // Initialize starfield & ambient dust motes
  function initStars() {
    stars.length = 0;
    for (let i = 0; i < 160; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 1.4 + 0.3,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 1.5
      });
    }

    dustMotes.length = 0;
    for (let i = 0; i < 36; i++) {
      dustMotes.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.008,
        vy: -0.004 - Math.random() * 0.008,
        r: 0.8 + Math.random() * 1.4,
        alpha: 0.15 + Math.random() * 0.3
      });
    }
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width / 2;
    cy = height / 2 + 12;
    maxRadius = Math.min(width, height) * 0.42;
  }

  function normalizeAngle(deg) {
    let a = deg % 360;
    if (a < 0) a += 360;
    return a;
  }

  function angleDiff(a, b) {
    let d = Math.abs(normalizeAngle(a) - normalizeAngle(b));
    return d > 180 ? 360 - d : d;
  }

  function getBimetallicTip(p) {
    const r = p.radiusFrac * maxRadius;
    const rad = (p.angle * Math.PI) / 180;
    const px = cx + Math.cos(rad) * r;
    const py = cy + Math.sin(rad) * r;

    const bm = p.bimetallic;
    const armLen = bm.armFrac * maxRadius;
    const bendDeg = bm.maxBendDeg * solarHeat * bm.heatSensitivity;
    const tipRad = ((p.angle + bendDeg) * Math.PI) / 180;
    const tipX = px + Math.cos(tipRad) * armLen;
    const tipY = py + Math.sin(tipRad) * armLen;

    const tipAngleDeg = normalizeAngle((Math.atan2(tipY - cy, tipX - cx) * 180) / Math.PI);
    const tipRadius = Math.hypot(tipX - cx, tipY - cy);
    return { px, py, tipX, tipY, tipAngleDeg, tipRadius, bendDeg, armLen };
  }

  function isPlanetAligned(p) {
    if (p.targetAngle === null || p.targetAngle === undefined) return false;
    const effectiveAngle = p.bimetallic ? getBimetallicTip(p).tipAngleDeg : p.angle;
    return angleDiff(effectiveAngle, p.targetAngle) <= ALIGN_TOLERANCE;
  }

  function loadLevel(idx) {
    currentLevelIdx = idx;
    const lvl = ORRERY_LEVELS[idx];
    levelSubtitle.textContent = lvl.title;
    hintTextEl.textContent = lvl.description;

    moves = 0;
    levelWon = false;
    selectedPlanetIdx = -1;
    hoveredPlanetIdx = -1;
    isDragging = false;
    motorRunning = !!lvl.sandbox;
    updateMotorButton();

    planets = lvl.planets.map((p) => ({
      ...p,
      angle: p.startAngle,
      moonAngle: Math.random() * 360,
      wasAligned: false
    }));

    circuitLatches = (lvl.circuitLatches || []).map((l) => ({
      ...l,
      latched: false
    }));

    unstableTiles = (lvl.unstableTiles || []).map((t) => ({
      ...t,
      state: "solid",
      timer: t.crumbleTime || 2.0,
      recoveryTimer: 0
    }));

    solarHeat = lvl.initialHeat !== undefined ? lvl.initialHeat : 0.3;
    lastHeatState = getHeatThresholdState(solarHeat).label;
    if (lvl.hasBimetallic) {
      heatControl.classList.remove("hidden");
      heatSlider.value = Math.round(solarHeat * 100);
      updateHeatDisplay();
    } else {
      heatControl.classList.add("hidden");
    }

    // Place player automaton on the innermost ring
    player.ringIdx = 0;
    player.angle = planets[0] ? planets[0].startAngle : 270;
    player.visualRadius = planets[0] ? planets[0].radiusFrac * maxRadius : 0;
    player.hopTimer = 0;
    player.onBimetallicTip = false;

    planets.forEach((p) => {
      p.wasAligned = isPlanetAligned(p);
    });

    winModal.classList.add("hidden");
    updateHUD();
    updateCouplingBadge();
  }

  function updateMotorButton() {
    if (motorRunning) {
      btnMotor.classList.add("active");
      motorIcon.textContent = "❚❚";
    } else {
      btnMotor.classList.remove("active");
      motorIcon.textContent = "▶";
    }
  }

  function updateHUD() {
    const lvl = ORRERY_LEVELS[currentLevelIdx];
    movesCountEl.textContent = moves;

    if (lvl.sandbox) {
      alignedCountEl.textContent = "FREE";
    } else {
      const aligned = planets.filter(isPlanetAligned).length;
      alignedCountEl.textContent = `${aligned} / ${planets.length}`;
    }
  }

  function updateCouplingBadge() {
    const idx = isDragging ? selectedPlanetIdx : hoveredPlanetIdx;
    if (idx < 0 || !planets[idx]) {
      couplingBadgeEl.classList.add("hidden");
      return;
    }

    const p = planets[idx];
    if (!p.couplings || p.couplings.length === 0) {
      couplingBadgeEl.textContent = `${p.name} — Independent Gear`;
      couplingBadgeEl.classList.remove("hidden");
      return;
    }

    const links = p.couplings
      .map((c) => {
        const targetName = planets[c.target]?.name || "?";
        return `${targetName} (${c.ratio > 0 ? "+" : ""}${c.ratio}x)`;
      })
      .join(", ");

    couplingBadgeEl.textContent = `${p.name} drives → ${links}`;
    couplingBadgeEl.classList.remove("hidden");
  }

  function spawnSparks(x, y, color = "#f3d07a", count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.6 + Math.random() * 0.5,
        maxLife: 1.0,
        color,
        size: 1.5 + Math.random() * 2.5
      });
    }
  }

  function rotatePlanet(idx, deltaDeg, visited = new Set()) {
    if (visited.has(idx)) return;
    visited.add(idx);

    const p = planets[idx];
    if (!p) return;

    p.angle = normalizeAngle(p.angle + deltaDeg);

    // Check newly aligned chime
    const alignedNow = isPlanetAligned(p);
    if (alignedNow && !p.wasAligned) {
      window.orreryAudio.playAlignChime(idx);
      const r = p.radiusFrac * maxRadius;
      const rad = (p.angle * Math.PI) / 180;
      spawnSparks(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r, "#5eead4", 16);
    }
    p.wasAligned = alignedNow;

    if (p.couplings) {
      for (const c of p.couplings) {
        rotatePlanet(c.target, deltaDeg * c.ratio, visited);
      }
    }
  }

  function checkWin() {
    const lvl = ORRERY_LEVELS[currentLevelIdx];
    if (lvl.sandbox || levelWon) return;

    const planetsAligned = planets.every(isPlanetAligned);
    const latchesReady =
      !lvl.levelRules?.requireAllLatches ||
      circuitLatches.every((l) => l.latched);

    if (planetsAligned && latchesReady) {
      levelWon = true;
      motorRunning = false;
      updateMotorButton();
      window.orreryAudio.playWinChord();
      spawnSparks(cx, cy, "#f3d07a", 45);

      setTimeout(() => {
        winTitle.textContent = "CONJUNCTION ACHIEVED";
        winDesc.textContent = `${lvl.title} locked into celestial harmony.`;
        winMoves.textContent = moves;
        winPar.textContent = lvl.par;
        btnNextLevel.style.display =
          currentLevelIdx < ORRERY_LEVELS.length - 1 ? "inline-block" : "none";
        winModal.classList.remove("hidden");
      }, 450);
    }
  }

  // Pointer helpers
  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function findPlanetOrRing(x, y) {
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);

    // First check direct planet hit
    for (let i = planets.length - 1; i >= 0; i--) {
      const p = planets[i];
      const r = p.radiusFrac * maxRadius;
      const rad = (p.angle * Math.PI) / 180;
      const px = cx + Math.cos(rad) * r;
      const py = cy + Math.sin(rad) * r;
      if (Math.hypot(x - px, y - py) <= p.size + 14) {
        return i;
      }
    }

    // Otherwise check orbital ring hit
    let bestIdx = -1;
    let bestDiff = 22;
    for (let i = 0; i < planets.length; i++) {
      const r = planets[i].radiusFrac * maxRadius;
      const diff = Math.abs(dist - r);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function onPointerDown(e) {
    if (levelWon) return;
    const pos = getPointerPos(e);
    const idx = findPlanetOrRing(pos.x, pos.y);
    if (idx !== -1) {
      selectedPlanetIdx = idx;
      isDragging = true;
      dragAccumulated = 0;
      lastDragAngle = (Math.atan2(pos.y - cy, pos.x - cx) * 180) / Math.PI;
      updateCouplingBadge();
    } else {
      selectedPlanetIdx = -1;
      updateCouplingBadge();
    }
  }

  function onPointerMove(e) {
    const pos = getPointerPos(e);

    if (!isDragging) {
      const hover = findPlanetOrRing(pos.x, pos.y);
      if (hover !== hoveredPlanetIdx) {
        hoveredPlanetIdx = hover;
        updateCouplingBadge();
      }
      canvas.style.cursor = hover !== -1 ? "grab" : "default";
      return;
    }

    const currentAngle = (Math.atan2(pos.y - cy, pos.x - cx) * 180) / Math.PI;
    let delta = currentAngle - lastDragAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;

    if (Math.abs(delta) > 0.05) {
      rotatePlanet(selectedPlanetIdx, delta);
      dragAccumulated += Math.abs(delta);
      if (dragAccumulated > 8) {
        window.orreryAudio.playGearTick(1 + selectedPlanetIdx * 0.12);
        dragAccumulated = 0;
      }
      updateHUD();
    }

    lastDragAngle = currentAngle;
  }

  function onPointerUp() {
    if (isDragging && selectedPlanetIdx !== -1) {
      // Gentle snap-assist if close to target
      const p = planets[selectedPlanetIdx];
      if (p && p.targetAngle !== null && isPlanetAligned(p)) {
        const diff = p.targetAngle - p.angle;
        let shortDiff = ((diff + 540) % 360) - 180;
        if (Math.abs(shortDiff) <= ALIGN_TOLERANCE) {
          rotatePlanet(selectedPlanetIdx, shortDiff);
        }
      }
      moves++;
      updateHUD();
      checkWin();
    }
    isDragging = false;
    updateCouplingBadge();
  }

  // Rendering helpers
  function drawStarfield(time) {
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxRadius * 1.6);
    grad.addColorStop(0, "#14192b");
    grad.addColorStop(0.6, "#0b0e18");
    grad.addColorStop(1, "#05070c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle nebula wisps
    ctx.save();
    const neb1 = ctx.createRadialGradient(cx - maxRadius * 0.4, cy - maxRadius * 0.25, 10, cx - maxRadius * 0.4, cy - maxRadius * 0.25, maxRadius * 0.9);
    neb1.addColorStop(0, "rgba(45, 70, 120, 0.12)");
    neb1.addColorStop(1, "rgba(45, 70, 120, 0)");
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, width, height);

    const neb2 = ctx.createRadialGradient(cx + maxRadius * 0.45, cy + maxRadius * 0.3, 10, cx + maxRadius * 0.45, cy + maxRadius * 0.3, maxRadius * 0.85);
    neb2.addColorStop(0, "rgba(120, 80, 35, 0.08)");
    neb2.addColorStop(1, "rgba(120, 80, 35, 0)");
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    for (const s of stars) {
      const alpha = 0.35 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.fillStyle = `rgba(245, 235, 214, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBackgroundGears(time) {
    ctx.save();
    for (const g of bgGears) {
      const gx = cx + g.rx * maxRadius * 2.1;
      const gy = cy + g.ry * maxRadius * 2.1;
      const gr = g.rFrac * maxRadius;
      const rot = time * g.speed;

      ctx.strokeStyle = "rgba(122, 88, 29, 0.18)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(gx, gy, gr * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Spokes
      for (let i = 0; i < 6; i++) {
        const a = rot + (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(a) * gr * 0.72, gy + Math.sin(a) * gr * 0.72);
        ctx.stroke();
      }

      // Teeth
      for (let i = 0; i < g.teeth; i++) {
        const a = rot + (i / g.teeth) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(gx + Math.cos(a) * (gr - 3), gy + Math.sin(a) * (gr - 3));
        ctx.lineTo(gx + Math.cos(a) * (gr + 5), gy + Math.sin(a) * (gr + 5));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawDomeFraming() {
    ctx.save();
    const cornerR = Math.min(width, height) * 0.18;
    ctx.strokeStyle = "rgba(122, 88, 29, 0.25)";
    ctx.lineWidth = 2;

    const corners = [
      [0, 0, 0, Math.PI / 2],
      [width, 0, Math.PI / 2, Math.PI],
      [width, height, Math.PI, Math.PI * 1.5],
      [0, height, Math.PI * 1.5, Math.PI * 2]
    ];

    for (const [x, y, a1, a2] of corners) {
      ctx.beginPath();
      ctx.arc(x, y, cornerR, a1, a2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function updateAndDrawDust(dt) {
    ctx.save();
    for (const m of dustMotes) {
      m.x = (m.x + m.vx * dt + 1) % 1;
      m.y = (m.y + m.vy * dt + 1) % 1;
      ctx.fillStyle = `rgba(243, 208, 122, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x * width, m.y * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOuterDial() {
    const outerR = maxRadius * 0.72;

    // Outer brass bezel
    ctx.save();
    ctx.strokeStyle = "rgba(200, 155, 60, 0.38)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Degree ticks
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const isMajor = deg % 30 === 0;
      const len = isMajor ? 12 : 5;
      ctx.strokeStyle = isMajor
        ? "rgba(243, 208, 122, 0.55)"
        : "rgba(200, 155, 60, 0.25)";
      ctx.lineWidth = isMajor ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * (outerR - len), cy + Math.sin(rad) * (outerR - len));
      ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGearRing(r, angleDeg, isHighlighted, isAligned) {
    ctx.save();
    const rotRad = (angleDeg * Math.PI) / 180;

    // Main brass ring
    ctx.strokeStyle = isAligned
      ? "rgba(94, 234, 212, 0.75)"
      : isHighlighted
      ? "rgba(243, 208, 122, 0.85)"
      : "rgba(200, 155, 60, 0.35)";
    ctx.lineWidth = isHighlighted ? 3 : 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Gear teeth along the ring
    const teethCount = Math.max(18, Math.floor(r / 5));
    ctx.strokeStyle = isHighlighted
      ? "rgba(243, 208, 122, 0.6)"
      : "rgba(200, 155, 60, 0.25)";
    ctx.lineWidth = 2;
    for (let i = 0; i < teethCount; i++) {
      const a = rotRad + (i / teethCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      ctx.lineTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTargetSigil(r, targetDeg, aligned, time) {
    if (targetDeg === null || targetDeg === undefined) return;
    const rad = (targetDeg * Math.PI) / 180;
    const tx = cx + Math.cos(rad) * r;
    const ty = cy + Math.sin(rad) * r;

    ctx.save();
    const pulse = 1 + 0.14 * Math.sin(time * 4);
    ctx.strokeStyle = aligned ? "#5eead4" : "#f3d07a";
    ctx.lineWidth = aligned ? 2.5 : 1.8;
    ctx.shadowColor = aligned ? "#5eead4" : "#f3d07a";
    ctx.shadowBlur = aligned ? 16 : 8;

    // Outer diamond/circle sigil
    ctx.beginPath();
    ctx.arc(tx, ty, 11 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair
    ctx.beginPath();
    ctx.moveTo(tx - 6, ty);
    ctx.lineTo(tx + 6, ty);
    ctx.moveTo(tx, ty - 6);
    ctx.lineTo(tx, ty + 6);
    ctx.stroke();
    ctx.restore();
  }

  function drawCouplingLinks() {
    const activeIdx = isDragging ? selectedPlanetIdx : hoveredPlanetIdx;
    if (activeIdx < 0 || !planets[activeIdx]) return;

    const src = planets[activeIdx];
    if (!src.couplings || src.couplings.length === 0) return;

    const srcR = src.radiusFrac * maxRadius;
    const srcRad = (src.angle * Math.PI) / 180;
    const sx = cx + Math.cos(srcRad) * srcR;
    const sy = cy + Math.sin(srcRad) * srcR;

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(94, 234, 212, 0.75)";
    ctx.lineWidth = 2;

    for (const c of src.couplings) {
      const dst = planets[c.target];
      if (!dst) continue;
      const dstR = dst.radiusFrac * maxRadius;
      const dstRad = (dst.angle * Math.PI) / 180;
      const dx = cx + Math.cos(dstRad) * dstR;
      const dy = cy + Math.sin(dstRad) * dstR;

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(dx, dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSun(time) {
    const sunR = Math.max(20, maxRadius * 0.085);

    ctx.save();
    // Corona glow
    const glow = ctx.createRadialGradient(cx, cy, sunR * 0.3, cx, cy, sunR * 2.6);
    glow.addColorStop(0, "rgba(255, 232, 160, 0.95)");
    glow.addColorStop(0.4, "rgba(243, 180, 60, 0.45)");
    glow.addColorStop(1, "rgba(243, 180, 60, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, sunR * 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Brass sun hub
    const core = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, sunR);
    core.addColorStop(0, "#fff6d6");
    core.addColorStop(0.6, "#f3c14b");
    core.addColorStop(1, "#a86b18");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rotating rays
    ctx.strokeStyle = "rgba(255, 232, 160, 0.35)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = time * 0.2 + (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (sunR + 3), cy + Math.sin(a) * (sunR + 3));
      ctx.lineTo(cx + Math.cos(a) * (sunR + 10), cy + Math.sin(a) * (sunR + 10));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlanet(p, idx, time = 0) {
    const r = p.radiusFrac * maxRadius;
    const rad = (p.angle * Math.PI) / 180;
    const px = cx + Math.cos(rad) * r;
    const py = cy + Math.sin(rad) * r;
    const aligned = isPlanetAligned(p);

    // Brass indicator arm from center to planet
    ctx.save();
    ctx.strokeStyle = "rgba(200, 155, 60, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    // Bimetallic epicycle arm if present
    if (p.bimetallic) {
      const bm = p.bimetallic;
      const armLen = bm.armFrac * maxRadius;
      const bendDeg = bm.maxBendDeg * solarHeat * bm.heatSensitivity;
      const tipRad = ((p.angle + bendDeg) * Math.PI) / 180;
      const tipX = px + Math.cos(tipRad) * armLen;
      const tipY = py + Math.sin(tipRad) * armLen;

      // Control point bows outward proportional to bend
      const midRad = ((p.angle + bendDeg * 0.5) * Math.PI) / 180;
      const ctrlX = px + Math.cos(midRad) * (armLen * 0.55) - Math.sin(midRad) * (bendDeg * 0.35);
      const ctrlY = py + Math.sin(midRad) * (armLen * 0.55) + Math.cos(midRad) * (bendDeg * 0.35);

      // Steel inner strip
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();

      // Brass/heated outer strip based on exact heat thresholds
      const heatColor = getHeatThresholdState(solarHeat).color;
      ctx.strokeStyle = heatColor;
      ctx.lineWidth = solarHeat >= 0.65 ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();

      // Tip platform pad
      ctx.fillStyle = aligned ? "#5eead4" : "#f3d07a";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Saturnian ring if present
    if (p.hasRing) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(0.4);
      ctx.strokeStyle = "rgba(243, 208, 122, 0.75)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.75, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Planet body
    const grad = ctx.createRadialGradient(
      px - p.size * 0.3,
      py - p.size * 0.3,
      p.size * 0.15,
      px,
      py,
      p.size
    );
    grad.addColorStop(0, p.rimColor);
    grad.addColorStop(0.7, p.color);
    grad.addColorStop(1, "#1a1510");

    ctx.fillStyle = grad;
    ctx.shadowColor = aligned ? "#5eead4" : p.rimColor;
    ctx.shadowBlur = aligned ? 18 : idx === selectedPlanetIdx ? 12 : 4;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();

    // Brass rim
    ctx.strokeStyle = aligned ? "#5eead4" : "#f3d07a";
    ctx.lineWidth = aligned ? 2.2 : 1.2;
    ctx.stroke();

    // Rotating planetary gear-collar mechanism
    const collarR = p.size + 4.5;
    const collarRot = time * (0.6 + (p.motorSpeed || 0) * 0.05);
    const collarTeeth = 8;
    ctx.strokeStyle = "rgba(243, 208, 122, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, py, collarR, 0, Math.PI * 2);
    ctx.stroke();
    for (let t = 0; t < collarTeeth; t++) {
      const ta = collarRot + (t / collarTeeth) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(ta) * collarR, py + Math.sin(ta) * collarR);
      ctx.lineTo(px + Math.cos(ta) * (collarR + 3), py + Math.sin(ta) * (collarR + 3));
      ctx.stroke();
    }

    // Orbiting moon
    if (p.hasMoon) {
      const mRad = (p.moonAngle * Math.PI) / 180;
      const mx = px + Math.cos(mRad) * (p.size + 10);
      const my = py + Math.sin(mRad) * (p.size + 10);
      ctx.fillStyle = "#e2e8f0";
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function evaluateCircuitLatches() {
    for (const latch of circuitLatches) {
      if (latch.latched) continue;
      let triggered = false;
      if (latch.condition === "HEAT_WARM") {
        triggered = solarHeat >= 0.3;
      } else if (latch.condition === "HEAT_CRITICAL") {
        triggered = solarHeat >= 0.65;
      } else if (latch.condition === "PLANET_ALIGNED") {
        triggered = planets[latch.ringIdx] && isPlanetAligned(planets[latch.ringIdx]);
      } else if (latch.condition === "PLAYER_ON_RING") {
        triggered = player.ringIdx === latch.ringIdx && angleDiff(player.angle, latch.angle) <= 12;
      }

      if (triggered) {
        latch.latched = true;
        const p = planets[latch.ringIdx];
        if (p) {
          const r = p.radiusFrac * maxRadius;
          const rad = (latch.angle * Math.PI) / 180;
          spawnSparks(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r, "#5eead4", 14);
        }
        window.orreryAudio.playAlignChime(latch.ringIdx + 1);
      }
    }
  }

  function updateUnstableTiles(dt) {
    for (const tile of unstableTiles) {
      if (tile.state === "solid") {
        if (
          !player.onBimetallicTip &&
          player.ringIdx === tile.ringIdx &&
          angleDiff(player.angle, tile.angle) <= 10
        ) {
          tile.state = "crumbling";
          window.orreryAudio.playGearTick(0.7);
        }
      } else if (tile.state === "crumbling") {
        tile.timer -= dt;
        if (tile.timer <= 0) {
          tile.state = "crumbled";
          tile.recoveryTimer = 3.0;
          const p = planets[tile.ringIdx];
          if (p) {
            const r = p.radiusFrac * maxRadius;
            const rad = (tile.angle * Math.PI) / 180;
            spawnSparks(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r, "#c89b3c", 12);
          }
        }
      } else if (tile.state === "crumbled") {
        tile.recoveryTimer -= dt;
        if (tile.recoveryTimer <= 0) {
          tile.state = "solid";
          tile.timer = tile.crumbleTime || 2.0;
        }
      }
    }
  }

  function drawUnstableTiles() {
    for (const tile of unstableTiles) {
      if (tile.state === "crumbled") continue;
      const p = planets[tile.ringIdx];
      if (!p) continue;
      const r = p.radiusFrac * maxRadius;
      const rad = (tile.angle * Math.PI) / 180;
      const tx = cx + Math.cos(rad) * r;
      const ty = cy + Math.sin(rad) * r;

      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(rad);
      if (tile.state === "crumbling") {
        const shake = (Math.random() - 0.5) * 2.5;
        ctx.translate(shake, shake);
        ctx.fillStyle = "rgba(255, 123, 41, 0.75)";
        ctx.strokeStyle = "#ff7b29";

        // Visible warning countdown arc
        const frac = Math.max(0, tile.timer / (tile.crumbleTime || 2.0));
        ctx.beginPath();
        ctx.arc(0, 0, 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(122, 88, 29, 0.75)";
        ctx.strokeStyle = "#f3d07a";
      }
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(-7, -7, 14, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCircuitLatches() {
    for (const latch of circuitLatches) {
      const p = planets[latch.ringIdx];
      if (!p) continue;
      const r = p.radiusFrac * maxRadius;
      const rad = (latch.angle * Math.PI) / 180;
      const lx = cx + Math.cos(rad) * r;
      const ly = cy + Math.sin(rad) * r;

      ctx.save();
      if (latch.latched) {
        ctx.strokeStyle = "rgba(94, 234, 212, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(lx, ly);
        ctx.stroke();
      }

      ctx.fillStyle = latch.latched ? "#5eead4" : "#2a2418";
      ctx.strokeStyle = latch.latched ? "#ccfbf1" : "#c89b3c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(lx - 5, ly - 5, 10, 10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function drawParticles() {
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function updatePlayer(dt) {
    if (planets.length === 0) return;
    const p = planets[player.ringIdx];
    if (!p) return;

    // Tangential movement along current ring (A/D or Left/Right)
    const moveSpeedDeg = 95; // deg per second
    if (keysHeld.has("KeyA") || keysHeld.has("ArrowLeft")) {
      if (player.onBimetallicTip) player.onBimetallicTip = false;
      player.angle = normalizeAngle(player.angle - moveSpeedDeg * dt);
      player.facing = -1;
    }
    if (keysHeld.has("KeyD") || keysHeld.has("ArrowRight")) {
      if (player.onBimetallicTip) player.onBimetallicTip = false;
      player.angle = normalizeAngle(player.angle + moveSpeedDeg * dt);
      player.facing = 1;
    }

    // Ride with motor if running
    if (motorRunning && !isDragging) {
      player.angle = normalizeAngle(player.angle + p.motorSpeed * dt);
    }

    // Auto-board bimetallic tip platform when walking onto the planet's base
    if (p.bimetallic && !player.onBimetallicTip && angleDiff(player.angle, p.angle) <= 6) {
      player.onBimetallicTip = true;
      window.orreryAudio.playGearTick(1.35);
    }

    // Smooth radial interpolation between rings (or ride bimetallic tip)
    let targetR = p.radiusFrac * maxRadius;
    if (player.onBimetallicTip && p.bimetallic) {
      const tip = getBimetallicTip(p);
      targetR = tip.tipRadius;
      player.angle = tip.tipAngleDeg;

      // Bend-driven transfer: if bent tip reaches an adjacent ring, allow stepping onto it
      for (let i = 0; i < planets.length; i++) {
        if (i === player.ringIdx) continue;
        const otherR = planets[i].radiusFrac * maxRadius;
        if (Math.abs(tip.tipRadius - otherR) <= 14) {
          player.ringIdx = i;
          player.onBimetallicTip = false;
          player.hopTimer = 1;
          spawnSparks(tip.tipX, tip.tipY, "#5eead4", 10);
          window.orreryAudio.playAlignChime(i);
          break;
        }
      }
    }

    if (player.visualRadius === 0) player.visualRadius = targetR;
    player.visualRadius += (targetR - player.visualRadius) * Math.min(1, dt * 14);

    if (player.hopTimer > 0) {
      player.hopTimer = Math.max(0, player.hopTimer - dt * 4);
    }
  }

  function drawPlayer() {
    if (planets.length === 0) return;
    const rad = (player.angle * Math.PI) / 180;
    const hopOffset = Math.sin(player.hopTimer * Math.PI) * 10;
    const r = player.visualRadius + hopOffset;
    const px = cx + Math.cos(rad) * r;
    const py = cy + Math.sin(rad) * r;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rad + Math.PI / 2);

    // Automaton glow
    ctx.shadowColor = "#5eead4";
    ctx.shadowBlur = 10;

    // Brass chassis
    ctx.fillStyle = "#f3d07a";
    ctx.strokeStyle = "#7a581d";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-6, -8, 12, 14, 3);
    ctx.fill();
    ctx.stroke();

    // Cyan aether visor
    ctx.fillStyle = "#5eead4";
    ctx.beginPath();
    ctx.arc(player.facing * 2, -4, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Main Loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const timeSec = now / 1000;

    // Update motor & moons
    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      p.moonAngle = normalizeAngle(p.moonAngle + 65 * dt);
      if (motorRunning && !isDragging) {
        p.angle = normalizeAngle(p.angle + p.motorSpeed * dt);
        p.wasAligned = isPlanetAligned(p);
      }
    }

    updatePlayer(dt);
    evaluateCircuitLatches();
    updateUnstableTiles(dt);

    if (motorRunning && !levelWon) {
      updateHUD();
      checkWin();
    }

    updateParticles(dt);

    // Draw
    drawStarfield(timeSec);
    drawBackgroundGears(timeSec);
    drawOuterDial();

    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      const r = p.radiusFrac * maxRadius;
      const highlighted = i === selectedPlanetIdx || i === hoveredPlanetIdx;
      drawGearRing(r, p.angle, highlighted, isPlanetAligned(p));
      const sigilR = p.bimetallic ? getBimetallicTip(p).tipRadius : r;
      drawTargetSigil(sigilR, p.targetAngle, isPlanetAligned(p), timeSec);
    }

    drawCouplingLinks();
    drawCircuitLatches();
    drawUnstableTiles();
    drawSun(timeSec);

    for (let i = 0; i < planets.length; i++) {
      drawPlanet(planets[i], i, timeSec);
    }

    drawPlayer();
    drawParticles();
    updateAndDrawDust(dt);
    drawDomeFraming();

    requestAnimationFrame(loop);
  }

  // UI & Keyboard Listeners
  canvas.addEventListener("mousedown", onPointerDown);
  window.addEventListener("mousemove", onPointerMove);
  window.addEventListener("mouseup", onPointerUp);

  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    onPointerDown(e);
  }, { passive: false });
  window.addEventListener("touchmove", (e) => {
    if (isDragging) e.preventDefault();
    onPointerMove(e);
  }, { passive: false });
  window.addEventListener("touchend", onPointerUp);

  btnMotor.addEventListener("click", () => {
    motorRunning = !motorRunning;
    updateMotorButton();
  });

  btnReset.addEventListener("click", () => loadLevel(currentLevelIdx));
  btnReplay.addEventListener("click", () => loadLevel(currentLevelIdx));
  btnNextLevel.addEventListener("click", () => {
    if (currentLevelIdx < ORRERY_LEVELS.length - 1) {
      loadLevel(currentLevelIdx + 1);
    }
  });

  btnMute.addEventListener("click", () => {
    const muted = window.orreryAudio.toggleMute();
    btnMute.textContent = muted ? "🔇" : "🔊";
  });

  heatSlider.addEventListener("input", (e) => {
    solarHeat = Number(e.target.value) / 100;
    updateHeatDisplay();
    window.orreryAudio.playGearTick(0.8 + solarHeat * 0.5);
    updateHUD();
    checkWin();
  });

  function buildLevelGrid() {
    levelGrid.innerHTML = "";
    ORRERY_LEVELS.forEach((lvl, idx) => {
      const card = document.createElement("button");
      card.className = "level-card" + (idx === currentLevelIdx ? " active" : "");
      card.innerHTML = `<h3>${lvl.title}</h3><span>${
        lvl.sandbox ? "Sandbox Mode" : `${lvl.planets.length} Planets • Par ${lvl.par}`
      }</span>`;
      card.addEventListener("click", () => {
        loadLevel(idx);
        levelModal.classList.add("hidden");
      });
      levelGrid.appendChild(card);
    });
  }

  btnLevels.addEventListener("click", () => {
    buildLevelGrid();
    levelModal.classList.remove("hidden");
  });

  btnCloseLevels.addEventListener("click", () => {
    levelModal.classList.add("hidden");
  });

  window.addEventListener("keydown", (e) => {
    keysHeld.add(e.code);

    if (e.code === "Space") {
      e.preventDefault();
      motorRunning = !motorRunning;
      updateMotorButton();
    } else if (e.key.toLowerCase() === "r") {
      loadLevel(currentLevelIdx);
    } else if (e.key.toLowerCase() === "m") {
      const muted = window.orreryAudio.toggleMute();
      btnMute.textContent = muted ? "🔇" : "🔊";
    } else if (e.code === "KeyW" || e.code === "ArrowUp") {
      if (player.ringIdx < planets.length - 1) {
        player.ringIdx++;
        player.onBimetallicTip = false;
        player.hopTimer = 1;
        window.orreryAudio.playGearTick(1.2);
      }
    } else if (e.code === "KeyS" || e.code === "ArrowDown") {
      if (player.ringIdx > 0) {
        player.ringIdx--;
        player.onBimetallicTip = false;
        player.hopTimer = 1;
        window.orreryAudio.playGearTick(0.9);
      }
    } else if (e.key === "[") {
      solarHeat = Math.max(0, solarHeat - 0.08);
      heatSlider.value = Math.round(solarHeat * 100);
      updateHeatDisplay();
      updateHUD();
      checkWin();
    } else if (e.key === "]") {
      solarHeat = Math.min(1, solarHeat + 0.08);
      heatSlider.value = Math.round(solarHeat * 100);
      updateHeatDisplay();
      updateHUD();
      checkWin();
    }
  });

  window.addEventListener("keyup", (e) => {
    keysHeld.delete(e.code);
  });

  window.addEventListener("resize", resize);

  // Boot
  initStars();
  resize();
  loadLevel(0);
  requestAnimationFrame(loop);
})();
