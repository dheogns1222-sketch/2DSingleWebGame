// pixelfx(MIT) 이펙트를 월드 위에 그리는 층. 프레임 원점(ox, oy)을 카메라 위치로 옮겨 월드 좌표 그대로 쓴다.
import { createFrame, clearFrame, createFx, composite } from './vendor/pixelfx/core/index.js';
import * as hitSpark from './vendor/pixelfx/fx/impacts/hit-spark.js';
import * as critHit from './vendor/pixelfx/fx/impacts/crit-hit.js';
import * as smallBoom from './vendor/pixelfx/fx/explosions/small-explosion.js';
import * as bigBoom from './vendor/pixelfx/fx/explosions/big-explosion.js';
import * as collect from './vendor/pixelfx/fx/pickups/collect-burst.js';
import * as poof from './vendor/pixelfx/fx/spawn/poof.js';
import * as frostNova from './vendor/pixelfx/fx/ice/frost-nova.js';
import * as flamePillar from './vendor/pixelfx/fx/fire/flame-pillar.js';
import * as sporeBurst from './vendor/pixelfx/fx/nature/spore-burst.js';
import * as darkBoom from './vendor/pixelfx/fx/shadow/dark-explosion.js';
import * as blinkOut from './vendor/pixelfx/fx/arcane/blink-out.js';
import * as heal from './vendor/pixelfx/fx/holy/heal.js';
import * as levelUp from './vendor/pixelfx/fx/ui/level-up.js';
// 각성 계열 이펙트(스킬 트리)
import * as spiritFlame from './vendor/pixelfx/fx/fire/spirit-flame.js';
import * as snowflake from './vendor/pixelfx/fx/ice/snowflake-burst.js';
import * as zapHit from './vendor/pixelfx/fx/lightning/zap-hit.js';
import * as bloom from './vendor/pixelfx/fx/nature/healing-bloom.js';
import * as hex from './vendor/pixelfx/fx/shadow/hex-sigil.js';
import * as rune from './vendor/pixelfx/fx/arcane/rune-circle.js';
import * as halo from './vendor/pixelfx/fx/holy/halo.js';
// 게임 자체 모듈(src/fxmods): 스킬 시전·유지·소멸 반짝임, 얼음 타격
import * as castGlint from './fxmods/cast-glint.js';
import * as iceShatter from './fxmods/ice-shatter.js';
import * as skillMotif from './fxmods/skill-motif.js';
// 원소 가족 전용(설계안 4.3, 1차): 바람 windBurst·whirlFloor·gustFade, 전격 arcCast·arcFork
import * as windBurst from './fxmods/wind-burst.js';
import * as whirlFloor from './fxmods/whirl-floor.js';
import * as gustFade from './fxmods/gust-fade.js';
import * as arcCast from './fxmods/arc-cast.js';
import * as arcFork from './fxmods/arc-fork.js';
// 같은 원소 안 구분(설계안 4.4, 2차 일부): 얼음 감옥 iceSpikes · 낙뢰 boltStrike
import * as iceSpikes from './fxmods/ice-spikes.js';
import * as boltStrike from './fxmods/bolt-strike.js';
// 2차(설계안 4.3·8.1 7단계): 냉기 frostMote · 대지 leafFall·clodHit·earthBurst · 전격 staticFloor·sparkFade · 화염 ashFade · 마력 manaShatter
import * as frostMote from './fxmods/frost-mote.js';
import * as leafFall from './fxmods/leaf-fall.js';
import * as staticFloor from './fxmods/static-floor.js';
import * as sparkFade from './fxmods/spark-fade.js';
import * as ashFade from './fxmods/ash-fade.js';
import * as clodHit from './fxmods/clod-hit.js';
import * as earthBurst from './fxmods/earth-burst.js';
import * as manaShatter from './fxmods/mana-shatter.js';
import { intScale, fxLifeFor } from './sim/skillFx.js';

