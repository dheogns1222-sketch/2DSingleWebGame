// 게임플레이 난수 한 곳(드롭·상자·낚시·망각 재료·스폰·배회·보스 패턴).
// 시드를 정하면 같은 조작에서 같은 결과가 나온다(버그 재현·보상 분포 측정용). 연출용 난수(흔들림·반짝임)는 Math.random 그대로.
// 기본 시드는 시작 시각이라 평소 플레이는 이전과 똑같이 매번 다르다.

/** mulberry32: 32비트 상태, 빠르고 분포가 고른 시드 난수 */
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.state = () => a;
  return next;
}

let seed = (Date.now() ^ 0x5bd1e995) >>> 0;
let gen = makeRng(seed);
let calls = 0;

/** 0 이상 1 미만 (Math.random 대체) */
export function rand() { calls++; return gen(); }
/** 시드 재설정(개발 명령·테스트) */
export function setSeed(n) { seed = n >>> 0; gen = makeRng(seed); calls = 0; return seed; }
export const getSeed = () => seed;
export const rngCalls = () => calls;
