// World 씬 믹스인: combat
import Phaser from 'phaser';
import { stats } from '../state.js';
import { sfx } from '../audio.js';
import { DASH, dashInfo, tryDash, clampDashSpeed } from '../sim/dash.js';

export const combatMethods = {

  movePlayer(dt, st) {
    const p = this.player, K = this.keys;
    p.inv = Math.max(0, p.inv - dt);
    p.atkCd = Math.max(0, p.atkCd - dt);
    if (p.dash > 0) {
      p.dash -= dt;
      p.setAlpha(0.6);
      // 잔상 3개: 대시 중 일정 간격으로 현재 모습을 남기고 서서히 사라짐
      // 프레임 지연 시 한 프레임 이동량 제한(터널링 방지)
      const sp = clampDashSpeed(p.dashSp, dt);
      p.setVelocity(p.dir.x * sp, p.dir.y * sp);
      p.aiT = (p.aiT || 0) - dt;
      if (p.aiT <= 0 && p.aiN < 3) {
        p.aiN++; p.aiT = DASH.time / 3;
        const g = this.add.image(p.x, p.y, p.texture.key, p.frame.name).setFlipX(p.flipX).setDepth(p.y + 3).setAlpha(0.45).setTint(0x5dade2);
        this.tweens.add({ targets: g, alpha: 0, duration: 280, onComplete: () => g.destroy() });
      }
      if (p.dash <= 0) { p.setAlpha(1); p.setVelocity(0, 0); this.dashArrive(); }
      return;
    }
    let vx = (K.RIGHT.isDown ? 1 : 0) - (K.LEFT.isDown ? 1 : 0);
    let vy = (K.DOWN.isDown ? 1 : 0) - (K.UP.isDown ? 1 : 0);
    const v = new Phaser.Math.Vector2(vx, vy);
    if (v.lengthSq()) {
      v.normalize();
      p.dir.copy(v);
      p.face = Math.abs(vx) > Math.abs(vy) ? 'side' : vy < 0 ? 'up' : 'down';
      if (vx) p.setFlipX(vx < 0);
      p.anim += dt * 9;
    } else p.anim = 0;
    p.setVelocity(v.x * st.spd, v.y * st.spd);
    p.castT = Math.max(0, p.castT - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    // 우선순위: 피격 > 시전 > 걷기(4프레임) > 대기
    if (p.hurtT > 0) p.setTexture('pl_hurt0');
    else if (p.castT > 0) p.setTexture(`pl_cast${p.face}${p.castT > 0.14 ? 0 : 1}`);
    else p.setTexture(`pl_${p.face}${Math.floor(p.anim) % 4}`);
    p.setDepth(p.y + 4);
    if (p.inv > 0) p.setAlpha(Math.floor(p.inv * 20) % 2 ? 0.4 : 1);
    else p.setAlpha(1);
  },

  /** Shift: 연금 순간이동. 입력 방향(없으면 바라보는 방향)으로 짧게 돌진 — 물리 충돌은 그대로라 벽에서 멈춘다 */
  alchemyDash(st) {
    const p = this.player, K = this.keys;
    if (p.dash > 0 || !tryDash(this.dashState)) return;
    const info = dashInfo(this.state.equip);
    const v = new Phaser.Math.Vector2((K.RIGHT.isDown ? 1 : 0) - (K.LEFT.isDown ? 1 : 0), (K.DOWN.isDown ? 1 : 0) - (K.UP.isDown ? 1 : 0));
    if (v.lengthSq()) { v.normalize(); p.dir.copy(v); } else v.copy(p.dir);
    p.dash = DASH.time; p.inv = Math.max(p.inv, DASH.inv); p.aiN = 0; p.aiT = 0; p.dashBlast = info.blast;
    p.dashSp = info.dist / DASH.time;
    p.setVelocity(v.x * p.dashSp, v.y * p.dashSp);
    this.fx.spawn('poof', p.x, p.y + 4);
    this.fx.spawn('blinkOut', p.x, p.y, { palette: ['#1b4f72', '#5dade2', '#ffffff'] });
    this.morph(p, 0.7, 1.3, 120);
    sfx('dash');
  },

  /** 순간이동 도착: 연기 + (불꽃 장화) 소폭발 */
  dashArrive() {
    const p = this.player;
    this.fx.spawn('poof', p.x, p.y + 4);
    if (p.dashBlast) this.blast(p.x, p.y, 40, stats(this.state).atk * p.dashBlast, 0xff8c42, 'smallBoom');
    p.dashBlast = 0;
  },

  nearestEnemy(x, y, range = 220) {
    let best = null, bd = range * range;
    for (const e of this.enemies.getChildren()) {
      if (!e.active || e.sealed) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },

  aimDir(range = 160) {
    const p = this.player;
    const t = this.nearestEnemy(p.x, p.y, range);
    if (t) return new Phaser.Math.Vector2(t.x - p.x, t.y - p.y).normalize();
    return p.dir.clone();
  },

  /** 시전 방향으로 몸을 돌린다(시전 모션용) */
  faceToward(d) {
    const p = this.player;
    p.face = Math.abs(d.x) > Math.abs(d.y) ? 'side' : d.y < 0 ? 'up' : 'down';
    if (Math.abs(d.x) > 0.01) p.setFlipX(d.x < 0);
  },

  basicAttack(st) {
    const p = this.player;
    if (p.atkCd > 0 || this.M.safe) return;
    p.atkCd = 0.3;
    p.castT = 0.22;
    const d = this.aimDir();
    const b = this.shoot('bolt', d, 240, st.atk, 0.9);
    if (b) b.basic = true;
    this.combatT = this.time.now;
    this.morph(p, 1.12, 0.9, 70);
    sfx('shoot');
  },

  shoot(tex, dir, speed, atk, mult, opts = {}) {
    const p = this.player;
    const o = opts.from || p;
    const b = this.bullets.create(o.x + dir.x * 6, o.y + dir.y * 6, tex);
    b.setVelocity(dir.x * speed, dir.y * speed).setDepth(700);
    b.body.setSize(6, 6);
    b.dmg = atk * mult;
    b.speed = speed;
    b.life = opts.life || 0.9;
    b.explode = opts.explode || 0;
    b.target = opts.target || null; // 자동 타겟(유도)
    this.time.delayedCall(b.life * 1000, () => b.active && this.killBullet(b));
    return b;
  },

  updateBullets() {
    for (const b of this.bullets.getChildren()) {
      if (!b.active) continue;
      if (b.target) {
        if (!b.target.active || b.target.sealed) b.target = this.nearestEnemy(b.x, b.y, 200);
        if (b.target) {
          const a = Phaser.Math.Angle.RotateTo(Math.atan2(b.body.velocity.y, b.body.velocity.x), Math.atan2(b.target.y - b.y, b.target.x - b.x), 0.22);
          b.setVelocity(Math.cos(a) * b.speed, Math.sin(a) * b.speed);
        }
      }
      b.rotation = Math.atan2(b.body.velocity.y, b.body.velocity.x);
      // Lv2+ 잔상 꼬리: 일정 간격으로 탄 모습을 남기고 빠르게 지움
      if (b.trail && (b.trailT = (b.trailT || 0) + 1) % 3 === 0) {
        const g = this.add.image(b.x, b.y, b.texture.key).setRotation(b.rotation).setScale(b.scaleX * 0.85, b.scaleY * 0.85).setDepth(690).setAlpha(0.45);
        if (b.tintTopLeft !== 0xffffff) g.setTint(b.tintTopLeft);
        this.tweens.add({ targets: g, alpha: 0, scale: 0.3, duration: 160, onComplete: () => g.destroy() });
      }
    }
  },

  killBullet(b) {
    if (!b.active) return;
    if (b.explode) {
      if (b.sk) this.skBlast(b.sk, b.x, b.y, b.explode, b.dmg * 0.6, 'smallBoom', null, false);
      else this.blast(b.x, b.y, b.explode, b.dmg * 0.6, 0xff8c42, 'smallBoom');
    }
    b.destroy();
  },

  bulletHit(b, e) {
    if (!b.active || !e.active) return;
    if (e.sealed) { this.sealedHit(e, b.x, b.y); b.destroy(); return; }
    if (b.hitSet && b.hitSet.has(e)) return;
    this.damageEnemy(e, b.dmg);
    if (b.basic) this.essenceGain(!e.active || e.hp <= 0);
    if (b.sk?.drain) { const st = stats(this.state); this.state.hp = Math.min(st.hp, this.state.hp + b.dmg * b.sk.drain); }
    if (b.slowOnHit && e.active) e.slow = b.slowOnHit;
    if (b.sk) this.skillHit(b.sk, b.x, b.y, e, b.dmg, Math.atan2(b.body.velocity.y, b.body.velocity.x), !!b.explode);
    else this.fx.spawn('hitSpark', b.x, b.y, { angle: Math.atan2(b.body.velocity.y, b.body.velocity.x) });
    if (b.pierce) { (b.hitSet = b.hitSet || new Set()).add(e); b.target = null; return; }
    this.killBullet(b);
  },

  /** 봉인된 보스에게 맞으면 튕겨 나간다 */
  sealedHit(e, x, y) {
    const now = this.time.now;
    if (!e.sealT || now - e.sealT > 1500) { e.sealT = now; this.floatText(e.x, e.y - 24, '봉인됨', '#c39bd3'); }
    this.fx.spawn('hitSpark', x, y, { palette: ['#4a235a', '#c39bd3', '#ffffff'] });
  },

  /** 판정 원과 같은 크기의 링을 그려 이펙트와 타격 범위를 일치시킨다 */
  ring(x, y, r, color, dur = 320, fill = 0.18) {
    const g = this.add.graphics().setDepth(860).setPosition(x, y); // 적 탄(905) 아래
    g.fillStyle(color, fill); g.fillCircle(0, 0, r);
    g.lineStyle(2, color, 0.85); g.strokeCircle(0, 0, r);
    g.setScale(0.2);
    this.tweens.add({ targets: g, scale: 1, duration: dur * 0.4, ease: 'Cubic.out' });
    this.tweens.add({ targets: g, alpha: 0, delay: dur * 0.4, duration: dur * 0.6, onComplete: () => g.destroy() });
    return g;
  },

  blast(x, y, r, dmg, color, fxName, onHit) {
    this.ring(x, y, r, color);
    if (fxName) this.fx.spawn(fxName, x, y + 4);
    this.aoe(x, y, r, dmg, onHit);
    this.breakCracks(x, y, r);
    sfx('boom');
  },

  aoe(x, y, r, dmg, onHit) {
    for (const e of [...this.enemies.getChildren()]) {
      if (!e.active) continue;
      // 범위 원과 몸통 원이 겹치면 명중
      const hr = e.isBoss ? 20 : 6;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 > (r + hr) ** 2) continue;
      if (e.sealed) { this.sealedHit(e, e.x, e.y); continue; }
      this.damageEnemy(e, dmg);
      onHit && e.active && onHit(e);
    }
  },

  /** 스쿼시·스트레치(모션 모핑) */
  morph(o, sx, sy, ms) {
    if (!o || !o.active || o.morphing) return;
    o.morphing = true;
    const b = o.baseScale || 1;
    this.tweens.add({ targets: o, scaleX: b * sx, scaleY: b * sy, duration: ms, yoyo: true, ease: 'Quad.out', onComplete: () => { o.morphing = false; o.setScale(b); } });
  },

  shake(ms, k) { if (this.settings.shake) this.cameras.main.shake(ms, k); },

  floatText(x, y, text, color = '#ffffff') {
    if (!this.settings.dmgNumbers) return;
    // 같은 자리에 겹치지 않게 좌우로 흩뿌리고, 떠오르며 바깥쪽으로 조금 더 벌어짐
    this._ftSide = (this._ftSide || 1) * -1;
    const dx = this._ftSide * Phaser.Math.Between(2, 7);
    const t = this.add.text(x + dx, y - 8, text, { fontFamily: 'Galmuri11, monospace', fontSize: '8px', color, stroke: '#000', strokeThickness: 2, resolution: 3, letterSpacing: 1 }).setOrigin(0.5).setDepth(950);
    this.tweens.add({ targets: t, x: x + dx * 1.3, y: y - 22, alpha: 0, duration: 600, onComplete: () => t.destroy() });
  },
};
