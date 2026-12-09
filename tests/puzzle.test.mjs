// 던전 퍼즐: 서사 힌트 → 상징 → 해석(숫자 배열 금지) + 봉인 문장 장치 진행 상태
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MAPS } from '../src/maps.js';
import { PUZZLE_TEXT } from '../src/story/lines.js';
import {
  SEQ_PUZZLES, seqOf, slotSymbol, orderSlots, stepSeq, nudgeLines, puzzleSign, puzzleHint,
  sealTotal, sealInit, sealReduce, sealCells, SEAL_CAM,
} from '../src/sim/puzzle.js';

const SEQ_MAPS = Object.entries(MAPS).filter(([, M]) => M.puzzle?.type === 'flowers').map(([id]) => id);
const xCount = (M) => M.grid.join('').split('X').length - 1;
// 숫자 순서 노출 금지: 서수·"N번째"·위치 지시·숫자 배열
const NUMERIC = /첫째|둘째|셋째|넷째|\d\s*번째|번째부터|왼쪽에서|오른쪽\)|\[\s*\d|\d\s*,\s*\d/;

test('순서 퍼즐 맵 = d1·d1b·d3b·distillery, 모두 서사 정의가 있다', () => {
  assert.deepEqual(SEQ_MAPS.sort(), ['d1', 'd1b', 'd3b', 'distillery']);
  for (const id of SEQ_MAPS) assert.ok(seqOf(id), id);
  assert.deepEqual(Object.keys(SEQ_PUZZLES).sort(), SEQ_MAPS);
});

test('맵 puzzle 필드에 숫자 정답 배열이 남아 있지 않다', () => {
  for (const id of SEQ_MAPS) assert.equal(MAPS[id].puzzle.order, undefined, id);
});

test('상징 수 = X 칸 수, slots·order는 같은 상징 집합의 순열', () => {
  for (const id of SEQ_MAPS) {
    const d = seqOf(id), ids = Object.keys(d.symbols).sort();
    assert.equal(d.slots.length, xCount(MAPS[id]), id + ' slots');
    assert.deepEqual([...d.slots].sort(), ids, id + ' slots');
    assert.deepEqual([...d.order].sort(), ids, id + ' order');
    assert.notDeepEqual(orderSlots(d), d.slots.map((_, i) => i), id + ' 왼→오 그대로면 해석이 필요 없다');
  }
});

test('힌트 → 상징 1:1: 비문에 정답 순서대로 각 상징의 단어가 나온다', () => {
  for (const id of SEQ_MAPS) {
    const d = seqOf(id), sign = puzzleSign(id, d.sign.idx);
    assert.ok(sign && MAPS[id].signs[d.sign.idx], id + ' 비문 자리');
    const text = sign.slice(1).join(' ');
    let at = -1;
    for (const k of d.order) {
      const w = d.symbols[k].word;
      const i = text.indexOf(w, at + 1);
      assert.ok(i > at, `${id}: '${w}' 가 순서대로 나와야 함 — ${text}`);
      at = i;
    }
    // 단어가 상징끼리 겹치지 않는다(모호함 없음)
    const words = d.order.map((k) => d.symbols[k].word);
    assert.equal(new Set(words).size, words.length, id);
  }
});

test('각 상징: 이름·설명·텍스처(기존 스프라이트) 있음, 크기 상징은 크기가 서로 다르다', () => {
  for (const id of SEQ_MAPS) {
    const d = seqOf(id);
    for (const [k, s] of Object.entries(d.symbols)) {
      assert.ok(s.name && s.desc && s.word && s.bloom?.length === 3, `${id}.${k}`);
      assert.ok(existsSync(`assets/sprites/${s.tex}.png`), `${id}.${k} tex ${s.tex}`);
    }
    const sized = Object.values(d.symbols).filter((s) => s.size);
    if (sized.length) assert.equal(new Set(sized.map((s) => s.size)).size, sized.length, id + ' 크기 중복');
  }
  // d1b: 작은 것 먼저 / d3b: 큰 종(낮은 소리) 먼저
  const sz = (id) => seqOf(id).order.map((k) => seqOf(id).symbols[k].size);
  assert.deepEqual(sz('d1b'), [...sz('d1b')].sort((a, b) => a - b));
  assert.deepEqual(sz('d3b'), [...sz('d3b')].sort((a, b) => b - a));
});

test('화면에 나오는 퍼즐 문구에 숫자 순서가 없다', () => {
  for (const id of SEQ_MAPS) {
    const d = seqOf(id);
    const shown = [...puzzleSign(id, d.sign.idx), puzzleHint(id, MAPS[id]), ...nudgeLines(d),
      ...Object.values(d.symbols).flatMap((s) => [s.name, s.desc, s.word])];
    for (const t of shown) assert.ok(!NUMERIC.test(t), `${id}: ${t}`);
  }
  const sym = slotSymbol(seqOf('d1'), 0);
  for (const t of [PUZZLE_TEXT.right(1, 3, sym), PUZZLE_TEXT.wrong, PUZZLE_TEXT.already, PUZZLE_TEXT.open, PUZZLE_TEXT.crystal(1, 4, 'd3')])
    assert.ok(!/번째|첫째|둘째|왼쪽에서/.test(t), t);
});

test('stepSeq: 정답 순서로 누르면 done, 틀리면 처음부터, 같은 것 두 번은 already', () => {
  for (const id of SEQ_MAPS) {
    const d = seqOf(id), ord = orderSlots(d);
    let seq = [], r;
    ord.forEach((slot, i) => {
      r = stepSeq(seq, d, slot); seq = r.seq;
      assert.equal(r.result, i === ord.length - 1 ? 'done' : 'right', id);
      assert.equal(r.sym.id, d.order[i]);
    });
    r = stepSeq([ord[0]], d, ord[0]); assert.equal(r.result, 'already');
    r = stepSeq([ord[0]], d, ord[2]); assert.equal(r.result, 'wrong'); assert.deepEqual(r.seq, []);
  }
});

test('뭉치 귀띔은 첫 상징을 힌트 단어·이름으로 짚는다', () => {
  for (const id of SEQ_MAPS) {
    const d = seqOf(id), first = d.symbols[d.order[0]], t = nudgeLines(d).join(' ');
    assert.ok(t.includes(first.word) && t.includes(first.name), id);
  }
});

test('봉인 문장 장치 칸 수: 순서·결정 = X 수, 바위 = 1, 화로(보스문 없음) = 0', () => {
  for (const [id, M] of Object.entries(MAPS)) {
    if (!M.puzzle) continue;
    const t = sealTotal(M.puzzle, xCount(M));
    if (M.puzzle.type === 'rock') assert.equal(t, 1, id);
    else if (M.puzzle.type === 'torches') assert.equal(t, 0, id);
    else { assert.equal(t, xCount(M), id); assert.ok(t >= 3, id); }
    if (t) assert.ok(M.grid.join('').includes('G'), id + ' 보스방 봉인문(카메라 목적지)');
  }
});

test('진행 이벤트 → 장치 점등: 한 칸씩 켜지고, 틀리면 꺼지고, 마지막은 final', () => {
  const d = seqOf('d3b');
  let st = sealInit(4), seq = [], fx;
  const ord = orderSlots(d);
  // 두 칸 맞힘
  for (const slot of ord.slice(0, 2)) {
    const r = stepSeq(seq, d, slot); seq = r.seq;
    ({ st, fx } = sealReduce(st, { type: 'progress', n: r.n }));
    assert.equal(fx, 'light');
  }
  assert.deepEqual(sealCells(st), [true, true, false, false]);
  // 틀림 → 꺼짐
  ({ st, fx } = sealReduce(st, { type: 'reset' }));
  assert.equal(fx, 'off'); assert.deepEqual(sealCells(st), [false, false, false, false]);
  // 이미 꺼진 상태에서 또 틀려도 효과 없음
  assert.equal(sealReduce(st, { type: 'reset' }).fx, null);
  // 다시 3칸 → 마지막 solve
  for (let n = 1; n <= 3; n++) ({ st, fx } = sealReduce(st, { type: 'progress', n }));
  assert.equal(st.lit, 3);
  ({ st, fx } = sealReduce(st, { type: 'solve' }));
  assert.equal(fx, 'final'); assert.ok(st.done); assert.deepEqual(sealCells(st), [true, true, true, true]);
  // 완성 뒤엔 어떤 이벤트도 무시
  assert.equal(sealReduce(st, { type: 'reset' }).fx, null);
  // 이미 풀린 맵에 다시 들어오면 전부 켜진 채 시작
  assert.deepEqual(sealCells(sealInit(3, true)), [true, true, true]);
});

test('결정·바위 퍼즐도 같은 장치: 결정 n개 → n칸, 바위 solve → final', () => {
  let st = sealInit(4), fx;
  for (let n = 1; n <= 3; n++) { ({ st, fx } = sealReduce(st, { type: 'progress', n })); assert.equal(fx, 'light'); }
  ({ fx } = sealReduce(st, { type: 'solve' })); assert.equal(fx, 'final');
  assert.equal(sealReduce(sealInit(1), { type: 'solve' }).fx, 'final');
});

test('마지막 단계 카메라: 봉인문으로 0.8초', () => {
  assert.equal(SEAL_CAM.pan, 800);
  assert.ok(SEAL_CAM.show >= 300 && SEAL_CAM.hold > SEAL_CAM.show + 350, '완성 문장을 보여 준 뒤 해금, 해금 연출 뒤 복귀');
  assert.ok(SEAL_CAM.pan + SEAL_CAM.hold + SEAL_CAM.back <= 3000, '전체 3초 이내');
});
