// 요청 6 그림자 성당 어둠 흐름: 어둠 → 마을 조사 → 빛의 물약 → 예배실 화로 → 정문 횃불·d3 해금 → 사제 blind
import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, COMBOS } from '../src/story/quests.js';
import { CLUES } from '../src/story/clues.js';
import { MAPS, BOSSES, RECIPES, SIGN_HINTS } from '../src/data.js';
import { startQuest, questEvent, addClue, navTarget } from '../src/sim/quests.js';
import { cluesFor, offersFor, planStory, isDarkMap, linkSealed, migrateCathedral, cathedralLit, CATH_LIT, LIGHT_QUEST } from '../src/sim/storyFlow.js';
import { nextHop } from '../src/sim/mapPath.js';
import { giveHint } from '../src/sim/recipeHints.js';
import { checkBlind, createPatternRunner, BLIND_RULE, eachStep } from '../src/sim/bossPattern.js';
import { makeRng } from '../src/sim/rng.js';
import { newState, migrate } from '../src/state.js';

const DATA = { QUESTS, COMBOS, CLUES };
// 월드 questEvent 흉내: 플래그 기록 → 엔진 → 단서 → 의뢰(+ questing의 s11 완료 처리) → 연출 계획, 힌트 beat는 바로 적용
function fire(s, type, target) {
  if (type === 'solve') s.flags['puzzle_' + target] = true;
  if (type === 'brew') s.brewed[target] = true;
  const ch = questEvent(s, { type, target }, DATA);
  for (const id of cluesFor(s, { type, target }, CLUES)) ch.push(...addClue(s, id, DATA));
  for (const id of offersFor(s, { type, target }, QUESTS)) {
    if (id === LIGHT_QUEST && cathedralLit(s)) { s.quests.done.push(id); continue; }
    ch.push(...startQuest(s, id, QUESTS));
  }
  const plan = planStory(ch, DATA);
  for (const b of plan.beats) for (const h of b.hints || []) giveHint(s, h, 1);
  for (const r of plan.rewards) for (const h of r.reward.hints || []) giveHint(s, h, 1);
  return plan;
}
const cathGate = MAPS.cathedral.links['3'];
const light = RECIPES.find((r) => r.id === 'light_potion');

test('횃불 전: 성당 지구·d3·d3b 어둠, 정문(d3) 봉인 — 네비 경로는 유지', () => {
  const f = {};
  for (const m of ['cathedral', 'd3', 'd3b']) assert.ok(isDarkMap(MAPS[m], f), m + ' 어둠');
  assert.equal(cathGate.to, 'd3');
  assert.equal(cathGate.seal, CATH_LIT);
  assert.ok(linkSealed(cathGate, f), '정문 봉인');
  assert.ok(cathGate.sealMsg, '봉인 안내 문구');
  // seal은 nextHop을 막지 않는다 → m4 화살표가 정문까지 안내하고, 정문에서 봉인 안내
  assert.deepEqual(nextHop('cathedral', 'd3', MAPS, { boss1: 1, boss2: 1 }), { link: '3', to: 'd3' });
  // 다른 맵 어둠 규칙은 그대로
  assert.ok(!isDarkMap(MAPS.town, f) && !isDarkMap(MAPS.forest, f));
});

test('빛의 물약 레시피 힌트 획득 경로: 성당 진입 → 장로 → 피오나 = 해금, 연성 → 화로 단계', () => {
  const s = newState();
  s.quests.done.push('m1', 'm2', 'm3');
  assert.ok((s.recipes.light_potion || 0) < light.in.length, '시작 땐 잠김');
  const p0 = fire(s, 'enter', 'cathedral');
  assert.ok(s.quests.active[LIGHT_QUEST], '성당 진입으로 횃불 퀘스트 의뢰');
  assert.equal(p0.beats[0].say[0], '뭉치'); // 어둠 안내 대사
  assert.deepEqual(navTarget(s, DATA), QUESTS[LIGHT_QUEST].steps[0].nav, '안내 서브가 먼저 추적(장로)');
  fire(s, 'talk', 'e');
  assert.equal(s.recipes.light_potion, 1, '장로: 힌트 1');
  fire(s, 'talk', 'merchant');
  assert.equal(s.recipes.light_potion, light.in.length, '피오나: 해금');
  assert.equal(s.quests.active[LIGHT_QUEST].step, 2);
  fire(s, 'brew', 'light_potion');
  const nav = navTarget(s, DATA);
  assert.equal(nav.map, 'cathedral');
  // 길 밖 보조 경로: 성당 지구 종지기 쪽지(표지판)도 힌트를 준다
  assert.equal(SIGN_HINTS['cathedral:0'], 'light_potion');
});

test('화로 단계 nav = 숨은 예배실, 화로 셋은 바닥 칸이고 지구 입구에서 걸어서 닿는다', () => {
  const M = MAPS.cathedral, g = M.grid, walk = (c) => '.,*=PFTLS123EKHGRx'.includes(c);
  assert.equal(M.torches.length, 3);
  const start = g.flatMap((r, y) => [...r].map((c, x) => c === 'T' && [x, y]).filter(Boolean))[0];
  const seen = new Set([start.join()]), q = [start];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (!seen.has(k) && walk(g[ny]?.[nx])) { seen.add(k); q.push([nx, ny]); }
    }
  }
  for (const [x, y] of M.torches) {
    assert.ok(walk(g[y][x]), `화로 ${x},${y} 바닥`);
    assert.ok(seen.has(`${x},${y}`), `화로 ${x},${y} 도달`);
  }
  const [nx, ny] = QUESTS[LIGHT_QUEST].steps.at(-1).nav.tile;
  assert.ok(seen.has(`${nx},${ny}`), '마지막 단계 nav 칸 도달');
  // 예배실 통로는 1칸 폭(숨은 공간): 정문 앞뜰과 이어지는 칸은 한 줄
  assert.equal(g[51][31], '#'); assert.equal(g[53][31], '#'); assert.equal(g[52][31], '.');
});

