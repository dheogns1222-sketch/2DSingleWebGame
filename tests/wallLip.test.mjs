// 벽 윗면 가장자리 턱(src/world/autotile.js): 바닥과 맞닿은 벽 윗면 칸이 평평한 어두운 구멍이 아니라 솟은 벽 덩어리로 읽히게
// (2026-12-10 시각 재감사 S2 — 보스홀 아래 모서리·측면 계단)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autotile } from '../src/world/autotile.js';

// 타일 t = 회색 t*16 단색 16장 (팔레트 안에 밝게/어둡게 고를 색이 있도록)
const W = 16 * 16, img = { width: W, height: 16, data: new Uint8ClampedArray(W * 16 * 4) };
for (let i = 0; i < img.data.length; i += 4) { const g = Math.floor(((i / 4) % W) / 16) * 16; img.data.set([g, g, g, 255], i); }
const th = { floor: 6, path: 6, wall: 5, wallTop: 4 };
// 3·4행 = 벽 덩어리. 3행 가운데 벽 칸은 아래도 벽(윗면) + 북쪽이 바닥
const grid = ['#####', '#...#', '#...#', '#####', '#####'];
const data = grid.map((r, y) => [...r].map((c, x) => (c !== '#' ? th.floor : grid[y + 1]?.[x] === '.' ? th.wall : th.wallTop)));
const run = (t) => autotile({ grid, data, th: t, seed: 7, img });
const g = (buf, x, y) => buf[(y * 16 + x) * 4];

test('바닥이 북쪽인 벽 윗면 칸: 턱(밝음) > 내부, 안쪽 선(어두움) < 내부', () => {
  const { uniq, cells } = run(th);
  const c = cells.find((k) => k.x === 2 && k.y === 3);
  assert.ok(c, '벽 윗면 칸이 전환 칸에 포함');
  const b = uniq[c.u], inner = g(b, 8, 8);
  assert.equal(inner, 4 * 16, '내부는 원래 윗면 색');
  assert.ok(g(b, 8, 0) >= g(b, 8, 1) && g(b, 8, 1) > inner, '2px 턱 모두 내부보다 밝음(바닥과 대비 약하면 2px 모두 두 단계)');
  assert.ok(g(b, 8, 2) < inner, '안쪽 1px 어두운 선');
  // 서쪽 모서리 칸(0,3): 북쪽 바닥 없음, 북동 대각만 바닥 → 모서리 2×2 턱
  const k = uniq[cells.find((q) => q.x === 0 && q.y === 3).u];
  assert.ok(g(k, 15, 0) > g(k, 8, 8) && g(k, 8, 0) === g(k, 8, 8), '대각 모서리만 밝다');
});

test('벽 윗면 바로 위 바닥 칸: 아래 변 1px 접지선', () => {
  const { uniq, cells } = run(th);
  const b = uniq[cells.find((k) => k.x === 2 && k.y === 2).u];
  assert.ok(g(b, 8, 15) < g(b, 8, 8));
});

test('결정적 + rim:false 테마(숲 수관)는 턱 없음', () => {
  assert.deepEqual(run(th), run(th));
  const { cells } = run({ ...th, rim: false });
  assert.ok(!cells.some((k) => k.y === 3), '벽 윗면 칸 그대로');
});

test('물·용암(H)과 맞닿은 변은 턱 없이 1px 빛만', () => {
  const gh = ['#####', '#~~~#', '#~~~#', '#####', '#####'];
  const dh = gh.map((r, y) => [...r].map((c, x) => (c !== '#' ? th.floor : gh[y + 1]?.[x] !== '#' ? th.wall : th.wallTop)));
  const { uniq, cells } = autotile({ grid: gh, data: dh, th, seed: 7, img });
  const b = uniq[cells.find((k) => k.x === 2 && k.y === 3).u], inner = g(b, 8, 8);
  assert.ok(g(b, 8, 0) > inner, '바깥 1px 빛');
  assert.equal(g(b, 8, 1), inner, '2px째는 원래 색');
  assert.equal(g(b, 8, 2), inner, '어두운 안쪽 선 없음');
});

test('lip:false 테마(마을)는 예전 1px 테두리만: 턱·접지선 없음', () => {
  const { uniq, cells } = run({ ...th, lip: false });
  const b = uniq[cells.find((k) => k.x === 2 && k.y === 3).u], inner = g(b, 8, 8);
  assert.ok(g(b, 8, 0) > inner);
  assert.equal(g(b, 8, 1), inner);
  assert.equal(g(b, 8, 2), inner);
  assert.ok(!cells.some((k) => k.x === 2 && k.y === 2), '벽 윗면 위 바닥 칸 접지선 없음');
});

test('폭 1 벽(외딴 기둥)은 턱 없이 1px 빛만', () => {
  const gp = ['#######', '#.....#', '#..#..#', '#..#..#', '#.....#', '#######'];
  const dp = gp.map((r, y) => [...r].map((c, x) => (c !== '#' ? th.floor : gp[y + 1]?.[x] !== '#' ? th.wall : th.wallTop)));
  const { uniq, cells } = autotile({ grid: gp, data: dp, th, seed: 7, img });
  const b = uniq[cells.find((k) => k.x === 3 && k.y === 2).u], inner = g(b, 8, 8);
  assert.ok(g(b, 8, 0) > inner && g(b, 0, 8) > inner, '북·서 바깥 1px 빛');
  assert.equal(g(b, 8, 1), inner); assert.equal(g(b, 1, 8), inner); assert.equal(g(b, 8, 2), inner);
  const f = uniq[cells.find((k) => k.x === 3 && k.y === 3).u];
  assert.equal(g(f, 1, 8), g(f, 8, 8), '앞면 옆 테두리도 1px');
});

test('안쪽 어두운 선은 순흑(000000)이 되지 않음', () => {
  // 회색 6단계 간격 팔레트(타일 0 = 000000): 윗면 12 → 1단계 6(차 6 < 12라 2단계 시도) → 2단계 000000이면 1단계에서 멈춤
  const im = { width: W, height: 16, data: new Uint8ClampedArray(W * 16 * 4) };
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.floor(((i / 4) % W) / 16) * 6; im.data.set([v, v, v, 255], i); }
  const t2 = { floor: 10, path: 10, wall: 8, wallTop: 2 };
  const d2 = grid.map((r, y) => [...r].map((c, x) => (c !== '#' ? t2.floor : grid[y + 1]?.[x] === '.' ? t2.wall : t2.wallTop)));
  const { uniq, cells } = autotile({ grid, data: d2, th: t2, seed: 7, img: im });
  const b = uniq[cells.find((k) => k.x === 2 && k.y === 3).u];
  assert.equal(g(b, 8, 2), 6, '안쪽 선 = 1단계 어둡게');
  for (const u of uniq) for (let i = 0; i < u.length; i += 4) assert.ok(u[i] | u[i + 1] | u[i + 2], '순흑 픽셀');
});
