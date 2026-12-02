// 플레이어 상태 · 저장/불러오기
import { PLAYER_BASE, LEVEL_GAIN, ITEMS, START_SKILLS, expToNext, slotsForLevel } from './data.js';

const SAVE_KEY = 'cauldron_apprentice_save_v1';
const SET_KEY = 'cauldron_apprentice_settings_v1';

export function newState() {
  return {
    map: 'town', at: 'P',
    lv: 1, exp: 0, hp: PLAYER_BASE.hp, mp: PLAYER_BASE.mp, gold: 30,
    inv: { herb: 2, water: 2, hp_potion: 1 },
    equip: { staff: null, robe: null, charm: null },
    skills: [...START_SKILLS],
    slots: ['ember', 'frost', 'brazier', null, null, null],
    quick: 'hp_potion',
    recipes: { hp_potion: 1 }, // 0/없음=???, 1=힌트, 2=제작함
    seen: {},                  // 만난 몬스터
    flags: {},                 // boss1.., puzzle_d1.., talked..
    talk: 0,
    buffs: {},
    playTime: 0,
  };
}

export function stats(s) {
  const out = {
    hp: PLAYER_BASE.hp + LEVEL_GAIN.hp * (s.lv - 1),
    mp: PLAYER_BASE.mp + LEVEL_GAIN.mp * (s.lv - 1),
    atk: PLAYER_BASE.atk + LEVEL_GAIN.atk * (s.lv - 1),
    def: PLAYER_BASE.def + LEVEL_GAIN.def * (s.lv - 1),
    spd: PLAYER_BASE.spd,
  };
  for (const id of Object.values(s.equip)) {
    if (!id) continue;
    for (const [k, v] of Object.entries(ITEMS[id].stats || {})) out[k] += v;
  }
  if (s.buffs.rage > 0) out.atk = Math.round(out.atk * 1.5);
  if (s.buffs.bless > 0) { out.atk = Math.round(out.atk * 1.3); out.def = Math.round(out.def * 1.3); }
  if (s.buffs.sprint > 0) out.spd = Math.round(out.spd * 1.6);
  return out;
}

export const maxSlots = (s) => slotsForLevel(s.lv);

export function addItem(s, id, n = 1) {
  s.inv[id] = (s.inv[id] || 0) + n;
}
export function removeItem(s, id, n = 1) {
  if ((s.inv[id] || 0) < n) return false;
  s.inv[id] -= n;
  if (s.inv[id] <= 0) delete s.inv[id];
  return true;
}

/** 경험치를 더하고 오른 레벨 수를 돌려준다. */
export function gainExp(s, n) {
  s.exp += n;
  let ups = 0;
  while (s.exp >= expToNext(s.lv)) {
    s.exp -= expToNext(s.lv);
    s.lv++;
    ups++;
  }
  if (ups) {
    const st = stats(s);
    s.hp = st.hp;
    s.mp = st.mp;
  }
  return ups;
}

export function hint(s, id, level = 1) {
  const cur = s.recipes[id] || 0;
  if (level > cur) {
    s.recipes[id] = level;
    return true;
  }
  return false;
}

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, val); return true; } catch { return false; }
}

export function save(s) {
  return safeSet(SAVE_KEY, JSON.stringify(s));
}
export function hasSave() {
  return !!safeGet(SAVE_KEY);
}
export function load() {
  const raw = safeGet(SAVE_KEY);
  if (!raw) return null;
  try {
    return Object.assign(newState(), JSON.parse(raw));
  } catch {
    return null;
  }
}
export function wipe() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}

export const DEFAULT_SETTINGS = { volume: 0.5, shake: true, keyHints: true, dmgNumbers: true };
export function loadSettings() {
  try {
    return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(safeGet(SET_KEY) || '{}'));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
export function saveSettings(set) {
  return safeSet(SET_KEY, JSON.stringify(set));
}
