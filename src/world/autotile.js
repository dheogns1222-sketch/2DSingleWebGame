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
  return { dark: (c) => pick(c, -1), light: (c) => pick(c, 1), has: (c) => set.has((c[0] << 16) | (c[1] << 8) | c[2]) };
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
  const rim = th.rim !== false, lipOn = th.lip !== false;
  // 바닥 대표 밝기(턱 대비 판정용): 바닥 타일 평균
  let floorL = 0;
  for (let py = 0; py < T; py++) for (let qx = 0; qx < T; qx++) floorL += lum(...px(th.floor, qx, py)) / (T * T);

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
    // th.lip === false(마을 생울타리): 턱 없이 예전 1px 테두리 빛만(윗면 북·서·대각 밝게, 동 어둡게)
    const rN = rim && !lipOn && wallTop && open(nb(0, -1)), rNW = rim && !lipOn && wallTop && !rN && open(nb(-1, -1)) && !open(nb(-1, 0));
    const rNE = rim && !lipOn && wallTop && !rN && open(nb(1, -1)) && !open(nb(1, 0));
    // 벽 앞면(아래가 바닥) 칸 옆이 바닥이면 테두리(서 밝게·동 어둡게). 턱을 쓰는 테마는 윗면 턱과 굵기를 맞춰 2px
    const rW = rim && a === 'W' && (!lipOn || !wallTop) && open(nb(-1, 0)), rE = rim && a === 'W' && (!lipOn || !wallTop) && open(nb(1, 0));
    // 폭 1 벽(양옆 모두 열림, 외딴 기둥·칸막이)은 턱 대신 thin, 앞면 옆 테두리도 1px — 사방 턱이 액자처럼 보였다
    const narrow = open(nb(-1, 0)) && open(nb(1, 0));
    const rWd = lipOn && !narrow ? 2 : 1;
    // 벽 윗면 칸이 바닥과 맞닿은 변(북·서·동, 대각 모서리): 솟은 벽 덩어리로 읽히게 2px 밝은 턱 + 안쪽 1px 어두운 선.
    // 1px 빛만 주던 때는 계단식으로 깎인 보스홀 아래 모서리·측면이 바닥에 뚫린 평평한 어두운 구멍처럼 보였다(2026-12-10 재감사 S2)
    // 다리·울타리(N)·물·용암(H)과 맞닿은 변은 턱 대신 1px 빛만(thin) — 용암가 액자·외딴 기둥 액자 방지
    const lOn = rim && lipOn && wallTop;
    const lN = lOn && open(nb(0, -1)), lW = lOn && open(nb(-1, 0)), lE = lOn && open(nb(1, 0));
    const lNW = lOn && !lN && !lW && open(nb(-1, -1)), lNE = lOn && !lN && !lE && open(nb(1, -1));
    const thin = (dx, dy) => { const k = nb(dx, dy); return narrow || k === 'N' || k === 'H'; };
    // 벽 윗면 바로 위(북) 바닥 칸: 벽과 맞닿는 아래 변 1px 어둡게(접지선)
    const aoS = rim && lipOn && ground && nb(0, 1) === 'W' && isWall(nb(0, 2));
    const lip = lN || lW || lE || lNW || lNE;
    // 수관 가장자리(th.canopyEdge, 숲): 바닥과 맞닿은 수관 윗면 칸은 칸 경계에서 일자로 잘려 보였다 → 잎 덩어리 모양(8px 주기 반원)으로 바닥이 파고들고 1px 어두운 테두리
    const ce = th.canopyEdge && wallTop, cN = ce && open(nb(0, -1)), cW = ce && open(nb(-1, 0)), cE = ce && open(nb(1, 0));
    // 다리·둑길(N)이 물·용암과 맞닿은 변: 1px 어두운 테두리(물 위에 놓인 판으로 읽히게)
    const bN = a === 'N' && nb(0, -1) === 'H', bS = a === 'N' && nb(0, 1) === 'H', bW = a === 'N' && nb(-1, 0) === 'H', bE = a === 'N' && nb(1, 0) === 'H';
    if (!spills.length && !aoN && !aoW && !aoE && !aoNW && !aoNE && !aoS && !rN && !rNW && !rNE && !rW && !rE && !lip && !cN && !cW && !cE && !bN && !bS && !bW && !bE) continue;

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
          const bank = a === 'H';
          // 물가 오목 모서리(대각선만 땅): 둥근 물림을 3px 크게 → 계단식 연못 윤곽이 곡선으로(재감사3)
          if (bank && !m(-1, 0) && !m(0, -1) && !m(1, 0) && !m(0, 1)) for (let i = 0; i < ds.length; i++) ds[i] -= 3;
          // th.zoneHard(던전 판자·융단 구역): 바닥이 구역 안으로 번지지 않고 곧은 변 + 테두리 2줄(어두운 1px·밝은 1px).
          // 노이즈 번짐은 융단이 핏자국 얼룩처럼, 판자 띠가 펜스처럼 보였다(2026-12-10 재감사)
          if (th.zoneHard && a === 'p' && b === 'f') {
            const e = Math.floor(Math.min(...ds));
            if (e === 0) c = shade.dark(c); else if (e === 1) c = shade.light(c);
            continue;
          }
          // 물가 모서리를 크게 둥글게(k 7) — 직각 모서리 연못(재감사 S3)
          const d = ds.reduce((s, v) => smin(s, v, bank ? 7 : 4));
          const depth = bank ? 3.6 : 4.6, amp = bank ? 1.4 : 1.8;
          const f = d - depth - (noise(wx + (b === 'f' ? 0 : 97), wy) * 2 - 1) * amp;
          if (f < 0) {
            c = px(repTile[b], ((wx % T) + T) % T, ((wy % T) + T) % T); keep = 0;
            if (f > -1) c = shade.dark(c); // 번진 재질의 1px 테두리
          } else if (bank && f < 1) { c = shade.light(c); keep = 0; } // 물가 거품/용암 빛 1px
          else if (bank && f < 2.5) c = shade.dark(c); // 물가 그늘 1~2px(밝은 물이 풀에 바로 붙어 보였다, 재감사3)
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
        if (aoS && py === T - 1) { c = shade.dark(c); keep = 0; }
        if ((rN && py === 0) || (rW && qx < rWd) || (rNW && qx === 0 && py === 0)) c = shade.light(c);
        else if ((rE && qx >= T - rWd) || (rNE && qx === T - 1 && py === 0)) c = shade.dark(c);
        if (lip) { // 바닥 쪽 변에서의 거리(대각 모서리는 체비셰프) → 0·1 밝은 턱, 2 어두운 안쪽 선
          let d = 9, tL = 9, tD = 9; // tL·tD = thin 변(서·북 밝게, 동 어둡게 1px)
          const side = (on, v, th1, dk) => { if (!on) return; if (!th1) d = Math.min(d, v); else if (dk) tD = Math.min(tD, v); else tL = Math.min(tL, v); };
          side(lN, py, thin(0, -1), false);
          side(lW, qx, thin(-1, 0), false);
          side(lE, T - 1 - qx, thin(1, 0), true);
          side(lNW, Math.max(qx, py), thin(-1, -1), false);
          side(lNE, Math.max(T - 1 - qx, py), thin(1, -1), true);
          // 팔레트에 없는 색이 나오면 그 단계는 건너뜀(새 색 금지)
          const pal = (f, v) => { const r = f(v); return shade.has(r) ? r : v; };
          // 대비 확보: 한 단계 밝은 색이 바닥보다 어둡거나 +10 이하면 안쪽 1px도 두 단계, 어두운 선이 벽색과 12 미만이면 두 단계
          const l1 = pal(shade.light, c), l2 = pal(shade.light, l1);
          if (d === 0) c = l2; // 바깥 1px = 가장 밝은 모서리 빛
          else if (d === 1) c = lum(...l1) <= floorL + 10 ? l2 : l1;
          else if (tL === 0) c = l1;
          else if (tD === 0) c = pal(shade.dark, c);
          else if (d === 2) { const k1 = pal(shade.dark, c), k2 = pal(shade.dark, k1); c = lum(...c) - lum(...k1) < 12 && (k2[0] | k2[1] | k2[2]) ? k2 : k1; } // 순흑(000000)이면 한 단계에서 멈춤
        }
        const i = (py * T + qx) * 4;
        buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
        if (liq) liq[py * T + qx] = keep;
      }
      cells.push({ x, y, u: intern(buf), base: own, ...(liq ? { liq } : {}) });
    }
  }
  return { uniq, cells };
}
