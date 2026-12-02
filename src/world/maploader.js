// World 씬 믹스인: maploader
import Phaser from 'phaser';
import { TILE, MAPS, THEMES, BOSSES } from '../data.js';
import { sfx } from '../audio.js';
import { OBJ, pad } from './constants.js';

// 문자열 → 32비트 해시(FNV-1a)
const hashStr = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export const maploaderMethods = {

  /** 위험지형 프레임 교대. 카메라에 보이는 칸만 putTile 교체. dt 초 단위 */
  updateHazardTiles(dt) {
    const hz = this.hazard;
    if (!hz || !this.layer) return;
    hz.t += dt;
    if (hz.t < 0.5) return;
    hz.t = 0;
    hz.on = !hz.on;
    const to = hz.on ? hz.b : hz.a;
    const v = this.cameras.main.worldView;
    const x0 = Math.max(0, Math.floor(v.x / TILE) - 1), x1 = Math.min(this.map.width - 1, Math.ceil(v.right / TILE) + 1);
    const y0 = Math.max(0, Math.floor(v.y / TILE) - 1), y1 = Math.min(this.map.height - 1, Math.ceil(v.bottom / TILE) + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = this.layer.getTileAt(x, y);
      // 화면 밖이던 칸이 다른 프레임에 머물 수 있어 두 프레임 모두 목표 프레임으로 맞춘다
      if (t && (t.index === hz.a || t.index === hz.b) && t.index !== to) t.index = to;
    }
  },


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
    this.clearMap();
    const M = MAPS[id];
    const grid = pad(M.grid);
    const th = THEMES[M.theme];
    const s = this.state;
    s.map = id;
    this.mapId = id;
    this.M = M;
    this.grid = grid;
    // 변형 타일은 (맵 id 해시, x, y)로 결정 — 맵 크기·길이와 무관하게 늘 같은 무늬
    const seed = hashStr(id);
    const rnd = (x, y) => (Math.imul(seed ^ Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663), 2654435761) >>> 0) / 4294967296;
    const isWall = (c) => c === '#' || c === 'h' || c === 'U';
    const tileOf = (ch, x, y) => {
      const r = rnd(x, y);
      if (ch === '#' || ch === 'h' || ch === 'U') { // U = 건물 앵커: 그림은 Task 5, 지금은 집벽 타일
        const base = ch === '#' ? th.wall : th.house;
        // 자연스러운 경계: 아래 칸이 벽이 아니면 앞면(wall), 벽 덩어리 안쪽이면 윗면(wallTop)
        if (th.wallTop === th.wall) return base;
        if (ch !== '#') return base;
        if (isWall(grid[y + 1]?.[x] ?? '#')) return r < 0.2 && th.wallVar != null ? th.wallVar : th.wallTop;
        return th.wall;
      }
      if (ch === '~') return th.hazA;
      if (ch === ',') return th.pathVar != null && r < 0.2 ? th.pathVar : th.path;
      if (ch === '*') return th.star;
      if (ch === '=') return th.bridge;
      if (ch === '|') return th.fence;
      for (const [p, t] of th.vars) if (r < p) return t;
      return th.floor;
    };
    const data = grid.map((row, y) => [...row].map((ch, x) => tileOf(ch, x, y)));
    this.map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const ts = this.map.addTilesetImage(th.atlas, th.atlas, TILE, TILE, 0, 0);
    this.layer = this.map.createLayer(0, ts, 0, 0).setDepth(0);
    this.layer.setCollision(th.solid);
    // 위험지형 2프레임 교대(500ms): 보이는 영역만 갱신
    this.hazard = th.hazA !== th.hazB ? { a: th.hazA, b: th.hazB, t: 0, on: false } : null;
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
    this.placeMinis();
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
    // 처음 들어올 때 지점별 스포너 생성 + 초기 배치
    this.initSpawner(sx, sy);
    this.ui.setArea(M.name);
    this.ui.setMinimap(grid, true, !!M.world);
    this.setupAmbient();
    this.ui.bossBar(null);
    this.cameras.main.fadeIn(350, 0, 0, 0);
    this.fx.spawn('blinkOut', sx, sy, { palette: ['#1b4f72', '#2ad4c0', '#e8f8f5'] });
    this.saveNow(true);
    this.questEnterMap(id); // 네비 초기화·첫 방문 발자국·enter 이벤트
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
      // 마을↔지역 필드 출구(F/T/L/S)는 VARCO 포탈(32px) — 없으면 기존 화살표 표시로 대체. 던전 입구(1~3)는 소용돌이 포탈
      const townGate = !'123'.includes(ch);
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
