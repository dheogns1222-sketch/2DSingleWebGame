// 스킬 레벨·마법 포인트 (순수 로직, Phaser 의존 없음)
import { SKILLS, VIS_STEPS, START_SKILLS, SKILL_RENAME } from '../data/skills.js';
import { BRANCHES } from '../data/skillTree.js';

export { MAX_LV } from './levelDesign.js'; // 캐릭터 최대 레벨(C-1: 최종 보스 Lv80)
import { MAX_LV } from './levelDesign.js';
export const MAIN_QUESTS = ['m1', 'm2', 'm3', 'm4'];
// 추가 포인트 원천: 완료 퀘스트 id(구 '마을의 축복' 대체) · 플래그(구 '고대 연성진' 상자)
export const BONUS_QUESTS = ['s1'];
export const BONUS_FLAGS = ['bonus_rune'];

const maxOf = (id) => SKILLS[id]?.levels.length || 0;

/** id의 lv 단계 파라미터(L1부터 누적 병합). 모르는 id → null */
export function resolveSkill(id, lv = 1) {
  const sk = SKILLS[id];
  if (!sk) return null;
  const L = Math.max(1, Math.min(sk.levels.length, lv | 0 || 1));
  const { levels, pal, ...base } = sk;
  const out = { ...base, id, slv: L, vis: {} };
  for (let i = 0; i < L; i++) {
    Object.assign(out, levels[i]);
    Object.assign(out.vis, VIS_STEPS[i]);
    if (i === 2 && pal) out.vis.palette = pal;
  }
  out.note = levels[L - 1].note;
  out.maxLv = levels.length;
  return out;
}

/** 보유 스킬 레벨(미보유 0, 보유 ≥1) */
export function skillLv(s, id) {
  if (!s.skills?.includes(id) || !SKILLS[id]) return 0;
  return Math.max(1, Math.min(maxOf(id), s.skillLv?.[id] || 1));
}

/** 번 포인트: 레벨업(Lv2~30 → 최대 29) + 메인 퀘스트(4) + 보너스 */
export function pointsEarned(s) {
  const done = s.quests?.done || [];
  return Math.max(0, Math.min(MAX_LV, s.lv || 1) - 1)
    + MAIN_QUESTS.concat(BONUS_QUESTS).filter((q) => done.includes(q)).length
    + BONUS_FLAGS.filter((f) => s.flags?.[f]).length;
}
// 쓴 포인트 = 투자(Lv-1) 합 + 트리 노드 해금(treePaid) 수
export const pointsSpent = (s) => (s.skills || []).reduce((n, id) => n + Math.max(0, skillLv(s, id) - 1), 0) + Object.keys(s.treePaid || {}).length;
export const pointsAvailable = (s) => pointsEarned(s) - pointsSpent(s);

export const canInvest = (s, id) => skillLv(s, id) >= 1 && skillLv(s, id) < maxOf(id) && pointsAvailable(s) > 0;

/** 1포인트 투자 → 성공 여부 */
export function invest(s, id) {
  if (!canInvest(s, id)) return false;
  s.skillLv = s.skillLv || {};
  s.skillLv[id] = skillLv(s, id) + 1;
  return true;
}

/** 전체 환급: 모든 스킬 Lv1로 (포인트는 파생값이라 자동 복구) */
export function refundAll(s) {
  s.skillLv = {};
  // 포인트로 해금한 노드도 되돌린다(다시 해금 가능)
  const paid = Object.keys(s.treePaid || {});
  if (paid.length) {
    s.skills = (s.skills || []).filter((id) => !paid.includes(id));
    if (Array.isArray(s.slots)) s.slots = s.slots.map((id) => (paid.includes(id) ? null : id));
  }
  s.treePaid = {};
}

/** 원소 노드 투자 환급(v4 세이브 이전, 결정 2): 원소 계열 스킬 레벨·포인트 해금 노드를 모두 되돌리고 root(START_SKILLS)는 보유.
 *  특수 계열(조건 해금) 투자·티어(연금 승급)는 그대로. 돌려준 포인트 수를 반환. 멱등(두 번째 호출은 0) */
export function refundElements(s) {
  const elem = new Set(Object.values(BRANCHES).filter((B) => B.kind === 'element').flatMap((B) => B.nodes.map((n) => n.id)));
  s.skillLv = s.skillLv && typeof s.skillLv === 'object' ? s.skillLv : {};
  let pts = 0;
  for (const id of Object.keys(s.skillLv)) if (elem.has(id)) { pts += Math.max(0, (s.skillLv[id] | 0) - 1); delete s.skillLv[id]; }
  const paid = Object.keys(s.treePaid || {});
  pts += paid.length;
  const kept = (Array.isArray(s.skills) ? s.skills : []).filter((id) => !paid.includes(id) && !START_SKILLS.includes(id));
  s.skills = [...START_SKILLS, ...kept]; // root 5개가 앞(새 세이브와 같은 순서)
  if (Array.isArray(s.slots)) s.slots = s.slots.map((id) => (id && s.skills.includes(id) ? id : null));
  s.treePaid = {};
  return pts;
}

/** 구 세이브 스킬 정리: 이름 변경·제거·슬롯 재배치. 멱등, 어떤 입력에도 던지지 않음 */
export function migrateSkills(s) {
  const flags = s.flags || {};
  const conv = (id) => {
    if (SKILLS[id]) return id;
    const to = SKILL_RENAME[id];
    if (!to) return null;
    const from = SKILLS[to].from;                 // 보스 마법서 스킬은 해당 보스를 잡았을 때만 승계
    return from && !flags[from] ? null : to;
  };
  const skills = [];
  for (const id of [...START_SKILLS, ...(Array.isArray(s.skills) ? s.skills : [])]) {
    const n = typeof id === 'string' ? conv(id) : null;
    if (n && n !== 'recall' && !skills.includes(n)) skills.push(n);
  }
  s.skills = skills;
  // 레벨: 보유 스킬만, 1~max 범위
  const lv = {};
  const old = s.skillLv && typeof s.skillLv === 'object' ? s.skillLv : {};
  for (const id of skills) if (old[id] > 1) lv[id] = Math.min(maxOf(id), old[id] | 0);
  s.skillLv = lv;
  // 포인트 초과 투자(데이터 변경 등) → 전체 환급
  if (pointsAvailable(s) < 0) refundAll(s);
  // 슬롯: 변환·중복 제거 후 빈칸은 미배치 보유 스킬로 채움
  const raw = Array.isArray(s.slots) ? s.slots : [];
  const slots = [];
  for (let i = 0; i < 6; i++) {
    const n = typeof raw[i] === 'string' ? conv(raw[i]) : null;
    slots.push(n && skills.includes(n) && !slots.includes(n) ? n : null);
  }
  const rest = skills.filter((id) => !slots.includes(id));
  for (let i = 0; i < 6 && rest.length; i++) if (!slots[i] && raw[i] !== null) slots[i] = rest.shift();
  s.slots = slots;
  return s;
}
