// 도트 연출 회귀: 반복 이펙트 수명(각성 불꽃 잔류 S1), 정수 배율·1px 들썩임, 도트 점선 고리, 섬광 배율
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fxLifeFor, LOOP_LIFE, flashFor, FLASHY, AWAKEN_FX } from '../src/sim/skillFx.js';
import { pixelBob, bobPx, dotRing } from '../src/sim/pixelMotion.js';

test('반복(loop) 이펙트는 수명 없이 불러도 기본 수명으로 끝난다(화로 → 다른 스킬 뒤 불꽃 기둥 잔류)', () => {
  assert.equal(fxLifeFor(true, 0), LOOP_LIFE);
  assert.equal(fxLifeFor(true, undefined), LOOP_LIFE);
  assert.ok(LOOP_LIFE > 0 && LOOP_LIFE <= 2);
  assert.equal(fxLifeFor(true, 7), 7);     // 지정 수명은 그대로
  assert.equal(fxLifeFor(false, 0), 0);    // 1회성은 스스로 끝남
});

test('각성 이펙트 중 반복형(spiritFlame·rune·halo)은 vendor meta.loop이 참 → fxlayer가 수명을 강제해야 한다', async () => {
  const loops = [];
  for (const [file, name] of [['fire/spirit-flame', 'spiritFlame'], ['arcane/rune-circle', 'rune'], ['holy/halo', 'halo']]) {
    const m = await import(`../src/vendor/pixelfx/fx/${file}.js`);
    if (m.meta.loop) loops.push(name);
  }
  assert.ok(loops.includes('spiritFlame'));
  for (const n of loops) assert.ok(Object.values(AWAKEN_FX).includes(n));
  const src = fs.readFileSync(new URL('../src/fxlayer.js', import.meta.url), 'utf8');
  assert.match(src, /fxLifeFor\(!!mod\.meta\?\.loop/);
});

test('숨쉬기는 배율을 base로 고정하고 화면 1px(정수)만 움직인다', () => {
  const o = { scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5, height: 16,
    setScale(s) { this.scaleX = this.scaleY = s; return this; }, setOrigin(x, y) { this.originX = x; this.originY = y; return this; } };
  for (const k of [-1, -0.6, -0.2, 0, 0.3, 0.7, 1]) {
    const dy = pixelBob(o, 1, k);
    assert.ok(Number.isInteger(o.scaleX) && o.scaleX === 1 && o.scaleY === 1, '배율 정수');
    assert.ok([-1, 0, 1].includes(dy));
    assert.ok(Number.isInteger(Math.round((0.5 - o.originY) * 16 * 1e6) / 1e6), '화면 이동량 정수 px');
  }
  assert.equal(bobPx(0.9), -1); assert.equal(bobPx(-0.9), 1); assert.equal(bobPx(0.1), 0);
});

test('비정수 배율 트윈 금지: 몹 숨쉬기·캠프파이어·빛기둥', () => {
  const read = (p) => fs.readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
  assert.doesNotMatch(read('world/extras.js'), /scaleY:\s*1\.08/);
  assert.doesNotMatch(read('world/enemies.js'), /pixelSquash\(e, e\.baseScale, Math\.sin\(e\.phaseT\)/);
  assert.doesNotMatch(read('world/decor.js'), /pl\.setDisplaySize\(14/);
});

test('도트 점선 고리: 정수 좌표·중복 없음·반지름 유지', () => {
  for (const R of [6, 22, 96]) {
    const pts = dotRing(R);
    assert.ok(pts.length > 4);
    const keys = new Set(pts.map((p) => p.join(',')));
    assert.equal(keys.size, pts.length);
    for (const [x, y] of pts) {
      assert.ok(Number.isInteger(x) && Number.isInteger(y));
      assert.ok(Math.abs(Math.hypot(x, y) - R) <= 1);
    }
  }
});

test('섬광 배율: Lv3+ 폭발·전격은 더 작게, 섬광 없는 이펙트는 건드리지 않는다', () => {
  for (const n of FLASHY) { assert.ok(flashFor(n, 3) < flashFor(n, 1)); assert.ok(flashFor(n, 5) <= 0.5); }
  assert.equal(flashFor('iceShatter', 5), undefined);
});
