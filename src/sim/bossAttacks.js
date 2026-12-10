// 일반 보스 공격 계획(순수 함수, Phaser 없음 — node 테스트 가능). boss.js가 이 계획대로 그리고 판정만 한다.
// 다른 보스도 같은 타입을 쓸 수 있게 보스 고유 값은 넣지 않는다. 규칙(예고·바쁨 시간)은 src/sim/bossPattern.js PATTERN_RULE.
//   spiral     회전 나선 탄: arms 갈래가 매 every초 turn(rad)만큼 돌며 waves번 발사 → 갈래 사이 빈 틈이 천천히 돈다
//   aimedFan   조준 갈래 탄: 예고 때 고정한 방향으로 n갈래(spread rad), volleys번(gap초 간격)
//   decoy      그림자 분신: 지점 n+1곳 중 한 곳에 진짜, 나머지에 분신(pop = 보스 최대 체력 대비 터지는 피해, life초)
//   lightLanes 빛기둥 줄: 아레나를 가로지르는 줄 w px, 안전한 줄 safe개(하나는 반드시 플레이어 도달 거리 안), warn초 뒤 폭발
//   bellWave   종소리 파동: 보스 자리에서 퍼지는 고리 r[]마다(gap초 간격, speed px/s, 두께 w), 가장 큰 고리 밖이면 안전
//   combo      연계: steps(이동 목록)를 차례로. 각 단계는 제 예고를 따로 낸다(러너가 펼침)

/** 플레이어 이동 속도(px/s) 기준 — data.js PLAYER_BASE.spd와 같게 유지(테스트가 확인) */
export const PLAYER_SPD = 92;
/** 플레이어 몸통 지름(px, 회피 여유 계산용)·탄 지름 */
export const PLAYER_BODY = 12;
export const BULLET_BODY = 4;

