// C-1 레벨 디자인 (순수, Phaser 무관). 모든 보스·몹 수치는 여기의 '조건'에서 계산(쿼리)된다 — 숫자를 직접 박지 않는다.
//
// 1차 조건(시드): 만렙 80. 군주 고정 레벨 시드 = 숲 25 · 화산 45 · 성당 65 · 최종 80.
// 하위 뎁스: 각 지역 구간 [이전 시드, 이 시드]를 뎁스(필드 → 던전 1층 → 던전 2층) 밴드로 나눈다.
//   맵 몹 레벨 = 그 밴드 중간, 문지기 = 1층 밴드 끝, 필드 보스 = 필드 밴드 끝(같은 지역 두 마리면 앞선 쪽 -2).
// 2차 조건: 권장 레벨 플레이어(레벨·장비·스킬 투자 반영)의 지속 dps × 목표 TTK = 보스 체력.
//   군주·문지기·최종은 3~5분, 필드 보스는 '중간 값' = 그 지역 일반 몹과 군주의 중간(TTK·피격률).
// 경험치: 밴드마다 목표 사냥 시간(BAND_MIN)에 밴드 레벨의 85%를 채우고, 나머지는 보스가 준다.
//   몹보다 레벨이 높으면 경험치가 줄어(레벨 차 페널티) 한 곳에서 몰아 올리지 못한다.
// 권장 전투력 = 그 레벨 플레이어의 전투력(cpOf).

export const MAX_LV = 80;

// 군주 고정 레벨 시드(이 값만 바꾸면 아래가 전부 다시 계산된다)
export const LORD_SEED = { forest: 25, volcano: 45, cathedral: 65, distillery: MAX_LV };
const ORDER = ['forest', 'volcano', 'cathedral', 'distillery'];
// 지역 레벨 구간 [시작, 끝] = [이전 시드, 이 시드]
export const REGION_LV = Object.fromEntries(ORDER.map((r, i) => [r, [i ? LORD_SEED[ORDER[i - 1]] : 1, LORD_SEED[r]]]));
export const LORD_OF = { forest: 'boss1', volcano: 'boss2', cathedral: 'boss3', distillery: 'boss4' };
export const LT_OF = { forest: 'lt1', volcano: 'lt2', cathedral: 'lt3' };
// 필드 보스 → [지역, 오프셋]
export const FIELD_BOSS = { king_slime: ['forest', -2], alpha_wolf: ['forest', 0], mimic: ['volcano', 0], knight: ['cathedral', 0] };

// 하위 뎁스 밴드: 지역 구간에서 차지하는 비율 [시작, 끝]
export const DEPTH = { field: [0, 0.4], 1: [0.4, 0.75], 2: [0.75, 1], all: [0, 1] };
// 맵 → [지역, 뎁스]
export const MAP_REGION = { forest: ['forest', 'field'], d1: ['forest', 1], d1b: ['forest', 2], volcano: ['volcano', 'field'], d2: ['volcano', 1], d2b: ['volcano', 2],
  cathedral: ['cathedral', 'field'], d3: ['cathedral', 1], d3b: ['cathedral', 2], distillery: ['distillery', 'all'] };
// 밴드별 목표 사냥 시간(분). 밴드 레벨의 HUNT_SHARE를 이 시간에 채운다
export const BAND_MIN = { field: 25, 1: 20, 2: 20, all: 35 };
export const HUNT_SHARE = 0.85;
// 보스 처치 경험치 = 그 레벨 다음 레벨까지 필요량 × 배수
export const BOSS_EXP_MUL = { mini: 0.5, lt: 1, lord: 1.5, final: 0 };

// 목표 TTK(초): 군주 4분, 문지기 3분, 최종 5분 — 모두 3~5분 안. 필드 보스는 계산(중간 값)
export const TTK = { lt: 180, lord: 240, final: 300, min: 180, max: 300 };
// 보스 최대 1타 피격률(체력 대비). 필드 보스는 몹·군주 중간
export const HIT_PCT = { lt: 0.18, lord: 0.22, final: 0.25 };
// 지금(구 Lv30 기준) 몹 수치가 맞춰져 있던 기준 레벨 — 타수·피격률을 이 레벨에서 읽어 새 레벨로 옮긴다
export const OLD_REF_LV = { forest: 5, volcano: 15, cathedral: 23, distillery: 28 };

const mid = (a, b) => (a + b) / 2;

/** 맵의 레벨 밴드 [lo, hi] (하위 뎁스) */
export function bandOf(mapId) {
  const m = MAP_REGION[mapId];
  if (!m) return [1, 1];
  const [r, d] = m, [a, b] = REGION_LV[r], [f0, f1] = DEPTH[d];
  return [Math.round(a + (b - a) * f0), Math.round(a + (b - a) * f1)];
}
/** 맵의 몹 레벨 = 밴드 중간 */
export const mapLv = (mapId) => Math.round(mid(...bandOf(mapId)));
/** 지역 대표 몹 레벨(필드보스·보스 피격률 기준) */
export const regionMobLv = (r) => Math.round(mid(...REGION_LV[r]));
/** 지역의 맵 목록(뎁스 순) */
export const mapsOf = (r) => Object.keys(MAP_REGION).filter((m) => MAP_REGION[m][0] === r);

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

/** 보스 레벨: 군주 = 시드, 문지기 = 1층 밴드 끝, 필드 보스 = 필드 밴드 끝(+오프셋) */
export function bossLv(id) {
  const k = bossKind(id), r = regionOfBoss(id);
  if (k === 'final' || k === 'lord') return LORD_SEED[r];
  const dep = k === 'lt' ? 1 : 'field', [a, b] = REGION_LV[r];
  return Math.round(a + (b - a) * DEPTH[dep][1]) + (k === 'mini' ? FIELD_BOSS[id][1] || 0 : 0);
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

/** 레벨 차 경험치 배율: 몹보다 높으면 레벨당 -15%(최소 10%), 낮으면 레벨당 +5%(최대 125%) */
export function expMul(playerLv, mobLv) {
  const d = playerLv - mobLv;
  return d > 0 ? Math.max(0.1, 1 - 0.15 * d) : Math.min(1.25, 1 - 0.05 * d);
}

/** 플레이어 전투력: 공격·체력·방어·마력 + 투자한 스킬 레벨 합(티어 위력만큼 가중).
 *  stats, skillLv 맵 {id: lv}, 티어 위력 맵 {id: skillTier.tierGainPct(티어)}(없으면 0)을 받는다. 강화 Lv5 + 티어Ⅲ(+20%) = 6레벨 몫 */
export function cpOf(st, skillLvs = {}, tierGain = {}) {
  const inv = Object.entries(skillLvs).reduce((a, [id, lv]) => a + lv * (1 + (tierGain[id] || 0)), 0);
  return Math.round(st.atk * 4 + st.hp * 0.5 + st.def * 6 + st.mp * 0.3 + inv * 15);
}

/** 장비 단계: 지역에 맞춘 최소 레벨 (balance.playerAt 이 사용) */
// 장비 단계 레벨 = 실제 획득 가능 시점(docs/balance/economy-report.md §3·§4, 2026-12-07 보정)
// 8 상점 기본 · 12 불꽃 장화(킹 슬라임 Lv9) · 20 껍질 로브(상점) · 26 포자 지팡이(군주1 포자 핵) · 46 용암 부적(군주2) + 대장간 개방 · 50 강화 · 60 +5(성당 재료)
export const GEAR_LV = [8, 12, 20, 26, 46, 50, 60];
