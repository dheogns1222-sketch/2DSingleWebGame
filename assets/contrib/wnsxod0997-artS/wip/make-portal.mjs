// 내 작업 전용: VARCO 단일 이미지(마젠타 배경) → 게임용 포탈 스프라이트
// tools/slice.mjs 의 배경 제거·크롭·nearest 축소·바닥 정렬 규칙을 그대로 따른다. 공용 tools/는 건드리지 않음.
// 사용: node assets/contrib/wnsxod0997-artS/wip/make-portal.mjs
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../../..');
const sharp = createRequire(join(ROOT, 'package.json'))('sharp');
const SRC = join(HERE, '../varco_raw/portal_raw.png');
const OUT = join(HERE, '../sprites');

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  if (r > 170 && b > 170 && r - g > 80 && b - g > 80) data[i + 3] = 0;
}
let x0 = W, y0 = H, x1 = -1, y1 = -1;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (data[(y * W + x) * 4 + 3] < 128) continue;
  if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
}
const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
const crop = await sharp(data, { raw: { width: W, height: H, channels: 4 } })
  .extract({ left: x0, top: y0, width: bw, height: bh }).png().toBuffer();

// 16 = 기존 'exit' 칸에 그대로 교체, 32 = 2칸 크기 후보
for (const [key, size] of [['exit', 16], ['portal_town_field_32', 32]]) {
  const k = Math.min(size / bw, size / bh);
  const rw = Math.max(1, Math.round(bw * k)), rh = Math.max(1, Math.round(bh * k));
  // 큰 축소는 한 번에 nearest 하면 깨지므로 area 축소 후 알파를 이진화해 도트 경계를 유지
  const raw = await sharp(crop).resize(rw, rh, { kernel: 'lanczos3' }).raw().toBuffer();
  for (let i = 0; i < raw.length; i += 4) {
    const r = raw[i], g = raw[i + 1], b = raw[i + 2];
    if (raw[i + 3] < 110 || (r > 140 && b > 110 && r - g > 60 && b - g > 40)) raw[i + 3] = 0; else raw[i + 3] = 255;
  }
  const small = await sharp(raw, { raw: { width: rw, height: rh, channels: 4 } }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: small, left: Math.floor((size - rw) / 2), top: size - rh }])
    .png().toFile(join(OUT, key + '.png'));
  console.log(key, `${bw}x${bh} → ${size}x${size}`);
}
