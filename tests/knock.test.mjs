// 바람 밀쳐내기·끌어당김 규칙(src/sim/knock.js): 보스·엘리트 면역, 프레임당 이동 상한, 벽 앞 정지, 중심 넘지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { KNOCK, canKnock, pushPlan, pushStep, pullStep, slideMove } from '../src/sim/knock.js';

test('보스·엘리트·필드 보스·봉인 대상은 밀리지 않는다', () => {
  assert.ok(canKnock({ def: {} }));
  for (const e of [{ isBoss: true, def: {} }, { elite: true, def: {} }, { def: { mini: true } }, { sealed: true, def: {} }, null]) assert.equal(canKnock(e), false);
});

test('push: 바깥 방향, 한 프레임 이동 ≤ maxStep(타일 16px 관통 방지), 합 = 거리', () => {
  const k = pushPlan(0, 0, 10, 0, 64);
  assert.deepEqual([k.ux, k.uy], [1, 0]);
  assert.ok(KNOCK.maxStep < 16);
  let sum = 0, n = 0;
  while (k.left > 0.01 && n++ < 200) { const st = pushStep(k, 1 / 30); assert.ok(st <= KNOCK.maxStep + 1e-9); sum += st; k.left -= st; }
  assert.ok(Math.abs(sum - 64) < 0.02);
  assert.deepEqual([pushPlan(5, 5, 5, 5, 10).ux, pushPlan(5, 5, 5, 5, 10).uy], [1, 0]); // 같은 자리 → 오른쪽
});

test('pull: 중심 쪽으로, 중심을 넘지 않고 상한 안', () => {
  const v = pullStep(0, 0, 40, 0, 50, 1 / 60);
  assert.ok(v.x < 0 && v.y === 0 && Math.abs(v.x) <= KNOCK.maxStep);
  const near = pullStep(0, 0, KNOCK.pullMin + 1, 0, 10000, 1);
  assert.ok(Math.abs(near.x) <= 1 + 1e-9);
  assert.deepEqual(pullStep(0, 0, 2, 0, 50, 1), { x: 0, y: 0 });
});

test('벽: 막힌 칸으로 가지 않고 축별로 미끄러지거나 멈춘다', () => {
  const wallX = (x) => x >= 10;
  assert.deepEqual(slideMove(8, 0, 4, 3, (x) => wallX(x)), { x: 8, y: 3, hit: true });
  assert.deepEqual(slideMove(8, 0, 4, 0, (x) => wallX(x)), { x: 8, y: 0, hit: true });
  assert.deepEqual(slideMove(0, 0, 4, 0, () => false), { x: 4, y: 0, hit: false });
});
