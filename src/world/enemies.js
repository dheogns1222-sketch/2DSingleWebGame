// World 씬 믹스인: enemies
import Phaser from 'phaser';
import { ITEMS, ENEMIES, SLOT_LEVELS, MINI_SKILL } from '../data.js';
import { stats, addItem, gainExp } from '../state.js';
import { sfx } from '../audio.js';

export const enemiesMethods = {

  spawnEnemy(x, y, type, elite = false) {
    if (!this.M.enemies && !this.M.world && !type) return;
    type = type || this.enemyTypeAt(x, y);
    const def = ENEMIES[type];
    const lvBoost = 1 + 0.06 * Math.max(0, this.state.lv - 1);
    const tex = this.textures.exists(type) ? type : 'slime';
    const e = this.enemies.create(x, y, tex);
    e.def = def; e.type = type;
    e.hp = e.maxHp = Math.round(def.hp * (this.mapId === 'field' ? 1 : lvBoost));
    e.slow = 0; e.poison = 0; e.shot = Phaser.Math.FloatBetween(1, 2.5); e.hitT = 0;
    e.body.setSize(Math.min(e.width - 4, def.mini ? 18 : 10), Math.min(e.height - 6, def.mini ? 16 : 9)).setOffset(e.width / 2 - Math.min(e.width - 4, def.mini ? 18 : 10) / 2, e.height - Math.min(e.height - 6, def.mini ? 16 : 9) - 2);
    e.baseScale = 1;
    if (elite) {
      e.elite = true; e.baseScale = 1.5; e.setScale(1.5);
      e.hp = e.maxHp = e.maxHp * 3.5;
      e.setTint(0xffd27f);
      e.eliteTint = 0xffd27f;
    }
    e.phaseT = Math.random() * 6;
    e.setAlpha(0);
    this.tweens.add({ targets: e, alpha: 1, duration: 300 });
    return e;
  },

  spawnLoop(dt) {
    const M = this.M;
    if ((!M.enemies && !M.world) || !this.spawnPts.length) return;
    // 보스전 중(깨어난 보스 + 플레이어가 아레나 안)에는 일반 스폰 중지 — 쫄병은 보스 패턴으로만
    if (this.boss?.active && this.boss.awake && this.inArena(this.player.x, this.player.y)) return;
    this.spawnTimer += dt;
    const pl = this.player;
    if (M.world) for (const e of [...this.enemies.getChildren()]) if (!e.def.mini && Phaser.Math.Distance.Between(e.x, e.y, pl.x, pl.y) > 640) e.destroy();
    const n = this.enemies.getChildren().filter((e) => !e.isBoss && !e.def.mini).length;
    if (this.spawnTimer < M.spawnEvery || n >= M.cap) return;
    this.spawnTimer = 0;
    const view = this.cameras.main.worldView;
    let pts = this.spawnPts.filter((p) => !Phaser.Geom.Rectangle.Contains(view, p.x, p.y));
    if (M.world) pts = pts.filter((p) => Phaser.Math.Distance.Between(p.x, p.y, pl.x, pl.y) < 420);
    if (M.world && !pts.length) return;
    const p = Phaser.Utils.Array.GetRandom(pts.length ? pts : this.spawnPts);
    const count = Phaser.Math.Between(M.pack?.[0] || 2, M.pack?.[1] || 4);
    for (let i = 0; i < count; i++) this.spawnEnemy(p.x + Phaser.Math.Between(-20, 20), p.y + Phaser.Math.Between(-20, 20), null, i === 0 && Math.random() < (M.elite || 0.08));
  },

  updateEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies.getChildren()) {
      if (!e.active || e.isBoss) continue;
      if (!this.state.seen[e.type] && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 120) {
        this.state.seen[e.type] = true;
        this.ui.toast(`도감 등록: ${e.def.name}`, '#d2b4de');
      }
      e.slow = Math.max(0, e.slow - dt);
      if (e.stun > 0) { e.stun -= dt; e.setVelocity(0, 0); if (e.stun <= 0) e.clearTint(); continue; }
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.poison > 0) { e.poison -= dt; e.pt = (e.pt || 0) + dt; if (e.pt > 0.5) { e.pt = 0; this.damageEnemy(e, 3, '#c39bd3'); if (!e.active) continue; } }
      const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
      let spd = e.def.spd * (e.slow > 0 ? 0.45 : 1);
      if (e.hitT > 0) spd *= 0.3;
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.home && Phaser.Math.Distance.Between(e.x, e.y, e.home.x, e.home.y) > 150) { this.physics.moveTo(e, e.home.x, e.home.y, e.def.spd); continue; }
      if (e.def.mini && d < 160) this.ui.bossBar(e.def.name, e.hp / e.maxHp);
      if (d > 260) { e.setVelocity(0, 0); continue; }
      if (e.def.ranged) {
        const want = d < 70 ? -1 : d > 110 ? 1 : 0;
        e.setVelocity(Math.cos(ang) * spd * want, Math.sin(ang) * spd * want);
        e.shot -= dt;
        if (e.shot <= 0 && d < 180) { e.shot = 2.2; this.enemyShot(e.x, e.y, ang, 95, e.def.dmg, 'ebullet'); }
      } else {
        const wob = e.def.flyer ? Math.sin(this.time.now / 200 + e.x) * 0.6 : 0;
        e.setVelocity(Math.cos(ang + wob) * spd, Math.sin(ang + wob) * spd);
      }
      e.setFlipX(p.x < e.x);
      e.setDepth(e.y);
      if (e.slow > 0) e.setTint(0x9ee7ff); else if (e.poison > 0) e.setTint(0xd2b4de); else if (e.hitT <= 0) { if (e.eliteTint) e.setTint(e.eliteTint); else e.clearTint(); }
      if (!e.morphing) { e.phaseT += dt * (e.def.flyer ? 9 : 5); const k = Math.sin(e.phaseT) * 0.07; e.setScale(e.baseScale * (1 + k), e.baseScale * (1 - k)); }
    }
  },

  enemyShot(x, y, ang, spd, dmg, tex) {
    const b = this.ebullets.create(x, y, tex);
    b.setVelocity(Math.cos(ang) * spd, Math.sin(ang) * spd).setDepth(700);
    b.body.setSize(4, 4);
    b.dmg = dmg;
    this.time.delayedCall(4000, () => b.active && b.destroy());
  },

  damageEnemy(e, dmg, color) {
    if (!e.active) return;
    const amt = Math.max(1, Math.round(dmg));
    e.hp -= amt;
    e.hitT = 0.12;
    e.setTintFill(0xffffff);
    this.time.delayedCall(60, () => { if (!e.active) return; if (e.eliteTint) e.setTint(e.eliteTint); else if (e.sealed) e.setTint(0x6a5a8a); else e.clearTint(); });
    if (!e.isBoss) this.morph(e, 1.25, 0.75, 60);
    this.floatText(e.x, e.y - (e.isBoss ? 20 : 4), amt, color || (e.isBoss ? '#ffd166' : '#ffffff'));
    sfx('hit');
    if (e.isBoss) this.ui.bossBar(e.def.name, e.hp / e.maxHp);
    if (e.hp <= 0) this.killEnemy(e);
  },

  killEnemy(e) {
    const s = this.state;
    if (e.isBoss) return this.killBoss(e);
    const def = e.def;
    this.fx.spawn('poof', e.x, e.y + 4);
    const [item, chance] = def.drop;
    if (e.elite || Math.random() < chance) this.dropItem(e.x, e.y, item);
    if (e.elite) { this.dropItem(e.x - 4, e.y, item); this.fx.spawn('collect', e.x, e.y, { palette: ['#7d6608', '#f1c40f', '#ffffff'] }); }
    const gold = Phaser.Math.Between(def.gold[0], def.gold[1]);
    if (gold) this.dropItem(e.x + 4, e.y, 'gold', gold);
    if (e.mini) {
      s.flags[e.mini] = true;
      this.ui.bossBar(null);
      this.fx.spawn('bigBoom', e.x, e.y);
      this.shake(300, 0.01);
      for (let k = 0; k < 3; k++) this.dropItem(e.x + k * 4, e.y, item);
      this.dropItem(e.x, e.y + 4, Math.random() < 0.5 ? 'hp_potion2' : 'rage_potion');
      this.ui.toast(`필드 보스 ${def.name} 처치!`, '#f1c40f', 'combat');
      if (MINI_SKILL[e.type]) this.grantSkill(MINI_SKILL[e.type], def.name + ' 전리품');
    }
    e.destroy();
    this.giveExp(def.exp * (e.elite ? 4 : 1));
    s.kills = (s.kills || 0) + 1;
    this.questEvent({ type: 'kill', target: e.type });
  },

  giveExp(n) {
    const ups = gainExp(this.state, n);
    if (ups) {
      sfx('level');
      this.fx.spawn('levelUp', this.player.x, this.player.y + 8, { follow: this.player });
      this.ui.toast(`레벨 업! Lv.${this.state.lv}`, '#2ad4c0');
      this.syncLevelSkills(true);
      const si = SLOT_LEVELS.indexOf(this.state.lv);
      if (si >= 3) this.ui.toast(`스킬 슬롯 ${['A', 'S', 'D', 'F', 'G', 'H'][si]}가 열렸다 (K)`, '#2ad4c0');
    }
  },

  dropItem(x, y, item, amount = 1) {
    const d = this.drops.create(x, y, item === 'gold' ? 'coin' : 'drop');
    if (item !== 'gold') d.setTint(Phaser.Display.Color.HexStringToColor(ITEMS[item].color).color);
    d.item = item; d.amount = amount; d.t = 0;
    d.setDepth(5);
    d.setVelocity(Phaser.Math.Between(-40, 40), Phaser.Math.Between(-40, 40)).setDamping(true).setDrag(0.05);
  },

  updateDrops() {
    const p = this.player;
    for (const d of this.drops.getChildren()) {
      const dist = Phaser.Math.Distance.Between(d.x, d.y, p.x, p.y);
      if (dist < 46) this.physics.moveToObject(d, p, 160);
    }
  },

  pickup(d) {
    if (!d.active) return;
    const s = this.state;
    if (d.item === 'gold') { s.gold += d.amount; sfx('pick'); }
    else {
      addItem(s, d.item, d.amount);
      this.ui.toast(`+ ${ITEMS[d.item].name}`, ITEMS[d.item].color, 'loot');
      this.fx.spawn('collect', d.x, d.y);
      sfx('pick');
      this.questEvent({ type: 'collect', target: d.item, n: d.amount }); // 드롭·보물상자 줍기
    }
    d.destroy();
  },

  hurtPlayer(dmg, src) {
    const p = this.player, s = this.state;
    if (p.inv > 0 || p.dash > 0) return;
    const st = stats(s);
    let amt = Math.max(1, Math.round(dmg - st.def * 0.6));
    if (s.buffs.shield > 0 && s.shieldHp > 0) {
      const ab = Math.min(s.shieldHp, amt); s.shieldHp -= ab; amt -= ab;
      this.floatText(p.x, p.y - 14, '방어 ' + ab, '#5dade2');
      if (s.shieldHp <= 0) s.buffs.shield = 0;
      if (amt <= 0) { p.inv = 0.3; return; }
    }
    s.hp -= amt;
    p.inv = 0.7;
    p.hurtT = 0.22;
    this.floatText(p.x, p.y - 6, amt, '#ff6b6b');
    this.shake(90, 0.006);
    sfx('hurt');
    if (src) { const a = Math.atan2(p.y - src.y, p.x - src.x); p.setVelocity(Math.cos(a) * 160, Math.sin(a) * 160); }
    if (s.hp <= 0) this.die();
  },

  die() {
    const s = this.state;
    const lost = Math.floor(s.gold * 0.3);
    s.gold -= lost;
    s.hp = 1;
    this.ui.dialog('뭉치', [`...정신 차려, 꼬마! 마을까지 끌고 왔어.`, `흘린 골드 ${lost} G는 포기해. 재료는 무사해.`], () => {
      s.hp = stats(s).hp; s.mp = stats(s).mp;
      this.enterMap('town', 'P');
    });
  },
};
