// 스킬 외형 단계 보조 (순수 로직, Phaser 의존 없음)
import { ELEMENTS, ASPECTS } from '../data/elements.js';

export const HITSTOP_GAP = 250; // 히트스톱 최소 간격(ms) — 겹쳐 쌓이지 않게

/** 히트스톱 허용 여부. 허용하면 st.last를 갱신. 0.25초 안의 재요청은 거절 */
export function hitstopGate(st, now, gap = HITSTOP_GAP) {
  if (st.last != null && now - st.last < gap) return false;
  st.last = now;
  return true;
}

/** 스킬의 원소 램프·2색 강조(palette.json). 비전은 부속성(마력·시간) 램프가 있으면 그것. 강조 pal은 부속성 우선(독·황금 등) */
export function rampFor(sk) {
  const a = sk?.aspect && ASPECTS[sk.aspect], e = ELEMENTS[sk?.element];
  if (!e) return null;
  return { ramp: sk.element === 'arcane' && a?.ramp ? a.ramp : e.ramp, pal: a?.pal || e.pal };
}
/** pixelfx 팔레트 8색(설계안 4.1 — 보간 없이 palette.json 램프 그대로). 단계 차이는 예전 규칙과 같은 뜻:
 *  Lv1 = 밝은 두 칸을 [5]로 눌러 흰 끝 없음 · Lv2 = 램프 전체(흰 하이라이트) · Lv3+ = 끝 두 칸을 2색 강조 pal로(흰 끝 대신 원소 색, 가림 상한).
 *  원소가 없는 옛 호출(테스트용 가짜 스킬)만 예전 3색 보간 */
