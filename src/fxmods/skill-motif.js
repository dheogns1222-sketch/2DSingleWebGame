// 게임 자체 pixelfx 모듈: 스킬별 모티프(회복·방어 6종 구별 + 하위 스킬 시전·적중·잔상 디테일).
// 모두 1px 도트·정수 좌표만 찍고 빛(glow)은 아주 약하게 — 대상·탄·숫자를 가리지 않게. 크기 반지름 ≤ 18px, 0.3~0.9초.
// kind
//   drops     치유의 김: 김 방울(물방울 모양 3x4)이 발밑에서 흔들리며 피어오르고 + 십자가 반짝
//   hexShield 마력 방패: 1px 육각 방패 테두리가 펼쳐지고 꼭짓점이 반짝, 끝에 점선으로
//   orbit     마력 순환: 붉은 점(체력)이 안으로 감겨 들어가 청록 점(마력)으로 위로 풀려 나감
//   plates    서리 갑옷: 마름모 얼음 판 4장이 대각선에서 날아와 몸에 붙고 반짝
//   shell     대지의 가호: 흙 덩이가 발밑 타원을 따라 솟아올라 껍질 테를 만들고 새싹 점
//   hourglass 되감기: 머리 위 모래시계(모래가 아래→위로 거꾸로) + 반시계로 도는 점 바늘
//   siphon    정수 흡수: 점 6개가 안쪽으로 빨려 들어와 작은 고리로 맺힘
//   heat      열기 장막: 몸 둘레 열 아지랑이 기둥(1px 좌우 흔들림)이 피어오름
//   thorns    가시 덩굴: 가시 8갈래가 땅에서 뻗었다 움츠러듦(o.r = 길이)
//   clock     시간 정지: 1px 시계판 + 눈금 12 + 바늘 두 개가 돌다가 멈춤(o.r = 반지름)
//   gust      바람 칼날 시전: 조준 방향(o.dir — painter 회전 angle과 별개, 직접 정수 회전) 초승달 바람 호가 휘어 지나감
//   slash     바람 칼날 적중: 엇갈린 베기 두 줄 + 흩어지는 바람 점
// o.lv: 스킬 단계. 3+는 2색 디테일, 5는 요소 하나 더.
import { Rng, fit, WHITE, TAU, clamp } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Skill motif',
  desc: 'Per-skill pixel motif for cast / hit / linger beats (heal & ward emblems, siphon, heat haze, thorns, clock, wind slash).',
  tags: ['skill', 'motif', 'small', 'one-shot'],
  size: [64, 64],
  origin: [32, 40],
  duration: 0.9,
  loop: false,
  options: { palette: ['#151a3d', '#212f6b', '#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'], kind: 'drops', lv: 1, r: 0, dir: 0, seed: 1 },
};

/** 모티프 이름 → 길이(초). 데이터 검사(tests)가 이 표로 모티프 이름을 확인한다 */
export const MOTIF_LEN = { drops: 0.75, hexShield: 0.6, orbit: 0.75, plates: 0.6, shell: 0.7, hourglass: 0.85, siphon: 0.55, heat: 0.6, thorns: 0.45, clock: 0.9, gust: 0.3, slash: 0.3 };

const R = Math.round;
const HP_RED = ['#7b241c', '#e74c3c', '#ffb3a7'];
const EARTH = ['#3b2a1e', '#6e4c30', '#a0785a', '#d9b98a']; // 흙 덩이 고정 램프(어둠·중간·몸·윗면)
const DROP = ['..x..', '.xxx.', 'xxwxx', 'xxxxx', '.xxx.', '..o..']; // 김 방울 5x6(w 하이라이트·o 그림자)
/** 정수 사각 칠하기(1px 도트 모음) */
const blk = (p, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.px(x + i, y + j, c); };

