// 최종 보스 검은 증류체 개편(설계 docs/superpowers/specs/2026-12-07-final-boss-design.md)
// 3페이즈 전환 · 예고 시간 · 응축 흡수 규칙 · 추출 약점 구간 · TTK 모형 반영 · 공명 컷 1회 · 복선 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSSES } from '../src/data.js';
import { createPatternRunner } from '../src/sim/bossPattern.js';
import {
  FB_RULE, FB_PHASES, LEGACY_TYPES, checkFinal, zonePlan, burnerSockets, inHeatRing, spillItems, absorbEffect, absorbPlan, ABSORB,
  guardMul, weakUptime, memoryWindows, bossDpsMul, phaseShares, resonanceDue,
} from '../src/sim/finalBoss.js';
import { applyLevelDesign } from '../src/sim/tuning.js';
import { bossTTK, playerDpsM, BOSS_LV } from '../src/sim/balance.js';
import { TTK } from '../src/sim/levelDesign.js';
import { SCENES, CINE_PROMPTS, RESONANCE, MEMORY_1, MEMORY_2, TRUTH } from '../src/story/scenes.js';
import { BOSS_LINES, MUNCHI_LINES, FORESHADOW, foreshadowDue } from '../src/story/lines.js';
import { BOSS_INTRO } from '../src/sim/bossIntro.js';

const B4 = BOSSES.boss4;
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test('boss4 정의가 최종 보스 규칙을 지킨다(checkFinal)', () => {
  assert.deepEqual(checkFinal(B4), []);
  assert.deepEqual(B4.phases.map((p) => p.name), FB_PHASES.map((p) => p.key));
});

test('3페이즈 전환: 66%·33% 경계, 앞으로만', () => {
  const r = createPatternRunner(B4, seq([0.5]));
  r.step(0.01, 0.9); assert.equal(r.phaseIndex, 0);
  r.step(0.01, 0.661); assert.equal(r.phaseIndex, 0);
  r.step(0.01, 0.65); assert.equal(r.phaseIndex, 1);
  r.step(0.01, 0.34); assert.equal(r.phaseIndex, 1);
  r.step(0.01, 0.32); assert.equal(r.phaseIndex, 2);
  r.step(0.01, 0.9); assert.equal(r.phaseIndex, 2, '회복해도 되돌아가지 않음');
});

test('패턴 예고 시간: 러너가 내는 예고가 규칙 이상, 기존 패턴은 추출 기억에서만', () => {
  const need = { heatRing: FB_RULE.minWarn, memory: FB_RULE.minWarn, absorb: FB_RULE.absorbWarn, lid: FB_RULE.lidWarn };
  B4.phases.forEach((ph, pi) => {
    const r = createPatternRunner({ phases: [ph] });
    const seen = new Set();
    for (let i = 0; i < 600; i++) for (const a of r.step(0.05, 1)) {
      if (a.type === 'telegraph') { if (need[a.of]) assert.ok(a.dur >= need[a.of], `단계${pi} ${a.of} 예고 ${a.dur}`); continue; }
      seen.add(a.type);
      assert.ok(!LEGACY_TYPES.includes(a.type), `단계${pi}: 기존 패턴 ${a.type}이 맨몸으로 나옴`);
    }
    assert.equal(seen.size, new Set(ph.cycle.map((m) => m.action.type)).size, `단계${pi} 주기 전부 실행`);
  });
});

