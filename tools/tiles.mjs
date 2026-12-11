// 타일 아틀라스 생성 → assets/sprites/tiles.png(던전 legacy, 19칸×2행) · tiles_<theme>.png(16칸×2행)
//   node tools/tiles.mjs            (TILE_OUT=<폴더> 로 다른 곳에 출력 가능)
// 원칙 (hq-pixel-pipeline):
//  - 바닥·길·벽·물·용암은 지역 팔레트(주색 3톤 + 그림자/하이라이트)로 절차 생성 → 픽셀 노이즈 대신 2~4톤 덩어리 셰이딩
//  - 노이즈는 16px 주기(이음매 없음). 변형 타일은 바깥 2px 테두리를 기본 타일과 똑같이 고정 → 어떤 변형끼리 붙어도 이음매 없음
//  - 구조물(다리·울타리·나무·아치 등)은 VARCO 원본 크롭을 k-means 6색으로 양자화 + 외톨이 픽셀 정리
//  - 1행 = 기존 인덱스 그대로(세이브·맵 호환), 2행 = 변형·디테일·벽윗면 (src/maps/index.js THEMES와 같은 번호)
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.TILE_OUT || join(ROOT, 'assets/sprites');
const S = 16;

// ---------------- 픽셀 버퍼·난수 ----------------
const newT = () => new Uint8ClampedArray(S * S * 4);
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const P = (arr) => arr.map(rgb);
const wrap = (v) => ((v % S) + S) % S;
const put = (t, x, y, c) => { const i = (wrap(y) * S + wrap(x)) * 4; t[i] = c[0]; t[i + 1] = c[1]; t[i + 2] = c[2]; t[i + 3] = 255; };
const putIn = (t, x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) put(t, x, y, c); };
const getc = (t, x, y) => { const i = (wrap(y) * S + wrap(x)) * 4; return [t[i], t[i + 1], t[i + 2]]; };
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const flipY = (t) => { const o = newT(); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(o, x, S - 1 - y, getc(t, x, y)); return o; };
const flipX = (t) => { const o = newT(); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(o, S - 1 - x, y, getc(t, x, y)); return o; };
const rot90 = (t) => { const o = newT(); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(o, S - 1 - y, x, getc(t, x, y)); return o; };
/** 결정적 해시 0~1 */
const hh = (...a) => {
  let h = 2166136261;
  for (const v of a) { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const rng = (seed) => { let i = 0; return () => hh(seed, i++); };
/** 16px 주기 값 노이즈. cx·cy = 격자 칸 크기(16의 약수) */
function vnoise(seed, x, y, cx, cy = cx) {
  const nx = S / cx, ny = S / cy, fx = x / cx, fy = y / cy, ix = Math.floor(fx), iy = Math.floor(fy);
  const sx = fx - ix, sy = fy - iy, u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy);
  const L = (i, j) => hh(seed, ((i % nx) + nx) % nx, ((j % ny) + ny) % ny);
  const a = L(ix, iy), b = L(ix + 1, iy), c = L(ix, iy + 1), d = L(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const OCT = [[4, 4, 0.6], [2, 2, 0.4]]; // 덩어리 2~4px (8px 격자는 16px 반복이 눈에 띄어 뺐다)
const field = (seed, oct = OCT) => {
  const f = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) f[y * S + x] = oct.reduce((s, [cx, cy, w], k) => s + w * vnoise(seed + k * 101, x + 0.5, y + 0.5, cx, cy), 0);
  return f;
};
const ringM = (x, y) => Math.min(x, S - 1 - x, y, S - 1 - y);
/** 테두리 2px는 base 그대로, 안쪽으로 갈수록 alt */
const lockRing = (base, alt) => base.map((v, i) => { const w = Math.min(1, Math.max(0, (ringM(i % S, (i / S) | 0) - 1) / 3)); return v * (1 - w) + alt[i] * w; });
const quantiles = (f, qs) => { const s = [...f].sort((a, b) => a - b); return qs.map((q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]); };
const toneOf = (v, th) => { let k = 0; while (k < th.length && v > th[k]) k++; return k; };

// ---------------- 유기 재질(풀·흙·돌바닥): base + 테두리 고정 변형 + 디테일 ----------------
/**
 * spec: { pal:[어두운 그림자, 톤1, 톤2, 톤3, 하이라이트], seed, qs:[톤 경계 분위수], oct?, feat?(t,R,P,kind) 장식 }
 * 반환: make(kind, vseed) → 타일. kind: 'base' | 'var' | 'detail' | 'cluster'
 */
function organic(spec) {
  const pal = P(spec.pal);
  const base = field(spec.seed, spec.oct);
  const th = quantiles(base, spec.qs || [0.1, 0.9]); // 대부분 중간 톤 + 드문 어두운/밝은 덩어리 → 16px 반복이 덜 보임
  return (kind = 'base', vseed = 0) => {
    const f = kind === 'base' ? base : lockRing(base, field(spec.seed + 977 * (vseed + 1), spec.oct));
    const tone = Array.from(f, (v) => toneOf(v, th));
    // edgeMid: 바깥 1px를 중간 톤으로 고정 → 이 타일을 뒤집거나 돌려 섞어도 이음매가 없다(화산 바닥 "ㄴ" 홈 반복 깨기, 2026-12-10)
    if (spec.edgeMid) for (let i = 0; i < S * S; i++) if (ringM(i % S, (i / S) | 0) === 0) tone[i] = 1;
    // 외톨이 픽셀 정리(테두리 2px 제외 → 변형끼리 이음매 유지)
    for (let pass = 0; pass < 2; pass++) for (let y = 2; y < S - 2; y++) for (let x = 2; x < S - 2; x++) {
      const i = y * S + x, n = [tone[i - 1], tone[i + 1], tone[i - S], tone[i + S]];
      if (!n.includes(tone[i])) { const c = {}; n.forEach((v) => (c[v] = (c[v] || 0) + 1)); tone[i] = +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }
    }
    const t = newT();
    for (let i = 0; i < S * S; i++) put(t, i % S, (i / S) | 0, pal[1 + tone[i]]);
    if (spec.feat) spec.feat(t, rng(spec.seed * 31 + vseed * 7 + kind.length), pal, kind, vseed);
    return t;
  };
}
// 장식 조각(안쪽 3~12 범위에만 찍어 테두리 고정을 깨지 않는다)
const inner = (R) => 3 + Math.floor(R() * 10);
const tuft = (t, x, y, p) => { put(t, x, y - 1, p[4]); put(t, x - 1, y, p[3]); put(t, x + 1, y, p[3]); put(t, x, y, p[3]); put(t, x - 1, y + 1, p[1]); put(t, x, y + 1, p[1]); put(t, x + 1, y + 1, p[1]); };
const blade = (t, x, y, p) => { put(t, x, y, p[4]); put(t, x, y + 1, p[3]); };
const pebble = (t, x, y, p, big) => {
  put(t, x, y, p[4]); put(t, x + 1, y, p[3]);
  if (big) { put(t, x, y + 1, p[3]); put(t, x + 1, y + 1, p[2]); put(t, x, y + 2, p[0]); put(t, x + 1, y + 2, p[0]); put(t, x + 2, y + 1, p[0]); }
  else { put(t, x, y + 1, p[0]); put(t, x + 1, y + 1, p[0]); }
};
const flower = (t, x, y, c, p) => { put(t, x, y, c); put(t, x, y + 1, p[1]); };
const bigFlower = (t, x, y, c, mid, p) => { put(t, x - 1, y, c); put(t, x + 1, y, c); put(t, x, y - 1, c); put(t, x, y + 1, c); put(t, x, y, mid); put(t, x, y + 2, p[0]); };
const crack = (t, x, y, len, c, R, hl) => {
  for (let k = 0; k < len; k++) {
    put(t, x, y, c); if (hl) put(t, x + 1, y, hl);
    if (R() < 0.5) x += R() < 0.5 ? -1 : 1; else y += 1;
    x = Math.max(2, Math.min(13, x)); y = Math.max(2, Math.min(13, y));
  }
};

// ---------------- 구조 재질 ----------------
/** 잎 덩어리(산울타리 윗면/앞면). front = 아래쪽 어둡게 + 바닥선 */
function leaves(pals, seed, front = false, flowers = null, { nx = 3, ny = 4, sx = 5.33, sy = 4, r = 2.6, rv = 1.2, jx = 3, half = 2.6, jy = 2.5, soft = false } = {}) {
  const p = P(pals), R = rng(seed);
  const C = []; // 주기 배치 잎 덩어리 중심 (nx×ny 격자, 줄마다 반 칸 엇갈림)
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) C.push([gx * sx + R() * jx + (gy % 2) * half, gy * sy + R() * jy, r + R() * rv]);
  const t = newT();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let best = 1e9, second = 1e9, bc = null;
    for (const c of C) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const d = Math.hypot(x + 0.5 - (c[0] + ox), y + 0.5 - (c[1] + oy)) / c[2];
      if (d < best) { second = best; best = d; bc = [c[0] + ox, c[1] + oy, c[2]]; } else if (d < second) second = d;
    }
    const s = (-(x + 0.5 - bc[0]) * 0.55 - (y + 0.5 - bc[1]) * 0.8) / bc[2]; // 좌상단 광원
    let k = second - best < 0.18 && !(soft && s > -0.1) ? 0 : s > 0.55 ? 3 : s > 0.05 ? 2 : s > -0.5 ? 1 : 0;
    if (k === 0 && second - best >= 0.18) k = 1;
    if (second - best < 0.08) k = soft && s > -0.1 ? Math.max(k, 1) : -1; // 덩어리 사이 깊은 틈(soft: 빛 받는 쪽 틈은 지워 잎이 이어져 보이게)
    if (front) { if (y >= 12) k = Math.min(k, y >= 14 ? -1 : 1); else if (y >= 10) k = Math.min(k, 2); }
    put(t, x, y, p[Math.max(0, k + 1)]);
  }
  if (front) for (let x = 0; x < S; x++) put(t, x, 15, p[0]);
  if (flowers) for (let k = 0; k < 4; k++) { const x = Math.floor(R() * 14) + 1, y = 2 + Math.floor(R() * 8); put(t, x, y, rgb(flowers[k % flowers.length])); }
  // 반짝 잎 끝 몇 개
  for (let k = 0; k < 5; k++) { const x = Math.floor(R() * S), y = Math.floor(R() * (front ? 10 : S)); if (same(getc(t, x, y), p[3])) put(t, x, y, p[4]); }
  return t;
}
/** 숲 수관(벽 윗면): 큰 잎 덩어리(2×3) — VARCO 크롭(공 모양 덤불 + 칸 모서리 풀·줄기 조각)이 격자처럼 반복되던 것을 대체 */
const CANOPY = { nx: 2, ny: 2, sx: 8, sy: 8, r: 4.6, rv: 1.6, jx: 3, half: 4, jy: 3, soft: true };
const canopy = (seed) => leaves(PAL.canopy, seed, false, null, CANOPY);
/**
 * 숲 가장자리(벽 앞면, 아래가 바닥인 줄): 위 = 수관 밑단(물결 모양 + 어두운 밑선), 가운데 = 숲속 그늘 + 줄기,
 * 아래 2줄 = 뿌리·풀잎(바닥 풀과 이어짐). 예전 = 칸 전체가 나무껍질 + 양옆 순흑 줄(울타리 기둥처럼 보임)
 * trunks: [[x0, 폭], ...] (줄기는 칸 안쪽에만 → 가로로 이어 붙여도 끊긴 줄기 없음)
 */
