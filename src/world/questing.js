// World 씬 믹스인: 퀘스트·단서·네비·스토리 연출 연결
// 이벤트 → sim/quests 엔진 → sim/storyFlow 계획 → 배너·대화 큐·보상·추적기
import Phaser from 'phaser';
import { TILE, MAPS, ITEMS } from '../data.js';
import { addItem } from '../state.js';
import { sfx } from '../audio.js';
import { startQuest, questEvent as engineEvent, addClue, navTarget, trackedLine } from '../sim/quests.js';
import { REGION_LV } from '../sim/levelDesign.js';
import { nextHop } from '../sim/mapPath.js';
import { giveHint as revealHint } from '../sim/recipeHints.js';
import { cluesFor, offersFor, planStory, nextChunk, memoryNo, pendingEnding, needsFinale, endingScene, onceKey, cathedralLit, LIGHT_QUEST } from '../sim/storyFlow.js';
import { QUESTS, COMBOS } from '../story/quests.js';
import { CLUES } from '../story/clues.js';
import { SCENES, ENDING_CHOICE, sceneFor } from '../story/scenes.js';
import { BOSS_LINES, foreshadowDue } from '../story/lines.js';

export const STORY = { QUESTS, COMBOS, CLUES };
const IDLE_HINT = 30;   // 초: 진행·맵 이동 없이 이만큼 지나면 뭉치 귀띔
const FOOT_TIME = 20;   // 초: 첫 방문 맵에서 빛 발자국을 뿌리는 시간

