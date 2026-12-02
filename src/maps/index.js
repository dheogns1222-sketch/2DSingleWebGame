// 맵 정의
// # 벽  . 바닥  , 길  * 바닥 변형(꽃·이끼·불씨·카펫)  ~ 위험지형(물/용암)  = 다리  | 울타리  h 집벽
// P 시작  F/T 출구  1~3 던전 입구  C 솥  M 상인  B 침대  N 표지판  W 물 채집  H 풀 채집
// E 적 출현점  K 보스  X 퍼즐 장치  R 막힌 바위  G 봉인문  b 장식(덤불·석순·상자·기둥)  t 횃불  o 보물상자
// L/S 마을 동문·남문 출구  U 건물 앵커(벽 취급, 종류는 맵 buildings[])
// 확장: e 장로 g 미아 s 브론 f 어부  4/5/6 구출 NPC 자리  V 우리  x 금 간 벽  p 기둥  m 빛버섯  c 모닥불  D 아래층 계단(던전 1층 → 2층 링크)
import town from './town.js';
import forest from './forest.js';
import volcano from './volcano.js';
import cathedral from './cathedral.js';
import d1 from './d1.js';
import d2 from './d2.js';
import d3 from './d3.js';
import d1b from './d1b.js';
import d2b from './d2b.js';
import d3b from './d3b.js';
import distillery from './distillery.js';

// 맵 스키마(선택 필드): spawns?: {x,y,types?,cap,respawn,radius}[] (타일 좌표), minis?: {x,y,type}[] (필드 보스),
//   buildings?: {x,y,key}[] ('U' 앵커 위치), world?: true (지역 필드), bgm?/ambience? (Phase 6)
export const MAPS = { town, forest, volcano, cathedral, d1, d2, d3, d1b, d2b, d3b, distillery };

// 테마 정의. atlas = 타일 텍스처 키.
// 새 테마(conv): 16칸 고정 인덱스 규약 — 0 바닥 1 바닥A 2 바닥B 3 길 4 길변형 5 벽(앞면) 6 벽윗면 7 벽변형 8 위험A 9 위험B(애니) 10 다리 11 울타리 12 장식바닥 13 절벽 14 풀숲 15 예비
// 공통 필드: floor path wall(벽 아래가 바닥일 때) wallTop(그 외) wallVar house hazA hazB bridge fence star
//           cluster: [타일, 임계값, 솔트][] 덩어리 바닥 변형(conv) / vars: [누적확률, 타일][] 낱개 변형(legacy) / pathVar·wallVarChance 선택 / solid: 충돌 타일 목록
const conv = (atlas, o = {}) => ({
  atlas, floor: 0, path: 3, pathVar: 4, wall: 5, wallTop: 6, wallVar: 7, house: 7,
  hazA: 8, hazB: 9, bridge: 10, fence: 11, star: 12,
  cluster: [[1, 0.8, 2], [2, 0.82, 3]], // 바닥 변형 A·B: 저주파 노이즈 임계값(덩어리) — 12(장식)는 '*' 전용
  solid: [5, 6, 7, 8, 9, 11], ...o,
});
// 기존 tiles.png(19칸)는 규약 대신 인덱스를 직접 지정 (던전 모습 유지)
const legacy = ({ floor, path, wall, hazard, house, alt, altChance = 0.12, altStar }) => ({
  atlas: 'tiles', floor, path, wall, wallTop: wall, house, hazA: hazard, hazB: hazard, bridge: 17, fence: 18,
  // 변형 칸(14~16)은 현재 tiles.png에서 바닥과 색이 전혀 다른 민무늬라 네모 얼룩으로 보였다 → 낱개 변형·별칸 모두 바닥으로(alt·altChance 무시)
  star: altStar ?? floor, vars: [], solid: [wall, house, hazard, 18],
});
export const THEMES = {
  town:      conv('tiles_town', { cluster: [[1, 0.93, 2]] }), // 변형 바닥은 밝아 보여서 드물게·한 종류만
  forest:    conv('tiles_forest', { star: 1 }), // '*'가 빛나는 웅덩이(12)라 물처럼 보였다 → 반짝 풀밭
  volcano:   conv('tiles_volcano', { cluster: [[1, 0.8, 2], [2, 0.93, 3]], wallMix: 0.45 }), // 변형B가 밝아서 드물게 / 벽 윗면 줄무늬 완화
  cathedral: conv('tiles_cathedral', { cluster: [[1, 0.8, 2]], star: 1 }), // '*' 룬 원(12)이 300칸 넘게 반복돼 얼룩처럼 보였다 → 금 간 바닥(1). 이끼(2)는 밝은 초록 네모로 튀어 제외
  cave:   legacy({ floor: 4, path: 4, wall: 5, hazard: 3, house: 5, alt: 14, altChance: 0.02, altStar: 4 }),
  mine:   legacy({ floor: 7, path: 7, wall: 8, hazard: 6, house: 8, alt: 15 }),
  church: legacy({ floor: 9, path: 9, wall: 10, hazard: 3, house: 10, alt: 16 }),
};
