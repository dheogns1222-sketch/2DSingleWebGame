// 게임 자체 pixelfx 모듈: 대지 적중(설계안 4.3 clodHit, 7단계). 적중점에서 2px 흙 덩이 4개가 살짝 튀었다 아래로 떨어진다(위→아래).
// 대지 계열 기본 hitFx(예전 hitSpark 흰 별). 반경 ≤ 12px, 0.4초, 섬광 없음.
import { Rng, fit, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Clod hit',
  desc: 'Earth impact: four 2px dirt clods pop out of the hit point and drop down.',
  tags: ['earth', 'skill', 'impact', 'one-shot'],
  size: [28, 28],
  origin: [14, 14],
  duration: 0.4,
  loop: false,
  options: { palette: ['#2e1f1c', '#5f3527', '#7a4a33', '#8c5b3c', '#a86d3d', '#b28560', '#ca9c78', '#efcfad'], seed: 4 },
};
export const RMAX = 12;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration;
  const cl = Array.from({ length: 4 }, (_, i) => ({ vx: (i < 2 ? -1 : 1) * R.range(10, 20), vy: -R.range(18, 26) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      for (const c of cl) {
        const x = Math.round(c.vx * t), y = Math.round(c.vy * t + 80 * t * t); // 포물선: 위로 잠깐, 곧 아래로
        if (u > 0.75 && (x + y) % 2) continue;
        p.px(x, y, C[6]); p.px(x + 1, y, C[4]); p.px(x, y + 1, C[3]); p.px(x + 1, y + 1, C[2]); // 2px 덩이(위 빛·아래 그늘)
      }
      if (u < 0.2) { p.px(-1, 0, C[5]); p.px(1, 0, C[5]); }       // 맞은 순간 흙 튐
    },
  };
}
