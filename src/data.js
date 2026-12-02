// 게임 데이터: 아이템·레시피·적·스킬·맵. 수치 조정은 여기서.

export const TILE = 16;
export const VIEW_W = 480, VIEW_H = 270;

export const PLAYER_BASE = { hp: 100, mp: 50, atk: 10, def: 2, spd: 92 };
export const LEVEL_GAIN = { hp: 12, mp: 6, atk: 2, def: 1 };
export const expToNext = (lv) => Math.round(18 * Math.pow(lv, 1.55));
export const slotsForLevel = (lv) => (lv >= 4 ? 4 : 3);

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
  fish_carp:   { name: '붕어', kind: 'mat', price: 8, color: '#f39c12', desc: '들판 물가 어디서나 잡힌다.' },
  fish_silver: { name: '은빛 송어', kind: 'mat', price: 25, color: '#d5dbdb', desc: '맑은 호수에서만 가끔 문다.' },
  fish_gold:   { name: '황금 잉어', kind: 'mat', price: 120, color: '#f1c40f', desc: '전설의 물고기. 호수의 축복.' },
  rod:         { name: '낚싯대', kind: 'key', price: 0, color: '#a0785a', desc: '물가에서 Space로 낚시.' },
  fish_soup:   { name: '생선 수프', kind: 'potion', price: 45, color: '#e59866', heal: 80, mana: 20, desc: '체력 80·마력 20 회복.' },
  silver_tonic:{ name: '은빛 강장제', kind: 'potion', price: 60, color: '#aed6f1', mana: 80, desc: '마력 80 회복.' },
  gold_elixir: { name: '황금 영약', kind: 'potion', price: 300, color: '#f7dc6f', exp: 250, desc: '마시면 경험치 250.' },

  hp_potion:   { name: '체력 물약', kind: 'potion', price: 20, color: '#e74c3c', heal: 40, desc: '체력 40 회복.' },
  mp_potion:   { name: '마력 물약', kind: 'potion', price: 22, color: '#3498db', mana: 30, desc: '마력 30 회복.' },
  hp_potion2:  { name: '고급 체력 물약', kind: 'potion', price: 55, color: '#ff2d55', heal: 110, desc: '체력 110 회복.' },
  rage_potion: { name: '분노 물약', kind: 'potion', price: 40, color: '#ff8c00', buff: 'rage', dur: 45, desc: '45초간 공격 +50%.' },
  light_potion:{ name: '빛의 물약', kind: 'potion', price: 45, color: '#fff3a0', buff: 'light', dur: 120, desc: '120초간 어둠을 밝힌다.' },
  frost_potion:{ name: '서리 물약', kind: 'key', price: 40, color: '#a8e6ff', desc: '무엇이든 얼린다. 뜨거운 바위도.' },

  moss_robe:   { name: '이끼 로브', kind: 'equip', slot: 'robe', price: 50, color: '#58d68d', stats: { def: 3, hp: 15 }, desc: '방어 +3, 체력 +15' },
  shell_robe:  { name: '껍질 로브', kind: 'equip', slot: 'robe', price: 120, color: '#c49a6c', stats: { def: 7, hp: 30 }, desc: '방어 +7, 체력 +30' },
  ember_staff: { name: '불씨 지팡이', kind: 'equip', slot: 'staff', price: 90, color: '#ff7f50', stats: { atk: 5 }, desc: '공격 +5' },
  spore_staff: { name: '포자 지팡이', kind: 'equip', slot: 'staff', price: 160, color: '#c39bd3', stats: { atk: 9, mp: 15 }, desc: '공격 +9, 마력 +15' },
  wing_charm:  { name: '날개 부적', kind: 'equip', slot: 'charm', price: 45, color: '#b39ddb', stats: { spd: 14 }, desc: '이동 속도 +14' },
  ghost_ring:  { name: '유령 반지', kind: 'equip', slot: 'charm', price: 110, color: '#d6eaf8', stats: { mp: 35, atk: 2 }, desc: '마력 +35, 공격 +2' },
  lava_charm:  { name: '용암 부적', kind: 'equip', slot: 'charm', price: 200, color: '#ff6f3c', stats: { atk: 6, def: 3 }, desc: '공격 +6, 방어 +3' },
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
];
export const recipeKey = (arr) => [...arr].sort().join('+');
export const RECIPE_BY_KEY = Object.fromEntries(RECIPES.map((r) => [recipeKey(r.in), r]));

