// P6·P2 재화·해금 측정 모형 (순수 함수, Phaser 무관). balance.js와 같은 방식: 런타임이 쓰는 데이터·함수를 import 해서 표를 계산한다.
// 측정 전용 — 이 파일은 어떤 수치도 바꾸지 않는다. 목표 구간은 미정(TBD), 표는 '현재 데이터가 무엇을 만들어 내는가'만 보인다.
//
// 시간축 = balance.js 사냥 시간 모형: 지역마다 이동·제작 오버헤드 → 맵(뎁스 밴드) 사냥(mapTable 분) → 그 맵 보스(TTK × 재도전 배수).
// 처치 수 = 지역 시간당 처치(progression.REGIONS.killsPerHour) × 밴드 사냥 시간.
import { ITEMS, ENEMIES, BOSSES, RECIPES, SHOP, SMITH_SHOP, MINI_REWARD, MAPS, FORGET, SLOT_LEVELS, BOSS_HINTS, VILLAGE_INVEST } from '../data.js';
import { newState, stats, goldMul } from '../state.js';
import { QUESTS } from '../story/quests.js';
import { REGIONS } from './progression.js';
import { cost as upCost } from './upgrade.js';
import { makeRng } from './rng.js';
import { BRANCHES, TIER_LV } from '../data/skillTree.js';
import { applyLevelDesign } from './tuning.js';
import { playerAtM, playerDpsM, mapTable, bossTable, totalHours } from './balance.js';
import { LEVEL_REWARDS, MILESTONES, TIER_REQ, MAX_TIER } from './skillTier.js';
import { MAP_REGION, bandOf, mapsOf, GEAR_LV, REGION_LV } from './levelDesign.js';

// ───────── 런타임 사본 (Phaser 모듈 안에 인라인이라 import 불가. tests/economy.test.mjs가 원본 소스와 대조한다) ─────────
export const RT = {
  sellDiv: 2,                 // economy.js sell: max(1, floor(price / 2))
  chestGold: [15, 40],        // interact.js openChest: Between(15, 40) × 맵 배수
  chestMapMul: { forest: 1, d1: 2, d1b: 2, volcano: 2, d2: 3, d2b: 3, cathedral: 3, d3: 4, d3b: 4, distillery: 5 },
  chestItems: [2, 3],         // 상자 아이템 수 Between(2, 3), 풀 = 맵 몹 드롭 + 아래 3종
  chestExtraPool: ['herb', 'water', 'glowshroom'],
  chestPotionP: 0.5,          // 체력 물약 50%
  bossGoldBase: 50, bossGoldStep: 50, // boss.js killBoss: def.gold ?? 50 + 50 × 번호
  miniExtraDrops: 3,          // enemies.js 필드 보스: 드롭 + 3개 + (hp_potion2 | rage_potion) 50:50
  deathLoss: 0.3,             // enemies.js die: 소지 골드 30% 손실
  gatherPerNode: [1, 2],      // interact.js 채집 Between(1, 2)
  rescue: { d1: ['glowshroom', 3], d2: ['hard_shell', 3], d3: ['ghost_ess', 2] }, // extras.js RESCUE
  smithyStage: 2,             // ui.js openShop: 강화 탭 = story.stage ≥ 2 (m3 완료 = 용암 골렘 처치 후)
  overheadMin: 0.15 * 60,     // balance.totalHours 기본 지역 오버헤드 0.15h
  bossRetry: 1.5,             // balance.totalHours 보스전 실패·재도전 배수
};

// ───────── 행동 가정 (ASSUMPTION — 실측 아님. P12 플레이 로그로 보정할 대상) ─────────
export const A = {
  SELL_SHARE: 0.5,            // 가정: 지역에서 남은 재료(필요분 제외) 중 판매 비율. 표에는 0%·100% 범위도 함께 표시
  SELL_OLD_GEAR: true,        // 가정: 장비 교체 시 이전 장비를 판다(강화 수치는 판매가에 영향 없음)
  GEAR_SOURCE: ['buy', 'mini', 'craft', 'quest'], // 가정: 장비 획득 경로 우선순위(가게 구매 > 필드 보스 > 제작 > 퀘스트 보상)
  POTIONS_PER_BOSS: { hp_potion: 3, mp_potion: 3 }, // 가정: 보스 도전 1회당 상점 물약 소비(구매). × RT.bossRetry
  POTIONS_PER_HUNT_HOUR: { hp_potion: 0, mp_potion: 0 }, // 가정: 사냥 중 물약(미측정 → 0)
  GATHER_VISITS: 1,           // 가정: 채집 지점(H·W)은 맵당 1회 채집
  CHESTS_OPENED: 1,           // 가정: 맵 보물상자 전부 개봉(비율)
  KILL_WEIGHT: 'spawnCap',    // 가정: 몹 종류별 처치 비율 = 스폰 지점 cap / 지점 종류 수 합(E 지점은 맵 enemies 균등, cap 3)
  ELITE: 'REGIONS.elite',     // 가정: 엘리트 비율 = balance.js와 같은 progression.REGIONS[].elite (스포너 쿨다운 미반영)
  PUZZLE_AT_BOSS: true,
  INVEST: true,               // 가정: 마을 복구 투자는 열린 지역(군주 처치 다음 지역)에서 바로 한다
  CATALYST_PER_BOSS: 1,       // 가정: 온실 투자 뒤 보스 도전 1회당 솥 촉매 구매 수 × RT.bossRetry       // 가정: 던전 퍼즐은 그 층 보스 처치 직전에 푼다(해금 시점 계산용)
};
export const MC = { seed: 20261207, samples: 10000 };

