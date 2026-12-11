// 스킬 DPS지수 (순수, Phaser 무관). 공격력 1 기준.
// single = 단일 대상 피해 ÷ 재사용 (balance.castInfo와 같은 식 — 보스전 시뮬레이터가 쓰는 값)
// crowd  = 몹 3마리가 뭉친 자리에 쓴 피해 ÷ 재사용 (광역·관통·연쇄·장판이 받는 값. 필드 사냥 체감)
// index  = (single + crowd) / 2 — 단계별 계수 표(docs/balance/skill_dps_tiers.md)와 상한·상승 규칙(tests/skillDps.test.mjs)의 기준
// 실제 전투와의 차이: 유도·빗나감·이동·밀쳐내기로 장판을 벗어나는 효과는 빠진 어림값이다.

export const CROWD = 3;            // 군중 가정 마릿수
const aoeN = (r) => (r >= 24 ? CROWD : r > 0 ? 2 : 1); // 반경 24px 이상이면 뭉친 3마리 모두

/** balance.castInfo: 스킬 1회 시전당 단일 대상 피해 · 주기(초) · 마나 */
export function castInfo(sk, atk = 1) {
  const base = atk * sk.mult, shots = 1 + 0.5 * ((sk.shots || 1) - 1), waves = sk.waves || 1; // 다발은 단일 표적에 절반만 적중
  let dmg = base * shots * waves;
  if (sk.mode === 'turret') dmg = base * (sk.dur / sk.interval) * shots;
  else if (sk.mode === 'pulse') dmg = base * (sk.dur / sk.interval);
  else if (sk.type === 'mine' || sk.chain) dmg = base;
  return { dmg, cd: Math.max(sk.cd || 1, 0.6), mp: sk.mp || 0 };
}

/** 뭉친 3마리에게 시전 1회로 주는 피해 합(공격력 1) */
export function crowdDmg(sk) {
  const m = sk.mult || 0;
  if (!m) return 0;
  const zone = sk.linger ? m * 0.3 * (sk.linger / 0.5) * aoeN(sk.radius) : 0; // linger 장판: 0.5초마다 30%
  if (sk.buff) return sk.veilBlast ? m * aoeN(sk.veilBlast) : 0;
  if (sk.mode === 'turret') return m * (sk.dur / sk.interval) * (sk.shots || 1) * (1 + (sk.explode ? 0.6 * aoeN(sk.explode) : 0));
  if (sk.mode === 'pulse') return m * (sk.dur / sk.interval) * aoeN(sk.radius) * (sk.shots || 1);
  if (sk.type === 'mine') return m * aoeN(sk.radius) + (sk.chain ? 0.6 * m * Math.min(sk.chain, CROWD) : 0) + zone;
  if (sk.chain) return m * Math.min(sk.chain, CROWD);
  if (sk.strike) return m * (sk.shots || 1) * aoeN(sk.radius) + zone * (sk.shots || 1);
  if (sk.type === 'auto') {
    const bullets = (sk.shots || 1) * (sk.waves || 1);
    const per = m * (sk.pierce ? 2 : 1) + (sk.radius ? 0.6 * m * aoeN(sk.radius) : 0) + (sk.shards ? 0.35 * m * Math.min(sk.shards, 2) : 0);
    return bullets * per;
  }
  return m * (sk.waves || 1) * aoeN(sk.radius) + zone;           // 즉발 주변 폭발
}

/** { single, crowd, index, eff } — eff = 단일 피해 ÷ 마력 */
export function dpsIndex(sk) {
  const c = castInfo(sk);
  const single = c.dmg / c.cd, crowd = crowdDmg(sk) / c.cd;
  const r = (x) => Math.round(x * 100) / 100;
  return { single: r(single), crowd: r(crowd), index: r((single + crowd) / 2), eff: r(c.mp ? c.dmg / c.mp : 0) };
}
