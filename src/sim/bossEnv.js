// 보스 조우 환경 픽셀 연출 프리셋 (순수 데이터, Phaser 무관).
// pixelfx weather(MIT, patch-gg/pixelfx · Hugo Duprez 방식) 루프 이펙트를 보스 타입별 색감·밀도·분위기로 겹쳐 그린다.
// layers: [{ fx: weather 이펙트 이름, palette(8단계 어둠→밝음), alpha(밀도·세기), flipY(세로 뒤집기 = 아래에서 위로 솟음), seed }]
// tint: 화면 전체에 깔리는 색 그림자(분위기) [색, 세기]. 보스·탄이 잘 보이도록 tint ≤ 0.12, 안개 ≤ 0.3로 낮게 유지

// 8단계 램프: 어둠 → 주색 → 밝은 색
const R = {
  spore: ['#0b140c', '#1d2a14', '#2f4a1c', '#4f7a2a', '#7fae3a', '#a77bd0', '#d2b4ff', '#f2e6ff'],      // 독초록 → 보라 포자
  sporeFog: ['#0a120c', '#13201a', '#1c3024', '#28452f', '#3a5f3c', '#56784f', '#7a9a6a', '#a8c494'],
  ember: ['#1a0602', '#3a0e04', '#6a1a06', '#a8320a', '#e2561a', '#ff8a2a', '#ffc85a', '#fff0b0'],      // 불씨
  heat: ['#1a0804', '#3a1206', '#6a2208', '#a03c10', '#d86420', '#ff9a40', '#ffd07a', '#fff4d0'],       // 열기 빛기둥
  ash: ['#0e0c0c', '#1c1818', '#2c2626', '#403838', '#5a504e', '#7a6e6a', '#a0928c', '#cfc2ba'],
  violet: ['#0c0814', '#1a1030', '#2c1a52', '#46287e', '#6a3cb0', '#9a66e0', '#c8a4ff', '#f0e4ff'],    // 성당 스테인드 빛
  shadowFog: ['#07050c', '#100c1a', '#1a142a', '#26203c', '#362e52', '#4c426c', '#6a5e8c', '#9488b4'],
  bell: ['#0a0e16', '#141c2a', '#20304a', '#33496c', '#4e6a92', '#7a96bc', '#b4cce4', '#eef6ff'],      // 창백한 종소리 먼지
  void: ['#050308', '#0c0614', '#160a24', '#241038', '#3a1656', '#5a1e7e', '#8a3ab0', '#c27ae0'],      // 검은 증류
  voidBolt: ['#1a0630', '#3a0c66', '#6a1aa8', '#a040e0', '#d07aff', '#f4ccff', '#ffffff', '#ffffff'],
  leaf: ['#1a120a', '#3a2a12', '#5a4a1c', '#7a6a24', '#9a8a30', '#c0b04a', '#e0d27a', '#fff4c0'],
  moon: ['#0a0c12', '#141820', '#1e2430', '#2c3444', '#3e485c', '#56627a', '#7a869e', '#aab4c8'],
  gold: ['#1a1204', '#3a280a', '#6a4a12', '#a07a1e', '#d0a830', '#f0d060', '#fff0a0', '#ffffff'],
};

// 등장 연출(src/sim/bossIntro.js)도 같은 램프를 쓴다
export const ENV_RAMP = R;

export const BOSS_ENV = {
  // ── 군주 ──
  boss1: { name: '썩은 숲의 포자 안개', tint: ['#2a4a1a', 0.06], layers: [
    { fx: 'fog', palette: R.sporeFog, alpha: 0.28 },
    { fx: 'snow', palette: R.spore, alpha: 0.75, flipY: true, seed: 11 },          // 아래에서 솟는 포자
    { fx: 'snow', palette: R.spore, alpha: 0.45, seed: 4 },
  ] },
  boss2: { name: '불타는 산의 열기와 불씨', tint: ['#5a1a06', 0.08], layers: [
    { fx: 'god-rays', palette: R.heat, alpha: 0.45 },
    { fx: 'snow', palette: R.ember, alpha: 0.9, flipY: true, seed: 7 },            // 솟구치는 불씨
    { fx: 'snow', palette: R.ash, alpha: 0.35, seed: 2 },                              // 내려앉는 재
  ] },
  boss3: { name: '그림자 성당의 스테인드 빛', tint: ['#24103e', 0.09], layers: [
    { fx: 'god-rays', palette: R.violet, alpha: 0.6 },
    { fx: 'fog', palette: R.shadowFog, alpha: 0.25 },
    { fx: 'shooting-stars', palette: R.violet, alpha: 0.5 },
  ] },
  boss4: { name: '검은 증류의 폭풍', tint: ['#14062a', 0.11], layers: [
    { fx: 'storm', palette: R.void, bolt: R.voidBolt, alpha: 0.4 },
    { fx: 'fog', palette: R.void, alpha: 0.20 },
    { fx: 'aurora', palette: R.void, upper: R.voidBolt, alpha: 0.35 },
  ] },
  // ── 던전 문지기(군주 테마의 옅은 판) ──
  lt1: { name: '이끼 동굴의 습기', tint: ['#1a3a1a', 0.04], layers: [{ fx: 'fog', palette: R.sporeFog, alpha: 0.20 }, { fx: 'snow', palette: R.spore, alpha: 0.35, flipY: true, seed: 3 }] },
  lt2: { name: '광산의 재 바람', tint: ['#3a1406', 0.05], layers: [{ fx: 'snow', palette: R.ash, alpha: 0.5, seed: 9 }, { fx: 'snow', palette: R.ember, alpha: 0.45, flipY: true, seed: 5 }] },
  lt3: { name: '종탑의 먼지', tint: ['#14203a', 0.06], layers: [{ fx: 'fog', palette: R.bell, alpha: 0.17 }, { fx: 'snow', palette: R.bell, alpha: 0.45, seed: 8 }] },
  // ── 필드 보스(지역 분위기 소품) ──
  king_slime: { name: '숲의 낙엽', tint: ['#2a3a10', 0.02], layers: [{ fx: 'falling-leaves', palette: R.leaf, alpha: 0.6 }] },
  alpha_wolf: { name: '달빛 안개', tint: ['#101828', 0.06], layers: [{ fx: 'fog', palette: R.moon, alpha: 0.28 }] },
  mimic: { name: '황금빛 기둥', tint: ['#3a2a06', 0.03], layers: [{ fx: 'god-rays', palette: R.gold, alpha: 0.45 }] },
  knight: { name: '저주의 잿빛 먼지', tint: ['#1a1a24', 0.06], layers: [{ fx: 'fog', palette: R.ash, alpha: 0.20 }, { fx: 'snow', palette: R.ash, alpha: 0.4, seed: 12 }] },
};
export const ENV_FADE = { in: 1.4, out: 1.2 };
// 환경 연출 층 전체 투명도 상한 — 보스·탄·바닥 예고가 늘 보이도록(레이어 alpha에 곱해진다)
export const ENV_OPACITY = 0.5;
// 등장 연출 색 그림자 맥동(pulse) 최대 세기 상한 — ENV_OPACITY가 곱해져 화면 기준 최대 0.45
export const ENV_PULSE_MAX = 0.9;
