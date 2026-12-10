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
const pick = (list, h) => list[Math.floor(h * list.length) % list.length];
/**
 * 변형 선택: (맵 id 해시, x, y)만으로 결정 → 세이브·재입장해도 같은 모습.
 * 변형 타일은 테두리 2px가 기본 타일과 같아(tools/tiles.mjs) 아무렇게 섞여도 이음매가 없다.
 * detail = 드문 장식 칸(꽃·자갈·금 등), vars = 미세 변형(반복감 제거)
 */
const variant = (seed, x, y, salt, base, vars, detail, pv = 0.5, pd = 0.04) => {
  const r = lat(seed, x, y, salt);
  if (detail?.length && r < pd) return pick(detail, lat(seed, x, y, salt + 1));
  if (vars?.length && r < pd + pv) return pick(vars, lat(seed, x, y, salt + 2));
  return base;
};

/** 오브젝트 칸(보스 K·적 E 등)이 재질 구역(',') 한가운데면 그 칸 바닥도 구역 재질로 — 구역에 네모 구멍이 나지 않게 */
export const surfChar = (grid, x, y) => {
  const ch = grid[y][x];
  if ('.,*#~=|hU'.includes(ch)) return ch;
  const z = (dx, dy) => grid[y + dy]?.[x + dx] === ',';
  return (z(-1, 0) && z(1, 0)) || (z(0, -1) && z(0, 1)) ? ',' : ch;
};
/** 맵 id·테마로 (ch,x,y) → 타일 번호 함수를 만든다 */
export function makeTileOf(grid, th, id) {
  const seed = hashStr(id);
  const isWall = (c) => c === '#' || c === 'h' || c === 'U';
  return (ch, x, y) => {
    if (grid[y]?.[x] === ch) ch = surfChar(grid, x, y);
    const r = lat(seed, x, y, 0);
    if (ch === '#' || ch === 'h' || ch === 'U') { // U = 건물 앵커: 그림은 Task 5, 지금은 집벽 타일
      if (ch !== '#') return th.house;
      // 벽 덩어리 안쪽 = 윗면(줄무늬 없는 무늬 + 미세 변형), 바닥과 맞닿는 앞면 줄만 아주 드물게 변형
      if (isWall(grid[y + 1]?.[x] ?? '#')) return variant(seed, x, y, 5, th.wallTop, th.wallTopVars, null, 0.4);
      if (th.wallVars) return variant(seed, x, y, 6, th.wall, th.wallVars, null, 0.6); // 앞면 변형 여러 장(숲 가장자리 줄기 배치)
      return th.wallVar != null && r < 0.05 ? th.wallVar : th.wall;
    }
    if (ch === '~') { // 위험지형 정지 바탕(뒤집은 변형 섞기). 움직임·반복 깨기는 액체 연출 층(src/world/liquids.js)이 맡는다
      if (!th.hazVars) return th.hazA;
      const k = Math.floor(lat(seed, x, y, 21) * (th.hazVars.length + 1));
      return k ? th.hazVars[k - 1][0] : th.hazA;
    }
    if (ch === ',') return th.pathVar != null && noise(seed, x, y, 4, 1) > 0.72 ? th.pathVar : variant(seed, x, y, 9, th.path, th.pathVars, th.pathDetail, 0.45, 0.03);
    if (ch === '*') return variant(seed, x, y, 17, th.star, th.starVars, null, 0.67);
    if (ch === '=') return th.bridge;
    if (ch === '|') return th.fence;
    if (th.cluster) for (const [t, thr, salt] of th.cluster) if (noise(seed, x, y, 5, salt) > thr) return Array.isArray(t) ? pick(t, lat(seed, x, y, salt + 40)) : t; // 목록이면 방향 변형을 좌표 해시로
    if (th.vars) for (const [p, t] of th.vars) if (r < p) return t;
    return variant(seed, x, y, 13, th.floor, th.floorVars, th.floorDetail, th.floorVarP ?? 0.5, th.detailP ?? 0.04);
  };
}
