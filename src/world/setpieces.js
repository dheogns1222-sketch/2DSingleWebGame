// 지역 볼륨: 코드 도트 소품(1배, tools/palette.json 고정색) + 맵별 랜드마크·소품 묶음 배치표
// - 텍스처: 픽셀 붓(점·사각·타원·선)으로 그린 뒤 바깥 1px 어두운 외곽선. 순수 함수라 node 미리보기·테스트에서도 쓴다
// - 배치: SETPIECES[맵] 손 배치(칸 좌표). setPiecePlan()이 규칙 검사(길·문·퍼즐·NPC·보스 아레나 금지) 후 통과한 것만 돌려준다
//   wall = 벽 칸에 거는 장식(충돌 없음, 바닥 칸을 쓰지 않음 → 보스 아레나 바닥·패턴 판정 칸을 비워 둔다)
//   flat = 밟고 지나가는 바닥 장식 / 그 외 = 발치 충돌(bw×bh, 높이 8px 이하) + 발치 y정렬
// 2026-12-10 시각 감사 갈래 ③(맵 볼륨)
import { TILE } from '../data.js';

// ---------- 색(전부 tools/palette.json 안, tests/setpieces.test.mjs 검사) ----------
const C = {
  ol: '#1e1a2e', ink: '#161325',
  cu0: '#2f0f06', cu1: '#5f3527', cu2: '#a86d3d', cu3: '#d6782e', cu4: '#f39831', cu5: '#fae47c',
  fe0: '#1e1a2e', fe1: '#35373e', fe2: '#60646a', fe3: '#929498', fe4: '#c5c8cd',
  wd0: '#2e1f1c', wd1: '#5f3527', wd2: '#8c5b3c', wd3: '#b28560', wd4: '#deb28c',
  gl0: '#194547', gl1: '#3f8987', gl2: '#4fcdc6', gl3: '#a3f6f4', wh: '#f9fbff',
  pu0: '#291433', pu1: '#512f64', pu2: '#7a59a1', pu3: '#b38ddf', pu4: '#e1c3fa',
  gr0: '#1f3e23', gr1: '#416b3d', gr2: '#579b4a', gr3: '#69c562', gr4: '#a5f58d',
  rd0: '#401d23', rd1: '#912c2d', rd2: '#db3c2b', rd3: '#efa2a3',
  bl0: '#21283e', bl1: '#384867', bl2: '#3e74c1', bl3: '#69a6de', bl4: '#a3c9ed',
  au0: '#786f45', au1: '#e5b34b', au2: '#fae47c',
  st0: '#16282a', st1: '#35373e', st2: '#60646a', st3: '#929498',
  em0: '#492419', em1: '#ba4d0d', em2: '#f39831',
};
export const SP_COLORS = [...new Set(Object.values(C))];

/** 픽셀 붓. draw(g) 뒤 외곽선(바깥 4이웃 투명 칸) */
function paint(w, h, draw, outline = C.ol) {
  const px = new Array(w * h).fill(null);
  const p = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };
  const g = {
    p,
    r: (x, y, rw, rh, c) => { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) p(x + i, y + j, c); },
    e: (cx, cy, rx, ry, c) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / (rx + 0.5)) ** 2 + ((y - cy) / (ry + 0.5)) ** 2 <= 1) p(x, y, c); },
    l: (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) p(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); },
    get: (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null),
  };
  draw(g);
  if (outline) {
    const add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!px[y * w + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.get(x + dx, y + dy) && g.get(x + dx, y + dy) !== outline)) add.push(y * w + x);
    for (const i of add) px[i] = outline;
  }
  return { w, h, px };
}

// 공용 조각
const flask = (g, x, y, kind, liq) => { // x,y = 바닥 왼쪽. kind 0 둥근 플라스크 1 긴 병 2 각진 병
  const [l0, l1, l2] = liq;
  if (kind === 0) { g.e(x + 2, y - 2, 2, 2, l1); g.r(x + 1, y - 3, 3, 1, l2); g.p(x + 1, y - 3, C.wh); g.r(x + 2, y - 6, 1, 2, C.gl3); g.p(x + 2, y - 7, C.wd2); g.r(x + 1, y - 1, 3, 1, l0); }
  else if (kind === 1) { g.r(x, y - 7, 2, 7, l1); g.r(x, y - 7, 1, 5, l2); g.r(x, y - 2, 2, 2, l0); g.r(x, y - 8, 2, 1, C.wd2); g.p(x, y - 6, C.wh); }
  else { g.r(x, y - 5, 4, 5, l1); g.r(x, y - 5, 4, 1, l2); g.r(x, y - 2, 4, 2, l0); g.r(x + 1, y - 7, 2, 2, C.gl3); g.p(x + 1, y - 8, C.wd2); g.p(x, y - 4, C.wh); }
};
const LIQ = { teal: [C.gl0, C.gl1, C.gl2], pur: [C.pu1, C.pu2, C.pu3], red: [C.rd0, C.rd1, C.rd2], grn: [C.gr1, C.gr2, C.gr3], amb: [C.em1, C.cu3, C.au1] };
const bricks = (g, x, y, w, h, base, mortar, hi) => {
  g.r(x, y, w, h, base);
  for (let j = 0; j < h; j += 4) { g.r(x, y + j, w, 1, mortar); for (let i = (j / 4) % 2 ? 2 : 6; i < w; i += 8) g.r(x + i, y + j, 1, 4, mortar); if (hi) for (let i = 1; i < w; i += 8) g.p(x + i + ((j / 4) % 2) * 4, y + j + 1, hi); }
};
const barrel = (g, x, y, w, h) => { // 나무 통(띠 2줄)
  g.r(x + 1, y, w - 2, h, C.wd2); g.r(x, y + 2, w, h - 4, C.wd2);
  g.r(x + 1, y + 2, 2, h - 4, C.wd3); g.r(x + w - 3, y + 1, 2, h - 2, C.wd1);
  for (let i = x + 4; i < x + w - 3; i += 4) g.r(i, y + 1, 1, h - 2, C.wd1);
  for (const by of [y + 2, y + h - 4]) { g.r(x, by, w, 2, C.fe2); g.r(x, by, w, 1, C.fe3); }
  g.r(x + 1, y, w - 2, 1, C.wd4);
};

