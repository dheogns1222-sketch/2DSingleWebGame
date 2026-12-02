import test from 'node:test';
import assert from 'node:assert/strict';
import { nextHop } from '../src/sim/mapPath.js';
import { MAPS } from '../src/maps/index.js';

test('town→d2: field 경유 첫 링크', () => {
  assert.deepEqual(nextHop('town', 'd2', MAPS, { boss1: 1 }), { link: 'F', to: 'field' });
  assert.deepEqual(nextHop('field', 'd2', MAPS, { boss1: 1 }), { link: '2', to: 'd2' });
});
test('boss1 미처치면 d2 null', () => {
  assert.equal(nextHop('town', 'd2', MAPS, {}), null);
});
test('같은 맵은 null', () => assert.equal(nextHop('town', 'town', MAPS, {}), null));
