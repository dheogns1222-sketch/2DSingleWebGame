// 스킬 위력 지수 (순수). '투자 대비 성능'을 한 숫자로 — 스킬 카드에 Lv별 지수와 다음 단계 상승률(+%)로 보여 준다.
// 바람: 밀쳐내기(push px)·끌어당김(pull px/s)은 CC, 순풍(sprint)은 서포트로 센다.
// 딜: 1회 피해 × 발수·파동 × 범위·다중 대상 × 설치 지속 ÷ 재사용  /  CC: 둔화·기절·정지 시간  /  회복·서포트: 회복량·방패·버프
// 같은 레벨 디자인(보스 체력 = 권장 레벨 dps × TTK)에 들어가는 계산과 같은 필드를 쓰므로 투자 = 보스전 시간 단축으로 이어진다.
import { resolveTiered } from './skillTier.js';

const area = (r) => (r ? Math.max(1, (r / 40) ** 2) : 1);

/** 레벨 lv(·티어 tier) 스킬의 위력 지수 { dmg, cc, heal, total } (초당). 티어 성질 embers(잔불)는 linger처럼 센다 */
export function powerOf(id, lv, tier = 0) {
  const sk = resolveTiered(id, lv, tier);
  if (!sk) return { dmg: 0, cc: 0, heal: 0, total: 0 };
  const cd = Math.max(sk.cd || 1, 0.6);
  let hit = (sk.mult || 0) * (1 + 0.6 * ((sk.shots || 1) - 1)) * (sk.waves || 1);
  if (sk.mode === 'turret') hit *= (sk.dur / sk.interval) * 0.5;
  if (sk.mode === 'pulse') hit *= sk.dur / sk.interval;
  if (sk.type === 'mine') hit *= sk.max || 1;
  const multi = sk.chain ? 1 + sk.chain * 0.5 : sk.pierce ? 1.8 : 1;
  const extra = 1 + 0.15 * (sk.shards || 0) + 0.12 * (sk.linger || 0) + 0.08 * (sk.embers || 0) + (sk.explode ? 0.4 : 0) + (sk.veilBlast ? 0.5 : 0);
  const dmg = (hit * area(sk.radius || sk.veilBlast || sk.explode) * multi * extra) / cd;
  const cc = ((sk.slow || 0) * 0.3 + (sk.status === 'stun' ? 1.2 : 0) + (sk.status === 'slow' ? 0.8 : 0) + (sk.freeze || 0) * 0.8 + (sk.chain && sk.status === 'stun' ? sk.chain * 0.2 : 0) + (sk.push || 0) * 0.02 + (sk.pull || 0) * 0.05) * area(sk.radius || sk.veilBlast) * (sk.type === 'mine' ? sk.max || 1 : 1) / cd;
  const heal = ((sk.heal || 0) * 100 * (sk.mode === 'pulse' ? sk.dur / sk.interval : 1) + (sk.regen || 0) * 4 + (sk.absorb || 0) / 10 + (sk.reflect || 0) * 20
    + (sk.buffPow || 0) * 100 * ((sk.dur || 0) / 8) + (sk.drain || 0) * 30 * (sk.mult || 0) + (sk.mpGain || 0) * 80 + (sk.mpOnHit || 0) * 6 + (sk.mpOnKill || 0) * 3 + (sk.manaBack || 0) * 40 + (sk.buff === 'sprint' ? (sk.dur || 0) * 4 : 0)) / cd; // 순풍: 이동 ×1.6 지속(초)
  return { dmg: +dmg.toFixed(3), cc: +cc.toFixed(3), heal: +heal.toFixed(3), total: +(dmg + cc + heal).toFixed(3) };
}
/** lv → lv+1 상승률(%) (티어 고정) */
export const gainPct = (id, lv, tier = 0) => Math.round((powerOf(id, lv + 1, tier).total / Math.max(1e-6, powerOf(id, lv, tier).total) - 1) * 100);
/** 티어 t → t+1 상승률(%) (강화 고정) */
export const tierGainPct = (id, lv, t) => Math.round((powerOf(id, lv, t + 1).total / Math.max(1e-6, powerOf(id, lv, t).total) - 1) * 100);