export function create(o) {
  const kind = MOTIF_LEN[o.kind] ? o.kind : 'drops', D = MOTIF_LEN[kind], lv = o.lv || 1;
  const C = fit(o.palette, 8), rng = new Rng(o.seed), H = fit(HP_RED, 3), E = fit(EARTH, 4);
  const n = kind === 'drops' ? 4 + (lv >= 3 ? 2 : 0) + (lv >= 5 ? 2 : 0) : kind === 'heat' ? 3 + (lv >= 3 ? 1 : 0) + (lv >= 5 ? 1 : 0) : 6;
  const bits = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + rng.range(-0.25, 0.25), x: R(rng.range(-9, 9)), d: rng.range(0.75, 1.15), t0: rng.range(0, 0.25), ph: rng.range(0, TAU) }));
  let t = 0;
  const col = (u) => (u < 0.3 ? C[7] : u < 0.65 ? C[5] : C[3]);
  const rot = (x, y, a) => [R(x * Math.cos(a) - y * Math.sin(a)), R(x * Math.sin(a) + y * Math.cos(a))];
  return {
    update(dt) { t += dt; },
    done() { return t >= D; },
    draw(p) {
      const u = clamp(t / D);
      if (u >= 1) return;
      const fade = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1, dith = (i) => u > 0.8 && i % 2; // 끝 무렵 한 칸 걸러 지워짐
      if (kind === 'drops') {
        // 김 방울: 5x6 물방울(꼭지 → 몸 → 어두운 바닥, 흰 하이라이트)이 흔들리며 14~24px 올라감
        bits.forEach((b, i) => {
          const k = clamp((t - b.t0) / (D - b.t0)); if (k <= 0 || k >= 1 || dith(i)) return;
          const x = b.x + R(Math.sin(b.ph + t * 10)), y = 2 - R(k * 22 * b.d), c = k < 0.6 ? C[6] : C[5];
          DROP.forEach((row, ry) => [...row].forEach((ch, rx) => { if (ch !== '.') p.px(x + rx - 2, y + ry - 4, ch === 'o' ? C[2] : ch === 'w' ? WHITE : c); }));
        });
        // + 십자 반짝(Lv1 1개, Lv3+ 2개, Lv5 3개) 5x5
        for (let j = 0; j < (lv >= 5 ? 3 : lv >= 3 ? 2 : 1); j++) {
          const k = clamp((u - 0.1 - j * 0.15) / 0.45); if (k <= 0 || k >= 1) continue;
          const cx = [-9, 10, 0][j], cy = [-14, -10, -24][j] - R(k * 6), Lx = k < 0.6 ? 2 : 1;
          for (let d = -Lx; d <= Lx; d++) { p.px(cx + d, cy, d ? C[6] : WHITE); p.px(cx, cy + d, d ? C[6] : WHITE); }
        }
        p.glow(0, -6, 12, C[5], 0.12 * fade);
      } else if (kind === 'hexShield') {
        // 육각 방패: 반지름 4→13 펼침, 꼭짓점 반짝, 끝에 점선
        const r = R(4 + 9 * Math.min(1, u / 0.35)), V = [];
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; V.push([R(Math.cos(a) * r), R(Math.sin(a) * r * 0.9) - 6]); }
        for (let i = 0; i < 6; i++) {
          const [x0, y0] = V[i], [x1, y1] = V[(i + 1) % 6], m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
          for (let s = 0; s <= m; s++) { if (u > 0.6 && s % 2) continue; p.px(R(x0 + ((x1 - x0) * s) / m), R(y0 + ((y1 - y0) * s) / m), u < 0.4 ? C[6] : C[5]); }
        }
        V.forEach(([x, y], i) => { if (u < 0.7 || i % 2 === 0) { p.px(x, y, WHITE); if (lv >= 3) { p.px(x + 1, y, C[6]); p.px(x - 1, y, C[6]); } } });
        if (lv >= 5) { const r2 = r - 4; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6 + t * 3; p.px(R(Math.cos(a) * r2), R(Math.sin(a) * r2 * 0.9) - 6, C[7]); } }
        p.glow(0, -6, r, C[4], 0.1 * fade);
      } else if (kind === 'orbit') {
        // 체력(붉은 2x2 알)이 반지름 16→2로 감겨 들고, 가운데서 번쩍인 뒤 마력(청록 2x2 알)이 위로 풀려 나감. 꼬리 2점
        const arms = lv >= 3 ? 3 : 2;
        for (let i = 0; i < arms; i++) for (let tr = 0; tr < 3; tr++) {
          const k = clamp(Math.max(0, t - tr * 0.035) / D), a0 = (i / arms) * TAU; let x, y, c;
          if (k < 0.5) { const q = k / 0.5, rr = 16 - 14 * q, a = a0 + q * 5; x = R(Math.cos(a) * rr); y = R(Math.sin(a) * rr * 0.6) - 5; c = tr ? H[1] : H[2]; }
          else { const q = (k - 0.5) / 0.5, rr = 2 + 12 * q, a = a0 + 2.5 + q * 5; if (dith(tr)) continue; x = R(Math.cos(a) * rr); y = R(Math.sin(a) * rr * 0.6) - 5 - R(q * 12); c = tr ? C[5] : C[7]; }
          if (tr === 0) blk(p, x, y, 2, 2, c); else p.px(x, y, c);
        }
        if (u > 0.42 && u < 0.58) { blk(p, -1, -6, 3, 3, WHITE); p.px(0, -8, C[7]); p.px(0, -2, C[7]); p.px(-3, -5, C[7]); p.px(3, -5, C[7]); }
        if (lv >= 5) p.glow(0, -5, 8, C[5], 0.15 * fade);
      } else if (kind === 'plates') {
        // 얼음 판: 마름모(반지름 3, Lv5는 4) 4장이 대각선 18px → 7px로 날아와 붙음
        const q = Math.min(1, u / 0.35), d = R(18 - 11 * q), s = lv >= 5 ? 4 : 3;
        for (let i = 0; i < 4; i++) {
          if (dith(i)) continue;
          const a = Math.PI / 4 + (i * Math.PI) / 2, cx = R(Math.cos(a) * d), cy = R(Math.sin(a) * d * 0.8) - 6;
          for (let y = -s; y <= s; y++) { const w = s - Math.abs(y); for (let x = -w; x <= w; x++) p.px(cx + x, cy + y, Math.abs(x) === w ? C[6] : y < 0 ? C[5] : C[4]); }
          if (q >= 1 && u < 0.6) p.px(cx, cy - s, WHITE);
          if (lv >= 3 && q >= 1) p.px(cx - 1, cy - 1, C[7]);
        }
        if (q >= 1 && u < 0.5) for (let k = 1; k <= 3; k++) { p.px(k, -6 - k, C[7]); p.px(-k, -6 - k, C[7]); }
      } else if (kind === 'shell') {
        // 흙 덩이 4x3(위 밝은 면·아래 어두운 테)이 발밑 타원(14x6)을 따라 차례로 솟았다 1px 가라앉음 → 껍질 테. 흙색은 고정 램프(EARTH)
        const m = lv >= 3 ? 8 : 6;
        for (let i = 0; i < m; i++) {
          if (dith(i)) continue;
          const a = (i / m) * TAU + 0.4, k = clamp((u - (i / m) * 0.3) / 0.22), x = R(Math.cos(a) * 14), y = R(Math.sin(a) * 6) + 5;
          if (k <= 0) continue;
          const up = k < 1 ? R(k * 6) : 5;
          blk(p, x - 2, y - up, 4, 1, E[3]); blk(p, x - 2, y - up + 1, 4, 2, E[2]); blk(p, x - 2, y - up + 3, 4, 1, E[0]);
          if (up > 3) { p.px(x - 1, y - up + 4, E[1]); p.px(x, y - up + 4, E[1]); } // 흙 부스러기
        }
        // 새싹(팔레트 둘째 색 — Lv3+ 초록): 줄기 + 떡잎 2
        for (let j = 0; j < (lv >= 5 ? 3 : 2); j++) { const k = clamp((u - 0.35 - j * 0.1) / 0.3); if (k <= 0) continue; const x = [-6, 7, 0][j], y = 4 - R(Math.min(1, k) * 3); p.px(x, y + 1, C[4]); p.px(x, y, C[5]); p.px(x - 1, y - 1, C[7]); p.px(x + 1, y - 1, C[6]); }
      } else if (kind === 'hourglass') {
        // 몸 오른쪽 위 모래시계 9x13(뚜껑·바닥 2px 막대, 유리 테 1px), 모래가 아래 → 위로 거꾸로 차오름
        const cx = 13, top = -26, g = u < 0.12 ? R((u / 0.12) * 4) - 4 : 0, fr = C[7], sd = C[5];
        blk(p, cx - 4, top + g, 9, 2, C[3]); blk(p, cx - 4, top + 11 + g, 9, 2, C[3]);
        for (let y = 2; y < 11; y++) { const w = Math.max(0, Math.abs(6.5 - y) - 0.5) | 0; p.px(cx - w - 1, top + y + g, fr); p.px(cx + w + 1, top + y + g, fr); }
        const fill = Math.min(4, R(u * 6)); // 위 칸 모래(목 쪽부터 위로 쌓임 — 거꾸로)
        for (let y = 0; y < fill; y++) { const yy = top + 6 - y, w = Math.max(0, Math.abs(6.5 - (yy - top)) - 1.5) | 0; for (let x = -w; x <= w; x++) p.px(cx + x, yy + g, sd); }
        for (let y = 0; y < 4 - fill; y++) { const yy = top + 10 - y, w = Math.max(0, Math.abs(6.5 - (yy - top)) - 1.5) | 0; for (let x = -w; x <= w; x++) p.px(cx + x, yy + g, sd); }
        if ((t * 20 | 0) % 2) p.px(cx, top + 7 + g, WHITE); // 목을 거슬러 오르는 모래 한 알
        // 반시계로 도는 2x2 바늘(몸 둘레 r 13), Lv3+ 꼬리 2점, Lv5 눈금 4
        const a = -Math.PI / 2 - u * TAU * 1.2;
        for (let k = 0; k < (lv >= 3 ? 3 : 1); k++) { const aa = a + k * 0.28, x = R(Math.cos(aa) * 13), y = R(Math.sin(aa) * 13 * 0.6) - 4; if (k) p.px(x, y, C[4]); else blk(p, x, y, 2, 2, C[7]); }
        if (lv >= 5) for (let i = 0; i < 4; i++) { const aa = (i / 4) * TAU; p.px(R(Math.cos(aa) * 13), R(Math.sin(aa) * 13 * 0.6) - 4, C[5]); }
      } else if (kind === 'siphon') {
        // 2x2 정수 알 6개가 반지름 22 → 0으로 빨려 듦(꼬리 1점) + 끝에 반지름 5 고리(Lv3+ 바깥 8 한 겹)
        bits.forEach((b, i) => { const k = clamp(u / 0.6); if (k >= 1) return; const rr = 22 * (1 - k * k), x = R(Math.cos(b.a) * rr), y = R(Math.sin(b.a) * rr * 0.8) - 6; blk(p, x, y, 2, 2, i % 2 ? C[6] : C[7]); p.px(R(Math.cos(b.a) * (rr + 3)), R(Math.sin(b.a) * (rr + 3) * 0.8) - 6, C[4]); });
        if (u > 0.5) for (const [rr, m, c] of lv >= 3 ? [[5, 12, C[7]], [8, 16, C[5]]] : [[5, 12, C[7]]]) for (let i = 0; i < m; i++) { if (dith(i)) continue; const a = (i / m) * TAU; p.px(R(Math.cos(a) * rr), R(Math.sin(a) * rr) - 6, c); }
        if (u > 0.5 && u < 0.6) p.px(0, -6, WHITE); // 맺히는 순간 흰 점 한 번
      } else if (kind === 'heat') {
        // 열 아지랑이: 몸 둘레 기둥마다 세로 3px 열 줄기 4개가 위로 올라가며 1px 좌우로 흔들림(맨 위 줄기 흰 끝)
        bits.forEach((b, i) => {
          const bx = [-9, 9, -5, 5, 0][i % 5];
          for (let s = 0; s < 4; s++) {
            const k = clamp((t - b.t0 - s * 0.05) / (D - b.t0)); if (k <= 0 || k >= 1) continue;
            const y = 4 - R(k * 22) - s * 3, x = bx + R(Math.sin(b.ph + y * 0.6 + t * 12));
            if (!dith(s)) { const c = s === 0 ? C[7] : k < 0.5 ? C[6] : C[4]; p.px(x, y, s === 0 ? WHITE : c); p.px(x, y + 1, c); p.px(x + R(Math.sin(b.ph + t * 12)), y + 2, C[3]); }
          }
        });
        if (lv >= 3) p.glow(0, -4, 10, C[5], 0.1 * fade);
      } else if (kind === 'thorns') {
        // 가시 8갈래(Lv5 12): 길이 0 → L → 0, 끝 2칸은 밝은 가시 끝, 몸통은 덩굴색
        const L = o.r || 9, m = lv >= 5 ? 12 : 8, k = u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6, len = R(L * k);
        for (let i = 0; i < m; i++) {
          const a = (i / m) * TAU + 0.2;
          for (let s = 3; s <= len; s++) { if (dith(s) || (s < len - 1 && s % 2)) continue; // r6: 가운데 3칸 비움·몸통 한 칸 걸러(바큇살 선이 대상을 덮음)
            const x = R(Math.cos(a) * s), y = R(Math.sin(a) * s * 0.6); p.px(x, y, s >= len - 1 ? C[7] : s % 3 === 0 ? C[5] : C[3]); }
          if (lv >= 3 && len > 3) { const s = R(len * 0.6), x = R(Math.cos(a) * s), y = R(Math.sin(a) * s * 0.6); p.px(x, y - 1, C[6]); } // 곁가시
        }
      } else if (kind === 'clock') {
        // 시계판: 1px 원 + 눈금 12(3·6·9·12는 2칸) + 분침·시침이 돌다가 u 0.55에서 멈춤
        const r = o.r || 14, cy = o.r ? -6 : -8, rr = R(r * Math.min(1, u / 0.2)), n = Math.max(16, R(rr * 6.3));
        for (let i = 0; i < n; i++) { if (dith(i)) continue; const a = (i / n) * TAU; p.px(R(Math.cos(a) * rr), cy + R(Math.sin(a) * rr), C[4]); }
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, big = i % 3 === 0; for (let s = 0; s < (big ? 2 : 1); s++) p.px(R(Math.cos(a) * (rr - 2 - s)), cy + R(Math.sin(a) * (rr - 2 - s)), big ? C[7] : C[5]); }
        const run = Math.min(u, 0.55), am = -Math.PI / 2 + run * TAU * 3, ah = -Math.PI / 2 + run * TAU * 0.6;
        for (let s = 0; s <= rr - 3; s++) p.px(R(Math.cos(am) * s), cy + R(Math.sin(am) * s), u >= 0.55 ? WHITE : C[6]);
        for (let s = 0; s <= R((rr - 3) * 0.6); s++) p.px(R(Math.cos(ah) * s), cy + R(Math.sin(ah) * s), C[7]);
        if (u >= 0.55 && u < 0.62) p.glow(0, cy, rr, C[5], 0.15); // 멈추는 순간 한 번
      } else if (kind === 'gust') {
        // 조준 방향 초승달 호(반지름 10~13, 폭 2) — 각도 −1→+1 사이를 휘어 지나감
        const a0 = o.dir || 0, sw = -1 + 2 * Math.min(1, u / 0.6);
        for (const rr of lv >= 3 ? [12, 14, 16, 18] : [12, 14, 16]) for (let s = -8; s <= 8; s++) {
          const aa = s / 8; if (aa > sw || aa < sw - 1.1 || dith(s)) continue;
          const [x, y] = rot(Math.cos(aa) * rr, Math.sin(aa) * rr, a0); p.px(x, y - 4, rr === 10 ? C[7] : C[5]);
        }
      } else if (kind === 'slash') {
        // 엇갈린 베기 두 줄(길이 9, Lv5 12)이 차례로 그어지고 바람 점이 흩어짐
        const a0 = o.dir || 0, L = lv >= 5 ? 16 : lv >= 3 ? 13 : 11; // 길이 11/13/16(예전 9/12는 대상 몸에 묻혀 안 보였다)
        [[-0.7, 0], [0.7, 0.12]].forEach(([da, d0]) => {
          const k = clamp((t - d0) / (D * 0.5)), len = R(L * k);
          for (let s = -len; s <= len; s++) { if (dith(s)) continue; const [x, y] = rot(s, 0, a0 + da); p.px(x, y, Math.abs(s) < 2 ? WHITE : C[6]); }
        });
        bits.forEach((b, i) => { const rr = 3 + u * 14, [x, y] = rot(Math.cos(b.a) * rr, Math.sin(b.a) * rr * 0.5, a0); if (!dith(i)) p.px(x, y, C[5]); });
      }
    },
  };
}
