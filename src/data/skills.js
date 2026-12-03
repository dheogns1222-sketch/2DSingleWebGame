// 스킬 데이터 (Phase 4) — 핵심 14종 + 귀환(시스템)
// levels[i]는 '이전 레벨 위에 덮어쓰는 차이값'. resolveSkill(src/sim/skillLevels.js)이 L1부터 누적 병합한다.
// 규칙: Lv2·Lv4 = 형태 변화(투사체·연쇄·장판·2차 효과), Lv3 = 수치, Lv5 = 각성(awaken).
// 엔진 필드: mp cd mult shots speed radius pierce slow heal buff dur mode interval range explode strike chain status max freeze channel follow fx trigger
// 신규 형태 필드(Task 2 엔진이 해석): waves(같은 폭발 n회) shards(적중 시 파편 n개) linger(남는 장판 초) regen(지속 회복 초)
//   absorb(방패 흡수량) reflect(되돌림 비율 / 탄 반사) shatter(정지 해제 시 파쇄 피해)

// type: auto(자동 타겟) | instant(즉발) | install(설치) | mine(매설)
export const SKILL_TYPES = {
  auto: { name: '자동 타겟', color: '#ff8c42', desc: '사거리 안 가장 가까운 적을 스스로 쫓는다' },
  instant: { name: '즉발', color: '#9ee7ff', desc: '누르는 즉시 내 주변에 발동' },
  install: { name: '설치', color: '#ffb347', desc: '바닥에 놓으면 일정 시간 스스로 공격' },
  mine: { name: '매설', color: '#c39bd3', desc: '묻어 두면 적이 밟을 때 터진다' },
  passive: { name: '패시브', color: '#5ee6d0', desc: '슬롯 없이 항상 켜져 있다' },
};
// 획득 경로: start(기본) | level(레벨 해금) | boss(군주 마법서) | system(전용 키)
export const SKILL_SOURCES = { start: '기본 마법', level: '레벨 해금', boss: '군주의 마법서', system: '전용 키', quest: '퀘스트 보상' };

// 레벨 공통 외형 단계(스펙 §9). 스킬별 pal(2색)은 Lv3부터 vis.palette로 들어간다
export const VIS_STEPS = [
  { scale: 1 },
  { scale: 1.1, trail: true },
  { scale: 1.25 },
  { shake: 0.004 },
  { scale: 1.45, hitstop: 50, awaken: true },
];

