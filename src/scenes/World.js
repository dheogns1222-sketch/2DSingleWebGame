import Phaser from 'phaser';
import { TILE, VIEW_W, VIEW_H, MAPS } from '../data.js';
import { newState, stats, save, load, hasSave, loadSettings, saveSettings } from '../state.js';
import { buildArt, queueEmbedded } from '../art.js';
import { FxLayer } from '../fxlayer.js';
import { UI, setIconSource } from '../ui.js';
import { setVolume, unlockAudio } from '../audio.js';
import { installExtras } from '../world/extras.js';
import { maploaderMethods } from '../world/maploader.js';
import { combatMethods } from '../world/combat.js';
import { skillsMethods } from '../world/skills.js';
import { enemiesMethods } from '../world/enemies.js';
import { bossMethods } from '../world/boss.js';
import { interactMethods } from '../world/interact.js';
import { economyMethods } from '../world/economy.js';

export class World extends Phaser.Scene {
  constructor() { super('World'); }

  preload() { queueEmbedded(this); }

  create() {
    buildArt(this);
    setIconSource((k) => { try { return this.textures.exists(k) ? this.textures.getBase64(k) : ''; } catch { return ''; } });
    this.settings = loadSettings();
    setVolume(this.settings.volume);
    this.fx = new FxLayer(this, VIEW_W, VIEW_H);
    this.ui = new UI(this);
    this.cool = {};
    // 메이플스토리식: 방향키 이동 · Ctrl 공격 · A/S/D/F 스킬 · Del 물약 · Space 대화/상호작용
    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,CTRL,Z,SPACE,ESC,ENTER');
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
    this.ui.bossBar(null);
    document.body.classList.add('on-title');
    this.ui.title(hasSave(), () => this.startGame(newState(), true), () => this.startGame(load() || newState(), false));
  }
  toTitle() { this.saveNow(true); this.showTitle(); }

  startGame(s, fresh) {
    document.body.classList.remove('on-title');
    this.state = s;
    while (s.slots.length < 6) s.slots.push(null);
    this.tut = null;
    this.syncLevelSkills(false);
    this.ui.tip(null);
    if (fresh) {
      this.clearMap();
      this.ui.cinematic(this.introShots(), () => {
        this.enterMap(s.map, 'P');
        this.time.delayedCall(500, () =>
          this.ui.dialog('뭉치', ['...어이, 꼬마. 일어났어? 할아범은 떠났고, 이제 내가 네 솥이다.', '세 군주가 대륙을 더럽히는 동안 넋 놓고 있을 순 없지. 몸부터 풀어 보자.'], () => this.startTutorial()));
      });
    } else this.enterMap(s.map, s.at || 'P');
  }

  /** 인트로 시네마틱 장면 (스프라이트는 현재 텍스처에서 바로 뽑는다 — VARCO 이미지가 있으면 그걸 쓴다) */
  introShots() {
    const img = (k) => { try { return this.textures.getBase64(k); } catch { return ''; } };
    const tile = (i) => {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const src = this.textures.get('tiles').getSourceImage();
      c.getContext('2d').drawImage(src, i * 16, 0, 16, 16, 0, 0, 16, 16);
      return c.toDataURL();
    };
    return [
      { fx: 'red', bg: tile(6), dur: 4600, lines: ['백 년 전, 한 연금술사가 금지된 "검은 증류"에 손을 댔다.', '그날, 대륙 한가운데에 마계의 문이 열렸다.'],
        sprites: [{ src: img('portal'), x: 50, y: 58, s: 9, anim: 'float' }] },
      { fx: 'red', bg: tile(10), dur: 5200, lines: ['문을 넘어온 세 군주는 대륙을 나눠 가졌다.', '숲은 포자에, 산은 용암에, 성당은 그림자에 잠겼다.'],
        sprites: [
          { src: img('boss1'), x: 26, y: 62, s: 3.2, anim: 'shadow', delay: 0.2 },
          { src: img('boss2'), x: 50, y: 64, s: 3.6, anim: 'shadow', delay: 0.8 },
          { src: img('boss3'), x: 74, y: 62, s: 3.2, anim: 'shadow', delay: 1.4 },
        ] },
      { fx: 'gray', bg: tile(12), dur: 4400, lines: ['사람들은 모든 불행을 연금술 탓으로 돌렸다.', '솥은 깨지고, 책은 불타고, 연금술은 잊혔다.'],
        sprites: [{ src: img('cauldron'), x: 50, y: 60, s: 8 }] },
      { bg: tile(0), dur: 5200, lines: ['그리고 지금 — 변방 마을 에버브루.', '마지막 연금술사의 제자 리나에게, 말하는 솥 하나가 남겨졌다.'],
        sprites: [
          { src: img('pl_down0'), x: 42, y: 62, s: 5, anim: 'bob' },
          { src: img('cauldron'), x: 58, y: 62, s: 6, anim: 'float', delay: 0.6 },
        ] },
    ];
  }

