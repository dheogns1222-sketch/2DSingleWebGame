// 스킬 트리: 계열·노드 규칙, 해금 조건, 투자 대비 위력 상승(체감), 각성 이펙트 가림 상한
import test from 'node:test';
import assert from 'node:assert/strict';
import { BRANCHES, NODE_OF, TIER_LV, ROLES } from '../src/data/skillTree.js';
import { SKILLS } from '../src/data.js';
import { nodeState, autoUnlocks, prevOf, condMet } from '../src/sim/skillTree.js';
import { powerOf, gainPct } from '../src/sim/skillPower.js';
import { pointsAvailable, invest } from '../src/sim/skillLevels.js';
import { awakenLook, FX_CAP } from '../src/sim/skillFx.js';
import { newState } from '../src/state.js';

test('8계열(원소 5·특수 3), 35노드 = recall 제외 전 스킬, 역할 4종', () => {
  assert.equal(Object.values(BRANCHES).filter((b) => b.kind === 'element').length, 5);
  assert.equal(Object.values(BRANCHES).filter((b) => b.kind === 'special').length, 3);
  const ids = Object.keys(NODE_OF);
  assert.equal(ids.length, 35);
  for (const id of Object.keys(SKILLS)) if (id !== 'recall') assert.ok(NODE_OF[id], id + ' 노드 없음');
  for (const id of ids) assert.ok(ROLES[NODE_OF[id].node.role], id + ' 역할');
  assert.deepEqual(TIER_LV, [1, 15, 30, 50, 70]);
});

test('원소 노드: 레벨 제한 → 선행 Lv2 → 1포인트 해금', () => {
  const s = newState();
  assert.equal(nodeState(s, 'fire_ring').state, 'locked'); // Lv1
  s.lv = 15;
  assert.equal(prevOf('fire_ring'), 'ember');
  assert.match(nodeState(s, 'fire_ring').why, /선행/);     // 불씨탄 Lv1
  invest(s, 'ember');
  assert.equal(nodeState(s, 'fire_ring').state, 'open');
  assert.equal(nodeState(s, 'brazier').state, 'locked');  // 3단계 Lv30
  const before = pointsAvailable(s);
  s.treePaid = { fire_ring: true }; s.skills.push('fire_ring');
  assert.equal(pointsAvailable(s), before - 1);
});

test('특수 노드: 조건 달성 시 자동(군주·조합·퍼즐+황금 잉어)', () => {
  const s = newState();
  assert.ok(!autoUnlocks(s).includes('spore'));
  s.flags.boss1 = true; assert.ok(autoUnlocks(s).includes('spore'));
  for (const id of ['hp_potion', 'mp_potion', 'rage_potion']) s.brewed[id] = true;
  assert.ok(autoUnlocks(s).includes('essence'));
  s.flags.puzzle_d1 = s.flags.puzzle_d2 = s.flags.puzzle_d3 = true;
  assert.ok(autoUnlocks(s).includes('time_stop') && !autoUnlocks(s).includes('rewind'));
  s.flags.caught_fish_gold = true; assert.ok(condMet(s, BRANCHES.time.nodes[1].cond));
});

test('투자 체감: 모든 노드 Lv마다 위력 지수 +5% 이상, 각성(Lv4→5) +20% 이상', () => {
  for (const id of Object.keys(NODE_OF)) {
    for (let l = 1; l <= 3; l++) assert.ok(gainPct(id, l) >= 5, `${id} Lv${l}→${l + 1}: +${gainPct(id, l)}%`);
    assert.ok(gainPct(id, 4) >= 20, `${id} 각성: +${gainPct(id, 4)}%`);
    assert.ok(powerOf(id, 1).total > 0, id);
  }
});

test('각성 이펙트 가림 상한: 깊은 단계일수록 크지만 크기 ≤0.95·진하기 ≤0.7, 스킬 폭발 배율 ≤1.8', () => {
  for (let t = 1; t <= 5; t++) { const a = awakenLook(t); assert.ok(a.scale <= 0.95 && a.alpha <= 0.7); }
  assert.ok(awakenLook(5).scale > awakenLook(1).scale);
  assert.ok(FX_CAP.scale <= 1.8 && FX_CAP.alphaHigh < 1);
});

test('5원소 개편: 원소 계열마다 root·A2·B3·A4·B5 1개씩, START_SKILLS = 원소 root 5개, spark·wind_blade 자리', async () => {
  const { START_SKILLS } = await import('../src/data/skills.js');
  const roots = [];
  for (const [b, B] of Object.entries(BRANCHES)) if (B.kind === 'element') {
    assert.deepEqual(B.nodes.map((n) => `${n.path}${n.tier}`), ['root1', 'A2', 'B3', 'A4', 'B5'], b);
    roots.push(B.nodes[0].id);
  }
  assert.deepEqual([...START_SKILLS].sort(), roots.sort());
  assert.equal(NODE_OF.spark.branch, 'storm'); assert.equal(NODE_OF.spark.node.path, 'root');
  assert.equal(NODE_OF.wind_blade.branch, 'wind'); assert.equal(NODE_OF.wind_blade.node.path, 'root');
  assert.equal(prevOf('arc_bolt'), 'spark');
  assert.equal(prevOf('tornado'), 'whirl');
  assert.equal(prevOf('tailwind'), 'gust');
  const s = newState();
  assert.equal(s.slots.slice(0, 3).join(), 'ember,frost,wind_blade'); // 기본 슬롯은 앞 3개 유지
  for (const id of roots) assert.equal(nodeState(s, id).state, 'owned');
});
