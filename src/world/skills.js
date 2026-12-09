// World 씬 믹스인: skills
import Phaser from 'phaser';
import { SKILLS, SLOT_LEVELS, MANA, mpCost } from '../data.js';
import { stats, maxSlots } from '../state.js';
import { resolveSkill, skillLv } from '../sim/skillLevels.js';
import { sfx } from '../audio.js';
import { hitstopGate, fxPalette, fanOffsets, FX_R, FX_CAP, AWAKEN_FX, awakenLook } from '../sim/skillFx.js';
import { BRANCHES, NODE_OF } from '../data/skillTree.js';
import { autoUnlocks, nodeState } from '../sim/skillTree.js';
import { pointsAvailable } from '../sim/skillLevels.js';
import { skillFor } from '../sim/skillTier.js';


export const skillsMethods = {

  /** 정수 흡수(패시브): 기본 공격 명중·처치 시 마력 */
  /** 맵이 그대로일 때만 실행되는 지연 호출(맵 이동 뒤 잔여 이펙트·피해 방지) */
  later(ms, fn) {
    const ep = this.mapEpoch;
    return this.time.delayedCall(ms, () => { if (this.mapEpoch === ep) fn(); });
  },
  essenceGain(kill) {
    const s = this.state, lv = skillLv(s, 'essence');
    if (!lv) return;
    const sk = skillFor(s, 'essence'), st = stats(s), n = kill ? sk.mpOnKill || 0 : sk.mpOnHit || 0;
    if (n) s.mp = Math.min(st.mp, s.mp + n);
  },

  castSlot(i) {
    const s = this.state;
    if (i >= maxSlots(s)) return this.ui.toast(`Lv${SLOT_LEVELS[i]}에 열리는 슬롯이다`, '#aaa');
    const id = s.slots[i];
    if (!id) return this.ui.toast('빈 슬롯이다. K에서 스킬을 지정하자', '#aaa');
    this.castSkill(id);
  },

  /** 누르고 있는 스킬 키 연속 시전(매 프레임). 키보드 자동 반복은 마지막 키만 반복해서 동시 입력이 끊기므로 직접 폴링한다.
   *  첫 입력은 keydown(onKey)이 처리하고, 0.25초 이상 누른 키만 준비됐을 때 조용히(경고 토스트 없이) 다시 쓴다 */
  holdCast() {
    const s = this.state, p = this.player;
    if (this.M.safe) return;
    ['A', 'S', 'D', 'F', 'G', 'H'].forEach((K, i) => {
      const key = this.keys[K];
      if (!key?.isDown || key.getDuration() < 250 || i >= maxSlots(s)) return;
      const id = s.slots[i];
      if (!id || this.cool[id] > 0) return;
      const sk = skillFor(s, id);                                  // 강화 + 티어(연금 승급)
      if (!sk || sk.type === 'passive' || s.mp < mpCost(s, sk)) return;
      if (sk.type === 'auto' && !this.nearestEnemy(p.x, p.y, sk.range)) return;
      this.castSkill(id);
    });
  },

  /** 스킬 시전 — 데이터(SKILLS)의 type·필드 + 레벨 파라미터(resolveSkill)로 동작·외형이 정해진다 */
  castSkill(id) {
    const s = this.state, sk = skillFor(s, id), p = this.player; // 강화(resolveSkill) + 티어 효과(skillTier.applyTier)
    if (!sk || !p) return;
    if (this.cool[id] > 0) return;
    if (sk.type === 'passive') return;
    if (s.mp < mpCost(s, sk)) return this.ui.toast('마력이 부족하다', '#85c1e9', 'combat');
    if (this.M.safe && !['heal_mist', 'mana_shield', 'recall'].includes(id)) return this.ui.toast('마을에서는 마법을 아끼자', '#aaa', 'combat');
    const st = stats(s);
    const dmg = st.atk * sk.mult;
    const waves = sk.waves || 1;
    if (sk.type === 'auto') {
      const t = this.nearestEnemy(p.x, p.y, sk.range);
      if (!t) return this.ui.toast('사거리 안에 대상이 없다', '#aaa', 'combat');
      if (sk.chain) this.castChain(t, sk, dmg);
      else if (sk.strike) {
        // 유성 n개: 가까운 적부터 하나씩, 적이 모자라면 첫 대상 주변에 흩뿌림
        const n = sk.shots || 1, tg = this.enemiesNear(p.x, p.y, sk.range).slice(0, n);
        for (let k = 0; k < n; k++) {
          const e = tg[k] || tg[0], spare = !tg[k];
          this.meteorAt(e.x + (spare ? Phaser.Math.Between(-30, 30) : 0), e.y + (spare ? Phaser.Math.Between(-24, 24) : 0), sk, dmg, k * 140);
        }
      } else {
        // waves: 같은 연사를 n번(0.18초 간격). 두 번째부터는 그때 가장 가까운 적을 다시 노림
        for (let w = 0; w < waves; w++) this.later(w * 180, () => {
          const tt = t.active && !t.sealed ? t : this.nearestEnemy(p.x, p.y, sk.range);
          if (tt) this.skillVolley(sk, tt, st.atk);
        });
      }
      sfx('shoot');
    } else if (sk.type === 'instant') {
      if (sk.channel) {
        return this.startRecall(id, sk);
      } else if (sk.mpGain) {                                       // 마력 순환: 체력 → 마력
        const st2 = stats(s), cost = Math.round(st2.hp * sk.hpCost);
        if (s.hp <= cost + 1) return this.ui.toast('체력이 너무 적다', '#f5b7b1', 'combat');
        s.hp -= cost;
        const gain = Math.round(st2.mp * sk.mpGain);
        s.mp = Math.min(st2.mp, s.mp + gain);
        this.skFx(sk, 'heal', p.x, p.y + 8);
        this.ring(p.x, p.y, 26 * sk.vis.scale, this.skCol(sk), 500, 0.15);
        this.floatText(p.x, p.y - 12, '+' + gain + ' MP', '#5ee6d0');
        this.floatText(p.x, p.y - 2, '-' + cost, '#ff6b6b');
        sfx('pick');
      } else if (sk.heal) {
        const st2 = stats(s);
        s.hp = Math.min(st2.hp, s.hp + st2.hp * sk.heal);
        if (sk.regen) s.buffs.regen = sk.regen;                    // Lv2+: 지속 회복(updateTraps가 틱)
        if (sk.absorb) {                                            // Lv4+: 회복과 함께 작은 방패(반사·폭발 없음)
          s.shieldHp = Math.max(s.shieldHp || 0, sk.absorb);
          s.buffs.shield = Math.max(s.buffs.shield || 0, 6);
          this.shieldSk = null;
        }
        this.skFx(sk, 'heal', p.x, p.y + 8);
        this.ring(p.x, p.y, 28 * sk.vis.scale, this.skCol(sk), 500, 0.15);
        this.floatText(p.x, p.y - 12, '+' + Math.round(st2.hp * sk.heal), '#7bd389');
        sfx('pick');
      } else if (sk.buff) {
        s.buffs[sk.buff] = sk.dur;
        if (sk.buffPow) (s.buffPow ||= {})[sk.buff] = sk.buffPow;
        if (sk.veilBlast) this.skBlast(sk, p.x, p.y, sk.veilBlast, dmg, null);
        if (sk.buff === 'shield') { s.shieldHp = sk.absorb || 60; this.shieldSk = sk; } // 반사·파괴 폭발은 onShield* 훅
        this.ring(p.x, p.y, 22 * sk.vis.scale, this.skCol(sk), 600, 0.2);
        this.skFx(sk, 'heal', p.x, p.y + 8);
        this.ui.toast(`${sk.name}! (${sk.dur}초)`, sk.color, 'combat');
        sfx('level');
      } else if (sk.freeze) {
        this.ring(p.x, p.y, sk.radius, this.skCol(sk), 700, 0.12);
        const hit = [];
        for (const e of this.enemies.getChildren()) if (e.active && !e.sealed && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < sk.radius + 8) { e.stun = sk.freeze; e.setTint(0xa569bd); hit.push(e); }
        for (const b of this.ebullets.getChildren()) if (Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y) < sk.radius) { b.setVelocity(0, 0); b.frozen = sk.freeze; b.reflect = !!sk.reflect; }
        // Lv4+ 파쇄: 정지가 풀리는 순간 멈췄던 적에게 피해
        if (sk.shatter) this.later(sk.freeze * 1000, () => {
          for (const e of hit) if (e.active) { this.skFx(sk, 'hitSpark', e.x, e.y); this.damageEnemy(e, dmg, null, sk); }
          if (hit.length) { this.skillImpact(sk, p.x, p.y, null); sfx('boom'); }
        });
        this.cameras.main.flash(200, 120, 80, 160);
        sfx('boom');
      } else {
        // 주변 폭발형(서리 고리·화염 고리): waves만큼 0.22초 간격으로 다시 터지고, linger면 장판을 남긴다
        for (let w = 0; w < waves; w++) this.later(w * 220, () => {
          if (sk.fx) this.skFx(sk, sk.fx, p.x, p.y + 6);
          this.skBlast(sk, p.x, p.y, sk.radius, dmg, null, (e) => this.applyStatus(e, sk));
        });
        if (sk.linger) this.zone(p.x, p.y, sk.radius, sk, dmg, sk.linger);
        this.shake(100, 0.005);
      }
    } else if (sk.type === 'mine') {
      const mines = this.traps.getChildren().filter((m) => m.kind === 'mine' && m.skill === id);
      if (mines.length >= sk.max) { mines[0].destroy(); }
      const m = this.add.image(p.x, p.y + 6, 'mine').setDepth(3).setTint(this.skCol(sk));
      m.kind = 'mine'; m.skill = id; m.sk = sk; m.arm = 0.6; m.dmg = dmg; m.life = 40;
      this.traps.add(m);
      this.tweens.add({ targets: m, scale: { from: 0.2, to: sk.vis.scale }, duration: 250, ease: 'Back.out' });
      this.ring(m.x, m.y, sk.trigger, this.skCol(sk), 400, 0.08);
      sfx('pick');
    } else if (sk.type === 'install') {
      // 위치: 가까운 적 발밑(없으면 바라보는 방향 48px). pulse형 shots = 기둥 개수(두 번째는 다음 적), turret형 shots = 한 번에 쏘는 탄 수
      const tg = sk.range ? this.enemiesNear(p.x, p.y, sk.range) : [];
      const n = sk.mode === 'turret' ? 1 : sk.shots || 1, pos = [];
      for (let k = 0; k < n; k++) {
        const e = tg[k];
        if (e) pos.push([e.x, e.y]);
        else if (k === 0) pos.push([p.x + p.dir.x * 48, p.y + p.dir.y * 48]);
        else pos.push([pos[0][0] - p.dir.y * 36 * k, pos[0][1] + p.dir.x * 36 * k]);
      }
      const tex = { brazier: 'brazier', lava: 'totem' }[id] || 'rune';
      const ac = this.skCol(sk);
      for (const [x, y] of pos) {
        const z = this.add.image(x, y + 4, this.textures.exists(tex) ? tex : 'totem').setDepth(4).setScale(sk.vis.scale);
        z.cx = x; z.cy = y; // 판정 중심(위아래 흔들림과 무관)
        z.kind = 'totem'; z.skill = id; z.sk = sk; z.dmg = dmg; z.life = sk.dur; z.tick = 0; z.atk = st.atk;
        this.traps.add(z);
        this.tweens.add({ targets: z, y: z.y - 2, yoyo: true, repeat: -1, duration: 300 });
        z.area = this.add.graphics().setDepth(2).setPosition(x, y);
        z.area.fillStyle(ac, sk.mode === 'turret' ? 0.05 : 0.14).fillCircle(0, 0, sk.radius).lineStyle(1, ac, 0.8).strokeCircle(0, 0, sk.radius);
      }
      sfx('boom');
    }
    if (sk.vis.awaken) this.awakenFx(id, sk, p.x, p.y);
    s.mp -= mpCost(s, sk);
    this.combatT = this.time.now;
    this.cool[id] = sk.cd;
    if (id !== 'recall') { p.castT = 0.28; this.faceToward(this.aimDir(sk.range || 160)); }
  },

  // ───── 레벨 외형 보조 ─────
  skCol(sk, i = 0) { return Phaser.Display.Color.HexStringToColor(sk.vis.palette?.[i] || (i ? '#ffffff' : sk.color)).color; },
  /** 스킬 단계 팔레트·배율로 이펙트 생성 */
  /** 스킬 이펙트. 가림 최소화: 같은 스킬 폭발이 0.16초·40px 안에 겹치면 이펙트만 생략(피해·판정 링은 그대로),
   *  크기 상한 FX_CAP, Lv4+는 반투명(진할수록 보스·탄이 가려지므로) */
  skFx(sk, name, x, y, o = {}) {
    const g = (this.fxGate ||= {}), k = sk.id + name, now = this.time.now, last = g[k];
    if (last && now - last.t < 160 && Math.hypot(last.x - x, last.y - y) < 40) return;
    g[k] = { t: now, x, y };
    const scale = Math.min(FX_CAP.scale, o.scale ?? sk.vis.scale);
    this.fx.spawn(name, x, y, { palette: fxPalette(sk), alpha: sk.slv >= 4 ? FX_CAP.alphaHigh : 1, ...o, scale });
  },
  /** 사거리 안 적(가까운 순) */
  enemiesNear(x, y, r) {
    return this.enemies.getChildren().filter((e) => e.active && !e.sealed && (e.x - x) ** 2 + (e.y - y) ** 2 < r * r)
      .sort((a, b) => ((a.x - x) ** 2 + (a.y - y) ** 2) - ((b.x - x) ** 2 + (b.y - y) ** 2));
  },

  /** 자동 타겟 연사 1회: shots발 부채꼴, 단계별 크기·잔상·2색 */
  skillVolley(sk, t, atk) {
    const p = this.player, n = sk.shots || 1;
    const bolt = sk.id === 'ice_shard' || sk.id === 'wind_blade';
    const base = Math.atan2(t.y - p.y, t.x - p.x), sc = sk.vis.scale;
    fanOffsets(n, n > 1 ? Math.min(0.9, 2.4 / (n - 1)) : 0).forEach((off, i) => {
      const a = base + off;
      const b = this.shoot(bolt ? 'bolt' : 'ember', new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), sk.speed || 200, atk, sk.mult, { explode: sk.radius || 0, life: 1.6, target: t });
      b.slowOnHit = sk.slow || 0; b.pierce = !!sk.pierce; b.sk = sk; b.trail = !!sk.vis.trail;
      if (bolt) b.setScale(1.4 * sc, 0.8 * sc); else b.setScale(sc);
      if (bolt || sk.vis.palette) b.setTint(this.skCol(sk, sk.vis.palette ? i % 2 : 0));
    });
  },

  /** 스킬 적중 1회의 외형·2차 효과. exploded = 폭발이 따로 터지는 탄(작은 폭발 중복 방지) */
  skillHit(sk, x, y, e, dmg, ang = 0, exploded = false) {
    this.skFx(sk, 'hitSpark', x, y, { angle: ang });
    if (sk.slv >= 3 && !exploded) this.skFx(sk, 'smallBoom', x, y + 2); // Lv3+: 작은 적중 폭발
    if (sk.shards) this.shards(sk, x, y, dmg, e);                        // Lv4 2차 효과: 파편
    if (sk.embers) this.emberAt(sk, x, y, dmg);                          // 화염 티어: 잔불
    this.skillImpact(sk, x, y, e);
  },

  /** 단계 타격감: Lv4+ 약한 흔들림, Lv5 히트스톱(0.25초에 한 번)·흰 번쩍임·큰 이펙트 */
  skillImpact(sk, x, y, e) {
    const v = sk.vis;
    if (v.shake) this.shake(60, v.shake);
    if (v.hitstop && hitstopGate(this.hsGate || (this.hsGate = {}), this.time.now)) {
      this.hitstopUntil = this.time.now + v.hitstop;
      this.skFx(sk, 'critHit', x, y);
      if (e && e.active) { e.setTintFill(0xffffff); this.later(70, () => e.active && e.clearTint()); }
    }
  },

  /** 스킬 폭발: 판정 링(+Lv3 2색 안쪽 링) + 단계 이펙트. impact=false면 적중 2차 효과 생략(탄 폭발 중복 방지) */
  skBlast(sk, x, y, r, dmg, fxName, onHit, impact = true) {
    this.ring(x, y, r, this.skCol(sk));
    if (sk.vis.palette) this.ring(x, y, r * 0.6, this.skCol(sk, 1), 260, 0.1);
    if (sk.vis.tierRing) this.ring(x, y, r * 1.12, this.skCol(sk, 1), 380, 0);   // 티어 Ⅲ: 바깥 테
    if (sk.drain && !sk.speed) onHit = this.drainWrap(sk, dmg, onHit);          // 그림자 티어: 범위 흡혈(탄은 bulletHit이 처리)
    // 픽셀 이펙트를 판정 반경에 맞춰 키운다(이펙트 기본 반경 FX_R 기준) — 그려진 폭발 = 실제 피격 범위
    if (fxName) this.skFx(sk, fxName, x, y + 4, { scale: Math.max(sk.vis.scale || 1, r / (FX_R[fxName] || r)) });
    this.aoe(x, y, r, dmg, onHit, sk);
    this.breakCracks(x, y, r);
    if (impact) this.skillHit(sk, x, y, null, dmg, 0, true);
    else if (sk.embers) this.emberAt(sk, x, y, dmg);
    sfx('boom');
  },

  /** 화염 티어 잔불: 적중·폭발 자리에 작은 불 장판(피해 = 1타의 20%/0.5초). 같은 스킬은 0.35초에 하나 */
  emberAt(sk, x, y, dmg) {
    const g = (this.emberGate ||= {}), now = this.time.now;
    if (now - (g[sk.id] || 0) < 350) return;
    g[sk.id] = now;
    this.zone(x, y, Math.max(14, Math.min(28, (sk.radius || 20) * 0.5)), sk, dmg * (0.2 / 0.3), sk.embers);
  },
  /** 그림자 티어 흡혈: 범위 피해 1회에 맞은 적(최대 3)마다 피해 × drain 회복 */
  drainWrap(sk, dmg, onHit) {
    let n = 0;
    return (e) => {
      if (n++ < 3) { const st = stats(this.state); this.state.hp = Math.min(st.hp, this.state.hp + dmg * sk.drain); }
      if (onHit) onHit(e);
    };
  },

  /** 파편 n개: 적중 지점에서 사방으로 짧게 날아감(이미 맞은 적 제외, 파편은 다시 파편을 만들지 않음) */
  shards(sk, x, y, dmg, e) {
    const n = sk.shards, a0 = Math.random() * Math.PI * 2, col = this.skCol(sk, 1);
    for (let k = 0; k < n; k++) {
      const a = a0 + (k * Math.PI * 2) / n;
      const b = this.shoot('bolt', new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), 220, dmg, 0.35, { from: { x, y }, life: 0.35 });
      b.setScale(0.7).setTint(col);
      if (e) b.hitSet = new Set([e]);
    }
  },

  /** 남는 장판(linger): 0.5초마다 약한 피해 + 스킬 상태이상 */
  zone(x, y, r, sk, dmg, secs) {
    const z = this.add.graphics().setDepth(2).setPosition(x, y).setAlpha(0.85);
    z.fillStyle(this.skCol(sk), 0.2).fillCircle(0, 0, r).lineStyle(1, this.skCol(sk, 1), 0.7).strokeCircle(0, 0, r);
    z.kind = 'zone'; z.sk = sk; z.r = r; z.dmg = dmg * 0.3; z.life = secs; z.tick = 0.5;
    this.traps.add(z);
  },

  /** 유성 1개: 경고 원 → strike초 뒤 폭발(+linger 용암 웅덩이) */
  meteorAt(x, y, sk, dmg, delay) {
    this.later(delay, () => {
      const warn = this.add.graphics().setDepth(5).setPosition(x, y);
      warn.lineStyle(2, 0xe74c3c, 0.85).strokeCircle(0, 0, sk.radius).fillStyle(0xe74c3c, 0.15).fillCircle(0, 0, sk.radius);
      this.tweens.add({ targets: warn, alpha: 0.3, yoyo: true, repeat: 3, duration: 90 });
      this.later(sk.strike * 1000, () => {
        warn.destroy();
        this.skBlast(sk, x, y, sk.radius, dmg, sk.id === 'thunder' ? 'zapHit' : 'bigBoom', sk.status ? (e) => this.applyStatus(e, sk) : null);
        if (sk.id === 'thunder') this.cameras.main.flash(90, 255, 250, 200);
        this.shake(260, 0.012);
        if (sk.linger) this.zone(x, y, sk.radius, sk, dmg, sk.linger);
      });
    });
  },

  /** Lv5 각성: 시전자 발밑에 도는 마법진 + 전용 효과음 */
  /** 각성(Lv5) 시전 효과: 계열별 픽셀 이펙트를 발밑에 짧게. 단계(tier)가 깊을수록 크고 진하지만 상한(작게·반투명)으로
   *  보스·주변이 가려지지 않게. 같은 스킬은 1.5초에 한 번만 */
  awakenFx(id, sk, x, y) {
    const m = NODE_OF[id], now = this.time.now;
    if (!m) return this.awakenCircle(x, y, sk);
    this.awakenT ||= {};
    if (now - (this.awakenT[id] || 0) < 1500) return;
    this.awakenT[id] = now;
    const look = awakenLook(m.node.tier), name = AWAKEN_FX[BRANCHES[m.branch].awaken];
    this.fx.spawn(name, x, y + 8, { scale: look.scale, alpha: look.alpha, speedMul: look.speed, palette: fxPalette(sk) });
    sfx('awaken');
  },

  awakenCircle(x, y, sk) {
    const g = this.add.graphics().setDepth(2).setPosition(x, y + 6).setAlpha(0.85);
    const c1 = this.skCol(sk), c2 = this.skCol(sk, 1), R = 30, r = R - 7;
    g.lineStyle(2, c1, 1).strokeCircle(0, 0, R).lineStyle(1, c2, 1).strokeCircle(0, 0, r);
    for (let t = 0; t < 2; t++) {                                   // 육망성(삼각형 두 개)
      const pts = [0, 1, 2].map((k) => { const a = (k * Math.PI * 2) / 3 + t * Math.PI + Math.PI / 2; return new Phaser.Math.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
      g.strokePoints(pts, true);
    }
    g.setScale(0.4);
    this.tweens.add({ targets: g, scale: 1, angle: 120, duration: 700, ease: 'Cubic.out' });
    this.tweens.add({ targets: g, alpha: 0, delay: 450, duration: 350, onComplete: () => g.destroy() });
    sfx('awaken');
  },

  /** 마력 방패 흡수 훅(enemies.hurtPlayer): Lv2+ 흡수량 일부를 때린 적에게 되돌림 */
  onShieldAbsorb(ab, src) {
    const sk = this.shieldSk;
    if (sk?.manaBack) { const st = stats(this.state); this.state.mp = Math.min(st.mp, this.state.mp + ab * sk.manaBack); }
    if (sk?.reflect && src && src.active && !src.sealed && this.enemies.contains(src)) this.damageEnemy(src, Math.max(1, Math.round(ab * sk.reflect)));
  },
  /** 방패 파괴 훅: Lv4+ 반경 폭발 */
  onShieldBreak() {
    const sk = this.shieldSk, p = this.player;
    this.shieldSk = null;
    if (sk?.radius && p) this.skBlast(sk, p.x, p.y, sk.radius, stats(this.state).atk * sk.mult, 'bigBoom');
  },

  /** 디버그(window.__dbgSkill): 스킬을 lv단계로 맞추고 쿨·마력 무시하고 바로 시전 */
  dbgSkill(id, lv = 5) {
    const s = this.state;
    if (!SKILLS[id] || id === 'recall') return '모르는 스킬';
    if (!s.skills.includes(id)) s.skills.push(id);
    s.skillLv = s.skillLv || {};
    s.skillLv[id] = lv;
    this.cool[id] = 0; s.mp = stats(s).mp;
    this.castSkill(id);
    return `${SKILLS[id].name} Lv${skillLv(s, id)}: ${resolveSkill(id, lv).note}`;
  },

  castChain(t, sk, dmg, from = this.player) {
    const list = [t];
    while (list.length < sk.chain) {
      const last = list[list.length - 1];
      const nx = this.enemies.getChildren().filter((e) => e.active && !e.sealed && !list.includes(e) && Phaser.Math.Distance.Between(e.x, e.y, last.x, last.y) < 90)
        .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, last.x, last.y) - Phaser.Math.Distance.Between(b.x, b.y, last.x, last.y))[0];
      if (!nx) break;
      list.push(nx);
    }
    const g = this.add.graphics().setDepth(850);
    g.lineStyle(2 + sk.vis.scale, this.skCol(sk), 0.85);
    let px = from.x, py = from.y;
    list.forEach((e, k) => {
      g.lineBetween(px, py, e.x, e.y); px = e.x; py = e.y;
      this.later(k * 70, () => {
        if (!e.active) return;
        this.skFx(sk, sk.id === 'chain' ? 'darkBoom' : 'hitSpark', e.x, e.y);
        this.damageEnemy(e, dmg, null, sk);
        if (sk.drain && k < 3) { const st = stats(this.state); this.state.hp = Math.min(st.hp, this.state.hp + dmg * sk.drain); } // 그림자 티어 흡혈
        if (!e.active) return;
        if (sk.status) this.applyStatus(e, sk); else e.slow = 1;   // 사슬 Lv4: 기절
        this.skillImpact(sk, e.x, e.y, e);
      });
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
            const fxn = { poison: 'sporeBurst', stun: 'smallBoom', slow: 'smallBoom', gold: 'bigBoom' }[sk.status] || 'smallBoom';
            this.skBlast(sk, m.x, m.y, sk.radius, m.dmg, fxn, (e) => this.applyStatus(e, sk));
            if (sk.chain) { const t = this.nearestEnemy(m.x, m.y, 120); if (t) this.castChain(t, sk, m.dmg * 0.6, m); } // 번개 덫 Lv4: 연쇄
            if (sk.linger) this.zone(m.x, m.y, sk.radius, sk, m.dmg, sk.linger);                                   // 포자 Lv4: 독 웅덩이
          }
          m.destroy();
        }
      } else if (m.kind === 'totem') {
        if (sk.follow) { m.x = Phaser.Math.Linear(m.x, p.x - 14, 0.1); m.y = Phaser.Math.Linear(m.y, p.y - 10, 0.1); m.cx = m.x; m.cy = m.y; m.area.setPosition(m.x, m.y); }
        m.tick -= dt;
        if (m.tick <= 0) {
          m.tick = sk.interval || 0.5;
          if (sk.mode === 'turret') {
            const t = this.nearestEnemy(m.cx, m.cy, sk.radius);
            if (t) {
              const a0 = Math.atan2(t.y - m.y, t.x - m.x);
              fanOffsets(sk.shots || 1, 0.25).forEach((off, i) => {
                const b = this.shoot('bolt', new Phaser.Math.Vector2(Math.cos(a0 + off), Math.sin(a0 + off)), 230, m.atk, sk.mult, { from: m, target: t, explode: sk.explode || 0 });
                b.sk = sk; b.trail = !!sk.vis.trail; b.setScale(sk.vis.scale);
                if (sk.vis.palette) b.setTint(this.skCol(sk, i % 2));
              });
              this.morph(m, 1.2, 0.8, 80);
            }
          } else {
            this.skBlast(sk, m.cx, m.cy, sk.radius, m.dmg, sk.fx || null, (e) => this.applyStatus(e, sk));
            if (sk.heal && (p.x - m.cx) ** 2 + (p.y - m.cy) ** 2 < sk.radius ** 2) {
              const st = stats(this.state);
              this.state.hp = Math.min(st.hp, this.state.hp + (sk.heal < 1 ? st.hp * sk.heal : sk.heal)); // 1 미만 = 최대 체력 비율
            }
          }
        }
        if (m.life <= 0) { m.area.destroy(); m.destroy(); }
      } else if (m.kind === 'zone') {
        m.tick -= dt;
        if (m.tick <= 0) { m.tick = 0.5; this.aoe(m.x, m.y, m.r, m.dmg, (e) => this.applyStatus(e, sk), sk); }
        m.setAlpha(Math.min(0.85, m.life * 1.7));
        if (m.life <= 0) m.destroy();
      }
    }
    // 치유의 김 Lv2+: 지속 회복(초당 최대 체력 4%)
    const s = this.state;
    if (s.buffs.regen > 0) { const mx = stats(s).hp; s.hp = Math.min(mx, s.hp + mx * 0.04 * dt); }
    for (const b of [...this.ebullets.getChildren()]) if (b.frozen > 0) {
      b.frozen -= dt;
      if (b.frozen > 0) continue;
      // 시간 정지 Lv2+: 풀린 적 탄이 가까운 적에게 되돌아감(피해 2배)
      const t = b.reflect && this.nearestEnemy(b.x, b.y, 240);
      if (t) this.shoot(b.texture.key, new Phaser.Math.Vector2(t.x - b.x, t.y - b.y).normalize(), 200, b.dmg, 2, { from: b, target: t, life: 1.2 }).setTint(0xa569bd);
      b.destroy();
    }
  },

  /** 레벨에 맞는 해금 스킬 지급 */
  /** 스킬 트리 자동 해금: 원소 root·특수 계열 조건(군주·조합·퍼즐·황금 잉어). 레벨업·보스·연성·퍼즐·낚시 뒤 호출 */
  syncLevelSkills(announce) {
    const s = this.state;
    for (const id of autoUnlocks(s)) {
      const m = NODE_OF[id];
      this.grantSkill(id, announce ? (BRANCHES[m.branch].kind === 'special' ? `${BRANCHES[m.branch].name} 계열 해금` : '스킬 트리') : null);
    }
  },
  /** 원소 노드 해금(마법 포인트 1) */
  unlockNode(id) {
    const s = this.state, st = nodeState(s, id);
    if (st.state !== 'open') return this.ui.toast(st.why || '아직 열 수 없다', '#aaa');
    if (pointsAvailable(s) < st.cost) return this.ui.toast('마법 포인트가 부족하다', '#aaa');
    (s.treePaid ||= {})[id] = true;
    this.grantSkill(id, '노드 해금');
    this.saveNow(true);
  },
  grantSkill(id, why) {
    const s = this.state;
    if (s.skills.includes(id)) return;
    s.skills.push(id);
    const free = s.slots.findIndex((x, i) => !x && i < maxSlots(s));
    if (free >= 0) s.slots[free] = id;
    if (why) {
      this.ui.toast(`✦ 새 마법 습득: ${SKILLS[id].name} (${why}) — K에서 슬롯 지정`, SKILLS[id].color);
      // 새 마법 습득은 레벨업과 다른 연출(레벨업 이펙트는 실제 레벨이 오를 때만)
      if (this.player) this.fx.spawn('rune', this.player.x, this.player.y + 4, { follow: this.player, life: 1.2, palette: ['#1b2631', SKILLS[id].color, '#ffffff'] }); // rune은 반복 이펙트라 life 필수
    }
  },
  assignSlot(i, skill) {
    const s = this.state;
    if (i >= maxSlots(s)) return;
    if (skill && SKILLS[skill]?.type === 'passive') return this.ui.toast('패시브는 슬롯 없이 항상 켜져 있다', '#5ee6d0');
    if (skill && !s.skills.includes(skill)) return;
    const prev = s.slots.indexOf(skill);
    if (skill && prev >= 0) s.slots[prev] = s.slots[i];
    s.slots[i] = skill;
  },
};
