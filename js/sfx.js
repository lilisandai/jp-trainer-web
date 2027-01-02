/**
 * Zero-dependency Web Audio API tactile marimba / woodblock synthesizer.
 * Designed for Japanese Washi stationery calm: crisp, warm, never harsh.
 * Lazily opens AudioContext on first user interaction; safe in restricted environments.
 */

let ctx = null;
let enabled = true;

function getContext() {
  if (!enabled || typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

function playTone({ freq, endFreq = freq, type = "sine", duration = 0.09, gain = 0.07, delay = 0 }) {
  const audio = getContext();
  if (!audio) return;
  try {
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    }
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.015);
  } catch {
    // Silently ignore in headless or blocked audio contexts.
  }
}

export function setSfxEnabled(value) {
  enabled = Boolean(value);
}

export function isSfxEnabled() {
  return enabled;
}

export function playTap() {
  playTone({ freq: 520, endFreq: 310, type: "triangle", duration: 0.036, gain: 0.045 });
}

export function playCorrect(combo = 1) {
  const semitoneBoost = Math.min(4, Math.max(0, combo - 1));
  const ratio = 2 ** (semitoneBoost / 12);
  playTone({ freq: 523.25 * ratio, type: "sine", duration: 0.13, gain: 0.065, delay: 0 });
  playTone({ freq: 659.25 * ratio, type: "sine", duration: 0.18, gain: 0.07, delay: 0.07 });
}

export function playWrong() {
  playTone({ freq: 220, endFreq: 185, type: "triangle", duration: 0.14, gain: 0.065, delay: 0 });
}

export function playCelebrate() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    playTone({ freq, type: "sine", duration: 0.22, gain: 0.06, delay: idx * 0.075 });
  });
}
