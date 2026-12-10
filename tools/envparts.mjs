// 환경 에셋 파츠 분리·보수 (외부 생성 없음 — 기존 스프라이트 재크롭 + 절차 픽셀)
//   node tools/envparts.mjs
// 1) 나무 = 줄기(trunk) + 수관(crown) 두 장. VARCO 원본 나무는 칸 위쪽에서 수관이 잘려 있어(원본 문제)
//    줄기만 다시 잘라 쓰고, 수관은 tools/palette.json 색으로 새로 그린다. 줄기는 캐릭터와 y정렬, 수관은 위 레이어(src/world/decor.js)
// 2) 크로마키 보라 테두리 잔여(배경 번짐이 팔레트 보라로 굳은 것) 정리 — 바깥과 맞닿은 밝은 보라 1겹만, 멱등
// 규칙(hq-pixel-pipeline): 1배 도트, 팔레트 고정색만, 외곽선은 어두운 색조(순흑 금지), 좌상단 광원, 난수 대신 결정적 해시
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'assets/sprites');
const PAL = new Set(JSON.parse(readFileSync(join(ROOT, 'tools/palette.json'), 'utf8')).colors);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
for (const c of ['#16282a', '#1f3e23', '#416b3d', '#579b4a', '#69c562', '#a5f58d']) if (!PAL.has(c)) throw new Error('팔레트에 없는 색: ' + c);

const hh = (...a) => {
  let h = 2166136261;
  for (const v of a) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
const rng = (seed) => { let i = 0; return () => hh(seed, i++); };

async function load(file) {
  const { data, info } = await sharp(join(DIR, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: data, W: info.width, H: info.height };
}
const save = (img, file) => sharp(Buffer.from(img.d), { raw: { width: img.W, height: img.H, channels: 4 } }).png().toFile(join(DIR, file));

// ---------------- 1) 줄기: 잘린 수관 띠를 버리고 가장 큰 덩어리만 ----------------
/** top행부터 아래만 남기고, 4연결 최대 덩어리 외의 조각(잘린 가지·이끼 가닥)은 지운다. 결과 높이 = H - top */
function trunkOf(src, top) {
  const W = src.W, H = src.H - top, d = new Uint8ClampedArray(W * H * 4);
  d.set(src.d.subarray(top * W * 4));
  const op = (x, y) => d[(y * W + x) * 4 + 3] >= 128;
  const comp = new Int32Array(W * H).fill(-1), sizes = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!op(x, y) || comp[y * W + x] >= 0) continue;
    const id = sizes.length, st = [[x, y]]; let n = 0;
    comp[y * W + x] = id;
    while (st.length) {
      const [a, b] = st.pop(); n++;
      for (const [nx, ny] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]])
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && comp[ny * W + nx] < 0 && op(nx, ny)) { comp[ny * W + nx] = id; st.push([nx, ny]); }
    }
    sizes.push(n);
  }
  const keep = sizes.indexOf(Math.max(...sizes));
  for (let i = 0; i < W * H; i++) if (comp[i] !== keep) d[i * 4 + 3] = 0, d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0;
  // 맨 윗줄은 수관에 덮이지만 흔들림(±1px) 때 평평한 절단면이 비치지 않게 어두운 줄기색으로 1줄 눌러 둔다
  return { d, W, H };
}

// ---------------- 2) 수관: 잎 덩어리(보로노이) + 좌상단 광원 + 어두운 외곽선 ----------------
const LEAF = ['#1f3e23', '#416b3d', '#579b4a', '#69c562'].map(rgb), HI = rgb('#a5f58d'), OUT = rgb('#16282a');
/**
 * W×H 수관. 잎 덩어리 원들(둘레=실루엣 홈, 안쪽 격자)을 뒤→앞으로 겹쳐 칠함. strands = 늘어진 이끼 가닥(버드나무형)
 * 결정적(seed). 바깥 1px 투명 여백 유지(필터 번짐·잘림 방지)
 */
