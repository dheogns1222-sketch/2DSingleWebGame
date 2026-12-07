// World 씬 믹스인: boss
import Phaser from 'phaser';
import { TILE, ITEMS, SKILLS, BOSSES, BOSS_HINTS, BELL_SHIELD } from '../data.js';
import { addItem, maxSlots, goldMul, stats } from '../state.js';
import { sfx, bossMusic } from '../audio.js';
import { createPatternRunner } from '../sim/bossPattern.js';
import { FX_HEART } from '../sim/skillFx.js';
import { rand } from '../sim/rng.js';
import { devLog } from '../devhook.js';
import { pixelSquash } from './enemies.js';

// 패턴 소환 동시 상한 (보스 제외 잡몹)
const MINION_CAP = 4;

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
    // 퍼즐을 풀기 전에는 봉인: 무적·무인식·이동 불가
    b.sealed = !this.state.flags['puzzle_' + this.mapId];
    if (b.sealed) b.setTint(0x6a5a8a).setAlpha(0.75);
    this.boss = b;
    this.arena = this.floodArena(Math.floor(x / TILE), Math.floor(y / TILE));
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
    this.fx.spawn(name, b.x, cy + (FX_HEART[name] || 0), { scale: Math.max(1, b.displayWidth / 64), ...opts });
  },

  /** 첫 등장 연출: 레터박스 + 카메라가 보스에게 다가갔다가 돌아온다 */
  bossIntro(b) {
    const s = this.state, key = 'intro_' + b.bossId;
    const cam = this.cameras.main;
    this.ui.bossBar(b.def.name, 1);
    this.closeArena();
    bossMusic(true);
    sfx('boss_roar');
    this.warnPower(b.def);
    this.env.start(b.bossId); // 보스 타입별 환경 픽셀 연출
    if (s.flags.invest_3) { const st = stats(s); s.shieldHp = Math.max(s.shieldHp || 0, Math.round(st.hp * BELL_SHIELD.pct)); s.buffs.shield = Math.max(s.buffs.shield || 0, BELL_SHIELD.dur); this.shieldSk = null; this.ui.toast('멀리서 종소리. 보호막이 생겼다', '#fff3a0'); }
    if (s.flags[key]) { this.ui.toast(`${b.def.name} 등장!`, '#ff6b6b', 'combat'); this.shake(300, 0.01); return; }
    s.flags[key] = true;
    this.cutscene = true;
    this.physics.world.pause();
    const sub = b.def.sub;
    this.ui.bossCard(b.def.name, sub);
    cam.stopFollow();
    cam.pan(b.x, b.y, 700, 'Sine.easeInOut');
    cam.zoomTo(1.7, 700, 'Sine.easeInOut');
    this.time.delayedCall(900, () => { this.shake(500, 0.012); this.morph(b, 1.25, 0.8, 220); this.bossFx('darkBoom', b); sfx('boom'); });
    const endCut = () => {
      if (!this.cutscene) return;
      cam.setZoom(1);
      if (this.player) cam.startFollow(this.player, true, 0.15, 0.15);
      this.ui.bossCard(null);
      this.cutscene = false;
      this.physics.world.resume();
    };
    this.time.delayedCall(4200, endCut); // 안전장치
    this.time.delayedCall(2700, () => {
      cam.zoomTo(1, 500, 'Sine.easeInOut');
      cam.pan(this.player.x, this.player.y, 500, 'Sine.easeInOut', false, (c, prog) => {
        if (prog < 1) return;
        cam.startFollow(this.player, true, 0.15, 0.15);
        this.ui.bossCard(null);
        this.cutscene = false;
        this.physics.world.resume();
      });
    });
  },

  updateBoss(dt) {
    const b = this.boss;
    if (!b || !b.active) return;
    const p = this.player;
    if (b.sealed) { b.setVelocity(0, 0); return; }
    const playerIn = this.inArena(p.x, p.y);
    if (!b.awake) {
      if (playerIn) { b.awake = true; b.setDepth(b.y + 10); this.bossIntro(b); b.devT0 = this.time.now; devLog('boss_start', { boss: b.bossId, lv: this.state.lv }); }
      b.setVelocity(0, 0);
      return;
    }
    // 보스는 보스 방 밖으로 못 나간다. 플레이어가 방을 나가면 제자리로 돌아간다
    if (!this.inArena(b.x, b.y)) { b.setPosition(b.lastX ?? b.home.x, b.lastY ?? b.home.y); b.setVelocity(0, 0); if (b.mv === 'charge') b.mv = 'still'; }
    b.lastX = b.x; b.lastY = b.y;
    if (!playerIn) { this.physics.moveTo(b, b.home.x, b.home.y, b.def.spd); return; }
    // 숨쉬기(모핑)
    if (!b.morphing) pixelSquash(b, b.baseScale, Math.sin(this.time.now / 260) * 0.03); // 정수 픽셀 단위 출렁임
    b.setDepth(b.y + 10);
    b.slow = Math.max(0, b.slow - dt);
    if (b.stun > 0) { b.stun -= dt * 2; b.setVelocity(0, 0); if (b.stun <= 0) b.clearTint(); return; }
    if (b.poison > 0) { b.poison -= dt; b.pt = (b.pt || 0) + dt; if (b.pt > 0.5) { b.pt = 0; this.damageEnemy(b, 4, '#c39bd3'); if (!b.active) return; } }
    b.t += dt;
    const ang = Math.atan2(p.y - b.y, p.x - b.x);
    // 패턴 러너: telegraph/action 이벤트를 받아 처리
    for (const a of b.runner.step(Math.min(dt, 0.1), b.hp / b.maxHp)) {
      this.bossAct(b, a, ang);
      if (!b.active) return;
    }
    // 이동: 보스 종류별 기본 이동 (chase/charge 상태는 action 이 바꾼다)
    if (b.def.type === 'caster') b.setVelocity(Math.cos(b.t * 0.8) * 30, Math.sin(b.t * 1.1) * 30);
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
      for (let i = 0; i < n && this.minionCount() < MINION_CAP; i++) {
        const e = this.spawnEnemy(x + Phaser.Math.Between(-spread, spread), y + Phaser.Math.Between(-spread, spread), kindOf(i));
        if (e) e.fromBoss = true;
      }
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
        for (let i = 0; i < a.n; i++) this.enemyShot(b.x, b.y, (Math.PI * 2 * i) / a.n, 90, a.dmg, 'ebullet');
        break;
      case 'summon':
        this.bossTint(b); this.bossAnim(b, 'attack');
        summon(a.n, i => a.kinds[i % a.kinds.length], b.x, b.y, 30);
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
        for (let i = 0; i < a.n; i++) this.enemyShot(b.x, b.y, base - a.spread / 2 + (a.spread * i) / Math.max(1, a.n - 1), 110, a.dmg, 'ebullet');
        sfx('shoot');
        break;
      }
      case 'ring': {
        this.bossTint(b); this.bossAnim(b, 'attack');
        const off = Math.random() * Math.PI;
        for (let i = 0; i < a.n; i++) this.enemyShot(b.x, b.y, off + (Math.PI * 2 * i) / a.n, 75, a.dmg, 'sbullet');
        sfx('shoot');
        break;
      }
      case 'teleport': {
        this.bossTint(b);
        this.bossFx('darkBoom', b);
        const tx = Phaser.Math.Clamp(p.x + Phaser.Math.Between(-90, 90), b.home.x - 150, b.home.x + 150);
        const ty = Phaser.Math.Clamp(p.y + Phaser.Math.Between(-60, 60), b.home.y - 50, b.home.y + 40);
        const gc = this.grid[Math.floor(ty / TILE)]?.[Math.floor(tx / TILE)];
        if (gc && '.,*'.includes(gc)) b.setPosition(tx, ty);
        if (a.summon) summon(a.summon.n, () => a.summon.kind, tx, ty + 10, 20);
        break;
      }
    }
  },

  /** 예고 처리: 차징 빛(틴트·windup 애니) + 공격 종류별 바닥 경고 도형. 대상 좌표는 여기서 고정한다 */
  bossTelegraph(b, a, ang) {
    const p = this.player, act = b.runner.current?.action || {}, dur = a.dur;
    b.setTint(0xff7755); this.bossAnim(b, 'windup');
    const red = (g) => g.fillStyle(0xff3b3b, 0.5).lineStyle(1, 0xffd0d0, 1);
    b.ang = ang; b.tgt = null;
    if (a.of === 'charge') {
      b.mv = 'still';
      const len = (act.speed || 260) * (act.dur || 0.7), c = Math.cos(ang), s = Math.sin(ang), w = 14;
      const pts = [[0, -w], [len, -w], [len, w], [0, w]].map(([x, y]) => ({ x: b.x + x * c - y * s, y: b.y + x * s + y * c }));
      this.warnShape((g) => { red(g); g.fillPoints(pts, true); g.strokePoints(pts, true); }, dur);
    } else if (a.of === 'shockwave' || a.of === 'ring') {
      this.warnShape((g) => { red(g); g.fillCircle(b.x, b.y, 56); g.strokeCircle(b.x, b.y, 56); }, dur);
    } else if (a.of === 'slam') {
      const t = { x: p.x, y: p.y }, r = act.r || 36; b.tgt = [t];
      this.warnShape((g) => { red(g); g.fillCircle(t.x, t.y, r); g.strokeCircle(t.x, t.y, r); }, dur);
    } else if (a.of === 'puddle') {
      b.tgt = Array.from({ length: act.n || 2 }, () => ({ x: p.x + Phaser.Math.Between(-36, 36), y: p.y + Phaser.Math.Between(-24, 24) }));
      this.warnShape((g) => { red(g); for (const t of b.tgt) { g.fillEllipse(t.x, t.y, 26, 16); g.strokeEllipse(t.x, t.y, 26, 16); } }, dur);
    } else if (a.of === 'fan') {
      const sp = act.spread || 1;
      this.warnShape((g) => { red(g); g.slice(b.x, b.y, 120, ang - sp / 2, ang + sp / 2, false); g.fillPath(); g.strokePath(); }, dur);
    } else if (a.of === 'summon' || a.of === 'teleport') {
      this.warnShape((g) => { g.lineStyle(2, 0xc39bd3, 1); g.strokeCircle(b.x, b.y + 8, 22); }, dur);
    }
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
    this.story([{ fn: () => {
      this.refreshTracker();
      this.saveNow(true);
      if (id === 'boss4') this.startEnding(); // 최종 보스: TRUTH 컷 뒤 선택지
    } }]);
  },
};
