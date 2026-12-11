// 게임 자체 pixelfx 모듈: 바람 터짐(설계안 4.3 windBurst). 초승달 곡선 줄 5개가 휘며 퍼지고, 흩날리는 점.
// 바람 각성·바람 적중 2차(Lv3+)·돌풍 폭발. 반경 ≤ 18px(FX_R 18), 0.4초, 1px 도트·정수 좌표, 원형 폭발·섬광 원판 없음.
import { Rng, fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Wind burst',
  desc: 'Wind burst: five 1px crescent arcs curl outward while loose motes scatter. No disc, no flash.',
  tags: ['wind', 'skill', 'burst', 'one-shot'],
  size: [48, 48],
  origin: [24, 24],
  duration: 0.4,
  loop: false,
  options: { palette: ['#1e1a2e', '#35373e', '#60646a', '#3f8987', '#929498', '#c5c8cd', '#a5f58d', '#f9fbff'], seed: 3 },
};
export const RMAX = 18;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration;
  const a0 = R.range(0, TAU), spin = R.pick([-1, 1]);
  const arcs = Array.from({ length: 5 }, (_, i) => ({ a: a0 + (i / 5) * TAU, w: R.range(0.7, 1.0), k: R.range(0.85, 1) }));
  const motes = Array.from({ length: 8 }, () => ({ a: R.range(0, TAU), r: R.range(2, 6), v: R.range(20, 34), c: R.pick([C[6], C[5], C[7]]) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const e = 1 - (1 - u) * (1 - u);
      for (const A of arcs) {
        const r = 3 + (RMAX - 4) * e * A.k, rot = A.a + spin * 1.6 * e, n = Math.max(4, Math.round(r * A.w));
        for (let j = 0; j < n; j++) {
          if (u > 0.65 && j % 2) continue;                              // 끝 무렵 한 칸 걸러(디더)
          const f = j / n, aa = rot + spin * f * A.w, rr = r - f * 3;  // 초승달: 꼬리 쪽이 안으로 말림
          const c = f < 0.25 ? (u < 0.5 ? C[7] : C[6]) : f < 0.6 ? C[6] : C[4];
          p.px(Math.round(Math.cos(aa) * rr), Math.round(Math.sin(aa) * rr * 0.75), c);
        }
      }
      if (u > 0.85) return;
      for (const m of motes) {
        const rr = Math.min(RMAX, m.r + m.v * t), aa = m.a + spin * t * 3;
        p.px(Math.round(Math.cos(aa) * rr), Math.round(Math.sin(aa) * rr * 0.75), u < 0.6 ? m.c : C[4]);
      }
    },
  };
}