function crown(W, H, seed, { lobes = 7, strands = 0, bodyH = H } = {}) {
  const R = rng(seed);
  const cx = W / 2, cy = bodyH * 0.5, ax = W / 2 - 1, ay = bodyH / 2 - 1;
  // 잎 덩어리(원) 목록: 둘레(실루엣 굴곡) + 안쪽 격자(흔들린 위치). 위(뒤)→아래(앞) 순서로 칠한다
  const C = [];
  for (let k = 0; k < lobes; k++) { // 위쪽 반원 + 옆 (171°~369°), 간격을 둬서 실루엣에 홈이 생기게
    const a = Math.PI * (0.94 + (k / (lobes - 1)) * 1.12) + (R() - 0.5) * 0.18;
    const r = W * (0.15 + R() * 0.05);
    const f = k % 2 ? 0.8 : 0.97; // 번갈아 안쪽으로 → 실루엣 굴곡
    C.push([cx + Math.cos(a) * (ax - r - 0.5) * f, cy + Math.sin(a) * (ay - r - 0.5) * f, r]);
  }
  for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3 + (gy === 1); gx++) { // 안쪽
    const n = 3 + (gy === 1);
    C.push([cx + (gx - (n - 1) / 2) * W * 0.22 + (R() - 0.5) * 3, cy + (gy - 0.9) * bodyH * 0.21 + (R() - 0.5) * 2, W * (0.115 + R() * 0.035)]);
  }
  C.push([cx - W * 0.2, bodyH - W * 0.14 - 3, W * 0.14], [cx + W * 0.19, bodyH - W * 0.14 - 3.5, W * 0.14], [cx, bodyH - W * 0.14 - 1.6, W * 0.14]); // 밑단(줄기 윗단을 덮음)
  C.sort((p, q) => p[1] - q[1]);
  const own = new Int16Array(W * H).fill(-1);
  for (let y = 1; y < bodyH - 1; y++) for (let x = 1; x < W - 1; x++)
    for (let i = C.length - 1; i >= 0; i--) { const [a, b, r] = C[i]; if (Math.hypot(x + 0.5 - a, y + 0.5 - b) <= r) { own[y * W + x] = i; break; } }
  const d = new Uint8ClampedArray(W * H * 4);
  const put = (x, y, c) => { const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  const tone = new Int8Array(W * H).fill(-1);
  for (let y = 1; y < bodyH - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = own[y * W + x]; if (i < 0) continue;
    const [a, b, r] = C[i];
    const q = Math.hypot(x + 0.5 - (a - r * 0.35), y + 0.5 - (b - r * 0.4)) / r // 덩어리 안 좌상단 광원(둥근 빛점)
      + ((b - cy) / bodyH) * 0.9 + ((a - cx) / W) * 0.4;                    // 수관 전체: 아래·오른쪽 덩어리일수록 어둡게
    let k = q < 0.3 ? 3 : q < 0.7 ? 2 : q < 1.12 ? 1 : 0; // 숲 수관 타일(어두운 초록)과 어울리게 밝은 톤은 빛점에만
    const below = own[(y + 1) * W + x];
    if (below > i) k = 0;                                                  // 앞 덩어리에 가려지는 접힘 = 그늘 줄
    tone[y * W + x] = k;
  }
  // 외톨이 픽셀 정리
  for (let y = 1; y < bodyH - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (tone[i] < 0) continue;
    const n = [tone[i - 1], tone[i + 1], tone[i - W], tone[i + W]].filter((t) => t >= 0);
    if (n.length && !n.includes(tone[i])) tone[i] = n.sort((a, b) => n.filter((t) => t === b).length - n.filter((t) => t === a).length)[0];
  }
  for (let i = 0; i < W * H; i++) if (tone[i] >= 0) put(i % W, (i / W) | 0, LEAF[tone[i]]);
  // 반짝이는 잎 끝(밝은 톤 덩어리 윗변에만, 드물게)
  for (let y = 2; y < bodyH; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x;
    if (tone[i] === 3 && tone[i - W] >= 0 && tone[i - W] < 3 && hh(seed, x, y) < 0.2) put(x, y, HI);
  }
  // 늘어진 이끼 가닥(수관 밑선에서 아래로)
  if (strands) for (let x = 3; x < W - 3; x++) {
    if (hh(seed, x, 77) > strands) continue;
    let y0 = -1; for (let y = bodyH - 1; y >= 0; y--) if (tone[y * W + x] >= 0) { y0 = y; break; }
    if (y0 < 0) continue;
    const len = 3 + Math.floor(hh(seed, x, 78) * (H - bodyH + 2));
    for (let k = 1; k <= len && y0 + k < H - 1; k++) { put(x, y0 + k, k === len ? LEAF[3] : LEAF[k % 3 === 0 ? 2 : 1]); tone[(y0 + k) * W + x] = 9; }
  }
  // 바깥 1px 외곽선(어두운 청록, 순흑 아님). 가닥(9)은 가늘어 외곽선 없이
  const o = new Uint8ClampedArray(d);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (tone[i] < 0 || tone[i] === 9) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const t = tone[(y + b) * W + x + a]; return x + a < 0 || y + b < 0 || x + a >= W || y + b >= H || t < 0 || t === 9; });
    if (edge) { const j = i * 4; o[j] = OUT[0]; o[j + 1] = OUT[1]; o[j + 2] = OUT[2]; }
  }
  return { d: o, W, H };
}

