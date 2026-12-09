// 최종 보스 검은 증류체(boss4) 규칙 — 순수 함수, Phaser 무관 (설계: docs/superpowers/specs/2026-12-07-final-boss-design.md)
// 가열(화구·열기 고리) → 응축(흘림·흡수·반대 효과) → 추출(뚜껑 열림 = 약점, 증류된 기억)
// boss.js가 이 계획 함수로 위치·시각을 받아 그리기만 한다. 테스트: tests/finalBoss.test.mjs

export const FINAL_ID = 'boss4';
/** 페이즈 이름(인덱스 = 패턴 러너 phaseIndex) — [scenario-writer 검수 대상] 토스트 문구 */
export const FB_PHASES = [
  { key: 'heat', name: '가열', toast: '바닥 화구가 달아오른다. 터진 자리로 비켜라' },
  { key: 'condense', name: '응축', toast: '삼킨 것을 쏟아 낸다. 도로 빨려 가기 전에 주워라' },
  { key: 'extract', name: '추출', toast: '뚜껑이 들썩인다. 열린 틈에 몰아쳐라' },
];

/** 예고 규칙(초) */
export const FB_RULE = {
  minWarn: 0.5,      // 직접 공격(열기 고리·기억·파편)의 러너 예고
  zoneWarn: 1.0,     // 화구·응축 방울: 칸마다 예고 → 폭발
  absorbWarn: 1.2,   // 흡수 예고(드롭을 주울 시간)
  lidWarn: 0.6,      // 뚜껑 들썩임
  fogArm: 0.8,       // 되쏜 안개: 생긴 뒤 이만큼은 피해 없음
};
/** 기존 군주 패턴 타입 — 추출 페이즈의 memory 안에서만 쓴다 */
export const LEGACY_TYPES = ['summon', 'puddle', 'charge', 'shockwave', 'ring', 'teleport', 'fan', 'slam'];
/** 같은 청록 빛(뭉치 테두리 #4fcdc6와 같은 램프) — 8단계 어둠→밝음 */
export const TEAL = ['#0b1a1c', '#16282a', '#194547', '#3f8987', '#4fcdc6', '#7fe3dc', '#a3f6f4', '#ffffff'];
export const TEAL_HEX = 0x4fcdc6;

// ───────── 가열: 화구 ─────────
/** 화구 18개: 보스 집(home) 기준 6열 × 3행(px) */
export const BURNER_COLS = [-160, -96, -32, 32, 96, 160];
export const BURNER_ROWS = [-80, 0, 80];
export const burnerSockets = (home) => BURNER_ROWS.flatMap((dy) => BURNER_COLS.map((dx) => ({ x: home.x + dx, y: home.y + dy, dx, dy })));

/**
 * 장판 계획. 반환 [{ x, y, r, warnAt, boomAt }] (초, 실행 시점 기준)
 *   pattern 'sweep'  = 열 단위로 한쪽 끝에서 반대쪽 끝(방향은 rng)
 *   pattern 'ring'   = 안쪽 열 → 바깥 열
 *   pattern 'scatter'= 대상(target) 둘레 n곳(응축 방울)
 */
export function zonePlan(a, home, target = home, rng = Math.random) {
  const warn = a.warn ?? FB_RULE.zoneWarn, step = a.step ?? 0.3, r = a.r ?? 20;
  let groups;
  if (a.pattern === 'scatter') {
    groups = Array.from({ length: a.n || 4 }, (_, i) => [{
      x: Math.round(target.x + (i === 0 ? 0 : (rng() * 2 - 1) * 56)),   // 첫 방울은 대상 발밑
      y: Math.round(target.y + (i === 0 ? 0 : (rng() * 2 - 1) * 36)),
    }]);
  } else {
    const s = burnerSockets(home);
    if (a.pattern === 'ring') groups = [32, 96, 160].map((d) => s.filter((p) => Math.abs(p.dx) === d));
    else {
      const cols = rng() < 0.5 ? BURNER_COLS : [...BURNER_COLS].reverse();
      groups = cols.map((dx) => s.filter((p) => p.dx === dx));
    }
  }
  return groups.flatMap((g, i) => g.map((p) => ({ x: p.x, y: p.y, r, warnAt: +(i * step).toFixed(3), boomAt: +(i * step + warn).toFixed(3) })));
}
/** 열기 고리: 보스에서 거리 d가 [rIn, rOut]이면 맞는다(안쪽 품·바깥은 안전) */
export const inHeatRing = (a, d) => d >= a.rIn && d <= a.rOut;

