import Phaser from 'phaser';
import {
  TILE, VIEW_W, VIEW_H, MAPS, THEMES, ITEMS, SKILLS, ENEMIES, BOSSES, RECIPE_BY_KEY, recipeKey,
  MERCHANT_LINES, SLOT_LEVELS, MINI_SKILL, SKILL_SOURCES, MERCHANT_HINTS, SIGN_HINTS, BOSS_HINTS, PUZZLE_HINTS,
} from '../data.js';
import { newState, stats, addItem, removeItem, gainExp, hint, save, load, hasSave, loadSettings, saveSettings, maxSlots } from '../state.js';
import { buildArt, queueEmbedded } from '../art.js';
import { FxLayer } from '../fxlayer.js';
import { UI, setIconSource } from '../ui.js';
import { sfx, setVolume, unlockAudio } from '../audio.js';
import { installExtras } from './extras.js';

const SOLID = new Set(['#', 'h', '~']);
// 비석·쪽지(맵:표지판 번호) → 미션. tile = 목표 타일, find = 목표 오브젝트 종류, flag = 이미 쓰는 완료 기록
const MISSIONS = {
  'field:0': { tile: [30, 18], flag: 'mini_30_18' },        // 숲의 비석 → 늑대들이 지키는 길(흉터 늑대왕)
  'field:3': { tile: [11, 58], flag: 'crack_field_11_58' }, // 폐허 탑 비석 → 무너진 벽 너머 보물
  'd1:0': { find: 'puzzle', flag: 'puzzle_d1' },             // 이끼 낀 비석 → 꽃에 불 밝히기
  'd2:0': { find: 'rock', flag: 'puzzle_d2' },               // 광부의 경고문 → 달궈진 바위
  'd3:0': { find: 'puzzle', flag: 'puzzle_d3' },             // 무너진 제단 → 빛 결정 4개
};
const OBJ = new Set(['P', 'F', 'T', '1', '2', '3', 'C', 'M', 'B', 'N', 'W', 'H', 'E', 'K', 'X', 'R', 'G', 'b', 't', 'o', 'p', 'm', 'c', 'Q', 'x', 'V', 'e', 'g', 's', 'f', '4', '5', '6']);
const pad = (grid) => {
  const w = Math.max(...grid.map((r) => r.length));
  return grid.map((r) => r.padEnd(w, '#'));
};

export class World extends Phaser.Scene {
  constructor() { super('World'); }

  preload() { queueEmbedded(this); }

  create() {
    buildArt(this);
    setIconSource((k) => { try { return this.textures.exists(k) ? this.textures.getBase64(k) : ''; } catch { return ''; } });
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
    while (s.slots.length < 6) s.slots.push(null);
    this.tut = null;
    this.syncLevelSkills(false);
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
          { src: img('pl_down0'), x: 42, y: 62, s: 5, anim: 'bob' },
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

  /** 레벨에 맞는 해금 스킬 지급 */
  syncLevelSkills(announce) {
    const s = this.state;
    for (const [id, sk] of Object.entries(SKILLS)) if (sk.src === 'level' && s.lv >= sk.lv && !s.skills.includes(id)) this.grantSkill(id, announce ? '레벨 해금' : null);
  }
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
    for (const g of ['solids', 'objects', 'enemies', 'bullets', 'ebullets', 'drops', 'zones', 'traps', 'npcs']) if (this[g]) this[g].clear(true, true);
    if (this.player) { this.player.destroy(); this.player = null; this.pshadow.destroy(); }
    if (this.dark) { this.dark.destroy(); this.dark = null; }
    this.boss = null;
    this.arena = null;
    this.cutscene = false;
    if (this.ambient) { this.ambient.destroy(); this.ambient = null; }
    for (const t of this.traps?.getChildren() || []) t.area && t.area.destroy();
  }

