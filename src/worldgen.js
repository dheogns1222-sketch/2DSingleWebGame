// 큰 월드(바람결 들판) 절차 생성 — 결정적 난수라 매번 같은 지형.
// 지역: 중앙 초원 / 북서 숲 / 북동 호수 / 남서 폐허 / 남동 늪. 길(,)이 모든 주요 지점을 잇고 물을 만나면 다리(=)를 놓는다.
export const WORLD_W = 112, WORLD_H = 72;

function rng(seed) {
  let a = seed >>> 0;
  return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function regionAt(x, y) {
  const cx = WORLD_W / 2, cy = WORLD_H / 2;
  if ((x - cx) ** 2 / 400 + (y - cy) ** 2 / 160 < 1) return 'meadow';
  if (y < cy) return x < cx ? 'forest' : 'lake';
  return x < cx ? 'ruins' : 'swamp';
}
export const REGION_NAMES = { meadow: '중앙 초원', forest: '속삭이는 숲', lake: '거울 호수', ruins: '잊힌 폐허', swamp: '안개 늪' };
export const REGION_ENEMIES = {
  meadow: ['slime', 'bat'],
  forest: ['wolf', 'vine', 'bat'],
  lake: ['toad', 'wisp', 'crab'],
  ruins: ['skeleton', 'bandit', 'mudgolem'],
  swamp: ['toad', 'slime', 'vine'],
};

export function genWorld() {
  const W = WORLD_W, H = WORLD_H, R = rng(20261202);
  const g = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.')));
  const inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
  const set = (x, y, c) => { if (inside(x, y)) g[y][x] = c; };
  const blob = (cx, cy, rx, ry, c, rough = 0.25) => {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const d = (x - cx) ** 2 / (rx * rx) + (y - cy) ** 2 / (ry * ry);
        if (d < 1 - rough + R() * rough * 2) set(x, y, c);
      }
  };

  // 바닥 변형(꽃밭·이끼)
  for (let i = 0; i < 90; i++) blob(2 + Math.floor(R() * (W - 4)), 2 + Math.floor(R() * (H - 4)), 2 + R() * 3, 1 + R() * 2, '*', 0.5);
  // 북서 숲: 나무 덩어리 촘촘히
  for (let i = 0; i < 55; i++) blob(3 + Math.floor(R() * 48), 3 + Math.floor(R() * 28), 1 + R() * 3, 1 + R() * 2.5, '#', 0.4);
  // 북동 호수
  blob(86, 15, 17, 9, '~', 0.15);
  blob(74, 22, 6, 4, '~', 0.2);
  // 강: 호수에서 남서쪽으로
  let rx = 72, ry = 24;
  while (ry < H - 2) {
    for (let k = -1; k <= 1; k++) set(rx + k, ry, '~');
    ry++;
    if (R() < 0.55) rx -= 1;
    if (rx < 6) break;
  }
  // 남서 폐허: 무너진 벽 사각형들
  for (let i = 0; i < 10; i++) {
    const x0 = 5 + Math.floor(R() * 38), y0 = 42 + Math.floor(R() * 22), w = 4 + Math.floor(R() * 5), h = 3 + Math.floor(R() * 4);
    for (let x = x0; x <= x0 + w; x++) { if (R() < 0.8) set(x, y0, '#'); if (R() < 0.8) set(x, y0 + h, '#'); }
    for (let y = y0; y <= y0 + h; y++) { if (R() < 0.8) set(x0, y, '#'); if (R() < 0.8) set(x0 + w, y, '#'); }
  }
  // 남동 늪: 작은 웅덩이 여럿
  for (let i = 0; i < 24; i++) blob(62 + Math.floor(R() * 46), 42 + Math.floor(R() * 26), 1 + R() * 2.5, 1 + R() * 2, '~', 0.4);
  // 북쪽 경계는 숲 띠
  for (let x = 1; x < W - 1; x++) if (R() < 0.6) set(x, 1, '#');

  // ---- 랜드마크 ----
  const P = {
    T: [56, 1], d1: [12, 12], d2: [104, 40], d3: [30, 66],
    shrine: [56, 34], dock: [80, 26], camp: [94, 58], tower: [18, 50], grove: [40, 8],
  };
  // 주요 지점 주변 비우기
  for (const [, [x, y]] of Object.entries(P)) blob(x, y, 4, 3, '.', 0.05);
  set(P.T[0], 0, '#');

  // 길: L자로 이어 붙이며 물은 다리로
  const road = (a, b) => {
    let [x, y] = a;
    const [tx, ty] = b;
    const step = (nx, ny) => {
      x = nx; y = ny;
      if (!inside(x, y)) return;
      const c = g[y][x];
      if (c === '~') g[y][x] = '=';
      else if (c !== '=') g[y][x] = ',';
    };
    const horizFirst = R() < 0.5;
    if (horizFirst) { while (x !== tx) step(x + Math.sign(tx - x), y); while (y !== ty) step(x, y + Math.sign(ty - y)); }
    else { while (y !== ty) step(x, y + Math.sign(ty - y)); while (x !== tx) step(x + Math.sign(tx - x), y); }
  };
  road([56, 2], P.shrine);
  road(P.shrine, P.d1); road(P.shrine, P.d2); road(P.shrine, P.d3);
  road(P.shrine, P.dock); road(P.shrine, P.camp); road(P.shrine, P.tower); road(P.d1, P.grove); road(P.grove, [56, 2]);
  road(P.tower, P.d3); road(P.camp, P.d2);

  // ---- 오브젝트 배치 ----
  const put = (x, y, c) => { if (inside(x, y)) g[y][x] = c; };
  put(P.T[0], P.T[1], 'T');
  put(P.d1[0], P.d1[1], '1'); put(P.d2[0], P.d2[1], '2'); put(P.d3[0], P.d3[1], '3');
  // 표지판 순서 = 표지판 대사 순서(위→아래, 왼→오 스캔 순)
  put(42, 9, 'N');   // 0 숲 비석
  put(58, 33, 'N');  // 1 중앙 제단 쪽지
  put(82, 27, 'N');  // 2 선착장 안내
  put(20, 52, 'N');  // 3 폐허 탑 비석
  put(92, 57, 'N');  // 4 늪 야영지 쪽지
  // 상자
  for (const [x, y] of [[38, 7], [96, 57], [16, 49], [62, 60], [24, 22], [100, 30]]) put(x, y, 'o');
  // 채집
  for (let i = 0; i < 26; i++) { const x = 3 + Math.floor(R() * (W - 6)), y = 3 + Math.floor(R() * (H - 6)); if (g[y][x] === '.' || g[y][x] === '*') put(x, y, 'H'); }
  for (const [x, y] of [[66, 12], [79, 27], [60, 50], [88, 48]]) put(x, y, 'W');
  // 장식(나무 큰 것·폐허 기둥·버섯·모닥불)
  for (let i = 0; i < 40; i++) { const x = 3 + Math.floor(R() * (W - 6)), y = 3 + Math.floor(R() * (H - 6)); if (g[y][x] === '.') put(x, y, regionAt(x, y) === 'ruins' ? 'p' : regionAt(x, y) === 'swamp' ? 'm' : 'b'); }
  put(94, 60, 'c'); put(57, 36, 'c');
  // 숨은 방: 폐허 탑 남쪽, 금 간 벽 뒤 상자
  for (let x = 8; x <= 14; x++) { put(x, 58, '#'); put(x, 62, '#'); }
  for (let y = 58; y <= 62; y++) { put(8, y, '#'); put(14, y, '#'); }
  for (let y = 59; y <= 61; y++) for (let x = 9; x <= 13; x++) put(x, y, '*');
  put(11, 58, 'x'); put(11, 60, 'o'); put(9, 59, 'H'); put(13, 61, 'H');
  // 호수 낚시 선착장
  for (let x = 79; x <= 83; x++) put(x, 25, '=');
  // 적 출현점: 지역별
  for (let i = 0; i < 34; i++) { const x = 4 + Math.floor(R() * (W - 8)), y = 6 + Math.floor(R() * (H - 10)); if (g[y][x] === '.' || g[y][x] === '*') put(x, y, 'E'); }
  // 필드 보스: 공터를 만들고 길로 잇는다
  for (const [x, y] of [[30, 18], [98, 66], [24, 44], [66, 66]]) { blob(x, y, 4, 3, '.', 0.05); road(P.shrine, [x, y + 2]); put(x, y, 'Q'); }
  return g.map((r) => r.join(''));
}

// 필드 보스 위치 → 종류
export const MINI_AT = { '30,18': 'alpha_wolf', '98,66': 'king_slime', '24,44': 'knight', '66,66': 'mimic' };
