// C-1 레벨 디자인 (순수, Phaser 무관). 모든 보스·몹 수치는 여기의 '조건'에서 계산(쿼리)된다 — 숫자를 직접 박지 않는다.
//
// 1차 조건: 최종 보스 Lv80. 군주 3명은 순서대로 지역 끝 레벨, 문지기(lt)는 군주 -3.
// 2차 조건: 권장 레벨 플레이어(레벨·장비·스킬 투자 반영)의 지속 dps × 목표 TTK = 보스 체력.
//           군주·문지기·최종은 3~5분, 필드 보스는 '중간 값' = 그 지역 일반 몹과 군주의 중간(레벨·TTK·피격률).
// 권장 전투력 = 그 레벨 플레이어의 전투력(cpOf).

export const MAX_LV = 80;

// 지역 레벨 구간 [시작, 끝]. 끝 = 그 지역 군주 레벨
export const REGION_LV = { forest: [1, 25], volcano: [25, 45], cathedral: [45, 65], distillery: [65, 80] };
export const LORD_OF = { forest: 'boss1', volcano: 'boss2', cathedral: 'boss3', distillery: 'boss4' };
export const LT_OF = { forest: 'lt1', volcano: 'lt2', cathedral: 'lt3' };
// 필드 보스 → 지역(+ 같은 지역 두 마리면 앞선 쪽이 낮게)
export const FIELD_BOSS = { king_slime: ['forest', -3], alpha_wolf: ['forest', 0], mimic: ['volcano', 0], knight: ['cathedral', 0] };
// 맵 → 지역·층. 필드 = 구간 1/4 지점(지역에 막 들어온 레벨), 던전 1층 = 지역 중간, 2층(·증류소) = 끝-2
export const MAP_REGION = { forest: ['forest', 'field'], d1: ['forest', 1], d1b: ['forest', 2], volcano: ['volcano', 'field'], d2: ['volcano', 1], d2b: ['volcano', 2],
  cathedral: ['cathedral', 'field'], d3: ['cathedral', 1], d3b: ['cathedral', 2], distillery: ['distillery', 2] };

// 목표 TTK(초): 군주 4분, 문지기 3분, 최종 5분 — 모두 3~5분 안. 필드 보스는 계산(중간 값)
export const TTK = { lt: 180, lord: 240, final: 300, min: 180, max: 300 };
// 보스 최대 1타 피격률(체력 대비). 필드 보스는 몹·군주 중간
export const HIT_PCT = { lt: 0.18, lord: 0.22, final: 0.25 };
// 지역별 사냥 목표 시간(h): 다음 군주 레벨까지 사냥(보스·퀘스트 exp 제외분)
export const HUNT_H = { forest: 0.5, volcano: 0.55, cathedral: 0.6, distillery: 0.5 };
// 지금(구 Lv30 기준) 몹 수치가 맞춰져 있던 기준 레벨 — 타수·피격률을 이 레벨에서 읽어 새 레벨로 옮긴다
export const OLD_REF_LV = { forest: 5, volcano: 15, cathedral: 23, distillery: 28 };

const mid = (a, b) => (a + b) / 2;

/** 지역 일반 몹 기준 레벨(필드) */
export const regionMobLv = (r) => Math.round(mid(...REGION_LV[r]));
/** 맵의 몹 레벨 */
export function mapLv(mapId) {
  const m = MAP_REGION[mapId];
  if (!m) return 1;
  const [r, f] = m, [a, b] = REGION_LV[r];
  return f === 'field' ? a + Math.round((b - a) * 0.25) : f === 1 ? regionMobLv(r) : b - 2;
}

/** 보스 종류: lord | lt | final | mini */
export function bossKind(id) {
  if (id === 'boss4') return 'final';
  if (/^boss\d$/.test(id)) return 'lord';
  if (/^lt\d$/.test(id)) return 'lt';
  return 'mini';
}
export const regionOfBoss = (id) => FIELD_BOSS[id]?.[0]
  || Object.entries(LORD_OF).find(([, b]) => b === id)?.[0]
  || Object.entries(LT_OF).find(([, b]) => b === id)?.[0];

/** 보스 레벨(1차 조건) */
export function bossLv(id) {
  const k = bossKind(id), r = regionOfBoss(id), end = REGION_LV[r][1];
  if (k === 'final') return MAX_LV;
  if (k === 'lord') return end;
  if (k === 'lt') return end - 3;
  return Math.round(mid(regionMobLv(r), end)) + (FIELD_BOSS[id][1] || 0); // 필드 보스: 몹·군주 중간
}

/** 보스 목표 TTK(초). 필드 보스 = 일반 몹 TTK와 군주 TTK의 중간 */
export function bossTTKTarget(id, mobTTK = 2) {
  const k = bossKind(id);
  return k === 'mini' ? Math.round(mid(mobTTK, TTK.lord)) : TTK[k];
}
/** 보스 최대 피격률 목표. 필드 보스 = 지역 몹 피격률과 군주 피격률의 중간 */
export function bossHitTarget(id, mobPct = 0.12) {
  const k = bossKind(id);
  return k === 'mini' ? mid(mobPct, HIT_PCT.lord) : HIT_PCT[k];
}

/** 플레이어 전투력: 공격·체력·방어·마력 + 투자한 스킬 레벨 합. stats와 skillLv 맵을 받는다 */
export function cpOf(st, skillLvs = {}) {
  const inv = Object.values(skillLvs).reduce((a, b) => a + b, 0);
  return Math.round(st.atk * 4 + st.hp * 0.5 + st.def * 6 + st.mp * 0.3 + inv * 15);
}

/** 장비 단계: 지역에 맞춘 최소 레벨 (balance.playerAt 이 사용) */
export const GEAR_LV = [8, 20, 30, 45, 60];
