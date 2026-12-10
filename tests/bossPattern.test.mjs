import test from 'node:test';
import assert from 'node:assert/strict';
import { createPatternRunner } from '../src/sim/bossPattern.js';

const ring = { type: 'ring', n: 12 };
const one = { phases: [{ hpBelow: 1, cycle: [{ telegraph: 0.5, action: ring, recover: 1 }] }] };

test('telegraph 후 action', () => {
  const r = createPatternRunner(one);
  assert.deepEqual(r.step(0.01, 1), [{ type: 'telegraph', of: 'ring', dur: 0.5 }]);
  assert.deepEqual(r.step(0.5, 1), [ring]);
});

test('HP 경계 단계 전환은 한 번', () => {
  const r = createPatternRunner({ phases: [
    { hpBelow: 1, cycle: [{ telegraph: 1, action: ring, recover: 1 }] },
    { hpBelow: 0.5, cycle: [{ telegraph: 1, action: { type: 'ring', n: 18 }, recover: 1 }] }] });
  r.step(0.1, 0.6); assert.equal(r.phaseIndex, 0);
  r.step(0.1, 0.49); assert.equal(r.phaseIndex, 1);
  r.step(0.1, 0.48); assert.equal(r.phaseIndex, 1);
});

test('recover 동안 action 없음', () => {
  const r = createPatternRunner(one);
  r.step(0.01, 1); r.step(0.5, 1);
  assert.deepEqual(r.step(0.5, 1), []);
  assert.deepEqual(r.step(0.4, 1), []);
});

test('cycle 순환', () => {
  const r = createPatternRunner({ phases: [{ hpBelow: 1, cycle: [
    { telegraph: 0.5, action: { type: 'ring', n: 1 }, recover: 0.5 },
    { telegraph: 0.5, action: { type: 'charge' }, recover: 0.5 }] }] });
  const seen = [];
  for (let i = 0; i < 40; i++) for (const a of r.step(0.1, 1)) if (a.type !== 'telegraph') seen.push(a.type);
  assert.deepEqual(seen.slice(0, 4), ['ring', 'charge', 'ring', 'charge']);
});

test('telegraph 0 이면 같은 step 에 action, 0초 recover 연쇄', () => {
  const r = createPatternRunner({ phases: [{ hpBelow: 1, cycle: [
    { telegraph: 0, action: { type: 'summon' }, recover: 0 },
    { telegraph: 0, action: { type: 'puddle' }, recover: 1 }] }] });
  assert.deepEqual(r.step(0.1, 1).map(a => a.type), ['summon', 'puddle']);
  assert.deepEqual(r.step(0.5, 1), []);
});

test('단계 전환 시 새 cycle 처음부터', () => {
  const r = createPatternRunner({ phases: [
    { hpBelow: 1, cycle: [{ telegraph: 5, action: ring, recover: 1 }] },
    { hpBelow: 0.5, cycle: [{ telegraph: 0.2, action: { type: 'charge' }, recover: 1 }] }] });
  r.step(0.1, 1);
  assert.deepEqual(r.step(0.3, 0.4).map(a => a.type), ['telegraph', 'charge']);
});

// ───────── 2026-12-09 그림자 사제 개편: 가중치 선택·연계·가속·일반 공격 타입(spiral·aimedFan·decoy·lightLanes·bellWave·combo) ─────────
import { BOSSES, PLAYER_BASE, MAPS } from '../src/data.js';
import { makeRng } from '../src/sim/rng.js';
import { checkPattern, checkBlind, PATTERN_TYPES, PATTERN_RULE, moveKey, stepsOf, recoverOf, busyOf, patternDpsMul, cutSec, ACC_BASE_UPTIME, phaseUptime } from '../src/sim/bossPattern.js';
import { PLAYER_SPD, PLAYER_BODY, BULLET_BODY, spiralPlan, spiralGapAt, spiralOmega, fanEscape, fanGapAt, decoyPlan, lanePlan, laneHit, bellHits, bellSafeR, bellBusy } from '../src/sim/bossAttacks.js';
import { PHASE_CUT, fxPoints } from '../src/sim/bossIntro.js';
import { FX_NAMES } from '../src/fxlayer.js';
import { ENV_PULSE_MAX } from '../src/sim/bossEnv.js';
import { applyLevelDesign } from '../src/sim/tuning.js';
import { bossTable, hitPct, BOSS_LV } from '../src/sim/balance.js';
import * as BAL from '../src/sim/balance.js';
import { TTK } from '../src/sim/levelDesign.js';

