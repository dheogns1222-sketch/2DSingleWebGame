// 최종 보스 검은 증류체 스프라이트에 뭉치(솥)와 같은 뚜껑·손잡이 실루엣을 덧그린다 (설계 docs/superpowers/specs/2026-12-07-final-boss-design.md §4 B2)
// 사용: node tools/distill-lid.mjs              → assets/sprites/boss_distill_final*.png 제자리 수정(이미 그린 프레임은 건너뜀)
//       node tools/distill-lid.mjs --dry        → 바꿀 프레임과 위치만 출력
//       node tools/distill-lid.mjs --out <폴더> → 원본은 두고 결과만 그 폴더에(미리보기)
// 원칙(hq-pixel-pipeline): 새 색 없이 기존 팔레트(뭉치 cauldron.png와 같은 색)만, 1px 단위, 위치는 프레임마다 플라스크를 찾아 계산.
// 슬라이스(node tools/slice.mjs assets/varco_raw/p5_boss_distill_final_raw.png p5_distill_final)를 다시 돌렸으면 이 스크립트도 다시 돌린다.
import sharp from 'sharp';
import { readdirSync, renameSync } from 'node:fs';

const DIR = 'assets/sprites';
const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const GLASS = new Set(['#4fcdc6', '#3f8987', '#a3f6f4', '#f9fbff']); // 플라스크 유리(뭉치 테두리와 같은 청록)
const RED = new Set(['#db3c2b', '#912c2d']);                          // 플라스크 속 붉은 액체
const C = { out: '#161325', out2: '#1e1a2e', lid: '#21283e', rim: '#69a6de', metal: '#60646a', shine: '#929498' };

/** 플라스크 위치 { top, cx, yB, xL, xR } | { done } | { why } */
function find(data, w, h) {
  const at = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return data[i + 3] < 128 ? null : hex(data[i], data[i + 1], data[i + 2]); };
  // 이미 그린 프레임: 뚜껑 테 색이 7칸 이어진 줄
  for (let y = 0; y < h; y++) { let run = 0; for (let x = 0; x < w; x++) { run = at(x, y) === C.rim ? run + 1 : 0; if (run >= 7) return { done: true }; } }
  const glassNear = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (GLASS.has(at(x + dx, y + dy))) return true; return false; };
  const reds = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (RED.has(at(x, y)) && glassNear(x, y)) reds.push([x, y]); // 유리 안 액체만(용암 몸 제외)
  if (reds.length < 6) return { why: '액체 ' + reds.length };
  const xs = reds.map((p) => p[0]).sort((p, q) => p - q), cx = xs[xs.length >> 1];
  const redTop = Math.min(...reds.filter((p) => Math.abs(p[0] - cx) <= 8).map((p) => p[1]));
  let top = null; // 목 = 액체 위, 같은 열(±4)에서 가장 위 유리
  for (let y = Math.max(0, redTop - 18); y < redTop && top == null; y++) for (let x = cx - 4; x <= cx + 4; x++) if (GLASS.has(at(x, y))) { top = y; break; }
  if (top == null || redTop - top < 6) return { why: `목 ${top}/${redTop}` };
  const neck = [];
  for (let x = cx - 5; x <= cx + 5; x++) if (GLASS.has(at(x, top))) neck.push(x);
  const ncx = Math.round((Math.min(...neck) + Math.max(...neck)) / 2);
  const yB = redTop - 4; // 귀 손잡이 줄 = 액체 위 4줄, 좌우 끝 = 외곽선 바로 안
  let xL = cx, xR = cx;
  const inside = (x) => { const c = at(x, yB); return c && c !== C.out && c !== C.out2; };
  while (xL > 0 && inside(xL - 1)) xL--;
  while (xR < w - 1 && inside(xR + 1)) xR++;
  if (xR - xL < 6 || xR - xL > 24) return { why: '폭 ' + (xR - xL) };
  const hw = Math.max(6, Math.min(10, ncx - xL, xR - ncx)); // 좌우 대칭(한쪽이 몸통에 번지면 짧은 쪽 기준)
  return { top, cx: ncx, yB, xL: ncx - hw, xR: ncx + hw };
}

function paint(data, w, h, f) {
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4, [r, g, b] = rgb(c); data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; };
  const y0 = f.top - 2, cx = f.cx;
  // 뚜껑: 꼭지(손잡이) 1줄 + 테 1줄 + 몸 1줄, 9px 폭
  put(cx - 2, y0 - 1, C.out); put(cx - 1, y0 - 1, C.shine); put(cx, y0 - 1, C.metal); put(cx + 1, y0 - 1, C.metal); put(cx + 2, y0 - 1, C.out);
  put(cx - 4, y0, C.out); for (let x = cx - 3; x <= cx + 3; x++) put(x, y0, C.rim); put(cx + 4, y0, C.out);
  put(cx - 4, y0 + 1, C.out); for (let x = cx - 3; x <= cx + 3; x++) put(x, y0 + 1, C.lid); put(cx + 4, y0 + 1, C.out);
  // 솥 귀 손잡이: 플라스크 외곽선(o0) 바깥 3칸 × 4줄 D자 고리, 가운데는 비움(몸 색이 비친다)
  for (const [side, x0] of [[-1, f.xL - 1], [1, f.xR + 1]]) {
    const o = (k) => x0 + side * k;
    put(o(1), f.yB - 2, C.shine); put(o(2), f.yB - 2, C.metal); put(o(3), f.yB - 2, C.out);
    put(o(3), f.yB - 1, C.metal); put(o(3), f.yB, C.metal);
    put(o(1), f.yB + 1, C.metal); put(o(2), f.yB + 1, C.metal); put(o(3), f.yB + 1, C.out);
  }
}

const dry = process.argv.includes('--dry');
const oi = process.argv.indexOf('--out'), OUTDIR = oi > 0 ? process.argv[oi + 1] : null;
const last = {}; // 같은 애니(접두어)의 앞 프레임 위치 — 못 찾은 프레임은 이것을 쓴다(뚜껑 깜빡임 방지)
for (const file of readdirSync(DIR).filter((f) => /^boss_distill_final.*\.png$/.test(f)).sort()) {
  const p = `${DIR}/${file}`, grp = file.replace(/\d*\.png$/, '');
  const { data, info } = await sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let f = find(data, info.width, info.height);
  if (f.done) { console.log(`${file}: 이미 그림`); continue; }
  // 쓰러짐(defeat)은 자세가 달라 앞 프레임 위치를 쓰지 않는다
  if (f.why && last[grp] && !grp.endsWith('defeat')) { console.log(`${file}: 플라스크 못 찾음(${f.why}) → 같은 애니 앞 프레임 위치`); f = last[grp]; }
  if (f.why) { console.log(`${file}: 플라스크 못 찾음(${f.why}) — 건너뜀`); continue; }
  last[grp] = f;
  console.log(`${file}: 뚜껑 (${f.cx}, ${f.top - 2}) · 손잡이 y${f.yB} x${f.xL}~${f.xR}`);
  if (dry) continue;
  paint(data, info.width, info.height, f);
  const dst = OUTDIR ? `${OUTDIR}/${file}` : p + '.tmp';
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(dst);
  if (!OUTDIR) renameSync(dst, p);
}
