// 간단한 효과음 신시사이저 (파일 없이). 첫 입력 이후 동작.
let ctx = null;
let vol = 0.5;
export function setVolume(v) { vol = v; }
export function unlockAudio() {
  if (ctx) return;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}
const last = {};
export function sfx(name) {
  if (!ctx || vol <= 0) return;
  const now = ctx.currentTime;
  if (last[name] && now - last[name] < 0.05) return;
  last[name] = now;
  const S = {
    shoot: [660, 880, 0.06, 'square', 0.05],
    hit: [220, 110, 0.08, 'square', 0.08],
    hurt: [180, 60, 0.18, 'sawtooth', 0.12],
    pick: [880, 1320, 0.07, 'triangle', 0.08],
    brew: [330, 990, 0.35, 'triangle', 0.12],
    fail: [200, 90, 0.3, 'sawtooth', 0.1],
    level: [523, 1046, 0.45, 'triangle', 0.14],
    boom: [120, 40, 0.3, 'sawtooth', 0.14],
    ui: [700, 700, 0.03, 'square', 0.04],
    dash: [400, 900, 0.1, 'sine', 0.08],
    awaken: [196, 1568, 0.5, 'sawtooth', 0.15], // Lv5 각성 시전 전용
  }[name];
  if (!S) return;
  const [f0, f1, dur, type, g] = S;
  const o = ctx.createOscillator();
  const a = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, now);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + dur);
  a.gain.setValueAtTime(g * vol, now);
  a.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(a).connect(ctx.destination);
  o.start(now);
  o.stop(now + dur + 0.02);
}
