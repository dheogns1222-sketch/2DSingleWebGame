// 스토리 데이터 검증: 퀘스트·단서·조합·컷·대사가 실제 게임 데이터와 맞물리는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, COMBOS } from '../src/story/quests.js';
import { CLUES } from '../src/story/clues.js';
import { SCENES, CINE_PROMPTS, ENDING_CHOICE } from '../src/story/scenes.js';
import { NPC_LINES, MUNCHI_LINES, RESCUED_LINES, BOSS_LINES } from '../src/story/lines.js';
import { MAPS, ITEMS, ENEMIES, BOSSES, RECIPES, MERCHANT_LINES, MERCHANT_HINTS } from '../src/data.js';
import { SOLID } from '../src/world/constants.js';
import { startQuest, questEvent, addClue, navTarget, trackedLine } from '../src/sim/quests.js';
import { newState } from '../src/state.js';

const TALK = new Set(['e', 'g', 's', 'f', 'merchant', 'cauldron', 'rd1', 'rd2', 'rd3']);
const FIND = new Set(['sign', 'link', 'cauldron', 'merchant', 'bed', 'gather', 'chest', 'puzzle', 'rock', 'gate', 'npc', 'cage', 'crack']);
const hasChar = (m, c) => MAPS[m].grid.some((r) => r.includes(c));
const signOk = (t) => { const [m, i] = String(t).split(':'); return !!MAPS[m]?.signs?.[+i]; };

function targetOk({ type, target }) {
  switch (type) {
    case 'talk': return TALK.has(target);
    case 'enter': return !!MAPS[target];
    case 'kill': return !!ENEMIES[target];
    case 'killBoss': return !!BOSSES[target];
    case 'rescue': return !!MAPS[target] && hasChar(target, 'V');
    case 'solve': return !!MAPS[target]?.puzzle;
    case 'brew': return RECIPES.some((r) => r.id === target);
    case 'read': return signOk(target);
    case 'collect': return !!ITEMS[target];
    case 'clue': return !!CLUES[target];
    case 'flag': return typeof target === 'string';
    default: return false;
  }
}

function navOk(nav) {
  const M = MAPS[nav.map];
  if (!M) return 'map';
  if (nav.tile) {
    const [x, y] = nav.tile, c = M.grid[y]?.[x];
    if (!c || SOLID.has(c)) return `tile ${x},${y}=${c}`;
  } else if (!FIND.has(nav.find)) return 'find ' + nav.find;
  return null;
}

test('퀘스트: id 일치·중복 없음, 목표·nav 유효, 메인 전 단계 nav', () => {
  const ids = Object.keys(QUESTS);
  assert.equal(new Set(ids).size, ids.length);
  for (const [id, q] of Object.entries(QUESTS)) {
    assert.equal(q.id, id);
    assert.ok(['main', 'sub'].includes(q.kind), id);
    assert.ok(q.title && q.desc && q.recLv?.length === 2, id);
    if (q.next) assert.ok(QUESTS[q.next], `${id}.next`);
    if (q.after) assert.ok(QUESTS[q.after], `${id}.after`);
    if (q.trigger) assert.ok(targetOk(q.trigger), `${id}.trigger`);
    if (q.kind === 'sub') assert.ok(q.giver && q.offer && q.reward, `${id} 의뢰인·대사·보상`);
    q.steps.forEach((st, i) => {
      assert.ok(st.text, `${id}[${i}] text`);
      assert.ok(targetOk(st.goal), `${id}[${i}] goal ${JSON.stringify(st.goal)}`);
      if (q.kind === 'main') assert.ok(st.nav, `${id}[${i}] nav 없음`);
      if (st.nav) assert.equal(navOk(st.nav), null, `${id}[${i}] nav ${JSON.stringify(st.nav)}`);
      if (st.scene) assert.ok(SCENES[st.scene], `${id}[${i}] scene`);
      if (st.hidden) assert.ok(st.hint, `${id}[${i}] hidden인데 hint 없음`);
    });
  }
});

