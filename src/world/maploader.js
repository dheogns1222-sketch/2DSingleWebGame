// World 씬 믹스인: maploader
import { resolveStart } from './startpos.js';
import { dmgClear } from './dmgtext.js';
import Phaser from 'phaser';
import { TILE, MAPS, THEMES, BOSSES } from '../data.js';
import { sfx, setRegion } from '../audio.js';
import { OBJ, pad } from './constants.js';
import { makeTileOf, hashStr } from './tilepick.js';
import { autotile } from './autotile.js';
import { buildLiquidMask, createLiquidLayer } from './liquids.js';
import { isDarkMap, linkSealed, migrateCathedral } from '../sim/storyFlow.js';
import { seqOf, slotSymbol } from '../sim/puzzle.js';
import { buildSeal, symbolTex } from './sealdevice.js';
import { darkGlowRings, DARK_GLOW_DOT } from '../sim/pixelMotion.js';

export const maploaderMethods = {

  /** 위험지형 연출: 바탕 타일은 정지, 물결·기포·거품은 액체 연출 층(src/world/liquids.js)이 보이는 칸만 10Hz로 그린다. dt 초 단위 */
  updateHazardTiles(dt) {
    this.liquids?.update(dt);
  },


  clearMap() {
    this.mapEpoch = (this.mapEpoch || 0) + 1; // 이전 맵에서 예약된 스킬 후속타·이펙트 무효화
    if (this.fx) this.fx.clear();
    dmgClear(this);
    this.env?.stop(true); // 맵이 바뀌면 보스 환경 연출 즉시 해제
    if (this.colliders) { this.colliders.forEach((c) => c.destroy()); this.colliders = null; }
    if (this.layer) { this.layer.destroy(); this.map.destroy(); this.layer = null; }
    this.liquids?.destroy(); this.liquids = null;
    for (const t of this.traps?.getChildren() || []) t.area && t.area.destroy(); // clear 전에 영역부터 파괴
    for (const g of ['solids', 'objects', 'enemies', 'bullets', 'ebullets', 'drops', 'zones', 'traps', 'npcs']) if (this[g]) this[g].clear(true, true);
    if (this.player) { this.player.destroy(); this.player = null; this.pshadow.destroy(); }
    if (this.dark) { this.dark.destroy(); this.dark = null; }
    for (const l of this.darkLights || []) l.destroy(); this.darkLights = [];
    this.endBlind?.(); // 그림자 사제 시야 제한(boss.js) 잔여물
    this.torchParts = []; this.dimTorches = [];
    this.boss = null;
    this.arena = null;
    this.cutscene = false;
    for (const em of this.ambients || []) em.destroy();
    this.ambients = [];
    this.clearDecor();
    for (const im of this.cornerImgs || []) im.destroy();
    this.cornerImgs = [];
  },

  /**
   * 지형 전환(오토타일): 경계 칸마다 이웃 재질이 둥글게 번진 타일을 새로 그려 맵 전용 아틀라스(원본 아틀라스 + 덧붙인 칸)를 만든다.
   * 원본 칸 번호는 그대로(충돌·위험지형 애니·건물 바닥 교체 호환), 새 칸은 원본 칸 수 뒤에 붙는다. 맵별 1회 계산 후 캐시.
   */
  buildMapAtlas(id, grid, th, data) {
    this.autoCache ??= {};
    const src = this.textures.get(th.atlas).getSourceImage();
    const cols = src.width / TILE, baseN = cols * (src.height / TILE), key = 'tiles_auto_' + id;
    let c = this.autoCache[id];
    if (!c || !this.textures.exists(key)) {
      const cv = document.createElement('canvas');
      cv.width = src.width; cv.height = src.height;
      const cx = cv.getContext('2d');
      cx.drawImage(src, 0, 0);
      const img = cx.getImageData(0, 0, src.width, src.height);
      const res = autotile({ grid, data, th, seed: hashStr(id), img });
      const extra = Math.ceil(res.uniq.length / cols);
      if (this.textures.exists(key)) this.textures.remove(key);
      const ct = this.textures.createCanvas(key, src.width, src.height + extra * TILE);
      ct.context.drawImage(src, 0, 0);
      if (extra) {
        const out = ct.context.createImageData(src.width, extra * TILE);
        res.uniq.forEach((buf, u) => {
          const ox = (u % cols) * TILE, oy = Math.floor(u / cols) * TILE;
          for (let y = 0; y < TILE; y++) out.data.set(buf.subarray(y * TILE * 4, (y + 1) * TILE * 4), ((oy + y) * src.width + ox) * 4);
        });
        ct.context.putImageData(out, 0, src.height);
      }
      ct.refresh();
      c = this.autoCache[id] = { key, baseN, cells: res.cells, liq: buildLiquidMask(grid, res.cells) }; // liq = 액체 픽셀 마스크(물가 거리)
    }
    const solid = new Set(th.solid);
    for (const cell of c.cells) {
      data[cell.y][cell.x] = c.baseN + cell.u;
      if (solid.has(cell.base)) solid.add(c.baseN + cell.u);
    }
    return { key: c.key, solid: [...solid], liq: c.liq };
  },

  enterMap(id, at) {
    if (!this.state) return; // 타이틀로 나간 뒤 늦게 도착한 이동 예약(출구·귀환 지연 호출)은 무시
    this.clearMap();
    const M = MAPS[id];
    const grid = pad(M.grid);
    const th = THEMES[M.theme];
    const s = this.state;
    migrateCathedral(s); // 요청 6 구 세이브 이관: d3 이후 진행이면 성당 횃불 완료로 간주(멱등)
    s.map = id;
    setRegion(id); // 지역 음악·앰비언스 크로스페이드
    this.mapId = id;
    this.M = M;
    this.grid = grid;
    // 변형 타일은 (맵 id 해시, x, y)로 결정 — 저주파 노이즈로 덩어리지게 (src/world/tilepick.js)
    // 2행(변형 칸)이 없는 자리표시 아틀라스면 변형 목록을 끈다
    const th2 = this.textures.get(th.atlas).getSourceImage().height >= TILE * 2 ? th
      : { ...th, floorVars: null, floorDetail: null, pathVars: null, pathDetail: null, wallTopVars: null, wallTop: th.wallTop > 18 ? th.wall : th.wallTop };
    const tileOf = makeTileOf(grid, th2, id);
    const data = grid.map((row, y) => [...row].map((ch, x) => tileOf(ch, x, y)));
    const at2 = this.buildMapAtlas(id, grid, th2, data); // 지형 전환 칸으로 data를 덮어쓴다
    this.map = this.make.tilemap({ data, tileWidth: TILE, tileHeight: TILE });
    const ts = this.map.addTilesetImage(at2.key, at2.key, TILE, TILE, 0, 0);
    this.layer = this.map.createLayer(0, ts, 0, 0).setDepth(0);
    this.layer.setCollision(at2.solid);
    // 위험지형 연출 층(물·용암·늪): 타일 바로 위 깊이 0.5, 보이는 칸만 갱신. 충돌·피해 판정은 타일 그대로
    this.liquids = createLiquidLayer(this, at2.liq, M.theme);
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
    this.placeTorches(); // 요청 6: 성당 지구 예배실 화로
    buildSeal(this); // 퍼즐방 봉인 문장 + 보스방 봉인문 문장(퍼즐 파츠·봉인문 배치 뒤)
    this.placeBuildings(th); // 마을 건물·이름표
    this.scatterDecor(); // 빈 평지 바닥 장식(충돌 없음)
    this.placeSetPieces(); // 지역 랜드마크·소품 묶음·다리 난간(src/world/setpieces.js)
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
      A.collider(this.bullets, this.solids, (b) => this.killBullet(b), (b) => !b.pierce), // 관통탄(용오름 등)은 표지판·소품에 닿아도 계속 굴러감(I-51). 벽 타일(layer)에서는 사라짐
      A.collider(this.ebullets, this.layer, (b) => b.destroy()),
      A.overlap(this.bullets, this.enemies, (b, e) => this.bulletHit(b, e)),
      A.overlap(this.player, this.enemies, (p, e) => this.hurtPlayer(e.def.dmg, e)),
      A.overlap(this.player, this.ebullets, (p, b) => { this.hurtPlayer(b.dmg, b); b.destroy(); }),
      A.overlap(this.player, this.drops, (p, d) => this.pickup(d)),
    ];
    this.flowerSeq = [];
    this.puzzleFails = 0;

    // 어둠: dark=true 항상 · darkUntil=플래그 전까지 (요청 6: 성당 지구·d3·d3b는 횃불 puzzle_cathedral 전까지)
    if (isDarkMap(M, s.flags)) {
      // y정렬 오브젝트 깊이 = 월드 y. 800px보다 긴 맵(성당 지구 896px)은 아래쪽 오브젝트가 어둠 위로 새므로 902로 올린다
      // (플레이어 FX층 900 위, 적 탄 905 아래 → 어둠 속에서도 날아오는 탄은 보인다)
      this.dark = this.add.image(sx, sy, 'dark_small').setDepth(H > 780 ? 902 : 800);
      this.addDarkLights(this.dark.depth + 1);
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
      // 요청 6: 횃불 기믹 맵(torches)에선 기믹 전까지 꺼진 횃불(어두운 틴트·흔들림 없음) → lightCathedral()이 점화
      if (this.M.torches && this.M.darkUntil && !s.flags[this.M.darkUntil]) { o.setTint(0x3a3448); this.dimTorches.push(o); }
      else this.flickTorch(o);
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
      // 순서 퍼즐: X 왼→오 = src/sim/puzzle.js slots[i] 상징(꽃·크기별 버섯·종·군주의 유물·솥)
      const sym = pz.type === 'flowers' ? slotSymbol(seqOf(id), i) : null;
      const o = add(sym ? symbolTex(this, sym.tex, sym.size) : pz.type === 'flowers' ? 'flower' + i : done ? 'crystal_on' : 'crystal');
      o.kind = 'puzzle'; o.idx = i; o.on = !!done;
      if (sym) {
        o.sym = sym; o.label = `${sym.name} 깨우기`; o.desc = sym.desc;
        if (o.height > TILE) { o.setOrigin(0.5, 1); o.y = cy + 8; o.refreshBody(); } // 큰 상징(종)은 칸 바닥에 세운다
      }
      if (pz.type === 'flowers' && done) o.setTint(0xffffaa);
      this.puzzleParts.push(o);
    } else if (ch === 'R') {
      if (!s.flags['puzzle_' + id]) { const o = add('rock'); o.kind = 'rock'; }
    } else if (ch === 'G' && !link) {
      if (!s.flags['puzzle_' + id]) { const o = add('gate'); o.kind = 'gate'; this.gates.push(o); }
    } else if (link) {
      const locked = (link.need && !s.flags[link.need]) || linkSealed(link, s.flags);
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

  flickTorch(o) { this.tweens.add({ targets: o, alpha: 0.75, yoyo: true, repeat: -1, duration: 220 + Math.random() * 200 }); },

  /** 어둠 속 광원(2026-12-11 재감사3): 촛대·불꽃·창을 어둠 위에 다시 그리고 계단식 빛 원(2px 도트 4단)을 얹는다.
   *  광원 밖은 여전히 어둡다(화로 퍼즐 의미 유지). lightCathedral()이 어둠과 함께 걷는다 */
  addDarkLights(depth) {
    this.darkLights = [];
    // [빛 색, 배율(1=반경 32px, 0.5=16px), 빛 중심 = 그림 위끝에서 아래로 px]
    const LIT = { sp_candlestand: [0xffb347, 0.5, 2], pc_candles: [0xffb347, 0.5, 6], pc_flame: [0xffb347, 0.5, 6], pv_brazier: [0xff8c3a, 1, 6], sp_window_w: [0x8fb4ff, 1, 6] };
    // r5: 배율(setScale 0.5)로 줄이면 촛대 빛 도트가 1px(화면 3px)·창은 2px(화면 6px)로 섞였다 → 배율마다 반지름만 줄인 텍스처, 도트는 늘 2px·1배
    const glowKey = (sc) => {
      const key = 'dark_glow_' + sc;
      if (this.textures.exists(key)) return key;
      const rings = darkGlowRings(sc), S = rings[0][0] * 2, D = DARK_GLOW_DOT, tx = this.textures.createCanvas(key, S, S), c = tx.getContext();
      for (const [r, a] of rings) {
        c.fillStyle = `rgba(255,255,255,${a})`;
        for (let y = 0; y < S; y += D) for (let x = 0; x < S; x += D) { const dx = x + D / 2 - S / 2, dy = y + D / 2 - S / 2; if (dx * dx + dy * dy <= r * r) c.fillRect(x, y, D, D); }
      }
      tx.refresh();
      return key;
    };
    for (const o of this.objects.getChildren()) {
      const L = o.texture && LIT[o.texture.key];
      if (!L) continue;
      const [col, sc, oy] = L, top = o.y - o.displayHeight * o.originY;
      const g = this.add.image(Math.round(o.x), Math.round(top + oy), glowKey(sc)).setDepth(depth).setTint(col).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55);
      const copy = this.add.image(o.x, o.y, o.texture.key).setOrigin(o.originX, o.originY).setDepth(depth + 1).setAlpha(0.9);
      // r5: 사본은 어둠 위(깊이 depth+1)라 플레이어보다 늘 위 → 플레이어가 앞에서 겹치면 World.update가 숨긴다(darkCopyHidden)
      copy.box = { x0: o.x - o.displayWidth * o.originX, x1: o.x + o.displayWidth * (1 - o.originX), y0: top, y1: top + o.displayHeight, base: o.y + o.displayHeight * (1 - o.originY) };
      this.darkLights.push(g, copy);
    }
  },

  /** 요청 6: 맵 torches[] 화로(brazier 재사용). 기믹 완료(darkUntil 플래그)면 타오르는 상태로 */
  placeTorches() {
    const M = this.M, lit = !!(M.darkUntil && this.state.flags[M.darkUntil]);
    for (const [tx, ty] of M.torches || []) {
      const o = this.add.image(tx * TILE + 8, ty * TILE + 6, 'brazier').setDepth(ty * TILE + 8);
      o.kind = 'torch'; o.lit = lit; o.used = lit; o.label = lit ? '타오르는 화로' : '꺼진 화로 살펴보기'; // o.on은 EventEmitter 메서드라 쓰지 않는다
      if (lit) this.flickTorch(o); else o.setTint(0x3a3448);
      this.objects.add(o);
      this.torchParts.push(o);
    }
  },

  /** 요청 6: 화로 셋 점화 완료 → 정문 횃불 점화·어둠 걷힘·d3 봉인 해제 (플래그는 solvePuzzle이 기록) */
  lightCathedral() {
    for (const o of this.dimTorches || []) if (o.active) { o.clearTint(); this.flickTorch(o); this.fx.spawn('collect', o.x, o.y, { palette: ['#7d3c00', '#ffb347', '#fff3a0'] }); }
    this.dimTorches = [];
    for (const l of this.darkLights || []) this.tweens.add({ targets: l, alpha: 0, duration: 1600, onComplete: () => l.destroy() });
    this.darkLights = [];
    if (this.dark) {
      const d = this.dark; this.dark = null;
      this.tweens.add({ targets: d, alpha: 0, duration: 1600, ease: 'Sine.easeIn', onUpdate: () => this.player && d.setPosition(this.player.x, this.player.y), onComplete: () => d.destroy() });
    }
    for (const o of this.objects.getChildren()) if (o.kind === 'link' && o.link?.seal && o.locked && !(o.link.need && !this.state.flags[o.link.need])) {
      o.locked = false;
      if (o.texture.key === 'portal_lock' || o.texture.key === 'gate_lock') { o.setTexture(o.openKey || 'portal'); this.swirlPortal(o, o.texture.key); }
    }
    this.cameras.main.flash(500, 255, 220, 150);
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
    // 도착 직후 포탈 재진입 방지: 도착 지점 근처(4칸) 포탈 칸들에서 2칸 넘게 떨어졌다가 다시 들어와야 작동
    { const cells = [], ax = Math.floor(p.x / TILE), ay = Math.floor(p.y / TILE), L = this.M.links || {};
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (L[this.grid[ay + dy]?.[ax + dx]]) cells.push([(ax + dx) * TILE + 8, (ay + dy) * TILE + 8]);
      this.portalGuard = cells.length ? cells : null; }
    this.cameras.main.startFollow(p, true, 0.15, 0.15);
  },

  /** 출입구·포털 타일을 밟으면 바로 이동. 잠긴 곳은 토스트로 알리고 한 걸음 되돌린다. */
  checkStep() {
    const p = this.player;
    if (!p || this.travelling) return;
    const tx = Math.floor(p.x / TILE), ty = Math.floor((p.y + 6) / TILE);
    if (this.portalGuard && this.portalGuard.every(([gx, gy]) => Math.hypot(p.x - gx, p.y - gy) > TILE * 2)) this.portalGuard = null;
    const link = this.M.links?.[this.grid[ty]?.[tx]];
    if (!link) { this.lastSafe = { x: p.x, y: p.y }; return; }
    if (this.portalGuard) return; // 방금 도착: 포탈 범위를 벗어났다가 다시 들어와야 이동
    if (linkSealed(link, this.state.flags)) { // 요청 6: 퀘스트 봉인(성당 정문 횃불 전)
      const now = this.time.now;
      if (!this.lockToast || now - this.lockToast > 2500) { this.lockToast = now; this.ui.toast(link.sealMsg || '봉인이 길을 막고 있다.', '#d2b4de'); sfx('fail'); }
      if (this.lastSafe) p.setPosition(this.lastSafe.x, this.lastSafe.y);
      p.setVelocity(0, 0);
      return;
    }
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