// ───────── 기본 쿼리 ─────────
const mean2 = ([a, b]) => (a + b) / 2;
const sellPrice = (id) => Math.max(1, Math.floor((ITEMS[id]?.price || 0) / RT.sellDiv));
const regionDef = (r) => REGIONS.find((x) => x.id === r);
const gridCount = (m, ch) => (MAPS[m]?.grid || []).join('').split(ch).length - 1;
const isBoss = (id) => !!BOSSES[id] || !!ENEMIES[id]?.mini;
const defOf = (id) => BOSSES[id] || ENEMIES[id];
const add = (o, k, v) => { if (v) o[k] = (o[k] || 0) + v; return o; };

/** 맵 몹 비율 { type: 0~1 } (A.KILL_WEIGHT) */
export function mobWeights(m) {
  const M = MAPS[m], w = {};
  const pts = [...Array(gridCount(m, 'E')).fill({ cap: 3 }), ...(M.spawns || [])];
  for (const p of pts) { const ts = p.types?.length ? p.types : M.enemies || []; for (const t of ts) add(w, t, (p.cap ?? 3) / ts.length); }
  const sum = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v / sum]));
}
const eliteOf = (m) => regionDef(MAP_REGION[m][0]).elite;

/** 맵 1킬당 재료 기대 개수 { item: n } — 엘리트는 확정 드롭 + 1개 */
export function dropsPerKill(m) {
  const e = eliteOf(m), out = {};
  for (const [t, w] of Object.entries(mobWeights(m))) { const [item, p] = ENEMIES[t].drop; add(out, item, w * ((1 - e) * p + e * 2)); }
  return out;
}
/** 맵 1킬 아이템 개수 분포 [P0, P1, P2] */
export function killDist(m, item) {
  const e = eliteOf(m); let p1 = 0, p2 = 0;
  for (const [t, w] of Object.entries(mobWeights(m))) { const [it, p] = ENEMIES[t].drop; if (it === item) { p1 += w * (1 - e) * p; p2 += w * e; } }
  return [1 - p1 - p2, p1, p2];
}

// ───────── 시간축 (balance 모형) ─────────
let _tl = null;
/** 구간 목록 [{kind:'overhead'|'hunt'|'boss', region, map?, id?, lo?, hi?, t0, t1, kills?}] (분), bossAt {id: 처치 분} */
export function timeline() {
  if (_tl) return _tl;
  applyLevelDesign();
  const mt = Object.fromEntries(mapTable().map((x) => [x.map, x])), bt = Object.fromEntries(bossTable().map((b) => [b.id, b]));
  const segs = [], bossAt = {};
  let t = 0;
  for (const R of REGIONS) {
    segs.push({ kind: 'overhead', region: R.id, t0: t, t1: (t += RT.overheadMin) });
    for (const m of mapsOf(R.id)) {
      const [lo, hi] = bandOf(m), mins = mt[m].minutes;
      segs.push({ kind: 'hunt', region: R.id, map: m, lo, hi, t0: t, t1: (t += mins), kills: (R.killsPerHour * mins) / 60 });
      const M = MAPS[m], ids = [...(M.minis || []).map((x) => x.type).sort((a, b) => bt[a].lv - bt[b].lv), ...(M.boss ? [M.boss] : [])];
      for (const id of ids) { segs.push({ kind: 'boss', region: R.id, map: m, id, t0: t, t1: (t += (bt[id].ttk * RT.bossRetry) / 60) }); bossAt[id] = t; }
    }
  }
  _tl = { segs, bossAt, end: t, hours: totalHours() };
  return _tl;
}
const huntSegs = () => timeline().segs.filter((s) => s.kind === 'hunt');
const mapStart = (m) => (m === 'town' ? 0 : huntSegs().find((s) => s.map === m)?.t0 ?? Infinity);
/** 레벨 lv 도달 분 (밴드 안 선형) */
export function minuteAtLv(lv) {
  const s = huntSegs().find((x) => lv >= x.lo && lv <= x.hi) || huntSegs().at(-1);
  return s.t0 + ((Math.min(lv, s.hi) - s.lo) / Math.max(1, s.hi - s.lo)) * (s.t1 - s.t0);
}
/** 분 → 지역. 경계 시각(보스 처치 = 다음 지역 오버헤드 시작)은 앞 구간(그 보스의 지역)으로 본다 */
export function regionAtMinute(t) {
  const { segs } = timeline();
  return (segs.find((s) => t > s.t0 && t <= s.t1) || (t <= 0 ? segs[0] : segs.at(-1))).region;
}

