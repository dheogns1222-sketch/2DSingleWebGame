// World 씬 확장: 마을 건물·대형 솥·NPC 이름표·지역 소품·흔들림 (Task 5)
import Phaser from 'phaser';
import { TILE } from '../data.js';
import { stats } from '../state.js';
import { hashStr } from './tilepick.js';
import { makeLabel, placeLabel, removeLabel } from './worldlabels.js';
import { ensureSetPieceTextures, setPiecePlan, bridgeRails, arenaCells, MAP_PROPS, MAP_SCATTER } from './setpieces.js';
const escHtml = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// 건물 문 앞 안내·상호작용. talk = 이 NPC의 대사를 연다(npc 문자 / 'merchant')
const DOORS = {
  shop: { label: '약초 가게 (피오나)', talk: 'merchant' },
  smithy: { label: '대장간 (브론)', talk: 's' },
  elder: { label: '장로의 집 (오르반)', talk: 'e' },
  inn: { label: '여관에서 쉬기', rest: true },
  lab: { label: '리나의 연구실', say: ['리나의 연구실', '선반마다 약병과 약초 다발이 빼곡하다.', '책상 위에 스승님의 낡은 연성 일지가 펼쳐져 있다.'] },
};
const MERCHANT_NAME = '상인 피오나';

// 소품 표: [텍스처, 가중치, 옵션]. 옵션: tree(줄기·수관 파츠 나무) solid=false(바닥 장식) flick(깜빡임) bw/bh(충돌 크기)
const TREE = { tree: 1, bw: 10, bh: 8 };
const RIGID = { bw: 10, bh: 8 }; // 마른 나무: 회전 흔들림 없음(도트가 깨짐)
// 파츠 나무(tools/envparts.mjs): 줄기 = 캐릭터와 y정렬, 수관 = 위 레이어(뒤로 지나가면 가려지고 반투명). 흔들림은 수관만 ±1px
// ov = 수관 밑단이 줄기 윗단을 덮는 픽셀, hang = 수관 그림 아래 늘어진 가닥 높이(몸통 기준 정렬에서 뺀다)
export const TREE_PARTS = {
  pf_bigtree: { trunk: 'tr_oak_trunk', crown: 'tr_oak_crown', ov: 5, hang: 0 },
  pf_hollow: { trunk: 'tr_hollow_trunk', crown: 'tr_hollow_crown', ov: 4, hang: 0 },
  pf_tree2: { trunk: 'tr_willow_trunk', crown: 'tr_willow_crown', ov: 4, hang: 8 },
};
const CROWN_DEPTH = 32; // 수관 깊이 = 줄기 바닥선 + 32 → 줄기 뒤(위쪽)에 선 캐릭터는 가려지고, 앞에 선 캐릭터 머리는 수관 밑단에 닿지 않음
// 수관 깊이 상한: 플레이어 FX층(900)·적 탄(905) 아래. 현재 맵에선 최대 848(숲 50행)이라 닿지 않지만, 맵 아래쪽 나무가 생겨도 FX를 덮지 않게
const CROWN_MAX = 899;
const FLAT = { solid: false };
const PROPS = {
  town: [['b_barrels', 3], ['b_lamp', 3, { bw: 6, bh: 6 }], ['b_bench', 2], ['b_cart', 2], ['b_hay', 2], ['b_stall', 1]],
  forest: [['pf_bigtree', 3, TREE], ['pf_tree2', 3, TREE], ['pf_hollow', 2, TREE], ['pf_berry', 2], ['pf_mossrock', 1.5], ['pf_log', 1], ['pf_stump', 1], ['pf_mush', 1],
    ['pf_glowmush', 1], ['pf_fern', 1, FLAT], ['pf_violet', 1, FLAT], ['pf_vinerock', 1], ['pf_slime', 0.5, FLAT], ['pf_ring', 0.5, FLAT]],
  volcano: [['pv_spire', 2], ['pv_lavarock', 2], ['pv_cone', 1.5], ['pv_deadtree', 2, RIGID], ['pv_cart', 1], ['pv_crystal', 1.5], ['pv_ore', 1.5], ['pv_skull', 1],
    ['pv_vent', 1], ['pv_pillar', 1.5], ['pv_ash', 1, FLAT], ['pv_brazier', 1, { flick: 1, bw: 10 }], ['pv_pool', 0.5, FLAT], ['pv_flower', 1, FLAT], ['pv_rail', 0.5, FLAT]],
  cathedral: [['pc_grave', 2], ['pc_grave2', 2], ['pc_angel', 1], ['pc_column', 1.5], ['pc_lamp', 1, { bw: 6, bh: 6 }], ['pc_deadtree', 1, RIGID], ['pc_bones', 1, FLAT],
    ['pc_candles', 1, { flick: 1, bw: 10 }], ['pc_crystal', 1], ['pc_gargoyle', 1], ['pc_rubble', 1.5], ['pc_fence', 1], ['pc_flame', 1, { flick: 1, bw: 8 }], ['pc_cross', 1.5]],
};

