// 분리 조향 (순수): 32px 버킷 공간 해시로 이웃을 찾아 겹친 몹끼리 밀어낸다 — O(n)
export const CELL = 32;

export function buildHash(items, cell = CELL) {
  const h = new Map();
  items.forEach((it, i) => {
    const k = Math.floor(it.x / cell) + ',' + Math.floor(it.y / cell);
    (h.get(k) || h.set(k, []).get(k)).push(i);
  });
  return h;
}

// 반경 r 안의 이웃 인덱스(자기 자신 제외). 버킷 범위는 r 에 맞춰 확장
export function neighbors(hash, items, i, r, cell = CELL) {
  const it = items[i], cx = Math.floor(it.x / cell), cy = Math.floor(it.y / cell), out = [];
  const span = Math.ceil(r / cell);
  for (let dx = -span; dx <= span; dx++) for (let dy = -span; dy <= span; dy++) {
    for (const j of hash.get((cx + dx) + ',' + (cy + dy)) || []) {
      if (j !== i && Math.hypot(items[j].x - it.x, items[j].y - it.y) < r) out.push(j);
    }
  }
  return out;
}

// 각 항목의 밀어내기 벡터. 쌍마다 서로 정반대 → 대칭
export function separationVectors(items, r = 14) {
  const h = buildHash(items), v = items.map(() => ({ x: 0, y: 0 }));
  items.forEach((it, i) => {
    for (const j of neighbors(h, items, i, r)) {
      let dx = it.x - items[j].x, dy = it.y - items[j].y, d = Math.hypot(dx, dy);
      if (d < 1e-6) { dx = i < j ? 1 : -1; dy = 0; d = 1; } // 완전 겹침: 인덱스로 방향 결정
      const w = (r - d) / r;
      v[i].x += (dx / d) * w; v[i].y += (dy / d) * w;
    }
  });
  return v;
}