function forestEdge(seed, trunks, opt = {}) {
  const can = canopy(seed), p = P(PAL.canopy), bark = P(PAL.bark), g = P(PAL.forestGrass), dk = P(PAL.understory), t = newT();
  const edge = (x) => 6 + Math.round(1.4 * Math.sin((2 * Math.PI * (x + seed)) / 8) + 0.9 * Math.sin((2 * Math.PI * x) / 16 + seed)); // 16px 주기
  const trunkAt = (x, y) => {
    for (const [x0, w] of trunks) {
      const fl = y >= 13 ? y - 12 : 0; // 뿌리 퍼짐
      if (x >= x0 - fl && x < x0 + w + fl) return { rel: x - x0, w, root: fl > 0 && (x < x0 || x >= x0 + w) };
    }
    return null;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const e = edge(x);
    if (y < e - 1) { put(t, x, y, getc(can, x, y)); continue; }
    if (y === e - 1) { put(t, x, y, p[0]); continue; } // 수관 밑선
    const tr = trunkAt(x, y);
    if (tr) {
      let k = tr.root ? 0 : tr.rel <= 0 ? 3 : tr.rel >= tr.w - 1 ? 1 : 2; // 좌상단 광원: 왼쪽 밝게
      if (y <= e + 1) k = Math.min(k, 1); // 수관 그늘
      if (!tr.root && k > 1 && hh(seed, x, y) < 0.18) k--; // 껍질 결
      put(t, x, y, bark[k]);
      continue;
    }
    put(t, x, y, y <= e + 1 ? dk[0] : dk[1]);
  }
  // 바닥과 맞닿는 풀잎(줄기 사이)
  for (let x = 0; x < S; x++) {
    if (trunkAt(x, 15)) { put(t, x, 15, bark[0]); continue; }
    put(t, x, 15, hh(seed, x, 15) < 0.75 ? g[1] : g[2]);
    if (!trunkAt(x, 14) && hh(seed, x, 14) < 0.4) put(t, x, 14, g[hh(seed, x, 3) < 0.5 ? 1 : 2]);
    if (!trunkAt(x, 13) && hh(seed, x, 13) < 0.12) put(t, x, 13, g[1]);
  }
  if (opt.mush) { const [mx, my] = opt.mush, m = P(['#6b4a2c', '#8a6438', '#c9b27a']); put(t, mx, my, m[2]); put(t, mx + 1, my, m[2]); put(t, mx, my + 1, m[0]); put(t, mx + 1, my + 1, m[1]); }
  return t;
}
/** 판자 다리: 세로 판자 4장(4px) + 판자마다 다른 이음매 높이·못. 가로·세로 어느 방향으로 이어도 이음매 없음 */
function planks(pals, seed) {
  const p = P(pals), t = newT();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const b = x >> 2, bx = x & 3, joint = Math.floor(hh(seed, b) * 16);
    const tone = 1 + Math.floor(hh(seed, b, 1) * 2.99); // 1~3
    let k = bx === 3 ? 0 : bx === 0 ? Math.min(4, tone + 1) : tone;
    if (y === joint && bx !== 3) k = 0; else if (y === (joint + 1) % S && bx !== 3) k = Math.min(4, tone + 1);
    if (bx === 1 && (y === (joint + 3) % S || y === (joint + 12) % S) && hh(seed, b, 2) < 0.8) k = 0; // 못
    put(t, x, y, p[k]);
  }
  return t;
}
/** 바닥 판자(던전 판자 구역): 가로 판자 4장(4px) + 판자마다 다른 세로 이음매 · 대비 낮게(톤 2단 + 이음매 1단). 세로 결·밝은 줄은 울타리처럼 읽혔다(2026-12-10 재감사) */
function floorPlanks(pals, seed) {
  const p = P(pals), t = newT();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const b = y >> 2, by = y & 3, joint = Math.floor(hh(seed, b) * 16), tone = 1 + (hh(seed, b, 1) < 0.5 ? 0 : 1);
    let k = by === 3 ? 0 : by === 0 ? tone + 1 : tone;
    if (x === joint && by !== 3) k = 0;
    else if (by === 1 && (x === (joint + 2) % S) && hh(seed, b, 2) < 0.6) k = 0; // 못
    else if (by === 2 && hh(seed, b, x + 9) < 0.12) k = tone === 1 ? 2 : 1; // 결 점
    put(t, x, y, p[k]);
  }
  return t;
}
/** 던전 울타리: 바닥 타일 복사 + 기둥 2개·가로대 2줄(PAL.wood 3단) + 발치 그림자 1px */
function fenceOn(base) {
  const t = new Uint8ClampedArray(base), w = P(PAL.wood), ink = P(['#1a100a'])[0];
  for (let x = 0; x < S; x++) for (const [y, k] of [[5, 2], [6, 1], [7, 0], [10, 2], [11, 1], [12, 0]]) put(t, x, y, w[k]);
  for (const px of [3, 12]) for (let y = 2; y < 15; y++) { put(t, px - 1, y, w[0]); put(t, px, y, w[2]); put(t, px + 1, y, w[1]); put(t, px + 2, y, ink); }
  for (const px of [3, 12]) { put(t, px, 2, w[2]); put(t, px + 1, 2, w[2]); for (let x = px - 1; x < px + 3; x++) put(t, x, 15, ink); }
  return t;
}
/** 융단: 단색 바탕 + 4px 주기 짜임 점(가장자리 테두리는 autotile zoneHard). organic 얼룩은 핏자국처럼 보였다(재감사 S3) */
function rug(pals) {
  const p = P(pals), t = newT();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(t, x, y, p[((x + y) & 3) === 0 && (y & 1) === 0 ? 1 : (x - y & 7) === 4 && (y & 1) ? 3 : 2]);
  return t;
}
/** 늪물: 정사각 덩어리(가로 띠 없음) + 짧은 물결 2개 + 부평초 점. 예전 = 가로 줄무늬·밝은 물결이 16px마다 반복돼 반투명 판처럼 보임 */
function swampWater(pals, seed, frame) {
  const p = P(pals), t = newT(), f = field(seed, [[8, 8, 0.5], [4, 4, 0.35], [2, 2, 0.15]]), th = quantiles(f, [0.22, 0.82]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(t, x, y, p[1 + toneOf(f[y * S + x], th)]);
  const R = rng(seed + 5);
  for (let k = 0; k < 2; k++) { const x = Math.floor(R() * S) + frame, y = Math.floor(R() * S); put(t, x, y, p[4]); put(t, x + 1, y, p[3]); if (frame) put(t, x - 1, y, p[3]); }
  const duck = P(['#3f6a3a', '#5c8a4a']);
  for (let k = 0; k < 3; k++) { const x = Math.floor(R() * S), y = Math.floor(R() * S); put(t, x, y, duck[k % 2]); if (k === 0) put(t, x + 1, y, duck[0]); }
  return t;
}
/** 바위 면(벽 앞면): 엇갈린 바위 덩어리(보로노이) + 윗선 하이라이트 + 아래 그림자. 가로 주기만 맞춘다(한 줄짜리) */
function rockFace(pals, seed, opt = {}) {
  const p = P(pals), R = rng(seed), t = newT();
  const C = [];
  for (let k = 0; k < 3; k++) C.push([k * 5.33 + 1.5 + R() * 2, 4 + R() * 1.5]);
  for (let k = 0; k < 3; k++) C.push([k * 5.33 + 4.2 + R() * 2, 10.5 + R() * 1.5]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let best = 1e9, second = 1e9, bc = null;
    for (const c of C) for (const ox of [-S, 0, S]) {
      const d = Math.hypot((x + 0.5 - (c[0] + ox)) * 0.85, (y + 0.5 - c[1]) * 1.1);
      if (d < best) { second = best; best = d; bc = [c[0] + ox, c[1]]; } else if (d < second) second = d;
    }
    const s = (-(x + 0.5 - bc[0]) * 0.5 - (y + 0.5 - bc[1]) * 0.9) / 4;
    let k = second - best < 0.7 ? 0 : second - best < 1.5 && s < 0 ? 1 : s > 0.3 ? 3 : s > -0.3 ? 2 : 1;
    if (y === 0) k = 3; else if (y === 1 && k === 0) k = 1;
    if (y >= 14) k = Math.min(k, y === 15 ? 0 : 1);
    put(t, x, y, p[k]);
  }
  for (let x = 0; x < S; x++) if (hh(seed, x) < 0.4) put(t, x, 0, p[4]);
  if (opt.vein) { const vc = P(opt.vein); let x = 3 + Math.floor(R() * 10); for (let y = 4; y < 12; y++) { if (!same(getc(t, x, y), p[0])) put(t, x, y, vc[y % 3 === 0 ? 1 : 0]); if (R() < 0.4) x += R() < 0.5 ? -1 : 1; } }
  if (opt.beam) { // 갱도 지지목
    const w = P(opt.beam);
    for (const bx of [1, 12]) for (let y = 2; y < 15; y++) { put(t, bx, y, w[2]); put(t, bx + 1, y, w[1]); put(t, bx + 2, y, w[0]); }
    for (let x = 0; x < S; x++) { put(t, x, 2, w[2]); put(t, x, 3, w[1]); put(t, x, 4, w[0]); }
  }
  return t;
}
/** 벽돌 면: 8×4 엇갈림 + 맨 위 갓돌 */
function brickFace(pals, seed) {
  const p = P(pals), t = newT();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let k;
    if (y < 3) k = y === 0 ? 4 : y === 1 ? 3 : 0; // 갓돌 + 그림자
    else {
      const row = Math.floor((y - 3) / 4), by = (y - 3) % 4, off = row % 2 ? 4 : 0, bx = wrap(x + off) % 8;
      const bid = Math.floor(wrap(x + off) / 8) + row * 2, tone = hh(seed, bid) < 0.3 ? 1 : hh(seed, bid) > 0.8 ? 3 : 2;
      k = by === 3 || bx === 7 ? 0 : by === 0 ? Math.min(4, tone + 1) : tone;
      if (y >= 14) k = Math.max(0, k - 1);
    }
    put(t, x, y, p[k]);
  }
  return t;
}
/** 성당 벽 앞면 변형: 같은 벽돌 위에 아치 창(벽감) 또는 늘어진 담쟁이. 예전 VARCO 크롭은 칸마다 다른 바탕 위 아치 하나라
 *  벽 줄 전체가 같은 창으로 반복되고 바탕이 이웃 벽과 달라 창이 따로 떠 보였다 → 바탕은 공통 벽돌, 창은 드문 변형 */
