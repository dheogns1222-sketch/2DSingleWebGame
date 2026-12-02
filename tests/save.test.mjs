import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, newState } from '../src/state.js';
import { RECIPES } from '../src/data.js';

const n = (id) => RECIPES.find((r) => r.id === id).in.length;

test('v1 세이브 → v2 마이그레이션', () => {
  const v1 = { recipes: { hp_potion: 2, frost_potion: 1 }, flags: { boss1: true }, inv: { gold_x: 1 } };
  const s = migrate(v1);
  assert.equal(s.ver, 2);
  assert.equal(s.brewed.hp_potion, true);
  assert.equal(s.recipes.hp_potion, n('hp_potion'));
  assert.equal(s.recipes.frost_potion, 1);
  assert.equal(s.flags.boss1, true);
  assert.equal(s.inv.gold_x, 1);
  assert.equal(s.inv.herb, undefined); // inv는 저장본 그대로(소모품 부활 방지)
  assert.ok(s.quests.active && Array.isArray(s.quests.done));
  assert.equal(s.kills, 0);
});

test('migrate 멱등', () => {
  const a = migrate(newState());
  assert.deepEqual(migrate(structuredClone(a)), a);
  assert.deepEqual(a, newState());
});
