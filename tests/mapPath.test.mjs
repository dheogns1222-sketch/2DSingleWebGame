import test from 'node:test';
import assert from 'node:assert/strict';
import { nextHop } from '../src/sim/mapPath.js';
import { MAPS } from '../src/maps/index.js';

test('town→d2: 동문(L) → 화산 경유', () => {
  assert.deepEqual(nextHop('town', 'd2', MAPS, { boss1: 1 }), { link: 'L', to: 'volcano' });
  assert.deepEqual(nextHop('volcano', 'd2', MAPS, { boss1: 1 }), { link: '2', to: 'd2' });
});
test('town→cathedral: 남문(S), boss2 필요', () => {
  assert.deepEqual(nextHop('town', 'cathedral', MAPS, { boss1: 1, boss2: 1 }), { link: 'S', to: 'cathedral' });
  assert.equal(nextHop('town', 'cathedral', MAPS, { boss1: 1 }), null);
});
test('d1→d3: 숲 → 마을 → 성당 지구', () => {
  assert.deepEqual(nextHop('d1', 'd3', MAPS, { boss1: 1, boss2: 1 }), { link: 'F', to: 'forest' });
  assert.deepEqual(nextHop('forest', 'd3', MAPS, { boss1: 1, boss2: 1 }), { link: 'T', to: 'town' });
});
test('boss1 미처치면 d2 null', () => {
  assert.equal(nextHop('town', 'd2', MAPS, {}), null);
});
test('같은 맵은 null', () => assert.equal(nextHop('town', 'town', MAPS, {}), null));
