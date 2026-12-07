// 크로마키(마젠타 배경) 제거 공용 규칙 — slice.mjs·player.mjs·derive.mjs 가 같이 쓴다 (palette.mjs 와 같은 생각)
// 예전 규칙은 "분홍/자주 계열이면 어디든 투명"이라 보라 지붕 용마루·지붕 반점·모자 띠·보랏빛 조각까지 지워 안쪽 구멍을 냈다.
// 지금: 배경 후보 = 진짜 배경색(시트 테두리 최빈색에 가까움 T, 또는 거의 순수한 마젠타) ∪ 각 도구의 기존 넓은 판정(test).
//       후보끼리 이어진 덩어리 중 ① 그림 테두리와 이어졌거나(바깥 배경) ② 큰 덩어리(칸마다 갇힌 배경) 이거나
//       ③ 진짜 배경색 점을 일정 수 이상 품은 것(우물·가판대 기둥 사이로 보이는 배경)만 지운다.
//       → 진짜 배경색이 없는 분홍·자주 그림 조각(지붕 용마루 등)은 보존. 바깥 배경은 예전과 똑같이 지워지므로
//         잘라내는 상자·축소 배율이 그대로다(재생성해도 크기·위치 불변).
// 축소 뒤 남는 분홍 번짐은 fringe() 로, 투명에 맞닿은 번짐색을 따라 이어진 것만 지운다(투명과 안 닿는 그림 속 자주색 보존).

// 거의 순수한 마젠타(#ff00ff~#ff77ff, VARCO 배경은 #ff66ff 근처). 보라 그림 색(#814092·#843996·#b90089 등)은 해당 없음
export const isMagenta = (r, g, b) => r >= 200 && b >= 200 && g <= 140 && g < Math.min(r, b) - 80 && Math.abs(r - b) <= 60;

// 시트 배경색: 테두리 2px 띠에서 마젠타·자주 계열 점의 최빈색(5비트 양자화 칸의 평균)
export function bgColor(data, W, H) {
  const bins = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (x > 1 && y > 1 && x < W - 2 && y < H - 2) continue;
    const i = (y * W + x) * 4; if (data[i + 3] < 128) continue;
    if (Math.min(data[i], data[i + 2]) - data[i + 1] < 60) continue; // 칸 테두리 선(검정) 등 마젠타·자주가 아닌 색은 배경 후보 아님
    const k = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
    const e = bins.get(k) || [0, 0, 0, 0]; e[0] += data[i]; e[1] += data[i + 1]; e[2] += data[i + 2]; e[3]++; bins.set(k, e);
  }
  let best = null; for (const e of bins.values()) if (!best || e[3] > best[3]) best = e;
  return best ? [best[0] / best[3], best[1] / best[3], best[2] / best[3]] : [255, 0, 255];
}

// 배경 제거(제자리, RGBA). T = 진짜 배경색과의 RGB 거리 한계, minArea = 갇힌 배경으로 볼 덩어리 크기,
// minStrong = 덩어리를 배경으로 볼 진짜 배경색 점 수, test = 도구별 넓은 배경 판정(바깥·배경과 이어질 때만 적용)
export function keyOut(data, W, H, { T = 56, minArea = Math.round((W * H) / 400), minStrong = Math.max(8, Math.round((W * H) / 40000)), test = null } = {}) {
  const bg = bgColor(data, W, H), N = W * H, T2 = T * T;
  const key = new Uint8Array(N); // 0 아님, 1 넓은 판정만, 2 진짜 배경색(또는 이미 투명)
  for (let p = 0; p < N; p++) {
    const i = p * 4; if (data[i + 3] < 128) { key[p] = 2; continue; }
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if ((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2 <= T2 || isMagenta(r, g, b)) key[p] = 2;
    else if (test && test(r, g, b)) key[p] = 1;
  }
  const lab = new Uint8Array(N), q = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (!key[s] || lab[s]) continue;
    let n = 0, strong = 0, border = false; q[n++] = s; lab[s] = 1;
    for (let k = 0; k < n; k++) {
      const p = q[k], x = p % W, y = (p / W) | 0;
      if (key[p] === 2) strong++;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) border = true;
      if (x > 0 && key[p - 1] && !lab[p - 1]) { lab[p - 1] = 1; q[n++] = p - 1; }
      if (x < W - 1 && key[p + 1] && !lab[p + 1]) { lab[p + 1] = 1; q[n++] = p + 1; }
      if (y > 0 && key[p - W] && !lab[p - W]) { lab[p - W] = 1; q[n++] = p - W; }
      if (y < H - 1 && key[p + W] && !lab[p + W]) { lab[p + W] = 1; q[n++] = p + W; }
    }
    if (border || n >= minArea || strong >= minStrong) for (let k = 0; k < n; k++) data[q[k] * 4 + 3] = 0;
  }
  return bg;
}

// isPink: 분홍 번짐(기본). isFringe: + 배경과 섞인 어두운 자주(칸 통째 축소하는 대형 솥 프레임용)
export const isPink = (r, g, b) => r > 140 && b > 110 && r - g > 60 && b - g > 40;
export const isFringe = (r, g, b) => isPink(r, g, b) || (Math.min(r, b) > 80 && Math.abs(r - b) < 45 && g < Math.min(r, b) * 0.55);
// 축소 뒤 분홍 번짐 제거: 투명에 맞닿은 번짐색 점에서 시작해 번짐색을 따라 이어진 것만. 투명과 안 닿는 그림 속 자주색은 보존
export function fringe(data, W, H, test = isPink) {
  const N = W * H, T = (p) => data[p * 4 + 3] < 128;
  const F = (p) => !T(p) && test(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]), kill = [], seen = new Uint8Array(N);
  const nb = (p) => { const x = p % W, y = (p / W) | 0; return [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]; };
  for (let p = 0; p < N; p++) {
    if (!F(p)) continue; const x = p % W, y = (p / W) | 0;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || nb(p).some((j) => j >= 0 && T(j))) { seen[p] = 1; kill.push(p); }
  }
  for (let k = 0; k < kill.length; k++) for (const j of nb(kill[k])) if (j >= 0 && !seen[j] && F(j)) { seen[j] = 1; kill.push(j); }
  for (const p of kill) data[p * 4 + 3] = 0;
}
