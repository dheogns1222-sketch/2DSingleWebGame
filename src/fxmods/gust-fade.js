// 게임 자체 pixelfx 모듈: 바람 소멸(설계안 4.3 gustFade). 짧은 곡선 줄 3개가 옆으로 흘러가며 꼬리부터 흩어진다.
// 회오리·순풍 등 바람 스킬 끝. 반경 ≤ 18px, 0.45초, 1px 도트.
import { Rng, fit, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Gust fade',
  desc: 'Wind fade-out: three short curved 1px streaks drift sideways and break up from the tail.',
  tags: ['wind', 'skill', 'end', 'one-shot'],
  size: [48, 32],
  origin: [24, 18],
  duration: 0.45,
  loop: false,
  options: { palette: ['#1e1a2e', '#35373e', '#60646a', '#3f8987', '#929498', '#c5c8cd', '#a5f58d', '#f9fbff'], seed: 5 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration, dir = R.pick([-1, 1]);
  const streaks = Array.from({ length: 3 }, (_, i) => ({ x: Math.round(R.range(-8, 0)), y: -8 + i * 5 + Math.round(R.range(-1, 1)), L: Math.round(R.range(6, 9)), v: R.range(14, 22) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      for (const s of streaks) {
        const ox = Math.round(dir * s.v * t), gone = Math.floor(u * s.L * 1.2); // 꼬리부터 사라짐
        for (let j = gone; j < s.L; j++) {
          const spread = Math.round(u * u * (s.L - j) * 0.6);                  // 흩어질수록 점 사이가 벌어짐
          const x = s.x + ox + dir * (j + spread), y = s.y + Math.round(((j - s.L / 2) ** 2) / 10) - (j % 3 === 0 ? Math.round(u * 2) : 0);
          p.px(x, y, j > s.L - 3 ? C[7] : j > s.L / 2 ? C[6] : C[5]);
        }
      }
    },
  };
}
