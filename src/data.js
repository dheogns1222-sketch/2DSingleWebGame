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
];
export const recipeKey = (arr) => [...arr].sort().join('+');
export const RECIPE_BY_KEY = Object.fromEntries(RECIPES.map((r) => [recipeKey(r.in), r]));

// ---------- 스킬 ----------
export const SKILLS = {
  ember:  { name: '불씨탄', mp: 6,  cd: 0.55, mult: 2.2, color: '#ff8c42', desc: '터지는 불씨를 쏜다.' },
  frost:  { name: '서리 고리', mp: 14, cd: 4, mult: 1.4, color: '#9ee7ff', desc: '주변 적에게 피해를 주고 느리게 한다.' },
  wind:   { name: '바람 걸음', mp: 8,  cd: 1.8, mult: 0, color: '#d5f5e3', desc: '짧게 돌진한다. 그동안 무적.' },
  spore:  { name: '포자 폭발', mp: 20, cd: 6, mult: 2.6, color: '#c39bd3', desc: '넓은 범위에 독 포자를 터뜨린다.', from: 'boss1' },
  lava:   { name: '용암 기둥', mp: 18, cd: 3, mult: 4.2, color: '#ff5733', desc: '가장 가까운 적 아래에서 용암이 솟는다.', from: 'boss2' },
  chain:  { name: '그림자 사슬', mp: 22, cd: 5, mult: 2.0, color: '#8e44ad', desc: '가까운 적 다섯을 사슬로 꿰뚫는다.', from: 'boss3' },
};
export const START_SKILLS = ['ember', 'frost', 'wind'];

// ---------- 적 ----------
export const ENEMIES = {
  slime:  { name: '슬라임', hp: 16, spd: 36, dmg: 6,  exp: 4,  gold: [0, 2], drop: ['slime_gel', 0.55] },
  bat:    { name: '동굴 박쥐', hp: 11, spd: 64, dmg: 5,  exp: 4,  gold: [0, 2], drop: ['bat_wing', 0.5], flyer: true },
  shroom: { name: '독버섯', hp: 26, spd: 32, dmg: 8,  exp: 7,  gold: [1, 3], drop: ['glowshroom', 0.55] },
  imp:    { name: '불꽃 임프', hp: 34, spd: 52, dmg: 10, exp: 11, gold: [2, 5], drop: ['ember_dust', 0.55], ranged: true },
  beetle: { name: '바위 딱정벌레', hp: 70, spd: 28, dmg: 14, exp: 15, gold: [3, 6], drop: ['hard_shell', 0.55] },
  ghost:  { name: '성당 유령', hp: 52, spd: 56, dmg: 15, exp: 19, gold: [4, 8], drop: ['ghost_ess', 0.5], flyer: true },
};
export const BOSSES = {
  boss1: { name: '포자 군주', hp: 420, spd: 26, dmg: 14, exp: 80,  type: 'summoner', drop: 'spore_core', skill: 'spore', tex: 'boss1' },
  boss2: { name: '용암 골렘', hp: 900, spd: 40, dmg: 22, exp: 160, type: 'charger',  drop: 'lava_heart', skill: 'lava',  tex: 'boss2' },
  boss3: { name: '그림자 사제', hp: 1400, spd: 48, dmg: 20, exp: 0,  type: 'caster',   drop: 'shadow_gem', skill: 'chain', tex: 'boss3' },
};

