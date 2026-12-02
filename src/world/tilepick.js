// 타일 선택(순수 함수) — Phaser 없이 미리보기·테스트에서도 쓴다
// 문자열 → 32비트 해시(FNV-1a)
export const hashStr = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** 격자점 해시 0~1 */
const lat = (seed, x, y, salt) => (Math.imul(seed ^ Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(salt + 1, 83492791), 2654435761) >>> 0) / 4294967296;
/** 저주파 값 노이즈(격자 scale칸, 쌍선형 보간) — 변형 타일을 덩어리로 모으는 용도 */
const noise = (seed, x, y, scale, salt) => {
  const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy);
  const sx = fx - ix, sy = fy - iy, u = sx * sx * (3 - 2 * sx), v = sy * sy * (3 - 2 * sy);
  const a = lat(seed, ix, iy, salt), b = lat(seed, ix + 1, iy, salt), c = lat(seed, ix, iy + 1, salt), d = lat(seed, ix + 1, iy + 1, salt);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

/** 맵 id·테마로 (ch,x,y) → 타일 번호 함수를 만든다 */
export function makeTileOf(grid, th, id) {
  const seed = hashStr(id);
  const isWall = (c) => c === '#' || c === 'h' || c === 'U';
  return (ch, x, y) => {
    const r = lat(seed, x, y, 0);
    if (ch === '#' || ch === 'h' || ch === 'U') { // U = 건물 앵커: 그림은 Task 5, 지금은 집벽 타일
      if (ch !== '#') return th.house;
      if (th.wallTop === th.wall) return th.wall;
      // 벽 덩어리 안쪽은 윗면 하나로, 바닥과 맞닿는 앞면 줄만 아주 드물게 변형
      // wallMix: 윗면 줄무늬가 큰 덩어리에서 가로줄로 보이므로 저주파 노이즈로 wallVar와 섞는다
      if (isWall(grid[y + 1]?.[x] ?? '#')) return th.wallMix && noise(seed, x, y, 3, 5) > th.wallMix ? th.wallVar : th.wallTop;
      return th.wallVar != null && r < 0.05 ? th.wallVar : th.wall;
    }
    if (ch === '~') return th.hazA;
    if (ch === ',') return th.pathVar != null && noise(seed, x, y, 4, 1) > 0.72 ? th.pathVar : th.path;
    if (ch === '*') return th.star;
    if (ch === '=') return th.bridge;
    if (ch === '|') return th.fence;
    if (th.cluster) for (const [t, thr, salt] of th.cluster) if (noise(seed, x, y, 5, salt) > thr) return t;
    if (th.vars) for (const [p, t] of th.vars) if (r < p) return t;
    return th.floor;
  };
}