// ---------- 텍스처 정의 ----------
export const SP_TEX = {
  // ===== 검은 증류소 =====
  sp_still: () => paint(34, 42, (g) => { // 구리 증류기: 벽돌 화덕 + 둥근 솥 + 투구 + 백조목 관
    bricks(g, 5, 30, 24, 11, C.rd0, C.wd0, C.rd1);
    g.r(12, 33, 10, 7, C.em0); g.r(13, 35, 8, 5, C.em1); g.r(15, 36, 4, 4, C.em2); g.r(16, 37, 2, 3, C.cu5); // 아궁이 불
    g.e(17, 22, 11, 9, C.cu2); g.e(15, 20, 8, 6, C.cu3); g.e(12, 18, 3, 2, C.cu4); g.p(11, 17, C.cu5); g.p(12, 17, C.cu5);
    for (let x = 8; x <= 27; x++) for (let y = 24; y <= 31; y++) if (g.get(x, y) === C.cu2 && ((x - 17) / 11.5) ** 2 + ((y - 22) / 9.5) ** 2 > 0.55) g.p(x, y, C.cu1);
    g.r(7, 25, 21, 1, C.cu1); for (let x = 8; x < 27; x += 3) g.p(x, 25, C.au1); // 리벳 띠
    g.e(10, 21, 2, 2, C.fe4); g.p(10, 21, C.ink); g.p(11, 20, C.ink); // 압력계
    g.e(17, 11, 6, 4, C.cu2); g.e(16, 10, 4, 2, C.cu3); g.p(14, 9, C.cu5); g.r(16, 4, 3, 4, C.cu2); g.r(16, 4, 1, 4, C.cu3); // 투구·목
    g.r(16, 3, 14, 2, C.cu3); g.r(17, 5, 13, 1, C.cu1); g.r(29, 3, 2, 16, C.cu2); g.r(29, 3, 1, 16, C.cu3); // 백조목 관
    g.r(28, 18, 4, 2, C.fe2); g.r(28, 18, 4, 1, C.fe3); // 관 이음쇠
  }),
  sp_coil: () => paint(20, 32, (g) => { // 응축 통: 나무 통 + 구리 나선관 + 꼭지
    barrel(g, 2, 11, 15, 20);
    g.e(9, 11, 6, 2, C.gl1); g.e(9, 11, 4, 1, C.gl2); g.p(7, 11, C.gl3); // 냉각수
    for (let i = 0; i < 4; i++) { g.l(4 + i % 2 * 8, 2 + i * 2, 13 - i % 2 * 8, 4 + i * 2, C.cu3); g.l(4 + i % 2 * 8, 3 + i * 2, 13 - i % 2 * 8, 5 + i * 2, C.cu1); } // 나선
    g.r(8, 0, 2, 3, C.cu2);
    g.r(16, 24, 3, 2, C.cu3); g.p(18, 26, C.cu1); g.p(18, 28, C.gl2); // 꼭지·방울
  }),
  sp_shelf: () => paint(34, 32, (g) => { // 플라스크 선반
    g.r(1, 1, 2, 30, C.wd1); g.r(31, 1, 2, 30, C.wd1); g.r(1, 1, 1, 30, C.wd2); g.r(31, 1, 1, 30, C.wd2);
    for (const y of [10, 20, 29]) { g.r(1, y, 32, 2, C.wd2); g.r(1, y, 32, 1, C.wd3); }
    flask(g, 4, 10, 0, LIQ.teal); flask(g, 10, 10, 1, LIQ.pur); flask(g, 14, 10, 2, LIQ.amb); flask(g, 21, 10, 1, LIQ.red); flask(g, 25, 10, 0, LIQ.grn);
    flask(g, 4, 20, 2, LIQ.pur); flask(g, 10, 20, 0, LIQ.red); g.r(16, 15, 6, 5, C.wd3); g.r(16, 15, 6, 1, C.wd4); g.r(17, 17, 4, 1, C.wd1); flask(g, 24, 20, 1, LIQ.teal); flask(g, 27, 20, 1, LIQ.grn); // 가운데 = 책
    flask(g, 6, 29, 1, LIQ.amb); flask(g, 9, 29, 2, LIQ.teal); g.e(20, 27, 3, 2, C.fe2); g.e(20, 26, 2, 1, C.fe3); flask(g, 26, 29, 0, LIQ.pur); // 막자사발
  }),
  sp_vat: () => paint(20, 24, (g) => { // 뚜껑 덮은 술통(원액 통)
    barrel(g, 2, 5, 16, 18); g.e(10, 5, 7, 2, C.wd3); g.e(10, 5, 5, 1, C.wd4); g.r(9, 2, 2, 3, C.fe2); g.p(9, 2, C.fe3);
    g.r(7, 12, 6, 4, C.wd4); g.r(8, 13, 4, 2, C.pu2); // 표지(보라 원액)
  }),
  sp_flasks: () => paint(16, 12, (g) => { flask(g, 2, 11, 0, LIQ.teal); flask(g, 7, 11, 1, LIQ.pur); g.r(10, 9, 5, 2, C.gl1); g.r(10, 9, 5, 1, C.gl3); g.p(14, 9, C.wd2); }), // 세운 병 2 + 누운 병
  sp_puddle: () => paint(18, 7, (g) => { g.e(8, 3, 7, 2, C.pu1); g.e(7, 3, 4, 1, C.pu2); g.p(5, 2, C.pu4); g.e(14, 4, 2, 1, C.pu1); g.p(14, 4, C.pu3); }, null), // 쏟은 원액
  sp_glass: () => paint(14, 6, (g) => { g.l(1, 4, 4, 2, C.gl1); g.p(3, 3, C.gl3); g.r(7, 3, 2, 1, C.gl2); g.p(8, 2, C.wh); g.l(10, 4, 12, 3, C.gl1); g.p(5, 5, C.gl0); }, null), // 깨진 유리 조각
  sp_pipes_w: () => paint(48, 16, (g) => { // 벽 배관(벽 칸에 거는 장식)
    for (const [y, a, b] of [[3, C.cu2, C.cu3], [9, C.fe2, C.fe3]]) { g.r(0, y, 48, 4, a); g.r(0, y, 48, 1, b); g.r(0, y + 3, 48, 1, y === 3 ? C.cu1 : C.fe1); }
    for (const x of [6, 22, 38]) { g.r(x, 2, 3, 6, C.fe2); g.r(x, 2, 1, 6, C.fe3); g.r(x + 9, 8, 3, 6, C.cu1); }
    g.e(30, 6, 3, 3, C.rd1); g.e(30, 6, 1, 1, C.fe3); g.p(28, 4, C.rd2); // 밸브 바퀴
    g.r(14, 13, 2, 3, C.fe1); g.p(15, 15, C.gl2); // 새는 꼭지
  }),

  // ===== 이끼 동굴 =====
  sp_crystals: () => paint(30, 32, (g) => { // 동굴 수정 무리(d1 랜드마크)
    g.e(15, 28, 13, 3, C.st1); g.e(14, 27, 10, 2, C.st2);
    const shard = (x, y, w, h, lean) => { for (let j = 0; j < h; j++) { const ww = Math.max(1, Math.round(w * (j + 1) / h)); g.r(x + Math.round(lean * (h - j)) - (ww >> 1), y + j, ww, 1, C.bl2); g.p(x + Math.round(lean * (h - j)) - (ww >> 1), y + j, C.bl4); if (ww > 2) g.p(x + Math.round(lean * (h - j)) + (ww >> 1) - 1, y + j, C.bl1); } };
    shard(15, 2, 7, 25, 0); shard(8, 10, 5, 17, -0.25); shard(22, 9, 5, 18, 0.25); shard(4, 18, 3, 9, -0.3); shard(26, 17, 3, 10, 0.3);
    g.r(14, 6, 1, 14, C.wh); g.p(7, 14, C.bl4); g.p(24, 13, C.bl4);
  }),
  sp_spore_altar: () => paint(32, 30, (g) => { // 포자 제단(d1b 랜드마크): 이끼 낀 석판 + 빛나는 포자 버섯
    g.r(3, 18, 26, 10, C.st1); g.r(3, 18, 26, 2, C.st2); g.r(3, 18, 26, 1, C.st3); g.r(7, 20, 18, 1, C.st0);
    for (let x = 4; x < 28; x += 5) g.r(x, 21, 2, 6, C.st0);
    g.r(3, 18, 6, 2, C.gr1); g.r(22, 18, 7, 1, C.gr1); g.p(5, 20, C.gr2); g.p(26, 19, C.gr2);
    const cap = (x, y, r, c0, c1) => { g.r(x, y, 2, 18 - y, C.wd4); g.e(x + 1, y, r, Math.max(1, r >> 1), c0); g.e(x, y - 1, r - 1, 1, c1); };
    cap(15, 4, 6, C.gl1, C.gl2); cap(8, 11, 4, C.gl1, C.gl2); cap(23, 10, 4, C.gl1, C.gl2);
    for (const [x, y] of [[14, 1], [20, 2], [6, 8], [26, 6], [11, 5]]) g.p(x, y, C.gl3);
  }, C.ol),
  sp_roots_w: () => paint(48, 16, (g) => { // 벽에서 늘어진 뿌리 + 빛 이끼
    for (const [x, len] of [[3, 12], [9, 7], [15, 14], [22, 9], [28, 13], [35, 6], [41, 11], [46, 8]]) { g.l(x, 0, x + (x % 3) - 1, len, C.wd1); g.p(x, 0, C.wd2); g.p(x + (x % 3) - 1, len, C.wd2); }
    g.r(0, 0, 48, 2, C.gr1); for (let x = 1; x < 48; x += 4) g.p(x, 2 + (x % 3), C.gr2);
    for (const [x, y] of [[6, 4], [18, 6], [25, 3], [33, 5], [44, 4]]) { g.p(x, y, C.gl2); g.p(x + 1, y, C.gl3); }
  }, null),
  sp_stalag: () => paint(12, 18, (g) => { for (let j = 0; j < 16; j++) { const w = 1 + Math.round(j * 8 / 16); g.r(6 - (w >> 1), 1 + j, w, 1, C.st2); g.p(6 - (w >> 1), 1 + j, C.st3); g.p(6 + (w >> 1) - (w > 2 ? 1 : 0), 1 + j, C.st1); } g.r(3, 14, 2, 2, C.gr1); }),

  // ===== 잿불 광산 =====
  sp_winch: () => paint(34, 38, (g) => { // 갱도 권양기(d2 랜드마크): A자 나무틀 + 바퀴 + 밧줄 + 두레박
    g.l(4, 36, 14, 4, C.wd1); g.l(5, 36, 15, 4, C.wd2); g.l(30, 36, 20, 4, C.wd1); g.l(29, 36, 19, 4, C.wd2);
    g.r(6, 22, 22, 2, C.wd2); g.r(6, 22, 22, 1, C.wd3);
    g.e(17, 6, 5, 5, C.fe1); g.e(17, 6, 3, 3, C.wd0); g.p(17, 6, C.fe3); g.l(12, 6, 22, 6, C.fe2); g.l(17, 1, 17, 11, C.fe2); // 바퀴
    g.r(21, 7, 1, 20, C.wd3); // 밧줄
    g.r(18, 27, 8, 6, C.wd2); g.r(18, 27, 8, 1, C.wd3); g.r(18, 29, 8, 1, C.fe2); g.r(19, 28, 6, 1, C.em1); g.p(21, 28, C.em2); // 광석 두레박
    g.r(2, 35, 30, 2, C.fe1); g.r(2, 35, 30, 1, C.fe2);
  }),
  sp_forge: () => paint(34, 34, (g) => { // 용광 화덕(d2b 랜드마크) + 모루
    bricks(g, 4, 10, 20, 22, C.st1, C.st0, C.st2); g.r(9, 0, 8, 10, C.st1); g.r(9, 0, 8, 1, C.st2); g.r(10, 1, 6, 2, C.ink); // 굴뚝
    g.e(14, 24, 6, 5, C.em0); g.e(14, 25, 4, 4, C.em1); g.e(14, 26, 3, 3, C.em2); g.r(13, 26, 3, 3, C.cu5); g.r(8, 29, 12, 2, C.st0);
    g.r(4, 10, 20, 1, C.st3);
    g.r(23, 22, 10, 3, C.fe2); g.r(23, 22, 10, 1, C.fe4); g.r(25, 25, 6, 3, C.fe1); g.r(24, 28, 8, 4, C.fe2); g.r(31, 23, 2, 1, C.fe3); // 모루
    g.p(12, 20, C.cu5); g.p(16, 21, C.em2);
  }),
  sp_crates: () => paint(22, 22, (g) => { // 쌓은 나무 상자
    const box = (x, y, w, h) => { g.r(x, y, w, h, C.wd2); g.r(x, y, w, 1, C.wd3); g.r(x, y + h - 1, w, 1, C.wd1); g.l(x + 1, y + 1, x + w - 2, y + h - 2, C.wd1); g.r(x, y, 1, h, C.wd3); g.r(x + w - 1, y, 1, h, C.wd1); };
    box(1, 10, 11, 11); box(11, 12, 10, 9); box(5, 1, 10, 9); g.r(7, 4, 6, 1, C.em1);
  }),
  sp_beams_w: () => paint(48, 16, (g) => { // 갱도 버팀목 + 등불(벽 장식)
    g.r(0, 1, 48, 3, C.wd2); g.r(0, 1, 48, 1, C.wd3); g.r(0, 3, 48, 1, C.wd1);
    for (const x of [2, 43]) { g.r(x, 1, 3, 15, C.wd2); g.r(x, 1, 1, 15, C.wd3); }
    g.l(5, 4, 12, 11, C.wd1); g.l(42, 4, 35, 11, C.wd1);
    g.r(23, 4, 1, 3, C.fe2); g.r(21, 7, 5, 6, C.fe1); g.r(22, 8, 3, 4, C.em2); g.p(23, 9, C.cu5); g.r(21, 7, 5, 1, C.fe3);
  }, null),

  // ===== 그림자 성당 =====
  sp_altar: () => paint(36, 26, (g) => { // 제단: 석단 + 보라 제단포 + 금장 + 촛대 + 성배
    g.r(2, 13, 32, 12, C.st1); g.r(2, 13, 32, 1, C.st3); g.r(2, 23, 32, 2, C.st0);
    g.r(4, 13, 28, 8, C.pu1); g.r(4, 13, 28, 1, C.pu3); g.r(4, 20, 28, 1, C.au1); for (let x = 5; x < 31; x += 4) g.p(x, 21, C.au0);
    g.r(16, 14, 4, 5, C.au1); g.r(17, 15, 2, 3, C.pu2); g.r(17, 14, 2, 1, C.au2); // 문장
    for (const x of [6, 29]) { g.r(x, 6, 2, 7, C.fe4); g.r(x - 1, 12, 4, 1, C.au0); g.p(x, 5, C.au2); g.p(x + 1, 4, C.cu4); }
    g.r(16, 9, 4, 2, C.au1); g.r(17, 11, 2, 2, C.au0); g.r(16, 8, 4, 1, C.au2); // 성배
  }),
  sp_pew: () => paint(30, 14, (g) => { // 긴 의자
    g.r(1, 1, 28, 5, C.wd1); g.r(1, 1, 28, 1, C.wd3); for (let x = 4; x < 28; x += 6) g.p(x, 3, C.wd0);
    g.r(1, 7, 28, 3, C.wd2); g.r(1, 7, 28, 1, C.wd4);
    for (const x of [2, 26]) g.r(x, 10, 2, 3, C.wd1);
    g.r(1, 1, 1, 12, C.wd2); g.r(28, 1, 1, 12, C.wd1);
  }),
  sp_window_w: () => paint(26, 16, (g) => { // 스테인드글라스 창 아래쪽(벽 장식)
    g.r(2, 0, 22, 16, C.st1); g.r(4, 0, 18, 13, C.ink);
    const pane = [C.bl2, C.rd1, C.au1, C.gr2, C.pu2, C.bl3];
    for (let y = 0; y < 13; y += 4) for (let x = 4; x < 22; x += 3) g.r(x, y, 2, 3, pane[(x / 3 + y / 4 * 2) % pane.length | 0]);
    g.r(12, 0, 2, 13, C.fe2); g.r(4, 13, 18, 2, C.st2); g.r(4, 13, 18, 1, C.st3);
  }, null),
  sp_bellframe: () => paint(36, 40, (g) => { // 무너진 종틀 + 금 간 청동 종(d3b 랜드마크)
    g.r(3, 4, 3, 34, C.wd1); g.r(3, 4, 1, 34, C.wd2); g.r(30, 10, 3, 28, C.wd1); g.r(30, 10, 1, 28, C.wd2);
    g.l(4, 4, 31, 9, C.wd2); g.l(4, 5, 31, 10, C.wd1); // 기운 대들보
    g.r(17, 7, 2, 4, C.fe2);
    g.e(18, 19, 8, 9, C.cu1); g.r(9, 25, 19, 4, C.cu1); g.e(16, 17, 5, 6, C.cu2); g.p(13, 14, C.cu3); g.r(9, 28, 19, 1, C.au0);
    g.l(20, 12, 23, 20, C.ink); g.l(23, 20, 21, 26, C.ink); // 금
    g.r(1, 37, 34, 2, C.st1); g.e(8, 36, 3, 1, C.st2); g.e(27, 36, 3, 1, C.st2);
  }),
  sp_candlestand: () => paint(10, 22, (g) => { g.r(4, 6, 2, 14, C.fe2); g.r(4, 6, 1, 14, C.fe3); g.r(2, 19, 6, 2, C.fe1); g.r(2, 5, 6, 1, C.au0); g.r(3, 2, 4, 3, C.fe4); g.p(4, 1, C.cu4); g.p(5, 0, C.au2); }),

  // ===== 화산 =====
  sp_obsidian: () => paint(24, 38, (g) => { // 흑요석 비석(화산 랜드마크): 용암 균열이 흐르는 돌기둥
    g.r(5, 4, 14, 31, C.pu0); g.r(7, 1, 10, 4, C.pu0); g.r(5, 4, 3, 31, C.pu1); g.r(8, 1, 2, 4, C.pu1); g.r(16, 4, 3, 31, C.ink);
    g.l(12, 6, 10, 14, C.em1); g.l(10, 14, 13, 22, C.em1); g.l(13, 22, 11, 31, C.em1); g.p(11, 12, C.em2); g.p(12, 20, C.em2); g.p(12, 26, C.cu5);
    g.r(2, 33, 20, 4, C.st1); g.r(2, 33, 20, 1, C.st2); g.p(4, 35, C.em1); g.p(19, 34, C.em1);
  }),
  sp_cinder: () => paint(20, 10, (g) => { g.l(1, 6, 8, 4, C.em0); g.l(8, 4, 13, 6, C.em0); g.l(13, 6, 18, 3, C.em0); g.l(2, 6, 8, 5, C.em1); g.p(8, 4, C.em2); g.l(9, 5, 12, 6, C.em1); g.p(15, 5, C.em2); g.l(6, 5, 5, 8, C.em0); }, null), // 바닥 불씨 균열
  sp_ashpile: () => paint(16, 7, (g) => { g.e(7, 4, 6, 2, C.st1); g.e(6, 3, 4, 1, C.st2); g.p(4, 2, C.st3); g.p(9, 4, C.em1); g.e(13, 5, 2, 1, C.st1); }, null),
  sp_rail_h: () => paint(16, 4, (g) => { g.r(0, 0, 16, 2, C.wd2); g.r(0, 0, 16, 1, C.wd3); g.r(0, 2, 16, 1, C.wd0); for (const x of [1, 9]) g.r(x, 0, 2, 4, C.wd1); g.p(1, 0, C.wd4); g.p(9, 0, C.wd4); }, null), // 다리 난간(가로)
  sp_rail_v: () => paint(4, 16, (g) => { g.r(0, 0, 2, 16, C.wd2); g.r(0, 0, 1, 16, C.wd3); g.r(2, 0, 1, 16, C.wd0); for (const y of [2, 10]) g.r(0, y, 4, 2, C.wd1); }, null),
  sp_bridge_sh: () => paint(16, 3, (g) => { g.r(0, 0, 16, 2, C.em0); g.r(0, 2, 16, 1, C.rd0); for (let x = 1; x < 16; x += 4) g.p(x, 2, C.em0); }, null), // 다리 밑 그림자(용암 위)
};

