// 단계별 DPS지수 계수 규칙(사용자 결정 3, 표: docs/balance/skill_dps_tiers.md)
//  ① 상한: 같은 단계 딜 노드의 L5 DPS지수(index) ≤ 그 단계 중앙값 × 1.5 (한 스킬만 튀지 않게)
//  ② 상승: 단계가 오를수록 L5 마력 효율(뭉친 3마리 피해 ÷ 마력) 최고값 +15% 이상, 1회 위력 중앙값 +30% 이상
//  ③ 조건 해금(특수 딜)은 열리는 시점까지의 원소 최고 효율 × 1.1 이상
import test from 'node:test';
import assert from 'node:assert/strict';
import { BRANCHES, TIER_LV } from '../src/data/skillTree.js';
import { resolveSkill } from '../src/sim/skillLevels.js';
import { dpsIndex, crowdDmg, castInfo } from '../src/sim/skillDps.js';
import { LORD_SEED } from '../src/sim/levelDesign.js';

const med = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const eff = (id, lv = 5) => { const sk = resolveSkill(id, lv); return crowdDmg(sk) / sk.mp; };
const cast = (id, lv = 5) => crowdDmg(resolveSkill(id, lv));
const dealers = (tier) => Object.values(BRANCHES).filter((B) => B.kind === 'element').flatMap((B) => B.nodes).filter((n) => n.tier === tier && n.role === 'dmg').map((n) => n.id);
const DMG_TIERS = [1, 2, 4, 5]; // 3단계는 딜 노드가 없다(CC·서포트)

test('castInfo는 시뮬레이터(balance)와 같은 식', () => {
  const c = castInfo(resolveSkill('ember', 1), 10);
  assert.ok(Math.abs(c.dmg - 10 * 1.6 * 1.5) < 1e-9 && c.cd === 0.6 && c.mp === 6);
});

test('① 같은 단계 L5 DPS지수 상한: 중앙값 × 1.5 이하', () => {
  for (const t of DMG_TIERS) {
    const ids = dealers(t), idx = ids.map((id) => dpsIndex(resolveSkill(id, 5)).index), m = med(idx);
    ids.forEach((id, i) => assert.ok(idx[i] <= m * 1.5 + 1e-9, `${t}단계 ${id}: ${idx[i]} > ${m}×1.5`));
  }
});

test('② 상위 단계가 확실히 강하다: 최고 효율 +15%·1회 위력 중앙값 +30% 이상(L5)', () => {
  for (let i = 1; i < DMG_TIERS.length; i++) {
    const lo = dealers(DMG_TIERS[i - 1]), hi = dealers(DMG_TIERS[i]);
    const eLo = Math.max(...lo.map((id) => eff(id))), eHi = Math.max(...hi.map((id) => eff(id)));
    assert.ok(eHi >= eLo * 1.15, `${DMG_TIERS[i]}단계 최고 효율 ${eHi.toFixed(2)} < ${DMG_TIERS[i - 1]}단계 ${eLo.toFixed(2)}×1.15`);
    const cLo = med(lo.map((id) => cast(id))), cHi = med(hi.map((id) => cast(id)));
    assert.ok(cHi >= cLo * 1.3, `${DMG_TIERS[i]}단계 1회 위력 ${cHi.toFixed(1)} < ${cLo.toFixed(1)}×1.3`);
  }
});

test('③ 조건 해금 특수 딜 스킬은 그 시점 원소 최고 효율보다 10% 이상 높다', () => {
  // 열리는 레벨: 군주 n명 = LORD_SEED n번째, 연금 폭탄(조합 14종)은 Lv30 무렵으로 가정 [추정]
  const seed = Object.values(LORD_SEED);
  const at = { spore: seed[0], lava: seed[1], alch_bomb: 30 };
  for (const [id, lv] of Object.entries(at)) {
    const tiers = DMG_TIERS.filter((t) => TIER_LV[t - 1] <= lv);
    const best = Math.max(...tiers.flatMap(dealers).map((x) => eff(x)));
    assert.ok(eff(id) >= best * 1.1, `${id} 효율 ${eff(id).toFixed(2)} < ${best.toFixed(2)}×1.1`);
  }
});
