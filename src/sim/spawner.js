// 지점별 스포너 (순수): 지점마다 생존 수·재생성 타이머를 관리하고 스폰 명령(orders)만 돌려준다
export const MAX_ACTIVE = 24; // 맵 동시 활성 상한(하드)
export const SPAWN_DEFAULTS = { cap: 3, respawn: 12, radius: 48 };
export const MIN_GAP = 18;    // 같은 지점 몹끼리 최소 간격
export const MIN_PLAYER_DIST = 160;

// E 문자 지점·spawns 배열 지점 통일 (좌표는 이미 px). 누락 값은 기본값
export function normalizePoints(raw, defs = SPAWN_DEFAULTS) {
  return raw.map((p) => ({ ...defs, ...p, types: p.types?.length ? p.types : null }));
}

// 지점 반경 안 무작위 위치 — taken 과 gap 이상 떨어지게(시도 실패 시 마지막 후보)
// walkable(x,y) 가 있으면 통과하는 후보만 허용, 전부 실패하면 지점 중심으로 대체
export function pickSpawnPos(pt, taken, rnd = Math.random, gap = MIN_GAP, tries = 10, walkable) {
  let c;
  for (let t = 0; t < tries; t++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * pt.radius;
    const k = { x: pt.x + Math.cos(a) * r, y: pt.y + Math.sin(a) * r };
    if (walkable && !walkable(k.x, k.y)) continue;
    c = k;
    if (taken.every((q) => Math.hypot(q.x - c.x, q.y - c.y) >= gap)) return c;
  }
  return c || { x: pt.x, y: pt.y };
}

// opts: { mapCap, elite(확률), eliteCd(s), rnd, walkable(x,y) }
export function createSpawner(points, opts = {}) {
  const rnd = opts.rnd || Math.random;
  const limit = Math.min(opts.mapCap ?? MAX_ACTIVE, MAX_ACTIVE);
  const st = points.map(() => ({ timer: 0, eliteT: 0 }));

  function makeOrders(i, alive, count, taken) {
    const pt = points[i], out = [];
    for (let k = 0; k < count; k++) {
      const pos = pickSpawnPos(pt, taken, rnd, MIN_GAP, 10, opts.walkable);
      taken.push(pos);
      let elite = false;
      if (k === 0 && st[i].eliteT <= 0 && !alive.some((a) => a.elite) && rnd() < (opts.elite ?? 0.08)) {
        elite = true; st[i].eliteT = opts.eliteCd ?? 45; // 지점별 쿨다운
      }
      out.push({ i, x: pos.x, y: pos.y, elite, type: pt.types ? pt.types[Math.floor(rnd() * pt.types.length)] : null });
    }
    return out;
  }

  return {
    st,
    // ctx: { alive:[지점별 [{x,y,elite}]], total(전체 활성 수), canSpawn(pt) }
    tick(dt, ctx) {
      const orders = [];
      let room = limit - ctx.total;
      points.forEach((pt, i) => {
        const s = st[i], alive = ctx.alive[i] || [];
        s.eliteT = Math.max(0, s.eliteT - dt);
        if (alive.length >= pt.cap) { s.timer = pt.respawn; return; } // 가득 → 사망 후 respawn 초 뒤 재생성
        s.timer = Math.max(0, s.timer - dt);
        if (s.timer > 0 || room <= 0 || !ctx.canSpawn(pt)) return;
        const n = Math.min(pt.cap - alive.length, room);
        const o = makeOrders(i, alive, n, alive.map((a) => ({ x: a.x, y: a.y })));
        room -= o.length; s.timer = pt.respawn; orders.push(...o);
      });
      return orders;
    },
    // 맵 진입 시 초기 배치: near(pt)인 지점에 min(cap,2)마리
    initial(near, total = 0) {
      const orders = []; let room = limit - total;
      points.forEach((pt, i) => {
        if (!near(pt) || room <= 0) return;
        const o = makeOrders(i, [], Math.min(2, pt.cap, room), []);
        room -= o.length; st[i].timer = pt.respawn; orders.push(...o);
      });
      return orders;
    },
  };
}
