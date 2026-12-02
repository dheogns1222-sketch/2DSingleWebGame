import test from 'node:test';
import assert from 'node:assert/strict';
import { newAI, nextMobState, wanderStep, AI_DEFAULTS } from '../src/sim/mobAI.js';
import { createSpawner, normalizePoints, pickSpawnPos, MAX_ACTIVE } from '../src/sim/spawner.js';
import { buildHash, neighbors, separationVectors } from '../src/sim/separation.js';

const near = { dist: 100, canSee: true, homeDist: 0 };

test('idle → notice → chase 전이', () => {
  let a = nextMobState(newAI(), near, 0.016);
  assert.equal(a.state, 'notice'); assert.equal(a.event, 'notice');
  a = nextMobState(a, near, 0.2); assert.equal(a.state, 'notice');
  a = nextMobState(a, near, 0.2); assert.equal(a.state, 'chase');
});

test('aggro 밖이면 idle 유지, notice 중 멀어지면 idle 복귀', () => {
  assert.equal(nextMobState(newAI(), { ...near, dist: 400 }, 0.1).state, 'idle');
  const n = nextMobState(newAI(), near, 0.1);
  assert.equal(nextMobState(n, { ...near, dist: 400 }, 0.1).state, 'idle');
});

test('chase: leash 초과 또는 4s 시야 상실 → return, 귀환 완료 → idle', () => {
  const ch = { state: 'chase', t: 0, lost: 0 };
  assert.equal(nextMobState(ch, { ...near, homeDist: 300 }, 0.1).state, 'return');
  let a = ch;
  for (let i = 0; i < 39; i++) a = nextMobState(a, { dist: 500, canSee: false, homeDist: 50 }, 0.1);
  assert.equal(a.state, 'chase');
  a = nextMobState(a, { dist: 500, canSee: false, homeDist: 50 }, 0.2);
  assert.equal(a.state, 'return');
  assert.equal(nextMobState(a, { ...near, homeDist: 50 }, 0.1).state, 'return'); // 귀환 중 재인지 없음
  assert.equal(nextMobState(a, { ...near, homeDist: 5 }, 0.1).state, 'idle');
  assert.ok(AI_DEFAULTS.healRate > 0);
});

test('wander: 반경 안 목표, 도착 후 1~3s 정지', () => {
  const w = { tx: null, ty: null, pause: 0 }, home = { x: 100, y: 100 };
  const t = wanderStep(w, { x: 100, y: 100 }, home, 48, 0.1, () => 0.5);
  assert.ok(Math.hypot(t.x - 100, t.y - 100) <= 48);
  assert.equal(wanderStep(w, { x: t.x, y: t.y }, home, 48, 0.1, () => 0.5), null);
  assert.ok(w.pause >= 1 && w.pause <= 3);
  assert.equal(wanderStep(w, { x: t.x, y: t.y }, home, 48, 0.1, () => 0.5), null); // 정지 중
});

const pts = normalizePoints([{ x: 100, y: 100 }, { x: 400, y: 100, cap: 2, types: ['bat'] }]);
const ctx = (alive, total = 0, ok = true) => ({ alive, total, canSpawn: () => ok });

test('normalizePoints 기본값', () => {
  assert.deepEqual([pts[0].cap, pts[0].respawn, pts[0].radius, pts[0].types], [3, 12, 48, null]);
});

test('스폰: 지점별 cap까지, 최소 간격 18px, 반경 안', () => {
  const sp = createSpawner(pts, { elite: 0 });
  const o = sp.tick(0.1, ctx([[], []]));
  assert.equal(o.filter((x) => x.i === 0).length, 3);
  assert.equal(o.filter((x) => x.i === 1).length, 2);
  for (const x of o) assert.ok(Math.hypot(x.x - pts[x.i].x, x.y - pts[x.i].y) <= pts[x.i].radius + 1e-6);
  assert.equal(o.find((x) => x.i === 1).type, 'bat');
  const p0 = o.filter((x) => x.i === 0);
  for (let a = 0; a < p0.length; a++) for (let b = a + 1; b < p0.length; b++) assert.ok(Math.hypot(p0[a].x - p0[b].x, p0[a].y - p0[b].y) >= 18);
});

test('재생성 타이머: 사망 후 respawn 초 지나야 채움', () => {
  const sp = createSpawner(pts.slice(0, 1), { elite: 0 });
  const full = [[{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }]];
  sp.tick(0.1, ctx(full)); // 가득 → 타이머 12
  const lacking = [full[0].slice(1)];
  assert.equal(sp.tick(5, ctx(lacking)).length, 0);
  assert.equal(sp.tick(6, ctx(lacking)).length, 0);
  assert.equal(sp.tick(2, ctx(lacking)).length, 1);
});