// 퀘스트 챕터: 메인은 m1=프롤로그, m2~m5=1~4장. 서브는 권장 레벨 시작값으로 같은 장에 묶는다
// 내비 색: 메인 = 금색, 서브 = 청록 (미니맵 핀도 같은 색)
export const NAV_COL = { main: 0xffd166, sub: 0x5ee6d0 };
const CHAPTERS = ['프롤로그 · 말하는 솥', '1장 · 포자 숲', '2장 · 잿불 화산', '3장 · 그림자 성당', '4장 · 검은 증류소'];
const CH_REGION = [null, 'forest', 'volcano', 'cathedral', 'distillery'];
export function chapterOf(id, q) {
  const m = /^m(\d+)$/.exec(id);
  const ch = m ? Math.min(4, +m[1] - 1) : (q.recLv?.[0] ?? 1) >= 9 ? 3 : (q.recLv?.[0] ?? 1) >= 5 ? 2 : 1;
  const r = CH_REGION[ch], range = r ? REGION_LV[r] : [1, 3];
  return { ch, chName: CHAPTERS[ch], recLv: range.join('~') };
}
export const questingMethods = {

  // ---------- 이벤트 ----------
  /** 게임 이벤트 하나 → 퀘스트 진행·단서·의뢰. 반환 = 큐에 넣은 연출(beat) 수 (0이면 아무 일 없음) */
  questEvent(evt) {
    const s = this.state;
    if (!s) return 0;
    const ch = engineEvent(s, evt, STORY);
    let dirty = false;
    for (const id of cluesFor(s, evt, CLUES)) ch.push(...addClue(s, id, STORY));
    for (const id of offersFor(s, evt, QUESTS)) {
      // v1에서 구출 보상을 이미 다 받았으면 장로의 부탁은 완료 처리만
      if (id === 's1' && s.flags.rescue_done) { s.quests.done.push(id); dirty = true; continue; }
      // 요청 6: 성당 횃불을 이미 밝혔으면(구 세이브 이관 포함) 횃불 퀘스트는 완료 처리만
      if (id === LIGHT_QUEST && cathedralLit(s)) { s.quests.done.push(id); dirty = true; continue; }
      ch.push(...startQuest(s, id, QUESTS));
    }
    if (dirty && !ch.length) { this.refreshTracker(); this.saveNow(true); }
    return this.applyChanges(ch) || this.foreshadow(evt);
  },
  /** 최종 보스 복선(A): 퀘스트 진행이 없는 솥 대화에서 군주 처치 단계별 대사 1개(한 번씩). 반환 = 넣은 beat 수 */
  foreshadow(evt) {
    if (evt.type !== 'talk' || evt.target !== 'cauldron') return 0;
    const f = foreshadowDue(this.state.flags);
    if (!f) return 0;
    this.state.flags[f.flag] = true;
    this.story([{ say: f.say }]);
    this.saveNow(true);
    return 1;
  },
  /** 군주 처치 직후 복선 대사(BOSS_LINES: 검은 김 → 기억 공백 → 얼룩). 없으면 빈 배열 */
  bossAfterBeats(id) { return BOSS_LINES[id] ? [{ say: BOSS_LINES[id] }] : []; },
  /** 진행 중 퀘스트를 마지막 단계로 감는다(요청 6: 화로를 조사보다 먼저 찾은 경우). 다음 이벤트가 완료를 낸다 */
  fastForwardQuest(id) {
    const a = this.state?.quests.active[id];
    if (a && QUESTS[id]) { a.step = QUESTS[id].steps.length - 1; a.n = 0; a.advanced = true; }
  },
  startQuestUI(id) { return this.state ? this.applyChanges(startQuest(this.state, id, QUESTS)) : 0; }, // 타이틀로 나간 뒤 늦은 호출 무시

  applyChanges(ch) {
    if (!ch.length) return 0;
    const s = this.state;
    const plan = planStory(ch, STORY);
    for (const r of plan.rewards) this.giveReward(r);
    if (plan.stage != null) s.story.stage = Math.max(s.story.stage || 0, plan.stage);
    for (const b of plan.banners) this.ui.banner(...b);
    if (plan.banners.length) { sfx('level'); this.ui.setFace('happy', 1500); }
    this.story(plan.beats);
    this.idleT = 0; this.idleShown = false;
    this.navT = 0;
    this.refreshTracker();
    this.saveNow(true);
    return plan.beats.length;
  },

  giveReward({ quest, reward: r }) {
    const s = this.state, title = QUESTS[quest]?.title || '';
    const parts = [];
    // 장로의 부탁: v1에서 구출 1명당 80G를 미리 받았다면 그만큼 뺀다
    const gold = (r.gold || 0) - (quest === 's1' ? 80 * (s.flags.rescue_paid || 0) : 0);
    if (gold > 0) { s.gold += gold; parts.push(`${gold} G`); }
    if (r.exp) { this.giveExp(r.exp); parts.push(`경험치 ${r.exp}`); }
    for (const [id, n] of Object.entries(r.items || {})) { addItem(s, id, n); parts.push(`${ITEMS[id]?.name || id} ×${n}`); }
    if (parts.length) this.ui.toast(`보상: ${parts.join(' · ')}`, '#f7dc6f', 'loot');
    if (r.skill) this.grantSkill(r.skill, title);
    if (r.points) this.ui.toast(`✦ 마법 포인트 +${r.points} (${title})`, '#f7dc6f');
    for (const h of r.hints || []) this.giveHint(h, title);
  },

  /** 레시피 힌트 +1 단계 공개 → 배너. 해금되면 솥이 반짝인다 */
  giveHint(id, source = '') {
    const r = revealHint(this.state, id, 1);
    if (!r.changed) return false;
    if (r.unlocked) {
      this.ui.banner(`조합법 해금: ${ITEMS[id].name}`, source, 'recipe');
      for (const o of this.objects?.getChildren() || []) if (o.kind === 'cauldron') this.tweens.add({ targets: o, scale: 1.25, yoyo: true, repeat: 3, duration: 220 });
    } else this.ui.banner(`새 조합 단서: ${r.shown}`, source, 'recipe');
    return true;
  },

  // ---------- 연출 큐 (Task 7: story([{scene}|{say}|{fn}]) 로 끼워 넣는다) ----------
  story(beats) { (this.storyQ ||= []).push(...beats); },
  /** update에서 ui가 비어 있을 때만 한 덩어리씩 재생 → 대화가 겹치지 않는다 */
  pumpStory() {
    if (!this.storyQ?.length) return;
    const c = nextChunk(this.storyQ);
    if (c.fn) c.fn();
    else if (c.scene) {
      // 기억 컷은 한 번만 (story.memories로 판정)
      const k = onceKey(c.scene), m = memoryNo(c.scene), st = this.state.story;
      if (k && st.memories.includes(k)) return;
      if (k) { st.memories.push(k); if (m) st.stage = Math.max(st.stage || 0, m); this.saveNow(true); }
      this.playScene(c.scene);
    }
    else if (c.lines) this.ui.dialog(c.lines[0].who, c.lines);
    else if (c.hints) for (const h of c.hints) this.giveHint(h, c.src); // 단계 보상 레시피 힌트(step.hints)
  },
  playScene(id, onDone) {
    if (!SCENES[id]) return onDone && onDone();
    this.ui.cinematic(this.sceneShots(sceneFor(id, SCENES[id], this.state && this.state.flags)), onDone);
  },
  /** 엔딩 분기: 선택 → story.ending 저장 → 엔딩 컷 → 엔딩 화면 → 마을(stage 3)에서 계속 */
  startEnding() {
    const s = this.state;
    if (s && needsFinale(s)) this.startQuestUI('m5'); // 구 세이브 이전: 사제 처치 뒤 증류소 퀘스트
    if (!s || !pendingEnding(s)) return;
    // 진실 컷을 못 보고 끊겼으면 먼저
    if (!s.story.memories.includes('truth')) {
      s.story.memories.push('truth'); this.saveNow(true);
      return this.playScene('TRUTH', () => this.startEnding());
    }
    const C = ENDING_CHOICE;
    this.ui.dialog('뭉치', [...C.lead, { text: C.q, choices: C.options.map((o) => ({ label: o.label, value: o.id })) }], (id) => {
      s.story.ending = id || 'reseal';
      s.story.stage = 3;
      s.map = 'town'; s.at = 'P'; // 엔딩 도중 새로고침해도 마을에서 재개
      this.saveNow(true);
      this.playScene(endingScene(s.story.ending), () => this.ui.ending(s, () => {
        this.enterMap('town', 'P');
        this.refreshTracker();
        this.saveNow(true);
      }, s.story.ending));
    });
  },
  /** 컷 데이터(bgTile·sprites[].key) → ui.cinematic 형식(bg·src) */
  sceneShots(list) {
    const img = (k) => { try { return this.textures.getBase64(k); } catch { return ''; } };
    const tile = (i) => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 16;
        c.getContext('2d').drawImage(this.textures.get('tiles').getSourceImage(), i * 16, 0, 16, 16, 0, 0, 16, 16);
        return c.toDataURL();
      } catch { return ''; }
    };
    return list.map((sh) => ({ ...sh, bg: sh.bgTile != null ? tile(sh.bgTile) : sh.bg, sprites: (sh.sprites || []).map((p) => ({ ...p, src: p.src || img(p.key) })) }));
  },

  // ---------- 추적기·퀘스트 창 ----------
  /** 추적 줄: 숨은 단계는 '??? — hint' */
  trackLine() {
    const s = this.state;
    const t = s && trackedLine(s, STORY);
    if (t?.hidden) t.text = `??? — ${QUESTS[t.quest].steps[s.quests.active[t.quest].step].hint || ''}`;
    return t;
  },
  refreshTracker() { if (this.state) this.ui.setTracker(this.trackLine()); },

  questSource() {
    const s = this.state;
    if (!s) return null;
    const one = (id) => {
      const q = QUESTS[id], a = s.quests.active[id], done = s.quests.done.includes(id);
      return {
        id, title: q.title, desc: q.desc, done, ...chapterOf(id, q),
        steps: q.steps.map((st, i) => {
          const past = done || (a && i < a.step);
          return { text: st.text, done: past, current: !!a && i === a.step, hidden: !!st.hidden && !past && !s.flags[`reveal_${id}_${i}`] };
        }),
      };
    };
    const ids = Object.keys(QUESTS).filter((id) => s.quests.active[id] || s.quests.done.includes(id));
    return {
      main: ids.filter((id) => QUESTS[id].kind === 'main').map(one),
      sub: ids.filter((id) => QUESTS[id].kind !== 'main').map(one),
      clues: s.clues.map((c) => ({ title: CLUES[c]?.title || c, text: CLUES[c]?.desc || '' })),
    };
  },

  // ---------- 네비: 화살표·미니맵 핀·첫 방문 발자국·뭉치 귀띔 ----------
  navReset() {
    this.navPt = null; this.navT = 0;
    if (this.navArrow) this.navArrow.setVisible(false);
  },
  nearestObj(pred) {
    const p = this.player;
    let best = null, bd = Infinity;
    for (const o of this.objects.getChildren()) {
      if (!o.active || !pred(o)) continue;
      const d = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    return best && { x: best.x, y: best.y };
  },
  /** 목표 지점(월드 좌표). 다른 맵이면 그 맵으로 가는 다음 출입구 */
  navPoint() {
    const tq = trackedLine(this.state, STORY)?.quest;
    this.navKind = tq && QUESTS[tq].kind === 'main' ? 'main' : 'sub';
    const nav = navTarget(this.state, STORY);
    if (!nav) return null;
    if (nav.map === this.mapId) {
      if (nav.tile) return { x: nav.tile[0] * TILE + TILE / 2, y: nav.tile[1] * TILE + TILE / 2 };
      return this.nearestObj((o) => o.kind === nav.find && !o.on && !o.used);
    }
    const hop = nextHop(this.mapId, nav.map, MAPS, this.state.flags);
    if (!hop) return null;
    const link = this.M.links[hop.link];
    return this.nearestObj((o) => o.kind === 'link' && o.link === link);
  },
  updateNav(dt) {
    const p = this.player;
    if ((this.navT -= dt) <= 0) { this.navT = 0.25; this.navPt = this.navPoint(); }
    if (!this.navArrow?.active || this.navArrow.kind !== this.navKind) {
      this.navArrow?.destroy();
      const g = this.navArrow = this.add.graphics().setDepth(1500).setAlpha(0.6);
      g.kind = this.navKind;
      g.fillStyle(NAV_COL[this.navKind] || NAV_COL.main, 1).lineStyle(1, 0x000000, 1);
      g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -5); g.lineTo(-1, 0); g.lineTo(-4, 5); g.closePath(); g.fillPath(); g.strokePath();
    }
    const t = this.navPt;
    if (!t) this.navArrow.setVisible(false);
    else {
      const a = Phaser.Math.Angle.Between(p.x, p.y, t.x, t.y);
      const near = Phaser.Math.Distance.Between(p.x, p.y, t.x, t.y) < 28;
      this.navArrow.setVisible(!near).setRotation(a).setPosition(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20);
      // 첫 방문 맵: 2초마다 목표 쪽으로 빛 발자국 3개
      if (this.footLeft > 0 && !near) {
        this.footLeft -= dt;
        if ((this.footT = (this.footT || 0) - dt) <= 0) {
          this.footT = 2;
          for (let i = 1; i <= 3; i++) {
            const f = this.add.circle(p.x + Math.cos(a) * 16 * i, p.y + 6 + Math.sin(a) * 16 * i, 2, 0xfff3a0, 0).setDepth(2);
            this.tweens.add({ targets: f, alpha: { from: 0.9, to: 0 }, delay: i * 180, duration: 1400, onComplete: () => f.destroy() });
          }
        }
      }
    }
    // 뭉치 귀띔: 30초간 진행·이동이 없으면 현재 단계 한 줄 (설정에서 끔)
    this.idleT = (this.idleT || 0) + dt;
    if (!this.idleShown && this.idleT > IDLE_HINT && this.settings.hints !== false) {
      this.idleShown = true;
      const l = this.trackLine();
      if (l?.text) this.ui.toast(`뭉치: "${l.text}"`, '#2ad4c0');
    }
  },
  /** 맵 진입 시: 네비 초기화 + 첫 방문 발자국 + enter 이벤트 */
  questEnterMap(id) {
    const f = this.state.flags;
    this.navReset();
    this.idleT = 0; this.idleShown = false;
    this.footLeft = f['visit_' + id] ? 0 : FOOT_TIME; this.footT = 0;
    f['visit_' + id] = 1;
    this.refreshTracker();
    this.questEvent({ type: 'enter', target: id });
  },
};