// ───────── 응축: 흘림·흡수·반대 효과 ─────────
export const SPILL_POOL = ['herb', 'water', 'mana'];
/** 흘림: 첫 개는 항상 체력 물약(흡수 → 독 안개를 배우게), 나머지는 싼 재료·마나 결정 */
export function spillItems(n, rng = Math.random) {
  return Array.from({ length: n }, (_, i) => (i === 0 ? 'hp_potion' : SPILL_POOL[Math.floor(rng() * SPILL_POOL.length)]));
}
export const ABSORB = {
  cap: 4,                       // 한 번 흡수에 되쏘는 효과 최대 수
  fog: { r: 22, life: 4, tick: 0.5, dmgMul: 0.5 },  // 독 안개(체력 물약의 반대)
  drain: { r: 22, life: 4, tick: 0.5, mpPct: 0.08 }, // 마력 흡수 안개(마력 물약의 반대)
  shard: { n: 6, speed: 70 },   // 재료 → 파편 탄
};
const OPPOSITE = { hp_potion: 'fog', hp_potion2: 'fog', mp_potion: 'drain', mp_potion2: 'drain', mana: 'drain' };
/** 흡수한 드롭 1개 → 반대 효과. 골드는 흡수하지 않는다(null) */
export const absorbEffect = (item) => (item === 'gold' ? null : OPPOSITE[item] || 'shard');
/** 흡수 계획: 드롭 목록 → 되쏠 효과(안개 우선, 최대 cap개) */
export function absorbPlan(items, cap = ABSORB.cap) {
  const order = { fog: 0, drain: 1, shard: 2 };
  return items.map(absorbEffect).filter(Boolean).sort((a, b) => order[a] - order[b]).slice(0, cap);
}

// ───────── 추출: 뚜껑(약점) ─────────
/** 페이즈 피해 배율: guard가 있는 페이즈만 뚜껑 상태로 바뀐다 */
export function guardMul(phase, lidOpen) {
  const g = phase?.guard;
  if (!g) return 1;
  return lidOpen ? g.open : g.closed;
}
const cycleTime = (ph) => ph.cycle.reduce((t, m) => t + m.telegraph + m.recover, 0);
/** 행동 실행 시각(주기 안, 초) 목록 */
function actTimes(ph) {
  let t = 0;
  return ph.cycle.map((m) => { t += m.telegraph; const at = t; t += m.recover; return at; });
}
/** 약점 노출 비율 u = 열린 시간 / 주기 (다음 뚜껑 전까지로 자름) */
export function weakUptime(ph) {
  const T = cycleTime(ph), at = actTimes(ph);
  const lids = ph.cycle.map((m, i) => (m.action.type === 'lid' ? i : -1)).filter((i) => i >= 0);
  let open = 0;
  lids.forEach((i, k) => {
    const next = k + 1 < lids.length ? at[lids[k + 1]] : at[lids[0]] + T;
    open += Math.min(ph.cycle[i].action.open, next - at[i]);
  });
  return T ? open / T : 0;
}
/** 페이즈 체력 몫(hpBelow 차이) */
export const phaseShares = (def) => def.phases.map((p, i) => p.hpBelow - (def.phases[i + 1]?.hpBelow ?? 0));
/** 페이즈 평균 피해 배율 f = u·open + (1−u)·closed (guard 없으면 1) */
export function phaseDmgFactor(ph) {
  if (!ph.guard) return 1;
  const u = weakUptime(ph);
  return u * ph.guard.open + (1 - u) * ph.guard.closed;
}
/** TTK 모형 실효 배율 m = 1 / Σ(몫 / f). balance.bossTTK·tuning.bossQuery가 곱한다. guard 없는 보스 = 1 */
export function bossDpsMul(def) {
  if (!def?.phases?.some((p) => p.guard)) return 1;
  const sh = phaseShares(def);
  return 1 / def.phases.reduce((a, p, i) => a + sh[i] / phaseDmgFactor(p), 0);
}
/** 기억 패턴이 뚜껑 열린 동안 실행되는지: [{ i, dt, open }] (dt = 앞 뚜껑 실행 뒤 기억 실행까지) */
export function memoryWindows(ph) {
  const at = actTimes(ph), out = [];
  let lid = null;
  ph.cycle.forEach((m, i) => {
    if (m.action.type === 'lid') lid = i;
    if (m.action.type === 'memory') out.push({ i, of: m.action.of, dt: lid == null ? Infinity : +(at[i] - at[lid]).toFixed(3), open: lid == null ? 0 : ph.cycle[lid].action.open });
  });
  return out;
}

