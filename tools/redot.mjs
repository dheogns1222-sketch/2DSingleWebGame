// 2배 도트 정리: 원화를 정수비로 덜 줄여 2x2 같은 색 덩어리가 섞인 스프라이트를 1배 도트로 바꾼다 (palette.mjs 다음 단계)
//   node tools/redot.mjs            아래 TARGETS 처리(제자리)
//   node tools/redot.mjs --dry      판정만 출력
// 방법: 같은 색 2x2 블록(2배 도트 덩어리)에만 Scale2x(EPX) 규칙을 적용해 2px 계단 가장자리를 1px 대각선으로 바꾼다.
//   섞인 그림(일부만 2배)이라 전체를 반으로 줄이면 1배 디테일이 사라진다 → 블록과 상하좌우 이웃 블록이 모두 단색일 때만 손댄다.
//   EPX는 이웃 색만 복사하므로 팔레트가 늘지 않고, 화면 크기도 그대로다.
// 멱등: 처리 표식(tools/redot.json)에 파일 해시를 남겨 같은 파일은 다시 처리하지 않는다.
// 타일 시트(tiles_*)는 16px 칸마다 따로(칸 안에서 감싸기) 처리해 이음매가 생기지 않게 한다.
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = join(HERE, '../assets/sprites');
const MARK = join(HERE, 'redot.json');
const DRY = process.argv.includes('--dry');
const THRESH = 0.5;
// 2026-12-10 시각 감사(blk2 > 0.5) 목록. cb_*·증류체는 애니 프레임 결을 맞추려고 묶음 전체. cine_memory1_1(컷신 일러스트)은 대상 아님.
const TARGETS = [/^cb_\d_\d\.png$/, /^b_shop\.png$/, /^b_inn\.png$/, /^king_slime\.png$/, /^portal_lock\.png$/, /^pv_spire\.png$/,
  /^tiles_volcano\.png$/, /^boss_distill_final(_\w+)?\.png$/];
const GROUP = /^(cb_|boss_distill_final)/;

export function blk2(d, w, h) {
  let best = 0, bo = [0, 0];
  for (const ox of [0, 1]) for (const oy of [0, 1]) {
    let n = 0, u = 0;
    for (let y = oy; y + 1 < h; y += 2) for (let x = ox; x + 1 < w; x += 2) {
      const a = (y * w + x) * 4; if (!d[a + 3]) continue; n++;
      if ([(y * w + x + 1) * 4, ((y + 1) * w + x) * 4, ((y + 1) * w + x + 1) * 4].every((b) => d[b] === d[a] && d[b + 1] === d[a + 1] && d[b + 2] === d[a + 2] && d[b + 3] === d[a + 3])) u++;
    }
    const r = n ? u / n : 0; if (r > best) { best = r; bo = [ox, oy]; }
  }
  return { r: best, off: bo };
}

/** 영역(x0,y0,w,h)의 단색 2x2 블록에 EPX 모서리 규칙 적용. 바꾼 픽셀 수 반환 */
export function redot(d, W, x0, y0, w, h, off, wrap) {
  const hw = Math.floor((w - off[0]) / 2), hh = Math.floor((h - off[1]) / 2), small = new Array(hw * hh).fill(null);
  const px = (x, y) => { const i = ((y0 + y) * W + x0 + x) * 4; return ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0; };
  for (let sy = 0; sy < hh; sy++) for (let sx = 0; sx < hw; sx++) {
    const x = sx * 2 + off[0], y = sy * 2 + off[1], c = px(x, y);
    if (px(x + 1, y) === c && px(x, y + 1) === c && px(x + 1, y + 1) === c) small[sy * hw + sx] = c;
  }
  const S = (x, y) => {
    if (wrap) { x = (x + hw) % hw; y = (y + hh) % hh; } else if (x < 0 || y < 0 || x >= hw || y >= hh) return 0; // 바깥 = 투명
    return small[y * hw + x];
  };
  const out = [];
  for (let sy = 0; sy < hh; sy++) for (let sx = 0; sx < hw; sx++) {
    const P = S(sx, sy), A = S(sx, sy - 1), B = S(sx + 1, sy), C = S(sx - 1, sy), D = S(sx, sy + 1);
    if (P == null || A == null || B == null || C == null || D == null) continue;
    const q = [P, P, P, P]; // 1 2 / 3 4
    if (C === A && C !== D && A !== B) q[0] = A;
    if (A === B && A !== C && B !== D) q[1] = B;
    if (D === C && D !== B && C !== A) q[2] = C;
    if (B === D && B !== A && D !== C) q[3] = D;
    for (let k = 0; k < 4; k++) if (q[k] !== P) out.push([sx * 2 + (k & 1) + off[0], sy * 2 + (k >> 1) + off[1], q[k]]);
  }
  for (const [x, y, c] of out) { const i = ((y0 + y) * W + x0 + x) * 4; d[i] = c >>> 24; d[i + 1] = (c >>> 16) & 255; d[i + 2] = (c >>> 8) & 255; d[i + 3] = c & 255; }
  return out.length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const mark = existsSync(MARK) ? JSON.parse(readFileSync(MARK, 'utf8')) : {};
  const hash = (f) => createHash('sha1').update(readFileSync(join(DIR, f))).digest('hex').slice(0, 12);
  const files = readdirSync(DIR).filter((f) => TARGETS.some((t) => t.test(f))).sort();
  const info = {};
  for (const f of files) {
    const { data, info: m } = await sharp(join(DIR, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    info[f] = { data, w: m.width, h: m.height, ...blk2(data, m.width, m.height) };
  }
  const groupHit = new Set();
  for (const f of files) { const g = f.match(GROUP)?.[1]; if (g && info[f].r >= THRESH) groupHit.add(g); }
  let n = 0;
  for (const f of files) {
    const I = info[f], g = f.match(GROUP)?.[1];
    if (mark[f] === hash(f)) { console.log(`이미 처리 ${f}`); continue; }
    const hit = I.r >= THRESH || (g && groupHit.has(g));
    if (!hit || DRY) { console.log(`${hit ? '처리 예정' : '건너뜀'} ${f} ${I.w}x${I.h} blk2=${I.r.toFixed(2)}`); continue; }
    const d = Buffer.from(I.data);
    let ch = 0;
    if (f.startsWith('tiles_')) { for (let ty = 0; ty < I.h; ty += 16) for (let tx = 0; tx < I.w; tx += 16) ch += redot(d, I.w, tx, ty, 16, 16, [0, 0], true); }
    else ch = redot(d, I.w, 0, 0, I.w, I.h, I.off, false);
    console.log(`처리 ${f} ${I.w}x${I.h} blk2 ${I.r.toFixed(2)} -> ${blk2(d, I.w, I.h).r.toFixed(2)} (${ch}px)`);
    if (ch) await sharp(d, { raw: { width: I.w, height: I.h, channels: 4 } }).png().toFile(join(DIR, f)); // 바뀐 픽셀이 없으면 파일을 다시 쓰지 않음
    mark[f] = hash(f);
    n++;
  }
  if (!DRY) writeFileSync(MARK, JSON.stringify(mark, null, 1));
  console.log(`redot: ${n}장 처리`);
}
