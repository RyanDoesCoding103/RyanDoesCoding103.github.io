/**
 * Offline retro-arcade Web Audio sound effects helper.
 * Requires no external audio assets and respects the user's sound setting.
 */
(function (global) {
  let ctx = null;
  let enabled = true;

  function getContext() {
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setEnabled(isEnabled) {
    enabled = Boolean(isEnabled);
  }

  function playTone(freq, durationMs = 70, type = "square", gainLevel = 0.04) {
    if (!enabled) return;
    const audio = getContext();
    if (!audio) return;

    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

    osc.connect(gain);
    gain.connect(audio.destination);

    osc.start(now);
    osc.stop(now + durationMs / 1000);
  }

  function playClick() {
    playTone(520, 45, "square", 0.03);
  }

  function playOpen() {
    playTone(660, 65, "triangle", 0.045);
  }

  function playNoiseClick(filterFreq, durationSec, gainLevel) {
    const audio = getContext();
    if (!audio) return;

    const sampleCount = Math.max(1, Math.floor(audio.sampleRate * durationSec));
    const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      // Exponentially decaying noise burst for a crisp mechanical click
      const env = 1 - i / sampleCount;
      data[i] = (Math.random() * 2 - 1) * env * env;
    }

    const src = audio.createBufferSource();
    src.buffer = buffer;

    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, audio.currentTime);
    filter.Q.setValueAtTime(2.2, audio.currentTime);

    const gain = audio.createGain();
    gain.gain.setValueAtTime(gainLevel, audio.currentTime);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start();
  }

  function playMarkSound(mark) {
    if (!enabled) return;
    const audio = getContext();
    if (!audio) return;

    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();

    if (mark === "X") {
      // High, bright crisp click ("tick")
      playNoiseClick(2400, 0.018, 0.16);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.045);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    // O: lower, rounder hollow click ("tock")
    playNoiseClick(1200, 0.022, 0.15);
    osc.type = "sine";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function playCountdownStep(step) {
    if (!enabled) return;
    if (step === "go") {
      // High bright "GO!" chime (A5)
      playTone(880, 280, "square", 0.045);
      playTone(1318.5, 280, "triangle", 0.035);
      return;
    }
    // 3, 2, 1 steady low race-start beep (A4)
    playTone(440, 160, "square", 0.04);
    playTone(440, 160, "triangle", 0.03);
  }

  function playChaosStep(stepIndex) {
    if (!enabled) return;
    const freqs = [740, 310, 920, 240, 660, 410, 1080, 195];
    const freq = freqs[stepIndex % freqs.length];
    playTone(freq, 75, stepIndex % 2 === 0 ? "sawtooth" : "square", 0.042);
    if (stepIndex % 2 === 1) {
      playNoiseClick(1600, 0.025, 0.14);
    }
  }

  function playStarPickup() {
    if (!enabled) return;
    const notes = [523, 659, 784, 1046.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => playTone(freq, 80, "triangle", 0.045), idx * 55);
    });
  }

  function playChop() {
    if (!enabled) return;
    playNoiseClick(2000, 0.03, 0.18);
    playTone(360, 70, "sawtooth", 0.04);
    setTimeout(() => playTone(210, 90, "square", 0.035), 45);
  }

  global.AppSound = {
    setEnabled,
    playTone,
    playClick,
    playOpen,
    playMarkSound,
    playCountdownStep,
    playChaosStep,
    playStarPickup,
    playChop,
  };
})(window);
