/**
 * Week 1: Tic-Tac-Toe with 1P (vs Kev1n AI across 4 difficulties) and 2P Local.
 */
(function (global) {
  const WIN_LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  const AI_DELAY_MS = 350;
  const BASE_CHAOS_PATTERN = ["X", "O", "O", "X", null, "X", "O", "O", "X"];

  function rotate90(b) {
    const map = [6, 3, 0, 7, 4, 1, 8, 5, 2];
    return map.map((idx) => b[idx]);
  }

  function flipHorizontal(b) {
    const map = [2, 1, 0, 5, 4, 3, 8, 7, 6];
    return map.map((idx) => b[idx]);
  }

  function swapMarks(b) {
    return b.map((cell) => (cell === "X" ? "O" : cell === "O" ? "X" : null));
  }

  function serializeBoard(b) {
    return b.map((cell) => cell || "_").join("");
  }

  const CHAOS_PATTERN_SET = (() => {
    const set = new Set();
    let cur = BASE_CHAOS_PATTERN.slice();
    for (let r = 0; r < 4; r += 1) {
      set.add(serializeBoard(cur));
      set.add(serializeBoard(swapMarks(cur)));
      const flipped = flipHorizontal(cur);
      set.add(serializeBoard(flipped));
      set.add(serializeBoard(swapMarks(flipped)));
      cur = rotate90(cur);
    }
    return set;
  })();

  function matchesChaosPattern(board) {
    return CHAOS_PATTERN_SET.has(serializeBoard(board));
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function hasBothWinners(board) {
    let xWon = false;
    let oWon = false;
    for (const [a, b, c] of WIN_LINES) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        if (board[a] === "X") xWon = true;
        if (board[a] === "O") oWon = true;
      }
    }
    return xWon && oWon;
  }

  /**
   * Kick out 2-5 pieces (keeping 3-6) and scatter remaining pieces randomly.
   * Ensures at most one player has a 3-in-a-row line after settling.
   */
  function scrambleChaosBoard(sourceBoard) {
    const pieces = sourceBoard.filter((c) => c !== null);
    const keepCount = 3 + Math.floor(Math.random() * 4); // 3..6 pieces

    for (let attempt = 0; attempt < 25; attempt += 1) {
      const chosenPieces = shuffleArray(pieces).slice(0, keepCount);
      const slots = shuffleArray([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, keepCount);
      const next = Array(9).fill(null);
      for (let i = 0; i < keepCount; i += 1) {
        next[slots[i]] = chosenPieces[i];
      }
      if (!hasBothWinners(next) && serializeBoard(next) !== serializeBoard(sourceBoard)) {
        return next;
      }
    }

    // Safe deterministic fallback if random rolls collided
    return [pieces[0], null, pieces[1], null, pieces[2], null, null, pieces[3], null];
  }

  function getOpenCells(board) {
    const open = [];
    for (let i = 0; i < board.length; i += 1) {
      if (board[i] === null) open.push(i);
    }
    return open;
  }

  function findWinner(board) {
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line };
      }
    }
    return null;
  }

  function findWinningMove(board, mark) {
    for (const idx of getOpenCells(board)) {
      board[idx] = mark;
      const won = findWinner(board)?.winner === mark;
      board[idx] = null;
      if (won) return idx;
    }
    return null;
  }

  function pickRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function minimax(board, depth, isMaximizing, aiMark, humanMark) {
    const result = findWinner(board);
    if (result) {
      return result.winner === aiMark ? 10 - depth : depth - 10;
    }
    const open = getOpenCells(board);
    if (open.length === 0) return 0;

    if (isMaximizing) {
      let best = -Infinity;
      for (const idx of open) {
        board[idx] = aiMark;
        const score = minimax(board, depth + 1, false, aiMark, humanMark);
        board[idx] = null;
        if (score > best) best = score;
      }
      return best;
    }

    let best = Infinity;
    for (const idx of open) {
      board[idx] = humanMark;
      const score = minimax(board, depth + 1, true, aiMark, humanMark);
      board[idx] = null;
      if (score < best) best = score;
    }
    return best;
  }

  function pickMinimaxMove(board, aiMark, humanMark) {
    const open = getOpenCells(board);
    if (open.length === 9) {
      // Corner or center openings are all optimal and keep first moves varied
      return pickRandom([0, 2, 4, 6, 8]);
    }

    let bestScore = -Infinity;
    let bestMoves = [];
    for (const idx of open) {
      board[idx] = aiMark;
      const score = minimax(board, 0, false, aiMark, humanMark);
      board[idx] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }
    return pickRandom(bestMoves);
  }

  function pickHeuristicMove(board) {
    const open = getOpenCells(board);
    if (board[4] === null) return 4;
    const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
    if (corners.length > 0) return pickRandom(corners);
    return pickRandom(open);
  }

  function pickKev1nMove(board, aiMark, humanMark, difficulty) {
    const open = getOpenCells(board);
    if (open.length === 0) return null;

    if (difficulty === "easy") {
      // 80% random, 20% notices an immediate win; never intentionally blocks
      if (Math.random() < 0.2) {
        const win = findWinningMove(board, aiMark);
        if (win !== null) return win;
      }
      return pickRandom(open);
    }

    if (difficulty === "medium") {
      // Always takes an immediate win; blocks human's immediate threat ~60% of the time
      const win = findWinningMove(board, aiMark);
      if (win !== null) return win;

      if (Math.random() < 0.6) {
        const block = findWinningMove(board, humanMark);
        if (block !== null) return block;
      }
      return pickRandom(open);
    }

    if (difficulty === "hard") {
      // Always wins or blocks immediate threats; plays Minimax ~80% of the time
      const win = findWinningMove(board, aiMark);
      if (win !== null) return win;

      const block = findWinningMove(board, humanMark);
      if (block !== null) return block;

      if (Math.random() < 0.8) {
        return pickMinimaxMove(board, aiMark, humanMark);
      }
      return pickHeuristicMove(board);
    }

    // "difficult": full optimal Minimax
    return pickMinimaxMove(board, aiMark, humanMark);
  }

  function playOutcomeSound(winner, mode) {
    if (!global.AppSound) return;
    if (!winner) {
      global.AppSound.playTone(330, 120, "triangle", 0.04);
      return;
    }
    if (mode === "1p" && winner === "O") {
      // Kev1n won
      global.AppSound.playTone(260, 110, "sawtooth", 0.035);
      setTimeout(() => global.AppSound.playTone(196, 170, "sawtooth", 0.035), 110);
      return;
    }
    // Player 1 or Player 2 win fanfare
    global.AppSound.playTone(523, 85, "triangle", 0.045);
    setTimeout(() => global.AppSound.playTone(659, 85, "triangle", 0.045), 85);
    setTimeout(() => global.AppSound.playTone(784, 150, "triangle", 0.045), 170);
  }

  function mount(container, getSettings) {
    let board = Array(9).fill(null);
    let startingMark = "X";
    let currentTurn = "X";
    let roundOver = false;
    let winningLine = [];
    let aiThinking = false;
    let aiTimerId = null;
    let chaosTriggered = false;
    let chaosActive = false;
    let chaosSettled = false;
    let chaosWin = false;
    let chaosTimers = [];
    const scores = { X: 0, O: 0, draws: 0 };

    container.innerHTML = `
      <div class="ttt-root">
        <div class="ttt-scoreboard" aria-label="Scoreboard">
          <div class="ttt-score-box ttt-score-box--x">
            <span id="ttt-label-x" class="ttt-score-label">You (X)</span>
            <strong id="ttt-score-x" class="ttt-score-val">0</strong>
          </div>
          <div class="ttt-score-box">
            <span class="ttt-score-label">Draws</span>
            <strong id="ttt-score-draws" class="ttt-score-val">0</strong>
          </div>
          <div class="ttt-score-box ttt-score-box--o">
            <span id="ttt-label-o" class="ttt-score-label">Kev1n (O)</span>
            <strong id="ttt-score-o" class="ttt-score-val">0</strong>
          </div>
        </div>

        <div id="ttt-status" class="ttt-status" aria-live="polite"></div>

        <div id="ttt-board" class="ttt-board" role="grid" aria-label="Tic-Tac-Toe board"></div>

        <div class="ttt-actions">
          <button id="ttt-new-round" class="btn-primary" type="button">New Round</button>
          <button id="ttt-reset-score" class="btn-secondary" type="button">Reset Score</button>
        </div>
      </div>
    `;

    const el = {
      labelX: container.querySelector("#ttt-label-x"),
      labelO: container.querySelector("#ttt-label-o"),
      scoreX: container.querySelector("#ttt-score-x"),
      scoreO: container.querySelector("#ttt-score-o"),
      scoreDraws: container.querySelector("#ttt-score-draws"),
      status: container.querySelector("#ttt-status"),
      board: container.querySelector("#ttt-board"),
      newRoundBtn: container.querySelector("#ttt-new-round"),
      resetScoreBtn: container.querySelector("#ttt-reset-score"),
    };

    const cells = [];
    for (let i = 0; i < 9; i += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ttt-cell";
      btn.dataset.index = String(i);
      btn.setAttribute("aria-label", `Square ${i + 1}`);
      btn.addEventListener("click", () => handleCellClick(i));
      el.board.appendChild(btn);
      cells.push(btn);
    }

    function clearAiTimer() {
      if (aiTimerId !== null) {
        clearTimeout(aiTimerId);
        aiTimerId = null;
      }
      aiThinking = false;
    }

    function clearChaosTimers() {
      chaosTimers.forEach((id) => clearTimeout(id));
      chaosTimers = [];
      chaosActive = false;
    }

    function getPlayerName(mark, mode) {
      if (mode === "2p") {
        return mark === "X" ? "Player 1 (X)" : "Player 2 (O)";
      }
      return mark === "X" ? "You (X)" : "Kev1n (O)";
    }

    function updateStatusText(winner) {
      const { mode } = getSettings();
      el.status.classList.remove("is-win", "is-draw", "is-chaos");

      if (chaosActive) {
        el.status.classList.add("is-chaos");
        el.status.textContent = "WHOA!! THE BOARD LOST ITS MIND!";
        return;
      }

      if (winner) {
        el.status.classList.add("is-win");
        const prefix = chaosWin ? "CHAOS WIN! " : "";
        if (mode === "1p") {
          el.status.textContent = `${prefix}${winner === "X" ? "You win!" : "Kev1n wins!"}`;
        } else {
          el.status.textContent = `${prefix}${winner === "X" ? "Player 1 wins!" : "Player 2 wins!"}`;
        }
        return;
      }

      if (roundOver) {
        el.status.classList.add("is-draw");
        el.status.textContent = "It's a draw!";
        return;
      }

      if (mode === "1p" && currentTurn === "O") {
        el.status.textContent = "Kev1n is thinking...";
        return;
      }

      const prefix = chaosSettled ? "Board scrambled! " : "";
      el.status.textContent = `${prefix}${getPlayerName(currentTurn, mode)}'s turn`;
    }

    function render(winner = null) {
      const { mode } = getSettings();
      el.labelX.textContent = mode === "2p" ? "P1 (X)" : "You (X)";
      el.labelO.textContent = mode === "2p" ? "P2 (O)" : "Kev1n (O)";
      el.scoreX.textContent = String(scores.X);
      el.scoreO.textContent = String(scores.O);
      el.scoreDraws.textContent = String(scores.draws);

      cells.forEach((cell, idx) => {
        const mark = board[idx];
        cell.textContent = mark || "";
        cell.classList.toggle("is-x", mark === "X");
        cell.classList.toggle("is-o", mark === "O");
        cell.classList.toggle("is-winning", winningLine.includes(idx));
        cell.disabled = Boolean(mark) || roundOver || aiThinking || chaosActive;
        cell.setAttribute(
          "aria-label",
          mark ? `Square ${idx + 1}, ${mark}` : `Square ${idx + 1}, empty`
        );
      });

      updateStatusText(winner);
    }

    function triggerChaosEasterEgg() {
      clearAiTimer();
      clearChaosTimers();
      chaosTriggered = true;
      chaosActive = true;

      const snapshotBoard = board.slice();
      el.board.classList.remove("is-messed-up");
      el.board.classList.add("is-chaos");
      render();

      const steps = 8;
      const stepMs = 180;

      for (let step = 0; step < steps; step += 1) {
        const id = setTimeout(() => {
          if (!chaosActive) return;
          if (global.AppSound) global.AppSound.playChaosStep(step);

          // Flash shifting and disappearing pieces mid-spin
          const pieces = shuffleArray(snapshotBoard.filter((c) => c !== null));
          const tempCount = Math.max(3, 8 - Math.floor(step / 2));
          const slots = shuffleArray([0, 1, 2, 3, 4, 5, 6, 7, 8]);
          const tempBoard = Array(9).fill(null);
          for (let i = 0; i < tempCount; i += 1) {
            tempBoard[slots[i]] = pieces[i];
          }
          board = tempBoard;
          render();

          cells.forEach((cell, idx) => {
            const dx = Math.round((Math.random() - 0.5) * 26);
            const dy = Math.round((Math.random() - 0.5) * 26);
            const rot = Math.round((Math.random() - 0.5) * 44);
            cell.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
            cell.classList.toggle("is-ejected", tempBoard[idx] === null);
          });
        }, step * stepMs);
        chaosTimers.push(id);
      }

      const settleId = setTimeout(() => {
        clearChaosTimers();
        el.board.classList.remove("is-chaos");
        el.board.classList.add("is-messed-up");
        cells.forEach((cell) => {
          cell.style.transform = "";
          cell.classList.remove("is-ejected");
        });

        board = scrambleChaosBoard(snapshotBoard);
        const result = findWinner(board);
        if (result) {
          roundOver = true;
          chaosWin = true;
          winningLine = result.line;
          scores[result.winner] += 1;
          render(result.winner);
          playOutcomeSound(result.winner, getSettings().mode);
          return;
        }

        chaosSettled = true;
        render();
        maybeTriggerAi();
      }, steps * stepMs + 210);
      chaosTimers.push(settleId);
    }

    function placeMark(index, mark) {
      board[index] = mark;

      if (global.AppSound) {
        global.AppSound.playMarkSound(mark);
      }

      const result = findWinner(board);
      if (result) {
        roundOver = true;
        winningLine = result.line;
        scores[result.winner] += 1;
        render(result.winner);
        playOutcomeSound(result.winner, getSettings().mode);
        return;
      }

      if (getOpenCells(board).length === 0) {
        roundOver = true;
        scores.draws += 1;
        render(null);
        playOutcomeSound(null, getSettings().mode);
        return;
      }

      currentTurn = mark === "X" ? "O" : "X";

      if (!chaosTriggered && matchesChaosPattern(board)) {
        triggerChaosEasterEgg();
        return;
      }

      render();
      maybeTriggerAi();
    }

    function maybeTriggerAi() {
      const { mode, difficulty } = getSettings();
      if (roundOver || chaosActive || mode !== "1p" || currentTurn !== "O") return;

      aiThinking = true;
      render();

      aiTimerId = setTimeout(() => {
        aiTimerId = null;
        aiThinking = false;
        if (roundOver || chaosActive || getSettings().mode !== "1p" || currentTurn !== "O") {
          render();
          return;
        }
        const move = pickKev1nMove(board, "O", "X", difficulty);
        if (move !== null) {
          placeMark(move, "O");
        }
      }, AI_DELAY_MS);
    }

    function handleCellClick(index) {
      if (roundOver || aiThinking || chaosActive || board[index] !== null) return;
      const { mode } = getSettings();
      if (mode === "1p" && currentTurn === "O") return;
      placeMark(index, currentTurn);
    }

    function startRound(alternateStarter) {
      clearAiTimer();
      clearChaosTimers();
      if (alternateStarter) {
        startingMark = startingMark === "X" ? "O" : "X";
      }
      board = Array(9).fill(null);
      currentTurn = startingMark;
      roundOver = false;
      winningLine = [];
      chaosTriggered = false;
      chaosSettled = false;
      chaosWin = false;
      el.board.classList.remove("is-chaos", "is-messed-up");
      cells.forEach((cell) => {
        cell.style.transform = "";
        cell.classList.remove("is-ejected");
      });
      render();
      maybeTriggerAi();
    }

    function resetAll() {
      scores.X = 0;
      scores.O = 0;
      scores.draws = 0;
      startingMark = "X";
      startRound(false);
    }

    el.newRoundBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playClick();
      startRound(true);
    });

    el.resetScoreBtn.addEventListener("click", () => {
      if (global.AppSound) global.AppSound.playClick();
      resetAll();
    });

    startRound(false);

    return {
      refreshSettings() {
        const { mode } = getSettings();
        if (mode === "2p" && aiThinking) {
          clearAiTimer();
        }
        render(findWinner(board)?.winner || null);
        maybeTriggerAi();
      },
      destroy() {
        clearAiTimer();
        clearChaosTimers();
      },
    };
  }

  global.TicTacToeGame = {
    mount,
    pickKev1nMove,
    findWinner,
    matchesChaosPattern,
    scrambleChaosBoard,
  };
})(window);
