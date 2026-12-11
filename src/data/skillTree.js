// 스킬 트리: 원소 5계열(레벨 제한 노드, 2026-12-11 바람 독립) + 특수 3계열(조건 달성 노드). 스킬 수치는 src/data/skills.js
// 노드: { id, tier(1~5), path('root'|'A'|'B'), role }. 원소 계열은 root → A(2·4단계) / B(3·5단계) 두 갈래.
// 해금: 원소 = 단계 레벨(TIER_LV) 이상 + 선행 노드 Lv2 이상 + 마법 포인트 1. root는 Lv1에 자동.
//       특수 = cond 를 만족하면 자동(무료). 이후 투자는 공통(1포인트 = 1레벨, 최대 5, 5 = 각성)

export const TIER_LV = [1, 15, 30, 50, 70];
export const UNLOCK_COST = 1;
export const PREV_LV = 2; // 선행 노드 최소 투자 레벨

// 역할(회복·딜·서포트·CC) — 스킬 카드·트리에 배지로
export const ROLES = {
  dmg: { name: '딜', color: '#ff8a5c' },
  cc: { name: 'CC', color: '#9ad0ff' },
  sup: { name: '서포트', color: '#f7dc6f' },
  heal: { name: '회복', color: '#7bd389' },
};

export const BRANCHES = {
  // ── 원소 (레벨 제한) ──
  fire: { name: '화염', kind: 'element', color: '#ff7a3d', paths: { A: '파괴(딜)', B: '연금 화력(서포트)' }, awaken: 'spiritFlame',
    nodes: [
      { id: 'ember', tier: 1, path: 'root', role: 'dmg' },
      { id: 'fire_ring', tier: 2, path: 'A', role: 'dmg' },
      { id: 'brazier', tier: 3, path: 'B', role: 'sup' },
      { id: 'meteor', tier: 4, path: 'A', role: 'dmg' },
      { id: 'heat_veil', tier: 5, path: 'B', role: 'sup' },
    ] },
  frost: { name: '냉기', kind: 'element', color: '#9ee7ff', paths: { A: '관통(딜)', B: '결빙(CC·서포트)' }, awaken: 'snowflake',
    nodes: [
      { id: 'frost', tier: 1, path: 'root', role: 'cc' },
      { id: 'ice_shard', tier: 2, path: 'A', role: 'dmg' },
      { id: 'ice_prison', tier: 3, path: 'B', role: 'cc' },
      { id: 'ice_lance', tier: 4, path: 'A', role: 'dmg' },
      { id: 'frost_armor', tier: 5, path: 'B', role: 'sup' },
    ] },
  storm: { name: '전격', kind: 'element', color: '#ffe066', paths: { A: '뇌격(딜)', B: '감전(CC)' }, awaken: 'zap',
    nodes: [
      { id: 'spark', tier: 1, path: 'root', role: 'dmg' },
      { id: 'arc_bolt', tier: 2, path: 'A', role: 'dmg' },
      { id: 'shock_trap', tier: 3, path: 'B', role: 'cc' },
      { id: 'thunder', tier: 4, path: 'A', role: 'dmg' },
      { id: 'chain_stun', tier: 5, path: 'B', role: 'cc' },
    ] },
  // 각성 windBurst는 전용 모듈 전까지 snowflake로 대신한다(skillFx AWAKEN_FX)
  wind: { name: '바람', kind: 'element', color: '#a5f58d', paths: { A: '폭풍(딜)', B: '순풍(CC·서포트)' }, awaken: 'windBurst',
    nodes: [
      { id: 'wind_blade', tier: 1, path: 'root', role: 'dmg' },
      { id: 'whirl', tier: 2, path: 'A', role: 'dmg' },
      { id: 'gust', tier: 3, path: 'B', role: 'cc' },
      { id: 'tornado', tier: 4, path: 'A', role: 'dmg' },
      { id: 'tailwind', tier: 5, path: 'B', role: 'sup' },
    ] },
  earth: { name: '대지', kind: 'element', color: '#7bd389', paths: { A: '생명(회복)', B: '가시·독(CC·딜)' }, awaken: 'bloom',
    nodes: [
      { id: 'heal_mist', tier: 1, path: 'root', role: 'heal' },
      { id: 'life_grove', tier: 2, path: 'A', role: 'heal' },
      { id: 'thorn_snare', tier: 3, path: 'B', role: 'cc' },
      { id: 'earth_ward', tier: 4, path: 'A', role: 'heal' },
      { id: 'poison_bloom', tier: 5, path: 'B', role: 'dmg' },
    ] },
  // ── 특수 (조건 달성) ──
  shadow: { name: '그림자', kind: 'special', color: '#9b59b6', awaken: 'hex', hint: '군주를 쓰러뜨릴 때마다 그 힘이 깃든다',
    nodes: [
      { id: 'spore', tier: 1, role: 'dmg', cond: { lords: 1 } },
      { id: 'lava', tier: 2, role: 'dmg', cond: { lords: 2 } },
      { id: 'chain', tier: 3, role: 'cc', cond: { lords: 3 } },
      { id: 'soul_drain', tier: 4, role: 'heal', cond: { lords: 3, lv: 60 } },
    ] },
  alchemy: { name: '연금', kind: 'special', color: '#5ee6d0', awaken: 'rune', hint: '솥에서 만든 조합이 늘수록 열린다',
    nodes: [
      { id: 'essence', tier: 1, role: 'sup', cond: { brewed: 3 } },
      { id: 'mana_cycle', tier: 2, role: 'sup', cond: { brewed: 6 } },
      { id: 'mana_shield', tier: 3, role: 'sup', cond: { brewed: 10 } },
      { id: 'alch_bomb', tier: 4, role: 'dmg', cond: { brewed: 14 } },
    ] },
  time: { name: '시간', kind: 'special', color: '#d2b4de', awaken: 'halo', hint: '봉인 퍼즐을 풀고 전설의 물고기를 낚은 자에게',
    nodes: [
      { id: 'time_stop', tier: 1, role: 'cc', cond: { puzzles: 2 } },
      { id: 'rewind', tier: 2, role: 'heal', cond: { puzzles: 3, goldFish: true } },
    ] },
};

/** 스킬 id → { branch, node } */
export const NODE_OF = Object.fromEntries(Object.entries(BRANCHES).flatMap(([b, B]) => B.nodes.map((n) => [n.id, { branch: b, node: n }])));
