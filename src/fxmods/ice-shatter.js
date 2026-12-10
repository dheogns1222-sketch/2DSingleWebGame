// 게임 자체 pixelfx 모듈: 얼음 타격·빙결 해제(소멸). 짧은 균열 별 → 2px 얼음 조각이 튀어 떨어짐. 0.45초, 반경 약 14px.
import { Rng, fit, WHITE, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Ice shatter',
  desc: 'Ice hit: a quick crack star, then 2px ice chips that fly out, fall and fade.',
  tags: ['ice', 'impact', 'small', 'one-shot'],
  size: [64, 56],
  origin: [32, 36],
  duration: 0.45,
  loop: false,
  options: { palette: ['#151a3d', '#212f6b', '#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'], aim: 0, seed: 2 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), A = o.aim || 0;
  const cracks = Array.from({ length: 5 }, (_, i) => ({ a: A + (i / 5) * TAU + R.range(-0.25, 0.25), L: Math.round(R.range(4, 8)) }));
  const chips = Array.from({ length: 7 }, () => {
    const a = A + R.range(-1.6, 1.6), v = R.range(50, 110);
    return { x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, c: R.pick([C[7], C[6], C[5], C[5]]) };
  });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      for (const m of chips) { m.x += m.vx * dt; m.y += m.vy * dt; m.vy += 260 * dt; m.vx *= 0.97; }
    },
    draw(p) {
      const u = clamp(t / meta.duration);
      if (u >= 1) return;
      if (t < 0.09) {
        for (const k of cracks) for (let d = 1; d <= k.L; d++) p.px(Math.round(Math.cos(k.a) * d), Math.round(Math.sin(k.a) * d), d < 3 ? WHITE : C[5]);
        p.px(0, 0, WHITE);
      }
      for (const m of chips) {
        const x = Math.round(m.x), y = Math.round(m.y), c = u < 0.6 ? m.c : C[3];
        p.px(x, y, c);
        if (u < 0.5) p.px(x + (m.vx > 0 ? -1 : 1), y, C[4]); // 2px 조각(뒤쪽 한 칸)
      }
      p.glow(0, 0, 12, C[5], 0.3 * Math.exp(-t / 0.06));
    },
  };
}
