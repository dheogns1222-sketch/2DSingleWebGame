// 원소·부속성 (설계: docs/design/5원소_스킬체계_설계안.md 3·4절, 사용자 결정 2026-12-11)
// 원소 element = 피해 숫자 색·이펙트 가족·각성 이펙트를 정한다. 5원소 + arcane(비전, 무속성).
// 부속성 aspect = 비전·독 등 2색 강조와 상태 외형. 특수 3계열(그림자·연금·시간) 스킬은 arcane + aspect(결정 1).
// ramp = tools/palette.json 8색(어둠 → 밝음, 보간 금지). look = lookOf(skills.js) 기본값(스킬별 SKILL_LOOK이 덮는다).
// num = 피해 숫자 색(dmgtext ELEM_COLOR)·트리 계열색(BRANCHES.color). 원소 간 RGB 거리 ≥ 60: 대지 황토(결정 4)와 59.6이던 전격 #fae47c → #e5b34b,
// 그러면 화염 #f39831과 40이라 화염 → #d6782e(같은 램프). ramp = fxPalette(skillFx.js) 8색.

export const ELEMENTS = {
  fire: { name: '화염', num: '#d6782e', ramp: ['#2f0f06', '#912c2d', '#ba4d0d', '#db3c2b', '#d6782e', '#f39831', '#fae47c', '#f9fbff'], pal: ['#db3c2b', '#fae47c'],
    look: { castFx: 'castGlint', castKind: 'star', hitFx: 'hitSpark', hitBoom: 'smallBoom' }, awaken: 'spiritFlame' },
  frost: { name: '냉기', num: '#a3c9ed', ramp: ['#161325', '#21283e', '#384867', '#3e74c1', '#69a6de', '#a3c9ed', '#a3f6f4', '#f9fbff'], pal: ['#69a6de', '#f9fbff'],
    look: { castFx: 'castGlint', castKind: 'ring', hitFx: 'iceShatter', hitBoom: 'iceShatter' }, awaken: 'snowflake' },
  storm: { name: '전격', num: '#e5b34b', ramp: ['#161325', '#35373e', '#786f45', '#e5b34b', '#a3c9ed', '#c5c8cd', '#fae47c', '#f9fbff'], pal: ['#fae47c', '#a3c9ed'],
    look: { castFx: 'arcCast', hitFx: 'zapHit', hitBoom: 'arcFork' }, awaken: 'zap' },
  wind: { name: '바람', num: '#a5f58d', ramp: ['#1e1a2e', '#35373e', '#60646a', '#3f8987', '#929498', '#c5c8cd', '#a5f58d', '#f9fbff'], pal: ['#a5f58d', '#f9fbff'],
    look: { castFx: 'skillMotif', motif: 'gust', hitFx: 'hitSpark', hitMotif: 'slash', hitBoom: 'windBurst', endFx: 'gustFade' }, awaken: 'windBurst' },
  earth: { name: '대지', num: '#deb28c', ramp: ['#2e1f1c', '#5f3527', '#7a4a33', '#8c5b3c', '#a86d3d', '#b28560', '#ca9c78', '#efcfad'], pal: ['#ca9c78', '#69c562'],
    look: { castFx: 'castGlint', castKind: 'ring', hitFx: 'hitSpark', hitBoom: 'castGlint', endFx: 'poof' }, awaken: 'bloom' },
  arcane: { name: '비전', num: '#e1c3fa', ramp: ['#161325', '#1e1a2e', '#291433', '#512f64', '#7a59a1', '#b38ddf', '#e1c3fa', '#f9fbff'], pal: ['#7a59a1', '#e1c3fa'],
    look: { castFx: 'castGlint', castKind: 'star', hitFx: 'hitSpark', hitBoom: 'castGlint', endFx: 'castGlint' }, awaken: 'hex' },
};

export const ASPECTS = {
  poison: { name: '독', num: '#b38ddf', pal: ['#b38ddf', '#69c562'], look: { hitBoom: 'sporeBurst' } },
  shadow: { name: '그림자', num: '#e1c3fa', pal: ['#7a59a1', '#e1c3fa'], look: {} },
  mana: { name: '마력', num: '#4fcdc6', ramp: ['#16282a', '#194547', '#3f8987', '#4fcdc6', '#a3f6f4', '#c5c8cd', '#f9fbff', '#f9fbff'], pal: ['#4fcdc6', '#f9fbff'], look: {} },
  time: { name: '시간', num: '#f080c8', ramp: ['#161325', '#291433', '#5c0a48', '#a01078', '#e01896', '#f080c8', '#e1c3fa', '#f9fbff'], pal: ['#e01896', '#f9fbff'], look: {} },
  gold: { name: '황금', num: '#fae47c', pal: ['#e5b34b', '#fae47c'], look: {} },
};

export const ELEMENT_KEYS = Object.keys(ELEMENTS);
export const BASE_ELEMENTS = ['fire', 'frost', 'storm', 'wind', 'earth'];

// 스킬 id → [원소, 부속성?] (설계안 2절 · 결정 1: 특수 계열은 arcane + aspect)
export const SKILL_ELEMENT = {
  ember: ['fire'], fire_ring: ['fire'], brazier: ['fire'], meteor: ['fire'], heat_veil: ['fire'],
  frost: ['frost'], ice_shard: ['frost'], ice_prison: ['frost'], ice_lance: ['frost'], frost_armor: ['frost'],
  spark: ['storm'], arc_bolt: ['storm'], shock_trap: ['storm'], thunder: ['storm'], chain_stun: ['storm'],
  wind_blade: ['wind'], whirl: ['wind'], gust: ['wind'], tornado: ['wind'], tailwind: ['wind'],
  heal_mist: ['earth'], life_grove: ['earth'], thorn_snare: ['earth'], earth_ward: ['earth'], poison_bloom: ['earth', 'poison'],
  spore: ['earth', 'poison'], lava: ['fire'], chain: ['arcane', 'shadow'], soul_drain: ['arcane', 'shadow'],
  essence: ['arcane', 'mana'], mana_cycle: ['arcane', 'mana'], mana_shield: ['arcane', 'mana'], alch_bomb: ['fire', 'gold'],
  time_stop: ['arcane', 'time'], rewind: ['arcane', 'time'],
  recall: ['arcane', 'mana'],
};
