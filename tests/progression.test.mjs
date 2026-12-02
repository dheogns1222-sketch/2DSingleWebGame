import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cumulativeExp, estimate } from '../src/sim/progression.js';
import { gainExp, newState } from '../src/state.js';
import { MAX_LV, SLOT_LEVELS, slotsForLevel } from '../src/data.js';

test('누적 exp 단조 증가 + 만렙 이후 불변', () => {
  for (let l = 2; l <= MAX_LV; l++) assert.ok(cumulativeExp(l) > cumulativeExp(l - 1));
  assert.equal(cumulativeExp(MAX_LV + 5), cumulativeExp(MAX_LV));
});

test('슬롯 해금 1,1,3,6,10,15', () => {
  assert.deepEqual(SLOT_LEVELS, [1, 1, 3, 6, 10, 15]);
  assert.equal(slotsForLevel(2), 2);
  assert.equal(slotsForLevel(15), 6);
});

test('만렙에서 gainExp 정지, 초과 exp는 레벨업 루프 후 캡', () => {
  const s = newState(); s.lv = 29;
  assert.ok(gainExp(s, 1e9) >= 1);
  assert.equal(s.lv, MAX_LV); assert.equal(s.exp, 0);
  assert.equal(gainExp(s, 500), 0); assert.equal(s.exp, 0);
});

test('전체 2~3시간 규모 (사냥+퀘스트)', () => {
  const t = estimate();
  const hours = t.reduce((a, r) => a + r.hours, 0);
  assert.ok(hours > 1.5 && hours < 4, `총 ${hours}h`);
});