const MODS = { hitSpark, critHit, smallBoom, bigBoom, collect, poof, frostNova, flamePillar, sporeBurst, darkBoom, blinkOut, heal, levelUp, spiritFlame, snowflake, zapHit, bloom, hex, rune, halo, castGlint, iceShatter, skillMotif, windBurst, whirlFloor, gustFade, arcCast, arcFork, iceSpikes, boltStrike, frostMote, leafFall, staticFloor, sparkFade, ashFade, clodHit, earthBurst, manaShatter };
/** 쓸 수 있는 이펙트 이름 · 반복(loop) 이펙트 이름(이건 opts.life로 끝을 정해야 사라진다) — 데이터 표 검사용 */
export const FX_NAMES = Object.keys(MODS);
export const FX_LOOP = FX_NAMES.filter((k) => MODS[k].meta?.loop);
// 오래 끄는 이펙트는 게임 속도에 맞춰 빨리 재생
const SPEED = { flamePillar: 2.2, sporeBurst: 1.8, frostNova: 1.4, levelUp: 1.2, bigBoom: 1.3, spiritFlame: 2.4, snowflake: 1.6, bloom: 2.2, hex: 3, rune: 2.6, halo: 1.8 };
const MAX = 40;
// 보조 버퍼(확대·축소·반투명) 이펙트 동시 상한(성능). 넘으면 원래 크기·불투명으로 그린다
const MAX_SCALED = 12;
// 도트 크기를 지키는 배율: 자체 크기 옵션이 있는 모듈은 배율 대신 옵션으로 키운다(1px 도트 그대로, 판정 반경과 정확히 맞음).
// 나머지는 intScale로 0.5·1·2배 중 하나로만 그린다(1.0~1.8 비정수 확대 → 도트 크기 혼재 금지)
const NATIVE = { smallBoom: (s) => ({ size: s }) };

