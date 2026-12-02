// 맵 도달 가능성 검사: 시작점에서 모든 출구·포털·상호작용 대상에 갈 수 있는지 (봉인문 G·바위 R은 열린 것으로 간주)
import { MAPS } from '../src/maps.js';

const WALK = new Set('.,*=PFT123EKHG RxQ4567egsf'.split(''));
const TARGET = 'FT123CMBNWHXKoRVQefgs'; // 닿아야 하는 것(인접 칸 포함)
let fail = 0;
for (const [id, M] of Object.entries(MAPS)) {
  const w = Math.max(...M.grid.map((r) => r.length));
  const g = M.grid.map((r) => r.padEnd(w, '#'));
  let start = null;
  g.forEach((r, y) => [...r].forEach((c, x) => { if (!start && 'PTF'.includes(c)) start = [x, y]; }));
  const seen = new Set([start.join()]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, c = g[ny]?.[nx];
      if (!c || seen.has(nx + ',' + ny)) continue;
      if (WALK.has(c) || c === 'W' && false) { seen.add(nx + ',' + ny); q.push([nx, ny]); }
    }
  }
  const miss = [];
  g.forEach((r, y) => [...r].forEach((c, x) => {
    if (!TARGET.includes(c)) return;
    const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(x + dx + ',' + (y + dy)));
    if (!near) miss.push(`${c}@${x},${y}`);
  }));
  const links = Object.keys(M.links || {});
  for (const l of links) if (!g.some((r) => r.includes(l))) miss.push(`링크 ${l} 없음`);
  console.log(id.padEnd(6), `${w}x${g.length}`, miss.length ? '실패: ' + miss.join(' ') : 'OK');
  if (miss.length) fail++;
}
process.exit(fail ? 1 : 0);
