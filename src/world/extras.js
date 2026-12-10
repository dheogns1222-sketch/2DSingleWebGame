// World 씬 확장: NPC·구출·낚시·숨은 벽·필드 보스·환경 FX·좌표/지도
import Phaser from 'phaser';
import { TILE, ITEMS, ENEMIES, MAPS, SMITH_SHOP, FORGET, REGION_OF_MAP } from '../data.js';
import { addItem, removeItem } from '../state.js';
import { refundAll, pointsSpent } from '../sim/skillLevels.js';
import { NPC_LINES, RESCUED_LINES, INVEST_LINES, INVEST_SHORT } from '../story/lines.js';
import { nextInvest, shortfall, payInvest, costText } from '../sim/invest.js';
import { sfx } from '../audio.js';
import { rand } from '../sim/rng.js';
import { devLog } from '../devhook.js';

const NPCS = {
  e: { key: 'npc_elder', name: '장로 오르반' },
  g: { key: 'npc_girl', name: '꼬마 미아' },
  s: { key: 'npc_smith', name: '대장장이 브론' },
  f: { key: 'npc_fisher', name: '어부 할아범' },
};
// 구출 대상: 던전 → 마을 자리(4/5/6)
const RESCUE = {
  d1: { spot: '4', key: 'npc_girl', name: '약초꾼 레아', reward: ['glowshroom', 3], line: '포자 때문에 숨도 못 쉬었어요. 고마워요!' },
  d2: { spot: '5', key: 'npc_smith', name: '광부 토르', reward: ['hard_shell', 3], line: '살았구려! 여기서 검은 옷자락을 봤소.' },
  d3: { spot: '6', key: 'npc_elder', name: '수도사 엘린', reward: ['ghost_ess', 2], line: '종이 다시 울릴까요? 당신이라면, 어쩌면.' },
};
// 맵 테마별 분위기 레이어(배열). qty=초당 개수/10, big=드문 포자 퍼프용 크기·수명
// alpha는 0.6 이하 유지: 적·탄환 가독성 우선
const AMBIENT = {
  town: [{ tex: 'amb_petal', tint: 0xffc0cb, qty: 0.2, gravityY: 6, speedX: [8, 18] }],
  forest: [
    { tex: 'amb_leaf', tint: 0xffffff, qty: 0.3, gravityY: 8, speedX: [10, 24] },
    { tex: 'amb_firefly', tint: 0x9cff7a, qty: 0.2, gravityY: -2, speedX: [-5, 5] },
    { tex: 'amb_firefly', tint: 0xb6e07a, qty: 0.03, gravityY: -3, speedX: [-3, 3], scale: [2.6, 3.6], alpha: 0.25, life: 3500 }, // 포자 퍼프
  ],
  volcano: [
    { tex: 'amb_ember', tint: 0xff8c40, qty: 0.4, gravityY: -16, speedX: [-6, 10] },
    { tex: 'amb_leaf', tint: 0x555555, qty: 0.25, gravityY: 12, speedX: [-8, 8], alpha: 0.45 }, // 낙하하는 재
  ],
  cathedral: [
    { tex: 'amb_firefly', tint: 0xcfc8e8, qty: 0.25, gravityY: -1, speedX: [-3, 3], alpha: 0.35 }, // 먼지
    { tex: 'amb_firefly', tint: 0xb070ff, qty: 0.08, gravityY: -3, speedX: [-8, 8], scale: [1.6, 1.2] }, // 보라 도깨비불
  ],
  cave: [{ tex: 'amb_firefly', tint: 0x9be37a, qty: 0.3, gravityY: -4, speedX: [-6, 6] }],
  mine: [{ tex: 'amb_ember', tint: 0xffa040, qty: 0.5, gravityY: -18, speedX: [-8, 8] }],
  church: [{ tex: 'amb_firefly', tint: 0xb0a8d0, qty: 0.25, gravityY: -2, speedX: [-4, 4] }],
};
// 화면 가장자리 색조(비네트). 없으면 해제
const VIGNETTE = { volcano: 'rgba(160,30,10,.38)', cathedral: 'rgba(40,70,160,.32)' };
// 첫 방문 타이틀카드 부제
const SUBTITLE = {
  town: '모든 길이 시작되는 곳', forest: '숨이 막히는 곳', volcano: '식지 않는 불의 땅',
  cathedral: '종이 멈춘 그림자의 거리', cave: '축축한 포자의 둥지', mine: '꺼지지 않는 잿불', church: '마지막 기도가 끊긴 곳',
};

