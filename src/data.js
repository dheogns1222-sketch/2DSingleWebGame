// 게임 데이터: 아이템·레시피·적·스킬·맵. 수치 조정은 여기서.

export const TILE = 16;
export const VIEW_W = 480, VIEW_H = 270;

export const PLAYER_BASE = { hp: 100, mp: 50, atk: 10, def: 2, spd: 92 };
export const LEVEL_GAIN = { hp: 12, mp: 6, atk: 2, def: 1 };
// 최대 레벨은 sim/skillLevels.js 정본을 재노출 (Lv30). 곡선 수치는 Phase 7에서 최종 조정.
export { MAX_LV } from './sim/skillLevels.js';
// 초반 빠르게(Lv1→2 = 18) 후반 가파르게. 2~3시간 목표 = 누적 ~18k exp (src/sim/progression.js 추정표 참고)
export const expToNext = (lv) => Math.round(18 * Math.pow(lv, 1.3));
export const SLOT_KEYS = ['A', 'S', 'D', 'F', 'G', 'H'];
export const SLOT_LEVELS = [1, 1, 3, 6, 10, 15];
export const slotsForLevel = (lv) => SLOT_LEVELS.filter((l) => lv >= l).length;

// ---------- 아이템 ----------
// kind: mat(재료) | potion(소모) | equip(장비) | key(퍼즐)
export const ITEMS = {
  herb:        { name: '들풀', kind: 'mat', price: 5, color: '#6ab04c', desc: '마을 주변 어디서나 자라는 풀.' },
  water:       { name: '맑은 물', kind: 'mat', price: 3, color: '#5dade2', desc: '연못에서 길어 온 깨끗한 물.' },
  slime_gel:   { name: '슬라임 젤', kind: 'mat', price: 6, color: '#7bd389', desc: '말랑하고 차갑다.' },
  bat_wing:    { name: '박쥐 날개', kind: 'mat', price: 7, color: '#8e7cc3', desc: '얇고 가볍다. 바람을 품는다.' },
  glowshroom:  { name: '빛버섯', kind: 'mat', price: 12, color: '#f7dc6f', desc: '어둠 속에서 은은히 빛난다.' },
  ember_dust:  { name: '불씨 가루', kind: 'mat', price: 14, color: '#e67e22', desc: '손끝이 따끈해진다.' },
  hard_shell:  { name: '단단한 껍질', kind: 'mat', price: 16, color: '#a0785a', desc: '망치로도 잘 안 깨진다.' },
  ghost_ess:   { name: '유령 정수', kind: 'mat', price: 22, color: '#bfc9ff', desc: '병에 담으면 속삭인다.' },
  spore_core:  { name: '포자 핵', kind: 'mat', price: 60, color: '#b07cc6', desc: '포자 군주의 심장.' },
  lava_heart:  { name: '용암 심장', kind: 'mat', price: 80, color: '#ff5733', desc: '아직도 뜨겁게 뛴다.' },
  shadow_gem:  { name: '그림자 결정', kind: 'mat', price: 100, color: '#5b2c6f', desc: '빛을 빨아들이는 보석.' },
  sludge:      { name: '수상한 찌꺼기', kind: 'mat', price: 1, color: '#6e6e5a', desc: '실패작. 뭉치가 싫어한다.' },
  fish_carp:   { name: '붕어', kind: 'mat', price: 8, color: '#f39c12', desc: '물가 어디서나 잡힌다.' },
  fish_silver: { name: '은빛 송어', kind: 'mat', price: 25, color: '#d5dbdb', desc: '맑은 호수에서만 가끔 문다.' },
  fish_gold:   { name: '황금 잉어', kind: 'mat', price: 120, color: '#f1c40f', desc: '전설의 물고기. 호수의 축복.' },
  rod:         { name: '낚싯대', kind: 'key', price: 0, color: '#a0785a', desc: '물가에서 Space로 낚시.' },
  fish_soup:   { name: '생선 수프', kind: 'potion', price: 45, color: '#e59866', heal: 80, mana: 20, desc: '체력 80·마력 20 회복.' },
  silver_tonic:{ name: '은빛 강장제', kind: 'potion', price: 60, color: '#aed6f1', mana: 80, desc: '마력 80 회복.' },
  gold_elixir: { name: '황금 영약', kind: 'potion', price: 300, color: '#f7dc6f', exp: 250, desc: '마시면 경험치 250.' },

  hp_potion:   { name: '체력 물약', kind: 'potion', price: 20, color: '#e74c3c', heal: 40, desc: '체력 40 회복.' },
  mp_potion:   { name: '마력 물약', kind: 'potion', price: 22, color: '#3498db', mana: 30, desc: '마력 30 회복.' },
  hp_potion2:  { name: '고급 체력 물약', kind: 'potion', price: 55, color: '#ff2d55', heal: 110, healPct: 0.25, desc: '피오나 말대로 진하게 우렸다. 체력 110과 최대 체력 1/4 중 큰 쪽만큼 회복.' },
  // C-3 마나 회복: 고급(즉시 90) · 푸른 김(지속 재생) · 마력 영약(전부 회복 + 소모 감소)
  mp_potion2:  { name: '고급 마력 물약', kind: 'potion', price: 60, color: '#1f6feb', mana: 90, manaPct: 0.25, desc: '불씨 가루 덕에 빛깔이 짙다. 마력 90과 최대 마력 1/4 중 큰 쪽만큼 회복.' },
  hp_elixir:   { name: '체력 영약', kind: 'potion', price: 140, color: '#ff6f91', healPct: 0.45, guardPct: 0.15, guardDur: 3, desc: '삼키면 피부에 얇은 막이 앉는다. 최대 체력 45% 회복 + 3초간 보호막(최대 체력 15%).' },
  catalyst:    { name: '솥 촉매', kind: 'mat', price: 120, color: '#7fffd4', desc: '물약 재료와 함께 넣으면 같은 물약이 두 병 나온다. 뭉치는 간지럽다고 한다.' },
  mana_mist:   { name: '푸른 김 물약', kind: 'potion', price: 70, color: '#5ee6d0', buff: 'manaflow', dur: 20, desc: '20초간 마력 재생 +6/초.' },
  mana_elixir: { name: '마력 영약', kind: 'potion', price: 260, color: '#9b6bff', manaFull: true, buff: 'focus', dur: 10, desc: '마력 전부 회복 + 10초간 마력 소모 30% 감소.' },
  // C-2 장로 스킬 초기화 재료(대륙별 1개 = 최대 3회). 지역 보물상자·낚시에서 일정 확률
  forget_moss: { name: '숲의 망각초', kind: 'key', price: 0, color: '#7bd389', forget: 'forest', desc: '장로 오르반에게 가져가면 마법 투자를 되돌려 준다. (포자 숲)' },
  forget_ember:{ name: '잿불 망각석', kind: 'key', price: 0, color: '#ff8c42', forget: 'volcano', desc: '장로 오르반에게 가져가면 마법 투자를 되돌려 준다. (잿불 화산)' },
  forget_bell: { name: '성당의 망각 종', kind: 'key', price: 0, color: '#bfc9ff', forget: 'cathedral', desc: '장로 오르반에게 가져가면 마법 투자를 되돌려 준다. (그림자 성당)' },
  forget_potion:{ name: '망각의 물약', kind: 'potion', price: 150, color: '#b39ddb', forget: true, desc: '마신 뒤 모든 마법의 투자 포인트를 돌려받는다.' },
  rage_potion: { name: '분노 물약', kind: 'potion', price: 40, color: '#ff8c00', buff: 'rage', dur: 45, desc: '45초간 공격 +50%.' },
  light_potion:{ name: '빛의 물약', kind: 'potion', price: 45, color: '#fff3a0', buff: 'light', dur: 120, desc: '120초간 어둠을 밝힌다.' },
  frost_potion:{ name: '서리 물약', kind: 'key', price: 40, color: '#a8e6ff', desc: '무엇이든 얼린다. 뜨거운 바위도.' },
  // 스킬 티어(연금 승급) — docs/superpowers/specs/2026-12-07-skill-tier-design.md. 결정은 스킬 창(K)에서 스킬에 쓴다. 문구: 자리표시(scenario-writer 검수 대상)
  crystal_ore: { name: '결정 원석', kind: 'mat', price: 40, color: '#8fd3c8', desc: '레벨이 10 오를 때마다 뭉치 바닥에 맺힌다. 스킬 결정을 끓이는 바탕.' },
  crystal_1:   { name: '흐린 스킬 결정', kind: 'mat', price: 60, color: '#9fe8dc', tier: 1, desc: '속이 뿌옇다. 스킬 창(K)에서 강화 Lv.2 이상 마법을 티어 Ⅰ로 올린다(골드 40).' },
  crystal_2:   { name: '맑은 스킬 결정', kind: 'mat', price: 150, color: '#2ad4c0', tier: 2, desc: '들여다보면 건너편이 비친다. 스킬 창(K)에서 강화 Lv.3 이상, 티어 Ⅰ 마법을 Ⅱ로 올린다(골드 120).' },
  crystal_3:   { name: '빛나는 스킬 결정', kind: 'mat', price: 400, color: '#e8fffb', tier: 3, desc: '불을 꺼도 혼자 빛난다. 스킬 창(K)에서 각성(Lv.5)한 티어 Ⅱ 마법을 Ⅲ으로 올린다(골드 200).' },

  moss_robe:   { name: '이끼 로브', kind: 'equip', slot: 'robe', price: 50, color: '#58d68d', stats: { def: 3, hp: 15 }, desc: '방어 +3, 체력 +15' },
  shell_robe:  { name: '껍질 로브', kind: 'equip', slot: 'robe', price: 120, color: '#c49a6c', stats: { def: 7, hp: 30 }, desc: '방어 +7, 체력 +30' },
  ember_staff: { name: '불씨 지팡이', kind: 'equip', slot: 'staff', price: 90, color: '#ff7f50', stats: { atk: 5 }, desc: '공격 +5' },
  spore_staff: { name: '포자 지팡이', kind: 'equip', slot: 'staff', price: 160, color: '#c39bd3', stats: { atk: 9, mp: 15 }, desc: '공격 +9, 마력 +15' },
  wing_charm:  { name: '날개 부적', kind: 'equip', slot: 'charm', price: 45, color: '#b39ddb', stats: { spd: 14 }, desc: '이동 속도 +14' },
  ghost_ring:  { name: '유령 반지', kind: 'equip', slot: 'charm', price: 110, color: '#d6eaf8', stats: { mp: 35, atk: 2, mpRegen: 1 }, desc: '마력 +35, 공격 +2, 마력 재생 +1/초' },
  mana_charm:  { name: '마력 부적', kind: 'equip', slot: 'charm', price: 180, color: '#5ee6d0', stats: { mp: 20, mpRegen: 2 }, desc: '마력 +20, 마력 재생 +2/초' },
  lava_charm:  { name: '용암 부적', kind: 'equip', slot: 'charm', price: 200, color: '#ff6f3c', stats: { atk: 6, def: 3 }, desc: '공격 +6, 방어 +3' },
  boots_wind:   { name: '바람 장화', kind: 'equip', slot: 'boots', price: 0, color: '#5dade2', stats: { spd: 4 }, dash: { charges: 2 }, desc: '순간이동 2회 충전, 이동 +4' },
  boots_flame:  { name: '불꽃 장화', kind: 'equip', slot: 'boots', price: 0, color: '#ff7f50', stats: { spd: 4, atk: 2 }, dash: { blast: 0.8 }, desc: '도착 지점 폭발(공격x0.8), 이동 +4, 공격 +2' },
  boots_shadow: { name: '그림자 장화', kind: 'equip', slot: 'boots', price: 0, color: '#7d6c9c', stats: { spd: 4 }, dash: { dist: 1.4 }, desc: '순간이동 거리 +40%, 이동 +4' },
  charm_gold:   { name: '황금 부적', kind: 'equip', slot: 'charm', price: 0, color: '#f1c40f', stats: { def: 2 }, gold: 0.3, desc: '골드 획득 +30%, 방어 +2' },
};

