// fxmods 공용 1px 도트 선(정수 좌표만). 지그재그 번개에 쓴다.
/** (x0,y0)→(x1,y1) 정수 브레젠험 점 목록 */
export function linePts(x0, y0, x1, y1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const pts = [], dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (let i = 0; i < 64; i++) {
    pts.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
  return pts;
}
/** 지그재그 줄 점 목록: 각 a 방향 길이 L, 3px마다 옆으로 ±J 흔들림(R = Rng). 꼭짓점 사이는 브레젠험(끊김 없는 1px 줄) */
export function zigPts(a, L, R, J = 2) {
  const c = Math.cos(a), s = Math.sin(a), out = [[0, 0]];
  let off = 0;
  for (let d = 3; d < L; d += 3) {
    off = Math.max(-J, Math.min(J, off + Math.round(R.range(-1.6, 1.6))));
    out.push([Math.round(c * d - s * off), Math.round(s * d + c * off)]);
  }
  out.push([Math.round(c * L), Math.round(s * L)]);
  const pts = [[0, 0]];
  for (let i = 1; i < out.length; i++) for (const q of linePts(...out[i - 1], ...out[i]).slice(1)) pts.push(q);
  return pts;
}
