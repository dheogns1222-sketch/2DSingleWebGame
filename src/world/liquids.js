// 위험지형(물·용암·늪) 절차 연출 층 — 타일 위(깊이 0.5)에 얹는 1배 도트 캔버스. 시각 전용(충돌·피해 판정은 타일 그대로).
// 예전 방식(위험지형 2프레임 교대 + 반전 짝)은 16px 반복·좌우 대칭 무늬가 넓은 용암에서 그대로 보였다 → 바탕 타일은 정지,
// 움직임은 전부 이 층: 서로 다른 주기(128·80·176px)의 값 노이즈 표를 정수 픽셀 단위로 흘려 겹치므로 반복이 안 보인다.
//   물 = 천천히 흐르는 물결 밝기 무늬 + 물가 거품(밀려왔다 빠짐) + 드문 반짝임
//   용암 = 흐름 방향이 있는 밝기 물결(전면 재채색) + 밝은 균열 + 가끔 기포·불씨 + 가장자리 1px 열기 일렁임
//   늪 = 느린 탁한 물결 + 거품 방울(올라와 터짐)
// 도트 규칙: 색은 tools/palette.json 고정색만(tests/liquids.test.mjs가 검사), 반투명 없음, 이동은 정수 픽셀,
// 갱신은 카메라에 보이는 칸(+1칸)만, 10Hz(도트 애니 속도). 순수 함수(마스크·렌더)는 Phaser 없이 테스트·미리보기에서 쓴다.
const T = 16;

// ---------- 테마별 설정 ----------
// mode: water | lava | swamp. cover = 액체 칸 전체를 다시 칠함(용암·늪: 바탕 타일 무늬를 완전히 가린다)
// flow = 흐름 방향(초당 px, 정수 단위로 끊어 이동)
export const LIQUIDS = {
  // town: 연못이 130ms당 1% 미만으로 거의 정지해 보였다(2026-12-10 감사) → 물결 마루를 두껍게(crest) + 물방울 동심원(rings)
  town: { mode: 'water', ramp: ['#3e74c1', '#69a6de', '#a3c9ed', '#f9fbff'], foam: ['#a3c9ed', '#f9fbff'], flow: [5, 1], crest: 0.04, rings: true },
  cave: { mode: 'water', ramp: ['#384867', '#3e74c1', '#69a6de', '#a3c9ed'], foam: ['#69a6de', '#a3c9ed'], flow: [2, 0.5] },
  cathedral: { mode: 'water', ramp: ['#21283e', '#384867', '#384867', '#69a6de'], foam: ['#384867', '#69a6de'], flow: [1.5, 0.4], dim: true },
  church: { mode: 'water', ramp: ['#21283e', '#384867', '#384867', '#69a6de'], foam: ['#384867', '#69a6de'], flow: [1.5, 0.4], dim: true },
  volcano: { mode: 'lava', flow: [0.6, 4] },
  mine: { mode: 'lava', flow: [3, 0.6] },
  forest: { mode: 'swamp', flow: [1, 0.4] },
};
// 용암 램프(어두운 껍질 → 백열). 늪 램프(어두운 물 → 이끼 빛)
const LAVA = ['#492419', '#912c2d', '#ba4d0d', '#d6782e', '#f39831', '#e5b34b', '#fae47c'];
const SWAMP = ['#16282a', '#1f3e23', '#194547', '#416b3d', '#579b4a', '#a5f58d'];
/** 이 모듈이 칠할 수 있는 모든 색(테스트가 palette.json과 대조) */
export const LIQUID_COLORS = [...new Set([...LAVA, ...SWAMP, ...Object.values(LIQUIDS).flatMap((c) => [...(c.ramp || []), ...(c.foam || [])])])];

const rgbOf = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** 색 → 32비트 RGBA(리틀엔디언 Uint32 쓰기용) */
const u32 = (h) => { const [r, g, b] = rgbOf(h); return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; };

