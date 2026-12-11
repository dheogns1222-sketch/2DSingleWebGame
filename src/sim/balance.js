// 밸런스 시뮬레이터 (순수 함수, Phaser 무관). 레벨별 플레이어 스탯·스킬 dps·적 TTK·피격 비율·exp/시간 추정.
// 수치 조정은 src/data.js 에서 하고, 이 표로 목표(스펙 §9·§10-1) 안에 드는지 확인한다.
import { ENEMIES, BOSSES, PLAYER_BASE, LEVEL_GAIN, slotsForLevel, MAX_LV, manaRegen } from '../data.js';
import { SKILLS, START_SKILLS } from '../data/skills.js';
import { resolveSkill, MAIN_QUESTS } from './skillLevels.js';
import { plannedTiers, resolveTiered, tierGainPct } from './skillTier.js';
import { newState, stats } from '../state.js';
import { QUESTS } from '../story/quests.js';
import { cumulativeExp, REGIONS } from './progression.js';
import { BRANCHES, TIER_LV } from '../data/skillTree.js';
import { REGION_LV, OLD_REF_LV, FIELD_BOSS, LORD_OF, LT_OF, GEAR_LV, MAP_REGION, BAND_MIN, HUNT_SHARE, bandOf, mapLv, mapsOf, bossLv, bossKind, regionMobLv, cpOf } from './levelDesign.js';
import { bossDpsMul } from './finalBoss.js';
import { castInfo } from './skillDps.js';
import { prevOf } from './skillTree.js';
import { eachStep, patternDpsMul, cutSec } from './bossPattern.js';

export const BASIC_MULT = 0.9, BASIC_CD = 0.3;   // combat.js basicAttack
export const ELITE_HP = 3.5, ELITE_EXP = 4;      // enemies.js
export const ACC = 0.6;                          // 보스전 유효 명중·회피 손실 (어림)
export const BOSS_FIGHT_SEC = 240;               // 마나 예산 산정 시간(기본 = 군주 목표 TTK)

// 지역 대표 레벨·보스 레벨·종류는 levelDesign 조건에서 계산(쿼리)
const BOSS_IDS = [...Object.keys(FIELD_BOSS), ...Object.values(LT_OF), ...Object.values(LORD_OF)];
export const REF_LV = Object.fromEntries(Object.keys(REGION_LV).map((r) => [r, regionMobLv(r)]));
export const BOSS_KIND = Object.fromEntries(BOSS_IDS.map((id) => [id, bossKind(id)]));
export const BOSS_LV = Object.fromEntries(BOSS_IDS.map((id) => [id, bossLv(id)]));

// 레벨별 장비(구매·제작 경로 가정): [최소 레벨, 장비, 강화]
// 강화(+)는 대장간 개방(군주2 처치, story.stage≥2) 뒤부터. 유령 반지는 용암 부적보다 늦게 나와 경로에서 뺌
const GEAR = [
  [GEAR_LV[0], { staff: 'ember_staff', robe: 'moss_robe', charm: 'wing_charm' }, 0],
  [GEAR_LV[1], { staff: 'ember_staff', robe: 'moss_robe', charm: 'wing_charm', boots: 'boots_flame' }, 0],
  [GEAR_LV[2], { staff: 'ember_staff', robe: 'shell_robe', charm: 'wing_charm', boots: 'boots_flame' }, 0],
  [GEAR_LV[3], { staff: 'spore_staff', robe: 'shell_robe', charm: 'wing_charm', boots: 'boots_flame' }, 0],
  [GEAR_LV[4], { staff: 'spore_staff', robe: 'shell_robe', charm: 'lava_charm', boots: 'boots_flame' }, 2],
  [GEAR_LV[5], { staff: 'spore_staff', robe: 'shell_robe', charm: 'lava_charm', boots: 'boots_flame' }, 4],
  [GEAR_LV[6], { staff: 'spore_staff', robe: 'shell_robe', charm: 'lava_charm', boots: 'boots_flame' }, 5],
];

