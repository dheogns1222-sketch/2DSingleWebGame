// World 씬 믹스인: combat
import Phaser from 'phaser';
import { floatOnce } from './dmgtext.js';
import { stats } from '../state.js';
import { sfx } from '../audio.js';
import { DASH, dashInfo, tryDash, clampDashSpeed } from '../sim/dash.js';
import { devHeal } from '../devhook.js';
import { dotRing, pixelSquash, pulseSteps, growScale } from '../sim/pixelMotion.js';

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

  updateBullets(dt = 0) {
    for (const b of this.bullets.getChildren()) {
      if (!b.active) continue;
      if (b.target) {
        if (!b.target.active || b.target.sealed) b.target = this.nearestEnemy(b.x, b.y, 200);
        if (b.target) {
          const a = Phaser.Math.Angle.RotateTo(Math.atan2(b.body.velocity.y, b.body.velocity.x), Math.atan2(b.target.y - b.y, b.target.x - b.x), 0.22);
          b.setVelocity(Math.cos(a) * b.speed, Math.sin(a) * b.speed);
        }
      }
      const ang = Math.atan2(b.body.velocity.y, b.body.velocity.x);
      if (b.sk?.pull && dt) this.pullAround(b.x, b.y, 36, b.sk.pull, dt, b.sk); // 회오리 포탄 Lv2+: 지나가며 끌어당김
      // 스킬 탄 모양(data SKILL_LOOK.shape): 도트를 비스듬히 돌리지 않는다(돌리면 도트가 찌그러짐)
      if (b.shape === 'dir') {
        // 8방향: 짝수 = 키(0°), 홀수 = 키_d(45°), 둘 다 90° 단위로만 돌림 → 픽셀 격자 그대로
        const k = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8, key = k % 2 ? b.tex0 + '_d' : b.tex0;
        if (b.texture.key !== key && this.textures.exists(key)) { b.setTexture(key); this.fitBullet(b, b.bw, b.bh); }
        b.rotation = Math.floor(k / 2) * (Math.PI / 2);
      } else if (b.shape === 'orb' || b.shape === 'flick') {
        b.rotation = 0;
        if (b.shape === 'flick' && (b.flT = (b.flT || 0) + 1) % 6 === 0) { const key = b.texture.key === b.tex0 ? b.tex0 + '1' : b.tex0; if (this.textures.exists(key)) b.setTexture(key); } // 2프레임 깜박
      } else b.rotation = ang;
      // Lv2+ 잔상 꼬리: 일정 간격으로 탄 모습(1배·같은 각도)을 남기고 투명도만 줄여 지움. Lv3+는 스킬 2색으로 물들임
      if (b.trail && (b.trailT = (b.trailT || 0) + 1) % 3 === 0) {
        const g = this.add.image(Math.round(b.x), Math.round(b.y), b.texture.key).setRotation(b.rotation).setDepth(690).setAlpha(0.45);
        if (b.trailCol) g.setTint(b.trailCol); else if (b.tintTopLeft !== 0xffffff) g.setTint(b.tintTopLeft);
        this.tweens.add({ targets: g, alpha: 0, duration: 160, onComplete: () => g.destroy() });
      }
    }
  },

  killBullet(b) {
    if (!b.active) return;
    if (b.explode) {
      if (b.sk) this.skBlast(b.sk, b.x, b.y, b.explode, b.dmg * 0.6, b.sk.fx || 'smallBoom', null, false); // data SKILL_LOOK.fx
      else this.blast(b.x, b.y, b.explode, b.dmg * 0.6, 0xff8c42, 'smallBoom');
    }
    b.destroy();
  },

  bulletHit(b, e) {
    if (!b.active || !e.active) return;
    if (e.sealed) { this.sealedHit(e, b.x, b.y); b.destroy(); return; }
    if (b.hitSet && b.hitSet.has(e)) return;
    this.damageEnemy(e, b.dmg, null, b.sk);
    if (b.basic) this.essenceGain(!e.active || e.hp <= 0, e);
    if (b.sk?.drain) devHeal(b.sk.id + ':drain', this.state.hp, stats(this.state).hp, b.dmg * b.sk.drain); // 개발 로그
    if (b.sk?.drain) { const st = stats(this.state); this.state.hp = Math.min(st.hp, this.state.hp + b.dmg * b.sk.drain); }
    if (b.sk?.drainLook) this.drainWisp(e.x, e.y); // 흡혈 외형: 넋이 시전자에게 날아옴
    if (b.slowOnHit && e.active) e.slow = b.slowOnHit;
    if (b.sk?.push && e.active) { const v = b.body.velocity, d = Math.hypot(v.x, v.y) || 1; this.knockEnemy(e, e.x - v.x / d, e.y - v.y / d, b.sk.push, b.sk); } // 바람 티어: 탄 진행 방향으로 밀침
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

  /** 범위 표시(장판·설치물): 옅은 면(알파 ≤ 0.08) + 1도트 점선 테두리. 매끈한 원 대신 도트 세계에 맞춘다 */
  dotCircle(g, r, color, fillA = 0.06, lineColor = color, lineA = 0.85) {
    if (fillA > 0) g.fillStyle(color, Math.min(0.08, fillA)).fillCircle(0, 0, Math.round(r));
    g.fillStyle(lineColor, lineA);
    for (const [px, py] of dotRing(r)) g.fillRect(px, py, 1, 1);
    return g;
  },

  /** 판정 원과 같은 크기의 링을 그려 이펙트와 타격 범위를 일치시킨다 */
  //  도트 점선 고리(1도트 점, 정수 좌표) + 옅은 장판(알파 ≤ 0.08). 커지는 연출은 배율 대신 정수 반지름으로 다시 그린다
  ring(x, y, r, color, dur = 320, fill = 0.18) {
    const g = this.add.graphics().setDepth(860).setPosition(Math.round(x), Math.round(y)); // 적 탄(905) 아래
    const st = { k: 0.2 }, fa = Math.min(0.08, fill);
    let last = -1;
    const draw = () => {
      const R = Math.max(2, Math.round(r * st.k));
      if (R === last) return;
      last = R; g.clear();
      if (fa > 0) { g.fillStyle(color, fa); g.fillCircle(0, 0, R); }
      g.fillStyle(color, 0.9);
      for (const [px, py] of dotRing(R)) g.fillRect(px, py, 1, 1);
    };
    draw();
    this.tweens.add({ targets: st, k: 1, duration: dur * 0.4, ease: 'Cubic.out', onUpdate: draw });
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

  aoe(x, y, r, dmg, onHit, sk) {
    for (const e of [...this.enemies.getChildren()]) {
      if (!e.active) continue;
      // 범위 원과 몸통 원이 겹치면 명중
      const hr = e.isBoss ? 20 : 6;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 > (r + hr) ** 2) continue;
      if (e.sealed) { this.sealedHit(e, e.x, e.y); continue; }
      this.damageEnemy(e, dmg, null, sk);
      onHit && e.active && onHit(e);
    }
  },

  /** 스쿼시·스트레치(모션 모핑) */
  morph(o, sx, sy, ms) {
    if (!o || !o.active || o.morphing) return;
    o.morphing = true;
    const b = o.baseScale || 1, k = (sx - sy) / 2; // 비정수 배율 트윈 대신 정수 픽셀 스쿼시 3단계(k → k/2 → 0)
    pixelSquash(o, b, k);
    this.time.delayedCall(ms, () => o.active && pixelSquash(o, b, k / 2));
    this.time.delayedCall(ms * 2, () => { o.morphing = false; if (o.active) o.setScale(b); });
  },

  /** 강조 펄스(퍼즐 꽃·화로 점화): 그림 크기를 정수 픽셀 +2 → +1 → 원래로. 비정수 1.15·1.2배 트윈 금지 */
  pixelPulse(o, ms) {
    if (!o || !o.active || o.pulsing) return;
    o.pulsing = true;
    const bx = o.scaleX, by = o.scaleY, w = o.width || 1, h = o.height || 1;
    for (const [t, px] of pulseSteps(ms)) this.time.delayedCall(t, () => {
      if (!o.active) return;
      if (px) o.setScale(...growScale(w, h, bx, by, px));
      else { o.setScale(bx, by); o.pulsing = false; }
    });
  },

  shake(ms, k) { if (this.settings.shake) this.cameras.main.shake(ms, k); },

  floatText(x, y, text, color = '#ffffff') {
    if (!this.settings.dmgNumbers) return;
    floatOnce(this, x, y - 8, text, color); // DOM 글자(src/world/dmgtext.js)
  },
};
