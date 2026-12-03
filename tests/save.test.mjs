import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, newState } from '../src/state.js';
import { RECIPES } from '../src/data.js';

const n = (id) => RECIPES.find((r) => r.id === id).in.length;

test('v1 세이브 → v2 마이그레이션', () => {
  const v1 = { recipes: { hp_potion: 2, frost_potion: 1 }, flags: { boss1: true }, inv: { gold_x: 1 } };
  const s = migrate(v1);
  assert.equal(s.ver, 3);
  assert.equal(s.brewed.hp_potion, true);
  assert.equal(s.recipes.hp_potion, n('hp_potion'));
  assert.equal(s.recipes.frost_potion, n('frost_potion')); // v1 1(알고 있음) → 완전 공개
  assert.equal(s.brewed.frost_potion, undefined);
  assert.equal(s.flags.boss1, true);
  assert.equal(s.inv.gold_x, 1);
  assert.equal(s.inv.herb, undefined); // inv는 저장본 그대로(소모품 부활 방지)
  assert.ok(s.quests.active && Array.isArray(s.quests.done));
  assert.equal(s.kills, 0);
});

test('v1 세이브에 hp_potion 없어도 기본 공개 보장', () => {
  const s = migrate({ recipes: { frost_potion: 2 } });
  assert.equal(s.recipes.hp_potion, n('hp_potion'));
  assert.equal(s.brewed.frost_potion, true);
});

test('migrate 멱등', () => {
  const a = migrate(newState());
  assert.deepEqual(migrate(structuredClone(a)), a);
  assert.deepEqual(a, newState());
});

test('null/잘못된 타입 필드는 기본값 유지(load 실패 방지)', () => {
  const s = migrate({ recipes: null, flags: null, equip: null, inv: null, lv: 'x' });
  assert.deepEqual(s, newState());
});

test('v2 부분 quests/story 병합', () => {
  const s = migrate({ ver: 2, quests: {}, story: { stage: 2 } });
  assert.deepEqual(s.quests, { active: {}, done: [], rebuilt: false });
  assert.deepEqual(s.story, { stage: 2, memories: [], ending: null });
});

test('Phase 3: field 세이브 → 마을 시작점', () => {
  const s = migrate({ ver: 2, map: 'field', at: 'T' });
  assert.equal(s.map, 'town'); assert.equal(s.at, 'P');
});

test('migrate: explored 기본 {} (구 세이브 호환)', async () => {
  const { migrate } = await import('../src/state.js');
  assert.deepEqual(migrate({ ver: 2 }).explored, {});
  assert.equal(migrate({ ver: 2, explored: { town: 'AA==' } }).explored.town, 'AA==');
});