test('화구·응축 방울: 칸마다 예고 ≥ 1초, sweep = 열 6개 순서, ring = 안→밖, scatter 첫 방울은 발밑', () => {
  const home = { x: 1112, y: 200 };
  for (const ph of B4.phases) for (const m of ph.cycle) {
    if (!['burners', 'drip'].includes(m.action.type)) continue;
    const plan = zonePlan(m.action, home, { x: 1000, y: 220 }, seq([0.2, 0.7, 0.4]));
    assert.ok(plan.length > 0);
    for (const z of plan) {
      assert.ok(z.boomAt - z.warnAt >= FB_RULE.zoneWarn - 1e-9, `예고 ${z.boomAt - z.warnAt}`);
      assert.ok(Number.isInteger(z.x) && Number.isInteger(z.y), '정수 좌표');
    }
  }
  assert.equal(burnerSockets(home).length, 18);
  const sweep = zonePlan({ pattern: 'sweep', warn: 1.1, step: 0.3 }, home, home, () => 0.1);
  assert.equal(new Set(sweep.map((z) => z.warnAt)).size, 6);
  assert.deepEqual([...new Set(sweep.map((z) => z.x))], [952, 1016, 1080, 1144, 1208, 1272]);
  const ring = zonePlan({ pattern: 'ring', warn: 1.1, step: 0.35 }, home, home);
  assert.ok(ring.filter((z) => z.warnAt === 0).every((z) => Math.abs(z.x - home.x) === 32), '첫 무리는 안쪽 열');
  const drip = zonePlan({ pattern: 'scatter', n: 5 }, home, { x: 990, y: 230 }, seq([0.9]));
  assert.deepEqual([drip[0].x, drip[0].y], [990, 230]);
  // 열기 고리: 품과 바깥은 안전
  const hr = { rIn: 30, rOut: 72 };
  assert.ok(!inHeatRing(hr, 10) && inHeatRing(hr, 50) && !inHeatRing(hr, 90));
});

test('응축 흡수 규칙: 물약 → 반대 효과, 안개 우선·최대 4개, 골드·빈 바닥은 없음', () => {
  assert.equal(absorbEffect('hp_potion'), 'fog');
  assert.equal(absorbEffect('hp_potion2'), 'fog');
  assert.equal(absorbEffect('mp_potion'), 'drain');
  assert.equal(absorbEffect('mana'), 'drain');
  assert.equal(absorbEffect('herb'), 'shard');
  assert.equal(absorbEffect('gold'), null);
  assert.deepEqual(absorbPlan(['herb', 'gold', 'mp_potion', 'hp_potion', 'water', 'herb', 'hp_potion2']), ['fog', 'fog', 'drain', 'shard']);
  assert.equal(absorbPlan(['herb', 'herb', 'herb', 'herb', 'herb', 'herb']).length, ABSORB.cap);
  assert.deepEqual(absorbPlan([]), [], '먼저 다 주우면 되쏨 없음');
  assert.ok(FB_RULE.fogArm >= 0.8, '되쏜 안개는 생긴 뒤 피할 시간');
  const sp = spillItems(4, seq([0.1, 0.5, 0.9]));
  assert.equal(sp[0], 'hp_potion', '흘림 첫 개 = 체력 물약(독 안개를 배움)');
  assert.equal(sp.length, 4);
  const cyc = B4.phases[1].cycle.map((m) => m.action.type);
  assert.ok(cyc.indexOf('spill') < cyc.indexOf('absorb'));
});

test('추출 약점 구간: 닫힘 ×0.2·열림 ×1.5, 노출 25~45%, 기억은 열린 동안', () => {
  const ex = B4.phases[2];
  assert.equal(guardMul(ex, false), 0.2);
  assert.equal(guardMul(ex, true), 1.5);
  assert.equal(guardMul(B4.phases[0], false), 1, '가열·응축은 배율 없음');
  const u = weakUptime(ex);
  assert.ok(u >= 0.25 && u <= 0.45, `노출 ${u}`);
  const w = memoryWindows(ex);
  assert.deepEqual(w.map((x) => x.of), ['boss1', 'boss2', 'boss3']);
  for (const x of w) assert.ok(x.dt < x.open, `기억 #${x.i} ${x.dt}s ≥ 열림 ${x.open}s`);
  assert.deepEqual(phaseShares(B4).map((v) => +v.toFixed(2)), [0.34, 0.33, 0.33]);
});

