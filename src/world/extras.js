// World 씬 확장: NPC·구출·낚시·숨은 벽·필드 보스·환경 FX·좌표/지도
import Phaser from 'phaser';
import { TILE, ITEMS, ENEMIES, MAPS, SMITH_SHOP } from '../data.js';
import { addItem, hint, gainExp } from '../state.js';
import { regionAt, REGION_NAMES, REGION_ENEMIES, MINI_AT } from '../worldgen.js';
import { sfx } from '../audio.js';

const NPCS = {
  e: { key: 'npc_elder', name: '장로 오르반' },
  g: { key: 'npc_girl', name: '꼬마 미아' },
  s: { key: 'npc_smith', name: '대장장이 브론' },
  f: { key: 'npc_fisher', name: '어부 할아범' },
};
// 구출 대상: 던전 → 마을 자리(4/5/6)
const RESCUE = {
  d1: { spot: '4', key: 'npc_girl', name: '약초꾼 레아', reward: ['glowshroom', 3], line: '이끼 군주의 포자에 갇혀 있었어요... 고마워요! 마을에서 약초를 나눠 드릴게요.' },
  d2: { spot: '5', key: 'npc_smith', name: '광부 토르', reward: ['hard_shell', 3], line: '용암 속에서 살아 나가나 했는데! 마을로 돌아가면 은혜 갚겠소.' },
  d3: { spot: '6', key: 'npc_elder', name: '수도사 엘린', reward: ['ghost_ess', 2], line: '그림자 속에서 빛을 기다렸습니다. 당신이 그 빛이군요.' },
};
const AMBIENT = {
  town: { tex: 'amb_petal', tint: 0xffc0cb, qty: 0.25, gravityY: 6, speedX: [8, 18] },
  field: { tex: 'amb_leaf', tint: 0xffffff, qty: 0.35, gravityY: 8, speedX: [10, 24], extra: { tex: 'amb_firefly', tint: 0xfff3a0, qty: 0.2 } },
  cave: { tex: 'amb_firefly', tint: 0x9be37a, qty: 0.3, gravityY: -4, speedX: [-6, 6] },
  mine: { tex: 'amb_ember', tint: 0xffa040, qty: 0.5, gravityY: -18, speedX: [-8, 8] },
  church: { tex: 'amb_firefly', tint: 0xb0a8d0, qty: 0.25, gravityY: -2, speedX: [-4, 4] },
};