export function installExtras(World) {
  const P = World.prototype;

  /** 확장 오브젝트 배치. 처리했으면 true */
  P.placeExtra = function (ch, cx, cy, tx, ty) {
    const s = this.state, id = this.mapId;
    const solid = (key, depth = cy) => { const o = this.solids.create(cx, cy, key).setDepth(depth); this.objects.add(o); return o; };
    if (NPCS[ch] && this.M.safe) {
      const n = NPCS[ch];
      const o = solid(n.key);
      o.kind = 'npc'; o.npc = ch; o.label = n.name;
      this.npcs.add(o);
      this.bob(o);
      return true;
    }
    if ('456'.includes(ch) && this.M.safe) {
      const d = { 4: 'd1', 5: 'd2', 6: 'd3' }[ch];
      if (!s.flags['rescued_' + d]) return true;
      const r = RESCUE[d];
      const o = solid(r.key);
      o.kind = 'npc'; o.npc = 'r' + d; o.label = r.name;
      o.setTint(0xd6eaf8);
      this.bob(o);
      return true;
    }
    if (ch === 'V') {
      const done = s.flags['rescued_' + id];
      const o = solid(done ? 'cage_open' : 'cage');
      if (!done) { o.kind = 'cage'; o.label = '갇힌 사람 구하기'; }
      return true;
    }
    if (ch === 'x') {
      if (s.flags[`crack_${id}_${tx}_${ty}`]) return true;
      const o = solid('crack');
      o.kind = 'crack'; o.key = `crack_${id}_${tx}_${ty}`; o.label = '금 간 벽 (폭발로 부술 수 있다)';
      return true;
    }
    if (ch === 'p') { solid('ruin_pillar'); return true; }
    if (ch === 'm') { const o = this.add.image(cx, cy, 'blue_shrooms').setDepth(2); this.objects.add(o); this.tweens.add({ targets: o, alpha: 0.7, yoyo: true, repeat: -1, duration: 900 }); return true; }
    if (ch === 'c') { const o = solid('campfire'); this.tweens.add({ targets: o, y: o.y - 1, yoyo: true, repeat: -1, duration: 180, ease: 'Stepped' }); return true; } // 불꽃 일렁임 = 1px 들썩임(scaleY 1.08 비정수 배율 금지)
    if (ch === 'b' && this.M.world) { // 지역 장식: 테마 소품(없으면 기존 그림)
      if (this.placeDecorChar(cx, cy, tx, ty)) return true;
      const th = this.M.theme;
      solid(th === 'forest' ? 'big_tree' : th === 'volcano' ? 'deco_mine' : 'deco_church', cy + 8);
      return true;
    }
    return false;
  };

  // 필드 보스: 맵 minis[] (타일 좌표). 처치 플래그 mini_<map>_<x>_<y>
  P.placeMinis = function () {
    for (const m of this.M.minis || []) {
      const flag = `mini_${this.mapId}_${m.x}_${m.y}`;
      if (this.state.flags[flag]) continue;
      const cx = m.x * TILE + 8, cy = m.y * TILE + 8;
      const e = this.spawnEnemy(cx, cy, m.type);
      if (e) { e.mini = flag; e.home = { x: cx, y: cy }; }
    }
  };

  P.enemyTypeAt = function () {
    return Phaser.Utils.Array.GetRandom(this.M.enemies);
  };

  // ---------- NPC ----------
  // 퀘스트 대사(단계·단서·의뢰)가 있으면 그것만, 없으면 마을 단계(story.stage)별 평소 대사
  P.npcTalk = function (o) {
    const s = this.state, n = o.npc, st = s.story?.stage || 0;
    const q = this.questEvent({ type: 'talk', target: n });
    if (n === 'f' && !s.inv.rod) {
      addItem(s, 'rod');
      if (!q) return this.story([{ say: ['어부 할아범', '낚시를 해 본 적 있나? 이 낚싯대를 주지.', '물가에 서서 Space! 찌가 초록 칸에 들어왔을 때 다시 Space를 누르면 된다네.'] }]);
      this.ui.toast('낚싯대를 받았다', ITEMS.rod?.color || '#e8f6f3', 'loot');
    }
    if (n === 's') return this.story([...(q ? [] : [{ say: [o.label, ...NPC_LINES.s[st]] }]), ...(st < 2 && !q ? [{ say: [o.label, '화덕이 아직 식어 있어. 불이 다시 붙으면 장비를 강화해 주지.'] }] : []), { fn: () => this.ui.openShop(SMITH_SHOP, '브론의 대장간', true) }]);
    if (q) return;
    const lines = NPC_LINES[n]?.[st] || RESCUED_LINES[n];
    if (lines) this.story([{ say: [o.label, ...lines] }]);
    if (n === 'e') this.story([{ fn: () => this.villageInvest(o, () => this.elderReset(o)) }]);
  };

  // ---------- C-2 장로 스킬 초기화 ----------
  /** 대륙 재료(망각초·망각석·망각 종) 1개 = 초기화 1회, 최대 FORGET.max회. 재료가 없으면 어디서 나는지 귀띔 */
  /** 마을 복구 투자 의뢰(장로). 할 수 있는 단계가 없으면 바로 then() */
  P.villageInvest = function (o, then) {
    const s = this.state, v = nextInvest(s);
    if (!v) return then && then();
    const L = INVEST_LINES[v.id];
    this.ui.dialog(o.label, [...L.ask, { text: `${v.name} · ${costText(v)}\n${v.effect}.`, choices: [{ label: '맡긴다', value: 1 }, { label: '다음에', value: 0 }] }], (val) => {
      if (!val) return then && then();
      const miss = shortfall(s, v);
      if (miss.length) {
        const txt = miss.map((m) => (m.id === 'gold' ? `골드 ${m.need - m.have}` : `${ITEMS[m.id].name} ${m.need - m.have}`)).join(', ');
        return this.ui.dialog(o.label, [...INVEST_SHORT, `(모자람: ${txt})`]);
      }
      payInvest(s, v);
      sfx('level');
      this.ui.banner(v.name, '에버브루가 조금 더 시끄러워졌다', 'unlock');
      this.applyInvestVisuals && this.applyInvestVisuals();
      this.saveNow(true);
      this.ui.dialog(o.label, L.done);
    });
  };

  P.elderReset = function (o) {
    const s = this.state, used = s.flags.resetUsed || 0;
    const have = Object.values(FORGET.items).filter((id) => s.inv[id] > 0);
    if (used >= FORGET.max) return this.ui.dialog(o.label, ['망각의 힘은 이제 다 썼다. 지금 네 마법이 네 길이다.']);
    if (!have.length) {
      if (pointsSpent(s) > 0 && !s.flags.elderResetHint) {
        s.flags.elderResetHint = true;
        this.ui.dialog(o.label, ['배운 마법을 되돌리고 싶으냐?', '숲·화산·성당에 망각의 재료가 하나씩 잠들어 있다.', '보물상자 속이나, 운이 좋으면 낚싯줄 끝에서도 나온다지.', '가져오면 내가 되돌려 주마. 대륙마다 한 번, 많아야 세 번이다.']);
      }
      return;
    }
    const id = have[0];
    this.ui.dialog(o.label, [{ text: `${ITEMS[id].name}을(를) 가져왔구나. 배운 마법의 투자를 모두 되돌릴까? (남은 횟수 ${FORGET.max - used})`,
      choices: [{ label: '되돌린다', value: 1 }, { label: '그만둔다', value: 0 }] }], (v) => {
      if (!v) return;
      removeItem(s, id);
      refundAll(s);
      s.flags.resetUsed = used + 1;
      this.fx.spawn('heal', this.player.x, this.player.y + 8, { palette: ['#1b2631', '#b39ddb', '#ffffff'] });
      this.ui.toast(`마법 투자를 되돌렸다 — 포인트 환급 (남은 초기화 ${FORGET.max - used - 1}회)`, '#b39ddb');
      this.saveNow(true);
    });
  };

  /** 대륙 망각 재료를 줄지(대륙마다 한 번만). 줬으면 id */
  P.rollForget = function (chance) {
    const s = this.state, region = REGION_OF_MAP[this.mapId], id = FORGET.items[region];
    if (!id || s.flags['forget_' + region] || (() => { const r = rand(); devLog('forget', { region, p: chance, r, hit: r < chance }); return r >= chance; })()) return null;
    s.flags['forget_' + region] = true;
    return id;
  };

  P.freeCage = function (o) {
    const s = this.state, r = RESCUE[this.mapId];
    if (!r) return;
    s.flags['rescued_' + this.mapId] = true;
    o.setTexture('cage_open'); o.kind = null;
    addItem(s, r.reward[0], r.reward[1]);
    this.fx.spawn('collect', o.x, o.y, { palette: ['#1b4f72', '#aed6f1', '#ffffff'] });
    sfx('level');
    this.story([{ say: [r.name, r.line, `(${ITEMS[r.reward[0]].name} ×${r.reward[1]}을 받았다. 마을로 돌아가면 다시 만날 수 있다.)`] }]);
    this.questEvent({ type: 'rescue', target: this.mapId });
    this.saveNow(true);
  };

  // ---------- 숨은 벽 ----------
  P.breakCracks = function (x, y, r) {
    for (const o of [...this.objects.getChildren()]) {
      if (o.kind !== 'crack' || !o.active) continue;
      if ((o.x - x) ** 2 + (o.y - y) ** 2 > (r + 10) ** 2) continue;
      this.state.flags[o.key] = true;
      this.fx.spawn('bigBoom', o.x, o.y + 6);
      this.shake(250, 0.01);
      this.ui.toast('벽이 무너지며 숨겨진 길이 드러났다!', '#f7dc6f');
      sfx('level');
      o.destroy();
    }
  };

  // ---------- 낚시 ----------
  P.nearWater = function () {
    if (!this.M.world && !this.M.safe) return false;
    const p = this.player, tx = Math.floor(p.x / TILE), ty = Math.floor((p.y + 4) / TILE);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.grid[ty + dy]?.[tx + dx] === '~') return true;
    return false;
  };
  P.startFish = function () {
    const s = this.state;
    if (!s.inv.rod) return this.ui.toast('낚싯대가 없다. 마을 어부를 찾아가 보자.', '#aaa');
    const lake = this.mapId === 'forest'; // 거울 호수: 은빛·황금 어종
    this.fishing = true;
    this.player.setVelocity(0, 0);
    this.ui.fishing(lake, (ok, quality) => {
      this.fishing = false;
      if (!ok) { this.ui.toast('...놓쳤다!', '#aaa'); sfx('fail'); return; }
      const roll = rand() + quality * 0.15; devLog('fish', { lake, quality, roll });
      const fish = lake && roll > 1.0 ? 'fish_gold' : lake && roll > 0.55 ? 'fish_silver' : roll > 0.9 ? 'fish_silver' : 'fish_carp';
      addItem(s, fish);
      if (fish === 'fish_gold') s.flags.caught_fish_gold = true;
      const fg = this.rollForget(FORGET.fish);
      if (fg) { addItem(s, fg); this.ui.toast(`✦ 낚싯줄에 ${ITEMS[fg].name}이(가) 걸려 올라왔다!`, ITEMS[fg].color, 'loot'); }
      this.giveHint({ fish_carp: 'fish_soup', fish_silver: 'silver_tonic', fish_gold: 'gold_elixir' }[fish], '낚시');
      this.fx.spawn('collect', this.player.x, this.player.y - 6, { palette: ['#1b4f72', '#5dade2', '#ffffff'] });
      this.ui.toast(`${ITEMS[fish].name}을(를) 낚았다!${fish === 'fish_gold' ? ' ✨' : ''}`, ITEMS[fish].color, 'loot');
      sfx('level');
      this.giveExp(fish === 'fish_gold' ? 40 : 4);
      this.questEvent({ type: 'collect', target: fish });
    });
  };

  // ---------- 환경 FX ----------
  P.setupAmbient = function () {
    for (const em of this.ambients || []) em.destroy();
    this.ambients = [];
    this.ui.setVignette(VIGNETTE[this.M.theme] || '');
    for (const cfg of AMBIENT[this.M.theme] || []) {
      if (!this.textures.exists(cfg.tex)) continue;
      const sc = cfg.scale || [1, 0.6];
      const a0 = cfg.alpha ?? 0.55;
      this.ambients.push(this.add.particles(0, 0, cfg.tex, {
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-20, -20, 520, 310) },
        lifespan: cfg.life || 5000, frequency: 1000 / (cfg.qty * 10), quantity: 1,
        speedX: { min: (cfg.speedX || [-5, 5])[0], max: (cfg.speedX || [-5, 5])[1] }, speedY: { min: -4, max: 4 },
        gravityY: cfg.gravityY || 0, scale: { start: sc[0], end: sc[1] }, alpha: { start: a0, end: 0 },
        rotate: { min: 0, max: 360 }, tint: cfg.tint, blendMode: cfg.tex === 'amb_leaf' || cfg.tex === 'amb_petal' ? 'NORMAL' : 'ADD',
      }).setDepth(790));
    }
  };
  P.updateAmbient = function () {
    const v = this.cameras.main.worldView;
    for (const em of this.ambients || []) em.setPosition(v.x, v.y);
  };
  /** 지역명 타이틀카드: 첫 방문은 크게+부제, 재방문은 작게 */
  P.showAreaTitle = function () {
    const k = 'visited_' + this.mapId, first = !this.state.flags[k];
    this.state.flags[k] = true;
    this.ui.setArea(this.M.name, undefined, first ? SUBTITLE[this.M.theme] || '' : null);
  };

  // ---------- 좌표·지도 ----------
  P.locationText = function () {
    const p = this.player, tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
    const reg = this.M.world ? this.M.name + ' · ' : '';
    return `${reg}X ${tx} · Y ${ty}`;
  };
  P.mapMarks = function () {
    const marks = [];
    for (const e of this.enemies.getChildren()) if (e.active) marks.push([e.x / TILE, e.y / TILE, e.isBoss || e.def.mini ? '#ff3b3b' : '#ff8a8a', e.isBoss || e.def.mini ? 3 : 2]);
    for (const o of this.objects.getChildren()) {
      if (o.kind === 'link') marks.push([o.x / TILE, o.y / TILE, o.locked ? '#7f8c8d' : '#c39bd3', 3]);
      else if (o.kind === 'merchant' || (o.kind === 'npc' && o.npc === 's') || (o.kind === 'door' && (o.door.talk === 'merchant' || o.door.talk === 's'))) marks.push([o.x / TILE, o.y / TILE, '#e8a33d', 3]); // 상점·대장간
      else if (o.kind === 'bed' || (o.kind === 'door' && o.door.rest)) marks.push([o.x / TILE, o.y / TILE, '#9fa8ff', 3]); // 휴식처
      else if (o.kind === 'npc') marks.push([o.x / TILE, o.y / TILE, '#f7dc6f', 3]);
      else if (o.kind === 'chest') marks.push([o.x / TILE, o.y / TILE, '#f1c40f', 2]);
      else if (o.kind === 'cage') marks.push([o.x / TILE, o.y / TILE, '#5dade2', 3]);
      else if (o.kind === 'cauldron') marks.push([o.x / TILE, o.y / TILE, '#2ad4c0', 3]);
    }
    if (this.navPt) marks.push([this.navPt.x / TILE, this.navPt.y / TILE, this.navKind === 'sub' ? '#5ee6d0' : '#ffd166', 3]); // 퀘스트 목표 핀(메인 금·서브 청록)
    return marks;
  };
}