// ---------- 결정적 해시·주기 노이즈 표 ----------
export const hash3 = (a, b, c) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const tables = new Map();
/** N×N 주기 값 노이즈(0~1). 격자 간격 lx·ly는 N의 약수 → 가장자리가 이어진다 */
function table(N, lx, ly, seed) {
  const k = `${N}:${lx}:${ly}:${seed}`;
  if (tables.has(k)) return tables.get(k);
  const nx = N / lx, ny = N / ly, t = new Float32Array(N * N);
  const L = (i, j) => hash3(((i % nx) + nx) % nx, ((j % ny) + ny) % ny, seed);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / lx, fy = y / ly, ix = Math.floor(fx), iy = Math.floor(fy);
    const sx = fx - ix, sy = fy - iy, u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy);
    const a = L(ix, iy), b = L(ix + 1, iy), c = L(ix, iy + 1), d = L(ix + 1, iy + 1);
    t[y * N + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const o = { N, t };
  tables.set(k, o);
  return o;
}

// ---------- 마스크 ----------
/**
 * 액체 픽셀 마스크 + 물가까지 거리.
 * @param grid  패딩된 격자
 * @param cells autotile() 결과 cells — 위험지형 칸은 liq(256, 1=액체 그대로 남은 픽셀)를 갖는다. 목록에 없는 '~' 칸은 전부 액체
 * @returns {{ W, H, dist: Uint8Array }} W·H = 월드 px. dist 0 = 액체 아님, 1 = 물가 바로 안쪽 … 최대 8
 */
export function buildLiquidMask(grid, cells) {
  const Hc = grid.length, Wc = grid[0].length, W = Wc * T, H = Hc * T;
  const dist = new Uint8Array(W * H);
  const over = new Map();
  for (const c of cells || []) if (c.liq) over.set(c.y * Wc + c.x, c.liq);
  let any = false;
  for (let cy = 0; cy < Hc; cy++) for (let cx = 0; cx < Wc; cx++) {
    if (grid[cy][cx] !== '~') continue;
    any = true;
    const m = over.get(cy * Wc + cx);
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) if (!m || m[py * T + px]) dist[(cy * T + py) * W + cx * T + px] = 255;
  }
  if (!any) return null;
  // 두 번 훑는 체비쇼프 거리(걸을 수 있는 물가 = 0), 8에서 자름. 벽·맵 끝은 물가로 치지 않는다(벽 밑에 거품 테두리가 생기지 않게)
  const wall = (x, y) => { const ch = grid[Math.floor(y / T)]?.[Math.floor(x / T)]; return ch == null || ch === '#' || ch === 'h' || ch === 'U'; };
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 8 : dist[y * W + x] || (wall(x, y) ? 8 : 0));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!dist[i]) continue;
    dist[i] = Math.min(8, 1 + Math.min(at(x - 1, y), at(x, y - 1), at(x - 1, y - 1), at(x + 1, y - 1)));
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; if (!dist[i]) continue;
    dist[i] = Math.min(dist[i], 1 + Math.min(at(x + 1, y), at(x, y + 1), at(x + 1, y + 1), at(x - 1, y + 1)));
  }
  return { W, H, dist };
}

// ---------- 렌더 ----------
const EV = 24; // 기포·반짝임 사건 격자(px)
const mod = (v, N) => ((v % N) + N) % N;
/** 보이는 범위의 액체 픽셀마다 shade(x, y, d, a, b, c) → 색(0 = 그리지 않음). a·b·c = 흐르는 노이즈 세 층. 나머지 연산 없이 열 인덱스를 하나씩 민다 */
function scan(o32, ow, ox, oy, x0, y0, x1, y1, mask, L, shade) {
  const { W, dist } = mask;
  let n = 0;
  const [A, B, C] = L;
  for (let y = y0; y < y1; y++) {
    const ra = mod(y - A.oy, A.N) * A.N, rb = mod(y - B.oy, B.N) * B.N, rc = mod(y - C.oy, C.N) * C.N;
    let ia = mod(x0 - A.ox, A.N), ib = mod(x0 - B.ox, B.N), ic = mod(x0 - C.ox, C.N);
    const row = y * W, orow = (y - oy) * ow - ox;
    for (let x = x0; x < x1; x++) {
      const d = dist[row + x];
      if (d) {
        const col = shade(x, y, d, A.t[ra + ia], B.t[rb + ib], C.t[rc + ic]);
        if (col) { o32[orow + x] = col; n++; }
      }
      if (++ia === A.N) ia = 0;
      if (++ib === B.N) ib = 0;
      if (++ic === C.N) ic = 0;
    }
  }
  return n;
}
/** 노이즈 층: 표 + 정수 오프셋(시각 t에서 흐른 픽셀) */
const layer = (tab, ox, oy) => ({ N: tab.N, t: tab.t, ox, oy });

