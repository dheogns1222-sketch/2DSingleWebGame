// 게임 자체 pixelfx 모듈: 전격 적중 2차(설계안 4.3 arcFork). 적중점에서 1px 지그재그 3줄이 바깥으로 튀고 끝부터 줄어든다.
// 연쇄 번개·연쇄 기절 Lv3+. 반경 ≤ 16px, 0.35초, 50ms마다 다시 튐. 섬광은 중심 빛만(FLASHY 등록 — Lv3+ flash 0.4).
import { Rng, fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';
import { zigPts } from './dotline.js';

export const meta = {
  name: 'Arc fork',
  desc: 'Lightning fork: three 1px zigzag branches jump out from the hit point and retract.',
  tags: ['storm', 'skill', 'impact', 'one-shot'],
  size: [40, 40],
  origin: [20, 20],
  duration: 0.35,
  loop: false,
  options: { palette: ['#161325', '#35373e', '#786f45', '#e5b34b', '#a3c9ed', '#c5c8cd', '#fae47c', '#f9fbff'], seed: 7 },
};
export const RMAX = 16;

export function create(o) {
  const C = fit(o.palette, 8), D = meta.duration, seed = o.seed | 0, a0 = new Rng(seed).range(0, TAU);
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const f = Math.floor(t / 0.05), R = new Rng(seed * 31 + f);
      if (f % 3 === 2 && u > 0.5) return;                               // 끊김(지직)
      const L = Math.round(u < 0.3 ? 8 + 8 * (u / 0.3) : RMAX * (1 - (u - 0.3) / 0.7));
      if (L >= 2) for (let i = 0; i < 3; i++) {
        const pts = zigPts(a0 + (i / 3) * TAU + R.range(-0.3, 0.3), L, R, 2);
        pts.forEach(([x, y], k) => p.px(x, Math.round(y * 0.8), k < 2 ? C[7] : k < pts.length - 2 ? C[6] : C[4]));
      }
      p.glow(0, 0, 6, C[6], 0.35 * (o.flash ?? 0.7) * (1 - u));
    },
  };
}
