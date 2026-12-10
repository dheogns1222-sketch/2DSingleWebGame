// 스프라이트 공용 팔레트 양자화 + 면 정리 + 외곽선 통일 (derive.mjs 다음 단계)
//   node tools/palette.mjs            assets/sprites 의 대상 PNG를 tools/palette.json 팔레트로 정리(제자리)
//   node tools/palette.mjs --derive   현재 스프라이트에서 마스터 팔레트를 다시 뽑아 tools/palette.json 저장
//   node tools/palette.mjs --force    이미 팔레트 안에 있는 파일도 다시 처리
//   node tools/palette.mjs a.png b.png  지정 파일만
//   node tools/palette.mjs --src <폴더> --force   다른 폴더의 원본에서 다시 생성
// 단계: 이진 알파·크로마키 잔여/티끌 제거 → 시그마(가장자리 보존) 평활 → OKLab 최근접 양자화(디더링 없음)
//       → 작은 저대비 조각 병합(2~4톤 면) → 외곽선 없는 그림에만 바깥 1px 어두운 색조 외곽선(순흑 없음, 좌상단 광원)
// 재현성: 팔레트는 palette.json 고정, 난수 없음. 멱등성: 모든 색이 이미 팔레트 안이면 건너뜀(=처리 결과).
import sharp from 'sharp';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = join(HERE, '../assets/sprites');
const PAL_FILE = join(HERE, 'palette.json');
const args = process.argv.slice(2);
const DERIVE = args.includes('--derive'), FORCE = args.includes('--force');
// --src <폴더>: 원본을 다른 폴더에서 읽어 assets/sprites 에 씀(비교·재생성용, 기본은 제자리)
const si = args.indexOf('--src'), SRC = si >= 0 ? args[si + 1] : null;
const only = args.filter((a, i) => !a.startsWith('--') && !(si >= 0 && i === si + 1));

// 대상: 타일(맵 담당)·컷신 일러스트·6px 환경 입자·대화 초상화(UI 일러스트, 화면 도트 단위와 별개)는 제외
const SKIP = /^(tiles|cine_|amb_|por_)/;
// 외곽선을 새로 칠하지 않는 것: 아이콘(UI 칸 안), 빛 덩어리(유령·도깨비불·불꽃)
const NO_OUTLINE = /^(icon_|wisp|ghost|pc_flame|portal|crack)/;
// 안쪽 구멍 메우기(테두리와 이어지지 않은 투명 영역): 건물·캐릭터(b_·pl_·npc_)는 크기와 상관없이 전부, 나머지는 HOLE_MAX 칸 이하만.
// 일부러 뚫린 것(고리·창살·사슬·울타리·레일·덩굴·포탈·이펙트·고리형/소용돌이 아이콘, 우물·가판대 기둥 사이·수레바퀴 살)은 그대로 둔다.
const HOLE_ALL = /^(b_|pl_|npc_)/, HOLE_MAX = 4;
const HOLE_KEEP = /^(b_well|b_stall|b_cart|well|cage|vine|portal|gate|crack|wisp|ghost|pc_flame|pc_bell|pc_fence|pv_rail|pf_ring|skeleton|pc_bones|pc_deadtree|amb_)|ring|chain|fence|rail|^icon_(rune_circle|time_stop|rewind|soul_drain|mana_shield|frost_armor|mana_cycle|recall|earth_ward|heal_mist|life_grove|spore_core|blessing)/;

