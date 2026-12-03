// 보스 조우 환경 픽셀 연출 층: pixelfx weather 루프(320×180)를 화면(480×270)에 겹쳐 그린다.
// 프리셋은 src/sim/bossEnv.js. 레이어마다 색(팔레트)·밀도(alpha)·방향(flipY)이 다르고, 화면 전체 색 그림자(tint)로 분위기를 깐다.
// 이펙트가 그리는 바닥 띠(쌓인 눈·낙엽 더미)는 아래 CROP줄을 잘라 쓰지 않는다. 30fps로만 다시 그려 가볍게.
import { createFrame, clearFrame, createFx, composite } from './vendor/pixelfx/core/index.js';
import * as fog from './vendor/pixelfx/fx/weather/fog.js';
import * as snow from './vendor/pixelfx/fx/weather/snow.js';
import * as godRays from './vendor/pixelfx/fx/weather/god-rays.js';
import * as storm from './vendor/pixelfx/fx/weather/storm.js';
import * as aurora from './vendor/pixelfx/fx/weather/aurora.js';
import * as leaves from './vendor/pixelfx/fx/weather/falling-leaves.js';
import * as stars from './vendor/pixelfx/fx/weather/shooting-stars.js';
import { BOSS_ENV, ENV_FADE, ENV_OPACITY } from './sim/bossEnv.js';

const MODS = { fog, snow, 'god-rays': godRays, storm, aurora, 'falling-leaves': leaves, 'shooting-stars': stars };
const FW = 320, FH = 180, CROP = 18, STEP = 1 / 30;

export class EnvLayer {
  constructor(scene, w, h) {
    this.scene = scene; this.w = w; this.h = h;
    this.tex = scene.textures.createCanvas('envlayer', w, h);
    // 화면 중심 기준(카메라 줌 연출 때도 화면을 덮도록)
    this.sprite = scene.add.image(w / 2, h / 2, 'envlayer').setScrollFactor(0).setDepth(870).setVisible(false).setAlpha(ENV_OPACITY);
    this.layers = []; this.id = null; this.fade = 0; this.target = 0; this.acc = 0;
  }
  /** 보스 id(또는 필드 보스 type)의 연출 시작. 같은 것이면 유지 */
  start(id) {
    const env = BOSS_ENV[id];
    if (!env) return;
    if (this.id === id) { this.target = 1; return; }
    this.id = id; this.env = env; this.target = 1; this.fade = 0;
    this.layers = env.layers.map((L) => {
      const { fx, alpha, flipY, ...opt } = L;
      const c = document.createElement('canvas'); c.width = FW; c.height = FH;
      const ctx = c.getContext('2d');
      return { f: createFx(MODS[fx], { x: FW / 2, y: 170, seed: 1, ...opt }), alpha, flipY, frame: createFrame(FW, FH), c, ctx, img: ctx.createImageData(FW, FH) };
    });
    this.sprite.setVisible(true);
  }
  /** 서서히 걷어 낸다(now = 즉시) */
  stop(now = false) {
    this.target = 0;
    if (now) { this.fade = 0; this.clear(); }
  }
  clear() {
    this.id = null; this.layers = [];
    this.tex.getContext().clearRect(0, 0, this.w, this.h); this.tex.refresh();
    this.sprite.setVisible(false);
  }
  update(dt) {
    if (!this.id) return;
    const sp = this.target ? 1 / ENV_FADE.in : 1 / ENV_FADE.out;
    this.fade = Math.max(0, Math.min(1, this.fade + (this.target ? sp : -sp) * dt));
    if (!this.target && this.fade <= 0) return this.clear();
    for (const L of this.layers) L.f.update(dt);
    if ((this.acc += dt) < STEP) return;
    this.acc = 0;
    const ctx = this.tex.getContext(), { w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const [tc, ta] = this.env.tint || ['#000000', 0];
    ctx.globalAlpha = ta * this.fade; ctx.fillStyle = tc; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    for (const L of this.layers) {
      clearFrame(L.frame);
      L.f.draw(L.frame, 'back'); L.f.draw(L.frame, 'front');
      composite(L.frame, L.img.data, null);
      L.ctx.putImageData(L.img, 0, 0);
      ctx.globalAlpha = L.alpha * this.fade;
      if (L.flipY) { ctx.save(); ctx.translate(0, h); ctx.scale(1, -1); }
      ctx.drawImage(L.c, 0, 0, FW, FH - CROP, 0, 0, w, h);
      if (L.flipY) ctx.restore();
    }
    ctx.globalAlpha = 1;
    this.tex.refresh();
  }
}
