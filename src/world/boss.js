// World 씬 믹스인: boss
import Phaser from 'phaser';
import { TILE, ITEMS, SKILLS, BOSSES, BOSS_HINTS, BELL_SHIELD, MANA } from '../data.js';
import { addItem, maxSlots, goldMul, stats } from '../state.js';
import { sfx, bossMusic } from '../audio.js';
import { createPatternRunner, moveKey, busyOf } from '../sim/bossPattern.js';
import { spiralPlan, fanPlan, decoyPlan, lanePlan, laneHit, bellPlan, bellHits } from '../sim/bossAttacks.js';
import { FX_HEART, FX_CAP, stunTick, intScale } from '../sim/skillFx.js';
import { introOf, fxPoints, stepOf, PHASE_CUT } from '../sim/bossIntro.js';
import { rand } from '../sim/rng.js';
import { devLog } from '../devhook.js';
import { pixelSquash } from './enemies.js';
import { pixelBob, dotRing } from '../sim/pixelMotion.js';
import { FINAL_ID, FB_PHASES, FB_RULE, TEAL, TEAL_HEX, ABSORB, burnerSockets, zonePlan, inHeatRing, spillItems, absorbPlan, guardMul, resonanceDue } from '../sim/finalBoss.js';
import { ENV_RAMP } from '../sim/bossEnv.js';

// 패턴 소환 동시 상한 (보스 제외 잡몹)
const MINION_CAP = 4;

// 바닥과 명도가 겹치는 보스: 1도트 밝은 테두리(림라이트) + 발밑 그림자로 형체 분리
const BOSS_RIM = { boss3: 0xcfa8ff, lt3: 0xe8deff }; // 바닥과 명도가 비슷한 보스(사제·종지기 망령)에 1px 밝은 테
// 분신 전환(66%) darkBoom: 동시에 3개가 2배 불투명으로 터지면 흰 고리가 플레이어·보스·탄을 덮는다 → 0.5배·반투명
// → 1배·반투명 0.5(0.5배는 작은 구체로만 보여 분신 전환이 약했다. 중심 높이는 bossFx가 배율만큼 보정)
export const DECOY_FX = { scale: 0.5, alpha: 0.4 }; // r4: 1배 고리 3개가 플레이어를 덮음 → 0.5배(중심은 bossFx가 intScale로 보정)