/**
 * 한 장면(시각 t초)을 out(RGBA, ow×oh)에 그린다. ox·oy = out 왼쪽 위의 월드 px. 액체가 아닌 곳은 투명(0).
 * @returns 칠한 픽셀 수
 */
export function renderLiquid(out, ow, oh, ox, oy, t, mask, cfg) {
  const o32 = new Uint32Array(out.buffer, out.byteOffset, ow * oh);
  o32.fill(0);
  const mode = cfg.mode, [fx, fy] = cfg.flow;
  const x0 = Math.max(0, ox), y0 = Math.max(0, oy), x1 = Math.min(mask.W, ox + ow), y1 = Math.min(mask.H, oy + oh);
  if (x1 <= x0 || y1 <= y0) return 0;
  // 층마다 다른 주기·속도·방향 → 겹친 무늬 모양이 계속 바뀐다(단순 평행 이동으로 보이지 않게). 이동은 정수 px
  const fl = (k, j = 0) => [Math.floor(t * fx * k + t * j), Math.floor(t * fy * k)];
  const water = mode === 'water';
  const L = [
    // 용암·늪 격자 간격(20·24px)은 타일 16px 배수가 아니다 → 무늬 덩어리가 칸에 맞춰 줄 서지 않는다(2026-12-10 "ㄷ" 균열 반복)
    layer(water ? table(128, 32, 4, 11) : table(120, 20, 24, 11), ...fl(1)),
    layer(table(80, water ? 16 : 8, water ? 4 : 8, 23), ...fl(1.7, -0.6)),
    layer(table(176, 44, 44, 37), ...fl(0.3)),
  ];
  const { W, dist } = mask;
  let n = 0;
  const put = (x, y, c) => { if (x >= x0 && y >= y0 && x < x1 && y < y1) { o32[(y - oy) * ow + (x - ox)] = c; n++; } };
  const liqAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= mask.H ? 0 : dist[y * W + x]);

  if (mode === 'lava') {
    const R = LAVA.map(u32);
    n += scan(o32, ow, ox, oy, x0, y0, x1, y1, mask, L, (x, y, d, a, b, c) => {
      if (d === 1) return Math.sin(t * 5 + x * 0.9 + y * 0.7) > 0.3 ? R[5] : R[3]; // 가장자리 1px 열기 일렁임
      const v = a * 0.5 + b * 0.3 + c * 0.35 - 0.1 - (d < 4 ? 0.06 * (4 - d) : 0); // 물가 쪽은 식어 껍질
      // 흐르는 밝은 균열(가는 선): b(80px 주기) 하나의 등고선이면 같은 "ㄷ" 모양이 80px마다 되풀이됐다 → c(176px)를 섞어 주기 880px
      if (v > 0.4 && v < 0.68 && Math.abs(b * 0.6 + c * 0.4 - 0.5) < 0.026 && a > 0.5) return R[6];
      return R[v < 0.22 ? 0 : v < 0.32 ? 1 : v < 0.46 ? 2 : v < 0.58 ? 3 : v < 0.68 ? 4 : v < 0.76 ? 5 : 6];
    });
    events(t, x0, y0, x1, y1, cfg, 2.4, 0.33, 0.9, (px, py, f) => { // 기포 → 터짐 → 불씨
      if (liqAt(px, py) < 3) return;
      if (f < 0.25) put(px, py, R[6]);
      else if (f < 0.55) { for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) put(px + dx, py + dy, R[5]); put(px, py, R[1]); }
      else if (f < 0.7) { for (const [dx, dy] of [[0, -2], [-2, 0], [2, 0], [0, 2], [-1, -1], [1, 1]]) put(px + dx, py + dy, R[6]); }
      else { const h = Math.floor((f - 0.7) / 0.3 * 6); put(px - 1, py - 2 - h, R[6]); put(px + 2, py - 1 - Math.floor(h * 0.7), R[4]); }
    });
    return n;
  }

  if (mode === 'swamp') {
    const S = SWAMP.map(u32);
    n += scan(o32, ow, ox, oy, x0, y0, x1, y1, mask, L, (x, y, d, a, b, c) => {
      const v = a * 0.45 + b * 0.25 + c * 0.4 - 0.05;
      if (v > 0.7 && a > 0.64) return S[2];                                 // 얕은 곳 탁한 청록
      if (Math.abs(b - 0.5) < 0.02 && a > 0.5) return S[3];                // 느린 물결 줄(이끼 빛)
      if (d === 1 && Math.sin(t * 1.3 + (x + y) * 0.35) > 0.75) return S[3]; // 물가에 이는 잔물결
      return v < 0.42 ? S[0] : S[1];
    });
    events(t, x0, y0, x1, y1, cfg, 3.2, 0.45, 1.6, (px, py, f) => { // 거품 방울: 점 → 고리 → 터짐
      if (liqAt(px, py) < 3) return;
      if (f < 0.3) put(px, py, S[4]);
      else if (f < 0.75) { put(px, py - 1, S[4]); put(px - 1, py, S[3]); put(px + 1, py, S[3]); put(px, py + 1, S[3]); put(px, py, S[0]); if (f > 0.5) put(px - 1, py - 1, S[5]); }
      else if (f < 0.88) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) put(px + dx, py + dy, S[3]);
    });
    return n;
  }

  // 물: 바탕 타일 위에 밝은 물결 줄·어두운 골·물가 거품만 얹는다(나머지는 투명 → 타일이 보임)
  const P = cfg.ramp.map(u32), F = cfg.foam.map(u32);
  n += scan(o32, ow, ox, oy, x0, y0, x1, y1, mask, L, (x, y, d, a, b, c) => {
    if (d <= 3) { // 물가 거품: 자리마다 위상이 다른 물결이 0→3px 밀려왔다 빠진다. 끊긴 곳(b 낮음)은 거품 없음
      const reach = Math.floor(3.99 * (0.5 + 0.5 * Math.sin(t * 1.4 + c * 12.6)));
      if (d === reach && b > 0.3) return F[1];
      if (d < reach && b > 0.55) return F[0];
    }
    const v = a * 0.6 + b * 0.4;
    if (Math.abs(v - 0.6) < (cfg.crest || 0.018)) return P[2];  // 물결 마루(밝은 가로 줄)
    if (v > 0.8) return P[1];                    // 밝게 비친 면
    if (v < 0.22 && c < 0.5) return P[0];        // 어두운 골
    return 0;
  });
  events(t, x0, y0, x1, y1, cfg, 2.0, cfg.dim ? 0.15 : 0.3, 0.45, (px, py, f) => { // 드문 반짝임(점 → 십자 → 점)
    if (liqAt(px, py) < 3) return;
    put(px, py, P[3]);
    if (f > 0.2 && f < 0.7) { put(px - 1, py, P[2]); put(px + 1, py, P[2]); put(px, py - 1, P[2]); put(px, py + 1, P[2]); }
  });
  if (cfg.rings) events(t, x0, y0, x1, y1, { mode: 'ring' }, 2.6, 0.35, 1.2, (px, py, f) => { // 물방울 동심원: 반지름 1→5px로 퍼지며 끊긴 고리
    if (liqAt(px, py) < 6) return;
    const r = 1 + Math.floor(f * 5), c = f < 0.6 ? P[2] : P[1];
    for (let k = 0; k < 12; k++) { if ((k + Math.floor(f * 8)) % 4 === 3) continue; const a = k / 12 * Math.PI * 2; put(px + Math.round(Math.cos(a) * r), py + Math.round(Math.sin(a) * r * 0.6), c); }
  });
  return n;
}