// 소품 충돌 크기(없으면 placeProp 기본: 폭 = 그림-6 최대 14, 높이 8)
export const SP_BODY = {
  sp_still: { bw: 26, bh: 8 }, sp_shelf: { bw: 28, bh: 6 }, sp_coil: { bw: 12, bh: 6 }, sp_vat: { bw: 12, bh: 6 },
  sp_crystals: { bw: 22, bh: 8 }, sp_spore_altar: { bw: 26, bh: 8 }, sp_stalag: { bw: 8, bh: 6 },
  sp_winch: { bw: 26, bh: 6 }, sp_forge: { bw: 26, bh: 8 }, sp_crates: { bw: 16, bh: 8 },
  sp_altar: { bw: 30, bh: 8 }, sp_pew: { bw: 26, bh: 5 }, sp_bellframe: { bw: 28, bh: 6 }, sp_candlestand: { bw: 6, bh: 4 },
  sp_obsidian: { bw: 16, bh: 8 },
};
const FLAT = new Set(['sp_flasks', 'sp_puddle', 'sp_glass', 'sp_cinder', 'sp_ashpile']);
export const SP_FLICK = new Set(['sp_candlestand']);

/** 픽셀 → 캔버스 텍스처(브라우저) */
export function ensureSetPieceTextures(scene) {
  for (const [key, fn] of Object.entries(SP_TEX)) {
    if (scene.textures.exists(key)) continue;
    const { w, h, px } = fn(), cv = scene.textures.createCanvas(key, w, h), ctx = cv.getContext();
    for (let i = 0; i < px.length; i++) if (px[i]) { ctx.fillStyle = px[i]; ctx.fillRect(i % w, (i / w) | 0, 1, 1); }
    cv.refresh();
  }
}

