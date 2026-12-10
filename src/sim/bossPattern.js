// 데이터 주도 보스 패턴 러너 (Phaser 없음 — node 테스트 가능)
// Phase = { hpBelow, cycle: Move[], pick?, haste?, cut?, name? }, Move = { telegraph, action, recover, w?, key? }
//   pick 없음      = cycle 순서대로 반복(기존 보스)
//   pick 'weighted' = 가중치(w, 기본 1) 무작위 선택, 같은 공격(key) 연속 금지. 난수 = 러너 rng(게임은 시드 난수 src/sim/rng.js)
//   action.type 'combo' = action.steps(Move[])를 차례로 실행(단계마다 예고를 따로 낸다)
//   haste { below, mul } = 체력 비율이 below 미만이면 recover × mul (바쁨 시간 busyOf 아래로는 줄지 않음)
//   cut { kind, ms } = 이 단계로 넘어올 때 전환 연출(src/sim/bossIntro.js PHASE_CUT, boss.js bossPhaseCut). 연출 중 보스 무적·조작 정지
// step(dt, hpRatio) → telegraph 시작 시 {type:'telegraph', of, dur}, telegraph 종료 시 action 반환
import { spiralBusy, fanBusy, bellBusy } from './bossAttacks.js';
import { TTK } from './levelDesign.js';

/** 이동 1개를 실행 단계 목록으로(콤보는 펼친다) */
export const stepsOf = (m) => (m.action?.type === 'combo' ? m.action.steps : [m]);
/** 같은 공격 판별 키: key가 없으면 행동 타입(콤보는 단계 타입을 +로 이음) */
export const moveKey = (m) => m.key || (m.action.type === 'combo' ? m.action.steps.map((s) => s.action.type).join('+') : m.action.type);
/** 보스 정의의 모든 실행 단계를 방문: fn(step, phaseIndex, entryIndex, stepIndex, phase) — 순서 고정(tuning 스냅샷이 이 순서에 기댄다) */
export function eachStep(def, fn) {
  (def.phases || []).forEach((ph, pi) => ph.cycle.forEach((m, mi) => stepsOf(m).forEach((s, si) => fn(s, pi, mi, si, ph))));
}
/** 행동이 끝날 때까지 다음 행동을 미뤄야 하는 시간(초): 연발·파동·어둠 */
export function busyOf(a) {
  switch (a.type) {
    case 'blind': return a.dur || 0;
    case 'spiral': return spiralBusy(a);
    case 'aimedFan': return fanBusy(a);
    case 'bellWave': return bellBusy(a);
    case 'lightLanes': return a.warn ?? 1.2;
    default: return 0;
  }
}
const hasteOf = (ph, hp) => (ph.haste && hp < ph.haste.below ? ph.haste.mul : 1);
/** 단계의 실제 recover(가속 반영, 바쁨 시간 하한) */
export const recoverOf = (m, ph, hp = 1) => {
  const k = hasteOf(ph, hp);
  return k === 1 ? m.recover : Math.max(m.recover * k, busyOf(m.action));
};

export function createPatternRunner(boss, rng = Math.random) {
  const phases = boss.phases;
  let queue = [], idx = -1, lastKey = null, st = 'tele', started = false, t = 0;
  const pick = (ph) => {
    const c = ph.cycle;
    if (ph.pick === 'weighted') {
      let pool = c.map((m, i) => i).filter((i) => moveKey(c[i]) !== lastKey);
      if (!pool.length) pool = c.map((m, i) => i);
      const tot = pool.reduce((s, i) => s + (c[i].w ?? 1), 0);
      let r = rng() * tot;
      idx = pool[pool.length - 1];
      for (const i of pool) { r -= c[i].w ?? 1; if (r < 0) { idx = i; break; } }
    } else idx = (idx + 1) % c.length;
    lastKey = moveKey(c[idx]);
    runner.entry = c[idx];
    queue = stepsOf(c[idx]).slice();
  };
  const reset = (key = null) => { queue = []; idx = -1; lastKey = key; st = 'tele'; started = false; t = 0; };
  const runner = {
    phaseIndex: 0,
    rng,
    /** 현재 단계를 처음부터 다시(컷 뒤 예고 없이 행동이 나가지 않게). last = 직전 공격으로 칠 key(컷에서 이미 쓴 공격 연속 방지) */
    restart(last = null) { reset(last); },
    step(dt, hpRatio) {
      // 단계는 앞으로만 진행: hpBelow 가 hpRatio 이하로 내려간 가장 뒤 단계
      let pi = runner.phaseIndex;
      while (pi + 1 < phases.length && hpRatio < phases[pi + 1].hpBelow) pi++;
      if (pi !== runner.phaseIndex) { runner.phaseIndex = pi; reset(); }
      const ph = phases[pi], out = [];
      t += dt;
      for (let guard = 0; guard < 64; guard++) {
        if (!queue.length) pick(ph);
        const m = queue[0], tele = m.telegraph || 0;
        if (st === 'tele') {
          runner.current = m; // 예고 시점에 action 세부(장판 모양용)를 볼 수 있게
          if (!started) { started = true; if (tele > 0) out.push({ type: 'telegraph', of: m.action.type, dur: tele }); }
          if (t < tele) break;
          t -= tele; out.push(m.action); st = 'rec';
        }
        const rec = recoverOf(m, ph, hpRatio);
        if (t < rec) break;
        t -= rec; queue.shift(); st = 'tele'; started = false;
      }
      return out;
    },
  };
  return runner;
}