/**
 * 사건(기포·반짝임) 격자: EV px 칸마다 주기 period 초, 그 주기에 일어날 확률 prob, 지속 life 초.
 * 위치·위상은 (칸, 주기 번호) 해시로 결정 → 같은 시각이면 언제나 같은 그림. draw(x, y, 진행 0~1)
 */
function events(t, x0, y0, x1, y1, cfg, period, prob, life, draw) {
  const s = cfg.mode.length * 7919;
  for (let cy = Math.floor((y0 - 4) / EV); cy <= Math.floor((y1 + 4) / EV); cy++) for (let cx = Math.floor((x0 - 4) / EV); cx <= Math.floor((x1 + 4) / EV); cx++) {
    const P = period * (0.75 + hash3(cx, cy, s + 1) * 0.6), ph = hash3(cx, cy, s + 2) * P;
    const e = Math.floor((t + ph) / P), lt = t + ph - e * P;
    if (lt >= life || hash3(cx, cy, e * 31 + s) >= prob) continue;
    draw(cx * EV + 3 + Math.floor(hash3(cx, e, s + 3) * (EV - 6)), cy * EV + 3 + Math.floor(hash3(cy, e, s + 4) * (EV - 6)), lt / life);
  }
}

// ---------- Phaser 층 ----------
/**
 * 맵 하나의 액체 층을 만든다. 액체가 없거나 설정 없는 테마면 null.
 * scene.textures·scene.add 사용. 반환: { update(dt), destroy(), stats }
 */