test('횃불 후: 퀘스트 완료·어둠 해제·정문 해금, 이후 성당 재진입에도 재의뢰 없음', () => {
  const s = newState();
  s.quests.done.push('m1', 'm2', 'm3');
  fire(s, 'enter', 'cathedral'); fire(s, 'talk', 'e'); fire(s, 'talk', 'merchant'); fire(s, 'brew', 'light_potion');
  const p = fire(s, 'solve', 'cathedral');
  assert.ok(s.quests.done.includes(LIGHT_QUEST), '완료');
  assert.ok(p.banners.some((b) => b[0] === '퀘스트 완료'));
  for (const m of ['cathedral', 'd3', 'd3b']) assert.ok(!isDarkMap(MAPS[m], s.flags), m + ' 밝음');
  assert.ok(!linkSealed(cathGate, s.flags), '정문 열림');
  assert.equal(fire(s, 'enter', 'cathedral').beats.length, 0);
});

test('조사 전에 화로를 먼저 밝혀도: 다음 성당 진입 때 의뢰 없이 완료 처리', () => {
  const s = newState();
  s.flags[CATH_LIT] = true;
  fire(s, 'enter', 'cathedral');
  assert.ok(s.quests.done.includes(LIGHT_QUEST));
  assert.ok(!s.quests.active[LIGHT_QUEST]);
});

test('구 세이브 이관: d3 이후 진행이면 횃불 완료로 간주(멱등), 정문 앞 세이브는 그대로', () => {
  const past = [
    { flags: { visit_d3: 1 } }, { flags: { lt3: true } }, { flags: { boss3: 1 } }, { flags: { rescued_d3: true } },
    { map: 'd3b' }, { quests: { active: { m4: { step: 2, n: 0 } }, done: ['m1', 'm2', 'm3'] } }, { quests: { active: {}, done: ['m1', 'm2', 'm3', 'm4'] } },
  ];
  for (const raw of past) {
    const s = migrate({ ver: 3, ...raw });
    assert.equal(migrateCathedral(s), true, JSON.stringify(raw));
    assert.ok(s.flags[CATH_LIT] && s.quests.done.includes(LIGHT_QUEST), JSON.stringify(raw));
    assert.equal(migrateCathedral(s), false, '멱등');
    assert.equal(s.quests.done.filter((q) => q === LIGHT_QUEST).length, 1);
  }
  // 진행 중 s11이 있던 세이브도 정리
  const s2 = migrate({ ver: 3, flags: { visit_d3: 1 }, quests: { active: { s11: { step: 1, n: 0 } }, done: [] } });
  migrateCathedral(s2);
  assert.ok(!s2.quests.active.s11 && s2.quests.done.includes('s11'));
  // m4 정문 단계(0)·성당 지구만 방문 → 새 흐름을 탄다
  const s3 = migrate({ ver: 3, map: 'cathedral', flags: { visit_cathedral: 1, boss2: 1 }, quests: { active: { m4: { step: 0, n: 0 } }, done: ['m1', 'm2', 'm3'] } });
  assert.equal(migrateCathedral(s3), false);
  assert.ok(!s3.flags[CATH_LIT] && linkSealed(cathGate, s3.flags));
});

test('그림자 사제 blind: 예고·지속·회피 창 규칙, 사제 전용 (2페이즈 연계 안, 어둠 직후 0.6초 예고 원형 탄)', () => {
  for (const [id, def] of Object.entries(BOSSES)) assert.deepEqual(checkBlind(id, def), [], id);
  const blinds = [];
  eachStep(BOSSES.boss3, (m, pi) => { if (m.action.type === 'blind') blinds.push(pi); });
  assert.ok(blinds.includes(1), '2페이즈(그림자)에 blind');
  // 헤드리스: 시드 러너로 돌려 blind 실행 뒤 dur초 동안 사제의 새 행동(예고 포함)이 없고, 그 뒤 첫 공격은 예고 ≥ 0.6초 원형 탄인지
  for (const seed of [1, 7, 42]) {
    const r = createPatternRunner(BOSSES.boss3, makeRng(seed));
    let t = 0, blindAt = null, dur = 0, warnAt = null, after = [], next = null;
    for (let i = 0; i < 4000 && t < 120; i++, t += 0.05) {
      for (const a of r.step(0.05, 0.5)) {
        if (a.type === 'telegraph' && a.of === 'blind' && blindAt == null) warnAt = t;
        else if (a.type === 'blind' && blindAt == null) { blindAt = t; dur = a.dur; }
        else if (blindAt != null && t < blindAt + dur) after.push(a.type);
        else if (blindAt != null && !next && a.type === 'telegraph') next = a;
      }
    }
    assert.ok(blindAt != null, `seed ${seed}: blind 발동`);
    assert.ok(blindAt - warnAt >= BLIND_RULE.minWarn - 0.051, `seed ${seed}: 예고 ${blindAt - warnAt}s`);
    assert.deepEqual(after, [], `seed ${seed}: 어둠 중 행동 없음`);
    assert.equal(next?.of, 'ring', '어둠 직후 원형 탄');
    assert.ok(next.dur >= BLIND_RULE.afterWarn, `어둠 직후 예고 ${next.dur}s`);
  }
});