// ───────── spiral ─────────
/** 발사 계획: [{ t, ang }] (t = 실행 뒤 초). 시작 각·회전 방향은 rng */
export function spiralPlan(a, rng = Math.random) {
  const arms = a.arms || 3, waves = a.waves || 20, every = a.every || 0.12, turn = a.turn || 0.1;
  const a0 = rng() * Math.PI * 2, dir = rng() < 0.5 ? 1 : -1, out = [];
  for (let k = 0; k < waves; k++) for (let i = 0; i < arms; i++) out.push({ t: +(k * every).toFixed(3), ang: a0 + dir * k * turn + (Math.PI * 2 * i) / arms });
  return out;
}
/** 빈 틈이 도는 각속도(rad/s) */
export const spiralOmega = (a) => (a.turn || 0.1) / (a.every || 0.12);
/** 발사가 끝나는 시간(초) */
export const spiralBusy = (a) => ((a.waves || 20) - 1) * (a.every || 0.12);
/** 반지름 r에서 시각 t에 탄이 차지한 각 목록 → 가장 넓은 빈 각(rad). 탄 반지름 밴드 ±band px */
export function spiralGapAt(a, plan, t, r, band = 6) {
  const spd = a.speed || 70, angs = plan.filter((s) => s.t <= t && Math.abs((t - s.t) * spd - r) <= band).map((s) => ((s.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).sort((x, y) => x - y);
  if (angs.length < 2) return Math.PI * 2;
  let gap = angs[0] + Math.PI * 2 - angs[angs.length - 1];
  for (let i = 1; i < angs.length; i++) gap = Math.max(gap, angs[i] - angs[i - 1]);
  return gap;
}

// ───────── aimedFan ─────────
/** 발사 각 목록: [{ t, ang }] (base = 예고 때 고정한 방향) */
export function fanPlan(a, base) {
  const n = a.n || 3, sp = a.spread || 0.5, vol = a.volleys || 1, gap = a.gap || 0.3, out = [];
  for (let v = 0; v < vol; v++) for (let i = 0; i < n; i++) out.push({ t: +(v * gap).toFixed(3), ang: base - sp / 2 + (n > 1 ? (sp * i) / (n - 1) : sp / 2) });
  return out;
}
/** 거리 d에서 갈래 사이 틈(px) */
export const fanGapAt = (a, d) => ((a.n || 3) > 1 ? ((a.spread || 0.5) / ((a.n || 3) - 1)) * d : Infinity);
/** 거리 d에서 부채 바깥으로 비켜나는 데 필요한 옆걸음(px) */
export const fanEscape = (a, d) => Math.tan(Math.min(1.4, (a.spread || 0.5) / 2)) * d + (PLAYER_BODY + BULLET_BODY) / 2;
export const fanBusy = (a) => ((a.volleys || 1) - 1) * (a.gap || 0.3);

// ───────── decoy ─────────
/** 분신 지점: 기준점(home) 둘레 n+1곳(정수 좌표, 서로 rMin 이상 떨어짐). real = 진짜가 설 지점 번호(rng) */
export function decoyPlan(a, home, rng = Math.random) {
  const n = (a.n || 2) + 1, r = a.r || 96, a0 = rng() * Math.PI * 2;
  const spots = Array.from({ length: n }, (_, i) => {
    const an = a0 + (Math.PI * 2 * i) / n;
    return { x: Math.round(home.x + Math.cos(an) * r), y: Math.round(home.y + Math.sin(an) * r * 0.6) }; // 바닥 원근: 세로 0.6
  });
  return { spots, real: Math.floor(rng() * n) % n };
}

// ───────── lightLanes ─────────
/**
 * 빛기둥 줄 계획. box = 아레나 바깥 상자 {x0,y0,x1,y1}(px), player = 플레이어 위치
 * 반환 { orient: 'h'(가로 줄, y로 나뉨)|'v'(세로 줄, x로 나뉨), lanes: [{ a0, a1, lit }], warn }
 * 안전 줄 하나는 플레이어가 예고 시간 안에 닿는 줄(도달 거리 = PLAYER_SPD × warn × 0.6 여유) 중에서 고른다
 */
export function lanePlan(a, box, player, rng = Math.random) {
  const orient = a.orient === 'h' || a.orient === 'v' ? a.orient : rng() < 0.5 ? 'h' : 'v';
  const w = a.w || 48, lo = orient === 'h' ? box.y0 : box.x0, hi = orient === 'h' ? box.y1 : box.x1;
  const n = Math.max(2, Math.floor((hi - lo) / w)), warn = a.warn ?? 1.2;
  // 줄 경계는 16px 타일 격자에 맞춘다(예고 그리드 = 실제 판정 = 연출 범위가 같은 칸)
  const snap = (v) => lo + Math.round((v - lo) / 16) * 16;
  const lanes = Array.from({ length: n }, (_, i) => ({ a0: snap(lo + ((hi - lo) * i) / n), a1: i === n - 1 ? hi : snap(lo + ((hi - lo) * (i + 1)) / n), lit: true }));
  const pc = orient === 'h' ? player.y : player.x, reach = PLAYER_SPD * warn * 0.6;
  const dist = (l) => (pc < l.a0 ? l.a0 - pc : pc > l.a1 ? pc - l.a1 : 0);
  let near = lanes.map((l, i) => i).filter((i) => dist(lanes[i]) <= reach);
  if (!near.length) near = [lanes.reduce((bi, l, i) => (dist(l) < dist(lanes[bi]) ? i : bi), 0)];
  const s1 = near[Math.floor(rng() * near.length) % near.length];
  lanes[s1].lit = false;
  const rest = lanes.map((l, i) => i).filter((i) => lanes[i].lit && Math.abs(i - s1) > 1); // 둘째 안전 줄은 첫째와 떨어진 곳
  for (let k = 1; k < (a.safe || 2) && rest.length; k++) lanes[rest.splice(Math.floor(rng() * rest.length) % rest.length, 1)[0]].lit = false;
  return { orient, lanes, warn };
}
/** 위치가 켜진 줄 안인지 */
export function laneHit(plan, x, y) {
  const c = plan.orient === 'h' ? y : x;
  return plan.lanes.some((l) => l.lit && c >= l.a0 && c < l.a1);
}

// ───────── bellWave ─────────
/** 파동 계획: [{ at, rMax }] */
export const bellPlan = (a) => (a.r || [80, 120]).map((rMax, i) => ({ at: +(i * (a.gap || 0.5)).toFixed(3), rMax }));
/** 마지막 고리가 다 퍼지는 시간 */
export const bellBusy = (a) => { const p = bellPlan(a), last = p[p.length - 1]; return last.at + last.rMax / (a.speed || 120); };
/** 시각 t에 거리 d가 맞는 고리 번호 목록 */
export function bellHits(a, t, d) {
  const spd = a.speed || 120, half = (a.w || 10) / 2 + PLAYER_BODY / 2, out = [];
  bellPlan(a).forEach((w, i) => {
    if (t < w.at) return;
    const r = (t - w.at) * spd; // 다 퍼지면(rMax) 사라진다
    if (r <= w.rMax && Math.abs(d - r) <= half) out.push(i);
  });
  return out;
}
/** 이 거리보다 멀면 어떤 고리도 닿지 않는다 */
export const bellSafeR = (a) => Math.max(...(a.r || [80, 120])) + (a.w || 10) / 2 + PLAYER_BODY / 2;
