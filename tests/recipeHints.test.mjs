import test from 'node:test';
import assert from 'node:assert/strict';
import { giveHint } from '../src/sim/recipeHints.js';
import { RECIPES } from '../src/data.js';

const r3 = RECIPES.find((r) => r.in.length === 3);

test('힌트 단계 공개: 해금은 1회만', () => {
  const s = { recipes: {}, brewed: {} };
  const a = giveHint(s, r3.id, 1);
  assert.equal(a.changed, true); assert.equal(a.level, 1); assert.equal(a.unlocked, false);
  assert.match(a.shown, /\+ \?/);
  const b = giveHint(s, r3.id, 1);
  assert.equal(b.level, 2); assert.equal(b.unlocked, false);
  const c = giveHint(s, r3.id, 1);
  assert.equal(c.level, 3); assert.equal(c.unlocked, true);
  assert.ok(!c.shown.includes('?'));
  const d = giveHint(s, r3.id, 1);
  assert.equal(d.changed, false); assert.equal(d.unlocked, false); assert.equal(s.recipes[r3.id], 3);
});

test('알 수 없는 레시피는 변화 없음', () => {
  assert.equal(giveHint({ recipes: {} }, 'nope', 1).changed, false);
});

import { hintText, isKnown } from '../src/sim/recipeHints.js';
import { ITEMS } from '../src/data.js';

test('hintText 점진 공개', () => {
  assert.equal(hintText(r3, 0), '???');
  assert.equal(hintText(r3, 1), `${ITEMS[r3.in[0]].name} + ? + ?`);
  assert.equal(hintText(r3, 3), r3.in.map((m) => ITEMS[m].name).join(' + '));
});

test('isKnown: 전부 공개 또는 제작함', () => {
  assert.equal(isKnown({ recipes: { [r3.id]: 2 }, brewed: {} }, r3), false);
  assert.equal(isKnown({ recipes: { [r3.id]: 3 }, brewed: {} }, r3), true);
  assert.equal(isKnown({ recipes: {}, brewed: { [r3.id]: true } }, r3), true);
});
