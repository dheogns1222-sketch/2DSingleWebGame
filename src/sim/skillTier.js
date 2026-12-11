// 스킬 티어(연금 승급) — 순수 로직, Phaser 무관. 설계: docs/superpowers/specs/2026-12-07-skill-tier-design.md
// 축 구분: 강화(Lv1~5, 마법 포인트) = 수치 / 티어(0~Ⅲ, 솥에서 끓인 스킬 결정) = 성질(부가 효과).
// 티어 효과는 resolveSkill 결과에 '전투 로직이 실제로 읽는 필드'(mult·heal·absorb·slow·chain·shards·drain·mp·cd·regen·reflect·buffPow·mpOnHit·mpOnKill·mpGain)
// 와 새 필드 embers(잔불 초, world/skills.js가 읽음)만 덧붙인다 → 런타임·밸런스 시뮬레이터·스킬 카드가 같은 값을 본다.
import { SKILLS } from '../data/skills.js';
import { NODE_OF, BRANCHES } from '../data/skillTree.js';
import { resolveSkill, skillLv, MAX_LV } from './skillLevels.js';
import { expToNext } from '../data.js';

export const MAX_TIER = 3;
export const TIER_NAME = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ'];
// 티어 색 램프(연금 청록 계열 — 강화의 계열색·금테와 구분). 배지·FX 보조색
export const TIER_COLOR = ['', '#9fe8dc', '#2ad4c0', '#e8fffb'];
// 공통 위력 상승(mult·heal·absorb에 곱). 강화 한 단계(약 +15~25%)보다 작게 — 티어의 주인공은 성질
export const TIER_POW = [0, 0.06, 0.12, 0.2];
/** 티어 t의 위력 상승 비율(0~0.2). 전투력(levelDesign.cpOf)이 스킬 레벨 점수에 곱한다 */
export const tierGainPct = (t) => TIER_POW[Math.max(0, Math.min(MAX_TIER, t | 0))];
// 승급 조건: 강화 단계(slv) · 캐릭터 레벨(lv) · 결정(item) · 골드(gold). 순서대로만 오른다
export const TIER_REQ = [
  null,
  { slv: 2, lv: 10, item: 'crystal_1', gold: 40 },
  { slv: 3, lv: 30, item: 'crystal_2', gold: 120 },
  { slv: 5, lv: 50, item: 'crystal_3', gold: 200 },
];

// 계열별 성질. ops = 후보 목록, 스킬에 맞는 첫 후보 하나만 적용(when). v = [_, Ⅰ, Ⅱ, Ⅲ] 누적 값
const has = (k) => (sk) => !!sk[k];
const dealer = (sk) => (sk.mult || 0) > 0 && !sk.buff;
export const TIER_FX = {
  fire: { name: '잔불', ops: [
    { when: (sk) => sk.buff === 'bless', field: 'buffPow', add: [0, 0.04, 0.07, 0.1], label: (v) => `장막 강화 +${Math.round(v * 100)}%p` },
    { when: dealer, field: 'embers', add: [0, 1.5, 2.5, 3.5], label: (v) => `잔불 ${v}초(맞은 자리에 불씨가 남음)` },
  ] },
  frost: { name: '서리 강화', ops: [
    { when: (sk) => sk.buff === 'shield', field: 'reflect', add: [0, 0.05, 0.1, 0.15], label: (v) => `피해 되돌림 +${Math.round(v * 100)}%p` },
    { when: dealer, field: 'slow', add: [0, 0.8, 1.5, 2.5], label: (v) => `둔화 +${v}초` },
  ] },
  storm: { name: '연쇄', ops: [
    { when: (sk) => sk.chain || sk.type === 'mine', field: 'chain', add: [0, 1, 2, 3], label: (v) => `연쇄 +${v}` },
    { when: dealer, field: 'shards', add: [0, 1, 2, 3], label: (v) => `전격 파편 +${v}` },
  ] },
  wind: { name: '돌풍', ops: [
    { when: has('buff'), field: 'dur', add: [0, 1, 2, 3], label: (v) => `지속 +${v}초` },
    { when: dealer, field: 'push', add: [0, 12, 20, 32], label: (v) => `밀쳐내기 +${v}px` },
  ] },
  earth: { name: '둔화·재생', ops: [
    { when: dealer, field: 'slow', add: [0, 1, 1.5, 2.5], label: (v) => `둔화 +${v}초` },
    { when: has('heal'), field: 'regen', add: [0, 1, 2, 3], label: (v) => `재생 +${v}초` },
  ] },
  shadow: { name: '흡혈', ops: [
    { when: dealer, field: 'drain', add: [0, 0.03, 0.05, 0.08], label: (v) => `흡혈 +${Math.round(v * 100)}%` },
  ] },
  alchemy: { name: '마력 효율', ops: [
    { when: has('mp'), field: 'mp', mul: [1, 0.9, 0.82, 0.75], label: (v) => `마력 소모 -${Math.round((1 - v) * 100)}%` },
    { when: has('mpOnHit'), field: 'mpOnHit', add: [0, 1, 1, 2], label: (v) => `명중 마력 +${v}` },
    { when: has('mpGain'), field: 'mpGain', add: [0, 0.03, 0.05, 0.08], label: (v) => `마력 회복 +${Math.round(v * 100)}%p` },
  ] },
  time: { name: '가속', ops: [
    { when: (sk) => (sk.cd || 0) > 0, field: 'cd', mul: [1, 0.92, 0.85, 0.78], label: (v) => `재사용 -${Math.round((1 - v) * 100)}%` },
  ] },
};