// ---------- 맵별 'b' 소품 묶음·바닥 흩뿌리기 덮어쓰기(decor.js가 테마 기본 대신 씀) ----------
export const MAP_PROPS = {
  d1: [['pf_mossrock', 2], ['sp_stalag', 2], ['pf_vinerock', 1.5], ['blue_shrooms', 1]],
  d1b: [['pf_mossrock', 2], ['sp_stalag', 1.5], ['pf_stump', 1], ['pf_vinerock', 1.5]],
  d2: [['pv_cart', 1.5], ['sp_crates', 2], ['pv_ore', 2], ['b_barrels', 1]],
  d2b: [['sp_crates', 2], ['pv_ore', 2], ['pv_cart', 1], ['pc_rubble', 1]],
  d3: [['pc_column', 2], ['sp_candlestand', 1.5, { flick: 1, bw: 6, bh: 4 }], ['pc_grave', 1], ['pc_angel', 1]],
  d3b: [['pc_column', 2], ['sp_candlestand', 1.5, { flick: 1, bw: 6, bh: 4 }], ['pc_gargoyle', 1], ['pc_rubble', 1]],
  distillery: [['sp_vat', 2, SP_BODY.sp_vat], ['sp_coil', 1.5, SP_BODY.sp_coil], ['b_barrels', 1], ['sp_candlestand', 1, { flick: 1, bw: 6, bh: 4 }]],
};
export const MAP_SCATTER = {
  distillery: { p: 0.08, list: ['sp_flasks', 'sp_puddle', 'sp_glass'] }, // 바위 더미(pc_rubble)는 보스홀에서 반복돼 뺐다
  d2: { p: 0.08, list: ['pv_rail', 'sp_ashpile', 'pc_rubble', 'sp_cinder'] },
  d2b: { p: 0.08, list: ['pv_rail', 'sp_ashpile', 'pc_rubble', 'sp_cinder'] },
  volcano: { p: 0.1, list: ['pv_ash', 'pv_flower', 'sp_cinder', 'sp_ashpile', 'pc_rubble', 'pv_rail'] },
};

