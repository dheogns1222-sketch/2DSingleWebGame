// 게임 자체 pixelfx 모듈: 바닥 지직 점(설계안 4.3 staticFloor, 7단계). 전격 장판 유지 — 바닥 타원 안에서 1px 점과 짧은 꺾인 줄이 50ms마다 자리를 바꿔 지직거린다.
// 낙뢰 장판(예전 castGlint rise). 반경 ≤ 16px, 0.4초, 섬광·원판 없음(FLASHY 아님).
import { Rng, fit, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Static floor',
  desc: 'Ground static: 1px sparks and short bent segments flicker in a floor ellipse, reshuffling every 50ms.',
  tags: ['storm', 'skill', 'sustain', 'one-shot'],
  size: [40, 24],
  origin: [20, 12],
  duration: 0.4,
  loop: false,
  options: { palette: ['#161325', '#35373e', '#786f45', '#e5b34b', '#a3c9ed', '#c5c8cd', '#fae47c', '#f9fbff'], seed: 6 },
};
export const RMAX = 16;

export function create(o) {
  const C = fit(o.palette, 8), D = meta.duration, seed = o.seed | 0;
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const f = Math.floor(t / 0.05), R = new Rng(seed * 17 + f);
      if (f % 4 === 3) return;                                    // 끊김
      const n = Math.round(5 * (1 - u)) + 2;
      for (let i = 0; i < n; i++) {
        const a = R.range(0, TAU), r = R.range(3, 14), x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r * 0.5);
        if (i < 2) { const s = R.range(0, 1) < 0.5 ? -1 : 1; p.px(x, y, C[6]); p.px(x + s, y, C[3]); p.px(x + s, y - 1, C[4]); } // 꺾인 줄 3점
        else p.px(x, y, i % 3 ? C[3] : C[6]);
      }
    },
  };
}
