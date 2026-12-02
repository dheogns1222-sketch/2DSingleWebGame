import Phaser from 'phaser';
import {
  TILE, VIEW_W, VIEW_H, MAPS, THEMES, ITEMS, SKILLS, ENEMIES, BOSSES, RECIPE_BY_KEY, recipeKey,
  MERCHANT_LINES, MERCHANT_HINTS, SIGN_HINTS, BOSS_HINTS, PUZZLE_HINTS,
} from '../data.js';
import { newState, stats, addItem, removeItem, gainExp, hint, save, load, hasSave, loadSettings, saveSettings, maxSlots } from '../state.js';
import { buildArt, queueEmbedded } from '../art.js';
import { FxLayer } from '../fxlayer.js';
import { UI } from '../ui.js';
import { sfx, setVolume, unlockAudio } from '../audio.js';

const SOLID = new Set(['#', 'h', '~']);
const OBJ = new Set(['P', 'F', 'T', '1', '2', '3', 'C', 'M', 'B', 'N', 'W', 'H', 'E', 'K', 'X', 'R', 'G', 'b', 't', 'o']);
const pad = (grid) => {
  const w = Math.max(...grid.map((r) => r.length));
  return grid.map((r) => r.padEnd(w, '#'));
};

export class World extends Phaser.Scene {
  constructor() { super('World'); }

  preload() { queueEmbedded(this); }

