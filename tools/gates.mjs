// 던전 입구 포탈: VARCO 마을 포탈(portal_town, 32px)의 청록 소용돌이를 던전 색으로 바꿔 만든다.
// 출력: assets/sprites/gate_d1|d2|d3.png(열림) + gate_lock.png(잠김: 소용돌이를 어둡게 꺼짐)
// 사용: node tools/gates.mjs
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../assets/sprites');
const { data, info } = await sharp(join(DIR, 'portal_town.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

// 소용돌이·보석 픽셀 = 청록 계열(초록·파랑이 빨강보다 확연히 큼)
const isSwirl = (r, g, b) => g - r > 40 && b - r > 30;
// 던전별 색: [어두운, 밝은] — 청록의 밝기를 그대로 두 색 사이로 옮긴다
const THEMES = {
  gate_d1: [[20, 70, 30], [170, 255, 120]],  // 포자 숲: 초록
  gate_d2: [[90, 20, 10], [255, 190, 80]],   // 잿불 화산: 주황
  gate_d3: [[40, 15, 70], [215, 160, 255]],  // 그림자 성당: 보라
  gate_lock: [[14, 12, 22], [60, 56, 78]],   // 잠김: 꺼진 소용돌이
};

for (const [key, [lo, hi]] of Object.entries(THEMES)) {
  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i], g = out[i + 1], b = out[i + 2];
    if (out[i + 3] < 10 || !isSwirl(r, g, b)) continue;
    const t = Math.min(1, Math.max(0, (Math.max(g, b) - 60) / 195)); // 밝기 0..1
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(lo[c] + (hi[c] - lo[c]) * t);
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(join(DIR, key + '.png'));
  console.log(key);
}