// ───────── 요청 6: 시야 제한(blind) 규칙 — 그림자 사제 전용 ─────────
// 예고(telegraph) ≥ minWarn 초, 지속 dur ≤ maxDur 초, recover ≥ dur (어둠 동안 보스의 새 행동 없음 = 반드시 회피 가능)
// 콤보 안의 blind 다음 단계는 예고 ≥ afterWarn (어둠 직후 공격도 보고 피할 수 있게)
export const BLIND_RULE = { minWarn: 1.0, maxDur: 5, afterWarn: 0.6, owners: ['boss3'] };
/** 보스 정의의 blind 동작이 규칙을 지키는지. 반환 = 문제 문자열 목록(빈 배열이면 통과) */
export function checkBlind(id, def, rule = BLIND_RULE) {
  const out = [];
  eachStep(def, (m, pi, mi, si) => {
    if (m.action.type !== 'blind') return;
    const at = `${id} 단계${pi} #${mi}${si ? '.' + si : ''}`;
    if (!rule.owners.includes(id)) out.push(`${at}: blind는 ${rule.owners.join('·')} 전용`);
    if (!(m.telegraph >= rule.minWarn)) out.push(`${at}: 예고 ${m.telegraph}s < ${rule.minWarn}s`);
    if (!(m.action.dur > 0 && m.action.dur <= rule.maxDur)) out.push(`${at}: 지속 ${m.action.dur}s (0~${rule.maxDur}s)`);
    if (!(m.recover >= m.action.dur)) out.push(`${at}: recover ${m.recover}s < 지속 ${m.action.dur}s (어둠 중 공격)`);
    const next = stepsOf(def.phases[pi].cycle[mi])[si + 1];
    if (next && !((next.telegraph || 0) >= rule.afterWarn)) out.push(`${at}: 어둠 직후 ${next.action.type} 예고 ${next.telegraph}s < ${rule.afterWarn}s`);
  });
  return out;
}