  enterMap(id, at) {
    this.clearMission(); // 포탈로 다른 공간에 가면 미션 화살표 해제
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
      if (ch === '*') return th.altStar ?? th.alt;
      if (ch === '=') return 17;
      if (ch === '|') return 18;
      return rnd() < (th.altChance ?? 0.12) ? th.alt : th.floor;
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
      this.traps = this.add.group();
      this.npcs = this.add.group();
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
    if (M.enemies || M.world) for (const p of this.spawnPts) if (!M.world || Phaser.Math.Distance.Between(p.x, p.y, sx, sy) < 520) for (let i = 0; i < 2; i++) this.spawnEnemy(p.x + Phaser.Math.Between(-20, 20), p.y + Phaser.Math.Between(-20, 20));
    this.ui.setArea(M.name, this.objective());
    this.ui.setMinimap(grid, true, !!M.world);
    this.setupAmbient();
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
    if (this.placeExtra(ch, cx, cy, tx, ty)) return;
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
      // 마을↔들판 출구(F/T)는 VARCO 포탈(32px) — 없으면 기존 화살표 표시로 대체
      const townGate = (ch === 'F' || ch === 'T');
      const key = townGate ? (this.textures.exists('portal_town') ? 'portal_town' : 'exit') : locked ? 'portal_lock' : 'portal';
      const o = add(key, false, key === 'portal_town' ? cy : 1);
      o.kind = 'link'; o.link = link; o.locked = locked;
      if (key === 'portal_town') o.setOrigin(0.5, 0.75);
      if (key === 'exit') this.tweens.add({ targets: o, alpha: 0.4, yoyo: true, repeat: -1, duration: 700 });
    }
  }

  bob(o) { this.tweens.add({ targets: o, y: o.y - 1, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.easeInOut' }); }

  makePlayer(x, y) {
    this.pshadow = this.add.image(x, y + 10, 'shadow').setDepth(1);
    const p = this.physics.add.sprite(x, y, 'pl_down0');
    p.body.setSize(8, 6).setOffset(p.width / 2 - 4, p.height - 6);
    p.setCollideWorldBounds(true);
    p.face = 'down';
    p.dir = new Phaser.Math.Vector2(0, 1);
    p.inv = 0; p.dash = 0; p.atkCd = 0; p.anim = 0; p.castT = 0; p.hurtT = 0;
    this.player = p;
    this.cameras.main.startFollow(p, true, 0.15, 0.15);
  }

  // ================= 입력 =================
  onKey(ev) {
    if (!this.state) return;
    const k = ev.key.toLowerCase();
    if (this.ui.mode === 'cine' || this.ui.mode === 'fish' || this.fishing || this.cutscene) return;
    const ui = this.ui;
    if (ui.mode === 'dialog') {
      if (k === ' ' || k === 'enter' || k === 'control') ui.advance();
      return;
    }
    if (ui.mode === 'title' || ui.mode === 'end') return;
    if (k === 'escape') { if (ui.mode) ui.close(); else ui.open('system'); return; }
    if (k === 'm' && (ui.mode === null || ui.mode === 'win')) { if (ui.mode === 'win') ui.close(); else this.openMap(); return; }
    const tabs = { i: 'bag', e: 'profile', k: 'skills', u: 'codex' };
    if (tabs[k] && !ev.ctrlKey && (ui.mode === null || ui.mode === 'win')) { ui.toggle(tabs[k]); return; }
    if (ui.mode) return;
    const slot = ['a', 's', 'd', 'f', 'g', 'h'].indexOf(k);
    if (k === 'b') this.castSkill('recall');
    else if (k === ' ') this.interact();
    else if (k === 'delete' || k === 'end') this.useItem(this.state.quick, true);
    else if (slot >= 0) this.castSlot(slot);
  }
  openMap() { this.ui.worldMap(this.M.name, this.mapMarks(), this.player.x / TILE, this.player.y / TILE); }
  onUiClosed() { this.ui.hud(this.cool, true); }

  // ================= 미션 화살표 (화면에 "미션" 표시는 하지 않고 방향만 알려 준다) =================
  /** 비석·쪽지를 읽으면 그 내용(몬스터·장소)을 미션으로 받는다. 이미 끝낸 것이면 받지 않는다. */
  takeMission(key) {
    const m = MISSIONS[key];
    if (!m || this.state.flags[m.flag]) return;
    this.clearMission(); // 다른 미션을 받으면 이전 화살표 해제
    this.mission = { key, ...m };
    this.missionArrow = this.add.graphics().setDepth(1500).setAlpha(0.45);
    this.missionArrow.fillStyle(0xffffff, 1).lineStyle(1, 0x000000, 1);
    this.missionArrow.beginPath();
    this.missionArrow.moveTo(7, 0); this.missionArrow.lineTo(-4, -5); this.missionArrow.lineTo(-1, 0); this.missionArrow.lineTo(-4, 5);
    this.missionArrow.closePath(); this.missionArrow.fillPath(); this.missionArrow.strokePath();
  }

  clearMission() {
    this.mission = null;
    if (this.missionArrow) { this.missionArrow.destroy(); this.missionArrow = null; }
  }

  missionTarget() {
    const m = this.mission;
    if (m.tile) return { x: m.tile[0] * TILE + TILE / 2, y: m.tile[1] * TILE + TILE / 2 };
    const p = this.player;
    let best = null, bd = Infinity;
    for (const o of this.objects.getChildren()) {
      if (!o.active || o.kind !== m.find || o.on) continue;
      const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  updateMission() {
    if (!this.mission) return;
    if (this.state.flags[this.mission.flag]) return this.clearMission(); // 미션 수행 완료
    const t = this.missionTarget();
    const p = this.player;
    if (!t) return this.missionArrow.setVisible(false);
    const a = Phaser.Math.Angle.Between(p.x, p.y, t.x, t.y);
    const near = Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) < 28;
    this.missionArrow.setVisible(!near).setRotation(a).setPosition(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20);
  }

  /** 상호작용(대화·창·낚시)으로 멈춘 동안 화면을 반투명하게 어둡게, 끝나면 원래 밝기로 */
  setPauseDim(on) {
    if (this.pauseDimOn === on && this.pauseDim?.active) return;
    this.pauseDimOn = on;
    if (!this.pauseDim?.active) {
      const cam = this.cameras.main;
      this.pauseDim = this.add.rectangle(0, 0, cam.width, cam.height, 0x000000)
        .setOrigin(0).setScrollFactor(0).setDepth(2000).setAlpha(0);
    }
    this.tweens.killTweensOf(this.pauseDim);
    this.tweens.add({ targets: this.pauseDim, alpha: on ? 0.45 : 0, duration: on ? 180 : 140 });
  }

  // ================= 루프 =================
  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.fx.update(dt);
    if (!this.state || !this.player) return;
    if (this.cutscene) return;
    const s = this.state;
    const paused = this.ui.isBlocking() || this.fishing;
    this.setPauseDim(paused);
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
    this.updateBullets();
    this.updateTraps(dt);
    this.updateRecall(dt);
    this.updateDrops();
    this.updateAmbient(dt);
    this.spawnLoop(dt);
    this.nearby();
    this.updateMission();
    if (this.dark) {
      this.dark.setTexture(s.buffs.light > 0 ? 'dark_big' : 'dark_small');
      this.dark.setPosition(this.player.x, this.player.y);
    }
    this.pshadow.setPosition(this.player.x, this.player.y + 10);
    this.ui.hud(this.cool);
    if ((this.mmT = (this.mmT || 0) + dt) > 0.1) {
      this.mmT = 0;
      this.ui.drawMinimap(this.player.x / TILE, this.player.y / TILE, this.mapMarks());
      this.ui.setCoords(this.locationText());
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
  }

  // ================= 전투 =================
  nearestEnemy(x, y, range = 220) {
    let best = null, bd = range * range;
    for (const e of this.enemies.getChildren()) {
      if (!e.active || e.sealed) continue;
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

  /** 시전 방향으로 몸을 돌린다(시전 모션용) */
  faceToward(d) {
    const p = this.player;
    p.face = Math.abs(d.x) > Math.abs(d.y) ? 'side' : d.y < 0 ? 'up' : 'down';
    if (Math.abs(d.x) > 0.01) p.setFlipX(d.x < 0);
  }

  basicAttack(st) {
    const p = this.player;
    if (p.atkCd > 0 || this.M.safe) return;
    p.atkCd = 0.3;
    p.castT = 0.22;
    const d = this.aimDir();
    this.shoot('bolt', d, 240, st.atk, 0.9);
    this.morph(p, 1.12, 0.9, 70);
    sfx('shoot');
  }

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
  }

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
    }
  }

  killBullet(b) {
    if (!b.active) return;
    if (b.explode) this.blast(b.x, b.y, b.explode, b.dmg * 0.6, 0xff8c42, 'smallBoom');
    b.destroy();
  }

  bulletHit(b, e) {
    if (!b.active || !e.active) return;
    if (e.sealed) { this.sealedHit(e, b.x, b.y); b.destroy(); return; }
    if (b.hitSet && b.hitSet.has(e)) return;
    this.damageEnemy(e, b.dmg);
    if (b.slowOnHit && e.active) e.slow = b.slowOnHit;
    this.fx.spawn('hitSpark', b.x, b.y, { angle: Math.atan2(b.body.velocity.y, b.body.velocity.x) });
    if (b.pierce) { (b.hitSet = b.hitSet || new Set()).add(e); b.target = null; return; }
    this.killBullet(b);
  }

  /** 봉인된 보스에게 맞으면 튕겨 나간다 */
  sealedHit(e, x, y) {
    const now = this.time.now;
    if (!e.sealT || now - e.sealT > 1500) { e.sealT = now; this.floatText(e.x, e.y - 24, '봉인됨', '#c39bd3'); }
    this.fx.spawn('hitSpark', x, y, { palette: ['#4a235a', '#c39bd3', '#ffffff'] });
  }

  /** 판정 원과 같은 크기의 링을 그려 이펙트와 타격 범위를 일치시킨다 */
  ring(x, y, r, color, dur = 320, fill = 0.18) {
    const g = this.add.graphics().setDepth(860).setPosition(x, y);
    g.fillStyle(color, fill); g.fillCircle(0, 0, r);
    g.lineStyle(2, color, 0.95); g.strokeCircle(0, 0, r);
    g.setScale(0.2);
    this.tweens.add({ targets: g, scale: 1, duration: dur * 0.4, ease: 'Cubic.out' });
    this.tweens.add({ targets: g, alpha: 0, delay: dur * 0.4, duration: dur * 0.6, onComplete: () => g.destroy() });
    return g;
  }

  blast(x, y, r, dmg, color, fxName, onHit) {
    this.ring(x, y, r, color);
    if (fxName) this.fx.spawn(fxName, x, y + 4);
    this.aoe(x, y, r, dmg, onHit);
    this.breakCracks(x, y, r);
    sfx('boom');
  }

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
  }

  castSlot(i) {
    const s = this.state;
    if (i >= maxSlots(s)) return this.ui.toast(`Lv${SLOT_LEVELS[i]}에 열리는 슬롯이다`, '#aaa');
    const id = s.slots[i];
    if (!id) return this.ui.toast('빈 슬롯이다. K에서 스킬을 지정하자', '#aaa');
    this.castSkill(id);
  }

  /** 스킬 시전 — 데이터(SKILLS)의 type·필드만으로 동작이 정해진다 */
  castSkill(id) {
    const s = this.state, sk = SKILLS[id], p = this.player;
    if (!sk || !p) return;
    if (this.cool[id] > 0) return;
    if (s.mp < sk.mp) return this.ui.toast('마력이 부족하다', '#85c1e9');
    if (this.M.safe && !['wind', 'heal_mist', 'sprint', 'recall'].includes(id)) return this.ui.toast('마을에서는 마법을 아끼자', '#aaa');
    const st = stats(s);
    const dmg = st.atk * sk.mult;
    if (sk.type === 'auto') {
      const t = this.nearestEnemy(p.x, p.y, sk.range);
      if (!t) return this.ui.toast('사거리 안에 대상이 없다', '#aaa');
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
          const b = this.shoot(id === 'ice_shard' ? 'bolt' : 'ember', new Phaser.Math.Vector2(Math.cos(a), Math.sin(a)), sk.speed || 200, st.atk, sk.mult, { explode: sk.radius || 0, life: 1.6, target: t });
          b.slowOnHit = sk.slow || 0; b.pierce = !!sk.pierce;
          if (id === 'ice_shard') b.setTint(0x7fc8ff).setScale(1.4, 0.8);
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
        if (sk.buff === 'shield') s.shieldHp = 60;
        this.ring(p.x, p.y, 22, Phaser.Display.Color.HexStringToColor(sk.color).color, 600, 0.2);
        this.fx.spawn('heal', p.x, p.y + 8, { palette: ['#1b2631', sk.color, '#ffffff'] });
        this.ui.toast(`${sk.name}! (${sk.dur}초)`, sk.color);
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
      const tex = { brazier: 'brazier', golem: 'mudgolem', spirit: 'ghost', lava: 'totem' }[id] || 'rune';
      const z = this.add.image(x, y + 4, this.textures.exists(tex) ? tex : 'totem').setDepth(4);
      z.kind = 'totem'; z.skill = id; z.sk = sk; z.dmg = dmg; z.life = sk.dur; z.tick = 0; z.atk = st.atk;
      if (id === 'spirit') z.setAlpha(0.8).setTint(0xbfc9ff);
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
  }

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
  }

  applyStatus(e, sk) {
    if (!e.active) return;
    if (sk.slow) e.slow = sk.slow;
    if (sk.status === 'poison') e.poison = 4;
    if (sk.status === 'slow') e.slow = 3;
    if (sk.status === 'stun') { e.stun = 1.2; this.floatText(e.x, e.y - 10, '기절', '#f7dc6f'); }
    if (sk.status === 'gold' && !e.isBoss) this.dropItem(e.x, e.y, 'gold', Phaser.Math.Between(3, 9));
  }

  /** 마을 귀환: 집중 시간 동안 움직이거나 맞으면 취소 */
  startRecall(id, sk) {
    if (this.M.safe) return this.ui.toast('이미 마을이다', '#aaa');
    if (this.boss && this.boss.awake && this.boss.active) return this.ui.toast('보스의 기운이 귀환을 막는다!', '#ff8a8a');
    if (this.recalling) return;
    const p = this.player;
    this.recalling = { t: sk.channel, x: p.x, y: p.y, hp: this.state.hp };
    this.ui.castBar('마을 귀환', sk.channel);
    this.recallFx = this.ring(p.x, p.y, 18, 0x5dade2, sk.channel * 1000, 0.25);
    sfx('dash');
  }
  updateRecall(dt) {
    const r = this.recalling;
    if (!r) return;
    const p = this.player;
    if (Phaser.Math.Distance.Between(p.x, p.y, r.x, r.y) > 4 || this.state.hp < r.hp) {
      this.recalling = null; this.ui.castBar(null); this.ui.toast('귀환이 취소됐다', '#aaa');
      return;
    }
    r.t -= dt;
    if (r.t <= 0) {
      this.recalling = null; this.ui.castBar(null);
      this.cool.recall = SKILLS.recall.cd;
      this.fx.spawn('blinkOut', p.x, p.y, { palette: ['#1b4f72', '#5dade2', '#ffffff'] });
      this.cameras.main.fadeOut(300, 255, 255, 255);
      this.time.delayedCall(320, () => this.enterMap('town', 'P'));
    }
  }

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
              if (m.skill === 'spirit') b.setTint(0xbfc9ff);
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
  }

  /** 스쿼시·스트레치(모션 모핑) */
  morph(o, sx, sy, ms) {
    if (!o || !o.active || o.morphing) return;
    o.morphing = true;
    const b = o.baseScale || 1;
    this.tweens.add({ targets: o, scaleX: b * sx, scaleY: b * sy, duration: ms, yoyo: true, ease: 'Quad.out', onComplete: () => { o.morphing = false; o.setScale(b); } });
  }

  shake(ms, k) { if (this.settings.shake) this.cameras.main.shake(ms, k); }

  floatText(x, y, text, color = '#ffffff') {
    if (!this.settings.dmgNumbers) return;
    // 같은 자리에 겹치지 않게 좌우로 흩뿌리고, 떠오르며 바깥쪽으로 조금 더 벌어짐
    this._ftSide = (this._ftSide || 1) * -1;
    const dx = this._ftSide * Phaser.Math.Between(2, 7);
    const t = this.add.text(x + dx, y - 8, text, { fontFamily: 'monospace', fontSize: '8px', color, stroke: '#000', strokeThickness: 2, resolution: 3, letterSpacing: 1 }).setOrigin(0.5).setDepth(950);
    this.tweens.add({ targets: t, x: x + dx * 1.3, y: y - 22, alpha: 0, duration: 600, onComplete: () => t.destroy() });
  }

  // ================= 적 =================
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
  }

  spawnLoop(dt) {
    const M = this.M;
    if ((!M.enemies && !M.world) || !this.spawnPts.length) return;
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
    this.time.delayedCall(60, () => { if (!e.active) return; if (e.eliteTint) e.setTint(e.eliteTint); else if (e.sealed) e.setTint(0x6a5a8a); else e.clearTint(); });
    if (!e.isBoss) this.morph(e, 1.25, 0.75, 60);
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
      this.ui.toast(`필드 보스 ${def.name} 처치!`, '#f1c40f');
      if (MINI_SKILL[e.type]) this.grantSkill(MINI_SKILL[e.type], def.name + ' 전리품');
    }
    e.destroy();
    this.giveExp(def.exp * (e.elite ? 4 : 1));
    s.kills = (s.kills || 0) + 1;
  }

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
    b.t = 0; b.phase = 'idle'; b.awake = false; b.slow = 0; b.poison = 0; b.home = { x, y }; b.wave = 0;
    // 퍼즐을 풀기 전에는 봉인: 무적·무인식·이동 불가
    b.sealed = !this.state.flags['puzzle_' + this.mapId];
    if (b.sealed) b.setTint(0x6a5a8a).setAlpha(0.75);
    this.boss = b;
    this.arena = this.floodArena(Math.floor(x / TILE), Math.floor(y / TILE));
  }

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
  }
  inArena(x, y) { return this.arena && this.arena.has(Math.floor(x / TILE) + ',' + Math.floor(y / TILE)); }

  unsealBoss() {
    const b = this.boss;
    if (!b || !b.active || !b.sealed) return;
    b.sealed = false;
    b.clearTint().setAlpha(1);
    this.fx.spawn('darkBoom', b.x, b.y);
    this.ui.toast(`${b.def.name}의 봉인이 풀렸다. 기척이 느껴진다...`, '#ff6b6b');
  }

  /** 첫 등장 연출: 레터박스 + 카메라가 보스에게 다가갔다가 돌아온다 */
  bossIntro(b) {
    const s = this.state, key = 'intro_' + b.bossId;
    const cam = this.cameras.main;
    this.ui.bossBar(b.def.name, 1);
    if (s.flags[key]) { this.ui.toast(`${b.def.name} 등장!`, '#ff6b6b'); this.shake(300, 0.01); return; }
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
  }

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
    if (!this.inArena(b.x, b.y)) { b.setPosition(b.lastX ?? b.home.x, b.lastY ?? b.home.y); b.setVelocity(0, 0); if (b.phase === 'charge') b.phase = 'stun'; }
    b.lastX = b.x; b.lastY = b.y;
    if (!playerIn) { this.physics.moveTo(b, b.home.x, b.home.y, b.def.spd); return; }
    // 숨쉬기(모핑)
    if (!b.morphing) b.setScale(1 + Math.sin(this.time.now / 260) * 0.03, 1 - Math.sin(this.time.now / 260) * 0.03);
    // 보스전 증원: 8초마다 방 안에 잡몹 무리
    b.wave += dt;
    if (b.wave > 8) {
      b.wave = 0;
      const pool = this.M.enemies;
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 40;
        const x = b.home.x + Math.cos(a) * r, y = b.home.y + Math.sin(a) * r;
        if (this.inArena(x, y)) { const e = this.spawnEnemy(x, y, Phaser.Utils.Array.GetRandom(pool)); if (e) this.fx.spawn('poof', x, y); }
      }
    }

    b.setDepth(b.y + 10);
    b.slow = Math.max(0, b.slow - dt);
    if (b.stun > 0) { b.stun -= dt * 2; b.setVelocity(0, 0); if (b.stun <= 0) b.clearTint(); return; }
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
    const lines = [`${def.name}을(를) 정화했다!`, `마법서 페이지를 되찾았다: 「${sk.name}」 — ${sk.desc}`, `${ITEMS[def.drop].name}을(를) 얻었다. 마법서 여백에 새 조합 힌트가 적혀 있다. (U 도감)`];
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
    }[best.kind] || best?.label;
    // 솥·꽃(퍼즐 꽃·들풀)·NPC는 오브젝트 옆 팝업 + 흰 테두리, 나머지는 기존 하단 안내
    if (best && this.isHighlightable(best)) {
      this.ui.prompt(null);
      this.showHighlight(best, label);
    } else {
      this.hideHighlight();
      this.ui.prompt(label || (this.state.inv.rod && this.nearWater() ? '낚시하기' : null));
    }
  }

  isHighlightable(o) {
    if (o.kind === 'cauldron' || o.kind === 'npc' || o.kind === 'merchant') return true;
    if (o.kind === 'puzzle' && String(o.texture.key).startsWith('flower')) return true;
    if (o.kind === 'gather' && o.item === 'herb') return true;
    return false;
  }

  /** 가까운 오브젝트 주위 흰 테두리(1px 4방향 실루엣) + 오른쪽 팝업. 거리(22px)를 벗어나면 nearby()가 해제한다. */
  showHighlight(o, label) {
    const h = this.hl;
    const alive = h && h.parts.every((p) => p.active) && h.pop.active;
    if (!alive || h.target !== o || h.texKey !== o.texture.key) {
      this.hideHighlight();
      const parts = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) =>
        this.add.image(0, 0, o.texture.key, o.frame.name).setTintFill(0xffffff).setData('d', [dx, dy]));
      const pop = this.add.text(0, 0, '', {
        fontFamily: '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif', fontSize: '9px', fontStyle: 'bold', color: '#ffffff',
        backgroundColor: 'rgba(12,10,22,0.88)', padding: { x: 4, y: 2 }, resolution: 6,
      }).setOrigin(0, 0.5).setDepth(960);
      this.hl = { target: o, texKey: o.texture.key, parts, pop };
    }
    const { parts, pop } = this.hl;
    for (const p of parts) {
      const [dx, dy] = p.getData('d');
      p.setPosition(o.x + dx, o.y + dy).setOrigin(o.originX, o.originY).setScale(o.scaleX, o.scaleY)
        .setFlipX(o.flipX).setDepth(o.depth - 0.01).setAlpha(o.alpha);
    }
    const text = `[Space] ${label || '상호작용'}`;
    if (pop.text !== text) pop.setText(text);
    const right = o.x + o.displayWidth * (1 - o.originX) + 4;
    const cy = o.y - o.displayHeight * (o.originY - 0.5);
    // 화면 오른쪽을 넘으면 왼쪽에 띄운다
    const cam = this.cameras.main;
    if (right + pop.width > cam.worldView.right) pop.setOrigin(1, 0.5).setPosition(o.x - o.displayWidth * o.originX - 4, cy);
    else pop.setOrigin(0, 0.5).setPosition(right, cy);
  }

  hideHighlight() {
    if (!this.hl) return;
    for (const p of this.hl.parts) p.destroy();
    this.hl.pop.destroy();
    this.hl = null;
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
    if (o.key === 'chest_field_11_60') this.grantSkill('rune_circle', '옛 연금술사의 보물');
    sfx('level');
    this.saveNow(true);
  }

  interact() {
    const o = this.focus;
    if (!o) { if (this.nearWater()) this.startFish(); return; }
    const s = this.state;
    sfx('ui');
    if (o.kind === 'chest') return this.openChest(o);
    if (o.kind === 'npc') return this.npcTalk(o);
    if (o.kind === 'cage') return this.freeCage(o);
    if (o.kind === 'crack') return this.ui.toast('금이 간 벽이다. 강한 폭발이라면...', '#f7dc6f');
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
      this.takeMission(`${this.mapId}:${o.idx}`);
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
    this.unsealBoss();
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
    if (it.exp) this.giveExp(it.exp);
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
      this.ui.dialog('뭉치', ['우웩. 이건 아니야.', '도감(U)의 힌트를 다시 봐. 상인이나 비석도 뭔가 알려 줄 거야.']);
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

installExtras(World);
