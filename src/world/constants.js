// World 씬 공용 상수·헬퍼
export const SOLID = new Set(['#', 'h', 'U', '~']);
export const OBJ = new Set(['P', 'F', 'T', 'L', 'S', '1', '2', '3', 'C', 'M', 'B', 'N', 'W', 'H', 'E', 'K', 'X', 'R', 'G', 'b', 't', 'o', 'p', 'm', 'c', 'x', 'V', 'e', 'g', 's', 'f', '4', '5', '6', 'D']);
export const pad = (grid) => {
  const w = Math.max(...grid.map((r) => r.length));
  return grid.map((r) => r.padEnd(w, '#'));
};
