// 밸런스 목표 검증 (C-1 레벨 디자인: 최종 Lv80, 보스 TTK 3~5분, 필드 보스 = 몹·군주 중간 값)
// 수치는 src/sim/levelDesign.js 조건 → src/sim/tuning.js 쿼리로 계산된다. 여기선 결과가 조건을 지키는지만 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLevelDesign, bossQuery } from '../src/sim/tuning.js';
import { regionTable, bossTable, totalHours, mapTable, BOSS_LV } from '../src/sim/balance.js';
import { MAX_LV, REGION_LV, TTK, LORD_SEED, bandOf, MAP_REGION, expMul } from '../src/sim/levelDesign.js';

applyLevelDesign();
const between = (v, lo, hi, msg) => assert.ok(v >= lo && v <= hi, `${msg}: ${v} (허용 ${lo}~${hi})`);

test('1차 조건: 최종 보스 Lv80, 군주는 순서대로 지역 끝 레벨, 문지기 < 군주, 필드 보스는 지역 몹·군주 사이', () => {
  assert.equal(MAX_LV, 80);
  assert.equal(BOSS_LV.boss4, 80);
  assert.ok(BOSS_LV.boss1 < BOSS_LV.boss2 && BOSS_LV.boss2 < BOSS_LV.boss3 && BOSS_LV.boss3 < BOSS_LV.boss4);
  for (const [lt, lord] of [['lt1', 'boss1'], ['lt2', 'boss2'], ['lt3', 'boss3']]) assert.ok(BOSS_LV[lt] < BOSS_LV[lord]);
  for (const [id, r] of [['king_slime', 'forest'], ['alpha_wolf', 'forest'], ['mimic', 'volcano'], ['knight', 'cathedral']]) between(BOSS_LV[id], REGION_LV[r][0], REGION_LV[r][1], `${id} 레벨`);
});

test('2차 조건: 권장 레벨에서 보스 TTK 3~5분(문지기·군주·최종), 필드 보스는 중간 값', () => {
  for (const b of bossTable()) {
    if (b.kind === 'mini') between(b.ttk, 60, TTK.min, `${b.id} TTK(중간 값)`);
    else between(b.ttk, TTK.min, TTK.max, `${b.id} TTK`);
  }
});

test('권장 전투력은 보스 레벨 순서대로 오른다', () => {
  const order = ['boss1', 'boss2', 'boss3', 'boss4'].map((id) => bossQuery(id).recCP);
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], order.join(' < '));
});

test('지역 몹: 기본공격 2.5~4.5타, 한 방에 안 죽음(≤35%), 보스는 위협적(≥8%)', () => {
  for (const r of regionTable()) {
    between(r.hitsNormal, 2.5, 4.5, `${r.region} 평균 타수`);
    between(r.maxHitPct, 0.02, 0.35, `${r.region} 몹 최대 피격`);
  }
  for (const b of bossTable()) between(b.maxHitPct, 0.08, 0.35, `${b.id} 최대 피격`);
});

test('군주 시드 → 하위 뎁스: 지역 구간 = [이전 시드, 시드], 밴드는 이어지고 몹 레벨은 밴드 안', () => {
  assert.deepEqual(Object.values(LORD_SEED), [25, 45, 65, 80]);
  for (const [r, [a, b]] of Object.entries(REGION_LV)) {
    const ms = Object.keys(MAP_REGION).filter((m) => MAP_REGION[m][0] === r).map(bandOf);
    assert.equal(ms[0][0], a, r + ' 시작'); assert.equal(ms.at(-1)[1], b, r + ' 끝');
    for (let i = 1; i < ms.length; i++) assert.equal(ms[i][0], ms[i - 1][1], r + ' 밴드 연속');
  }
});

test('레벨업 속도: 레벨당 2~5분, Lv10까지 15분 이상(5분에 10레벨 금지)', () => {
  const mt = mapTable();
  for (const m of mt) between(m.minPerLv, 2, 5, `${m.map} 레벨당 분`);
  const f = mt.find((m) => m.map === 'forest');
  assert.ok(f.minPerLv * 9 >= 15, `Lv1→10 약 ${(f.minPerLv * 9).toFixed(1)}분`);
});

test('레벨 차 페널티: 몹보다 높으면 감소(최소 10%), 낮으면 소폭 보너스', () => {
  assert.equal(expMul(10, 10), 1);
  assert.ok(expMul(15, 10) < 0.3 && expMul(30, 10) === 0.1);
  assert.ok(expMul(8, 10) > 1 && expMul(1, 30) <= 1.25);
});

test('지역별 사냥 0.5~1.2h, 전체(사냥+보스전+이동) 4~6.5시간', () => {
  for (const r of regionTable()) between(r.hours, 0.5, 1.2, `${r.region} 구간 시간`);
  between(totalHours(), 4, 6.5, '총 플레이 시간(h)');
});

test('5원소 개편 뒤에도 군주 TTK = 목표 4분 ±10%, 최종 5분 ±10%(노드 35개 기준)', () => {
  for (const b of bossTable()) {
    if (b.kind === 'lord') between(b.ttk, TTK.lord * 0.9, TTK.lord * 1.1, `${b.id} 군주 TTK`);
    if (b.kind === 'final') between(b.ttk, TTK.final * 0.9, TTK.final * 1.1, `${b.id} 최종 TTK`);
  }
});