test('단서·조합: 참조 유효, 숨은 단계는 조합으로만 드러남', () => {
  for (const [id, c] of Object.entries(CLUES)) {
    assert.ok(c.title && c.desc, id);
    for (const f of c.from || []) {
      assert.ok(targetOk(f), `${id} from ${JSON.stringify(f)}`);
      if (f.after) assert.ok(QUESTS[f.after], `${id} after`);
    }
  }
  const revealed = new Set();
  for (const c of COMBOS) {
    for (const n of c.need) assert.ok(CLUES[n], 'need ' + n);
    if (c.clue) assert.ok(CLUES[c.clue], 'clue ' + c.clue);
    if (c.reveal) {
      assert.ok(QUESTS[c.reveal.quest]?.steps[c.reveal.step]?.hidden, `reveal ${JSON.stringify(c.reveal)}`);
      revealed.add(`${c.reveal.quest}:${c.reveal.step}`);
    }
  }
  for (const [id, q] of Object.entries(QUESTS)) q.steps.forEach((st, i) => {
    if (st.hidden) assert.ok(revealed.has(`${id}:${i}`), `${id}[${i}] hidden인데 드러낼 조합 없음`);
  });
});

test('상인 힌트는 시작 때 잠긴 레시피를 가리킨다', () => {
  const s = newState();
  assert.equal(MERCHANT_HINTS.length, MERCHANT_LINES.length);
  for (const h of MERCHANT_HINTS) {
    const r = RECIPES.find((x) => x.id === h);
    assert.ok(r && (s.recipes[h] || 0) < r.in.length, h);
  }
});

test('컷: img 키 규칙·프롬프트 존재·줄 수', () => {
  const count = { INTRO: 6, TRUTH: 3, ENDING_RESEAL: 3, ENDING_PURIFY: 3 };
  for (const [name, shots] of Object.entries(SCENES)) {
    if (count[name]) assert.equal(shots.length, count[name], name);
    else assert.ok(shots.length >= 2 && shots.length <= 3, name);
    for (const sh of shots) {
      assert.match(sh.img, /^cine_[a-z0-9]+_\d$/);
      assert.ok(CINE_PROMPTS[sh.img], 'prompt ' + sh.img);
      assert.ok(sh.lines.length >= 1);
    }
  }
  assert.equal(ENDING_CHOICE.options.length, 2);
});

// 화면에 나가는 모든 문장 ≤ 40자
function* allLines() {
  for (const q of Object.values(QUESTS)) {
    yield q.title; yield q.desc;
    for (const a of [q.offer, q.doneSay]) if (a) yield* a;
    for (const st of q.steps) { yield st.text; if (st.say) yield* st.say; if (st.hint) yield st.hint; }
  }
  for (const c of Object.values(CLUES)) { yield c.title; yield c.desc; if (c.say) yield* c.say; }
  for (const shots of Object.values(SCENES)) for (const sh of shots) yield* sh.lines;
  yield ENDING_CHOICE.q; yield* ENDING_CHOICE.lead; for (const o of ENDING_CHOICE.options) yield o.label;
  for (const st of Object.values(NPC_LINES)) for (const a of st) yield* a;
  for (const a of MUNCHI_LINES) yield* a;
  for (const a of [...Object.values(RESCUED_LINES), ...Object.values(BOSS_LINES)]) yield* a;
  for (const a of MERCHANT_LINES) yield* a;
  for (const m of Object.values(MAPS)) for (const sg of m.signs || []) yield* sg;
}

test('대사 한 줄 ≤ 40자, NPC는 단계 0~3 모두', () => {
  for (const t of allLines()) assert.ok(typeof t === 'string' && t.length && t.length <= 40, `길이 ${t?.length}: ${t}`);
  for (const [k, st] of Object.entries(NPC_LINES)) assert.equal(st.length, 4, k);
  assert.equal(MUNCHI_LINES.length, 4);
});

