import test from 'node:test';
import assert from 'node:assert/strict';
import { MANA, manaRegen, mpCost, FORGET, ITEMS, RECIPES, SHOP, recipeKey } from '../src/data.js';
import { resolveSkill } from '../src/sim/skillLevels.js';

test('C-3 마나 재생: 기본 + 장비 + 푸른 김, 전투 이탈 ×2.5', () => {
  const st = { mp: 100, mpRegen: 2 };
  const base = MANA.BASE + 100 * MANA.RATE + 2;
  assert.equal(manaRegen(st), base);
  assert.equal(manaRegen(st, { manaflow: 5 }), base + MANA.FLOW);
  assert.equal(manaRegen(st, {}, true), base * MANA.IDLE_MUL);
});

test('C-3 마력 영약(focus) 중 마나 소모 30% 감소', () => {
  const sk = { mp: 20 };
  assert.equal(mpCost({ buffs: {} }, sk), 20);
  assert.equal(mpCost({ buffs: { focus: 3 } }, sk), 14);
});

test('C-3 마력 순환: 레벨이 오를수록 체력 비용↓·마력 회복↑, 정수 흡수 패시브', () => {
  const l1 = resolveSkill('mana_cycle', 1), l5 = resolveSkill('mana_cycle', 5);
  assert.ok(l5.hpCost < l1.hpCost && l5.mpGain > l1.mpGain);
  assert.equal(resolveSkill('essence', 1).type, 'passive');
  assert.ok(resolveSkill('essence', 5).mpOnHit > resolveSkill('essence', 1).mpOnHit);
});

test('C-3 신규 물약 조합식이 겹치지 않는다', () => {
  const keys = RECIPES.map((r) => recipeKey(r.in));
  assert.equal(new Set(keys).size, keys.length);
  for (const id of ['mp_potion2', 'mana_mist', 'mana_elixir', 'mana_charm']) assert.ok(RECIPES.some((r) => r.id === id), id);
});

test('C-2 장로 초기화: 대륙 재료 3종 = 최대 3회, 망각의 물약은 상점에서 제외', () => {
  assert.equal(Object.keys(FORGET.items).length, FORGET.max);
  for (const id of Object.values(FORGET.items)) assert.equal(ITEMS[id].kind, 'key');
  assert.ok(!SHOP.includes('forget_potion'));
});