// ---------- 스킬 ----------
// type: auto(자동 타겟) | instant(즉발) | install(설치) | mine(매설)
export const SKILL_TYPES = {
  auto: { name: '자동 타겟', color: '#ff8c42', desc: '사거리 안 가장 가까운 적을 스스로 쫓는다' },
  instant: { name: '즉발', color: '#9ee7ff', desc: '누르는 즉시 내 주변에 발동' },
  install: { name: '설치', color: '#ffb347', desc: '바닥에 놓으면 일정 시간 스스로 공격' },
  mine: { name: '매설', color: '#c39bd3', desc: '묻어 두면 적이 밟을 때 터진다' },
};
export const SKILLS = {
  ember:   { name: '불씨탄', type: 'auto', mp: 6, cd: 0.6, mult: 1.6, range: 220, radius: 20, color: '#ff8c42', desc: '유도 불씨 두 발. 맞으면 반경 20 폭발.' },
  frost:   { name: '서리 고리', type: 'instant', mp: 14, cd: 4, mult: 1.4, radius: 56, color: '#9ee7ff', desc: '내 주변 반경 56에 피해 + 2.5초 둔화.' },
  wind:    { name: '바람 걸음', type: 'instant', mp: 8, cd: 1.8, mult: 0, color: '#d5f5e3', desc: '바라보는 방향으로 돌진. 도중 무적.' },
  brazier: { name: '연금 화로', type: 'install', mp: 16, cd: 8, mult: 0.9, range: 140, radius: 90, dur: 7, turret: true, color: '#ffb347', desc: '7초간 반경 90 안의 적을 자동 사격하는 화로 설치.' },
  spore:   { name: '포자 지뢰', type: 'mine', mp: 12, cd: 1.5, mult: 3.0, radius: 64, trigger: 16, max: 3, color: '#c39bd3', desc: '최대 3개 매설. 밟으면 반경 64 독 폭발.', from: 'boss1' },
  lava:    { name: '용암 기둥', type: 'install', mp: 18, cd: 5, mult: 4.2, range: 200, radius: 36, dur: 4, color: '#ff5733', desc: '대상 발밑에 4초간 0.5초마다 분출하는 용암 기둥(반경 36).', from: 'boss2' },
  chain:   { name: '그림자 사슬', type: 'auto', mp: 22, cd: 5, mult: 2.2, range: 160, color: '#8e44ad', desc: '가까운 적부터 최대 5명을 잇달아 꿰뚫고 둔화.', from: 'boss3' },
};
export const START_SKILLS = ['ember', 'frost', 'wind', 'brazier'];

