// 액체 연출 층(src/world/liquids.js): 팔레트 고정색만·액체 픽셀 위에만·결정적·움직임 확인
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIQUIDS, LIQUID_COLORS, buildLiquidMask, renderLiquid } from '../src/world/liquids.js';
import { autotile } from '../src/world/autotile.js';
import { THEMES } from '../src/maps/index.js';

const PAL = new Set(JSON.parse(readFileSync(new URL('../tools/palette.json', import.meta.url), 'utf8')).colors);
const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

test('액체 연출 색은 전부 tools/palette.json 안', () => {
  for (const c of LIQUID_COLORS) assert.ok(PAL.has(c), c);
});

// 작은 맵: 가운데 물웅덩이 + 바닥 + 위쪽 벽
const grid = ['##########', '#........#', '#..~~~~..#', '#..~~~~..#', '#..~~~~..#', '#........#', '##########'];

test('마스크: 물 칸만, 벽은 물가로 치지 않음, autotile 물가 번짐 픽셀은 제외', () => {
  const m = buildLiquidMask(grid, []);
  assert.equal(m.W, 160); assert.equal(m.H, 112);
  assert.equal(m.dist[(2 * 16) * m.W + 2 * 16], 0, '바닥 칸은 액체 아님');
  assert.equal(m.dist[(2 * 16) * m.W + 3 * 16], 1, '물가 바로 안쪽 = 1');
  assert.ok(m.dist[(3 * 16 + 8) * m.W + 5 * 16] >= 8, '가운데는 멀다');
  assert.equal(buildLiquidMask(['###', '#.#', '###'], []), null, '액체 없는 맵은 null');
  const liq = new Uint8Array(256); liq.fill(1); liq.fill(0, 0, 16 * 4); // 위 4줄은 물가 번짐
  const m2 = buildLiquidMask(grid, [{ x: 3, y: 2, liq }]);
  assert.equal(m2.dist[(2 * 16 + 2) * m2.W + 3 * 16 + 5], 0);
  assert.ok(m2.dist[(2 * 16 + 6) * m2.W + 3 * 16 + 5] > 0);
});

test('autotile: 위험지형 물가 칸은 liq 마스크(번진 픽셀 0)를 갖고 프레임은 하나', () => {
  const th = THEMES.town, W = 16 * 16, img = { width: W, height: 32, data: new Uint8ClampedArray(W * 32 * 4) };
  for (let i = 0; i < img.data.length; i += 4) { const t = Math.floor((i / 4) % W / 16); img.data[i] = t * 10; img.data[i + 1] = 80; img.data[i + 2] = 40; img.data[i + 3] = 255; }
  const data = grid.map((r) => [...r].map((c) => (c === '#' ? th.wall : c === '~' ? th.hazA : th.floor)));
  const { cells } = autotile({ grid, data, th, seed: 7, img });
  const bank = cells.find((c) => c.x === 3 && c.y === 2);
  assert.ok(bank && bank.liq, '물가 칸 마스크');
  assert.ok(bank.liq.includes(0) && bank.liq.includes(1));
  assert.ok(cells.every((c) => !('u2' in c)), '2번째 프레임 없음');
});

for (const theme of Object.keys(LIQUIDS)) {
  test(`renderLiquid ${theme}: 팔레트 색·액체 위·결정적·시간에 따라 변함`, () => {
    const m = buildLiquidMask(grid, []), cfg = LIQUIDS[theme];
    const draw = (t) => { const o = new Uint8ClampedArray(m.W * m.H * 4); renderLiquid(o, m.W, m.H, 0, 0, t, m, cfg); return o; };
    const a = draw(3.3), b = draw(3.3), frames = [0, 0.5, 1, 1.5, 2, 2.5, 3].map(draw);
    assert.deepEqual(a, b, '같은 시각 = 같은 그림');
    assert.ok(frames.some((f) => f.some((v, i) => v !== frames[0][i])), '움직임');
    for (const f of [a, ...frames]) for (let i = 0; i < f.length; i += 4) {
      if (!f[i + 3]) continue;
      assert.equal(f[i + 3], 255, '반투명 없음');
      assert.ok(PAL.has(hex(f[i], f[i + 1], f[i + 2])), theme + ' 색 ' + hex(f[i], f[i + 1], f[i + 2]));
      if (cfg.mode !== 'lava') assert.ok(m.dist[i / 4] > 0, theme + ' 액체 밖에 그림'); // 용암 불씨만 물가 위로 튈 수 있다
    }
  });
}