// ───────── 획득 가능 시점 (분) ─────────
const _avail = new Map();
/** 아이템을 처음 얻을 수 있는 분(가장 이른 경로). 경로 없음 = Infinity */
export function availMinute(id, seen = new Set()) {
  if (_avail.has(id)) return _avail.get(id);
  if (seen.has(id)) return Infinity;
  seen.add(id);
  const c = [];
  if ((SHOP.includes(id) || SMITH_SHOP.includes(id)) && ITEMS[id].price > 0) c.push(0);
  if ((id === 'herb' && gridCount('town', 'H')) || (id === 'water' && gridCount('town', 'W'))) c.push(0);
  for (const s of huntSegs()) {
    const pool = Object.keys(mobWeights(s.map)), chest = (MAPS[s.map].enemies || []).map((e) => ENEMIES[e].drop[0]);
    if (pool.some((t) => ENEMIES[t].drop[0] === id) || (gridCount(s.map, 'o') && chest.includes(id))) { c.push(s.t0); break; }
  }
  for (const [b, t] of Object.entries(timeline().bossAt)) if (defOf(b).drop === id || defOf(b).drop?.[0] === id || MINI_REWARD[b] === id) c.push(t);
  for (const [m, [it]] of Object.entries(RT.rescue)) if (it === id) c.push(mapStart(m));
  // 낚싯대는 s2 의뢰 수락 때 지급(완료 아님) → s2 선행(after) 완료 시점. 황금 잉어는 숲 거울 호수
  if (id === 'fish_carp' || id === 'fish_silver' || id === 'fish_gold') c.push(Math.max(QUESTS.s2.after ? questMinute(QUESTS.s2.after, seen) : 0, id === 'fish_gold' ? mapStart('forest') : 0));
  for (const r of RECIPES.filter((x) => x.id === id)) c.push(Math.max(...r.in.map((x) => availMinute(x, new Set(seen)))));
  for (const [q, Q] of Object.entries(QUESTS)) if (Q.reward?.items?.[id]) c.push(questMinute(q, seen));
  const v = c.length ? Math.min(...c) : Infinity;
  _avail.set(id, v);
  return v;
}
const _qm = new Map();
/** 퀘스트 완료 가능 분 = 단계 조건·선행 퀘스트 중 가장 늦은 것 */
export function questMinute(qid, seen = new Set()) {
  if (_qm.has(qid)) return _qm.get(qid);
  const Q = QUESTS[qid], { bossAt } = timeline(), ts = [0];
  for (const [k, P] of Object.entries(QUESTS)) if (P.next === qid) ts.push(questMinute(k, seen));
  if (Q.after) ts.push(questMinute(Q.after, seen));
  if (Q.trigger?.type === 'enter') ts.push(mapStart(Q.trigger.target));
  for (const st of Q.steps) {
    const g = st.goal;
    if (g.type === 'enter' || g.type === 'rescue') ts.push(mapStart(g.target));
    else if (g.type === 'solve') ts.push(puzzleMinute(g.target, seen));
    else if (g.type === 'killBoss') ts.push(bossAt[g.target]);
    else if (g.type === 'kill') ts.push(ENEMIES[g.target]?.mini ? bossAt[g.target] : Math.min(...huntSegs().filter((s) => mobWeights(s.map)[g.target]).map((s) => s.t0)));
    else if (g.type === 'collect' || g.type === 'brew') ts.push(availMinute(g.target, new Set(seen)));
  }
  const v = Math.max(...ts);
  _qm.set(qid, v);
  return v;
}
/** 퍼즐 해결 분: A.PUZZLE_AT_BOSS면 그 층 보스 직전(보스 시작 분), 아니면 맵 진입. d2 바위는 서리 물약 필요 */
export function puzzleMinute(m, seen = new Set()) {
  const { segs } = timeline();
  let t = A.PUZZLE_AT_BOSS ? (segs.find((s) => s.kind === 'boss' && s.map === m)?.t0 ?? mapStart(m)) : mapStart(m);
  if (MAPS[m]?.puzzle?.type === 'rock' || m === 'd2') t = Math.max(t, availMinute('frost_potion', new Set(seen)));
  return t;
}

