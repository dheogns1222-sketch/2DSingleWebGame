import Phaser from 'phaser';
import { dmgTick } from '../world/dmgtext.js';
/* global __DEV__ */
import { TILE, VIEW_W, VIEW_H, MAPS, MANA, manaRegen } from '../data.js';
import { newState, stats, save, load, hasSave, loadSettings, saveSettings, SLOTS, slotInfo, currentSlot, setCurrentSlot } from '../state.js';
import { cpOf } from '../sim/levelDesign.js';
import { skillLv } from '../sim/skillLevels.js';
import { NOTICES } from '../data/notices.js';
import { darkCopyHidden } from '../sim/pixelMotion.js';
import { effTier, tierGainPct } from '../sim/skillTier.js';
import { buildArt, queueEmbedded } from '../art.js';
import { FxLayer } from '../fxlayer.js';
import { EnvLayer } from '../envlayer.js';
import { UI, setIconSource, setPortraitSource, embedPortrait } from '../ui.js';
import { setVolume, setBus, unlockAudio, duck, cauldronBubble } from '../audio.js';
import { installExtras } from '../world/extras.js';
import { installDecor } from '../world/decor.js';
import { maploaderMethods } from '../world/maploader.js';
import { combatMethods } from '../world/combat.js';
import { skillsMethods } from '../world/skills.js';
import { enemiesMethods } from '../world/enemies.js';
import { bossMethods } from '../world/boss.js';
import { interactMethods } from '../world/interact.js';
import { economyMethods } from '../world/economy.js';
import { questingMethods, STORY } from '../world/questing.js';
import { missedMemories } from '../sim/storyFlow.js';
import { newDash, tickDash, dashInfo } from '../sim/dash.js';
import { rebuildQuests, resettle } from '../sim/quests.js';

export class World extends Phaser.Scene {
  constructor() { super('World'); }

  preload() { queueEmbedded(this); }

