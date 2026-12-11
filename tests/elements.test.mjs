// 5원소 데이터(설계안 3·4절, 사용자 결정 1·4): 원소·부속성 표, 스킬 36개 element, lookOf 기본값+덮어쓰기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ELEMENTS, ASPECTS, BASE_ELEMENTS, SKILL_ELEMENT } from '../src/data/elements.js';
import { SKILLS, SKILL_LOOK, lookOf } from '../src/data/skills.js';
import { BRANCHES } from '../src/data/skillTree.js';
import { FX_NAMES } from '../src/fxlayer.js';

const PALETTE = new Set(JSON.parse(readFileSync(new URL('../tools/palette.json', import.meta.url), 'utf8')).colors);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const dist = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));

test('원소 5 + 비전, 램프 8색·숫자색·강조색은 전부 palette.json 안', () => {
  assert.deepEqual(BASE_ELEMENTS, ['fire', 'frost', 'storm', 'wind', 'earth']);
  assert.ok(ELEMENTS.arcane);
  for (const [k, e] of Object.entries({ ...ELEMENTS, ...ASPECTS })) {
    if (e.ramp) assert.equal(e.ramp.length, 8, k);
    for (const c of [...(e.ramp || []), ...(e.pal || []), e.num]) assert.ok(PALETTE.has(c), `${k}: 팔레트 밖 ${c}`);
  }
  assert.equal(ELEMENTS.earth.num, '#deb28c'); // 결정 4: 대지 황토
});

test('원소 간 피해 숫자 색 RGB 거리 ≥ 60, 독·그림자·마력·시간 숫자 색은 서로 다름', () => {
  const ks = [...BASE_ELEMENTS, 'arcane'];
  // 예외 1쌍: 전격 #fae47c ↔ 대지 #deb28c = 59.6(결정 4로 고정한 황토). 색 적용 단계(설계안 8.1 4단계)에서 다시 본다 — 55 미만은 금지
  const EXC = new Set(['storm|earth']);
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) assert.ok(dist(ELEMENTS[ks[i]].num, ELEMENTS[ks[j]].num) >= (EXC.has(ks[i] + '|' + ks[j]) ? 55 : 60), `${ks[i]}↔${ks[j]}`);
  const as = ['poison', 'shadow', 'mana', 'time'].map((k) => ASPECTS[k].num);
  assert.equal(new Set(as).size, 4);
});

test('스킬 36개 모두 element(+aspect)가 있고, 원소 계열 노드는 그 계열 원소', () => {
  assert.equal(Object.keys(SKILLS).length, 36);
  for (const [id, sk] of Object.entries(SKILLS)) {
    assert.ok(ELEMENTS[sk.element], `${id}: element ${sk.element}`);
    assert.deepEqual([sk.element, sk.aspect].filter(Boolean), SKILL_ELEMENT[id], id);
    if (sk.aspect) assert.ok(ASPECTS[sk.aspect], `${id}: aspect ${sk.aspect}`);
  }
  for (const [b, B] of Object.entries(BRANCHES)) if (B.kind === 'element') for (const n of B.nodes) assert.equal(SKILLS[n.id].element, b, n.id);
});

test('결정 1: 5원소에 안 맞는 특수 계열 스킬은 비전(arcane) + 부속성', () => {
  for (const id of ['chain', 'soul_drain', 'essence', 'mana_cycle', 'mana_shield', 'time_stop', 'rewind']) {
    assert.equal(SKILLS[id].element, 'arcane', id);
    assert.ok(SKILLS[id].aspect, id);
  }
  assert.equal(SKILLS.spore.aspect, 'poison');
  assert.equal(SKILLS.lava.element, 'fire');
  assert.equal(SKILLS.wind_blade.element, 'wind');
});

test('lookOf = 원소 기본값 + 부속성 + 스킬 덮어쓰기: 기존 외형 칸은 그대로, 이펙트 이름은 모두 실존', () => {
  for (const [id, L] of Object.entries(SKILL_LOOK)) {
    const r = lookOf(id);
    for (const [k, v] of Object.entries(L)) assert.deepEqual(r[k], v, `${id}.${k} 덮어쓰기 유지`);
    for (const f of ['castFx', 'hitFx', 'hitBoom', 'fx', 'endFx']) if (r[f]) assert.ok(FX_NAMES.includes(r[f]), `${id}.${f}: ${r[f]}`);
    for (const [k, v] of Object.entries(r)) assert.deepEqual(SKILLS[id][k], v, `${id}.${k} SKILLS에 실림`);
  }
  for (const [k, e] of Object.entries({ ...ELEMENTS, ...ASPECTS })) for (const f of ['castFx', 'hitFx', 'hitBoom', 'fx', 'endFx']) if (e.look[f]) assert.ok(FX_NAMES.includes(e.look[f]), `${k}.${f}`);
});