// ───────── 장비 경로 (balance.playerAt 의 GEAR 가정을 playerAt 결과에서 역산) ─────────
/** GEAR 단계별 { lv, minute, region, equip, up, newItems, dropped } */
export function gearSteps() {
  let prev = { equip: {}, equipLv: {} };
  return GEAR_LV.map((lv) => {
    const s = playerAtM(lv), equip = Object.values(s.equip).filter(Boolean);
    const before = Object.values(prev.equip).filter(Boolean);
    const out = { lv, minute: minuteAtLv(lv), region: regionAtMinute(minuteAtLv(lv)), equip, up: { ...s.equipLv }, prevUp: { ...prev.equipLv },
      newItems: equip.filter((id) => !before.includes(id)), dropped: before.filter((id) => !equip.includes(id)) };
    prev = s;
    return out;
  });
}
/** 장비 획득 경로 후보 [{src, minute, gold, mats}] */
export function gearSources(id) {
  const out = [];
  if ((SMITH_SHOP.includes(id) || SHOP.includes(id)) && ITEMS[id].price > 0) out.push({ src: 'buy', minute: 0, gold: ITEMS[id].price, mats: {} });
  for (const [b, it] of Object.entries(MINI_REWARD)) if (it === id) out.push({ src: 'mini', minute: timeline().bossAt[b], gold: 0, mats: {}, from: b });
  for (const r of RECIPES.filter((x) => x.id === id)) out.push({ src: 'craft', minute: availMinute(id), gold: 0, mats: r.in.reduce((o, m) => add(o, m, 1), {}) });
  for (const [q, Q] of Object.entries(QUESTS)) if (Q.reward?.items?.[id]) out.push({ src: 'quest', minute: questMinute(q), gold: 0, mats: {}, from: q });
  return out;
}
/** 장비 경로 표: 모형이 가정한 장착 분 vs 가장 이른 획득 분 */
export function gearTable() {
  const rows = [];
  for (const g of gearSteps()) for (const id of g.newItems) {
    const srcs = gearSources(id), pick = A.GEAR_SOURCE.map((k) => srcs.find((x) => x.src === k)).find(Boolean);
    const earliest = Math.min(...srcs.map((x) => x.minute));
    rows.push({ lv: g.lv, item: id, src: pick?.src, from: pick?.from, gold: pick?.gold || 0, mats: pick?.mats || {}, assumedMin: g.minute, availMin: pick?.minute ?? Infinity, earliestMin: earliest,
      late: (pick?.minute ?? Infinity) > g.minute + 1e-6, alt: srcs.map((x) => x.src + (x.from ? ':' + x.from : '') + '@' + (Number.isFinite(x.minute) ? Math.round(x.minute) : '∞')).join(' ') });
  }
  return rows;
}
/** 강화 표: GEAR 가정 강화 단계 vs 대장간 강화 개방(story.stage ≥ RT.smithyStage = m3 완료) */
export function upgradeTable() {
  const open = questMinute('m3');
  return gearSteps().map((g) => {
    let gold = 0; const mats = {};
    for (const id of g.equip) for (let k = g.prevUp[id] && !g.newItems.includes(id) ? g.prevUp[id] : 0; k < (g.up[id] || 0); k++) { const c = upCost(k); gold += c.gold; for (const [m, n] of Object.entries(c.mat)) add(mats, m, n); }
    return { lv: g.lv, region: g.region, up: Math.max(0, ...Object.values(g.up)), items: g.equip.length, gold, mats, assumedMin: g.minute, smithyOpenMin: open, blocked: g.minute < open && Math.max(0, ...Object.values(g.up)) > 0 };
  });
}

// ───────── 재료 소비 전개 ─────────
/** 레시피를 기본 재료로 전개 { mat: n } (가게·드롭 재료에서 멈춤) */
export function expandRecipe(id, n = 1, out = {}) {
  const r = RECIPES.find((x) => x.id === id);
  if (!r) return add(out, id, n);
  for (const m of r.in) { if (RECIPES.some((x) => x.id === m)) expandRecipe(m, n, out); else add(out, m, n); }
  return out;
}

