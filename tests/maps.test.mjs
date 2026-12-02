// 맵 데이터 무결성 테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/maps.js';
import { ENEMIES } from '../src/data.js';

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

test('링크: 대상 맵이 있고, 출구 문자가 양쪽 grid에 존재', () => {
  for (const [id, M] of Object.entries(MAPS)) {
    for (const [ch, l] of Object.entries(M.links || {})) {
      assert.ok(M.grid.some((r) => r.includes(ch)), `${id} 링크 문자 ${ch}`);
      assert.ok(MAPS[l.to], `${id}.${ch} → ${l.to}`);
      assert.ok(MAPS[l.to].grid.some((r) => r.includes(l.at)), `${id}.${ch} 도착 ${l.to}:${l.at}`);
    }
  }
});

test("모든 'U'는 buildings 항목이 있고, 그 반대도 성립", () => {
  for (const [id, M] of Object.entries(MAPS)) {
    const us = [];
    M.grid.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'U') us.push(`${x},${y}`); }));
    const bs = (M.buildings || []).map((b) => `${b.x},${b.y}`);
    assert.deepEqual(us.sort(), bs.sort(), id);
    for (const b of M.buildings || []) assert.ok(b.key, `${id} 건물 key`);
  }
});

test('spawns·minis: 걷는 칸 위, 적 id 유효', () => {
  for (const [id, M] of Object.entries(MAPS)) {
    for (const p of [...(M.spawns || []), ...(M.minis || [])]) {
      assert.ok('.,*=HE'.includes(M.grid[p.y]?.[p.x]), `${id} ${p.x},${p.y}`);
      for (const t of p.types || [p.type].filter(Boolean)) assert.ok(ENEMIES[t], `${id} 적 ${t}`);
    }
    for (const t of M.enemies || []) assert.ok(ENEMIES[t], `${id} 적 ${t}`);
  }
});

test('모든 맵: at 없이도 걸을 수 있는 시작 칸이 정해진다', async () => {
  const { resolveStart } = await import('../src/world/startpos.js');
  const { pad } = await import('../src/world/constants.js');
  for (const [id, M] of Object.entries(MAPS)) {
    const g = pad(M.grid), r = resolveStart(g, undefined, M.links);
    assert.ok(r, id);
    assert.ok(!'#hU~|'.includes(g[r.ty][r.tx]), `${id} 시작 칸이 벽/위험: ${g[r.ty][r.tx]}`);
  }
});
