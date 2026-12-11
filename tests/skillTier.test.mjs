// 스킬 티어(연금 승급)·레벨 마일스톤 보상 — 설계: docs/superpowers/specs/2026-12-07-skill-tier-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS, RECIPES, RECIPE_BY_KEY, recipeKey, LEVEL_HINTS, expToNext } from '../src/data.js';
import { SKILLS } from '../src/data/skills.js';
import { BRANCHES, NODE_OF } from '../src/data/skillTree.js';
import { newState, migrate } from '../src/state.js';
import { resolveSkill, MAX_LV } from '../src/sim/skillLevels.js';
import { giveHint, isKnown } from '../src/sim/recipeHints.js';
import { powerOf } from '../src/sim/skillPower.js';
import { playerDps } from '../src/sim/balance.js';
import { tierTable } from '../src/sim/economy.js';
import {
  MAX_TIER, TIER_REQ, TIER_POW, TIER_FX, applyTier, resolveTiered, skillFor, tierOf, effTier, canTierUp, tierUp, tierBadge, migrateTier,
  LEVEL_REWARDS, MILESTONES, claimRewards, pendingRewards, overflowExp, OVERFLOW_EXP, oreUpTo, plannedTiers, ORE_PER_STEP,
} from '../src/sim/skillTier.js';

const ready = (over = {}) => {
  const s = newState();
  s.lv = 60; s.gold = 5000; s.skillLv = { ember: 5, frost: 3, wind_blade: 2 };
  s.inv = { crystal_1: 3, crystal_2: 3, crystal_3: 3 };
  return Object.assign(s, over);
};

test('조건: 티어는 순서대로, 강화 단계·캐릭터 레벨·결정·골드를 모두 요구', () => {
  assert.deepEqual(TIER_REQ.slice(1).map((r) => [r.slv, r.lv]), [[2, 10], [3, 30], [5, 50]]);
  const s = ready();
  assert.equal(tierUp(s, 'ember'), 1);
  assert.equal(tierUp(s, 'ember'), 2);
  assert.equal(tierUp(s, 'ember'), 3);
  assert.equal(canTierUp(s, 'ember').ok, false); // 최대
  assert.equal(tierUp(s, 'frost'), 1);
  assert.equal(tierUp(s, 'frost'), 2);
  assert.match(canTierUp(s, 'frost').why.join(), /강화 Lv\.5/);   // Ⅲ = 각성 필요
  assert.equal(tierUp(s, 'wind_blade'), 1);
  assert.match(canTierUp(s, 'wind_blade').why.join(), /강화 Lv\.3/);
  // 캐릭터 레벨
  const lo = ready({ lv: 9 });
  assert.match(canTierUp(lo, 'ember').why.join(), /캐릭터 Lv\.10/);
  // 결정·골드 부족이면 차감 없음
  const poor = ready({ gold: 10 });
  const inv0 = { ...poor.inv };
  assert.equal(tierUp(poor, 'ember'), 0);
  assert.deepEqual(poor.inv, inv0);
  assert.equal(poor.gold, 10);
  // 소모: 결정 1 + 골드
  const g = ready();
  tierUp(g, 'ember');
  assert.equal(g.inv.crystal_1, 2);
  assert.equal(g.gold, 5000 - TIER_REQ[1].gold);
  // 미보유·트리 밖 스킬 불가
  assert.equal(canTierUp(ready(), 'meteor').ok, false);
  assert.equal(canTierUp(ready(), 'recall').ok, false);
});