// ───────── 스킬 티어(연금 승급) ─────────
/** 레벨 lv에서 balance가 가정한 기대 티어 {id: tier} (balance.tierSkills) */
export const tiersAt = (lv) => playerDpsM(lv).tier || {};
/** 레벨 구간 (lo, hi]에서 새로 오른 티어 단계 수 [_, Ⅰ, Ⅱ, Ⅲ] — 각 단계 = 결정 1개 제작 + 승급 골드 */
export function tierSteps(lo, hi) {
  const cnt = (lv) => { const n = [0, 0, 0, 0]; for (const t of Object.values(tiersAt(lv))) for (let k = 1; k <= t; k++) n[k]++; return n; };
  const a = lo >= 1 ? cnt(lo) : [0, 0, 0, 0], b = cnt(hi);
  return b.map((x, k) => Math.max(0, x - a[k]));
}
/** 티어 표: 지역별 레벨 구간·마일스톤 지급·기대 티어 단계·결정 재료·승급 골드 */
export function tierTable() {
  return REGIONS.map((R) => {
    const [lo, hi] = REGION_LV[R.id], lo0 = R.id === 'forest' ? 0 : lo;
    const ms = MILESTONES.filter((m) => m > lo0 && m <= hi), steps = tierSteps(lo0, hi), mats = {}, give = {};
    for (const m of ms) for (const [it, n] of Object.entries(LEVEL_REWARDS[m].items)) add(give, it, n);
    let gold = 0;
    for (let k = 1; k <= MAX_TIER; k++) if (steps[k]) { gold += steps[k] * TIER_REQ[k].gold; expandRecipe(TIER_REQ[k].item, steps[k], mats); } // 결정 Ⅱ·Ⅲ은 아래 결정을 다시 끓이므로 원석이 1·2·3개
    const t = tiersAt(hi);
    return { region: R.id, lo: lo0, hi, milestones: ms, give, steps, mats, gold, tiers: t };
  });
}