// 던전 'b' 장식: 예전 자리표시(deco_cave/mine/church = 코드로 그린 단색 상자·막대)를 VARCO 소품으로.
// d3·d3b(그림자 성당)도 church 소품 적용 — 예전 deco_church(코드로 그린 막대)는 기둥 받침 없는 막대로 떠 보였다
const DUNGEON_PROPS = {
  cave: [['pf_mossrock', 2], ['pf_glowmush', 2], ['pf_vinerock', 1.5], ['pf_stump', 1], ['blue_shrooms', 1]],
  mine: [['pv_cart', 2], ['pv_ore', 2], ['b_barrels', 1.5], ['pc_rubble', 1]],
  church: [['pc_column', 2], ['pc_candles', 1.5], ['b_barrels', 1.5], ['pv_brazier', 1, { flick: 1, bw: 10 }]],
};

// 바닥 장식(밟고 지나가는 납작한 소품) — 빈 평지 반복을 깬다. 충돌 없음, 플레이어 아래 깊이.
// 테마별 3종 이상. 키는 지도 테마(town/forest/...) 또는 던전 테마(cave/mine/church)
const SCATTER = {
  town: { p: 0.06, list: ['pf_fern', 'flower0', 'flower1', 'flower2', 'pf_violet'] },
  forest: { p: 0.12, list: ['pf_fern', 'pf_violet', 'pf_ring', 'blue_shrooms', 'pf_mush'] },
  volcano: { p: 0.07, list: ['pv_ash', 'pv_flower', 'pv_rail', 'pc_rubble'] },
  cathedral: { p: 0.1, list: ['pc_bones', 'pc_rubble', 'pv_ash'] },
  cave: { p: 0.08, list: ['blue_shrooms', 'pf_glowmush', 'pf_fern', 'pf_mush'] },
  mine: { p: 0.08, list: ['pv_rail', 'pv_ash', 'pc_rubble', 'pc_bones'] },
  church: { p: 0.07, list: ['pc_bones', 'pc_rubble', 'pv_ash'] },
};
// 퍼즐방 주변(X 칸에서 PUZZLE_R칸)에서 빼는 장식: 상징(크기별 포자 버섯)과 헷갈리는 버섯류
const PUZZLE_LOOKALIKE = { d1b: new Set(['blue_shrooms', 'pf_glowmush', 'pf_mush']) };
const PUZZLE_R = 6;
const nearPuzzle = (grid, x, y) => { for (let dy = -PUZZLE_R; dy <= PUZZLE_R; dy++) for (let dx = -PUZZLE_R; dx <= PUZZLE_R; dx++) if (grid[y + dy]?.[x + dx] === 'X') return true; return false; };
const OPEN = '.*'; // 장식을 놓을 수 있는 바닥(길 ','은 제외)
const WALKABLE = '.,*';