export function fxPalette(sk) {
  const F = rampFor(sk);
  if (F) { const R = F.ramp, lv = sk.slv || 1; return lv >= 3 ? [...R.slice(0, 6), F.pal[0], F.pal[1]] : lv === 2 ? R.slice() : [...R.slice(0, 6), R[5], R[5]]; }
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
export const FX_R = { smallBoom: 18, bigBoom: 30, sporeBurst: 28, frostNova: 40, darkBoom: 30, flamePillar: 16, critHit: 10, hitSpark: 8, windBurst: 18, whirlFloor: 18, iceSpikes: 18, boltStrike: 28, earthBurst: 18, manaShatter: 18 };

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
export const FLASHY = ['smallBoom', 'bigBoom', 'zapHit', 'critHit', 'arcCast', 'arcFork', 'boltStrike']; // arcCast·arcFork: 중심 빛 세기(o.flash)만, 원판 없음
export function flashFor(name, slv) {
  if (name === 'frostNova') return slv >= 3 ? 0.45 : 0.6; // 서리 고리·얼음 감옥: 흰 섬광·넓은 얼음 띠 밝기 낮춤(Lv1~2도 0.6 — 바닥 흰 띠가 대상 발을 덮던 문제, 얼음 가시는 그대로)
  return FLASHY.includes(name) ? (slv >= 3 ? 0.4 : 0.7) : undefined;
}
/** 이펙트별 그림 배율 상한. bigBoom 원본은 360×300(버섯구름 118px 상승)이라 2배면 720×600으로 화면(480×270)보다 크다.
 *  판정 반경은 그대로이고, 범위는 점선 판정 고리가 보여 준다 */
export const FX_MAX_SCALE = { bigBoom: 1, flamePillar: 1, sporeBurst: 1 }; // r5: 분출형 2배(기둥 280px·버섯 갓 화면 1/3)가 대상·숫자를 덮음 → 1배, 범위는 점선 고리
/** skFx 요청 배율 → 실제 요청값(FX_CAP·이펙트별 상한). 그림은 fxlayer가 intScale(0.5·1·2)로 그린다 */
export function fxScaleFor(name, want) { return Math.min(FX_CAP.scale, FX_MAX_SCALE[name] ?? Infinity, want); }

/** Lv3+ 폭발 잔류 줄임(pixelfx o.calm): 연기·먼지·버섯구름·바닥 빛을 적게·짧게, 충격 고리를 판정 반경 근처로 */
export const CALM_FX = ['smallBoom', 'bigBoom'];
export const CALM_LV = 3;
/** r5: 반복 분출형(용암 기둥 flamePillar·독꽃 sporeBurst)은 0.5초마다 겹쳐 터져 흰-주황 빛 덩어리·흰 돔이 됐다 → 단계와 무관하게 calm.
 *  bigBoom(화염 고리·유성)은 시전자 발밑·대상 위에서 터져 Lv1~2도 가렸다 → 모든 단계 calm */
export const PULSE_FX = ['flamePillar', 'sporeBurst'];
export const CALM_ALL = ['bigBoom', ...PULSE_FX];
export function calmFor(name, slv) { return CALM_ALL.includes(name) || (CALM_FX.includes(name) && slv >= CALM_LV) ? 1 : undefined; }
/** Lv3+ 폭발 이펙트 수명 상한(초). 이 뒤로는 pixelfx stop()으로 0.3초 디더 페이드 — 회색 연기가 1초 넘게 대상 위에 남지 않게 */
export const CALM_LIFE = { smallBoom: 0.3, bigBoom: 0.45, flamePillar: 0.35, sporeBurst: 0.8, windBurst: 0.4, whirlFloor: 0.6, arcFork: 0.35, iceSpikes: 0.6, boltStrike: 0.35, earthBurst: 0.5, manaShatter: 0.4, frostMote: 0.6, leafFall: 0.6, staticFloor: 0.4 }; // r4: 0.45/0.9 → 흰 연기 덩이가 220~480ms 대상을 가림
export function calmLifeFor(name, slv) { return slv >= CALM_LV || CALM_ALL.includes(name) ? CALM_LIFE[name] || 0 : 0; } // r5: 분출형·bigBoom은 Lv1~2도 수명 상한

/** 판정 고리 면 진하기 상한. 면 하나(≤0.08)는 바닥이 비치지만 겹치면 막이 된다.
 *  Lv3+: 안쪽 2색 고리는 점선만, 바깥 면은 반경 RING_FILL_R 넘으면 넓이에 맞춰 옅게(반경 130 화염 고리가 화면 40%를 덮음) */
export const RING_FILL_MAX = 0.08, RING_FILL_R = 64;
export function blastFills(fa, r, slv) {
  const base = Math.min(RING_FILL_MAX, fa);
  if (slv < CALM_LV) return { outer: base, inner: Math.min(base, 0.1) };
  return { outer: +(base * Math.min(1, RING_FILL_R / r)).toFixed(3), inner: 0 };
}
/** 장판(linger) 면: 같은 스킬 장판이 이미 겹쳐 있으면(중심 거리 < 반경) 면 없이 점선만. 유성·낙뢰 Lv5 3개 겹침 → 연노랑·붉은 막 */
export function zoneFillFor(fa, overlaps) { return overlaps > 0 ? 0 : fa; }

/** 스킬 화면 번쩍임: Lv3+는 한 번 시전에 첫 줄기만, 진하기 FLASH_HIGH배(화면 전체 노란 막 금지). k = 몇 번째 줄기(0부터) */
export const FLASH_HIGH = 0.35;
export function skillFlashFor(flash, slv, k = 0) {
  if (!flash) return null;
  if (slv < CALM_LV) { const [ms, r, g, b, a = 1] = flash; return [ms, r, g, b, +Math.min(a, 0.15).toFixed(3)]; } // r4: Lv1~2 화면 막 진하기 0.15 상한
  if (k > 0) return null;
  const [ms, r, g, b, a = 1] = flash;
  return [ms, r, g, b, +(a * FLASH_HIGH).toFixed(3)];
}
/** 상태 글자(기절·빙결) 같은 대상 위 반복 간격(ms). 여러 줄기가 한 대상을 맞히면 글자가 마리당 쌓였다 */
export const STATUS_TEXT_GAP = 600;
export function statusTextGate(e, now, gap = STATUS_TEXT_GAP) {
  if (e.statusTxtT != null && now - e.statusTxtT < gap) return false;
  e.statusTxtT = now;
  return true;
}

export function fxLifeFor(loop, life) { return life > 0 ? life : loop ? LOOP_LIFE : 0; }

/** 각성 이펙트: 계열 → pixelfx 이름 */
export const AWAKEN_FX = { spiritFlame: 'spiritFlame', snowflake: 'snowflake', zap: 'zapHit', bloom: 'bloom', hex: 'hex', rune: 'rune', halo: 'halo', windBurst: 'windBurst' }; // windBurst: 바람 전용 모듈(src/fxmods/wind-burst.js)
/** 노드 단계(1~5) → 각성 이펙트 크기·진하기·재생 속도. 가림 최소화: 크기 ≤ 0.85, 진하기 ≤ 0.62, 1초 안팎으로 끝 */
export function awakenLook(tier, skillId) {
  const t = Math.max(1, Math.min(5, tier));
  const look = { scale: +(0.45 + 0.1 * t).toFixed(2), alpha: +(0.42 + 0.05 * t).toFixed(2), speed: 1.4, dy: 8 };
  return AWAKEN_QUIET[skillId] ? { ...look, ...AWAKEN_QUIET[skillId] } : look;
}
/** 자기 모티프가 주인공인 스킬: 각성 이펙트를 작게·옅게·발밑 아래로(열기 장막 Lv5 아지랑이를 spiritFlame 기둥이 가리던 문제) */
export const AWAKEN_QUIET = { heat_veil: { scale: 0.5, alpha: 0.3, dy: 14 }, meteor: { scale: 0.5, alpha: 0.3, dy: 14 } }; // r6: 유성 Lv5 spiritFlame 불기둥이 시전자 몸을 덮음

/** 투사체 n발의 부채꼴 각도 오프셋(라디안). 1발이면 [0] */
export function fanOffsets(n, step = 0.35) {
  return Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * step);
}