// ---------- 적 ----------
export const ENEMIES = {
  slime:  { name: '슬라임', hp: 16, spd: 36, dmg: 6,  exp: 4,  gold: [0, 2], drop: ['slime_gel', 0.55] },
  bat:    { name: '동굴 박쥐', hp: 11, spd: 64, dmg: 5,  exp: 4,  gold: [0, 2], drop: ['bat_wing', 0.5], flyer: true },
  shroom: { name: '독버섯', hp: 26, spd: 32, dmg: 8,  exp: 7,  gold: [1, 3], drop: ['glowshroom', 0.55] },
  imp:    { name: '불꽃 임프', hp: 34, spd: 52, dmg: 10, exp: 11, gold: [2, 5], drop: ['ember_dust', 0.55], ranged: true },
  beetle: { name: '바위 딱정벌레', hp: 70, spd: 28, dmg: 14, exp: 15, gold: [3, 6], drop: ['hard_shell', 0.55] },
  ghost:  { name: '성당 유령', hp: 52, spd: 56, dmg: 15, exp: 19, gold: [4, 8], drop: ['ghost_ess', 0.5], flyer: true },
  wolf:     { name: '숲 늑대', hp: 24, spd: 78, dmg: 8, exp: 7, gold: [1, 3], drop: ['hard_shell', 0.3] },
  toad:     { name: '독두꺼비', hp: 30, spd: 30, dmg: 9, exp: 8, gold: [1, 3], drop: ['slime_gel', 0.5], ranged: true },
  skeleton: { name: '해골 궁수', hp: 34, spd: 40, dmg: 11, exp: 11, gold: [2, 5], drop: ['ghost_ess', 0.3], ranged: true },
  crab:     { name: '모래 게', hp: 60, spd: 34, dmg: 12, exp: 12, gold: [2, 5], drop: ['hard_shell', 0.5] },
  wisp:     { name: '도깨비불', hp: 22, spd: 60, dmg: 9, exp: 9, gold: [1, 4], drop: ['ember_dust', 0.45], flyer: true },
  mudgolem: { name: '진흙 골렘', hp: 90, spd: 24, dmg: 16, exp: 18, gold: [3, 7], drop: ['hard_shell', 0.6] },
  vine:     { name: '가시 덩굴', hp: 40, spd: 22, dmg: 10, exp: 9, gold: [1, 3], drop: ['herb', 0.7] },
  bandit:   { name: '고블린 도적', hp: 38, spd: 58, dmg: 12, exp: 12, gold: [6, 14], drop: ['ember_dust', 0.3] },
  // 필드 보스(엘리트)
  king_slime: { name: '킹 슬라임', hp: 380, spd: 30, dmg: 16, exp: 90, gold: [40, 70], drop: ['slime_gel', 1], mini: true },
  alpha_wolf: { name: '흉터 늑대왕', hp: 320, spd: 84, dmg: 15, exp: 90, gold: [40, 70], drop: ['hard_shell', 1], mini: true },
  knight:     { name: '저주받은 갑옷', hp: 520, spd: 34, dmg: 20, exp: 130, gold: [60, 90], drop: ['ghost_ess', 1], mini: true },
  mimic:      { name: '미믹', hp: 260, spd: 60, dmg: 18, exp: 110, gold: [120, 200], drop: ['glowshroom', 1], mini: true },
};
export const BOSSES = {
  boss1: { name: '포자 군주', hp: 420, spd: 26, dmg: 14, exp: 80,  type: 'summoner', drop: 'spore_core', skill: 'spore', tex: 'boss1' },
  boss2: { name: '용암 골렘', hp: 900, spd: 40, dmg: 22, exp: 160, type: 'charger',  drop: 'lava_heart', skill: 'lava',  tex: 'boss2' },
  boss3: { name: '그림자 사제', hp: 1400, spd: 48, dmg: 20, exp: 0,  type: 'caster',   drop: 'shadow_gem', skill: 'chain', tex: 'boss3' },
};

// ---------- 맵 (maps.js) ----------
export { MAPS, THEMES } from './maps.js';

// 상인
export const SHOP = ['herb', 'water', 'glowshroom', 'hp_potion', 'mp_potion'];
export const SMITH_SHOP = ['moss_robe', 'wing_charm', 'ember_staff', 'shell_robe'];
export const MERCHANT_LINES = [
  ['피오나', '어머, 뭉치를 데리고 다니는 걸 보니 그 할아버지 제자구나?', '재료는 내가 팔고, 네가 주운 건 반값에 사 줄게.'],
  ['피오나', '들풀이랑 맑은 물. 이 두 개만 솥에 넣어도 체력 물약이 된단다.'],
  ['피오나', '박쥐 날개 두 장을 겹치면 몸이 가벼워지는 부적이 된다던데... 소문이야.'],
  ['피오나', '불씨 가루에 들풀을 섞으면 화가 치밀어 오르는 물약이 된대. 조심해.'],
];
// 상인 대화로 얻는 힌트(레시피 id) — 대화 순서대로
export const MERCHANT_HINTS = ['hp_potion', 'hp_potion', 'wing_charm', 'rage_potion'];
// 표지판 힌트: [맵, 표지판 번호] → 레시피
export const SIGN_HINTS = { 'field:0': 'frost_potion', 'field:1': 'light_potion', 'd2:0': 'frost_potion', 'd3:0': 'light_potion' };
// 보스 마법서가 알려주는 레시피
export const BOSS_HINTS = { boss1: ['moss_robe', 'spore_staff', 'mp_potion'], boss2: ['ember_staff', 'shell_robe', 'lava_charm'], boss3: ['ghost_ring', 'hp_potion2'] };
// 퍼즐 보상 힌트
export const PUZZLE_HINTS = { d1: 'mp_potion', d2: 'ember_staff', d3: 'ghost_ring' };
