import test from 'node:test';
import assert from 'node:assert/strict';
import { hitstopGate, fxPalette, fanOffsets } from '../src/sim/skillFx.js';
import { resolveSkill } from '../src/sim/skillLevels.js';
import { ELEMENTS, ASPECTS } from '../src/data/elements.js';
import { SKILLS } from '../src/data/skills.js';
const PALETTE = new Set(JSON.parse(readFileSync(new URL('../tools/palette.json', import.meta.url), 'utf8')).colors);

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
  // 설계안 4.1(8.1 4단계): 원소 램프 그대로(보간 없음). Lv1 흰 끝 없음 · Lv2 램프 전체 · Lv3+ 끝 두 칸 = 2색 강조 pal
  const F = ELEMENTS.fire;
  assert.deepEqual(fxPalette(l1), [...F.ramp.slice(0, 6), F.ramp[5], F.ramp[5]]);
  assert.deepEqual(fxPalette(l2), F.ramp);
  assert.deepEqual(fxPalette(l3).slice(6), F.pal);
  for (const id of Object.keys(SKILLS)) for (const lv of [1, 2, 3, 5]) for (const c of fxPalette(resolveSkill(id, lv))) assert.ok(PALETTE.has(c), `${id} Lv${lv}: 팔레트 밖 ${c}`);
  assert.equal(fxPalette(resolveSkill('time_stop', 1))[3], ASPECTS.time.ramp[3]); // 비전은 부속성 램프
  assert.ok(l2.vis.trail && !l1.vis.trail);
  assert.ok(l5.vis.awaken && l5.vis.hitstop >= 40 && l5.vis.hitstop <= 60 && l5.vis.scale > l3.vis.scale);
  assert.ok(resolveSkill('ember', 4).vis.shake > 0);
});

test('부채꼴 각도는 가운데 대칭', () => {
  assert.deepEqual(fanOffsets(1), [0]);
  const f = fanOffsets(3, 0.5);
  assert.deepEqual(f, [-0.5, 0, 0.5]);
});

// 시각 회귀(v3.6.x): 전환 연출 구체·서리 섬광·각성 가림
import { flashFor, awakenLook } from '../src/sim/skillFx.js';
import { PHASE_CUT } from '../src/sim/bossIntro.js';
import { readFileSync } from 'node:fs';

test('사제 페이즈 전환 이펙트는 0.5배·반투명(화면 가운데 큰 검은 구체 금지)', () => {
  for (const seq of Object.values(PHASE_CUT)) for (const b of seq.beats) for (const f of b.fx || []) {
    if (f.name === 'darkBoom' || f.name === 'poof') {
      assert.ok((f.scale ?? 1) <= 0.5, f.name + ' scale');
      assert.ok((f.alpha ?? 1) <= 0.6, f.name + ' alpha');
    }
  }
});

test('frostNova 섬광: Lv1~2도 낮춤(바닥 흰 띠), Lv3+는 더 낮춤', () => {
  assert.ok(flashFor('frostNova', 1) < 1 && flashFor('frostNova', 2) < 1);
  assert.ok(flashFor('frostNova', 3) < flashFor('frostNova', 2));
  assert.ok(flashFor('frostNova', 3) < 1 && flashFor('frostNova', 5) < 1);
  const src = readFileSync(new URL('../src/vendor/pixelfx/fx/ice/frost-nova.js', import.meta.url), 'utf8');
  assert.match(src, /o\.flash \?\? 1/);
});

test('열기 장막 각성 이펙트는 다른 스킬보다 작고 옅다', () => {
  const q = awakenLook(5, 'heat_veil'), n = awakenLook(5, 'fireball');
  assert.ok(q.scale < 0.8 && q.alpha < n.alpha && q.dy > n.dy);
});