export const SKILLS = {
  // ── 기본 마법 (4)
  ember: { name: '불씨탄', type: 'auto', src: 'start', icon: 'icon_ember', color: '#ff8c42', pal: ['#ff8c42', '#ffe08a'], desc: '유도 불씨. 맞으면 작은 폭발.',
    levels: [
      { mp: 6, cd: 0.6, mult: 1.6, range: 220, shots: 2, speed: 190, radius: 22, note: '유도 불씨 2발, 반경 22 폭발' },
      { shots: 3, note: '불씨 3발 + 잔상 꼬리' },
      { mult: 2.0, speed: 220, note: '위력 1.6→2.0, 탄속 증가' },
      { radius: 32, shards: 3, note: '폭발 반경 32 + 불똥 파편 3개' },
      { shots: 5, mult: 2.4, radius: 40, mp: 8, note: '각성: 불씨 5발·반경 40 화염 폭발' },
    ] },
  frost: { name: '서리 고리', type: 'instant', src: 'start', icon: 'icon_frost', color: '#9ee7ff', pal: ['#9ee7ff', '#ffffff'], desc: '내 주변에 냉기 피해 + 둔화.',
    levels: [
      { mp: 14, cd: 4, mult: 1.4, radius: 80, slow: 2.5, fx: 'frostNova', note: '반경 80 피해 + 2.5초 둔화' },
      { waves: 2, note: '냉기 고리가 두 번 퍼진다' },
      { mult: 1.8, slow: 3.2, note: '위력 1.4→1.8, 둔화 3.2초' },
      { radius: 104, linger: 3, note: '반경 104 + 3초 서리 장판' },
      { waves: 3, mult: 2.2, radius: 120, mp: 18, note: '각성: 3중 고리·반경 120 혹한' },
    ] },
  // 바람 걸음(대시) 자리를 대신하는 새 공격 스킬. 대시는 Shift 기본 능력(Task 3)
  wind_blade: { name: '바람 칼날', type: 'auto', src: 'start', icon: 'icon_wind', color: '#a3e4d7', pal: ['#a3e4d7', '#ffffff'], desc: '적을 꿰뚫는 빠른 바람 칼날.',
    levels: [
      { mp: 7, cd: 1.0, mult: 1.8, range: 200, shots: 1, speed: 320, radius: 0, pierce: true, note: '관통 칼날 1발' },
      { shots: 2, note: '칼날 2발 부채꼴' },
      { mult: 2.3, speed: 360, note: '위력 1.8→2.3, 탄속 증가' },
      { shots: 3, waves: 2, note: '칼날 3발을 두 번 연속 발사' },
      { shots: 5, mult: 2.8, slow: 1, mp: 10, note: '각성: 칼날 5발 폭풍, 맞으면 1초 둔화' },
    ] },
  brazier: { name: '연금 화로', type: 'install', src: 'start', icon: 'icon_brazier', color: '#ffb347', pal: ['#ffb347', '#ff5733'], desc: '근처 적을 자동 사격하는 화로.',
    levels: [
      { mp: 16, cd: 8, mult: 0.9, range: 140, radius: 90, dur: 7, mode: 'turret', interval: 0.55, note: '7초간 반경 90 자동 사격' },
      { explode: 18, note: '탄이 폭발탄으로 바뀜(반경 18)' },
      { mult: 1.2, dur: 9, note: '위력 0.9→1.2, 지속 9초' },
      { shots: 2, radius: 120, note: '한 번에 2발, 사격 반경 120' },
      { mult: 1.5, explode: 30, dur: 12, mp: 22, note: '각성: 12초·폭발 반경 30 연금 포대' },
    ] },
  // ── 레벨 해금 (7)
  ice_shard: { name: '얼음 화살', type: 'auto', src: 'level', lv: 2, icon: 'icon_ice_shard', color: '#7fc8ff', pal: ['#7fc8ff', '#e8f8ff'], desc: '적을 꿰뚫는 유도 얼음 화살.',
    levels: [
      { mp: 8, cd: 1.2, mult: 2.6, range: 240, shots: 1, speed: 260, radius: 0, slow: 1.5, pierce: true, note: '관통 화살 1발, 1.5초 둔화' },
      { shots: 2, note: '화살 2발' },
      { mult: 3.2, slow: 2, note: '위력 2.6→3.2, 둔화 2초' },
      { shards: 3, note: '적중 시 얼음 파편 3개로 쪼개짐' },
      { shots: 3, mult: 3.8, slow: 3, mp: 11, note: '각성: 화살 3발·3초 둔화' },
    ] },
  heal_mist: { name: '치유의 김', type: 'instant', src: 'level', lv: 3, icon: 'icon_heal_mist', color: '#7bd389', pal: ['#7bd389', '#eafaf1'], desc: '체력을 즉시 회복.',
    levels: [
      { mp: 20, cd: 12, mult: 0, heal: 0.3, note: '최대 체력 30% 회복' },
      { regen: 4, note: '이후 4초간 지속 회복' },
      { heal: 0.38, cd: 10, note: '회복 30→38%, 재사용 10초' },
      { absorb: 30, note: '회복과 함께 방패 30' },
      { heal: 0.5, regen: 6, mp: 24, note: '각성: 50% 회복 + 6초 재생' },
    ] },
  shock_trap: { name: '번개 덫', type: 'mine', src: 'level', lv: 5, icon: 'icon_shock_trap', color: '#f7dc6f', pal: ['#f7dc6f', '#ffffff'], desc: '밟으면 번개 폭발 + 기절.',
    levels: [
      { mp: 10, cd: 2, mult: 2.4, radius: 54, trigger: 16, max: 3, status: 'stun', note: '최대 3개, 반경 54 기절' },
      { max: 4, note: '최대 4개 매설' },
      { mult: 3.0, note: '위력 2.4→3.0' },
      { chain: 3, note: '폭발 후 번개가 3명에게 튄다' },
      { radius: 72, mult: 3.6, chain: 5, mp: 13, note: '각성: 반경 72·5연쇄 뇌격' },
    ] },
  mana_shield: { name: '마력 방패', type: 'instant', src: 'level', lv: 6, icon: 'icon_mana_shield', color: '#5dade2', pal: ['#5dade2', '#d6eaf8'], desc: '받는 피해를 마력 방패가 흡수.',
    levels: [
      { mp: 25, cd: 20, mult: 0, buff: 'shield', dur: 8, absorb: 60, note: '8초간 피해 60 흡수' },
      { reflect: 0.3, note: '흡수한 피해 30%를 되돌림' },
      { absorb: 90, cd: 17, note: '흡수 60→90, 재사용 17초' },
      { radius: 80, mult: 1.5, note: '방패가 깨질 때 반경 80 폭발' },
      { absorb: 140, dur: 10, mp: 30, manaBack: 0.4, note: '각성: 흡수 140·10초 성벽, 흡수 피해 40%를 마력으로' },
    ] },
  // C-3: 체력을 마력으로 바꾸는 즉발 (레벨이 오를수록 체력 비용↓·회복↑)
  mana_cycle: { name: '마력 순환', type: 'instant', src: 'level', lv: 4, icon: 'icon_mana_cycle', color: '#5ee6d0', pal: ['#5ee6d0', '#e8fffb'], desc: '체력을 태워 마력을 되찾는다.',
    levels: [
      { mp: 0, cd: 25, mult: 0, hpCost: 0.1, mpGain: 0.35, note: '체력 10% → 마력 35%' },
      { mpGain: 0.4, note: '마력 회복 35→40%' },
      { hpCost: 0.08, cd: 22, note: '체력 비용 10→8%, 재사용 22초' },
      { mpGain: 0.48, note: '마력 회복 40→48%' },
      { hpCost: 0.06, mpGain: 0.55, cd: 18, note: '각성: 체력 6% → 마력 55%, 재사용 18초' },
    ] },
  // C-3: 기본 공격(Ctrl) 명중 시 마력 회복 — 슬롯 불필요. 퀘스트 '포자 걷어 내기' 보상
  essence: { name: '정수 흡수', type: 'passive', src: 'quest', icon: 'icon_essence', color: '#5ee6d0', pal: ['#5ee6d0', '#ffffff'], desc: '기본 공격이 맞으면 마력을 빨아들인다.',
    levels: [
      { mp: 0, cd: 1, mult: 0, mpOnHit: 2, note: '기본 공격 명중 시 마력 +2' },
      { mpOnHit: 3, note: '마력 +3' },
      { mpOnHit: 3, mpOnKill: 4, note: '처치 시 마력 +4 추가' },
      { mpOnHit: 4, note: '마력 +4' },
      { mpOnHit: 5, mpOnKill: 8, note: '각성: 명중 +5, 처치 +8' },
    ] },
  fire_ring: { name: '화염 고리', type: 'instant', src: 'level', lv: 7, icon: 'icon_fire_ring', color: '#ff6f3c', pal: ['#ff6f3c', '#ffd54f'], desc: '내 주변을 불태우는 큰 폭발.',
    levels: [
      { mp: 24, cd: 7, mult: 3.2, radius: 96, fx: 'bigBoom', note: '반경 96 대폭발' },
      { waves: 2, note: '폭발이 두 번 일어남' },
      { mult: 4.0, note: '위력 3.2→4.0' },
      { linger: 3, note: '3초간 불타는 장판을 남김' },
      { radius: 130, mult: 4.6, mp: 30, note: '각성: 반경 130 업화' },
    ] },
  meteor: { name: '유성 낙하', type: 'auto', src: 'level', lv: 9, icon: 'icon_meteor', color: '#e74c3c', pal: ['#e74c3c', '#f5b041'], desc: '가까운 적 위치에 유성 낙하.',
    levels: [
      { mp: 32, cd: 9, mult: 6, range: 240, strike: 0.7, radius: 60, note: '0.7초 뒤 반경 60 유성' },
      { shots: 2, note: '유성 2개' },
      { mult: 7.5, note: '위력 6→7.5' },
      { linger: 3, note: '낙하 지점에 3초 용암 웅덩이' },
      { shots: 3, radius: 80, mult: 8.5, mp: 38, note: '각성: 유성 3개·반경 80' },
    ] },
  time_stop: { name: '시간 정지', type: 'instant', src: 'level', lv: 10, icon: 'icon_time_stop', color: '#a569bd', pal: ['#a569bd', '#e8daef'], desc: '주변의 적과 적 탄환을 멈춘다.',
    levels: [
      { mp: 40, cd: 30, mult: 0, radius: 160, freeze: 3, note: '반경 160, 3초 정지' },
      { reflect: 1, note: '멈춘 적 탄환이 풀릴 때 적에게 되돌아감' },
      { freeze: 4, cd: 26, note: '정지 3→4초, 재사용 26초' },
      { shatter: true, mult: 1.5, note: '정지가 풀릴 때 파쇄 피해' },
      { radius: 220, freeze: 5, mult: 2.2, mp: 46, note: '각성: 반경 220·5초 정지' },
    ] },
  // ── 군주의 마법서 (3)
  spore: { name: '포자 지뢰', type: 'mine', src: 'boss', from: 'boss1', icon: 'icon_spore', color: '#c39bd3', pal: ['#c39bd3', '#58d68d'], desc: '밟으면 독 폭발.',
    levels: [
      { mp: 12, cd: 1.5, mult: 3.0, radius: 64, trigger: 16, max: 3, status: 'poison', note: '최대 3개, 반경 64 독 폭발' },
      { max: 4, note: '최대 4개 매설' },
      { mult: 3.8, note: '위력 3.0→3.8' },
      { linger: 4, note: '폭발 자리에 4초 독 웅덩이' },
      { radius: 84, mult: 4.4, max: 5, mp: 15, note: '각성: 반경 84·최대 5개 역병' },
    ] },
  lava: { name: '용암 기둥', type: 'install', src: 'boss', from: 'boss2', icon: 'icon_lava', color: '#ff5733', pal: ['#ff5733', '#ffc300'], desc: '대상 발밑에 용암이 분출.',
    levels: [
      { mp: 18, cd: 5, mult: 1.5, range: 200, radius: 36, dur: 4, mode: 'pulse', interval: 0.5, fx: 'flamePillar', note: '4초간 0.5초마다 분출' },
      { shots: 2, note: '기둥 2개(두 번째 적 발밑)' },
      { mult: 1.9, dur: 5, note: '위력 1.5→1.9, 지속 5초' },
      { shards: 4, note: '분출마다 용암 파편 4개' },
      { radius: 52, mult: 2.4, dur: 6, mp: 22, note: '각성: 반경 52·6초 화산' },
    ] },
  chain: { name: '그림자 사슬', type: 'auto', src: 'boss', from: 'boss3', icon: 'icon_chain', color: '#8e44ad', pal: ['#8e44ad', '#d2b4de'], desc: '적을 잇달아 꿰뚫고 둔화.',
    levels: [
      { mp: 22, cd: 5, mult: 2.2, range: 160, chain: 5, note: '최대 5명 연쇄' },
      { chain: 7, note: '연쇄 7명' },
      { mult: 2.8, note: '위력 2.2→2.8' },
      { status: 'stun', note: '사슬에 묶인 적 기절' },
      { chain: 10, mult: 3.3, mp: 28, note: '각성: 10명 연쇄 그림자 감옥' },
    ] },
  // ── 전용 키 (레벨 없음)
  recall: { name: '마을 귀환', type: 'instant', src: 'system', icon: 'icon_recall', color: '#5dade2', desc: 'B키. 1.2초 집중 후 에버브루 마을로 귀환. 보스전·이동 중에는 취소.',
    levels: [{ mp: 0, cd: 20, mult: 0, channel: 1.2, note: '1.2초 집중 후 귀환' }] },
};

export const START_SKILLS = ['ember', 'frost', 'wind_blade', 'brazier'];
// 필드 보스 보상 → 장비(아이템 정의는 Task 3)
export const MINI_REWARD = { alpha_wolf: 'boots_wind', king_slime: 'boots_flame', knight: 'boots_shadow', mimic: 'charm_gold' };
// 구 스킬 id → 새 id(null = 제거, 해금이 무료였으므로 잃는 포인트 없음). 마이그레이션 전용
export const SKILL_RENAME = {
  wind: 'wind_blade', golem: 'brazier', poison_pool: 'spore',
  sprint: null, slime_mine: null, spirit: null, gold_bomb: null, rune_circle: null, blessing: null,
};
