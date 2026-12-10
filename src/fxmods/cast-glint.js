// 게임 자체 pixelfx 모듈: 스킬 '시전·유지·소멸' 단계용 작은 반짝임(원소 팔레트로 재색).
// kind: star(4갈래 반짝 + 튀는 점, 투사체 시전) | ring(1px 고리가 퍼짐, 설치·매설·즉발 시전) | rise(점이 피어올라 사라짐, 장판 유지·버프)
// 크기 12~16px, 0.3~0.6초. 1px 도트만 찍고(정수 위치) 빛은 약하게 — 대상·탄을 가리지 않게.
import { Rng, fit, WHITE, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Cast glint',
  desc: 'Small element-tinted glint for skill cast / sustain / end beats: a star twinkle, a 1px ring, or rising motes.',
  tags: ['skill', 'cast', 'small', 'one-shot'],
  size: [48, 48],
  origin: [24, 32],
  duration: 0.6,
  loop: false,
  options: { palette: ['#151a3d', '#212f6b', '#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'], kind: 'star', seed: 1 },
};

const LEN = { star: 0.3, ring: 0.34, rise: 0.6 };

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), kind = LEN[o.kind] ? o.kind : 'star', D = LEN[kind];
  const motes = [];
  if (kind === 'star') for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + R.range(-0.3, 0.3); motes.push({ x: 0, y: 0, vx: Math.cos(a) * R.range(40, 70), vy: Math.sin(a) * R.range(40, 70) - 10 }); }
  if (kind === 'rise') for (let i = 0; i < 7; i++) motes.push({ x: Math.round(R.range(-7, 7)), y: Math.round(R.range(-2, 3)), vx: 0, vy: -R.range(18, 34), ph: R.range(0, TAU), t0: R.range(0, 0.2) });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      for (const m of motes) { m.x += m.vx * dt; m.y += m.vy * dt; if (kind === 'star') m.vy += 120 * dt; }
    },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      if (kind === 'star') {
        // 4갈래: 길이 2→5→1, 가운데 흰 점. 대각 점은 앞 절반만
        const L = Math.round(u < 0.35 ? 2 + (u / 0.35) * 3 : 5 * (1 - (u - 0.35) / 0.65));
        for (let d = 1; d <= L; d++) {
          const c = d === 1 ? C[6] : d < L ? C[5] : C[3];
          p.px(d, 0, c); p.px(-d, 0, c); p.px(0, d, c); p.px(0, -d, c);
        }
        if (u < 0.5) { p.px(1, 1, C[4]); p.px(-1, -1, C[4]); p.px(1, -1, C[4]); p.px(-1, 1, C[4]); }
        p.px(0, 0, u < 0.6 ? WHITE : C[6]);
        for (const m of motes) p.px(Math.round(m.x), Math.round(m.y), u < 0.5 ? C[6] : C[4]);
        p.glow(0, 0, 8, C[5], 0.25 * (1 - u));
      } else if (kind === 'ring') {
        // 1px 고리: 반지름 2→11, 밝음→어두움, 끝 무렵 한 칸 걸러 찍어(디더) 사라짐
        const r = 2 + Math.round(9 * (1 - (1 - u) * (1 - u)));
        const c = u < 0.3 ? C[7] : u < 0.6 ? C[5] : C[3];
        const n = Math.max(12, Math.round(r * 6.3));
        for (let i = 0; i < n; i++) {
          if (u > 0.7 && i % 2) continue;
          const a = (i / n) * TAU;
          p.px(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.5), c); // 바닥 원(납작)
        }
        p.glow(0, 0, r + 2, C[4], 0.18 * (1 - u));
      } else {
        for (const m of motes) {
          const k = clamp((t - m.t0) / (D - m.t0));
          if (k <= 0 || k >= 1) continue;
          const x = Math.round(m.x + Math.sin(m.ph + t * 9)), y = Math.round(m.y);
          p.px(x, y, k < 0.4 ? C[7] : k < 0.75 ? C[5] : C[3]);
          if (k < 0.3) p.px(x, y + 1, C[4]);
        }
      }
    },
  };
}