/** 정지·기절 한 틱: stun을 dt*rate만큼 줄이고 이번 틱에 풀렸으면 true. 풀리는 순간의 연출(틴트 해제·시간 정지 해제 반짝임)은
 *  씬 시계 지연 호출이 아니라 이 판정에 묶는다 — 메뉴·대화·낚시로 멈춘 동안 지연 호출만 흘러 해제 연출이 먼저 끝나고
 *  보라 틴트·정지가 남던 문제(시간 정지 fx 미종료) */
export function stunTick(e, dt, rate = 1) {
  if (!(e.stun > 0)) return false;
  e.stun -= dt * rate;
  return e.stun <= 0;
}

/** r4 연기 덩이 가림: 폭발(smallBoom·bigBoom)은 흰 끝색 없는 어두운 팔레트 + 반투명.
 *  Lv1~2 = BOOM_ALPHA.low, Lv3+ = BOOM_ALPHA.high(다단 겹침) */
export const BOOM_ALPHA = { low: 0.75, high: 0.45, pulse: 0.42 }; // r6: 화염 고리 연기 원판·유성 연기 구름·용암 기둥 0.55 → 0.45/0.42
export function boomLook(sk, name) {
  const pulse = PULSE_FX.includes(name); // r5: 용암 기둥·독꽃도 흰 끝색 없는 팔레트 + 반투명(단계 무관)
  if (!CALM_FX.includes(name) && !pulse) return null;
  const lv = sk.slv || 1, c0 = sk.vis?.palette?.[0] || sk.color, c1 = sk.vis?.palette?.[1] || sk.color;
  const mid = rampOf([c0, c1], 3)[1]; // 끝색 = 주색과 밝은 색 중간(흰색 금지) → 식은 불·연기가 어두운 톤
  return { palette: rampOf(['#1b2631', c0, mid], 8), alpha: pulse ? BOOM_ALPHA.pulse : lv >= CALM_LV || name === 'bigBoom' ? BOOM_ALPHA.high : BOOM_ALPHA.low }; // r5: bigBoom(화염 고리 Lv1 시전자 발밑)도 0.55
}
/** 피격 흰 실루엣 간격(ms). 다단 피해가 같은 대상을 연달아 맞히면 흰 덩어리로 보였다 */
export const HIT_FLASH_GAP = 250;
export function hitFlashGate(e, now, gap = HIT_FLASH_GAP) {
  if (e.flashT != null && now - e.flashT < gap) return false;
  e.flashT = now;
  return true;
}
/** r5: 처치 연기(poof) 기본 팔레트는 흰색 끝 + 노랑-흰 별이라, 시전자 곁에서 죽은 적의 연기가 흰 섬광 원처럼 플레이어를 가렸다
 *  (재감사4 '유성·낙뢰 Lv3/5 시전자 흰 섬광'의 실제 원인 — fx 기록상 meteor·thunder 코드가 아닌 killEnemy poof). 흰색 없는 회보라·옅은 별 */
export const DEATH_POOF = { palette: ['#2a2440', '#3f3a58', '#5e5878', '#7a7494', '#9a94b4', '#b3aecb'], stars: ['#9a8a4a', '#c8b060', '#e0c878'] };

/** r6 흰 핵: 섬광형(FLASHY·critHit) 팔레트의 흰색 끝(세 채널 모두 ≥ 0xe8)을 램프 아래 칸으로 눌러 대상 위 흰 원·흰 햇살을 막는다 */
export const WHITE_CAP = [...FLASHY, 'critHit'];
export function capWhite(pal) {
  if (!Array.isArray(pal) || pal.length < 6) return pal;
  const hot = (h) => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h) && [1, 3, 5].every((i) => parseInt(h.slice(i, i + 2), 16) >= 0xe8);
  const safe = pal.slice(0, 6).reverse().find((h) => !hot(h)) || pal[0];
  return pal.map((h) => (hot(h) ? safe : h));
}
/** r6: 피격 실루엣 색. 순백(0xffffff) 채움은 겹친 몹이 흰 구름 덩이로 보였다 → 옅은 회갈색(밝은 픽셀 기준 아래) */
export const HIT_FILL = 0xe0cdb4;
/** r6: 보스 대상 적중 2차 폭발 간격(ms)·진하기. 화염 연타가 보스 몸을 노란 덩이 다발로 덮었다 */
export const BOSS_BOOM = { gap: 450, alpha: 0.45 };
