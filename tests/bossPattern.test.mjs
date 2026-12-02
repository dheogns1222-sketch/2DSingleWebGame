import test from 'node:test';
import assert from 'node:assert/strict';
import { createPatternRunner } from '../src/sim/bossPattern.js';

const ring = { type: 'ring', n: 12 };
const one = { phases: [{ hpBelow: 1, cycle: [{ telegraph: 0.5, action: ring, recover: 1 }] }] };

test('telegraph 후 action', () => {
  const r = createPatternRunner(one);
  assert.deepEqual(r.step(0.01, 1), [{ type: 'telegraph', of: 'ring', dur: 0.5 }]);
  assert.deepEqual(r.step(0.5, 1), [ring]);
});

test('HP 경계 단계 전환은 한 번', () => {
  const r = createPatternRunner({ phases: [
    { hpBelow: 1, cycle: [{ telegraph: 1, action: ring, recover: 1 }] },
    { hpBelow: 0.5, cycle: [{ telegraph: 1, action: { type: 'ring', n: 18 }, recover: 1 }] }] });
  r.step(0.1, 0.6); assert.equal(r.phaseIndex, 0);
  r.step(0.1, 0.49); assert.equal(r.phaseIndex, 1);
  r.step(0.1, 0.48); assert.equal(r.phaseIndex, 1);
});

test('recover 동안 action 없음', () => {
  const r = createPatternRunner(one);
  r.step(0.01, 1); r.step(0.5, 1);
  assert.deepEqual(r.step(0.5, 1), []);
  assert.deepEqual(r.step(0.4, 1), []);
});

test('cycle 순환', () => {
  const r = createPatternRunner({ phases: [{ hpBelow: 1, cycle: [
    { telegraph: 0.5, action: { type: 'ring', n: 1 }, recover: 0.5 },
    { telegraph: 0.5, action: { type: 'charge' }, recover: 0.5 }] }] });
  const seen = [];
  for (let i = 0; i < 40; i++) for (const a of r.step(0.1, 1)) if (a.type !== 'telegraph') seen.push(a.type);
  assert.deepEqual(seen.slice(0, 4), ['ring', 'charge', 'ring', 'charge']);
});

test('telegraph 0 이면 같은 step 에 action, 0초 recover 연쇄', () => {
  const r = createPatternRunner({ phases: [{ hpBelow: 1, cycle: [
    { telegraph: 0, action: { type: 'summon' }, recover: 0 },
    { telegraph: 0, action: { type: 'puddle' }, recover: 1 }] }] });
  assert.deepEqual(r.step(0.1, 1).map(a => a.type), ['summon', 'puddle']);
  assert.deepEqual(r.step(0.5, 1), []);
});

test('단계 전환 시 새 cycle 처음부터', () => {
  const r = createPatternRunner({ phases: [
    { hpBelow: 1, cycle: [{ telegraph: 5, action: ring, recover: 1 }] },
    { hpBelow: 0.5, cycle: [{ telegraph: 0.2, action: { type: 'charge' }, recover: 1 }] }] });
  r.step(0.1, 1);
  assert.deepEqual(r.step(0.3, 0.4).map(a => a.type), ['telegraph', 'charge']);
});