export function createLiquidLayer(scene, mask, theme) {
  const cfg = LIQUIDS[theme];
  if (!mask || !cfg) return null;
  const key = 'liq_layer';
  let tex = null, img = null, idata = null, w = 0, h = 0, ox = -1e9, oy = -1e9, acc = 1, t = 0;
  const stats = { n: 0, ms: 0, max: 0, px: 0 };
  const ensure = (vw, vh) => {
    const nw = (Math.ceil(vw / T) + 3) * T, nh = (Math.ceil(vh / T) + 3) * T;
    if (tex && nw <= w && nh <= h) return;
    img?.destroy();
    if (scene.textures.exists(key)) scene.textures.remove(key);
    w = nw; h = nh;
    tex = scene.textures.createCanvas(key, w, h);
    idata = tex.context.createImageData(w, h);
    img = scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(0.5); // 타일(0) 위, 그림자·바닥 장식(1~2)·y정렬 오브젝트 아래
    ox = -1e9;
  };
  return {
    stats,
    update(dt) {
      t += dt; acc += dt;
      const v = scene.cameras.main.worldView;
      ensure(v.width, v.height);
      const nx = (Math.floor(v.x / T) - 1) * T, ny = (Math.floor(v.y / T) - 1) * T;
      const moved = nx !== ox || ny !== oy;
      if (!moved && acc < 0.1) return; // 10Hz 갱신(도트 애니 속도). 카메라가 칸을 넘으면 즉시 다시 그림
      acc = 0; ox = nx; oy = ny;
      const a = performance.now();
      stats.px = renderLiquid(idata.data, w, h, ox, oy, t, mask, cfg);
      tex.context.putImageData(idata, 0, 0);
      tex.refresh();
      img.setPosition(ox, oy);
      const ms = performance.now() - a;
      stats.n++; stats.ms += ms; stats.max = Math.max(stats.max, ms);
    },
    destroy() { img?.destroy(); if (scene.textures.exists(key)) scene.textures.remove(key); img = tex = null; },
  };
}