const B3 = BOSSES.boss3;
/** 러너를 hp 고정으로 돌려 고른 항목(entry) 순서를 돌려준다(단계 첫 행동 = 새 항목) */
function picks(def, pi, seed, n = 300, hp) {
  const ph = def.phases[pi], first = new Map(ph.cycle.map((m, i) => [stepsOf(m)[0].action, i]));
  const r = createPatternRunner({ phases: [{ ...ph, hpBelow: 1 }] }, makeRng(seed)), out = [];
  for (let i = 0; i < 20000 && out.length < n; i++) for (const a of r.step(0.05, hp ?? 1)) if (first.has(a)) out.push(first.get(a));
  return out;
}
const lv65 = BOSS_LV.boss3;
// d3b 아레나 상자(보스 K 칸에서 벽·문을 넘지 않는 바닥 — boss.js floodArena와 같은 규칙)
function arenaBox(map) {
  const g = map.grid, ky = g.findIndex((r) => r.includes('K')), kx = g[ky].indexOf('K'), seen = new Set([kx + ',' + ky]), q = [[kx, ky]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = g[ny]?.[nx];
      if (!c || seen.has(k) || '#hGR|'.includes(c)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  const xs = [...seen].map((k) => +k.split(',')[0]), ys = [...seen].map((k) => +k.split(',')[1]);
  return { box: { x0: Math.min(...xs) * 16, y0: Math.min(...ys) * 16, x1: (Math.max(...xs) + 1) * 16, y1: (Math.max(...ys) + 1) * 16 }, home: { x: kx * 16 + 8, y: ky * 16 + 8 } };
}

test('그림자 사제: 3페이즈(성가 100~66 · 그림자 66~33 · 종의 붕괴 33~0), 전환 연출, 20% 이하 가속', () => {
  assert.deepEqual(B3.phases.map((p) => p.hpBelow), [1, 0.66, 0.33]);
  assert.ok(B3.phases.every((p) => p.pick === 'weighted' && p.name), '가중치 선택 + 페이즈 이름');
  assert.deepEqual(B3.phases.map((p) => p.cut?.kind ?? null), [null, 'lightsOut', 'bellBreak']);
  for (const p of B3.phases.filter((q) => q.cut)) assert.equal(PHASE_CUT[p.cut.kind].end, p.cut.ms, `${p.cut.kind} 길이 = 데이터 ms`);
  assert.deepEqual(B3.phases[2].haste, { below: 0.2, mul: 0.7 });
  const types = (pi) => new Set(B3.phases[pi].cycle.flatMap((m) => stepsOf(m).map((s) => s.action.type)));
  for (const t of ['spiral', 'aimedFan', 'teleport', 'ring']) assert.ok(types(0).has(t), `1페이즈 ${t}`);
  for (const t of ['decoy', 'lightLanes', 'blind', 'summon']) assert.ok(types(1).has(t), `2페이즈 ${t}`);
  assert.ok(types(2).has('bellWave'), '3페이즈 종소리 파동');
  assert.ok(B3.phases[2].cycle.filter((m) => m.action.type === 'combo').length >= 2, '3페이즈 연계');
});

test('일반 공격 타입이 규칙 표에 등록되고 모든 보스 데이터가 checkPattern·checkBlind를 통과', () => {
  for (const t of PATTERN_TYPES.filter((x) => x !== 'combo')) assert.ok(PATTERN_RULE.minWarn[t] > 0, `${t} 예고 규칙`);
  for (const [id, def] of Object.entries(BOSSES)) { assert.deepEqual(checkPattern(id, def), [], id); assert.deepEqual(checkBlind(id, def), [], id); }
  assert.equal(PLAYER_SPD, PLAYER_BASE.spd, '회피 계산의 이동 속도 = 플레이어 기본 속도');
});

test('checkPattern: 예고 부족·연속 불가 weighted·긴 연계·짧은 빛기둥 예고·바쁨 겹침·blind 직후 예고 부족을 잡는다', () => {
  const ph = (cycle, extra = {}) => ({ phases: [{ hpBelow: 1, pick: 'weighted', cycle, ...extra }] });
  const sp = { type: 'spiral', arms: 3, waves: 10, every: 0.1, turn: 0.1, dmg: 1 };
  assert.ok(checkPattern('x', ph([{ telegraph: 0.2, action: sp, recover: 2 }, { telegraph: 0.5, action: { type: 'ring' }, recover: 1 }])).some((e) => e.includes('예고')));
  assert.ok(checkPattern('x', ph([{ telegraph: 0.6, action: sp, recover: 2 }])).some((e) => e.includes('연속 금지')));
  assert.ok(checkPattern('x', ph([{ telegraph: 0.6, action: sp, recover: 0.3 }, { telegraph: 0.5, action: { type: 'ring' }, recover: 1 }])).some((e) => e.includes('바쁨')));
  const st = { telegraph: 0.5, action: { type: 'ring' }, recover: 1 };
  assert.ok(checkPattern('x', ph([{ action: { type: 'combo', steps: [st, st, st, st] } }, st])).some((e) => e.includes('연계 단계')));
  assert.ok(checkPattern('x', ph([{ telegraph: 0.4, action: { type: 'lightLanes', warn: 0.5 }, recover: 1 }, st])).some((e) => e.includes('빛기둥 예고')));
  assert.ok(checkPattern('x', ph([st, { telegraph: 0.6, action: sp, recover: 2 }], { cut: { kind: 'lightsOut', ms: 3000 } })).some((e) => e.includes('전환 연출')));
  const bl = ph([{ action: { type: 'combo', steps: [{ telegraph: 1.4, action: { type: 'blind', dur: 4 }, recover: 4 }, { telegraph: 0.2, action: { type: 'ring' }, recover: 1 }] } }, st]);
  assert.ok(checkBlind('boss3', bl).some((e) => e.includes('어둠 직후')));
  const hunt = (h) => ph([{ telegraph: 0.5, action: { type: 'summon', n: 3, kinds: ['ghost'], hunt: h }, recover: 1 }, st]);
  assert.ok(checkPattern('x', hunt({ windup: 0.45, life: 30 })).some((e) => e.includes('사냥')), '끝없는 사냥');
  assert.ok(checkPattern('x', hunt({ windup: 0.1, life: 6 })).some((e) => e.includes('사냥')), '예고 없는 돌진');
  assert.deepEqual(checkPattern('x', hunt({ windup: 0.45, life: 6 })), []);
});

test('가중치 선택: 같은 공격 연속 금지 · 모든 공격 등장 · 가중치 비율 반영 (페이즈마다, 시드 3개)', () => {
  B3.phases.forEach((ph, pi) => {
    for (const seed of [3, 11, 2026]) {
      const seq = picks(B3, pi, seed, 300);
      assert.ok(seq.length >= 100, `단계${pi} 선택 수 ${seq.length}`);
      for (let i = 1; i < seq.length; i++) assert.notEqual(moveKey(ph.cycle[seq[i]]), moveKey(ph.cycle[seq[i - 1]]), `단계${pi} seed${seed} #${i} 연속`);
      assert.equal(new Set(seq).size, ph.cycle.length, `단계${pi} 모든 공격 등장`);
    }
  });
});

test('시드 재현: 같은 시드 = 같은 공격 순서·시각, 다른 시드 = 다른 순서', () => {
  const trace = (seed) => {
    const r = createPatternRunner(B3, makeRng(seed)), out = [];
    for (let i = 0; i < 2400; i++) { const hp = 1 - i / 2400; for (const a of r.step(0.05, hp)) out.push(`${i}:${a.type}:${a.of || ''}`); }
    return out.join('|');
  };
  assert.equal(trace(77), trace(77));
  assert.notEqual(trace(77), trace(78));
});

test('연계(combo): 단계를 차례로, 단계마다 제 예고를 낸다', () => {
  const r = createPatternRunner({ phases: [{ hpBelow: 1, cycle: [{ action: { type: 'combo', steps: [
    { telegraph: 0.4, action: { type: 'teleport' }, recover: 0.2 },
    { telegraph: 0.5, action: { type: 'ring', n: 12 }, recover: 1 }] } }] }] });
  const seen = [];
  for (let i = 0; i < 60; i++) for (const a of r.step(0.05, 1)) seen.push(a.type === 'telegraph' ? 'tele:' + a.of + ':' + a.dur : a.type);
  assert.deepEqual(seen.slice(0, 4), ['tele:teleport:0.4', 'teleport', 'tele:ring:0.5', 'ring']);
});

test('가속(haste): 20% 미만에서 recover × 0.7, 바쁨 시간(연발·파동) 아래로는 줄지 않음', () => {
  const ph = B3.phases[2];
  ph.cycle.flatMap(stepsOf).forEach((m) => {
    assert.equal(recoverOf(m, ph, 0.25), m.recover, '20% 이상은 그대로');
    const fast = recoverOf(m, ph, 0.15);
    assert.ok(fast <= m.recover && fast >= busyOf(m.action) - 1e-9, `${m.action.type} ${fast}`);
  });
  const span = (hp) => { const r = createPatternRunner({ phases: [{ ...ph, hpBelow: 1 }] }, makeRng(5)); let n = 0; for (let i = 0; i < 2400; i++) for (const a of r.step(0.05, hp)) if (a.type !== 'telegraph') n++; return n; };
  assert.ok(span(0.15) > span(0.25) * 1.05, `가속 뒤 행동 수 ${span(0.15)} vs ${span(0.25)}`);
});

test('회피 가능: 나선 — 갈래 사이 빈 틈이 몸 + 탄보다 넓고, 보스 곁(48px)에서 틈을 따라 걸을 수 있다', () => {
  for (const m of B3.phases.flatMap((p) => p.cycle.flatMap(stepsOf)).filter((s) => s.action.type === 'spiral')) {
    const a = m.action, plan = spiralPlan(a, makeRng(9));
    for (let t = 0.2; t < 4; t += 0.1) for (let r = 24; r <= 140; r += 8) {
      const gap = spiralGapAt(a, plan, t, r);
      assert.ok(gap * r >= PLAYER_BODY + BULLET_BODY, `t${t.toFixed(1)} r${r}: 틈 ${(gap * r).toFixed(1)}px`);
    }
    assert.ok(spiralOmega(a) * 48 <= PLAYER_SPD * 0.75, `틈 이동 ${(spiralOmega(a) * 48).toFixed(0)}px/s`);
  }
});

test('회피 가능: 조준 갈래 — 예고+비행 시간 안에 부채 밖으로 비켜나거나 갈래 사이에 설 수 있다', () => {
  for (const m of B3.phases.flatMap((p) => p.cycle.flatMap(stepsOf)).filter((s) => s.action.type === 'aimedFan')) {
    const a = m.action, d = 80;
    assert.ok(fanEscape(a, d) <= PLAYER_SPD * (m.telegraph + d / a.speed) * 0.7, `비켜나기 ${fanEscape(a, d).toFixed(0)}px`);
    assert.ok(fanGapAt(a, d) >= PLAYER_BODY + BULLET_BODY, `80px에서 갈래 틈 ${fanGapAt(a, d).toFixed(0)}px`);
  }
});

test('회피 가능: 빛기둥 — 플레이어가 어디 있든 예고 안에 닿는 안전 줄이 있다(d3b 아레나, 시드 50개)', () => {
  const { box } = arenaBox(MAPS.d3b);
  for (const m of B3.phases.flatMap((p) => p.cycle.flatMap(stepsOf)).filter((s) => s.action.type === 'lightLanes')) {
    const a = m.action;
    for (let seed = 1; seed <= 50; seed++) {
      const rng = makeRng(seed), p = { x: box.x0 + 8 + rng() * (box.x1 - box.x0 - 16), y: box.y0 + 8 + rng() * (box.y1 - box.y0 - 16) };
      const plan = lanePlan(a, box, p, rng), safe = plan.lanes.filter((l) => !l.lit);
      assert.ok(safe.length >= 1 && plan.lanes.some((l) => l.lit), `seed ${seed}: 안전 ${safe.length}`);
      assert.ok(safe.every((l) => l.a1 - l.a0 >= PLAYER_BODY + 8), '안전 줄 폭');
      const c = plan.orient === 'h' ? p.y : p.x;
      const reach = Math.min(...safe.map((l) => Math.max(0, l.a0 + PLAYER_BODY / 2 - c, c - (l.a1 - PLAYER_BODY / 2))));
      assert.ok(reach <= PLAYER_SPD * plan.warn * 0.75, `seed ${seed}: 안전 줄까지 ${reach.toFixed(0)}px`);
      const l = safe[0], mid = (l.a0 + l.a1) / 2;
      assert.ok(!laneHit(plan, plan.orient === 'h' ? p.x : mid, plan.orient === 'h' ? mid : p.y), '안전 줄 가운데는 안 맞음');
      assert.ok(plan.warn >= PATTERN_RULE.zoneWarn);
    }
  }
});

test('회피 가능: 종소리 파동 — 가장 큰 고리 밖(아레나 안에 있음)은 언제나 안전, 고리 사이 0.5초 간격', () => {
  const { box, home } = arenaBox(MAPS.d3b);
  const far = Math.max(home.x - box.x0, box.x1 - home.x, home.y - box.y0, box.y1 - home.y) - 8;
  for (const m of B3.phases.flatMap((p) => p.cycle.flatMap(stepsOf)).filter((s) => s.action.type === 'bellWave')) {
    const a = m.action, safe = bellSafeR(a);
    assert.ok(safe < far, `안전 거리 ${safe} < 아레나 끝 ${far}`);
    for (let t = 0; t <= bellBusy(a) + 0.1; t += 0.02) assert.deepEqual(bellHits(a, t, safe + 1), [], `t${t.toFixed(2)}`);
    assert.ok(bellHits(a, (a.r[0] * 0.5) / a.speed, a.r[0] * 0.5).length === 1, '고리 위는 맞는다');
    assert.ok(m.telegraph >= PATTERN_RULE.minWarn.bellWave);
  }
});

test('분신: 지점이 서로 떨어져 있고 진짜 자리는 시드마다 달라진다, 터지는 피해는 상한 이하', () => {
  const m = B3.phases[1].cycle.find((c) => c.action.type === 'decoy'), a = m.action, reals = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const { spots, real } = decoyPlan(a, { x: 1128, y: 200 }, makeRng(seed));
    assert.equal(spots.length, a.n + 1);
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) >= 48, '지점 간격');
    assert.ok(spots.every((s) => Number.isInteger(s.x) && Number.isInteger(s.y)), '정수 좌표');
    reals.add(real);
  }
  assert.equal(reals.size, a.n + 1, '진짜 자리 무작위');
  assert.ok(a.pop <= PATTERN_RULE.decoyPopMax);
});

