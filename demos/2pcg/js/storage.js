/**
 * Lightweight settings storage wrapper.
 * Uses chrome.storage.local in a Chrome Extension and falls back to localStorage
 * when previewed in a regular browser tab.
 */
(function (global) {
  const STORAGE_KEY = "2pcg_settings_v1";

  const DEFAULT_SETTINGS = {
    theme: "light",
    mode: "1p", // "1p" | "2p"
    difficulty: "medium", // "easy" | "medium" | "hard" | "difficult"
    sound: true,
  };

  function hasChromeStorage() {
    return (
      typeof chrome !== "undefined" &&
      chrome.storage &&
      chrome.storage.local
    );
  }

  function loadSettings() {
    return new Promise((resolve) => {
      if (hasChromeStorage()) {
        chrome.storage.local.get([STORAGE_KEY], (result) => {
          resolve({ ...DEFAULT_SETTINGS, ...(result[STORAGE_KEY] || {}) });
        });
        return;
      }

      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        resolve({ ...DEFAULT_SETTINGS, ...parsed });
      } catch (_err) {
        resolve({ ...DEFAULT_SETTINGS });
      }
    });
  }

  function saveSettings(settings) {
    const clean = { ...DEFAULT_SETTINGS, ...settings };
    return new Promise((resolve) => {
      if (hasChromeStorage()) {
        chrome.storage.local.set({ [STORAGE_KEY]: clean }, () => resolve(clean));
        return;
      }

      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch (_err) {
        // Ignore quota/private-mode errors in local preview
      }
      resolve(clean);
    });
  }

  global.AppStorage = {
    DEFAULT_SETTINGS,
    loadSettings,
    saveSettings,
  };
})(window);
