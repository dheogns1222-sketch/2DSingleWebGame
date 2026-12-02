// 오디오: 실제 효과음(ogg, 빌드 때 window.EMBED_AUDIO로 인라인) + 지역 음악/앰비언스 + 3개 볼륨 버스.
// 디코딩 실패·파일 없음이면 기존 오실레이터 신시사이저로 폴백한다. 출처: Sonniss GDC 번들 (README CREDITS).
let ctx = null;
let sfxBus = null, musBus = null, ambBus = null, duckBus = null;
const vol = { sfx: 0.5, mus: 0.6, amb: 0.6 };
const buf = {}; // 이름 → AudioBuffer
let decoding = false;

export function setVolume(v) { vol.sfx = v; if (sfxBus) sfxBus.gain.value = v; }
export function setBus(k, v) { // k: 'music' | 'amb'
  const key = k === 'music' ? 'mus' : 'amb';
  vol[key] = v;
  const b = key === 'mus' ? musBus : ambBus;
  if (b) b.gain.value = v;
}

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; return; }
  // 효과음 버스는 곧장 출력, 음악·앰비언스는 덕킹 버스를 거친다
  sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(ctx.destination);
  duckBus = ctx.createGain(); duckBus.connect(ctx.destination);
  musBus = ctx.createGain(); musBus.gain.value = vol.mus; musBus.connect(duckBus);
  ambBus = ctx.createGain(); ambBus.gain.value = vol.amb; ambBus.connect(duckBus);
  decodeAll();
}

// base64 ogg → AudioBuffer. 하나라도 실패하면 그 이름만 신시 폴백.
async function decodeAll() {
  if (decoding) return;
  decoding = true;
  const src = window.EMBED_AUDIO || {};
  await Promise.all(Object.keys(src).map(async (n) => {
    try {
      const bin = atob(src[n].split(',')[1]);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      buf[n] = await ctx.decodeAudioData(u8.buffer);
    } catch { /* 폴백 */ }
  }));
  if (region) { const r = region; region = null; setRegion(r); } // 디코딩 전에 요청된 지역음 시작
  syncCauldron();
}

// ───── 효과음 ─────
// 신버전 이름 → 파일 이름 별칭 (옛 이름 호환)
const ALIAS = { ui: 'ui_click', pick: 'pickup', fail: 'brew_fail' };
const MIN_GAP = { footstep: 0.28, hit: 0.04, shoot: 0.04 }; // 기본 0.05s
const BASE_GAIN = { footstep: 0.5, ui_click: 0.7, hit: 0.9, shoot: 0.8, boom: 0.9, boss_roar: 0.9 };
const last = {};
export function sfx(name) {
  if (!ctx || vol.sfx <= 0) return;
  const now = ctx.currentTime;
  if (last[name] && now - last[name] < (MIN_GAP[name] || 0.05)) return;
  last[name] = now;
  const key = ALIAS[name] || name;
  const b = buf[key];
  if (!b) return synth(name, now);
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.playbackRate.value = 0.94 + Math.random() * 0.12; // 반복 피로 줄이는 미세 피치 변화
  const g = ctx.createGain();
  g.gain.value = BASE_GAIN[key] ?? 1;
  s.connect(g).connect(sfxBus);
  s.start(now);
}

// 폴백: 기존 신시사이저
function synth(name, now) {
  const S = {
    shoot: [660, 880, 0.06, 'square', 0.05], hit: [220, 110, 0.08, 'square', 0.08],
    hurt: [180, 60, 0.18, 'sawtooth', 0.12], pick: [880, 1320, 0.07, 'triangle', 0.08],
    pickup: [880, 1320, 0.07, 'triangle', 0.08], brew: [330, 990, 0.35, 'triangle', 0.12],
    fail: [200, 90, 0.3, 'sawtooth', 0.1], level: [523, 1046, 0.45, 'triangle', 0.14],
    boom: [120, 40, 0.3, 'sawtooth', 0.14], ui: [700, 700, 0.03, 'square', 0.04],
    ui_click: [700, 700, 0.03, 'square', 0.04], dash: [400, 900, 0.1, 'sine', 0.08],
    awaken: [196, 1568, 0.5, 'sawtooth', 0.15], // Lv5 각성 시전 전용
  }[name];
  if (!S) return;
  const [f0, f1, dur, type, g] = S;
  const o = ctx.createOscillator();
  const a = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, now);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + dur);
  a.gain.setValueAtTime(g, now);
  a.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(a).connect(sfxBus);
  o.start(now);
  o.stop(now + dur + 0.02);
}

