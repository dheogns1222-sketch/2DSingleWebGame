// 스킬 트리 규칙 (순수, Phaser 무관). 해금 가능 여부·자동 해금·포인트 비용·잠김 사유를 계산한다.
import { BRANCHES, NODE_OF, TIER_LV, UNLOCK_COST, PREV_LV } from '../data/skillTree.js';
import { skillLv } from './skillLevels.js';

/** 조건 측정값: 처치한 군주 수 · 제작한 조합 수 · 푼 퍼즐 수 · 황금 잉어 */
export function progressOf(s) {
  const f = s.flags || {};
  return {
    lords: ['boss1', 'boss2', 'boss3'].filter((b) => f[b]).length,
    brewed: Object.keys(s.brewed || {}).length,
    puzzles: ['d1', 'd2', 'd3'].filter((d) => f['puzzle_' + d]).length,
    goldFish: !!(f.caught_fish_gold || s.inv?.fish_gold > 0 || s.brewed?.gold_elixir),
    lv: s.lv || 1,
  };
}
const COND_TEXT = { lords: (n) => `군주 ${n}명 처치`, brewed: (n) => `조합 ${n}종 제작`, puzzles: (n) => `봉인 퍼즐 ${n}개 해결`, goldFish: () => '황금 잉어 낚기', lv: (n) => `Lv.${n}` };
export const condText = (cond) => Object.entries(cond).map(([k, v]) => COND_TEXT[k](v)).join(' · ');
export const condMet = (s, cond) => { const p = progressOf(s); return Object.entries(cond).every(([k, v]) => (typeof v === 'boolean' ? p[k] === v : p[k] >= v)); };

/** 선행 노드 id (원소 계열): A2←root, A4←A2, B3←root, B5←B3 */
export function prevOf(id) {
  const m = NODE_OF[id];
  if (!m || BRANCHES[m.branch].kind !== 'element' || m.node.path === 'root') return null;
  const ns = BRANCHES[m.branch].nodes, same = ns.filter((n) => n.path === m.node.path && n.tier < m.node.tier);
  return (same.at(-1) || ns.find((n) => n.path === 'root')).id;
}

/** 노드 상태: owned | open(해금 가능) | locked + why */
export function nodeState(s, id) {
  const m = NODE_OF[id];
  if (!m) return { state: s.skills?.includes(id) ? 'owned' : 'locked', why: '' };
  if (s.skills?.includes(id)) return { state: 'owned' };
  const B = BRANCHES[m.branch], n = m.node;
  if (B.kind === 'special') return { state: 'locked', why: condText(n.cond), auto: true };
  const need = TIER_LV[n.tier - 1], prev = prevOf(id);
  if ((s.lv || 1) < need) return { state: 'locked', why: `Lv.${need} 필요` };
  if (prev && skillLv(s, prev) < PREV_LV) return { state: 'locked', why: `선행: ${prev} Lv.${PREV_LV} 이상`, prev };
  return { state: 'open', cost: UNLOCK_COST };
}

/** 자동 해금: 원소 root(레벨 충족) · 특수(조건 충족). 새로 얻은 id 목록 */
export function autoUnlocks(s) {
  const out = [];
  for (const [b, B] of Object.entries(BRANCHES)) for (const n of B.nodes) {
    if (s.skills.includes(n.id)) continue;
    const ok = B.kind === 'special' ? condMet(s, n.cond) : n.path === 'root' && (s.lv || 1) >= TIER_LV[0];
    if (ok) out.push(n.id);
  }
  return out;
}

/** 포인트로 해금한 노드 수(비용) */
export const unlockSpent = (s) => Object.keys(s.treePaid || {}).length * UNLOCK_COST;
