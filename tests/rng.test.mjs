// 시드 난수: 같은 시드 = 같은 수열(버그 재현·보상 분포 측정의 전제)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, rand, setSeed, getSeed, rngCalls } from '../src/sim/rng.js';

test('같은 시드면 같은 수열, 다른 시드면 다른 수열', () => {
  const a = makeRng(42), b = makeRng(42), c = makeRng(43);
  const sa = Array.from({ length: 20 }, a), sb = Array.from({ length: 20 }, b), sc = Array.from({ length: 20 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
});

test('setSeed 후 rand는 재현되고 호출 수를 센다', () => {
  setSeed(7); const x = [rand(), rand(), rand()];
  assert.equal(getSeed(), 7); assert.equal(rngCalls(), 3);
  setSeed(7); assert.deepEqual([rand(), rand(), rand()], x);
});

test('값은 [0,1) 범위이고 고르게 퍼진다(10만 회, 10칸 각 8~12%)', () => {
  const r = makeRng(123), bins = Array(10).fill(0);
  for (let i = 0; i < 1e5; i++) { const v = r(); assert.ok(v >= 0 && v < 1); bins[Math.floor(v * 10)]++; }
  for (const n of bins) assert.ok(n > 8000 && n < 12000, String(bins));
});
