// 게임 자체 pixelfx 모듈: 회오리 장판(설계안 4.3 whirlFloor). 바닥 나선 점선 2갈래가 돌며 안으로 감긴다.
// 회오리 설치 분출(0.5초마다)·돌풍 바람 장판. 반경 ≤ 18px(FX_R 18 — 판정 반경에 맞춰 0.5·1·2배), 0.6초.
// 반복(loop) 금지: 분출·장판 틱마다 새로 생성한다.
import { Rng, fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Whirl floor',
  desc: 'Floor whirl: two dotted spiral arms rotate and coil inward on a flattened ground ellipse.',
  tags: ['wind', 'skill', 'zone', 'one-shot'],
  size: [48, 32],
  origin: [24, 16],
  duration: 0.6,
  loop: false,
  options: { palette: ['#1e1a2e', '#35373e', '#60646a', '#3f8987', '#929498', '#c5c8cd', '#a5f58d', '#f9fbff'], seed: 4 },
};
export const RMAX = 18;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration, a0 = R.range(0, TAU);
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const rot = a0 + t * 7, shrink = 1 - 0.35 * u;                   // 돌면서 안으로 감김
      for (let arm = 0; arm < 2; arm++) {
        for (let k = 0; k < 16; k++) {
          if ((k + arm) % 2) continue;                                 // 점선
          if (u > 0.7 && k % 4 === 0) continue;                        // 끝 무렵 성기게
          const r = (2 + k) * shrink, a = rot + arm * Math.PI + k * 0.42;
          const c = u >= 0.75 ? C[4] : k < 4 ? C[7] : k < 9 ? C[6] : k < 13 ? C[5] : C[4];
          p.px(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.5), c);
        }
      }
    },
  };
}
