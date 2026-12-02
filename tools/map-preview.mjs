// 맵 타일 격자를 PNG로 그려 눈으로 확인 (.superpowers/map_<id>.png) — 브라우저 불필요
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAPS, THEMES } from '../src/maps/index.js';
import { pad } from '../src/world/constants.js';
import { makeTileOf } from '../src/world/tilepick.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
for (const [id, M] of Object.entries(MAPS)) {
  const th = THEMES[M.theme]; const grid = pad(M.grid); const f = makeTileOf(grid, th, id);
  const atlas = join(ROOT, `assets/sprites/${th.atlas}.png`);
  const W = grid[0].length, H = grid.length, parts = [];
  const cache = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = f(grid[y][x], x, y);
    cache[t] ??= await sharp(atlas).extract({ left: t * 16, top: 0, width: 16, height: 16 }).png().toBuffer();
    parts.push({ input: cache[t], left: x * 16, top: y * 16 });
  }
  await sharp({ create: { width: W * 16, height: H * 16, channels: 4, background: '#000' } }).composite(parts).png().toFile(join(ROOT, `.superpowers/map_${id}.png`));
  console.log(id);
}
