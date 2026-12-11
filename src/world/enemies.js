// World 씬 믹스인: enemies
import Phaser from 'phaser';
import { ITEMS, ENEMIES, SLOT_LEVELS, TILE, MINI_REWARD, MANA } from '../data.js';
import { mobAt } from '../sim/balance.js';
import { mapLv, expMul, MAP_REGION } from '../sim/levelDesign.js';
import { stats, addItem, gainExp, goldMul } from '../state.js';
import { sfx } from '../audio.js';
import { AI_DEFAULTS, newAI, nextMobState, wanderStep, newStuck, trackStuck, aggroOnHit } from '../sim/mobAI.js';
import { createSpawner, normalizePoints, MIN_PLAYER_DIST } from '../sim/spawner.js';
import { separationVectors } from '../sim/separation.js';
import { rand } from '../sim/rng.js';
import { hitFlashGate, DEATH_POOF, HIT_FILL } from '../sim/skillFx.js';
import { stunTick } from '../sim/skillFx.js';
import { dmgShow, elemOf } from './dmgtext.js';
import { devLog, devDmg, devMana, devShieldAbs } from '../devhook.js';
import { claimRewards, overflowExp, OVERFLOW_ITEM } from '../sim/skillTier.js';
import { giveHint } from '../sim/recipeHints.js';
import { pixelBob, pixelSquash } from '../sim/pixelMotion.js';
export { pixelSquash };

// 적 몸통 상한(px). 타일 16px 안에 들어와야 1칸 통로·문을 지날 수 있다
export const BODY_MAX = { mini: [14, 12] };

// 정예 몹 표시: 1.5배 확대(도트 1.5px 혼재) 대신 같은 도트 크기 + 금빛 1px 외곽선 텍스처
const ELITE_EDGE = [255, 236, 170];

