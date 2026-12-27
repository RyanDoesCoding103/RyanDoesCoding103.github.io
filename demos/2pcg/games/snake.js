/**
 * Week 3: Snake
 * - 3 Modes selected before starting: Solo, vs Kev1n (with 4 difficulties), 2P Local
 * - Wrap-around borders on all 4 edges (toroidal 20x20 grid)
 * - 2 apples on the board at all times
 * - Dead snakes stay on the board as solid hazards; survivor keeps eating apples
 *   until both snakes die, and the higher apple score wins.
 */
(function (global) {
  const GRID_SIZE = 20;
  const CELL_PX = 14;
  const CANVAS_PX = GRID_SIZE * CELL_PX; // 280x280
  const TICK_MS = 135;
  const APPLE_COUNT = 2;
  const STAR_CHANCE = 0.05;
  const STAR_DURATION_MS = 35000;
  const STAR_WARN_MS = 3000;

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  const OPPOSITE = {
    up: "down",
    down: "up",
    left: "right",
    right: "left",
  };

  const DIR_NAMES = ["up", "right", "down", "left"];

  function wrapCoord(v) {
    return ((v % GRID_SIZE) + GRID_SIZE) % GRID_SIZE;
  }

  function stepCell(pos, dirName) {
    const d = DIRS[dirName];
    return {
      x: wrapCoord(pos.x + d.x),
      y: wrapCoord(pos.y + d.y),
    };
  }

  function cellKey(pos) {
    return `${pos.x},${pos.y}`;
  }

  function sameCell(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function toroidalDist(a, b) {
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    return Math.min(dx, GRID_SIZE - dx) + Math.min(dy, GRID_SIZE - dy);
  }

  function hasAppleAt(apples, pos) {
    return apples.some((ap) => sameCell(ap, pos));
  }

  function buildObstacleSet(snakes, apples, hazards = []) {
    const blocked = new Set();
    for (const h of hazards) {
      blocked.add(cellKey(h));
    }
    for (const snake of snakes) {
      if (!snake.alive) {
        for (const seg of snake.body) {
          blocked.add(cellKey(seg));
        }
        continue;
      }
      const nextHead = stepCell(snake.body[0], snake.dir);
      const willGrow = hasAppleAt(apples, nextHead);
      const limit = willGrow ? snake.body.length : snake.body.length - 1;
      for (let i = 0; i < limit; i += 1) {
        blocked.add(cellKey(snake.body[i]));
      }
    }
    return blocked;
  }

  /**
   * Build static hazard set for AI lookahead (all dead/chopped segments + all alive
   * segments except each alive snake's very last tail tip).
   */
  function buildAiBlockedSet(snakes, hazards = []) {
    const blocked = new Set();
    for (const h of hazards) {
      blocked.add(cellKey(h));
    }
    for (const snake of snakes) {
      const limit = snake.alive ? snake.body.length - 1 : snake.body.length;
      for (let i = 0; i < limit; i += 1) {
        blocked.add(cellKey(snake.body[i]));
      }
    }
    return blocked;
  }

  function countReachable(startPos, blocked, maxLimit) {
    const visited = new Set([cellKey(startPos)]);
    const queue = [startPos];
    let head = 0;
    while (head < queue.length && visited.size < maxLimit) {
      const curr = queue[head++];
      for (const d of DIR_NAMES) {
        const nxt = stepCell(curr, d);
        const k = cellKey(nxt);
        if (!blocked.has(k) && !visited.has(k)) {
          visited.add(k);
          queue.push(nxt);
        }
      }
    }
    return visited.size;
  }

  function bfsFirstStep(startPos, targetCells, blocked) {
    if (targetCells.length === 0) return null;
    const targetSet = new Set(targetCells.map(cellKey));
    const visited = new Set([cellKey(startPos)]);
    const queue = [];

    for (const d of DIR_NAMES) {
      const nxt = stepCell(startPos, d);
      const k = cellKey(nxt);
      if (blocked.has(k)) continue;
      if (targetSet.has(k)) return { dir: d, dist: 1 };
      visited.add(k);
      queue.push({ pos: nxt, firstDir: d, dist: 1 });
    }

    let idx = 0;
    while (idx < queue.length) {
      const node = queue[idx++];
      for (const d of DIR_NAMES) {
        const nxt = stepCell(node.pos, d);
        const k = cellKey(nxt);
        if (blocked.has(k) || visited.has(k)) continue;
        if (targetSet.has(k)) {
          return { dir: node.firstDir, dist: node.dist + 1 };
        }
        visited.add(k);
        queue.push({ pos: nxt, firstDir: node.firstDir, dist: node.dist + 1 });
      }
    }
    return null;
  }

  function pickRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function pickKev1nDirection(aiSnake, otherSnake, apples, difficulty, hazards = []) {
    const validDirs = DIR_NAMES.filter((d) => d !== OPPOSITE[aiSnake.dir]);
    const allSnakes = otherSnake ? [aiSnake, otherSnake] : [aiSnake];
    const blocked = buildAiBlockedSet(allSnakes, hazards);
    const head = aiSnake.body[0];

    const safeDirs = validDirs.filter((d) => !blocked.has(cellKey(stepCell(head, d))));

    // Easy: Clumsy Kev1n (~75% safety awareness, loose apple drift)
    if (difficulty === "easy") {
      const pool = safeDirs.length > 0 && Math.random() < 0.75 ? safeDirs : validDirs;
      if (apples.length === 0 || Math.random() < 0.35) {
        return pickRandom(pool);
      }
      let bestDir = pool[0];
      let bestDist = Infinity;
      for (const d of pool) {
        const nxt = stepCell(head, d);
        for (const ap of apples) {
          const dist = toroidalDist(nxt, ap);
          if (dist < bestDist) {
            bestDist = dist;
            bestDir = d;
          }
        }
      }
      return bestDir;
    }

    if (safeDirs.length === 0) {
      return aiSnake.dir;
    }

    // Medium: Greedy Kev1n (always avoids 1-step crash, chases nearest apple)
    if (difficulty === "medium") {
      if (apples.length === 0) return pickRandom(safeDirs);
      let bestDir = safeDirs[0];
      let bestDist = Infinity;
      for (const d of safeDirs) {
        const nxt = stepCell(head, d);
        for (const ap of apples) {
          const dist = toroidalDist(nxt, ap);
          if (dist < bestDist) {
            bestDist = dist;
            bestDir = d;
          }
        }
      }
      return bestDir;
    }

    // Hard & Difficult: BFS + Flood-Fill survival safety
    const spaceScores = {};
    for (const d of safeDirs) {
      const nxt = stepCell(head, d);
      spaceScores[d] = countReachable(nxt, blocked, aiSnake.body.length + 12);
    }

    const roomyDirs = safeDirs.filter(
      (d) => spaceScores[d] >= aiSnake.body.length
    );
    const candidateDirs = roomyDirs.length > 0 ? roomyDirs : safeDirs;

    // Difficult: Predator Kev1n — avoid P1 head-on ties unless ahead, try cutoffs
    if (difficulty === "difficult" && otherSnake && otherSnake.alive) {
      const p1Head = otherSnake.body[0];
      const p1Next = stepCell(p1Head, otherSnake.dir);
      const nonCollisionDirs = candidateDirs.filter(
        (d) => !sameCell(stepCell(head, d), p1Next)
      );
      const safePool = nonCollisionDirs.length > 0 ? nonCollisionDirs : candidateDirs;

      // Check BFS path to apples
      const bfsHit = bfsFirstStep(head, apples, blocked);
      if (bfsHit && safePool.includes(bfsHit.dir)) {
        return bfsHit.dir;
      }

      // If no safe apple path, try cutting in front of P1 if roomy, else max space
      const cutoffPos = stepCell(p1Next, otherSnake.dir);
      const cutoffHit = bfsFirstStep(head, [cutoffPos], blocked);
      if (cutoffHit && safePool.includes(cutoffHit.dir)) {
        return cutoffHit.dir;
      }

      return safePool.reduce((best, d) =>
        spaceScores[d] > spaceScores[best] ? d : best
      );
    }

    // Hard: Smart Kev1n — safe BFS to nearest apple, fallback to roomiest space
    const bfsHit = bfsFirstStep(head, apples, blocked);
    if (bfsHit && candidateDirs.includes(bfsHit.dir)) {
      return bfsHit.dir;
    }

    return candidateDirs.reduce((best, d) =>
      spaceScores[d] > spaceScores[best] ? d : best
    );
  }

  function getFreeCells(snakes, apples, hazards = [], star = null) {
    const occupied = new Set();
    for (const s of snakes) {
      for (const seg of s.body) occupied.add(cellKey(seg));
    }
    for (const ap of apples) {
      occupied.add(cellKey(ap));
    }
    for (const h of hazards) {
      occupied.add(cellKey(h));
    }
    if (star) {
      occupied.add(cellKey(star));
    }

    const free = [];
    for (let y = 0; y < GRID_SIZE; y += 1) {
      for (let x = 0; x < GRID_SIZE; x += 1) {
        const pos = { x, y };
        if (!occupied.has(cellKey(pos))) free.push(pos);
      }
    }
    return free;
  }

  function spawnApples(apples, snakes, hazards = [], star = null) {
    const free = getFreeCells(snakes, apples, hazards, star);
    while (apples.length < APPLE_COUNT && free.length > 0) {
      const pickIdx = Math.floor(Math.random() * free.length);
      apples.push(free.splice(pickIdx, 1)[0]);
    }
  }

  function spawnStar(sim) {
    const free = getFreeCells(sim.snakes, sim.apples, sim.hazards, sim.star);
    if (free.length === 0) return;
    sim.star = free[Math.floor(Math.random() * free.length)];
  }

  function isHumanSnake(snake, snakeMode) {
    return snakeMode === "2p" || snake.id === "p1";
  }

  function createInitialState(snakeMode) {
    const p1 = {
      id: "p1",
      body: [
        { x: 5, y: 10 },
        { x: 4, y: 10 },
        { x: 3, y: 10 },
      ],
      dir: "right",
      queue: [],
      score: 0,
      alive: true,
      starMs: 0,
    };

    const snakes = [p1];
    if (snakeMode === "ai" || snakeMode === "2p") {
      snakes.push({
        id: "p2",
        body: [
          { x: 14, y: 10 },
          { x: 15, y: 10 },
          { x: 16, y: 10 },
        ],
        dir: "left",
        queue: [],
        score: 0,
        alive: true,
        starMs: 0,
      });
    }

    const apples = [];
    spawnApples(apples, snakes);
    return { snakes, apples, hazards: [], star: null, tickCount: 0, over: false };
  }

  /**
   * Advance game by one simulation tick (pure logic, exported for testing).
   */
  function stepSimulation(sim, snakeMode, difficulty, starRoll = Math.random()) {
    if (!sim.hazards) sim.hazards = [];
    if (sim.star === undefined) sim.star = null;
    sim.tickCount = (sim.tickCount || 0) + 1;

    const { snakes, apples, hazards } = sim;
    const aliveSnakes = snakes.filter((s) => s.alive);
    if (aliveSnakes.length === 0) {
      sim.over = true;
      return { ate: [], died: [], chopped: [], starPicked: [], over: true };
    }

    // Tick down any active rainbow star timers
    for (const snake of aliveSnakes) {
      if (snake.starMs > 0) {
        snake.starMs = Math.max(0, snake.starMs - TICK_MS);
      }
    }

    // Apply buffered player inputs or AI decision
    for (const snake of aliveSnakes) {
      if (snake.id === "p2" && snakeMode === "ai") {
        snake.dir = pickKev1nDirection(snake, snakes[0], apples, difficulty, hazards);
      } else if (snake.queue.length > 0) {
        const nextDir = snake.queue.shift();
        if (nextDir !== OPPOSITE[snake.dir]) {
          snake.dir = nextDir;
        }
      }
    }

    const nextHeads = {};
    const willEat = {};
    for (const snake of aliveSnakes) {
      const nh = stepCell(snake.body[0], snake.dir);
      nextHeads[snake.id] = nh;
      willEat[snake.id] = hasAppleAt(apples, nh);
    }

    // Build obstacle set: dead/chopped segments stay completely solid; alive snakes
    // vacate their tail unless growing.
    const obstacles = buildObstacleSet(snakes, apples, hazards);

    const died = [];
    // Check head-to-head or head-swap when 2 snakes are alive
    if (aliveSnakes.length === 2) {
      const [s1, s2] = aliveSnakes;
      const nh1 = nextHeads[s1.id];
      const nh2 = nextHeads[s2.id];
      const headOn = sameCell(nh1, nh2);
      const swap = sameCell(nh1, s2.body[0]) && sameCell(nh2, s1.body[0]);
      if (headOn || swap) {
        if (!(s1.starMs > 0)) {
          s1.alive = false;
          died.push(s1.id);
        }
        if (!(s2.starMs > 0)) {
          s2.alive = false;
          died.push(s2.id);
        }
      }
    }

    for (const snake of aliveSnakes) {
      if (!snake.alive || snake.starMs > 0) continue;
      if (obstacles.has(cellKey(nextHeads[snake.id]))) {
        snake.alive = false;
        died.push(snake.id);
      }
    }

    const ate = [];
    for (const snake of aliveSnakes) {
      if (!snake.alive) continue;
      const nh = nextHeads[snake.id];
      snake.body.unshift(nh);
      if (willEat[snake.id]) {
        snake.score += 1;
        ate.push(snake.id);
        const apIdx = apples.findIndex((ap) => sameCell(ap, nh));
        if (apIdx !== -1) apples.splice(apIdx, 1);
      } else {
        snake.body.pop();
      }
    }

    // Invincible Rainbow Snake crossing another snake: head hit kills, body hit chops tail into hazards
    const chopped = [];
    for (const invSnake of aliveSnakes) {
      if (!invSnake.alive || !(invSnake.starMs > 0)) continue;
      const invHead = invSnake.body[0];

      for (const victim of aliveSnakes) {
        if (victim.id === invSnake.id || !victim.alive || victim.starMs > 0) continue;
        const hitIdx = victim.body.findIndex((seg) => sameCell(seg, invHead));
        if (hitIdx === -1) continue;

        if (hitIdx === 0) {
          victim.alive = false;
          died.push(victim.id);
        } else {
          const severed = victim.body.slice(hitIdx);
          victim.body = victim.body.slice(0, hitIdx);
          for (const seg of severed) {
            hazards.push({ x: seg.x, y: seg.y });
          }
          victim.score = Math.max(0, victim.score - severed.length);
          chopped.push({ victimId: victim.id, cutCount: severed.length });
        }
      }
    }

    // Human snake absorbs Rainbow Star
    const starPicked = [];
    if (sim.star) {
      for (const snake of aliveSnakes) {
        if (!snake.alive || !isHumanSnake(snake, snakeMode)) continue;
        if (sameCell(snake.body[0], sim.star)) {
          snake.starMs = STAR_DURATION_MS;
          sim.star = null;
          starPicked.push(snake.id);
          break;
        }
      }
    }

    if (apples.length < APPLE_COUNT) {
      spawnApples(apples, snakes, hazards, sim.star);
    }

    // 5% chance to spawn a Rainbow Star whenever an apple is eaten
    if (ate.length > 0 && !sim.star && starRoll < STAR_CHANCE) {
      spawnStar(sim);
    }

    sim.over = snakes.every((s) => !s.alive);
    return { ate, died, chopped, starPicked, over: sim.over };
  }

  function playEatSound() {
    if (!global.AppSound) return;
    global.AppSound.playTone(620, 50, "square", 0.032);
    setTimeout(() => global.AppSound.playTone(880, 70, "triangle", 0.038), 45);
  }

  function playDieSound() {
    if (!global.AppSound) return;
    global.AppSound.playTone(220, 90, "sawtooth", 0.038);
    setTimeout(() => global.AppSound.playTone(145, 140, "sawtooth", 0.035), 85);
  }

  function playEndSound(winner, snakeMode) {
    if (!global.AppSound) return;
    if (snakeMode === "solo") return;
    if (winner === "draw") {
      global.AppSound.playTone(392, 120, "triangle", 0.04);
      return;
    }
    if (snakeMode === "ai" && winner === "p2") {
      global.AppSound.playTone(240, 110, "sawtooth", 0.035);
      setTimeout(() => global.AppSound.playTone(180, 170, "sawtooth", 0.035), 110);
      return;
    }
    global.AppSound.playTone(523, 80, "triangle", 0.042);
    setTimeout(() => global.AppSound.playTone(659, 80, "triangle", 0.042), 80);
    setTimeout(() => global.AppSound.playTone(784, 140, "triangle", 0.042), 160);
  }

  function mount(container, getSettings, helpers) {
    const initialSettings = getSettings();
    let snakeMode = initialSettings.mode === "2p" ? "2p" : "ai"; // "solo" | "ai" | "2p"
    let aiDifficulty = initialSettings.difficulty || "medium";
    let screen = "setup"; // "setup" | "playing"
    let paused = false;
    let tickTimerId = null;
    let sim = null;

    container.innerHTML = `
      <div class="snake-root">
        <!-- Setup Screen: 3 Mode Buttons + Conditional Kev1n Difficulties -->
        <div id="snake-setup" class="snake-setup">
          <div class="snake-setup-card">
            <h3 class="snake-setup-title">Choose Snake Mode</h3>
            <p class="snake-setup-sub">Wrap through borders! Dead snakes stay on the board as hazards.</p>

            <div class="snake-mode-list" role="group" aria-label="Snake mode">
              <button type="button" class="snake-mode-btn" data-snake-mode="solo">
                <strong>Solo</strong>
                <span>Eat apples &amp; beat your best score</span>
              </button>
              <button type="button" class="snake-mode-btn" data-snake-mode="ai">
                <strong>Play vs Kev1n</strong>
                <span>Race &amp; outlast Kev1n AI</span>
              </button>
              <button type="button" class="snake-mode-btn" data-snake-mode="2p">
                <strong>2P Local</strong>
                <span>P1: WASD &bull; P2: Arrow Keys</span>
              </button>
            </div>

            <div id="snake-diff-box" class="snake-diff-box" hidden>
              <span class="setting-label">Select Kev1n Difficulty</span>
              <div class="segmented segmented--4" role="group" aria-label="Kev1n difficulty">
                <button type="button" class="seg-btn" data-snake-diff="easy">Easy</button>
                <button type="button" class="seg-btn" data-snake-diff="medium">Medium</button>
                <button type="button" class="seg-btn" data-snake-diff="hard">Hard</button>
                <button type="button" class="seg-btn" data-snake-diff="difficult">Difficult</button>
              </div>
            </div>

            <button id="snake-start-btn" class="btn-primary snake-start-btn" type="button">
              Start Game
            </button>
          </div>
        </div>

        <!-- Playing Screen -->
        <div id="snake-play" class="snake-play" hidden>
          <div id="snake-scoreboard" class="snake-scoreboard">
            <div class="ttt-score-box ttt-score-box--x">
              <span id="snake-p1-label" class="ttt-score-label">You</span>
              <strong id="snake-p1-score" class="ttt-score-val">0</strong>
            </div>
            <div id="snake-mid-box" class="ttt-score-box">
              <span id="snake-mid-label" class="ttt-score-label">Apples</span>
              <strong id="snake-mid-val" class="ttt-score-val">2</strong>
            </div>
            <div id="snake-p2-box" class="ttt-score-box ttt-score-box--o">
              <span id="snake-p2-label" class="ttt-score-label">Kev1n</span>
              <strong id="snake-p2-score" class="ttt-score-val">0</strong>
            </div>
          </div>

          <div id="snake-status" class="ttt-status" aria-live="polite"></div>

          <div class="snake-board-wrap">
            <canvas
              id="snake-canvas"
              class="snake-canvas"
              width="${CANVAS_PX}"
              height="${CANVAS_PX}"
              aria-label="Snake game board"
            ></canvas>
          </div>

          <div class="ttt-actions">
            <button id="snake-pause-btn" class="btn-secondary" type="button">Pause</button>
            <button id="snake-restart-btn" class="btn-primary" type="button">Play Again</button>
            <button id="snake-change-mode-btn" class="btn-secondary" type="button">Mode</button>
          </div>
        </div>
      </div>
    `;

    const el = {
      setupScreen: container.querySelector("#snake-setup"),
      playScreen: container.querySelector("#snake-play"),
      modeBtns: Array.from(container.querySelectorAll("[data-snake-mode]")),
      diffBox: container.querySelector("#snake-diff-box"),
      diffBtns: Array.from(container.querySelectorAll("[data-snake-diff]")),
      startBtn: container.querySelector("#snake-start-btn"),
      scoreboard: container.querySelector("#snake-scoreboard"),
      p1Label: container.querySelector("#snake-p1-label"),
      p1Score: container.querySelector("#snake-p1-score"),
      midLabel: container.querySelector("#snake-mid-label"),
      midVal: container.querySelector("#snake-mid-val"),
      p2Box: container.querySelector("#snake-p2-box"),
      p2Label: container.querySelector("#snake-p2-label"),
      p2Score: container.querySelector("#snake-p2-score"),
      status: container.querySelector("#snake-status"),
      canvas: container.querySelector("#snake-canvas"),
      pauseBtn: container.querySelector("#snake-pause-btn"),
      restartBtn: container.querySelector("#snake-restart-btn"),
      changeModeBtn: container.querySelector("#snake-change-mode-btn"),
    };

    const ctx = el.canvas.getContext("2d");

    function stopLoop() {
      if (tickTimerId !== null) {
        clearInterval(tickTimerId);
        tickTimerId = null;
      }
    }

    function getThemeColors() {
      const dark = document.documentElement.dataset.theme === "dark";
      return {
        bgA: dark ? "#182030" : "#f8fafc",
        bgB: dark ? "#1e273a" : "#f1f5f9",
        p1Head: dark ? "#22c55e" : "#15803d",
        p1Body: dark ? "#4ade80" : "#16a34a",
        p2Head: dark ? "#0ea5e9" : "#0369a1",
        p2Body: dark ? "#38bdf8" : "#0284c7",
        deadBody: dark ? "#475569" : "#94a3b8",
        deadHead: dark ? "#334155" : "#64748b",
        apple: dark ? "#f87171" : "#ef4444",
        leaf: dark ? "#4ade80" : "#16a34a",
        eye: "#ffffff",
      };
    }

    function drawCanvas() {
      if (!sim) return;
      const c = getThemeColors();

      // Subtle checkerboard grid
      for (let y = 0; y < GRID_SIZE; y += 1) {
        for (let x = 0; x < GRID_SIZE; x += 1) {
          ctx.fillStyle = (x + y) % 2 === 0 ? c.bgA : c.bgB;
          ctx.fillRect(x * CELL_PX, y * CELL_PX, CELL_PX, CELL_PX);
        }
      }

      // Draw chopped-off tail hazards
      for (const h of sim.hazards || []) {
        const px = h.x * CELL_PX;
        const py = h.y * CELL_PX;
        ctx.fillStyle = c.deadBody;
        ctx.fillRect(px + 1, py + 1, CELL_PX - 2, CELL_PX - 2);
        ctx.fillStyle = c.deadHead;
        ctx.fillRect(px + 5, py + 5, CELL_PX - 10, CELL_PX - 10);
      }

      // Draw 2 apples
      for (const ap of sim.apples) {
        const cx = ap.x * CELL_PX + CELL_PX / 2;
        const cy = ap.y * CELL_PX + CELL_PX / 2 + 1;
        ctx.fillStyle = c.apple;
        ctx.beginPath();
        ctx.arc(cx, cy, CELL_PX * 0.36, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = c.leaf;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - CELL_PX * 0.3);
        ctx.lineTo(cx + 3, cy - CELL_PX * 0.5);
        ctx.stroke();
      }

      // Draw Rainbow Star if spawned
      if (sim.star) {
        const sx = sim.star.x * CELL_PX + CELL_PX / 2;
        const sy = sim.star.y * CELL_PX + CELL_PX / 2;
        const outerR = CELL_PX * 0.45;
        const innerR = CELL_PX * 0.21;
        const hue = ((sim.tickCount || 0) * 24) % 360;
        const rot = ((sim.tickCount || 0) * 0.15) - Math.PI / 2;

        ctx.fillStyle = `hsl(${hue}, 95%, 58%)`;
        ctx.beginPath();
        for (let p = 0; p < 10; p += 1) {
          const r = p % 2 === 0 ? outerR : innerR;
          const a = rot + (p * Math.PI) / 5;
          const px = sx + Math.cos(a) * r;
          const py = sy + Math.sin(a) * r;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw dead snakes first so alive snake draws cleanly on top if adjacent
      const orderedSnakes = [...sim.snakes].sort((a, b) => Number(a.alive) - Number(b.alive));

      for (const snake of orderedSnakes) {
        const isP1 = snake.id === "p1";
        const isRainbowActive = snake.alive && snake.starMs > 0;
        const isWarnOff =
          isRainbowActive &&
          snake.starMs <= STAR_WARN_MS &&
          Math.floor((sim.tickCount || 0) / 2) % 2 === 1;
        const showRainbow = isRainbowActive && !isWarnOff;

        const bodyColor = !snake.alive
          ? c.deadBody
          : isP1
            ? c.p1Body
            : c.p2Body;
        const headColor = !snake.alive
          ? c.deadHead
          : isP1
            ? c.p1Head
            : c.p2Head;

        for (let i = snake.body.length - 1; i >= 0; i -= 1) {
          const seg = snake.body[i];
          const px = seg.x * CELL_PX;
          const py = seg.y * CELL_PX;

          if (showRainbow) {
            const segHue = ((((sim.tickCount || 0) * 28) - i * 26) % 360 + 360) % 360;
            ctx.fillStyle = `hsl(${segHue}, 92%, ${i === 0 ? 62 : 54}%)`;
          } else {
            ctx.fillStyle = i === 0 ? headColor : bodyColor;
          }
          ctx.fillRect(px + 1, py + 1, CELL_PX - 2, CELL_PX - 2);

          if (i === 0) {
            ctx.fillStyle = c.eye;
            if (!snake.alive) {
              // Tiny X eyes on dead snake head
              ctx.fillRect(px + 3, py + 4, 2, 2);
              ctx.fillRect(px + 9, py + 4, 2, 2);
              ctx.fillRect(px + 5, py + 6, 4, 2);
            } else {
              ctx.fillRect(px + 3, py + 4, 2.5, 2.5);
              ctx.fillRect(px + 8.5, py + 4, 2.5, 2.5);
            }
          }
        }
      }
    }

    function computeMatchWinner() {
      if (snakeMode === "solo" || sim.snakes.length < 2) return null;
      const [s1, s2] = sim.snakes;
      if (s1.score > s2.score) return "p1";
      if (s2.score > s1.score) return "p2";
      return "draw";
    }

    function syncModePill() {
      if (!helpers || typeof helpers.setModeLabel !== "function") return;
      if (snakeMode === "solo") {
        helpers.setModeLabel("Solo");
      } else if (snakeMode === "2p") {
        helpers.setModeLabel("2P Local");
      } else {
        const cap = aiDifficulty[0].toUpperCase() + aiDifficulty.slice(1);
        helpers.setModeLabel(`1P • ${cap}`);
      }
    }

    function renderSetup() {
      syncModePill();
      el.setupScreen.hidden = false;
      el.playScreen.hidden = true;

      el.modeBtns.forEach((btn) => {
        btn.classList.toggle("is-selected", btn.dataset.snakeMode === snakeMode);
      });

      el.diffBox.hidden = snakeMode !== "ai";
      el.diffBtns.forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.snakeDiff === aiDifficulty);
      });
    }

    function renderPlaying() {
      syncModePill();
      el.setupScreen.hidden = true;
      el.playScreen.hidden = false;

      const s1 = sim.snakes[0];
      const s2 = sim.snakes[1];

      el.p1Label.textContent = snakeMode === "2p" ? "P1 (WASD)" : "You";
      el.p1Score.textContent = String(s1.score);

      if (snakeMode === "solo") {
        el.p2Box.hidden = true;
        el.scoreboard.classList.add("is-solo");
        el.midLabel.textContent = "Length";
        el.midVal.textContent = String(s1.body.length);
      } else {
        el.p2Box.hidden = false;
        el.scoreboard.classList.remove("is-solo");
        el.midLabel.textContent = "Apples";
        el.midVal.textContent = String(sim.apples.length);
        el.p2Label.textContent =
          snakeMode === "ai"
            ? `Kev1n (${aiDifficulty[0].toUpperCase() + aiDifficulty.slice(1)})`
            : "P2 (Arrows)";
        el.p2Score.textContent = String(s2.score);
      }

      el.status.classList.remove("is-win", "is-draw");

      if (sim.over) {
        el.pauseBtn.disabled = true;
        el.pauseBtn.textContent = "Pause";
        if (snakeMode === "solo") {
          el.status.classList.add("is-draw");
          el.status.textContent = `Game Over! Final Score: ${s1.score}`;
        } else {
          const winner = computeMatchWinner();
          if (winner === "draw") {
            el.status.classList.add("is-draw");
            el.status.textContent = `Draw! Both scored ${s1.score}`;
          } else {
            el.status.classList.add("is-win");
            const p1Name = snakeMode === "2p" ? "Player 1" : "You";
            const p2Name = snakeMode === "2p" ? "Player 2" : "Kev1n";
            el.status.textContent =
              winner === "p1"
                ? `${p1Name} win${snakeMode === "ai" ? "" : "s"} (${s1.score} - ${s2.score})!`
                : `${p2Name} wins (${s2.score} - ${s1.score})!`;
          }
        }
      } else if (paused) {
        el.pauseBtn.disabled = false;
        el.pauseBtn.textContent = "Resume";
        el.status.textContent = "Paused (press Space or Resume)";
      } else {
        el.pauseBtn.disabled = false;
        el.pauseBtn.textContent = "Pause";
        const starSnake = sim.snakes.find((s) => s.alive && s.starMs > 0);
        if (starSnake) {
          el.status.classList.add("is-win");
          const secs = Math.ceil(starSnake.starMs / 1000);
          const who =
            snakeMode === "2p"
              ? starSnake.id === "p1"
                ? "P1"
                : "P2"
              : "RAINBOW";
          el.status.textContent = `★ ${who} INVINCIBLE (${secs}s)!`;
        } else if (snakeMode === "solo") {
          el.status.textContent = "WASD or Arrow Keys to steer";
        } else if (!s1.alive && s2.alive) {
          const p2Name = snakeMode === "2p" ? "Player 2" : "Kev1n";
          el.status.textContent = `${snakeMode === "2p" ? "P1" : "You"} died! ${p2Name} still playing...`;
        } else if (s1.alive && !s2.alive) {
          const p2Name = snakeMode === "2p" ? "P2" : "Kev1n";
          el.status.textContent = `${p2Name} died! Keep eating apples!`;
        } else {
          el.status.textContent =
            snakeMode === "2p"
              ? "P1: WASD  |  P2: Arrow Keys"
              : "WASD or Arrows  |  Space: Pause";
        }
      }

      drawCanvas();
    }

    function runTick() {
      if (!sim || paused || sim.over) return;
      const result = stepSimulation(sim, snakeMode, aiDifficulty);

      if (result.starPicked.length > 0 && global.AppSound) {
        global.AppSound.playStarPickup();
      }
      if (result.chopped.length > 0 && global.AppSound) {
        global.AppSound.playChop();
      }
      if (result.ate.length > 0) playEatSound();
      if (result.died.length > 0 && !result.over) playDieSound();
      if (result.over) {
        stopLoop();
        if (result.died.length > 0) playDieSound();
        setTimeout(() => playEndSound(computeMatchWinner(), snakeMode), 160);
      }

      renderPlaying();
    }

    function startGame() {
      stopLoop();
      screen = "playing";
      paused = false;
      sim = createInitialState(snakeMode);
      renderPlaying();
      tickTimerId = setInterval(runTick, TICK_MS);
    }

    function queueDirection(snake, newDir) {
      if (!snake || !snake.alive) return;
      const lastQueued =
        snake.queue.length > 0
          ? snake.queue[snake.queue.length - 1]
          : snake.dir;
      if (newDir === lastQueued || newDir === OPPOSITE[lastQueued]) return;
      if (snake.queue.length < 2) {
        snake.queue.push(newDir);
      }
    }

    function handleKeyDown(event) {
      if (screen !== "playing" || !sim) return;

      const key = event.key;
      const lower = key.toLowerCase();

      if (key === " " || key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight") {
        event.preventDefault();
      }

      if (key === " " && !sim.over) {
        paused = !paused;
        renderPlaying();
        return;
      }

      if (paused || sim.over) return;

      const wasdMap = { w: "up", s: "down", a: "left", d: "right" };
      const arrowMap = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      };

      if (snakeMode === "2p") {
        if (wasdMap[lower]) queueDirection(sim.snakes[0], wasdMap[lower]);
        if (arrowMap[key]) queueDirection(sim.snakes[1], arrowMap[key]);
        return;
      }

      // Solo or vs Kev1n: both WASD and Arrow keys control P1
      const dir = wasdMap[lower] || arrowMap[key];
      if (dir) queueDirection(sim.snakes[0], dir);
    }

    el.modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (global.AppSound) global.AppSound.playClick();
        snakeMode = btn.dataset.snakeMode;
        renderSetup();
      });
    });

    el.diffBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (global.AppSound) global.AppSound.playClick();
        aiDifficulty = btn.dataset.snakeDiff;
        renderSetup();
      });
    });

    el.startBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playOpen();
      startGame();
    });

    el.pauseBtn.addEventListener("click", () => {
      if (!sim || sim.over) return;
      if (global.AppSound) global.AppSound.playClick();
      paused = !paused;
      renderPlaying();
    });

    el.restartBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playOpen();
      startGame();
    });

    el.changeModeBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playClick();
      stopLoop();
      screen = "setup";
      renderSetup();
    });

    document.addEventListener("keydown", handleKeyDown);
    renderSetup();

    return {
      refreshSettings() {
        if (screen === "playing") renderPlaying();
      },
      destroy() {
        stopLoop();
        document.removeEventListener("keydown", handleKeyDown);
      },
    };
  }

  global.SnakeGame = {
    mount,
    createInitialState,
    stepSimulation,
    pickKev1nDirection,
    wrapCoord,
  };
})(window);