// ───────── 지역 경제 표 ─────────
/** 지역별 골드 유입·소비·순·누적 + 재료 수지. 반환 { rows, mats } */
export function economyTable() {
  const { segs, bossAt } = timeline(), regions = REGIONS.map((r) => r.id);
  const gear = gearTable(), ups = upgradeTable();
  const inv = {}; // 누적 재료 재고(기대값)
  let cum = 0;
  const rows = [], mats = [];
  for (const r of regions) {
    const g = { start: 0, mob: 0, chest: 0, mini: 0, boss: 0, quest: 0, oldGear: 0, sell: 0 }, sink = { gear: 0, upgrade: 0, potion: 0, matBuy: 0, invest: 0, catalyst: 0, tier: 0 };
    const ri = ['forest', 'volcano', 'cathedral', 'distillery'].indexOf(r);
    const mIn = {}, mOut = {};
    if (r === regions[0]) g.start = newState().gold;
    let kills = 0, minutes = 0;
    for (const s of segs.filter((x) => x.region === r)) {
      minutes += s.t1 - s.t0;
      if (s.kind === 'hunt') {
        const gm = goldMul(playerAtM(Math.round((s.lo + s.hi) / 2)));
        kills += s.kills;
        g.mob += s.kills * Object.entries(mobWeights(s.map)).reduce((a, [t, w]) => a + w * mean2(ENEMIES[t].gold), 0) * gm;
        for (const [it, n] of Object.entries(dropsPerKill(s.map))) add(mIn, it, n * s.kills);
        const nc = gridCount(s.map, 'o') * A.CHESTS_OPENED;
        g.chest += nc * mean2(RT.chestGold) * (RT.chestMapMul[s.map] || 1);
        const pool = [...(MAPS[s.map].enemies || ['slime']).map((e) => ENEMIES[e].drop[0]), ...RT.chestExtraPool];
        for (const it of pool) add(mIn, it, (nc * mean2(RT.chestItems)) / pool.length);
        if (MAPS[s.map].potionChest !== false) add(mIn, 'hp_potion', nc * RT.chestPotionP);
        add(mIn, 'herb', gridCount(s.map, 'H') * mean2(RT.gatherPerNode) * A.GATHER_VISITS);
        add(mIn, 'water', gridCount(s.map, 'W') * mean2(RT.gatherPerNode) * A.GATHER_VISITS);
        if (RT.rescue[s.map]) add(mIn, RT.rescue[s.map][0], RT.rescue[s.map][1]);
        for (const [p, n] of Object.entries(A.POTIONS_PER_HUNT_HOUR)) sink.potion += (n * (s.t1 - s.t0) / 60) * ITEMS[p].price;
      } else if (s.kind === 'boss') {
        const d = defOf(s.id), gm = goldMul(playerAtM(d.lv || 1));
        if (ENEMIES[s.id]?.mini) { g.mini += mean2(d.gold) * gm; add(mIn, d.drop[0], 1 + RT.miniExtraDrops); add(mIn, 'hp_potion2', 0.5); add(mIn, 'rage_potion', 0.5); }
        else { g.boss += (d.gold ?? RT.bossGoldBase + RT.bossGoldStep * Number(s.id.slice(-1))) * gm; add(mIn, d.drop, 1); }
        for (const [p, n] of Object.entries(A.POTIONS_PER_BOSS)) sink.potion += n * RT.bossRetry * ITEMS[p].price;
        if (A.INVEST && ri >= 1) sink.catalyst += A.CATALYST_PER_BOSS * RT.bossRetry * ITEMS.catalyst.price;
      }
    }
    // 퀘스트 보상(완료 가능 분이 이 지역) · 퀘스트 연성 요구
    for (const [q, Q] of Object.entries(QUESTS)) {
      if (regionAtMinute(questMinute(q)) !== r) continue;
      g.quest += Q.reward?.gold || 0;
      for (const [it, n] of Object.entries(Q.reward?.items || {})) if (ITEMS[it].kind !== 'equip') add(mIn, it, n);
      for (const st of Q.steps) if (st.goal.type === 'brew') expandRecipe(st.goal.target, 1, mOut);
    }
    if (regionAtMinute(puzzleMinute('d2')) === r) expandRecipe('frost_potion', 1, mOut); // d2 바위 퍼즐
    // 장비 경로
    for (const x of gear.filter((y) => regionAtMinute(y.assumedMin) === r)) { sink.gear += x.gold; for (const [m, n] of Object.entries(x.mats)) { if (RECIPES.some((rr) => rr.id === m)) expandRecipe(m, n, mOut); else add(mOut, m, n); } }
    if (A.SELL_OLD_GEAR) for (const gs of gearSteps().filter((y) => y.region === r)) for (const id of gs.dropped) g.oldGear += sellPrice(id);
    for (const u of ups.filter((y) => y.region === r)) { sink.upgrade += u.gold; for (const [m, n] of Object.entries(u.mats)) add(mOut, m, n); }
    if (A.INVEST) for (const v of VILLAGE_INVEST.filter((x) => x.stage === ri)) { sink.invest += v.gold; for (const [m, n] of Object.entries(v.mats)) add(mOut, m, n); }
    // 스킬 티어: 레벨 마일스톤 지급(원석·촉매) → 기대 티어 단계만큼 결정 제작(원석 + 지역 재료)·승급 골드
    const tt = tierTable().find((x) => x.region === r);
    for (const [it, n] of Object.entries(tt.give)) add(mIn, it, n);
    for (const [it, n] of Object.entries(tt.mats)) add(mOut, it, n);
    sink.tier += tt.gold;
    // 재료 수지 → 부족분 구매(가게 재료) · 잉여 판매
    const keys = [...new Set([...Object.keys(mIn), ...Object.keys(mOut), ...Object.keys(inv)])];
    let sellAll = 0;
    for (const k of keys) {
      const before = inv[k] || 0, net = (mIn[k] || 0) - (mOut[k] || 0);
      let after = before + net;
      if (after < 0 && SHOP.includes(k)) { sink.matBuy += -after * ITEMS[k].price; after = 0; }
      const surplus = Math.max(0, Math.min(after, mIn[k] || 0)); // 이번 지역에서 들어온 것 중 남는 양만 판매 후보
      const sv = ITEMS[k].kind === 'key' ? 0 : surplus * sellPrice(k);
      sellAll += sv;
      after -= surplus * A.SELL_SHARE * (ITEMS[k].kind === 'key' ? 0 : 1);
      inv[k] = after;
      if (mIn[k] || mOut[k]) mats.push({ region: r, item: k, in: +(mIn[k] || 0).toFixed(1), out: +(mOut[k] || 0).toFixed(1), stock: +after.toFixed(1), short: after < -1e-6 });
    }
    g.sell = sellAll * A.SELL_SHARE;
    const gin = Object.values(g).reduce((a, b) => a + b, 0), gout = Object.values(sink).reduce((a, b) => a + b, 0);
    const net = gin - gout;
    cum += net;
    const R = regionDef(r), lvRef = Math.round((REGION_LV[r][0] + REGION_LV[r][1]) / 2), hp = stats(playerAtM(lvRef)).hp;
    rows.push({ region: r, minutes: +minutes.toFixed(1), kills: Math.round(kills), goldIn: round(g), goldInTotal: Math.round(gin), sinks: round(sink), sinkTotal: Math.round(gout),
      net: Math.round(net), cum: Math.round(cum), netNoSell: Math.round(net - g.sell), netSellAll: Math.round(net - g.sell + sellAll),
      goldPerMin: +(gin / minutes).toFixed(1), deathLoss: Math.round(Math.max(0, cum) * RT.deathLoss), hpPotionPct: +(ITEMS.hp_potion.heal / hp).toFixed(3), refLv: lvRef, killsPerHour: R.killsPerHour });
  }
  return { rows, mats };
}
const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));