export const enemiesMethods = {

  spawnEnemy(x, y, type, elite = false) {
    if (!this.M.enemies && !this.M.world && !type) return;
    type = type || this.enemyTypeAt(x, y);
    // C-1: 일반 몹 수치 = 맵 레벨 쿼리(mobAt). 필드 보스는 레벨 디자인에서 계산된 고정값
    const def = mobAt(type, mapLv(this.mapId), MAP_REGION[this.mapId] ? this.mapId : undefined);
    // def.tex(VARCO 리디자인 시트)가 있으면 우선, 없으면 타입 키 → slime
    const tex = def.tex && this.textures.exists(def.tex) ? def.tex : this.textures.exists(type) ? type : 'slime';
    const e = this.enemies.create(x, y, tex);
    e.def = def; e.type = type;
    e.hp = e.maxHp = def.hp;
    e.slow = 0; e.poison = 0; e.shot = Phaser.Math.FloatBetween(1, 2.5); e.hitT = 0;
    // 몸통은 타일(16px)보다 작게: 필드 보스도 1칸 통로를 지나가야 끼지 않는다(BODY_MAX). 보이는 크기와는 별개
    // 텍스처는 모두 표시 크기 그대로(도트 1개 = 1px)라 배율 1. 옛 texScale(미믹 0.6)은 몸통을 예전 실제 크기로 맞추는 데만 쓴다
    const animated = tex === def.tex && this.bossAnims(tex);
    const legacy = tex === def.tex ? def.texScale || 1 : 1;
    const outline = elite && !animated ? this.eliteTex(tex) : null;
    if (outline) e.setTexture(outline);
    const pad = outline ? 1 : 0, ew = e.width - 2 * pad, eh = e.height - 2 * pad;
    // 정예는 예전 1.5배 몸통 크기 그대로(판정 유지), 16px 통로 안
    const k = legacy * (elite ? 1.5 : 1);
    const bw0 = Math.min(ew - 4, def.mini ? BODY_MAX.mini[0] : 10), bh0 = Math.min(eh - 6, def.mini ? BODY_MAX.mini[1] : 9);
    const bw = Math.round(bw0 * k), bh = Math.round(bh0 * k);
    // 몸통 중심 = 예전(텍스처 좌표 몸통을 그림 중심 기준 k배)과 같은 자리: 그림 중심에서 (eh/2 - bh0/2 - 2)·k 아래
    e.body.setSize(bw, bh).setOffset(e.width / 2 - bw / 2, e.height / 2 + (eh / 2 - bh0 / 2 - 2) * k - bh / 2);
    e.baseScale = 1;
    if (animated) e.play(tex + '_move');
    if (elite) {
      e.elite = true;
      e.hp = e.maxHp = e.maxHp * 3.5;
      e.setTint(0xffd27f);
      e.eliteTint = 0xffd27f;
    }
    e.phaseT = rand() * 6;
    e.setAlpha(0);
    this.tweens.add({ targets: e, alpha: 1, duration: 300 });
    return e;
  },

  /** 정예 텍스처(<tex>__elite): 원본 둘레 1px 금빛 외곽선(4방향, 모서리 열림), 크기 +2px. 한 번만 만든다. 실패하면 null */
  eliteTex(tex) {
    const key = tex + '__elite';
    if (this.textures.exists(key)) return key;
    const src = this.textures.get(tex)?.getSourceImage?.();
    if (!src || !src.width) return null;
    const w = src.width + 2, h = src.height + 2, ct = this.textures.createCanvas(key, w, h);
    if (!ct) return null;
    const ctx = ct.getContext();
    ctx.drawImage(src, 1, 1);
    const img = ctx.getImageData(0, 0, w, h), p = img.data;
    const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : p[(y * w + x) * 4 + 3]);
    const edge = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) edge.push((y * w + x) * 4);
    for (const i of edge) { p[i] = ELITE_EDGE[0]; p[i + 1] = ELITE_EDGE[1]; p[i + 2] = ELITE_EDGE[2]; p[i + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    ct.refresh();
    return key;
  },

  // 지점 목록(E 문자 + 맵 spawns[] 타일좌표)으로 스포너 생성 + 초기 배치 (맵 진입 시 1회)
  initSpawner(sx, sy) {
    const M = this.M;
    const extra = (M.spawns || []).map((q) => ({ ...q, x: q.x * TILE + TILE / 2, y: q.y * TILE + TILE / 2 }));
    this.spawnPts = normalizePoints([...this.spawnPts, ...extra]);
    this.spawner = createSpawner(this.spawnPts, { mapCap: M.cap, elite: M.elite || 0.08, rnd: rand, walkable: (x, y) => { const t = this.layer?.getTileAtWorldXY(x, y); return t && !t.collides && !this.inArena(x, y); } }); // 보스 아레나 안에는 일반 몹을 놓지 않는다
    if (!M.enemies && !M.world) return;
    const near = (p) => !M.world || Phaser.Math.Distance.Between(p.x, p.y, sx, sy) < 520;
    for (const o of this.spawner.initial(near)) this.spawnAt(o, false);
  },

  // 스포너 명령 1건 실행 — 몹에 소속 지점(sp)·AI 상태를 붙인다
  spawnAt(o, check = true) {
    const pt = this.spawnPts[o.i];
    if (check) { // 최종 위치 재검증: 화면(32px 여유) 안이거나 플레이어와 너무 가까우면 보류
      const v = this.cameras.main.worldView, pl = this.player;
      if (o.x > v.x - 32 && o.x < v.right + 32 && o.y > v.y - 32 && o.y < v.bottom + 32) return;
      if (Phaser.Math.Distance.Between(o.x, o.y, pl.x, pl.y) < MIN_PLAYER_DIST) return;
    }
    const e = this.spawnEnemy(o.x, o.y, o.type, o.elite);
    if (e) { e.sp = { i: o.i, x: pt.x, y: pt.y, radius: pt.radius }; e.ai = newAI(); e.wan = { tx: null, ty: null, pause: rand() * 2 }; e.sep = { x: 0, y: 0 }; e.stuck = newStuck(e); }
    return e;
  },

  spawnLoop(dt) {
    const M = this.M;
    if ((!M.enemies && !M.world) || !this.spawnPts.length || !this.spawner) return;
    // 보스전 중(깨어난 보스 + 플레이어가 아레나 안)에는 일반 스폰 중지 — 쫄병은 보스 패턴으로만
    if (this.boss?.active && this.boss.awake && this.inArena(this.player.x, this.player.y)) return;
    const pl = this.player;
    if (M.world) for (const e of [...this.enemies.getChildren()]) if (!e.def.mini && Phaser.Math.Distance.Between(e.x, e.y, pl.x, pl.y) > 700) e.destroy();
    // 지점별 생존 목록(최소 간격 계산용) + 전체 활성 수
    const alive = this.spawnPts.map(() => []);
    let total = 0;
    for (const e of this.enemies.getChildren()) {
      if (!e.active || e.isBoss || e.def.mini) continue;
      total++;
      if (e.sp) alive[e.sp.i].push({ x: e.x, y: e.y, elite: !!e.elite });
    }
    const view = this.cameras.main.worldView;
    // 화면 밖 + 플레이어와 160px 이상(월드 맵은 컬링 거리 안쪽만)
    const canSpawn = (p) => !Phaser.Geom.Rectangle.Contains(view, p.x, p.y)
      && Phaser.Math.Distance.Between(p.x, p.y, pl.x, pl.y) >= MIN_PLAYER_DIST
      && (!M.world || Phaser.Math.Distance.Between(p.x, p.y, pl.x, pl.y) < 600);
    for (const o of this.spawner.tick(dt, { alive, total, canSpawn })) this.spawnAt(o);
  },

  // 느낌표 표시 0.35s
  noticeMark(e) {
    const t = this.add.text(e.x, e.y - 18, '!', { fontSize: '12px', color: '#ffd166', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(900);
    this.tweens.add({ targets: t, y: t.y - 4, duration: 350, onComplete: () => t.destroy() });
  },

  // 지점 소속 일반몹 AI: idle 배회 → notice → chase → return. 이동 속도 벡터를 돌려준다
  mobAI(e, dt, d, ang, spd) {
    const p = this.player, A = AI_DEFAULTS, sp = e.sp;
    const aggro = e.def.aggro ?? A.aggro;
    const homeDist = Phaser.Math.Distance.Between(e.x, e.y, sp.x, sp.y);
    const n = nextMobState(e.ai, { dist: d, canSee: d < aggro * 1.8, homeDist, aggro, leash: e.def.leash }, dt);
    if (n.event === 'notice') this.noticeMark(e);
    e.ai = n;
    let vx = 0, vy = 0;
    if (n.state === 'idle') {
      const t = wanderStep(e.wan, e, sp, sp.radius, dt, rand);
      if (t && trackStuck(e.stuck, e, dt, false)) { e.wan.tx = null; e.wan.pause = 1; } // 벽에 끼면 목표 폐기
      if (!t) Object.assign(e.stuck, newStuck(e));
      if (t) { const a = Math.atan2(t.y - e.y, t.x - e.x); vx = Math.cos(a) * spd * A.wanderSpd; vy = Math.sin(a) * spd * A.wanderSpd; }
    } else if (n.state === 'return') {
      const a = Math.atan2(sp.y - e.y, sp.x - e.x); vx = Math.cos(a) * spd; vy = Math.sin(a) * spd;
      if (trackStuck(e.stuck, e, dt, true)) { // 끼임/귀환 초과 → 지점으로 순간이동 후 idle
        e.body.reset(sp.x, sp.y); e.ai = newAI(); e.wan.tx = null; e.wan.pause = 1; vx = vy = 0;
      }
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * A.healRate * dt); // 귀환 중 서서히 회복
    } else if (n.state === 'chase') {
      e.stuck.ret = 0;
      if (e.def.ranged) {
        const want = d < 70 ? -1 : d > 110 ? 1 : 0;
        vx = Math.cos(ang) * spd * want; vy = Math.sin(ang) * spd * want;
        e.shot -= dt;
        if (e.shot <= 0 && d < 180) { e.shot = 2.2; this.enemyShot(e.x, e.y, ang, 95, e.def.dmg, 'ebullet'); }
      } else {
        const wob = e.def.flyer ? Math.sin(this.time.now / 200 + e.x) * 0.6 : 0;
        vx = Math.cos(ang + wob) * spd; vy = Math.sin(ang + wob) * spd;
      }
    }
    if (n.state === 'chase' || n.state === 'notice') e.setFlipX(p.x < e.x);
    // 보스 아레나 출입 금지(지점 소속 일반몹만 — 보스 소환몹은 sp가 없어 이 경로를 타지 않음): 들어가는 걸음은 멈추고, 이미 안이면 지점으로 귀환
    if (this.arena && this.inArena(e.x + vx * 0.2, e.y + vy * 0.2)) {
      if (this.inArena(e.x, e.y)) { const a = Math.atan2(sp.y - e.y, sp.x - e.x); vx = Math.cos(a) * spd; vy = Math.sin(a) * spd; } else vx = vy = 0;
    }
    // notice 는 정지(vx=vy=0)
    return { x: vx, y: vy };
  },

  updateEnemies(dt) {
    const p = this.player;
    // 분리 조향: 지점 소속 일반몹끼리 겹치지 않게 밀어냄(공간 해시 O(n))
    const crowd = this.enemies.getChildren().filter((m) => m.active && m.sp && !m.isBoss);
    const sepV = separationVectors(crowd, 14);
    crowd.forEach((m, i) => { m.sep = sepV[i]; });
    for (const e of this.enemies.getChildren()) {
      if (!e.active || e.isBoss) continue;
      if (!this.state.seen[e.type] && Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 120) {
        this.state.seen[e.type] = true;
        this.ui.toast(`도감 등록: ${e.def.name}`, '#d2b4de');
      }
      e.slow = Math.max(0, e.slow - dt);
      if (e.stun > 0) { e.setVelocity(0, 0); if (stunTick(e, dt)) this.unfreeze(e); continue; }
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.poison > 0) { e.poison -= dt; e.pt = (e.pt || 0) + dt; if (e.pt > 0.5) { e.pt = 0; this.damageEnemy(e, 3, '#c39bd3'); if (!e.active) continue; } }
      const d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
      let spd = e.def.spd * (e.slow > 0 ? 0.45 : 1);
      if (e.hitT > 0) spd *= 0.3;
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.sp && !e.def.mini) { // 신규 AI 경로 (미니보스·보스 소환몹은 아래 기존 로직)
        const v = this.mobAI(e, dt, d, ang, spd);
        e.setVelocity(v.x + e.sep.x * 40, v.y + e.sep.y * 40);
        e.setDepth(e.y);
        if (e.slow > 0) e.setTint(0x9ee7ff); else if (e.poison > 0) e.setTint(0xd2b4de); else if (e.hitT <= 0) { if (e.eliteTint) e.setTint(e.eliteTint); else e.clearTint(); }
        if (!e.morphing) { e.phaseT += dt * (e.def.flyer ? 9 : 5); pixelBob(e, e.baseScale, Math.sin(e.phaseT)); } // 숨쉬기 = 1px 들썩임(비정수 배율 금지)
        continue;
      }
      if (e.home && Phaser.Math.Distance.Between(e.x, e.y, e.home.x, e.home.y) > 150) { this.physics.moveTo(e, e.home.x, e.home.y, e.def.spd); continue; }
      if (e.def.mini) {
        // 유효 전투 영역: 160px 안 + 벽에 가리지 않음, 또는 교전 중(최근 피격). 벽 너머 던전 입구 등에서는 뜨지 않는다
        if (!e.engaged && ((d < 160 && this.lineClear(e.x, e.y, p.x, p.y)) || e.hitByPlayer)) e.engaged = true;
        if (e.engaged && d > 280) { e.engaged = false; e.hitByPlayer = false; }
        if (e.engaged) { this.ui.bossBar(e.def.name, e.hp / e.maxHp); if (this.envOwner !== e) { this.env.start(e.type); this.envOwner = e; } if (!e.warned) { e.warned = true; this.warnPower(e.def); } }
        else if (this.envOwner === e) { this.env.stop(); this.envOwner = null; this.ui.bossBar(null); } // 그 필드 보스에게서 멀어지면 걷힘
      }
      if (d > 260) { e.setVelocity(0, 0); continue; }
      if (e.def.ranged) {
        const want = d < 70 ? -1 : d > 110 ? 1 : 0;
        e.setVelocity(Math.cos(ang) * spd * want, Math.sin(ang) * spd * want);
        e.shot -= dt;
        if (e.shot <= 0 && d < 180) { e.shot = 2.2; this.enemyShot(e.x, e.y, ang, 95, e.def.dmg, 'ebullet'); }
      } else {
        const wob = e.def.flyer ? Math.sin(this.time.now / 200 + e.x) * 0.6 : 0;
        e.setVelocity(Math.cos(ang + wob) * spd, Math.sin(ang + wob) * spd);
      }
      e.setFlipX(p.x < e.x);
      e.setDepth(e.y);
      if (e.slow > 0) e.setTint(0x9ee7ff); else if (e.poison > 0) e.setTint(0xd2b4de); else if (e.hitT <= 0) { if (e.eliteTint) e.setTint(e.eliteTint); else e.clearTint(); }
      if (!e.morphing) { e.phaseT += dt * (e.def.flyer ? 9 : 5); pixelBob(e, e.baseScale, Math.sin(e.phaseT)); } // 숨쉬기 = 1px 들썩임(비정수 배율 금지)
    }
  },

  enemyShot(x, y, ang, spd, dmg, tex) {
    const b = this.ebullets.create(x, y, tex);
    b.setVelocity(Math.cos(ang) * spd, Math.sin(ang) * spd).setDepth(905); // 적 탄은 플레이어 이펙트층(900) 위 — 가독성
    b.body.setSize(4, 4);
    b.dmg = dmg;
    this.time.delayedCall(4000, () => b.active && b.destroy());
  },

  damageEnemy(e, dmg, color, sk) {
    if (!e.active) return;
    if (e.fb) dmg *= this.bossGuardMul(e); // 최종 보스 추출: 뚜껑 닫힘 ×0.2 · 열림 ×1.5 (boss.js · src/sim/finalBoss.js)
    const amt = Math.max(1, Math.round(dmg));
    e.hp -= amt;
    devDmg(e, amt, sk || this._dmgSk, elemOf(sk || this._dmgSk, color)); // 개발 로그: 실제 피해(넘친 양 제외)·스킬·원소 1초 묶음
    e.hitT = 0.12;
    if (e.ai) e.ai = aggroOnHit(e.ai); // 피격 어그로
    e.hitByPlayer = true;
    // r4: 흰 실루엣은 같은 대상 250ms에 한 번, 화면 전체로도 80ms에 한 마리만(범위 피해로 붙은 몹들이 한 덩어리 흰 막이 됨). 나머지는 옅은 붉은 틴트
    if (hitFlashGate(e, this.time.now)) { if (hitFlashGate(this._wf ||= {}, this.time.now, 80)) e.setTintFill(HIT_FILL); else e.setTint(0xff9a8a); } // r6: 순백 → HIT_FILL(흰 구름 덩이)
    this.time.delayedCall(60, () => { if (!e.active) return; if (e.eliteTint) e.setTint(e.eliteTint); else if (e.sealed) e.setTint(0x6a5a8a); else if (e.stun > 0 && e.freezeSk) e.setTint(this.hexCol(e.freezeSk.freezeTint || '#a569bd')); else e.clearTint(); }); // 시간 정지 중 맞아도 보라 틴트 유지(해제는 unfreeze)
    if (!e.isBoss) this.morph(e, 1.25, 0.75, 60);
    if (this.settings.dmgNumbers) dmgShow(this, e, amt, elemOf(sk || this._dmgSk, color)); // 원소 색·같은 원소 누적(src/world/dmgtext.js)
    sfx('hit');
    if (e.isBoss) this.ui.bossBar(e.def.name, e.hp / e.maxHp);
    if (e.hp <= 0) this.killEnemy(e);
  },

  killEnemy(e) {
    const s = this.state;
    if (e.isBoss) return this.killBoss(e);
    const def = e.def;
    this.fx.spawn('poof', e.x, e.y + 4, DEATH_POOF); // r5: 흰 섬광 원 가림 → 흰색 없는 연기
    if (e.fromBoss) { e.destroy(); return; } // 보스 소환몹: 보상 없음(경험치·드랍·골드·처치 집계 모두 제외)
    const [item, chance] = def.drop;
    { const r = rand(), hit = e.elite || r < chance; devLog('drop', { mob: e.type, item, p: chance, r, hit }); if (hit) this.dropItem(e.x, e.y, item); }
    if (e.elite || rand() < MANA.CRYSTAL_P) this.dropItem(e.x + 6, e.y - 2, 'mana', MANA.CRYSTAL); // 마나 결정
    if (e.elite) { this.dropItem(e.x - 4, e.y, item); this.fx.spawn('collect', e.x, e.y, { palette: ['#7d6608', '#f1c40f', '#ffffff'] }); }
    // 황금 부적 등 골드 보너스
    const gold = Math.round(Phaser.Math.Between(def.gold[0], def.gold[1]) * goldMul(s));
    if (gold) this.dropItem(e.x + 4, e.y, 'gold', gold);
    if (e.mini) {
      s.flags[e.mini] = true;
      this.env.stop();
      this.ui.bossBar(null);
      this.fx.spawn('bigBoom', e.x, e.y);
      this.shake(300, 0.01);
      for (let k = 0; k < 3; k++) this.dropItem(e.x + k * 4, e.y, item);
      this.dropItem(e.x, e.y + 4, rand() < 0.5 ? 'hp_potion2' : 'rage_potion');
      this.ui.toast(`필드 보스 ${def.name} 처치!`, '#f1c40f', 'combat');
      // 전리품 장비: 처음 처치 때만 지급(중복 방지)
      const reward = MINI_REWARD[e.type];
      if (reward && !s.flags['got_' + reward]) {
        s.flags['got_' + reward] = true;
        addItem(s, reward);
        this.ui.banner(`${ITEMS[reward].name} 획득!`, ITEMS[reward].desc, 'quest');
        sfx('level');
      }
    }
    e.destroy();
    // 레벨 차 페널티: 몹보다 높으면 경험치 감소(최소 10%) — 한 곳에서 몰아 올리지 못하게
    this.giveExp(Math.max(1, Math.round(def.exp * (e.elite ? 4 : 1) * expMul(this.state.lv, def.lv || this.state.lv))));
    s.kills = (s.kills || 0) + 1;
    this.questEvent({ type: 'kill', target: e.type });
  },

  /** 두 점 사이에 충돌 타일(벽)이 없는지 — 8px 간격 표본 */
  lineClear(x1, y1, x2, y2) {
    if (!this.layer) return true;
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
    for (let i = 1; i < n; i++) { const t = this.layer.getTileAtWorldXY(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n); if (t && t.collides) return false; }
    return true;
  },

  giveExp(n) {
    // 만렙 이후: 넘친 경험치 → 결정 원석(skillTier.OVERFLOW_EXP마다 1)
    const ore = overflowExp(this.state, n);
    if (ore) this.ui.toast(`넘친 경험이 ${ITEMS[OVERFLOW_ITEM].name} ${ore}개로 맺혔다`, ITEMS[OVERFLOW_ITEM].color, 'loot');
    const ups = gainExp(this.state, n);
    if (ups) {
      devLog('lvup', { lv: this.state.lv, map: this.mapId });
      sfx('level');
      this.ui.setFace('happy', 1500);
      this.fx.spawn('levelUp', this.player.x, this.player.y + 8, { follow: this.player });
      this.ui.toast(`레벨 업! Lv.${this.state.lv}`, '#2ad4c0');
      this.ui.banner('마법 포인트 +1', 'K 키로 스킬을 강화하세요', 'unlock');
      this.syncLevelSkills(true);
      const si = SLOT_LEVELS.indexOf(this.state.lv);
      if (si >= 2) this.ui.toast(`스킬 슬롯 ${['A', 'S', 'D', 'F', 'G', 'H'][si]}가 열렸다 (K)`, '#2ad4c0');
    }
    this.levelRewards();
  },

  /** 레벨 마일스톤 보상(10레벨마다 결정 원석·촉매·결정 레시피 힌트). 구 세이브의 지난 마일스톤도 다음 경험치 때 한꺼번에 */
  levelRewards() {
    const got = claimRewards(this.state, giveHint);
    for (const R of got) {
      const items = Object.entries(R.items).map(([id, k]) => `${ITEMS[id].name} ×${k}`).join(', ');
      this.ui.toast(`Lv.${R.lv} 보상: ${items}${R.hint ? ' · 새 조합 힌트(' + ITEMS[R.hint].name + ')' : ''}`, '#5ee6d0', 'loot');
      if (R.title) this.ui.banner(R.title, R.sub || '', 'unlock');
    }
    if (got.length) this.saveNow?.(true);
  },

  dropItem(x, y, item, amount = 1) {
    const d = this.drops.create(x, y, item === 'gold' ? 'coin' : 'drop');
    if (item === 'mana') d.setTint(0x5ee6d0); // 1.2배 확대는 도트 크기 혼재 → 색으로만 구분
    else if (item !== 'gold') d.setTint(Phaser.Display.Color.HexStringToColor(ITEMS[item].color).color);
    d.item = item; d.amount = amount; d.t = 0;
    d.setDepth(5);
    d.setVelocity(Phaser.Math.Between(-40, 40), Phaser.Math.Between(-40, 40)).setDamping(true).setDrag(0.05);
  },

  updateDrops() {
    const p = this.player;
    for (const d of this.drops.getChildren()) {
      const dist = Phaser.Math.Distance.Between(d.x, d.y, p.x, p.y);
      if (dist < 46) this.physics.moveToObject(d, p, 160);
    }
  },

  pickup(d) {
    if (!d.active) return;
    const s = this.state;
    if (d.item === 'gold') { s.gold += d.amount; sfx('pick'); }
    else if (d.item === 'mana') {
      devMana('crystal', s.mp, stats(s).mp, d.amount);
      const st = stats(s); s.mp = Math.min(st.mp, s.mp + d.amount);
      this.floatText(d.x, d.y - 8, '+' + d.amount + ' MP', '#5ee6d0'); this.fx.spawn('collect', d.x, d.y, { palette: ['#0b3b36', '#5ee6d0', '#ffffff'] }); sfx('pick');
    }
    else {
      addItem(s, d.item, d.amount);
      this.ui.toast(`+ ${ITEMS[d.item].name}`, ITEMS[d.item].color, 'loot');
      this.fx.spawn('collect', d.x, d.y);
      sfx('pick');
      this.questEvent({ type: 'collect', target: d.item, n: d.amount }); // 드롭·보물상자 줍기
    }
    d.destroy();
  },

  hurtPlayer(dmg, src) {
    const p = this.player, s = this.state;
    if (p.inv > 0 || p.dash > 0) return;
    this.ui.setFace('hurt', 400);
    const st = stats(s);
    let amt = Math.max(1, Math.round(dmg - st.def * 0.6));
    this.combatT = this.time.now;
    if (s.buffs.shield > 0 && s.shieldHp > 0) {
      const ab = Math.min(s.shieldHp, amt); s.shieldHp -= ab; amt -= ab;
      devShieldAbs(ab);
      this.floatText(p.x, p.y - 14, '방어 ' + ab, '#5dade2');
      this.onShieldAbsorb(ab, src);
      if (s.shieldHp <= 0) { s.buffs.shield = 0; this.onShieldBreak(); }
      if (amt <= 0) { p.inv = 0.3; return; }
    }
    s.hp -= amt;
    // 로그 출처: owner('boss3:spiral' 등, boss.js가 탄·장판·분신·사냥 유령에 붙임) > 보스 id > 몹 종류(def 있는 적) > 'bullet'(Phaser 탄은 type이 'Sprite'라 쓰지 않음)
    const tag = src ? (src.owner || src.bossId || (src.def ? src.type : null) || (src.isBoss ? 'boss' : 'bullet')) : 'zone';
    devLog('hit', { src: tag, amt, hpPct: +(amt / st.hp).toFixed(3), map: this.mapId, lv: s.lv });
    p.inv = 0.7;
    p.hurtT = 0.22;
    this.floatText(p.x, p.y - 6, amt, '#ff6b6b');
    this.shake(90, 0.006);
    sfx('hurt');
    if (src) { const a = Math.atan2(p.y - src.y, p.x - src.x); p.setVelocity(Math.cos(a) * 160, Math.sin(a) * 160); }
    if (s.hp <= 0) { devLog('death', { map: this.mapId, lv: s.lv, x: Math.round(p.x / 16), y: Math.round(p.y / 16), by: tag }); this.die(); }
  },

  die() {
    const s = this.state;
    const lost = Math.floor(s.gold * 0.3);
    s.gold -= lost;
    s.hp = 1;
    this.ui.dialog('뭉치', [`...정신 차려, 꼬마! 마을까지 끌고 왔어.`, `흘린 골드 ${lost} G는 포기해. 재료는 무사해.`], () => {
      s.hp = stats(s).hp; s.mp = stats(s).mp;
      this.enterMap('town', 'P');
    });
  },
};
