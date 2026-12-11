// 보스 등장 연출 표 (순수 데이터, Phaser 무관). boss.js playIntro가 이 표를 재생한다.
// 박자(beat): omen 전조 → rise 등장 모션 → brand 정체 각인(이름 카드) → fight 전투 시작. 문지기는 2박자(rise·brand)만.
// full = 첫 조우(카메라 줌 컷신, 3.5~5초) · short = 두 번째 조우부터(1~2초, 카메라 고정)
//
// 한 박자 = { at: 시작(ms), beat, ...동작 }
//   cam:    { to: 'boss'|'player', zoom, ms }        카메라 이동·줌(줌은 정수배 2 → 1로 돌아옴)
//   shake:  [ms, 세기, 지연ms?]                       화면 흔들림(설정에서 끄면 생략)
//   env:    { start: true, fadeIn: 초 }              보스 환경 프리셋(src/sim/bossEnv.js) 페이드 인
//           { pulse: [색, 최대, 인s, 유지s, 아웃s] }   화면 전체 색 그림자 맥동(빛 꺼짐 등). ENV_OPACITY(0.5)가 곱해진다
//   fx:     [{ name, at, n, r, every, delay, palette, scale, alpha, speedMul, life }]
//           name = fxlayer MODS 이름 · at = 'boss'(몸 중심) | 'feet'(발밑) | 'ring'(발밑 둘레 n점, 반지름 r) | 'side'(좌우 2점, r)
//           every = n개를 ms 간격으로 차례로 · delay = 박자 시작 뒤 지연(ms) · scale ≤ FX_CAP.scale · life = 반복(loop) 이펙트를 걷어 낼 시간(초, loop 이펙트는 필수)
//   motion: { kind, ms }   스프라이트 등장 모션(정수 픽셀 위치·단계 프레임) — MOTIONS 참고
//   anim:   'windup'|'attack'|'enraged'|'idle'    보스 시트 애니(시트 없으면 무시)
//   sfx:    효과음 키 · card: true = 이름 카드(레터박스) · toast: true = "등장!" 알림(짧은 판)
//   munchi: { ms, say? }   최종 보스 전용(B 공통 시각 요소): 리나 곁에 뭉치가 떠 ms 동안 1px 떨며 끓는 소리(brew), 0.35초 뒤 보스가 같은 소리·같은 청록 빛으로 답함
// hide = 시작 자세(연출 전 숨김): 'ground' 땅속 · 'stone' 굳은 바위 · 'shadow' 그림자 · 'void' 검은 증기 · 'sky' 화면 위
import { ENV_RAMP as R } from './bossEnv.js';

/** 등장 모션 종류 → 시작 자세 */
export const MOTIONS = {
  emerge: 'ground',      // 땅에서 1px씩 솟아오름(아래는 잘려 보이지 않음)
  awaken: 'stone',       // 굳은 바위 빛 → 균열 빛 깜빡임(6단계) → 깨어남
  materialize: 'shadow', // 그림자에서 6단계로 짙어지며 형체(±1px 떨림)
  condense: 'void',      // 검은 증기가 뭉쳐 형체(6단계, 2px씩 떠오름 + 정수 픽셀 맥동)
  drop: 'sky',           // 위에서 떨어져 정수 픽셀 스쿼시 착지
  bounce: null,          // 제자리 정수 픽셀 출렁임(스쿼시 4프레임)
  flare: null,           // 몸에 열기 빛 2번 번쩍(틴트 4프레임)
};
/** 바닥에 깔리는(몸을 덮지 않는) 이펙트 — 정체 각인 박자에서 발밑에 써도 되는 것 */
export const DECAL_FX = ['rune', 'bloom']; // hex는 공중에 서는 문양이라 제외
export const HIDES = ['ground', 'stone', 'shadow', 'void', 'sky'];
export const BEATS = ['omen', 'rise', 'brand', 'fight'];

const CAM_IN = { to: 'boss', zoom: 2, ms: 700 };
const CAM_OUT = { to: 'player', zoom: 1, ms: 500 };

