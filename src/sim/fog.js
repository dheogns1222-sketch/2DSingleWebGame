// 탐험 안개: 맵별 비트셋(타일당 1비트). 순수 함수 — Phaser/DOM 무관
export const REVEAL_R = 6;

export const fogNew = (w, h) => ({ w, h, bits: new Uint8Array(Math.ceil((w * h) / 8)) });
export const fogHas = (f, x, y) => x >= 0 && y >= 0 && x < f.w && y < f.h && (f.bits[(y * f.w + x) >> 3] >> ((y * f.w + x) & 7) & 1) === 1;

/** (cx,cy) 중심 반경 r 원형 공개. 새로 공개된 칸이 있으면 true */
export function fogReveal(f, cx, cy, r = REVEAL_R) {
  let changed = false;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(f.w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(f.h - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
      const i = y * f.w + x;
      if (!(f.bits[i >> 3] >> (i & 7) & 1)) { f.bits[i >> 3] |= 1 << (i & 7); changed = true; }
    }
  return changed;
}

export function fogEncode(f) {
  let s = '';
  for (const b of f.bits) s += String.fromCharCode(b);
  return btoa(s);
}

/** base64 → 비트셋. 길이 불일치·깨진 값은 빈 안개로 (세이브 손상 방어) */
export function fogDecode(b64, w, h) {
  const f = fogNew(w, h);
  try {
    const s = atob(b64 || '');
    if (s.length === f.bits.length) for (let i = 0; i < s.length; i++) f.bits[i] = s.charCodeAt(i);
  } catch { /* 빈 안개 */ }
  return f;
}