// ---------------- 3) 보라 테두리 (나무 줄기를 자르기 전에 먼저) 잔여 정리 ----------------
// 대상: 보라가 그림 색이 아닌 환경 소품·건물(보라 지붕 b_lab, 수정·불꽃·제비꽃은 제외)
const FRINGE = /^(pf_(bigtree|hollow|tree2|stump|log|mossrock|fern|sign|slime|berry|mush)|pv_(deadtree|rail|spire|vent|flower|cone|ash|cart|pillar)|pc_(fence|deadtree|bones|grave2|bell|angel|cross)|b_(smithy|inn|bench|board|signpost|lamp|cart|hay|shrine|stall|barrels)|big_tree|rock)\.png$/;
const LIGHT_PURPLE = new Set(['#7a59a1', '#b38ddf']) // 어두운 남보라(#291433·#512f64)는 palette.mjs 외곽선 색이라 둔다;
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const { readdirSync } = await import('node:fs');
let fixedTotal = 0;
for (const f of readdirSync(DIR).filter((f) => FRINGE.test(f))) {
  const img = await load(f), { d, W, H } = img;
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : d[(y * W + x) * 4 + 3] >= 128 ? [d[(y * W + x) * 4], d[(y * W + x) * 4 + 1], d[(y * W + x) * 4 + 2]] : null);
  const isP = (c) => c && LIGHT_PURPLE.has(hex(...c));
  const fix = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = at(x, y);
    if (!isP(c)) continue;
    const n4 = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => at(x + a, y + b));
    if (!n4.some((n) => !n)) continue; // 바깥과 맞닿은 1겹만
    const inner = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([a, b]) => at(x + a, y + b)).filter((n) => n && !isP(n));
    fix.push([x, y, inner.length ? inner.sort((a, b) => lum(a) - lum(b))[0] : null]); // 가장 어두운 이웃 색(=그 그림의 외곽선 톤)으로, 없으면 투명
  }
  for (const [x, y, c] of fix) { const i = (y * W + x) * 4; if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; } else d[i + 3] = 0; }
  if (fix.length) { await save(img, f); fixedTotal += fix.length; console.log('보라 테두리', f, fix.length); }
}
console.log('보라 테두리 정리 합계', fixedTotal);

// [원본 스프라이트, 줄기 시작 행, 출력 이름, 수관 크기, 옵션]
const TREES = [
  ['pf_bigtree.png', 16, 'tr_oak', [46, 34], { lobes: 8 }],
  ['pf_hollow.png', 22, 'tr_hollow', [42, 32], { lobes: 7 }],
  ['pf_tree2.png', 22, 'tr_willow', [44, 38], { lobes: 8, strands: 0.45, bodyH: 30 }],
];
for (const [src, top, name, [cw, ch], opt] of TREES) {
  const t = trunkOf(await load(src), top);
  await save(t, `${name}_trunk.png`);
  const c = crown(cw, ch, name.length * 131 + cw, opt);
  await save(c, `${name}_crown.png`);
  console.log(name, `줄기 ${t.W}x${t.H} · 수관 ${c.W}x${c.H}`);
}


