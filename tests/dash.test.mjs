import test from 'node:test';
import assert from 'node:assert/strict';
import { dashInfo, newDash, tickDash, tryDash, DASH } from '../src/sim/dash.js';
import { MINI_REWARD, ITEMS } from '../src/data.js';
import { newState, migrate } from '../src/state.js';

test('기본: 1회 사용 후 3초 쿨', () => {
  const i = dashInfo({}), d = newDash(i.max);
  assert.equal(i.dist, 80);
  assert.ok(tryDash(d));
  assert.ok(!tryDash(d));
  tickDash(d, 2.9, i.max); assert.ok(!tryDash(d));
  tickDash(d, 0.2, i.max); assert.ok(tryDash(d));
});

test('바람 장화: 2회 연속, 그림자 장화: 거리 +40%, 불꽃: 폭발', () => {
  const w = dashInfo({ boots: 'boots_wind' }), d = newDash(w.max);
  assert.ok(tryDash(d) && tryDash(d) && !tryDash(d));
  tickDash(d, DASH.cd, w.max); assert.equal(d.left, 1);
  assert.equal(dashInfo({ boots: 'boots_shadow' }).dist, 112);
  assert.ok(dashInfo({ boots: 'boots_flame' }).blast > 0);
});

test('미니보스 보상 아이템 존재·장화 슬롯 마이그레이션', () => {
  for (const id of Object.values(MINI_REWARD)) assert.equal(ITEMS[id].kind, 'equip');
  assert.equal(ITEMS.boots_wind.slot, 'boots');
  assert.equal(newState().equip.boots, null);
  assert.equal(migrate({ equip: { staff: null } }).equip.boots, null);
});

test('프레임 지연 시 대시 속도 제한 + 골드 배율', async () => {
  const { clampDashSpeed } = await import('../src/sim/dash.js');
  const { goldMul } = await import('../src/state.js');
  assert.equal(clampDashSpeed(667, 1 / 60), 667 > 14 * 60 ? 840 > 667 ? 667 : 840 : 0);
  assert.ok(clampDashSpeed(667, 0.1) <= 140);
  const s = newState();
  assert.equal(goldMul(s), 1);
  s.equip.charm = 'charm_gold';
  assert.ok(Math.abs(goldMul(s) - 1.3) < 1e-9);
});