test('페이즈 전환 연출 표: 1~1.5초, fx 이름·흔들림·맥동 상한, 분신 등장·종 깨짐 박자', () => {
  for (const [k, seq] of Object.entries(PHASE_CUT)) {
    assert.ok(seq.end >= 1000 && seq.end <= 1500, `${k} ${seq.end}`);
    for (const bt of seq.beats) {
      assert.ok(bt.at >= 0 && bt.at < seq.end, `${k} 박자 시간`);
      for (const f of bt.fx || []) { assert.ok(FX_NAMES.includes(f.name), `${k} fx ${f.name}`); for (const [x, y] of fxPoints(f)) assert.ok(Number.isInteger(x) && Number.isInteger(y)); }
      if (bt.shake) assert.ok(bt.shake[1] <= 0.015);
      if (bt.env?.pulse) assert.ok(bt.env.pulse[1] <= ENV_PULSE_MAX);
    }
  }
  assert.ok(PHASE_CUT.lightsOut.beats.some((b) => b.spawn === 'decoy'), '66%: 분신 등장');
  assert.ok(PHASE_CUT.bellBreak.beats.some((b) => b.crack && b.shake), '33%: 종 깨짐 + 바닥 흔들림');
});

test('TTK 역산: 분신·어둠·이동 손실과 전환 연출이 모형에 들어가도 그림자 사제 TTK 240초, 최대 1타 22%', () => {
  applyLevelDesign();
  const row = bossTable().find((b) => b.id === 'boss3');
  assert.equal(row.ttk, TTK.lord);
  assert.equal(row.maxHitPct, 0.22);
  const m = patternDpsMul(B3);
  assert.ok(m > 0.55 && m < 0.8, `실효 배율 ${m}`);
  assert.equal(B3.dpsCalib, 0.93);
  assert.ok(ACC_BASE_UPTIME > 0.7 && ACC_BASE_UPTIME < 0.95, `기준 ${ACC_BASE_UPTIME}`);
  assert.ok(Math.abs(cutSec(B3) - 2.7) < 1e-9);
  for (const id of ['boss1', 'boss2', 'boss4', 'lt1', 'lt2', 'lt3']) { assert.equal(patternDpsMul(BOSSES[id]), 1, `${id}는 그대로`); assert.equal(cutSec(BOSSES[id]), 0); }
  // 2페이즈(분신·어둠)가 가장 화력 손실이 크다
  const f = B3.phases.map((p) => phaseUptime(p));
  assert.ok(f[1] < f[0] && f[1] < f[2], `페이즈 실효 ${f.map((x) => x.toFixed(2))}`);
});

