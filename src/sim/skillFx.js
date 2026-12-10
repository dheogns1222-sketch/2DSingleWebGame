// 스킬 외형 단계 보조 (순수 로직, Phaser 의존 없음)

export const HITSTOP_GAP = 250; // 히트스톱 최소 간격(ms) — 겹쳐 쌓이지 않게

/** 히트스톱 허용 여부. 허용하면 st.last를 갱신. 0.25초 안의 재요청은 거절 */
export function hitstopGate(st, now, gap = HITSTOP_GAP) {
  if (st.last != null && now - st.last < gap) return false;
  st.last = now;
  return true;
}

/** pixelfx 팔레트(어둠·주색·밝은색). Lv1 단색, Lv2 흰 하이라이트, Lv3+ 스킬별 2색 */
export function fxPalette(sk) {
  const keys = sk.vis?.palette ? ['#1b2631', sk.vis.palette[0], sk.vis.palette[1]] : ['#1b2631', sk.color, (sk.slv || 1) >= 2 ? '#ffffff' : sk.color];
  return rampOf(keys, 8);
}

/** 키 색 몇 개를 n단계 램프로 선형 보간. pixelfx 이펙트는 8단계 팔레트를 기대해서 3색만 주면 3색 띠로만 그려진다 */
export function rampOf(keys, n = 8) {
  const rgb = keys.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * (rgb.length - 1), a = Math.min(rgb.length - 2, Math.floor(t)), u = t - a;
    return '#' + rgb[a].map((c, j) => Math.round(c + (rgb[a + 1][j] - c) * u).toString(16).padStart(2, '0')).join('');
  });
}

/** pixelfx 이펙트의 배율 1 기준 폭발 반경(px). 판정 반경 r에 맞추려면 scale = r / FX_R */
export const FX_R = { smallBoom: 18, bigBoom: 30, sporeBurst: 28, frostNova: 40, darkBoom: 30, flamePillar: 16, critHit: 10, hitSpark: 8 };

/** pixelfx 이펙트 원점(바닥)에서 폭발 중심까지 높이(px, 아래로 +). 대상 중심에 맞추려면 y + FX_HEART */
export const FX_HEART = { darkBoom: 54, bigBoom: 9, smallBoom: 6, sporeBurst: 14 };

/** 이펙트 배율 → 도트 크기가 섞이지 않는 배율(0.5·1·2). 1.0~1.8 같은 비정수 확대는 1px·2px 도트가 섞여 보인다.
 *  0.8 미만 = 0.5(각성 저단계 축소), 1.5 미만 = 1, 그 이상 = 2 */
export function intScale(s) {
  if (!(s > 0)) return 1;
  return s < 0.8 ? 0.5 : s < 1.5 ? 1 : 2;
}

/** 스킬 이펙트 가림 상한: 폭발 그림 최대 배율(요청값 — 실제 그림은 intScale로 0.5·1·2), Lv4+ 투명도 */
export const FX_CAP = { scale: 1.8, alphaHigh: 0.68 };
/** 반복(loop) 이펙트를 life 없이 부르면 끝나지 않고 몸에 남는다(각성 spiritFlame 잔류 버그). 기본 수명(초)을 강제한다 */
export const LOOP_LIFE = 1.2;
/** 섬광 원판(흰 빛·불덩이 코어)이 있는 이펙트 → 스킬 단계별 섬광 배율(o.flash). Lv3+ 다단·대형 폭발이 대상·숫자를 가리지 않게 */
export const FLASHY = ['smallBoom', 'bigBoom', 'zapHit', 'critHit'];
export function flashFor(name, slv) {
  if (name === 'frostNova') return slv >= 3 ? 0.45 : undefined; // 서리 고리·얼음 감옥 Lv3+: 흰 섬광·넓은 얼음 띠 밝기 낮춤(Lv1~2는 원래 그림)
  return FLASHY.includes(name) ? (slv >= 3 ? 0.4 : 0.7) : undefined;
}
export function fxLifeFor(loop, life) { return life > 0 ? life : loop ? LOOP_LIFE : 0; }

/** 각성 이펙트: 계열 → pixelfx 이름 */
export const AWAKEN_FX = { spiritFlame: 'spiritFlame', snowflake: 'snowflake', zap: 'zapHit', bloom: 'bloom', hex: 'hex', rune: 'rune', halo: 'halo' };
/** 노드 단계(1~5) → 각성 이펙트 크기·진하기·재생 속도. 가림 최소화: 크기 ≤ 0.85, 진하기 ≤ 0.62, 1초 안팎으로 끝 */
export function awakenLook(tier, skillId) {
  const t = Math.max(1, Math.min(5, tier));
  const look = { scale: +(0.45 + 0.1 * t).toFixed(2), alpha: +(0.42 + 0.05 * t).toFixed(2), speed: 1.4, dy: 8 };
  return AWAKEN_QUIET[skillId] ? { ...look, ...AWAKEN_QUIET[skillId] } : look;
}
/** 자기 모티프가 주인공인 스킬: 각성 이펙트를 작게·옅게·발밑 아래로(열기 장막 Lv5 아지랑이를 spiritFlame 기둥이 가리던 문제) */
export const AWAKEN_QUIET = { heat_veil: { scale: 0.5, alpha: 0.3, dy: 14 } };

/** 투사체 n발의 부채꼴 각도 오프셋(라디안). 1발이면 [0] */
export function fanOffsets(n, step = 0.35) {
  return Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * step);
}