test('효과: 위력 +x%와 계열 성질 1개가 실제 전투 필드에 덧붙는다', () => {
  for (let t = 1; t <= MAX_TIER; t++) {
    const b = resolveSkill('ember', 3), x = applyTier(b, t);
    assert.ok(Math.abs(x.mult - b.mult * (1 + TIER_POW[t])) < 1e-3);
    assert.equal(x.embers, TIER_FX.fire.ops[1].add[t]);                 // 화염: 잔불
  }
  assert.equal(resolveTiered('frost', 3, 2).slow, resolveSkill('frost', 3).slow + 1.5);   // 냉기: 둔화 강화
  assert.equal(resolveTiered('chain_stun', 1, 1).chain, resolveSkill('chain_stun', 1).chain + 1); // 전격: 연쇄 +1
  assert.equal(resolveTiered('spark', 1, 3).shards, 3);                                     // 전격(연쇄 없음): 파편
  assert.equal(resolveTiered('wind_blade', 1, 1).chain, undefined, '자동 탄에 chain을 붙이면 사슬로 바뀌므로 금지');
  assert.equal(resolveTiered('thorn_snare', 1, 1).slow, resolveSkill('thorn_snare', 1).slow + 1); // 대지: 둔화
  assert.equal(resolveTiered('heal_mist', 1, 2).regen, 2);                                 // 대지 회복형: 재생
  assert.ok(resolveTiered('heal_mist', 1, 2).heal > resolveSkill('heal_mist', 1).heal);
  assert.equal(resolveTiered('spore', 1, 3).drain, 0.08);                                  // 그림자: 흡혈
  assert.equal(resolveTiered('alch_bomb', 1, 1).mp, Math.round(resolveSkill('alch_bomb', 1).mp * 0.9)); // 연금: 마력 효율
  assert.equal(resolveTiered('essence', 1, 3).mpOnHit, resolveSkill('essence', 1).mpOnHit + 2);
  assert.ok(Math.abs(resolveTiered('time_stop', 1, 2).cd - resolveSkill('time_stop', 1).cd * 0.85) < 1e-3); // 시간: 가속
  assert.ok(Math.abs(resolveTiered('heat_veil', 1, 1).buffPow - (resolveSkill('heat_veil', 1).buffPow + 0.04)) < 1e-9);
  assert.equal(resolveTiered('frost_armor', 1, 1).reflect, 0.05);
  // 티어 0 = 원본과 같은 전투 값
  const b = resolveSkill('meteor', 4), z = applyTier(b, 0);
  for (const k of ['mult', 'cd', 'mp', 'radius', 'shots', 'linger']) assert.equal(z[k], b[k]);
  // 모든 트리 스킬: 모든 티어에서 위력 지수가 단조 증가(티어가 손해가 되지 않음), 효과 문구 2개(위력 + 성질)
  for (const B of Object.values(BRANCHES)) for (const n of B.nodes) for (let lv = 1; lv <= 5; lv++) {
    for (let t = 1; t <= MAX_TIER; t++) {
      assert.ok(powerOf(n.id, lv, t).total >= powerOf(n.id, lv, t - 1).total, `${n.id} L${lv} T${t}`);
      assert.equal(resolveTiered(n.id, lv, t).tierFx.length, 2, `${n.id} L${lv} T${t} 성질 없음`);
    }
  }
});

test('런타임·시뮬레이터가 같은 값: skillFor = resolveTiered(강화, 적용 티어), world/skills가 skillFor로 시전', () => {
  const s = ready();
  tierUp(s, 'ember'); tierUp(s, 'ember');
  assert.deepEqual(skillFor(s, 'ember'), resolveTiered('ember', 5, 2));
  const src = readFileSync(new URL('../src/world/skills.js', import.meta.url), 'utf8');
  assert.match(src, /sk = skillFor\(s, id\), p = this\.player/, 'castSkill');
  assert.match(src, /sk\.embers\) this\.emberAt/, '잔불 처리');
  assert.match(src, /sk\.drain && !sk\.speed\) onHit = this\.drainWrap/, '범위 흡혈');
  // balance는 기대 티어로 계산
  const d = playerDps(60);
  assert.ok(Object.values(d.tier).some((t) => t > 0));
});

test('망각으로 강화가 내려가면 티어는 남되 잠든다(적용 = 강화가 허락하는 만큼)', () => {
  const s = ready();
  tierUp(s, 'ember'); tierUp(s, 'ember'); tierUp(s, 'ember');
  s.skillLv.ember = 3;
  assert.equal(tierOf(s, 'ember'), 3);
  assert.equal(effTier(s, 'ember'), 2);
  s.skillLv = {};
  assert.equal(effTier(s, 'ember'), 0);
  assert.deepEqual(tierBadge(s, 'ember'), { tier: 3, eff: 0, label: 'Ⅲ', color: '#9fe8dc', asleep: true });
});