test('피격률 목표: 사제 공격 1타는 접촉(22%)보다 약하고 탄은 10% 안팎 · 공격 간격 평균 2~4초', () => {
  applyLevelDesign();
  const pct = (d) => hitPct(d, lv65);
  assert.ok(Math.abs(pct(B3.dmg) - 0.22) < 0.005, `접촉 ${pct(B3.dmg)}`);
  B3.phases.forEach((ph, pi) => ph.cycle.flatMap(stepsOf).forEach((m) => {
    if (!m.action.dmg) return;
    const p = pct(m.action.dmg);
    assert.ok(p >= 0.04 && p < 0.2, `단계${pi} ${m.action.type} ${p.toFixed(3)}`);
    if (['spiral', 'decoy'].includes(m.action.type)) assert.ok(p <= 0.09, `연발 탄 ${m.action.type} ${p.toFixed(3)}`);
  }));
  B3.phases.forEach((ph, pi) => {
    const W = ph.cycle.reduce((s, m) => s + (m.w ?? 1), 0);
    const avg = ph.cycle.reduce((s, m) => s + (m.w ?? 1) * stepsOf(m).reduce((t, x) => t + (x.telegraph || 0) + x.recover, 0), 0) / W;
    const n = ph.cycle.reduce((s, m) => s + (m.w ?? 1) * stepsOf(m).filter((x) => x.action.dmg).length, 0) / W;
    assert.ok(avg / Math.max(1, n) >= 1.5 && avg / Math.max(1, n) <= 4.5, `단계${pi} 공격 간격 ${(avg / n).toFixed(2)}s`);
  });
});

