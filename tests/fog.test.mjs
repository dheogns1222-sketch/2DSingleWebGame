import test from 'node:test';
import assert from 'node:assert/strict';
import { fogNew, fogHas, fogReveal, fogEncode, fogDecode } from '../src/sim/fog.js';

test('반경 공개·재공개 changed·경계 클램프', () => {
  const f = fogNew(20, 10);
  assert.equal(fogReveal(f, 0, 0, 3), true);
  assert.ok(fogHas(f, 0, 0) && fogHas(f, 3, 0) && !fogHas(f, 3, 3) && !fogHas(f, 10, 5));
  assert.equal(fogReveal(f, 0, 0, 3), false);
  assert.ok(!fogHas(f, -1, 0) && !fogHas(f, 20, 0));
});
test('encode/decode 왕복, 깨진 값은 빈 안개', () => {
  const f = fogNew(13, 7);
  fogReveal(f, 6, 3, 4);
  const g = fogDecode(fogEncode(f), 13, 7);
  assert.deepEqual(g.bits, f.bits);
  assert.ok(!fogHas(fogDecode('###', 13, 7), 6, 3));
  assert.ok(!fogHas(fogDecode(fogEncode(f), 50, 50), 6, 3));
});
