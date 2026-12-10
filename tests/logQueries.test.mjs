// 플레이 로그 쿼리(src/sim/logQueries.js): 가짜 이벤트로 각 쿼리의 계산이 정의대로인지 고정
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Q from '../src/sim/logQueries.js';

const T = 1e12, s = (x) => T + x * 1000;
const row = (r, k) => r.rows.find((x) => x[0] === k);

test('Q_SKILL_CASTS: 시전 횟수·평균 강화·티어·마력·대상', () => {
  const r = Q.Q_SKILL_CASTS([
    { t: s(0), kind: 'cast', sk: 'fireball', lv: 5, tier: 1, mp: 10, n: 2 },
    { t: s(1), kind: 'cast', sk: 'fireball', lv: 5, tier: 2, mp: 10, n: 4 },
    { t: s(2), kind: 'cast', sk: 'frost_ring', lv: 3, tier: 0, mp: 20, n: 1 },
  ]);
  assert.deepEqual(row(r, 'fireball'), ['fireball', 2, 5, 2, 20, 3]);
  assert.equal(r.rows[0][0], 'fireball');
  assert.equal(r.sum.casts, 3);
});

test('Q_SKILL_DMG·Q_ELEM_DMG: 묶음 합산·점유율·DPS(전투 시간)·넘친 피해·중독 틱 구분', () => {
  const ev = [
    { t: s(0), t1: s(0.5), kind: 'dmg', src: 'fireball', elem: 'fire', tgt: 'boss3', boss: true, amt: 300, raw: 300, kill: 0, n: 3 },
    { t: s(5), kind: 'dmg', src: 'basic', elem: 'basic', tgt: 'boss3', boss: true, amt: 50, raw: 50, kill: 0, n: 5 },
    { t: s(6), t1: s(10), kind: 'dmg', src: 'poison:spore', elem: 'poison', tgt: 'slime', boss: false, amt: 150, raw: 160, kill: 1, n: 8 },
  ];
  const r = Q.Q_SKILL_DMG(ev);
  assert.equal(r.sum.sec, 10);               // 첫 기록 0초 ~ 마지막 묶음 끝 10초
  assert.equal(r.sum.total, 500);
  assert.deepEqual(row(r, 'fireball'), ['fireball', 300, 60, 30, 3, 0, 0]);
  assert.deepEqual(row(r, 'poison:spore'), ['poison:spore', 150, 30, 15, 8, 10, 1]);
  assert.equal(r.sum.top, 'fireball');
  const e = Q.Q_ELEM_DMG(ev);
  assert.equal(row(e, 'basic')[2], 10);
  assert.equal(row(e, 'poison')[1], 150);
});

test('Q_HEAL_BY_SRC: 실제 회복만 합산(넘친 양 제외), rest는 합계 제외', () => {
  const r = Q.Q_HEAL_BY_SRC([
    { t: s(0), kind: 'heal', src: 'hp_potion2', amt: 80, raw: 110, n: 1 },
    { t: s(1), kind: 'heal', src: 'regen', amt: 20, raw: 20, n: 30 },
    { t: s(2), kind: 'heal', src: 'rest', amt: 500, raw: 500, n: 1 },
  ]);
  assert.deepEqual(row(r, 'hp_potion2'), ['hp_potion2', 80, 30, 27.3, 1]);
  assert.ok(row(r, 'rest(휴식·제외)'));
  assert.equal(r.sum.heal, 100);
  assert.equal(r.sum.over, 30);
});

test('Q_SHIELD: 출처별 생성·흡수·흡수율', () => {
  const r = Q.Q_SHIELD([
    { t: s(0), kind: 'shield', op: 'gen', src: 'mana_shield', amt: 100, n: 1 },
    { t: s(1), kind: 'shield', op: 'abs', src: 'mana_shield', amt: 40, n: 2 },
  ]);
  assert.deepEqual(row(r, 'mana_shield'), ['mana_shield', 100, 40, 40, 1]);
});