/** 레벨 lv 플레이어(장비·스킬 투자 포함) 상태 */
export function playerAt(lv) {
  const s = newState();
  s.lv = lv;
  const g = [...GEAR].reverse().find((x) => lv >= x[0]);
  if (g) for (const [slot, id] of Object.entries(g[1])) { s.equip[slot] = id; s.equipLv[id] = g[2]; }
  // 스킬 보유: 기본 + 레벨 해금 + (이전 군주를 잡았다고 가정) 마법서
  // 스킬 트리: 단계 레벨이 된 원소 노드는 해금했다고 가정(해금 포인트 차감), 그림자 계열은 그 레벨까지 쓰러뜨린 군주 수로
  const lords = Object.values(LORD_OF).filter((b) => b !== 'boss4' && lv > bossLv(b)).length;
  for (const B of Object.values(BRANCHES)) for (const n of B.nodes) {
    if (s.skills.includes(n.id)) continue;
    if (B.kind === 'element' && lv >= TIER_LV[n.tier - 1]) { s.skills.push(n.id); if (n.path !== 'root') s.treePaid[n.id] = true; }
    if (B.kind === 'special' && n.cond.lords && lords >= n.cond.lords && lv >= (n.cond.lv || 1)) s.skills.push(n.id);
  }
  s.quests.done = MAIN_QUESTS.slice(0, lords + 1);
  return s;
}

// 스킬 1회 시전당 단일 대상 피해 · 주기(초) · 마나 = skillDps.castInfo(단계별 DPS지수 표와 같은 식)

/** 고른 스킬(pick)을 쓰려고 낸 해금비: 포인트 해금 노드(treePaid) + 그 선행 사슬, 선행마다 Lv2 투자 1. lv(투자표)의 선행 레벨을 2로 올린다 */
function unlockCost(s, pick, lv) {
  const need = new Set(), prevs = new Set();
  for (const id of pick) for (let x = id; x && s.treePaid?.[x]; x = prevOf(x)) { need.add(x); const pv = prevOf(x); if (pv) prevs.add(pv); }
  for (const pv of prevs) if (lv[pv]) lv[pv] = Math.max(lv[pv], 2);
  return need.size + prevs.size;
}

