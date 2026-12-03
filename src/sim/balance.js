// 밸런스 시뮬레이터 (순수 함수, Phaser 무관). 레벨별 플레이어 스탯·스킬 dps·적 TTK·피격 비율·exp/시간 추정.
// 수치 조정은 src/data.js 에서 하고, 이 표로 목표(스펙 §9·§10-1) 안에 드는지 확인한다.
import { ENEMIES, BOSSES, PLAYER_BASE, LEVEL_GAIN, slotsForLevel, MAX_LV, manaRegen } from '../data.js';
import { SKILLS, START_SKILLS } from '../data/skills.js';
import { resolveSkill, MAIN_QUESTS } from './skillLevels.js';
import { newState, stats } from '../state.js';
import { QUESTS } from '../story/quests.js';
import { cumulativeExp, REGIONS } from './progression.js';

export const BASIC_MULT = 0.9, BASIC_CD = 0.3;   // combat.js basicAttack
export const ELITE_HP = 3.5, ELITE_EXP = 4;      // enemies.js
export const ACC = 0.6;                          // 보스전 유효 명중·회피 손실 (어림)
export const BOSS_FIGHT_SEC = 90;                // 마나 예산 산정 시간

// 지역별 대표 레벨·보스 권장 레벨
export const REF_LV = { forest: 5, volcano: 15, cathedral: 23, distillery: 28 };
export const BOSS_KIND = { king_slime: 'mini', alpha_wolf: 'mini', mimic: 'mini', knight: 'mini', lt1: 'lt', lt2: 'lt', lt3: 'lt', boss1: 'lord', boss2: 'lord', boss3: 'lord', boss4: 'final' };
export const BOSS_LV = { king_slime: 6, alpha_wolf: 8, mimic: 13, knight: 22, lt1: 7, lt2: 14, lt3: 22, boss1: 10, boss2: 19, boss3: 26, boss4: 30 };

// 레벨별 장비(구매·제작 경로 가정): [최소 레벨, 장비, 강화]
const GEAR = [
  [5,  { staff: 'ember_staff', robe: 'moss_robe', charm: 'wing_charm' }, 1],
  [10, { staff: 'spore_staff', robe: 'shell_robe', charm: 'ghost_ring' }, 2],
  [15, { staff: 'spore_staff', robe: 'shell_robe', charm: 'lava_charm', boots: 'boots_flame' }, 3],
  [20, { staff: 'spore_staff', robe: 'shell_robe', charm: 'lava_charm', boots: 'boots_flame' }, 4],
  [27, { staff: 'spore_staff', robe: 'shell_robe', charm: 'lava_charm', boots: 'boots_flame' }, 5],
];

/** 레벨 lv 플레이어(장비·스킬 투자 포함) 상태 */
export function playerAt(lv) {
  const s = newState();
  s.lv = lv;
  const g = [...GEAR].reverse().find((x) => lv >= x[0]);
  if (g) for (const [slot, id] of Object.entries(g[1])) { s.equip[slot] = id; s.equipLv[id] = g[2]; }
  // 스킬 보유: 기본 + 레벨 해금 + (이전 군주를 잡았다고 가정) 마법서
  for (const [id, sk] of Object.entries(SKILLS)) {
    if (sk.src === 'level' && lv >= sk.lv && !s.skills.includes(id)) s.skills.push(id);
    if (sk.src === 'boss' && lv >= { boss1: 11, boss2: 20, boss3: 27 }[sk.from] && !s.skills.includes(id)) s.skills.push(id);
  }
  s.quests.done = MAIN_QUESTS.slice(0, Math.min(4, Math.floor(lv / 6)));
  return s;
}

/** 스킬 1회 시전당 단일 대상 피해 · 주기(초) · 마나 */
function castInfo(sk, atk) {
  const base = atk * sk.mult, shots = 1 + 0.5 * ((sk.shots || 1) - 1), waves = sk.waves || 1; // 다발은 단일 표적에 절반만 적중
  let dmg = base * shots * waves;
  if (sk.mode === 'turret') dmg = base * (sk.dur / sk.interval) * shots;
  else if (sk.mode === 'pulse') dmg = base * (sk.dur / sk.interval);
  else if (sk.type === 'mine' || sk.chain) dmg = base;
  return { dmg, cd: Math.max(sk.cd || 1, 0.6), mp: sk.mp || 0 };
}

/** 스킬 투자: 슬롯 수만큼 상위 스킬에 포인트를 한계효용 순으로 배분(최대 Lv5). 반환 {id: lv} */
export function investSkills(s) {
  const atk = stats(s).atk, slots = slotsForLevel(s.lv);
  const dmgOf = (id, k) => { const sk = resolveSkill(id, k); return sk.mult > 0 && !sk.buff && !sk.heal ? castInfo(sk, atk).dmg / castInfo(sk, atk).cd : 0; };
  const pick = s.skills.filter((id) => id !== 'recall').map((id) => [id, dmgOf(id, 3)]).sort((a, b) => b[1] - a[1]).slice(0, slots).map((x) => x[0]);
  const lv = Object.fromEntries(pick.map((id) => [id, 1]));
  let pts = (s.lv - 1) + s.quests.done.length;
  while (pts > 0) {
    let best = null, gain = 0;
    for (const id of pick) {
      const k = lv[id];
      if (k >= SKILLS[id].levels.length) continue;
      const g = dmgOf(id, k + 1) - dmgOf(id, k);
      if (g > gain || !best) { best = id; gain = g; }
    }
    if (!best) break;
    lv[best]++; pts--;
  }
  return lv;
}