// ---------- 레시피 (재료는 정렬해서 비교) ----------
// hints: 공개 단계에서 보여줄 재료 개수(1단계=첫 재료만)
export const RECIPES = [
  { id: 'hp_potion',    in: ['herb', 'water'] },
  { id: 'mp_potion',    in: ['glowshroom', 'water'] },
  { id: 'hp_potion2',   in: ['hp_potion', 'slime_gel', 'herb'] },
  { id: 'rage_potion',  in: ['ember_dust', 'herb'] },
  { id: 'light_potion', in: ['glowshroom', 'ember_dust', 'water'] },
  { id: 'frost_potion', in: ['water', 'slime_gel', 'bat_wing'] },
  { id: 'moss_robe',    in: ['slime_gel', 'herb', 'glowshroom'] },
  { id: 'wing_charm',   in: ['bat_wing', 'bat_wing'] },
  { id: 'ember_staff',  in: ['ember_dust', 'hard_shell'] },
  { id: 'shell_robe',   in: ['hard_shell', 'hard_shell', 'slime_gel'] },
  { id: 'ghost_ring',   in: ['ghost_ess', 'glowshroom'] },
  { id: 'spore_staff',  in: ['spore_core', 'ember_dust'] },
  { id: 'lava_charm',   in: ['lava_heart', 'hard_shell'] },
  { id: 'fish_soup',    in: ['fish_carp', 'herb', 'water'] },
  { id: 'silver_tonic', in: ['fish_silver', 'glowshroom'] },
  { id: 'gold_elixir',  in: ['fish_gold', 'glowshroom', 'ember_dust'] },
  { id: 'mp_potion2',   in: ['mp_potion', 'ember_dust', 'glowshroom'] },
  { id: 'mana_mist',    in: ['ghost_ess', 'water'] },
  { id: 'mana_elixir',  in: ['fish_gold', 'ghost_ess'] },
  { id: 'mana_charm',   in: ['ghost_ess', 'bat_wing', 'glowshroom'] },
  { id: 'hp_elixir',    in: ['hp_potion2', 'ghost_ess', 'ember_dust'] },
  // 스킬 결정(티어 승급): 원석 + 지역 재료. 위 단계 결정은 아래 단계 결정을 다시 끓인다(힌트 = 레벨 마일스톤 10·30·50)
  { id: 'crystal_1',    in: ['crystal_ore', 'glowshroom', 'water'] },
  { id: 'crystal_2',    in: ['crystal_1', 'crystal_ore', 'ember_dust'] },
  { id: 'crystal_3',    in: ['crystal_2', 'crystal_ore', 'ghost_ess'] },
];
export const recipeKey = (arr) => [...arr].sort().join('+');
export const RECIPE_BY_KEY = Object.fromEntries(RECIPES.map((r) => [recipeKey(r.in), r]));