  create() {
    buildArt(this);
    setIconSource((k) => { try { return this.textures.exists(k) ? this.textures.getBase64(k) : ''; } catch { return ''; } });
    setPortraitSource(embedPortrait);
    this.settings = loadSettings();
    setVolume(this.settings.volume); setBus('music', this.settings.musicVol ?? 0.6); setBus('amb', this.settings.ambVol ?? 0.6);
    this.fx = new FxLayer(this, VIEW_W, VIEW_H);
    this.env = new EnvLayer(this, VIEW_W, VIEW_H); // 보스 조우 환경 픽셀 연출
    this.ui = new UI(this);
    this.ui.setQuestSource(() => this.questSource());
    this.cool = {};
    // 디버그: 콘솔에서 __dbgSkill('ember', 5) → 해당 스킬을 Lv5로 맞추고 즉시 시전(시각 확인용)
    if (__DEV__) window.__dbgSkill = (id, lv) => this.dbgSkill(id, lv); // 개발 빌드만
    this.dashState = newDash(1); // Shift 순간이동 충전/쿨
    // 메이플스토리식: 방향키 이동 · Ctrl 공격 · A/S/D/F 스킬 · Del 물약 · Space 대화/상호작용
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,CTRL,Z,SPACE,ESC,ENTER,SHIFT,A,S,D,F,G,H');
    this.input.keyboard.addCapture('SPACE,UP,DOWN,LEFT,RIGHT,CTRL');
    this.input.keyboard.on('keydown', (ev) => this.onKey(ev));
    // Ctrl+S(저장)·Ctrl+D(북마크)·Ctrl+F(찾기) 같은 브라우저 단축키가 게임 조작과 겹치지 않게 막는다
    window.addEventListener('keydown', (ev) => {
      if (ev.ctrlKey && /^(a|s|d|f|e|i|k|b|z|arrow)/i.test(ev.key)) ev.preventDefault();
      if (ev.key === 'Alt') ev.preventDefault();
    }, { capture: true });
    this.input.on('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio, { once: true });
    this.state = null;
    this.showTitle();
  }

  // ================= 진행 =================
  showTitle() {
    this.clearMap();
    this.state = null;
    this.storyQ = [];
    this.navReset();
    this.ui.bossBar(null);
    document.body.classList.add('on-title');
    this.ui.title(hasSave(), (n) => { setCurrentSlot(n); this.startGame(newState(), true); this.saveNow(true); },
      (n) => { setCurrentSlot(n); this.startGame(load(n) || newState(), false); });
  }
  toTitle() { this.saveNow(true); this.showTitle(); }

  startGame(s, fresh) {
    document.body.classList.remove('on-title');
    this.state = s;
    while (s.slots.length < 6) s.slots.push(null);
    this.tut = null;
    this.dashState = newDash(dashInfo(s.equip).max); // 불러오기/새 게임 시 대시 초기화
    this.syncLevelSkills(false);
    if (s.flags.tree5Refund) { delete s.flags.tree5Refund; this.time.delayedCall(s.flags.treeReset ? 4200 : 1500, () => this.ui.toast(NOTICES.tree5Refund.text, NOTICES.tree5Refund.color)); }
    if (s.flags.treeReset) { delete s.flags.treeReset; this.time.delayedCall(1500, () => this.ui.toast('✦ 스킬 트리로 바뀌었다 — 마법 포인트를 모두 돌려받았다 (K에서 다시 투자)', '#f7dc6f')); }
    this.ui.tip(null);
    this.storyQ = [];
    if (fresh) {
      // 새 게임: INTRO 컷 → 마을 → 메인 1 '말하는 솥' + 튜토리얼
      this.clearMap();
      this.playScene('INTRO', () => {
        this.enterMap(s.map, 'P');
        this.startQuestUI('m1');
        this.startTutorial();
      });
    } else {
      const rebuilt = rebuildQuests(s, STORY); // v1 세이브: flags로 메인 체인 위치 복원 (1회)
      rebuilt.push(...resettle(s, STORY.QUESTS)); // 단계 삽입으로 밀린 v2 세이브 보정 (매 불러오기)
      this.enterMap(s.map, s.at || 'P');
      this.applyChanges(rebuilt); // 복원 중 완료된 보상 지급 — player 생성(enterMap) 후여야 레벨업 안전
      this.story([...missedMemories(s).map((scene) => ({ scene })), { fn: () => this.startEnding() }]); // 엔딩 선택 전 새로고침이면 재개 (이미 정했으면 무시)
    }
  }

  // ---------- 튜토리얼: 이동 → 솥 대화 → 연성 ----------
  startTutorial() {
    this.tut = { step: 'move', moved: 0 };
    this.ui.tip('<kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> 방향키로 걸어 보자');
  }
  updateTutorial(dt) {
    const t = this.tut;
    if (!t || !this.player) return;
    if (t.step === 'move') {
      if (this.player.body.speed > 10) t.moved += dt;
      if (t.moved > 1.2) { t.step = 'cauldron'; this.ui.tip('광장의 솥(뭉치)에게 다가가 <kbd>Space</kbd>'); }
    } else if (t.step === 'cauldron' && this.ui.mode === 'cauldron') {
      t.step = 'brew'; this.ui.tip('<b>들풀</b>과 <b>맑은 물</b>을 눌러 솥에 넣고 <b>연성!</b>');
    } else if (t.step === 'brew' && this.state.flags.firstBrew) {
      t.step = 'fight'; this.ui.tip('서문을 밟아 포자 숲으로. 싸울 땐 <kbd>Ctrl</kbd>, 마법은 <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd>');
      this.time.delayedCall(9000, () => { if (this.tut?.step === 'fight') { this.ui.tip(null); this.tut = null; } });
    } else if (t.step === 'fight' && this.mapId !== 'town') { this.ui.tip(null); this.tut = null; }
  }

  currentSlot() { return currentSlot(); }
  /** 내 전투력(C-1): 스탯 + 슬롯에 낀 스킬 레벨 */
  combatPower() {
    const s = this.state;
    if (!s) return 0;
    return cpOf(stats(s), Object.fromEntries(s.slots.filter(Boolean).map((id) => [id, skillLv(s, id)])), Object.fromEntries(s.slots.filter(Boolean).map((id) => [id, tierGainPct(effTier(s, id))]))); // 티어 위력 반영
  }
  /** 슬롯 1~5 요약: { n, label, sub } (빈 슬롯은 label null) */
  slotRows() {
    return Array.from({ length: SLOTS }, (_, i) => {
      const n = i + 1, s = slotInfo(n);
      if (!s) return { n, label: null, sub: '' };
      const when = s.savedAt ? new Date(s.savedAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      return { n, label: `Lv.${s.lv} · ${MAPS[s.map]?.name || ''}`, sub: `플레이 ${Math.floor(s.playTime / 60)}분${when ? ' · ' + when : ''}` };
    });
  }
  saveToSlot(n) {
    if (!this.state) return;
    setCurrentSlot(n);
    this.saveNow();
  }
  loadGame(n = currentSlot()) {
    const s = load(n);
    if (!s) return this.ui.toast('저장된 진행이 없다', '#f5b7b1');
    setCurrentSlot(n);
    this.startGame(s, false);
    this.ui.toast(`슬롯 ${n}을 불러왔다`, '#2ad4c0');
  }
  quitGame() {
    this.saveNow(true);
    this.clearMap();
    this.state = null;
    this.ui.tip(null);
    document.body.classList.add('on-title');
    try { window.close(); } catch {}
    const el = document.querySelector('#title');
    el.innerHTML = `<div class="title-box"><h1>또 만나요</h1><p class="sub">진행은 저장되었습니다</p><p class="dim">이제 이 탭을 닫아도 됩니다.</p><button data-t="back">타이틀로</button></div>`;
    el.classList.add('show');
    this.ui.mode = 'end';
    el.onclick = (e) => { if (e.target.closest('[data-t]')) { el.classList.remove('show'); this.ui.mode = null; this.showTitle(); } };
  }

  // ================= 입력 =================
  onKey(ev) {
    if (!this.state) return;
    const k = ev.key.toLowerCase();
    if (this.ui.mode === 'cine' || this.ui.mode === 'fish' || this.fishing || this.cutscene) return;
    const ui = this.ui;
    if (ui.mode === 'dialog') {
      if (k === ' ' || k === 'enter' || k === 'control') ui.advance();
      else ui.dialogKey(k);
      return;
    }
    if (ui.mode === 'title' || ui.mode === 'end') return;
    if (k === 'escape') { if (ui.sys) ui.closeSys(); else if (ui.mode) ui.close(); else ui.openSys(); return; }
    if (ui.sys) return; // 시스템 메뉴가 떠 있으면 다른 입력 무시
    if (k === 'm' && (ui.mode === null || ui.mode === 'win')) { if (ui.mode === 'win') ui.close(); else this.openMap(); return; }
    const tabs = { i: 'profile', e: 'profile', k: 'skills', u: 'codex', j: 'quests' };
    if (tabs[k] && !ev.ctrlKey && (ui.mode === null || ui.mode === 'win')) { ui.toggle(tabs[k]); return; }
    if (ui.mode === 'win' && (k === 'arrowleft' || k === 'arrowright')) { ui.slide(k === 'arrowleft' ? -1 : 1); return; }
    if (ui.mode) return;
    const slot = ['a', 's', 'd', 'f', 'g', 'h'].indexOf(k);
    if (k === 'b') this.castSkill('recall');
    else if (k === ' ') this.interact();
    else if (k === 'delete' || k === 'end') this.useItem(this.state.quick, true);
    else if (slot >= 0) this.castSlot(slot);
  }
  openMap() { this.ui.worldMap(this.M.name, this.mapMarks(), this.player.x / TILE, this.player.y / TILE, this.facingAngle()); }
  /** 플레이어가 마지막으로 향한 방향(라디안) — 미니맵 화살표용 */
  facingAngle() { const d = this.player.dir; return d && (d.x || d.y) ? Math.atan2(d.y, d.x) : Math.PI / 2; }
  onUiClosed() { this.ui.hud(this.cool, true); }

  /** 상호작용(대화·창·낚시)으로 멈춘 동안 화면을 반투명하게 어둡게, 끝나면 원래 밝기로 */
  setPauseDim(on) {
    if (this.pauseDimOn === on && this.pauseDim?.active) return;
    this.pauseDimOn = on;
    if (!this.pauseDim?.active) {
      const cam = this.cameras.main;
      this.pauseDim = this.add.rectangle(0, 0, cam.width, cam.height, 0x000000)
        .setOrigin(0).setScrollFactor(0).setDepth(2000).setAlpha(0);
    }
    this.tweens.killTweensOf(this.pauseDim);
    this.tweens.add({ targets: this.pauseDim, alpha: on ? 0.45 : 0, duration: on ? 180 : 140 });
  }

  // ================= 루프 =================
  update(time, delta) {
    const dt = Math.min(delta, 50) / 1000;
    this.fx.update(dt);
    this.env.update(dt);
    if (!this.state || !this.player) return;
    // 오디오: 대화·컷신 중 음악 덕킹 + 솥 근처 끓는 소리
    duck(!!this.cutscene || this.ui.mode === 'dialog' || this.ui.mode === 'cine');
    cauldronBubble(this.cauldronBig ? Math.max(0, 1 - Math.hypot(this.cauldronBig.x - this.player.x, this.cauldronBig.y - this.player.y) / 220) : 0);
    if (this.cutscene) return;
    // 각성 히트스톱: 잠깐 물리를 멈춘다(다음 프레임에 아래에서 재개)
    if (this.time.now < (this.hitstopUntil || 0)) { this.physics.world.pause(); return; }
    if (!this.ui.mode && !this.fishing && !this.travelling) this.pumpStory(); // 밀린 대화·컷을 하나씩
    const s = this.state;
    const paused = this.ui.isBlocking() || this.fishing;
    this.setPauseDim(paused);
    if (paused) {
      this.physics.world.pause();
      this.updateTutorial(0);
      Phaser.Input.Keyboard.JustDown(this.keys.SHIFT); // 일시정지 중 눌린 Shift는 버려서 닫을 때 발동 안 하게
      this.ui.hud(this.cool);
      return;
    }
    this.physics.world.resume();
    s.playTime += dt;
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    for (const b in s.buffs) s.buffs[b] = Math.max(0, s.buffs[b] - dt);
    const st = stats(s);
    const idle = this.time.now - (this.combatT || 0) > MANA.IDLE * 1000;
    s.mp = Math.min(st.mp, s.mp + dt * manaRegen(st, s.buffs, idle));
    if (this.M.safe) s.hp = Math.min(st.hp, s.hp + dt * 4);
    tickDash(this.dashState, dt, dashInfo(s.equip).max);
    if (Phaser.Input.Keyboard.JustDown(this.keys.SHIFT) && !this.cutscene && !this.travelling) this.alchemyDash(st);
    this.movePlayer(dt, st);
    if (this.keys.CTRL.isDown) this.basicAttack(st);
    this.holdCast();
    if ((this.treeT = (this.treeT || 0) - dt) <= 0) { this.treeT = 0.5; this.syncLevelSkills(true); }
    this.checkStep();
    this.updateTutorial(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateZones(dt);
    this.updateBullets(dt);
    this.updateTraps(dt);
    this.updateHazardTiles(dt);
    this.updateRecall(dt);
    this.updateDrops();
    this.updateAmbient(dt);
    this.updateDecor(dt);
    dmgTick(this);
    this.spawnLoop(dt);
    this.nearby();
    this.updateNav(dt);
    if (this.dark) {
      this.dark.setTexture(s.buffs.light > 0 ? 'dark_big' : 'dark_small');
      this.dark.setPosition(this.player.x, this.player.y);
      for (const l of this.darkLights || []) if (l.box && l.active) l.setVisible(!darkCopyHidden(l.box, this.player));
    }
    this.pshadow.setPosition(this.player.x, this.player.y + 10);
    this.ui.hud(this.cool);
    if ((this.mmT = (this.mmT || 0) + dt) > 0.1) {
      this.mmT = 0;
      this.ui.drawMinimap(this.player.x / TILE, this.player.y / TILE, this.mapMarks(), this.facingAngle());
      this.ui.setCoords(this.locationText());
    }
  }
  setSetting(k, v) {
    this.settings[k] = v;
    if (k === 'volume') setVolume(v);
    else if (k === 'musicVol') setBus('music', v);
    else if (k === 'ambVol') setBus('amb', v);
    saveSettings(this.settings);
  }
  saveNow(silent = false) {
    if (!this.state) return;
    const ok = save(this.state);
    if (!silent) this.ui.toast(ok ? `슬롯 ${currentSlot()}에 저장했다` : '저장 실패 (브라우저 저장소를 쓸 수 없음)', ok ? '#2ad4c0' : '#f5b7b1');
  }
}

Object.assign(World.prototype, maploaderMethods, combatMethods, skillsMethods, enemiesMethods, bossMethods, interactMethods, economyMethods, questingMethods);
installExtras(World);
installDecor(World);
