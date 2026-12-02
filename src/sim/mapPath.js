// 맵 links 그래프 BFS — 다음에 밟을 링크 (순수)
export function nextHop(fromMap, toMap, MAPS, flags = {}) {
  if (fromMap === toMap) return null;
  const seen = new Set([fromMap]);
  const queue = [{ map: fromMap, first: null }];
  while (queue.length) {
    const { map, first } = queue.shift();
    for (const [link, l] of Object.entries(MAPS[map]?.links || {})) {
      if (l.need && !flags[l.need]) continue; // 잠긴 링크 제외
      if (seen.has(l.to)) continue;
      seen.add(l.to);
      const f = first || { link, to: l.to };
      if (l.to === toMap) return f;
      queue.push({ map: l.to, first: f });
    }
  }
  return null;
}