// ---------- 스킬 (src/data/skills.js) ----------
export { SKILLS, SKILL_TYPES, SKILL_SOURCES, VIS_STEPS, START_SKILLS, MINI_REWARD, SKILL_RENAME } from './data/skills.js';

// ---------- 적 ----------
export const ENEMIES = {
  slime:  { name: '슬라임', hp: 55, spd: 36, dmg: 14,  exp: 2,  gold: [0, 2], drop: ['slime_gel', 0.55] },
  bat:    { name: '동굴 박쥐', hp: 44, spd: 64, dmg: 12,  exp: 2,  gold: [0, 2], drop: ['bat_wing', 0.5], flyer: true, aggro: 190 },
  shroom: { name: '독버섯', hp: 77, spd: 32, dmg: 20,  exp: 5,  gold: [1, 3], drop: ['glowshroom', 0.55] },
  imp:    { name: '불꽃 임프', hp: 120, spd: 52, dmg: 38, exp: 14, gold: [2, 5], drop: ['ember_dust', 0.55], ranged: true },
  beetle: { name: '바위 딱정벌레', hp: 200, spd: 28, dmg: 48, exp: 12, gold: [3, 6], drop: ['hard_shell', 0.55] },
  ghost:  { name: '성당 유령', hp: 180, spd: 56, dmg: 56, exp: 30, gold: [4, 8], drop: ['ghost_ess', 0.5], flyer: true },
  wolf:     { name: '숲 늑대', hp: 66, spd: 78, dmg: 18, exp: 4, gold: [1, 3], drop: ['hard_shell', 0.3] },
  toad:     { name: '독두꺼비', hp: 66, spd: 30, dmg: 17, exp: 4, gold: [1, 3], drop: ['slime_gel', 0.5], ranged: true },
  skeleton: { name: '해골 궁수', hp: 225, spd: 40, dmg: 52, exp: 22, gold: [2, 5], drop: ['ghost_ess', 0.3], ranged: true },
  crab:     { name: '모래 게', hp: 190, spd: 34, dmg: 46, exp: 12, gold: [2, 5], drop: ['hard_shell', 0.5] },
  wisp:     { name: '도깨비불', hp: 130, spd: 60, dmg: 34, exp: 9, gold: [1, 4], drop: ['ember_dust', 0.45], flyer: true },
  mudgolem: { name: '진흙 골렘', hp: 230, spd: 24, dmg: 54, exp: 14, gold: [3, 7], drop: ['hard_shell', 0.6] },
  vine:     { name: '가시 덩굴', hp: 85, spd: 22, dmg: 18, exp: 4, gold: [1, 3], drop: ['herb', 0.7] },
  bandit:   { name: '고블린 도적', hp: 170, spd: 58, dmg: 42, exp: 12, gold: [6, 14], drop: ['ember_dust', 0.3] },
  // 필드 보스(엘리트)
  king_slime: { name: '킹 슬라임', hp: 3400, spd: 30, dmg: 33, exp: 60, gold: [40, 70], drop: ['slime_gel', 1], mini: true },
  alpha_wolf: { name: '흉터 늑대왕', hp: 7250, spd: 84, dmg: 38, exp: 60, gold: [40, 70], drop: ['hard_shell', 1], mini: true },
  knight:     { name: '저주받은 갑옷', hp: 31750, spd: 34, dmg: 84, exp: 250, gold: [60, 90], drop: ['ghost_ess', 1], mini: true },
  mimic:      { name: '미믹', tex: 'boss_mimic2', texScale: 0.6, hp: 17000, spd: 60, dmg: 57, exp: 150, gold: [120, 200], drop: ['glowshroom', 1], mini: true },
};
export const BOSSES = {
  boss1: { name: '포자 군주', hp: 36200, spd: 26, dmg: 67, exp: 200,  type: 'summoner', drop: 'spore_core', skill: 'spore', tex: 'boss1', sub: '썩은 숲의 군주',
    phases: [
    // 4초 주기: 소환 + 독웅덩이 / 체력 절반 미만 ÷1.35
    { hpBelow: 1, cycle: [
      { telegraph: 0.8, action: { type: 'summon', n: 3, kinds: ['slime', 'shroom'] }, recover: 0 },
      { telegraph: 0.7, action: { type: 'puddle', n: 2 }, recover: 2.5 }] },
    { hpBelow: 0.5, cycle: [
      { telegraph: 0.6, action: { type: 'summon', n: 3, kinds: ['slime', 'shroom'] }, recover: 0 },
      { telegraph: 0.6, action: { type: 'puddle', n: 3 }, recover: 1.8 }] },
  ] },
  boss2: { name: '용암 골렘', hp: 68500, spd: 40, dmg: 101, exp: 600, type: 'charger',  drop: 'lava_heart', skill: 'lava',  tex: 'boss2', sub: '불타는 산의 군주',
    phases: [
    // 추격 2.6 → 예고 0.6 → 돌진(260, 0.7초) → 충격파 → 경직 1.6 / 절반 미만 ÷1.35
    { hpBelow: 1, cycle: [
      { telegraph: 0, action: { type: 'chase' }, recover: 2.6 },
      { telegraph: 0.6, action: { type: 'charge', speed: 260, dur: 0.7 }, recover: 0.7 },
      { telegraph: 0.4, action: { type: 'shockwave', n: 10, dmg: 55 }, recover: 1.2 }] },
    { hpBelow: 0.5, cycle: [
      { telegraph: 0, action: { type: 'chase' }, recover: 1.93 },
      { telegraph: 0.6, action: { type: 'charge', speed: 260, dur: 0.7 }, recover: 0.7 },
      { telegraph: 0.35, action: { type: 'shockwave', n: 12, dmg: 55 }, recover: 0.85 }] },
  ] },
  boss3: { name: '그림자 사제', hp: 95750, spd: 48, dmg: 125, exp: 800,  type: 'caster',   drop: 'shadow_gem', skill: 'chain', tex: 'boss3', sub: '그림자 성당의 군주',
    // 3페이즈(2026-12-09 개편, 근거 docs/balance/calibration_boss3_2026-12-09.md): 가중치 선택·같은 공격 연속 금지·시드 난수(러너 rng)
    // 공격 계획 = src/sim/bossAttacks.js, 규칙 = src/sim/bossPattern.js checkPattern·checkBlind, 전환 연출 = src/sim/bossIntro.js PHASE_CUT
    // dmg는 보정 전 상대값: tuning이 접촉 125를 최대 1타 22%로 맞추고 나머지를 같은 비율로 곱한다(탄 55 ≈ 7% · 72 ≈ 10% · 파동 100 ≈ 16% · 빛기둥 112 ≈ 19%, 추정)
    // 요청 6 blind(사제 전용): 예고 1.4초 → dur초간 플레이어 주변만 보임. recover ≥ dur = 어둠 중 사제의 새 공격 없음. 어둠 직후 원형 탄은 예고 0.6초
    // name = 페이즈 이름 [scenario-writer 검수 대상]
    // 2026-12-10 실측 보정(docs/balance/calibration_boss3_2026-12-10.md): 처치 331초(목표 240) · 순피해 ×0.4 → 쉬는 구간 축소·빛기둥/파동 한 단계 상향·어둠 3.5초
    // dpsCalib = 실측 DPS ÷ 모형 DPS 잔차(1·3페이즈 0.865·1.00을 체력 몫으로 평균 = 0.93). 이 보스에만 적용(tuning·balance → bossPattern.patternDpsMul)
    dpsCalib: 0.93,
    phases: [
    { hpBelow: 1, name: '성가', pick: 'weighted', cycle: [
      { w: 3, telegraph: 0.6, action: { type: 'spiral', arms: 3, waves: 22, every: 0.12, turn: 0.1, speed: 70, dmg: 55 }, recover: 2.6 },
      { w: 3, telegraph: 0.5, action: { type: 'aimedFan', n: 3, spread: 0.5, speed: 110, dmg: 72 }, recover: 0.9 },
      { w: 2, action: { type: 'combo', steps: [
        { telegraph: 0.4, action: { type: 'teleport', minDist: 64 }, recover: 0.2 },
        { telegraph: 0.5, action: { type: 'ring', n: 12, dmg: 72 }, recover: 1.2 }] } }] },
    { hpBelow: 0.66, name: '그림자', pick: 'weighted', cut: { kind: 'lightsOut', ms: 1300 }, cycle: [
      { w: 2, telegraph: 0.6, action: { type: 'decoy', n: 2, r: 96, pop: 0.012, life: 8, every: 2.0, speed: 80, dmg: 55 }, recover: 1.0 },
      { w: 3, telegraph: 0.4, action: { type: 'lightLanes', w: 48, safe: 2, warn: 1.2, dmg: 112 }, recover: 1.3 },
      { w: 2, action: { type: 'combo', steps: [
        { telegraph: 0.5, action: { type: 'summon', n: 3, kinds: ['ghost'], hunt: { every: 1.8, windup: 0.45, dash: 0.3, speed: 170, life: 7.5 } }, recover: 0.3 },
        { telegraph: 1.4, action: { type: 'blind', dur: 3.5 }, recover: 3.8 },
        { telegraph: 0.6, action: { type: 'ring', n: 14, dmg: 72 }, recover: 1.2 }] } }] },
    { hpBelow: 0.33, name: '종의 붕괴', pick: 'weighted', cut: { kind: 'bellBreak', ms: 1400 }, haste: { below: 0.2, mul: 0.7 }, cycle: [
      { w: 3, telegraph: 0.8, action: { type: 'bellWave', r: [72, 112, 150], gap: 0.5, speed: 120, w: 10, dmg: 100 }, recover: 2.3 },
      { w: 2, action: { type: 'combo', steps: [
        { telegraph: 0.5, action: { type: 'aimedFan', n: 3, spread: 0.5, speed: 110, dmg: 72 }, recover: 0.3 },
        { telegraph: 0.5, action: { type: 'spiral', arms: 3, waves: 14, every: 0.12, turn: 0.1, speed: 70, dmg: 55 }, recover: 1.8 }] } },
      { w: 2, action: { type: 'combo', steps: [
        { telegraph: 0.4, action: { type: 'lightLanes', w: 48, safe: 2, warn: 1.2, dmg: 112 }, recover: 1.3 },
        { telegraph: 0.5, action: { type: 'aimedFan', n: 3, spread: 0.5, speed: 110, dmg: 72, volleys: 2, gap: 0.3 }, recover: 1.0 }] } },
      { w: 2, action: { type: 'combo', steps: [
        { telegraph: 0.4, action: { type: 'teleport', minDist: 64 }, recover: 0.2 },
        { telegraph: 0.7, action: { type: 'bellWave', r: [80, 120], gap: 0.5, speed: 120, w: 10, dmg: 100 }, recover: 1.7 }] } }] },
  ] },
  // ── Phase 5: 던전 1층 부하 (lt*) · 최종 (boss4). tex = VARCO 시트 키(없으면 ph 자리표시: 기존 텍스처+틴트+배율)
  // 행동: slam = 예고 원(플레이어 발밑) 뒤 내려찍기(jump: 보스가 그 자리로 도약) / fan = 예고 부채꼴 뒤 부채 탄막
  lt1: { name: '킹 슬라임', sub: '이끼 동굴의 문지기', hp: 11050, spd: 30, dmg: 37, exp: 120, gold: 90, type: 'charger', drop: 'slime_gel', tex: 'king_slime', ph: { tint: 0x9be15d, scale: 1.8 },
    phases: [
    { hpBelow: 1, cycle: [
      { telegraph: 0, action: { type: 'chase' }, recover: 2.2 },
      { telegraph: 0.9, action: { type: 'slam', r: 34, dmg: 37, jump: true }, recover: 0.9 },
      { telegraph: 0.7, action: { type: 'summon', n: 2, kinds: ['slime'] }, recover: 1.2 }] },
    { hpBelow: 0.5, cycle: [
      { telegraph: 0, action: { type: 'chase' }, recover: 1.5 },
      { telegraph: 0.75, action: { type: 'slam', r: 40, dmg: 41, jump: true }, recover: 0.5 },
      { telegraph: 0.75, action: { type: 'slam', r: 40, dmg: 41, jump: true }, recover: 0.8 },
      { telegraph: 0.6, action: { type: 'summon', n: 3, kinds: ['slime'] }, recover: 1 }] },
  ] },
  lt2: { name: '용암 도마뱀 기사', sub: '잿불 광산의 문지기', hp: 36050, spd: 46, dmg: 68, exp: 350, gold: 140, type: 'charger', drop: 'ember_dust', tex: 'boss_lava_knight', ph: { base: 'knight', tint: 0xff7a3d, scale: 1.6 },
    phases: [
    { hpBelow: 1, cycle: [
      { telegraph: 0, action: { type: 'chase' }, recover: 2 },
      { telegraph: 0.7, action: { type: 'fan', n: 5, spread: 0.9, dmg: 44 }, recover: 0.8 },
      { telegraph: 0.6, action: { type: 'charge', speed: 280, dur: 0.6 }, recover: 0.6 },
      { telegraph: 0.7, action: { type: 'puddle', n: 3, lava: true }, recover: 1.2 }] },
    { hpBelow: 0.5, cycle: [
      { telegraph: 0, action: { type: 'chase' }, recover: 1.4 },
      { telegraph: 0.6, action: { type: 'fan', n: 7, spread: 1.2, dmg: 48 }, recover: 0.5 },
      { telegraph: 0.5, action: { type: 'charge', speed: 300, dur: 0.6 }, recover: 0.4 },
      { telegraph: 0.4, action: { type: 'shockwave', n: 10, dmg: 41 }, recover: 0.8 },
      { telegraph: 0.6, action: { type: 'summon', n: 2, kinds: ['imp'] }, recover: 1 }] },
  ] },
  lt3: { name: '종지기 망령', sub: '그림자 성당의 문지기', hp: 63500, spd: 40, dmg: 96, exp: 450, gold: 180, type: 'caster', drop: 'ghost_ess', tex: 'boss_bell_wraith', ph: { base: 'ghost', tint: 0xb8a8ff, scale: 2.6 },
    phases: [
    { hpBelow: 1, cycle: [
      { telegraph: 0.6, action: { type: 'ring', n: 14, dmg: 75 }, recover: 1.2 },
      { telegraph: 0.9, action: { type: 'slam', r: 38, dmg: 96 }, recover: 1 },
      { telegraph: 0.5, action: { type: 'teleport', summon: { kind: 'ghost', n: 1 } }, recover: 1.2 }] },
    { hpBelow: 0.5, cycle: [
      { telegraph: 0.5, action: { type: 'ring', n: 18, dmg: 75 }, recover: 0.8 },
      { telegraph: 0.8, action: { type: 'slam', r: 44, dmg: 96 }, recover: 0.4 },
      { telegraph: 0.8, action: { type: 'slam', r: 44, dmg: 96 }, recover: 0.8 },
      { telegraph: 0.5, action: { type: 'teleport', summon: { kind: 'ghost', n: 2 } }, recover: 1 }] },
  ] },
  // 검은 증류체: 가열 → 응축 → 추출 (설계 docs/superpowers/specs/2026-12-07-final-boss-design.md · 규칙 src/sim/finalBoss.js checkFinal)
  // 가열 = 바닥 화구(열 단위 예고 1.1s → 폭발)·열기 고리(도넛) / 응축 = 흘림 → 흡수(드롭 → 반대 효과) / 추출 = 뚜껑 열림 2.4s만 약점(guard), 그 사이 군주의 '증류된 기억'
  // dmg는 보정 전 상대값: tuning이 HIT_PCT.final 목표로 dmgScale을 곱한다(접촉 155가 최대 → 피격률 기준 유지)
  boss4: { name: '검은 증류체', sub: '검은 증류의 잔재', hp: 139400, spd: 44, dmg: 155, exp: 1500, gold: 400, type: 'charger', drop: 'shadow_gem', tex: 'boss_distill_final', ph: { base: 'boss3', tint: 0x6a2a8a, scale: 1.5 },
    phases: [
    { hpBelow: 1, name: 'heat', cycle: [
      { telegraph: 0, action: { type: 'chase' }, recover: 1.6 },
      { telegraph: 0.5, action: { type: 'burners', pattern: 'sweep', warn: 1.1, step: 0.3, r: 22, dmg: 130 }, recover: 2.2 },
      { telegraph: 0.9, action: { type: 'heatRing', rIn: 30, rOut: 72, dmg: 120 }, recover: 1.0 },
      { telegraph: 0, action: { type: 'chase' }, recover: 1.4 },
      { telegraph: 0.5, action: { type: 'burners', pattern: 'ring', warn: 1.1, step: 0.35, r: 22, dmg: 130 }, recover: 2.0 },
      { telegraph: 0.8, action: { type: 'heatRing', rIn: 26, rOut: 64, dmg: 120 }, recover: 1.0 }] },
    { hpBelow: 0.66, name: 'condense', cycle: [
      { telegraph: 0.6, action: { type: 'spill', n: 4 }, recover: 0.8 },
      { telegraph: 0, action: { type: 'chase' }, recover: 2.0 },
      { telegraph: 0.5, action: { type: 'drip', pattern: 'scatter', n: 5, warn: 1.0, step: 0.2, r: 18, dmg: 110 }, recover: 1.6 },
      { telegraph: 1.5, action: { type: 'absorb', dmg: 70 }, recover: 1.4 },
      { telegraph: 0.9, action: { type: 'heatRing', rIn: 30, rOut: 64, dmg: 120 }, recover: 1.0 }] },
    { hpBelow: 0.33, name: 'extract', guard: { closed: 0.2, open: 1.5 }, cycle: [
      { telegraph: 0.8, action: { type: 'lid', open: 2.4 }, recover: 0 },
      { telegraph: 0.6, action: { type: 'memory', of: 'boss1', act: { type: 'puddle', n: 3 } }, recover: 1.6 },
      { telegraph: 0, action: { type: 'chase' }, recover: 2.0 },
      { telegraph: 0.9, action: { type: 'heatRing', rIn: 30, rOut: 72, dmg: 120 }, recover: 0.9 },
      { telegraph: 0.8, action: { type: 'lid', open: 2.4 }, recover: 0 },
      { telegraph: 0.5, action: { type: 'memory', of: 'boss2', act: { type: 'shockwave', n: 10, dmg: 91 } }, recover: 1.7 },
      { telegraph: 0, action: { type: 'chase' }, recover: 2.0 },
      { telegraph: 0.4, action: { type: 'burners', pattern: 'sweep', warn: 1.0, step: 0.25, r: 22, dmg: 130 }, recover: 1.6 },
      { telegraph: 0.8, action: { type: 'lid', open: 2.4 }, recover: 0 },
      { telegraph: 0.5, action: { type: 'memory', of: 'boss3', act: { type: 'ring', n: 14, dmg: 97 } }, recover: 1.7 },
      { telegraph: 0, action: { type: 'chase' }, recover: 2.0 },
      { telegraph: 0.4, action: { type: 'drip', pattern: 'scatter', n: 4, warn: 1.0, step: 0.2, r: 18, dmg: 110 }, recover: 1.4 }] },
  ] },
};