export const BOSS_INTRO = {
  // ── 군주 ──
  boss1: { // 포자 군주: 바닥에서 포자가 솟고 안개가 깔린 뒤, 땅을 뚫고 솟아오른다
    full: { hide: 'ground', end: 4300, beats: [
      { at: 0, beat: 'omen', cam: CAM_IN, env: { start: true, fadeIn: 0.8, pulse: ['#0b140c', 0.7, 0.4, 1.6, 0.8] },
        fx: [{ name: 'sporeBurst', at: 'side', r: 58, every: 300, palette: R.spore, alpha: 0.85 }] }, // 양옆에서 포자 버섯이 솟는다(가운데 비움)
      { at: 1300, beat: 'rise', motion: { kind: 'emerge', ms: 900 }, shake: [900, 0.004], sfx: 'boom',
        fx: [{ name: 'poof', at: 'side', r: 36, palette: R.sporeFog, alpha: 0.6 }] }, // 흙먼지만: 솟는 몸을 가리지 않게
      { at: 2300, beat: 'brand', card: true, sfx: 'boss_roar', shake: [350, 0.008],
        fx: [{ name: 'bloom', at: 'feet', palette: R.spore, alpha: 0.8 }] },
      { at: 3700, beat: 'fight', cam: CAM_OUT },
    ] },
    short: { hide: 'ground', end: 1400, beats: [
      { at: 0, beat: 'rise', env: { start: true, fadeIn: 0.5 }, motion: { kind: 'emerge', ms: 600 }, shake: [500, 0.004],
        fx: [{ name: 'poof', at: 'side', r: 36, palette: R.sporeFog, alpha: 0.6 }] },
      { at: 700, beat: 'brand', toast: true, sfx: 'boss_roar' },
    ] },
  },
  boss2: { // 용암 골렘: 열기 균열에서 불씨가 뿜고, 굳은 바위가 금 가며 깨어난다(흔들림)
    full: { hide: 'stone', end: 4400, beats: [
      { at: 0, beat: 'omen', cam: CAM_IN, env: { start: true, fadeIn: 1.2, pulse: ['#3a0e04', 0.6, 0.3, 1.3, 0.9] }, shake: [1400, 0.003],
        fx: [{ name: 'hitSpark', at: 'ring', n: 4, r: 30, every: 200, palette: R.ember }, { name: 'flamePillar', at: 'side', r: 52, delay: 500, palette: R.ember, alpha: 0.75 }] },
      { at: 1400, beat: 'rise', motion: { kind: 'awaken', ms: 900 }, shake: [600, 0.012], sfx: 'boom',
        fx: [{ name: 'critHit', at: 'side', r: 22, palette: R.ember }] },
      { at: 2400, beat: 'brand', card: true, sfx: 'boss_roar', anim: 'attack', shake: [400, 0.01],
        fx: [{ name: 'flamePillar', at: 'side', r: 46, palette: R.ember, alpha: 0.8 }] },
      { at: 3800, beat: 'fight', cam: CAM_OUT },
    ] },
    short: { hide: 'stone', end: 1400, beats: [
      { at: 0, beat: 'rise', env: { start: true, fadeIn: 0.5 }, motion: { kind: 'awaken', ms: 600 }, shake: [400, 0.01], sfx: 'boom',
        fx: [{ name: 'flamePillar', at: 'side', r: 46, palette: R.ember, alpha: 0.8 }] },
      { at: 700, beat: 'brand', toast: true, sfx: 'boss_roar' },
    ] },
  },
  boss3: { // 그림자 사제: 빛이 꺼지고 스테인드 빛줄기만 남은 자리, 그림자에서 형체가 짙어진다
    full: { hide: 'shadow', end: 4600, beats: [
      { at: 0, beat: 'omen', cam: CAM_IN, env: { start: true, fadeIn: 2.2, pulse: ['#07050c', 0.9, 0.5, 2.0, 1.0] },
        fx: [{ name: 'hex', at: 'feet', palette: R.violet, delay: 600 }] },
      { at: 1500, beat: 'rise', motion: { kind: 'materialize', ms: 1000 } }, // 이펙트 없이 형체만: 어둠 속 빛줄기가 무대
      { at: 2600, beat: 'brand', card: true, sfx: 'boss_roar', anim: 'windup',
        fx: [{ name: 'rune', at: 'feet', palette: R.violet, life: 1.4 }] },
      { at: 4000, beat: 'fight', cam: CAM_OUT },
    ] },
    short: { hide: 'shadow', end: 1500, beats: [
      { at: 0, beat: 'rise', env: { start: true, fadeIn: 0.6, pulse: ['#07050c', 0.7, 0.2, 0.5, 0.5] }, motion: { kind: 'materialize', ms: 650 },
        fx: [{ name: 'rune', at: 'feet', palette: R.violet, life: 0.8 }] },
      { at: 750, beat: 'brand', toast: true, sfx: 'boss_roar' },
    ] },
  },
  boss4: { // 검은 증류체: 끓는 소리(뭉치와 같은 소리) 속 검은 폭풍·보랏빛 번개 → 증기가 뭉쳐 형체 → 카메라가 돌아오면 뭉치가 떤다
    // [scenario-writer 검수 대상] munchi.say 자리표시
    full: { hide: 'void', end: 4900, beats: [
      { at: 0, beat: 'omen', cam: CAM_IN, sfx: 'brew', env: { start: true, fadeIn: 0.6, pulse: ['#050308', 0.8, 0.3, 1.9, 1.0] },
        fx: [{ name: 'zapHit', at: 'ring', n: 4, r: 46, every: 300, palette: R.voidBolt }] },
      { at: 1600, beat: 'rise', motion: { kind: 'condense', ms: 1100 }, shake: [1100, 0.005],
        fx: [{ name: 'poof', at: 'side', r: 26, palette: R.void, every: 250 }] }, // 검은 증기 뭉침
      { at: 2800, beat: 'brand', card: true, sfx: 'boss_roar', anim: 'enraged', shake: [500, 0.014],
        fx: [{ name: 'zapHit', at: 'side', r: 36, palette: R.voidBolt }] },
      { at: 4300, beat: 'fight', cam: CAM_OUT, munchi: { ms: 540, say: '뭉치가 떤다. "……저 소리, 어디서 들었는데."' } },
    ] },
    short: { hide: 'void', end: 1600, beats: [
      { at: 0, beat: 'rise', env: { start: true, fadeIn: 0.5 }, motion: { kind: 'condense', ms: 700 }, shake: [600, 0.005],
        fx: [{ name: 'zapHit', at: 'side', r: 30, palette: R.voidBolt }] },
      { at: 800, beat: 'brand', toast: true, sfx: 'boss_roar', anim: 'enraged', munchi: { ms: 420 } },
    ] },
  },
  // ── 던전 문지기: 짧은 2박자 ──
  lt1: { // 킹 슬라임: 천장에서 떨어져 철퍽 착지
    full: { hide: 'sky', end: 2500, beats: [
      { at: 0, beat: 'rise', cam: { to: 'boss', zoom: 2, ms: 450 }, env: { start: true, fadeIn: 0.8 }, motion: { kind: 'drop', ms: 520 }, sfx: 'boom',
        fx: [{ name: 'poof', at: 'feet', palette: R.spore, delay: 520 }], shake: [250, 0.01, 520] },
      { at: 900, beat: 'brand', card: true, sfx: 'boss_roar', motion: { kind: 'bounce', ms: 480 } },
      { at: 2000, beat: 'fight', cam: CAM_OUT },
    ] },
    short: { hide: 'sky', end: 1100, beats: [
      { at: 0, beat: 'rise', env: { start: true, fadeIn: 0.5 }, motion: { kind: 'drop', ms: 420 }, shake: [200, 0.008, 420],
        fx: [{ name: 'poof', at: 'feet', palette: R.spore, delay: 420 }] },
      { at: 500, beat: 'brand', toast: true, sfx: 'boss_roar' },
    ] },
  },
  lt2: { // 용암 도마뱀 기사: 양옆 불기둥 사이에서 몸을 달구고 자세를 잡는다
    full: { end: 2500, beats: [
      { at: 0, beat: 'rise', cam: { to: 'boss', zoom: 2, ms: 450 }, env: { start: true, fadeIn: 0.8 }, anim: 'windup', motion: { kind: 'flare', ms: 600 },
        fx: [{ name: 'flamePillar', at: 'side', r: 40, palette: R.ember, alpha: 0.8 }] },
      { at: 900, beat: 'brand', card: true, sfx: 'boss_roar', anim: 'attack', shake: [300, 0.008],
        fx: [{ name: 'critHit', at: 'side', r: 18, palette: R.ember }] },
      { at: 2000, beat: 'fight', cam: CAM_OUT },
    ] },
    short: { end: 1100, beats: [
      { at: 0, beat: 'rise', env: { start: true, fadeIn: 0.5 }, anim: 'windup', motion: { kind: 'flare', ms: 450 },
        fx: [{ name: 'flamePillar', at: 'side', r: 40, palette: R.ember, alpha: 0.8 }] },
      { at: 500, beat: 'brand', toast: true, sfx: 'boss_roar', anim: 'attack' },
    ] },
  },
  lt3: { // 종지기 망령: 창백한 종탑 먼지 속에서 형체가 떠오르고 마법진이 울린다
    full: { hide: 'shadow', end: 2600, beats: [
      { at: 0, beat: 'rise', cam: { to: 'boss', zoom: 2, ms: 450 }, env: { start: true, fadeIn: 0.8 }, motion: { kind: 'materialize', ms: 700 },
        fx: [{ name: 'snowflake', at: 'boss', palette: R.bell, alpha: 0.7 }] },
      { at: 1000, beat: 'brand', card: true, sfx: 'boss_roar', anim: 'windup',
        fx: [{ name: 'rune', at: 'feet', palette: R.bell, life: 1.0 }] },
      { at: 2100, beat: 'fight', cam: CAM_OUT },
    ] },
    short: { hide: 'shadow', end: 1200, beats: [
      { at: 0, beat: 'rise', env: { start: true, fadeIn: 0.5 }, motion: { kind: 'materialize', ms: 500 },
        fx: [{ name: 'snowflake', at: 'boss', palette: R.bell, alpha: 0.7 }] },
      { at: 600, beat: 'brand', toast: true, sfx: 'boss_roar' },
    ] },
  },
};

