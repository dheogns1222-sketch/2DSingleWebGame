// World 씬 믹스인: maploader
import { resolveStart } from './startpos.js';
import Phaser from 'phaser';
import { TILE, MAPS, THEMES, BOSSES } from '../data.js';
import { sfx, setRegion } from '../audio.js';
import { OBJ, pad } from './constants.js';
import { makeTileOf } from './tilepick.js';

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
    this.env?.stop(true); // 맵이 바뀌면 보스 환경 연출 즉시 해제
    if (this.colliders) { this.colliders.forEach((c) => c.destroy()); this.colliders = null; }
    if (this.layer) { this.layer.destroy(); this.map.destroy(); this.layer = null; }
    for (const t of this.traps?.getChildren() || []) t.area && t.area.destroy(); // clear 전에 영역부터 파괴
    for (const g of ['solids', 'objects', 'enemies', 'bullets', 'ebullets', 'drops', 'zones', 'traps', 'npcs']) if (this[g]) this[g].clear(true, true);
    if (this.player) { this.player.destroy(); this.player = null; this.pshadow.destroy(); }
    if (this.dark) { this.dark.destroy(); this.dark = null; }
    this.boss = null;
    this.arena = null;
    this.cutscene = false;
    for (const em of this.ambients || []) em.destroy();
    this.ambients = [];
    this.clearDecor();
    for (const im of this.cornerImgs || []) im.destroy();
    this.cornerImgs = [];
  },

  /** 흙길↔풀밭 경계의 바깥 모서리를 둥글게: 모서리 칸에 이웃 바닥 타일의 1/4 원 조각을 덮는다(시각 전용, 충돌 무관) */
  softCorners(grid, th) {
    if (th.atlas === 'tiles') return; // legacy 던전 테마는 길·바닥이 같은 타일
    const R = 5; // 모서리 반지름(px)
    const kind = (ch) => (ch === ',' ? 'p' : ch == null || '#hU~=|'.includes(ch) ? null : 'f');
    const pieceKey = (tile, cx, cy) => {
      const key = `${th.atlas}_rc${tile}_${cx}${cy}`;
      if (this.textures.exists(key)) return key;
      const ct = this.textures.createCanvas(key, TILE, TILE);
      ct.context.drawImage(this.textures.get(th.atlas).getSourceImage(), tile * TILE, 0, TILE, TILE, 0, 0, TILE, TILE);
      const img = ct.context.getImageData(0, 0, TILE, TILE);
      // (cx,cy) 모서리 쪽 R×R 안에서 원 바깥만 남긴다
      const ox = cx ? TILE - R : R, oy = cy ? TILE - R : R;
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const inCorner = (cx ? x >= TILE - R : x < R) && (cy ? y >= TILE - R : y < R);
        const outside = (x + 0.5 - ox) ** 2 + (y + 0.5 - oy) ** 2 > R * R;
        if (!(inCorner && outside)) img.data[(y * TILE + x) * 4 + 3] = 0;
      }
      ct.context.putImageData(img, 0, 0);
      ct.refresh();
      return key;
    };
    grid.forEach((row, y) => [...row].forEach((ch, x) => {
      const k = kind(ch);
      if (!k) return;
      for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const dx = cx ? 1 : -1, dy = cy ? 1 : -1;
        const a = kind(grid[y]?.[x + dx]), b = kind(grid[y + dy]?.[x]), d = kind(grid[y + dy]?.[x + dx]);
        if (!a || a === k || a !== b || a !== d) continue; // 세 이웃이 모두 다른 같은 종류일 때만
        const tile = a === 'p' ? th.path : th.floor;
        this.cornerImgs.push(this.add.image(x * TILE, y * TILE, pieceKey(tile, cx, cy)).setOrigin(0).setDepth(0.5));
      }
    }));
  },

  enterMap(id, at) {
    if (!this.state) return; // 타이틀로 나간 뒤 늦게 도착한 이동 예약(출구·귀환 지연 호출)은 무시
    this.clearMap();
    const M = MAPS[id];
    const grid = pad(M.grid);
    const th = THEMES[M.theme];
    const s = this.state;
    s.map = id;
    setRegion(id); // 지역 음악·앰비언스 크로스페이드
    this.mapId = id;
    this.M = M;
    this.grid = grid;
    // 변형 타일은 (맵 id 해시, x, y)로 결정 — 저주파 노이즈로 덩어리지게 (src/world/tilepick.js)
    const tileOf = makeTileOf(grid, th, id);
    const data = grid.map((row, y) => [...row].map((ch, x) => tileOf(ch, x, y)));
    this.map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const ts = this.map.addTilesetImage(th.atlas, th.atlas, TILE, TILE, 0, 0);
    this.layer = this.map.createLayer(0, ts, 0, 0).setDepth(0);
    this.layer.setCollision(th.solid);
    this.softCorners(grid, th);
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
    const signIdx = { n: 0 };
    grid.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (!OBJ.has(ch)) return;
        const cx = x * TILE + 8, cy = y * TILE + 8;
        this.placeObject(ch, cx, cy, x, y, signIdx);
      }),
    );
    this.placeBuildings(th); // 마을 건물·이름표
    this.placeMinis();
    if (!M.world && !M.safe) this.placeSpring(grid);
    // at 불일치(벽 안 시작 방지): 'P' → 링크 문자 → 첫 걸을 수 있는 칸 순으로 폴백
    const rs = resolveStart(grid, at, M.links) || { tx: 4, ty: 4, ch: 'P' };
    const start = { x: rs.tx * TILE + 8, y: rs.ty * TILE + 8, ch: rs.ch };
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
    this.showAreaTitle();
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
    if (ch === 'C') { const big = this.makeBigCauldron(cx, cy); const o = big || add('cauldron'); o.kind = 'cauldron'; if (!big) this.bob(o); }
    else if (ch === 'M') { const o = add('merchant'); o.kind = 'merchant'; this.bob(o); }
    else if (ch === 'B') { const o = add('bed'); o.kind = 'bed'; }
    else if (ch === 'N') { const o = add('sign'); o.kind = 'sign'; o.idx = signIdx.n++; }
    else if (ch === 'W') { const o = add('water_node'); o.kind = 'gather'; o.item = 'water'; }
    else if (ch === 'H') { const o = add('herb_node', false, 1); o.kind = 'gather'; o.item = 'herb'; }
    else if (ch === 'E') this.spawnPts.push({ x: cx, y: cy });
    else if (ch === 'b') { if (!this.placeDecorChar(cx, cy, tx, ty)) add('deco_' + (this.M.theme === 'town' ? 'field' : this.M.theme)); }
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
      const o = add(pz.type === 'flowers' ? (pz.tex || 'flower' + i) : done ? 'crystal_on' : 'crystal');
      o.kind = 'puzzle'; o.idx = i; o.on = !!done;
      if (pz.type === 'flowers' && done) o.setTint(0xffffaa);
      this.puzzleParts.push(o);
    } else if (ch === 'R') {
      if (!s.flags['puzzle_' + id]) { const o = add('rock'); o.kind = 'rock'; }
    } else if (ch === 'G' && !link) {
      if (!s.flags['puzzle_' + id]) { const o = add('gate'); o.kind = 'gate'; this.gates.push(o); }
    } else if (link) {
      const locked = link.need && !s.flags[link.need];
      // 마을↔지역 필드 출구(F/T/L/S)는 VARCO 포탈(32px). 던전 입구(1~3)는 같은 포탈을 던전 색으로 바꾼 gate_d1~3(잠기면 gate_lock)
      // 둘 다 바닥 기준(origin 0.5,0.75)·발밑 깊이로 고정 — 없으면 예전 표시로 대체
      const dun = '123'.includes(ch), open = dun ? 'gate_d' + ch : 'portal_town';
      const key = dun ? (this.textures.exists(open) ? (locked ? 'gate_lock' : open) : locked ? 'portal_lock' : 'portal')
        : this.textures.exists('portal_town') ? 'portal_town' : 'exit';
      const big = key.startsWith('gate_') || key === 'portal_town';
      const o = add(key, false, big ? cy : 1);
      o.kind = 'link'; o.link = link; o.locked = locked; o.openKey = dun && this.textures.exists(open) ? open : 'portal';
      if (big) o.setOrigin(0.5, 0.75);
      this.swirlPortal(o, key);
      if (key === 'exit') this.tweens.add({ targets: o, alpha: 0.4, yoyo: true, repeat: -1, duration: 700 });
    }
  },

  bob(o) { this.tweens.add({ targets: o, y: o.y - 1, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.easeInOut' }); },

  /** C-3 마력 샘: 던전 층마다 입구(F/P)에서 3~4칸 떨어진 빈 바닥에 하나 */
  placeSpring(grid) {
    let st = null;
    grid.forEach((r, y) => [...r].forEach((c, x) => { if (!st && (c === 'F' || c === 'P')) st = [x, y]; }));
    if (!st) return;
    const seen = new Map([[st.join(), 0]]), q = [st];
    let pick = null;
    while (q.length && !pick) {
      const [x, y] = q.shift(), d = seen.get(x + ',' + y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, c = grid[ny]?.[nx], k = nx + ',' + ny;
        if (!c || seen.has(k) || !'.,*='.includes(c)) continue;
        seen.set(k, d + 1); q.push([nx, ny]);
        if (d + 1 >= 3 && !pick) pick = [nx, ny];
      }
    }
    if (!pick) return;
    const o = this.add.image(pick[0] * TILE + 8, pick[1] * TILE + 6, this.textures.exists('well') ? 'well' : 'crystal').setTint(0x5ee6d0).setDepth(pick[1] * TILE + 8);
    o.kind = 'spring'; o.label = '마력 샘 마시기';
    if ((this.springT?.[this.mapId] || 0) > this.time.now) o.setAlpha(0.45);
    this.objects.add(o);
  },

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