/** 스킬 투자: 슬롯 수만큼 상위 스킬에 포인트를 한계효용 순으로 배분(최대 Lv5). 반환 {id: lv} */
export function investSkills(s) {
  const atk = stats(s).atk, slots = slotsForLevel(s.lv);
  const dmgOf = (id, k) => { const sk = resolveSkill(id, k); return sk.mult > 0 && !sk.buff && !sk.heal ? castInfo(sk, atk).dmg / castInfo(sk, atk).cd : 0; };
  const pick = s.skills.filter((id) => id !== 'recall').map((id) => [id, dmgOf(id, 3)]).sort((a, b) => b[1] - a[1]).slice(0, slots).map((x) => x[0]);
  const lv = Object.fromEntries(pick.map((id) => [id, 1]));
  // 노드 해금비: 쓰는(슬롯에 든) 원소 노드와 그 선행 사슬만 낸다(해금 1 + 선행 Lv2 투자 1). 5원소 개편 뒤 노드가 늘어도
  // '모든 노드를 산다'는 가정 때문에 시뮬 dps가 깎이지 않게(설계안 8.3 리스크). 선행 노드가 슬롯에 있으면 Lv2부터 시작
  let pts = (s.lv - 1) + s.quests.done.length - unlockCost(s, pick, lv);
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

/** 기대 티어(연금 승급): 레벨 lv까지 받은 결정 원석을 투자 스킬(딜 순위)에 넓게 쓴다고 가정. 반환 {id: tier} (skillTier.plannedTiers) */
export function tierSkills(s, inv) {
  const atk = stats(s).atk;
  const rank = Object.keys(inv).map((id) => { const c = castInfo(resolveSkill(id, inv[id]), atk); return [id, c.dmg / c.cd]; }).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  return plannedTiers(s.lv, rank, inv);
}

/** 지속 dps(보스전 기준): 기본공격 + 마나 예산 안에서 효율 순으로 쓴 스킬(강화 + 기대 티어). ACC 적용 */
export function playerDps(lv, T = BOSS_FIGHT_SEC) {
  const s = playerAt(lv), st = stats(s), inv = investSkills(s), tier = tierSkills(s, inv);
  let budget = manaRegen(st) + st.mp / T; // 마나 재생(장비 포함, 전투 중) + 시작 풀(전투 시간 T로 분산)
  const list = Object.entries(inv).map(([id, k]) => { const c = castInfo(resolveTiered(id, k, tier[id] || 0), st.atk); return { ...c, eff: c.mp ? c.dmg / c.mp : 0, rate: c.mp / c.cd }; }).filter((c) => c.dmg > 0).sort((a, b) => b.eff - a.eff);
  let skill = 0;
  for (const c of list) { const use = Math.min(c.rate, budget); skill += use * c.eff; budget -= use; if (budget <= 0) break; }
  const basic = (st.atk * BASIC_MULT) / BASIC_CD;
  return { st, dps: ACC * (basic + skill), basic: ACC * basic, skill: ACC * skill, inv, tier };
}

const _pa = new Map(), _pd = new Map();
/** playerAt 메모(같은 레벨을 여러 번 묻는 쿼리용) */
export const playerAtM = (lv) => (_pa.has(lv) ? _pa.get(lv) : (_pa.set(lv, playerAt(lv)), _pa.get(lv)));
/** playerDps 메모 */
export const playerDpsM = (lv, T = BOSS_FIGHT_SEC) => { const k = lv + ':' + T; if (!_pd.has(k)) _pd.set(k, playerDps(lv, T)); return _pd.get(k); };
/** 레벨 lv 플레이어의 전투력(장비·스킬 투자 포함) = 권장 전투력의 기준 */
export function cpAt(lv) { const s = playerAtM(lv), inv = investSkills(s), t = tierSkills(s, inv); return cpOf(stats(s), inv, Object.fromEntries(Object.keys(inv).map((id) => [id, tierGainPct(t[id] || 0)]))); } // 기대 티어 포함

// ---------- 몹 쿼리: 구(Lv30) 수치의 타수·피격률을 새 레벨로 옮긴다 ----------
/** 몹의 고향 지역(처음 등장하는 지역) */
export const homeRegion = (type) => (REGIONS.find((r) => r.mobs.includes(type)) || REGIONS[0]).id;
/** 레벨 lv가 속한 지역 */
export const regionAtLv = (lv) => Object.keys(REGION_LV).find((r) => lv <= REGION_LV[r][1]) || 'distillery';
/** 레벨 lv가 속한 맵(밴드) */
export const mapAtLv = (lv) => Object.keys(MAP_REGION).find((m) => { const [a, b] = bandOf(m); return lv >= a && lv <= b; }) || 'distillery';
const baseExp = (id) => ENEMIES[id]._base?.exp ?? ENEMIES[id].exp;
const regionOf = (id) => REGIONS.find((r) => r.id === id);
/** 맵 1킬 평균 경험치: 밴드 레벨의 HUNT_SHARE를 BAND_MIN분 사냥으로 채우도록 (엘리트 보정 포함) */
const _mx = new Map();
export function mapExp(mapId) {
  if (_mx.has(mapId)) return _mx.get(mapId);
  const [r, d] = MAP_REGION[mapId], R = regionOf(r), [lo, hi] = bandOf(mapId);
  const need = (cumulativeExp(hi) - cumulativeExp(lo)) * HUNT_SHARE;
  const v = need / ((BAND_MIN[d] / 60) * R.killsPerHour * (1 + (ELITE_EXP - 1) * R.elite));
  _mx.set(mapId, v);
  return v;
}
/** 몹 종류별 경험치 비율(지역 평균 대비) — 강한 몹이 더 준다 */
const expRatio = (type, region) => { const R = regionOf(region); return baseExp(type) / (R.mobs.reduce((a, id) => a + baseExp(id), 0) / R.mobs.length); };
const _mob = new Map();
/** 일반 몹 type의 레벨 lv 수치 { ...def, lv, hp, dmg, exp } (필드 보스·보스는 그대로). mapId가 없으면 lv가 속한 밴드 맵 */
export function mobAt(type, lv, mapId = mapAtLv(lv)) {
  const def = ENEMIES[type];
  if (!def || def.mini) return def;
  const key = type + '@' + lv + '@' + mapId;
  if (_mob.has(key)) return _mob.get(key);
  const b = def._base || def, ref = OLD_REF_LV[homeRegion(type)];
  const s0 = stats(playerAtM(ref)), s1 = stats(playerAtM(lv));
  const hits = b.hp / (s0.atk * BASIC_MULT);                         // 구 기준 타수 유지
  const pct = Math.max(0.01, (b.dmg - s0.def * 0.6) / s0.hp);         // 구 기준 피격률 유지
  const out = { ...def, lv, hp: Math.round(hits * s1.atk * BASIC_MULT), dmg: Math.round(pct * s1.hp + s1.def * 0.6), exp: Math.max(1, Math.round(mapExp(mapId) * expRatio(type, MAP_REGION[mapId][0]))) };
  _mob.set(key, out);
  return out;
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
  eachStep(def, (c) => { m = Math.max(m, c.action.dmg || 0, c.action.act?.dmg || 0); }); // 연계 단계 포함
  return m;
}

/** 보스 전투 시간(초). bossDpsMul = 받는 피해 배율의 체력 가중 실효값(최종 보스 추출 뚜껑 약점 구간, 없으면 1) */
// patternDpsMul = 가중치 패턴 보스의 화력 손실(이동·분신·어둠), cutSec = 페이즈 전환 연출(공격 불가) 합 — 기존 보스는 1·0
export const bossTTK = (id) => { const d = BOSSES[id] || ENEMIES[id], T = d.ttkT || BOSS_FIGHT_SEC; return d.hp / (playerDpsM(BOSS_LV[id], T).dps * bossDpsMul(d) * patternDpsMul(d, T)) + cutSec(d); };

/** 맵 표(하위 뎁스): 밴드·몹 레벨·1킬 경험치·밴드 사냥 시간(분) */
export function mapTable() {
  return Object.keys(MAP_REGION).map((m) => {
    const [r, d] = MAP_REGION[m], R = regionOf(r), lv = mapLv(m), [lo, hi] = bandOf(m);
    const mean = R.mobs.reduce((a, id) => a + mobAt(id, lv, m).exp, 0) / R.mobs.length;
    const perHour = R.killsPerHour * mean * (1 + (ELITE_EXP - 1) * R.elite);
    const need = (cumulativeExp(hi) - cumulativeExp(lo)) * HUNT_SHARE;
    return { map: m, region: r, depth: d, band: lo + '~' + hi, mobLv: lv, expPerKill: Math.round(mean), minutes: +((need / perHour) * 60).toFixed(1), minPerLv: +(((need / perHour) * 60) / Math.max(1, hi - lo)).toFixed(1) };
  });
}

/** 지역 표: 대표 레벨, 몹 타수, 피격%, 구간 사냥 시간(h) = 하위 뎁스 밴드 시간 합 */
export function regionTable() {
  const mt = mapTable();
  return REGIONS.map((r) => {
    const lv = REF_LV[r.id];
    const hits = r.mobs.map((id) => hitsToKill(mobAt(id, lv).hp, lv));
    const avgHits = hits.reduce((a, b) => a + b, 0) / hits.length;
    const dmg = Math.max(...r.mobs.map((id) => mobAt(id, lv).dmg));
    const mins = mt.filter((x) => x.region === r.id).reduce((a, x) => a + x.minutes, 0);
    return { region: r.id, lv, hitsNormal: +avgHits.toFixed(2), hitsMin: +Math.min(...hits).toFixed(2), hitsMax: +Math.max(...hits).toFixed(2), hitsElite: +(avgHits * ELITE_HP).toFixed(1),
      maxHitPct: +hitPct(dmg, lv).toFixed(3), need: cumulativeExp(REGION_LV[r.id][1]) - cumulativeExp(REGION_LV[r.id][0]), hours: +(mins / 60).toFixed(2) };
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
