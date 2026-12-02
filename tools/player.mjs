// VARCO 플레이어 애니메이션 시트 2장(4×4, 마젠타) → assets/sprites/pl_<anim><n>.png
// 모든 프레임을 같은 배율로 줄여 크기가 흔들리지 않게 하고, 칸 중심·바닥 기준으로 정렬한다.
// 사용: node tools/player.mjs
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync, unlinkSync } from 'node:fs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'assets/varco_raw');
const OUT = join(ROOT, 'assets/sprites');
const FW = 26, FH = 26, CHAR_H = 23; // 프레임 크기, 캐릭터 키(px)

// [시트, 행, 열] (0부터). 1 = player_anim_raw, 2 = player_anim2_raw
const PICK = {
  down: [[2, 0, 1], [2, 2, 0], [2, 0, 1], [2, 2, 1]],
  up: [[2, 1, 0], [2, 1, 1], [2, 1, 2], [2, 1, 3]],
  side: [[1, 2, 0], [1, 2, 1], [1, 2, 2], [1, 2, 3]],
  castdown: [[1, 3, 0], [1, 3, 1]],
  castside: [[1, 3, 2], [1, 3, 3]],
  castup: [[2, 3, 0], [2, 3, 0]],
  hurt: [[2, 2, 2]],
};

async function load(n) {
  const { data, info } = await sharp(join(RAW, n === 1 ? 'player_anim_raw.png' : 'player_anim2_raw.png'))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 150 && b > 150 && r - g > 60 && b - g > 60) data[i + 3] = 0;
  }
  return { data, W: info.width, H: info.height };
}
const sheets = { 1: await load(1), 2: await load(2) };

function cellBox(s, row, col) {
  const cw = s.W / 4, ch = s.H / 4, m = Math.round(cw * 0.04);
  const x0 = Math.floor(col * cw) + m, x1 = Math.floor((col + 1) * cw) - m;
  const y0 = Math.floor(row * ch) + m, y1 = Math.floor((row + 1) * ch) - m;
  let bx0 = x1, by0 = y1, bx1 = -1, by1 = -1;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (s.data[(y * s.W + x) * 4 + 3] < 128) continue;
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
  return { x0, x1, bx0, by0, bx1, by1 };
}

// 배율: 시트별 걷기 프레임 평균 키로 정한다
const scale = {};
for (const n of [1, 2]) {
  const cells = Object.values(PICK).flat().filter(([s, r]) => s === n && r < 3);
  const hs = cells.map(([s, r, c]) => { const b = cellBox(sheets[s], r, c); return b.by1 - b.by0 + 1; });
  scale[n] = CHAR_H / (hs.reduce((a, b) => a + b, 0) / hs.length);
}

for (const f of readdirSync(OUT)) if (/^pl_(down|up|side)\d\.png$/.test(f)) unlinkSync(join(OUT, f));

for (const [anim, list] of Object.entries(PICK)) {
  for (let i = 0; i < list.length; i++) {
    const [n, row, col] = list[i], s = sheets[n], b = cellBox(s, row, col), k = scale[n];
    const bw = b.bx1 - b.bx0 + 1, bh = b.by1 - b.by0 + 1;
    const crop = await sharp(s.data, { raw: { width: s.W, height: s.H, channels: 4 } })
      .extract({ left: b.bx0, top: b.by0, width: bw, height: bh }).png().toBuffer();
    const rw = Math.max(1, Math.round(bw * k)), rh = Math.max(1, Math.round(bh * k));
    const raw = await sharp(crop).resize(rw, rh, { kernel: 'mitchell' }).png({ palette: true, colors: 20, dither: 0 }).toBuffer().then((x) => sharp(x).ensureAlpha().raw().toBuffer());
    for (let j = 0; j < raw.length; j += 4) {
      const r = raw[j], g = raw[j + 1], bb = raw[j + 2];
      if (r > 140 && bb > 110 && r - g > 60 && bb - g > 40) raw[j + 3] = 0;
      raw[j + 3] = raw[j + 3] < 128 ? 0 : 255;
    }
    // 가로 위치: 칸 중심 기준(지팡이를 뻗어도 몸이 제자리)
    const cellMid = (b.x0 + b.x1) / 2;
    let left = Math.round(FW / 2 + (b.bx0 - cellMid) * k);
    left = Math.max(0, Math.min(FW - rw, left));
    const top = Math.max(0, FH - rh);
    const small = await sharp(raw, { raw: { width: rw, height: rh, channels: 4 } })
      .extract({ left: 0, top: Math.max(0, rh - FH), width: Math.min(rw, FW), height: Math.min(rh, FH) }).png().toBuffer();
    await sharp({ create: { width: FW, height: FH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: small, left, top }]).png().toFile(join(OUT, `pl_${anim}${i}.png`));
  }
  console.log(anim, list.length);
}