test('TTK 모형: 약점 배율이 bossTTK·tuning에 반영돼 목표 5분 유지', () => {
  applyLevelDesign();
  const m = bossDpsMul(B4);
  assert.ok(m > 0.7 && m < 0.95, `실효 배율 ${m}`);
  assert.equal(bossDpsMul(BOSSES.boss1), 1, '다른 보스는 그대로');
  assert.ok(Math.abs(bossTTK('boss4') - TTK.final) < 1, `boss4 TTK ${bossTTK('boss4')}`);
  const dps = playerDpsM(BOSS_LV.boss4, B4.ttkT).dps;
  assert.ok(Math.abs(B4.hp - dps * TTK.final * m) <= 1, '체력 = dps × 300 × 실효 배율');
  // 기억 패턴 피해도 tuning 배율을 받는다(접촉 피해가 최대 1타 기준)
  const mem = B4.phases[2].cycle.find((c) => c.action.type === 'memory' && c.action.act.dmg);
  assert.ok(mem.action.act.dmg > 91 && mem.action.act.dmg <= B4.dmg);
});

test('공명 컷: 가열→응축 전환 때 저장당 1회(full), 이후 short · 컷 데이터 존재', () => {
  const flags = {};
  assert.equal(resonanceDue(flags, 0, 1), 'full');
  flags.fb_resonance = true; // boss.js fbResonance가 full 재생 때 세운다
  assert.equal(resonanceDue(flags, 0, 1), 'short');
  assert.equal(resonanceDue(flags, 1, 2), null);
  assert.equal(resonanceDue({}, 1, 2), null);
  assert.equal(SCENES.RESONANCE, RESONANCE);
  assert.equal(RESONANCE.length, 2);
  for (const sh of RESONANCE) { assert.ok(CINE_PROMPTS[sh.img], sh.img); for (const l of sh.lines) assert.ok(l.length <= 40); }
  assert.ok(!RESONANCE.flatMap((s) => s.lines).some((l) => l.includes('나야')), "'원인은 나' 고백은 TRUTH에만");
  assert.ok(TRUTH.flatMap((s) => s.lines).some((l) => l.includes('나야')), 'TRUTH 고백 유지');
  // 컷 뒤 주기를 처음부터(예고 없이 행동이 나가지 않게)
  const r = createPatternRunner(B4);
  r.step(0.3, 0.6); r.restart();
  assert.equal(r.step(0.01, 0.6)[0].type, 'telegraph');
});

test('복선 줄: 검은 김 → 기억 공백 → 얼룩 → 같은 소리, 단계적으로 한 번씩', () => {
  const has = (arr, w) => arr.some((l) => l.includes(w));
  assert.ok(has(MEMORY_1[0].lines, '검은 김') || has(MEMORY_1[0].lines, '검게'));
  assert.ok(has(MEMORY_2[0].lines, '검은 김'));
  assert.ok(has(BOSS_LINES.boss1, '검은 김'));
  assert.ok(has(BOSS_LINES.boss2, '빈 데'));
  assert.ok(has(BOSS_LINES.boss3, '얼룩'));
  assert.deepEqual(FORESHADOW.map((f) => f.after), ['boss1', 'boss2', 'boss3']);
  assert.ok(has(FORESHADOW[2].say, '같은 소리'));
  const flags = {};
  assert.equal(foreshadowDue(flags), null, '군주 전엔 없음');
  flags.boss1 = true; assert.equal(foreshadowDue(flags).flag, 'fs_stain1');
  flags.fs_stain1 = true; assert.equal(foreshadowDue(flags), null);
  flags.boss2 = flags.boss3 = true; assert.equal(foreshadowDue(flags).flag, 'fs_stain2');
  for (const a of [...FORESHADOW.map((f) => f.say), ...Object.values(BOSS_LINES), ...MUNCHI_LINES]) for (const l of a) assert.ok(l.length <= 40, l);
  // B: 등장 때 뭉치가 떨며 같은 소리
  assert.ok(BOSS_INTRO.boss4.full.beats.some((b) => b.munchi));
  assert.ok(BOSS_INTRO.boss4.short.beats.some((b) => b.munchi));
  assert.ok(BOSS_INTRO.boss4.full.beats.some((b) => b.sfx === 'brew'), '증류체가 뭉치와 같은 끓는 소리');
});