export function installExtras(World) {
  const P = World.prototype;

  /** 확장 오브젝트 배치. 처리했으면 true */
  P.placeExtra = function (ch, cx, cy, tx, ty) {
    const s = this.state, id = this.mapId;
    const solid = (key, depth = cy) => { const o = this.solids.create(cx, cy, key).setDepth(depth); this.objects.add(o); return o; };
    if (NPCS[ch] && this.M.safe) {
      const n = NPCS[ch];
      const o = solid(n.key);
      o.kind = 'npc'; o.npc = ch; o.label = n.name;
      this.npcs.add(o);
      this.bob(o);
      return true;
    }
    if ('456'.includes(ch) && this.M.safe) {
      const d = { 4: 'd1', 5: 'd2', 6: 'd3' }[ch];
      if (!s.flags['rescued_' + d]) return true;
      const r = RESCUE[d];
      const o = solid(r.key);
      o.kind = 'npc'; o.npc = 'r' + d; o.label = r.name;
      o.setTint(0xd6eaf8);
      this.bob(o);
      return true;
    }
    if (ch === 'V') {
      const done = s.flags['rescued_' + id];
      const o = solid(done ? 'cage_open' : 'cage');
      if (!done) { o.kind = 'cage'; o.label = '갇힌 사람 구하기'; }
      return true;
    }
    if (ch === 'x') {
      if (s.flags[`crack_${id}_${tx}_${ty}`]) return true;
      const o = solid('crack');
      o.kind = 'crack'; o.key = `crack_${id}_${tx}_${ty}`; o.label = '금 간 벽 (폭발로 부술 수 있다)';
      return true;
    }
    if (ch === 'p') { solid('ruin_pillar'); return true; }
    if (ch === 'm') { const o = this.add.image(cx, cy, 'blue_shrooms').setDepth(2); this.objects.add(o); this.tweens.add({ targets: o, alpha: 0.7, yoyo: true, repeat: -1, duration: 900 }); return true; }
    if (ch === 'c') { const o = solid('campfire'); this.tweens.add({ targets: o, scaleY: 1.08, yoyo: true, repeat: -1, duration: 180 }); return true; }
    if (ch === 'b' && this.M.world) { const o = solid(regionAt(tx, ty) === 'forest' || Math.random() < 0.4 ? 'big_tree' : 'deco_field', cy + 8); o.body.setSize(10, 8).setOffset(o.width / 2 - 5, o.height - 10); return true; }
    if (ch === 'Q') {
      const type = MINI_AT[tx + ',' + ty];
      if (type && !s.flags[`mini_${tx}_${ty}`]) { const e = this.spawnEnemy(cx, cy, type); if (e) { e.mini = `mini_${tx}_${ty}`; e.home = { x: cx, y: cy }; } }
      return true;
    }
    if (ch === 'E' && this.M.world) { this.spawnPts.push({ x: cx, y: cy, region: regionAt(tx, ty) }); return true; }
    return false;
  };

  P.enemyTypeAt = function (x, y) {
    if (!this.M.world) return Phaser.Utils.Array.GetRandom(this.M.enemies);
    return Phaser.Utils.Array.GetRandom(REGION_ENEMIES[regionAt(Math.floor(x / TILE), Math.floor(y / TILE))]);
  };

  // ---------- NPC ----------
  P.npcTalk = function (o) {
    const s = this.state, f = s.flags;
    const n = o.npc;
    const rescued = ['d1', 'd2', 'd3'].filter((d) => f['rescued_' + d]).length;
    if (n === 'e') {
      const lines = [];
      if (!f.quest_rescue) { f.quest_rescue = true; lines.push('젊은 연금술사여, 마을 사람 셋이 군주들의 소굴에 끌려갔다네.', '이끼 동굴, 잿불 광산, 그림자 성당... 우리 이웃들을 데려와 주게. (도감 옆 퀘스트에 기록)'); }
      const paid = f.rescue_paid || 0;
      if (rescued > paid) {
        const gold = 80 * (rescued - paid);
        s.gold += gold; f.rescue_paid = rescued;
        lines.push(`${rescued}명이나 돌아왔군! 마을의 감사를 받게. (${gold} G)`);
        if (rescued === 3 && !f.rescue_done) { f.rescue_done = true; addItem(s, 'lava_charm'); this.grantSkill('blessing', '구출 퀘스트'); lines.push('모두 돌아왔어! 옛 연금술사가 남긴 부적과, 마을의 축복 주문을 주지.'); }
      } else if (f.quest_rescue) lines.push(`아직 ${3 - rescued}명이 남아 있네. 던전 곁방의 철창을 살펴보게.`);
      return this.ui.dialog('장로 오르반', lines);
    }
    if (n === 'g') return this.ui.dialog('꼬마 미아', [Phaser.Utils.Array.GetRandom(['들판 남서쪽 폐허 탑 아래 벽에 금이 가 있어! 펑 하면 열릴지도?', '호수에선 가끔 금빛으로 반짝이는 물고기가 튀어 올라!', '밤이면 늪에서 도깨비불이 춤춘대. 무서워...', '킹 슬라임을 봤어! 늪 남쪽에 산대!'])]);
    if (n === 's') return this.ui.dialog('대장장이 브론', ['좋은 장비는 좋은 재료에서 나오지. 둘러보게.'], () => this.ui.openShop(SMITH_SHOP, '브론의 대장간'));
    if (n === 'f') {
      if (!s.inv.rod) { addItem(s, 'rod'); return this.ui.dialog('어부 할아범', ['낚시를 해 본 적 있나? 이 낚싯대를 주지.', '물가에 서서 Space! 찌가 초록 칸에 들어왔을 때 다시 Space를 누르면 된다네.', '거울 호수에선 은빛 송어, 운이 좋으면 황금 잉어도 문다네.']); }
      return this.ui.dialog('어부 할아범', ['붕어는 물·풀과 끓이면 수프가 되지. 황금 잉어는... 전설이야.']);
    }
    if (n.startsWith('r')) return this.ui.dialog(o.label, ['당신 덕분에 다시 마을에 왔어요. 늘 고마워요!']);
  };

  P.freeCage = function (o) {
    const s = this.state, r = RESCUE[this.mapId];
    if (!r) return;
    s.flags['rescued_' + this.mapId] = true;
    o.setTexture('cage_open'); o.kind = null;
    addItem(s, r.reward[0], r.reward[1]);
    this.fx.spawn('collect', o.x, o.y, { palette: ['#1b4f72', '#aed6f1', '#ffffff'] });
    sfx('level');
    this.ui.dialog(r.name, [r.line, `(${ITEMS[r.reward[0]].name} ×${r.reward[1]}을 받았다. 마을로 돌아가면 다시 만날 수 있다.)`]);
    this.saveNow(true);
  };

  // ---------- 숨은 벽 ----------
  P.breakCracks = function (x, y, r) {
    for (const o of [...this.objects.getChildren()]) {
      if (o.kind !== 'crack' || !o.active) continue;
      if ((o.x - x) ** 2 + (o.y - y) ** 2 > (r + 10) ** 2) continue;
      this.state.flags[o.key] = true;
      this.fx.spawn('bigBoom', o.x, o.y + 6);
      this.shake(250, 0.01);
      this.ui.toast('벽이 무너지며 숨겨진 길이 드러났다!', '#f7dc6f');
      sfx('level');
      o.destroy();
    }
  };

  // ---------- 낚시 ----------
  P.nearWater = function () {
    if (!this.M.world && !this.M.safe) return false;
    const p = this.player, tx = Math.floor(p.x / TILE), ty = Math.floor((p.y + 4) / TILE);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.grid[ty + dy]?.[tx + dx] === '~') return true;
    return false;
  };
  P.startFish = function () {
    const s = this.state;
    if (!s.inv.rod) return this.ui.toast('낚싯대가 없다. 마을 어부를 찾아가 보자.', '#aaa');
    const lake = this.M.world && regionAt(Math.floor(this.player.x / TILE), Math.floor(this.player.y / TILE)) === 'lake';
    this.fishing = true;
    this.player.setVelocity(0, 0);
    this.ui.fishing(lake, (ok, quality) => {
      this.fishing = false;
      if (!ok) { this.ui.toast('...놓쳤다!', '#aaa'); sfx('fail'); return; }
      const roll = Math.random() + quality * 0.15;
      const fish = lake && roll > 1.0 ? 'fish_gold' : lake && roll > 0.55 ? 'fish_silver' : roll > 0.9 ? 'fish_silver' : 'fish_carp';
      addItem(s, fish);
      hint(s, { fish_carp: 'fish_soup', fish_silver: 'silver_tonic', fish_gold: 'gold_elixir' }[fish], 1);
      this.fx.spawn('collect', this.player.x, this.player.y - 6, { palette: ['#1b4f72', '#5dade2', '#ffffff'] });
      this.ui.toast(`${ITEMS[fish].name}을(를) 낚았다!${fish === 'fish_gold' ? ' ✨' : ''}`, ITEMS[fish].color, 'loot');
      sfx('level');
      this.giveExp(fish === 'fish_gold' ? 40 : 4);
    });
  };

  // ---------- 환경 FX ----------
  P.setupAmbient = function () {
    if (this.ambient) { this.ambient.destroy(); this.ambient = null; }
    if (this.ambient2) { this.ambient2.destroy(); this.ambient2 = null; }
    const A = AMBIENT[this.M.theme];
    if (!A) return;
    const mk = (cfg) => {
      if (!this.textures.exists(cfg.tex)) return null;
      return this.add.particles(0, 0, cfg.tex, {
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-20, -20, 520, 310) },
        lifespan: 5000, frequency: 1000 / (cfg.qty * 10), quantity: 1,
        speedX: { min: (cfg.speedX || [-5, 5])[0], max: (cfg.speedX || [-5, 5])[1] }, speedY: { min: -4, max: 4 },
        gravityY: cfg.gravityY || 0, scale: { start: 1, end: 0.6 }, alpha: { start: 0.9, end: 0 },
        rotate: { min: 0, max: 360 }, tint: cfg.tint, blendMode: cfg.tex === 'amb_leaf' || cfg.tex === 'amb_petal' ? 'NORMAL' : 'ADD',
      }).setDepth(790);
    };
    this.ambient = mk(A);
    if (A.extra) this.ambient2 = mk(A.extra);
  };
  P.updateAmbient = function () {
    const v = this.cameras.main.worldView;
    for (const em of [this.ambient, this.ambient2]) if (em) em.setPosition(v.x, v.y);
  };

  // ---------- 좌표·지도 ----------
  P.locationText = function () {
    const p = this.player, tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
    const reg = this.M.world ? REGION_NAMES[regionAt(tx, ty)] + ' · ' : '';
    return `${reg}X ${tx} · Y ${ty}`;
  };
  P.mapMarks = function () {
    const marks = [];
    for (const e of this.enemies.getChildren()) if (e.active) marks.push([e.x / TILE, e.y / TILE, e.isBoss || e.def.mini ? '#ff3b3b' : '#ff8a8a', e.isBoss || e.def.mini ? 3 : 2]);
    for (const o of this.objects.getChildren()) {
      if (o.kind === 'link') marks.push([o.x / TILE, o.y / TILE, o.locked ? '#7f8c8d' : '#c39bd3', 3]);
      else if (o.kind === 'npc') marks.push([o.x / TILE, o.y / TILE, '#f7dc6f', 3]);
      else if (o.kind === 'chest') marks.push([o.x / TILE, o.y / TILE, '#f1c40f', 2]);
      else if (o.kind === 'cage') marks.push([o.x / TILE, o.y / TILE, '#5dade2', 3]);
      else if (o.kind === 'cauldron') marks.push([o.x / TILE, o.y / TILE, '#2ad4c0', 3]);
    }
    return marks;
  };
}
