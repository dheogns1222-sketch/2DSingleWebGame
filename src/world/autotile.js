// 지형 전환(오토타일) — 순수 함수. Phaser 없이 미리보기(tools/map-preview.mjs)·게임 둘 다 쓴다.
// 칸 종류: f 바닥(풀·돌바닥·장식) > p 길 > H 위험지형(물·용암). 우선순위가 높은 재질이 낮은 칸 안으로 번져
// 둥근 가장자리(바깥/안쪽 모서리 포함)를 만든다. 벽(W)은 번지지 않고, 아래 바닥에 그림자(AO)·벽 윗면에 테두리 빛을 준다.
// 가장자리 흔들림은 월드 픽셀 좌표 노이즈라 이웃 칸끼리 자연스럽게 이어진다. 시각 전용 — 충돌은 칸의 원래 타일 그대로.
import { surfChar } from './tilepick.js';
const T = 16;

const kindOf = (ch, th) => {
  if (ch == null || ch === '#') return 'W';
  if (ch === 'h' || ch === 'U') return 'B'; // 건물(그림이 덮음)
  if (ch === '~') return 'H';
  if (ch === ',') return th.path !== th.floor ? 'p' : 'f';
  if (ch === '=' || ch === '|') return 'N'; // 다리·울타리: 전환 없음
  return 'f';
};
const PRIO = { f: 3, p: 2, H: 1 };