export const bossMethods = {

  spawnBoss(id, x, y) {
    const def = BOSSES[id];
    // VARCO 시트(def.tex)가 있으면 그것, 없으면 자리표시(ph.base 텍스처 + 틴트·배율). PNG만 넣으면 자동 교체
    const real = this.textures.exists(def.tex);
    const b = this.enemies.create(x, y, real ? def.tex : def.ph?.base || def.tex);
    b.def = def; b.isBoss = true; b.bossId = id;
    b.hp = b.maxHp = def.hp;
    b.baseScale = real ? 1 : def.ph?.scale || 1;
    b.phTint = real ? null : def.ph?.tint ?? null;
    const bw = Math.min(30, b.width - 4), bh = Math.min(30, b.height - 6);
    b.body.setSize(bw, bh).setOffset((b.width - bw) / 2, Math.max(0, b.height - bh - 4));
    b.setScale(b.baseScale);
    if (b.phTint) b.setTint(b.phTint);
    b.anims_ = real && this.bossAnims(def.tex);
    if (b.anims_) b.play(def.tex + '_idle');
    this.arenaDoors = [];
    b.t = 0; b.awake = false; b.slow = 0; b.poison = 0; b.home = { x, y }; b.mv = 'chase'; b.runner = createPatternRunner(def, rand);
    b.fb = id === FINAL_ID; // 최종 보스: 가열·응축·추출 실행부(아래 fb* 메서드)
    // 퍼즐을 풀기 전에는 봉인: 무적·무인식·이동 불가
    b.sealed = !this.state.flags['puzzle_' + this.mapId];
    if (b.sealed) b.setTint(0x6a5a8a).setAlpha(0.75);
    this.boss = b;
    this.arena = this.floodArena(Math.floor(x / TILE), Math.floor(y / TILE));
    // 아레나 바깥 상자(px): 빛기둥 줄(lightLanes)이 가로지르는 범위
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const k of this.arena) { const [tx, ty] = k.split(',').map(Number); x0 = Math.min(x0, tx); y0 = Math.min(y0, ty); x1 = Math.max(x1, tx); y1 = Math.max(y1, ty); }
    b.arenaBox = { x0: x0 * TILE, y0: y0 * TILE, x1: (x1 + 1) * TILE, y1: (y1 + 1) * TILE };
  },

  /** 보스 시트 애니(<tex>_idle0.. 프레임 PNG)를 한 번 등록. 프레임이 없으면 false */
  bossAnims(tex) {
    if (!this.textures.exists(tex + '_idle0')) return false;
    if (this.anims.exists(tex + '_idle')) return true;
    const mk = (k, n, rate, repeat = -1) => {
      const frames = [];
      for (let i = 0; i < n; i++) if (this.textures.exists(`${tex}_${k}${i}`)) frames.push({ key: `${tex}_${k}${i}` });
      if (frames.length) this.anims.create({ key: `${tex}_${k}`, frames, frameRate: rate, repeat });
    };
    mk('idle', 4, 6); mk('move', 4, 8); mk('windup', 2, 6); mk('attack', 2, 8, 0); mk('hurt', 1, 1, 0); mk('enraged', 1, 1, 0); mk('defeat', 2, 4, 0);
    return true;
  },
  /** 보스 애니 전환(시트 있을 때만) */
  bossAnim(b, k) {
    if (!b.anims_ || !b.active) return;
    const key = b.def.tex + '_' + k;
    if (this.anims.exists(key) && b.anims.currentAnim?.key !== key) b.play(key);
  },
  /** 예고 장판: 붉은 반투명 도형이 dur 동안 진해지다 사라진다 */
  warnShape(draw, dur) {
    const g = this.add.graphics().setDepth(3);
    draw(g);
    g.setAlpha(0.35);
    this.tweens.add({ targets: g, alpha: 0.8, duration: Math.max(100, dur * 1000), onComplete: () => g.destroy() });
    (this.warnings ||= []).push(g);
    return g;
  },
  /** 입장 시 아레나 문(아레나에 맞닿은 G 칸)을 닫고, 처치 시 연다 */
  closeArena() {
    this.grid.forEach((row, y) => [...row].forEach((c, x) => {
      if (c !== 'G') return;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.arena.has(x + dx + ',' + (y + dy)))) return;
      const o = this.solids.create(x * TILE + 8, y * TILE + 8, 'gate').setDepth(y * TILE + 8).setTint(0xff6b6b);
      (this.arenaDoors ||= []).push(o);
    }));
  },
  openArena() {
    for (const o of this.arenaDoors || []) if (o.active) { this.fx.spawn('poof', o.x, o.y); o.destroy(); }
    this.arenaDoors = [];
    for (const g of this.warnings || []) if (g.active) g.destroy();
    this.warnings = [];
  },

  /** 보스 방 영역: 보스 칸에서 벽·봉인문·바위·물을 넘지 않고 닿는 칸 */
  floodArena(sx, sy) {
    const g = this.grid, set = new Set([sx + ',' + sy]), q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = g[ny]?.[nx];
        if (!c || set.has(k) || '#hGR|'.includes(c)) continue;
        set.add(k); q.push([nx, ny]);
      }
    }
    return set;
  },
  inArena(x, y) { return this.arena && this.arena.has(Math.floor(x / TILE) + ',' + Math.floor(y / TILE)); },

  unsealBoss() {
    const b = this.boss;
    if (!b || !b.active || !b.sealed) return;
    b.sealed = false;
    b.clearTint().setAlpha(1);
    if (b.phTint) b.setTint(b.phTint);
    this.bossFx('darkBoom', b);
    this.ui.toast(`${b.def.name}의 봉인이 풀렸다. 기척이 느껴진다...`, '#ff6b6b', 'combat');
  },

  /** 권장 전투력 안내: 보스 Lv·권장 전투력, 모자라면 경고 */
  warnPower(def) {
    if (!def?.recCP) return;
    const cp = this.combatPower();
    const low = cp < def.recCP;
    this.ui.toast(`${def.name} Lv.${def.lv} · 권장 전투력 ${def.recCP} / 내 전투력 ${cp}${low ? ' — 아직 버거운 상대다' : ''}`, low ? '#ff6b6b' : '#7bd389', 'combat');
  },

  /** 보스 중심에 이펙트: pixelfx는 원점이 바닥이고 폭발 중심이 그 위(FX_HEART px)에 있어, 그만큼 내려 보스 몸 중심과 맞춘다 */
  bossFx(name, b, opts = {}) {
    const cy = b.y + (0.5 - b.originY) * b.displayHeight; // 스프라이트 시각 중심
    const sc = opts.scale ?? Math.max(1, b.displayWidth / 64);
    this.fx.spawn(name, b.x, cy + Math.round((FX_HEART[name] || 0) * intScale(sc)), { ...opts, scale: sc }); // 폭발 중심 높이도 그림 배율만큼(0.5배 분신 darkBoom이 몸 아래로 27px 내려가던 문제)
  },

  /** 보스 등장: 보스바·아레나·음악은 바로, 연출은 src/sim/bossIntro.js 표(첫 조우 full / 이후 short)를 재생한다 */
  bossIntro(b) {
    const s = this.state, key = 'intro_' + b.bossId;
    this.ui.bossBar(b.def.name, 1);
    this.closeArena();
    bossMusic(true);
    this.warnPower(b.def);
    if (s.flags.invest_3) { const st = stats(s); s.shieldHp = Math.max(s.shieldHp || 0, Math.round(st.hp * BELL_SHIELD.pct)); s.buffs.shield = Math.max(s.buffs.shield || 0, BELL_SHIELD.dur); this.shieldSk = null; this.ui.toast('멀리서 종소리. 보호막이 생겼다', '#fff3a0'); }
    const first = !s.flags[key];
    s.flags[key] = true;
    const seq = introOf(b.bossId, first);
    if (!seq) { // 표에 없는 보스: 예전 단순 등장
      sfx('boss_roar'); this.env.start(b.bossId);
      this.ui.toast(`${b.def.name} 등장!`, '#ff6b6b', 'combat'); this.shake(300, 0.01);
      return;
    }
    this.playIntro(b, seq);
  },

  /** 등장 연출 재생. 연출 중: cutscene(조작 정지)·물리 정지·보스 피해 무효(끝날 때 체력 복구). Space/Esc 스킵 */
  playIntro(b, seq) {
    if (this.intro) this.endIntro(true);
    const dispH = b.height * b.baseScale;
    const I = this.intro = {
      b, seq, timers: [], tweens: [], x0: Math.round(b.x), y0: Math.round(b.y), hp0: b.hp, dispH,
      feet: Math.round(b.y + (1 - b.originY) * dispH), mid: Math.round(b.y + (0.5 - b.originY) * dispH), t0: this.time.now,
    };
    this.cutscene = true;
    this.physics.world.pause();
    b.setVelocity(0, 0); b.setPosition(I.x0, I.y0); b.introLock = true;
    I.later = (ms, fn) => I.timers.push(this.time.delayedCall(ms, () => { if (this.intro === I && b.active) fn(); }));
    if (seq.hide) this.introPose(b, seq.hide);
    for (const beat of seq.beats) I.later(beat.at, () => this.introBeat(I, beat));
    I.later(seq.end, () => this.endIntro(false));
    // 스킵: 들어오자마자 누르고 있던 키로 넘어가지 않게 0.3초 뒤부터
    I.onKey = (ev) => {
      if (ev.repeat || this.time.now - I.t0 < 300) return;
      if (ev.key === ' ' || ev.key === 'Escape') this.endIntro(true);
    };
    this.input.keyboard.on('keydown', I.onKey);
  },

  /** 한 박자 실행: 카메라·흔들림·환경·이펙트·모션·애니·사운드·카드 */
  introBeat(I, beat) {
    const b = I.b, cam = this.cameras.main;
    if (beat.cam) {
      const tgt = beat.cam.to === 'boss' ? { x: I.x0, y: I.mid } : this.player;
      cam.stopFollow();
      cam.pan(Math.round(tgt.x), Math.round(tgt.y), beat.cam.ms, 'Sine.easeInOut', true);
      cam.zoomTo(beat.cam.zoom, beat.cam.ms, 'Sine.easeInOut', true);
    }
    if (beat.shake) I.later(beat.shake[2] || 0, () => this.shake(beat.shake[0], beat.shake[1]));
    if (beat.env?.start) this.env.start(b.bossId, beat.env.fadeIn);
    if (beat.env?.pulse) this.env.pulse(...beat.env.pulse);
    for (const f of beat.fx || []) {
      fxPoints(f).forEach(([dx, dy], i) => I.later((f.delay || 0) + i * (f.every || 0), () => {
        const y = f.at === 'boss' ? I.mid + (FX_HEART[f.name] || 0) : I.feet;
        const o = { scale: Math.min(FX_CAP.scale, f.scale || 1) };
        if (f.palette) o.palette = f.palette;
        if (f.alpha) o.alpha = f.alpha;
        if (f.speedMul) o.speedMul = f.speedMul;
        if (f.life) o.life = f.life;
        this.fx.spawn(f.name, I.x0 + dx, y + dy, o);
      }));
    }
    if (beat.motion) this.introMotion(I, beat.motion);
    if (beat.anim) this.bossAnim(b, beat.anim);
    if (beat.sfx) sfx(beat.sfx);
    if (beat.card) this.ui.bossCard(b.def.name, b.def.sub);
    if (beat.munchi) this.munchiReact(beat.munchi); // 최종 보스 B: 뭉치가 떨며 같은 소리
    if (beat.toast) this.ui.toast(`${b.def.name} 등장!`, '#ff6b6b', 'combat');
  },

  /** 시작 자세(숨김). 모든 위치는 정수 픽셀 */
  introPose(b, kind) {
    const I = this.intro;
    if (kind === 'ground') this.introEmerge(b, 0);
    else if (kind === 'stone') { b.setTint(0x5a5250); if (b.anims_) b.anims.pause(); }
    else if (kind === 'shadow') b.setAlpha(0).setTint(0x000000);
    else if (kind === 'void') b.setAlpha(0).setTint(0x2a0a40);
    else if (kind === 'sky') b.setY(I.y0 - 128).setAlpha(0);
  },
  /** 땅에서 솟음: p(0..1)만큼 위로, 땅 아래 부분은 잘라 안 보이게 */
  introEmerge(b, p) {
    const I = this.intro, off = Math.round(I.dispH * (1 - p)), sy = b.scaleY || 1;
    b.setY(I.y0 + off);
    const fw = b.width, fh = b.height;
    const vis = Math.max(0, fh - Math.round(off / sy));
    if (vis >= fh) b.setCrop(); else b.setCrop(0, 0, fw, vis);
  },

  /** 등장 모션(정수 위치·단계 프레임). 스케일 변화는 pixelSquash(정수 픽셀)로만 */
  introMotion(I, m) {
    const b = I.b, kind = m.kind, base = b.baseScale;
    const tw = this.tweens.addCounter({ from: 0, to: 1, duration: m.ms, onUpdate: (t) => {
      if (this.intro !== I || !b.active) return;
      const p = t.getValue();
      if (kind === 'emerge') {
        this.introEmerge(b, p);
        b.setX(I.x0 + (p < 1 && Math.floor(p * 20) % 2 ? 1 : 0)); // 흙을 밀어 올리는 1px 떨림
      } else if (kind === 'awaken') {
        const i = stepOf(p, 6); // 바위 → 균열 빛 깜빡 ×3 → 깨어남
        if (i >= 5) { this.bossTint(b); if (b.anims_) b.anims.resume(); }
        else b.setTint(i % 2 ? 0xff7a3a : 0x5a5250);
      } else if (kind === 'materialize' || kind === 'condense') {
        const i = stepOf(p, 6), cols = kind === 'condense'
          ? [0x2a0a40, 0x3e1660, 0x5a2a80, 0x8a5aa8, 0xc8a8e0, 0xffffff]
          : [0x000000, 0x1a1428, 0x3a3050, 0x6a6080, 0xa8a0c0, 0xffffff];
        b.setAlpha((i + 1) / 6);
        if (i >= 5) this.bossTint(b); else b.setTint(cols[i]);
        b.setX(I.x0 + (i < 5 && i % 2 ? 1 : 0));
        if (kind === 'condense') { b.setY(I.y0 + (5 - i) * 2); pixelSquash(b, base, i < 5 ? (i % 2 ? 0.06 : -0.04) : 0); }
      } else if (kind === 'drop') {
        b.setAlpha(1).setY(Math.round(I.y0 - 128 * (1 - p * p))); // 가속 낙하
      } else if (kind === 'bounce') {
        pixelSquash(b, base, [0.2, -0.14, 0.08, 0][stepOf(p, 4)]);
      } else if (kind === 'flare') {
        const i = stepOf(p, 4);
        if (i === 3) this.bossTint(b); else b.setTint(i % 2 ? 0xffb070 : 0xff5a1a);
      }
    }, onComplete: () => {
      if (this.intro !== I || !b.active) return;
      if (kind === 'drop') { // 철퍽 착지: 스쿼시 3프레임
        b.setY(I.y0);
        [0.25, -0.1, 0].forEach((k, j) => I.later(j * 70, () => pixelSquash(b, base, k)));
        return;
      }
      this.introRest(b);
    } });
    I.tweens.push(tw);
  },
  /** 모션 끝 자세: 원래 자리·크기·색 */
  introRest(b) {
    const I = this.intro;
    b.setCrop(); b.setPosition(I.x0, I.y0); b.setAlpha(1); b.setScale(b.baseScale); this.bossTint(b);
    if (b.anims_ && b.anims.isPaused) b.anims.resume();
  },

  /** 연출 끝(skip = 스킵): 보스 원위치·피해 복구, 카메라 복귀, 조작 재개 */
  endIntro(skip) {
    const I = this.intro;
    if (!I) return;
    for (const t of I.timers) t.remove(false);
    for (const t of I.tweens) t.stop();
    this.input.keyboard.off('keydown', I.onKey);
    const b = I.b, cam = this.cameras.main;
    if (b.active) {
      this.introRest(b);
      b.hp = Math.max(b.hp, I.hp0); // 연출 중 피해 무효
      b.introLock = false;
      this.bossAnim(b, 'idle');
      b.setDepth(b.y + 10);
    }
    this.intro = null;
    if (b.active) this.env.start(b.bossId); // 스킵해도 환경은 켠다(이미 켜져 있으면 유지)
    if (skip) this.env.pulse(null);
    cam.panEffect.reset(); cam.zoomEffect.reset();
    cam.setZoom(1);
    if (this.player) cam.startFollow(this.player, true, 0.15, 0.15);
    this.ui.bossCard(null);
    this.cutscene = false;
    this.physics.world.resume();
  },

  /** 림라이트: 보스와 같은 프레임을 밝은 단색으로 상하좌우 1도트 어긋나게 뒤에 깔고, 발밑에 도트 그림자 */
  bossRim(b) {
    let R = this.bRim;
    const col = b && BOSS_RIM[b.bossId];
    if (!col || !b.active) { if (R) { for (const o of R.list) if (o.scene) o.destroy(); this.bRim = null; } return; }
    if (!R || R.b !== b || !R.list[0].scene) {
      if (R) for (const o of R.list) if (o.scene) o.destroy();
      if (!this.textures.exists('boss_shadow')) {
        const W = 30, H = 8, c = this.textures.createCanvas('boss_shadow', W, H), g = c.getContext();
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const d = ((x + 0.5 - W / 2) / (W / 2)) ** 2 + ((y + 0.5 - H / 2) / (H / 2)) ** 2;
          if (d <= 1) { g.fillStyle = `rgba(5,2,10,${d < 0.45 ? 0.55 : 0.35})`; g.fillRect(x, y, 1, 1); } // 2단계(도트)
        }
        c.refresh();
      }
      const list = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => Object.assign(this.add.image(0, 0, b.texture.key, b.frame.name).setTintFill(col), { dx, dy }));
      list.push(Object.assign(this.add.image(0, 0, 'boss_shadow'), { shadow: true }));
      R = this.bRim = { b, list };
    }
    const on = b.visible && !b.isCropped, bx = Math.round(b.x), by = Math.round(b.y), s = b.scaleY || 1;
    for (const o of R.list) {
      o.setVisible(on);
      if (!on) continue;
      if (o.shadow) { o.setPosition(bx, Math.round(by + (1 - b.originY) * b.height * s - 2)).setDepth(b.depth - 2).setAlpha(b.alpha); continue; }
      o.setTexture(b.texture.key, b.frame.name).setOrigin(b.originX, b.originY).setScale(b.scaleX, b.scaleY).setFlipX(b.flipX)
        .setPosition(bx + o.dx * s, by + o.dy * s).setDepth(b.depth - 1).setAlpha(0.8 * b.alpha);
    }
  },

  updateBoss(dt) {
    this.bossRim(this.boss);
    this.updateBlind(dt); // 요청 6: 시야 제한은 보스가 사라져도 스스로 끝난다
    const b = this.boss;
    if (this.fbs && this.fbs.b !== b) this.fbClear(); // 맵 이동·처치: 최종 보스 잔여물 정리
    if (this.btasks && (this.btasks.b !== b || !b?.active)) this.bossClearTasks(); // 일반 공격 진행물(나선·파동·분신 등)
    if (!b || !b.active) return;
    const p = this.player;
    if (b.sealed) { b.setVelocity(0, 0); return; }
    const playerIn = this.inArena(p.x, p.y);
    if (!b.awake) {
      if (playerIn) { b.awake = true; b.setDepth(b.y + 10); this.bossIntro(b); b.devT0 = this.time.now; devLog('boss_start', { boss: b.bossId, lv: this.state.lv }); }
      b.setVelocity(0, 0);
      return;
    }
    if (b.fb) this.fbUpdate(b, dt);
    // 보스는 보스 방 밖으로 못 나간다. 플레이어가 방을 나가면 제자리로 돌아간다
    if (!this.inArena(b.x, b.y)) { b.setPosition(b.lastX ?? b.home.x, b.lastY ?? b.home.y); b.setVelocity(0, 0); if (b.mv === 'charge') b.mv = 'still'; }
    b.lastX = b.x; b.lastY = b.y;
    if (!playerIn) { if (stunTick(b, dt, 2)) this.unfreeze(b); else if (b.stun > 0) { b.setVelocity(0, 0); return; } this.physics.moveTo(b, b.home.x, b.home.y, b.def.spd); return; } // 정지는 아레나 밖에서도 풀린다(보라 틴트 잔류 방지)
    // 숨쉬기(모핑)
    if (!b.morphing) pixelBob(b, b.baseScale, Math.sin(this.time.now / 260)); // 숨쉬기 = 1px 들썩임(비정수 배율 금지)
    b.setDepth(b.y + 10);
    this.runBossTasks(dt);
    if (!b.active) return;
    b.slow = Math.max(0, b.slow - dt);
    if (b.stun > 0) { b.setVelocity(0, 0); if (stunTick(b, dt, 2)) this.unfreeze(b); return; }
    if (b.poison > 0) { b.poison -= dt; b.pt = (b.pt || 0) + dt; if (b.pt > 0.5) { b.pt = 0; this.damageEnemy(b, 4, '#c39bd3'); if (!b.active) return; } }
    b.t += dt;
    const ang = Math.atan2(p.y - b.y, p.x - b.x);
    // 패턴 러너: telegraph/action 이벤트를 받아 처리
    const pi0 = b.runner.phaseIndex, acts = b.runner.step(Math.min(dt, 0.1), b.hp / b.maxHp);
    if (b.runner.phaseIndex !== pi0) {
      devLog('phase', { boss: b.bossId, from: pi0, to: b.runner.phaseIndex, hpPct: +(b.hp / b.maxHp).toFixed(3), sec: b.devT0 ? +((this.time.now - b.devT0) / 1000).toFixed(1) : null }); // 개발 로그: 페이즈 전환(연출 유무 무관)
      if (b.fb) { this.fbPhase(b, pi0, b.runner.phaseIndex); if (this.cutscene) return; } // 공명 컷이면 컷 뒤 주기를 처음부터
      else if (this.bossPhaseCut(b, b.runner.phaseIndex)) return; // 페이즈 전환 연출(phases[i].cut) 뒤 주기를 처음부터
    }
    for (const a of acts) {
      this.bossAct(b, a, ang);
      if (!b.active) return;
    }
    b.holdT = Math.max(0, (b.holdT || 0) - dt);
    // 이동: 보스 종류별 기본 이동 (chase/charge 상태는 action 이 바꾼다). holdT = 나선·파동 중 제자리
    if (b.holdT > 0) b.setVelocity(0, 0);
    else if (b.def.type === 'caster') b.setVelocity(Math.cos(b.t * 0.8) * 30, Math.sin(b.t * 1.1) * 30);
    else if (b.mv === 'charge') {
      b.chargeT -= dt;
      if (b.chargeT <= 0 || b.body.blocked.none === false) { b.mv = 'still'; b.setVelocity(0, 0); }
    } else if (b.mv === 'still') b.setVelocity(0, 0);
    else b.setVelocity(Math.cos(ang) * b.def.spd, Math.sin(ang) * b.def.spd); // 'chase' (boss1 은 항상)
  },

  /** 보스 패턴이 소환한 살아있는 잡몹 수 (맵 일반 몬스터는 제외) */
  minionCount() { return this.enemies.getChildren().filter(e => e.active && e.fromBoss).length; },

  /** 패턴 러너 이벤트 1건 실행. 소환은 MINION_CAP 까지만 */
  bossAct(b, a, ang) {
    const p = this.player;
    const summon = (n, kindOf, x, y, spread) => {
      const out = [];
      for (let i = 0; i < n && this.minionCount() < MINION_CAP; i++) {
        const e = this.spawnEnemy(x + Phaser.Math.Between(-spread, spread), y + Phaser.Math.Between(-spread, spread), kindOf(i));
        if (e) { e.fromBoss = true; out.push(e); }
      }
      return out;
    };
    switch (a.type) {
      case 'telegraph': this.bossTelegraph(b, a, ang); break;
      case 'chase': b.mv = 'chase'; this.bossTint(b); this.bossAnim(b, 'move'); break;
      case 'charge':
        this.bossTint(b); this.bossAnim(b, 'attack'); b.mv = 'charge'; b.chargeT = a.dur;
        b.setVelocity(Math.cos(b.ang) * a.speed, Math.sin(b.ang) * a.speed);
        break;
      case 'shockwave':
        b.mv = 'still'; b.setVelocity(0, 0); this.bossTint(b); this.bossAnim(b, 'attack');
        this.bossFx('bigBoom', b);
        this.shake(220, 0.012); sfx('boom');
        for (let i = 0; i < a.n; i++) this.bossShot(b, a, b.x, b.y, (Math.PI * 2 * i) / a.n, 90, a.dmg, 'ebullet');
        break;
      case 'summon':
        this.bossTint(b); this.bossAnim(b, 'attack');
        {
          const list = summon(a.n, i => a.kinds[i % a.kinds.length], b.x, b.y, 30);
          if (a.hunt) this.huntTask(b, list, a.hunt); // 사냥: 짧은 예고 뒤 곧은 돌진(그림자 사제 2페이즈)
        }
        this.bossFx('sporeBurst', b, { palette: ['#4a235a', '#8e44ad', '#d2b4de'] });
        break;
      case 'puddle':
        this.bossTint(b);
        for (const t of b.tgt || []) this.poisonPuddle(t.x, t.y, a.lava);
        break;
      case 'slam': {
        this.bossTint(b); this.bossAnim(b, 'attack');
        const t = b.tgt?.[0] || { x: p.x, y: p.y };
        const gc = this.grid[Math.floor(t.y / TILE)]?.[Math.floor(t.x / TILE)];
        if (a.jump && gc && '.,*'.includes(gc) && this.inArena(t.x, t.y)) b.setPosition(t.x, t.y);
        b.mv = 'still'; b.setVelocity(0, 0);
        this.fx.spawn('bigBoom', t.x, t.y);
        this.shake(200, 0.01); sfx('boom');
        if (Math.hypot(p.x - t.x, p.y - t.y) < a.r) this.hurtPlayer(a.dmg, b);
        break;
      }
      case 'fan': {
        this.bossTint(b); this.bossAnim(b, 'attack');
        const base = b.ang ?? ang;
        for (let i = 0; i < a.n; i++) this.bossShot(b, a, b.x, b.y, base - a.spread / 2 + (a.spread * i) / Math.max(1, a.n - 1), 110, a.dmg, 'ebullet');
        sfx('shoot');
        break;
      }
      case 'ring': {
        this.bossTint(b); this.bossAnim(b, 'attack');
        const off = Math.random() * Math.PI;
        for (let i = 0; i < a.n; i++) this.bossShot(b, a, b.x, b.y, off + (Math.PI * 2 * i) / a.n, 75, a.dmg, 'sbullet');
        sfx('shoot');
        break;
      }
      case 'blind': this.bossTint(b); this.bossAnim(b, 'attack'); this.startBlind(b, a); break;
      // ── 일반 공격 타입(src/sim/bossAttacks.js 계획 → 여기서 그리기·판정) ──
      case 'spiral': this.bossTint(b); this.bossAnim(b, 'attack'); this.atkSpiral(b, a); break;
      case 'aimedFan': this.bossTint(b); this.bossAnim(b, 'attack'); this.atkFan(b, a, ang); break;
      case 'decoy': this.bossTint(b); this.bossAnim(b, 'attack'); this.spawnDecoys(b, a); break;
      case 'lightLanes': this.bossTint(b); this.bossAnim(b, 'attack'); this.atkLanes(b, a); break;
      case 'bellWave': this.bossTint(b); this.bossAnim(b, 'attack'); this.atkBell(b, a); break;
      // ── 최종 보스(검은 증류체): src/sim/finalBoss.js ──
      case 'burners': case 'drip': this.bossTint(b); this.bossAnim(b, 'attack'); this.fbZones(b, a); break;
      case 'heatRing': this.fbHeatRing(b, a); break;
      case 'spill': this.fbSpill(b, a); break;
      case 'absorb': this.fbAbsorb(b, a); break;
      case 'lid': this.fbLid(b, a); break;
      case 'memory': this.bossTint(b); this.bossAct(b, a.act, ang); break; // 증류된 기억 = 군주 패턴 축약(예고는 bossTelegraph가 위임)
      case 'teleport': {
        this.bossTint(b);
        this.bossFx('darkBoom', b);
        // minDist: 플레이어 바로 옆에 내려앉지 않게(순간이동 직후 원형 탄을 피할 거리). 몇 번 다시 뽑고, 안 되면 마지막 후보
        let tx = b.x, ty = b.y;
        for (let k = 0; k < (a.minDist ? 8 : 1); k++) {
          const cx = Phaser.Math.Clamp(p.x + Phaser.Math.Between(-90, 90), b.home.x - 150, b.home.x + 150);
          const cy = Phaser.Math.Clamp(p.y + Phaser.Math.Between(-60, 60), b.home.y - 50, b.home.y + 40);
          const gc = this.grid[Math.floor(cy / TILE)]?.[Math.floor(cx / TILE)];
          if (!gc || !'.,*'.includes(gc)) continue;
          tx = cx; ty = cy;
          if (!a.minDist || Math.hypot(cx - p.x, cy - p.y) >= a.minDist) break;
        }
        b.setPosition(tx, ty);
        if (a.summon) summon(a.summon.n, () => a.summon.kind, tx, ty + 10, 20);
        break;
      }
    }
  },

  /** 예고 처리: 차징 빛(틴트·windup 애니) + 공격 종류별 바닥 경고 도형. 대상 좌표는 여기서 고정한다 */
  bossTelegraph(b, a, ang) {
    const p = this.player, dur = a.dur;
    let act = b.runner.current?.action || {}, of = a.of;
    b.setTint(0xff7755); this.bossAnim(b, 'windup');
    if (of === 'memory') { this.fbMemoryCue(b, act.of); act = act.act; of = act.type; } // 증류된 기억: 원래 군주 패턴의 예고를 그대로
    if (b.fb && this.fbTelegraph(b, of, act, dur)) return;
    const red = (g) => g.fillStyle(0xff3b3b, 0.5).lineStyle(1, 0xffd0d0, 1);
    b.ang = ang; b.tgt = null;
    if (of === 'charge') {
      b.mv = 'still';
      const len = (act.speed || 260) * (act.dur || 0.7), c = Math.cos(ang), s = Math.sin(ang), w = 14;
      const pts = [[0, -w], [len, -w], [len, w], [0, w]].map(([x, y]) => ({ x: b.x + x * c - y * s, y: b.y + x * s + y * c }));
      this.warnShape((g) => { red(g); g.fillPoints(pts, true); g.strokePoints(pts, true); }, dur);
    } else if (of === 'shockwave' || of === 'ring') {
      this.warnShape((g) => { red(g); g.fillCircle(b.x, b.y, 56); g.strokeCircle(b.x, b.y, 56); }, dur);
    } else if (of === 'slam') {
      const t = { x: p.x, y: p.y }, r = act.r || 36; b.tgt = [t];
      this.warnShape((g) => { red(g); g.fillCircle(t.x, t.y, r); g.strokeCircle(t.x, t.y, r); }, dur);
    } else if (of === 'puddle') {
      b.tgt = Array.from({ length: act.n || 2 }, () => ({ x: p.x + Phaser.Math.Between(-36, 36), y: p.y + Phaser.Math.Between(-24, 24) }));
      this.warnShape((g) => { red(g); for (const t of b.tgt) { g.fillEllipse(t.x, t.y, 26, 16); g.strokeEllipse(t.x, t.y, 26, 16); } }, dur);
    } else if (of === 'fan') {
      const sp = act.spread || 1;
      this.warnShape((g) => { red(g); g.slice(b.x, b.y, 120, ang - sp / 2, ang + sp / 2, false); g.fillPath(); g.strokePath(); }, dur);
    } else if (of === 'spiral') { // 첫 발 방향에 보라 갈래 선(어느 쪽에서 돌기 시작하는지)
      b.tgt = spiralPlan(act, b.runner.rng); b.holdT = dur + busyOf(act);
      const arms = b.tgt.filter((s) => s.t === 0), cx = Math.round(b.x), cy = Math.round(b.y);
      this.warnShape((g) => { g.lineStyle(2, 0xb070ff, 1); for (const s of arms) g.lineBetween(cx, cy, Math.round(cx + Math.cos(s.ang) * 48), Math.round(cy + Math.sin(s.ang) * 48)); g.strokeCircle(cx, cy, 14); }, dur);
    } else if (of === 'aimedFan') { // 예고 때 방향 고정 → 갈래마다 붉은 선
      const cx = Math.round(b.x), cy = Math.round(b.y), rays = fanPlan(act, ang).filter((s) => s.t === 0);
      this.warnShape((g) => { g.lineStyle(1, 0xff3b3b, 1); for (const s of rays) g.lineBetween(cx, cy, Math.round(cx + Math.cos(s.ang) * 150), Math.round(cy + Math.sin(s.ang) * 150)); }, dur);
    } else if (of === 'decoy') { // 분신이 설 자리마다 보라 고리(어디가 진짜인지는 실행 뒤 윤곽으로)
      b.tgt = this.decoySpots(b, act);
      this.warnShape((g) => { g.lineStyle(2, 0xb070ff, 1); for (const s of b.tgt.spots) g.strokeCircle(s.x, s.y + 8, 14); }, dur);
    } else if (of === 'lightLanes') {
      this.bossFx('hitSpark', b, { palette: ENV_RAMP.violet }); // 줄 예고는 실행 때(플레이어 자리 기준) 깔린다
    } else if (of === 'bellWave') { // 고리가 닿는 끝(rMax)마다 창백한 원 = 이 밖이 안전
      const c = { x: Math.round(b.x), y: Math.round(b.y) };
      b.tgt = [c]; b.holdT = dur + busyOf(act);
      this.warnShape((g) => { for (const w of bellPlan(act)) g.lineStyle(1, 0xb4cce4, 1).strokeCircle(c.x, c.y, w.rMax); g.fillStyle(0xb4cce4, 0.12).fillCircle(c.x, c.y, Math.max(...act.r)); }, dur);
      sfx('brew');
    } else if (of === 'blind') {
      this.blindWarn(b, dur);
    } else if (of === 'summon' || of === 'teleport') {
      this.warnShape((g) => { g.lineStyle(2, 0xc39bd3, 1); g.strokeCircle(b.x, b.y + 8, 22); }, dur);
    }
  },
  // ───────── 요청 6: 그림자 사제 시야 제한(blind) ─────────
  // 예고: 화면이 서서히 어두워지고 사제에게서 보라 고리가 퍼진다 + 경고 토스트 → 실행: dur초간 플레이어 주변만 보임.
  // 깊이 880: 환경층(870) 위·플레이어 FX(900)·적 탄(905) 아래 → 탄은 어둠 속에서도 보여 회피 가능.
  // 단서: 사제·소환물은 어둠 위에 보라 윤곽(깜박임), 사제 쪽에서 0.8초마다 속삭임(sfx). 빛의 물약 버프면 시야가 넓다(dark_big).
  // [scenario-writer 검수 대상] 경고 토스트 문구는 자리표시
  blindWarn(b, dur) {
    const p = this.player;
    this.endBlind();
    const key = this.state.buffs.light > 0 ? 'dark_big' : 'dark_small';
    const img = this.add.image(p.x, p.y, key).setDepth(880).setAlpha(0).setScale(key === 'dark_big' ? 0.7 : 1); // 빛 버프: 반경 120×0.7≈84px
    this.tweens.add({ targets: img, alpha: 0.6, duration: Math.max(200, dur * 1000) });
    this.blind = { img, t: Infinity, sil: [], cueT: 0, warm: true, warmT: dur + 0.6 }; // 예고 중 단계 전환으로 실행이 안 오면 warmT 뒤 스스로 걷힘
    const ring = this.add.circle(b.x, b.y, 10, 0x000000, 0).setStrokeStyle(2, 0xb070ff, 1).setDepth(881);
    this.tweens.add({ targets: ring, radius: 160, alpha: 0, duration: Math.max(300, dur * 1000), onComplete: () => ring.destroy() });
    this.ui.toast('사방이 어두워진다. 보라 윤곽을 놓치지 마라', '#b070ff', 'combat');
    sfx('boss_roar');
  },
  startBlind(b, a) {
    const p = this.player;
    if (!this.blind) this.blindWarn(b, 0.2);
    const B = this.blind;
    B.t = a.dur || 4; B.warm = false;
    this.tweens.killTweensOf(B.img);
    const lit = this.state.buffs.light > 0;
    B.img.setAlpha(1).setTexture(lit ? 'dark_big' : 'dark_small').setScale(lit ? 0.7 : 1).setPosition(p.x, p.y);
    if (lit) this.ui.toast('빛의 물약 덕에 시야가 넓다', '#fff3a0', 'combat');
    this.shake(200, 0.006);
    sfx('boom');
  },
  /** 윤곽 대상: 사제 + 사제가 부른 소환물 */
  blindTargets() {
    const out = [];
    if (this.boss?.active) out.push(this.boss);
    for (const e of this.enemies?.getChildren() || []) if (e.active && e.fromBoss) out.push(e);
    return out;
  },
  updateBlind(dt) {
    const B = this.blind;
    if (!B) return;
    const p = this.player;
    if (!p || !B.img.active) return this.endBlind();
    B.img.setPosition(p.x, p.y);
    if (B.warm) { if ((B.warmT -= dt) <= 0) this.endBlind(true); return; }
    B.t -= dt;
    if (B.t <= 0) return this.endBlind(true);
    // 윤곽: 대상마다 같은 프레임을 보라 단색으로 어둠 위에 그린다
    const tg = this.blindTargets();
    B.sil = B.sil.filter((s) => { if (tg.includes(s.of)) return true; s.img.destroy(); return false; });
    for (const e of tg) {
      let s = B.sil.find((x) => x.of === e);
      if (!s) { s = { of: e, img: this.add.image(e.x, e.y, e.texture.key, e.frame.name).setTintFill(e.isBoss ? 0xb070ff : 0x7a8cff).setDepth(882) }; B.sil.push(s); }
      s.img.setTexture(e.texture.key, e.frame.name).setPosition(e.x, e.y).setOrigin(e.originX, e.originY).setScale(e.scaleX, e.scaleY).setFlipX(e.flipX)
        .setAlpha((e.isBoss ? 0.4 : 0.28) + Math.sin(this.time.now / 140) * 0.12);
    }
    if ((B.cueT -= dt) <= 0) { B.cueT = 0.8; if (this.boss?.active) sfx('dash'); }
  },
  /** 시야 제한 해제. fade=true면 0.4초에 걸쳐 걷힌다 */
  endBlind(fade = false) {
    const B = this.blind;
    if (!B) return;
    this.blind = null;
    for (const s of B.sil) s.img.destroy();
    if (!B.img.active) return;
    this.tweens.killTweensOf(B.img);
    if (fade) this.tweens.add({ targets: B.img, alpha: 0, duration: 400, onUpdate: () => this.player && B.img.setPosition(this.player.x, this.player.y), onComplete: () => B.img.destroy() });
    else B.img.destroy();
  },

  // ───────── 일반 공격 타입 실행부: spiral·aimedFan·decoy·lightLanes·bellWave (+ 사냥 유령·페이즈 전환 연출) ─────────
  // 계획(위치·시각)은 src/sim/bossAttacks.js 순수 함수, 규칙은 src/sim/bossPattern.js checkPattern. 여기서는 그리기·판정만.
  // 진행물은 '과제(task)'로 매 프레임 updateBoss가 돌린다 → 일시정지·컷 동안 멈추고, 보스가 사라지거나 페이즈가 바뀌면 정리된다.
  /** 보스 탄 + 로그 출처 이름(owner = '보스id:공격', enemies.js hurtPlayer의 devLog 'hit' src) */
  bossShot(b, a, x, y, ang, spd, dmg, tex = 'sbullet') {
    this.enemyShot(x, y, ang, spd, dmg, tex);
    const list = this.ebullets.getChildren(), o = list[list.length - 1];
    if (o) o.owner = `${b.bossId || 'boss'}:${a.type}`;
    return o;
  },
  /** 탄이 아닌 판정(줄·파동)의 출처: 넉백 기준점 + owner */
  hitSrc(b, a, x, y) { return { x, y, owner: `${b.bossId || 'boss'}:${a.type}` }; },
  bossTask(b, T) {
    if (!this.btasks || this.btasks.b !== b) { this.bossClearTasks(); this.btasks = { b, list: [] }; }
    T.age = 0;
    this.btasks.list.push(T);
    return T;
  },
  runBossTasks(dt) {
    const S = this.btasks;
    if (!S) return;
    for (const T of [...S.list]) {
      if (this.btasks !== S) return;
      if (!S.list.includes(T)) continue;
      T.age += dt;
      if (T.update(dt, T.age)) { T.end?.(); const i = S.list.indexOf(T); if (i >= 0) S.list.splice(i, 1); }
    }
  },
  bossClearTasks() {
    const S = this.btasks;
    if (!S) return;
    this.btasks = null;
    for (const T of S.list) T.end?.();
    this.bossOutline(null);
  },

  /** 회전 나선: 계획(예고 때 정함)대로 갈래마다 탄 */
  atkSpiral(b, a) {
    const plan = b.tgt?.[0]?.ang != null ? b.tgt : spiralPlan(a, b.runner.rng);
    b.tgt = null;
    let k = 0, waves = 0, last = -1;
    this.bossTask(b, { update: (dt, age) => {
      while (k < plan.length && plan[k].t <= age) {
        const s = plan[k++];
        this.bossShot(b, a, b.x, b.y, s.ang, a.speed || 70, a.dmg);
        if (s.t !== last) { last = s.t; if (waves++ % 3 === 0) sfx('shoot'); }
      }
      return k >= plan.length;
    } });
  },
  /** 조준 갈래: 예고 때 고정한 방향(b.ang)으로 volleys번 */
  atkFan(b, a, ang) {
    const plan = fanPlan(a, b.ang ?? ang);
    let k = 0;
    this.bossTask(b, { update: (dt, age) => {
      let shot = false;
      while (k < plan.length && plan[k].t <= age) { const s = plan[k++]; this.bossShot(b, a, b.x, b.y, s.ang, a.speed || 110, a.dmg, 'ebullet'); shot = true; }
      if (shot) sfx('shoot');
      return k >= plan.length;
    } });
  },
  /** 스테인드 빛기둥: 켜질 줄이 warn초 동안 짙어지다(색 유리 4색) 한꺼번에 내리꽂힌다. 어두운 줄이 안전 */
  atkLanes(b, a) {
    const p = this.player, box = b.arenaBox, plan = lanePlan(a, box, p, b.runner.rng);
    // 예고·연출·판정이 같은 칸을 쓰도록: 줄 안의 아레나 바닥 타일만 칠한다(벽·바깥 칸 제외), 깊이는 소품 위(860)
    const COLS = [0x9a66e0, 0xe0b04a, 0xc8a4ff, 0xd0607a], g = this.add.graphics().setDepth(860);
    const rect = (l) => (plan.orient === 'h' ? [box.x0, l.a0, box.x1 - box.x0, l.a1 - l.a0] : [l.a0, box.y0, l.a1 - l.a0, box.y1 - box.y0]);
    const cells = (l) => { const out = []; for (const k of this.arena || []) { const [tx, ty] = k.split(',').map(Number), c = plan.orient === 'h' ? ty * TILE : tx * TILE; if (c >= l.a0 && c < l.a1) out.push([tx * TILE, ty * TILE]); } return out; };
    const laneCells = plan.lanes.map((l) => (l.lit ? cells(l) : []));
    const draw = (k, boom) => {
      g.clear();
      plan.lanes.forEach((l, i) => {
        if (!l.lit) return;
        const c = boom ? 0xf0e4ff : COLS[i % COLS.length];
        g.fillStyle(c, boom ? 0.75 : 0.1 + 0.32 * k);
        for (const [x, y] of laneCells[i]) g.fillRect(x, y, TILE, TILE); // 실제 맞는 칸만
        g.lineStyle(1, COLS[i % COLS.length], 1);
        for (const [x, y] of laneCells[i]) { // 줄 경계(=판정 경계) 테두리
          if (plan.orient === 'h') { if (y === l.a0) g.lineBetween(x, y, x + TILE, y); if (y + TILE === l.a1) g.lineBetween(x, y + TILE - 1, x + TILE, y + TILE - 1); }
          else { if (x === l.a0) g.lineBetween(x, y, x, y + TILE); if (x + TILE === l.a1) g.lineBetween(x + TILE - 1, y, x + TILE - 1, y + TILE); }
        }
      });
    };
    let boomed = false;
    sfx('brew');
    this.bossTask(b, { update: (dt, age) => {
      if (!boomed) {
        const k = Math.min(1, age / plan.warn);
        draw(k > 0.75 && Math.floor(age * 12) % 2 ? 1 : k, false); // 마지막 1/4은 깜박임
        if (age < plan.warn) return false;
        boomed = true;
        draw(1, true);
        this.tweens.add({ targets: g, alpha: 0, duration: 320 });
        // 빛기둥 연출도 판정 칸 안에서만: 고정 크기 FX(flamePillar)는 줄 밖으로 삐져나와 예고와 달라 보였다 → 칸마다 내리꽂는 빛줄기
        plan.lanes.forEach((l, i) => {
          if (!l.lit) return;
          for (const [x, y] of laneCells[i]) { const sx = x + 4 + ((x * 7 + y * 3) % 8); g.fillStyle(0xffffff, 0.9).fillRect(sx, y, 2, TILE); }
        });
        this.shake(160, 0.006); sfx('boom');
        const pl = this.player;
        const onArena = (this.arena || new Set()).has(Math.floor(pl.x / TILE) + ',' + Math.floor(pl.y / TILE));
        if (laneHit(plan, pl.x, pl.y) && onArena) { // 칠해진 칸(줄 안 + 아레나 바닥)에 있을 때만
          const c = plan.orient === 'h' ? pl.y : pl.x, l = plan.lanes.find((q) => q.lit && c >= q.a0 && c < q.a1), mid = (l.a0 + l.a1) / 2;
          this.hurtPlayer(a.dmg, this.hitSrc(b, a, plan.orient === 'h' ? pl.x : mid, plan.orient === 'h' ? mid : pl.y));
        }
        return false;
      }
      return age >= plan.warn + 0.35;
    }, end: () => g.destroy() });
  },
  /** 종소리 파동: 예고 때 고정한 자리에서 고리가 퍼져 rMax에서 사라진다. 고리마다 한 번만 맞는다 */
  atkBell(b, a) {
    const c = b.tgt?.[0] && b.tgt[0].ang == null ? b.tgt[0] : { x: Math.round(b.x), y: Math.round(b.y) };
    b.tgt = null;
    const plan = bellPlan(a), spd = a.speed || 120, hit = new Set(), rung = new Set(), g = this.add.graphics().setDepth(860);
    this.bossTask(b, { update: (dt, age) => {
      g.clear();
      let alive = false;
      plan.forEach((w, i) => {
        if (age < w.at) { alive = true; return; }
        if (!rung.has(i)) { rung.add(i); sfx('boom'); this.shake(120, 0.005); this.fx.spawn('hitSpark', c.x, c.y, { palette: ENV_RAMP.bell }); }
        const r = (age - w.at) * spd;
        if (r > w.rMax) return;
        alive = true;
        const ri = Math.round(r);
        g.lineStyle(a.w || 10, 0xb4cce4, 0.4 + 0.35 * (1 - r / w.rMax)).strokeCircle(c.x, c.y, ri);
        g.lineStyle(1, 0xeef6ff, 0.95).strokeCircle(c.x, c.y, ri);
      });
      const p = this.player;
      for (const i of bellHits(a, age, Math.hypot(p.x - c.x, p.y - c.y))) if (!hit.has(i)) { hit.add(i); this.hurtPlayer(a.dmg, this.hitSrc(b, a, c.x, c.y)); }
      return !alive;
    }, end: () => g.destroy() });
  },

  /** 분신 지점(바닥·아레나 안만, 아니면 집 자리) */
  decoySpots(b, a) {
    const plan = decoyPlan(a, b.home, b.runner.rng);
    const ok = (s) => this.inArena(s.x, s.y) && '.,*'.includes(this.grid[Math.floor(s.y / TILE)]?.[Math.floor(s.x / TILE)] || '#');
    plan.spots = plan.spots.map((s) => (ok(s) ? s : { x: Math.round(b.home.x), y: Math.round(b.home.y) }));
    return plan;
  },
  /** 그림자 분신: 진짜는 한 지점으로 옮기고 보라 윤곽, 나머지 지점에 같은 모습의 분신(탄을 쏘고, pop만큼 맞으면 터진다) */
  spawnDecoys(b, a) {
    const plan = b.tgt?.spots ? b.tgt : this.decoySpots(b, a);
    b.tgt = null;
    this.clearDecoys();
    const real = plan.spots[plan.real];
    b.setPosition(real.x, real.y);
    this.bossFx('darkBoom', b, { palette: ENV_RAMP.violet, ...DECOY_FX });
    const popHp = Math.max(1, Math.round(b.maxHp * a.pop)), list = [];
    plan.spots.forEach((s, i) => {
      if (i === plan.real) return;
      const e = this.enemies.create(s.x, s.y, b.texture.key, b.frame.name);
      const bw = Math.min(30, e.width - 4), bh = Math.min(30, e.height - 6);
      e.body.setSize(bw, bh).setOffset((e.width - bw) / 2, Math.max(0, e.height - bh - 4));
      e.setScale(b.baseScale);
      if (b.anims_ && b.anims.currentAnim) e.play(b.anims.currentAnim.key);
      // 보상 없는 적: 체력은 크게 두고 popAt 아래로 내려가면 여기서 터뜨린다(killEnemy 보상·경험치를 타지 않게)
      e.def = { name: b.def.name, hp: popHp, spd: 0, dmg: a.dmg, exp: 0, gold: [0, 0], drop: [b.def.drop, 0] };
      e.type = 'decoy'; e.owner = `${b.bossId}:decoy`;
      e.hp = e.maxHp = 1e9; e.popAt = e.maxHp - popHp;
      Object.assign(e, { slow: 0, poison: 0, hitT: 0, shot: 99, phaseT: 0, baseScale: b.baseScale, morphing: true, wind: null, dsh: (a.every || 2.6) * (0.6 + 0.4 * list.length) });
      this.bossFx('darkBoom', e, { palette: ENV_RAMP.violet, ...DECOY_FX });
      list.push(e);
    });
    sfx('dash');
    const pop = (e, hit) => { if (!e.active) return; this.bossFx(hit ? 'darkBoom' : 'poof', e, { palette: ENV_RAMP.violet, ...DECOY_FX }); if (hit) { this.floatText(e.x, e.y - 30, '분신', '#c8a4ff'); sfx('hit'); } e.destroy(); };
    this.bossTask(b, { decoys: list, update: (dt, age) => {
      const p = this.player;
      for (const e of [...list]) {
        const gone = !e.active || e.hp <= e.popAt || age >= (a.life || 10);
        if (gone) { pop(e, e.active && e.hp <= e.popAt); list.splice(list.indexOf(e), 1); continue; }
        e.setVelocity(0, 0).setFlipX(p.x < e.x).setDepth(e.y + 10);
        pixelBob(e, e.baseScale, Math.sin(this.time.now / 260)); // 진짜와 같은 숨쉬기
        e.dsh -= dt;
        if (e.wind == null && e.dsh <= 0.45) e.wind = Math.atan2(p.y - e.y, p.x - e.x); // 0.45초 예고(붉은 빛) 뒤 그 방향으로
        if (e.wind != null) e.setTint(0xff7755);
        if (e.dsh <= 0) { this.bossShot(b, a, e.x, e.y, e.wind, a.speed || 80, a.dmg); sfx('shoot'); e.wind = null; e.dsh = a.every || 2.6; e.clearTint(); }
      }
      if (list.length) { b.setFlipX(p.x < b.x); this.bossOutline(b); } else this.bossOutline(null);
      return !list.length;
    }, end: () => { for (const e of list) pop(e, false); this.bossOutline(null); } });
  },
  clearDecoys() {
    const S = this.btasks;
    if (!S) return;
    for (const T of S.list.filter((t) => t.decoys)) { T.end(); S.list.splice(S.list.indexOf(T), 1); }
  },
  /** 진짜 표시: 같은 프레임을 보라 단색으로 상하좌우 1px 밀어 몸 뒤에 깐다(코드 도트 윤곽). b=null이면 걷는다 */
  bossOutline(b) {
    if (!b || !b.active) { for (const o of this.bOutline || []) o.destroy(); this.bOutline = null; return; }
    const O = this.bOutline ||= [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => Object.assign(this.add.image(0, 0, b.texture.key).setTintFill(0xb070ff), { dx, dy }));
    const al = 0.8 + Math.sin(this.time.now / 140) * 0.15;
    for (const o of O) o.setTexture(b.texture.key, b.frame.name).setOrigin(b.originX, b.originY).setScale(b.scaleX, b.scaleY).setFlipX(b.flipX)
      .setPosition(Math.round(b.x) + o.dx, Math.round(b.y) + o.dy).setDepth(b.depth - 0.5).setAlpha(al);
  },
  /** 사냥 유령: 기다림 → 예고(붉은 빛 + 돌진 선, 어둠 위에 보임) → 곧은 돌진(방향은 예고 때 고정). life초 뒤(어둠이 걷히면) 흩어진다 */
  huntTask(b, list, h) {
    if (!list.length) return;
    const rng = b.runner.rng, lines = this.add.graphics().setDepth(883);
    for (const e of list) { e.owner = `${b.bossId}:hunt`; e.hunt = { st: 'wait', t: h.every * (0.5 + rng() * 0.6), ang: 0 }; }
    this.bossTask(b, { update: (dt, age) => {
      lines.clear();
      if (age >= (h.life || 8)) return true; // 흩어짐은 end에서
      const p = this.player;
      let any = false;
      for (const e of list) {
        if (!e.active) continue;
        any = true;
        const H = e.hunt;
        H.t -= dt;
        if (H.st === 'wait') { if (H.t <= 0) { H.st = 'wind'; H.t = h.windup; H.ang = Math.atan2(p.y - e.y, p.x - e.x); } }
        else if (H.st === 'wind') {
          e.setVelocity(0, 0).setTint(0xff7755);
          const L = h.speed * h.dash, x = Math.round(e.x), y = Math.round(e.y);
          lines.lineStyle(1, 0xff7a7a, 0.9).lineBetween(x, y, Math.round(x + Math.cos(H.ang) * L), Math.round(y + Math.sin(H.ang) * L));
          if (H.t <= 0) { H.st = 'dash'; H.t = h.dash; sfx('dash'); }
        } else {
          e.setVelocity(Math.cos(H.ang) * h.speed, Math.sin(H.ang) * h.speed);
          if (H.t <= 0) { H.st = 'wait'; H.t = h.every; }
        }
      }
      return !any;
    }, end: () => { lines.destroy(); for (const e of list) if (e.active) { this.fx.spawn('poof', e.x, e.y, { palette: ENV_RAMP.violet }); e.destroy(); } } }); // 시간 끝·페이즈 전환·처치 때 흩어진다
  },

  // ───────── 페이즈 전환 연출(phases[i].cut → src/sim/bossIntro.js PHASE_CUT) ─────────
  // 연출 중: cutscene(조작 정지·World.update 정지)·물리 정지·보스 피해 무효(끝날 때 체력 복구)·탄/예고/진행물 정리. 끝나면 새 페이즈 주기를 처음부터
  bossPhaseCut(b, to) {
    const ph = b.def.phases[to], seq = ph.cut && PHASE_CUT[ph.cut.kind];
    if (!seq) return false;
    if (this.bcut) this.endPhaseCut(this.bcut);
    this.endBlind(true);
    this.bossClearTasks();
    for (const g of this.warnings || []) if (g.active) g.destroy();
    this.warnings = [];
    this.ebullets.clear(true, true);
    this.cutscene = true;
    this.physics.world.pause();
    b.setVelocity(0, 0); b.holdT = 0; b.tgt = null;
    this.bossTint(b); this.bossAnim(b, 'enraged');
    const C = this.bcut = { b, timers: [], hp0: b.hp, last: null };
    const later = (ms, fn, always) => C.timers.push(this.time.delayedCall(ms, () => { if (this.bcut === C && (always || b.active)) fn(); }));
    for (const beat of seq.beats) later(beat.at, () => this.cutBeat(b, ph, beat, C));
    later(ph.cut.ms, () => this.endPhaseCut(C), true);
    devLog('boss_phase', { boss: b.bossId, phase: to, hpPct: +(b.hp / b.maxHp).toFixed(3) });
    return true;
  },
  cutBeat(b, ph, beat, C) {
    const mid = Math.round(b.y + (0.5 - b.originY) * b.displayHeight), feet = Math.round(b.y + (1 - b.originY) * b.displayHeight), x0 = Math.round(b.x);
    if (beat.env?.pulse) this.env.pulse(...beat.env.pulse);
    if (beat.shake) this.shake(beat.shake[0], beat.shake[1]);
    if (beat.sfx) sfx(beat.sfx);
    for (const f of beat.fx || []) fxPoints(f).forEach(([dx, dy], i) => C.timers.push(this.time.delayedCall((f.delay || 0) + i * (f.every || 0), () => {
      const o = { scale: Math.min(FX_CAP.scale, f.scale || 1) };
      if (f.palette) o.palette = f.palette;
      if (f.alpha) o.alpha = f.alpha;
      if (f.life) o.life = f.life;
      if (f.flash) o.flash = f.flash;
      this.fx.spawn(f.name, x0 + dx, (f.at === 'boss' ? mid + (FX_HEART[f.name] || 0) : feet) + dy, o);
    })));
    if (beat.flicker) for (let i = 0; i <= beat.flicker; i++) C.timers.push(this.time.delayedCall(i * 90, () => b.active && b.setAlpha(i % 2 || i === beat.flicker ? 1 : 0.35)));
    if (beat.spawn) { const m = ph.cycle.find((c) => c.action.type === beat.spawn); if (m) { this.bossAct(b, m.action, 0); C.last = moveKey(m); } }
    if (beat.crack) this.cutCrack(b, feet);
    if (beat.toast) this.ui.toast(beat.toast, '#c8a4ff', 'combat');
  },
  endPhaseCut(C) {
    for (const t of C.timers) t.remove(false);
    if (this.bcut === C) this.bcut = null;
    this.cutscene = false;
    this.physics.world.resume();
    const b = C.b;
    if (!b.active) return;
    b.hp = Math.max(b.hp, C.hp0); // 연출 중 피해 무효
    b.setAlpha(1); this.bossTint(b); this.bossAnim(b, 'idle');
    b.runner.restart(C.last); // 컷에서 이미 쓴 공격(분신)은 바로 다시 나오지 않게
    this.ui.bossBar(b.def.name, b.hp / b.maxHp);
  },
  /** 종이 깨진 자리: 발밑에서 뻗는 1px 금(정수 좌표, 연출용 난수), 3초 뒤 걷힘 */
  cutCrack(b, feet) {
    const g = this.add.graphics().setDepth(2), cx = Math.round(b.x);
    for (let k = 0; k < 6; k++) {
      let x = cx, y = feet, an = (Math.PI * 2 * k) / 6 + Math.random() * 0.5;
      for (let s = 0; s < 6; s++) {
        const nx = Math.round(x + Math.cos(an) * 8), ny = Math.round(y + Math.sin(an) * 5);
        g.lineStyle(1, s < 2 ? 0xeef6ff : 0x4e6a92, 1).lineBetween(x, y, nx, ny);
        x = nx; y = ny; an += (Math.random() - 0.5) * 0.9;
      }
    }
    this.tweens.add({ targets: g, alpha: 0, delay: 2500, duration: 600, onComplete: () => g.destroy() });
  },

  /** 예고 틴트 해제(자리표시 틴트는 유지) */
  bossTint(b) { if (b.phTint) b.setTint(b.phTint); else b.clearTint(); },

  poisonPuddle(x, y, lava = false) {
    const z = this.add.image(x, y, 'puddle').setDepth(2).setAlpha(0);
    if (lava) z.setTint(0xff6a2a);
    z.life = 5; z.tick = 0;
    this.tweens.add({ targets: z, alpha: 1, duration: 300 });
    this.zones.add(z);
  },

  updateZones(dt) {
    const p = this.player;
    for (const z of [...this.zones.getChildren()]) {
      z.life -= dt;
      if (z.life <= 0) { z.destroy(); continue; }
      z.tick -= dt;
      if (z.tick <= 0 && Math.abs(z.x - p.x) < 12 && Math.abs(z.y - p.y) < 8) { z.tick = 0.5; this.hurtPlayer(6, null); }
    }
  },

  killBoss(b) {
    const s = this.state;
    const id = b.bossId, def = b.def;
    devLog('boss_end', { boss: id, lv: s.lv, sec: b.devT0 ? (this.time.now - b.devT0) / 1000 : null });
    this.bossFx('bigBoom', b);
    this.shake(500, 0.015);
    sfx('boom');
    b.destroy();
    this.boss = null;
    this.endBlind(true); // 요청 6: 사제가 쓰러지면 어둠도 걷힌다
    this.fbClear();
    this.bossClearTasks(); // 나선·파동·분신·사냥 정리
    if (this.bcut) this.endPhaseCut(this.bcut);
    this.env.stop(); // 보스가 쓰러지면 환경 연출이 서서히 걷힌다
    this.ui.bossBar(null);
    this.openArena();
    bossMusic(false);
    // 이 보스가 여는 링크(아래층 계단·마을 북문) 표시 갱신
    for (const o of this.objects.getChildren()) if (o.kind === 'link' && o.link?.need === id) { o.locked = false; if (o.texture.key === 'portal_lock' || o.texture.key === 'gate_lock') { o.setTexture(o.openKey || 'portal'); this.swirlPortal(o, o.texture.key); } }
    for (const e of [...this.enemies.getChildren()]) { this.fx.spawn('poof', e.x, e.y); e.destroy(); }
    this.ebullets.clear(true, true);
    s.flags[id] = true;
    addItem(s, def.drop, 1);
    const sk = def.skill && SKILLS[def.skill];
    if (sk) {
      if (!s.skills.includes(def.skill)) s.skills.push(def.skill);
      const free = s.slots.findIndex((x, i) => !x && i < maxSlots(s));
      if (free >= 0) s.slots[free] = def.skill;
    }
    for (const r of BOSS_HINTS[id] || []) this.giveHint(r, def.name);
    if (def.exp) this.giveExp(def.exp);
    s.gold += Math.round((def.gold ?? 50 + 50 * Number(id.slice(-1))) * goldMul(s));
    const lines = [`${def.name}을(를) 정화했다!`];
    if (sk) lines.push(`마법서 페이지를 되찾았다: 「${sk.name}」 — ${sk.desc}`, `${ITEMS[def.drop].name}을(를) 얻었다. 마법서 여백에 새 조합 힌트가 적혀 있다. (U 도감)`);
    else lines.push(`${ITEMS[def.drop].name}을(를) 얻었다.`);
    if (id.startsWith('lt')) lines.push('아레나 끝, 아래층으로 가는 계단의 봉인이 풀렸다.');
    if (id === 'boss1') lines.push('마을 동문, 잿불 화산 가는 봉인이 풀렸다.');
    if (id === 'boss2') lines.push('마을 남문, 그림자 성당 지구 가는 봉인이 풀렸다.');
    if (id === 'boss3') lines.push('마을 북쪽 봉인문, 검은 증류소가 열렸다.');
    // 처치 대사 → 퀘스트 연출(step.scene 등) → 마무리. Task 7: 기억 컷·엔딩 선택은 이 큐에 끼운다
    this.story([{ say: ['뭉치', ...lines] }]);
    this.questEvent({ type: 'killBoss', target: id });
    this.story(this.bossAfterBeats(id)); // 군주 처치 복선 대사(BOSS_LINES 검은 김·기억 공백·얼룩, questing.js)
    this.story([{ fn: () => {
      this.refreshTracker();
      this.saveNow(true);
      if (id === 'boss4') this.startEnding(); // 최종 보스: TRUTH 컷 뒤 선택지
    } }]);
  },
  // ───────── 최종 보스 검은 증류체: 가열 → 응축 → 추출 (설계 docs/superpowers/specs/2026-12-07-final-boss-design.md) ─────────
  // 규칙·위치 계획은 src/sim/finalBoss.js(순수), 여기서는 그리기·판정만. 문구는 [scenario-writer 검수 대상] 자리표시
  fbInit(b) {
    const S = this.fbs = { b, timers: [], fogs: [], tethers: null, lidRing: null, absorbT: 0, spilled: false };
    const g = S.sockets = this.add.graphics().setDepth(2); // 바닥 화구 18개(정수 좌표 격자)
    for (const k of burnerSockets(b.home)) {
      g.fillStyle(0x120a14, 0.9).fillCircle(k.x, k.y, 7);
      g.lineStyle(1, 0x5a2a20, 1).strokeCircle(k.x, k.y, 7);
      g.fillStyle(0x3a1206, 1).fillRect(k.x - 4, k.y - 1, 9, 2).fillRect(k.x - 1, k.y - 4, 2, 9);
    }
    // B: 뭉치와 같은 청록 빛(#4fcdc6) — 플라스크 자리에서 맥동
    S.glow = this.add.circle(b.x, b.y, 6, TEAL_HEX, 0.25).setBlendMode(Phaser.BlendModes.ADD);
    return S;
  },
  /** 최종 보스 예약 호출: 보스가 바뀌거나(맵 이동) 쓰러지면 무시 */
  fbLater(ms, fn) {
    const S = this.fbs, b = S?.b;
    if (!S) return;
    S.timers.push(this.time.delayedCall(ms, () => { if (this.fbs === S && b.active && this.boss === b) fn(); }));
  },
  fbClear() {
    const S = this.fbs;
    if (!S) return;
    this.fbs = null;
    for (const t of S.timers) t.remove(false);
    for (const o of [S.sockets, S.glow, S.tethers, S.lidRing, ...S.fogs.map((f) => f.g)]) if (o && o.scene) o.destroy();
  },
  /** 매 프레임: 청록 맥동·뚜껑 타이머·흡수 끈·되쏜 안개 */
  fbUpdate(b, dt) {
    const S = this.fbs || this.fbInit(b), p = this.player, t = this.time.now, open = b.lidT > 0;
    S.glow.setPosition(Math.round(b.x), Math.round(b.y + 5 * b.scaleY)).setDepth(b.depth + 1)
      .setRadius(open ? 8 : 6).setAlpha((open ? 0.5 : 0.2) + Math.sin(t / 180) * 0.08);
    if (open) {
      b.lidT -= dt;
      S.lidRing?.setPosition(Math.round(b.x), Math.round(b.y)).setDepth(b.depth + 2);
      if (b.lidT <= 0) this.fbLidClose(b);
    }
    if (S.absorbT > 0) { // 흡수 예고: 바닥 드롭마다 보스로 이어지는 보라 끈(주우면 끊긴다)
      S.absorbT -= dt;
      const g = S.tethers ||= this.add.graphics().setDepth(4);
      g.clear();
      for (const d of this.fbArenaDrops()) g.lineStyle(1, 0xb070ff, 0.55 + 0.35 * Math.sin(t / 90)).lineBetween(d.x, d.y, b.x, b.y + 5);
    } else if (S.tethers) { S.tethers.destroy(); S.tethers = null; }
    S.fogs = S.fogs.filter((f) => {
      f.t += dt;
      if (f.t >= f.life) { f.g.destroy(); return false; }
      if (f.t < FB_RULE.fogArm) return true; // 생긴 뒤 0.8초는 테두리만(피할 시간)
      if (!f.armed) {
        f.armed = true;
        f.g.clear().fillStyle(f.col, 0.32).fillCircle(f.x, f.y, f.r).lineStyle(1, f.col, 1).strokeCircle(f.x, f.y, f.r);
        this.fx.spawn('poof', f.x, f.y, { palette: f.kind === 'fog' ? ENV_RAMP.sporeFog : ENV_RAMP.bell });
      }
      f.g.setAlpha(0.75 + Math.sin(t / 150) * 0.2);
      if ((f.tick -= dt) <= 0 && Math.hypot(p.x - f.x, p.y - f.y) < f.r) {
        f.tick = ABSORB[f.kind].tick;
        if (f.kind === 'fog') this.hurtPlayer(f.dmg, null);
        else { const st = stats(this.state), lost = Math.round(st.mp * ABSORB.drain.mpPct); this.state.mp = Math.max(0, this.state.mp - lost); this.floatText(p.x, p.y - 16, '-' + lost + ' MP', '#7a96bc'); }
      }
      return true;
    });
  },
  /** 페이즈 전환: 이름 알림 + 가열→응축이면 공명 컷(저장당 1회 full, 이후 short) */
  fbPhase(b, from, to) {
    this.ui.toast(`${FB_PHASES[to].name}: ${FB_PHASES[to].toast}`, '#a3f6f4', 'combat');
    if (b.lidT > 0) this.fbLidClose(b);
    const kind = resonanceDue(this.state.flags, from, to);
    if (kind) this.fbResonance(b, kind);
  },
  /** 예고(최종 보스 고유 행동). 처리했으면 true */
  fbTelegraph(b, of, act, dur) {
    const still = () => { b.mv = 'still'; b.setVelocity(0, 0); };
    if (of === 'heatRing') { // 도넛 장판: 보스 품(rIn 안)과 바깥(rOut 밖)은 안전
      still();
      const c = { x: Math.round(b.x), y: Math.round(b.y) }, mid = (act.rIn + act.rOut) / 2;
      b.tgt = [c];
      this.warnShape((g) => { g.lineStyle(act.rOut - act.rIn, 0xff5a1a, 0.42).strokeCircle(c.x, c.y, mid); g.lineStyle(1, 0xffd0a0, 1).strokeCircle(c.x, c.y, act.rIn).strokeCircle(c.x, c.y, act.rOut); }, dur);
      return true;
    }
    if (of === 'burners' || of === 'drip') { still(); this.bossFx('hitSpark', b, { palette: of === 'burners' ? ENV_RAMP.ember : ENV_RAMP.void }); return true; }
    if (of === 'spill') { still(); sfx('brew'); return true; }
    if (of === 'absorb') {
      still();
      this.fbs.absorbT = dur;
      this.warnShape((g) => { g.lineStyle(2, 0xb070ff, 1).strokeCircle(b.x, b.y, 40); }, dur);
      this.ui.toast('증류체가 숨을 들이켠다. 끈이 닿은 것부터 주워라', '#b070ff', 'combat');
      sfx('brew');
      return true;
    }
    if (of === 'lid') { // 뚜껑 들썩임: 1px 떨림 + 청록 김
      still();
      const n = Math.max(2, Math.floor((dur * 1000) / 80) & ~1);
      for (let k = 0; k < n; k++) this.fbLater(k * 80, () => b.setX(b.x + (k % 2 ? 1 : -1)));
      this.bossFx('hitSpark', b, { palette: TEAL });
      sfx('brew');
      return true;
    }
    return false;
  },
  /** 증류된 기억 예고: 군주별 색·이름 */
  fbMemoryCue(b, of) {
    const M = { boss1: ['포자 기억', 0x7fae3a, ENV_RAMP.spore], boss2: ['용암 기억', 0xff8a2a, ENV_RAMP.ember], boss3: ['사제 기억', 0x9a66e0, ENV_RAMP.violet] }[of];
    if (!M) return;
    b.setTint(M[1]);
    this.floatText(b.x, b.y - 34, M[0], '#' + M[1].toString(16).padStart(6, '0'));
    this.bossFx('zapHit', b, { palette: M[2] });
  },
  /** 화구·응축 방울: 칸마다 예고(warn) → 폭발. 계획 = finalBoss.zonePlan */
  fbZones(b, a) {
    const p = this.player, burn = a.type === 'burners';
    for (const z of zonePlan(a, b.home, { x: p.x, y: p.y }, rand)) {
      this.fbLater(z.warnAt * 1000, () => this.warnShape((g) => {
        // r6: 반투명 채운 원 9개가 바닥을 덮음 → 1px 점선 2겹 + 가운데 십자(위치·반경·시간은 그대로)
        const c0 = burn ? 0xff5a1a : 0x8a3ab0, c1 = burn ? 0xffd0a0 : 0xd07aff, X = Math.round(z.x), Y = Math.round(z.y);
        g.fillStyle(c1, 1); for (const [px, py] of dotRing(z.r, 2, 1)) g.fillRect(X + px, Y + py, 1, 1);
        g.fillStyle(c0, 1); for (const [px, py] of dotRing(Math.max(2, z.r - 3), 1, 2)) g.fillRect(X + px, Y + py, 1, 1);
        g.fillRect(X - 2, Y, 5, 1); g.fillRect(X, Y - 2, 1, 5);
      }, z.boomAt - z.warnAt));
      this.fbLater(z.boomAt * 1000, () => {
        this.fx.spawn(burn ? 'flamePillar' : 'zapHit', z.x, z.y, { palette: burn ? ENV_RAMP.ember : ENV_RAMP.voidBolt });
        sfx('boom');
        if (Math.hypot(this.player.x - z.x, this.player.y - z.y) < z.r + 4) this.hurtPlayer(a.dmg, b);
      });
    }
  },
  /** 열기 고리: 예고 때 고정한 중심에서 도넛 판정 */
  fbHeatRing(b, a) {
    const c = b.tgt?.[0] || { x: Math.round(b.x), y: Math.round(b.y) }, p = this.player, mid = Math.round((a.rIn + a.rOut) / 2);
    this.bossTint(b); this.bossAnim(b, 'attack');
    for (let i = 0; i < 8; i++) { const an = (i * Math.PI) / 4; this.fx.spawn('hitSpark', Math.round(c.x + Math.cos(an) * mid), Math.round(c.y + Math.sin(an) * mid), { palette: ENV_RAMP.ember }); } // 가벼운 불꽃(고리 면은 아래 그래픽이 보여 준다)
    const g = this.add.graphics().setDepth(860);
    g.lineStyle(a.rOut - a.rIn, 0xff8a2a, 0.55).strokeCircle(c.x, c.y, mid);
    this.tweens.add({ targets: g, alpha: 0, duration: 350, onComplete: () => g.destroy() });
    this.shake(200, 0.008); sfx('boom');
    if (inHeatRing(a, Math.hypot(p.x - c.x, p.y - c.y))) this.hurtPlayer(a.dmg, b);
  },
  /** 아레나 바닥의 줍지 않은 드롭(골드 제외) */
  fbArenaDrops() { return (this.drops?.getChildren() || []).filter((d) => d.active && d.body?.enable !== false && d.item !== 'gold' && this.inArena(d.x, d.y)); },
  /** 흘림: 삼켰던 재료·물약을 보스 둘레 바닥에 흘린다(첫 개는 체력 물약) */
  fbSpill(b, a) {
    this.bossTint(b); this.bossAnim(b, 'attack');
    for (const it of spillItems(a.n || 4, rand)) {
      const an = rand() * Math.PI * 2, d = 50 + rand() * 70;
      let x = Math.round(b.x + Math.cos(an) * d), y = Math.round(b.y + Math.sin(an) * d * 0.7);
      if (!this.inArena(x, y) || this.grid[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] !== '.') { x = Math.round(b.x); y = Math.round(b.y + 24); }
      this.dropItem(x, y, it, it === 'mana' ? MANA.CRYSTAL : 1);
      this.fx.spawn('collect', x, y, { palette: ENV_RAMP.void });
    }
    if (!this.fbs.spilled) { this.fbs.spilled = true; this.ui.toast('증류체가 삼켰던 것을 쏟았다. 물약도 섞였다', '#a3f6f4', 'combat'); }
  },
  /** 흡수: 남은 드롭을 빨아들여 반대 효과로 되쏜다(finalBoss.absorbPlan) */
  fbAbsorb(b, a) {
    this.fbs.absorbT = 0;
    this.bossTint(b); this.bossAnim(b, 'attack');
    const ds = this.fbArenaDrops();
    if (!ds.length) { this.floatText(b.x, b.y - 30, '헛숨', '#a3f6f4'); this.bossFx('poof', b, { palette: ENV_RAMP.void }); return; }
    const plan = absorbPlan(ds.map((d) => d.item));
    for (const d of ds) { d.body.enable = false; this.tweens.add({ targets: d, x: b.x, y: b.y + 5, duration: 260, onComplete: () => d.destroy() }); }
    this.fbLater(260, () => this.bossFx('collect', b, { palette: ENV_RAMP.void }));
    plan.forEach((k, i) => this.fbLater(320 + i * 250, () => this.fbReflect(b, k, a)));
  },
  /** 반대 효과 1개: fog 독 안개 / drain 마력 흡수 안개(플레이어 자리, 0.8초 뒤 활성) / shard 파편 6발 */
  fbReflect(b, k, a) {
    if (k === 'shard') {
      const off = Math.random() * Math.PI;
      for (let i = 0; i < ABSORB.shard.n; i++) this.enemyShot(b.x, b.y, off + (Math.PI * 2 * i) / ABSORB.shard.n, ABSORB.shard.speed, a.dmg, 'ebullet');
      sfx('shoot');
      return;
    }
    const p = this.player, F = ABSORB[k], x = Math.round(p.x), y = Math.round(p.y + 4), col = k === 'fog' ? 0x7fae3a : 0x4e6a92;
    const g = this.add.graphics().setDepth(3);
    g.lineStyle(1, col, 1).strokeCircle(x, y, F.r);
    this.fbs.fogs.push({ g, x, y, r: F.r, kind: k, t: 0, life: F.life, tick: 0, armed: false, col, dmg: a.dmg * (F.dmgMul || 0) });
    this.floatText(x, y - 22, k === 'fog' ? '독 안개' : '마력 흡수', k === 'fog' ? '#7fae3a' : '#7a96bc');
  },
  /** 뚜껑 열림: open초 동안 약점(받는 피해 guard.open배) */
  fbLid(b, a) {
    const S = this.fbs;
    b.lidT = a.open;
    this.bossTint(b);
    S.lidRing?.destroy();
    S.lidRing = this.add.circle(Math.round(b.x), Math.round(b.y), 26, 0x000000, 0).setStrokeStyle(2, TEAL_HEX, 1).setDepth(b.depth + 2);
    this.tweens.add({ targets: S.lidRing, alpha: 0.35, yoyo: true, repeat: -1, duration: 200 });
    this.floatText(b.x, b.y - 34, '약점!', '#4fcdc6');
    this.bossFx('collect', b, { palette: TEAL });
    sfx('pick');
  },
  fbLidClose(b) {
    const S = this.fbs;
    b.lidT = 0;
    if (S?.lidRing) { this.tweens.killTweensOf(S.lidRing); S.lidRing.destroy(); S.lidRing = null; }
    if (b.active) this.floatText(b.x, b.y - 34, '닫혔다', '#9aa0a6');
  },
  /** damageEnemy 훅(enemies.js): 추출 페이즈 받는 피해 배율 + 닫힘 피드백(1초에 1번) */
  bossGuardMul(e) {
    const k = guardMul(e.def.phases[e.runner.phaseIndex], e.lidT > 0);
    if (k < 1) {
      const now = this.time.now;
      if (!e.guardT || now - e.guardT > 1000) { e.guardT = now; this.floatText(e.x, e.y - 30, '단단하다', '#9aa0a6'); this.fx.spawn('hitSpark', e.x, e.y, { palette: ENV_RAMP.ash }); }
    }
    return k;
  },
  /** 보스·뭉치를 같은 청록으로 n번 번쩍(공명) */
  fbTealFlash(b, pot, n) {
    for (let i = 0; i < n; i++) {
      this.time.delayedCall(i * 240, () => { if (b.active) b.setTintFill(TEAL_HEX); if (pot.active) pot.setTintFill(TEAL_HEX); });
      this.time.delayedCall(i * 240 + 120, () => { if (b.active) this.bossTint(b); if (pot.active) pot.clearTint(); });
    }
  },
  /** 리나 곁에 뭉치(솥)를 잠깐 띄워 떨게 한다(1px 좌우). 반환 = 이미지 */
  munchiPot(ms) {
    const p = this.player;
    const pot = this.add.image(Math.round(p.x + 10), Math.round(p.y - 14), 'cauldron').setDepth(p.depth + 2);
    for (let k = 0; k * 60 < ms; k++) this.time.delayedCall(k * 60, () => pot.active && pot.setX(pot.x + (k % 2 ? 1 : -1)));
    return pot;
  },
  /** B: 등장 연출 박자 — 뭉치가 떨며 끓는 소리, 0.35초 뒤 증류체가 같은 소리·같은 빛으로 답한다 */
  munchiReact(m) {
    if (!this.player) return;
    const ms = m.ms || 600, pot = this.munchiPot(ms);
    sfx('brew');
    this.time.delayedCall(350, () => { if (this.boss?.active) { sfx('brew'); this.fbTealFlash(this.boss, pot, 1); } });
    if (m.say) this.ui.toast(m.say, '#4fcdc6', 'combat');
    this.time.delayedCall(ms + 200, () => pot.active && this.tweens.add({ targets: pot, alpha: 0, duration: 200, onComplete: () => pot.destroy() }));
  },
  /** C: 공명 컷 — 증류체가 뭉치를 끌어당기고 둘이 같은 빛으로 공명 → RESONANCE 컷. short = 재도전용 1.2초 */
  fbResonance(b, kind) {
    const p = this.player, cam = this.cameras.main;
    if (kind === 'short') {
      const pot = this.munchiPot(600);
      sfx('brew');
      this.time.delayedCall(350, () => { sfx('brew'); this.fbTealFlash(b, pot, 2); });
      this.time.delayedCall(1000, () => pot.active && this.tweens.add({ targets: pot, alpha: 0, duration: 200, onComplete: () => pot.destroy() }));
      this.env.pulse('#0b2a2a', 0.5, 0.2, 0.5, 0.5);
      this.ui.toast('뭉치가 또 떤다. 같은 소리, 같은 빛.', '#4fcdc6', 'combat');
      return;
    }
    this.state.flags.fb_resonance = true; // 저장당 1회
    this.cutscene = true; this.physics.world.pause(); b.setVelocity(0, 0);
    for (const t of this.fbs?.timers || []) t.remove(false);
    if (this.fbs) this.fbs.timers = [];
    for (const g of this.warnings || []) if (g.active) g.destroy();
    this.warnings = [];
    this.ebullets.clear(true, true);
    cam.stopFollow();
    cam.pan(Math.round((p.x + b.x) / 2), Math.round((p.y + b.y) / 2), 600, 'Sine.easeInOut', true);
    cam.zoomTo(2, 600, 'Sine.easeInOut', true);
    const pot = this.munchiPot(700), line = this.add.graphics().setDepth(p.depth + 1);
    const x0 = pot.x, y0 = pot.y;
    this.fbCut = { b, pot, line }; // 개발 캡처·검사용
    sfx('brew');
    this.time.delayedCall(400, () => { sfx('brew'); this.fbTealFlash(b, pot, 1); }); // 같은 소리가 메아리친다
    this.time.delayedCall(800, () => this.tweens.addCounter({ from: 0, to: 1, duration: 900, onUpdate: (tw) => { // 끌려간다(6단계, 절반 못 미쳐 버팀)
      if (!pot.active) return;
      const k = (stepOf(tw.getValue(), 6) / 5) * 0.45, x = Math.round(x0 + (b.x - x0) * k), y = Math.round(y0 + (b.y - y0) * k);
      pot.setPosition(x, y);
      line.clear().lineStyle(1, TEAL_HEX, 0.9).lineBetween(x, y + 4, b.x, b.y + 5);
    } }));
    this.time.delayedCall(1700, () => { // 같은 빛으로 공명
      this.fbTealFlash(b, pot, 3);
      this.env.pulse('#0b2a2a', 0.7, 0.2, 0.8, 0.6);
      this.fx.spawn('bloom', pot.x, pot.y + 6, { palette: TEAL });
      if (b.active) this.bossFx('bloom', b, { palette: TEAL });
      this.shake(400, 0.006);
    });
    this.time.delayedCall(2500, () => this.playScene('RESONANCE', () => this.fbResonanceEnd(b, pot, line)));
  },
  fbResonanceEnd(b, pot, line) {
    const cam = this.cameras.main, p = this.player;
    this.fbCut = null;
    line.destroy();
    if (pot.active && p) this.tweens.add({ targets: pot, x: Math.round(p.x + 10), y: Math.round(p.y - 14), alpha: 0, duration: 300, onComplete: () => pot.destroy() });
    else pot.destroy();
    cam.panEffect.reset(); cam.zoomEffect.reset(); cam.setZoom(1);
    if (p) cam.startFollow(p, true, 0.15, 0.15);
    this.cutscene = false;
    this.physics.world.resume();
    if (b.active) { b.runner.restart(); this.bossTint(b); }
    this.ui.toast(`${FB_PHASES[1].name}: ${FB_PHASES[1].toast}`, '#a3f6f4', 'combat');
  },
};
