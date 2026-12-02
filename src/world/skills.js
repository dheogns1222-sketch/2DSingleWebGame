// World 씬 믹스인: skills
import Phaser from 'phaser';
import { SKILLS, SLOT_LEVELS } from '../data.js';
import { stats, maxSlots } from '../state.js';
import { resolveSkill, skillLv } from '../sim/skillLevels.js';
import { sfx } from '../audio.js';

export const skillsMethods = {

  castSlot(i) {
    const s = this.state;
    if (i >= maxSlots(s)) return this.ui.toast(`Lv${SLOT_LEVELS[i]}에 열리는 슬롯이다`, '#aaa');
    const id = s.slots[i];
    if (!id) return this.ui.toast('빈 슬롯이다. K에서 스킬을 지정하자', '#aaa');
    this.castSkill(id);
  },

  /** 스킬 시전 — 데이터(SKILLS)의 type·필드만으로 동작이 정해진다 */
  castSkill(id) {
    const s = this.state, sk = resolveSkill(id, skillLv(s, id) || 1), p = this.player;
    if (!sk || !p) return;
    if (this.cool[id] > 0) return;
    if (s.mp < sk.mp) return this.ui.toast('마력이 부족하다', '#85c1e9', 'combat');
    if (this.M.safe && !['heal_mist', 'mana_shield', 'recall'].includes(id)) return this.ui.toast('마을에서는 마법을 아끼자', '#aaa', 'combat');
    const st = stats(s);
    const dmg = st.atk * sk.mult;
    if (sk.type === 'auto') {
      const t = this.nearestEnemy(p.x, p.y, sk.range);
      if (!t) return this.ui.toast('사거리 안에 대상이 없다', '#aaa', 'combat');
      if (sk.chain) this.castChain(t, sk, dmg);
      else if (sk.strike) {
        const x = t.x, y = t.y;
        const warn = this.add.graphics().setDepth(5).setPosition(x, y);
        warn.lineStyle(2, 0xe74c3c, 0.9).strokeCircle(0, 0, sk.radius).fillStyle(0xe74c3c, 0.15).fillCircle(0, 0, sk.radius);
        this.tweens.add({ targets: warn, alpha: 0.3, yoyo: true, repeat: 3, duration: 90 });
        this.time.delayedCall(sk.strike * 1000, () => { warn.destroy(); this.blast(x, y, sk.radius, dmg, 0xe74c3c, 'bigBoom'); this.shake(260, 0.012); });
      } else {
        for (let k = 0; k < (sk.shots || 1); k++) {
          const spread = (sk.shots || 1) > 1 ? (k - ((sk.shots || 1) - 1) / 2) * 0.9 : 0;
          const a = Math.atan2(t.y - p.y, t.x - p.x) + spread;
          const b = this.shoot(id === 'ice_shard' || id === 'wind_blade' ? 'bolt' : 'ember', new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), sk.speed || 200, st.atk, sk.mult, { explode: sk.radius || 0, life: 1.6, target: t });
          b.slowOnHit = sk.slow || 0; b.pierce = !!sk.pierce;
          if (id === 'ice_shard' || id === 'wind_blade') b.setTint(Phaser.Display.Color.HexStringToColor(sk.color).color).setScale(1.4, 0.8);
        }
      }
      sfx('shoot');
    } else if (sk.type === 'instant') {
      if (sk.dash) {
        p.dash = 0.18; p.inv = Math.max(p.inv, 0.3);
        p.setVelocity(p.dir.x * 340, p.dir.y * 340);
        this.fx.spawn('blinkOut', p.x, p.y);
        this.morph(p, 0.7, 1.3, 120);
        sfx('dash');
      } else if (sk.channel) {
        return this.startRecall(id, sk);
      } else if (sk.heal) {
        const st2 = stats(s);
        s.hp = Math.min(st2.hp, s.hp + st2.hp * sk.heal);
        this.fx.spawn('heal', p.x, p.y + 8);
        this.ring(p.x, p.y, 28, 0x7bd389, 500, 0.15);
        this.floatText(p.x, p.y - 12, '+' + Math.round(st2.hp * sk.heal), '#7bd389');
        sfx('pick');
      } else if (sk.buff) {
        s.buffs[sk.buff] = sk.dur;
        if (sk.buff === 'shield') s.shieldHp = sk.absorb || 60;
        this.ring(p.x, p.y, 22, Phaser.Display.Color.HexStringToColor(sk.color).color, 600, 0.2);
        this.fx.spawn('heal', p.x, p.y + 8, { palette: ['#1b2631', sk.color, '#ffffff'] });
        this.ui.toast(`${sk.name}! (${sk.dur}초)`, sk.color, 'combat');
        sfx('level');
      } else if (sk.freeze) {
        this.ring(p.x, p.y, sk.radius, 0xa569bd, 700, 0.12);
        for (const e of this.enemies.getChildren()) if (e.active && !e.sealed && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < sk.radius + 8) { e.stun = sk.freeze; e.setTint(0xa569bd); }
        for (const b of this.ebullets.getChildren()) if (Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y) < sk.radius) { b.setVelocity(0, 0); b.frozen = sk.freeze; }
        this.cameras.main.flash(200, 120, 80, 160);
        sfx('boom');
      } else {
        if (sk.fx) this.fx.spawn(sk.fx, p.x, p.y + 6);
        const col = Phaser.Display.Color.HexStringToColor(sk.color).color;
        this.blast(p.x, p.y, sk.radius, dmg, col, null, (e) => this.applyStatus(e, sk));
        this.shake(100, 0.005);
      }
    } else if (sk.type === 'mine') {
      const mines = this.traps.getChildren().filter((m) => m.kind === 'mine' && m.skill === id);
      if (mines.length >= sk.max) { mines[0].destroy(); }
      const m = this.add.image(p.x, p.y + 6, 'mine').setDepth(3).setTint(Phaser.Display.Color.HexStringToColor(sk.color).color);
      m.kind = 'mine'; m.skill = id; m.sk = sk; m.arm = 0.6; m.dmg = dmg; m.life = 40;
      this.traps.add(m);
      this.tweens.add({ targets: m, scale: { from: 0.2, to: 1 }, duration: 250, ease: 'Back.out' });
      this.ring(m.x, m.y, sk.trigger, Phaser.Display.Color.HexStringToColor(sk.color).color, 400, 0.08);
      sfx('pick');
    } else if (sk.type === 'install') {
      const t = sk.range ? this.nearestEnemy(p.x, p.y, sk.range) : null;
      const x = sk.range === 0 ? p.x : t ? t.x : p.x + p.dir.x * 48;
      const y = sk.range === 0 ? p.y : t ? t.y : p.y + p.dir.y * 48;
      const tex = { brazier: 'brazier', lava: 'totem' }[id] || 'rune';
      const z = this.add.image(x, y + 4, this.textures.exists(tex) ? tex : 'totem').setDepth(4);
      z.kind = 'totem'; z.skill = id; z.sk = sk; z.dmg = dmg; z.life = sk.dur; z.tick = 0; z.atk = st.atk;
      this.traps.add(z);
      this.tweens.add({ targets: z, y: z.y - 2, yoyo: true, repeat: -1, duration: 300 });
      const ac = Phaser.Display.Color.HexStringToColor(sk.color).color;
      z.area = this.add.graphics().setDepth(2).setPosition(x, y);
      z.area.fillStyle(ac, sk.mode === 'turret' ? 0.05 : 0.14).fillCircle(0, 0, sk.radius).lineStyle(1, ac, 0.8).strokeCircle(0, 0, sk.radius);
      sfx('boom');
    }
    s.mp -= sk.mp;
    this.cool[id] = sk.cd;
    if (id !== 'recall') { p.castT = 0.28; this.faceToward(this.aimDir(sk.range || 160)); }
  },

  castChain(t, sk, dmg) {
    const p = this.player, list = [t];
    while (list.length < sk.chain) {
      const last = list[list.length - 1];
      const nx = this.enemies.getChildren().filter((e) => e.active && !e.sealed && !list.includes(e) && Phaser.Math.Distance.Between(e.x, e.y, last.x, last.y) < 90)
        .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, last.x, last.y) - Phaser.Math.Distance.Between(b.x, b.y, last.x, last.y))[0];
      if (!nx) break;
      list.push(nx);
    }
    const g = this.add.graphics().setDepth(850);
    g.lineStyle(3, 0x8e44ad, 1);
    let px = p.x, py = p.y;
    list.forEach((e, k) => {
      g.lineBetween(px, py, e.x, e.y); px = e.x; py = e.y;
      this.time.delayedCall(k * 70, () => { if (e.active) { this.fx.spawn('darkBoom', e.x, e.y); this.damageEnemy(e, dmg); if (e.active) e.slow = 1; } });
    });
    this.tweens.add({ targets: g, alpha: 0, duration: 400, onComplete: () => g.destroy() });
  },

  applyStatus(e, sk) {
    if (!e.active) return;
    if (sk.slow) e.slow = sk.slow;
    if (sk.status === 'poison') e.poison = 4;
    if (sk.status === 'slow') e.slow = 3;
    if (sk.status === 'stun') { e.stun = 1.2; this.floatText(e.x, e.y - 10, '기절', '#f7dc6f'); }
    if (sk.status === 'gold' && !e.isBoss) this.dropItem(e.x, e.y, 'gold', Phaser.Math.Between(3, 9));
  },

  /** 마을 귀환: 집중 시간 동안 움직이거나 맞으면 취소 */
  startRecall(id, sk) {
    if (this.M.safe) return this.ui.toast('이미 마을이다', '#aaa');
    if (this.boss && this.boss.awake && this.boss.active) return this.ui.toast('보스의 기운이 귀환을 막는다!', '#ff8a8a', 'combat');
    if (this.recalling) return;
    const p = this.player;
    this.recalling = { t: sk.channel, x: p.x, y: p.y, hp: this.state.hp };
    this.ui.castBar('마을 귀환', sk.channel);
    this.recallFx = this.ring(p.x, p.y, 18, 0x5dade2, sk.channel * 1000, 0.25);
    sfx('dash');
  },
  updateRecall(dt) {
    const r = this.recalling;
    if (!r) return;
    const p = this.player;
    if (Phaser.Math.Distance.Between(p.x, p.y, r.x, r.y) > 4 || this.state.hp < r.hp) {
      this.recalling = null; this.ui.castBar(null); this.ui.toast('귀환이 취소됐다', '#aaa', 'combat');
      return;
    }
    r.t -= dt;
    if (r.t <= 0) {
      this.recalling = null; this.ui.castBar(null);
      this.cool.recall = resolveSkill('recall').cd;
      this.fx.spawn('blinkOut', p.x, p.y, { palette: ['#1b4f72', '#5dade2', '#ffffff'] });
      this.cameras.main.fadeOut(300, 255, 255, 255);
      this.time.delayedCall(320, () => this.enterMap('town', 'P'));
    }
  },

  /** 지뢰(매설)·설치형 갱신 */
  updateTraps(dt) {
    const p = this.player;
    for (const m of [...this.traps.getChildren()]) {
      m.life -= dt;
      const sk = m.sk;
      if (m.kind === 'mine') {
        m.arm -= dt;
        m.setAlpha(m.arm > 0 ? 0.5 : 0.85 + Math.sin(this.time.now / 120) * 0.15);
        const hit = m.arm <= 0 && this.enemies.getChildren().some((e) => e.active && !e.sealed && (e.x - m.x) ** 2 + (e.y - m.y) ** 2 < (sk.trigger + 6) ** 2);
        if (hit || m.life <= 0) {
          if (hit) {
            const col = Phaser.Display.Color.HexStringToColor(sk.color).color;
            const fxn = { poison: 'sporeBurst', stun: 'smallBoom', slow: 'smallBoom', gold: 'bigBoom' }[sk.status] || 'smallBoom';
            this.blast(m.x, m.y, sk.radius, m.dmg, col, fxn, (e) => this.applyStatus(e, sk));
          }
          m.destroy();
        }
      } else if (m.kind === 'totem') {
        if (sk.follow) { m.x = Phaser.Math.Linear(m.x, p.x - 14, 0.1); m.y = Phaser.Math.Linear(m.y, p.y - 10, 0.1); m.area.setPosition(m.x, m.y); }
        m.tick -= dt;
        if (m.tick <= 0) {
          m.tick = sk.interval || 0.5;
          if (sk.mode === 'turret') {
            const t = this.nearestEnemy(m.x, m.y, sk.radius);
            if (t) {
              const b = this.shoot('bolt', new Phaser.Math.Vector2(t.x - m.x, t.y - m.y).normalize(), 230, m.atk, sk.mult, { from: m, target: t, explode: sk.explode || 0 });
              this.morph(m, 1.2, 0.8, 80);
            }
          } else {
            const col = Phaser.Display.Color.HexStringToColor(sk.color).color;
            this.blast(m.x, m.y - 4, sk.radius, m.dmg, col, sk.fx || null, (e) => this.applyStatus(e, sk));
            if (sk.heal && (p.x - m.x) ** 2 + (p.y - m.y) ** 2 < sk.radius ** 2) {
              const st = stats(this.state);
              this.state.hp = Math.min(st.hp, this.state.hp + sk.heal);
            }
          }
        }
        if (m.life <= 0) { m.area.destroy(); m.destroy(); }
      }
    }
    for (const b of this.ebullets.getChildren()) if (b.frozen > 0) { b.frozen -= dt; if (b.frozen <= 0) b.destroy(); }
  },

  /** 레벨에 맞는 해금 스킬 지급 */
  syncLevelSkills(announce) {
    const s = this.state;
    for (const [id, sk] of Object.entries(SKILLS)) if (sk.src === 'level' && s.lv >= sk.lv && !s.skills.includes(id)) this.grantSkill(id, announce ? '레벨 해금' : null);
  },
  grantSkill(id, why) {
    const s = this.state;
    if (s.skills.includes(id)) return;
    s.skills.push(id);
    const free = s.slots.findIndex((x, i) => !x && i < maxSlots(s));
    if (free >= 0) s.slots[free] = id;
    if (why) {
      this.ui.toast(`✦ 새 마법 습득: ${SKILLS[id].name} (${why}) — K에서 슬롯 지정`, SKILLS[id].color);
      if (this.player) this.fx.spawn('levelUp', this.player.x, this.player.y + 8, { follow: this.player, palette: ['#1b2631', SKILLS[id].color, '#ffffff'] });
    }
  },
  assignSlot(i, skill) {
    const s = this.state;
    if (i >= maxSlots(s)) return;
    if (skill && !s.skills.includes(skill)) return;
    const prev = s.slots.indexOf(skill);
    if (skill && prev >= 0) s.slots[prev] = s.slots[i];
    s.slots[i] = skill;
  },
};
