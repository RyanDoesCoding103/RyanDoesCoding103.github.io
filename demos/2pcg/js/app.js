(function () {
  const GAMES = {
    snake: {
      title: "Snake",
      week: "Week 3",
      desc: "Classic arcade Snake. Eat apples to grow and avoid walls or collisions.",
      controls1p: "Arrow Keys or WASD to steer against Kev1n",
      controls2p: "P1: WASD  |  P2: Arrow Keys",
    },
    rps: {
      title: "Rock Paper Scissors",
      week: "Week 2",
      desc: "Quick best-of rounds of Rock, Paper, Scissors with instant score tracking.",
      controls1p: "Pick Rock, Paper, or Scissors vs Kev1n",
      controls2p: "P1: A / S / D  |  P2: J / K / L (or click)",
    },
    pong: {
      title: "Pong",
      week: "Week 4",
      desc: "Fast-paced paddle rally. Deflect the ball past your opponent to score.",
      controls1p: "W / S or Up / Down vs Kev1n AI paddle",
      controls2p: "P1: W / S  |  P2: Up / Down Arrows",
    },
    tictactoe: {
      title: "Tic-Tac-Toe",
      week: "Week 1",
      desc: "Classic 3x3 grid duel. Line up three marks before your opponent does.",
      controls1p: "Click any open square to challenge Kev1n",
      controls2p: "Take turns clicking X and O on the grid",
    },
  };

  let state = { ...window.AppStorage.DEFAULT_SETTINGS };
  let activeGameKey = null;
  let activeGameInstance = null;

  const el = {
    homeView: document.getElementById("home-view"),
    gameView: document.getElementById("game-view"),
    themeToggle: document.getElementById("theme-toggle"),
    settingsBtn: document.getElementById("settings-btn"),
    rulesBtn: document.getElementById("rules-btn"),
    modeBanner: document.getElementById("mode-banner"),
    modeSummaryText: document.getElementById("mode-summary-text"),
    backBtn: document.getElementById("back-btn"),
    gameViewTitle: document.getElementById("game-view-title"),
    gameViewModePill: document.getElementById("game-view-mode-pill"),
    gamePlaceholder: document.getElementById("game-placeholder"),
    gameMount: document.getElementById("game-mount"),
    placeholderBadge: document.getElementById("placeholder-badge"),
    placeholderHeading: document.getElementById("placeholder-heading"),
    placeholderDesc: document.getElementById("placeholder-desc"),
    placeholderControls: document.getElementById("placeholder-controls"),
    placeholderSettingsBtn: document.getElementById("placeholder-settings-btn"),
    placeholderRulesBtn: document.getElementById("placeholder-rules-btn"),
    settingsModal: document.getElementById("settings-modal"),
    rulesModal: document.getElementById("rules-modal"),
    difficultyGroup: document.getElementById("difficulty-group"),
  };

  function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function formatModeSummary() {
    if (state.mode === "2p") {
      return "2P Local (Pass & Play / Same Keyboard)";
    }
    return `1P vs Kev1n (${capitalize(state.difficulty)})`;
  }

  function formatModePill() {
    if (state.mode === "2p") {
      return "2P Local";
    }
    return `1P • ${capitalize(state.difficulty)}`;
  }

  function renderSettingsUI() {
    document.documentElement.dataset.theme = state.theme;
    window.AppSound.setEnabled(state.sound);
    el.modeSummaryText.textContent = formatModeSummary();

    // Toggle active buttons inside Settings modal
    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.mode === state.mode);
    });

    document.querySelectorAll("[data-difficulty]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.difficulty === state.difficulty);
    });

    document.querySelectorAll("[data-sound]").forEach((btn) => {
      const isSoundOn = btn.dataset.sound === "on";
      btn.classList.toggle("is-active", isSoundOn === Boolean(state.sound));
    });

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.themeChoice === state.theme);
    });

    el.difficultyGroup.classList.toggle("is-disabled", state.mode === "2p");

    if (activeGameKey) {
      el.gameViewModePill.textContent = formatModePill();
      if (activeGameInstance && typeof activeGameInstance.refreshSettings === "function") {
        activeGameInstance.refreshSettings();
      } else {
        renderGamePlaceholder(activeGameKey);
      }
    }
  }

  function renderGamePlaceholder(gameKey) {
    const game = GAMES[gameKey];
    if (!game) return;

    el.gameViewTitle.textContent = game.title;
    el.gameViewModePill.textContent = formatModePill();
    el.placeholderBadge.textContent = `${game.week} Placeholder`;
    el.placeholderHeading.textContent = `${game.title} is queued for ${game.week}`;
    el.placeholderDesc.textContent = game.desc;
    el.placeholderControls.textContent =
      state.mode === "2p" ? game.controls2p : game.controls1p;
  }

  function destroyActiveGame() {
    if (activeGameInstance && typeof activeGameInstance.destroy === "function") {
      activeGameInstance.destroy();
    }
    activeGameInstance = null;
    el.gameMount.innerHTML = "";
  }

  function openGame(gameKey) {
    const game = GAMES[gameKey];
    if (!game) return;

    destroyActiveGame();
    activeGameKey = gameKey;
    el.gameViewTitle.textContent = game.title;
    el.gameViewModePill.textContent = formatModePill();

    const gameModules = {
      tictactoe: window.TicTacToeGame,
      rps: window.RPSGame,
      snake: window.SnakeGame,
      pong: window.PongGame,
    };
    const gameModule = gameModules[gameKey];

    if (gameModule) {
      el.gamePlaceholder.hidden = true;
      el.gameMount.hidden = false;
      activeGameInstance = gameModule.mount(el.gameMount, () => state, {
        setModeLabel: (text) => {
          el.gameViewModePill.textContent = text;
        },
      });
    } else {
      el.gameMount.hidden = true;
      el.gamePlaceholder.hidden = false;
      renderGamePlaceholder(gameKey);
    }

    el.homeView.classList.remove("active");
    el.homeView.hidden = true;
    el.gameView.hidden = false;
    el.gameView.classList.add("active");
  }

  function goHome() {
    destroyActiveGame();
    activeGameKey = null;
    el.gameView.classList.remove("active");
    el.gameView.hidden = true;
    el.homeView.hidden = false;
    el.homeView.classList.add("active");
  }

  function openModal(modal) {
    modal.hidden = false;
  }

  function closeModal(modal) {
    modal.hidden = true;
  }

  async function updateSettings(partial) {
    state = await window.AppStorage.saveSettings({ ...state, ...partial });
    renderSettingsUI();
  }

  function bindEvents() {
    // Top bar controls
    el.themeToggle.addEventListener("click", () => {
      window.AppSound.playClick();
      updateSettings({ theme: state.theme === "light" ? "dark" : "light" });
    });

    el.settingsBtn.addEventListener("click", () => {
      window.AppSound.playClick();
      openModal(el.settingsModal);
    });
    el.modeBanner.addEventListener("click", () => {
      window.AppSound.playClick();
      openModal(el.settingsModal);
    });
    el.placeholderSettingsBtn.addEventListener("click", () => {
      window.AppSound.playClick();
      openModal(el.settingsModal);
    });

    el.rulesBtn.addEventListener("click", () => {
      window.AppSound.playClick();
      openModal(el.rulesModal);
    });
    el.placeholderRulesBtn.addEventListener("click", () => {
      window.AppSound.playClick();
      openModal(el.rulesModal);
    });

    // Game cards
    document.querySelectorAll("[data-game]").forEach((card) => {
      card.addEventListener("click", () => {
        window.AppSound.playOpen();
        openGame(card.dataset.game);
      });
    });

    el.backBtn.addEventListener("click", () => {
      window.AppSound.playClick();
      goHome();
    });

    // Settings controls
    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.AppSound.playClick();
        updateSettings({ mode: btn.dataset.mode });
      });
    });

    document.querySelectorAll("[data-difficulty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.AppSound.playClick();
        updateSettings({ difficulty: btn.dataset.difficulty });
      });
    });

    document.querySelectorAll("[data-sound]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sound = btn.dataset.sound === "on";
        await updateSettings({ sound });
        if (sound) window.AppSound.playOpen();
      });
    });

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.AppSound.playClick();
        updateSettings({ theme: btn.dataset.themeChoice });
      });
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.closeModal);
        if (target) closeModal(target);
      });
    });

    [el.settingsModal, el.rulesModal].forEach((modal) => {
      modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal(modal);
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeModal(el.settingsModal);
        closeModal(el.rulesModal);
      }
    });
  }

  async function init() {
    state = await window.AppStorage.loadSettings();
    renderSettingsUI();
    bindEvents();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
