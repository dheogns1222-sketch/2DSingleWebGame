// 스킬 데이터 (Phase 4) — 핵심 14종 + 귀환(시스템)
// levels[i]는 '이전 레벨 위에 덮어쓰는 차이값'. resolveSkill(src/sim/skillLevels.js)이 L1부터 누적 병합한다.
// 규칙: Lv2·Lv4 = 형태 변화(투사체·연쇄·장판·2차 효과), Lv3 = 수치, Lv5 = 각성(awaken).
// 엔진 필드: mp cd mult shots speed radius pierce slow heal buff dur mode interval range explode strike chain status max freeze channel follow fx trigger
// 신규 형태 필드(Task 2 엔진이 해석): waves(같은 폭발 n회) shards(적중 시 파편 n개) linger(남는 장판 초) regen(지속 회복 초)
//   absorb(방패 흡수량) reflect(되돌림 비율 / 탄 반사) shatter(정지 해제 시 파쇄 피해)

// type: auto(자동 타겟) | instant(즉발) | install(설치) | mine(매설)
import { ELEMENTS, ASPECTS, SKILL_ELEMENT } from './elements.js';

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
  wind_blade: { name: '바람 칼날', type: 'auto', src: 'start', icon: 'icon_wind_blade', color: '#a3e4d7', pal: ['#a3e4d7', '#ffffff'], desc: '적을 꿰뚫는 빠른 바람 칼날.',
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
      { mp: 4, cd: 1.2, mult: 3.6, range: 240, shots: 1, speed: 260, radius: 0, slow: 1.5, pierce: true, note: '관통 화살 1발, 1.5초 둔화' },
      { shots: 2, note: '화살 2발' },
      { mult: 4.5, slow: 2, note: '위력 3.6→4.5, 둔화 2초' },
      { shards: 3, note: '적중 시 얼음 파편 3개로 쪼개짐' },
      { shots: 3, mult: 5.3, slow: 3, mp: 6, note: '각성: 화살 3발·3초 둔화' },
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
      { mp: 14, cd: 7, mult: 7, radius: 96, fx: 'bigBoom', note: '반경 96 대폭발' },
      { waves: 2, note: '폭발이 두 번 일어남' },
      { mult: 8.8, note: '위력 7.0→8.8' },
      { linger: 3, note: '3초간 불타는 장판을 남김' },
      { radius: 130, mult: 10.1, mp: 18, note: '각성: 반경 130 업화' },
    ] },
  meteor: { name: '유성 낙하', type: 'auto', src: 'level', lv: 9, icon: 'icon_meteor', color: '#e74c3c', pal: ['#e74c3c', '#f5b041'], desc: '가까운 적 위치에 유성 낙하.',
    levels: [
      { mp: 21, cd: 9, mult: 6, range: 240, strike: 0.7, radius: 60, note: '0.7초 뒤 반경 60 유성' },
      { shots: 2, note: '유성 2개' },
      { mult: 7.5, note: '위력 6.0→7.5' },
      { linger: 3, note: '낙하 지점에 3초 용암 웅덩이' },
      { shots: 3, radius: 80, mult: 8.5, mp: 25, note: '각성: 유성 3개·반경 80' },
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
      { mp: 6, cd: 1.5, mult: 5.4, radius: 64, trigger: 16, max: 3, status: 'poison', note: '최대 3개, 반경 64 독 폭발' },
      { max: 4, note: '최대 4개 매설' },
      { mult: 6.8, note: '위력 5.4→6.8' },
      { linger: 4, note: '폭발 자리에 4초 독 웅덩이' },
      { radius: 84, mult: 7.9, max: 5, mp: 8, note: '각성: 반경 84·최대 5개 역병' },
    ] },
  lava: { name: '용암 기둥', type: 'install', src: 'boss', from: 'boss2', icon: 'icon_lava', color: '#ff5733', pal: ['#ff5733', '#ffc300'], desc: '대상 발밑에 용암이 분출.',
    levels: [
      { mp: 16, cd: 5, mult: 1.5, range: 200, radius: 36, dur: 4, mode: 'pulse', interval: 0.5, fx: 'flamePillar', note: '4초간 0.5초마다 분출' },
      { shots: 2, note: '기둥 2개(두 번째 적 발밑)' },
      { mult: 1.9, dur: 5, note: '위력 1.5→1.9, 지속 5초' },
      { shards: 4, note: '분출마다 용암 파편 4개' },
      { radius: 52, mult: 2.4, dur: 6, mp: 20, note: '각성: 반경 52·6초 화산' },
    ] },
  chain: { name: '그림자 사슬', type: 'auto', src: 'boss', from: 'boss3', icon: 'icon_chain', color: '#8e44ad', pal: ['#8e44ad', '#d2b4de'], desc: '적을 잇달아 꿰뚫고 둔화.',
    levels: [
      { mp: 22, cd: 5, mult: 2.2, range: 160, chain: 5, note: '최대 5명 연쇄' },
      { chain: 7, note: '연쇄 7명' },
      { mult: 2.8, note: '위력 2.2→2.8' },
      { status: 'stun', note: '사슬에 묶인 적 기절' },
      { chain: 10, mult: 3.3, mp: 28, note: '각성: 10명 연쇄 그림자 감옥' },
    ] },
  // ── 스킬 트리 신규 14종 (src/data/skillTree.js 노드). 단계마다 위력·형태가 올라 투자 체감이 나도록
  // 화염 B: 서포트
  heat_veil: { name: '열기 장막', type: 'instant', src: 'tree', icon: 'icon_heat_veil', color: '#ff9a40', pal: ['#ff9a40', '#fff0b0'], desc: '뜨거운 장막을 둘러 공격·방어를 끌어올린다.',
    levels: [
      { mp: 22, cd: 24, mult: 0, buff: 'bless', buffPow: 0.2, dur: 8, note: '8초간 공격·방어 +20%' },
      { dur: 10, note: '지속 8→10초' },
      { buffPow: 0.28, note: '강화 +20→28%' },
      { veilBlast: 70, mult: 1.2, note: '두를 때 반경 70 열풍 피해' },
      { buffPow: 0.4, dur: 12, cd: 20, mp: 26, note: '각성: 12초간 +40%, 재사용 20초' },
    ] },
  // 냉기 B: CC
  ice_prison: { name: '얼음 감옥', type: 'instant', src: 'tree', icon: 'icon_ice_prison', color: '#bfefff', pal: ['#bfefff', '#ffffff'], desc: '주변 적을 얼려 잠시 묶는다.',
    levels: [
      { mp: 18, cd: 10, mult: 1.0, radius: 70, status: 'stun', fx: 'iceSpikes', note: '반경 70 피해 + 기절' },
      { radius: 84, note: '반경 70→84' },
      { mult: 1.5, cd: 8.5, note: '위력 1.0→1.5, 재사용 8.5초' },
      { slow: 3, linger: 3, note: '풀린 뒤 3초 둔화 + 서리 장판' },
      { radius: 110, mult: 2.2, waves: 2, mp: 22, note: '각성: 반경 110 이중 빙결' },
    ] },
  // 냉기 A: 딜
  ice_lance: { name: '빙창', type: 'auto', src: 'tree', icon: 'icon_ice_lance', color: '#7fd6ff', pal: ['#7fd6ff', '#e8f8ff'], desc: '거대한 얼음 창이 일직선을 꿰뚫는다.',
    levels: [
      { mp: 12, cd: 3.5, mult: 8, range: 260, shots: 1, speed: 340, radius: 0, pierce: true, slow: 2, note: '관통 빙창, 위력 8' },
      { shots: 2, note: '빙창 2개' },
      { mult: 9.9, note: '위력 8.0→9.9' },
      { shards: 4, note: '적중 시 얼음 파편 4개' },
      { shots: 3, mult: 11.8, mp: 14, note: '각성: 빙창 3개·위력 11.8' },
    ] },
  // 냉기 B(5단계): 서포트
  frost_armor: { name: '서리 갑옷', type: 'instant', src: 'tree', icon: 'icon_frost_armor', color: '#a8e6ff', pal: ['#a8e6ff', '#ffffff'], desc: '얼음 갑옷이 피해를 받아 낸다. 갑옷을 때린 적은 서리가 앉아 굼떠진다.',
    levels: [
      { mp: 26, cd: 22, mult: 0, buff: 'shield', dur: 10, absorb: 120, note: '10초간 피해 120 흡수' },
      { reflect: 0.25, note: '흡수 피해 25% 되돌림' },
      { absorb: 180, note: '흡수 120→180' },
      { radius: 90, mult: 1.8, note: '갑옷이 깨질 때 반경 90 빙결 폭발' },
      { absorb: 260, dur: 14, mp: 30, note: '각성: 흡수 260·14초' },
    ] },
  // 전격 A: 딜
  spark: { name: '번개 구슬', type: 'auto', src: 'tree', icon: 'icon_spark', color: '#ffe066', pal: ['#ffe066', '#ffffff'], desc: '통통 튀는 번개 구슬. 닿는 적마다 찌릿하게 감전된다.',
    levels: [
      { mp: 9, cd: 0.9, mult: 2.2, range: 220, shots: 2, speed: 260, radius: 18, note: '전격 구슬 2발, 반경 18' },
      { shots: 3, note: '구슬 3발' },
      { mult: 2.8, note: '위력 2.2→2.8' },
      { shards: 3, note: '적중 시 전격 파편 3개' },
      { shots: 4, mult: 3.4, radius: 28, mp: 11, note: '각성: 4발·반경 28 방전' },
    ] },
  // 전격 B: CC
  chain_stun: { name: '연쇄 뇌정', type: 'mine', src: 'tree', icon: 'icon_chain_stun', color: '#f7dc6f', pal: ['#f7dc6f', '#bfe4ff'], desc: '밟히면 번개가 연쇄로 튀며 기절시킨다.',
    levels: [
      { mp: 16, cd: 3, mult: 3.2, radius: 60, trigger: 16, max: 2, status: 'stun', chain: 3, note: '최대 2개, 3연쇄 기절' },
      { chain: 5, note: '연쇄 3→5' },
      { mult: 4.0, note: '위력 3.2→4.0' },
      { max: 3, radius: 72, note: '최대 3개·반경 72' },
      { chain: 8, mult: 4.8, mp: 19, note: '각성: 8연쇄 뇌정' },
    ] },
  // 전격 A(5단계): 딜
  thunder: { name: '낙뢰', type: 'auto', src: 'tree', icon: 'icon_thunder', color: '#fff3a0', pal: ['#fff3a0', '#9ad0ff'], desc: '하늘에서 벼락이 내리꽂힌다.',
    levels: [
      { mp: 24, cd: 8, mult: 7.5, range: 260, strike: 0.45, radius: 56, status: 'stun', note: '0.45초 뒤 반경 56 벼락 + 기절' },
      { shots: 2, note: '벼락 2줄기' },
      { mult: 9, note: '위력 7.5→9.0' },
      { linger: 2, note: '낙뢰 지점에 2초 전기 장판' },
      { shots: 3, mult: 10.5, radius: 72, mp: 28, note: '각성: 벼락 3줄기·반경 72' },
    ] },
  // 대지 B: CC
  thorn_snare: { name: '가시 덩굴', type: 'mine', src: 'tree', icon: 'icon_thorn_snare', color: '#7bd389', pal: ['#7bd389', '#d6ffb0'], desc: '밟은 적을 가시로 휘감아 묶는다.',
    levels: [
      { mp: 10, cd: 2, mult: 2.0, radius: 56, trigger: 16, max: 3, slow: 3, note: '최대 3개, 반경 56 속박(둔화 3초)' },
      { max: 4, note: '최대 4개' },
      { mult: 2.6, slow: 4, note: '위력 2.0→2.6, 속박 4초' },
      { linger: 3, note: '3초 가시 장판' },
      { radius: 76, mult: 3.2, status: 'stun', mp: 13, note: '각성: 반경 76·기절 속박' },
    ] },
  // 대지 A: 회복
  life_grove: { name: '생명의 숲', type: 'install', src: 'tree', icon: 'icon_life_grove', color: '#58d68d', pal: ['#58d68d', '#eafaf1'], desc: '치유의 나무를 심어 주변을 회복시킨다.',
    levels: [
      { mp: 26, cd: 16, mult: 0.4, range: 0, radius: 70, dur: 6, mode: 'pulse', interval: 1, heal: 0.04, note: '6초간 1초마다 체력 4% 회복' },
      { dur: 8, note: '지속 6→8초' },
      { heal: 0.055, note: '회복 4→5.5%' },
      { radius: 90, mult: 0.8, note: '반경 90·주변 적 피해' },
      { heal: 0.075, dur: 10, mp: 30, note: '각성: 10초간 7.5%씩 회복' },
    ] },
  // 대지 B(4단계): 딜
  poison_bloom: { name: '독꽃 군락', type: 'install', src: 'tree', icon: 'icon_poison_bloom', color: '#c39bd3', pal: ['#c39bd3', '#58d68d'], desc: '독꽃이 피어 주변 적을 계속 중독시킨다.',
    levels: [
      { mp: 19, cd: 7, mult: 1.6, range: 200, radius: 50, dur: 5, mode: 'pulse', interval: 0.5, status: 'poison', fx: 'sporeBurst', note: '5초간 독 분출' },
      { shots: 2, note: '꽃 2송이' },
      { mult: 2.1, dur: 6, note: '위력 1.6→2.1, 6초' },
      { shards: 3, note: '분출마다 독 파편 3개' },
      { radius: 66, mult: 2.7, dur: 7, mp: 22, note: '각성: 반경 66·7초 역병 정원' },
    ] },
  // 대지 A(5단계): 회복·서포트
  earth_ward: { name: '대지의 가호', type: 'instant', src: 'tree', icon: 'icon_earth_ward', color: '#a0785a', pal: ['#a0785a', '#7bd389'], desc: '대지가 상처를 메우고 단단한 껍질을 씌운다.',
    levels: [
      { mp: 34, cd: 30, mult: 0, heal: 0.35, regen: 5, absorb: 80, note: '체력 35% 회복 + 5초 재생 + 방패 80' },
      { absorb: 120, note: '방패 80→120' },
      { heal: 0.45, cd: 26, note: '회복 35→45%, 재사용 26초' },
      { regen: 8, note: '재생 5→8초' },
      { heal: 0.6, absorb: 200, mp: 40, note: '각성: 60% 회복 + 방패 200' },
    ] },
  // 그림자: 흡혈 딜
  soul_drain: { name: '영혼 흡수', type: 'auto', src: 'tree', icon: 'icon_soul_drain', color: '#9b59b6', pal: ['#9b59b6', '#f5b7f9'], desc: '적의 생명을 빨아 내 체력으로 바꾼다.',
    levels: [
      { mp: 18, cd: 2, mult: 3.0, range: 200, shots: 1, speed: 220, radius: 0, drain: 0.15, note: '피해의 15%를 체력으로' },
      { shots: 2, note: '2발' },
      { mult: 3.8, drain: 0.2, note: '위력 3.0→3.8, 흡수 20%' },
      { pierce: true, note: '적을 꿰뚫음' },
      { shots: 3, mult: 4.6, drain: 0.28, mp: 22, note: '각성: 3발·흡수 28%' },
    ] },
  // 연금: 광역 딜 + 골드
  alch_bomb: { name: '연금 폭탄', type: 'mine', src: 'tree', icon: 'icon_alch_bomb', color: '#f1c40f', pal: ['#f1c40f', '#ff8c42'], desc: '연금 폭약. 터지면 적이 금화를 흘린다.',
    levels: [
      { mp: 10, cd: 4, mult: 8, radius: 70, trigger: 18, max: 2, status: 'gold', note: '최대 2개, 반경 70 폭발 + 금화' },
      { max: 3, note: '최대 3개' },
      { mult: 10, note: '위력 8.0→10.0' },
      { linger: 3, note: '3초 불붙은 잔해' },
      { radius: 96, mult: 12, mp: 12, note: '각성: 반경 96 대연성 폭발' },
    ] },
  // 시간: 회복
  rewind: { name: '되감기', type: 'instant', src: 'tree', icon: 'icon_rewind', color: '#d2b4de', pal: ['#d2b4de', '#ffffff'], desc: '몇 초 전의 몸으로 되돌아간다.',
    levels: [
      { mp: 30, cd: 40, mult: 0, heal: 0.4, regen: 3, note: '체력 40% + 3초 재생' },
      { cd: 34, note: '재사용 40→34초' },
      { heal: 0.5, note: '회복 40→50%' },
      { absorb: 100, note: '되돌린 뒤 방패 100' },
      { heal: 0.7, regen: 6, cd: 28, mp: 34, note: '각성: 70% 회복·6초 재생' },
    ] },
  // ── 5원소 개편 신규 5종 (설계안 1.3절, 이름·설명·노트 scenario-writer 검수 완료 2026-12-11)
  // 전격 A(2단계): 딜 — 연쇄 번개(castChain)
  arc_bolt: { name: '연쇄 번개', type: 'auto', src: 'tree', icon: 'icon_arc_bolt', color: '#fae47c', pal: ['#fae47c', '#a3c9ed'], desc: '맞은 적에서 옆 적으로 번개가 건너뛴다.',
    levels: [
      { mp: 8, cd: 1.5, mult: 8.4, range: 200, chain: 3, note: '적 3마리까지 건너뜀' },
      { chain: 4, note: '건너뛰기 3→4마리' },
      { mult: 10.8, note: '위력 8.4→10.8' },
      { chain: 6, note: '건너뛰기 4→6마리' },
      { chain: 8, mult: 13.8, mp: 11, note: '각성: 8마리까지 건너뜀' },
    ] },
  // 바람 A(2단계): 딜 — 회오리 설치(끌어당김)
  whirl: { name: '회오리', type: 'install', src: 'tree', icon: 'icon_whirl', color: '#a5f58d', pal: ['#a5f58d', '#f9fbff'], desc: '제자리에서 도는 회오리. 둘레의 적을 빨아들이며 벤다.',
    levels: [
      { mp: 14, cd: 5, mult: 1, range: 200, radius: 40, dur: 4, mode: 'pulse', interval: 0.5, pull: 30, note: '4초간 끌어당기며 베기' },
      { shots: 2, note: '회오리 2개' },
      { mult: 1.3, note: '위력 1.0→1.3' },
      { radius: 48, pull: 50, note: '반경 48·끌어당김 강화' },
      { mult: 1.8, dur: 5, radius: 56, mp: 18, note: '각성: 반경 56·5초 폭풍' },
    ] },
  // 바람 B(3단계): CC — 돌풍(밀쳐내기)
  gust: { name: '돌풍', type: 'instant', src: 'tree', icon: 'icon_gust', color: '#c5c8cd', pal: ['#c5c8cd', '#a5f58d'], desc: '둘레의 적을 한꺼번에 불어 날린다.',
    levels: [
      { mp: 16, cd: 8, mult: 1.2, radius: 72, push: 48, slow: 1.5, note: '반경 72 밀쳐내기 + 둔화' },
      { waves: 2, note: '돌풍 두 번' },
      { mult: 1.6, push: 64, note: '위력 1.2→1.6, 더 멀리' },
      { linger: 2, note: '2초 바람 장판(둔화)' },
      { mult: 2.2, radius: 96, mp: 20, note: '각성: 반경 96 폭풍' },
    ] },
  // 바람 A(4단계): 딜 — 회오리 포탄(관통 저속탄)
  tornado: { name: '용오름', type: 'auto', src: 'tree', icon: 'icon_tornado', color: '#a5f58d', pal: ['#a5f58d', '#c5c8cd'], desc: '느릿느릿 굴러가며 길 위의 적을 모두 꿰뚫는다.',
    levels: [
      { mp: 10, cd: 4, mult: 10, range: 220, shots: 1, speed: 110, radius: 0, pierce: true, life: 2.0, note: '꿰뚫는 용오름 1개' },
      { pull: 40, note: '지나가며 끌어당김' },
      { mult: 12.4, note: '위력 10.0→12.4' },
      { slow: 2, mult: 13.2, note: '맞으면 2초 둔화, 위력 12.4→13.2' },
      { shots: 2, mult: 15, mp: 13, note: '각성: 용오름 2개' },
    ] },
  // 바람 B(5단계): 서포트 — 순풍(이동 ×1.6, 기존 buff 'sprint')
  tailwind: { name: '순풍', type: 'instant', src: 'tree', icon: 'icon_tailwind', color: '#a5f58d', pal: ['#a5f58d', '#f9fbff'], desc: '등 뒤에 바람이 붙어 발이 가벼워진다.',
    levels: [
      { mp: 20, cd: 22, mult: 0, buff: 'sprint', dur: 6, note: '6초간 이동 속도 증가' },
      { dur: 8, note: '지속 6→8초' },
      { cd: 18, note: '재사용 18초' },
      { veilBlast: 60, mult: 1.0, push: 40, note: '바람을 두를 때 반경 60 밀쳐내기' },
      { dur: 10, cd: 16, mp: 24, note: '각성: 10초, 재사용 16초' },
    ] },
  // ── 전용 키 (레벨 없음)
  recall: { name: '마을 귀환', type: 'instant', src: 'system', icon: 'icon_recall', color: '#5dade2', desc: 'B키. 1.2초 집중 후 에버브루 마을로 귀환. 보스전·이동 중에는 취소.',
    levels: [{ mp: 0, cd: 20, mult: 0, channel: 1.2, note: '1.2초 집중 후 귀환' }] },
};

