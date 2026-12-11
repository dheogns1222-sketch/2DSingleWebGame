// 바람·전격 트리 아이콘 6종(코드 도트, 24px). 새 원화 없이 palette.json 색만 쓴다.
// 광원 좌상단, 명암 3단 + 어두운 색조 외곽선(순흑 금지).  사용: node tools/icons-wind.mjs
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '../assets/sprites');
const N = 24;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// 램프: [외곽선, 어둠, 중간, 밝음, 하이라이트]
const R = {
  teal: ['#16282a', '#3f8987', '#4fcdc6', '#a3f6f4', '#f9fbff'],
  green: ['#1f3e23', '#579b4a', '#69c562', '#a5f58d', '#f9fbff'],
  gray: ['#21283e', '#60646a', '#929498', '#c5c8cd', '#f9fbff'],
  gold: ['#2e1f1c', '#a86d3d', '#e5b34b', '#fae47c', '#f9fbff'],
  blue: ['#21283e', '#3e74c1', '#69a6de', '#a3c9ed', '#f9fbff'],
};
function canvas() { return Array.from({ length: N }, () => Array(N).fill(null)); }
// 칸에 [램프, 단계(1~4)] 기록. 단계가 높은 쪽이 이김
function put(g, x, y, ramp, lv) {
  x = Math.round(x); y = Math.round(y);
  if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return;
  const c = g[y][x];
  if (!c || c[1] <= lv) g[y][x] = [ramp, lv];
}
function line(g, x0, y0, x1, y1, ramp, lv, w = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    for (let dy = 0; dy < w; dy++) for (let dx = 0; dx < w; dx++) put(g, x + dx, y + dy, ramp, lv);
  }
}
// 호: 중심, 반지름, 각(도) 범위, 굵기, 단계를 각도에 따라 바꿈
function arc(g, cx, cy, r, a0, a1, ramp, w, lvFn) {
  for (let a = a0; a <= a1; a += 2) {
    const t = (a - a0) / (a1 - a0 || 1), rad = a * Math.PI / 180;
    for (let k = 0; k < w; k++) put(g, cx + Math.cos(rad) * (r - k), cy + Math.sin(rad) * (r - k), ramp, lvFn(t, k));
  }
}
async function save(key, g) {
  const buf = Buffer.alloc(N * N * 4);
  const out = (x, y) => x >= 0 && y >= 0 && x < N && y < N && g[y][x];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let col = null;
    if (g[y][x]) col = R[g[y][x][0]][g[y][x][1]];
    else { // 외곽선: 이웃 4방향 중 칠한 칸의 램프 어두운 색
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => out(x + dx, y + dy)).find(Boolean);
      if (nb) col = R[nb[0]][0];
    }
    if (!col) continue;
    const [r, gg, b] = hex(col), i = (y * N + x) * 4;
    buf[i] = r; buf[i + 1] = gg; buf[i + 2] = b; buf[i + 3] = 255;
  }
  await sharp(buf, { raw: { width: N, height: N, channels: 4 } }).png().toFile(join(DIR, key + '.png'));
  console.log(key);
}
const sh = (t, k) => (k === 0 ? (t < 0.5 ? 4 : 3) : k === 1 ? 2 : 1); // 바깥 밝고 안쪽 어둡게

// 1) 바람 칼날: 좌하→우상 초승달 칼날 2겹(청록)
{ const g = canvas();
  arc(g, 8, 17, 13, -90, 5, 'teal', 4, (t, k) => (k === 0 ? (t < 0.4 ? 4 : 3) : k === 3 ? 1 : 2));
  arc(g, 6, 19, 7, -80, 0, 'teal', 2, (t, k) => (k === 0 ? 3 : 1));
  put(g, 9, 4, 'teal', 4); put(g, 10, 4, 'teal', 4);
  await save('icon_wind_blade', g); }
// 2) 회오리: 위에서 본 나선(초록), 가운데 눈
{ const g = canvas();
  for (let a = 0; a < 760; a += 3) {
    const r = 1.5 + a / 760 * 9, rad = a * Math.PI / 180, t = a / 760;
    const lv = t < 0.25 ? 1 : Math.sin(rad + 2.4) > 0.2 ? 3 : 2;
    for (let k = 0; k < 2; k++) put(g, 12 + Math.cos(rad) * (r - k * 0.9), 12 + Math.sin(rad) * (r - k * 0.9), 'green', k ? Math.max(1, lv - 1) : lv);
  }
  put(g, 12, 12, 'green', 4); put(g, 7, 6, 'green', 4); put(g, 8, 5, 'green', 4);
  await save('icon_whirl', g); }
// 3) 돌풍: 끝이 말린 가로 바람 줄 3개(회색 + 연두 끝)
{ const g = canvas();
  const rows = [[3, 6, 15], [2, 12, 18], [5, 18, 13]];
  for (const [x0, y, len] of rows) {
    line(g, x0, y, x0 + len, y, 'gray', 3, 1); line(g, x0 + 1, y + 1, x0 + len, y + 1, 'gray', 2, 1);
    arc(g, x0 + len, y - 2, 3, -90, 100, 'green', 2, (t, k) => (k ? 2 : t < 0.5 ? 4 : 3));
  }
  put(g, 3, 6, 'gray', 4); put(g, 2, 12, 'gray', 4); put(g, 5, 18, 'gray', 4);
  await save('icon_gust', g); }
// 4) 용오름: 세로 깔때기(위 넓고 아래 좁음), 띠마다 명암 교대 + 흙먼지
{ const g = canvas();
  for (let y = 2; y <= 20; y++) {
    const t = (y - 2) / 18, half = 9 - t * 7.5, cx = 12 + Math.sin(t * 3.2) * 2;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const u = (x - (cx - half)) / (2 * half + 0.01);
      const band = (y + Math.round(u * 3)) % 4 < 2;
      put(g, x, y, 'green', u < 0.3 ? (band ? 4 : 3) : u > 0.75 ? 1 : band ? 3 : 2);
    }
  }
  line(g, 5, 21, 9, 21, 'gray', 2); line(g, 15, 21, 19, 21, 'gray', 2); put(g, 4, 20, 'gray', 3); put(g, 20, 20, 'gray', 3);
  await save('icon_tornado', g); }
// 5) 순풍: 오른쪽으로 겹친 꺾쇠 화살 2개 + 꼬리 줄(연두)
{ const g = canvas();
  for (const ox of [4, 11]) {
    line(g, ox, 4, ox + 7, 11, 'green', ox === 4 ? 2 : 3, 3);
    line(g, ox + 7, 11, ox, 18, 'green', ox === 4 ? 1 : 2, 3);
    put(g, ox, 4, 'green', 4); put(g, ox + 1, 5, 'green', 4);
  }
  line(g, 1, 11, 4, 11, 'gray', 3);
  await save('icon_tailwind', g); }
// 6) 연쇄 번개: 굵은 지그재그 번개 + 옆으로 갈라지는 갈래, 끝 푸른 점
{ const g = canvas();
  const P = [[14, 2], [8, 11], [13, 11], [6, 21]];
  for (let i = 0; i < 3; i++) line(g, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 'gold', i === 1 ? 4 : 3, 2);
  line(g, 13, 11, 19, 15, 'gold', 2, 1); line(g, 19, 15, 18, 20, 'gold', 2, 1);
  for (const [x, y] of [[18, 20], [6, 21]]) { put(g, x, y, 'blue', 3); put(g, x + 1, y, 'blue', 2); put(g, x, y - 1, 'blue', 4); }
  put(g, 14, 2, 'gold', 4);
  await save('icon_arc_bolt', g); }
