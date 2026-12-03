// C-2·C-3 신규 아이콘: 기존 VARCO 아이콘을 색상 회전·밝기로 바꿔 만든다(같은 화풍 유지)
// 사용: node tools/icons2.mjs
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../assets/sprites');
// [새 키, 원본 키, 색상 회전(도), 밝기, 채도]
const JOBS = [
  ['icon_mp_potion2', 'icon_mp_potion', -20, 1.15, 1.4],
  ['icon_mana_mist', 'icon_mp_potion', -50, 1.1, 1.1],
  ['icon_mana_elixir', 'icon_mp_potion', 50, 1.05, 1.3],
  ['icon_mana_charm', 'icon_ghost_ring', -40, 1.0, 1.8],
  ['icon_mana_cycle', 'icon_mana_shield', -40, 1.05, 1.3],
  ['icon_essence', 'icon_glowshroom', 160, 1.0, 1.2],
  ['icon_forget_moss', 'icon_herb', 30, 0.9, 0.8],
  ['icon_forget_ember', 'icon_ember_dust', 0, 0.85, 1.2],
  ['icon_forget_bell', 'icon_ghost_ess', 20, 1.0, 1.4],
  // 스킬 트리 신규 14종 (같은 계열 아이콘을 재색)
  ['icon_heat_veil', 'icon_fire_ring', 20, 1.15, 1.2],
  ['icon_ice_prison', 'icon_frost', 20, 1.1, 0.8],
  ['icon_ice_lance', 'icon_ice_shard', -15, 1.05, 1.3],
  ['icon_frost_armor', 'icon_mana_shield', -20, 1.1, 0.7],
  ['icon_spark', 'icon_shock_trap', 15, 1.1, 1.3],
  ['icon_chain_stun', 'icon_shock_trap', -25, 1.0, 1.1],
  ['icon_thunder', 'icon_meteor', 200, 1.15, 1.2],
  ['icon_thorn_snare', 'icon_spore', 80, 1.0, 1.1],
  ['icon_life_grove', 'icon_heal_mist', 20, 1.1, 1.2],
  ['icon_poison_bloom', 'icon_spore', -30, 1.0, 1.4],
  ['icon_earth_ward', 'icon_heal_mist', -60, 0.95, 0.9],
  ['icon_soul_drain', 'icon_chain', 30, 1.1, 1.3],
  ['icon_alch_bomb', 'icon_meteor', 40, 1.15, 1.3],
  ['icon_rewind', 'icon_time_stop', 40, 1.1, 1.1],
];
for (const [key, src, hue, bri, sat] of JOBS) {
  await sharp(join(DIR, src + '.png')).modulate({ hue, brightness: bri, saturation: sat }).png().toFile(join(DIR, key + '.png'));
  console.log(key);
}
