import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS } from '../src/data.js';
import { resolveSkill, skillLv, canInvest, invest, pointsEarned, pointsAvailable, refundAll, migrateSkills, MAX_LV } from '../src/sim/skillLevels.js';
import { migrate, newState } from '../src/state.js';

test('데이터 규격: 스킬 트리 35종 + recall, 5단계, Lv5 각성', () => {
  const core = Object.keys(SKILLS).filter((id) => id !== 'recall');
  assert.equal(core.length, 35);
  for (const id of core) {
    assert.equal(SKILLS[id].levels.length, 5, id);
    for (let l = 1; l <= 5; l++) {
      const r = resolveSkill(id, l);
      assert.ok(r.mp >= 0 && r.cd > 0 && typeof r.note === 'string', `${id} L${l}`);
    }
    assert.equal(resolveSkill(id, 5).vis.awaken, true);
    assert.ok(!resolveSkill(id, 4).vis.awaken);
  }
});

test('해석: 누적 병합·범위 고정·모르는 id', () => {
  assert.equal(resolveSkill('ember', 1).shots, 2);
  assert.equal(resolveSkill('ember', 2).shots, 3);
  assert.equal(resolveSkill('ember', 3).shots, 3);           // 이전 단계 유지
  assert.equal(resolveSkill('ember', 3).vis.scale, 1.25);
  assert.ok(resolveSkill('ember', 3).vis.palette);
  assert.equal(resolveSkill('ember', 99).slv, 5);
  assert.equal(resolveSkill('ember', 0).slv, 1);
  assert.equal(resolveSkill('recall', 5).slv, 1);
  assert.equal(resolveSkill('meteor', 3).lv, 9);                // 해금 레벨 보존
  assert.equal(resolveSkill('wind', 1), null);
  assert.equal(SKILLS.ember.levels[0].shots, 2);             // 원본 불변
});

test('포인트: 레벨업(MAX_LV-1) + 메인 퀘스트 4 + 보너스', () => {
  const s = newState();
  assert.equal(pointsEarned(s), 0);
  s.lv = MAX_LV; s.quests.done = ['m1', 'm2', 'm3', 'm4'];
  assert.equal(pointsEarned(s), MAX_LV - 1 + 4);
  s.lv = 999;
  assert.equal(pointsEarned(s), MAX_LV - 1 + 4);              // 상한
  s.quests.done.push('s1'); s.flags.bonus_rune = true;
  assert.equal(pointsEarned(s), MAX_LV - 1 + 6);
});

test('투자: 보유·포인트·Lv5 상한, 환급', () => {
  const s = newState();
  assert.equal(skillLv(s, 'ember'), 1);
  assert.equal(skillLv(s, 'meteor'), 0);
  assert.equal(invest(s, 'ember'), false);                    // 포인트 0
  s.lv = 10;                                                  // 9포인트
  assert.equal(invest(s, 'meteor'), false);                   // 미보유
  for (let i = 0; i < 6; i++) invest(s, 'ember');
  assert.equal(skillLv(s, 'ember'), 5);
  assert.equal(pointsAvailable(s), 5);
  assert.equal(canInvest(s, 'ember'), false);
  refundAll(s);
  assert.equal(skillLv(s, 'ember'), 1);
  assert.equal(pointsAvailable(s), 9);
});

test('마이그레이션: 구 세이브 → v3 스킬 트리(root 4종으로 초기화, 투자 전액 환급)', () => {
  const old = {
    ver: 2, lv: 8, flags: { boss1: true },
    skills: ['ember', 'frost', 'wind', 'brazier', 'sprint', 'blessing', 'golem', 'poison_pool', 'rune_circle', 'zzz', 42],
    slots: ['ember', 'sprint', 'wind', 'blessing', null, 'golem'],
  };
  const s = migrate(old);
  assert.deepEqual(s.skills, ['ember', 'frost', 'spark', 'wind_blade', 'heal_mist']); // root 5종. 특수(포자 등)는 게임이 조건으로 자동 해금
  for (const id of s.skills) assert.equal(skillLv(s, id), 1);
  assert.equal(s.slots.length, 6);
  assert.equal(s.slots[0], 'ember');
  assert.equal(s.flags.treeReset, true);
  assert.equal(s.slots[4], null);                             // 비어 있던 칸은 그대로
  for (const id of s.slots) assert.ok(id === null || SKILLS[id]);
  assert.equal(new Set(s.slots.filter(Boolean)).size, s.slots.filter(Boolean).length);
  assert.equal(pointsAvailable(s), 7);                     // Lv8 → 7포인트 전부 돌려받음
  // 멱등 + 보스 미처치면 포자 승계 없음
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(s))).slots, s.slots);
  assert.ok(!migrate({ skills: ['poison_pool'] }).skills.includes('spore'));
  // 쓰레기 입력에도 던지지 않음
  assert.doesNotThrow(() => migrateSkills({ skills: null, slots: 'x', skillLv: 5 }));
  const over = migrate({ lv: 2, skills: ['ember'], skillLv: { ember: 5, ghost: 3 } });
  assert.equal(skillLv(over, 'ember'), 1);                    // 과투자 → 환급
  assert.equal(over.skillLv.ghost, undefined);
});