// ───────── 일반 공격 타입 규칙(spiral·aimedFan·decoy·lightLanes·bellWave·combo) ─────────
// minWarn = 러너 예고 최소(초). zoneWarn = 장판 자체 예고 최소(빛기둥). 바쁨(busyOf) 동안은 다음 공격을 쌓지 않는다(recover ≥ busy)
export const PATTERN_RULE = {
  minWarn: { spiral: 0.5, aimedFan: 0.5, decoy: 0.5, lightLanes: 0.3, bellWave: 0.6, ring: 0.4, teleport: 0.3 },
  zoneWarn: 1.0,
  comboMax: 3,          // 연계 단계 수 상한(짧은 연계)
  decoyPopMax: 0.03,    // 분신 1개가 받아 내는 피해 상한(보스 최대 체력 비율)
  huntLifeMax: 10,      // 사냥 유령이 쫓는 최대 시간(초) — 어둠 뒤까지 남아 쌓이지 않게
};
export const PATTERN_TYPES = ['spiral', 'aimedFan', 'decoy', 'lightLanes', 'bellWave', 'combo'];
/** 새 타입·weighted·combo·haste·cut 규칙 검사. 반환 = 문제 문자열 목록 */
export function checkPattern(id, def, rule = PATTERN_RULE) {
  const out = [];
  (def.phases || []).forEach((ph, pi) => {
    if (ph.pick && ph.pick !== 'weighted') out.push(`${id} 단계${pi}: 모르는 pick ${ph.pick}`);
    if (ph.pick === 'weighted') {
      if (new Set(ph.cycle.map(moveKey)).size < 2) out.push(`${id} 단계${pi}: weighted는 서로 다른 공격 2개 이상(연속 금지)`);
      ph.cycle.forEach((m, mi) => { if (!((m.w ?? 1) > 0)) out.push(`${id} 단계${pi} #${mi}: 가중치 ${m.w}`); });
    }
    if (ph.haste && !(ph.haste.below > 0 && ph.haste.below < 1 && ph.haste.mul >= 0.5 && ph.haste.mul < 1)) out.push(`${id} 단계${pi}: haste ${JSON.stringify(ph.haste)}`);
    if (ph.cut && !(ph.cut.ms >= 1000 && ph.cut.ms <= 1500)) out.push(`${id} 단계${pi}: 전환 연출 ${ph.cut.ms}ms (1000~1500)`);
    ph.cycle.forEach((m, mi) => {
      if (m.action.type !== 'combo') return;
      const S = m.action.steps || [];
      if (S.length < 2 || S.length > rule.comboMax) out.push(`${id} 단계${pi} #${mi}: 연계 단계 ${S.length}개 (2~${rule.comboMax})`);
      if (S.some((s) => s.action.type === 'combo')) out.push(`${id} 단계${pi} #${mi}: 연계 안에 연계`);
    });
  });
  eachStep(def, (m, pi, mi, si) => {
    const a = m.action, at = `${id} 단계${pi} #${mi}${si ? '.' + si : ''} ${a.type}`;
    const need = rule.minWarn[a.type];
    if (PATTERN_TYPES.includes(a.type) || (need && stepsOf(def.phases[pi].cycle[mi]).length > 1)) {
      if (need != null && !((m.telegraph || 0) >= need)) out.push(`${at}: 예고 ${m.telegraph}s < ${need}s`);
    }
    if (!(m.recover >= busyOf(a) - 1e-9)) out.push(`${at}: recover ${m.recover}s < 바쁨 ${busyOf(a).toFixed(2)}s (공격 겹침)`);
    if (a.type === 'lightLanes' && !((a.warn ?? 1.2) >= rule.zoneWarn)) out.push(`${at}: 빛기둥 예고 ${a.warn}s < ${rule.zoneWarn}s`);
    if (a.type === 'lightLanes' && !((a.safe || 2) >= 1)) out.push(`${at}: 안전 줄 없음`);
    if (a.type === 'decoy' && !(a.pop > 0 && a.pop <= rule.decoyPopMax && a.life > 0)) out.push(`${at}: 분신 pop ${a.pop}·life ${a.life}`);
    if (a.hunt && !(a.hunt.windup >= 0.4 && a.hunt.life > 0 && a.hunt.life <= rule.huntLifeMax)) out.push(`${at}: 사냥 예고 ${a.hunt.windup}s·지속 ${a.hunt.life}s (예고 ≥0.4, 지속 ≤${rule.huntLifeMax})`);
    if (a.type === 'bellWave' && !(Array.isArray(a.r) && a.r.length && a.r.every((r) => r > 0))) out.push(`${at}: 파동 반지름`);
  });
  return out;
}