// ---------- 손 배치표: [x, y, key, 옵션] (칸 좌표). dx = 칸 중심에서 px 이동(2칸 폭 소품은 8) ----------
// 던전 공통 틀: 입구방(x1~10) · 전투방(x12~27) · 퍼즐방(x29~42, 손대지 않음) · 휴식방(x44~51) · 보스홀(x53~). b층(86x24)은 y+2
const dun = (o, cfg) => {
  const y = (v) => v + o;
  return [
    [20, y(6), cfg.land, { dx: 8 }],                               // 전투방 위쪽 가운데 랜드마크(통로 9~11행 밖)
    [8, y(7), cfg.a], [5, y(13), cfg.b],                           // 입구방 모서리 묶음
    [15, y(15), cfg.a], [23, y(4), cfg.b], [45, y(13), cfg.c],    // 전투방 아래·위 모서리, 휴식방 구석
    ...cfg.flats.map(([x, yy, k]) => [x, y(yy), k]),
    ...cfg.wall.map(([x, k]) => [x, 0, k, { wall: 1 }]),          // 보스홀 위 벽(0행)에 거는 장식 — 아레나 바닥 칸은 쓰지 않음
  ];
};
const W3 = (a, b, c, k) => [[a, k], [b, k], [c, k]];
export const SETPIECES = {
  d1: dun(0, { land: 'sp_crystals', a: 'sp_stalag', b: 'pf_mossrock', c: 'sp_stalag', flats: [[21, 13, 'blue_shrooms'], [6, 8, 'pf_fern']], wall: W3(60, 66, 72, 'sp_roots_w') }),
  d1b: dun(2, { land: 'sp_spore_altar', a: 'sp_stalag', b: 'pf_mossrock', c: 'pf_stump', flats: [[21, 13, 'pf_fern'], [6, 8, 'pf_fern']], wall: W3(61, 69, 77, 'sp_roots_w') }),
  d2: dun(0, { land: 'sp_winch', a: 'sp_crates', b: 'pv_ore', c: 'sp_crates', flats: [[21, 13, 'sp_ashpile'], [6, 8, 'pv_rail']], wall: W3(60, 66, 72, 'sp_beams_w') }),
  d2b: dun(2, { land: 'sp_forge', a: 'sp_crates', b: 'pv_cart', c: 'sp_crates', flats: [[21, 13, 'sp_cinder'], [6, 8, 'sp_ashpile']], wall: W3(61, 69, 77, 'sp_beams_w') }),
  d3: dun(0, { land: 'sp_altar', a: 'sp_candlestand', b: 'pc_grave', c: 'sp_candlestand', flats: [[21, 13, 'pc_bones'], [6, 8, 'pc_rubble']], wall: W3(60, 66, 72, 'sp_window_w') }),
  d3b: dun(2, { land: 'sp_bellframe', a: 'sp_candlestand', b: 'pc_gargoyle', c: 'sp_candlestand', flats: [[21, 13, 'pc_bones'], [6, 8, 'pc_rubble']], wall: W3(61, 69, 77, 'sp_window_w') }),
  distillery: [
    ...dun(2, { land: 'sp_still', a: 'sp_coil', b: 'sp_vat', c: 'sp_vat', flats: [[21, 13, 'sp_puddle'], [6, 8, 'sp_flasks']], wall: [[58, 'sp_pipes_w'], [64, 'sp_pipes_w'], [74, 'sp_pipes_w'], [80, 'sp_pipes_w']] }),
    [25, 7, 'sp_shelf', { dx: 8 }], [20, 17, 'sp_shelf', { dx: 8 }],
  ],
  // 성당 본당(오른쪽 큰 방, 26·34행 기둥 열 사이): 북쪽 제단 + 긴 의자 2x2(가운데 56~59열 통로 비움) + 촛대, 본당 입구 벽 스테인드글라스
  // 아래쪽 흙바닥(서쪽 큰 방): 묘역(묘비 줄) + 회랑 기둥
  cathedral: [
    [56, 28, 'sp_altar', { dx: 8 }], [54, 28, 'sp_candlestand'], [59, 28, 'sp_candlestand'],
    [52, 30, 'sp_pew', { dx: 8 }], [52, 32, 'sp_pew', { dx: 8 }], [60, 30, 'sp_pew', { dx: 8 }], [60, 32, 'sp_pew', { dx: 8 }],
    [53, 22, 'sp_window_w', { wall: 1 }], [63, 22, 'sp_window_w', { wall: 1 }],
    [15, 27, 'pc_grave'], [17, 27, 'pc_grave2'], [19, 27, 'pc_grave'], [15, 30, 'pc_grave2'], [17, 30, 'pc_grave'], [19, 30, 'pc_cross'],
    [16, 33, 'pc_bones', { flat: 1 }], [21, 25, 'sp_candlestand'],
    [26, 31, 'pc_column'], [26, 34, 'pc_column'], [28, 27, 'pc_column'], [28, 30, 'pc_column'],
    [38, 42, 'sp_candlestand'], [36, 45, 'pc_grave'], [38, 45, 'pc_grave2'], [36, 48, 'pc_cross'],
    // 북쪽 앞뜰·서쪽 종지기 터: 위 절반이 검은 벽 덩어리뿐이라 어둡게 읽혔다(2026-12-10 재감사 S2) → 벽 창 + 촛대 불빛
    [44, 2, 'sp_window_w', { wall: 1 }], [14, 8, 'sp_window_w', { wall: 1 }], [17, 8, 'sp_window_w', { wall: 1 }],
    [44, 5, 'sp_candlestand'], [34, 7, 'sp_candlestand'], [48, 7, 'sp_candlestand'], [13, 9, 'sp_candlestand'], [17, 9, 'sp_candlestand'],
  ],
  // 마을 연못(동남쪽, 오른쪽·아래 둑 칸 추가): 직사각형 물가를 둥근 웅덩이로 바꾼 뒤 둑 돌·풀로 경계를 흐린다(전부 밟는 바닥 장식)
  town: [[46, 29, 'pf_fern'], [44, 27, 'pc_rubble', { flat: 1 }], [36, 29, 'pf_mossrock', { flat: 1 }], [38, 27, 'pf_violet', { flat: 1 }], [36, 31, 'pf_fern'],
    [47, 30, 'pf_fern'], [46, 32, 'pf_mossrock', { flat: 1 }], [40, 32, 'pf_violet', { flat: 1 }]], // 연못 오른쪽·아래 둑(2026-12-11)
  // 화산: 비어 있던 북서·남서 큰 방 랜드마크 + 묶음
  volcano: [
    [15, 15, 'sp_obsidian'], [14, 13, 'pv_crystal'], [20, 17, 'pv_ore'], [14, 17, 'sp_cinder', { flat: 1 }],
    [24, 41, 'sp_winch', { dx: 8 }], [17, 44, 'sp_crates'], [25, 44, 'pv_cart'], [19, 47, 'sp_ashpile', { flat: 1 }],
    [6, 24, 'sp_obsidian'], [9, 31, 'pv_ore'],
  ],
};

