// 개발 빌드 전용 기록 통로. 출시 빌드(__DEV__ = false)에서는 빈 함수로 접혀 코드가 남지 않는다.
/* global __DEV__ */
export const DEV = typeof __DEV__ !== 'undefined' && __DEV__;
const LOG = [];
/** 판정 기록(드롭·망각 재료·낚시 등). 개발 오버레이가 최근 기록을 보여 준다 */
export function devLog(kind, data) {
  if (!DEV) return;
  LOG.push({ t: Date.now(), kind, ...data });
  if (LOG.length > 200) LOG.shift();
}
export const devLogs = () => LOG;
