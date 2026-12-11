// 게임 자체 pixelfx 모듈: 대지 터짐(설계안 4.3·4.4 earthBurst, 7단계). 흙 파편이 포물선으로 튀어 떨어지고 가시 3개가 솟았다 가라앉으며 잎 2장이 내려앉는다.
// 가시 덫 폭발·적중 2차(예전 sporeBurst = 독 포자와 같아 독 지뢰와 구분 안 됨). 반경 ≤ 18px(FX_R 18), 0.6초, 섬광 없음.
import { Rng, fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Earth burst',
  desc: 'Earth burst: dirt chunks arc out and fall, three thorns thrust up and sink, two leaves settle.',
  tags: ['earth', 'skill', 'burst', 'one-shot'],
  size: [48, 44],
  origin: [24, 28],
  duration: 0.6,
  loop: false,
  options: { palette: ['#2e1f1c', '#5f3527', '#7a4a33', '#8c5b3c', '#a86d3d', '#b28560', '#ca9c78', '#69c562'], seed: 8 },
};
export const RMAX = 18;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration, a0 = R.range(0, TAU);
  const chunks = Array.from({ length: 8 }, (_, i) => { const a = a0 + (i / 8) * TAU; return { c: Math.cos(a), s: Math.sin(a) * 0.5, v: R.range(22, 28), up: R.range(26, 36) }; });
  const thorns = [-9, 0, 9].map((x) => ({ x: x + Math.round(R.range(-1, 1)), y: Math.round(R.range(-2, 2)), h: Math.round(R.range(5, 8)) }));
  const leaves = [-5, 6].map((x) => ({ x, y: Math.round(R.range(-1, 2)) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const dith = (x, y) => u > 0.8 && (x + y) % 2;
      for (const th of thorns) {                                  // 가시: 0.1초에 솟고 끝 40% 가라앉음
        const h = Math.round(th.h * clamp(t / 0.1) * (u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1));
        for (let j = 0; j < h; j++) if (!dith(th.x, th.y - j)) { p.px(th.x, th.y - j, j === h - 1 ? C[6] : C[4]); if (j === 0) p.px(th.x - 1, th.y, C[2]); }
      }
      for (const k of chunks) {                                   // 흙 파편: 포물선 낙하
        const d = Math.min(RMAX - 2, k.v * Math.min(t, 0.5)), x = Math.round(k.c * d), y = Math.round(k.s * d - k.up * t + 90 * t * t);
        if (Math.hypot(x + 1, y) > RMAX || dith(x, y)) continue;
        p.px(x, y, C[5]); p.px(x + 1, y, C[3]);
      }
      for (const l of leaves) {                                   // 잎: 위에서 내려와 눕기
        if (t < 0.15) continue;
        const y = l.y - Math.round(10 * (1 - clamp((t - 0.15) / 0.35)));
        if (dith(l.x, y)) continue;
        p.px(l.x, y, C[7]); p.px(l.x + 1, y, C[6]);
      }
    },
  };
}
