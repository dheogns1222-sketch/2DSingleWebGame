// World 씬 믹스인: maploader
import Phaser from 'phaser';
import { TILE, MAPS, THEMES, BOSSES } from '../data.js';
import { sfx } from '../audio.js';
import { OBJ, pad } from './constants.js';

export const maploaderMethods = {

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
  },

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
  },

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
  },

  bob(o) { this.tweens.add({ targets: o, y: o.y - 1, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.easeInOut' }); },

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
  },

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
  },
};