  create() {
    buildArt(this);
    this.settings = loadSettings();
    setVolume(this.settings.volume);
    this.fx = new FxLayer(this, VIEW_W, VIEW_H);
    this.ui = new UI(this);
    this.cool = {};
    // 메이플스토리식: 방향키 이동 · Ctrl 공격 · A/S/D/F 스킬 · Del 물약 · Space 대화/상호작용
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,CTRL,Z,SPACE,ESC,ENTER');
    this.input.keyboard.addCapture('SPACE,UP,DOWN,LEFT,RIGHT,CTRL');
    this.input.keyboard.on('keydown', (ev) => this.onKey(ev));
    // Ctrl+S(저장)·Ctrl+D(북마크)·Ctrl+F(찾기) 같은 브라우저 단축키가 게임 조작과 겹치지 않게 막는다
    window.addEventListener('keydown', (ev) => {
      if (ev.ctrlKey && /^(a|s|d|f|e|i|k|b|z|arrow)/i.test(ev.key)) ev.preventDefault();
      if (ev.key === 'Alt') ev.preventDefault();
    }, { capture: true });
    this.input.on('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio, { once: true });
    this.state = null;
    this.showTitle();
  }

  // ================= 진행 =================
  showTitle() {
    this.clearMap();
    this.state = null;
    this.ui.bossBar(null);
    document.body.classList.add('on-title');
    this.ui.title(hasSave(), () => this.startGame(newState(), true), () => this.startGame(load() || newState(), false));
  }
  toTitle() { this.saveNow(true); this.showTitle(); }

  startGame(s, fresh) {
    document.body.classList.remove('on-title');
    this.state = s;
    this.tut = null;
    this.ui.tip(null);
    if (fresh) {
      this.clearMap();
      this.ui.cinematic(this.introShots(), () => {
        this.enterMap(s.map, 'P');
        this.time.delayedCall(500, () =>
          this.ui.dialog('뭉치', ['...어이, 꼬마. 일어났어? 할아범은 떠났고, 이제 내가 네 솥이다.', '세 군주가 대륙을 더럽히는 동안 넋 놓고 있을 순 없지. 몸부터 풀어 보자.'], () => this.startTutorial()));
      });
    } else this.enterMap(s.map, s.at || 'P');
  }

  /** 인트로 시네마틱 장면 (스프라이트는 현재 텍스처에서 바로 뽑는다 — VARCO 이미지가 있으면 그걸 쓴다) */
  introShots() {
    const img = (k) => { try { return this.textures.getBase64(k); } catch { return ''; } };
    const tile = (i) => {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const src = this.textures.get('tiles').getSourceImage();
      c.getContext('2d').drawImage(src, i * 16, 0, 16, 16, 0, 0, 16, 16);
      return c.toDataURL();
    };
    return [
      { fx: 'red', bg: tile(6), dur: 4600, lines: ['백 년 전, 한 연금술사가 금지된 "검은 증류"에 손을 댔다.', '그날, 대륙 한가운데에 마계의 문이 열렸다.'],
        sprites: [{ src: img('portal'), x: 50, y: 58, s: 9, anim: 'float' }] },
      { fx: 'red', bg: tile(10), dur: 5200, lines: ['문을 넘어온 세 군주는 대륙을 나눠 가졌다.', '숲은 포자에, 산은 용암에, 성당은 그림자에 잠겼다.'],
        sprites: [
          { src: img('boss1'), x: 26, y: 62, s: 3.2, anim: 'shadow', delay: 0.2 },
          { src: img('boss2'), x: 50, y: 64, s: 3.6, anim: 'shadow', delay: 0.8 },
          { src: img('boss3'), x: 74, y: 62, s: 3.2, anim: 'shadow', delay: 1.4 },
        ] },
      { fx: 'gray', bg: tile(12), dur: 4400, lines: ['사람들은 모든 불행을 연금술 탓으로 돌렸다.', '솥은 깨지고, 책은 불타고, 연금술은 잊혔다.'],
        sprites: [{ src: img('cauldron'), x: 50, y: 60, s: 8 }] },
      { bg: tile(0), dur: 5200, lines: ['그리고 지금 — 변방 마을 에버브루.', '마지막 연금술사의 제자 리나에게, 말하는 솥 하나가 남겨졌다.'],
        sprites: [
          { src: img('pl_down0'), x: 42, y: 62, s: 7, anim: 'bob' },
          { src: img('cauldron'), x: 58, y: 62, s: 6, anim: 'float', delay: 0.6 },
        ] },
    ];
  }

  // ---------- 튜토리얼: 이동 → 솥 대화 → 연성 ----------
  startTutorial() {
    this.tut = { step: 'move', moved: 0 };
    this.ui.tip('<kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> 방향키로 걸어 보자');
    this.refreshObjective();
  }
  updateTutorial(dt) {
    const t = this.tut;
    if (!t || !this.player) return;
    if (t.step === 'move') {
      if (this.player.body.speed > 10) t.moved += dt;
      if (t.moved > 1.2) { t.step = 'cauldron'; this.ui.tip('광장의 솥(뭉치)에게 다가가 <kbd>Space</kbd>'); }
    } else if (t.step === 'cauldron' && this.ui.mode === 'cauldron') {
      t.step = 'brew'; this.ui.tip('<b>들풀</b>과 <b>맑은 물</b>을 눌러 솥에 넣고 <b>연성!</b>');
    } else if (t.step === 'brew' && this.state.flags.firstBrew) {
      t.step = 'fight'; this.ui.tip('남쪽 출구를 밟아 들판으로. 싸울 땐 <kbd>Ctrl</kbd>, 마법은 <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd>');
      this.time.delayedCall(9000, () => { if (this.tut?.step === 'fight') { this.ui.tip(null); this.tut = null; } });
    } else if (t.step === 'fight' && this.mapId !== 'town') { this.ui.tip(null); this.tut = null; }
  }

  saveInfo() {
    const s = load();
    if (!s) return null;
    const m = Math.floor((s.playTime || 0) / 60);
    return `Lv.${s.lv} · ${MAPS[s.map]?.name || ''} · ${m}분`;
  }
  loadGame() {
    const s = load();
    if (!s) return this.ui.toast('저장된 진행이 없다', '#f5b7b1');
    this.startGame(s, false);
    this.ui.toast('불러왔다', '#2ad4c0');
  }
  quitGame() {
    this.saveNow(true);
    this.clearMap();
    this.state = null;
    this.ui.tip(null);
    document.body.classList.add('on-title');
    try { window.close(); } catch {}
    const el = document.querySelector('#title');
    el.innerHTML = `<div class="title-box"><h1>또 만나요</h1><p class="sub">진행은 저장되었습니다</p><p class="dim">이제 이 탭을 닫아도 됩니다.</p><button data-t="back">타이틀로</button></div>`;
    el.classList.add('show');
    this.ui.mode = 'end';
    el.onclick = (e) => { if (e.target.closest('[data-t]')) { el.classList.remove('show'); this.ui.mode = null; this.showTitle(); } };
  }

  objective() {
    const f = this.state.flags;
    if (!f.firstBrew) return '광장의 솥(Space)에서 체력 물약 연성하기';
    if (!f.boss1) return '들판 서쪽 이끼 동굴의 포자 군주 정화';
    if (!f.boss2) return '잿불 광산의 용암 골렘 정화 (서리 물약 필요)';
    if (!f.boss3) return '그림자 성당의 사제 정화 (빛의 물약 필요)';
    return '데모 클리어! 남은 조합을 모두 찾아보자';
  }
  refreshObjective() { if (this.state) this.ui.setObjective(this.objective()); }

  // ================= 맵 =================
  clearMap() {
    if (this.colliders) { this.colliders.forEach((c) => c.destroy()); this.colliders = null; }
    if (this.layer) { this.layer.destroy(); this.map.destroy(); this.layer = null; }
    for (const g of ['solids', 'objects', 'enemies', 'bullets', 'ebullets', 'drops', 'zones']) if (this[g]) this[g].clear(true, true);
    if (this.player) { this.player.destroy(); this.player = null; this.pshadow.destroy(); }
    if (this.dark) { this.dark.destroy(); this.dark = null; }
    this.boss = null;
  }

  enterMap(id, at) {
    this.clearMap();
    const M = MAPS[id];
    const grid = pad(M.grid);
    const th = THEMES[M.theme];
    const s = this.state;
    s.map = id;
    this.mapId = id;
    this.M = M;
    this.grid = grid;
    // 바닥은 결정적 난수로 변형 타일을 섞어 단조로움을 줄인다
    let seed = id.length * 7919;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const tileOf = (ch) => {
      if (ch === '#') return th.wall;
      if (ch === 'h') return th.house;
      if (ch === '~') return th.hazard;
      if (ch === ',') return th.path;
      if (ch === '*') return th.alt;
      if (ch === '=') return 17;
      if (ch === '|') return 18;
      return rnd() < 0.12 ? th.alt : th.floor;
    };
    const data = grid.map((row) => [...row].map(tileOf));
    this.map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const ts = this.map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0);
    this.layer = this.map.createLayer(0, ts, 0, 0).setDepth(0);
    this.layer.setCollision([th.wall, th.house, th.hazard, 18]);
    const W = grid[0].length * TILE, H = grid.length * TILE;
    this.physics.world.setBounds(0, 0, W, H);
    this.cameras.main.setBounds(0, 0, W, H).setBackgroundColor('#0b0a12');

    if (!this.solids) {
      this.solids = this.physics.add.staticGroup();
      this.objects = this.add.group();
      this.enemies = this.physics.add.group();
      this.bullets = this.physics.add.group();
      this.ebullets = this.physics.add.group();
      this.drops = this.physics.add.group();
      this.zones = this.add.group();
    }
    this.spawnPts = [];
    this.puzzleParts = [];
    this.gates = [];
    let start = null;
    const signIdx = { n: 0 };
    grid.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (!OBJ.has(ch)) return;
        const cx = x * TILE + 8, cy = y * TILE + 8;
        if (ch === at && !start) start = { x: cx, y: cy, ch };
        this.placeObject(ch, cx, cy, x, y, signIdx);
      }),
    );
    if (!start) start = { x: 64, y: 64, ch: 'P' };
    // 출구로 들어왔으면 한 칸 안쪽에 세운다
    let sx = start.x, sy = start.y;
    if (start.ch !== 'P') {
      const tx = Math.floor(sx / TILE), ty = Math.floor(sy / TILE);
      const dirs = [[0, -1], [0, 1], [1, 0], [-1, 0]];
      for (const [dx, dy] of dirs) {
        const c = grid[ty + dy]?.[tx + dx];
        if (c && '.,*='.includes(c)) { sx += dx * TILE; sy += dy * TILE; break; }
      }
    }
    this.makePlayer(sx, sy);
    s.at = start.ch === 'P' ? 'P' : start.ch;

    const A = this.physics.add;
    this.colliders = [
      A.collider(this.player, this.layer),
      A.collider(this.player, this.solids),
      A.collider(this.enemies, this.layer, null, (e) => !e.def.flyer),
      A.collider(this.enemies, this.solids, null, (e) => !e.def.flyer),
      A.collider(this.bullets, this.layer, (b) => this.killBullet(b)),
      A.collider(this.bullets, this.solids, (b) => this.killBullet(b)),
      A.collider(this.ebullets, this.layer, (b) => b.destroy()),
      A.overlap(this.bullets, this.enemies, (b, e) => this.bulletHit(b, e)),
      A.overlap(this.player, this.enemies, (p, e) => this.hurtPlayer(e.def.dmg, e)),
      A.overlap(this.player, this.ebullets, (p, b) => { this.hurtPlayer(b.dmg, b); b.destroy(); }),
      A.overlap(this.player, this.drops, (p, d) => this.pickup(d)),
    ];
    this.flowerSeq = [];

    if (M.dark) {
      this.dark = this.add.image(sx, sy, 'dark_small').setDepth(800);
    }
    this.spawnTimer = 0;
    // 처음 들어올 때 적 배치
    if (M.enemies) for (const p of this.spawnPts) for (let i = 0; i < 2; i++) this.spawnEnemy(p.x + Phaser.Math.Between(-20, 20), p.y + Phaser.Math.Between(-20, 20));
    this.ui.setArea(M.name, this.objective());
    this.ui.setMinimap(grid, !M.safe);
    this.ui.bossBar(null);
    this.cameras.main.fadeIn(350, 0, 0, 0);
    this.fx.spawn('blinkOut', sx, sy, { palette: ['#1b4f72', '#2ad4c0', '#e8f8f5'] });
    this.saveNow(true);
  }

  placeObject(ch, cx, cy, tx, ty, signIdx) {
    const s = this.state;
    const id = this.mapId;
    const add = (key, solid = true, depth = cy) => {
      const o = solid ? this.solids.create(cx, cy, key) : this.add.image(cx, cy, key);
      o.setDepth(depth);
      this.objects.add(o);
      return o;
    };
    const link = this.M.links?.[ch];
    if (ch === 'C') { const o = add('cauldron'); o.kind = 'cauldron'; this.bob(o); }
    else if (ch === 'M') { const o = add('merchant'); o.kind = 'merchant'; this.bob(o); }
    else if (ch === 'B') { const o = add('bed'); o.kind = 'bed'; }
    else if (ch === 'N') { const o = add('sign'); o.kind = 'sign'; o.idx = signIdx.n++; }
    else if (ch === 'W') { const o = add('water_node'); o.kind = 'gather'; o.item = 'water'; }
    else if (ch === 'H') { const o = add('herb_node', false, 1); o.kind = 'gather'; o.item = 'herb'; }
    else if (ch === 'E') this.spawnPts.push({ x: cx, y: cy });
    else if (ch === 'b') add('deco_' + (this.M.theme === 'town' ? 'field' : this.M.theme));
    else if (ch === 't') {
      const o = add('torch');
      this.tweens.add({ targets: o, alpha: 0.75, yoyo: true, repeat: -1, duration: 220 + Math.random() * 200 });
    } else if (ch === 'o') {
      const key = `chest_${id}_${tx}_${ty}`;
      const o = add(s.flags[key] ? 'chest_open' : 'chest');
      o.kind = 'chest'; o.key = key;
    }
    else if (ch === 'K') {
      if (!s.flags[this.M.boss]) this.spawnBoss(this.M.boss, cx, cy);
    } else if (ch === 'X') {
      const pz = this.M.puzzle;
      const i = this.puzzleParts.length;
      const done = s.flags['puzzle_' + id];
      const o = add(pz.type === 'flowers' ? 'flower' + i : done ? 'crystal_on' : 'crystal');
      o.kind = 'puzzle'; o.idx = i; o.on = !!done;
      if (pz.type === 'flowers' && done) o.setTint(0xffffaa);
      this.puzzleParts.push(o);
    } else if (ch === 'R') {
      if (!s.flags['puzzle_' + id]) { const o = add('rock'); o.kind = 'rock'; }
    } else if (ch === 'G') {
      if (!s.flags['puzzle_' + id]) { const o = add('gate'); o.kind = 'gate'; this.gates.push(o); }
    } else if (link) {
      const locked = link.need && !s.flags[link.need];
      const key = ch === 'F' || ch === 'T' ? 'exit' : locked ? 'portal_lock' : 'portal';
      const o = add(key, false, 1);
      o.kind = 'link'; o.link = link; o.locked = locked;
      if (key === 'exit') this.tweens.add({ targets: o, alpha: 0.4, yoyo: true, repeat: -1, duration: 700 });
    }
  }

  bob(o) { this.tweens.add({ targets: o, y: o.y - 1, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.inOut' }); }

  makePlayer(x, y) {
    this.pshadow = this.add.image(x, y + 7, 'shadow').setDepth(1);
    const p = this.physics.add.sprite(x, y, 'pl_down0');
    p.body.setSize(8, 6).setOffset(p.width / 2 - 4, p.height - 6);
    p.setCollideWorldBounds(true);
    p.face = 'down';
    p.dir = new Phaser.Math.Vector2(0, 1);
    p.inv = 0; p.dash = 0; p.atkCd = 0; p.anim = 0;
    this.player = p;
    this.cameras.main.startFollow(p, true, 0.15, 0.15);
  }

  // ================= 입력 =================
  onKey(ev) {
    if (!this.state) return;
    const k = ev.key.toLowerCase();
    if (this.ui.mode === 'cine') return;
    const ui = this.ui;
    if (ui.mode === 'dialog') {
      if (k === ' ' || k === 'enter' || k === 'control') ui.advance();
      return;
    }
    if (ui.mode === 'title' || ui.mode === 'end') return;
    if (k === 'escape') { if (ui.mode) ui.close(); else ui.open('system'); return; }
    const tabs = { i: 'bag', e: 'profile', k: 'skills', b: 'codex' };
    if (tabs[k] && !ev.ctrlKey && (ui.mode === null || ui.mode === 'win')) { ui.toggle(tabs[k]); return; }
    if (ui.mode) return;
    const slot = ['a', 's', 'd', 'f'].indexOf(k);
    if (k === ' ') this.interact();
    else if (k === 'delete' || k === 'end') this.useItem(this.state.quick, true);
    else if (slot >= 0) this.castSlot(slot);
  }
  onUiClosed() { this.ui.hud(this.cool, true); }

  // ================= 루프 =================
  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.fx.update(dt);
    if (!this.state || !this.player) return;
    const s = this.state;
    const paused = this.ui.isBlocking();
    if (paused) {
      this.physics.world.pause();
      this.updateTutorial(0);
      this.ui.hud(this.cool);
      return;
    }
    this.physics.world.resume();
    s.playTime += dt;
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    for (const b in s.buffs) s.buffs[b] = Math.max(0, s.buffs[b] - dt);
    const st = stats(s);
    s.mp = Math.min(st.mp, s.mp + dt * (2.2 + st.mp * 0.02));
    if (this.M.safe) s.hp = Math.min(st.hp, s.hp + dt * 4);
    this.movePlayer(dt, st);
    if (this.keys.CTRL.isDown) this.basicAttack(st);
    this.checkStep();
    this.updateTutorial(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateZones(dt);
    this.updateDrops();
    this.spawnLoop(dt);
    this.nearby();
    if (this.dark) {
      this.dark.setTexture(s.buffs.light > 0 ? 'dark_big' : 'dark_small');
      this.dark.setPosition(this.player.x, this.player.y);
    }
    this.pshadow.setPosition(this.player.x, this.player.y + 7);
    this.ui.hud(this.cool);
    if (!this.M.safe) {
      const marks = [];
      if (this.boss) marks.push([this.boss.x / TILE, this.boss.y / TILE, '#ff5555']);
      for (const o of this.objects.getChildren()) if (o.kind === 'link') marks.push([o.x / TILE, o.y / TILE, '#c39bd3']);
      this.ui.drawMinimap(this.player.x / TILE, this.player.y / TILE, marks);
    }
  }

  movePlayer(dt, st) {
    const p = this.player, K = this.keys;
    p.inv = Math.max(0, p.inv - dt);
    p.atkCd = Math.max(0, p.atkCd - dt);
    if (p.dash > 0) {
      p.dash -= dt;
      p.setAlpha(0.6);
      if (p.dash <= 0) p.setAlpha(1);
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
      p.anim += dt * 8;
    } else p.anim = 0;
    p.setVelocity(v.x * st.spd, v.y * st.spd);
    p.setTexture(`pl_${p.face}${Math.floor(p.anim) % 2}`);
    p.setDepth(p.y + 4);
    if (p.inv > 0) p.setAlpha(Math.floor(p.inv * 20) % 2 ? 0.4 : 1);
    else p.setAlpha(1);
  }

  // ================= 전투 =================
  nearestEnemy(x, y, range = 220) {
    let best = null, bd = range * range;
    for (const e of this.enemies.getChildren()) {
      if (!e.active) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  aimDir(range = 160) {
    const p = this.player;
    const t = this.nearestEnemy(p.x, p.y, range);
    if (t) return new Phaser.Math.Vector2(t.x - p.x, t.y - p.y).normalize();
    return p.dir.clone();
  }

  basicAttack(st) {
    const p = this.player;
    if (p.atkCd > 0 || this.M.safe) return;
    p.atkCd = 0.32;
    const d = this.aimDir();
    this.shoot('bolt', d, 230, st.atk, 0.9);
    sfx('shoot');
  }

  shoot(tex, dir, speed, atk, mult, opts = {}) {
    const p = this.player;
    const b = this.bullets.create(p.x + dir.x * 6, p.y + dir.y * 6, tex);
    b.setVelocity(dir.x * speed, dir.y * speed).setDepth(700);
    b.body.setSize(5, 5);
    b.dmg = atk * mult;
    b.life = opts.life || 0.9;
    b.explode = opts.explode || 0;
    this.time.delayedCall(b.life * 1000, () => b.active && this.killBullet(b));
    return b;
  }

  killBullet(b) {
    if (!b.active) return;
    if (b.explode) {
      this.fx.spawn('smallBoom', b.x, b.y);
      this.aoe(b.x, b.y, b.explode, b.dmg * 0.6);
      sfx('boom');
    }
    b.destroy();
  }

  bulletHit(b, e) {
    if (!b.active || !e.active) return;
    this.damageEnemy(e, b.dmg);
    this.fx.spawn('hitSpark', b.x, b.y, { angle: Math.atan2(b.body.velocity.y, b.body.velocity.x) });
    this.killBullet(b);
  }

  aoe(x, y, r, dmg, onHit) {
    for (const e of [...this.enemies.getChildren()]) {
      if (!e.active) continue;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= r * r) { this.damageEnemy(e, dmg); onHit && e.active && onHit(e); }
    }
  }

  castSlot(i) {
    const s = this.state;
    if (i >= maxSlots(s)) return this.ui.toast('Lv4에 열리는 슬롯이다', '#aaa');
    const id = s.slots[i];
    if (!id) return;
    const sk = SKILLS[id];
    if (this.cool[id] > 0) return;
    if (s.mp < sk.mp) return this.ui.toast('마력이 부족하다', '#85c1e9');
    if (this.M.safe && id !== 'wind') return this.ui.toast('마을에서는 마법을 아끼자', '#aaa');
    s.mp -= sk.mp;
    this.cool[id] = sk.cd;
    const st = stats(s);
    const p = this.player;
    const dmg = st.atk * sk.mult;
    if (id === 'ember') { this.shoot('ember', this.aimDir(200), 200, st.atk, sk.mult, { explode: 22, life: 1.1 }); sfx('shoot'); }
    else if (id === 'frost') {
      this.fx.spawn('frostNova', p.x, p.y + 6);
      this.aoe(p.x, p.y, 58, dmg, (e) => (e.slow = 2.5));
      this.shake(80, 0.004); sfx('boom');
    } else if (id === 'wind') {
      p.dash = 0.18; p.inv = Math.max(p.inv, 0.3);
      p.setVelocity(p.dir.x * 340, p.dir.y * 340);
      this.fx.spawn('blinkOut', p.x, p.y);
      sfx('dash');
    } else if (id === 'spore') {
      this.fx.spawn('sporeBurst', p.x, p.y + 6);
      this.aoe(p.x, p.y, 84, dmg, (e) => (e.poison = 4));
      this.shake(120, 0.005); sfx('boom');
    } else if (id === 'lava') {
      const t = this.nearestEnemy(p.x, p.y, 200);
      const x = t ? t.x : p.x + p.dir.x * 50, y = t ? t.y : p.y + p.dir.y * 50;
      this.fx.spawn('flamePillar', x, y + 8);
      this.time.delayedCall(180, () => { this.aoe(x, y, 34, dmg); this.shake(120, 0.006); });
      sfx('boom');
    } else if (id === 'chain') {
      const list = this.enemies.getChildren().filter((e) => e.active && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 160)
        .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.y, p.x, p.y) - Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y)).slice(0, 5);
      let px = p.x, py = p.y;
      const g = this.add.graphics().setDepth(850);
      g.lineStyle(2, 0x8e44ad, 1);
      for (const e of list) { g.lineBetween(px, py, e.x, e.y); px = e.x; py = e.y; this.fx.spawn('darkBoom', e.x, e.y); this.damageEnemy(e, dmg); }
      this.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => g.destroy() });
      sfx('boom');
    }
  }

  shake(ms, k) { if (this.settings.shake) this.cameras.main.shake(ms, k); }

  floatText(x, y, text, color = '#ffffff') {
    if (!this.settings.dmgNumbers) return;
    const t = this.add.text(x, y - 8, text, { fontFamily: 'monospace', fontSize: '8px', color, stroke: '#000', strokeThickness: 2, resolution: 3 }).setOrigin(0.5).setDepth(950);
    this.tweens.add({ targets: t, y: y - 22, alpha: 0, duration: 600, onComplete: () => t.destroy() });
  }

  // ================= 적 =================
  spawnEnemy(x, y, type) {
    const list = this.M.enemies;
    if (!list) return;
    type = type || Phaser.Utils.Array.GetRandom(list);
    const def = ENEMIES[type];
    const lvBoost = 1 + 0.06 * Math.max(0, this.state.lv - 1);
    const e = this.enemies.create(x, y, type);
    e.def = def; e.type = type;
    e.hp = e.maxHp = Math.round(def.hp * (this.mapId === 'field' ? 1 : lvBoost));
    e.slow = 0; e.poison = 0; e.shot = Phaser.Math.FloatBetween(1, 2.5); e.hitT = 0;
    e.body.setSize(10, 9).setOffset(3, 5);
    e.setAlpha(0);
    this.tweens.add({ targets: e, alpha: 1, duration: 300 });
    return e;
  }

  spawnLoop(dt) {
    const M = this.M;
    if (!M.enemies || !this.spawnPts.length) return;
    this.spawnTimer += dt;
    const n = this.enemies.getChildren().filter((e) => !e.isBoss).length;
    if (this.spawnTimer < M.spawnEvery || n >= M.cap) return;
    this.spawnTimer = 0;
    const view = this.cameras.main.worldView;
    const pts = this.spawnPts.filter((p) => !Phaser.Geom.Rectangle.Contains(view, p.x, p.y));
    const p = Phaser.Utils.Array.GetRandom(pts.length ? pts : this.spawnPts);
    const count = this.mapId === 'field' ? 1 : 3;
    for (let i = 0; i < count; i++) this.spawnEnemy(p.x + Phaser.Math.Between(-14, 14), p.y + Phaser.Math.Between(-14, 14));
  }

  updateEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies.getChildren()) {
      if (!e.active || e.isBoss) continue;
      if (!this.state.seen[e.type] && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 120) {
        this.state.seen[e.type] = true;
        this.ui.toast(`도감 등록: ${e.def.name}`, '#d2b4de');
      }
      e.slow = Math.max(0, e.slow - dt);
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.poison > 0) { e.poison -= dt; e.pt = (e.pt || 0) + dt; if (e.pt > 0.5) { e.pt = 0; this.damageEnemy(e, 3, '#c39bd3'); if (!e.active) continue; } }
      const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
      let spd = e.def.spd * (e.slow > 0 ? 0.45 : 1);
      if (e.hitT > 0) spd *= 0.3;
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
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
      if (e.slow > 0) e.setTint(0x9ee7ff); else if (e.poison > 0) e.setTint(0xd2b4de); else if (e.hitT <= 0) e.clearTint();
    }
  }

  enemyShot(x, y, ang, spd, dmg, tex) {
    const b = this.ebullets.create(x, y, tex);
    b.setVelocity(Math.cos(ang) * spd, Math.sin(ang) * spd).setDepth(700);
    b.body.setSize(4, 4);
    b.dmg = dmg;
    this.time.delayedCall(4000, () => b.active && b.destroy());
  }

  damageEnemy(e, dmg, color) {
    if (!e.active) return;
    const amt = Math.max(1, Math.round(dmg));
    e.hp -= amt;
    e.hitT = 0.12;
    e.setTintFill(0xffffff);
    this.time.delayedCall(60, () => e.active && e.clearTint());
    this.floatText(e.x, e.y - (e.isBoss ? 20 : 4), amt, color || (e.isBoss ? '#ffd166' : '#ffffff'));
    sfx('hit');
    if (e.isBoss) this.ui.bossBar(e.def.name, e.hp / e.maxHp);
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    const s = this.state;
    if (e.isBoss) return this.killBoss(e);
    const def = e.def;
    this.fx.spawn('poof', e.x, e.y + 4);
    const [item, chance] = def.drop;
    if (Math.random() < chance) this.dropItem(e.x, e.y, item);
    const gold = Phaser.Math.Between(def.gold[0], def.gold[1]);
    if (gold) this.dropItem(e.x + 4, e.y, 'gold', gold);
    e.destroy();
    this.giveExp(def.exp);
    s.kills = (s.kills || 0) + 1;
  }

  giveExp(n) {
    const ups = gainExp(this.state, n);
    if (ups) {
      sfx('level');
      this.fx.spawn('levelUp', this.player.x, this.player.y + 8);
      this.ui.toast(`레벨 업! Lv.${this.state.lv}`, '#2ad4c0');
      if (this.state.lv === 4) this.ui.toast('스킬 슬롯 4번이 열렸다 (K)', '#2ad4c0');
    }
  }

  dropItem(x, y, item, amount = 1) {
    const d = this.drops.create(x, y, item === 'gold' ? 'coin' : 'drop');
    if (item !== 'gold') d.setTint(Phaser.Display.Color.HexStringToColor(ITEMS[item].color).color);
    d.item = item; d.amount = amount; d.t = 0;
    d.setDepth(5);
    d.setVelocity(Phaser.Math.Between(-40, 40), Phaser.Math.Between(-40, 40)).setDamping(true).setDrag(0.05);
  }

  updateDrops() {
    const p = this.player;
    for (const d of this.drops.getChildren()) {
      const dist = Phaser.Math.Distance.Between(d.x, d.y, p.x, p.y);
      if (dist < 46) this.physics.moveToObject(d, p, 160);
    }
  }

  pickup(d) {
    if (!d.active) return;
    const s = this.state;
    if (d.item === 'gold') { s.gold += d.amount; sfx('pick'); }
    else {
      addItem(s, d.item, d.amount);
      this.ui.toast(`+ ${ITEMS[d.item].name}`, ITEMS[d.item].color);
      this.fx.spawn('collect', d.x, d.y);
      sfx('pick');
    }
    d.destroy();
  }

  hurtPlayer(dmg, src) {
    const p = this.player, s = this.state;
    if (p.inv > 0 || p.dash > 0) return;
    const st = stats(s);
    const amt = Math.max(1, Math.round(dmg - st.def * 0.6));
    s.hp -= amt;
    p.inv = 0.7;
    this.floatText(p.x, p.y - 6, amt, '#ff6b6b');
    this.shake(90, 0.006);
    sfx('hurt');
    if (src) { const a = Math.atan2(p.y - src.y, p.x - src.x); p.setVelocity(Math.cos(a) * 160, Math.sin(a) * 160); }
    if (s.hp <= 0) this.die();
  }

  die() {
    const s = this.state;
    const lost = Math.floor(s.gold * 0.3);
    s.gold -= lost;
    s.hp = 1;
    this.ui.dialog('뭉치', [`...정신 차려, 꼬마! 마을까지 끌고 왔어.`, `흘린 골드 ${lost} G는 포기해. 재료는 무사해.`], () => {
      s.hp = stats(s).hp; s.mp = stats(s).mp;
      this.enterMap('town', 'P');
    });
  }

  // ================= 보스 =================
  spawnBoss(id, x, y) {
    const def = BOSSES[id];
    const b = this.enemies.create(x, y, def.tex);
    b.def = def; b.isBoss = true; b.bossId = id;
    b.hp = b.maxHp = def.hp;
    b.body.setSize(30, 30).setOffset(9, 12);
    b.setImmovable(true);
    b.t = 0; b.phase = 'idle'; b.awake = false; b.slow = 0; b.poison = 0; b.home = { x, y };
    this.boss = b;
  }

  updateBoss(dt) {
    const b = this.boss;
    if (!b || !b.active) return;
    const p = this.player;
    const d = Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y);
    if (!b.awake) {
      if (d < 120) {
        b.awake = true;
        this.ui.bossBar(b.def.name, 1);
        this.ui.toast(`${b.def.name} 등장!`, '#ff6b6b');
        this.shake(300, 0.01);
      } else return;
    }
    b.setDepth(b.y + 10);
    b.slow = Math.max(0, b.slow - dt);
    if (b.poison > 0) { b.poison -= dt; b.pt = (b.pt || 0) + dt; if (b.pt > 0.5) { b.pt = 0; this.damageEnemy(b, 4, '#c39bd3'); if (!b.active) return; } }
    b.t += dt;
    const ang = Math.atan2(p.y - b.y, p.x - b.x);
    const rage = b.hp < b.maxHp * 0.5 ? 1.35 : 1;
    const type = b.def.type;
    if (type === 'summoner') {
      b.setVelocity(Math.cos(ang) * b.def.spd, Math.sin(ang) * b.def.spd);
      if (b.t > 4 / rage) {
        b.t = 0;
        for (let i = 0; i < 3; i++) this.spawnEnemy(b.x + Phaser.Math.Between(-30, 30), b.y + Phaser.Math.Between(-30, 30), i % 2 ? 'shroom' : 'slime');
        for (let i = 0; i < 2; i++) this.poisonPuddle(p.x + Phaser.Math.Between(-30, 30), p.y + Phaser.Math.Between(-20, 20));
        this.fx.spawn('sporeBurst', b.x, b.y + 16, { palette: ['#4a235a', '#8e44ad', '#d2b4de'] });
      }
    } else if (type === 'charger') {
      if (b.phase === 'idle') {
        b.setVelocity(Math.cos(ang) * b.def.spd, Math.sin(ang) * b.def.spd);
        if (b.t > 2.6 / rage) { b.phase = 'wind'; b.t = 0; b.setVelocity(0, 0); b.setTint(0xff7755); b.ang = ang; }
      } else if (b.phase === 'wind') {
        if (b.t > 0.6) { b.phase = 'charge'; b.t = 0; b.setVelocity(Math.cos(b.ang) * 260, Math.sin(b.ang) * 260); }
      } else if (b.phase === 'charge') {
        if (b.t > 0.7 || b.body.blocked.none === false) {
          b.phase = 'stun'; b.t = 0; b.setVelocity(0, 0); b.clearTint();
          this.fx.spawn('bigBoom', b.x, b.y + 14);
          this.shake(220, 0.012); sfx('boom');
          for (let i = 0; i < 10; i++) this.enemyShot(b.x, b.y, (Math.PI * 2 * i) / 10, 90, 12, 'ebullet');
        }
      } else if (b.phase === 'stun') {
        b.setTint(0x888888);
        if (b.t > 1.6 / rage) { b.phase = 'idle'; b.t = 0; b.clearTint(); }
      }
    } else if (type === 'caster') {
      b.setVelocity(Math.cos(b.t * 0.8) * 30, Math.sin(b.t * 1.1) * 30);
      b.cast = (b.cast || 0) + dt;
      if (b.cast > 2.2 / rage) {
        b.cast = 0;
        const n = rage > 1 ? 18 : 12, off = Math.random() * Math.PI;
        for (let i = 0; i < n; i++) this.enemyShot(b.x, b.y, off + (Math.PI * 2 * i) / n, 75, 14, 'sbullet');
        sfx('shoot');
      }
      b.tp = (b.tp || 0) + dt;
      if (b.tp > 6) {
        b.tp = 0;
        this.fx.spawn('darkBoom', b.x, b.y);
        const tx = Phaser.Math.Clamp(p.x + Phaser.Math.Between(-90, 90), b.home.x - 150, b.home.x + 150);
        const ty = Phaser.Math.Clamp(p.y + Phaser.Math.Between(-60, 60), b.home.y - 50, b.home.y + 40);
        const gc = this.grid[Math.floor(ty / TILE)]?.[Math.floor(tx / TILE)];
        if (gc && '.,*'.includes(gc)) b.setPosition(tx, ty);
        for (let i = 0; i < 2; i++) this.spawnEnemy(tx + Phaser.Math.Between(-20, 20), ty + 10, 'ghost');
      }
    }
  }

  poisonPuddle(x, y) {
    const z = this.add.image(x, y, 'puddle').setDepth(2).setAlpha(0);
    z.life = 5; z.tick = 0;
    this.tweens.add({ targets: z, alpha: 1, duration: 300 });
    this.zones.add(z);
  }

  updateZones(dt) {
    const p = this.player;
    for (const z of [...this.zones.getChildren()]) {
      z.life -= dt;
      if (z.life <= 0) { z.destroy(); continue; }
      z.tick -= dt;
      if (z.tick <= 0 && Math.abs(z.x - p.x) < 12 && Math.abs(z.y - p.y) < 8) { z.tick = 0.5; this.hurtPlayer(6, null); }
    }
  }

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
    for (const r of BOSS_HINTS[id]) hint(s, r, 1);
    if (def.exp) this.giveExp(def.exp);
    s.gold += 50 + 50 * Number(id.slice(-1));
    const sk = SKILLS[def.skill];
    const lines = [`${def.name}을(를) 정화했다!`, `마법서 페이지를 되찾았다: 「${sk.name}」 — ${sk.desc}`, `${ITEMS[def.drop].name}을(를) 얻었다. 마법서 여백에 새 조합 힌트가 적혀 있다. (B 도감)`];
    if (id === 'boss1') lines.push('들판 동쪽 잿불 광산의 봉인이 풀렸다.');
    if (id === 'boss2') lines.push('들판 남쪽 그림자 성당의 봉인이 풀렸다.');
    this.ui.dialog('뭉치', lines, () => {
      this.refreshObjective();
      this.saveNow(true);
      if (id === 'boss3') this.ui.ending(s, () => this.refreshObjective());
    });
  }

  // ================= 상호작용 =================
  nearby() {
    const p = this.player;
    let best = null, bd = 22 * 22;
    for (const o of this.objects.getChildren()) {
      if (!o.kind || !o.active || o.kind === 'link') continue;
      const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    this.focus = best;
    const label = best && {
      chest: '보물상자 열기', cauldron: '솥에서 연성', merchant: '피오나와 대화', bed: '쉬기 (회복·저장)', sign: '읽기', gather: `${ITEMS[best.item]?.name} 채집`,
      link: best.locked ? '봉인됨' : `이동: ${MAPS[best.link?.to]?.name}`, puzzle: '살펴보기', rock: '바위 살펴보기', gate: '봉인문 살펴보기',
    }[best.kind];
    this.ui.prompt(label || null);
  }

  /** 출입구·포털 타일을 밟으면 바로 이동. 잠긴 곳은 토스트로 알리고 한 걸음 되돌린다. */
  checkStep() {
    const p = this.player;
    if (!p || this.travelling) return;
    const tx = Math.floor(p.x / TILE), ty = Math.floor((p.y + 6) / TILE);
    const link = this.M.links?.[this.grid[ty]?.[tx]];
    if (!link) { this.lastSafe = { x: p.x, y: p.y }; return; }
    if (link.need && !this.state.flags[link.need]) {
      const now = this.time.now;
      if (!this.lockToast || now - this.lockToast > 2500) {
        this.lockToast = now;
        this.ui.toast(`🔒 ${MAPS[link.to].name}: ${BOSSES[link.need].name}을(를) 먼저 정화해야 봉인이 풀린다`, '#d2b4de');
        sfx('fail');
      }
      if (this.lastSafe) p.setPosition(this.lastSafe.x, this.lastSafe.y);
      p.setVelocity(0, 0);
      return;
    }
    this.travelling = true;
    sfx('dash');
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.time.delayedCall(230, () => { this.travelling = false; this.enterMap(link.to, link.at); });
  }

  openChest(o) {
    const s = this.state;
    s.flags[o.key] = true;
    o.setTexture('chest_open');
    o.kind = null;
    const pool = (this.M.enemies || ['slime']).map((e) => ENEMIES[e].drop[0]).concat(['herb', 'water', 'glowshroom']);
    const n = Phaser.Math.Between(2, 3);
    for (let i = 0; i < n; i++) this.dropItem(o.x, o.y + 6, Phaser.Utils.Array.GetRandom(pool));
    const gold = Phaser.Math.Between(15, 40) * (1 + ['field', 'd1', 'd2', 'd3'].indexOf(this.mapId));
    this.dropItem(o.x, o.y + 6, 'gold', gold);
    if (this.M.potionChest !== false && Math.random() < 0.5) this.dropItem(o.x, o.y + 6, 'hp_potion');
    this.fx.spawn('collect', o.x, o.y, { palette: ['#7d6608', '#f1c40f', '#ffffff'] });
    this.ui.toast('보물상자를 열었다!', '#f1c40f');
    sfx('level');
    this.saveNow(true);
  }

  interact() {
    const o = this.focus;
    if (!o) return;
    const s = this.state;
    sfx('ui');
    if (o.kind === 'chest') return this.openChest(o);
    if (o.kind === 'cauldron') this.ui.openCauldron();
    else if (o.kind === 'merchant') {
      const i = s.talk % MERCHANT_LINES.length;
      const [who, ...lines] = MERCHANT_LINES[i];
      const h = MERCHANT_HINTS[i];
      s.talk++;
      this.ui.dialog(who, lines, () => {
        if (h && hint(s, h, 1)) this.ui.toast(`도감에 힌트 추가: ${ITEMS[h].name}`, '#fff3a0');
        this.ui.openShop();
      });
    } else if (o.kind === 'bed') {
      const st = stats(s);
      s.hp = st.hp; s.mp = st.mp;
      this.fx.spawn('heal', this.player.x, this.player.y + 8);
      this.saveNow();
    } else if (o.kind === 'sign') {
      const [title, ...lines] = this.M.signs[o.idx] || ['표지판', '...'];
      this.ui.dialog(title, lines, () => {
        const h = SIGN_HINTS[`${this.mapId}:${o.idx}`];
        if (h && hint(s, h, 1)) this.ui.toast(`도감에 힌트 추가: ${ITEMS[h].name}`, '#fff3a0');
      });
    } else if (o.kind === 'gather') {
      if (o.used) return this.ui.toast('지금은 더 없다. 다시 들르면 자라 있겠지.', '#aaa');
      const n = Phaser.Math.Between(1, 2);
      addItem(s, o.item, n);
      o.used = true;
      o.setAlpha(0.35);
      this.fx.spawn('collect', o.x, o.y);
      this.ui.toast(`+ ${ITEMS[o.item].name} ×${n}`, ITEMS[o.item].color);
      sfx('pick');
    } else if (o.kind === 'link') {
      if (o.locked) return this.ui.toast('검은 봉인이 길을 막고 있다. 앞의 군주를 먼저 정화하자.', '#d2b4de');
      this.cameras.main.fadeOut(250, 0, 0, 0);
      this.time.delayedCall(260, () => this.enterMap(o.link.to, o.link.at));
    } else if (o.kind === 'puzzle') this.puzzle(o);
    else if (o.kind === 'rock') {
      if (removeItem(s, 'frost_potion')) {
        this.fx.spawn('frostNova', o.x, o.y + 6);
        this.ui.toast('바위가 얼어붙어 산산조각 났다!', '#a8e6ff');
        o.destroy();
        this.solvePuzzle();
      } else this.ui.dialog('뭉치', ['펄펄 끓는 바위야. 맨손으론 무리.', '근처에 뭔가 적혀 있던데... 차가운 재료들을 섞어 보자.']);
    } else if (o.kind === 'gate') this.ui.toast(this.mapId === 'd1' ? '꽃 세 송이에 순서대로 불을 밝혀야 열린다.' : '네 개의 빛 결정이 깨어나야 열린다.', '#d2b4de');
  }

  puzzle(o) {
    const s = this.state;
    const pz = this.M.puzzle;
    if (s.flags['puzzle_' + this.mapId]) return this.ui.toast('이미 깨어 있다.', '#aaa');
    if (pz.type === 'flowers') {
      this.flowerSeq = this.flowerSeq || [];
      const step = this.flowerSeq.length;
      if (pz.order[step] === o.idx) {
        this.flowerSeq.push(o.idx);
        o.setTint(0xffffaa);
        this.fx.spawn('smallBoom', o.x, o.y, { palette: ['#7b241c', '#e67e22', '#fff3a0'] });
        if (this.flowerSeq.length === pz.order.length) this.solvePuzzle();
      } else {
        this.flowerSeq = [];
        for (const f of this.puzzleParts) f.clearTint();
        this.fx.spawn('poof', o.x, o.y);
        this.ui.toast('불이 꺼졌다... 순서가 틀렸나 보다.', '#f5b7b1');
      }
    } else if (pz.type === 'crystals') {
      if (!(s.buffs.light > 0)) return this.ui.toast('너무 어두워서 결정의 홈이 보이지 않는다. (빛의 물약)', '#fff3a0');
      if (o.on) return;
      o.on = true;
      o.setTexture('crystal_on');
      this.fx.spawn('collect', o.x, o.y, { palette: ['#7d6608', '#f7dc6f', '#ffffff'] });
      if (this.puzzleParts.every((c) => c.on)) this.solvePuzzle();
    }
  }

  solvePuzzle() {
    const s = this.state;
    s.flags['puzzle_' + this.mapId] = true;
    for (const g of this.gates) { this.fx.spawn('poof', g.x, g.y); g.destroy(); }
    this.gates = [];
    this.shake(250, 0.008);
    sfx('level');
    const h = PUZZLE_HINTS[this.mapId];
    this.ui.toast('어딘가에서 봉인이 풀리는 소리가 났다!', '#2ad4c0');
    if (h && hint(s, h, 1)) this.ui.toast(`퍼즐 보상 — 도감 힌트: ${ITEMS[h].name}`, '#fff3a0');
    this.giveExp(10);
    this.saveNow(true);
  }

  // ================= UI 동작 =================
  useItem(id, quick = false) {
    const s = this.state;
    if (!id || !s.inv[id]) { if (quick) this.ui.toast('퀵슬롯 물약이 없다 (가방에서 지정)', '#aaa'); return; }
    const it = ITEMS[id];
    if (it.kind === 'equip') return this.equip(id);
    if (it.kind !== 'potion') return;
    const st = stats(s);
    removeItem(s, id);
    if (it.heal) s.hp = Math.min(st.hp, s.hp + it.heal);
    if (it.mana) s.mp = Math.min(st.mp, s.mp + it.mana);
    if (it.buff) s.buffs[it.buff] = it.dur;
    if (this.player) this.fx.spawn('heal', this.player.x, this.player.y + 8, it.buff ? { palette: ['#7d6608', it.color, '#ffffff'] } : {});
    this.ui.toast(`${it.name} 사용`, it.color);
    sfx('pick');
  }
  equip(id) {
    const s = this.state;
    const slot = ITEMS[id].slot;
    if (!removeItem(s, id)) return;
    if (s.equip[slot]) addItem(s, s.equip[slot]);
    s.equip[slot] = id;
    const st = stats(s);
    s.hp = Math.min(s.hp, st.hp); s.mp = Math.min(s.mp, st.mp);
    this.ui.toast(`${ITEMS[id].name} 장착`, ITEMS[id].color);
  }
  unequip(slot) {
    const s = this.state;
    if (!s.equip[slot]) return;
    addItem(s, s.equip[slot]);
    s.equip[slot] = null;
    const st = stats(s);
    s.hp = Math.min(s.hp, st.hp); s.mp = Math.min(s.mp, st.mp);
  }
  assignSlot(i, skill) {
    const s = this.state;
    if (i >= maxSlots(s)) return;
    if (skill && !s.skills.includes(skill)) return;
    const prev = s.slots.indexOf(skill);
    if (skill && prev >= 0) s.slots[prev] = s.slots[i];
    s.slots[i] = skill;
  }
  brew(pot) {
    const s = this.state;
    if (pot.length < 2) return;
    const need = {};
    for (const m of pot) need[m] = (need[m] || 0) + 1;
    for (const [m, n] of Object.entries(need)) if ((s.inv[m] || 0) < n) return;
    for (const [m, n] of Object.entries(need)) removeItem(s, m, n);
    const r = RECIPE_BY_KEY[recipeKey(pot)];
    if (!r) {
      addItem(s, 'sludge');
      sfx('fail');
      this.ui.toast('펑! ...수상한 찌꺼기가 나왔다.', '#8d8d6a');
      this.ui.dialog('뭉치', ['우웩. 이건 아니야.', '도감(B)의 힌트를 다시 봐. 상인이나 비석도 뭔가 알려 줄 거야.']);
      this.ui.close();
      return;
    }
    const first = (s.recipes[r.id] || 0) < 2;
    s.recipes[r.id] = 2;
    addItem(s, r.id);
    sfx('brew');
    if (this.player) this.fx.spawn('collect', this.player.x, this.player.y - 4, { palette: ['#0e6655', '#2ad4c0', '#ffffff'] });
    this.ui.toast(`${ITEMS[r.id].name} 연성 성공!${first ? ' (새 조합)' : ''}`, ITEMS[r.id].color);
    if (first) this.giveExp(8);
    if (!s.flags.firstBrew) {
      s.flags.firstBrew = true;
      this.ui.close();
      this.ui.dialog('뭉치', ['오, 제법인데? 그게 연금술이야.', '들판에 나가 몹을 잡으면 재료가 떨어져. 모르는 조합은 일단 섞어 봐.', '마을 아래 출구로 나가면 들판, 서쪽 끝에 이끼 동굴이 있어.'], () => this.refreshObjective());
    }
    this.saveNow(true);
  }
  buy(id) {
    const s = this.state, p = ITEMS[id].price;
    if (s.gold < p) return;
    s.gold -= p;
    addItem(s, id);
    sfx('pick');
  }
  sell(id) {
    const s = this.state;
    if (!removeItem(s, id)) return;
    s.gold += Math.max(1, Math.floor(ITEMS[id].price / 2));
    sfx('pick');
  }
  setSetting(k, v) {
    this.settings[k] = v;
    if (k === 'volume') setVolume(v);
    saveSettings(this.settings);
  }
  saveNow(silent = false) {
    if (!this.state) return;
    const ok = save(this.state);
    if (!silent) this.ui.toast(ok ? '저장했다' : '저장 실패 (브라우저 저장소를 쓸 수 없음)', ok ? '#2ad4c0' : '#f5b7b1');
  }
}
