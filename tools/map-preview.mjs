// 맵 타일 격자를 PNG로 그려 눈으로 확인 — 브라우저 불필요. 게임과 같은 타일 선택 + 지형 전환(오토타일)
//   node tools/map-preview.mjs [출력폴더=.superpowers] [배율=1] [맵id...]
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAPS, THEMES } from '../src/maps/index.js';
import { pad } from '../src/world/constants.js';
import { makeTileOf, hashStr } from '../src/world/tilepick.js';
import { autotile } from '../src/world/autotile.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [outDir = join(ROOT, '.superpowers'), scaleArg = '1', ...only] = process.argv.slice(2);
const scale = Math.max(1, parseInt(scaleArg, 10) || 1);
const atlases = {};
for (const [id, M] of Object.entries(MAPS)) {
  if (only.length && !only.includes(id)) continue;
  const th = THEMES[M.theme]; const grid = pad(M.grid); const f = makeTileOf(grid, th, id);
  const file = join(ROOT, `assets/sprites/${th.atlas}.png`);
  atlases[file] ??= await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data: src, info } = atlases[file];
  const img = { width: info.width, height: info.height, data: src };
  const data = grid.map((row, y) => [...row].map((ch, x) => f(ch, x, y)));
  const { uniq, cells } = autotile({ grid, data, th, seed: hashStr(id), img });
  const over = new Map(cells.map((c) => [c.y * 10000 + c.x, uniq[c.u]]));
  const W = grid[0].length, H = grid.length, out = Buffer.alloc(W * 16 * H * 16 * 4), cols = info.width / 16;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = over.get(y * 10000 + x), t = data[y][x];
    for (let py = 0; py < 16; py++) for (let px = 0; px < 16; px++) {
      const d = ((y * 16 + py) * W * 16 + x * 16 + px) * 4;
      const s = o ? (py * 16 + px) * 4 : ((Math.floor(t / cols) * 16 + py) * info.width + (t % cols) * 16 + px) * 4;
      const b = o || src;
      out[d] = b[s]; out[d + 1] = b[s + 1]; out[d + 2] = b[s + 2]; out[d + 3] = 255;
    }
  }
  await sharp(out, { raw: { width: W * 16, height: H * 16, channels: 4 } }).resize(W * 16 * scale, H * 16 * scale, { kernel: 'nearest' }).png().toFile(join(outDir, `map_${id}.png`));
  console.log(id, `전환칸 ${cells.length} · 새 타일 ${uniq.length}`);
}