// ───────── TTK 모형(가중치 패턴 보스) ─────────
// 보스가 플레이어 화력을 깎는 시간(초, 공격 1회당): 자리 옮기기·분신에 낭비·어둠 속에서 못 침.
// 2026-12-10 실측 보정(docs/balance/calibration_boss3_2026-12-10.md, 로그 1개): 페이즈별 보스 DPS 2427 · 1093 · 2608(시뮬 2709)
//   1·3페이즈는 기존 계수와 맞고(잔차 0.865·1.00 → 보스 계수 dpsCalib), 2페이즈만 크게 느림(보스 피해가 없는 1.5초 이상 구간 135초/175초).
//   분신에 쏟은 피해 14281(보스 체력 2.5%) → 낭비 계수 0.08, 나머지는 '어둠 = 그 시간 전부' + '분신이 있는 동안 진짜 찾기 37%'로 나눠 맞춤
export const DPS_LOSS = {
  teleport: () => 0.6,                                                     // 다시 붙는 시간
  spiral: (a) => spiralBusy(a) * 0.25,                                      // 틈 따라 도는 동안 일부만 공격
  bellWave: () => 0.6,                                                      // 멀리 물러났다 돌아옴
  lightLanes: () => 0.5,                                                    // 안전 줄로 이동
  blind: (a) => (a.dur || 0) * 1.0,                                         // 어둠 동안은 거의 못 친다(실측)
  decoy: (a, ttk) => (a.n || 2) * (a.pop || 0) * ttk * 0.08 + (a.life || 0) * 0.37, // 분신 낭비 + 진짜 찾기(실측)
};
// 구 계수(2026-12-09): ACC 기준값(ACC_BASE_UPTIME)은 이 표로 고정 계산한다(실측 보정이 기준을 흔들지 않게)
const DPS_LOSS_V1 = { ...DPS_LOSS, blind: (a) => (a.dur || 0) * 0.4, decoy: (a, ttk) => (a.n || 2) * (a.pop || 0) * ttk * 0.5 };
/** 단계 실효 화력 비율 f = 1 − 평균 손실 / 평균 시간 (가중치 기대값) */
export function phaseUptime(ph, ttk = TTK.lord, LOSS = DPS_LOSS) {
  let time = 0, loss = 0, W = 0;
  for (const m of ph.cycle) {
    const w = ph.pick === 'weighted' ? m.w ?? 1 : 1;
    W += w;
    for (const s of stepsOf(m)) { time += w * ((s.telegraph || 0) + s.recover); loss += w * (LOSS[s.action.type]?.(s.action, ttk) || 0); }
  }
  return time ? Math.max(0.25, 1 - loss / time) : 1; // 하한 0.25(실측 2페이즈 0.36까지 표현)
}
const rawMul = (P, ttk, LOSS) => 1 / P.reduce((s, p, i) => s + (p.hpBelow - (P[i + 1]?.hpBelow ?? 0)) / phaseUptime(p, ttk, LOSS), 0);
// 보정 기준: 보스전 명중 계수(balance ACC)는 구 그림자 사제 패턴(링·순간이동·어둠, 2026-12-09 실측 226.6초)으로 맞춰져 있어
// 그 패턴의 손실은 이미 ACC에 들어 있다. 같은 모형으로 구 패턴 값을 계산해 기준으로 나눈다(이중 계산 방지)
export const ACC_REF_PATTERN = { phases: [
  { hpBelow: 1, cycle: [
    { telegraph: 0.4, action: { type: 'ring' }, recover: 1.8 }, { telegraph: 0.4, action: { type: 'ring' }, recover: 1.8 },
    { telegraph: 0.4, action: { type: 'teleport' }, recover: 1.2 }, { telegraph: 0.4, action: { type: 'ring' }, recover: 1.8 },
    { telegraph: 1.4, action: { type: 'blind', dur: 3.5 }, recover: 3.8 }] },
  { hpBelow: 0.5, cycle: [
    { telegraph: 0.4, action: { type: 'ring' }, recover: 1.23 }, { telegraph: 0.4, action: { type: 'ring' }, recover: 1.23 },
    { telegraph: 0.4, action: { type: 'teleport' }, recover: 1.74 }, { telegraph: 1.2, action: { type: 'blind', dur: 4.5 }, recover: 4.8 }] }] };
export const ACC_BASE_UPTIME = rawMul(ACC_REF_PATTERN.phases, TTK.lord, DPS_LOSS_V1);
/** 체력 가중 실효 배율 m = (1 / Σ(몫/f)) ÷ ACC_BASE_UPTIME (상한 1) × def.dpsCalib(그 보스 실측 잔차, 기본 1).
 *  weighted 단계가 없는 보스(기존 패턴) = 1 → 다른 보스 수치는 그대로 */
export function patternDpsMul(def, ttk = def?.ttkT || TTK.lord) {
  const P = def?.phases || [];
  if (!P.some((p) => p.pick === 'weighted')) return 1;
  return Math.min(1, rawMul(P, ttk, DPS_LOSS) / ACC_BASE_UPTIME) * (def.dpsCalib ?? 1);
}
/** 전환 연출 합(초): 이 동안은 공격할 수 없으니 TTK 모형에서 뺀다 */
export const cutSec = (def) => (def?.phases || []).reduce((s, p) => s + (p.cut?.ms || 0) / 1000, 0);
