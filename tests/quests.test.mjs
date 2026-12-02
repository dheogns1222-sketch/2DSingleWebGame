import test from 'node:test';
import assert from 'node:assert/strict';
import { startQuest, questEvent, addClue, navTarget, trackedLine, rebuildQuests } from '../src/sim/quests.js';
import { newState } from '../src/state.js';

const QUESTS = {
  m1: { id: 'm1', kind: 'main', title: '첫걸음', next: 'm2', reward: { gold: 10 }, steps: [
    { text: '노인과 대화', goal: { type: 'talk', target: 'elder' }, nav: { map: 'town', find: 'elder' } },
    { text: '슬라임 3', goal: { type: 'kill', target: 'slime', count: 3 } },
  ] },
  m2: { id: 'm2', kind: 'main', title: '첫 보스', next: 'm3', steps: [
    { text: '보스 처치', goal: { type: 'killBoss', target: 'boss1' } },
  ] },
  m3: { id: 'm3', kind: 'main', title: '비밀', steps: [
    { text: '???', hidden: true, goal: { type: 'solve', target: 'x' }, nav: { map: 'd2', tile: [1, 1] } },
  ] },
};
const COMBOS = [{ need: ['a', 'b'], reveal: { quest: 'm3', step: 0 }, start: 'm3', clue: 'ab' }];
const DATA = { QUESTS, COMBOS };

test('단계 진행·카운트·지난 단계 무시·완료 후 next', () => {
  const s = newState();
  startQuest(s, 'm1', QUESTS);
  assert.deepEqual(questEvent(s, { type: 'kill', target: 'slime' }, DATA), []); // 현재 단계 아님
  questEvent(s, { type: 'talk', target: 'elder' }, DATA);
  assert.equal(s.quests.active.m1.step, 1);
  questEvent(s, { type: 'talk', target: 'elder' }, DATA); // 지난 단계
  assert.equal(s.quests.active.m1.step, 1);
  questEvent(s, { type: 'kill', target: 'slime' }, DATA);
  questEvent(s, { type: 'kill', target: 'slime', n: 2 }, DATA);
  assert.equal(trackedLine(s, DATA) === null, false);
  assert.ok(s.quests.done.includes('m1'));
  assert.equal(s.quests.active.m1, undefined);
  assert.equal(s.quests.active.m2.step, 0);
});

test('완료 Change에 보상 포함', () => {
  const s = newState();
  startQuest(s, 'm1', QUESTS);
  questEvent(s, { type: 'talk', target: 'elder' }, DATA);
  const ch = questEvent(s, { type: 'kill', target: 'slime', n: 3 }, DATA);
  assert.ok(ch.some((c) => c.kind === 'reward' && c.reward.gold === 10));
  assert.ok(ch.some((c) => c.kind === 'start' && c.quest === 'm2'));
});

test('단서 역순 수집 → combo 1회, 중복 무시', () => {
  const s = newState();
  addClue(s, 'b', DATA);
  assert.equal(addClue(s, 'b', DATA).length, 0);
  const ch = addClue(s, 'a', DATA);
  assert.ok(ch.some((c) => c.kind === 'combo'));
  assert.ok(ch.some((c) => c.kind === 'reveal'));
  assert.ok(s.clues.includes('ab'));
  assert.equal(s.flags.combo_0, 1);
  assert.equal(addClue(s, 'ab', DATA).filter((c) => c.kind === 'combo').length, 0);
});

test('hidden 단계 navTarget null → reveal 후 Nav', () => {
  const s = newState();
  startQuest(s, 'm3', QUESTS);
  assert.equal(navTarget(s, DATA), null);
  assert.equal(trackedLine(s, DATA).hidden, true);
  addClue(s, 'a', DATA); addClue(s, 'b', DATA);
  assert.deepEqual(navTarget(s, DATA), { map: 'd2', tile: [1, 1] });
  assert.equal(trackedLine(s, DATA).hidden, false);
});

test('rebuildQuests: boss1 처치 세이브 → M2 완료 이후', () => {
  const s = newState();
  s.flags.boss1 = 1;
  s.flags.talked_elder = 1; // enter/talk 등은 방문 기록 없어 미충족
  rebuildQuests(s, DATA);
  assert.ok(!s.quests.done.includes('m2') || s.quests.active.m3);
  // m1은 talk/kill이라 flags로 판정 불가 → m1에서 멈춤
  assert.equal(s.quests.active.m1.step, 0);
  const s2 = newState();
  s2.flags.boss1 = 1;
  const Q2 = { ...QUESTS, m1: { ...QUESTS.m1, steps: [{ text: '보스', goal: { type: 'killBoss', target: 'boss1' } }] } };
  rebuildQuests(s2, { QUESTS: Q2, COMBOS });
  assert.ok(s2.quests.done.includes('m1') && s2.quests.done.includes('m2'));
  assert.equal(s2.quests.active.m3.step, 0);
});
