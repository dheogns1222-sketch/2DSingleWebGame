// World 씬 믹스인: skills
import Phaser from 'phaser';
import { SKILLS, SLOT_LEVELS, MANA, mpCost } from '../data.js';
import { stats, maxSlots } from '../state.js';
import { resolveSkill, skillLv } from '../sim/skillLevels.js';
import { sfx } from '../audio.js';
import { hitstopGate, fxPalette, fanOffsets, FX_R, FX_CAP, AWAKEN_FX, awakenLook, flashFor, fxScaleFor, calmFor, calmLifeFor, blastFills, zoneFillFor, skillFlashFor, statusTextGate, boomLook, hitFlashGate, capWhite, WHITE_CAP, HIT_FILL, BOSS_BOOM, CALM_FX } from '../sim/skillFx.js';
import { dotRing } from '../sim/pixelMotion.js';
import { BRANCHES, NODE_OF } from '../data/skillTree.js';
import { autoUnlocks, nodeState } from '../sim/skillTree.js';
import { pointsAvailable } from '../sim/skillLevels.js';
import { skillFor } from '../sim/skillTier.js';
import { canKnock, pushPlan, pushStep, pullStep, slideMove } from '../sim/knock.js';
import { DEV, devLog, devHeal, devMana, devShield, devBuff, devStatus, devStatusN } from '../devhook.js';


/** 적중 2차가 작은 원소 모듈(반경 ≤ 18px)이면 1배 고정 — 단계 배율로 2배가 되면 대상을 가린다 */
const SMALL_BOOM = ['windBurst', 'arcFork', 'frostMote', 'earthBurst'];
const SUSTAIN_DOT = ['castGlint', 'frostMote', 'leafFall', 'staticFloor']; // 장판 틱마다 안쪽 아무 자리에 1배로 찍는 유지 점

