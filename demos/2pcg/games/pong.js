/**
 * Week 4: Pong
 * - 1P vs Kev1n (4 difficulty tiers) and 2P Local
 * - Continuous endless points until Reset Score
 * - Keyboard-only controls: W/S and Up/Down Arrows (1P), W/S vs Up/Down (2P)
 * - Ball accelerates throughout each rally until a point is scored, then resets to base speed
 * - Easter Egg: when both paddles align almost perfectly, enters Hyper-Rally
 *   (straight horizontal bounce getting faster and faster until one paddle moves)
 */
(function (global) {
  const WIDTH = 332;
  const HEIGHT = 236;
  const PADDLE_W = 8;
  const PADDLE_H = 48;
  const PADDLE_MARGIN = 12;
  const PADDLE_SPEED = 275; // px/s for players
  const BALL_R = 5;
  const BASE_SPEED = 200;
  const HIT_SPEED_INC = 18;
  const HYPER_SPEED_INC = 55;
  const ALIGN_TOLERANCE = 6; // px difference between paddle centers for easter egg
  const SERVE_PAUSE_MS = 500;

  const AI_CONFIG = {
    easy: {
      speed: 150,
      reactX: WIDTH * 0.48,
      predictBounces: false,
      errorPx: 14,
      edgeAim: 0,
    },
    medium: {
      speed: 215,
      reactX: WIDTH * 0.25,
      predictBounces: false,
      errorPx: 7,
      edgeAim: 0,
    },
    hard: {
      speed: 265,
      reactX: 0,
      predictBounces: true,
      errorPx: 3,
      edgeAim: 5,
    },
    difficult: {
      speed: 325,
      reactX: 0,
      predictBounces: true,
      errorPx: 0,
      edgeAim: 13,
    },
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function predictBounceY(ball, targetX) {
    if (ball.vx <= 0) return HEIGHT / 2;
    const travelTime = (targetX - ball.x) / ball.vx;
    if (travelTime <= 0) return ball.y;

    const minY = BALL_R;
    const maxY = HEIGHT - BALL_R;
    const span = maxY - minY;
    let projected = ball.y + ball.vy * travelTime - minY;

    // Reflect across [0, span]
    const period = span * 2;
    projected = ((projected % period) + period) % period;
    if (projected > span) {
      projected = period - projected;
    }
    return minY + projected;
  }

  function createInitialState() {
    return {
      p1: { y: HEIGHT / 2 - PADDLE_H / 2, score: 0, dy: 0 },
      p2: { y: HEIGHT / 2 - PADDLE_H / 2, score: 0, dy: 0 },
      ball: {
        x: WIDTH / 2,
        y: HEIGHT / 2,
        vx: BASE_SPEED,
        vy: 0,
        speed: BASE_SPEED,
      },
      serveTimer: SERVE_PAUSE_MS / 1000,
      hyperRally: false,
      hyperHits: 0,
      rallyHits: 0,
      trail: [],
    };
  }

  function resetBall(sim, towardDir) {
    const dir = towardDir || (Math.random() < 0.5 ? 1 : -1);
    const angle = (Math.random() * 0.5 - 0.25) * Math.PI; // -45 to +45 deg, avoid pure 0
    const safeAngle = Math.abs(angle) < 0.14 ? (angle >= 0 ? 0.18 : -0.18) : angle;

    sim.ball.x = WIDTH / 2;
    sim.ball.y = HEIGHT / 2;
    sim.ball.speed = BASE_SPEED;
    sim.ball.vx = Math.cos(safeAngle) * BASE_SPEED * dir;
    sim.ball.vy = Math.sin(safeAngle) * BASE_SPEED;
    sim.serveTimer = SERVE_PAUSE_MS / 1000;
    sim.hyperRally = false;
    sim.hyperHits = 0;
    sim.rallyHits = 0;
    sim.trail = [];
  }

  function paddlesAligned(sim) {
    const c1 = sim.p1.y + PADDLE_H / 2;
    const c2 = sim.p2.y + PADDLE_H / 2;
    return Math.abs(c1 - c2) <= ALIGN_TOLERANCE;
  }

  function computeAiVelocity(sim, difficulty, aiJitter) {
    const cfg = AI_CONFIG[difficulty] || AI_CONFIG.medium;
    const aiCenter = sim.p2.y + PADDLE_H / 2;

    // Hold alignment during Hyper-Rally so player can experience the easter egg
    if (sim.hyperRally) {
      return 0;
    }

    let targetY = HEIGHT / 2;
    if (sim.ball.vx > 0 && sim.ball.x >= cfg.reactX) {
      const paddleFrontX = WIDTH - PADDLE_MARGIN - PADDLE_W - BALL_R;
      const baseTarget = cfg.predictBounces
        ? predictBounceY(sim.ball, paddleFrontX)
        : sim.ball.y;

      // Edge-aiming for higher difficulties to generate sharper returns
      const edgeOffset =
        cfg.edgeAim > 0
          ? sim.p1.y + PADDLE_H / 2 < HEIGHT / 2
            ? cfg.edgeAim
            : -cfg.edgeAim
          : 0;

      targetY = baseTarget + aiJitter + edgeOffset;
    }

    const diff = targetY - aiCenter;
    if (Math.abs(diff) <= 3) return 0;
    return diff > 0 ? cfg.speed : -cfg.speed;
  }

  function playHitSound(sim) {
    if (!global.AppSound) return;
    if (sim.hyperRally) {
      const pitch = Math.min(1320, 460 + sim.hyperHits * 55);
      global.AppSound.playTone(pitch, 55, "square", 0.04);
      return;
    }
    const pitch = Math.min(820, 360 + sim.rallyHits * 25);
    global.AppSound.playTone(pitch, 45, "square", 0.032);
  }

  function playWallSound() {
    if (!global.AppSound) return;
    global.AppSound.playTone(270, 35, "triangle", 0.028);
  }

  function playScoreSound(scorer, mode) {
    if (!global.AppSound) return;
    if (mode === "1p" && scorer === "p2") {
      global.AppSound.playTone(230, 110, "sawtooth", 0.035);
      setTimeout(() => global.AppSound.playTone(170, 150, "sawtooth", 0.035), 100);
      return;
    }
    global.AppSound.playTone(523, 80, "triangle", 0.042);
    setTimeout(() => global.AppSound.playTone(784, 130, "triangle", 0.042), 80);
  }

  /**
   * Advance Pong simulation by dt seconds (exported for unit tests).
   */
  function stepSimulation(sim, dt, input, mode, difficulty, aiJitter = 0) {
    const events = { hit: false, wall: false, scored: null, hyperStarted: false };

    // Move P1
    sim.p1.dy = input.p1Dir * PADDLE_SPEED;
    sim.p1.y = clamp(sim.p1.y + sim.p1.dy * dt, 0, HEIGHT - PADDLE_H);

    // Move P2 (Human or Kev1n)
    if (mode === "2p") {
      sim.p2.dy = input.p2Dir * PADDLE_SPEED;
    } else {
      sim.p2.dy = computeAiVelocity(sim, difficulty, aiJitter);
    }
    sim.p2.y = clamp(sim.p2.y + sim.p2.dy * dt, 0, HEIGHT - PADDLE_H);

    // If hyper-rally was active and paddles moved out of alignment, break hyper-rally
    if (sim.hyperRally && !paddlesAligned(sim)) {
      sim.hyperRally = false;
    }

    if (sim.serveTimer > 0) {
      sim.serveTimer = Math.max(0, sim.serveTimer - dt);
      return events;
    }

    const totalDx = sim.ball.vx * dt;
    const totalDy = sim.ball.vy * dt;
    const dist = Math.hypot(totalDx, totalDy);
    const subSteps = Math.max(1, Math.ceil(dist / 4));
    const stepDt = dt / subSteps;

    const p1Right = PADDLE_MARGIN + PADDLE_W;
    const p2Left = WIDTH - PADDLE_MARGIN - PADDLE_W;

    for (let s = 0; s < subSteps; s += 1) {
      sim.ball.x += sim.ball.vx * stepDt;
      sim.ball.y += sim.ball.vy * stepDt;

      // Top / bottom wall bounce
      if (sim.ball.y - BALL_R <= 0) {
        sim.ball.y = BALL_R;
        sim.ball.vy = Math.abs(sim.ball.vy);
        events.wall = true;
      } else if (sim.ball.y + BALL_R >= HEIGHT) {
        sim.ball.y = HEIGHT - BALL_R;
        sim.ball.vy = -Math.abs(sim.ball.vy);
        events.wall = true;
      }

      // Left paddle collision (P1)
      if (
        sim.ball.vx < 0 &&
        sim.ball.x - BALL_R <= p1Right &&
        sim.ball.x >= PADDLE_MARGIN &&
        sim.ball.y + BALL_R >= sim.p1.y &&
        sim.ball.y - BALL_R <= sim.p1.y + PADDLE_H
      ) {
        sim.ball.x = p1Right + BALL_R;
        const p1Center = sim.p1.y + PADDLE_H / 2;
        const rel = clamp((sim.ball.y - p1Center) / (PADDLE_H / 2), -1, 1);

        if (paddlesAligned(sim) && Math.abs(rel) <= 0.45) {
          if (!sim.hyperRally) events.hyperStarted = true;
          sim.hyperRally = true;
          sim.hyperHits += 1;
          sim.ball.y = (p1Center + (sim.p2.y + PADDLE_H / 2)) / 2;
          sim.ball.speed += HYPER_SPEED_INC;
          sim.ball.vx = sim.ball.speed;
          sim.ball.vy = 0;
        } else {
          sim.hyperRally = false;
          sim.rallyHits += 1;
          sim.ball.speed += HIT_SPEED_INC;
          const angle = rel * (Math.PI / 3.2);
          sim.ball.vx = Math.cos(angle) * sim.ball.speed;
          sim.ball.vy = Math.sin(angle) * sim.ball.speed;
        }
        events.hit = true;
        break;
      }

      // Right paddle collision (P2 / Kev1n)
      if (
        sim.ball.vx > 0 &&
        sim.ball.x + BALL_R >= p2Left &&
        sim.ball.x <= WIDTH - PADDLE_MARGIN &&
        sim.ball.y + BALL_R >= sim.p2.y &&
        sim.ball.y - BALL_R <= sim.p2.y + PADDLE_H
      ) {
        sim.ball.x = p2Left - BALL_R;
        const p2Center = sim.p2.y + PADDLE_H / 2;
        const rel = clamp((sim.ball.y - p2Center) / (PADDLE_H / 2), -1, 1);

        if (paddlesAligned(sim) && Math.abs(rel) <= 0.45) {
          if (!sim.hyperRally) events.hyperStarted = true;
          sim.hyperRally = true;
          sim.hyperHits += 1;
          sim.ball.y = (p2Center + (sim.p1.y + PADDLE_H / 2)) / 2;
          sim.ball.speed += HYPER_SPEED_INC;
          sim.ball.vx = -sim.ball.speed;
          sim.ball.vy = 0;
        } else {
          sim.hyperRally = false;
          sim.rallyHits += 1;
          sim.ball.speed += HIT_SPEED_INC;
          const angle = rel * (Math.PI / 3.2);
          sim.ball.vx = -Math.cos(angle) * sim.ball.speed;
          sim.ball.vy = Math.sin(angle) * sim.ball.speed;
        }
        events.hit = true;
        break;
      }

      // Scoring out-of-bounds checks
      if (sim.ball.x + BALL_R < 0) {
        sim.p2.score += 1;
        events.scored = "p2";
        resetBall(sim, 1);
        break;
      }
      if (sim.ball.x - BALL_R > WIDTH) {
        sim.p1.score += 1;
        events.scored = "p1";
        resetBall(sim, -1);
        break;
      }
    }

    // Record short trail for visual speed feedback
    if (!events.scored) {
      sim.trail.push({ x: sim.ball.x, y: sim.ball.y });
      if (sim.trail.length > 7) sim.trail.shift();
    }

    return events;
  }

  function mount(container, getSettings) {
    const sim = createInitialState();
    resetBall(sim, 1);

    let paused = false;
    let rafId = null;
    let lastTs = null;
    let aiJitter = 0;
    let jitterTimer = 0;
    const keysDown = new Set();

    container.innerHTML = `
      <div class="pong-root">
        <div class="ttt-scoreboard" aria-label="Scoreboard">
          <div class="ttt-score-box ttt-score-box--x">
            <span id="pong-p1-label" class="ttt-score-label">You</span>
            <strong id="pong-p1-score" class="ttt-score-val">0</strong>
          </div>
          <div class="ttt-score-box">
            <span class="ttt-score-label">Speed</span>
            <strong id="pong-speed-val" class="ttt-score-val">1.0x</strong>
          </div>
          <div class="ttt-score-box ttt-score-box--o">
            <span id="pong-p2-label" class="ttt-score-label">Kev1n</span>
            <strong id="pong-p2-score" class="ttt-score-val">0</strong>
          </div>
        </div>

        <div id="pong-status" class="ttt-status" aria-live="polite"></div>

        <div class="pong-court-wrap">
          <canvas
            id="pong-canvas"
            class="pong-canvas"
            width="${WIDTH}"
            height="${HEIGHT}"
            aria-label="Pong court"
          ></canvas>
        </div>

        <div class="ttt-actions">
          <button id="pong-pause-btn" class="btn-secondary" type="button">Pause</button>
          <button id="pong-reset-btn" class="btn-primary" type="button">Reset Score</button>
        </div>
      </div>
    `;

    const el = {
      p1Label: container.querySelector("#pong-p1-label"),
      p1Score: container.querySelector("#pong-p1-score"),
      speedVal: container.querySelector("#pong-speed-val"),
      p2Label: container.querySelector("#pong-p2-label"),
      p2Score: container.querySelector("#pong-p2-score"),
      status: container.querySelector("#pong-status"),
      canvas: container.querySelector("#pong-canvas"),
      pauseBtn: container.querySelector("#pong-pause-btn"),
      resetBtn: container.querySelector("#pong-reset-btn"),
    };

    const ctx = el.canvas.getContext("2d");

    function getThemeColors() {
      const dark = document.documentElement.dataset.theme === "dark";
      return {
        bg: dark ? "#121826" : "#f8fafc",
        net: dark ? "#334155" : "#cbd5e1",
        p1: dark ? "#f472b6" : "#db2777",
        p2: dark ? "#38bdf8" : "#0284c7",
        ball: dark ? "#f8fafc" : "#181d29",
        hyper: dark ? "#fbbf24" : "#f59e0b",
      };
    }

    function readKeyboardInput(mode) {
      const w = keysDown.has("w");
      const s = keysDown.has("s");
      const up = keysDown.has("ArrowUp");
      const down = keysDown.has("ArrowDown");

      if (mode === "2p") {
        return {
          p1Dir: (s ? 1 : 0) - (w ? 1 : 0),
          p2Dir: (down ? 1 : 0) - (up ? 1 : 0),
        };
      }

      // 1P: both W/S and Up/Down Arrows control Player 1
      const moveUp = w || up;
      const moveDown = s || down;
      return {
        p1Dir: (moveDown ? 1 : 0) - (moveUp ? 1 : 0),
        p2Dir: 0,
      };
    }

    function drawCourt() {
      const c = getThemeColors();
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Center dashed net
      ctx.strokeStyle = c.net;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(WIDTH / 2, 8);
      ctx.lineTo(WIDTH / 2, HEIGHT - 8);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ball trail
      for (let i = 0; i < sim.trail.length; i += 1) {
        const pt = sim.trail[i];
        const alpha = ((i + 1) / sim.trail.length) * (sim.hyperRally ? 0.55 : 0.25);
        ctx.fillStyle = sim.hyperRally ? c.hyper : c.ball;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * (0.55 + (i / sim.trail.length) * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Paddles
      ctx.fillStyle = c.p1;
      ctx.fillRect(PADDLE_MARGIN, sim.p1.y, PADDLE_W, PADDLE_H);

      ctx.fillStyle = c.p2;
      ctx.fillRect(WIDTH - PADDLE_MARGIN - PADDLE_W, sim.p2.y, PADDLE_W, PADDLE_H);

      // Ball
      ctx.fillStyle = sim.hyperRally ? c.hyper : c.ball;
      ctx.beginPath();
      ctx.arc(sim.ball.x, sim.ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
    }

    function renderHUD() {
      const { mode } = getSettings();
      el.p1Label.textContent = mode === "2p" ? "P1 (W/S)" : "You";
      el.p2Label.textContent = mode === "2p" ? "P2 (Arrows)" : "Kev1n";
      el.p1Score.textContent = String(sim.p1.score);
      el.p2Score.textContent = String(sim.p2.score);
      el.speedVal.textContent = `${(sim.ball.speed / BASE_SPEED).toFixed(1)}x`;

      el.status.classList.remove("is-win", "is-draw");
      el.pauseBtn.textContent = paused ? "Resume" : "Pause";

      if (paused) {
        el.status.textContent = "Paused (press Space or Resume)";
      } else if (sim.hyperRally) {
        el.status.classList.add("is-draw");
        el.status.textContent = `HYPER RALLY! (${sim.hyperHits}x) Hold steady!`;
      } else if (mode === "2p") {
        el.status.textContent = "P1: W/S  |  P2: Up/Down  |  Space: Pause";
      } else {
        el.status.textContent = "W/S or Up/Down Arrows  |  Space: Pause";
      }

      drawCourt();
    }

    function refreshAiJitter(dt, difficulty) {
      const cfg = AI_CONFIG[difficulty] || AI_CONFIG.medium;
      if (cfg.errorPx === 0) {
        aiJitter = 0;
        return;
      }
      jitterTimer -= dt;
      if (jitterTimer <= 0) {
        jitterTimer = 0.35;
        aiJitter = (Math.random() * 2 - 1) * cfg.errorPx;
      }
    }

    function frame(ts) {
      if (lastTs === null) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!paused) {
        const { mode, difficulty } = getSettings();
        refreshAiJitter(dt, difficulty);
        const input = readKeyboardInput(mode);
        const events = stepSimulation(sim, dt, input, mode, difficulty, aiJitter);

        if (events.hit) playHitSound(sim);
        else if (events.wall) playWallSound();
        if (events.scored) playScoreSound(events.scored, mode);

        renderHUD();
      }

      rafId = requestAnimationFrame(frame);
    }

    function handleKeyDown(event) {
      const k = event.key;
      const normalized = k.length === 1 ? k.toLowerCase() : k;

      if (k === " " || k === "ArrowUp" || k === "ArrowDown") {
        event.preventDefault();
      }

      if (k === " ") {
        if (global.AppSound) global.AppSound.playClick();
        paused = !paused;
        renderHUD();
        return;
      }

      if (normalized === "w" || normalized === "s" || k === "ArrowUp" || k === "ArrowDown") {
        keysDown.add(normalized);
      }
    }

    function handleKeyUp(event) {
      const k = event.key;
      const normalized = k.length === 1 ? k.toLowerCase() : k;
      keysDown.delete(normalized);
    }

    el.pauseBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playClick();
      paused = !paused;
      renderHUD();
    });

    el.resetBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playClick();
      sim.p1.score = 0;
      sim.p2.score = 0;
      sim.p1.y = HEIGHT / 2 - PADDLE_H / 2;
      sim.p2.y = HEIGHT / 2 - PADDLE_H / 2;
      paused = false;
      resetBall(sim, Math.random() < 0.5 ? 1 : -1);
      renderHUD();
    });

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);

    renderHUD();
    rafId = requestAnimationFrame(frame);

    return {
      refreshSettings() {
        renderHUD();
      },
      destroy() {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        document.removeEventListener("keydown", handleKeyDown);
        document.removeEventListener("keyup", handleKeyUp);
      },
    };
  }

  global.PongGame = {
    WIDTH,
    HEIGHT,
    PADDLE_H,
    BASE_SPEED,
    mount,
    createInitialState,
    stepSimulation,
    resetBall,
    paddlesAligned,
  };
})(window);
