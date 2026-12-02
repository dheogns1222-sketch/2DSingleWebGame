import test from 'node:test';
import assert from 'node:assert/strict';
import { cost, canUpgrade, apply, upLv, resetIfGone } from '../src/sim/upgrade.js';
import { newState, stats, migrate } from '../src/state.js';

const rich = () => { const s = newState(); s.equip.staff = 'ember_staff'; s.gold = 9999; s.inv = { glowshroom: 9, herb: 9, ember_dust: 9, hard_shell: 9, ghost_ess: 9 }; return s; };

test('+5 상한, 이후 비용 없음', () => {
  const s = rich();
  for (let i = 0; i < 5; i++) assert.ok(apply(s, 'ember_staff'));
  assert.equal(upLv(s, 'ember_staff'), 5);
  assert.equal(cost(5), null);
  assert.equal(apply(s, 'ember_staff'), false);
});
test('골드/재료 부족 시 차감 없음', () => {
  const s = newState(); s.gold = 10; s.inv = { glowshroom: 5 };
  assert.equal(apply(s, 'ember_staff'), false);
  assert.equal(s.gold, 10); assert.equal(s.inv.glowshroom, 5);
  s.gold = 999; s.inv = {};
  assert.equal(apply(s, 'ember_staff'), false);
  assert.equal(s.gold, 999);
});
test('강화 시 장착 스탯 x(1+0.15lv), migrate 기본값', () => {
  const s = rich(); s.equip.staff = 'ember_staff';
  const base = stats(s).atk;
  apply(s, 'ember_staff'); // atk 5 → 5*1.15
  assert.equal(stats(s).atk, base + 1); // 5*0.15=0.75 → 올림 +1
  assert.deepEqual(migrate({ ver: 2 }).equipLv, {});
});

test('미장착 장비는 강화 불가', () => {
  const s = rich(); s.equip.staff = null; s.inv.ember_staff = 1;
  assert.equal(apply(s, 'ember_staff'), false);
  assert.equal(s.gold, 9999);
});
test('마지막 사본이 사라지면 레벨 초기화', () => {
  const s = rich(); apply(s, 'ember_staff');
  resetIfGone(s, 'ember_staff'); assert.equal(upLv(s, 'ember_staff'), 1); // 장착 중이면 유지
  s.equip.staff = null; resetIfGone(s, 'ember_staff'); assert.equal(upLv(s, 'ember_staff'), 0);
});
