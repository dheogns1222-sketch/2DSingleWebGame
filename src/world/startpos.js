// 시작 위치 결정(순수 함수) — at 일치 → 'P' → 첫 링크/출구 문자 → 첫 걸을 수 있는 칸
const WALK = '.,*=';
export function resolveStart(grid, at, links = {}) {
  const find = (pred) => {
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) if (pred(grid[y][x])) return { tx: x, ty: y, ch: grid[y][x] };
    return null;
  };
  const linkChars = Object.keys(links);
  return (at && find((c) => c === at)) || find((c) => c === 'P') || find((c) => linkChars.includes(c)) || find((c) => WALK.includes(c));
}
