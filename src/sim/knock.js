// 밀쳐내기(push)·끌어당김(pull) 규칙 — 순수, Phaser 무관. 바람 계열(설계안 1.3·8.3절).
// push = 총 밀어내는 거리(px, 짧은 시간에 나눠 이동), pull = 중심으로 끄는 속도(px/s).
// 안전: 보스·엘리트·필드 보스·봉인 대상은 면역 · 한 프레임 이동량 상한 · 벽(타일 충돌·고체 물체) 앞에서 멈춤.

export const KNOCK = {
  maxStep: 6,      // 한 프레임 최대 이동(px). 16px 타일을 한 번에 넘지 않게(벽 관통 방지)
  pushSec: 0.16,   // push 거리를 나눠 쓰는 시간(초)
  pullMin: 6,      // 중심에서 이 거리 안이면 더 끌지 않음(겹침·떨림 방지)
};

/** 밀거나 끌 수 있는 대상인가 (보스·엘리트·필드 보스·봉인 면역) */
export const canKnock = (e) => !!e && !e.isBoss && !e.elite && !e.def?.mini && !e.sealed && !e.def?.boss;

/** from(중심)에서 e를 바깥으로 dist만큼 미는 계획 { ux, uy, left }. 같은 자리면 오른쪽으로 */
export function pushPlan(cx, cy, ex, ey, dist) {
  let dx = ex - cx, dy = ey - cy;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
  return { ux: dx, uy: dy, left: Math.max(0, dist), rate: Math.max(0, dist) / KNOCK.pushSec };
}

/** 이번 프레임 push 이동량(px): 남은 거리·속도·상한 중 최소 */
export const pushStep = (plan, dt) => Math.min(plan.left, plan.rate * dt, KNOCK.maxStep);

/** 끌어당김 1프레임 이동 벡터: 중심 쪽으로 pull*dt, 중심을 넘지 않고(pullMin 남김) 상한 maxStep */
export function pullStep(cx, cy, ex, ey, pull, dt) {
  const dx = cx - ex, dy = cy - ey, d = Math.hypot(dx, dy);
  if (d <= KNOCK.pullMin) return { x: 0, y: 0 };
  const step = Math.min(pull * dt, d - KNOCK.pullMin, KNOCK.maxStep);
  return { x: (dx / d) * step, y: (dy / d) * step };
}

/** 벽 검사 이동: (x,y)에서 (dx,dy)만큼 가되 blocked(x,y)면 축별로 미끄러지고, 둘 다 막히면 제자리 */
export function slideMove(x, y, dx, dy, blocked) {
  if (!blocked(x + dx, y + dy)) return { x: x + dx, y: y + dy, hit: false };
  if (dx && !blocked(x + dx, y)) return { x: x + dx, y, hit: true };
  if (dy && !blocked(x, y + dy)) return { x, y: y + dy, hit: true };
  return { x, y, hit: true };
}
