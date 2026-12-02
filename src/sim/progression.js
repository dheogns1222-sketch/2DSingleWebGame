// 레벨 곡선 추정기 (순수 함수). 지역별 exp 수입을 어림해 목표 레벨 도달 시간을 본다.
// 최종 수치는 Phase 7 시뮬레이션에서 확정 — 여기선 '대략 맞는 규모'만 확인한다.
import { expToNext, MAX_LV } from '../data.js';
import { ENEMIES } from '../data.js';
import { QUESTS } from '../story/quests.js';

/** Lv1에서 lv까지 오르는 데 필요한 누적 exp */
export function cumulativeExp(lv) {
  let sum = 0;
  for (let l = 1; l < Math.min(lv, MAX_LV); l++) sum += expToNext(l);
  return sum;
}

// 지역별 추정 입력: 대표 몹 + 시간당 처치 수 (엘리트 10%는 x4 반영해 평균 x1.3)
// ponytail: 몹 구성·처치율은 어림값, Phase 7에서 실플레이 로그로 교체
export const REGIONS = [
  { id: 'forest',     endLv: 10, mobs: ['slime', 'bat', 'wolf', 'toad', 'vine', 'shroom'], elite: 0.1,  killsPerHour: 450, bosses: ['king_slime', 'alpha_wolf', 'lt1', 'boss1'] },
  { id: 'volcano',    endLv: 19, mobs: ['imp', 'wisp', 'bandit', 'beetle', 'mudgolem'],     elite: 0.12, killsPerHour: 420, bosses: ['mimic', 'lt2', 'boss2'] },
  { id: 'cathedral',  endLv: 26, mobs: ['bandit', 'wisp', 'skeleton', 'ghost'],             elite: 0.12, killsPerHour: 380, bosses: ['knight', 'lt3', 'boss3'] },
  { id: 'distillery', endLv: 30, mobs: ['ghost', 'imp', 'shroom'],                          elite: 0.08, killsPerHour: 350, bosses: ['boss4'] },
];

const avgExp = (mobs) => 1.3 * mobs.reduce((a, id) => a + ENEMIES[id].exp, 0) / mobs.length;

/** 지역 구간(이전 endLv→endLv)을 사냥만으로 채우는 데 드는 시간(h) 표 + 퀘스트 총 exp */
export function estimate() {
  const questExp = Object.values(QUESTS).reduce((a, q) => a + (q.reward?.exp || 0), 0);
  let prev = 1;
  return REGIONS.map((r) => {
    const need = cumulativeExp(r.endLv) - cumulativeExp(prev);
    const perHour = r.killsPerHour * avgExp(r.mobs);
    prev = r.endLv;
    return { region: r.id, toLv: r.endLv, cumulative: cumulativeExp(r.endLv), need, expPerHour: Math.round(perHour), hours: +(need / perHour).toFixed(2), questExp };
  });
}
