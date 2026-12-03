// 퀘스트 연출 계획(storyFlow) — 대사 순서·병합·단서/의뢰 조건
import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, COMBOS } from '../src/story/quests.js';
import { CLUES } from '../src/story/clues.js';
import { startQuest, questEvent, addClue, navTarget } from '../src/sim/quests.js';
import { cluesFor, offersFor, planStory, nextChunk } from '../src/sim/storyFlow.js';
import { newState, migrate } from '../src/state.js';

const DATA = { QUESTS, COMBOS, CLUES };
// 월드 questEvent와 같은 순서: 엔진 → 단서 → 의뢰
function fire(s, evt) {
  const ch = questEvent(s, evt, DATA);
  for (const id of cluesFor(s, evt, CLUES)) ch.push(...addClue(s, id, DATA));
  for (const id of offersFor(s, evt, QUESTS)) ch.push(...startQuest(s, id, QUESTS));
  return planStory(ch, DATA);
}
const speakers = (beats) => beats.map((b) => b.say?.[0] || b.scene);

test('m1 솥 대화: 단계 완료 대사 → 다음 단계', () => {
  const s = newState();
  startQuest(s, 'm1', QUESTS);
  const p = fire(s, { type: 'talk', target: 'cauldron' });
  assert.deepEqual(p.beats, [{ say: QUESTS.m1.steps[0].say }]);
});

test('장로에게 m1 보고: m1 대사 → 완료·보상 → m2 시작 → 안내 t1(뭉치)·s1 의뢰 (한 번에)', () => {
  const s = newState();
  startQuest(s, 'm1', QUESTS);
  fire(s, { type: 'talk', target: 'cauldron' });
  s.brewed.hp_potion = true; fire(s, { type: 'brew', target: 'hp_potion' });
  const p = fire(s, { type: 'talk', target: 'e' });
  assert.deepEqual([...speakers(p.beats)].sort(), ['뭉치', '장로 오르반', '장로 오르반'].sort()); // m1 마지막 say + t1 offer(뭉치) + s1 offer
  assert.ok(p.banners.some((b) => b[0] === '퀘스트 완료'));
  assert.ok(p.banners.some((b) => b[1] === QUESTS.m2.title));
  assert.equal(p.rewards[0].quest, 'm1');
  assert.ok(s.quests.active.s1 && s.quests.active.m2 && s.quests.active.t1);
  // 안내 서브(t1)가 메인보다 먼저 추적된다 → 화살표가 피오나 가게로
  assert.deepEqual(navTarget(s, { QUESTS, CLUES: {} }), QUESTS.t1.steps[0].nav);
});

test('d1 진입: m2 숨은 단계 대사 + s6 트리거 의뢰, 트리거는 1회만', () => {
  const s = newState();
  s.quests.active.m2 = { step: 1, n: 0 };
  const p = fire(s, { type: 'enter', target: 'd1' });
  assert.deepEqual(speakers(p.beats), ['뭉치', '뭉치']);
  assert.ok(s.quests.active.s6);
  const again = fire(s, { type: 'enter', target: 'd1' });
  assert.equal(again.beats.length, 0);
});

test('단서: after 조건 + 조합 reveal 배너', () => {
  const s = newState();
  assert.deepEqual(cluesFor(s, { type: 'read', target: 'forest:0' }, CLUES), ['forest_stone']);
  s.quests.done.push('m2');
  s.clues.push('forest_stone'); s.flags.combo_0 = 1;
  assert.deepEqual(cluesFor(s, { type: 'read', target: 'forest:0' }, CLUES), ['lava_map']);
  s.clues.push('smith_journal');
  const p = fire(s, { type: 'read', target: 'forest:0' });
  assert.deepEqual(p.banners.map((b) => b[0]), ['단서 발견', '길이 드러났다', '단서 발견']);
});

test('giver 의뢰: after 전에는 없음, 같은 giver는 첫 것 하나만', () => {
  const s = newState();
  assert.deepEqual(offersFor(s, { type: 'talk', target: 'merchant' }, QUESTS), []);
  s.quests.done.push('m1', 'm3');
  assert.deepEqual(offersFor(s, { type: 'talk', target: 'merchant' }, QUESTS), ['s3']);
  assert.deepEqual(offersFor(s, { type: 'read', target: 'town:1' }, QUESTS), ['s4']);
});

test('nextChunk: 이어진 say는 하나의 대화로, scene/fn에서 끊김', () => {
  const fn = () => {};
  const q = [{ say: ['A', '1', '2'] }, { say: ['B', '3'] }, { scene: 'X' }, { say: ['C', '4'] }, { fn }];
  assert.deepEqual(nextChunk(q), { lines: [{ who: 'A', text: '1' }, { who: 'A', text: '2' }, { who: 'B', text: '3' }] });
  assert.deepEqual(nextChunk(q), { scene: 'X' });
  assert.deepEqual(nextChunk(q), { lines: [{ who: 'C', text: '4' }] });
  assert.equal(nextChunk(q).fn, fn);
  assert.equal(nextChunk(q), null);
});

test('migrate: 퀘스트가 있는 v2 세이브는 rebuilt=true', () => {
  assert.equal(migrate({ ver: 2, quests: { active: { m1: { step: 1, n: 0 } }, done: [] } }).quests.rebuilt, true);
  assert.equal(migrate({ ver: 2 }).quests.rebuilt, false);
});

import { memoryNo, pendingEnding, endingScene } from '../src/sim/storyFlow.js';
test('기억·엔딩 판정', () => {
  assert.equal(memoryNo('MEMORY_2'), 2);
  assert.equal(memoryNo('TRUTH'), 0);
  const s = newState();
  assert.equal(pendingEnding(s), false);
  s.flags.boss3 = true;
  assert.equal(pendingEnding(s), false); // 최종 보스로 이동
  s.flags.boss4 = true;
  assert.equal(pendingEnding(s), true);
  s.story.ending = 'purify';
  assert.equal(pendingEnding(s), false);
  assert.equal(endingScene('reseal'), 'ENDING_RESEAL');
  assert.equal(endingScene('x'), null);
});

import { onceKey, missedMemories } from '../src/sim/storyFlow.js';
import { ENDINGS, ENDING_RESEAL } from '../src/story/scenes.js';
test('한 번만 보는 컷·놓친 기억·엔딩 문구 단일 출처', () => {
  assert.equal(onceKey('MEMORY_1'), 1);
  assert.equal(onceKey('TRUTH'), 'truth');
  assert.equal(onceKey('INTRO'), null);
  const s = newState();
  s.quests.done.push('m2', 'm3'); s.story.memories.push(1);
  assert.deepEqual(missedMemories(s), ['MEMORY_2']);
  assert.equal(ENDINGS.reseal.last, ENDING_RESEAL.at(-1).lines.at(-1));
});
