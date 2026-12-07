// 마을 복구 투자 · 비율 회복 · 촉매 규칙 (docs/superpowers/specs/2026-12-07-gold-sink-design.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, RECIPES, VILLAGE_INVEST, shopList, SHOP, healAmount, manaAmount } from '../src/data.js';
import { newState } from '../src/state.js';
import { nextInvest, shortfall, payInvest, costText } from '../src/sim/invest.js';

test('투자는 마을 단계 순서대로 열리고, 한 것은 다시 안 나온다', () => {
  const s = newState();
  assert.equal(nextInvest(s), null); // stage 0
  s.story.stage = 3;
  assert.equal(nextInvest(s).id, 'greenhouse');
  s.flags.invest_1 = true; assert.equal(nextInvest(s).id, 'workshop');
  s.flags.invest_2 = true; assert.equal(nextInvest(s).id, 'bell');
  s.flags.invest_3 = true; assert.equal(nextInvest(s), null);
});

test('모자라면 아무것도 빼지 않고, 충분하면 골드·재료를 정확히 빼고 플래그를 켠다', () => {
  const s = newState(), v = VILLAGE_INVEST[0];
  s.story.stage = 1; s.gold = v.gold - 1; s.inv.glowshroom = 10;
  assert.deepEqual(shortfall(s, v).map((m) => m.id), ['gold']);
  assert.equal(payInvest(s, v), false); assert.equal(s.gold, v.gold - 1); assert.equal(s.inv.glowshroom, 10);
  s.gold = v.gold + 5;
  assert.equal(payInvest(s, v), true);
  assert.equal(s.gold, 5); assert.equal(s.inv.glowshroom, undefined); assert.equal(s.flags.invest_1, true);
  assert.equal(payInvest(s, v), false, '두 번 지불 안 됨');
  assert.match(costText(v), /600G · 빛버섯 10/);
});

test('투자 재료·촉매·영약 아이템과 레시피가 모두 존재', () => {
  for (const v of VILLAGE_INVEST) for (const id of Object.keys(v.mats)) assert.ok(ITEMS[id], id);
  assert.ok(ITEMS.catalyst && ITEMS.hp_elixir);
  const r = RECIPES.find((x) => x.id === 'hp_elixir');
  assert.ok(r && r.in.every((m) => ITEMS[m]));
});

test('온실 투자 뒤에만 피오나 가게에 촉매·재료가 들어온다', () => {
  const s = newState();
  assert.deepEqual(shopList(s), SHOP);
  s.flags.invest_1 = true;
  for (const id of ['slime_gel', 'bat_wing', 'catalyst']) assert.ok(shopList(s).includes(id));
});

test('고급 물약은 고정값과 최대치 1/4 중 큰 쪽, 상점 물약은 고정', () => {
  assert.equal(healAmount(ITEMS.hp_potion2, 300), 110);  // 초반: 고정이 큼
  assert.equal(healAmount(ITEMS.hp_potion2, 1000), 250); // 후반: 비율이 큼
  assert.equal(manaAmount(ITEMS.mp_potion2, 524), 131);
  assert.equal(healAmount(ITEMS.hp_potion, 1000), 40);
  assert.equal(healAmount(ITEMS.hp_elixir, 1000), 450);
});