test('Q_BUFF_UPTIME: 겹친 구간은 합집합, 끝나지 않은 버프는 지속 또는 창 끝까지', () => {
  const ev = [
    { t: s(0), kind: 'snap', hpMax: 100 },
    { t: s(0), kind: 'buff', op: 'start', name: 'rage', src: 'rage_potion', dur: 10 },
    { t: s(10), kind: 'buff', op: 'end', name: 'rage', src: 'rage_potion', sec: 10 },
    { t: s(20), kind: 'buff', op: 'start', name: 'rage', src: 'rage_potion', dur: 45 },
    { t: s(25), kind: 'buff', op: 'refresh', name: 'rage', src: 'rage_potion', dur: 45 },
    { t: s(40), kind: 'snap', hpMax: 100 },  // 창 끝 = 40초 → 두 번째는 20초만
  ];
  const r = Q.Q_BUFF_UPTIME(ev);
  assert.equal(r.sum.span, 40);
  assert.deepEqual(row(r, 'rage'), ['rage', 2, 1, 30, 75, 'rage_potion']);
  // 겹친 두 end 구간 → 합집합
  const u = Q.buffIntervals([
    { t: s(5), kind: 'buff', op: 'end', name: 'bless', src: 'a', sec: 5 },
    { t: s(8), kind: 'buff', op: 'end', name: 'bless', src: 'a', sec: 6 },
  ]);
  assert.deepEqual(u.bless.iv, [[s(0), s(8)]]);
});

test('Q_STATUS: 부여 횟수·명목 지속 합', () => {
  const r = Q.Q_STATUS([
    { t: s(0), kind: 'status', src: 'spore', st: 'poison', tgt: 'mob', n: 3, dur: 12 },
    { t: s(2), kind: 'status', src: 'spore', st: 'poison', tgt: 'mob', n: 1, dur: 4 },
    { t: s(3), kind: 'status', src: 'time_stop', st: 'freeze', tgt: 'mob', n: 2, dur: 5 },
  ]);
  assert.deepEqual(r.rows[0], ['spore', 'poison', 'mob', 4, 16]);
  assert.equal(r.sum.n, 6);
});

test('Q_MANA: 소비(시전)·회복(출처)·순변화', () => {
  const r = Q.Q_MANA([
    { t: s(0), kind: 'cast', sk: 'fireball', mp: 30, n: 1 },
    { t: s(10), kind: 'cast', sk: 'fireball', mp: 30, n: 1 },
    { t: s(1), kind: 'mana', src: 'regen', amt: 25, raw: 25, n: 10 },
    { t: s(2), kind: 'mana', src: 'mp_potion2', amt: 20, raw: 90, n: 1 },
  ]);
  assert.equal(r.sum.spend, 60);
  assert.equal(r.sum.gain, 45);
  assert.equal(r.sum.net, -15);
  assert.equal(r.sum.spendPerSec, 6);
  assert.deepEqual(r.rows[0], ['소비', 'fireball', -60, 2]);
});

test('Q_HIT_SRC·Q_HIT_GAP: 피격 원인 분포, 간격 평균·중앙', () => {
  const ev = [0, 2, 3, 9].map((x, i) => ({ t: s(x), kind: 'hit', src: i ? 'boss3:spiral' : 'slime', amt: 10 * (i + 1), hpPct: 0.01 * (i + 1) }));
  const h = Q.Q_HIT_SRC(ev);
  assert.deepEqual(row(h, 'boss3:spiral'), ['boss3:spiral', 3, 90, 90, 9, 4]);
  const g = Q.Q_HIT_GAP(ev);
  assert.equal(g.sum.mean, 3);    // (2 + 1 + 6) / 3
  assert.equal(g.sum.median, 2);
  assert.equal(g.sum.perMin, 26.7); // 4회 / 9초
});

test('Q_NET_DMG: 받은 피해 + 체력 소모 − 회복(rest 제외), 최대 체력 배수', () => {
  const r = Q.Q_NET_DMG([
    { t: s(0), kind: 'snap', hpMax: 200 },
    { t: s(1), kind: 'hit', src: 'x', amt: 300, hpPct: 1.5 },
    { t: s(2), kind: 'hpcost', src: 'mana_cycle', amt: 20 },
    { t: s(3), kind: 'heal', src: 'hp_potion2', amt: 100, raw: 110 },
    { t: s(4), kind: 'heal', src: 'rest', amt: 999, raw: 999 },
  ]);
  assert.equal(r.sum.hpMax, 200);
  assert.equal(r.sum.net, 220);
  assert.equal(r.sum.netX, 1.1);
  // snap이 없으면 hit의 amt / hpPct로 최대 체력을 추정
  assert.equal(Q.hpMaxOf([{ t: s(0), kind: 'hit', amt: 50, hpPct: 0.25 }]), 200);
});