export const branchOf = (id) => NODE_OF[id]?.branch || null;
const pick = (branch, sk) => (TIER_FX[branch]?.ops || []).find((o) => o.when(sk)) || null;
const r2 = (x) => Math.round(x * 1000) / 1000;

/** 해석된 스킬 sk(resolveSkill 결과)에 티어 t 효과를 덧붙인 새 객체. 효과 설명은 out.tierFx */
export function applyTier(sk, t) {
  if (!sk) return sk;
  const tier = Math.max(0, Math.min(MAX_TIER, t | 0));
  const out = { ...sk, vis: { ...sk.vis }, tier };
  if (!tier) return out;
  const p = TIER_POW[tier], fx = [];
  if (out.mult > 0) out.mult = r2(out.mult * (1 + p));
  if (out.heal) out.heal = r2(out.heal * (1 + p));
  if (out.absorb) out.absorb = Math.round(out.absorb * (1 + p));
  fx.push(`위력 +${Math.round(p * 100)}%`);
  const op = pick(branchOf(sk.id), sk);
  if (op) {
    if (op.mul) { out[op.field] = op.field === 'mp' ? Math.round(out[op.field] * op.mul[tier]) : r2(out[op.field] * op.mul[tier]); fx.push(op.label(op.mul[tier])); }
    else { out[op.field] = r2((out[op.field] || 0) + op.add[tier]); fx.push(op.label(op.add[tier])); }
  }
  // 외형: 보조색을 티어 색으로(Ⅰ은 반쯤 섞음) · Ⅲ은 잔상 꼬리 + 바깥 테 링(world/skills.js)
  const pal = sk.vis.palette || [sk.color, '#ffffff'];
  out.vis.palette = [pal[0], tier === 1 ? mix(pal[1], TIER_COLOR[2]) : TIER_COLOR[tier]];
  out.vis.tierCol = TIER_COLOR[tier];
  if (tier >= 3) { out.vis.trail = true; out.vis.tierRing = true; }
  out.tierFx = fx;
  return out;
}
function mix(a, b) {
  const h = (s, i) => parseInt(s.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map((i) => Math.round((h(a, i) + h(b, i)) / 2).toString(16).padStart(2, '0')).join('');
}

/** 저장된 티어(0~3). skillTier 없음 = 0 (세이브 호환) */
export const tierOf = (s, id) => Math.max(0, Math.min(MAX_TIER, (s?.skillTier?.[id] | 0) || 0));
/** 강화 단계 slv에서 깨어 있는 최대 티어(망각으로 강화가 내려가면 티어는 남되 잠든다) */
export const tierCapBySlv = (slv) => TIER_REQ.reduce((m, r, i) => (r && slv >= r.slv ? i : m), 0);
/** 실제 적용 티어 = min(저장 티어, 강화 단계가 허락하는 티어). 미보유 0 */
export function effTier(s, id) {
  const lv = skillLv(s, id);
  return lv ? Math.min(tierOf(s, id), tierCapBySlv(lv)) : 0;
}
/** 상태 s에서 스킬 id의 최종 파라미터(강화 + 티어). 런타임 시전·슬롯·카드가 이것을 쓴다 */
export const skillFor = (s, id) => applyTier(resolveSkill(id, skillLv(s, id) || 1), effTier(s, id));
/** 강화 lv · 티어 t 의 파라미터(시뮬레이터·카드 미리보기) */
export const resolveTiered = (id, lv, t = 0) => applyTier(resolveSkill(id, lv), t);

/** 다음 티어 승급 판정 { ok, next, req, why[] } */
export function canTierUp(s, id) {
  const cur = tierOf(s, id), next = cur + 1, req = TIER_REQ[next];
  if (!SKILLS[id] || !NODE_OF[id]) return { ok: false, next, req: null, why: ['승급할 수 없는 마법'] };
  if (!req) return { ok: false, next, req: null, why: ['최대 티어'] };
  const why = [];
  if (!skillLv(s, id)) why.push('배우지 않은 마법');
  if (skillLv(s, id) < req.slv) why.push(`강화 Lv.${req.slv}${req.slv >= 5 ? '(각성)' : ''} 필요`);
  if ((s.lv || 1) < req.lv) why.push(`캐릭터 Lv.${req.lv} 필요`);
  if (!(s.inv?.[req.item] > 0)) why.push('결정 없음');
  if ((s.gold || 0) < req.gold) why.push(`골드 ${req.gold} 필요`);
  return { ok: !why.length, next, req, why };
}
/** 승급 실행(결정 1 + 골드 소모). 성공 시 새 티어, 실패 시 0 */
export function tierUp(s, id) {
  const c = canTierUp(s, id);
  if (!c.ok) return 0;
  s.inv[c.req.item] -= 1;
  if (s.inv[c.req.item] <= 0) delete s.inv[c.req.item];
  s.gold -= c.req.gold;
  (s.skillTier ||= {})[id] = c.next;
  return c.next;
}
/** 세이브 정리: 객체가 아니면 {}, 값은 0~3 정수, 모르는 스킬 제거. 멱등 */
export function migrateTier(s) {
  const src = s.skillTier && typeof s.skillTier === 'object' && !Array.isArray(s.skillTier) ? s.skillTier : {};
  const out = {};
  for (const [id, v] of Object.entries(src)) { const t = Math.max(0, Math.min(MAX_TIER, v | 0)); if (t && SKILLS[id] && NODE_OF[id]) out[id] = t; }
  s.skillTier = out;
  if (!s.lvRewards || typeof s.lvRewards !== 'object' || Array.isArray(s.lvRewards)) s.lvRewards = {};
  if (typeof s.overExp !== 'number' || !(s.overExp >= 0)) s.overExp = 0;
  return s;
}

/** 슬롯 배지 데이터: { tier, label, color, asleep } (티어 0이면 null) */
export function tierBadge(s, id) {
  const t = tierOf(s, id);
  if (!t) return null;
  const e = effTier(s, id);
  return { tier: t, eff: e, label: TIER_NAME[t], color: TIER_COLOR[Math.max(1, e)], asleep: e < t };
}
/** 카드용: 다음 티어 효과 미리보기 문구 */
export function tierPreview(id, t, lv = 5) {
  const sk = resolveSkill(id, lv);
  return sk ? applyTier(sk, t).tierFx || [] : [];
}

// ───────── 레벨업 보상 체계(마일스톤) ─────────
// 기존 레벨업(마법 포인트 +1·슬롯 해금·syncLevelSkills)은 그대로. 10레벨마다 결정 원석·촉매·결정 레시피 힌트를 더 준다.
// 힌트 레벨 = 그 티어 승급 조건 레벨(TIER_REQ.lv)과 같게 → '열리는 순간 만들 수 있다'.
export const LEVEL_REWARDS = {
  10: { items: { crystal_ore: 2 }, hint: 'crystal_1', title: '승급의 문 Ⅰ', sub: '이제 흐린 스킬 결정을 끓일 수 있다' },
  20: { items: { crystal_ore: 2, catalyst: 1 } },
  30: { items: { crystal_ore: 3 }, hint: 'crystal_2', title: '승급의 문 Ⅱ', sub: '맑은 스킬 결정 조합이 떠올랐다' },
  40: { items: { crystal_ore: 3, catalyst: 1 } },
  50: { items: { crystal_ore: 4 }, hint: 'crystal_3', title: '승급의 문 Ⅲ', sub: '마지막 조합, 빛나는 스킬 결정' },
  60: { items: { crystal_ore: 4, catalyst: 1 } },
  70: { items: { crystal_ore: 5, catalyst: 1 } },
  80: { items: { crystal_ore: 6, catalyst: 2 }, title: '견습의 끝', sub: '넘치는 경험은 이제 솥 바닥에 원석으로 맺힌다' },
};
export const MILESTONES = Object.keys(LEVEL_REWARDS).map(Number).sort((a, b) => a - b);
// 만렙 이후: 넘친 경험치가 이만큼 쌓일 때마다 결정 원석 1 (Lv79→80 필요량과 같음)
export const OVERFLOW_EXP = expToNext(MAX_LV - 1);
export const OVERFLOW_ITEM = 'crystal_ore';

/** 레벨 lv까지 누적 지급 원석 수 */
export const oreUpTo = (lv) => MILESTONES.filter((m) => m <= lv).reduce((a, m) => a + (LEVEL_REWARDS[m].items.crystal_ore || 0), 0);

/** 아직 받지 않은 마일스톤(현재 레벨 이하) */
export const pendingRewards = (s) => MILESTONES.filter((m) => m <= (s.lv || 1) && !s.lvRewards?.[m]);

/** 받지 않은 마일스톤 보상을 지급(아이템 + 힌트). 반환 [{lv, items, hint, title, sub}]. 멱등. giveHint는 주입(순환 import 방지) */
export function claimRewards(s, giveHint) {
  s.lvRewards ||= {};
  const out = [];
  for (const m of pendingRewards(s)) {
    const R = LEVEL_REWARDS[m];
    for (const [id, n] of Object.entries(R.items)) s.inv[id] = (s.inv[id] || 0) + n;
    if (R.hint && giveHint) giveHint(s, R.hint, 99);
    s.lvRewards[m] = true;
    out.push({ lv: m, ...R });
  }
  return out;
}

/** 만렙 이후 경험치 n → 원석 개수(상태 갱신). 만렙 전이면 0 */
export function overflowExp(s, n) {
  if ((s.lv || 1) < MAX_LV || !(n > 0)) return 0;
  s.overExp = (s.overExp || 0) + n;
  const k = Math.floor(s.overExp / OVERFLOW_EXP);
  if (k) { s.overExp -= k * OVERFLOW_EXP; s.inv[OVERFLOW_ITEM] = (s.inv[OVERFLOW_ITEM] || 0) + k; }
  return k;
}

// ───────── 시뮬레이터 가정(balance·economy 공용) ─────────
// 레벨 lv 플레이어는 받은 원석(oreUpTo)을 전부 결정으로 끓여, 슬롯 스킬 중 순위(rank 순서)대로 조건이 되는 데까지 승급했다고 가정.
// 티어 k 승급 원석 비용 = k (결정 Ⅱ = 결정 Ⅰ + 원석, 결정 Ⅲ = 결정 Ⅱ + 원석).
export const ORE_PER_STEP = [0, 1, 2, 3];
/** rank = 스킬 id 배열(우선순위), lvs = {id: 강화 lv}. 반환 {id: tier} */
export function plannedTiers(lv, rank, lvs) {
  let ore = oreUpTo(lv);
  const t = Object.fromEntries(rank.map((id) => [id, 0]));
  for (let k = 1; k <= MAX_TIER; k++) {
    const req = TIER_REQ[k];
    if (lv < req.lv) break;
    for (const id of rank) {
      if (t[id] !== k - 1 || (lvs[id] || 1) < req.slv || !NODE_OF[id]) continue;
      if (ore < ORE_PER_STEP[k]) return t;
      ore -= ORE_PER_STEP[k];
      t[id] = k;
    }
  }
  return t;
}
export { BRANCHES };