/** K에서 벽·봉인문·바위 안쪽 범위(보스 아레나 칸) — boss.js floodArena와 같은 경계 */
export function arenaCells(grid) {
  let k = null;
  grid.forEach((r, y) => [...r].forEach((c, x) => { if (!k && c === 'K') k = [x, y]; }));
  const a = new Set();
  if (!k) return a;
  const q = [k]; a.add(k.join());
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, c = grid[ny]?.[nx], key = nx + ',' + ny;
      if (!c || a.has(key) || '#hGR|~'.includes(c)) continue;
      a.add(key); q.push([nx, ny]);
    }
  }
  return a;
}

const OBJ_FREE = '.,*#~=|hU'; // 오브젝트가 아닌 지형 문자
/** 소품 하나가 차지하는 칸(발치 충돌 폭 기준). flat·wall은 놓인 칸 하나 */
export function footprint(e, texW = 16) {
  const cx = e.x * TILE + 8 + (e.dx || 0);
  if (e.wall || e.flat) return [[e.x, e.y]];
  const bw = e.bw || Math.min(texW - 6, 14), cells = [];
  for (let tx = Math.floor((cx - bw / 2) / TILE); tx <= Math.floor((cx + bw / 2 - 1) / TILE); tx++) cells.push([tx, e.y]);
  return cells;
}

