// 게임 자체 pixelfx 모듈: 마력 방패 파괴(설계안 4.3 manaShatter, 7단계). 1px 육각 테가 잠깐 보이고 여섯 변이 파편으로 갈라져 바깥으로 흩어진다.
// 마력 방패 fx(예전 collect = 줍기 반짝임과 같음). 반경 ≤ 18px(FX_R 18), 0.5초, 큰 폭발·섬광 원판 없음.
import { fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';
import { linePts } from './dotline.js';

export const meta = {
  name: 'Mana shatter',
  desc: 'Mana shield break: a 1px hexagon outline flashes, then its six edges split and fly outward as shards.',
  tags: ['arcane', 'skill', 'burst', 'one-shot'],
  size: [48, 44],
  origin: [24, 22],
  duration: 0.5,
  loop: false,
  options: { palette: ['#16282a', '#194547', '#3f8987', '#4fcdc6', '#a3f6f4', '#c5c8cd', '#f9fbff', '#f9fbff'], seed: 1 },
};
export const RMAX = 18;

export function create(o) {
  const C = fit(o.palette, 8), D = meta.duration, H = 9;
  const V = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + TAU / 12; return [Math.round(Math.cos(a) * H), Math.round(Math.sin(a) * H * 0.8)]; });
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const k = clamp((t - 0.1) / 0.4), push = Math.round(7 * k);    // 0.1초 온전한 육각 → 변이 바깥으로
      for (let i = 0; i < 6; i++) {
        const [x0, y0] = V[i], [x1, y1] = V[(i + 1) % 6], mx = (x0 + x1) / 2, my = (y0 + y1) / 2, m = Math.hypot(mx, my) || 1;
        const dx = Math.round((mx / m) * push), dy = Math.round((my / m) * push), sh = Math.round(k * 2); // 날수록 변이 짧아짐
        const pts = linePts(x0, y0, x1, y1);
        pts.forEach(([x, y], j) => {
          if (j < sh || j >= pts.length - sh) return;
          if (u > 0.75 && (x + y + i) % 2) return;
          p.px(x + dx, y + dy, t < 0.1 ? (j === 0 ? C[6] : C[4]) : j % 3 === 0 ? C[4] : C[3]);
        });
      }
      if (t < 0.1) p.px(0, 0, C[4]);
    },
  };
}
