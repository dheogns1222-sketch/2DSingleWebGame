import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, newState } from '../src/state.js';
import { RECIPES } from '../src/data.js';

const n = (id) => RECIPES.find((r) => r.id === id).in.length;

test('v1 세이브 → v2 마이그레이션', () => {
  const v1 = { recipes: { hp_potion: 2, frost_potion: 1 }, flags: { boss1: true }, inv: { gold_x: 1 } };
  const s = migrate(v1);
  assert.equal(s.ver, 4);
  assert.equal(s.brewed.hp_potion, true);
  assert.equal(s.recipes.hp_potion, n('hp_potion'));
  assert.equal(s.recipes.frost_potion, n('frost_potion')); // v1 1(알고 있음) → 완전 공개
  assert.equal(s.brewed.frost_potion, undefined);
  assert.equal(s.flags.boss1, true);
  assert.equal(s.inv.gold_x, 1);
  assert.equal(s.inv.herb, undefined); // inv는 저장본 그대로(소모품 부활 방지)
  assert.ok(s.quests.active && Array.isArray(s.quests.done));
  assert.equal(s.kills, 0);
});

test('v1 세이브에 hp_potion 없어도 기본 공개 보장', () => {
  const s = migrate({ recipes: { frost_potion: 2 } });
  assert.equal(s.recipes.hp_potion, n('hp_potion'));
  assert.equal(s.brewed.frost_potion, true);
});

test('migrate 멱등', () => {
  const a = migrate(newState());
  assert.deepEqual(migrate(structuredClone(a)), a);
  assert.deepEqual(a, newState());
});

test('null/잘못된 타입 필드는 기본값 유지(load 실패 방지)', () => {
  const s = migrate({ recipes: null, flags: null, equip: null, inv: null, lv: 'x' });
  assert.deepEqual(s, newState());
});

test('v2 부분 quests/story 병합', () => {
  const s = migrate({ ver: 2, quests: {}, story: { stage: 2 } });
  assert.deepEqual(s.quests, { active: {}, done: [], rebuilt: false });
  assert.deepEqual(s.story, { stage: 2, memories: [], ending: null });
});

test('Phase 3: field 세이브 → 마을 시작점', () => {
  const s = migrate({ ver: 2, map: 'field', at: 'T' });
  assert.equal(s.map, 'town'); assert.equal(s.at, 'P');
});

test('migrate: explored 기본 {} (구 세이브 호환)', async () => {
  const { migrate } = await import('../src/state.js');
  assert.deepEqual(migrate({ ver: 2 }).explored, {});
  assert.equal(migrate({ ver: 2, explored: { town: 'AA==' } }).explored.town, 'AA==');
});

// v4 5원소 개편(결정 2, 12-11 확정): 원소·특수 계열 스킬 레벨 투자 전부 환급 후 재선택. 특수 스킬 보유·티어는 유지, 멱등, 안내 플래그
test('v3 → v4: 원소 노드 투자 환급(spark 해금·Lv3 포함), 특수 투자까지 환급, 티어·남은 슬롯 유지, 안내 플래그', async () => {
  const { pointsAvailable, pointsEarned, skillLv } = await import('../src/sim/skillLevels.js');
  const v3 = {
    ver: 3, lv: 40, flags: { boss1: true },
    quests: { active: {}, done: ['m1'], rebuilt: true },
    skills: ['ember', 'frost', 'wind_blade', 'heal_mist', 'spark', 'fire_ring', 'spore'],
    slots: ['ember', 'spark', 'wind_blade', 'fire_ring', 'spore', null],
    skillLv: { ember: 4, spark: 3, fire_ring: 2, wind_blade: 2, spore: 3 },
    treePaid: { spark: true, fire_ring: true },
    skillTier: { wind_blade: 2, ember: 1 },
  };
  const s = migrate(v3);
  assert.equal(s.ver, 4);
  assert.deepEqual(s.treePaid, {});
  for (const id of ['ember', 'spark', 'wind_blade', 'fire_ring']) assert.equal(s.skillLv[id], undefined, id + ' 환급');
  assert.equal(skillLv(s, 'spore'), 1, '특수 계열 투자도 환급(Lv1)');
  assert.equal(pointsAvailable(s), pointsEarned(s), '모든 포인트 환급');
  assert.deepEqual(s.skills.slice(0, 5), ['ember', 'frost', 'spark', 'wind_blade', 'heal_mist']); // spark는 root로 다시 보유
  assert.ok(!s.skills.includes('fire_ring'));
  assert.deepEqual(s.slots, ['ember', 'spark', 'wind_blade', null, 'spore', null]); // 환급된 노드 칸만 비움
  assert.equal(s.skillTier.wind_blade, 2, '티어(연금 승급)는 포인트와 무관 → 유지');
  assert.equal(s.flags.tree5Refund, true);
  // 멱등: 저장 → 다시 불러와도 같음(플래그는 World가 토스트 뒤 지운다)
  const again = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual({ ...again, flags: {} }, { ...s, flags: {} });
  assert.equal(pointsAvailable(again), pointsAvailable(s));
});

test('v4 새 세이브: 안내 플래그 없음, root 5개 보유, 왕복 동일', () => {
  const s = newState();
  assert.equal(s.ver, 4);
  const m = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(m.flags.tree5Refund, undefined);
  assert.deepEqual(m.skills, ['ember', 'frost', 'spark', 'wind_blade', 'heal_mist']);
});