test('Q_TTK·Q_PHASE: 보스전 처치 시간 vs 시뮬, 페이즈 구간', () => {
  const ev = [
    { t: s(0), kind: 'boss_start', boss: 'boss3', lv: 65 },
    { t: s(60), kind: 'phase', boss: 'boss3', from: 0, to: 1, hpPct: 0.66, sec: 60 },
    { t: s(150), kind: 'phase', boss: 'boss3', from: 1, to: 2, hpPct: 0.33, sec: 150 },
    { t: s(200), kind: 'boss_end', boss: 'boss3', lv: 65, sec: 200 },
    { t: s(300), kind: 'boss_start', boss: 'boss3', lv: 65 },
    { t: s(330), kind: 'death', map: 'd3b', lv: 65, by: 'boss3' },
  ];
  const t = Q.Q_TTK(ev, { sim: () => 250 });
  assert.deepEqual(t.rows[0], ['boss3', 'kill', 65, 200, 250, 0.8]);
  assert.deepEqual(t.rows[1], ['boss3', 'death', 65, 30, 250, null]);
  assert.equal(t.sum.kills, 1);
  const p = Q.Q_PHASE(ev);
  assert.deepEqual(p.rows.slice(0, 3).map((x) => [x[2], x[3], x[4], x[5]]), [[0, 0, 60, 100], [1, 60, 90, 66], [2, 150, 50, 33]]);
  // fight 창: 두 번째 전투만
  assert.equal(Q.Q_HIT_GAP([...ev, { t: s(10), kind: 'hit', amt: 1, hpPct: 0.01 }, { t: s(310), kind: 'hit', amt: 1, hpPct: 0.01 }], { fight: 1 }).sum.n, 1);
});

test('이름표 문서·쿼리 함수·명령이 같은 이름을 쓴다(단일 출처)', () => {
  const md = readFileSync('docs/balance/log-queries.md', 'utf8');
  for (const n of Q.QUERY_NAMES) {
    assert.equal(typeof Q[n], 'function', n);
    assert.ok(md.includes(`### ${n}`), '이름표에 섹션 없음: ' + n);
    const r = Q.runQuery(n, []);
    assert.ok(Q.toMd(r).includes('|') && Q.toText(r).startsWith(n), '빈 로그 표: ' + n);
  }
  // 이름표의 코드 위치 검색어(`grep: ...`)가 실제 파일에 있는지 — 줄 번호는 다른 작업으로 밀릴 수 있어 검색어로 확인
  for (const [, file, pat] of md.matchAll(/`([\w/.]+\.js)` · grep `([^`]+)`/g)) assert.ok(readFileSync(file, 'utf8').includes(pat), `${file}에 없음: ${pat}`);
});

test('devhook(개발 빌드): 1초 묶음 합산·넘친 회복 제외·처치 초과 피해 제외·버프 끝 감시', async () => {
  globalThis.__DEV__ = true; // 개발 빌드 흉내(출시 빌드는 define false → 빈 함수)
  const H = await import('../src/devhook.js?dev');
  H.devLogs().length = 0;
  const boss = { isBoss: true, bossId: 'boss3', hp: 100 };
  for (let i = 0; i < 5; i++) { boss.hp -= 10; H.devDmg(boss, 10, { id: 'fireball' }, 'fire'); }
  boss.hp -= 80; H.devDmg(boss, 80, { id: 'fireball' }, 'fire');          // 50 남은 적에게 80 → 실제 50, 처치 1
  H.devHeal('hp_potion2', 90, 100, 110);                                  // 10만 실제 회복
  const s = { hp: 100, mp: 50, shieldHp: 0, buffs: { rage: 5 }, lv: 65 };
  H.devWatch(s, { hp: 100, mp: 100 });                                    // rage 시작(출처 ?)·snap
  s.mp = 60; H.devWatch(s, { hp: 100, mp: 100 });                         // 기록 없는 마력 +10 = regen
  s.buffs.rage = 0; H.devWatch(s, { hp: 100, mp: 100 });                  // rage 끝
  const ev = H.devLogs();
  const d = ev.filter((e) => e.kind === 'dmg');
  assert.equal(d.length, 1);
  assert.deepEqual([d[0].amt, d[0].raw, d[0].n, d[0].kill], [100, 130, 6, 1]);
  assert.equal(ev.find((e) => e.kind === 'heal').amt, 10);
  assert.equal(ev.find((e) => e.kind === 'mana' && e.src === 'regen').amt, 10);
  assert.ok(ev.some((e) => e.kind === 'buff' && e.op === 'end' && e.name === 'rage' && e.sec >= 0));
  assert.equal(ev.find((e) => e.kind === 'snap').hpMax, 100);
  assert.equal(Q.Q_SKILL_DMG(ev).sum.total, 100);
});
