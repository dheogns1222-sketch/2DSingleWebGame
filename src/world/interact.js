// World 씬 믹스인: interact
import Phaser from 'phaser';
import { TILE, MAPS, ITEMS, ENEMIES, MERCHANT_LINES, MERCHANT_HINTS, SIGN_HINTS, PUZZLE_HINTS, FORGET, MANA, shopList } from '../data.js';
import { stats, addItem, removeItem } from '../state.js';
import { sfx } from '../audio.js';
import { rand } from '../sim/rng.js';
import { PUZZLE_TEXT } from '../story/lines.js';
import { makeLabel, placeLabel, removeLabel } from './worldlabels.js';
const escHtml = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export const interactMethods = {

  nearby() {
    const p = this.player;
    let best = null, bd = 22 * 22;
    // 대형 솥은 solids 그룹이라 objects에 없음 → 후보에 직접 포함
    const cands = this.objects.getChildren().concat(this.cauldronBig ? [this.cauldronBig] : []);
    for (const o of cands) {
      if (!o.kind || !o.active || o.kind === 'link') continue;
      // 충돌체가 있으면 기준점 대신 충돌 박스까지의 최단거리(큰 오브젝트도 옆에 서면 잡힘)
      const b = o.body;
      const qx = b ? Phaser.Math.Clamp(p.x, b.left, b.right) : o.x;
      const qy = b ? Phaser.Math.Clamp(p.y, b.top, b.bottom) : o.y;
      const d = (qx - p.x) ** 2 + (qy - p.y) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    this.focus = best;
    const label = best && {
      chest: '보물상자 열기', spring: '마력 샘 마시기', cauldron: '솥에서 연성', merchant: '피오나와 대화', bed: '쉬기 (회복·저장)', sign: '읽기', gather: `${ITEMS[best.item]?.name} 채집`,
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
    if (o.kind === 'cauldron' || o.kind === 'npc' || o.kind === 'merchant' || o.kind === 'spring') return true;
    if (o.kind === 'puzzle' && String(o.texture.key).startsWith('flower')) return true;
    if (o.kind === 'gather' && o.item === 'herb') return true;
    return false;
  },

  /** 가까운 오브젝트 주위 흰 테두리(1px 4방향 실루엣) + 오른쪽 팝업. 거리(22px)를 벗어나면 nearby()가 해제한다. */
  showHighlight(o, label) {
    const h = this.hl;
    const alive = h && h.parts.every((p) => p.active) && h.pop.isConnected;
    if (!alive || h.target !== o || h.texKey !== o.texture.key) {
      this.hideHighlight();
      const parts = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) =>
        this.add.image(0, 0, o.texture.key, o.frame.name).setTintFill(0xffffff).setData('d', [dx, dy]));
      const pop = makeLabel('wl-pop'); // DOM 안내(화면 해상도) — 다른 UI와 같은 글꼴·크기
      this.hl = { target: o, texKey: o.texture.key, parts, pop };
    }
    const { parts, pop } = this.hl;
    for (const p of parts) {
      const [dx, dy] = p.getData('d');
      p.setPosition(o.x + dx, o.y + dy).setOrigin(o.originX, o.originY).setScale(o.scaleX, o.scaleY)
        .setFlipX(o.flipX).setDepth(o.depth - 0.01).setAlpha(o.alpha);
    }
    const html = `<b>Space</b>${escHtml(label || '상호작용')}`;
    if (pop.dataset.html !== html) { pop.innerHTML = html; pop.dataset.html = html; }
    const right = o.x + o.displayWidth * (1 - o.originX) + 4;
    const cy = o.y - o.displayHeight * (o.originY - 0.5);
    // 화면 오른쪽을 넘으면 왼쪽에 띄운다
    const r = placeLabel(this, pop, right, cy, 0, 0.5);
    if (r.right > r.rect.right - 4) placeLabel(this, pop, o.x - o.displayWidth * o.originX - 4, cy, 1, 0.5);
  },

  hideHighlight() {
    if (!this.hl) return;
    for (const p of this.hl.parts) p.destroy();
    removeLabel(this.hl.pop);
    this.hl = null;
  },

  useSpring(o) {
    const s = this.state, left = Math.ceil(((this.springT?.[this.mapId] || 0) - this.time.now) / 1000);
    if (left > 0) return this.ui.toast(`마력 샘이 다시 차오르는 중 (${left}초)`, '#5ee6d0');
    const st = stats(s);
    s.mp = st.mp;
    (this.springT ||= {})[this.mapId] = this.time.now + MANA.SPRING_CD * 1000;
    o.setAlpha(0.45);
    this.time.delayedCall(MANA.SPRING_CD * 1000, () => o.active && o.setAlpha(1));
    this.fx.spawn('heal', this.player.x, this.player.y + 8, { palette: ['#0b3b36', '#5ee6d0', '#ffffff'] });
    this.ui.toast('마력 샘: 마력이 가득 찼다', '#5ee6d0');
    sfx('level');
  },

  openChest(o) {
    const s = this.state;
    s.flags[o.key] = true;
    o.setTexture('chest_open');
    o.kind = null;
    const pool = (this.M.enemies || ['slime']).map((e) => ENEMIES[e].drop[0]).concat(['herb', 'water', 'glowshroom']);
    const n = Phaser.Math.Between(2, 3);
    for (let i = 0; i < n; i++) this.dropItem(o.x, o.y + 6, Phaser.Utils.Array.GetRandom(pool));
    const gold = Phaser.Math.Between(15, 40) * ({ forest: 1, d1: 2, d1b: 2, volcano: 2, d2: 3, d2b: 3, cathedral: 3, d3: 4, d3b: 4, distillery: 5 }[this.mapId] || 1);
    this.dropItem(o.x, o.y + 6, 'gold', gold);
    if (this.M.potionChest !== false && rand() < 0.5) this.dropItem(o.x, o.y + 6, 'hp_potion');
    const fg = this.rollForget(FORGET.chest); // C-2 대륙 망각 재료
    if (fg) { this.dropItem(o.x, o.y + 6, fg); this.ui.toast(`✦ 상자 깊은 곳에 ${ITEMS[fg].name}이(가) 있다`, ITEMS[fg].color, 'loot'); }
    this.fx.spawn('collect', o.x, o.y, { palette: ['#7d6608', '#f1c40f', '#ffffff'] });
    this.ui.toast('보물상자를 열었다!', '#f1c40f', 'loot');
    if (o.key === 'chest_forest_32_7' && !this.state.flags.bonus_rune) { this.state.flags.bonus_rune = true; this.ui.toast('✦ 옛 연금술사의 보물: 마법 포인트 +1', '#f7dc6f'); }
    sfx('level');
    this.saveNow(true);
  },

  interact() {
    const o = this.focus;
    if (!o) { if (this.nearWater()) this.startFish(); return; }
    const s = this.state;
    sfx('ui');
    if (o.kind === 'chest') return this.openChest(o);
    if (o.kind === 'spring') return this.useSpring(o);
    if (o.kind === 'npc') return this.npcTalk(o);
    if (o.kind === 'door') return this.doorTalk(o);
    if (o.kind === 'cage') return this.freeCage(o);
    if (o.kind === 'crack') return this.ui.toast('금이 간 벽이다. 강한 폭발이라면...', '#f7dc6f');
    if (o.kind === 'cauldron') {
      // 솥(뭉치)과 대화: 퀘스트 대사가 있으면 먼저 듣고 솥을 연다
      if (s.flags.invest_3) { const st = stats(s); if (s.hp < st.hp || s.mp < st.mp) { s.hp = st.hp; s.mp = st.mp; this.fx.spawn('heal', this.player.x, this.player.y + 8); this.ui.toast('종소리가 남아 있다. 체력·마력 가득', '#fff3a0'); } }
      if (this.questEvent({ type: 'talk', target: 'cauldron' })) this.story([{ fn: () => this.ui.openCauldron() }]);
      else this.ui.openCauldron();
    }
    else if (o.kind === 'merchant') {
      const i = s.talk % MERCHANT_LINES.length;
      const [who, ...lines] = MERCHANT_LINES[i];
      const h = MERCHANT_HINTS[i];
      s.talk++;
      this.story([{ say: [who, ...lines] }]);
      this.questEvent({ type: 'talk', target: 'merchant' });
      this.story([{ fn: () => { if (h) this.giveHint(h, '피오나의 귀띔'); this.ui.openShop(shopList(s)); } }]);
    } else if (o.kind === 'bed') {
      const st = stats(s);
      s.hp = st.hp; s.mp = st.mp;
      this.fx.spawn('heal', this.player.x, this.player.y + 8);
      this.saveNow();
    } else if (o.kind === 'sign') {
      const [title, ...lines] = this.M.signs[o.idx] || ['표지판', '...'];
      const key = `${this.mapId}:${o.idx}`;
      this.story([{ say: [title, ...lines] }]);
      this.questEvent({ type: 'read', target: key }); // 단서·의뢰(게시판)
      const h = SIGN_HINTS[key];
      if (h) this.story([{ fn: () => this.giveHint(h, title) }]);
    } else if (o.kind === 'gather') {
      if (o.used) return this.ui.toast('지금은 더 없다. 다시 들르면 자라 있겠지.', '#aaa');
      const n = Phaser.Math.Between(1, 2);
      addItem(s, o.item, n);
      o.used = true;
      o.setAlpha(0.35);
      this.fx.spawn('collect', o.x, o.y);
      this.ui.toast(`+ ${ITEMS[o.item].name} ×${n}`, ITEMS[o.item].color, 'loot');
      sfx('pick');
      this.questEvent({ type: 'collect', target: o.item, n });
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
    } else if (o.kind === 'gate') this.ui.toast(this.M.puzzle?.hint || '봉인문이 굳게 닫혀 있다.', '#d2b4de');
  },

  puzzle(o) {
    const s = this.state;
    const pz = this.M.puzzle;
    if (s.flags['puzzle_' + this.mapId]) return this.ui.toast('이미 깨어 있다.', '#aaa');
    if (pz.type === 'flowers') {
      this.flowerSeq = this.flowerSeq || [];
      const step = this.flowerSeq.length;
      const P = PUZZLE_TEXT[this.mapId] || PUZZLE_TEXT.default;
      if (this.flowerSeq.includes(o.idx)) return this.ui.toast(P.already, '#aaa');
      if (pz.order[step] === o.idx) {
        // 맞음: 부드럽게 피어나는 연출(폭발 대신) + 몇 번째인지 알려 준다
        this.flowerSeq.push(o.idx);
        o.setTint(0xfff3b0);
        this.tweens.add({ targets: o, scaleX: 1.15, scaleY: 1.15, yoyo: true, duration: 160 });
        this.fx.spawn('bloom', o.x, o.y - 2, { palette: P.bloom });
        sfx('pick');
        const n = this.flowerSeq.length, total = pz.order.length;
        if (n === total) { this.puzzleFails = 0; this.solvePuzzle(); }
        else this.ui.toast(P.right(n, total), '#d5f5e3');
      } else {
        // 틀림: 밝힌 것들이 시들고 처음부터. 실패가 쌓이면 힌트를 점점 자세히
        this.flowerSeq = [];
        this.puzzleFails = (this.puzzleFails || 0) + 1;
        for (const f of this.puzzleParts) { f.setTint(0x6e6e6e); this.time.delayedCall(700, () => f.active && f.clearTint()); }
        this.fx.spawn('poof', o.x, o.y, { palette: ['#2c2c2c', '#7f8c8d', '#bdc3c7'] });
        sfx('fail');
        const k = this.puzzleFails;
        if (k === 1) this.ui.toast(P.wrong, '#f5b7b1');
        else if (k === 2) this.ui.toast(pz.hint || P.wrong, '#f9e79f');
        else {
          // 왼쪽부터 몇 번째가 다음 차례인지(첫 번째) 알려 준다
          const byX = [...this.puzzleParts].sort((a, b) => a.x - b.x);
          const pos = byX.findIndex((f) => f.idx === pz.order[0]) + 1;
          this.ui.dialog('뭉치', P.nudge(pos));
        }
      }
    } else if (pz.type === 'crystals') {
      if (!pz.noLight && !(s.buffs.light > 0)) return this.ui.toast('너무 어두워서 결정의 홈이 보이지 않는다. (빛의 물약)', '#fff3a0');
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
    if (h) this.giveHint(h, '퍼즐 보상');
    this.giveExp(10);
    this.questEvent({ type: 'solve', target: this.mapId });
    this.saveNow(true);
  },
};
