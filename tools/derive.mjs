// 분할된 스프라이트에서 파생 이미지를 만든다 (VARCO 시트에 없는 아이콘 보충 + 표시 크기 그대로의 도트 밀도로 재생성)
import sharp from 'sharp';
import { copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyOut } from './chromakey.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'assets/sprites');
// 연금 화로 스킬 아이콘 = 모닥불 스프라이트를 24칸 가운데에 1:1로 (1.5배 최근접 확대는 도트가 1px·2px로 섞임)
await sharp(join(DIR, 'campfire.png')).extend({ top: 4, bottom: 4, left: 4, right: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(join(DIR, 'icon_brazier.png'));
console.log('icon_brazier');

// 미믹(필드 보스): 48px 보스 시트를 0.6배로 줄여 쓰던 것 → 32px 원본 밀도로 다시 뽑는다 (도트 1개 = 화면 1px, 타일과 같은 밀도)
// 모든 프레임에 같은 배율(가장 큰 프레임 기준)을 써서 프레임 간 도트 크기·위치가 흔들리지 않게. 이후 palette.mjs 가 양자화.
{
  const SZ = 32, raw = join(ROOT, 'assets/varco_raw/p5_boss_mimic_raw.png');
  const names = ['idle0', 'idle1', 'idle2', 'idle3', 'move0', 'move1', 'move2', 'move3', 'windup0', 'windup1', 'attack0', 'attack1', 'hurt0', 'enraged0', 'defeat0', 'defeat1'];
  const { data, info } = await sharp(raw).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  keyOut(data, W, H, { test: (r, g, b) => r > 170 && b > 170 && r - g > 80 && b - g > 80 }); // 배경 마젠타 중 바깥·큰 배경 덩어리와 이어진 것만(그림 속 자주색 보존, tools/chromakey.mjs)
  const cw = W / 4, ch = H / 4, m = Math.round(cw * 0.03), boxes = [];
  for (let n = 0; n < 16; n++) {
    const x0 = Math.floor((n % 4) * cw) + m, x1 = Math.floor((n % 4 + 1) * cw) - m, y0 = Math.floor(Math.floor(n / 4) * ch) + m, y1 = Math.floor((Math.floor(n / 4) + 1) * ch) - m;
    let bx0 = x1, by0 = y1, bx1 = -1, by1 = -1;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (data[(y * W + x) * 4 + 3] >= 128) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    boxes.push({ left: bx0, top: by0, width: bx1 - bx0 + 1, height: by1 - by0 + 1 });
  }
  // 배율은 걷기·대기·공격 프레임 기준(피격 섬광·분노 연기처럼 넓은 효과 프레임은 넘치면 그 프레임만 더 줄임)
  const k = Math.min(...boxes.filter((_, n) => n < 12).map((b) => Math.min(SZ / b.width, SZ / b.height)));
  const img = sharp(data, { raw: { width: W, height: H, channels: 4 } });
  for (let n = 0; n < 16; n++) {
    const b = boxes[n], kn = Math.min(k, SZ / b.width, SZ / b.height), rw = Math.max(1, Math.round(b.width * kn)), rh = Math.max(1, Math.round(b.height * kn));
    // 최근접 축소: 면적 평균(mitchell·lanczos)은 1도트 금테·이빨을 갈색에 뭉개서 판독이 더 나빴다(비교 확인). 노이즈는 palette.mjs 가 정리
    const px = await img.clone().extract(b).resize(rw, rh, { kernel: 'nearest' }).raw().toBuffer();
    for (let i = 0; i < px.length; i += 4) px[i + 3] = px[i + 3] >= 128 ? 255 : 0;
    const small = await sharp(px, { raw: { width: rw, height: rh, channels: 4 } }).png().toBuffer();
    const out = join(DIR, `boss_mimic2_${names[n]}.png`);
    await sharp({ create: { width: SZ, height: SZ, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: small, left: Math.floor((SZ - rw) / 2), top: SZ - rh }]).png().toFile(out);
    if (n === 0) copyFileSync(out, join(DIR, 'boss_mimic2.png'));
  }
  console.log(`boss_mimic2_* ${SZ}x${SZ} (배율 ${k.toFixed(3)})`);
}
