(function () {
  const THEME_KEY = "rdc_theme";
  const SNOW_KEY = "rdc_snow";

  function getPreferredTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_err) {}
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const toggle = document.getElementById("theme-toggle");
    if (toggle) {
      const next = theme === "dark" ? "light" : "dark";
      toggle.setAttribute("aria-label", `Switch to ${next} mode`);
      toggle.setAttribute("title", `Switch to ${next} mode`);
    }
  }

  // Apply theme immediately to avoid flash
  applyTheme(getPreferredTheme());

  function initThemeToggle() {
    const toggle = document.getElementById("theme-toggle");
    if (!toggle) return;
    toggle.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (_err) {}
    });
  }

  // Subtle winter snowfall (respects prefers-reduced-motion and toggle button)
  function initSnow() {
    const canvas = document.getElementById("snow-canvas");
    const toggle = document.getElementById("snow-toggle");
    if (!canvas) return;

    const reducedMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let enabled = !reducedMotion;
    try {
      const saved = localStorage.getItem(SNOW_KEY);
      if (saved === "on") enabled = true;
      if (saved === "off") enabled = false;
    } catch (_err) {}

    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let flakes = [];
    let rafId = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function createFlakes() {
      const count = Math.min(34, Math.max(16, Math.floor(width / 45)));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.9 + 0.8,
        speedY: Math.random() * 0.38 + 0.16,
        speedX: (Math.random() - 0.5) * 0.18,
        driftPhase: Math.random() * Math.PI * 2,
        opacity: Math.random() * 0.45 + 0.25,
      }));
    }

    function getSnowRgb() {
      return document.documentElement.dataset.theme === "dark"
        ? "224, 239, 252"
        : "128, 168, 198";
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      if (!enabled) return;

      const rgb = getSnowRgb();
      for (const f of flakes) {
        f.driftPhase += 0.008;
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.driftPhase) * 0.14;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${f.opacity})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    }

    function syncButton() {
      if (!toggle) return;
      toggle.setAttribute("aria-pressed", String(enabled));
      toggle.setAttribute("title", enabled ? "Pause snowfall" : "Enable gentle snowfall");
      toggle.setAttribute("aria-label", enabled ? "Pause snowfall" : "Enable gentle snowfall");
    }

    function startOrStop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ctx.clearRect(0, 0, width, height);
      if (enabled && !reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
      syncButton();
    }

    resize();
    createFlakes();
    window.addEventListener("resize", () => {
      resize();
      createFlakes();
    });

    if (toggle) {
      toggle.addEventListener("click", () => {
        enabled = !enabled;
        try {
          localStorage.setItem(SNOW_KEY, enabled ? "on" : "off");
        } catch (_err) {}
        startOrStop();
      });
    }

    startOrStop();
  }

  // Screenshot lightbox (for project pages)
  function initLightbox() {
    const lightbox = document.getElementById("lightbox");
    if (!lightbox) return;
    const img = document.getElementById("lightbox-img");
    const caption = document.getElementById("lightbox-caption");
    const closeBtn = document.getElementById("lightbox-close");

    function close() {
      lightbox.hidden = true;
      img.src = "";
      caption.textContent = "";
    }

    document.querySelectorAll("[data-lightbox-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        img.src = btn.dataset.lightboxSrc;
        img.alt = btn.dataset.lightboxAlt || "";
        caption.textContent = btn.dataset.lightboxCaption || "";
        lightbox.hidden = false;
      });
    });

    if (closeBtn) closeBtn.addEventListener("click", close);
    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) close();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !lightbox.hidden) close();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initThemeToggle();
    initSnow();
    initLightbox();
  });
})();