/**
 * 배치표 검사(순수 함수). 통과한 것만 [{x,y,key,dx,wall,flat,solid,bw,bh,flick}] 로, 걸린 것은 bad[]에 이유와 함께.
 * 규칙: wall = 벽 칸 + 바로 아래가 걸을 수 있는 칸. 그 외 = 바닥('.'·'*', 길 ',' 금지) · 보스 아레나 밖 ·
 *       오브젝트 문자(문·출입구·NPC·퍼즐·상자·적 출현점·표지판 등)에서 1칸 이상 떨어짐 · 서로 겹치지 않음.
 *       통행(막힘·대각선 틈)은 tests/setpieces.test.mjs가 충돌 칸을 벽으로 바꿔 다시 BFS로 확인한다.
 */
export function setPiecePlan(mapId, grid, texW = () => 16) {
  const list = SETPIECES[mapId] || [], ok = [], bad = [];
  const arena = arenaCells(grid), used = new Set();
  for (const [x, y, key, o = {}] of list) {
    const flat = !!(o.flat || FLAT.has(key)) || ['pc_bones', 'pf_fern', 'blue_shrooms', 'pv_rail', 'pc_rubble'].includes(key) && !o.solid;
    const e = { x, y, key, dx: o.dx || 0, wall: !!o.wall, flat, flick: !!(o.flick || SP_FLICK.has(key)), ...(SP_BODY[key] || {}), ...o };
    e.flat = flat; e.solid = !e.wall && !flat;
    const cells = footprint(e, texW(key)), why = [];
    if (e.wall) {
      if (grid[y]?.[x] !== '#') why.push('벽 칸 아님');
      if (!'.,*'.includes(grid[y + 1]?.[x] ?? '#')) why.push('아래가 바닥 아님');
    } else {
      for (const [cx, cy] of cells) {
        const c = grid[cy]?.[cx];
        if (!c || !'.*'.includes(c)) why.push(`${cx},${cy} 바닥 아님(${c})`);
        if (arena.has(cx + ',' + cy)) why.push(`${cx},${cy} 보스 아레나`);
        if (used.has(cx + ',' + cy)) why.push(`${cx},${cy} 겹침`);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = grid[cy + dy]?.[cx + dx]; if (n && !OBJ_FREE.includes(n) && n !== 'b') why.push(`${cx},${cy} 옆 오브젝트 ${n}`); }
      }
    }
    if (why.length) { bad.push({ key, x, y, why }); continue; }
    if (!e.wall) for (const [cx, cy] of cells) used.add(cx + ',' + cy);
    e.cells = cells;
    ok.push(e);
  }
  return { ok, bad };
}

/** 다리('=') 난간·그림자 배치(순수): 다리 칸의 위·아래(가로 다리) 또는 좌·우(세로 다리)가 위험지형이면 그쪽 가장자리에 */
export function bridgeRails(grid) {
  const out = [], haz = (c) => c === '~';
  grid.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== '=') return;
    const up = grid[y - 1]?.[x], dn = grid[y + 1]?.[x], lf = r[x - 1], rt = r[x + 1];
    if (haz(up)) out.push({ x, y, key: 'sp_rail_h', side: 'n' });
    if (haz(dn)) { out.push({ x, y, key: 'sp_rail_h', side: 's' }); out.push({ x, y: y + 1, key: 'sp_bridge_sh', side: 'sh' }); }
    if (haz(lf)) out.push({ x, y, key: 'sp_rail_v', side: 'w' });
    if (haz(rt)) out.push({ x, y, key: 'sp_rail_v', side: 'e' });
  }));
  return out;
}