/** 월드 좌표 값 노이즈(격자 6px) 0~1 */
function makeNoise(seed) {
  const L = (i, j) => (Math.imul(seed ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663), 2654435761) >>> 0) / 4294967296;
  return (x, y) => {
    const fx = x / 6, fy = y / 6, ix = Math.floor(fx), iy = Math.floor(fy), sx = fx - ix, sy = fy - iy;
    const u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy);
    const a = L(ix, iy), b = L(ix + 1, iy), c = L(ix, iy + 1), d = L(ix + 1, iy + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
const smin = (a, b, k = 4) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;

/** 아틀라스 팔레트 안에서 한 단계 어둡게/밝게 (팔레트 이탈 방지) */
function makeShade(img) {
  const set = new Set();
  for (let i = 0; i < img.data.length; i += 4) set.add((img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2]);
  const pal = [...set].map((c) => [c >> 16, (c >> 8) & 255, c & 255]);
  const cache = new Map();
  const pick = (c, dir) => {
    const key = ((c[0] << 16) | (c[1] << 8) | c[2]) * 2 + (dir > 0 ? 1 : 0);
    if (cache.has(key)) return cache.get(key);
    const L0 = lum(c[0], c[1], c[2]);
    const tg = dir < 0 ? c.map((v) => v * 0.68) : c.map((v) => Math.min(255, v * 1.22 + 18));
    let best = null, bd = 1e9;
    for (const q of pal) {
      const L = lum(q[0], q[1], q[2]);
      if (dir < 0 ? L >= L0 - 4 : L <= L0 + 4) continue;
      const d = (q[0] - tg[0]) ** 2 + (q[1] - tg[1]) ** 2 + (q[2] - tg[2]) ** 2;
      if (d < bd) { bd = d; best = q; }
    }
    const out = best && bd < 2400 ? best : tg.map(Math.round);
    cache.set(key, out);
    return out;
  };
  return { dark: (c) => pick(c, -1), light: (c) => pick(c, 1) };
}

/**
 * @param o.grid  패딩된 맵 격자(문자열 배열)
 * @param o.data  칸별 타일 번호(2차원 배열, makeTileOf 결과)
 * @param o.th    테마
 * @param o.seed  맵 해시
 * @param o.img   아틀라스 {width,height,data(RGBA)}
 * @returns {{ uniq: Uint8ClampedArray[], cells: {x,y,u,base,liq?}[] }} uniq = 새 16×16 타일들, cells[].u = uniq 번호
 *   liq = 위험지형 칸에서 액체 그대로 남은 픽셀(1) / 물가 번짐·테두리·벽 그림자(0) 256칸 — 액체 연출 층(src/world/liquids.js) 마스크
 */
export function autotile({ grid, data, th, seed, img }) {
  const cols = img.width / T;
  const shade = makeShade(img);
  const noise = makeNoise(seed >>> 0);
  const H = grid.length, Wd = grid[0].length;
  const K = grid.map((row, y) => [...row].map((ch, x) => kindOf(surfChar(grid, x, y), th)));
  const kAt = (x, y) => (y < 0 || y >= H || x < 0 || x >= Wd ? 'W' : K[y][x]);
  const isWall = (k) => k === 'W' || k === 'B';
  const px = (tile, x, y) => { const i = ((Math.floor(tile / cols) * T + y) * img.width + (tile % cols) * T + x) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
  const repTile = { f: th.floor, p: th.path };
  const rim = th.rim !== false;

  const uniq = [], seen = new Map(), cells = [];
  const intern = (buf) => {
    let h = 2166136261;
    for (let i = 0; i < buf.length; i += 4) h = Math.imul(h ^ ((buf[i] << 16) | (buf[i + 1] << 8) | buf[i + 2]), 16777619);
    const key = (h >>> 0).toString(36);
    const list = seen.get(key);
    if (list) for (const u of list) { const o = uniq[u]; let eq = true; for (let i = 0; i < buf.length; i++) if (o[i] !== buf[i]) { eq = false; break; } if (eq) return u; }
    uniq.push(buf);
    (list || seen.set(key, []).get(key)).push(uniq.length - 1);
    return uniq.length - 1;
  };

  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    const a = K[y][x];
    const nb = (dx, dy) => kAt(x + dx, y + dy);
    const spills = [];
    if (a === 'p' || a === 'H') for (const b of ['p', 'f']) {
      if (PRIO[b] <= PRIO[a]) continue;
      const m = (dx, dy) => nb(dx, dy) === b;
      if ([[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([dx, dy]) => m(dx, dy))) spills.push([b, m]);
    }
    const ground = a === 'f' || a === 'p' || a === 'H';
    const aoN = ground && nb(0, -1) === 'W', aoW = ground && nb(-1, 0) === 'W', aoE = ground && nb(1, 0) === 'W';
    const aoNW = ground && !aoN && !aoW && nb(-1, -1) === 'W', aoNE = ground && !aoN && !aoE && nb(1, -1) === 'W';
    const wallTop = a === 'W' && isWall(nb(0, 1));
    const open = (k) => k === 'f' || k === 'p' || k === 'H' || k === 'N';
    const rN = rim && wallTop && open(nb(0, -1)), rW = rim && a === 'W' && open(nb(-1, 0)), rE = rim && a === 'W' && open(nb(1, 0));
    const rNW = rim && wallTop && !rN && !rW && open(nb(-1, -1)), rNE = rim && wallTop && !rN && !rE && open(nb(1, -1));
    // 수관 가장자리(th.canopyEdge, 숲): 바닥과 맞닿은 수관 윗면 칸은 칸 경계에서 일자로 잘려 보였다 → 잎 덩어리 모양(8px 주기 반원)으로 바닥이 파고들고 1px 어두운 테두리
    const ce = th.canopyEdge && wallTop, cN = ce && open(nb(0, -1)), cW = ce && open(nb(-1, 0)), cE = ce && open(nb(1, 0));
    // 다리·둑길(N)이 물·용암과 맞닿은 변: 1px 어두운 테두리(물 위에 놓인 판으로 읽히게)
    const bN = a === 'N' && nb(0, -1) === 'H', bS = a === 'N' && nb(0, 1) === 'H', bW = a === 'N' && nb(-1, 0) === 'H', bE = a === 'N' && nb(1, 0) === 'H';
    if (!spills.length && !aoN && !aoW && !aoE && !aoNW && !aoNE && !rN && !rW && !rE && !rNW && !rNE && !cN && !cW && !cE && !bN && !bS && !bW && !bE) continue;

    // 위험지형 움직임은 액체 연출 층이 맡는다(바탕 타일은 정지) → 프레임 하나만 만든다
    const own = data[y][x], liq = a === 'H' ? new Uint8Array(T * T) : null;
    {
      const buf = new Uint8ClampedArray(T * T * 4);
      for (let py = 0; py < T; py++) for (let qx = 0; qx < T; qx++) {
        let c = px(own, qx, py), keep = 1;
        const wx = x * T + qx, wy = y * T + py, cx = qx + 0.5, cy = py + 0.5;
        for (const [b, m] of spills) {
          const ds = [];
          if (m(0, -1)) ds.push(cy); if (m(0, 1)) ds.push(T - cy); if (m(-1, 0)) ds.push(cx); if (m(1, 0)) ds.push(T - cx);
          if (m(-1, -1) && !m(-1, 0) && !m(0, -1)) ds.push(Math.hypot(cx, cy));
          if (m(1, -1) && !m(1, 0) && !m(0, -1)) ds.push(Math.hypot(T - cx, cy));
          if (m(-1, 1) && !m(-1, 0) && !m(0, 1)) ds.push(Math.hypot(cx, T - cy));
          if (m(1, 1) && !m(1, 0) && !m(0, 1)) ds.push(Math.hypot(T - cx, T - cy));
          if (!ds.length) continue;
          const d = ds.reduce((s, v) => smin(s, v));
          const bank = a === 'H';
          const depth = bank ? 3.6 : 4.6, amp = bank ? 1.4 : 1.8;
          const f = d - depth - (noise(wx + (b === 'f' ? 0 : 97), wy) * 2 - 1) * amp;
          if (f < 0) {
            c = px(repTile[b], ((wx % T) + T) % T, ((wy % T) + T) % T); keep = 0;
            if (f > -1) c = shade.dark(c); // 번진 재질의 1px 테두리
          } else if (bank && f < 1) { c = shade.light(c); keep = 0; } // 물가 거품/용암 빛 1px
        }
        if (cN || cW || cE) {
          const lobe = (v) => { const t = (((v + 3) % 8) + 8) % 8 / 8; return Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)); };
          let f = 9;
          if (cN) f = Math.min(f, cy - (4.2 - 3.6 * lobe(wx)));
          if (cW) f = Math.min(f, cx - (4.2 - 3.6 * lobe(wy)));
          if (cE) f = Math.min(f, T - cx - (4.2 - 3.6 * lobe(wy + 2)));
          if (f < 0) c = px(th.floor, ((wx % T) + T) % T, ((wy % T) + T) % T);
          else if (f < 1) c = shade.dark(shade.dark(c));
        }
        if ((bN && py === 0) || (bS && py >= T - 2) || (bW && qx === 0) || (bE && qx === T - 1)) c = shade.dark(c);
        if ((aoN && py < 2) || (aoW && qx === 0) || (aoE && qx === T - 1) || (aoNW && qx === 0 && py < 2) || (aoNE && qx === T - 1 && py < 2)) { c = shade.dark(c); keep = 0; }
        if ((rN && py === 0) || (rW && qx === 0) || (rNW && qx === 0 && py === 0)) c = shade.light(c);
        else if ((rE && qx === T - 1) || (rNE && qx === T - 1 && py === 0)) c = shade.dark(c);
        const i = (py * T + qx) * 4;
        buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
        if (liq) liq[py * T + qx] = keep;
      }
      cells.push({ x, y, u: intern(buf), base: own, ...(liq ? { liq } : {}) });
    }
  }
  return { uniq, cells };
}
