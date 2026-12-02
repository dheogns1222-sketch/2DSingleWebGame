// World 씬 믹스인: interact
import Phaser from 'phaser';
import { TILE, MAPS, ITEMS, ENEMIES, MERCHANT_LINES, MERCHANT_HINTS, SIGN_HINTS, PUZZLE_HINTS } from '../data.js';
import { stats, addItem, removeItem, hint } from '../state.js';
import { sfx } from '../audio.js';
import { MISSIONS } from './constants.js';

export const interactMethods = {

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
  },

  isHighlightable(o) {
    if (o.kind === 'cauldron' || o.kind === 'npc' || o.kind === 'merchant') return true;
    if (o.kind === 'puzzle' && String(o.texture.key).startsWith('flower')) return true;
    if (o.kind === 'gather' && o.item === 'herb') return true;
    return false;
  },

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
  },

  hideHighlight() {
    if (!this.hl) return;
    for (const p of this.hl.parts) p.destroy();
    this.hl.pop.destroy();
    this.hl = null;
  },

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
    this.ui.toast('보물상자를 열었다!', '#f1c40f', 'loot');
    if (o.key === 'chest_field_11_60') this.grantSkill('rune_circle', '옛 연금술사의 보물');
    sfx('level');
    this.saveNow(true);
  },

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
      this.ui.toast(`+ ${ITEMS[o.item].name} ×${n}`, ITEMS[o.item].color, 'loot');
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
  },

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
  },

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
  },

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
  },

  clearMission() {
    this.mission = null;
    if (this.missionArrow) { this.missionArrow.destroy(); this.missionArrow = null; }
  },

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
  },

  updateMission() {
    if (!this.mission) return;
    if (this.state.flags[this.mission.flag]) return this.clearMission(); // 미션 수행 완료
    const t = this.missionTarget();
    const p = this.player;
    if (!t) return this.missionArrow.setVisible(false);
    const a = Phaser.Math.Angle.Between(p.x, p.y, t.x, t.y);
    const near = Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) < 28;
    this.missionArrow.setVisible(!near).setRotation(a).setPosition(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20);
  },
};