// ---------- 맵 (maps.js) ----------
export { MAPS, THEMES } from './maps.js';

// 상인
export const SHOP = ['herb', 'water', 'glowshroom', 'hp_potion', 'mp_potion'];
// 마을 복구 투자 (docs/superpowers/specs/2026-12-07-gold-sink-design.md). 장로 오르반에게 의뢰, 모두 선택 사항
// stage = 열리는 마을 단계(story.stage), flag = state.flags 키
export const VILLAGE_INVEST = [
  { id: 'greenhouse', flag: 'invest_1', stage: 1, gold: 600, mats: { glowshroom: 10 }, name: '약초상 온실', effect: '피오나 가게에 슬라임 젤·박쥐 날개·솥 촉매가 들어온다' },
  { id: 'workshop', flag: 'invest_2', stage: 2, gold: 1500, mats: { hard_shell: 15 }, name: '공방 지붕 수리', effect: '솥에 재료 칸이 하나 늘고(촉매 자리), 물약을 끓이면 가끔 한 병이 더 나온다' },
  { id: 'bell', flag: 'invest_3', stage: 3, gold: 2500, mats: { ghost_ess: 20 }, name: '성당 종 수리', effect: '솥을 찾을 때마다 체력·마력이 가득 차고, 보스방에 들어서면 15초간 보호막이 생긴다' },
];
export const INVEST = Object.fromEntries(VILLAGE_INVEST.map((v) => [v.id, v]));
export const INVEST_SHOP = ['slime_gel', 'bat_wing', 'catalyst']; // 온실 이후 피오나 가게 추가 품목
export const WORKSHOP_BONUS_P = 0.2;   // 공방: 물약 제작 시 한 병 더 나올 확률
export const BELL_SHIELD = { dur: 15, pct: 0.2 }; // 종: 보스방 입장 보호막(초, 최대 체력 비율)
/** 피오나 가게 품목(온실 투자 반영) */
export const shopList = (s) => (s && s.flags && s.flags.invest_1 ? [...SHOP, ...INVEST_SHOP] : SHOP);
/** 회복량: 고정값과 최대치 비율 중 큰 쪽 */
export const healAmount = (it, maxHp) => Math.max(it.heal || 0, Math.round((it.healPct || 0) * maxHp));
export const manaAmount = (it, maxMp) => Math.max(it.mana || 0, Math.round((it.manaPct || 0) * maxMp));
export const SMITH_SHOP = ['moss_robe', 'wing_charm', 'ember_staff', 'shell_robe', 'mana_charm'];
export const MERCHANT_LINES = [
  ['피오나', '어머, 그 솥. 너 그 할아버지 견습생이지?', '빛버섯을 물에 담가 봐. 머리가 맑아져.'],
  ['피오나', '체력 물약, 한 번 더 끓여 본 적 있어?', '진하게 우리면 상처가 금방 닫힌대.'],
  ['피오나', '박쥐 날개 두 장이면 발이 가벼워진대.', '소문이야. 난 안 해 봤어.'],
  ['피오나', '불씨 가루는 성질이 급해.', '풀이랑 섞으면 너도 급해질걸?'],
  ['피오나', '마력 물약이 묽다고? 불씨 가루를 한 줌 넣어 봐.', '빛버섯도 하나 더. 그럼 진해져.'],
];
// 상인 대화로 얻는 힌트(레시피 id) — 대화 순서대로. 시작부터 아는 체력 물약은 제외
export const MERCHANT_HINTS = ['mp_potion', 'hp_potion2', 'wing_charm', 'rage_potion', 'mp_potion2'];
// 표지판 힌트: [맵, 표지판 번호] → 레시피
export const SIGN_HINTS = { 'forest:2': 'frost_potion', 'cathedral:0': 'light_potion', 'd2:0': 'frost_potion', 'd3:0': 'light_potion' };
// 보스 마법서가 알려주는 레시피
export const BOSS_HINTS = { boss1: ['moss_robe', 'spore_staff', 'mp_potion'], boss2: ['ember_staff', 'shell_robe', 'lava_charm', 'mana_mist', 'hp_elixir'], boss3: ['ghost_ring', 'hp_potion2', 'mana_elixir', 'mana_charm'] };