/**
 * 규칙 기반 흩뿌리기(순수 함수): [{tx,ty,key}] 반환.
 * - 놓는 칸과 8이웃이 모두 걸을 수 있는 바닥(벽·물 가장자리에 걸치지 않음), 길 칸 위 금지
 * - 출입구·포털·NPC·상자·스폰점 등 오브젝트 문자에서 2칸 이내 금지, 보스(K)에서 5칸 이내 금지
 * - 이미 놓은 장식과 최소 3칸 간격, (맵 id, x, y) 해시로 결정 → 재입장해도 같은 배치
 */
export function scatterPlan(grid, theme, mapId, avoid = null) {
  const S = MAP_SCATTER[mapId] || SCATTER[theme];
  if (!S) return [];
  const H = grid.length, W = grid[0].length, out = [], arena = arenaCells(grid);
  const near = (x, y, r, test) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const c = grid[y + dy]?.[x + dx]; if (c != null && test(c)) return true; } return false; };
  const isObj = (c) => !'.,*#~=|hU'.includes(c);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!OPEN.includes(grid[y][x])) continue;
    const h = hashStr(`sc:${mapId}:${x}:${y}`);
    if ((h % 10000) / 10000 >= S.p * (arena.has(x + ',' + y) ? 0.4 : 1)) continue; // 보스홀은 성기게(같은 데칼 반복·판정 가독성)
    if (near(x, y, 1, (c) => !WALKABLE.includes(c)) || near(x, y, 2, isObj) || near(x, y, 5, (c) => c === 'K')) continue;
    if (out.some((o) => Math.abs(o.tx - x) < 3 && Math.abs(o.ty - y) < 3)) continue;
    if (avoid && [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => avoid.has(x + dx + ',' + (y + dy))))) continue; // 랜드마크·소품 묶음 자리
    const key = S.list[(h >>> 14) % S.list.length];
    if (PUZZLE_LOOKALIKE[mapId]?.has(key) && nearPuzzle(grid, x, y)) continue;
    out.push({ tx: x, ty: y, key });
  }
  return out;
}

/** 타일 해시로 소품 하나를 정한다(같은 맵·좌표면 항상 같은 결과) */
export function pickProp(theme, mapId, tx, ty, dungeon = false, grid = null) {
  let list = MAP_PROPS[mapId] || (dungeon ? DUNGEON_PROPS[theme] : PROPS[theme]);
  if (!list) return null;
  const ban = PUZZLE_LOOKALIKE[mapId];
  if (ban && grid && nearPuzzle(grid, tx, ty)) list = list.filter((p) => !ban.has(p[0]));
  const total = list.reduce((a, p) => a + p[1], 0);
  let r = (hashStr(`${mapId}:${tx}:${ty}`) % 10000) / 10000 * total;
  for (const p of list) { r -= p[1]; if (r < 0) return p; }
  return list[0];
}

