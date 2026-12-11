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
  // 2행(tools/tiles.mjs): 16~18 바닥 변형 · 19,20 바닥 디테일 · 21,22 길 변형 · 23 길 디테일 · 24,25 벽윗면 변형 — (x,y) 해시로 고름
  floorVars: [16, 17, 18], floorDetail: [19, 20], pathVars: [21, 22], pathDetail: [23], wallTopVars: [24, 25],
  solid: [5, 6, 7, 8, 9, 11, 24, 25], ...o,
});
// 기존 tiles.png(19칸)는 규약 대신 인덱스를 직접 지정 (던전 모습 유지)
// tiles.png 2행: 재질별 바닥 변형 3 · 디테일 2 · 벽윗면 1 (tools/tiles.mjs). 벽 덩어리 안쪽은 윗면(어두운 바위), 바닥과 맞닿는 줄만 앞면
const legacy = ({ floor, path, zone, wall, hazard, house, altStar, vars, detail, top, wallVar, fence = 18 }) => ({
  atlas: 'tiles', floor, path: zone ?? path, wall, wallTop: top, wallVar, house, hazA: hazard, hazB: hazard, bridge: 17, fence, // fence 41~43 = 던전 바닥 위 울타리(tiles.png 3행) // zone = ',' 칸 바닥 재질 구역(tiles.png 3행)
  zoneHard: zone === 39 || zone === 40, // 판자·융단 구역 가장자리 = 곧은 테두리(autotile). 이끼(38)는 둥근 번짐 유지
  star: altStar ?? floor, floorVars: vars, floorDetail: detail, detailP: 0.05,
  solid: [wall, house, hazard, fence, top, ...(wallVar != null ? [wallVar] : [])],
});
export const THEMES = {
  town:      conv('tiles_town', { cluster: [[1, 0.86, 2]], lip: false }), // 1 = 꽃 핀 풀(테두리 고정이라 덩어리 경계가 안 보임) / lip=false: 생울타리 덩어리는 벽 윗면 턱 없이 1px 테두리만(autotile)
  forest:    conv('tiles_forest', { star: 1, starVars: [26, 27], rim: false, canopyEdge: true, // '*' = 꽃밭(변형 3종) / rim=false: 수관(나무) 덩어리엔 벽 테두리 빛을 넣지 않음
    wallVars: [7, 28, 29], hazVars: [[30, 31]], solid: [5, 6, 7, 8, 9, 11, 24, 25, 28, 29, 30, 31] }), // canopyEdge = 바닥과 맞닿은 수관 테두리 굴곡(autotile) · wallVars = 숲 가장자리 앞면 4종(수관 밑단+줄기+풀잎) · hazVars = 늪 좌우 반전 프레임 짝
  volcano:   conv('tiles_volcano', { cluster: [[[1, 40, 41], 0.8, 2], [[2, 42, 43, 44], 0.88, 3]], starVars: [26, 27, 16, 17, 18, 19],
    floorVars: [16, 17, 18, 32, 33, 34, 35, 36, 37, 38, 39], floorVarP: 0.8, // 바닥 "ㄴ" 홈 반복 깨기: 뒤집기·회전 8장 + 변형 3장을 좌표 해시로(기본 타일 비중 50% → 16%)
    hazVars: [[28, 29], [30, 31]], solid: [5, 6, 7, 8, 9, 11, 24, 25, 28, 29, 30, 31] }), // 1 = 불씨 금, 2 = 잿돌, '*' = 불씨 바닥(변형 3종) · hazVars = 용암 좌우·상하 반전 프레임 짝(반복 깨기)
  cathedral: conv('tiles_cathedral', { cluster: [[1, 0.8, 2]], star: 1, starVars: [16, 17, 20],
    wallVars: [26, 26, 26, 27, 7], solid: [5, 6, 7, 8, 9, 11, 24, 25, 26, 27] }), // 벽 앞면 = 벽돌(5·26) + 드문 아치 창(27)·담쟁이(7) 각 12% · '*' 룬 원(12)이 300칸 넘게 반복돼 얼룩처럼 보였다 → 금 간 바닥(1). 이끼(2)는 밝은 초록 네모로 튀어 제외
  cave:   legacy({ floor: 4, path: 4, zone: 38, wall: 5, hazard: 3, house: 5, altStar: 4, vars: [14, 19, 20, 21], detail: [22, 23], top: 24, fence: 41 }),
  mine:   legacy({ floor: 7, path: 7, zone: 39, wall: 8, hazard: 6, house: 8, vars: [15, 25, 26, 27], detail: [28, 29], top: 30, wallVar: 37, fence: 42 }),
  church: legacy({ floor: 9, path: 9, zone: 40, wall: 10, hazard: 3, house: 10, vars: [16, 31, 32, 33], detail: [34, 35], top: 36, fence: 43 }),
};
