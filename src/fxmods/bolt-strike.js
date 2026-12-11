// 게임 자체 pixelfx 모듈: 낙뢰 줄기(설계안 4.3 boltStrike, 7단계). 하늘→땅 1px 지그재그 줄기가 점멸하고 바닥에서 짧은 갈래 2개.
// 낙뢰 폭발 전용(화면 노랑 번쩍임 대신 줄기가 주인공). 높이 40px·바닥 반경 ≤ 10px(FX_R 28로 등록 — 판정 반경 56이면 2배), 0.35초.
// 섬광 원판 없음: 바닥 빛만 o.flash(FLASHY — Lv3+ 0.4)로 줄인다.
import { Rng, fit, clamp } from '../vendor/pixelfx/core/index.js';
import { zigPts } from './dotline.js';

export const meta = {
  name: 'Bolt strike',
  desc: 'Lightning strike: a 1px zigzag bolt flickers from sky to ground, then two short ground forks.',
  tags: ['storm', 'skill', 'impact', 'one-shot'],
  size: [40, 56],
  origin: [20, 48],
  duration: 0.35,
  loop: false,
  options: { palette: ['#161325', '#35373e', '#786f45', '#e5b34b', '#a3c9ed', '#c5c8cd', '#fae47c', '#f9fbff'], seed: 9 },
};
export const HEIGHT = 40;

export function create(o) {
  const C = fit(o.palette, 8), D = meta.duration, seed = o.seed | 0;
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const f = Math.floor(t / 0.05), R = new Rng(seed * 13 + f);
      if (u < 0.55 && f % 3 !== 2) {                                         // 줄기: 50ms마다 다시 튐, 세 번째마다 끊김
        const pts = zigPts(-Math.PI / 2, HEIGHT, R, 3);                      // 바닥(0,0)에서 위로
        pts.forEach(([x, y], k) => { p.px(x, y, k % 5 === 0 ? C[7] : C[6]); if (k % 2 === 0 && u < 0.3) p.px(x + 1, y, C[3]); });
      }
      if (u > 0.15 && u < 0.8) for (const s of [-1, 1]) {                     // 바닥 갈래
        const pts = zigPts(s > 0 ? 0.25 : Math.PI - 0.25, Math.round(10 * (1 - u)), R, 1);
        pts.forEach(([x, y]) => p.px(x, Math.round(y * 0.5), u < 0.5 ? C[6] : C[4]));
      }
      p.glow(0, 0, 7, C[6], 0.3 * (o.flash ?? 0.7) * (1 - u));
    },
  };
}
