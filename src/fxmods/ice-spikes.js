// 게임 자체 pixelfx 모듈: 얼음 가시 원(설계안 4.3·4.4 iceSpikes, 7단계). 바닥 타원 둘레에서 각진 얼음 가시가 솟았다 가라앉는다.
// 얼음 감옥 폭발 전용(서리 고리 frostNova와 구분). 반경 ≤ 18px(FX_R 18), 0.6초, 둥근 덩어리·섬광 없음.
import { Rng, fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Ice spikes',
  desc: 'Ring of angular ice spikes that thrust up from a ground ellipse, hold, then sink and dither away.',
  tags: ['ice', 'skill', 'burst', 'one-shot'],
  size: [48, 40],
  origin: [24, 28],
  duration: 0.6,
  loop: false,
  options: { palette: ['#161325', '#21283e', '#384867', '#3e74c1', '#69a6de', '#a3c9ed', '#a3f6f4', '#f9fbff'], seed: 8 },
};
export const RMAX = 18;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration, a0 = R.range(0, TAU);
  const spikes = Array.from({ length: 10 }, (_, i) => {
    const a = a0 + (i / 10) * TAU;
    return { x: Math.round(Math.cos(a) * 14), y: Math.round(Math.sin(a) * 7), h: Math.round(R.range(5, 9)), d: R.range(0, 0.08) };
  });
  spikes.sort((p, q) => p.y - q.y); // 뒤(위) 가시부터 — 앞 가시가 덮는다
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      for (const s of spikes) {
        const k = clamp((t - s.d) / 0.12);                                  // 0.12초에 솟음
        const sink = u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1;                     // 끝 40% 가라앉음
        const h = Math.round(s.h * k * sink);
        for (let j = 0; j < h; j++) {
          if (u > 0.8 && (j + s.x) % 2) continue;                          // 디더로 사라짐
          const y = s.y - j, top = j === h - 1;
          p.px(s.x, y, top ? C[7] : j > h / 2 ? C[6] : C[5]);
          if (j < h / 3) { p.px(s.x - 1, y, C[3]); p.px(s.x + 1, y, C[6]); } // 각진 밑동: 왼쪽 그늘·오른쪽 빛
        }
      }
    },
  };
}
