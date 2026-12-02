// 스킬 외형 단계 보조 (순수 로직, Phaser 의존 없음)

export const HITSTOP_GAP = 250; // 히트스톱 최소 간격(ms) — 겹쳐 쌓이지 않게

/** 히트스톱 허용 여부. 허용하면 st.last를 갱신. 0.25초 안의 재요청은 거절 */
export function hitstopGate(st, now, gap = HITSTOP_GAP) {
  if (st.last != null && now - st.last < gap) return false;
  st.last = now;
  return true;
}

/** pixelfx 팔레트(어둠·주색·밝은색). Lv1 단색, Lv2 흰 하이라이트, Lv3+ 스킬별 2색 */
export function fxPalette(sk) {
  if (sk.vis?.palette) return ['#1b2631', sk.vis.palette[0], sk.vis.palette[1]];
  return ['#1b2631', sk.color, (sk.slv || 1) >= 2 ? '#ffffff' : sk.color];
}

/** 투사체 n발의 부채꼴 각도 오프셋(라디안). 1발이면 [0] */
export function fanOffsets(n, step = 0.35) {
  return Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * step);
}