// ---------------- 4) 성당 잔해 코드 도트: ruin_pillar(16×24) · pc_rubble(26×18) ----------------
// 원본 VARCO 크롭은 축소 노이즈로 기둥이 뭉개지고(ruin_pillar) 잔해는 구멍 난 점무늬라 반투명 얼룩처럼 보였다(pc_rubble).
// 같은 크기·바닥 기준을 유지한 채 팔레트 회색 4톤 + 어두운 외곽선 + 좌상단 광원으로 다시 그린다(결정적, 외부 생성 없음)
{
  const G = ['#35373e', '#60646a', '#929498', '#c5c8cd'].map(rgb), OL = rgb('#1e1a2e'), MOSS = ['#416b3d', '#579b4a'].map(rgb);
  for (const c of ['#35373e', '#60646a', '#929498', '#c5c8cd', '#1e1a2e', '#416b3d', '#579b4a']) if (!PAL.has(c)) throw new Error('팔레트에 없는 색: ' + c);
  const blank = (W, H) => ({ W, H, d: new Uint8ClampedArray(W * H * 4) });
  const set = (img, x, y, c) => { if (x < 0 || y < 0 || x >= img.W || y >= img.H) return; const i = (y * img.W + x) * 4; img.d[i] = c[0]; img.d[i + 1] = c[1]; img.d[i + 2] = c[2]; img.d[i + 3] = 255; };
  const op = (img, x, y) => x >= 0 && y >= 0 && x < img.W && y < img.H && img.d[(y * img.W + x) * 4 + 3] > 0;
  const outline = (img) => { // 바깥 1px 외곽선(그림 영역 밖 투명 픽셀 중 4이웃이 칠해진 곳)
    const add = [];
    for (let y = 0; y < img.H; y++) for (let x = 0; x < img.W; x++) if (!op(img, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => op(img, x + a, y + b))) add.push([x, y]);
    for (const [x, y] of add) set(img, x, y, OL);
  };
  /** 깎은 돌덩이: 윗줄·왼줄 밝게, 오른줄·아랫줄 어둡게 */
  const block = (img, x0, y0, w, h, tone = 2) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const k = y === y0 ? Math.min(3, tone + 1) : x === x0 ? Math.min(3, tone + 1) - (y === y0 + h - 1 ? 1 : 0) : x === x0 + w - 1 || y === y0 + h - 1 ? tone - 1 : tone;
      set(img, x, y, G[Math.max(0, k)]);
    }
  };
  // 기둥: 받침(2단) + 세로 홈 기둥몸 + 부러진 윗단 + 이끼 조금
  const pil = blank(16, 24);
  block(pil, 1, 21, 14, 2, 1); block(pil, 2, 19, 12, 2, 2);
  const top = [6, 5, 7, 8, 6, 7, 9, 8]; // x 4~11 부러진 윗선
  for (let x = 4; x < 12; x++) for (let y = top[x - 4]; y < 19; y++) {
    const k = x === 4 ? 3 : x === 5 ? 2 : x === 7 || x === 9 ? 1 : x >= 10 ? 1 : 2; // 왼쪽 빛, 홈 2줄, 오른쪽 그늘
    set(pil, x, y, G[y === top[x - 4] ? Math.min(3, k + 1) : y === 18 ? Math.max(0, k - 1) : k]);
  }
  set(pil, 12, 18, G[0]); set(pil, 3, 18, G[1]); // 받침과 기둥 사이 그늘
  for (const [x, y, m] of [[4, 15, 0], [4, 16, 1], [5, 16, 0], [4, 17, 0], [6, 9, 1], [11, 12, 0]]) set(pil, x, y, MOSS[m]);
  outline(pil);
  await save(pil, 'ruin_pillar.png');
  // 잔해 더미: 뒤 → 앞 순서로 돌덩이 6개 + 부스러기
  const rub = blank(26, 18);
  for (const [x, y, w, h, t] of [[4, 5, 7, 5, 1], [11, 3, 8, 6, 2], [18, 6, 5, 4, 1], [1, 9, 9, 7, 1], [9, 8, 7, 6, 2], [15, 10, 9, 6, 1]]) block(rub, x, y, w, h, t);
  for (const [x, y, k] of [[7, 3, 2], [8, 3, 1], [22, 4, 2], [23, 15, 1], [0, 15, 1], [12, 15, 2], [13, 15, 1]]) set(rub, x, y, G[k]);
  set(rub, 14, 8, MOSS[0]); set(rub, 3, 10, MOSS[1]); set(rub, 4, 10, MOSS[0]);
  outline(rub);
  await save(rub, 'pc_rubble.png');
  console.log('성당 잔해 코드 도트 ruin_pillar 16x24 · pc_rubble 26x18');
}
