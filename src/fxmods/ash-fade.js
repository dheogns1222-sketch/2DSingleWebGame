// 게임 자체 pixelfx 모듈: 화염 소멸(설계안 4.3 ashFade, 7단계). 꺼진 자리에서 재 점이 흔들리며 위로 떠올라 식고(주황→검붉음) 사라진다.
// 화로·용암 토템 수명 끝(예전 poof). 반경 ≤ 14px, 0.5초(연기 0.5초 넘김 금지), 1px 도트.
import { Rng, fit, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Ash fade',
  desc: 'Fire fade-out: ash specks drift upward with a little sway, cooling from ember to dark before vanishing.',
  tags: ['fire', 'skill', 'end', 'one-shot'],
  size: [32, 36],
  origin: [16, 26],
  duration: 0.5,
  loop: false,
  options: { palette: ['#2f0f06', '#912c2d', '#ba4d0d', '#db3c2b', '#d6782e', '#f39831', '#fae47c', '#f9fbff'], seed: 9 },
};
export const RMAX = 14;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration;
  const ash = Array.from({ length: 7 }, () => ({ x: Math.round(R.range(-7, 7)), v: R.range(14, 24), ph: R.range(0, 6), d: R.range(0, 0.12) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      for (const a of ash) {
        const s = t - a.d;
        if (s < 0) continue;
        const k = clamp(s / (D - a.d)), x = a.x + Math.round(Math.sin(a.ph + s * 12)), y = -Math.round(a.v * s);
        if (k > 0.75 && (x + y) % 2) continue;
        p.px(x, y, k < 0.25 ? C[6] : k < 0.5 ? C[4] : k < 0.75 ? C[2] : C[1]); // 식어 가는 재
      }
    },
  };
}
