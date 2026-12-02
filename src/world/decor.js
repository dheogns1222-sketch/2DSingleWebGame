// World 씬 확장: 마을 건물·대형 솥·NPC 이름표·지역 소품·흔들림 (Task 5)
import Phaser from 'phaser';
import { TILE } from '../data.js';
import { stats } from '../state.js';
import { hashStr } from './tilepick.js';

// 건물 문 앞 안내·상호작용. talk = 이 NPC의 대사를 연다(npc 문자 / 'merchant')
const DOORS = {
  shop: { label: '약초 가게 (피오나)', talk: 'merchant' },
  smithy: { label: '대장간 (브론)', talk: 's' },
  elder: { label: '장로의 집 (오르반)', talk: 'e' },
  inn: { label: '여관에서 쉬기', rest: true },
  lab: { label: '리나의 연구실', say: ['리나의 연구실', '선반마다 약병과 약초 다발이 빼곡하다.', '책상 위에 스승님의 낡은 연성 일지가 펼쳐져 있다.'] },
};
const MERCHANT_NAME = '상인 피오나';

// 소품 표: [텍스처, 가중치, 옵션]. 옵션: tree(흔들림·좁은 몸통) solid=false(바닥 장식) flick(깜빡임) bw/bh(충돌 크기)
const TREE = { tree: 1, bw: 10, bh: 8 };
const FLAT = { solid: false };
const PROPS = {
  town: [['b_barrels', 3], ['b_lamp', 3, { bw: 6, bh: 6 }], ['b_bench', 2], ['b_cart', 2], ['b_hay', 2], ['b_stall', 1]],
  forest: [['pf_bigtree', 3, TREE], ['pf_tree2', 3, TREE], ['pf_hollow', 2, TREE], ['pf_berry', 2], ['pf_mossrock', 1.5], ['pf_log', 1], ['pf_stump', 1], ['pf_mush', 1],
    ['pf_glowmush', 1], ['pf_fern', 1, FLAT], ['pf_violet', 1, FLAT], ['pf_vinerock', 1], ['pf_slime', 0.5, FLAT], ['pf_ring', 0.5, FLAT]],
  volcano: [['pv_spire', 2], ['pv_lavarock', 2], ['pv_cone', 1.5], ['pv_deadtree', 2, TREE], ['pv_cart', 1], ['pv_crystal', 1.5], ['pv_ore', 1.5], ['pv_skull', 1],
    ['pv_vent', 1], ['pv_pillar', 1.5], ['pv_ash', 1, FLAT], ['pv_brazier', 1, { flick: 1, bw: 10 }], ['pv_pool', 0.5, FLAT], ['pv_flower', 1, FLAT], ['pv_rail', 0.5, FLAT]],
  cathedral: [['pc_grave', 2], ['pc_grave2', 2], ['pc_angel', 1], ['pc_column', 1.5], ['pc_lamp', 1, { bw: 6, bh: 6 }], ['pc_deadtree', 1, TREE], ['pc_bones', 1, FLAT],
    ['pc_candles', 1, { flick: 1, bw: 10 }], ['pc_crystal', 1], ['pc_gargoyle', 1], ['pc_rubble', 1.5], ['pc_fence', 1], ['pc_flame', 1, { flick: 1, bw: 8 }], ['pc_cross', 1.5]],
};

