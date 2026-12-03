// 맵 도달 가능성 검사: 시작점에서 모든 출구·포털·상호작용 대상에 갈 수 있는지
// 던전 봉인문 G·바위 R은 열린 것으로 간주. 마을 G는 검은 증류소 링크(boss3 필요)
import { MAPS } from '../src/maps.js';

const WALK = new Set('.,*=PFTLS123EKHGRx4567egsfD'.split(''));
const TARGET = 'FTLS123CMBNWHXKoRVefgs456D'; // 닿아야 하는 것(인접 칸 포함)
let fail = 0;
for (const [id, M] of Object.entries(MAPS)) {
  const w = Math.max(...M.grid.map((r) => r.length));
  const g = M.grid.map((r) => r.padEnd(w, '#'));
  // 시작점: P → T → F(던전 2층·증류소는 입구 F만 있음)
  let start = null;
  for (const ch of 'PTF') g.forEach((r, y) => [...r].forEach((c, x) => { if (!start && c === ch) start = [x, y]; }));
  const seen = new Set([start.join()]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, c = g[ny]?.[nx];
      if (!c || seen.has(nx + ',' + ny)) continue;
      if (WALK.has(c)) { seen.add(nx + ',' + ny); q.push([nx, ny]); }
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
  // 보스 아레나 크기(§7): K에서 벽·봉인문 안쪽으로 닿는 범위의 가로×세로. 군주(boss*) ≥30×22, 부하 ≥24×18
  if (M.boss) {
    const k = g.flatMap((r, y) => [...r].map((c, x) => c === 'K' && [x, y]).filter(Boolean))[0];
    const a = new Set([k.join()]), aq = [k];
    while (aq.length) {
      const [x, y] = aq.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, c = g[ny]?.[nx];
        if (!c || a.has(nx + ',' + ny) || '#hGR|'.includes(c)) continue;
        a.add(nx + ',' + ny); aq.push([nx, ny]);
      }
    }
    const xs = [...a].map((p) => +p.split(',')[0]), ys = [...a].map((p) => +p.split(',')[1]);
    const aw = Math.max(...xs) - Math.min(...xs) + 1, ah = Math.max(...ys) - Math.min(...ys) + 1;
    const [nw, nh] = M.boss.startsWith('boss') ? [30, 22] : [24, 18];
    if (aw < nw || ah < nh) miss.push(`아레나 ${aw}x${ah} < ${nw}x${nh}`);
  }
  // 대각선으로만 이어진 틈: 물리 몸통은 모서리 사이를 못 지나가 '갇힘·이동 불가'가 된다 → 실패
  const SOL = new Set('#hU~'.split('')), S = (x, y) => { const c = g[y]?.[x]; return !c || SOL.has(c); };
  g.forEach((r, y) => [...r].forEach((c, x) => { if (S(x, y)) return;
    for (const [dx, dy] of [[1, 1], [1, -1]]) if (!S(x + dx, y + dy) && S(x + dx, y) && S(x, y + dy)) miss.push(`대각선틈@${x},${y}`); }));
  console.log(id.padEnd(6), `${w}x${g.length}`, miss.length ? '실패: ' + miss.join(' ') : 'OK');
  if (miss.length) fail++;
}
process.exit(fail ? 1 : 0);
