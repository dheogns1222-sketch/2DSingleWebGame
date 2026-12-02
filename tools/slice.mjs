// VARCO 스프라이트 시트(4열×4행, 마젠타 배경) → assets/sprites/<key>.png
// 사용: node tools/slice.mjs <시트.png> <sheetA|sheetB>
import sharp from 'sharp';
import { mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets/sprites');
mkdirSync(OUT, { recursive: true });

// 칸 순서대로 [키 | 키 배열(칸을 가로로 등분), 가로, 세로] — 바닥 정렬. null = 쓰지 않음
const LAYOUT = {
  sheetA: [
    ['pl_down0', 16, 20], ['pl_up0', 16, 20], ['pl_side0', 16, 20], ['merchant', 16, 20],
    ['slime', 16, 16], ['bat', 16, 16], ['shroom', 16, 16], ['imp', 16, 16],
    ['beetle', 16, 16], ['ghost', 16, 16], ['cauldron', 16, 16], ['portal_lock', 16, 16],
    [null], [null], [null], ['portal', 16, 16],
  ],
  sheetB: [
    ['boss1', 48, 48], ['boss2', 48, 48], ['boss3', 48, 48], ['sign', 16, 16],
    ['bed', 16, 16], ['herb_node', 16, 16], ['water_node', 16, 16], ['rock', 16, 16],
    ['crystal', 16, 16], ['crystal_on', 16, 16], [['flower0', 'flower1', 'flower2'], 16, 16], ['gate', 16, 16],
    [null], [null], [null], [null],
  ],
  skillsB: [
    ['icon_ice_shard', 24, 24], ['icon_heal_mist', 24, 24], ['icon_poison_pool', 24, 24], ['icon_shock_trap', 24, 24],
    ['icon_mana_shield', 24, 24], ['icon_fire_ring', 24, 24], ['icon_golem', 24, 24], ['icon_meteor', 24, 24],
    ['icon_time_stop', 24, 24], ['icon_sprint', 24, 24], ['icon_slime_mine', 24, 24], ['icon_spirit', 24, 24],
    ['icon_gold_bomb', 24, 24], ['icon_rune_circle', 24, 24], ['icon_blessing', 24, 24], ['icon_recall', 24, 24],
  ],
  iconsA: [
    ['icon_ember', 24, 24], ['icon_frost', 24, 24], ['icon_wind', 24, 24], ['icon_spore', 24, 24],
    ['icon_lava', 24, 24], ['icon_chain', 24, 24], ['icon_herb', 24, 24], ['icon_water', 24, 24],
    ['icon_slime_gel', 24, 24], ['icon_bat_wing', 24, 24], ['icon_glowshroom', 24, 24], ['icon_ember_dust', 24, 24],
    ['icon_hard_shell', 24, 24], ['icon_ghost_ess', 24, 24], ['icon_spore_core', 24, 24], ['icon_lava_heart', 24, 24],
  ],
  iconsB: [
    ['icon_shadow_gem', 24, 24], ['icon_sludge', 24, 24], ['icon_hp_potion', 24, 24], ['icon_mp_potion', 24, 24],
    ['icon_hp_potion2', 24, 24], ['icon_rage_potion', 24, 24], ['icon_light_potion', 24, 24], ['icon_frost_potion', 24, 24],
    ['icon_moss_robe', 24, 24], ['icon_shell_robe', 24, 24], ['icon_ember_staff', 24, 24], ['icon_spore_staff', 24, 24],
    ['icon_wing_charm', 24, 24], ['icon_ghost_ring', 24, 24], ['icon_lava_charm', 24, 24], ['icon_fish_trout', 24, 24],
  ],
  npc: [
    ['npc_elder', 16, 20], ['npc_girl', 16, 20], ['npc_smith', 16, 20], ['npc_fisher', 16, 20],
    ['cage', 16, 18], ['cage_open', 16, 18], ['icon_rod', 24, 24], ['icon_fish_carp', 24, 24],
    ['icon_fish_silver', 24, 24], ['icon_fish_gold', 24, 24], ['big_tree', 32, 32], ['ruin_pillar', 16, 24],
    ['well', 16, 20], ['blue_shrooms', 16, 16], ['campfire', 16, 16], ['crack', 16, 16],
  ],
  // Phase 3 마을 건물·소품 (p3_buildings_raw)
  p3buildings: [
    ['b_shop', 96, 80], ['b_smithy', 96, 80], ['b_elder', 96, 80], ['b_inn', 96, 80],
    ['b_lab', 96, 80], ['b_well', 32, 40], ['b_board', 32, 32], ['b_lamp', 20, 44],
    ['b_stall', 44, 40], ['b_cart', 44, 36], ['b_barrels', 28, 28], ['b_bench', 30, 16],
    ['b_hay', 26, 26], ['b_fountain', 48, 48], ['b_signpost', 24, 32], ['b_shrine', 28, 32],
  ],
  // 대형 솥 48x48 프레임(칸 전체를 같은 배율로 잘라 프레임 간 위치 고정): 1행 끓음 4 / 2~4행 결계 단계 1~3
  p3cauldron: [
    ['cb_0_0', 48, 48, 1], ['cb_0_1', 48, 48, 1], ['cb_0_2', 48, 48, 1], ['cb_0_3', 48, 48, 1],
    ['cb_1_0', 48, 48, 1], ['cb_1_1', 48, 48, 1], ['cb_1_2', 48, 48, 1], ['cb_1_3', 48, 48, 1],
    ['cb_2_0', 48, 48, 1], ['cb_2_1', 48, 48, 1], ['cb_2_2', 48, 48, 1], ['cb_2_3', 48, 48, 1],
    ['cb_3_0', 48, 48, 1], ['cb_3_1', 48, 48, 1], ['cb_3_2', 48, 48, 1], ['cb_3_3', 48, 48, 1],
  ],
  p3forest: [
    ['pf_bigtree', 32, 40], ['pf_berry', 20, 20], ['pf_mush', 20, 22], ['pf_glowmush', 20, 20],
    ['pf_log', 28, 18], ['pf_mossrock', 22, 18], ['pf_fern', 20, 18], ['pf_stump', 20, 18],
    ['pf_violet', 20, 18], ['pf_vinerock', 22, 24], ['pf_lily', 22, 14], ['pf_hollow', 32, 40],
    ['pf_tree2', 32, 40], ['pf_slime', 24, 16], ['pf_ring', 24, 18], ['pf_sign', 18, 22],
  ],
  p3volcano: [
    ['pv_spire', 20, 28], ['pv_lavarock', 24, 22], ['pv_cone', 26, 22], ['pv_deadtree', 22, 28],
    ['pv_cart', 26, 20], ['pv_rail', 28, 12], ['pv_crystal', 20, 22], ['pv_ore', 24, 20],
    ['pv_skull', 24, 20], ['pv_vent', 26, 24], ['pv_pillar', 20, 26], ['pv_ash', 26, 16],
    ['pv_brazier', 20, 28], ['pv_sign', 20, 26], ['pv_pool', 26, 16], ['pv_flower', 20, 22],
  ],
  p3cathedral: [
    ['pc_grave', 18, 22], ['pc_grave2', 18, 22], ['pc_angel', 22, 30], ['pc_column', 18, 26],
    ['pc_lamp', 18, 30], ['pc_deadtree', 24, 28], ['pc_door', 22, 26], ['pc_bones', 22, 16],
    ['pc_candles', 18, 22], ['pc_crystal', 20, 22], ['pc_gargoyle', 24, 28], ['pc_rubble', 26, 18],
    ['pc_fence', 24, 26], ['pc_flame', 16, 22], ['pc_bell', 22, 30], ['pc_cross', 18, 28],
  ],
  // 초상화(48x48): 리나 표정 8 / 뭉치 4 / 마을 사람 4
  portraits: [
    ['por_lina_idle', 48, 48], ['por_lina_hurt', 48, 48], ['por_lina_faint', 48, 48], ['por_lina_happy', 48, 48],
    ['por_lina_surprised', 48, 48], ['por_lina_determined', 48, 48], ['por_lina_sad', 48, 48], ['por_lina_laugh', 48, 48],
    ['por_munchi_idle', 48, 48], ['por_munchi_happy', 48, 48], ['por_munchi_worried', 48, 48], ['por_munchi_angry', 48, 48],
    ['por_elder', 48, 48], ['por_smith', 48, 48], ['por_fiona', 48, 48], ['por_mia', 48, 48],
  ],
  mobs: [
    ['wolf', 16, 16], ['toad', 16, 16], ['skeleton', 16, 18], ['crab', 16, 16],
    ['wisp', 16, 16], ['mudgolem', 18, 18], ['vine', 16, 18], ['bandit', 16, 18],
    ['king_slime', 28, 28], ['alpha_wolf', 24, 24], ['knight', 24, 26], ['mimic', 20, 20],
    ['amb_leaf', 6, 6], ['amb_firefly', 6, 6], ['amb_ember', 6, 6], ['amb_petal', 6, 6],
  ],
};
// Phase 5 보스 시트: 1행 idle×4 / 2행 move×4 / 3행 windup×2 attack×2 / 4행 hurt·enraged·defeat×2
const bossSheet = (id, sz) => ['idle0', 'idle1', 'idle2', 'idle3', 'move0', 'move1', 'move2', 'move3', 'windup0', 'windup1', 'attack0', 'attack1', 'hurt0', 'enraged0', 'defeat0', 'defeat1']
  .map((a) => [`boss_${id}_${a}`, sz, sz]);
for (const [id, sz] of [['lava_knight', 48], ['bell_wraith', 48], ['mimic2', 48], ['distill_final', 64]]) LAYOUT['p5_' + id] = bossSheet(id, sz);
const COPIES = { boss_lava_knight_idle0: ['boss_lava_knight'], boss_bell_wraith_idle0: ['boss_bell_wraith'], boss_mimic2_idle0: ['boss_mimic2'], boss_distill_final_idle0: ['boss_distill_final'], pl_down0: ['pl_down1'], pl_up0: ['pl_up1'], pl_side0: ['pl_side1'] };
const COLS = 4, ROWS = 4;

const [file, which] = process.argv.slice(2);
const layout = LAYOUT[which];
if (!file || !layout) throw new Error('사용: node tools/slice.mjs <시트.png> <sheetA|sheetB>');

const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
// 마젠타/분홍 배경 → 투명
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  if (r > 170 && b > 170 && r - g > 80 && b - g > 80) data[i + 3] = 0;
  // 시트에 따라 배경이 진보라로 나오는 경우
  else if (which === 'skillsB' && r > 100 && b > 110 && g < 70 && Math.abs(r - b) < 70) data[i + 3] = 0;
}
const img = sharp(data, { raw: { width: W, height: H, channels: 4 } });