test('레시피·아이템: 결정 3종이 솥 레시피로 존재하고 키가 겹치지 않음, 힌트 경로 = 레벨 마일스톤', () => {
  for (const id of ['crystal_ore', 'crystal_1', 'crystal_2', 'crystal_3']) assert.ok(ITEMS[id], id);
  for (let t = 1; t <= 3; t++) {
    const r = RECIPES.find((x) => x.id === TIER_REQ[t].item);
    assert.ok(r && r.in.every((m) => ITEMS[m]), TIER_REQ[t].item);
    assert.equal(RECIPE_BY_KEY[recipeKey(r.in)].id, r.id);
    assert.equal(ITEMS[r.id].tier, t);
    assert.ok(r.in.includes('crystal_ore'));
  }
  const keys = RECIPES.map((r) => recipeKey(r.in));
  assert.equal(new Set(keys).size, keys.length);
  // 원석 비용 1·2·3 = 결정 Ⅱ·Ⅲ이 아래 결정을 다시 끓이는 구조
  assert.deepEqual(ORE_PER_STEP, [0, 1, 2, 3]);
  // 힌트: 마일스톤 레벨 = 티어 조건 레벨, data.js 사본 일치
  for (let t = 1; t <= 3; t++) assert.equal(LEVEL_REWARDS[TIER_REQ[t].lv].hint, TIER_REQ[t].item);
  assert.deepEqual(LEVEL_HINTS, Object.fromEntries(MILESTONES.filter((m) => LEVEL_REWARDS[m].hint).map((m) => [m, LEVEL_REWARDS[m].hint])));
});

test('레벨 보상: 10레벨마다 1회만, 구 세이브는 지난 마일스톤을 한꺼번에, 힌트로 조합 해금', () => {
  const s = newState();
  s.lv = 9;
  assert.deepEqual(claimRewards(s, giveHint), []);
  s.lv = 34;
  const got = claimRewards(s, giveHint);
  assert.deepEqual(got.map((x) => x.lv), [10, 20, 30]);
  assert.equal(s.inv.crystal_ore, oreUpTo(34));
  assert.equal(s.inv.catalyst, 1);
  assert.ok(isKnown(s, RECIPES.find((r) => r.id === 'crystal_1')) && isKnown(s, RECIPES.find((r) => r.id === 'crystal_2')));
  assert.equal(isKnown(s, RECIPES.find((r) => r.id === 'crystal_3')), false);
  assert.deepEqual(claimRewards(s, giveHint), [], '멱등');
  assert.deepEqual(pendingRewards(s), []);
  assert.equal(MILESTONES.at(-1), MAX_LV);
  assert.equal(oreUpTo(MAX_LV), 29);
});

test('만렙 이후: 넘친 경험치 OVERFLOW_EXP마다 결정 원석 1, 만렙 전에는 0', () => {
  const s = newState();
  s.lv = MAX_LV - 1;
  assert.equal(overflowExp(s, 99999), 0);
  s.lv = MAX_LV;
  assert.equal(OVERFLOW_EXP, expToNext(MAX_LV - 1));
  assert.equal(overflowExp(s, OVERFLOW_EXP * 2 + 5), 2);
  assert.equal(s.overExp, 5);
  assert.equal(s.inv.crystal_ore, 2);
  assert.equal(overflowExp(s, OVERFLOW_EXP - 5), 1);
  assert.equal(s.overExp, 0);
});

test('세이브 호환: skillTier 없음 = 0, 이상한 값 정리, 저장·불러오기 왕복', () => {
  const old = { ver: 3, lv: 40, skills: ['ember', 'frost', 'wind_blade', 'heal_mist'], skillLv: { ember: 4 } };
  const m = migrate(old);
  assert.deepEqual(m.skillTier, {});
  assert.deepEqual(m.lvRewards, {});
  assert.equal(m.overExp, 0);
  assert.equal(tierOf(m, 'ember'), 0);
  const bad = migrate({ ver: 3, skillTier: { ember: 9, frost: -1, nope: 2, recall: 1, wind_blade: '2' }, lvRewards: [1], overExp: 'x' });
  assert.deepEqual(bad.skillTier, { ember: 3, wind_blade: 2 });
  assert.deepEqual(bad.lvRewards, {});
  assert.equal(bad.overExp, 0);
  const s = ready(); tierUp(s, 'ember'); s.lvRewards = { 10: true };
  const back = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(back.skillTier.ember, 1);
  assert.deepEqual(back.lvRewards, { 10: true });
  assert.deepEqual(migrateTier(migrateTier({ skillTier: { ember: 2 } })).skillTier, { ember: 2 }, '멱등');
});