/** 지속 dps(보스전 기준): 기본공격 + 마나 예산 안에서 효율 순으로 쓴 스킬. ACC 적용 */
export function playerDps(lv, T = BOSS_FIGHT_SEC) {
  const s = playerAt(lv), st = stats(s), inv = investSkills(s);
  let budget = manaRegen(st) + st.mp / T; // 마나 재생(장비 포함, 전투 중) + 시작 풀(전투 시간 T로 분산)
  const list = Object.entries(inv).map(([id, k]) => { const c = castInfo(resolveSkill(id, k), st.atk); return { ...c, eff: c.mp ? c.dmg / c.mp : 0, rate: c.mp / c.cd }; }).filter((c) => c.dmg > 0).sort((a, b) => b.eff - a.eff);
  let skill = 0;
  for (const c of list) { const use = Math.min(c.rate, budget); skill += use * c.eff; budget -= use; if (budget <= 0) break; }
  const basic = (st.atk * BASIC_MULT) / BASIC_CD;
  return { st, dps: ACC * (basic + skill), basic: ACC * basic, skill: ACC * skill, inv };
}

/** 일반 몹 기본공격 타수 */
export const hitsToKill = (hp, lv) => hp / (stats(playerAt(lv)).atk * BASIC_MULT);
/** 던전(비 world) 몹 hp 레벨 보정 (enemies.js spawnEnemy) */
export const dungeonHp = (def, lv) => def.hp * (1 + 0.06 * Math.max(0, lv - 1));

/** 피격 1회 %: 접촉/탄 피해 - def*0.6 (hurtPlayer) */
export const hitPct = (dmg, lv) => { const st = stats(playerAt(lv)); return Math.max(1, Math.round(dmg - st.def * 0.6)) / st.hp; };
/** 보스 단일 최대 피해(접촉·행동 dmg 중 최대) */
export function bossMaxDmg(def) {
  let m = def.dmg;
  for (const ph of def.phases || []) for (const c of ph.cycle) m = Math.max(m, c.action.dmg || 0);
  return m;
}

/** 보스 전투 시간(초) */
export const bossTTK = (id) => BOSSES[id] ? BOSSES[id].hp / playerDps(BOSS_LV[id]).dps : ENEMIES[id].hp / playerDps(BOSS_LV[id]).dps;

/** 지역 표: 대표 레벨, 몹 TTK(일반/엘리트 타수), 피격%, exp/시간, 구간 소요(h) */
export function regionTable() {
  const questExp = Object.values(QUESTS).reduce((a, q) => a + (q.reward?.exp || 0), 0);
  let prev = 1;
  return REGIONS.map((r) => {
    const lv = REF_LV[r.id], dungeon = r.id === 'distillery';
    const hp = (id) => (dungeon ? dungeonHp(ENEMIES[id], lv) : ENEMIES[id].hp);
    const hits = r.mobs.map((id) => hitsToKill(hp(id), lv));
    const avgHits = hits.reduce((a, b) => a + b, 0) / hits.length;
    const dmg = Math.max(...r.mobs.map((id) => ENEMIES[id].dmg));
    const mean = r.mobs.reduce((a, id) => a + ENEMIES[id].exp, 0) / r.mobs.length;
    const expPerHour = r.killsPerHour * mean * (1 + (ELITE_EXP - 1) * r.elite);
    const need = cumulativeExp(r.endLv) - cumulativeExp(prev);
    const bossExp = r.bosses.reduce((a, id) => a + (BOSSES[id] || ENEMIES[id]).exp, 0);
    const share = questExp * (need / cumulativeExp(MAX_LV));       // 퀘스트 exp는 구간 비례 배분
    const hunt = Math.max(0, need - bossExp - share);
    prev = r.endLv;
    return { region: r.id, lv, hitsNormal: +avgHits.toFixed(2), hitsMin: +Math.min(...hits).toFixed(2), hitsMax: +Math.max(...hits).toFixed(2), hitsElite: +(avgHits * ELITE_HP).toFixed(1),
      maxHitPct: +hitPct(dmg, lv).toFixed(3), expPerHour: Math.round(expPerHour), need, hours: +(hunt / expPerHour).toFixed(2) };
  });
}

/** 보스 표 */
export function bossTable() {
  return Object.keys(BOSS_LV).map((id) => {
    const def = BOSSES[id] || ENEMIES[id];
    const lv = BOSS_LV[id];
    return { id, kind: BOSS_KIND[id], lv, ttk: Math.round(bossTTK(id)), maxHitPct: +hitPct(bossMaxDmg(def), lv).toFixed(3) };
  });
}

/** 총 플레이 시간(h): 사냥 + 보스전 + 지역당 이동·제작 오버헤드 */
export function totalHours(overheadPerRegion = 0.15) {
  const hunt = regionTable().reduce((a, r) => a + r.hours, 0);
  const boss = bossTable().reduce((a, b) => a + b.ttk, 0) * 1.5 / 3600; // 실패·재도전 1.5배
  return +(hunt + boss + overheadPerRegion * REGIONS.length).toFixed(2);
}