  // ---------- 튜토리얼: 이동 → 솥 대화 → 연성 ----------
  startTutorial() {
    this.tut = { step: 'move', moved: 0 };
    this.ui.tip('<kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> 방향키로 걸어 보자');
    this.refreshObjective();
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
      t.step = 'fight'; this.ui.tip('남쪽 출구를 밟아 들판으로. 싸울 땐 <kbd>Ctrl</kbd>, 마법은 <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd>');
      this.time.delayedCall(9000, () => { if (this.tut?.step === 'fight') { this.ui.tip(null); this.tut = null; } });
    } else if (t.step === 'fight' && this.mapId !== 'town') { this.ui.tip(null); this.tut = null; }
  }

  saveInfo() {
    const s = load();
    if (!s) return null;
    const m = Math.floor((s.playTime || 0) / 60);
    return `Lv.${s.lv} · ${MAPS[s.map]?.name || ''} · ${m}분`;
  }
  loadGame() {
    const s = load();
    if (!s) return this.ui.toast('저장된 진행이 없다', '#f5b7b1');
    this.startGame(s, false);
    this.ui.toast('불러왔다', '#2ad4c0');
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

  objective() {
    const f = this.state.flags;
    if (!f.firstBrew) return '광장의 솥(Space)에서 체력 물약 연성하기';
    if (!f.boss1) return '들판 서쪽 이끼 동굴의 포자 군주 정화';
    if (!f.boss2) return '잿불 광산의 용암 골렘 정화 (서리 물약 필요)';
    if (!f.boss3) return '그림자 성당의 사제 정화 (빛의 물약 필요)';
    return '데모 클리어! 남은 조합을 모두 찾아보자';
  }
  refreshObjective() { if (this.state) this.ui.setObjective(this.objective()); }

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
    if (k === 'escape') { if (ui.mode) ui.close(); else ui.open('system'); return; }
    if (k === 'm' && (ui.mode === null || ui.mode === 'win')) { if (ui.mode === 'win') ui.close(); else this.openMap(); return; }
    const tabs = { i: 'bag', e: 'profile', k: 'skills', u: 'codex', j: 'quests' };
    if (tabs[k] && !ev.ctrlKey && (ui.mode === null || ui.mode === 'win')) { ui.toggle(tabs[k]); return; }
    if (ui.mode) return;
    const slot = ['a', 's', 'd', 'f', 'g', 'h'].indexOf(k);
    if (k === 'b') this.castSkill('recall');
    else if (k === ' ') this.interact();
    else if (k === 'delete' || k === 'end') this.useItem(this.state.quick, true);
    else if (slot >= 0) this.castSlot(slot);
  }
  openMap() { this.ui.worldMap(this.M.name, this.mapMarks(), this.player.x / TILE, this.player.y / TILE); }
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
    if (!this.state || !this.player) return;
    if (this.cutscene) return;
    const s = this.state;
    const paused = this.ui.isBlocking() || this.fishing;
    this.setPauseDim(paused);
    if (paused) {
      this.physics.world.pause();
      this.updateTutorial(0);
      this.ui.hud(this.cool);
      return;
    }
    this.physics.world.resume();
    s.playTime += dt;
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    for (const b in s.buffs) s.buffs[b] = Math.max(0, s.buffs[b] - dt);
    const st = stats(s);
    s.mp = Math.min(st.mp, s.mp + dt * (2.2 + st.mp * 0.02));
    if (this.M.safe) s.hp = Math.min(st.hp, s.hp + dt * 4);
    this.movePlayer(dt, st);
    if (this.keys.CTRL.isDown) this.basicAttack(st);
    this.checkStep();
    this.updateTutorial(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateZones(dt);
    this.updateBullets();
    this.updateTraps(dt);
    this.updateRecall(dt);
    this.updateDrops();
    this.updateAmbient(dt);
    this.spawnLoop(dt);
    this.nearby();
    this.updateMission();
    if (this.dark) {
      this.dark.setTexture(s.buffs.light > 0 ? 'dark_big' : 'dark_small');
      this.dark.setPosition(this.player.x, this.player.y);
    }
    this.pshadow.setPosition(this.player.x, this.player.y + 10);
    this.ui.hud(this.cool);
    if ((this.mmT = (this.mmT || 0) + dt) > 0.1) {
      this.mmT = 0;
      this.ui.drawMinimap(this.player.x / TILE, this.player.y / TILE, this.mapMarks());
      this.ui.setCoords(this.locationText());
    }
  }
  setSetting(k, v) {
    this.settings[k] = v;
    if (k === 'volume') setVolume(v);
    saveSettings(this.settings);
  }
  saveNow(silent = false) {
    if (!this.state) return;
    const ok = save(this.state);
    if (!silent) this.ui.toast(ok ? '저장했다' : '저장 실패 (브라우저 저장소를 쓸 수 없음)', ok ? '#2ad4c0' : '#f5b7b1');
  }
}

Object.assign(World.prototype, maploaderMethods, combatMethods, skillsMethods, enemiesMethods, bossMethods, interactMethods, economyMethods);
installExtras(World);