// ───── 지역 음악·앰비언스 (크로스페이드: 아웃 400ms / 인 300ms) ─────
// 맵 id → [음악, 앰비언스]. 모르는 맵은 무음 유지.
const REGION = {
  town: ['m_town', 'a_town', 0.45], forest: ['m_forest', 'a_forest'], volcano: ['m_volcano', 'a_volcano'],
  cathedral: ['m_cathedral', 'a_cathedral'], d1: ['m_dungeon', 'a_dungeon'], d2: ['m_volcano', 'a_volcano'],
  d3: ['m_cathedral', 'a_cathedral'],
};
let region = null, boss = false;
const cur = { m: null, a: null }; // { name, src, gain }

function startLoop(slot, name, bus, level = 1) {
  const b = buf[name];
  if (!ctx || !b) return null;
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime);
  g.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.3);
  s.connect(g).connect(bus); s.start();
  return { name, src: s, gain: g };
}
function stopLoop(t) {
  if (!t) return;
  const now = ctx.currentTime;
  t.gain.gain.cancelScheduledValues(now);
  t.gain.gain.setValueAtTime(t.gain.gain.value, now);
  t.gain.gain.linearRampToValueAtTime(0, now + 0.4);
  t.src.stop(now + 0.45);
}
function swap(slot, name, bus, level) {
  if (cur[slot] && cur[slot].name === name) return;
  stopLoop(cur[slot]);
  cur[slot] = name ? startLoop(slot, name, bus, level) : null;
}
export function setRegion(mapId) {
  const r = REGION[mapId];
  if (!ctx || !Object.keys(buf).length) { region = mapId; return; } // 아직 언락/디코딩 전
  region = mapId;
  if (!r) { swap('m', null); swap('a', null); return; }
  swap('m', boss ? 'm_boss' : r[0], musBus, r[2] ?? 1);
  swap('a', r[1], ambBus);
}
/** 보스전 음악 on/off (보스 시작/종료에서 호출) */
export function bossMusic(on) { boss = !!on; if (region) setRegion(region); }

// 대화·컷신 중엔 음악·앰비언스를 낮춘다 (덕킹)
let ducked = false;
export function duck(on) {
  if (!ctx || on === ducked) return;
  ducked = on;
  const p = duckBus.gain, now = ctx.currentTime;
  p.cancelScheduledValues(now); p.setValueAtTime(p.value, now);
  p.linearRampToValueAtTime(on ? 0.3 : 1, now + 0.35);
}

// 솥 끓는 소리 루프: 0(멀리)~1(바로 옆). 호출 때마다 거리 기반 볼륨만 갱신.
let cauldron = null, cauldronLevel = 0;
function syncCauldron() { cauldronBubble(cauldronLevel); }
export function cauldronBubble(level) {
  cauldronLevel = level;
  if (!ctx || !buf.a_cauldron) return;
  if (level <= 0.01) { if (cauldron) cauldron.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2); return; }
  if (!cauldron) {
    const s = ctx.createBufferSource(); s.buffer = buf.a_cauldron; s.loop = true;
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(g).connect(sfxBus); s.start(); cauldron = { src: s, gain: g };
  }
  cauldron.gain.gain.setTargetAtTime(level * 0.8, ctx.currentTime, 0.2);
}