test('빛기둥 줄 경계는 16px 타일 격자 — 예고 칸·판정·연출이 같은 칸', () => {
  const box = { x0: 32, y0: 48, x1: 32 + 16 * 23, y1: 48 + 16 * 13 };
  for (let s = 1; s <= 30; s++) {
    const r = makeRngLocal(s), plan = lanePlan({ w: 48 }, box, { x: 150, y: 120 }, r);
    const lo = plan.orient === 'h' ? box.y0 : box.x0, hi = plan.orient === 'h' ? box.y1 : box.x1;
    plan.lanes.forEach((l, i) => {
      assert.equal((l.a0 - lo) % 16, 0, '시작 경계 격자');
      assert.ok(l.a1 === hi || (l.a1 - lo) % 16 === 0, '끝 경계 격자');
      if (i) assert.equal(l.a0, plan.lanes[i - 1].a1, '줄 사이 틈·겹침 없음');
      assert.ok(l.a1 > l.a0);
    });
  }
  function makeRngLocal(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
});

// 2026-12-10 실측(docs/balance/calibration_boss3_2026-12-10.md): v3.5.0 패턴·체력 580870으로 처치 330.8초, 페이즈 81.5·175.3·74.0초
const V350 = { dpsCalib: 0.93, phases: [
  { hpBelow: 1, pick: 'weighted', cycle: [
    { w: 3, telegraph: 0.6, action: { type: 'spiral', arms: 3, waves: 22, every: 0.12, turn: 0.1 }, recover: 2.9 },
    { w: 3, telegraph: 0.5, action: { type: 'aimedFan' }, recover: 1.1 },
    { w: 2, action: { type: 'combo', steps: [{ telegraph: 0.4, action: { type: 'teleport' }, recover: 0.2 }, { telegraph: 0.5, action: { type: 'ring' }, recover: 1.4 }] } }] },
  { hpBelow: 0.66, pick: 'weighted', cut: { ms: 1300 }, cycle: [
    { w: 2, telegraph: 0.6, action: { type: 'decoy', n: 2, pop: 0.012, life: 10 }, recover: 1.4 },
    { w: 3, telegraph: 0.4, action: { type: 'lightLanes' }, recover: 1.8 },
    { w: 2, action: { type: 'combo', steps: [{ telegraph: 0.5, action: { type: 'summon' }, recover: 0.3 }, { telegraph: 1.4, action: { type: 'blind', dur: 4 }, recover: 4.3 }, { telegraph: 0.6, action: { type: 'ring' }, recover: 1.4 }] } }] },
  { hpBelow: 0.33, pick: 'weighted', cut: { ms: 1400 }, cycle: [
    { w: 3, telegraph: 0.8, action: { type: 'bellWave' }, recover: 2.4 },
    { w: 2, action: { type: 'combo', steps: [{ telegraph: 0.5, action: { type: 'aimedFan' }, recover: 0.3 }, { telegraph: 0.5, action: { type: 'spiral', waves: 14, every: 0.12 }, recover: 1.8 }] } },
    { w: 2, action: { type: 'combo', steps: [{ telegraph: 0.4, action: { type: 'lightLanes' }, recover: 1.3 }, { telegraph: 0.5, action: { type: 'aimedFan' }, recover: 1.0 }] } },
    { w: 2, action: { type: 'combo', steps: [{ telegraph: 0.4, action: { type: 'teleport' }, recover: 0.2 }, { telegraph: 0.7, action: { type: 'bellWave' }, recover: 1.7 }] } }] }] };

test('실측 보정: 보정된 모형이 v3.5.0 사제 실측(처치 330.8초, 페이즈 81.5·175.3·74.0초)을 ±8% 안으로 재현', () => {
  applyLevelDesign();
  const { playerDpsM } = BAL;
  const sim = playerDpsM(lv65, TTK.lord).dps, hp = 580870, sh = [0.34, 0.33, 0.33];
  const sec = V350.phases.map((p, i) => (hp * sh[i]) / ((sim * phaseUptime(p)) / ACC_BASE_UPTIME * V350.dpsCalib));
  [81.5, 175.3, 74.0].forEach((m, i) => assert.ok(Math.abs(sec[i] / m - 1) < 0.08, `페이즈${i} 모형 ${sec[i].toFixed(1)} vs 실측 ${m}`));
  const ttk = hp / (sim * patternDpsMul(V350)) + cutSec(V350);
  assert.ok(Math.abs(ttk / 330.8 - 1) < 0.03, `처치 모형 ${ttk.toFixed(1)} vs 실측 330.8`);
});

test('실측 보정 뒤 조정: 2페이즈 쉬는 구간 축소·빛기둥/파동 상향(22% 이하)·어둠 3.5초', () => {
  applyLevelDesign();
  const steps = (pi) => B3.phases[pi].cycle.flatMap(stepsOf);
  const lane = steps(1).find((m) => m.action.type === 'lightLanes'), blind = steps(1).find((m) => m.action.type === 'blind');
  assert.ok(lane.recover <= 1.3 && blind.action.dur === 3.5, '2페이즈 간격');
  const pct = (t) => Math.max(...B3.phases.flatMap((p) => p.cycle.flatMap(stepsOf)).filter((m) => m.action.type === t).map((m) => hitPct(m.action.dmg, lv65)));
  assert.ok(pct('lightLanes') > 0.18 && pct('lightLanes') <= 0.22, `빛기둥 ${pct('lightLanes')}`);
  assert.ok(pct('bellWave') > 0.15 && pct('bellWave') <= 0.22, `파동 ${pct('bellWave')}`);
  // 페이즈 평균 공격 간격이 고르다: 가장 긴 페이즈 ÷ 가장 짧은 페이즈 ≤ 1.6
  const gap = B3.phases.map((ph) => {
    const W = ph.cycle.reduce((s, m) => s + (m.w ?? 1), 0);
    const t = ph.cycle.reduce((s, m) => s + (m.w ?? 1) * stepsOf(m).reduce((u, x) => u + (x.telegraph || 0) + x.recover, 0), 0) / W;
    const n = ph.cycle.reduce((s, m) => s + (m.w ?? 1) * stepsOf(m).filter((x) => x.action.dmg || x.action.type === 'decoy').length, 0) / W;
    return t / n;
  });
  assert.ok(Math.max(...gap) / Math.min(...gap) <= 1.6, `페이즈 공격 간격 ${gap.map((g) => g.toFixed(2))}`);
});
