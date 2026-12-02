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

const MODS = { hitSpark, critHit, smallBoom, bigBoom, collect, poof, frostNova, flamePillar, sporeBurst, darkBoom, blinkOut, heal, levelUp };
// 오래 끄는 이펙트는 게임 속도에 맞춰 빨리 재생
const SPEED = { flamePillar: 2.2, sporeBurst: 1.8, frostNova: 1.4, levelUp: 1.2, bigBoom: 1.3 };
const MAX = 40;
const S = 128; // 확대 이펙트용 보조 프레임 한 변(px). 이 안에서 그린 뒤 배율만큼 늘려 합성
const MAX_SCALED = 12; // 확대 이펙트 동시 상한(성능). 넘으면 원래 크기로 그린다

export class FxLayer {
  constructor(scene, w, h) {
    this.scene = scene;
    this.w = w; this.h = h;
    this.frame = createFrame(w, h);
    this.tex = scene.textures.createCanvas('fxlayer', w, h);
    this.img = this.tex.getContext().createImageData(w, h);
    this.sprite = scene.add.image(0, 0, 'fxlayer').setOrigin(0).setScrollFactor(0).setDepth(900);
    this.sprite.setAlpha(0.85); // 플레이어 이펙트 알파 상한(가독성)
    this.list = [];
    this.dirty = false;
    // 확대 이펙트: 공용 보조 프레임 하나에 차례로 그려 drawImage로 키워 붙인다
    this.sf = createFrame(S, S);
    this.sc = document.createElement('canvas'); this.sc.width = this.sc.height = S;
    this.sctx = this.sc.getContext('2d');
    this.simg = this.sctx.createImageData(S, S);
  }
  // opts.follow: 따라갈 대상(x, y 보유). 이펙트 전체를 대상이 움직인 만큼 옮겨 그린다.
  // opts.scale: 1보다 크면 보조 프레임에 그려 확대 합성(스킬 레벨 외형)
  spawn(name, x, y, opts = {}) {
    const mod = MODS[name];
    if (!mod) return;
    if (this.list.length >= MAX) this.list.shift();
    const { follow, scale = 1, ...rest } = opts;
    try {
      const fx = createFx(mod, { x: Math.round(x), y: Math.round(y), seed: (Math.random() * 1e6) | 0, ...rest });
      const big = scale > 1.02 && this.list.filter((e) => e.scale > 1).length < MAX_SCALED;
      this.list.push({ fx, speed: SPEED[name] || 1, follow, scale: big ? scale : 1, x: Math.round(x), y: Math.round(y), fx0: follow ? follow.x : 0, fy0: follow ? follow.y : 0 });
    } catch (e) {
      console.warn('fx 실패', name, e);
    }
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
    for (const e of this.list) e.fx.update(dt * e.speed);
    this.list = this.list.filter((e) => !e.fx.done());
    const ox = f.ox, oy = f.oy;
    const drawAll = (layer) => {
      for (const e of this.list) {
        if (e.scale > 1) continue;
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
    // 확대 이펙트: 보조 프레임(이펙트 중심 기준)에 그리고 배율만큼 키워 덧그림
    ctx.imageSmoothingEnabled = false;
    const sf = this.sf;
    for (const e of this.list) {
      if (e.scale <= 1) continue;
      const dx = e.follow && e.follow.active !== false ? Math.round(e.follow.x - e.fx0) : 0;
      const dy = e.follow && e.follow.active !== false ? Math.round(e.follow.y - e.fy0) : 0;
      sf.ox = e.x - S / 2; sf.oy = e.y - S / 2;
      clearFrame(sf);
      e.fx.draw(sf, 'back'); e.fx.draw(sf, 'front');
      composite(sf, this.simg.data, null);
      this.sctx.putImageData(this.simg, 0, 0);
      const d = S * e.scale;
      ctx.drawImage(this.sc, e.x + dx - ox - d / 2, e.y + dy - oy - d / 2, d, d);
    }
    this.tex.refresh();
    this.sprite.setPosition(cam.worldView.x - f.ox, cam.worldView.y - f.oy).setPosition(0, 0);
    this.dirty = true;
  }
}
