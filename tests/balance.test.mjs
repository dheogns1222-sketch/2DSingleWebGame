// 밸런스 목표 검증 (스펙 §9·§10-1): 2~3시간 클리어, 몹 2~4타, 보스 60~120초대, 한 방에 안 죽음
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regionTable, bossTable, totalHours } from '../src/sim/balance.js';

const between = (v, lo, hi, msg) => assert.ok(v >= lo && v <= hi, `${msg}: ${v} (허용 ${lo}~${hi})`);

test('지역별 일반 몹 기본공격 2~4타, 엘리트는 약 3~4배', () => {
  for (const r of regionTable()) {
    between(r.hitsNormal, 2, 4, `${r.region} 평균 타수`);
    between(r.hitsMin, 1.5, 6, `${r.region} 최소 타수`);
    between(r.hitsMax, 2, 6, `${r.region} 최대 타수`);
    between(r.hitsElite / r.hitsNormal, 3, 4, `${r.region} 엘리트 배수`);
  }
});

test('보스 전투 시간: 필드미니 20~60s · 부하 45~100s · 군주 60~120s · 최종 80~150s', () => {
  const range = { mini: [20, 60], lt: [45, 100], lord: [60, 120], final: [80, 150] };
  for (const b of bossTable()) between(b.ttk, ...range[b.kind], `${b.id} TTK`);
});

test('한 방에 안 죽음: 최대 피격 ≤ 체력 35%, 보스는 위협적(≥8%)', () => {
  for (const r of regionTable()) between(r.maxHitPct, 0.02, 0.35, `${r.region} 몹 최대 피격`);
  for (const b of bossTable()) between(b.maxHitPct, 0.08, 0.35, `${b.id} 최대 피격`);
});

test('지역별 사냥 구간 0.3~0.7h, 전체 2~3시간', () => {
  for (const r of regionTable()) between(r.hours, 0.3, 0.7, `${r.region} 구간 시간`);
  between(totalHours(), 2, 3, '총 플레이 시간(h)');
});
