/**
 * Week 2: Rock Paper Scissors
 * - 3 icon buttons (Rock, Paper, Scissors) + Confirm button
 * - Mario Kart style 3-2-1-GO! countdown
 * - 1P vs Kev1n (4 fair difficulty levels) and 2P Local (Pass & Confirm)
 */
(function (global) {
  const MOVES = ["rock", "paper", "scissors"];

  const BEATS = {
    rock: "scissors",
    paper: "rock",
    scissors: "paper",
  };

  const COUNTER = {
    rock: "paper",
    paper: "scissors",
    scissors: "rock",
  };

  const MOVE_META = {
    rock: {
      label: "Rock",
      svg: `
        <svg viewBox="0 0 64 64" class="rps-icon" aria-hidden="true">
          <path
            d="M15 35 Q14 19 29 17 Q43 15 48 27 Q52 40 42 47 Q27 51 18 45 Q15 41 15 35 Z"
            fill="var(--accent-rps)"
            stroke="currentColor"
            stroke-width="3.2"
            stroke-linejoin="round"
          />
          <path
            d="M23 26 Q28 23 34 25"
            fill="none"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
            opacity="0.65"
          />
        </svg>
      `,
    },
    paper: {
      label: "Paper",
      svg: `
        <svg viewBox="0 0 64 64" class="rps-icon" aria-hidden="true">
          <path
            d="M17 13 H39 L48 22 V51 H17 Z"
            fill="var(--card-bg)"
            stroke="currentColor"
            stroke-width="3.2"
            stroke-linejoin="round"
          />
          <path
            d="M39 13 V22 H48"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linejoin="round"
          />
          <line x1="23" y1="30" x2="41" y2="30" stroke="var(--accent-pong)" stroke-width="2.8" stroke-linecap="round" />
          <line x1="23" y1="38" x2="41" y2="38" stroke="var(--accent-pong)" stroke-width="2.8" stroke-linecap="round" />
          <line x1="23" y1="45" x2="34" y2="45" stroke="var(--accent-pong)" stroke-width="2.8" stroke-linecap="round" />
        </svg>
      `,
    },
    scissors: {
      label: "Scissors",
      svg: `
        <svg viewBox="0 0 64 64" class="rps-icon" aria-hidden="true">
          <circle cx="21" cy="46" r="7.5" fill="none" stroke="var(--accent-ttt)" stroke-width="3.2" />
          <circle cx="43" cy="46" r="7.5" fill="none" stroke="var(--accent-ttt)" stroke-width="3.2" />
          <path
            d="M25 40 L44 14 M39 40 L20 14"
            stroke="currentColor"
            stroke-width="3.4"
            stroke-linecap="round"
          />
          <circle cx="32" cy="29" r="2.2" fill="currentColor" />
        </svg>
      `,
    },
  };

  const COUNTDOWN_STEP_MS = 600;

  function pickRandomMove() {
    return MOVES[Math.floor(Math.random() * MOVES.length)];
  }

  function resolveRound(p1Move, p2Move) {
    if (p1Move === p2Move) return "draw";
    return BEATS[p1Move] === p2Move ? "p1" : "p2";
  }

  function mostFrequentMove(moves) {
    const counts = { rock: 0, paper: 0, scissors: 0 };
    for (const m of moves) counts[m] += 1;
    let best = null;
    let bestCount = -1;
    let tied = false;
    for (const m of MOVES) {
      if (counts[m] > bestCount) {
        bestCount = counts[m];
        best = m;
        tied = false;
      } else if (counts[m] === bestCount) {
        tied = true;
      }
    }
    return tied ? null : best;
  }

  function predictFromMarkov(history, order) {
    if (history.length <= order) return null;
    const key = history
      .slice(history.length - order)
      .map((r) => r.p1Move)
      .join(",");

    const matches = [];
    for (let i = order; i < history.length; i += 1) {
      const sliceKey = history
        .slice(i - order, i)
        .map((r) => r.p1Move)
        .join(",");
      if (sliceKey === key) {
        matches.push(history[i].p1Move);
      }
    }
    if (matches.length === 0) return null;
    return mostFrequentMove(matches);
  }

  /**
   * Fair Kev1n AI across 4 difficulty levels (never sees current round's p1Move).
   * history entries: { p1Move, p2Move, outcome } where outcome is "p1" | "p2" | "draw".
   */
  function pickKev1nMove(history, difficulty) {
    if (difficulty === "easy") {
      // Habitual Kev1n: ~65% predictable cycle (rock -> paper -> scissors)
      if (Math.random() < 0.65) {
        if (history.length === 0) return "rock";
        const lastAi = history[history.length - 1].p2Move;
        const nextIdx = (MOVES.indexOf(lastAi) + 1) % MOVES.length;
        return MOVES[nextIdx];
      }
      return pickRandomMove();
    }

    if (difficulty === "medium") {
      // Fair 1/3 random
      return pickRandomMove();
    }

    if (difficulty === "hard") {
      // Pattern-Reader: Win-Stay / Lose-Shift + player favorite move (~65% exploit)
      if (history.length < 2 || Math.random() >= 0.65) {
        return pickRandomMove();
      }

      const last = history[history.length - 1];
      let predicted = null;

      if (last.outcome === "p1") {
        // Humans often repeat a winning move
        predicted = last.p1Move;
      } else if (last.outcome === "p2") {
        // Humans often switch to what would beat Kev1n's last move
        predicted = COUNTER[last.p2Move];
      } else {
        predicted = mostFrequentMove(history.map((r) => r.p1Move));
      }

      return predicted ? COUNTER[predicted] : pickRandomMove();
    }

    // "difficult" (Option A: Fair Mind-Reader)
    if (history.length < 2) {
      return pickRandomMove();
    }

    // Anti-bait check: if Kev1n lost the last 2 rounds, mix in Nash random half the time
    const recent = history.slice(-2);
    if (recent.length === 2 && recent.every((r) => r.outcome === "p1")) {
      if (Math.random() < 0.5) return pickRandomMove();
    }

    // Try Order-2 Markov -> Order-1 Markov -> Outcome-conditioned -> Frequency
    let predicted =
      predictFromMarkov(history, 2) || predictFromMarkov(history, 1);

    if (!predicted) {
      const lastOutcome = history[history.length - 1].outcome;
      const followUps = [];
      for (let i = 1; i < history.length; i += 1) {
        if (history[i - 1].outcome === lastOutcome) {
          followUps.push(history[i].p1Move);
        }
      }
      predicted = mostFrequentMove(followUps);
    }

    if (!predicted) {
      predicted = mostFrequentMove(history.map((r) => r.p1Move));
    }

    // Small 15% unpredictability so Mind-Reader isn't deterministically exploitable
    if (!predicted || Math.random() < 0.15) {
      return pickRandomMove();
    }
    return COUNTER[predicted];
  }

  function playResultSound(outcome, mode) {
    if (!global.AppSound) return;
    if (outcome === "draw") {
      global.AppSound.playTone(392, 110, "triangle", 0.04);
      return;
    }
    if (mode === "1p" && outcome === "p2") {
      global.AppSound.playTone(262, 100, "sawtooth", 0.032);
      setTimeout(() => global.AppSound.playTone(196, 150, "sawtooth", 0.032), 100);
      return;
    }
    global.AppSound.playTone(587, 85, "triangle", 0.042);
    setTimeout(() => global.AppSound.playTone(784, 140, "triangle", 0.042), 85);
  }

  function mount(container, getSettings) {
    const scores = { p1: 0, p2: 0, draws: 0 };
    const history = [];
    let phase = "p1-pick"; // "p1-pick" | "p2-pick" | "countdown" | "reveal"
    let pendingChoice = null;
    let p1Choice = null;
    let p2Choice = null;
    let countdownValue = null;
    let lastOutcome = null;
    let timers = [];

    container.innerHTML = `
      <div class="rps-root">
        <div class="ttt-scoreboard" aria-label="Scoreboard">
          <div class="ttt-score-box ttt-score-box--x">
            <span id="rps-label-p1" class="ttt-score-label">You</span>
            <strong id="rps-score-p1" class="ttt-score-val">0</strong>
          </div>
          <div class="ttt-score-box">
            <span class="ttt-score-label">Draws</span>
            <strong id="rps-score-draws" class="ttt-score-val">0</strong>
          </div>
          <div class="ttt-score-box ttt-score-box--o">
            <span id="rps-label-p2" class="ttt-score-label">Kev1n</span>
            <strong id="rps-score-p2" class="ttt-score-val">0</strong>
          </div>
        </div>

        <div id="rps-status" class="ttt-status" aria-live="polite"></div>

        <div class="rps-arena" aria-label="Match arena">
          <div id="rps-slot-p1" class="rps-fighter">
            <span id="rps-fighter-p1-name" class="rps-fighter-name">You</span>
            <div id="rps-fighter-p1-art" class="rps-fighter-art">?</div>
            <span id="rps-fighter-p1-move" class="rps-fighter-move">Waiting</span>
          </div>

          <div id="rps-center-badge" class="rps-center-badge">VS</div>

          <div id="rps-slot-p2" class="rps-fighter">
            <span id="rps-fighter-p2-name" class="rps-fighter-name">Kev1n</span>
            <div id="rps-fighter-p2-art" class="rps-fighter-art">?</div>
            <span id="rps-fighter-p2-move" class="rps-fighter-move">Waiting</span>
          </div>
        </div>

        <div id="rps-choices" class="rps-choices" role="group" aria-label="Choose Rock, Paper, or Scissors">
          ${MOVES.map(
            (move) => `
              <button class="rps-choice-btn" type="button" data-rps-move="${move}">
                ${MOVE_META[move].svg}
                <span class="rps-choice-label">${MOVE_META[move].label}</span>
              </button>
            `
          ).join("")}
        </div>

        <div class="rps-footer">
          <button id="rps-confirm-btn" class="btn-primary rps-confirm-btn" type="button" hidden>
            Confirm Choice
          </button>
          <div id="rps-round-actions" class="ttt-actions" hidden>
            <button id="rps-next-round" class="btn-primary" type="button">Next Round</button>
            <button id="rps-reset-score" class="btn-secondary" type="button">Reset Score</button>
          </div>
        </div>
      </div>
    `;

    const el = {
      labelP1: container.querySelector("#rps-label-p1"),
      labelP2: container.querySelector("#rps-label-p2"),
      scoreP1: container.querySelector("#rps-score-p1"),
      scoreP2: container.querySelector("#rps-score-p2"),
      scoreDraws: container.querySelector("#rps-score-draws"),
      status: container.querySelector("#rps-status"),
      slotP1: container.querySelector("#rps-slot-p1"),
      slotP2: container.querySelector("#rps-slot-p2"),
      fighterP1Name: container.querySelector("#rps-fighter-p1-name"),
      fighterP2Name: container.querySelector("#rps-fighter-p2-name"),
      fighterP1Art: container.querySelector("#rps-fighter-p1-art"),
      fighterP2Art: container.querySelector("#rps-fighter-p2-art"),
      fighterP1Move: container.querySelector("#rps-fighter-p1-move"),
      fighterP2Move: container.querySelector("#rps-fighter-p2-move"),
      centerBadge: container.querySelector("#rps-center-badge"),
      choiceBtns: Array.from(container.querySelectorAll("[data-rps-move]")),
      confirmBtn: container.querySelector("#rps-confirm-btn"),
      roundActions: container.querySelector("#rps-round-actions"),
      nextRoundBtn: container.querySelector("#rps-next-round"),
      resetScoreBtn: container.querySelector("#rps-reset-score"),
    };

    function clearTimers() {
      timers.forEach((id) => clearTimeout(id));
      timers = [];
    }

    function scheduleTimer(fn, ms) {
      const id = setTimeout(fn, ms);
      timers.push(id);
    }

    function renderFighter(artEl, moveEl, slotEl, stateKind, moveKey, isWinner) {
      slotEl.classList.remove("is-winner", "is-locked");
      if (isWinner) slotEl.classList.add("is-winner");

      if (stateKind === "revealed" && moveKey) {
        artEl.innerHTML = MOVE_META[moveKey].svg;
        moveEl.textContent = MOVE_META[moveKey].label;
        return;
      }

      if (stateKind === "locked") {
        slotEl.classList.add("is-locked");
        artEl.textContent = "✓";
        moveEl.textContent = "Locked in";
        return;
      }

      artEl.textContent = "?";
      moveEl.textContent = stateKind === "thinking" ? "Ready" : "Waiting";
    }

    function render() {
      const { mode } = getSettings();
      const p1Name = mode === "2p" ? "Player 1" : "You";
      const p2Name = mode === "2p" ? "Player 2" : "Kev1n";

      el.labelP1.textContent = mode === "2p" ? "P1" : "You";
      el.labelP2.textContent = mode === "2p" ? "P2" : "Kev1n";
      el.fighterP1Name.textContent = p1Name;
      el.fighterP2Name.textContent = p2Name;

      el.scoreP1.textContent = String(scores.p1);
      el.scoreP2.textContent = String(scores.p2);
      el.scoreDraws.textContent = String(scores.draws);

      // Status banner
      el.status.classList.remove("is-win", "is-draw");
      if (phase === "p1-pick") {
        el.status.textContent = pendingChoice
          ? `${p1Name}: Press Confirm to lock in`
          : `${p1Name}: Pick Rock, Paper, or Scissors`;
      } else if (phase === "p2-pick") {
        el.status.textContent = pendingChoice
          ? "Player 2: Press Confirm to start!"
          : "P1 locked! Player 2: Pick secretly";
      } else if (phase === "countdown") {
        el.status.textContent = `Get ready... ${countdownValue}`;
      } else if (phase === "reveal") {
        if (lastOutcome === "draw") {
          el.status.classList.add("is-draw");
          el.status.textContent = "It's a draw!";
        } else {
          el.status.classList.add("is-win");
          el.status.textContent =
            lastOutcome === "p1" ? `${p1Name} win${mode === "1p" ? "" : "s"}!` : `${p2Name} wins!`;
        }
      }

      // Arena fighters
      if (phase === "reveal") {
        renderFighter(el.fighterP1Art, el.fighterP1Move, el.slotP1, "revealed", p1Choice, lastOutcome === "p1");
        renderFighter(el.fighterP2Art, el.fighterP2Move, el.slotP2, "revealed", p2Choice, lastOutcome === "p2");
        el.centerBadge.textContent = "GO!";
        el.centerBadge.classList.add("is-counting");
      } else if (phase === "countdown") {
        renderFighter(el.fighterP1Art, el.fighterP1Move, el.slotP1, "locked", null, false);
        renderFighter(el.fighterP2Art, el.fighterP2Move, el.slotP2, mode === "2p" ? "locked" : "thinking", null, false);
        el.centerBadge.textContent = String(countdownValue);
        el.centerBadge.classList.add("is-counting");
      } else if (phase === "p2-pick") {
        renderFighter(el.fighterP1Art, el.fighterP1Move, el.slotP1, "locked", null, false);
        renderFighter(el.fighterP2Art, el.fighterP2Move, el.slotP2, pendingChoice ? "locked" : "waiting", null, false);
        el.centerBadge.textContent = "VS";
        el.centerBadge.classList.remove("is-counting");
      } else {
        renderFighter(el.fighterP1Art, el.fighterP1Move, el.slotP1, pendingChoice ? "locked" : "waiting", null, false);
        renderFighter(el.fighterP2Art, el.fighterP2Move, el.slotP2, "waiting", null, false);
        el.centerBadge.textContent = "VS";
        el.centerBadge.classList.remove("is-counting");
      }

      // Choice buttons
      const pickingActive = phase === "p1-pick" || phase === "p2-pick";
      el.choiceBtns.forEach((btn) => {
        const move = btn.dataset.rpsMove;
        btn.disabled = !pickingActive;
        btn.classList.toggle("is-selected", pickingActive && pendingChoice === move);
      });

      // Confirm button vs Next Round / Reset controls
      el.confirmBtn.hidden = !(pickingActive && pendingChoice !== null);
      if (!el.confirmBtn.hidden) {
        el.confirmBtn.textContent =
          mode === "2p" && phase === "p1-pick"
            ? "Confirm P1 Choice"
            : mode === "2p" && phase === "p2-pick"
              ? "Confirm P2 & Countdown"
              : "Confirm Choice";
      }

      el.roundActions.hidden = phase !== "reveal";
    }

    function finishRound() {
      const { mode, difficulty } = getSettings();
      if (mode === "1p") {
        p2Choice = pickKev1nMove(history, difficulty);
      }

      lastOutcome = resolveRound(p1Choice, p2Choice);
      if (lastOutcome === "p1") scores.p1 += 1;
      else if (lastOutcome === "p2") scores.p2 += 1;
      else scores.draws += 1;

      if (mode === "1p") {
        history.push({ p1Move: p1Choice, p2Move: p2Choice, outcome: lastOutcome });
      }

      phase = "reveal";
      if (global.AppSound) {
        global.AppSound.playCountdownStep("go");
        scheduleTimer(() => playResultSound(lastOutcome, mode), 260);
      }
      render();
    }

    function startCountdown() {
      clearTimers();
      phase = "countdown";
      countdownValue = 3;
      if (global.AppSound) global.AppSound.playCountdownStep(3);
      render();

      scheduleTimer(() => {
        countdownValue = 2;
        if (global.AppSound) global.AppSound.playCountdownStep(2);
        render();
      }, COUNTDOWN_STEP_MS);

      scheduleTimer(() => {
        countdownValue = 1;
        if (global.AppSound) global.AppSound.playCountdownStep(1);
        render();
      }, COUNTDOWN_STEP_MS * 2);

      scheduleTimer(() => {
        finishRound();
      }, COUNTDOWN_STEP_MS * 3);
    }

    function handleChoiceClick(move) {
      if (phase !== "p1-pick" && phase !== "p2-pick") return;
      if (global.AppSound) global.AppSound.playClick();
      pendingChoice = move;
      render();
    }

    function handleConfirm() {
      if (!pendingChoice) return;
      const { mode } = getSettings();

      if (phase === "p1-pick") {
        p1Choice = pendingChoice;
        pendingChoice = null;

        if (mode === "2p") {
          if (global.AppSound) global.AppSound.playOpen();
          phase = "p2-pick";
          render();
          return;
        }

        startCountdown();
        return;
      }

      if (phase === "p2-pick") {
        p2Choice = pendingChoice;
        pendingChoice = null;
        startCountdown();
      }
    }

    function startNewRound() {
      clearTimers();
      phase = "p1-pick";
      pendingChoice = null;
      p1Choice = null;
      p2Choice = null;
      countdownValue = null;
      lastOutcome = null;
      render();
    }

    function resetAll() {
      scores.p1 = 0;
      scores.p2 = 0;
      scores.draws = 0;
      history.length = 0;
      startNewRound();
    }

    el.choiceBtns.forEach((btn) => {
      btn.addEventListener("click", () => handleChoiceClick(btn.dataset.rpsMove));
    });

    el.confirmBtn.addEventListener("click", handleConfirm);

    el.nextRoundBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playClick();
      startNewRound();
    });

    el.resetScoreBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playClick();
      resetAll();
    });

    let lastMode = getSettings().mode;
    startNewRound();

    return {
      refreshSettings() {
        const currentMode = getSettings().mode;
        if (currentMode !== lastMode) {
          lastMode = currentMode;
          startNewRound();
          return;
        }
        render();
      },
      destroy() {
        clearTimers();
      },
    };
  }

  global.RPSGame = {
    mount,
    pickKev1nMove,
    resolveRound,
  };
})(window);
