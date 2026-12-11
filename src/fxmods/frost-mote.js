// 게임 자체 pixelfx 모듈: 서리 점 내려앉음(설계안 4.3 frostMote, 7단계). 냉기 장판 유지 — 서리 점이 천천히 내려와 바닥에 앉고 반짝인 뒤 사라진다.
// 서리 고리·얼음 감옥 장판(예전 castGlint rise = 위로 솟는 점, 냉기 모양 언어와 반대). 반경 ≤ 12px, 0.6초, 1px 도트.
import { Rng, fit, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Frost mote',
  desc: 'Frost motes drift down, settle on the ground with a cross glint, then dither away.',
  tags: ['ice', 'skill', 'sustain', 'one-shot'],
  size: [32, 32],
  origin: [16, 20],
  duration: 0.6,
  loop: false,
  options: { palette: ['#161325', '#21283e', '#384867', '#3e74c1', '#69a6de', '#a3c9ed', '#a3f6f4', '#f9fbff'], seed: 3 },
};
export const RMAX = 12;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), D = meta.duration;
  const motes = Array.from({ length: 5 }, () => ({ x: Math.round(R.range(-9, 9)), y: Math.round(R.range(-3, 3)), h: Math.round(R.range(6, 10)), d: R.range(0, 0.15) }));
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      for (const m of motes) {
        if (t < m.d) continue;
        const k = clamp((t - m.d) / 0.3);                          // 0.3초에 내려앉음
        const y = m.y - Math.round(m.h * (1 - k)), x = m.x + (k < 1 ? Math.round(Math.sin(t * 18 + m.h)) : 0);
        if (u > 0.8 && (x + y) % 2) continue;                     // 디더 소멸
        if (k < 1) { p.px(x, y, C[6]); p.px(x, y - 1, C[4]); continue; }
        const g = t - m.d - 0.3 < 0.08;                           // 앉는 순간 십자 반짝임(1px 팔)
        p.px(x, y, g ? C[7] : C[6]);
        if (g) { p.px(x - 1, y, C[5]); p.px(x + 1, y, C[5]); p.px(x, y - 1, C[5]); }
        else p.px(x + 1, y, C[3]);
      }
    },
  };
}