// ───────── 페이즈 전환 연출(boss.js bossPhaseCut) ─────────
// 보스 데이터 phases[i].cut = { kind, ms } 로 부른다. 연출 중: cutscene(조작 정지)·물리 정지·보스 피해 무효·탄/예고 정리
// 박자 = { at, env.pulse, shake, fx(위 표와 같은 형식), sfx, flicker: 보스 깜박임 횟수, spawn: 'decoy'(그 페이즈의 분신 공격을 바로), crack: 바닥 금, toast: 페이즈 알림 }
// toast 문구는 [scenario-writer 검수 대상] 자리표시
export const PHASE_CUT = {
  lightsOut: { end: 1300, beats: [ // 66%: 성당 빛이 꺼지며 그림자 분신이 갈라져 나온다
    { at: 0, env: { pulse: ['#05030a', 0.9, 0.25, 0.75, 0.3] }, sfx: 'boss_roar', flicker: 6 },
    // 시각: darkBoom 1배 불투명 = 화면 한가운데 큰 검은 구체 + 양옆 poof 보라 연기가 플레이어를 덮었다 → 0.5배·반투명, 연기 작게
    { at: 450, fx: [{ name: 'darkBoom', at: 'boss', palette: R.violet, scale: 0.5, alpha: 0.55 }] },
    { at: 750, spawn: 'decoy', sfx: 'dash', fx: [{ name: 'poof', at: 'side', r: 24, palette: R.violet, scale: 0.5, alpha: 0.5 }] },
    { at: 900, toast: '꺼진 촛불: 사제가 여럿으로 갈라졌다. 보라 윤곽이 진짜다' },
  ] },
  bellBreak: { end: 1400, beats: [ // 33%: 성당 종이 깨지며 바닥이 흔들린다
    { at: 0, sfx: 'boom', shake: [450, 0.012], fx: [{ name: 'critHit', at: 'boss', palette: R.bell, flash: 0.5 }] },
    { at: 300, crack: true, shake: [700, 0.007], fx: [{ name: 'poof', at: 'ring', n: 6, r: 48, every: 60, palette: R.bell, scale: 0.5, alpha: 0.6 }] },
    { at: 850, sfx: 'boss_roar', env: { pulse: ['#0a0e16', 0.6, 0.1, 0.3, 0.4] }, toast: '깨진 종: 금 간 종소리가 번진다. 고리 밖으로 물러서라' },
  ] },
};

/** 보스 id → 재생할 연출(첫 조우 = full, 이후 = short). 표에 없으면 null(기존 단순 등장) */
export function introOf(id, first) {
  const e = BOSS_INTRO[id];
  return e ? (first ? e.full : e.short) : null;
}

/** 발밑 둘레·좌우 이펙트 위치(보스 발밑 기준 정수 오프셋) */
export function fxPoints(f) {
  const n = f.n || 1, r = f.r || 0;
  if (f.at === 'side') return [[-r, 0], [r, 0]];
  if (f.at === 'ring') return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
    return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.5)]; // 바닥 원근: 세로 절반
  });
  return [[0, 0]];
}

/** 단계 프레임: 0..1 진행도를 steps 단계로 끊는다(도트 애니처럼 뚝뚝) */
export function stepOf(p, steps) {
  return Math.min(steps - 1, Math.floor(Math.max(0, Math.min(1, p)) * steps));
}
