// 맵 정의
// # 벽  . 바닥  , 길  * 바닥 변형(꽃·이끼·불씨·카펫)  ~ 위험지형(물/용암)  = 다리  | 울타리  h 집벽
// P 시작  F/T 출구  1~3 던전 입구  C 솥  M 상인  B 침대  N 표지판  W 물 채집  H 풀 채집
// E 적 출현점  K 보스  X 퍼즐 장치  R 막힌 바위  G 봉인문  b 장식(덤불·석순·상자·기둥)  t 횃불  o 보물상자
import town from './town.js';
import field from './field.js';
import d1 from './d1.js';
import d2 from './d2.js';
import d3 from './d3.js';

// 맵 스키마(선택 필드): spawns?: {x,y,type?,cap,respawn}[], bgm?: string, ambience?: string (Phase 3·6에서 사용)
export const MAPS = { town, field, d1, d2, d3 };

export const THEMES = {
  town:   { floor: 0, path: 12, wall: 2, hazard: 3, house: 11, alt: 13 },
  field:  { floor: 0, path: 1, wall: 2, hazard: 3, house: 11, alt: 13 },
  cave:   { floor: 4, path: 4, wall: 5, hazard: 3, house: 5, alt: 14, altChance: 0.02, altStar: 4 },
  mine:   { floor: 7, path: 7, wall: 8, hazard: 6, house: 8, alt: 15 },
  church: { floor: 9, path: 9, wall: 10, hazard: 3, house: 10, alt: 16 },
};
