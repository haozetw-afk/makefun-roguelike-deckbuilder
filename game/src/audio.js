// audio.js — tiny WebAudio synth: no audio files, everything is oscillators.
// Sounds are created lazily on first user gesture so browsers never block them.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  card: () => tone(620, 0.09, 'triangle', 0.08, 880),
  hit: () => { tone(180, 0.14, 'square', 0.1, 70); tone(90, 0.18, 'sine', 0.14, 45); },
  block: () => tone(320, 0.12, 'triangle', 0.1, 240),
  hurt: () => tone(220, 0.2, 'sawtooth', 0.08, 110),
  poison: () => tone(480, 0.25, 'sine', 0.07, 190),
  coin: () => { tone(990, 0.08, 'square', 0.05); tone(1320, 0.14, 'square', 0.05, null, 0.07); },
  relic: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, null, i * 0.09)),
  bell: () => { tone(392, 1.4, 'sine', 0.16); tone(587, 1.1, 'sine', 0.08); tone(784, 0.8, 'sine', 0.05); },
  death: () => tone(140, 0.5, 'sawtooth', 0.09, 40),
  victory: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.13)),
  turn: () => tone(440, 0.08, 'triangle', 0.06, 554),
};
