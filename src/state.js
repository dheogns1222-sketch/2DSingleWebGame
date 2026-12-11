// 플레이어 상태 · 저장/불러오기
import { giveHint } from './sim/recipeHints.js';
import { DEV } from './devhook.js';
import { upStat } from './sim/upgrade.js';
import { migrateSkills, refundElements } from './sim/skillLevels.js';
import { migrateTier } from './sim/skillTier.js';
import { PLAYER_BASE, RECIPES, LEVEL_GAIN, ITEMS, START_SKILLS, expToNext, slotsForLevel, MAX_LV } from './data.js';

// 개발 빌드는 저장 키를 분리(같은 브라우저에서 출시판 세이브를 건드리지 않음)
const DEVP = DEV ? 'dev_' : '';
const SAVE_KEY = DEVP + 'cauldron_apprentice_save_v1';
const SET_KEY = DEVP + 'cauldron_apprentice_settings_v1';

export function newState() {
  return {
    map: 'town', at: 'P',
    lv: 1, exp: 0, hp: PLAYER_BASE.hp, mp: PLAYER_BASE.mp, gold: 30,
    inv: { herb: 2, water: 2, hp_potion: 1 },
    equip: { staff: null, robe: null, charm: null, boots: null },
    equipLv: {},               // 대장간 강화 단계 {아이템id: 0..5} (src/sim/upgrade.js)
    skills: [...START_SKILLS],
    slots: ['ember', 'frost', 'wind_blade', null, null, null],
    skillLv: {},               // 보유 스킬 투자 레벨(없으면 Lv1). 마법 포인트는 파생값(src/sim/skillLevels.js)
    quick: 'hp_potion',
    recipes: { hp_potion: 2 }, // 공개된 재료 수(0=???, n=해금). 체력 물약은 시작부터 해금(재료 2개)
    seen: {},                  // 만난 몬스터
    explored: {},              // 탐험 안개: {맵id: base64 비트셋} (src/sim/fog.js)
    flags: {},                 // boss1.., puzzle_d1.., talked..
    talk: 0,
    buffs: {},
    playTime: 0,
    ver: 4,
    kills: 0,
    quests: { active: {}, done: [], rebuilt: false }, // id → { step, n } (복원은 rebuildQuests)
    clues: [],
    story: { stage: 0, memories: [], ending: null },
    brewed: {},                       // 실제 제작해 본 레시피
    seenHints: {},
    treePaid: {},              // 스킬 트리: 포인트로 해금한 원소 노드 {id: true} (src/sim/skillTree.js)
    skillTier: {},             // 스킬 티어(연금 승급) {id: 1..3}. 없음 = 0 (src/sim/skillTier.js)
    lvRewards: {},             // 받은 레벨 마일스톤 보상 {10: true, ...}
    overExp: 0,                // 만렙 이후 넘친 경험치(OVERFLOW_EXP마다 결정 원석 1)
  };
}

export function stats(s) {
  const out = {
    hp: PLAYER_BASE.hp + LEVEL_GAIN.hp * (s.lv - 1),
    mp: PLAYER_BASE.mp + LEVEL_GAIN.mp * (s.lv - 1),
    atk: PLAYER_BASE.atk + LEVEL_GAIN.atk * (s.lv - 1),
    def: PLAYER_BASE.def + LEVEL_GAIN.def * (s.lv - 1),
    spd: PLAYER_BASE.spd,
    mpRegen: 0,
  };
  for (const id of Object.values(s.equip)) {
    if (!id) continue;
    for (const [k, v] of Object.entries(ITEMS[id].stats || {})) out[k] += upStat(s, id, v);
  }
  if (s.buffs.rage > 0) out.atk = Math.round(out.atk * 1.5);
  if (s.buffs.bless > 0) { const k = 1 + (s.buffPow?.bless ?? 0.3); out.atk = Math.round(out.atk * k); out.def = Math.round(out.def * k); } // 열기 장막 등: 세기 = 스킬 레벨
  if (s.buffs.sprint > 0) out.spd = Math.round(out.spd * 1.6);
  return out;
}

/** 장비의 골드 획득 배율(황금 부적 등) */
export const goldMul = (s) => 1 + Object.values(s.equip).reduce((a, id) => a + ((id && ITEMS[id].gold) || 0), 0);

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
  // 만렙: 경험치 정지 (구 세이브 lv>MAX_LV 도 캡으로 정리)
  if (s.lv >= MAX_LV) { s.lv = MAX_LV; s.exp = 0; return 0; }
  s.exp += n;
  let ups = 0;
  while (s.lv < MAX_LV && s.exp >= expToNext(s.lv)) {
    s.exp -= expToNext(s.lv);
    s.lv++;
    ups++;
  }
  if (s.lv >= MAX_LV) s.exp = 0;
  if (ups) {
    const st = stats(s);
    s.hp = st.hp;
    s.mp = st.mp;
  }
  return ups;
}

// 기존 호출부 호환: level은 '덮어쓰기'가 아니라 +1 단계 공개로 위임
export function hint(s, id, level = 1) {
  return giveHint(s, id, 1).changed;
}

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, val); return true; } catch { return false; }
}

