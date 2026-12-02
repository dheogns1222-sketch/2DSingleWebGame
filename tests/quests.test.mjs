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

test('rebuildQuests: killBoss 충족 체인(m1 단일 단계)도 감김', () => {
  const s2 = newState();
  s2.flags.boss1 = 1;
  const Q2 = { ...QUESTS, m1: { ...QUESTS.m1, steps: [{ text: '보스', goal: { type: 'killBoss', target: 'boss1' } }] } };
  rebuildQuests(s2, { QUESTS: Q2, COMBOS });
  assert.ok(s2.quests.done.includes('m1') && s2.quests.done.includes('m2'));
  assert.equal(s2.quests.active.m3.step, 0);
});

test('선행 처치 후 퀘스트 도달 → 자동 완료(소프트락 없음)', () => {
  const s = newState();
  s.flags.boss1 = 1;
  startQuest(s, 'm2', QUESTS);
  assert.ok(s.quests.done.includes('m2'));
  assert.equal(s.quests.active.m3.step, 0);
});

test('v1: boss1 처치 + talk/kill 단계 미충족 → 앞 단계 완료로 간주, m3로', () => {
  const s = newState();
  s.flags.boss1 = 1;
  rebuildQuests(s, DATA);
  assert.deepEqual(s.quests.done, ['m1', 'm2']);
  assert.equal(s.quests.active.m3.step, 0);
  rebuildQuests(s, DATA); // 1회만
  assert.equal(s.quests.done.length, 2);
});

test('rebuildQuests: 복원 중 완료된 퀘스트 보상을 반환(1회만)', () => {
  const s = newState();
  s.flags.boss1 = 1;
  const Q = { ...QUESTS, m3: { ...QUESTS.m3, reward: { gold: 5 }, steps: [{ text: '끝', goal: { type: 'killBoss', target: 'boss1' } }] } };
  const ch = rebuildQuests(s, { QUESTS: Q, COMBOS });
  assert.ok(ch.some((c) => c.kind === 'reward' && c.quest === 'm3' && c.reward.gold === 5));
  assert.deepEqual(rebuildQuests(s, { QUESTS: Q, COMBOS }), []); // rebuilt 표식 → 중복 지급 없음
});

test('sub만 활성이어도 trackedLine/navTarget 동작, 없으면 null', () => {
  const s = newState();
  assert.equal(trackedLine(s, DATA), null);
  const Q = { ...QUESTS, sq: { id: 'sq', kind: 'sub', title: '심부름', steps: [{ text: '전달', goal: { type: 'talk', target: 'x' }, nav: { map: 'town', tile: [2, 2] } }] } };
  startQuest(s, 'sq', Q);
  assert.equal(trackedLine(s, { QUESTS: Q, COMBOS }).title, '심부름');
  assert.deepEqual(navTarget(s, { QUESTS: Q, COMBOS }), { map: 'town', tile: [2, 2] });
});

test('데이터에 없는 저장 퀘스트는 무시', () => {
  const s = newState();
  s.quests.active.ghost = { step: 0, n: 0 };
  assert.equal(trackedLine(s, DATA), null);
  assert.deepEqual(questEvent(s, { type: 'talk', target: 'a' }, DATA), []);
});

// ── resettle: 단계 삽입 전 v2 세이브 호환 ──
import { resettle } from '../src/sim/quests.js';
import { QUESTS as REAL } from '../src/story/quests.js';

test('resettle: m2 step4(옛 인덱스)+boss1+lt1 → 마을 솥 대화 단계로', () => {
  const s = newState();
  s.quests.rebuilt = true;
  s.quests.active.m2 = { step: 4, n: 0 };
  s.flags.boss1 = 1; s.flags.lt1 = 1;
  resettle(s, REAL);
  assert.equal(s.quests.active.m2.step, REAL.m2.steps.length - 1);
  assert.equal(REAL.m2.steps[s.quests.active.m2.step].goal.type, 'talk');
});

test('resettle: m4 boss3 처치 → m4 완료 + 보상 + m5 시작(enter 단계 유지)', () => {
  const s = newState();
  s.quests.rebuilt = true;
  s.quests.active.m4 = { step: 4, n: 0 };
  s.flags.boss3 = 1;
  const out = resettle(s, REAL);
  assert.ok(s.quests.done.includes('m4'));
  assert.ok(out.some((c) => c.kind === 'reward' && c.quest === 'm4'));
  assert.equal(s.quests.active.m5.step, 0);
  assert.equal(resettle(s, REAL).filter((c) => c.kind === 'reward').length, 0); // 멱등
});
