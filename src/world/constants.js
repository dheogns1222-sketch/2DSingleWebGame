// World 씬 공용 상수·헬퍼
export const SOLID = new Set(['#', 'h', '~']);
// 비석·쪽지(맵:표지판 번호) → 미션. tile = 목표 타일, find = 목표 오브젝트 종류, flag = 이미 쓰는 완료 기록
export const MISSIONS = {
  'field:0': { tile: [30, 18], flag: 'mini_30_18' },        // 숲의 비석 → 늑대들이 지키는 길(흉터 늑대왕)
  'field:3': { tile: [11, 58], flag: 'crack_field_11_58' }, // 폐허 탑 비석 → 무너진 벽 너머 보물
  'd1:0': { find: 'puzzle', flag: 'puzzle_d1' },             // 이끼 낀 비석 → 꽃에 불 밝히기
  'd2:0': { find: 'rock', flag: 'puzzle_d2' },               // 광부의 경고문 → 달궈진 바위
  'd3:0': { find: 'puzzle', flag: 'puzzle_d3' },             // 무너진 제단 → 빛 결정 4개
};
export const OBJ = new Set(['P', 'F', 'T', '1', '2', '3', 'C', 'M', 'B', 'N', 'W', 'H', 'E', 'K', 'X', 'R', 'G', 'b', 't', 'o', 'p', 'm', 'c', 'Q', 'x', 'V', 'e', 'g', 's', 'f', '4', '5', '6']);
export const pad = (grid) => {
  const w = Math.max(...grid.map((r) => r.length));
  return grid.map((r) => r.padEnd(w, '#'));
};
