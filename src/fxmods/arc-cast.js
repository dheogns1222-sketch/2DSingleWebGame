// 게임 자체 pixelfx 모듈: 전격 시전(설계안 4.3 arcCast). 손끝에서 조준 방향으로 1px 지그재그 2갈래가 짧게 점멸.
// 0.3초(60ms마다 모양이 다시 튐), 길이 ≤ 14px, 섬광 원판 없음(o.flash = 중심 빛 세기만, FLASHY 등록).
import { Rng, fit, clamp } from '../vendor/pixelfx/core/index.js';
import { zigPts } from './dotline.js';

export const meta = {
  name: 'Arc cast',
  desc: 'Lightning cast: two short 1px zigzag forks flicker from the hand toward the aim.',
  tags: ['storm', 'skill', 'cast', 'one-shot'],
  size: [40, 40],
  origin: [20, 20],
  duration: 0.3,
  loop: false,
  options: { palette: ['#161325', '#35373e', '#786f45', '#e5b34b', '#a3c9ed', '#c5c8cd', '#fae47c', '#f9fbff'], dir: 0, seed: 6 },
};
export const RMAX = 14;

export function create(o) {
  const C = fit(o.palette, 8), D = meta.duration, dir = o.dir || 0, seed = o.seed | 0;
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const f = Math.floor(t / 0.06), R = new Rng(seed * 17 + f);       // 60ms마다 새 지그재그(점멸)
      if (f % 3 === 2 && u > 0.4) return;                               // 끊김
      for (const s of [-0.45, 0.45]) {
        const pts = zigPts(dir + s + R.range(-0.15, 0.15), Math.round(RMAX - 6 * u), R, 2);
        pts.forEach(([x, y], i) => p.px(x, y, i < 2 ? C[7] : i < pts.length - 3 ? C[6] : C[3]));
      }
      p.glow(0, 0, 5, C[6], 0.3 * (o.flash ?? 0.7) * (1 - u));
    },
  };
}
