// VARCO 타일 시트(4×4) → assets/sprites/tiles.png (16px × 13칸, 게임 타일 번호 순서)
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'assets/varco_raw/tiles_raw.png');
// [열, 행, 칸 안 영역 x0,y0,x1,y1 (0~1)] — 이음새가 덜 보이도록 무늬만 있는 부분을 고른다
const T = [
  [0, 0, 0.05, 0.05, 0.95, 0.95], // 0 풀
  [1, 0, 0.38, 0.32, 0.62, 0.56], // 1 흙길(가운데)
  [2, 0, 0.0, 0.0, 1.0, 1.0],     // 2 나무
  [3, 0, 0.05, 0.05, 0.95, 0.95], // 3 물
  [0, 1, 0.0, 0.0, 1.0, 1.0],     // 4 동굴 바닥
  [1, 1, 0.25, 0.08, 0.75, 0.5],  // 5 동굴 벽(바위)
  [2, 1, 0.05, 0.05, 0.95, 0.95], // 6 용암
  [3, 1, 0.2, 0.42, 0.8, 0.85],   // 7 광산 바닥
  [0, 2, 0.0, 0.0, 1.0, 1.0],     // 8 광산 벽
  [1, 2, 0.0, 0.0, 1.0, 1.0],     // 9 성당 바닥
  [2, 2, 0.0, 0.0, 1.0, 1.0],     // 10 성당 벽
  [3, 2, 0.0, 0.0, 1.0, 1.0],     // 11 집 벽
  [1, 3, 0.1, 0.1, 0.9, 0.9],     // 12 마을 돌길
  [0, 3, 0.05, 0.05, 0.95, 0.95], // 13 꽃밭(풀 변형)
  [0, 1, 0.0, 0.0, 1.0, 1.0, 90], // 14 동굴 바닥 변형
  [3, 1, 0.25, 0.45, 0.75, 0.85, 90], // 15 광산 바닥 변형
  [1, 2, 0.0, 0.0, 1.0, 1.0, 90], // 16 성당 바닥 변형
  [3, 3, 0.3, 0.38, 0.7, 0.62],   // 17 다리
  [2, 3, 0.0, 0.0, 0.5, 0.34],    // 18 울타리
];
const meta = await sharp(SRC).metadata();
const cw = meta.width / 4, ch = meta.height / 4;
const parts = [];
for (let i = 0; i < T.length; i++) {
  const [c, r, x0, y0, x1, y1, rot = 0] = T[i];
  const left = Math.round(c * cw + x0 * cw), top = Math.round(r * ch + y0 * ch);
  const width = Math.round((x1 - x0) * cw), height = Math.round((y1 - y0) * ch);
  const buf = await sharp(SRC).extract({ left, top, width, height }).rotate(rot).resize(16, 16, { kernel: 'mitchell' }).png().toBuffer();
  parts.push({ input: buf, left: i * 16, top: 0 });
}
await sharp({ create: { width: 16 * T.length, height: 16, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 255 } } })
  .composite(parts).png().toFile(join(ROOT, 'assets/sprites/tiles.png'));
console.log('tiles.png', T.length, '칸');