async function emit(key, x0, y0, x1, y1, tw, th, fixed) {
  if (fixed) { // 칸 전체를 그대로 tw×th로 축소 (프레임 정렬 유지)
    const crop = await img.clone().extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).resize(tw, th, { kernel: 'nearest' }).raw().toBuffer();
    for (let i = 0; i < crop.length; i += 4) {
      const r = crop[i], g = crop[i + 1], b = crop[i + 2];
      if (r > 140 && b > 110 && r - g > 60 && b - g > 40) crop[i + 3] = 0;
      // 축소 시 배경과 섞인 어두운 자주색 테두리(대형 솥 1.6배에서 분홍 테두리로 보임)
      else if (Math.min(r, b) > 80 && Math.abs(r - b) < 45 && g < Math.min(r, b) * 0.55) crop[i + 3] = 0;
    }
    await sharp(crop, { raw: { width: tw, height: th, channels: 4 } }).png().toFile(join(OUT, key + '.png'));
    return console.log(key, `cell → ${tw}x${th}`);
  }
  let bx0 = x1, by0 = y1, bx1 = -1, by1 = -1;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (data[(y * W + x) * 4 + 3] < 128) continue;
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
  if (bx1 < 0) return console.warn('비어 있음:', key);
  const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
  const crop = await img.clone().extract({ left: bx0, top: by0, width: bw, height: bh }).png().toBuffer();
  const k = fixed ? Math.min(tw / (x1 - x0), th / (y1 - y0)) : Math.min(tw / bw, th / bh);
  const rw = Math.max(1, Math.round(bw * k)), rh = Math.max(1, Math.round(bh * k));
  const raw = await sharp(crop).resize(rw, rh, { kernel: 'nearest' }).raw().toBuffer();
  // 분홍 테두리(배경 번짐) 제거
  for (let i = 0; i < raw.length; i += 4) {
    const r = raw[i], g = raw[i + 1], b = raw[i + 2];
    if (r > 140 && b > 110 && r - g > 60 && b - g > 40) raw[i + 3] = 0;
  }
  const small = await sharp(raw, { raw: { width: rw, height: rh, channels: 4 } }).png().toBuffer();
  const out = join(OUT, key + '.png');
  await sharp({ create: { width: tw, height: th, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: small, left: Math.floor((tw - rw) / 2), top: th - rh }])
    .png().toFile(out);
  for (const c of COPIES[key] || []) copyFileSync(out, join(OUT, c + '.png'));
  console.log(key, `${bw}x${bh} → ${tw}x${th}`);
}

for (let n = 0; n < layout.length; n++) {
  const [key, tw, th, fixed] = layout[n];
  if (!key) continue;
  // 칸 테두리 선을 피하려고 3% 안쪽만 본다
  const cw = W / COLS, ch = H / ROWS, m = Math.round(cw * 0.03);
  const cx0 = Math.floor((n % COLS) * cw) + m, cx1 = Math.floor(((n % COLS) + 1) * cw) - m;
  const cy0 = Math.floor(Math.floor(n / COLS) * ch) + m, cy1 = Math.floor((Math.floor(n / COLS) + 1) * ch) - m;
  if (Array.isArray(key)) {
    const part = (cx1 - cx0) / key.length;
    for (let i = 0; i < key.length; i++) await emit(key[i], Math.floor(cx0 + i * part), cy0, Math.floor(cx0 + (i + 1) * part), cy1, tw, th, fixed);
  } else await emit(key, cx0, cy0, cx1, cy1, tw, th, fixed);
}