// 월드(Task 6) 흉내: 이벤트 → 플래그 기록 → 퀘스트 엔진 → 단서 지급
function world() {
  const s = newState();
  const DATA = { QUESTS, CLUES, COMBOS };
  const fire = (type, target, n) => {
    if (type === 'killBoss') s.flags[target] = 1;
    if (type === 'rescue') s.flags['rescued_' + target] = true;
    if (type === 'solve') s.flags['puzzle_' + target] = true;
    if (type === 'brew') { s.brewed[target] = true; s.flags.firstBrew = 1; }
    questEvent(s, { type, target, n }, DATA);
    for (const [id, c] of Object.entries(CLUES)) {
      if ((c.from || []).some((f) => f.type === type && f.target === target && (!f.after || s.quests.done.includes(f.after)))) addClue(s, id, DATA);
    }
  };
  return { s, DATA, fire };
}

// 숨은 단계: 단서 전엔 '?'·nav 없음, 조합 뒤 점등
function hiddenUntil(s, DATA, collect) {
  assert.equal(trackedLine(s, DATA).text, '?');
  assert.equal(navTarget(s, DATA), null);
  collect();
  assert.equal(trackedLine(s, DATA).hidden, false);
  assert.ok(navTarget(s, DATA));
}

test('시뮬레이션: M1 → M4 끝까지, 길 밖 단서로 숨은 단계가 드러난다', () => {
  const { s, DATA, fire } = world();
  startQuest(s, 'm1', QUESTS);
  const at = (q, i) => assert.equal(s.quests.active[q]?.step, i, `${q} step ${i}`);
  fire('talk', 'cauldron'); fire('brew', 'hp_potion'); fire('talk', 'e');
  at('m2', 0); fire('enter', 'forest');
  at('m2', 1); hiddenUntil(s, DATA, () => fire('read', 'forest:0'));
  fire('enter', 'd1'); fire('rescue', 'd1'); fire('solve', 'd1'); fire('killBoss', 'lt1'); fire('killBoss', 'boss1'); fire('talk', 'cauldron');
  assert.ok(s.quests.done.includes('m2'));
  at('m3', 0); fire('talk', 's');
  at('m3', 1); hiddenUntil(s, DATA, () => fire('talk', 'rd1'));
  assert.ok(s.clues.includes('mine_route'));
  fire('enter', 'd2'); fire('rescue', 'd2'); fire('solve', 'd2'); fire('killBoss', 'lt2'); fire('killBoss', 'boss2'); fire('talk', 'cauldron');
  at('m4', 0); hiddenUntil(s, DATA, () => { fire('talk', 'rd2'); assert.equal(navTarget(s, DATA), null); fire('read', 'cathedral:0'); });
  assert.ok(s.clues.includes('cathedral_way'));
  fire('enter', 'd3'); fire('rescue', 'd3'); fire('solve', 'd3'); fire('killBoss', 'lt3'); fire('killBoss', 'boss3');
  at('m5', 0); fire('enter', 'distillery'); fire('solve', 'distillery'); fire('killBoss', 'boss4');
  assert.deepEqual(['m1', 'm2', 'm3', 'm4', 'm5'].filter((q) => s.quests.done.includes(q)), ['m1', 'm2', 'm3', 'm4', 'm5']);
  for (const k of ['reveal_m2_1', 'reveal_m3_1', 'reveal_m4_0']) assert.ok(s.flags[k], k);
});

test('지도 단서는 레아 대신 숲의 비석으로도 (m2 이후)', () => {
  const { s, DATA, fire } = world();
  for (const q of ['m1', 'm2']) s.quests.done.push(q);
  startQuest(s, 'm3', QUESTS);
  fire('talk', 's');
  hiddenUntil(s, DATA, () => fire('read', 'forest:0'));
});

test('m3 중 토르와 말해도 증언은 m3 뒤에만', () => {
  const { s, fire } = world();
  s.quests.done.push('m1', 'm2');
  startQuest(s, 'm3', QUESTS);
  fire('talk', 'rd2');
  assert.ok(!s.clues.includes('thor_testimony'));
});

test('서브: 양조 의뢰는 첫 양조 기록만으로 자동 완료되지 않는다', () => {
  const { s, DATA, fire } = world();
  s.flags.firstBrew = 1; s.brewed.hp_potion = true;
  startQuest(s, 's3', QUESTS);
  assert.equal(s.quests.active.s3.step, 0);
  fire('brew', 'mp_potion');
  assert.equal(s.quests.active.s3.step, 1);
});
