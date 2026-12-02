// 맵 데이터 무결성 테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/maps.js';
import { genWorld } from '../src/worldgen.js';
import { MISSIONS } from '../src/world/constants.js';

test('들판 grid는 genWorld()와 행 단위로 동일', () => {
  assert.deepEqual(MAPS.field.grid, genWorld());
});

test('모든 맵 grid 행 길이 일정', () => {
  for (const [id, M] of Object.entries(MAPS)) {
    const w = M.grid[0].length;
    M.grid.forEach((r, y) => assert.equal(r.length, w, `${id} 행 ${y}`));
  }
});

test('표지판 개수 = grid의 N 개수', () => {
  for (const [id, M] of Object.entries(MAPS)) {
    const n = M.grid.join('').split('N').length - 1;
    assert.equal((M.signs || []).length, n, id);
  }
});

test('MISSIONS 좌표 칸이 벽이 아님', () => {
  for (const [key, m] of Object.entries(MISSIONS)) {
    if (!m.tile) continue;
    const [x, y] = m.tile;
    const c = MAPS[key.split(':')[0]].grid[y][x];
    assert.ok(!'#h~'.includes(c), `${key} → '${c}'`);
  }
});
