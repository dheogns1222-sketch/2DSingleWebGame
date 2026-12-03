import test from 'node:test';
import assert from 'node:assert/strict';
import { hitstopGate, fxPalette, fanOffsets } from '../src/sim/skillFx.js';
import { resolveSkill } from '../src/sim/skillLevels.js';

test('히트스톱은 0.25초 안에 다시 걸리지 않는다', () => {
  const st = {};
  assert.equal(hitstopGate(st, 1000), true);
  assert.equal(hitstopGate(st, 1100), false);
  assert.equal(hitstopGate(st, 1249), false);
  assert.equal(hitstopGate(st, 1250), true);
});

test('외형 단계: Lv1 단색 → Lv2 흰 하이라이트 → Lv3 2색, Lv5 각성', () => {
  const l1 = resolveSkill('ember', 1), l2 = resolveSkill('ember', 2), l3 = resolveSkill('ember', 3), l5 = resolveSkill('ember', 5);
  // 8단계 램프(pixelfx 규격): 어둠에서 시작해 마지막 키 색으로 끝난다
  for (const l of [l1, l2, l3]) assert.equal(fxPalette(l).length, 8);
  assert.equal(fxPalette(l1)[0], '#1b2631');
  assert.equal(fxPalette(l1)[7], '#ff8c42');
  assert.equal(fxPalette(l2)[7], '#ffffff');
  assert.equal(fxPalette(l3)[7], '#ffe08a');
  assert.equal(new Set(fxPalette(l3)).size, 8); // 띠 없이 8색 모두 다름
  assert.ok(l2.vis.trail && !l1.vis.trail);
  assert.ok(l5.vis.awaken && l5.vis.hitstop >= 40 && l5.vis.hitstop <= 60 && l5.vis.scale > l3.vis.scale);
  assert.ok(resolveSkill('ember', 4).vis.shake > 0);
});

test('부채꼴 각도는 가운데 대칭', () => {
  assert.deepEqual(fanOffsets(1), [0]);
  const f = fanOffsets(3, 0.5);
  assert.deepEqual(f, [-0.5, 0, 0.5]);
});