test('UI 배지 데이터: 티어 0은 배지 없음, 로마 숫자·청록 램프, 슬롯·카드가 skillFor/tierBadge를 쓴다', () => {
  const s = ready();
  assert.equal(tierBadge(s, 'ember'), null);
  tierUp(s, 'ember');
  assert.deepEqual(tierBadge(s, 'ember'), { tier: 1, eff: 1, label: 'Ⅰ', color: '#9fe8dc', asleep: false });
  tierUp(s, 'ember'); tierUp(s, 'ember');
  assert.equal(tierBadge(s, 'ember').label, 'Ⅲ');
  assert.equal(skillFor(s, 'ember').vis.tierRing, true);   // Ⅲ 형태 변화(바깥 테·잔상)
  assert.equal(skillFor(s, 'ember').vis.palette[1], '#e8fffb');
  const ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /tierBadge\(s, id\)/);
  assert.match(ui, /class="tier t\$\{tb\.tier\}/);
  assert.match(ui, /data-tierup=/);
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /#slots \.slot \.tier \{[^}]*right: 1px; bottom: 1px/);
});

test('시뮬레이터 가정: 받은 원석 이하로만 승급, 레벨·강화 조건 준수, 경제 표에 소비 반영', () => {
  for (const lv of [9, 10, 29, 30, 49, 50, 80]) {
    const lvs = { a: 5, ember: 5, frost: 5, spark: 3, ice_shard: 2, lava: 5, chain: 1 };
    const rank = ['ember', 'frost', 'spark', 'ice_shard', 'lava', 'chain'];
    const t = plannedTiers(lv, rank, lvs);
    const used = Object.values(t).reduce((a, k) => a + [0, 1, 3, 6][k], 0);
    assert.ok(used <= oreUpTo(lv), `Lv${lv} 원석 초과`);
    for (const [id, k] of Object.entries(t)) if (k) { assert.ok(lv >= TIER_REQ[k].lv); assert.ok(lvs[id] >= TIER_REQ[k].slv); }
    if (lv < 10) assert.ok(Object.values(t).every((k) => !k));
  }
  const tt = tierTable();
  assert.equal(tt.reduce((a, r) => a + (r.give.crystal_ore || 0), 0), oreUpTo(MAX_LV));
  for (const r of tt) assert.ok((r.mats.crystal_ore || 0) <= tt.filter((x) => x.hi <= r.hi).reduce((a, x) => a + (x.give.crystal_ore || 0), 0));
  assert.ok(tt.some((r) => r.gold > 0));
});

test('모든 트리 스킬이 계열 성질을 가진다(원소 4·특수 3)', () => {
  for (const b of Object.keys(BRANCHES)) assert.ok(TIER_FX[b], b);
  for (const id of Object.keys(NODE_OF)) assert.ok(SKILLS[id]);
});

test('바람 티어 성질: 딜 = 밀쳐내기 +px, 버프 = 지속 +초 · 바람 칼날은 바람 계열(전격 파편 아님)', () => {
  assert.equal(TIER_FX.wind.name, '돌풍');
  assert.equal(resolveTiered('wind_blade', 1, 1).push, 12);
  assert.equal(resolveTiered('wind_blade', 3, 3).push, 32);
  assert.equal(resolveTiered('wind_blade', 1, 3).shards, undefined);
  assert.equal(resolveTiered('gust', 1, 2).push, resolveSkill('gust', 1).push + 20);
  assert.equal(resolveTiered('tailwind', 1, 2).dur, resolveSkill('tailwind', 1).dur + 2);
  assert.equal(resolveTiered('spark', 1, 3).shards, 3); // 전격 root가 된 전격 탄은 그대로 파편
});
