// 지역 볼륨 소품(src/world/setpieces.js): 팔레트 고정색 · 배치 규칙 통과 · 길막·아레나 침범 없음
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAPS } from '../src/maps.js';
import { SP_TEX, SP_COLORS, SETPIECES, MAP_PROPS, MAP_SCATTER, setPiecePlan, arenaCells, bridgeRails } from '../src/world/setpieces.js';

const PAL = new Set(JSON.parse(readFileSync(new URL('../tools/palette.json', import.meta.url), 'utf8')).colors);
const pad = (M) => { const w = Math.max(...M.grid.map((r) => r.length)); return M.grid.map((r) => r.padEnd(w, '#')); };
const texW = (k) => (SP_TEX[k] ? SP_TEX[k]().w : 16);

test('코드 도트 색은 전부 tools/palette.json 안, 반투명 없음', () => {
  for (const c of SP_COLORS) assert.ok(PAL.has(c), c);
  for (const [k, f] of Object.entries(SP_TEX)) { const t = f(); assert.equal(t.px.length, t.w * t.h, k); assert.ok(t.px.some(Boolean), k); }
});

test('배치표 전부 규칙 통과(바닥·아레나 밖·오브젝트 옆 아님·겹침 없음)', () => {
  for (const id of Object.keys(SETPIECES)) {
    const { ok, bad } = setPiecePlan(id, pad(MAPS[id]), texW);
    assert.deepEqual(bad, [], id);
    assert.ok(ok.length >= 4, `${id} 소품 ${ok.length}개`);
  }
});

test('던전 6곳 + 증류소: 랜드마크 1개(24x24 이상) + 보스홀 벽 장식, 아레나 바닥 칸 미사용', () => {
  for (const id of ['d1', 'd2', 'd3', 'd1b', 'd2b', 'd3b', 'distillery']) {
    const g = pad(MAPS[id]), arena = arenaCells(g), { ok } = setPiecePlan(id, g, texW);
    assert.ok(arena.size > 300, id);
    assert.ok(ok.some((e) => !e.wall && texW(e.key) >= 24 && SP_TEX[e.key]().h >= 24), `${id} 랜드마크`);
    const walls = ok.filter((e) => e.wall);
    assert.ok(walls.length >= 3, `${id} 벽 장식`);
    for (const e of walls) assert.ok(arena.has(`${e.x},${e.y + 1}`), `${id} 벽 장식이 보스홀 벽이 아님 ${e.x},${e.y}`);
    for (const e of ok.filter((e) => !e.wall)) for (const [x, y] of e.cells) assert.ok(!arena.has(`${x},${y}`), `${id} 아레나 침범 ${e.key}`);
  }
});

// check-maps.mjs와 같은 통행 규칙. 소품 충돌 칸을 벽으로 바꿔도 닿는 대상·대각선 틈이 그대로여야 한다
const WALK = new Set('.,*=PFTLS123EKHGRx4567egsfD'.split(''));
const TARGET = 'FTLS123CMBNWHXKoRVefgs456D';
function reach(g) {
  let st = null;
  for (const ch of 'PTF') g.forEach((r, y) => [...r].forEach((c, x) => { if (!st && c === ch) st = [x, y]; }));
  const seen = new Set([st.join()]), q = [st];
  while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, c = g[ny]?.[nx]; if (c && !seen.has(nx + ',' + ny) && WALK.has(c)) { seen.add(nx + ',' + ny); q.push([nx, ny]); } } }
  const hit = [];
  g.forEach((r, y) => [...r].forEach((c, x) => { if (TARGET.includes(c) && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(x + dx + ',' + (y + dy)))) hit.push(c + x + ',' + y); }));
  return { hit, n: seen.size };
}
const diag = (g) => { const S = (x, y) => { const c = g[y]?.[x]; return !c || '#hU~'.includes(c); }; let n = 0; g.forEach((r, y) => [...r].forEach((c, x) => { if (!S(x, y)) for (const [dx, dy] of [[1, 1], [1, -1]]) if (!S(x + dx, y + dy) && S(x + dx, y) && S(x, y + dy)) n++; })); return n; };

test('소품이 통로·문·퍼즐·NPC를 막지 않음(충돌 칸을 벽으로 두고 다시 BFS)', () => {
  for (const id of Object.keys(SETPIECES)) {
    const g = pad(MAPS[id]), before = reach(g), d0 = diag(g);
    const g2 = g.map((r) => [...r]);
    for (const e of setPiecePlan(id, g, texW).ok) if (e.solid) for (const [x, y] of e.cells) g2[y][x] = '#';
    const g3 = g2.map((r) => r.join('')), after = reach(g3);
    assert.deepEqual(after.hit, before.hit, `${id} 닿는 대상이 바뀜`);
    assert.ok(after.n >= before.n - 40, `${id} 걸을 수 있는 칸이 크게 줄어듦 ${before.n}->${after.n}`);
    assert.equal(diag(g3), d0, `${id} 대각선 틈 생김`);
  }
});

test('맵별 b 소품 묶음은 1칸 통로를 막지 않는 발치(폭 14 이하) · 바닥 흩뿌리기 3종 이상', () => {
  for (const [id, list] of Object.entries(MAP_PROPS)) for (const [k, , o] of list) assert.ok(!o?.bw || o.bw <= 14, `${id} ${k}`);
  for (const [id, S] of Object.entries(MAP_SCATTER)) {
    assert.ok(S.list.length >= 3, id); // decor.js는 Phaser를 불러 node 테스트에서 못 씀 → 실제 배치 종류는 캡처로 확인
  }
});

test('다리 난간: 화산 다리 칸 위·아래 용암 쪽에만, 다리 칸 자체는 그대로 걸을 수 있음', () => {
  const g = pad(MAPS.volcano), r = bridgeRails(g);
  assert.ok(r.length >= 8);
  for (const e of r) assert.equal(g[e.y][e.x], e.side === 'sh' ? '~' : '=');
});