// ---------- 맵 ----------
// # 벽  . 바닥  , 길  ~ 위험지형(물/용암)  h 집벽
// P 시작  F/T 출구  1~3 던전 입구  C 솥  M 상인  B 침대  N 표지판  W 물 채집  H 풀 채집
// E 적 출현점  K 보스  X 퍼즐 장치  R 막힌 바위  G 봉인문
export const MAPS = {
  town: {
    name: '에버브루 마을', theme: 'town', safe: true, music: 'town',
    grid: [
      '##############################',
      '#............................#',
      '#..hhhh..............hhhh....#',
      '#..hhhh......,,,.....hhhh....#',
      '#...B,.......,C,......M,.....#',
      '#....,,,,,,,,,,,,,,,,,,,.....#',
      '#.............,..............#',
      '#.....N.......,.......~~~....#',
      '#.............,.......~~~W...#',
      '#.............P.......~~~....#',
      '#.............,..............#',
      '#..H..........,..........H...#',
      '#.............,..............#',
      '##############F###############',
    ],
    signs: [['마을 게시판', '"마계 3군주의 땅에 들어가는 자, 연금술 없이는 돌아오지 못하리."', '아래쪽 길로 나가면 들판이다.']],
    links: { F: { to: 'field', at: 'T' } },
  },
  field: {
    name: '바람결 들판', theme: 'field', enemies: ['slime', 'bat'], cap: 9, spawnEvery: 3.2,
    grid: [
      '################################################',
      '#......................T.......................#',
      '#...H..................,.............H.........#',
      '#......................,.......................#',
      '#..~~~~................,.........E.............#',
      '#..~~~~W...............,.......................#',
      '#..~~~~.......E........,,,,,,,,,,,,,,,,,,,.....#',
      '#......................,..................,....#',
      '#...1,,,,,,,,,,,,,,,,,,,..........N.......,....#',
      '#......................,..................,....#',
      '#............H.........,.....E............2....#',
      '#......................,.......................#',
      '#.......E..............,.......................#',
      '#......................,...........H...........#',
      '#......................,.......................#',
      '#........N.............,.......................#',
      '#......................3.......................#',
      '#..............................................#',
      '################################################',
    ],
    signs: [
      ['낡은 비석', '"잿불 광산은 이끼 동굴의 군주가 쓰러져야 열린다."', '...비석 아래 누군가 적어 두었다: "물과 젤, 그리고 날개. 차가운 것들끼리 섞으면 얼음이 된다."'],
      ['여행자의 쪽지', '"그림자 성당은 너무 어두워. 빛버섯에 불씨를 더하고 물로 달래면 빛이 된다던데..."'],
    ],
    links: { T: { to: 'town', at: 'F' }, 1: { to: 'd1', at: 'P' }, 2: { to: 'd2', at: 'P', need: 'boss1' }, 3: { to: 'd3', at: 'P', need: 'boss2' } },
  },
  d1: {
    name: '이끼 동굴', theme: 'cave', enemies: ['slime', 'shroom', 'bat'], cap: 16, spawnEvery: 2.2, boss: 'boss1',
    grid: [
      '########################################',
      '#F.....#...............#...............#',
      '#......#.......E.......#.......N.......#',
      '#..P...................................#',
      '#......#...............#..X....X....X..#',
      '#......#.......E.......#...............#',
      '###.####...............#...............#',
      '#......#########.#######...............#',
      '#..H...#...............#######GG########',
      '#......#.......E.......#...............#',
      '#...E..................#...............#',
      '#......#.......H.......#.......K.......#',
      '#......#...............#...............#',
      '#......#.......E.......#...............#',
      '########################################',
    ],
    signs: [['이끼 낀 비석', '"군주의 문을 열려면 꽃에 불을 밝혀라."', '"붉은 꽃 다음에 푸른 꽃, 마지막은 노란 꽃."']],
    puzzle: { type: 'flowers', order: [0, 2, 1] }, // X 순서: 왼→오 = 붉은, 노란, 푸른
    links: { F: { to: 'field', at: '1' } },
  },
  d2: {
    name: '잿불 광산', theme: 'mine', enemies: ['imp', 'beetle', 'bat'], cap: 16, spawnEvery: 2.2, boss: 'boss2',
    grid: [
      '########################################',
      '#F......~~~~...........#...............#',
      '#.......~~~~.....E.....#.......E.......#',
      '#..P...................R...............#',
      '#.......~~~~.......N...#...............#',
      '#..H....~~~~.....E.....#.....~~~~......#',
      '#......................#.....~~~~..E...#',
      '##############################..########',
      '#......~~..............~~.............#',
      '#......~~.....................E.......#',
      '#.....................................#',
      '#...................K.................#',
      '#......~~..............~~.............#',
      '#......~~..............~~.............#',
      '########################################',
    ],
    signs: [['광부의 경고문', '"용암에 달궈진 바위가 길을 막았다. 부수려 하지 마라."', '"얼려서 쪼개면 된다. 서리 물약 하나면 충분하지."']],
    puzzle: { type: 'rock' },
    links: { F: { to: 'field', at: '2' } },
  },
  d3: {
    name: '그림자 성당', theme: 'church', enemies: ['ghost', 'bat'], cap: 18, spawnEvery: 2.0, boss: 'boss3', dark: true,
    grid: [
      '########################################',
      '#F.....#...............................#',
      '#......#.....E.............E...........#',
      '#..P...........X...............X.......#',
      '#......#...............N...............#',
      '#..H...#.....E.............E...........#',
      '#......#.......X...............X.......#',
      '#......#...............................#',
      '###################GG###################',
      '#......................................#',
      '#..........E.................E.........#',
      '#..................K...................#',
      '#......................................#',
      '#......................................#',
      '########################################',
    ],
    signs: [['무너진 제단', '"네 개의 빛 결정이 깨어나면 사제의 문이 열린다."', '"어둠 속에서는 결정이 보이지 않는다. 빛을 마셔라."']],
    puzzle: { type: 'crystals' },
    links: { F: { to: 'field', at: '3' } },
  },
};

export const THEMES = {
  town:   { floor: 0, path: 12, wall: 2, hazard: 3, house: 11 },
  field:  { floor: 0, path: 1, wall: 2, hazard: 3, house: 11 },
  cave:   { floor: 4, path: 4, wall: 5, hazard: 3, house: 5 },
  mine:   { floor: 7, path: 7, wall: 8, hazard: 6, house: 8 },
  church: { floor: 9, path: 9, wall: 10, hazard: 3, house: 10 },
};

// 상인
export const SHOP = ['herb', 'water', 'glowshroom', 'hp_potion', 'mp_potion'];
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