// ── 스킬 외형(4단계 연출: 시전 → 유지 → 타격 → 소멸). world/skills.js·combat.js가 id 대신 이 필드를 읽는다.
// 수치(피해·쿨·마력)는 없음 — 외형만. 아래 필드를 SKILLS[id]에 덧붙이므로 resolveSkill 결과(sk.tex 등)에서 그대로 보인다.
//   tex        투사체(auto)·설치물(install)·매설물(mine) 텍스처 키(art.js makeSkillArt)
//   box        투사체 판정 배율 [가로, 세로](없으면 [1, 1]) — 예전 그림 배율(1.4×0.8)을 판정으로만 남겨 판정 동일 보장
//   shape      투사체 모양: orb(돌지 않는 구슬) | flick(키·키1 두 프레임 깜박) | dir(8방향: 키=0°, 키_d=45°를 90°씩 돌림)
//   turretTex  설치 포대가 쏘는 탄 텍스처
//   castFx/castKind     시전: 시전자 자리 이펙트(castGlint면 kind star·ring·rise)
//   sustainFx/sustainKind 유지: aura(발밑 고리, 버프·방패·재생 동안) | rune(설치물 밑 마법진, 지속 시간 동안) | castGlint(장판 틱마다 피어오름)
//   hitFx      타격: 적중 1회 이펙트(null = 없음). 연쇄(castChain) 적중도 이 값
//   hitBoom    타격 Lv3+: 적중 2차 폭발(원소별). smallBoom·bigBoom은 불꽃·연기 입자가 팔레트와 무관하게 주황이라 불·연금만 쓴다
//   fx         폭발(범위 판정 그림): 레벨 데이터에 fx가 있으면 그게 우선. 탄 폭발·지뢰·낙하·방패 파괴·설치 분출이 이 값을 쓴다
//   motif      castFx가 skillMotif일 때 모티프 이름(essence는 흡수 순간) · hitMotif 적중 · snareMotif/freezeMotif 걸린 적마다 · auraMotif 버프 유지 중 0.4초마다
//   alwaysTrail Lv1부터 잔상 꼬리 · fxScale 폭발 이펙트 배율 고정 · areaFill 범위 장판 면 진하기(0 = 점선 고리만, 겹침 막 방지)
//   endFx      소멸: 설치물·지뢰가 수명으로 사라질 때 / 버프가 끝날 때 / 빙결이 풀릴 때
//   statusLook 상태 외형: ice = 기절 대신 '빙결' 글자 + 얼음 덮개(ice_cover)
//   freezeTint 정지(freeze) 적 색 · flash 낙하 순간 화면 번쩍임 [ms, r, g, b, 최대 진하기] · drainLook 흡혈 넋이 시전자에게 날아옴
//   chillOnHit 방패를 때린 적 둔화 초(서리 갑옷 — 설명 '때린 적은 서리가 앉아 굼떠진다'와 일치시키는 유일한 동작 필드)
export const SKILL_LOOK = {
  ember: { tex: 'p_fire', shape: 'flick', castFx: 'castGlint', castKind: 'star', hitFx: 'hitSpark', hitBoom: 'smallBoom', fx: 'smallBoom' },
  frost: { castFx: 'castGlint', castKind: 'ring', areaFill: 0, hitFx: 'iceShatter', hitBoom: 'iceShatter', sustainFx: 'frostMote' },
  wind_blade: { tex: 'p_blade', shape: 'dir', box: [1.4, 0.8], castFx: 'skillMotif', motif: 'gust', hitFx: 'hitSpark', hitMotif: 'slash', hitBoom: 'windBurst', alwaysTrail: true },
  brazier: { tex: 'brazier', turretTex: 'p_fire_s', castFx: 'castGlint', castKind: 'ring', sustainFx: 'rune', hitFx: 'hitSpark', hitBoom: 'smallBoom', fx: 'smallBoom', endFx: 'ashFade' },
  ice_shard: { tex: 'p_arrow', shape: 'dir', box: [1.4, 0.8], castFx: 'castGlint', castKind: 'star', hitFx: 'iceShatter', hitBoom: 'iceShatter' },
  heal_mist: { castFx: 'skillMotif', motif: 'drops', sustainFx: 'aura', endFx: 'castGlint' },
  shock_trap: { tex: 'mine_shock', castFx: 'castGlint', castKind: 'ring', hitFx: 'zapHit', hitBoom: 'castGlint', fx: 'zapHit', endFx: 'sparkFade' },
  mana_shield: { castFx: 'skillMotif', motif: 'hexShield', sustainFx: 'aura', hitFx: 'hitSpark', hitBoom: 'castGlint', fx: 'manaShatter', endFx: 'castGlint' },
  mana_cycle: { castFx: 'skillMotif', motif: 'orbit' },
  essence: { motif: 'siphon' },
  fire_ring: { castFx: 'castGlint', castKind: 'ring', hitFx: 'hitSpark', hitBoom: 'smallBoom', sustainFx: 'castGlint', sustainKind: 'rise' },
  meteor: { castFx: 'castGlint', castKind: 'star', hitFx: 'hitSpark', hitBoom: 'smallBoom', fx: 'bigBoom', sustainFx: 'castGlint', sustainKind: 'rise' },
  time_stop: { castFx: 'skillMotif', motif: 'clock', freezeMotif: 'clock', hitFx: 'hitSpark', hitBoom: 'castGlint', freezeTint: '#a569bd', endFx: 'castGlint' },
  spore: { tex: 'mine_spore', castFx: 'castGlint', castKind: 'ring', hitFx: 'hitSpark', hitBoom: 'sporeBurst', fx: 'sporeBurst', sustainFx: 'castGlint', sustainKind: 'rise', endFx: 'poof' },
  lava: { tex: 'totem', castFx: 'castGlint', castKind: 'ring', hitFx: 'hitSpark', hitBoom: 'smallBoom', sustainFx: 'rune', endFx: 'ashFade' },
  chain: { castFx: 'castGlint', castKind: 'star', hitFx: 'darkBoom', hitBoom: 'castGlint' },
  heat_veil: { castFx: 'skillMotif', motif: 'heat', auraMotif: 'heat', sustainFx: 'aura', hitFx: 'hitSpark', hitBoom: 'smallBoom', endFx: 'castGlint' },
  ice_prison: { castFx: 'castGlint', castKind: 'ring', areaFill: 0, hitFx: 'iceShatter', hitBoom: 'iceShatter', statusLook: 'ice', sustainFx: 'frostMote', endFx: 'iceShatter' },
  ice_lance: { tex: 'p_lance', shape: 'dir', castFx: 'castGlint', castKind: 'ring', hitFx: 'iceShatter', hitBoom: 'frostMote' },
  frost_armor: { castFx: 'skillMotif', motif: 'plates', sustainFx: 'aura', hitFx: 'iceShatter', hitBoom: 'iceShatter', fx: 'frostNova', endFx: 'iceShatter', chillOnHit: 1.5 },
  spark: { tex: 'p_spark', shape: 'flick', castFx: 'castGlint', castKind: 'star', hitFx: 'hitSpark', hitBoom: 'zapHit', fx: 'zapHit' },
  chain_stun: { tex: 'mine_chain', castFx: 'castGlint', castKind: 'ring', hitFx: 'zapHit', hitBoom: 'arcFork', fx: 'zapHit', endFx: 'sparkFade' },
  thunder: { castFx: 'castGlint', castKind: 'star', hitFx: 'hitSpark', hitBoom: 'zapHit', fx: 'boltStrike', flash: [90, 255, 250, 200, 0.3], sustainFx: 'staticFloor' },
  thorn_snare: { tex: 'mine_thorn', castFx: 'castGlint', castKind: 'ring', hitFx: 'clodHit', hitMotif: 'thorns', snareMotif: 'thorns', hitBoom: 'earthBurst', fx: 'earthBurst', sustainFx: 'leafFall', endFx: 'poof' },
  life_grove: { tex: 'grove_tree', castFx: 'castGlint', castKind: 'ring', hitFx: null, hitBoom: null, fx: 'bloom', fxScale: 1, areaFill: 0, sustainFx: 'rune', endFx: 'poof' },
  poison_bloom: { tex: 'bloom_flower', castFx: 'castGlint', castKind: 'ring', hitFx: 'hitSpark', hitBoom: 'castGlint', sustainFx: 'rune', endFx: 'poof' },
  earth_ward: { castFx: 'skillMotif', motif: 'shell', sustainFx: 'aura', endFx: 'castGlint' },
  soul_drain: { tex: 'p_soul', shape: 'flick', castFx: 'castGlint', castKind: 'star', hitFx: 'hitSpark', hitBoom: 'collect', drainLook: true },
  alch_bomb: { tex: 'mine_bomb', castFx: 'castGlint', castKind: 'ring', hitFx: 'hitSpark', hitBoom: 'smallBoom', fx: 'bigBoom', sustainFx: 'castGlint', sustainKind: 'rise', endFx: 'poof' },
  rewind: { castFx: 'skillMotif', motif: 'hourglass', sustainFx: 'aura', endFx: 'castGlint' },
  // 신규 6종 전용 이펙트(설계안 4.3·8.1 3단계, src/fxmods): 전격 시전 arcCast·적중 2차 arcFork / 바람 터짐 windBurst·장판 whirlFloor·소멸 gustFade
  // whirl: 분출(0.5초)마다 fx whirlFloor가 판정 반경에 맞춰 돈다(유지 = 분출 반복, loop 없음). 중심 적중 2차는 생략(나선과 겹침)
  arc_bolt: { castFx: 'arcCast', hitFx: 'zapHit', hitBoom: 'arcFork' },
  whirl: { tex: 'p_tornado', castFx: 'skillMotif', motif: 'gust', hitFx: 'hitSpark', hitBoom: null, fx: 'whirlFloor', sustainFx: 'whirlFloor', areaFill: 0, endFx: 'gustFade' },
  gust: { castFx: 'skillMotif', motif: 'gust', fx: 'windBurst', areaFill: 0, hitFx: 'hitSpark', hitMotif: 'slash', hitBoom: 'windBurst', sustainFx: 'whirlFloor', endFx: 'gustFade' },
  tornado: { tex: 'p_twister', shape: 'flick', box: [2.5, 2.5], castFx: 'skillMotif', motif: 'gust', hitFx: 'hitSpark', hitMotif: 'slash', hitBoom: 'windBurst', alwaysTrail: true },
  tailwind: { castFx: 'skillMotif', motif: 'gust', sustainFx: 'aura', hitFx: 'hitSpark', hitBoom: 'windBurst', endFx: 'gustFade' },
  // 2차 모듈(설계안 4.3·8.1 7단계): 냉기 장판 frostMote · 대지 적중 clodHit·터짐 earthBurst·장판 leafFall · 전격 장판 staticFloor·소멸 sparkFade · 화염 소멸 ashFade · 마력 방패 파괴 manaShatter
  recall: {},
};
/** 외형 = 원소 가족 기본값(ELEMENTS.look) + 부속성(ASPECTS.look) + 스킬별 덮어쓰기(SKILL_LOOK). 설계안 3.1 */
export function lookOf(id) {
  const [element, aspect] = SKILL_ELEMENT[id] || ['arcane'];
  return { ...(ELEMENTS[element]?.look || {}), ...((aspect && ASPECTS[aspect]?.look) || {}), ...(SKILL_LOOK[id] || {}) };
}
for (const id of Object.keys(SKILLS)) {
  const [element, aspect] = SKILL_ELEMENT[id] || ['arcane'];
  Object.assign(SKILLS[id], lookOf(id), { element }, aspect ? { aspect } : {});
}

export const START_SKILLS = ['ember', 'frost', 'spark', 'wind_blade', 'heal_mist']; // 원소 5계열 root(스킬 트리). 기본 슬롯은 앞 3개(ember·frost·wind_blade, state.js)
// 필드 보스 보상 → 장비(아이템 정의는 Task 3)
export const MINI_REWARD = { alpha_wolf: 'boots_wind', king_slime: 'boots_flame', knight: 'boots_shadow', mimic: 'charm_gold' };
// 구 스킬 id → 새 id(null = 제거, 해금이 무료였으므로 잃는 포인트 없음). 마이그레이션 전용
export const SKILL_RENAME = {
  wind: 'wind_blade', golem: 'brazier', poison_pool: 'spore',
  sprint: null, slime_mine: null, spirit: null, gold_bomb: null, rune_circle: null, blessing: null,
};