export class FxLayer {
  constructor(scene, w, h) {
    this.scene = scene;
    this.w = w; this.h = h;
    this.frame = createFrame(w, h);
    this.tex = scene.textures.createCanvas('fxlayer', w, h);
    this.img = this.tex.getContext().createImageData(w, h);
    this.sprite = scene.add.image(0, 0, 'fxlayer').setOrigin(0).setScrollFactor(0).setDepth(900);
    this.sprite.setAlpha(0.95); // 팔레트가 흐려지지 않게 거의 불투명
    this.list = [];
    this.dirty = false;
    // 보조 버퍼 이펙트: 크기별 보조 프레임 하나에 차례로 그려 drawImage로 붙인다
    this.bufs = {};
  }
  /** 맵 이동 시 남은 이펙트를 모두 지운다(다음 update에서 화면도 비움) */
  clear() { if (this.list.length) this.dirty = true; this.list = []; }
  // opts.follow: 따라갈 대상(x, y 보유). 이펙트 전체를 대상이 움직인 만큼 옮겨 그린다.
  // opts.scale: 원하는 배율. 실제로는 모듈 자체 크기 옵션(NATIVE) 또는 intScale(0.5·1·2)로 그린다
  // opts.alpha: 1 미만이면 보조 버퍼로 그려 반투명 합성(Lv4+·각성 — 보스·탄 가림 최소)
  // opts.life: 이 시간(초, 게임 시간)이 지나면 걷어 낸다(반복 이펙트를 연출에 잠깐 쓸 때)
  spawn(name, x, y, opts = {}) {
    const mod = MODS[name];
    if (!mod) return;
    if (this.list.length >= MAX) this.list.shift();
    const { follow, scale: want = 1, alpha = 1, speedMul = 1, life: life0 = 0, ...rest } = opts;
    const life = fxLifeFor(!!mod.meta?.loop, life0); // 반복 이펙트는 수명 없이 부르면 기본 수명(끝없이 남는 것 방지)
    try {
      const nat = NATIVE[name] && want > 1.02 ? NATIVE[name](Math.min(2, want)) : null;
      const scale = nat ? 1 : intScale(want);
      const fx = createFx(mod, { x: Math.round(x), y: Math.round(y), seed: (Math.random() * 1e6) | 0, ...rest, ...nat });
      const buf = (scale !== 1 || alpha < 1) && this.list.filter((e) => e.buf).length < MAX_SCALED;
      const sz = fx.meta?.size || [128, 128];
      this.list.push({ fx, bw: sz[0], bh: sz[1], speed: (SPEED[name] || 1) * speedMul, follow, life, age: 0, buf, scale: buf ? scale : 1, alpha, x: Math.round(x), y: Math.round(y), fx0: follow ? follow.x : 0, fy0: follow ? follow.y : 0 });
    } catch (e) {
      console.warn('fx 실패', name, e);
    }
  }
  buf(w, h) {
    const k = w + 'x' + h;
    if (!this.bufs[k]) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      this.bufs[k] = { f: createFrame(w, h), c, ctx, img: ctx.createImageData(w, h) };
    }
    return this.bufs[k];
  }
  update(dt) {
    if (!this.list.length) {
      if (this.dirty) {
        this.tex.getContext().clearRect(0, 0, this.w, this.h);
        this.tex.refresh();
        this.dirty = false;
      }
      return;
    }
    const cam = this.scene.cameras.main;
    const f = this.frame;
    f.ox = Math.floor(cam.worldView.x);
    f.oy = Math.floor(cam.worldView.y);
    clearFrame(f);
    for (const e of this.list) { e.fx.update(dt * e.speed); if (e.life && (e.age += dt) >= e.life) e.fx.stop(); }
    this.list = this.list.filter((e) => !e.fx.done());
    const ox = f.ox, oy = f.oy;
    const drawAll = (layer) => {
      for (const e of this.list) {
        if (e.buf) continue;
        if (e.follow && e.follow.active !== false) {
          f.ox = ox - Math.round(e.follow.x - e.fx0);
          f.oy = oy - Math.round(e.follow.y - e.fy0);
        }
        e.fx.draw(f, layer);
        f.ox = ox; f.oy = oy;
      }
    };
    drawAll('back');
    drawAll('front');
    composite(f, this.img.data, null);
    const ctx = this.tex.getContext();
    ctx.putImageData(this.img, 0, 0);
    // 보조 버퍼 이펙트: 이펙트 중심 기준 보조 프레임에 그리고 배율(0.5·1·2)·투명도를 적용해 덧그림
    ctx.imageSmoothingEnabled = false;
    for (const e of this.list) {
      if (!e.buf) continue;
      const B = this.buf(e.bw, e.bh), sf = B.f;
      const dx = e.follow && e.follow.active !== false ? Math.round(e.follow.x - e.fx0) : 0;
      const dy = e.follow && e.follow.active !== false ? Math.round(e.follow.y - e.fy0) : 0;
      sf.ox = e.x - Math.round(e.bw / 2); sf.oy = e.y - Math.round(e.bh / 2);
      clearFrame(sf);
      e.fx.draw(sf, 'back'); e.fx.draw(sf, 'front');
      composite(sf, B.img.data, null);
      B.ctx.putImageData(B.img, 0, 0);
      const dw = e.bw * e.scale, dh = e.bh * e.scale; // 배율 0.5·1·2 → 붙이는 위치도 정수로
      ctx.globalAlpha = e.alpha ?? 1;
      ctx.drawImage(B.c, Math.round(e.x + dx - ox - dw / 2), Math.round(e.y + dy - oy - dh / 2), dw, dh);
      ctx.globalAlpha = 1;
    }
    this.tex.refresh();
    // 카메라 줌(보스 연출): scrollFactor 0 이미지도 화면 중심 기준으로 확대되므로 원점을 보정해 월드 좌표와 맞춘다
    const z = cam.zoom || 1, cx = cam.width / 2, cy = cam.height / 2;
    this.sprite.setPosition(cx - cx / z, cy - cy / z);
    this.dirty = true;
  }
}