/** 타일 해시로 소품 하나를 정한다(같은 맵·좌표면 항상 같은 결과) */
export function pickProp(theme, mapId, tx, ty) {
  const list = PROPS[theme];
  if (!list) return null;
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
    if (o.tree) { // 부드러운 흔들림 ±1.5°, 위상 랜덤
      s.angle = -1.5;
      this.tweens.add({ targets: s, angle: 1.5, duration: 1800 + Math.random() * 900, delay: Math.random() * 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (o.flick) this.tweens.add({ targets: s, alpha: 0.8, scaleY: 1.04, yoyo: true, repeat: -1, duration: 160 + Math.random() * 140 });
    return s;
  };

  /** 'b' 장식 문자: 마을·지역 필드는 테마 소품, 그 외(던전)는 기존 장식. 처리했으면 true */
  P.placeDecorChar = function (cx, cy, tx, ty) {
    if (this.M.theme !== 'town' && !this.M.world) return false;
    const pick = pickProp(this.M.theme, this.mapId, tx, ty);
    if (!pick || !this.textures.exists(pick[0])) return false;
    this.placeProp(cx, cy, pick[0], pick[2]);
    return true;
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
      const t = this.add.text(o.x, o.y - 14, name, {
        fontFamily: 'Galmuri11, "Malgun Gothic", sans-serif', fontSize: '8px', color: '#ffffff', stroke: '#0c0a16', strokeThickness: 3, resolution: 3,
      }).setOrigin(0.5, 1).setDepth(955).setAlpha(0);
      this.nameLabels.push({ o, t });
    }
  };

  // ---------- 대형 솥 ----------
  P.makeBigCauldron = function (cx, cy) {
    if (!this.textures.exists('cb_0_0')) return null;
    if (!this.textures.exists('cauldron_big')) { // 16장 → 한 장 캔버스(프레임 f0~f15). 행 = 결계 단계
      const ct = this.textures.createCanvas('cauldron_big', 192, 192);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        ct.context.drawImage(this.textures.get(`cb_${r}_${c}`).getSourceImage(), c * 48, r * 48);
        ct.add('f' + (r * 4 + c), 0, c * 48, r * 48, 48, 48);
      }
      ct.refresh();
    }
    for (let st = 0; st < 4; st++) {
      if (this.anims.exists('cauldron_s' + st)) continue;
      this.anims.create({ key: 'cauldron_s' + st, frames: [0, 1, 2, 3].map((i) => ({ key: 'cauldron_big', frame: 'f' + (st * 4 + i) })), frameRate: 6, repeat: -1 });
    }
    const by = cy + 12;
    const o = this.solids.create(cx, by, 'cauldron_big', 'f0').setOrigin(0.5, 1).setDepth(by - 8).setScale(1.6);
    o.body.setSize(36, 12, false);
    o.body.position.set(cx - 18, by - 12);
    o.body.updateCenter();
    o.stage = -1;
    this.cauldronBig = o;
    this.pillar = this.add.rectangle(cx, by - 40, 14, 40, 0x9ff5ea).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(by + 1).setAlpha(0);
    this.cauldronSteam = this.textures.exists('amb_firefly') ? this.add.particles(cx, by - 60, 'amb_firefly', {
      lifespan: 1600, frequency: 340, quantity: 1, speedY: { min: -26, max: -14 }, speedX: { min: -6, max: 6 },
      scale: { start: 1, end: 2 }, alpha: { start: 0.55, end: 0 }, tint: 0xd8f5f0,
    }).setDepth(by) : null;
    return o;
  };

  P.clearDecor = function () {
    for (const l of this.nameLabels || []) l.t.destroy();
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
        pl.setSize(14 + st * 3, H).setDisplaySize(14 + st * 3, H || 1).setAlpha(A * (0.8 + 0.2 * Math.sin(this.time.now / 400)) * 0.5);
        pl.y = c.y - 30;
      }
    }
    const p = this.player;
    if (!p) return;
    for (const { o, t } of this.nameLabels || []) {
      if (!o.active) { t.setAlpha(0); continue; }
      const near = (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < 48 * 48;
      t.setPosition(o.x, o.y - 14);
      t.setAlpha(Phaser.Math.Linear(t.alpha, near ? 1 : 0, 0.2));
    }
  };

  /** 포털 소용돌이: 던전 포털은 천천히 회전, 마을 출구 포털은 살짝 일렁임 */
  P.swirlPortal = function (o, key) {
    if (key === 'portal') this.tweens.add({ targets: o, angle: 360, duration: 7000, repeat: -1 });
    else if (key === 'portal_town') {
      o.angle = -2;
      this.tweens.add({ targets: o, angle: 2, alpha: 0.88, duration: 1400 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  };
}