// ---------- 저장 슬롯(5개) ----------
// 1번 슬롯 = 예전 단일 저장 키 그대로(기존 세이브가 자동으로 1번에 보인다). 2~5번은 _slotN
export const SLOTS = 5;
const CUR_KEY = DEVP + 'cauldron_apprentice_cur_slot';
export const slotKey = (n) => (n === 1 ? SAVE_KEY : `${SAVE_KEY}_slot${n}`);
/** 지금 플레이 중인 슬롯(1~5). 자동 저장·저장하기가 이 슬롯에 쓴다 */
export function currentSlot() {
  const n = +safeGet(CUR_KEY);
  return n >= 1 && n <= SLOTS ? n : 1;
}
export function setCurrentSlot(n) { safeSet(CUR_KEY, String(n)); }

export function save(s, slot = currentSlot()) {
  return safeSet(slotKey(slot), JSON.stringify({ ...s, savedAt: Date.now() }));
}
/** 어느 슬롯이든 저장이 하나라도 있나 */
export function hasSave() {
  for (let n = 1; n <= SLOTS; n++) if (safeGet(slotKey(n))) return true;
  return false;
}
/** 슬롯 요약(목록 표시용). 비었으면 null */
export function slotInfo(n) {
  const raw = safeGet(slotKey(n));
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    return { lv: s.lv || 1, map: s.map, playTime: s.playTime || 0, savedAt: s.savedAt || null };
  } catch { return null; }
}
/** 세이브 → v2. ver 없으면 v1: 제작함(2) → brewed + 재료 전부 공개. 멱등. */
export function migrate(raw) {
  const s = newState();
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  for (const [k, v] of Object.entries(isObj(raw) ? raw : {})) {
    const d = s[k];
    // 기본값과 타입이 다른 저장값(null 등)은 버리고 기본값 유지. quick은 null 허용
    if (Array.isArray(d) ? !Array.isArray(v) : isObj(d) ? !isObj(v) : (d !== undefined && k !== 'quick' && typeof v !== typeof d)) continue;
    // equip·flags·quests·story는 한 단계 깊은 병합. inv는 기본 지급품이 되살아나지 않게 저장본 그대로
    if (isObj(d) && ['equip', 'equipLv', 'flags', 'quests', 'story'].includes(k)) Object.assign(s[k], v);
    else s[k] = v;
  }
  if (!isObj(raw) || !raw.ver) {
    // v1 레시피 값: 1=알고 있음(힌트) → 재료 전부 공개, 2=제작함 → brewed도. recipes가 통째로 교체되므로 기본 hp_potion은 보장
    const old = isObj(raw) && isObj(raw.recipes) ? raw.recipes : {};
    for (const [id, lv] of Object.entries(old)) {
      const r = RECIPES.find((x) => x.id === id);
      if (!(lv >= 1)) continue;
      if (r) s.recipes[id] = r.in.length;
      if (lv === 2) s.brewed[id] = true;
    }
    s.recipes.hp_potion = Math.max(s.recipes.hp_potion || 0, RECIPES.find((x) => x.id === 'hp_potion').in.length);
  }
  // 퀘스트가 이미 진행 중인 v2 세이브는 rebuild(v1 복원) 대상이 아니다 → 중복 방지
  if (Object.keys(s.quests.active).length || s.quests.done.length) s.quests.rebuilt = true;
  // Phase 3: 단일 들판(field) 제거 → 마을 시작점으로
  if (s.map === 'field') { s.map = 'town'; s.at = 'P'; }
  // Phase 4: 스킬 체계 개편(구 id 변환·제거, 슬롯 재배치)
  for (const n of [1, 2, 3]) if (s.flags?.['boss' + n]) s.flags['lt' + n] = true; // Phase 5: 던전 2층화 이전 세이브
  migrateSkills(s);
  migrateTier(s); // 스킬 티어: skillTier 없음 = 0, 값 범위·모르는 스킬 정리
  // v3 스킬 트리: 기존 투자·레벨 해금 스킬을 모두 돌려주고 root부터 다시 고른다(조건 스킬은 게임이 자동 해금)
  if (!(isObj(raw) && raw.ver >= 3)) {
    s.skillLv = {}; s.treePaid = {};
    s.skills = s.skills.filter((id) => ['ember', 'frost', 'wind_blade', 'heal_mist'].includes(id));
    for (const id of ['ember', 'frost', 'wind_blade', 'heal_mist']) if (!s.skills.includes(id)) s.skills.push(id);
    s.slots = s.slots.map((id) => (s.skills.includes(id) ? id : null));
    if (isObj(raw) && raw.ver) s.flags.treeReset = true; // 불러온 뒤 안내 토스트
  }
  // v4 5원소 개편(2026-12-11, 결정 2): 원소 노드 투자를 모두 돌려주고 다시 고르게 한다(spark root 승격·바람 계열 신설)
  if (!(isObj(raw) && raw.ver >= 4)) {
    refundElements(s);
    if (isObj(raw) && raw.ver) s.flags.tree5Refund = true; // 불러온 뒤 안내 토스트(문구 src/data/notices.js, 임시)
  }
  s.ver = 4;
  return s;
}
export function load(slot = currentSlot()) {
  const raw = safeGet(slotKey(slot));
  if (!raw) return null;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}
export function wipe(slot = currentSlot()) {
  try { localStorage.removeItem(slotKey(slot)); } catch {}
}

export const DEFAULT_SETTINGS = { volume: 0.5, musicVol: 0.6, ambVol: 0.6, shake: true, keyHints: true, dmgNumbers: true, hints: true };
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
