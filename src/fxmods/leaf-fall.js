// 게임 자체 pixelfx 모듈: 잎 떨어짐(설계안 4.3 leafFall, 7단계). 대지 장판 유지 — 2px 잎이 좌우로 흔들리며 떨어져 바닥에 눕는다.
// 가시 덫 장판(예전 castGlint rise = 위로 솟는 점 — 대지 모양 언어는 위→아래). 반경 ≤ 14px, 0.7초, 1px 도트.
import { Rng, fit, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Leaf fall',
  desc: 'Two-pixel leaves sway down from above and lie flat on the ground before dithering out.',
  tags: ['earth', 'skill', 'sustain', 'one-shot'],
  size: [36, 36],
  origin: [18, 24],
  duration: 0.7,
  loop: false,
  options: { palette: ['#2e1f1c', '#5f3527', '#7a4a33', '#8c5b3c', '#a86d3d', '#b28560', '#ca9c78', '#69c562'], seed: 4 },
};
export const RMAX = 14;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration;
  const leaves = Array.from({ length: 4 }, () => ({ x: Math.round(R.range(-8, 8)), y: Math.round(R.range(-2, 3)), h: Math.round(R.range(8, 12)), ph: R.range(0, 6), d: R.range(0, 0.12) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      for (const l of leaves) {
        if (t < l.d) continue;
        const k = clamp((t - l.d) / 0.45), sw = k < 1 ? Math.round(Math.sin(l.ph + t * 14) * 2) : 0;
        const x = l.x + sw, y = l.y - Math.round(l.h * (1 - k));
        if (u > 0.8 && (x + y) % 2) continue;
        const flat = k >= 1 || sw === 0;                          // 바닥·흔들림 가운데 = 가로로 누움, 기울 땐 대각
        p.px(x, y + 1, C[0]);                                     // r6: 아래 1px 어두운 그림자(풀 바닥 위 가독성)
        p.px(x, y, C[7]);
        p.px(x + (sw < 0 ? -1 : 1), flat ? y : y - 1, k >= 1 ? C[5] : C[6]);
      }
    },
  };
}
