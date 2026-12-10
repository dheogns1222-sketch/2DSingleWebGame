// 보정 리포트: 가짜 로그로 표가 만들어지는지(수치 목표가 아니라 도구 동작만 검사)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../tools/calibrate.mjs';

test('플레이 로그 → 보스 TTK·피격 원인·사망·레벨업 표', () => {
  const t0 = 1e12;
  const md = report([{ version: 't', seed: 1, events: [
    { t: t0, kind: 'boss_end', boss: 'boss1', lv: 25, sec: 260 },
    { t: t0, kind: 'hit', src: 'boss1', amt: 30, hpPct: 0.1 },
    { t: t0, kind: 'hit', src: 'slime', amt: 5, hpPct: 0.02 },
    { t: t0, kind: 'death', map: 'd1b', lv: 25, x: 3, y: 4, by: 'boss1' },
    { t: t0, kind: 'lvup', lv: 2, map: 'forest' }, { t: t0 + 180000, kind: 'lvup', lv: 3, map: 'forest' },
  ] }]);
  assert.match(md, /\| boss1 \| 1 \| 260 \|/);
  assert.match(md, /보정 제안\(미반영\)/);
  assert.match(md, /\| slime \| 1 \|/);
  assert.match(md, /d1b \(3,4\) Lv25/);
  assert.match(md, /\| forest \| 1 \| 3 \|/);
});

test('분석서: 요약 + 쿼리 이름별 섹션 + 기존 보정 리포트', async () => {
  const { analysis } = await import('../tools/calibrate.mjs');
  const { QUERY_NAMES } = await import('../src/sim/logQueries.js');
  const t0 = 1e12;
  const md = analysis([{ version: 't', seed: 1, events: [
    { t: t0, kind: 'boss_start', boss: 'boss3', lv: 65 },
    { t: t0 + 1000, kind: 'dmg', src: 'fireball', elem: 'fire', tgt: 'boss3', boss: true, amt: 500, raw: 500, kill: 0, n: 4 },
    { t: t0 + 2000, kind: 'hit', src: 'boss3:spiral', amt: 40, hpPct: 0.1 },
    { t: t0 + 9000, kind: 'boss_end', boss: 'boss3', lv: 65, sec: 9 },
  ] }]);
  assert.match(md, /## 요약/);
  for (const n of QUERY_NAMES) assert.ok(md.includes(`## ${n}`), n);
  assert.match(md, /\| fireball \| 500 \| 100 \|/);
  assert.match(md, /보정 제안/);
});
