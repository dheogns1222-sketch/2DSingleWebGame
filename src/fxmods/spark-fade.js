// 게임 자체 pixelfx 모듈: 전격 소멸(설계안 4.3 sparkFade, 7단계). 작은 불꽃 4개가 튀어 나가며 점멸하다 꺼진다(지뢰 수명 끝).
// 번개 덫·연쇄 기절 끝(예전 poof 흙먼지). 반경 ≤ 12px, 0.35초, 섬광 없음.
import { Rng, fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Spark fade',
  desc: 'Electric fade-out: four tiny sparks hop outward, blink, and go dark.',
  tags: ['storm', 'skill', 'end', 'one-shot'],
  size: [32, 32],
  origin: [16, 16],
  duration: 0.35,
  loop: false,
  options: { palette: ['#161325', '#35373e', '#786f45', '#e5b34b', '#a3c9ed', '#c5c8cd', '#fae47c', '#f9fbff'], seed: 2 },
};
export const RMAX = 12;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration, a0 = R.range(0, TAU);
  const sp = Array.from({ length: 4 }, (_, i) => ({ a: a0 + (i / 4) * TAU + R.range(-0.4, 0.4), r: R.range(8, 11) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const f = Math.floor(t / 0.045);
      sp.forEach((s, i) => {
        if ((f + i) % 3 === 0 && u > 0.3) return;                 // 점멸
        const d = s.r * Math.sqrt(u), c = Math.cos(s.a), x = Math.round(c * d), y = Math.round(Math.sin(s.a) * d * 0.7) - Math.round(4 * u * (1 - u));
        p.px(x, y, u < 0.4 ? C[6] : C[3]);
        if (u < 0.6) p.px(x - (c < 0 ? -1 : 1), y, C[2]);         // 1px 꼬리
      });
      if (u < 0.15) p.px(0, 0, C[6]);
    },
  };
}
