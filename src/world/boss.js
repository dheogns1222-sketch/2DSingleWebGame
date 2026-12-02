// World 씬 믹스인: boss
import Phaser from 'phaser';
import { TILE, ITEMS, SKILLS, BOSSES, BOSS_HINTS } from '../data.js';
import { addItem, maxSlots, goldMul } from '../state.js';
import { sfx } from '../audio.js';
import { createPatternRunner } from '../sim/bossPattern.js';

// 패턴 소환 동시 상한 (보스 제외 잡몹)
const MINION_CAP = 4;

export const bossMethods = {

  spawnBoss(id, x, y) {
    const def = BOSSES[id];
    const b = this.enemies.create(x, y, def.tex);
    b.def = def; b.isBoss = true; b.bossId = id;
    b.hp = b.maxHp = def.hp;
    b.body.setSize(30, 30).setOffset(9, 12);
    b.t = 0; b.awake = false; b.slow = 0; b.poison = 0; b.home = { x, y }; b.mv = 'chase'; b.runner = createPatternRunner(def);
    // 퍼즐을 풀기 전에는 봉인: 무적·무인식·이동 불가
    b.sealed = !this.state.flags['puzzle_' + this.mapId];
    if (b.sealed) b.setTint(0x6a5a8a).setAlpha(0.75);
    this.boss = b;
    this.arena = this.floodArena(Math.floor(x / TILE), Math.floor(y / TILE));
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
    this.fx.spawn('darkBoom', b.x, b.y);
    this.ui.toast(`${b.def.name}의 봉인이 풀렸다. 기척이 느껴진다...`, '#ff6b6b', 'combat');
  },

  /** 첫 등장 연출: 레터박스 + 카메라가 보스에게 다가갔다가 돌아온다 */
  bossIntro(b) {
    const s = this.state, key = 'intro_' + b.bossId;
    const cam = this.cameras.main;
    this.ui.bossBar(b.def.name, 1);
    if (s.flags[key]) { this.ui.toast(`${b.def.name} 등장!`, '#ff6b6b', 'combat'); this.shake(300, 0.01); return; }
    s.flags[key] = true;
    this.cutscene = true;
    this.physics.world.pause();
    const sub = { boss1: '썩은 숲의 군주', boss2: '불타는 산의 군주', boss3: '그림자 성당의 군주' }[b.bossId];
    this.ui.bossCard(b.def.name, sub);
    cam.stopFollow();
    cam.pan(b.x, b.y, 700, 'Sine.easeInOut');
    cam.zoomTo(1.7, 700, 'Sine.easeInOut');
    this.time.delayedCall(900, () => { this.shake(500, 0.012); this.morph(b, 1.25, 0.8, 220); this.fx.spawn('darkBoom', b.x, b.y + 10); sfx('boom'); });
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
      if (playerIn) { b.awake = true; b.setDepth(b.y + 10); this.bossIntro(b); }
      b.setVelocity(0, 0);
      return;
    }
    // 보스는 보스 방 밖으로 못 나간다. 플레이어가 방을 나가면 제자리로 돌아간다
    if (!this.inArena(b.x, b.y)) { b.setPosition(b.lastX ?? b.home.x, b.lastY ?? b.home.y); b.setVelocity(0, 0); if (b.mv === 'charge') b.mv = 'still'; }
    b.lastX = b.x; b.lastY = b.y;
    if (!playerIn) { this.physics.moveTo(b, b.home.x, b.home.y, b.def.spd); return; }
    // 숨쉬기(모핑)
    if (!b.morphing) b.setScale(1 + Math.sin(this.time.now / 260) * 0.03, 1 - Math.sin(this.time.now / 260) * 0.03);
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
      case 'telegraph': // 예고: 붉은 틴트 (action 때 해제). 돌진은 방향도 고정
        b.setTint(0xff7755);
        if (a.of === 'charge') { b.mv = 'still'; b.ang = ang; }
        break;
      case 'chase': b.mv = 'chase'; b.clearTint(); break;
      case 'charge':
        b.clearTint(); b.mv = 'charge'; b.chargeT = a.dur;
        b.setVelocity(Math.cos(b.ang) * a.speed, Math.sin(b.ang) * a.speed);
        break;
      case 'shockwave':
        b.mv = 'still'; b.setVelocity(0, 0); b.setTint(0x888888);
        this.fx.spawn('bigBoom', b.x, b.y + 14);
        this.shake(220, 0.012); sfx('boom');
        for (let i = 0; i < a.n; i++) this.enemyShot(b.x, b.y, (Math.PI * 2 * i) / a.n, 90, a.dmg, 'ebullet');
        break;
      case 'summon':
        b.clearTint();
        summon(a.n, i => a.kinds[i % a.kinds.length], b.x, b.y, 30);
        this.fx.spawn('sporeBurst', b.x, b.y + 16, { palette: ['#4a235a', '#8e44ad', '#d2b4de'] });
        break;
      case 'puddle':
        for (let i = 0; i < a.n; i++) this.poisonPuddle(p.x + Phaser.Math.Between(-30, 30), p.y + Phaser.Math.Between(-20, 20));
        break;
      case 'ring': {
        b.clearTint();
        const off = Math.random() * Math.PI;
        for (let i = 0; i < a.n; i++) this.enemyShot(b.x, b.y, off + (Math.PI * 2 * i) / a.n, 75, a.dmg, 'sbullet');
        sfx('shoot');
        break;
      }
      case 'teleport': {
        b.clearTint();
        this.fx.spawn('darkBoom', b.x, b.y);
        const tx = Phaser.Math.Clamp(p.x + Phaser.Math.Between(-90, 90), b.home.x - 150, b.home.x + 150);
        const ty = Phaser.Math.Clamp(p.y + Phaser.Math.Between(-60, 60), b.home.y - 50, b.home.y + 40);
        const gc = this.grid[Math.floor(ty / TILE)]?.[Math.floor(tx / TILE)];
        if (gc && '.,*'.includes(gc)) b.setPosition(tx, ty);
        if (a.summon) summon(a.summon.n, () => a.summon.kind, tx, ty + 10, 20);
        break;
      }
    }
  },

  poisonPuddle(x, y) {
    const z = this.add.image(x, y, 'puddle').setDepth(2).setAlpha(0);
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
    this.fx.spawn('bigBoom', b.x, b.y + 10);
    this.shake(500, 0.015);
    sfx('boom');
    b.destroy();
    this.boss = null;
    this.ui.bossBar(null);
    for (const e of [...this.enemies.getChildren()]) { this.fx.spawn('poof', e.x, e.y); e.destroy(); }
    this.ebullets.clear(true, true);
    s.flags[id] = true;
    addItem(s, def.drop, 1);
    if (!s.skills.includes(def.skill)) s.skills.push(def.skill);
    const free = s.slots.findIndex((x, i) => !x && i < maxSlots(s));
    if (free >= 0) s.slots[free] = def.skill;
    for (const r of BOSS_HINTS[id]) this.giveHint(r, def.name);
    if (def.exp) this.giveExp(def.exp);
    s.gold += Math.round((50 + 50 * Number(id.slice(-1))) * goldMul(s));
    const sk = SKILLS[def.skill];
    const lines = [`${def.name}을(를) 정화했다!`, `마법서 페이지를 되찾았다: 「${sk.name}」 — ${sk.desc}`, `${ITEMS[def.drop].name}을(를) 얻었다. 마법서 여백에 새 조합 힌트가 적혀 있다. (U 도감)`];
    if (id === 'boss1') lines.push('마을 동문, 잿불 화산 가는 봉인이 풀렸다.');
    if (id === 'boss2') lines.push('마을 남문, 그림자 성당 지구 가는 봉인이 풀렸다.');
    // 처치 대사 → 퀘스트 연출(step.scene 등) → 마무리. Task 7: 기억 컷·엔딩 선택은 이 큐에 끼운다
    this.story([{ say: ['뭉치', ...lines] }]);
    this.questEvent({ type: 'killBoss', target: id });
    this.story([{ fn: () => {
      this.refreshTracker();
      this.saveNow(true);
      if (id === 'boss3') this.startEnding(); // TRUTH 컷 뒤 선택지
    } }]);
  },
};