export const skillsMethods = {

  /** 정수 흡수(패시브): 기본 공격 명중·처치 시 마력 */
  /** 맵이 그대로일 때만 실행되는 지연 호출(맵 이동 뒤 잔여 이펙트·피해 방지) */
  later(ms, fn) {
    const ep = this.mapEpoch;
    return this.time.delayedCall(ms, () => { if (this.mapEpoch === ep) fn(); });
  },
  essenceGain(kill, e) {
    const s = this.state, lv = skillLv(s, 'essence');
    if (!lv) return;
    const sk = skillFor(s, 'essence'), st = stats(s), n = kill ? sk.mpOnKill || 0 : sk.mpOnHit || 0;
    if (n) devMana('essence', s.mp, st.mp, n);
    if (n) s.mp = Math.min(st.mp, s.mp + n);
    if (n && e) this.essenceLook(sk, e.x, e.y, kill);
  },
  /** 정수 흡수 외형: 맞은 자리에서 청록 정수 점이 시전자에게 날아들고(처치 땐 2개), 몸에서 점이 빨려 드는 모티프. 0.15초에 한 번 */
  essenceLook(sk, x, y, kill) {
    const now = this.time.now;
    if (now - (this.essT || 0) < 150) return;
    this.essT = now;
    for (let k = 0; k < (kill ? 2 : 1); k++) this.drainWisp(x + k * 4, y - k * 3, 0x5ee6d0, k * 60);
    this.skFx(sk, 'castGlint', x, y - 6, { kind: 'star', scale: 1, tag: 'ess' }); // 맞은 자리 청록 반짝임(정수가 빠져나가는 순간)
    const p = this.player;
    if (p) this.later(220, () => this.player && this.skFx(sk, 'skillMotif', this.player.x, this.player.y, { kind: sk.motif || 'siphon', lv: sk.slv || 1, scale: 1, follow: this.player }));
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
          this.meteorAt(e.x + (spare ? Phaser.Math.Between(-30, 30) : 0), e.y + (spare ? Phaser.Math.Between(-24, 24) : 0), sk, dmg, k * 140, k);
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
        devLog('hpcost', { src: id, amt: cost });
        const gain = Math.round(st2.mp * sk.mpGain);
        devMana(id, s.mp, st2.mp, gain);
        s.mp = Math.min(st2.mp, s.mp + gain);
        this.ring(p.x, p.y, 26 * sk.vis.scale, this.skCol(sk), 500, sk.motif ? 0 : 0.15); // 모티프가 있으면 면 없이 점선만
        this.floatText(p.x, p.y - 12, '+' + gain + ' MP', '#5ee6d0');
        this.floatText(p.x, p.y - 2, '-' + cost, '#ff6b6b');
        sfx('pick');
      } else if (sk.heal) {
        const st2 = stats(s);
        devHeal(id, s.hp, st2.hp, st2.hp * sk.heal);
        s.hp = Math.min(st2.hp, s.hp + st2.hp * sk.heal);
        if (sk.regen) s.buffs.regen = sk.regen;                    // Lv2+: 지속 회복(updateTraps가 틱)
        if (sk.regen) devBuff('regen', id, sk.regen);
        if (sk.absorb) {                                            // Lv4+: 회복과 함께 작은 방패(반사·폭발 없음)
          s.shieldHp = Math.max(s.shieldHp || 0, sk.absorb);
          s.buffs.shield = Math.max(s.buffs.shield || 0, 6);
          devShield(id, s);
          this.shieldSk = null;
        }
        this.ring(p.x, p.y, 28 * sk.vis.scale, this.skCol(sk), 500, sk.motif ? 0 : 0.15);
        this.floatText(p.x, p.y - 12, '+' + Math.round(st2.hp * sk.heal), '#7bd389');
        sfx('pick');
      } else if (sk.buff) {
        s.buffs[sk.buff] = sk.dur;
        devBuff(sk.buff, id, sk.dur);
        if (sk.buffPow) (s.buffPow ||= {})[sk.buff] = sk.buffPow;
        if (sk.veilBlast) this.skBlast(sk, p.x, p.y, sk.veilBlast, dmg, null);
        if (sk.buff === 'shield') { s.shieldHp = sk.absorb || 60; this.shieldSk = sk; } // 반사·파괴 폭발은 onShield* 훅
        if (sk.buff === 'shield') devShield(id, s);
        this.ring(p.x, p.y, 22 * sk.vis.scale, this.skCol(sk), 600, sk.motif ? 0 : 0.2);
        this.ui.toast(`${sk.name}! (${sk.dur}초)`, sk.color, 'combat');
        sfx('level');
      } else if (sk.freeze) {
        this.ring(p.x, p.y, sk.radius, this.skCol(sk), 700, 0.12);
        const hit = [];
        for (const e of this.enemies.getChildren()) if (e.active && !e.sealed && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < sk.radius + 8) { e.stun = sk.freeze; e.setTint(this.hexCol(sk.freezeTint || '#a569bd')); hit.push(e); }
        if (sk.freezeMotif) hit.slice(0, 6).forEach((e, i) => this.skFx(sk, 'skillMotif', e.x, e.y - 12, { kind: sk.freezeMotif, r: 6, lv: sk.slv || 1, scale: 1, tag: 'f' + i, follow: e })); // 멈춘 적마다 작은 시계
        devStatusN(id, 'freeze', hit.length, sk.freeze);
        for (const b of this.ebullets.getChildren()) if (Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y) < sk.radius) { b.setVelocity(0, 0); b.frozen = sk.freeze; b.reflect = !!sk.reflect; }
        // Lv4+ 파쇄: 정지가 풀리는 순간 멈췄던 적에게 피해
        if (sk.shatter) this.later(sk.freeze * 1000, () => {
          for (const e of hit) if (e.active) { if (sk.hitFx) this.skFx(sk, sk.hitFx, e.x, e.y); this.damageEnemy(e, dmg, null, sk); }
          if (hit.length) { this.skillImpact(sk, p.x, p.y, null); sfx('boom'); }
        });
        hit.slice(0, 6).forEach((e) => { e.freezeSk = sk; }); // 소멸(시간이 다시 흐름) 반짝임은 stun이 실제로 풀리는 순간(unfreeze) — 일시정지와 어긋나지 않게
        this.camFlash([200, 120, 80, 160, 0.35]); // 화면 전체 보라 막은 옅게 — 시간 정지 모양은 시계판(skillMotif clock)이 맡는다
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
      // 매설물 도트는 스킬별 텍스처(data SKILL_LOOK.tex, 1배 고정). 텍스처가 없을 때만 공용 'mine'을 스킬 색으로 물들인다
      const own = sk.tex && this.textures.exists(sk.tex);
      const m = this.add.image(Math.round(p.x), Math.round(p.y + 6), own ? sk.tex : 'mine').setDepth(3);
      if (!own) m.setTint(this.skCol(sk));
      m.kind = 'mine'; m.skill = id; m.sk = sk; m.arm = 0.6; m.dmg = dmg; m.life = 40;
      this.traps.add(m);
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
      const tex = sk.tex && this.textures.exists(sk.tex) ? sk.tex : 'totem'; // data SKILL_LOOK.tex(1배 고정 — 비정수 확대 금지)
      const ac = this.skCol(sk);
      for (const [x, y] of pos) {
        const z = this.add.image(Math.round(x), Math.round(y + 4), tex).setDepth(4);
        if (sk.sustainFx === 'rune') this.fx.spawn('rune', x, y + 2, { life: sk.dur, scale: 0.5, alpha: sk.mode === 'pulse' ? 0.35 : 0.6, palette: fxPalette(sk) }); // r5: 분출형은 마법진 빛 원판 옅게(독꽃 흰 돔) // 유지: 발밑 마법진
        z.cx = x; z.cy = y; // 판정 중심(위아래 흔들림과 무관)
        z.kind = 'totem'; z.skill = id; z.sk = sk; z.dmg = dmg; z.life = sk.dur; z.tick = 0; z.atk = st.atk;
        this.traps.add(z);
        this.tweens.add({ targets: z, y: z.y - 2, yoyo: true, repeat: -1, duration: 300 });
        z.area = this.add.graphics().setDepth(2).setPosition(Math.round(x), Math.round(y));
        const near = this.traps.getChildren().filter((m) => m !== z && m.kind === 'totem' && m.skill === id && m.life > 0 && Math.hypot(m.cx - x, m.cy - y) < sk.radius).length;
        this.dotCircle(z.area, sk.radius, ac, zoneFillFor(sk.areaFill ?? (sk.mode === 'turret' ? 0.04 : 0.05), near), ac, 0.8); // 도트 점선 범위. r5: 분출 면 0.08→0.05, 같은 스킬 설치물과 겹치면 점선만(흰 돔)
      }
      sfx('boom');
    }
    if (sk.vis.awaken) this.awakenFx(id, sk, p.x, p.y);
    this.skCast(sk, p.x, p.y); // 시전 단계 이펙트(data SKILL_LOOK.castFx)
    devLog('cast', () => ({ sk: id, lv: sk.slv, tier: sk.tier || 0, mp: mpCost(s, sk), n: this.enemiesNear(p.x, p.y, sk.range || sk.radius || 120).length })); // 개발 로그: 시전(대상 수 = 사거리 안 적)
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
    const g = (this.fxGate ||= {}), k = sk.id + name + (o.tag || ''), now = this.time.now, last = g[k];
    if (last && now - last.t < (o.gap || 160) && Math.hypot(last.x - x, last.y - y) < 40) return;
    g[k] = { t: now, x, y };
    // r6: 보스 몸 위 폭발(smallBoom·bigBoom)은 스킬 구분 없이 BOSS_BOOM.gap에 한 번·반투명(화염 연타가 보스를 노란 덩이 다발로 덮음)
    if (CALM_FX.includes(name) && this.enemies.getChildren().some((e) => e.active && e.isBoss && Math.abs(e.x - x) < 28 && Math.abs(e.y - y) < 28)) {
      const bk = g['boss' + name];
      if (bk && now - bk < BOSS_BOOM.gap) return;
      g['boss' + name] = now; o = { ...o, alpha: Math.min(o.alpha ?? 1, BOSS_BOOM.alpha) };
    }
    const scale = fxScaleFor(name, o.scale ?? sk.vis.scale), lv = sk.slv || 1, life = calmLifeFor(name, lv); // 배율 상한(FX_CAP·bigBoom 1배)
    // flash: 섬광 원판 축소 · calm·life: Lv3+ 폭발 연기·잔류 줄임 · dots: critHit 도트 불티
    const bl = boomLook(sk, name); // r4: 폭발 연기 어두운 팔레트·반투명(흰 불투명 덩이 금지)
    const pal0 = bl ? bl.palette : fxPalette(sk), pal = WHITE_CAP.includes(name) ? capWhite(pal0) : pal0; // r6: 섬광형 흰 끝 → 램프 색
    this.fx.spawn(name, x, y, { palette: pal, alpha: Math.min(bl ? bl.alpha : 1, sk.slv >= 4 ? FX_CAP.alphaHigh : 1), flash: flashFor(name, lv), calm: calmFor(name, lv), ...(life ? { life } : {}), dots: true, ...o, scale });
  },
  /** 사거리 안 적(가까운 순) */
  enemiesNear(x, y, r) {
    return this.enemies.getChildren().filter((e) => e.active && !e.sealed && (e.x - x) ** 2 + (e.y - y) ** 2 < r * r)
      .sort((a, b) => ((a.x - x) ** 2 + (a.y - y) ** 2) - ((b.x - x) ** 2 + (b.y - y) ** 2));
  },

  hexCol(h) { return Phaser.Display.Color.HexStringToColor(h).color; },
  /** 시전 단계: data castFx를 시전자 자리에(반짝임은 1배 고정). 버프형이면 발밑 유지 고리(aura)의 주인도 기록 */
  skCast(sk, x, y) {
    const n = sk.castFx;
    if (n === 'castGlint') this.skFx(sk, n, x, y - 2, { kind: sk.castKind || 'star', scale: 1 });
    else if (n === 'heal') this.skFx(sk, n, x, y + 8);
    else if (n === 'skillMotif') {                                 // 스킬별 모티프(data motif). 시전자를 따라간다, 1배 고정
      const d = this.aimDir ? this.aimDir(sk.range || 160) : { x: 1, y: 0 };
      this.skFx(sk, n, x, y, { kind: sk.motif, lv: sk.slv || 1, dir: Math.atan2(d.y, d.x), scale: 1, follow: this.player });
    }
    else if (n === 'arcCast') {                                    // 전격 시전: 조준 방향으로 지그재그 2갈래(1배)
      const d = this.aimDir ? this.aimDir(sk.range || 160) : { x: 1, y: 0 };
      this.skFx(sk, n, x, y - 4, { dir: Math.atan2(d.y, d.x), scale: 1 });
    }
    else if (n) this.skFx(sk, n, x, y, { scale: 1 });
    if (sk.sustainFx === 'aura') {
      const A = (this.auraSk ||= {});
      if (sk.buff) A[sk.buff] = sk;
      if (sk.regen) A.regen = sk;
      if (sk.absorb) A.shield = sk;
    }
  },
  /** 정지·기절 해제: 틴트를 걷고, 시간 정지로 멈췄던 대상이면 소멸 반짝임 */
  unfreeze(e) {
    e.clearTint();
    const sk = e.freezeSk;
    e.freezeSk = null;
    if (sk && e.active) this.skEnd(sk, e.x, e.y);
  },
  /** 소멸 단계: data endFx(설치물·지뢰 수명 끝, 버프 끝, 빙결 해제) */
  skEnd(sk, x, y) {
    const n = sk?.endFx;
    if (!n) return;
    this.skFx(sk, n, x, y, n === 'castGlint' ? { kind: 'ring', scale: 1, alpha: 0.8 } : { scale: n === 'poof' ? 0.5 : 1 });
  },
  /** 투사체 몸통을 예전 판정 크기(w×h)로 고정. 그림은 1배 도트, 판정만 단계 배율을 따른다(텍스처가 바뀌어도 다시 호출) */
  fitBullet(b, w, h) { b.bw = w; b.bh = h; b.body.setSize(w, h, true); },

  /** 자동 타겟 연사 1회: shots발 부채꼴. 외형 = data tex·shape(1배 도트), 단계 차이 = 판정 크기·잔상(Lv2)·잔상 2색(Lv3)·히트 연출 */
  skillVolley(sk, t, atk) {
    const p = this.player, n = sk.shots || 1;
    const tex = sk.tex && this.textures.exists(sk.tex) ? sk.tex : 'ember';
    const box = sk.box || [1, 1]; // 판정 배율(예전 그림 배율과 같게 — 판정 동일 보장)
    const base = Math.atan2(t.y - p.y, t.x - p.x), sc = sk.vis.scale;
    fanOffsets(n, n > 1 ? Math.min(0.9, 2.4 / (n - 1)) : 0).forEach((off, i) => {
      const a = base + off;
      const b = this.shoot(tex, new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), sk.speed || 200, atk, sk.mult, { explode: sk.radius || 0, life: sk.life || 1.6, target: t });
      b.slowOnHit = sk.slow || 0; b.pierce = !!sk.pierce; b.sk = sk; b.trail = !!sk.vis.trail || !!sk.alwaysTrail; // alwaysTrail: 작고 빠른 탄(바람 칼날)은 Lv1부터 궤적
      b.tex0 = tex; b.shape = sk.shape || 'orb';
      this.fitBullet(b, 6 * box[0] * sc, 6 * box[1] * sc);
      if (sk.vis.palette) b.trailCol = this.skCol(sk, i % 2); // Lv3+: 잔상 꼬리 2색(탄 도트는 물들이지 않음)
    });
  },

  /** 스킬 적중 1회의 외형·2차 효과. exploded = 폭발이 따로 터지는 탄(작은 폭발 중복 방지) */
  skillHit(sk, x, y, e, dmg, ang = 0, exploded = false) {
    const hf = sk.hitFx === undefined ? 'hitSpark' : sk.hitFx; // data SKILL_LOOK.hitFx(null = 없음)
    if (hf) this.skFx(sk, hf, x, y, hf === 'castGlint' ? { kind: 'star', scale: 1 } : { angle: ang, ...(sk.hitMotif ? { scale: 1 } : {}) }); // 적중 모티프가 있으면 공용 불꽃은 1배(2배 흰 별이 대상을 가림)
    if (sk.hitMotif) this.skFx(sk, 'skillMotif', x, y, { kind: sk.hitMotif, lv: sk.slv || 1, dir: ang, r: sk.hitMotif === 'thorns' ? Math.min(16, Math.round((sk.radius || 40) / 4)) : 0, scale: 1, tag: 'hm' });
    // Lv3+: 적중 2차 폭발(data SKILL_LOOK.hitBoom — 원소별. smallBoom은 불꽃·연기 입자가 팔레트와 무관하게 주황이라 불·연금만)
    const hb = sk.hitBoom === undefined ? 'smallBoom' : sk.hitBoom;
    if (sk.slv >= 3 && !exploded && hb) this.skFx(sk, hb, x, y + 2, { tag: 'boom', ...(e?.isBoss ? { gap: BOSS_BOOM.gap, alpha: BOSS_BOOM.alpha } : {}), ...(hb === 'iceShatter' ? { scale: 2 } : hb === 'castGlint' ? { kind: 'ring', scale: 1 } : SMALL_BOOM.includes(hb) ? { scale: 1 } : {}) });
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
      this.skFx(sk, 'critHit', x, y, { scale: 1, alpha: 0.6 }); // r6: 방패 파괴·Lv5 적중 흰 햇살 → 1배·반투명·흰 끝 없음
      if (e && e.active && hitFlashGate(e, this.time.now)) { e.setTintFill(HIT_FILL); this.later(70, () => e.active && e.clearTint()); }
    }
  },

  /** 스킬 폭발: 판정 링(+Lv3 2색 안쪽 링) + 단계 이펙트. impact=false면 적중 2차 효과 생략(탄 폭발 중복 방지) */
  skBlast(sk, x, y, r, dmg, fxName, onHit, impact = true) {
    const fa = sk.mode === 'pulse' ? 0 : sk.areaFill ?? 0.18; // r5: 설치 분출(0.5초마다)은 면 없이 점선만 — 면이 겹쳐 흰 돔이 됨. areaFill 0 = 점선 고리만(장판·다단 폭발이 겹쳐 막이 되지 않게)
    const fill = blastFills(fa, r, sk.slv || 1);                                  // Lv3+: 안쪽 고리 면 없음·넓은 고리 면 옅게
    this.ring(x, y, r, this.skCol(sk), 320, fill.outer);
    if (sk.vis.palette) this.ring(x, y, r * 0.6, this.skCol(sk, 1), 260, fill.inner);
    if (sk.vis.tierRing) this.ring(x, y, r * 1.12, this.skCol(sk, 1), 380, 0);   // 티어 Ⅲ: 바깥 테
    if (sk.drain && !sk.speed) onHit = this.drainWrap(sk, dmg, onHit);
    if (sk.push) { const f = onHit; onHit = (e) => { this.knockEnemy(e, x, y, sk.push, sk); if (f) f(e); }; } // 바람: 폭발 중심에서 밀쳐내기          // 그림자 티어: 범위 흡혈(탄은 bulletHit이 처리)
    // 픽셀 이펙트를 판정 반경에 맞춰 키운다(이펙트 기본 반경 FX_R 기준) — 그려진 폭발 = 실제 피격 범위
    if (fxName) this.skFx(sk, fxName, x, y + 4, { scale: sk.fxScale ?? Math.max(sk.vis.scale || 1, r / (FX_R[fxName] || r)) }); // fxScale: 판정과 무관한 장식 이펙트(생명의 숲 bloom) 배율 고정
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
      const b = this.shoot('p_shard', new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), 220, dmg, 0.35, { from: { x, y }, life: 0.35 });
      b.setTint(col); b.shape = 'orb'; this.fitBullet(b, 4.2, 4.2); // 4px 결정 도트(1배) · 판정은 예전 0.7배 그대로
      if (e) b.hitSet = new Set([e]);
    }
  },

  /** 남는 장판(linger): 0.5초마다 약한 피해 + 스킬 상태이상 */
  zone(x, y, r, sk, dmg, secs) {
    const z = this.add.graphics().setDepth(2).setPosition(Math.round(x), Math.round(y)).setAlpha(0.85);
    const near = this.traps.getChildren().filter((m) => m.active && m.kind === 'zone' && m.sk?.id === sk.id && m.life > 0 && Math.hypot(m.x - z.x, m.y - z.y) < r).length;
    this.dotCircle(z, r, this.skCol(sk), zoneFillFor(sk.areaFill ?? 0.08, near), this.skCol(sk, 1), 0.7); // 도트 점선 장판(겹치면 면 없이 점선만)
    z.kind = 'zone'; z.sk = sk; z.r = r; z.dmg = dmg * 0.3; z.life = secs; z.tick = 0.5;
    this.traps.add(z);
  },

  /** 유성 1개: 경고 원 → strike초 뒤 폭발(+linger 용암 웅덩이) */
  meteorAt(x, y, sk, dmg, delay, k = 0) {
    this.later(delay, () => {
      const warn = this.add.graphics().setDepth(5).setPosition(x, y);
      const wc = this.skCol(sk); // 예고 원은 스킬 색(빨강은 적 공격 예고 색이라 아군 스킬에 쓰지 않는다)
      // r4: 원판+매끈한 원 → 다른 범위 표시처럼 1px 도트 점선 고리. 여러 개(Lv3+)는 둘째부터 옅게
      warn.fillStyle(wc, k > 0 ? 0.5 : 0.9); for (const [px, py] of dotRing(Math.round(sk.radius))) warn.fillRect(px, py, 1, 1);
      this.tweens.add({ targets: warn, alpha: 0.3, yoyo: true, repeat: 3, duration: 90 });
      this.later(sk.strike * 1000, () => {
        warn.destroy();
        this.skBlast(sk, x, y, sk.radius, dmg, sk.fx || 'bigBoom', sk.status ? (e) => this.applyStatus(e, sk) : null);
        const fl = skillFlashFor(sk.flash, sk.slv || 1, k); // Lv3+: 첫 줄기만·옅게(화면 전체 번쩍임이 겹치지 않게)
        if (fl) this.camFlash(fl);
        this.shake(260, 0.012);
        if (sk.linger) this.zone(x, y, sk.radius, sk, dmg, sk.linger);
      });
    });
  },

  /** 화면 번쩍임 [ms, r, g, b, 최대 진하기(기본 1)]. 진하기는 이번 한 번만 적용하고 끝나면 1로 되돌린다 */
  camFlash([ms, r, g, b, a = 1]) {
    const cam = this.cameras.main, F = cam.flashEffect;
    F.alpha = a;
    cam.flash(ms, r, g, b, true);
    cam.once('cameraflashcomplete', () => { F.alpha = 1; });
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
    const look = awakenLook(m.node.tier, id), name = AWAKEN_FX[BRANCHES[m.branch].awaken];
    this.fx.spawn(name, x, y + look.dy, { scale: look.scale, alpha: look.alpha, speedMul: look.speed, palette: fxPalette(sk) });
    sfx('awaken');
  },

  awakenCircle(x, y, sk) {
    const g = this.add.graphics().setDepth(2).setPosition(Math.round(x), Math.round(y + 6)).setAlpha(0.85);
    const c1 = this.skCol(sk), c2 = this.skCol(sk, 1), R = 30, r = R - 7;
    // 펼침: 비정수 배율(0.4→1)·객체 회전 대신 정수 반지름·정수 꼭짓점으로 다시 그림(도트 1px 유지)
    const st = { k: 0.4 }; let last = -1;
    const draw = () => {
      const RR = Math.round(R * st.k), rr = Math.round(r * st.k);
      if (RR === last) return;
      last = RR; g.clear();
      g.fillStyle(c1, 1); for (const [px, py] of dotRing(RR, 3, 0)) g.fillRect(px, py, 1, 1);
      g.fillStyle(c2, 1); for (const [px, py] of dotRing(rr, 2, 1)) g.fillRect(px, py, 1, 1);
      for (let t = 0; t < 2; t++) for (let k = 0; k < 3; k++) {          // 육망성: 꼭짓점 사이 정수 점선
        const a0 = (k * Math.PI * 2) / 3 + t * Math.PI + Math.PI / 2 + st.k * 1.2, a1 = ((k + 1) * Math.PI * 2) / 3 + t * Math.PI + Math.PI / 2 + st.k * 1.2;
        const x0 = Math.round(Math.cos(a0) * rr), y0 = Math.round(Math.sin(a0) * rr), x1 = Math.round(Math.cos(a1) * rr), y1 = Math.round(Math.sin(a1) * rr), m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let s = 0; s <= m; s++) g.fillRect(Math.round(x0 + ((x1 - x0) * s) / m), Math.round(y0 + ((y1 - y0) * s) / m), 1, 1);
      }
    };
    draw();
    this.tweens.add({ targets: st, k: 1, duration: 700, ease: 'Cubic.out', onUpdate: draw });
    this.tweens.add({ targets: g, alpha: 0, delay: 450, duration: 350, onComplete: () => g.destroy() });
    sfx('awaken');
  },

  /** 마력 방패 흡수 훅(enemies.hurtPlayer): Lv2+ 흡수량 일부를 때린 적에게 되돌림 */
  onShieldAbsorb(ab, src) {
    const sk = this.shieldSk;
    if (sk?.manaBack) devMana(sk.id + ':back', this.state.mp, stats(this.state).mp, ab * sk.manaBack);
    if (sk?.manaBack) { const st = stats(this.state); this.state.mp = Math.min(st.mp, this.state.mp + ab * sk.manaBack); }
    if (sk?.reflect && src && src.active && !src.sealed && this.enemies.contains(src)) this.damageEnemy(src, Math.max(1, Math.round(ab * sk.reflect)));
    // 서리 갑옷: 갑옷을 때린 적이 얼어 느려진다(chillOnHit초 둔화 — 설명 '때린 적을 얼린다'). 피해 없음
    if (sk?.chillOnHit && src && src.active && !src.sealed && this.enemies.contains(src)) {
      src.slow = Math.max(src.slow || 0, sk.chillOnHit);
      this.skFx(sk, sk.hitFx || 'hitSpark', src.x, src.y, { scale: 1 });
    }
  },
  /** 방패 파괴 훅: Lv4+ 반경 폭발 */
  onShieldBreak() {
    const sk = this.shieldSk, p = this.player;
    this.shieldSk = null;
    if (sk?.radius && p) this.skBlast(sk, p.x, p.y, sk.radius, stats(this.state).atk * sk.mult, sk.fx || 'bigBoom'); // 서리 갑옷 = frostNova
  },

  /** 디버그(window.__dbgSkill): 스킬을 lv단계로 맞추고 쿨·마력 무시하고 바로 시전 */
  dbgSkill(id, lv = 5) {
    const s = this.state;
    if (!SKILLS[id] || id === 'recall') return '모르는 스킬';
    if (!s.skills.includes(id)) s.skills.push(id);
    s.skillLv = s.skillLv || {};
    s.skillLv[id] = lv;
    this.cool[id] = 0; s.mp = stats(s).mp;
    if (id === 'essence') { const e = this.enemiesNear(this.player.x, this.player.y, 200)[0]; if (e) this.essenceGain(false, e); } // 패시브: 명중 흡수 외형을 바로 재생
    else this.castSkill(id);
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
    g.fillStyle(this.skCol(sk), 0.85); // r6: 3~4px AA 직선 빔이 번개와 따로 그어져 대상을 가림 → 1px 정수 점선(2칸 찍고 1칸 비움)
    let px = from.x, py = from.y;
    list.forEach((e, k) => {
      const x0 = Math.round(px), y0 = Math.round(py), n = Math.max(1, Math.abs(Math.round(e.x) - x0), Math.abs(Math.round(e.y) - y0));
      for (let s = 0; s <= n; s++) if (s % 3 !== 2) g.fillRect(Math.round(x0 + ((e.x - x0) * s) / n), Math.round(y0 + ((e.y - y0) * s) / n), 1, 1);
      px = e.x; py = e.y;
      this.later(k * 70, () => {
        if (!e.active) return;
        this.skFx(sk, sk.hitFx || 'hitSpark', e.x, e.y); // data SKILL_LOOK.hitFx(사슬 darkBoom, 번개 zapHit)
        if ((sk.slv || 1) >= 3 && SMALL_BOOM.includes(sk.hitBoom)) this.skFx(sk, sk.hitBoom, e.x, e.y, { tag: 'cb' + k, scale: 1 }); // 연쇄 Lv3+: 적중점 지그재그 갈래(arcFork)
        this.damageEnemy(e, dmg, null, sk);
        if (sk.drain && k < 3) devHeal(sk.id + ':drain', this.state.hp, stats(this.state).hp, dmg * sk.drain);
        if (sk.drain && k < 3) { const st = stats(this.state); this.state.hp = Math.min(st.hp, this.state.hp + dmg * sk.drain); } // 그림자 티어 흡혈
        if (!e.active) return;
        if (sk.status) this.applyStatus(e, sk); else e.slow = 1;   // 사슬 Lv4: 기절
        this.skillImpact(sk, e.x, e.y, e);
      });
    });
    this.tweens.add({ targets: g, alpha: 0, duration: 400, onComplete: () => g.destroy() });
  },

  // ───── 바람: 밀쳐내기·끌어당김 (규칙 src/sim/knock.js — 보스·엘리트 면역, 벽 검사, 프레임당 상한) ─────
  /** 그 자리가 막혔나: 충돌 타일·고체 물체(바위·나무 등) */
  knockBlocked(x, y) {
    const t = this.layer?.getTileAtWorldXY(x, y);
    if (!t || t.collides) return true;
    return !!this.solids?.getChildren().some((o) => o.active && o.body && x >= o.body.x && x <= o.body.right && y >= o.body.y && y <= o.body.bottom);
  },
  /** 위치 이동(벽 검사). 물리 몸통도 같이 옮긴다 */
  knockMove(e, dx, dy) {
    const r = slideMove(e.x, e.y, dx, dy, (x, y) => this.knockBlocked(x, y));
    if (r.x !== e.x || r.y !== e.y) { if (e.body) e.body.reset(r.x, r.y); else e.setPosition(r.x, r.y); }
    return r.hit;
  },
  /** (cx,cy)에서 바깥으로 dist px 밀기 예약(updateKnock이 짧게 나눠 이동) */
  knockEnemy(e, cx, cy, dist, sk) {
    if (!e?.active || !(dist > 0)) return;
    if (!canKnock(e)) return devLog('knock', { sk: sk?.id, mob: e.type, immune: true });
    e.kb = pushPlan(cx, cy, e.x, e.y, dist);
    devLog('knock', { sk: sk?.id, mob: e.type, push: Math.round(dist) });
  },
  /** 반경 r 안 적을 (cx,cy)로 끌어당김(이번 프레임 몫) */
  pullAround(cx, cy, r, pull, dt, sk) {
    let n = 0;
    for (const e of this.enemies.getChildren()) {
      if (!e.active || !canKnock(e) || (e.x - cx) ** 2 + (e.y - cy) ** 2 > r * r) continue;
      const v = pullStep(cx, cy, e.x, e.y, pull, dt);
      if (v.x || v.y) { this.knockMove(e, v.x, v.y); n++; }
    }
    if (n && DEV) { const g = (this.pullLogT ||= {}), now = this.time.now; if (now - (g[sk.id] || 0) > 1000) { g[sk.id] = now; devLog('pull', { sk: sk.id, n, pull }); } }
  },
  /** 예약된 밀쳐내기 진행(매 프레임) */
  updateKnock(dt) {
    for (const e of this.enemies.getChildren()) {
      const k = e.kb;
      if (!k) continue;
      if (!e.active) { e.kb = null; continue; }
      const step = pushStep(k, dt);
      const hit = this.knockMove(e, k.ux * step, k.uy * step);
      k.left -= step;
      if (k.left <= 0.01 || hit) e.kb = null;   // 벽에 닿으면 그 자리에서 멈춤
    }
  },

  applyStatus(e, sk) {
    if (!e.active) return;
    devStatus(e, sk); // 개발 로그: 상태이상 부여(1초 묶음)
    if (sk.slow) e.slow = sk.slow;
    if (sk.snareMotif) this.skFx(sk, 'skillMotif', e.x, e.y + 4, { kind: sk.snareMotif, r: 6, lv: sk.slv || 1, scale: 1, tag: 's' + (e.x | 0), follow: e }); // 묶인 적 발밑 가시
    if (sk.status === 'poison') e.poison = 4;
    if (sk.status === 'slow') e.slow = 3;
    // 상태 글자는 같은 대상 위에 0.6초에 한 번(여러 줄기가 한 대상을 맞혀도 글자가 쌓이지 않게). 효과(stun)는 매번 그대로
    const txt = (sk.status === 'stun') && statusTextGate(e, this.time.now);
    if (sk.status === 'stun' && sk.statusLook === 'ice') { e.stun = 1.2; if (txt) this.floatText(e.x, e.y - 10, '빙결', '#a3f6f4'); this.iceLock(e, sk, 1.2); } // 얼음 감옥: 얼음 덮개
    else if (sk.status === 'stun') { e.stun = 1.2; if (txt) this.floatText(e.x, e.y - 10, '기절', '#f7dc6f'); }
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
    this.updateKnock(dt);
    for (const m of [...this.traps.getChildren()]) {
      m.life -= dt;
      const sk = m.sk;
      if (m.kind === 'mine') {
        m.arm -= dt;
        m.setAlpha(m.arm > 0 ? 0.5 : 0.85 + Math.sin(this.time.now / 120) * 0.15);
        const hit = m.arm <= 0 && this.enemies.getChildren().some((e) => e.active && !e.sealed && (e.x - m.x) ** 2 + (e.y - m.y) ** 2 < (sk.trigger + 6) ** 2);
        if (hit || m.life <= 0) {
          if (hit) {
            const fxn = sk.fx || 'smallBoom'; // data SKILL_LOOK.fx(번개 zapHit · 포자 sporeBurst · 가시 earthBurst · 연금 bigBoom)
            this.skBlast(sk, m.x, m.y, sk.radius, m.dmg, fxn, (e) => this.applyStatus(e, sk));
            if (sk.chain) { const t = this.nearestEnemy(m.x, m.y, 120); if (t) this.castChain(t, sk, m.dmg * 0.6, m); } // 번개 덫 Lv4: 연쇄
            if (sk.linger) this.zone(m.x, m.y, sk.radius, sk, m.dmg, sk.linger);                                   // 포자 Lv4: 독 웅덩이
          } else this.skEnd(sk, m.x, m.y);                                                                           // 소멸: 수명 끝
          m.destroy();
        }
      } else if (m.kind === 'totem') {
        if (sk.pull) this.pullAround(m.cx, m.cy, sk.radius, sk.pull, dt, sk); // 회오리: 범위 안 적을 중심으로 끌어당김(매 프레임)
        if (sk.follow) { m.x = Phaser.Math.Linear(m.x, p.x - 14, 0.1); m.y = Phaser.Math.Linear(m.y, p.y - 10, 0.1); m.cx = m.x; m.cy = m.y; m.area.setPosition(m.x, m.y); }
        m.tick -= dt;
        if (m.tick <= 0) {
          m.tick = sk.interval || 0.5;
          if (sk.mode === 'turret') {
            const t = this.nearestEnemy(m.cx, m.cy, sk.radius);
            if (t) {
              const a0 = Math.atan2(t.y - m.y, t.x - m.x);
              fanOffsets(sk.shots || 1, 0.25).forEach((off, i) => {
                const tx = sk.turretTex && this.textures.exists(sk.turretTex) ? sk.turretTex : 'bolt';
                const b = this.shoot(tx, new Phaser.Math.Vector2(Math.cos(a0 + off), Math.sin(a0 + off)), 230, m.atk, sk.mult, { from: m, target: t, explode: sk.explode || 0 });
                b.sk = sk; b.trail = !!sk.vis.trail; b.tex0 = tx; b.shape = 'orb';
                this.fitBullet(b, 6 * sk.vis.scale, 6 * sk.vis.scale);  // 그림 1배, 판정은 예전 배율 그대로
                if (sk.vis.palette) b.trailCol = this.skCol(sk, i % 2);
              });
              this.skFx(sk, 'castGlint', m.x, m.y - 8, { kind: 'star', scale: 1 }); // 발사 반짝임(예전 비정수 찌그러짐 대신)
            }
          } else {
            this.skBlast(sk, m.cx, m.cy, sk.radius, m.dmg, sk.fx || null, (e) => this.applyStatus(e, sk));
            if (sk.heal && (p.x - m.cx) ** 2 + (p.y - m.cy) ** 2 < sk.radius ** 2) {
              const st = stats(this.state);
              devHeal(sk.id, this.state.hp, st.hp, sk.heal < 1 ? st.hp * sk.heal : sk.heal);
              this.state.hp = Math.min(st.hp, this.state.hp + (sk.heal < 1 ? st.hp * sk.heal : sk.heal)); // 1 미만 = 최대 체력 비율
            }
          }
        }
        if (m.life <= 0) { this.skEnd(sk, m.cx, m.cy); m.area.destroy(); m.destroy(); } // 소멸: 수명 끝
      } else if (m.kind === 'zone') {
        m.tick -= dt;
        if (m.tick <= 0) {
          m.tick = 0.5; this.aoe(m.x, m.y, m.r, m.dmg, (e) => this.applyStatus(e, sk), sk);
          // 유지: 장판 안 아무 자리에서 원소 점이 피어오름(평평한 색 원만 있던 장판에 움직임)
          if (sk.sustainFx === 'whirlFloor') this.skFx(sk, 'whirlFloor', m.x, m.y, { scale: m.r / FX_R.whirlFloor }); // 바람 장판: 바닥 나선(틱마다 새로, loop 없음)
          if (SUSTAIN_DOT.includes(sk.sustainFx)) { const a = Math.random() * Math.PI * 2, d = Math.random() * m.r * 0.7; this.skFx(sk, sk.sustainFx, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, { kind: sk.sustainKind || 'rise', scale: 1 }); } // 서리 frostMote·잎 leafFall·지직 staticFloor·피어오름 castGlint rise
        }
        m.setAlpha(Math.min(0.85, m.life * 1.7));
        if (m.life <= 0) m.destroy();
      } else if (m.kind === 'ice') {                                   // 얼음 감옥 덮개: 갇힌 적을 따라가다 풀리면 깨짐
        const e = m.of;
        if (e && e.active) m.setPosition(Math.round(e.x), Math.round(e.y + m.dy));
        if (m.life <= 0 || !e || !e.active) { if (e && e.active) this.skEnd(sk, e.x, e.y); m.destroy(); }
      }
    }
    // 치유의 김 Lv2+: 지속 회복(초당 최대 체력 4%)
    const s = this.state;
    if (DEV && s.buffs.regen > 0) devHeal('regen', s.hp, stats(s).hp, stats(s).hp * 0.04 * dt);
    if (s.buffs.regen > 0) { const mx = stats(s).hp; s.hp = Math.min(mx, s.hp + mx * 0.04 * dt); }
    this.updateAura();
    for (const b of [...this.ebullets.getChildren()]) if (b.frozen > 0) {
      b.frozen -= dt;
      if (b.frozen > 0) continue;
      // 시간 정지 Lv2+: 풀린 적 탄이 가까운 적에게 되돌아감(피해 2배)
      const t = b.reflect && this.nearestEnemy(b.x, b.y, 240);
      if (t) this.shoot(b.texture.key, new Phaser.Math.Vector2(t.x - b.x, t.y - b.y).normalize(), 200, b.dmg, 2, { from: b, target: t, life: 1.2 }).setTint(0xa569bd);
      b.destroy();
    }
  },

  /** 빙결 외형: 얼음 덮개(ice_cover, 정수 배율 — 큰 적은 2배) + 얼음 틴트. 덮개는 traps(kind 'ice')로 맵 이동 때 같이 정리 */
  iceLock(e, sk, secs) {
    const old = this.traps.getChildren().find((m) => m.kind === 'ice' && m.of === e);
    if (old) { old.life = secs; return; }
    const k = e.displayHeight > 24 ? 2 : 1;
    const m = this.add.image(Math.round(e.x), Math.round(e.y), 'ice_cover').setScale(k).setDepth((e.depth || 0) + 1).setAlpha(0.85);
    m.kind = 'ice'; m.of = e; m.sk = sk; m.life = secs; m.dy = Math.round(e.displayHeight / 2 - 8 * k);
    this.traps.add(m);
    e.setTint(0xa3f6f4); // 기절이 풀리면 enemies.js가 clearTint
    this.skFx(sk, 'iceShatter', e.x, e.y, { scale: 1 });
  },
  /** 유지 단계(버프·방패·재생): 발밑 1px 타원 고리(aura_ring, 1배)를 스킬 색으로. 끝나기 1초 전부터 옅어지고, 끝나면 endFx */
  updateAura() {
    const s = this.state, p = this.player, A = (this.auraSk ||= {}), I = (this.auraImg ||= {});
    const DEF = { shield: '#5dade2', bless: '#ff9a40', regen: '#7bd389', sprint: '#a5f58d' };
    let i = 0;
    for (const k of ['shield', 'bless', 'regen', 'sprint']) {
      const left = s.buffs[k] > 0 && (k !== 'shield' || s.shieldHp > 0) ? s.buffs[k] : 0;
      if (left > 0 && p) {
        let im = I[k];
        if (!im || !im.scene) im = I[k] = this.add.image(0, 0, 'aura_ring');
        im.setTint(this.hexCol(A[k]?.color || DEF[k]));
        im.setPosition(Math.round(p.x), Math.round(p.y + 7 - i * 2)).setDepth(p.depth - 1);
        im.setAlpha((0.55 + 0.25 * Math.sin(this.time.now / 160 + i)) * Math.min(1, left));
        const am = A[k]?.auraMotif;                                   // 유지 모티프(열기 장막: 몸 둘레 아지랑이) 0.4초마다
        if (am && left > 0.5 && this.time.now - (this.auraMT || 0) > 400) { this.auraMT = this.time.now; this.skFx(A[k], 'skillMotif', p.x, p.y, { kind: am, lv: A[k].slv || 1, scale: 1, tag: 'aura', follow: p }); }
        i++;
      } else if (I[k]) {
        if (I[k].scene) I[k].destroy();
        I[k] = null;
        if (p && A[k]) this.skEnd(A[k], p.x, p.y + 6);
        A[k] = null;
      }
    }
  },
  /** 흡혈 외형(drainLook): 넋 도트가 맞은 자리에서 시전자에게 날아든다(0.25초, 1배) */
  drainWisp(x, y, tint = 0, delay = 0) {
    const p = this.player;
    if (!p || !this.textures.exists('p_soul')) return;
    const w = this.add.image(Math.round(x), Math.round(y), 'p_soul').setDepth(705).setAlpha(0.9), x0 = x, y0 = y;
    if (tint) w.setTint(tint);
    this.tweens.addCounter({ from: 0, to: 1, duration: 250, delay, ease: 'Quad.in',
      onUpdate: (tw) => { const k = tw.getValue(); if (!this.player) return; w.setPosition(Math.round(x0 + (this.player.x - x0) * k), Math.round(y0 + (this.player.y - y0) * k)); },
      onComplete: () => w.destroy() });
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