export function installDecor(World) {
  const P = World.prototype;

  /** 바닥 기준(아래 중앙) 소품 하나. solid면 발치 충돌만 */
  P.placeProp = function (cx, cy, key, o = {}) {
    if (!this.textures.exists(key)) return null;
    if (o.tree && TREE_PARTS[key] && this.textures.exists(TREE_PARTS[key].trunk)) return this.placeTree(cx, cy, TREE_PARTS[key], o);
    const by = cy + 8; // 타일 바닥선
    const solid = o.solid !== false;
    const s = solid ? this.solids.create(cx, by, key) : this.add.image(cx, by, key);
    s.setOrigin(0.5, 1).setDepth(solid ? by - 8 : 2);
    if (solid) {
      const bw = o.bw || Math.min(s.width - 6, 14), bh = Math.min(o.bh || 8, 8); // 1칸 통로를 막지 않게 발치만
      s.body.setSize(bw, bh, false);
      s.body.position.set(cx - bw / 2, by - bh);
      s.body.updateCenter();
    }
    this.objects.add(s);
    if (o.flick) this.tweens.add({ targets: s, alpha: 0.8, yoyo: true, repeat: -1, duration: 160 + Math.random() * 140 }); // 불꽃 일렁임은 알파만(scaleY 1.04 비정수 배율 금지)
    return s;
  };

  /** 파츠 나무: 줄기(충돌·y정렬) + 수관(위 레이어, ±1px 좌우 흔들림만 — 회전은 도트를 깨뜨린다) */
  P.placeTree = function (cx, cy, T, o) {
    const by = cy + 8;
    const tr = this.solids.create(cx, by, T.trunk).setOrigin(0.5, 1).setDepth(by - 8);
    const bw = o.bw || 10, bh = Math.min(o.bh || 8, 8);
    tr.body.setSize(bw, bh, false);
    tr.body.position.set(cx - bw / 2, by - bh);
    tr.body.updateCenter();
    this.objects.add(tr);
    const cr = this.add.image(cx, by - tr.height + T.ov + T.hang, T.crown).setOrigin(0.5, 1).setDepth(Math.min(by + CROWN_DEPTH, CROWN_MAX));
    cr.treeBase = by;
    this.objects.add(cr);
    (this.crowns ||= []).push(cr);
    if (hashStr(`sway:${cx}:${cy}`) % 4) { // 3/4만 흔들림(숲 전체가 같이 움직이면 어지럽다)
      cr.x = cx - 1;
      this.tweens.add({ targets: cr, x: cx + 1, duration: 1600 + (hashStr(`d:${cx}:${cy}`) % 1200), delay: hashStr(`p:${cx}:${cy}`) % 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    return tr;
  };

  /** 'b' 장식 문자: 마을·지역 필드는 테마 소품, 던전은 DUNGEON_PROPS. 처리했으면 true */
  P.placeDecorChar = function (cx, cy, tx, ty) {
    const dungeon = this.M.theme !== 'town' && !this.M.world;
    ensureSetPieceTextures(this);
    const pick = pickProp(this.M.theme, this.mapId, tx, ty, dungeon, this.grid);
    if (!pick || !this.textures.exists(pick[0])) return false;
    this.placeProp(cx, cy, pick[0], pick[2]);
    return true;
  };

  /** 바닥 장식 흩뿌리기(시각 전용, 충돌 없음) */
  P.scatterDecor = function () {
    ensureSetPieceTextures(this);
    const avoid = new Set();
    for (const e of setPiecePlan(this.mapId, this.grid).ok) if (!e.wall) for (const [x, y] of e.cells) avoid.add(x + ',' + y);
    for (const d of scatterPlan(this.grid, this.M.theme, this.mapId, avoid)) {
      if (!this.textures.exists(d.key)) continue;
      const o = this.add.image(d.tx * TILE + 8, (d.ty + 1) * TILE - 1, d.key).setOrigin(0.5, 1).setDepth(2);
      this.objects.add(o);
    }
  };

  /** 지역 랜드마크·소품 묶음(src/world/setpieces.js 배치표, 규칙 검사 통과분만) + 다리 난간 */
  P.placeSetPieces = function () {
    ensureSetPieceTextures(this);
    const texW = (k) => (this.textures.exists(k) ? this.textures.get(k).getSourceImage().width : 16);
    for (const e of setPiecePlan(this.mapId, this.grid, texW).ok) {
      if (!this.textures.exists(e.key)) continue;
      const cx = e.x * TILE + 8 + e.dx, cy = e.y * TILE + 8;
      if (e.wall) { this.objects.add(this.add.image(cx, (e.y + 1) * TILE, e.key).setOrigin(0.5, 1).setDepth(1)); continue; } // 벽 장식: 타일 바로 위, 모든 것 아래
      this.placeProp(cx, cy, e.key, e.solid ? { bw: e.bw, bh: e.bh, flick: e.flick } : { solid: false });
    }
    for (const r of bridgeRails(this.grid)) {
      const x = r.x * TILE, y = r.y * TILE;
      const pos = { n: [x, y - 1, 1], s: [x, y + 13, y + TILE], sh: [x, y, 0.6], w: [x - 1, y, 1], e: [x + 13, y, 1] }[r.side];
      this.objects.add(this.add.image(pos[0], pos[1], r.key).setOrigin(0, 0).setDepth(pos[2]));
    }
  };

  /** 마을 건물: 스프라이트 + 하단 2줄 충돌 + 문 앞 상호작용 + 분수·우물 */
  P.placeBuildings = function (th) {
    for (const b of this.M.buildings || []) {
      const key = 'b_' + b.key;
      if (!this.textures.exists(key)) continue; // 그림이 없으면 기존 집벽 타일 유지
      const w = this.textures.get(key).getSourceImage().width;
      const g = this.grid, seen = new Set(), stack = [[b.x, b.y]];
      while (stack.length) { // h/U 덩어리를 바닥으로 바꾸고, 하단 2줄(스프라이트 폭 안쪽)만 다시 충돌로
        const [x, y] = stack.pop(), k = y * 1000 + x;
        if (seen.has(k) || !'hU'.includes(g[y]?.[x] || '#')) continue;
        seen.add(k);
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        const t = this.layer.getTileAt(x, y);
        if (!t) continue;
        const foot = y >= b.y - 1 && Math.abs(x - b.x) * TILE <= w / 2 - 8;
        t.index = th.floor;
        t.setCollision(foot, foot, foot, foot, false);
      }
      const cx = b.x * TILE + 8, by = (b.y + 1) * TILE;
      this.objects.add(this.add.image(cx, by, key).setOrigin(0.5, 1).setDepth(by - 8));
      const d = DOORS[b.key];
      if (d) {
        const z = this.add.zone(cx, by + 8, TILE, TILE);
        z.kind = 'door'; z.door = d; z.label = d.label;
        this.objects.add(z);
      }
    }
    if (this.M.buildings) this.layer.calculateFacesWithin(0, 0, this.map.width, this.map.height);
    // 광장 고정 장식: 분수·우물
    if (this.mapId === 'town') {
      this.placeProp(22 * TILE + 8, 16 * TILE + 8, 'b_fountain', { bw: 36, bh: 14 });
      this.placeProp(34 * TILE + 8, 16 * TILE + 8, 'b_well', { bw: 18, bh: 10 });
    }
    this.makeNameLabels();
    this.applyInvestVisuals();
  };

  /** 마을 복구 투자 연출(마을에서만): 온실 화분 · 공방 굴뚝 연기 · 광장 종. 여러 번 불려도 한 번만 그린다 */
  P.applyInvestVisuals = function () {
    if (this.mapId !== 'town' || !this.state) return;
    const f = this.state.flags, done = (this.investDrawn ||= {});
    const T = (x) => x * TILE + 8;
    if (f.invest_1 && !done.g) { // 약초 가게(37,8) 앞 화분·꽃
      done.g = true;
      [[35, 10, 'pv_flower'], [36, 10, 'pf_berry'], [39, 10, 'pv_flower'], [40, 10, 'pf_violet']].forEach(([x, y, k]) => this.placeProp(T(x), T(y), k, { solid: false }));
    }
    if (f.invest_2 && !done.w) { // 연구실(9,23) 굴뚝 연기
      done.w = true;
      const key = 'b_lab', h = this.textures.exists(key) ? this.textures.get(key).getSourceImage().height : 64;
      const sx = T(9) + 14, sy = 24 * TILE - h + 10;
      this.investSmoke = this.time.addEvent({ delay: 700, loop: true, callback: () => {
        if (this.mapId !== 'town') return;
        const p = this.add.rectangle(sx, sy, 3, 3, 0xd5d8dc, 0.8).setDepth(9000);
        this.tweens.add({ targets: p, y: sy - 18, x: sx + 4, alpha: 0, duration: 2200, onComplete: () => p.destroy() });
      } });
    }
    if (f.invest_3 && !done.b) { // 광장 북쪽 종
      done.b = true;
      this.placeProp(T(25), T(12), 'pc_bell', { bw: 10, bh: 6 });
    }
  };

  /** 문 앞 상호작용 */
  P.doorTalk = function (o) {
    const d = o.door;
    if (d.talk) {
      const t = this.objects.getChildren().find((n) => n.active && (d.talk === 'merchant' ? n.kind === 'merchant' : n.kind === 'npc' && n.npc === d.talk));
      if (t) { this.focus = t; return this.interact(); }
      return this.ui.toast('문이 닫혀 있다.', '#aaa');
    }
    if (d.rest) {
      const s = this.state, st = stats(s);
      s.hp = st.hp; s.mp = st.mp;
      this.fx.spawn('heal', this.player.x, this.player.y + 8);
      this.ui.toast('여관에서 푹 쉬었다 (회복·저장)', '#7bd389');
      return this.saveNow();
    }
    if (d.say) this.story([{ say: d.say }]);
  };

  // ---------- NPC 이름표 ----------
  P.makeNameLabels = function () {
    this.nameLabels = [];
    for (const o of this.objects.getChildren()) {
      const name = o.kind === 'npc' ? o.label : o.kind === 'merchant' ? MERCHANT_NAME : null;
      if (!name) continue;
      // DOM 이름표(화면 해상도 그대로 선명) — src/world/worldlabels.js
      const t = makeLabel('wl-name', escHtml(name));
      t.style.opacity = '0';
      this.nameLabels.push({ o, t, a: 0 });
    }
  };

  // ---------- 대형 솥 ----------
  P.makeBigCauldron = function (cx, cy) {
    if (!this.textures.exists('cb_0_0')) return null;
    // 프레임 크기는 cb_* 원본 크기(현재 80px)를 그대로 1배로 쓴다 — 확대(예전 48px×1.6)하면 도트 크기가 섞인다
    const F = this.textures.get('cb_0_0').getSourceImage().width;
    if (!this.textures.exists('cauldron_big')) { // 16장 → 한 장 캔버스(프레임 f0~f15). 행 = 결계 단계
      const ct = this.textures.createCanvas('cauldron_big', F * 4, F * 4);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        ct.context.drawImage(this.textures.get(`cb_${r}_${c}`).getSourceImage(), c * F, r * F);
        ct.add('f' + (r * 4 + c), 0, c * F, r * F, F, F);
      }
      ct.refresh();
    }
    for (let st = 0; st < 4; st++) {
      if (this.anims.exists('cauldron_s' + st)) continue;
      this.anims.create({ key: 'cauldron_s' + st, frames: [0, 1, 2, 3].map((i) => ({ key: 'cauldron_big', frame: 'f' + (st * 4 + i) })), frameRate: 6, repeat: -1 });
    }
    const by = cy + 12;
    const o = this.solids.create(cx, by, 'cauldron_big', 'f0').setOrigin(0.5, 1).setDepth(by - 8).setScale(F >= 64 ? 1 : 1.6); // 예전 48px 프레임만 확대
    o.body.setSize(36, 12, false);
    o.body.position.set(cx - 18, by - 12);
    o.body.updateCenter();
    o.stage = -1;
    this.cauldronBig = o;
    // 빛기둥: 단색 사각형(ADD)은 흰 상자처럼 보였다 → 가로·세로로 옅어지는 도트 단계 그라데이션 텍스처
    if (!this.textures.exists('pillar_glow')) {
      const W = 16, H = 64, c = this.textures.createCanvas('pillar_glow', W, H), g = c.getContext();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const hx = 1 - Math.abs(x + 0.5 - W / 2) / (W / 2);   // 가운데 1 → 가장자리 0
        const vy = (y + 0.5) / H;                               // 위 0 → 아래 1
        const a = Math.round(Math.pow(hx, 1.6) * Math.pow(vy, 0.8) * 4) / 4; // 4단계(도트 느낌)
        if (a <= 0) continue;
        g.fillStyle = `rgba(${hx > 0.7 ? '235,255,250' : '159,245,234'},${(a * 0.9).toFixed(2)})`;
        g.fillRect(x, y, 1, 1);
      }
      c.refresh();
    }
    this.pillar = this.add.image(cx, by - 40, 'pillar_glow').setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(by + 1).setAlpha(0);
    this.cauldronSteam = this.textures.exists('amb_firefly') ? this.add.particles(cx, by - 60, 'amb_firefly', {
      lifespan: 1600, frequency: 340, quantity: 1, speedY: { min: -26, max: -14 }, speedX: { min: -6, max: 6 },
      scale: { start: 1, end: 2 }, alpha: { start: 0.55, end: 0 }, tint: 0xd8f5f0,
    }).setDepth(by) : null;
    return o;
  };

  P.clearDecor = function () {
    this.crowns = [];
    this.investDrawn = null; if (this.investSmoke) { this.investSmoke.remove(); this.investSmoke = null; }
    for (const l of this.nameLabels || []) removeLabel(l.t);
    this.nameLabels = [];
    if (this.cauldronSteam) { this.cauldronSteam.destroy(); this.cauldronSteam = null; }
    this.cauldronBig = null;
    if (this.pillar) { this.pillar.destroy(); this.pillar = null; }
    // 파괴된 오브젝트를 겨냥한 트윈 정리
    for (const t of this.tweens.getTweens()) if (t.targets.some((x) => !x.active)) t.stop();
  };

  /** 매 프레임: 솥 단계(story.stage) 반영 + 이름표 페이드(48px 이내) */
  P.updateDecor = function () {
    const c = this.cauldronBig;
    if (c && c.active) {
      const st = Math.min(3, this.state.story?.stage || 0);
      if (c.stage !== st) { c.stage = st; c.play('cauldron_s' + st); }
      // 빛기둥 오버레이: 단계별 알파·높이 + 은은한 맥동
      const pl = this.pillar;
      if (pl) {
        const A = [0, 0.35, 0.6, 0.9][st], H = [0, 60, 90, 130][st];
        // 배율은 가로 1배·세로 정수배(1·2)만. 높이는 위쪽을 잘라(crop) 맞춘다(예전 setDisplaySize 0.88배 등 비정수 금지)
        const sy = H > 64 ? 2 : 1, ch = Math.max(1, Math.min(64, Math.round(H / sy)));
        pl.setScale(1, sy).setCrop(0, 64 - ch, 16, ch).setAlpha(A * (0.8 + 0.2 * Math.sin(this.time.now / 400)) * 0.5);
        pl.y = c.y - 30;
      }
    }
    const p = this.player;
    if (!p) return;
    // 수관 뒤로 지나가면(캐릭터가 줄기 바닥선보다 위 + 수관 사각형 안) 수관을 반투명하게 → 캐릭터가 보인다
    for (const c of this.crowns || []) {
      if (!c.active) continue;
      const hw = c.width / 2 + 2, under = p.y < c.treeBase + 2 && Math.abs(p.x - c.x) < hw && p.y > c.y - c.height - 4;
      const a = under ? 0.55 : 1;
      if (c.alpha !== a) c.setAlpha(Math.abs(c.alpha - a) < 0.03 ? a : c.alpha + (a - c.alpha) * 0.25);
    }
    for (const l of this.nameLabels || []) {
      const { o, t } = l;
      if (!o.active) { t.style.opacity = '0'; continue; }
      const near = (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 48 * 48;
      l.a = Phaser.Math.Linear(l.a, near ? 1 : 0, 0.2);
      t.style.opacity = l.a.toFixed(2);
      if (l.a > 0.01) placeLabel(this, t, o.x, o.y - o.displayHeight * o.originY - 2, 0.5, 1); // 머리 위
    }
  };

  /** 포털: 회전·흔들림 없이 제자리 고정. 열린 포털만 밝기가 은은하게 맥동(잠긴 포털은 정지) */
  P.swirlPortal = function (o, key) {
    if (key === 'portal_town' || key === 'portal' || /^gate_d\d$/.test(key))
      this.tweens.add({ targets: o, alpha: 0.85, duration: 1400 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  };
}