// ───────── 공명 컷(C) ─────────
/** 가열 → 응축 전환 때 재생할 공명 컷: 저장당 첫 번째 = 'full', 이후 = 'short', 그 외 null */
export function resonanceDue(flags, prev, now) {
  if (!(prev === 0 && now >= 1)) return null;
  return flags?.fb_resonance ? 'short' : 'full';
}

// ───────── 데이터 검사 ─────────
/** boss4 정의가 규칙을 지키는지. 반환 = 문제 문자열 목록(빈 배열이면 통과) */
export function checkFinal(def) {
  const out = [], P = def.phases || [];
  if (P.length !== 3) out.push(`페이즈 ${P.length}개 (3 필요)`);
  const hp = P.map((p) => p.hpBelow);
  if (hp.some((v, i) => i && v >= hp[i - 1])) out.push(`hpBelow 내림차순 아님 ${hp}`);
  const has = (pi, t) => P[pi]?.cycle.some((m) => m.action.type === t);
  if (!has(0, 'burners') || !has(0, 'heatRing')) out.push('가열: 화구·열기 고리 필요');
  if (!has(1, 'spill') || !has(1, 'absorb')) out.push('응축: 흘림·흡수 필요');
  if (P[1]) { const c = P[1].cycle.map((m) => m.action.type); if (c.indexOf('spill') > c.indexOf('absorb')) out.push('응축: 흘림이 흡수보다 먼저'); }
  if (!has(2, 'lid') || !has(2, 'memory') || !P[2]?.guard) out.push('추출: 뚜껑·기억·guard 필요');
  P.forEach((ph, pi) => ph.cycle.forEach((m, mi) => {
    const a = m.action, at = `단계${pi} #${mi} ${a.type}`;
    if (LEGACY_TYPES.includes(a.type)) out.push(`${at}: 기존 패턴은 추출의 memory 안에서만`);
    if (a.type === 'memory') {
      if (pi !== 2) out.push(`${at}: 기억은 추출에서만`);
      if (!LEGACY_TYPES.includes(a.act?.type)) out.push(`${at}: 기억 내용은 군주 패턴 타입`);
    }
    const tele = m.telegraph;
    if (['heatRing', 'memory'].includes(a.type) && tele < FB_RULE.minWarn) out.push(`${at}: 예고 ${tele}s < ${FB_RULE.minWarn}`);
    if (a.type === 'absorb' && tele < FB_RULE.absorbWarn) out.push(`${at}: 흡수 예고 ${tele}s < ${FB_RULE.absorbWarn}`);
    if (a.type === 'lid' && tele < FB_RULE.lidWarn) out.push(`${at}: 뚜껑 예고 ${tele}s < ${FB_RULE.lidWarn}`);
    if (['burners', 'drip'].includes(a.type) && !((a.warn ?? FB_RULE.zoneWarn) >= FB_RULE.zoneWarn)) out.push(`${at}: 장판 예고 ${a.warn}s < ${FB_RULE.zoneWarn}`);
  }));
  if (P[2]) {
    for (const w of memoryWindows(P[2])) if (!(w.dt < w.open)) out.push(`추출 기억 #${w.i}: 뚜껑 열림(${w.open}s) 밖에서 실행(${w.dt}s)`);
    const kinds = new Set(memoryWindows(P[2]).map((w) => w.of));
    for (const b of ['boss1', 'boss2', 'boss3']) if (!kinds.has(b)) out.push(`추출: ${b}의 기억 없음`);
  }
  return out;
}
