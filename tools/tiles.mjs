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

// ================= Phase 3: 테마별 타일셋 (tiles_<theme>.png, 16칸 고정 인덱스 규약) =================
// 인덱스: 0 바닥 1 바닥A 2 바닥B 3 길 4 길변형 5 벽(앞면) 6 벽윗면 7 벽변형 8 위험A 9 위험B(애니) 10 다리 11 울타리 12 장식바닥 13 절벽가장자리 14 풀숲 15 예비
// 원본 시트 4×4 칸 배치(공통): 1행 바닥·바닥A·바닥B·길 / 2행 길변형·벽윗면·벽앞면·벽변형 / 3행 위험A·위험B·다리·울타리 / 4행 장식·절벽·풀숲·민바닥
// 기본: 칸 번호 순서대로 인덱스에 대응하되 5↔6(앞면/윗면)만 서로 바꿔 5=앞면. [열,행,x0,y0,x1,y1,회전,좌우반전]
const full = [0.03, 0.03, 0.97, 0.97];
const mid = [0.3, 0.3, 0.7, 0.7];
const BASE = [
  [0, 0, ...full], [1, 0, ...full], [2, 0, ...full], [3, 0, ...mid],
  [0, 1, ...mid], [2, 1, ...full], [1, 1, ...full], [3, 1, ...full],
  [0, 2, 0.12, 0.15, 0.88, 0.95], [1, 2, 0.12, 0.15, 0.88, 0.95], [2, 2, ...full], [3, 2, ...full],
  [0, 3, ...full], [1, 3, ...full], [2, 3, ...full], [3, 3, ...full],
];
const over = (o) => BASE.map((b, i) => o[i] ?? b);
const P3 = {
  // 바닥(0) 원본 칸에 큰 덩굴 무늬가 있어 반복 격자가 도드라졌다 → 민풀밭 칸
  forest: over({ 0: [3, 3, ...full] }),
  town: over({
    // 길변형(4)은 회색 돌이라 흙길 사이에 네모 얼룩으로 보였다 → 같은 돌길을 90° 돌려 변화만 준다
    3: [3, 0, 0.1, 0.1, 0.9, 0.9], 4: [3, 0, 0.1, 0.1, 0.9, 0.9, 90],
    5: [2, 1, 0.1, 0.27, 0.7, 0.87], 6: [1, 1, 0.1, 0.27, 0.7, 0.87], 7: [3, 1, 0.1, 0.27, 0.7, 0.87],
    // 물: 연못 테두리까지 잘라 칸마다 둥근 테두리(이음새)가 보였다 → 안쪽 물만
    8: [0, 2, 0.28, 0.3, 0.72, 0.7], 9: [0, 2, 0.28, 0.3, 0.72, 0.7, 180],
  }),
  cathedral: over({
    3: [3, 0, 0.3, 0.0, 0.7, 0.6], 4: [0, 1, 0.05, 0.05, 0.95, 0.95],
    // 웅덩이: 테두리 없이 안쪽만 (칸 이음새 제거)
    6: [1, 1, 0.05, 0.4, 0.65, 1.0], 8: [0, 2, 0.3, 0.38, 0.6, 0.62], 9: [1, 2, 0.32, 0.38, 0.62, 0.62],
  }),
  volcano: over({
    // 길(3)이 너무 밝은 회색 네모로 튀었다 → 밝기 낮춤(8번째 값 = 밝기 배율)
    1: [0, 0, ...full, 90], 2: [2, 0, ...full], 3: [1, 0, 0.3, 0.3, 0.7, 0.7, 0, 0.5],
    5: [2, 1, 0.05, 0.2, 0.85, 1.0], 6: [1, 1, 0.35, 0.32, 0.95, 0.95], // 윗면: 절벽 윗선이 들어가면 벽 덩어리에 가로줄이 반복됨 → 바위 몸통만 7: [3, 1, 0.05, 0.15, 0.85, 0.95],
    // 용암: 웅덩이 테두리 포함 크롭 → 칸마다 네모 테두리. 안쪽만 써서 이어지게
    8: [0, 2, 0.22, 0.22, 0.78, 0.78], 9: [0, 2, 0.22, 0.22, 0.78, 0.78, 180],
  }),
};
const METHOD = process.env.TILE_KERNEL || 'lanczos3'; // nearest | lanczos3 | mitchell
for (const [theme, defs] of Object.entries(P3)) {
  const src = join(ROOT, `assets/varco_raw/p3_tiles_${theme}_raw.png`);
  const m = await sharp(src).metadata();
  const cw = m.width / 4, ch = m.height / 4;
  const parts = [];
  for (let i = 0; i < 16; i++) {
    const [c, r, x0, y0, x1, y1, rot = 0, bright = 1] = defs[i];
    const left = Math.round(c * cw + x0 * cw), top = Math.round(r * ch + y0 * ch);
    const width = Math.round((x1 - x0) * cw), height = Math.round((y1 - y0) * ch);
    let img = sharp(src).extract({ left, top, width, height });
    if (rot) img = img.rotate(rot);
    if (bright !== 1) img = sharp(await img.png().toBuffer()).modulate({ brightness: bright });
    parts.push({ input: await img.resize(16, 16, { kernel: METHOD, fit: 'fill' }).png().toBuffer(), left: i * 16, top: 0 });
  }
  const out = process.env.TILE_OUT ? join(process.env.TILE_OUT, `tiles_${theme}.png`) : join(ROOT, `assets/sprites/tiles_${theme}.png`);
  await sharp({ create: { width: 256, height: 16, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 255 } } }).composite(parts).png().toFile(out);
  console.log(out);
}
