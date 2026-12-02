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

// 테마 정의. atlas = 타일 텍스처 키.
// 새 테마(conv): 16칸 고정 인덱스 규약 — 0 바닥 1 바닥A 2 바닥B 3 길 4 길변형 5 벽(앞면) 6 벽윗면 7 벽변형 8 위험A 9 위험B(애니) 10 다리 11 울타리 12 장식바닥 13 절벽 14 풀숲 15 예비
// 공통 필드: floor path wall(벽 아래가 바닥일 때) wallTop(그 외) wallVar house hazA hazB bridge fence star
//           vars: [누적확률, 타일][] 바닥 변형 / pathVar·wallVarChance 선택 / solid: 충돌 타일 목록
const conv = (atlas, o = {}) => ({
  atlas, floor: 0, path: 3, pathVar: 4, wall: 5, wallTop: 6, wallVar: 7, house: 7,
  hazA: 8, hazB: 9, bridge: 10, fence: 11, star: 12, vars: [[0.1, 1], [0.2, 2], [0.22, 12]],
  solid: [5, 6, 7, 8, 9, 11], ...o,
});
// 기존 tiles.png(19칸)는 규약 대신 인덱스를 직접 지정 (던전 모습 유지)
const legacy = ({ floor, path, wall, hazard, house, alt, altChance = 0.12, altStar }) => ({
  atlas: 'tiles', floor, path, wall, wallTop: wall, house, hazA: hazard, hazB: hazard, bridge: 17, fence: 18,
  star: altStar ?? alt, vars: [[altChance, alt]], solid: [wall, house, hazard, 18],
});
export const THEMES = {
  town:      conv('tiles_town'),
  forest:    conv('tiles_forest'),
  volcano:   conv('tiles_volcano'),
  cathedral: conv('tiles_cathedral'),
  field:     conv('tiles_forest'),
  cave:   legacy({ floor: 4, path: 4, wall: 5, hazard: 3, house: 5, alt: 14, altChance: 0.02, altStar: 4 }),
  mine:   legacy({ floor: 7, path: 7, wall: 8, hazard: 6, house: 8, alt: 15 }),
  church: legacy({ floor: 9, path: 9, wall: 10, hazard: 3, house: 10, alt: 16 }),
};
