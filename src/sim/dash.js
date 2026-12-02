// Shift 연금 순간이동 순수 로직 (충전·쿨다운·장화 효과). 씬/Phaser 의존 없음.
import { ITEMS } from '../data.js';

export const DASH = { dist: 80, time: 0.12, inv: 0.2, cd: 3 };

/** 장착한 장화 → { max 충전수, dist 거리, blast 도착 폭발 배율(0=없음) } */
export function dashInfo(equip) {
  const d = (equip && equip.boots && ITEMS[equip.boots]?.dash) || {};
  return { max: d.charges || 1, dist: DASH.dist * (d.dist || 1), blast: d.blast || 0 };
}

export const newDash = (max = 1) => ({ left: max, cd: 0 });

/** 시간 경과: 충전이 덜 찼으면 쿨이 줄고, 0이 되면 1회 충전 후 다시 쿨 시작 */
export function tickDash(d, dt, max) {
  if (d.left > max) d.left = max;
  if (d.left >= max) { d.cd = 0; return; }
  d.cd -= dt;
  while (d.cd <= 0 && d.left < max) { d.left++; d.cd += DASH.cd; }
  if (d.left >= max) d.cd = 0;
}

/** 사용 시도. 성공하면 충전 1 소모(회복 쿨은 비어 있을 때만 시작). */
export function tryDash(d) {
  if (d.left <= 0) return false;
  d.left--;
  if (d.cd <= 0) d.cd = DASH.cd;
  return true;
}

/** 프레임당 이동량이 maxStep(px)을 넘지 않게 속도 제한 — 프레임 지연 때 벽 뚫림 방지 */
export const clampDashSpeed = (speed, dt, maxStep = 14) => Math.min(speed, maxStep / Math.max(dt, 1e-3));

/** HUD용 쿨 진행도 0..1 (1=방금 사용, 0=준비됨). 충전이 남아 있으면 0 */
export const dashCoolPct = (d) => (d.left > 0 ? 0 : Math.max(0, Math.min(1, d.cd / DASH.cd)));