// ---------- 색 공간 (sRGB ↔ OKLab) ----------
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const LIN = Float64Array.from({ length: 256 }, (_, i) => lin(i));
function oklab(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function rgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const f = (x) => { x = Math.max(0, Math.min(1, x)); x = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; return Math.round(x * 255); };
  return [f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
// 크로마키 배경(마젠타) 잔여 판정: 거의 순수한 마젠타(#ff00ff 근처)만. 보라 망토·모자·지붕·자주 물약 같은
// 그림 색(#814092·#843996·#b90089 등)은 절대 키가 아님 — 예전 넓은 규칙(r>110·b>90·r-g>60)이 이것들을 지워 구멍을 냈다.
const isKey = (r, g, b) => r >= 200 && b >= 200 && g <= 60 && Math.abs(r - b) <= 50;
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const unhex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const targets = () => (only.length ? only.map((f) => basename(f)) : readdirSync(SRC || DIR).filter((f) => f.endsWith('.png') && !SKIP.test(f))).sort();

async function load(f) {
  const { data, info } = await sharp(join(SRC || DIR, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, W: info.width, H: info.height };
}

// ---------- 마스터 팔레트 추출 (--derive) ----------
// 색조 계열별 램프: 표본(스프라이트마다 최대 1500, 고정 간격)을 OKLCh 색조 계열로 나누고,
// 계열마다 비중에 맞는 톤 수(3~7)를 OKLab k-means(명도순 결정적 초기값)로 뽑는다 → 피부·회색·각 색조가 모두 램프로 남음.
// 크로마키(마젠타) 잔여는 표본에서 뺀다. 순흑 금지: 가장 어두운 톤은 L≥0.2, 남보라 쪽.
const FAMILIES = [
  ['gray', (L, C) => C < 0.03],
  ['skin', (L, C, h) => h >= 30 && h < 80 && C < 0.1 && L >= 0.62],
  ['brown', (L, C, h) => h >= 25 && h < 85 && L < 0.62 && C < 0.14],
  ['red', (L, C, h) => h < 40 || h >= 345],
  ['orange', (L, C, h) => h >= 40 && h < 75],
  ['yellow', (L, C, h) => h >= 75 && h < 115],
  ['green', (L, C, h) => h >= 115 && h < 170],
  ['teal', (L, C, h) => h >= 170 && h < 225],
  ['blue', (L, C, h) => h >= 225 && h < 285],
  ['purple', (L, C, h) => h >= 285 && h < 345],
];
const lch = ([L, a, b]) => [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
async function derive() {
  const fam = FAMILIES.map(() => []);
  for (const f of targets()) {
    const { data, W, H } = await load(f);
    const n = W * H, step = Math.max(1, Math.floor(n / 1500));
    for (let i = 0; i < n; i += step) {
      if (data[i * 4 + 3] < 128 || isKey(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) continue;
      const p = oklab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), [L, C, h] = lch(p);
      if (L < 0.16) continue; // 외곽선 검정은 고정 어두운 색이 맡음
      fam[FAMILIES.findIndex(([, t]) => t(L, C, h))].push(p);
    }
  }
  // 고정색: 어두운 외곽선 3 + 마젠타 램프 4(마력 영약·되감기 등 자홍 아이콘용). 마젠타는 크로마키 판정(isKey) 근처라
  // 표본에서 빠져 k-means로는 다시 안 나온다 → 재추출해도 사라지지 않게 여기서 고정
  const MAGENTA = ['#5c0a48', '#a01078', '#e01896', '#f080c8'];
  const fixed = ['#1e1a2e', '#2e1f1c', '#16282a'].map((h) => oklab(...unhex(h))); // 마젠타는 OKLab 왕복 오차 없이 아래에서 hex 그대로 넣는다
  // 계열별 톤 수(합 45 + 고정 7 = 52). 숲·마을이 많아 녹색·갈색·회색에 더, 피부는 캐릭터 판독용 4톤
  const TONES = { gray: 6, skin: 4, brown: 6, red: 4, orange: 3, yellow: 3, green: 5, teal: 4, blue: 5, purple: 5 };
  const out = [...fixed];
  fam.forEach((pts, fi) => {
    const name = FAMILIES[fi][0], K = TONES[name];
    const s = [...pts].sort((p, q) => p[0] - q[0]), q = (t) => s[Math.min(s.length - 1, Math.floor(t * s.length))][0];
    const lo = q(0.03), hi = q(0.985);
    // 초기값: 명도 구간을 고르게(하이라이트·그림자 톤이 밀도에 묻히지 않게) → 회색은 그대로, 유채색은 k-means 6회로 색조 보정
    const near = (L) => { let m = [0, 0, 0], n = 0; for (const p of pts) if (Math.abs(p[0] - L) < 0.035) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; n++; } return n ? m.map((v) => v / n) : [L, 0, 0]; };
    const C = Array.from({ length: K }, (_, k) => near(lo + ((hi - lo) * k) / (K - 1)));
    for (let it = 0; it < (name === 'gray' ? 0 : 6); it++) {
      const S = C.map(() => [0, 0, 0, 0]);
      for (const p of pts) { let bi = 0, bd = 1e9; for (let k = 0; k < K; k++) { const d = d2(p, C[k]); if (d < bd) { bd = d; bi = k; } } S[bi][0] += p[0]; S[bi][1] += p[1]; S[bi][2] += p[2]; S[bi][3]++; }
      for (let k = 0; k < K; k++) if (S[k][3]) C[k] = [S[k][0] / S[k][3], S[k][1] / S[k][3], S[k][2] / S[k][3]];
    }
    if (name === 'gray') for (const c of C) { c[1] = c[1] * 0.5; c[2] = c[2] * 0.5 - 0.006; } // 회색은 살짝 차가운 중성
    for (const c of C) out.push(c[0] < 0.2 ? [0.2, c[1] * 0.6 + 0.01, c[2] * 0.6 - 0.025] : c);
    console.log(name, K, `(${pts.length})`, C.map((c) => hex(rgb(c))).join(' '));
  });
  const uniq = [...new Set([...out.map(rgb).map(hex), ...MAGENTA])].sort((a, b) => oklab(...unhex(a))[0] - oklab(...unhex(b))[0]);
  writeFileSync(PAL_FILE, JSON.stringify({ note: 'tools/palette.mjs --derive 로 생성(마젠타 램프 4색 고정 포함). 스프라이트 공용 마스터 팔레트(타일 제외), 색조 계열별 램프', colors: uniq }, null, 1) + '\n');
  console.log(`palette.json ${uniq.length}색`);
}

// ---------- 스프라이트 정리 ----------
function process1(f, data, W, H, PAL, PLAB, palSet) {
  const N = W * H, A = new Uint8Array(N), LAB = new Array(N);
  for (let i = 0; i < N; i++) { A[i] = data[i * 4 + 3] >= 128 ? 1 : 0; if (A[i]) LAB[i] = oklab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); }
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x);
  // 0) 크로마키 잔여 제거: 바깥 투명 영역(그림 테두리에서 이어진 투명)에 맞닿은 마젠타 키 점에서 시작해
  //    이어진 키 점만 투명으로. 그림 속(바깥과 안 닿는) 마젠타나 키가 아닌 색은 건드리지 않음
  { const out = new Uint8Array(N), q = [];
    for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const i = y * W + x; if (!A[i] && !out[i]) { out[i] = 1; q.push(i); } }
    for (let y = 0; y < H; y++) for (const x of [0, W - 1]) { const i = y * W + x; if (!A[i] && !out[i]) { out[i] = 1; q.push(i); } }
    for (let k = 0; k < q.length; k++) { const p = q[k], x = p % W, y = (p / W) | 0; for (const j of [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]) if (j >= 0 && !A[j] && !out[j]) { out[j] = 1; q.push(j); } }
    const key = (i) => isKey(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), kq = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (A[i] && key(i) && [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((j) => j < 0 || out[j])) { A[i] = 0; kq.push(i); } }
    for (let k = 0; k < kq.length; k++) { const p = kq[k], x = p % W, y = (p / W) | 0; for (const j of [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]) if (j >= 0 && A[j] && key(j)) { A[j] = 0; kq.push(j); } }
  }
  // 몸통에서 떨어진 1~2px 티끌(배경 번짐) 제거: 마젠타 번짐색(키와 섞인 분홍·자주, 아래 isBleed)인 조각만.
  //   불꽃 튐·얼음 조각·반짝임 같은 일부러 그린 점은 유지(예전엔 색 구분 없이 지워 그림 점이 사라졌다)
  const isBleed = (i) => { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; return r >= 170 && b >= 170 && g <= 90; };
  { const seen = new Uint8Array(N);
    for (let i = 0; i < N; i++) { if (!A[i] || seen[i]) continue; const list = [i]; seen[i] = 1;
      for (let q = 0; q < list.length; q++) { const p = list[q], x = p % W, y = (p / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = at(x + dx, y + dy); if (j >= 0 && A[j] && !seen[j]) { seen[j] = 1; list.push(j); } } }
      if (list.length <= 2 && N > 64 && list.every(isBleed)) for (const p of list) A[p] = 0; } }
  // 1) 시그마 필터: 3x3 안에서 색 차가 작은 이웃만 평균 → 축소 노이즈는 눌리고 외곽선·눈 같은 고대비는 유지
  const T2 = 0.07 ** 2, SM = new Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!A[i]) continue;
    const c = LAB[i]; let s0 = 0, s1 = 0, s2 = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = at(x + dx, y + dy); if (j < 0 || !A[j] || d2(LAB[j], c) > T2) continue; s0 += LAB[j][0]; s1 += LAB[j][1]; s2 += LAB[j][2]; n++; }
    SM[i] = [s0 / n, s1 / n, s2 / n];
  }
  // 2) 최근접 양자화 (디더링 없음)
  const near = (c) => { let bi = 0, bd = 1e9; for (let k = 0; k < PLAB.length; k++) { const P = PLAB[k], d = (c[0] - P[0]) ** 2 + 2 * ((c[1] - P[1]) ** 2 + (c[2] - P[2]) ** 2); if (d < bd) { bd = d; bi = k; } } return bi; };
  const IX = new Int16Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (A[i]) IX[i] = near(SM[i]);
  // 2-1) 안쪽 구멍 메우기: 테두리와 4연결로 이어지지 않은 투명 영역을 바깥 고리부터 한 겹씩, 8이웃 불투명 색의 최빈값(팔레트 번호)으로 채움
  //      (외곽선을 그린 뒤 새로 갇힌 칸도 있어 4) 다음에 한 번 더)
  const fillHoles = () => {
    if (HOLE_KEEP.test(f)) return;
    const out = new Uint8Array(N), q = [];
    for (let i = 0; i < N; i++) { const x = i % W, y = (i / W) | 0; if (IX[i] < 0 && (x === 0 || y === 0 || x === W - 1 || y === H - 1)) { out[i] = 1; q.push(i); } }
    for (let k = 0; k < q.length; k++) { const p = q[k], x = p % W, y = (p / W) | 0; for (const j of [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]) if (j >= 0 && IX[j] < 0 && !out[j]) { out[j] = 1; q.push(j); } }
    const seen = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0++) {
      if (IX[s0] >= 0 || out[s0] || seen[s0]) continue;
      const reg = [s0]; seen[s0] = 1;
      for (let k = 0; k < reg.length; k++) { const p = reg[k], x = p % W, y = (p / W) | 0; for (const j of [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]) if (j >= 0 && IX[j] < 0 && !seen[j]) { seen[j] = 1; reg.push(j); } }
      if (!HOLE_ALL.test(f) && reg.length > HOLE_MAX) continue;
      let left = reg;
      while (left.length) {
        const fill = [];
        for (const p of left) {
          const x = p % W, y = (p / W) | 0, cnt = new Map();
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = at(x + dx, y + dy); if (j >= 0 && IX[j] >= 0) cnt.set(IX[j], (cnt.get(IX[j]) || 0) + (dx && dy ? 1 : 2)); }
          let bi = -1, bn = 0; for (const [k, n] of cnt) if (n > bn || (n === bn && k < bi)) { bn = n; bi = k; }
          if (bi >= 0) fill.push([p, bi]);
        }
        if (!fill.length) break;
        for (const [p, k] of fill) { IX[p] = k; A[p] = 1; }
        left = left.filter((p) => IX[p] < 0);
      }
    }
  };
  fillHoles();
  // 3) 작은 저대비 조각 병합: 4연결 같은 색 조각이 작으면(≤maxR) 가장 길게 맞닿은 이웃 색으로. 대비 큰 점(눈·하이라이트)은 보존
  const maxR = Math.max(W, H) >= 40 ? 3 : 2, MERGE2 = 0.13 ** 2;
  for (let pass = 0; pass < 8; pass++) {
    const comp = new Int32Array(N).fill(-1), comps = [];
    for (let i = 0; i < N; i++) {
      if (IX[i] < 0 || comp[i] >= 0) continue;
      const id = comps.length, list = [i]; comp[i] = id;
      for (let q = 0; q < list.length; q++) { const p = list[q], x = p % W, y = (p / W) | 0; for (const j of [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]) if (j >= 0 && comp[j] < 0 && IX[j] === IX[i]) { comp[j] = id; list.push(j); } }
      comps.push(list);
    }
    let changed = 0;
    for (const list of comps) {
      if (list.length > maxR) continue;
      const me = IX[list[0]], border = new Map();
      for (const p of list) { const x = p % W, y = (p / W) | 0; for (const j of [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]) if (j >= 0 && IX[j] >= 0 && IX[j] !== me) border.set(IX[j], (border.get(IX[j]) || 0) + 1); }
      let best = -1, bs = -1;
      for (const [k, n] of border) { const s = n - d2(PLAB[k], PLAB[me]) * 20; if (d2(PLAB[k], PLAB[me]) < MERGE2 && s > bs) { bs = s; best = k; } }
      if (best >= 0) { for (const p of list) IX[p] = best; changed++; }
    }
    if (!changed) break;
  }
  // 4) 외곽선 통일: 이미 어두운 테두리가 있는 그림(가장자리 55%↑가 어두움)은 그대로 두고(순흑은 위 양자화로 어두운 색조가 됨),
  //    테두리가 없는 그림만 바깥 투명 칸에 1px 외곽선을 더한다(속 픽셀·하이라이트 보존). 색 = 맞닿은 색의 어두운 색조(순흑 아님),
  //    위·왼쪽 면은 한 단 밝게, 아래·오른쪽 면은 더 어둡게 = 좌상단 광원. 3칸 이상 두께인 곳에만(가는 뼈·연기·실선 제외, 1칸 틈은 메우지 않음), 4방향만(모서리 열림).
  if (!NO_OUTLINE.test(f)) {
    const DARK = PLAB.map((c, k) => k).filter((k) => PLAB[k][0] < 0.36);
    const pick = (c, Lt) => { // 색조 유지 + 채도 낮춤 + 살짝 남보라로 이동한 목표에 가장 가까운 어두운 팔레트 색
      const t = [Lt, c[1] * 0.55 + 0.004, c[2] * 0.55 - 0.012]; let bi = DARK[0], bd = 1e9;
      for (const k of DARK) { const d = d2(t, PLAB[k]); if (d < bd) { bd = d; bi = k; } } return bi;
    };
    const src = IX.slice();
    const solid = (x, y) => { const j = at(x, y); return j >= 0 && src[j] >= 0; };
    let edge = 0, dark = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (src[i] < 0) continue;
      if (solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1)) continue;
      edge++; if (PLAB[src[i]][0] < 0.36) dark++;
    }
    if (edge && dark / edge < 0.55) {
      // [dx, dy, 밝기]: 투명 칸에서 본 불투명 이웃 방향. 이웃이 아래/오른쪽 = 도형의 위/왼쪽 면
      const DIRS = [[0, 1, 0.27], [1, 0, 0.27], [0, -1, 0.2], [-1, 0, 0.2]];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (src[y * W + x] >= 0) continue;
        for (const [dx, dy, Lt] of DIRS) {
          if (!solid(x + dx, y + dy) || !solid(x + 2 * dx, y + 2 * dy) || !solid(x + 3 * dx, y + 3 * dy) || solid(x - dx, y - dy)) continue;
          IX[y * W + x] = pick(PLAB[src[at(x + dx, y + dy)]], Lt);
          break;
        }
      }
    }
  }
  fillHoles();
  const out = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) if (IX[i] >= 0) { const p = PAL[IX[i]]; out[i * 4] = p[0]; out[i * 4 + 1] = p[1]; out[i * 4 + 2] = p[2]; out[i * 4 + 3] = 255; }
  return out;
}

async function main() {
  if (DERIVE) return derive();
  if (!existsSync(PAL_FILE)) throw new Error('tools/palette.json 없음 → node tools/palette.mjs --derive');
  const PAL = JSON.parse(readFileSync(PAL_FILE, 'utf8')).colors.map(unhex);
  const PLAB = PAL.map((c) => oklab(...c)), palSet = new Set(PAL.map(hex));
  let done = 0, skip = 0;
  for (const f of targets()) {
    if (SKIP.test(f)) continue;
    const { data, W, H } = await load(f);
    let inPal = true;
    for (let i = 0; i < W * H && inPal; i++) { const a = data[i * 4 + 3]; if (a > 0 && (a < 255 || !palSet.has(hex([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]])))) inPal = false; }
    if (inPal && !FORCE) { skip++; continue; }
    const out = process1(f, data, W, H, PAL, PLAB, palSet);
    await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(DIR, f));
    done++;
  }
  console.log(`palette: ${done}장 정리, ${skip}장 이미 팔레트(건너뜀) · ${PAL.length}색`);
}
await main();