// ───────── 재료 획득 시도 수 (P7 측정 입력) ─────────
/** 목표 목록: 퀘스트 collect(드롭 재료) · 진행 필수 연성(d2 서리 물약) · 장비 제작 · 강화 재료 */
export function matTargets() {
  const out = [], { segs } = timeline();
  const dropMaps = (item) => huntSegs().filter((s) => killDist(s.map, item)[0] < 1).map((s) => s.map);
  // 필요한 맵에서 나오면 그 맵, 아니면 그 이전 마지막 드롭 맵, 없으면 첫 드롭 맵
  const mapFor = (item, need) => { const ms = dropMaps(item); if (!ms.length) return null; if (ms.includes(need)) return need; const t = mapStart(need); return ms.filter((m) => mapStart(m) <= t).at(-1) || ms[0]; };
  for (const [q, Q] of Object.entries(QUESTS)) for (const st of Q.steps) {
    const g = st.goal;
    if (g.type === 'collect' && dropMaps(g.target).length) out.push({ key: `${q}:${g.target}`, why: `퀘스트 ${q} ${Q.title}`, item: g.target, n: g.count || 1, map: mapFor(g.target, st.nav?.map || 'forest') });
  }
  for (const [it, n] of Object.entries(expandRecipe('frost_potion'))) if (dropMaps(it).length) out.push({ key: `d2:${it}`, why: 'd2 바위 퍼즐(서리 물약)', item: it, n, map: mapFor(it, 'd2') });
  const mapAt = (min) => (huntSegs().find((s) => min >= s.t0 && min < s.t1) || segs.filter((s) => s.kind === 'hunt' && s.t0 <= min).at(-1) || huntSegs()[0]).map;
  for (const gr of gearTable().filter((x) => x.src === 'craft')) for (const [it, n] of Object.entries(gr.mats)) if (dropMaps(it).length) out.push({ key: `craft:${gr.item}:${it}`, why: `제작 ${gr.item} (Lv${gr.lv})`, item: it, n, map: mapFor(it, mapAt(gr.assumedMin)) });
  for (const u of upgradeTable()) for (const [it, n] of Object.entries(u.mats)) if (dropMaps(it).length) out.push({ key: `up${u.up}:${it}`, why: `강화 +${u.up} 일괄(장비 ${u.items}개, Lv${u.lv})`, item: it, n, map: mapFor(it, mapAt(u.assumedMin)) });
  return out;
}

/** 닫힌 식(정확 DP): 1킬 분포 [P0,P1,P2]로 n개 모으는 처치 수 K의 중앙값·P90·평균 */
export function killsToCollect(dist, n, maxK = 200000) {
  if (n <= 0) return { median: 0, p90: 0, mean: 0 };
  let pr = new Float64Array(n + 1); pr[0] = 1; // pr[c] = c개(n에서 포화) 확률
  let mean = 0, median = null, p90 = null;
  for (let k = 1; k <= maxK; k++) {
    mean += 1 - pr[n]; // P(K ≥ k) = P(k-1킬 후 미달)
    const nx = new Float64Array(n + 1);
    for (let c = 0; c <= n; c++) { if (!pr[c]) continue; for (let d = 0; d < 3; d++) nx[Math.min(n, c + d)] += pr[c] * dist[d]; }
    pr = nx;
    if (median == null && pr[n] >= 0.5) median = k;
    if (p90 == null && pr[n] >= 0.9) p90 = k;
    if (p90 != null && 1 - pr[n] < 1e-9) break;
  }
  return { median, p90, mean: +mean.toFixed(1) };
}

/** 시드 고정 Monte Carlo: 실제 처치 과정(종류 → 엘리트 → 드롭 판정)을 반복. 같은 seed = 같은 결과 */
export function mcKills(m, item, n, { seed = MC.seed, samples = MC.samples } = {}) {
  const rnd = makeRng(seed), w = Object.entries(mobWeights(m)), e = eliteOf(m), ks = [];
  for (let i = 0; i < samples; i++) {
    let c = 0, k = 0;
    while (c < n && k < 1e6) {
      k++;
      let x = rnd(), t = w[w.length - 1][0];
      for (const [id, p] of w) { if ((x -= p) < 0) { t = id; break; } }
      const [it, p] = ENEMIES[t].drop, el = rnd() < e;
      if (it !== item) continue;
      if (el) c += 2; else if (rnd() < p) c += 1;
    }
    ks.push(k);
  }
  ks.sort((a, b) => a - b);
  const q = (f) => ks[Math.min(ks.length - 1, Math.ceil(f * ks.length) - 1)];
  return { seed, samples, median: q(0.5), p90: q(0.9), mean: +(ks.reduce((a, b) => a + b, 0) / ks.length).toFixed(1) };
}

