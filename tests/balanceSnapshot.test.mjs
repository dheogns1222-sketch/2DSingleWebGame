// 커밋된 밸런스 스냅샷이 지금 계산과 같아야 한다 — 수치를 바꿨으면 node tools/balance-snapshot.mjs로 갱신해 함께 커밋(변경 전후 비교 기준 유지)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapshot, diff } from '../tools/balance-snapshot.mjs';

test('docs/balance/snapshot.json = 현재 시뮬레이터 결과', () => {
  const saved = JSON.parse(readFileSync('docs/balance/snapshot.json', 'utf8'));
  const d = diff(saved, snapshot());
  assert.equal(d.length, 0, '스냅샷 갱신 필요: ' + JSON.stringify(d.slice(0, 5)));
});