// ---------- C-3 마나 회복 규칙 ----------
// 기본 재생 = BASE + 최대 마력×RATE (+장비 mpRegen, +푸른 김 버프). 전투 이탈(IDLE초간 피격·시전 없음)이면 ×IDLE_MUL
export const MANA = { BASE: 2.2, RATE: 0.02, IDLE: 4, IDLE_MUL: 2.5, FLOW: 6, FOCUS: 0.7, CRYSTAL: 12, CRYSTAL_P: 0.05, SPRING_CD: 90, SHIELD_BACK: 0.4 };
/** 초당 마나 재생량 (순수) */
export function manaRegen(st, buffs = {}, idle = false) {
  const r = MANA.BASE + st.mp * MANA.RATE + (st.mpRegen || 0) + ((buffs.manaflow || 0) > 0 ? MANA.FLOW : 0);
  return idle ? r * MANA.IDLE_MUL : r;
}

/** 실제 마나 소모(마력 영약 focus 버프 중 ×FOCUS) */
export const mpCost = (s, sk) => Math.round((sk.mp || 0) * ((s.buffs?.focus || 0) > 0 ? MANA.FOCUS : 1));

// ---------- C-2 장로 스킬 초기화 ----------
// 대륙(지역) → 재료. 대륙마다 1개라 초기화는 최대 3회. 지역 보물상자 FORGET.chest·낚시 FORGET.fish 확률
export const FORGET = { items: { forest: 'forget_moss', volcano: 'forget_ember', cathedral: 'forget_bell' }, max: 3, chest: 0.15, fish: 0.05 };
export const REGION_OF_MAP = { forest: 'forest', d1: 'forest', d1b: 'forest', volcano: 'volcano', d2: 'volcano', d2b: 'volcano', cathedral: 'cathedral', d3: 'cathedral', d3b: 'cathedral', distillery: 'distillery' };
// 퍼즐 보상 힌트
export const PUZZLE_HINTS = { d1: 'mp_potion', d2: 'ember_staff', d3: 'ghost_ring' };
// 레벨 마일스톤이 주는 레시피 힌트(스킬 결정) — 정본은 src/sim/skillTier.js LEVEL_REWARDS. 표시·검사용 사본
export const LEVEL_HINTS = { 10: 'crystal_1', 30: 'crystal_2', 50: 'crystal_3' };