function archNiche(pals, seed, glass) {
  const p = P(pals), g = P(glass), t = brickFace(pals, seed);
  const I = (x, y) => y >= 5 && y <= 13 && x >= 5 && x <= 10 && !(y === 5 && (x === 5 || x === 10));
  for (let y = 3; y < S; y++) for (let x = 3; x < 13; x++) {
    if (I(x, y)) put(t, x, y, x === 6 && y >= 7 && y <= 9 ? g[3] : x === 7 || x === 8 ? (y === 9 ? g[0] : g[1]) : y >= 11 ? g[0] : g[2]); // 유리(살 십자 + 좌상단 빛)
    else if (y <= 13 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => I(x + a, y + b))) put(t, x, y, x < 8 || y < 5 ? p[4] : p[3]); // 돌 테
  }
  for (let x = 4; x < 12; x++) { put(t, x, 14, p[4]); put(t, x, 15, p[0]); } // 창턱 + 그림자
  return t;
}
function ivyFace(pals, seed, ivy) {
  const p = P(pals), v = P(ivy), t = brickFace(pals, seed), R = rng(seed);
  for (const x0 of [2, 7, 12]) {
    const len = 6 + Math.floor(R() * 6);
    for (let k = 0; k < len; k++) {
      const x = x0 + (k % 4 === 3 ? 1 : 0), y = 1 + k;
      put(t, x, y, v[k % 3 === 0 ? 2 : 1]);
      if (k % 2 === 0 && k < len - 1) put(t, x + (k % 4 ? -1 : 1), y, v[1]); // 잎
      putIn(t, x + 1, y + 1, k % 2 ? v[0] : getc(t, x + 1, y + 1)); // 벽에 드리운 그늘
    }
  }
  void p;
  return t;
}
/** 판석 바닥: 8px 엇갈림. variant>0이면 타일 안쪽 돌만 톤·금이 바뀐다(경계에 걸친 돌은 고정 → 이음매 없음) */
function flagstone(pals, seed, variant = 0, opt = {}) {
  const p = P(pals), t = newT(), f = field(seed + variant * 13, [[4, 4, 0.6], [2, 2, 0.4]]);
  const stone = (x, y) => { // 돌 id, 돌 안 좌표
    const row = Math.floor(y / 8), off = row % 2 ? 4 : 0, sx = wrap(x - off), col = Math.floor(sx / 8);
    const cross = row === 1 && col === 1; // 12~19: 타일 경계에 걸친 돌
    return { id: row * 2 + col, lx: sx % 8, ly: y % 8, cross };
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const s = stone(x, y), v = s.cross ? 0 : variant;
    const tone = [2, 2, 2, 1, 3, 2][Math.floor(hh(seed, s.id, v) * 6)];
    let k = s.lx === 7 || s.ly === 7 ? 0 : s.ly === 0 && s.lx < 6 ? Math.min(3, tone + 1) : tone; // 윗변만 살짝 밝게
    if (k > 0 && k < 4 && f[y * S + x] > 0.8) k = Math.max(1, k - 1);
    put(t, x, y, p[k]);
  }
  if (variant > 0 && opt.crack !== false) { const R = rng(seed + variant); crack(t, 3 + Math.floor(R() * 3), 2 + Math.floor(R() * 3), 4 + Math.floor(R() * 3), p[0], R); }
  if (opt.moss) { const m = P(opt.moss), R = rng(seed * 7 + variant); for (let k = 0; k < 5; k++) { const x = 6 + Math.floor(R() * 4) - 2, y = 7; put(t, x + k - 2, y, m[k % 2]); } }
  return t;
}
/** 돌 판(마을 광장 별칸): 바닥과 같은 따뜻한 회색, 테두리 있는 큰 판 */
function plazaSlab(pals) {
  const p = P(pals), t = newT();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let k = 2;
    if (x === 15 || y === 15) k = 0; else if (x === 0 || y === 0) k = 4; else if (x === 14 || y === 14) k = 1; else if (x === 1 || y === 1) k = 3;
    else if ((x + y * 3) % 11 === 0) k = 1;
    put(t, x, y, p[k]);
  }
  // 가운데 작은 문양(바닥 톤 안에서)
  for (const [x, y] of [[7, 5], [8, 5], [5, 7], [10, 7], [5, 8], [10, 8], [7, 10], [8, 10]]) put(t, x, y, p[1]);
  for (const [x, y] of [[7, 7], [8, 8]]) put(t, x, y, p[3]);
  for (const [x, y] of [[8, 7], [7, 8]]) put(t, x, y, p[1]);
  return t;
}
/** 물: 가로로 긴 덩어리 + 물결 하이라이트. frame 0/1 */
function water(pals, seed, frame) {
  const p = P(pals), t = newT(), f = field(seed, [[16, 8, 0.45], [8, 4, 0.4], [4, 2, 0.15]]), th = quantiles(f, [0.3, 0.75]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(t, x, y, p[1 + toneOf(f[y * S + x], th)]);
  const R = rng(seed + 5);
  for (let k = 0; k < 4; k++) {
    const x = Math.floor(R() * S) + (frame ? 2 : 0), y = Math.floor(R() * S), len = 2 + Math.floor(R() * 3);
    for (let i = 0; i < len; i++) put(t, x + i, y, p[i === 0 || i === len - 1 ? 3 : 4]);
    if (frame) put(t, x + len, y, p[3]);
  }
  return t;
}
/** 용암: 밝은 심 + 어두운 껍질 덩어리. frame 1은 잔무늬를 바꿔 끓는 느낌 */
function lava(pals, seed, frame) {
  const p = P(pals), t = newT();
  const f = field(seed, [[8, 4, 0.5], [4, 2, 0.3]]), g = field(seed + 50 + frame * 7, [[2, 2, 1]]);
  for (let i = 0; i < S * S; i++) f[i] += g[i] * 0.2;
  const th = quantiles(f, [0.04, 0.2, 0.86, 0.975]); // 대부분 주황 + 드문 껍질/밝은 심 → 넓은 용암에서 격자 반복이 덜 보임
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(t, x, y, p[toneOf(f[y * S + x], th)]);
  return t;
}

// ---------------- VARCO 크롭 → 양자화 ----------------
async function crop(src, cw, ch, [c, r, x0, y0, x1, y1, rot = 0, bright = 1], kernel = 'lanczos3') {
  const left = Math.round(c * cw + x0 * cw), top = Math.round(r * ch + y0 * ch);
  const width = Math.round((x1 - x0) * cw), height = Math.round((y1 - y0) * ch);
  let img = sharp(src).extract({ left, top, width, height });
  if (rot) img = sharp(await img.rotate(rot).png().toBuffer());
  if (bright !== 1) img = sharp(await img.png().toBuffer()).modulate({ brightness: bright });
  const { data } = await img.resize(S, S, { kernel, fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return new Uint8ClampedArray(data);
}
/** k-means K색 + 외톨이 픽셀 병합 */
function quantize(t, K = 6) {
  const px = []; for (let i = 0; i < S * S; i++) px.push([t[i * 4], t[i * 4 + 1], t[i * 4 + 2]]);
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const sorted = [...px].sort((a, b) => lum(a) - lum(b));
  let C = Array.from({ length: K }, (_, k) => [...sorted[Math.floor((k + 0.5) / K * sorted.length)]]);
  const near = (c) => { let b = 0, bd = 1e9; C.forEach((q, k) => { const d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2; if (d < bd) { bd = d; b = k; } }); return b; };
  let lab = px.map(near);
  for (let it = 0; it < 12; it++) {
    const sum = C.map(() => [0, 0, 0, 0]);
    px.forEach((c, i) => { const s = sum[lab[i]]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++; });
    C = C.map((q, k) => (sum[k][3] ? sum[k].slice(0, 3).map((v) => Math.round(v / sum[k][3])) : q));
    lab = px.map(near);
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { // 4이웃에 같은 색이 하나도 없으면 가장 흔한 이웃 색으로
    const i = y * S + x, n = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < S && b < S).map(([a, b]) => lab[b * S + a]);
    if (!n.includes(lab[i])) { const c = {}; n.forEach((v) => (c[v] = (c[v] || 0) + 1)); lab[i] = +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }
  }
  const o = newT(); lab.forEach((k, i) => put(o, i % S, (i / S) | 0, C[k])); return o;
}
async function writeAtlas(file, tiles, cols) {
  const rows = Math.ceil(tiles.length / cols), W = cols * S, H = rows * S, buf = Buffer.alloc(W * H * 4);
  tiles.forEach((t, i) => {
    const ox = (i % cols) * S, oy = Math.floor(i / cols) * S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const s = (y * S + x) * 4, d = ((oy + y) * W + ox + x) * 4; buf[d] = t[s]; buf[d + 1] = t[s + 1]; buf[d + 2] = t[s + 2]; buf[d + 3] = 255; }
  });
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png().toFile(join(OUT, file));
  const colors = new Set(); for (let i = 0; i < buf.length; i += 4) colors.add((buf[i] << 16) | (buf[i + 1] << 8) | buf[i + 2]);
  console.log(file, `${W}x${H}`, tiles.length + '칸', colors.size + '색');
}

// ================= 지역 팔레트 (어두운 그림자, 톤1~3, 하이라이트) =================
const PAL = {
  townGrass: ['#163a22', '#1f5a2c', '#2a7232', '#3a8a3c', '#5ca64a'],
  townDirt: ['#3a2a21', '#56402f', '#6e5440', '#86694f', '#a38566'],
  townWater: ['#1b4a73', '#2a6c9e', '#3a8bbf', '#69bbdd', '#c4ecf4'],
  hedge: ['#0d2817', '#163f24', '#20582e', '#2d743a', '#4c9a4a'],
  slab: ['#4a443c', '#6a6256', '#837a6a', '#9c917d', '#b4a890'],
  forestGrass: ['#103418', '#184d22', '#21652a', '#2c7e32', '#489c40'],
  forestDirt: ['#4a321f', '#6a4a2c', '#876338', '#a27a47', '#bf955f'],
  swamp: ['#14231c', '#1d3127', '#253d30', '#335040', '#5d7d68'],
  canopy: ['#06190d', '#0e361b', '#12491d', '#185a1f', '#22702a'],
  understory: ['#061509', '#0a1f10'],
  bark: ['#2a1a10', '#4a3020', '#6a4630', '#86603f'],
  forestWood: ['#2a1a10', '#4a3020', '#62402a', '#7c5634', '#97704a'],
  causeway: ['#160f0e', '#2c201d', '#3d2c27', '#4d3a32', '#5e4a3f'],
  basalt: ['#14131a', '#211e27', '#2b2832', '#36323d', '#4a4452'], // 벽 윗면(vRockTop)보다 한 단계 밝게 → 길·바닥 구분
  ash: ['#1f1d24', '#2c2930', '#38343c', '#46414a', '#5a545c'],
  vRockTop: ['#0a080c', '#130f15', '#1c161d', '#261d24', '#33272d'],
  vRockFace: ['#140f12', '#241a1c', '#352628', '#4b3633', '#66493f'],
  ember: ['#8a2a10', '#e0661c'],
  lava: ['#5a1008', '#9c220a', '#d2440e', '#f07c1c', '#ffc24a'],
  catFlag: ['#272125', '#373035', '#463e43', '#574d52', '#6c6165'],
  catPath: ['#35271f', '#4b382d', '#614a3d', '#78604f', '#917763'],
  catTop: ['#111116', '#191920', '#22222b', '#2c2c37', '#383846'],
  catPool: ['#0a1018', '#111b27', '#192838', '#273d55', '#557694'],
  catFace: ['#16131a', '#221e27', '#2e2933', '#3b3541', '#4d4654'], // 성당 벽 앞면 벽돌(바닥 catFlag보다 어둡게 → 벽으로 읽힘)
  ivy: ['#1c2a17', '#3f5a2e', '#557a3a'],
  moss: ['#3f5a2e', '#557a3a'],
  // legacy 던전
  caveFloor: ['#1b261a', '#253423', '#30422d', '#3c5238', '#516d4b'],
  caveTop: ['#0a0f0b', '#111912', '#18231a', '#202e22', '#2b3b2c'],
  caveFace: ['#111813', '#1c271f', '#28362b', '#374a3a', '#4d6650'],
  caveWater: ['#14375a', '#1d5282', '#2a70a6', '#58a2d0', '#acdcee'],
  mineFloor: ['#24180f', '#352419', '#463122', '#583f2d', '#6e523c'],
  mineTop: ['#0f0a08', '#17100c', '#201712', '#2a1f18', '#382a20'],
  mineFace: ['#1a120e', '#291d16', '#3a2a20', '#523d2d', '#6c523d'],
  wood: ['#3a2414', '#5a3a20', '#7c5530'],
  churchFlag: ['#24202c', '#332d3e', '#41394f', '#51475f', '#665a76'],
  churchTop: ['#0c0a11', '#14111b', '#1c1826', '#252032', '#302a40'],
  churchFace: ['#13111a', '#1e1a28', '#2a2538', '#3a334c', '#4f4664'],
};
const FLOWERS = { town: ['#efd56a', '#e47f8f', '#f4f0de'], forest: ['#a07ce0', '#d9c8f5', '#e8d36a'] };

// 재질 생성기
const townGrass = organic({ pal: PAL.townGrass, seed: 11, feat: (t, R, p, kind, v) => {
  const n = kind === 'base' ? 2 : kind === 'detail' ? 0 : 2 + (v % 2);
  for (let k = 0; k < n; k++) tuft(t, inner(R), inner(R), p);
  if (kind === 'cluster') for (let k = 0; k < 5; k++) flower(t, inner(R), inner(R), rgb(FLOWERS.town[k % 3]), p);
  if (kind === 'detail' && v === 0) { const x = 5 + Math.floor(R() * 5), y = 6 + Math.floor(R() * 4); bigFlower(t, x, y, rgb(FLOWERS.town[1]), rgb(FLOWERS.town[0]), p); flower(t, x + 3, y + 2, rgb(FLOWERS.town[2]), p); tuft(t, x - 2, y + 3, p); }
  if (kind === 'detail' && v === 1) { pebble(t, 6, 7, P(PAL.slab), true); pebble(t, 10, 9, P(PAL.slab)); tuft(t, 5, 11, p); }
} });
const dirtFeat = (pebP) => (t, R, p, kind, v) => {
  const n = kind === 'base' ? 2 : kind === 'detail' ? 0 : 1 + (v % 3);
  for (let k = 0; k < n; k++) pebble(t, inner(R), inner(R), p);
  if (kind === 'detail') { pebble(t, 5, 6, pebP, true); pebble(t, 9, 9, pebP); pebble(t, 7, 11, pebP); }
  if (kind === 'cluster') for (let k = 0; k < 3; k++) pebble(t, inner(R), inner(R), p, true);
};
const townDirt = organic({ pal: PAL.townDirt, seed: 21, feat: dirtFeat(P(PAL.slab)) });
const forestGrass = organic({ pal: PAL.forestGrass, seed: 31, feat: (t, R, p, kind, v) => {
  const n = kind === 'base' ? 2 : 2 + (v % 2);
  for (let k = 0; k < n; k++) (k % 2 ? blade : tuft)(t, inner(R), inner(R), p);
  if (kind === 'cluster' && v % 2 === 0) for (let k = 0; k < 5; k++) flower(t, inner(R), inner(R), rgb(FLOWERS.forest[k % 2]), p); // 제비꽃 덩어리
  if (kind === 'cluster' && v === 1) for (let k = 0; k < 7; k++) blade(t, inner(R), inner(R), p); // 무성한 풀
  if (kind === 'detail' && v === 0) { const x = 7, y = 7; bigFlower(t, x, y, rgb(FLOWERS.forest[0]), rgb(FLOWERS.forest[2]), p); flower(t, x + 3, y + 3, rgb(FLOWERS.forest[1]), p); }
  if (kind === 'detail' && v === 1) { const m = P(['#6b4a2c', '#8a6438', '#c9b27a']); put(t, 7, 8, m[2]); put(t, 8, 8, m[2]); put(t, 7, 9, m[0]); put(t, 8, 9, m[1]); put(t, 10, 10, m[2]); put(t, 10, 11, m[0]); } // 작은 버섯
} });
const forestDirt = organic({ pal: PAL.forestDirt, seed: 41, feat: dirtFeat(P(['#3f3a33', '#5c564c', '#787064', '#958c7d', '#b0a693'])) });
const basalt = organic({ pal: PAL.basalt, seed: 51, edgeMid: true, feat: (t, R, p, kind, v) => {
  const e = P(PAL.ember);
  if (kind === 'base' || kind === 'var') pebble(t, inner(R), inner(R), p);
  if (kind === 'cluster' && v === 0) crack(t, inner(R), 4, 5, e[0], R); // 불씨 금
  if (kind === 'cluster' && v === 1) for (let k = 0; k < 3; k++) pebble(t, inner(R), inner(R), P(PAL.ash), true); // 잿돌
  if (kind === 'detail' && v === 0) { crack(t, 6, 4, 8, e[0], R); put(t, 8, 8, e[1]); }
  if (kind === 'detail' && v === 1) { pebble(t, 5, 6, P(PAL.ash), true); pebble(t, 9, 9, P(PAL.ash), true); }
  if (kind === 'star') { crack(t, inner(R), 3 + Math.floor(R() * 4), 5, e[0], R); const x = inner(R), y = inner(R); put(t, x, y, e[1]); put(t, x + 1, y, e[0]); }
} });
const ashPath = organic({ pal: PAL.ash, seed: 61, feat: dirtFeat(P(PAL.basalt)) });
const catPath = organic({ pal: PAL.catPath, seed: 71, oct: [[4, 4, 0.5], [2, 2, 0.5]], feat: dirtFeat(P(PAL.catFlag)) });
const caveFloor = organic({ pal: PAL.caveFloor, seed: 81, feat: (t, R, p, kind, v) => {
  if (kind !== 'detail') pebble(t, inner(R), inner(R), p);
  if (kind === 'detail' && v === 0) { const m = P(PAL.moss); for (let k = 0; k < 6; k++) put(t, 5 + k, 8 + (k % 2), m[k % 2]); tuft(t, 7, 7, P(['#1b2a14', '#2f4a22', '#3f5a2e', '#557a3a', '#7aa04c'])); }
  if (kind === 'detail' && v === 1) { const w = P(PAL.caveWater); for (let x = 5; x < 10; x++) { put(t, x, 8, w[2]); put(t, x, 9, w[1]); } put(t, 6, 8, w[3]); for (let x = 5; x < 10; x++) put(t, x, 10, p[0]); }
} });
const mineFloor = organic({ pal: PAL.mineFloor, seed: 91, feat: (t, R, p, kind, v) => {
  for (let k = 0; k < (kind === 'detail' ? 0 : 2); k++) pebble(t, inner(R), inner(R), p);
  if (kind === 'detail' && v === 0) { const c = P(['#121014', '#1e1b22', '#2e2a33', '#3d3842', '#57505c']); pebble(t, 5, 6, c, true); pebble(t, 8, 8, c, true); pebble(t, 10, 6, c); } // 석탄 덩이
  if (kind === 'detail' && v === 1) { const w = P(PAL.wood); for (let x = 4; x < 12; x++) { put(t, x, 8, w[2]); put(t, x, 9, w[1]); put(t, x, 10, p[0]); } put(t, 6, 8, w[0]); put(t, 10, 9, w[0]); } // 판자 조각
} });

// ================= 1) legacy tiles.png (던전 3종) =================
{
  const SRC = join(ROOT, 'assets/varco_raw/tiles_raw.png');
  const T = [ // [열, 행, 칸 안 영역 x0,y0,x1,y1 (0~1), 회전]
    [0, 0, 0.05, 0.05, 0.95, 0.95], [1, 0, 0.38, 0.32, 0.62, 0.56], [2, 0, 0, 0, 1, 1], [3, 0, 0.05, 0.05, 0.95, 0.95],
    [0, 1, 0, 0, 1, 1], [1, 1, 0.25, 0.08, 0.75, 0.5], [2, 1, 0.05, 0.05, 0.95, 0.95], [3, 1, 0.2, 0.42, 0.8, 0.85],
    [0, 2, 0, 0, 1, 1], [1, 2, 0, 0, 1, 1], [2, 2, 0, 0, 1, 1], [3, 2, 0, 0, 1, 1],
    [1, 3, 0.1, 0.1, 0.9, 0.9], [0, 3, 0.05, 0.05, 0.95, 0.95], [0, 1, 0, 0, 1, 1, 90], [3, 1, 0.25, 0.45, 0.75, 0.85, 90],
    [1, 2, 0, 0, 1, 1, 90], [3, 3, 0.3, 0.38, 0.7, 0.62], [2, 3, 0, 0, 0.5, 0.34],
  ];
  const m = await sharp(SRC).metadata(), cw = m.width / 4, ch = m.height / 4;
  const tiles = [];
  for (const d of T) tiles.push(quantize(await crop(SRC, cw, ch, d, 'mitchell')));
  const cave = caveFloor, mine = mineFloor;
  const church = (v) => flagstone(PAL.churchFlag, 101, v);
  // 1행 절차 타일(인덱스 유지)
  tiles[3] = water(PAL.caveWater, 3, 0);
  tiles[4] = cave('base'); tiles[5] = rockFace(PAL.caveFace, 5, { vein: PAL.moss });
  tiles[6] = lava(PAL.lava, 6, 0);
  tiles[7] = mine('base'); tiles[8] = rockFace(PAL.mineFace, 8);
  tiles[9] = church(0); tiles[10] = brickFace(PAL.churchFace, 10);
  tiles[14] = cave('var', 0); tiles[15] = mine('var', 0); tiles[16] = church(1);
  // 2행: 19~21 동굴 변형 · 22,23 디테일 · 24 벽윗면 / 25~30 광산 / 31~36 성당 / 37 광산 지지목 벽
  const top = (pal, seed) => organic({ pal, seed, qs: [0.12, 0.9], feat: (t, R, p) => crack(t, inner(R), inner(R), 4, p[0], R) })('base');
  tiles.push(cave('var', 1), cave('var', 2), cave('var', 3), cave('detail', 0), cave('detail', 1), top(PAL.caveTop, 111));
  tiles.push(mine('var', 1), mine('var', 2), mine('var', 3), mine('detail', 0), mine('detail', 1), top(PAL.mineTop, 121));
  tiles.push(church(2), church(3), church(4), flagstone(PAL.churchFlag, 101, 5, { moss: PAL.moss }), flagstone(PAL.churchFlag, 101, 6, { moss: ['#4a3f5c', '#5e4f74'] }), top(PAL.churchTop, 131));
  tiles.push(rockFace(PAL.mineFace, 8, { beam: PAL.wood }));
  // 3행 38~40: 던전 바닥 재질 구역(맵의 ',' 칸 = THEMES legacy path) — 이끼 카펫 · 판자 바닥 · 붉은 융단. 지형 전환(autotile)이 가장자리를 둥글게 섞는다
  tiles.push(organic({ pal: ['#1b2a14', '#2f4a22', '#3f5a2e', '#557a3a', '#7aa04c'], seed: 191, feat: (t, R, p) => { for (let k = 0; k < 3; k++) tuft(t, inner(R), inner(R), p); } })('base'));
  // 판자 바닥: 회갈색·두 단계 밝게(2026-12-11 재감사3) — 짙은 남색·갈색 용암 도마뱀 기사가 판자 위에서 묻혔다
  tiles.push(floorPlanks(['#2a2620', '#4a443a', '#565046', '#615a4e', '#6e665a'], 192));
  tiles.push(rug(['#2a0f14', '#4a1a22', '#5e222b', '#6a262f', '#8a3a3f']));
  // 3행 41~43: 던전 울타리(동굴·광산·성당 바닥 위 나무 울타리). 18번은 마을 풀 바닥이라 던전에서 어긋났다(재감사3 S3)
  for (const f of [4, 7, 9]) tiles.push(fenceOn(tiles[f]));
  await writeAtlas('tiles.png', tiles, 19);
}

// ================= 2) 테마 타일셋 tiles_<theme>.png =================
// 인덱스(1행): 0 바닥 1 바닥A(덩어리) 2 바닥B(덩어리) 3 길 4 길변형 5 벽앞면 6 벽윗면 7 벽변형 8 위험A 9 위험B 10 다리 11 울타리 12 장식바닥(*) 13 절벽 14 풀숲 15 예비
// 2행: 16~18 바닥 변형 · 19,20 바닥 디테일 · 21,22 길 변형 · 23 길 디테일 · 24,25 벽윗면 변형 · 26~31 예비(바닥)
const full = [0.03, 0.03, 0.97, 0.97];
const mid = [0.3, 0.3, 0.7, 0.7];
const BASE = [
  [0, 0, ...full], [1, 0, ...full], [2, 0, ...full], [3, 0, ...mid],
  [0, 1, ...mid], [2, 1, ...full], [1, 1, ...full], [3, 1, ...full],
  [0, 2, 0.12, 0.15, 0.88, 0.95], [1, 2, 0.12, 0.15, 0.88, 0.95], [2, 2, ...full], [3, 2, ...full],
  [0, 3, ...full], [1, 3, ...full], [2, 3, ...full], [3, 3, ...full],
];
const over = (o) => BASE.map((b, i) => o[i] ?? b);
const CROPS = {
  forest: over({ 0: [3, 3, ...full] }),
  town: over({ 5: [2, 1, 0.1, 0.27, 0.7, 0.87], 6: [1, 1, 0.1, 0.27, 0.7, 0.87], 7: [3, 1, 0.1, 0.27, 0.7, 0.87] }),
  cathedral: over({ 3: [3, 0, 0.3, 0.0, 0.7, 0.6], 4: [0, 1, 0.05, 0.05, 0.95, 0.95] }),
  volcano: over({}),
};
const organicSet = (gen) => ({ base: gen('base'), c1: gen('cluster', 0), c2: gen('cluster', 1), v: [gen('var', 1), gen('var', 2), gen('var', 3)], d: [gen('detail', 0), gen('detail', 1)] });
const PROC = {
  town: () => {
    const g = organicSet(townGrass), d = organicSet(townDirt);
    return {
      0: g.base, 1: g.c1, 2: g.c2, 3: d.base, 4: d.c1,
      5: leaves(PAL.hedge, 5, true), 6: leaves(PAL.hedge, 6), 7: leaves(PAL.hedge, 7, true, FLOWERS.town),
      8: water(PAL.townWater, 8, 0), 9: water(PAL.townWater, 8, 1), 12: plazaSlab(PAL.slab),
      16: g.v[0], 17: g.v[1], 18: g.v[2], 19: g.d[0], 20: g.d[1], 21: d.v[0], 22: d.v[1], 23: d.d[0],
      24: leaves(PAL.hedge, 24), 25: leaves(PAL.hedge, 25, false, FLOWERS.town.slice(0, 1)),
    };
  },
  forest: (q) => {
    const g = organicSet(forestGrass), d = organicSet(forestDirt);
    return {
      0: g.base, 1: g.c1, 2: g.c2, 3: d.base, 4: d.c1, 8: swampWater(PAL.swamp, 9, 0), 9: swampWater(PAL.swamp, 9, 1),
      5: forestEdge(5, [[3, 4]]), 6: canopy(6), 7: forestEdge(7, [[1, 3], [10, 4]]), 10: planks(PAL.forestWood, 10),
      16: g.v[0], 17: g.v[1], 18: g.v[2], 19: g.d[0], 20: g.d[1], 21: d.v[0], 22: d.v[1], 23: d.d[0],
      24: canopy(24), 25: canopy(25), // 수관 변형(절차 잎 덩어리 — 주기 16px이라 서로 붙여도 이음매 없음)
      28: forestEdge(28, [[6, 5]]), 29: forestEdge(29, [[2, 2], [9, 3]]), // 가장자리 변형
      30: flipX(swampWater(PAL.swamp, 9, 0)), 31: flipX(swampWater(PAL.swamp, 9, 1)), // 늪 변형 프레임 짝(THEMES.forest.hazVars)
      26: forestGrass('cluster', 2), 27: forestGrass('cluster', 4), // '*' 꽃밭 변형
    };
  },
  volcano: () => {
    const b = organicSet(basalt), a = organicSet(ashPath), top = organic({ pal: PAL.vRockTop, seed: 141, qs: [0.12, 0.9], feat: (t, R, p, k, v) => { if (k !== 'base' || true) crack(t, inner(R), inner(R), 3 + (v % 3), p[0], R); } });
    return {
      0: b.base, 1: b.c1, 2: b.c2, 3: a.base, 4: a.c1,
      5: rockFace(PAL.vRockFace, 145), 6: top('base'), 7: rockFace(PAL.vRockFace, 147, { vein: PAL.ember }),
      8: lava(PAL.lava, 148, 0), 9: lava(PAL.lava, 148, 1), 12: basalt('star'), 10: flagstone(PAL.causeway, 171, 0, { crack: false }), // 10 = 용암 위 돌 둑길(예전 VARCO 크롭은 아래에 용암 띠가 붙어 세로로 이으면 줄무늬)
      16: b.v[0], 17: b.v[1], 18: b.v[2], 19: b.d[0], 20: b.d[1], 21: a.v[0], 22: a.v[1], 23: a.d[0],
      24: top('var', 1), 25: top('var', 2), 26: basalt('star', 1), 27: basalt('star', 2),
      // 32~39 바닥 방향 변형: 기본·변형 바닥을 뒤집고 돌린 8장(바깥 1px 중간 톤 고정이라 이음매 없음) — THEMES.volcano.floorVars가 좌표 해시로 섞는다
      32: flipX(b.base), 33: flipY(b.base), 34: rot90(b.base), 35: rot90(rot90(rot90(b.base))), 36: rot90(rot90(b.v[0])), 37: rot90(b.v[1]), 38: flipX(b.v[2]), 39: flipY(rot90(b.base)),
      40: flipX(b.c1), 41: rot90(b.c1), 42: flipX(b.c2), 43: rot90(b.c2), 44: flipY(rot90(b.c2)), // 덩어리 바닥(불씨 금·잿돌) 방향 변형 — cluster 목록
      28: flipX(lava(PAL.lava, 148, 0)), 29: flipX(lava(PAL.lava, 148, 1)), 30: flipY(lava(PAL.lava, 148, 0)), 31: flipY(lava(PAL.lava, 148, 1)), // 용암 변형 프레임 짝(THEMES.volcano.hazVars)
    };
  },
  cathedral: () => {
    const fl = (v, o) => flagstone(PAL.catFlag, 151, v, o), c = organicSet(catPath);
    const top = organic({ pal: PAL.catTop, seed: 161, qs: [0.12, 0.9] });
    return {
      0: fl(0), 1: fl(1), 2: fl(2, { moss: PAL.moss }), 3: c.base, 4: c.c1, 6: top('base'),
      5: brickFace(PAL.catFace, 181), 26: brickFace(PAL.catFace, 182), 27: archNiche(PAL.catFace, 183, PAL.catPool), 7: ivyFace(PAL.catFace, 184, PAL.ivy), // 벽 앞면: 벽돌 2종 + 아치 창 + 담쟁이(THEMES.cathedral.wallVars)
      8: water(PAL.catPool, 168, 0), 9: water(PAL.catPool, 168, 1),
      16: fl(3, { crack: false }), 17: fl(4, { crack: false }), 18: fl(5, { crack: false }), 19: fl(6, { moss: PAL.moss }), 20: fl(7),
      21: c.v[0], 22: c.v[1], 23: c.d[0], 24: top('var', 1), 25: top('var', 2),
    };
  },
};
for (const [theme, defs] of Object.entries(CROPS)) {
  const src = join(ROOT, `assets/varco_raw/p3_tiles_${theme}_raw.png`);
  const m = await sharp(src).metadata(), cw = m.width / 4, ch = m.height / 4;
  const q = [];
  for (const d of defs) q.push(quantize(await crop(src, cw, ch, d)));
  const pr = PROC[theme](q);
  const tiles = [];
  const n = Math.max(32, Math.ceil((Math.max(...Object.keys(pr).map(Number)) + 1) / 16) * 16); // 3행(32~) 쓰는 테마는 48칸
  for (let i = 0; i < n; i++) tiles.push(pr[i] ?? q[i] ?? pr[0]);
  await writeAtlas(`tiles_${theme}.png`, tiles, 16);
}