/** 재료 표: 닫힌 식 + MC + 그 맵 밴드 처치 수 대비 비율 */
export function materialTable({ seed = MC.seed, samples = MC.samples } = {}) {
  const segOf = (m) => huntSegs().find((s) => s.map === m);
  return matTargets().map((x, i) => {
    const dist = killDist(x.map, x.item), cf = killsToCollect(dist, x.n), mc = mcKills(x.map, x.item, x.n, { seed: seed + i, samples });
    const s = segOf(x.map), kph = regionDef(MAP_REGION[x.map][0]).killsPerHour;
    return { ...x, perKill: +(dist[1] + 2 * dist[2]).toFixed(3), ...cf, mcSeed: mc.seed, mcN: mc.samples, mcMedian: mc.median, mcP90: mc.p90,
      p90Min: +((cf.p90 / kph) * 60).toFixed(1), p90Band: +(cf.p90 / s.kills).toFixed(2), p90Ratio: +(cf.p90 / Math.max(1, cf.median)).toFixed(2) };
  });
}
/** 망각 재료(상자 확률): 지역 상자를 전부 열어도 못 얻을 확률 = (1 - p)^상자 수. 낚시(FORGET.fish)는 별도 */
export function forgetTable() {
  return Object.entries(FORGET.items).map(([r, id]) => {
    const chests = mapsOf(r).reduce((a, m) => a + gridCount(m, 'o'), 0);
    return { region: r, item: id, chests, pChest: FORGET.chest, missAll: +Math.pow(1 - FORGET.chest, chests).toFixed(3), fishP: FORGET.fish, fishFor90: Math.ceil(Math.log(0.1) / Math.log(1 - FORGET.fish)) };
  });
}

// ───────── P2 해금 시점 ─────────
/** 해금 이벤트 [{minute, lv, what, kind}] 시간 순 + 직전 해금과의 간격(gap) · 큰 간격 표시(top3) */
export function unlockTimeline() {
  const { bossAt } = timeline(), ev = [];
  const lvAt = (t) => { const s = huntSegs().find((x) => t >= x.t0 && t <= x.t1) || huntSegs().filter((x) => x.t1 <= t).at(-1); return s ? Math.round(s.lo + Math.min(1, Math.max(0, (t - s.t0) / Math.max(1e-9, s.t1 - s.t0))) * (s.hi - s.lo)) : 1; };
  const push = (minute, what, kind) => ev.push({ minute, what, kind });
  TIER_LV.forEach((lv, i) => push(minuteAtLv(lv), `스킬 트리 ${i + 1}단계(Lv${lv})`, 'tree'));
  [...new Set(SLOT_LEVELS)].filter((l) => l > 1).forEach((l) => push(minuteAtLv(l), `스킬 슬롯 ${SLOT_LEVELS.filter((x) => x <= l).length}칸(Lv${l})`, 'slot'));
  const regs = REGIONS.map((r) => r.id);
  regs.forEach((r, i) => push(i ? bossAt[defOfLord(regs[i - 1])] : mapStart(mapsOf(r)[0]), `지역 진입: ${r}`, 'region'));
  for (const [id, t] of Object.entries(bossAt)) {
    const d = defOf(id), k = ENEMIES[id]?.mini ? 'mini' : /^lt/.test(id) ? 'lt' : id === 'boss4' ? 'final' : 'lord';
    const extra = [d.skill ? `마법서 ${d.skill}` : '', MINI_REWARD[id] ? `보상 ${MINI_REWARD[id]}` : '', BOSS_HINTS[id] ? `레시피 힌트 ${BOSS_HINTS[id].length}` : '', k === 'lt' ? '아래층 개방' : ''].filter(Boolean).join(', ');
    push(t, `${k === 'mini' ? '필드 보스' : k === 'lt' ? '문지기' : k === 'final' ? '최종' : '군주'} ${id} 처치${extra ? ' — ' + extra : ''}`, k === 'mini' ? 'mini' : 'boss');
  }
  push(questMinute('m3'), '대장간 강화 개방(m3 완료)', 'smithy');
  for (const B of Object.values(BRANCHES)) if (B.kind === 'special') for (const n of B.nodes) {
    const c = n.cond, ts = [];
    if (c.lords) ts.push(bossAt[['boss1', 'boss2', 'boss3'][c.lords - 1]]);
    if (c.lv) ts.push(minuteAtLv(c.lv));
    if (c.puzzles) ts.push(puzzleMinute(['d1', 'd2', 'd3'][c.puzzles - 1]));
    if (c.goldFish) ts.push(availMinute('fish_gold'));
    if (c.brewed) continue; // 조합 수 조건은 레시피 발견 모형이 없어 제외(모형 밖)
    push(Math.max(...ts), `특수 노드 ${n.id}(${Object.entries(c).map(([k, v]) => k + '=' + v).join(' ')})`, 'special');
  }
  ev.sort((a, b) => a.minute - b.minute);
  let prev = 0;
  for (const e of ev) { e.minute = +e.minute.toFixed(1); e.lv = lvAt(e.minute); e.gap = +(e.minute - prev).toFixed(1); prev = e.minute; }
  const top = [...ev].sort((a, b) => b.gap - a.gap).slice(0, 3).map((e) => e.gap);
  for (const e of ev) e.flag = e.gap > 0 && top.includes(e.gap);
  return ev;
}
const defOfLord = (r) => ({ forest: 'boss1', volcano: 'boss2', cathedral: 'boss3', distillery: 'boss4' })[r];
export { isBoss };