test('맵 상한 24, 화면 안(canSpawn=false)이면 보류', () => {
  const many = normalizePoints(Array.from({ length: 20 }, (_, i) => ({ x: i * 300, y: 0, cap: 5 })));
  const sp = createSpawner(many, { mapCap: 99, elite: 0 });
  assert.equal(sp.tick(0.1, ctx(many.map(() => []))).length, MAX_ACTIVE);
  assert.equal(createSpawner(many, { mapCap: 7 }).tick(0.1, ctx(many.map(() => []), 5)).length, 2);
  assert.equal(createSpawner(pts).tick(0.1, ctx([[], []], 0, false)).length, 0);
});

test('정예: 지점 쿨다운', () => {
  const sp = createSpawner(pts.slice(0, 1), { elite: 1, eliteCd: 45 });
  assert.equal(sp.tick(0.1, ctx([[]])).filter((x) => x.elite).length, 1);
  sp.tick(1, ctx([[{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]]));
  assert.equal(sp.tick(13, ctx([[]])).filter((x) => x.elite).length, 0); // 쿨다운 중
  assert.equal(sp.tick(40, ctx([[]], 0)).filter((x) => x.elite).length, 1);
});

test('pickSpawnPos: 빈틈 없으면 후보라도 반환', () => {
  assert.ok(pickSpawnPos({ x: 0, y: 0, radius: 1 }, [{ x: 0, y: 0 }], Math.random));
});

test('공간 해시 이웃 검색', () => {
  const items = [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 60, y: 10 }, { x: 31, y: 31 }];
  const h = buildHash(items);
  assert.deepEqual(neighbors(h, items, 0, 14).sort(), [1]);
  assert.deepEqual(neighbors(h, items, 0, 30).sort(), [1, 3]); // 버킷 경계 넘어서도 검색
  assert.deepEqual(neighbors(h, items, 2, 14), []);
});

test('분리 벡터 대칭·반경 밖 0', () => {
  const items = [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 100, y: 100 }, { x: 5, y: 5 }];
  const v = separationVectors(items, 14);
  assert.ok(v[0].x < 0 && v[1].x > 0);
  assert.deepEqual(v[2], { x: 0, y: 0 });
  const s = v.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }), { x: 0, y: 0 });
  assert.ok(Math.abs(s.x) < 1e-9 && Math.abs(s.y) < 1e-9); // 총합 0 (쌍마다 정반대)
  const c = separationVectors([{ x: 1, y: 1 }, { x: 1, y: 1 }]);
  assert.ok(c[0].x === -c[1].x && c[0].x !== 0);
});

import { newStuck, trackStuck, aggroOnHit } from '../src/sim/mobAI.js';

test('끼임 감지: 1.5s 4px 미만 → stuck, 이동하면 리셋, 귀환 6s 초과 → timeout', () => {
  const tr = newStuck({ x: 0, y: 0 });
  assert.equal(trackStuck(tr, { x: 1, y: 0 }, 1, true), null);
  assert.equal(trackStuck(tr, { x: 1, y: 0 }, 0.6, true), 'stuck');
  const t2 = newStuck({ x: 0, y: 0 });
  for (let i = 1; i <= 20; i++) assert.equal(trackStuck(t2, { x: i * 5, y: 0 }, 0.3, false), null);
  const t3 = newStuck({ x: 0, y: 0 }); let r = null;
  for (let i = 1; i <= 21 && !r; i++) r = trackStuck(t3, { x: i * 5, y: 0 }, 0.3, true);
  assert.equal(r, 'timeout');
});

test('피격 어그로: idle/notice → chase, 귀환은 유지', () => {
  assert.equal(aggroOnHit({ state: 'idle', t: 0, lost: 0 }).state, 'chase');
  assert.equal(aggroOnHit({ state: 'notice', t: 0.2, lost: 0 }).state, 'chase');
  assert.equal(aggroOnHit({ state: 'return', t: 0, lost: 0 }).state, 'return');
});

test('pickSpawnPos walkable: 통과 후보만, 전부 막히면 지점 중심', () => {
  const pt = { x: 100, y: 100, radius: 48 };
  const p = pickSpawnPos(pt, [], Math.random, 18, 10, (x) => x >= 100);
  assert.ok(p.x >= 100);
  assert.deepEqual(pickSpawnPos(pt, [], Math.random, 18, 10, () => false), { x: 100, y: 100 });
});
