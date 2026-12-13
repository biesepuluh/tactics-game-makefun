// Procedural WebAudio sound effects — no audio files, everything synthesized.
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
  if (muted) return; const c = ac(); if (!c) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.2, freq = 800, delay = 0) {
  if (muted) return; const c = ac(); if (!c) return;
  const t = c.currentTime + delay, len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination); src.start(t);
}
export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.1),
  select: () => { tone(520, 0.07, 'triangle', 0.1); tone(780, 0.08, 'triangle', 0.08, 0, 0.05); },
  step: () => noise(0.05, 0.05, 500),
  sword: () => { noise(0.14, 0.16, 3200); tone(190, 0.12, 'square', 0.07, -90); },
  arrow: () => { noise(0.18, 0.1, 2400); tone(1200, 0.16, 'sine', 0.05, -700); },
  fire: () => { noise(0.5, 0.3, 700); tone(90, 0.45, 'sawtooth', 0.12, -40); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.1, 0, i * 0.09)),
  hurt: () => tone(160, 0.16, 'square', 0.1, -60),
  miss: () => noise(0.12, 0.07, 1800),
  stun: () => { tone(220, 0.2, 'square', 0.12, -120); noise(0.1, 0.14, 900); },
  die: () => tone(320, 0.5, 'triangle', 0.14, -240),
  turn: () => { tone(392, 0.14, 'triangle', 0.12); tone(587, 0.18, 'triangle', 0.12, 0, 0.12); },
  enemyTurn: () => { tone(196, 0.2, 'sawtooth', 0.09); tone(147, 0.26, 'sawtooth', 0.09, 0, 0.16); },
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, 0, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.13, 0, i * 0.2)),
  level: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.26, 'sine', 0.12, 0, i * 0.1)),
};
