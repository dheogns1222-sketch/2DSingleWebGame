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

export class FxLayer {
  constructor(scene, w, h) {
    this.scene = scene;
    this.w = w; this.h = h;
    this.frame = createFrame(w, h);
    this.tex = scene.textures.createCanvas('fxlayer', w, h);
    this.img = this.tex.getContext().createImageData(w, h);
    this.sprite = scene.add.image(0, 0, 'fxlayer').setOrigin(0).setScrollFactor(0).setDepth(900);
    this.list = [];
    this.dirty = false;
  }
  // opts.follow: 따라갈 대상(x, y 보유). 이펙트 전체를 대상이 움직인 만큼 옮겨 그린다.
  spawn(name, x, y, opts = {}) {
    const mod = MODS[name];
    if (!mod) return;
    if (this.list.length >= MAX) this.list.shift();
    const { follow, ...rest } = opts;
    try {
      const fx = createFx(mod, { x: Math.round(x), y: Math.round(y), seed: (Math.random() * 1e6) | 0, ...rest });
      this.list.push({ fx, speed: SPEED[name] || 1, follow, fx0: follow ? follow.x : 0, fy0: follow ? follow.y : 0 });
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
    this.tex.getContext().putImageData(this.img, 0, 0);
    this.tex.refresh();
    this.sprite.setPosition(cam.worldView.x - f.ox, cam.worldView.y - f.oy).setPosition(0, 0);
    this.dirty = true;
  }
}
