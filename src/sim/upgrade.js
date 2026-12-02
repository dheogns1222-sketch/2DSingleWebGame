// 대장간 장비 강화 (순수 로직, Phaser 의존 없음)
// equipLv는 "아이템 id" 기준 {id: 0..5}. 해제해도 레벨 유지(같은 id 장비가 여러 개여도 레벨 공유 — 단순화).
export const MAX_UP = 5;
export const UP_RATE = 0.15; // 단계당 기본 스탯 +15%

// 다음 단계(lv→lv+1) 비용. 숲 +1/+2, 화산 +3/+4, 성당 +5. 골드는 단계별 증가, 실패 없음.
const COSTS = [
  { gold: 40, mat: { glowshroom: 2 } },
  { gold: 80, mat: { glowshroom: 3, herb: 3 } },
  { gold: 140, mat: { ember_dust: 3 } },
  { gold: 220, mat: { ember_dust: 3, hard_shell: 3 } },
  { gold: 350, mat: { ghost_ess: 4 } },
];

export const upLv = (s, id) => Math.min(MAX_UP, (s.equipLv && s.equipLv[id]) | 0);
/** 기본 스탯 v의 강화 적용값: v*(1+0.15lv), 소수는 올림(작은 스탯도 단계마다 최소 +1) */
export const upStat = (s, id, v) => v + Math.ceil(v * UP_RATE * upLv(s, id) - 1e-9);
/** lv(현재)→lv+1 비용. 최대치면 null */
export const cost = (lv) => (lv >= 0 && lv < MAX_UP ? COSTS[lv] : null);

export const isEquipped = (s, id) => Object.values(s.equip).includes(id);
/** 마지막 사본이 가방·장착에서 사라지면 강화 레벨 초기화(재구매 시 승계 방지) */
export function resetIfGone(s, id) {
  if (!(s.inv[id] > 0) && !isEquipped(s, id) && s.equipLv) delete s.equipLv[id];
}
export function canUpgrade(s, id) {
  if (!isEquipped(s, id)) return false; // 장착 중인 장비만 강화 가능
  const c = cost(upLv(s, id));
  if (!c || s.gold < c.gold) return false;
  return Object.entries(c.mat).every(([m, n]) => (s.inv[m] || 0) >= n);
}
/** 강화 적용: 불가하면 아무것도 차감하지 않고 false */
export function apply(s, id) {
  if (!canUpgrade(s, id)) return false;
  const c = cost(upLv(s, id));
  s.gold -= c.gold;
  for (const [m, n] of Object.entries(c.mat)) s.inv[m] -= n;
  (s.equipLv ||= {})[id] = upLv(s, id) + 1;
  return true;
}
export const upName = (s, id, name) => (upLv(s, id) ? `${name} +${upLv(s, id)}` : name);
