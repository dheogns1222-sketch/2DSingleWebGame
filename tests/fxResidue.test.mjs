// 2026-12-11 이펙트 잔류·라벨 회귀: 시간 정지 해제 연출을 stun 판정에 묶음, 폭발 바닥 검은 띠(그을음·바위), 상태 글자 겹침,
// 분신 darkBoom 중심 높이, 식은 불 도트, 바람 칼날 흰 구름
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stunTick, FX_HEART, intScale } from '../src/sim/skillFx.js';
import { createFrame, clearFrame, createFx } from '../src/vendor/pixelfx/core/index.js';
import * as bigBoom from '../src/vendor/pixelfx/fx/explosions/big-explosion.js';
import * as smallBoom from '../src/vendor/pixelfx/fx/explosions/small-explosion.js';
import { SKILL_LOOK } from '../src/data/skills.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('stunTick: 줄이고 풀리는 틱에만 true, 멈춘 동안(호출 없음)은 그대로', () => {
  const e = { stun: 1 };
  assert.equal(stunTick(e, 0.5), false);
  assert.equal(e.stun, 0.5);
  assert.equal(stunTick(e, 0.3, 2), true);
  assert.equal(stunTick(e, 0.1), false); // 이미 풀림
  assert.equal(stunTick({ stun: 0 }, 1), false);
});

test('시간 정지 해제 반짝임은 지연 호출이 아니라 stun 해제(unfreeze)에 묶인다', () => {
  const sk = read('../src/world/skills.js');
  assert.doesNotMatch(sk, /later\(sk\.freeze \* 1000, \(\) => \{ for \(const e of hit\.slice\(0, 6\)\) if \(e\.active\) this\.skEnd/);
  assert.match(sk, /e\.freezeSk = sk/);
  assert.match(sk, /unfreeze\(e\) \{/);
  assert.match(read('../src/world/enemies.js'), /stunTick\(e, dt\)\) this\.unfreeze\(e\)/);
  const boss = read('../src/world/boss.js');
  assert.match(boss, /if \(!playerIn\) \{ if \(stunTick\(b, dt, 2\)\) this\.unfreeze\(b\)/); // 아레나 밖에서도 정지가 풀림
});

function floorPxAfter(mod, secs) {
  // 바닥 줄(원점 y -3..+3)에서 진하게(alpha ≥ 128) 칠해진 칸 수. 원본은 big 3.5초 715칸·폭 219px(화면 가로 검은 띠)
  const f = createFrame(480, 200); f.ox = -240; f.oy = -150;
  const fx = createFx(mod, { x: 0, y: 0, seed: 7 });
  for (let t = 0; t < secs; t += 1 / 60) fx.update(1 / 60);
  clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
  let k = 0;
  for (let y = 147; y <= 153; y++) for (let x = 0; x < 480; x++) if ((f.color[y * 480 + x] >>> 24) >= 128) k++;
  return k;
}

test('폭발 뒤 바닥 검은 띠(그을음·바위)가 남지 않는다(시간 정지 Lv3 화면 가로 줄의 원인)', () => {
  assert.ok(floorPxAfter(bigBoom, 3.2) <= 20);
  assert.ok(floorPxAfter(smallBoom, 2.2) <= 10);
});

test('분신 darkBoom: 0.5배·반투명(r4 고리 3개 플레이어 덮음), bossFx 중심 높이를 그림 배율만큼 보정', () => {
  const m = read('../src/world/boss.js').match(/DECOY_FX = \{ scale: ([\d.]+), alpha: ([\d.]+) \}/);
  assert.equal(intScale(+m[1]), 0.5);
  assert.ok(+m[2] <= 0.45);
  assert.ok(FX_HEART.darkBoom > 0);
  assert.match(read('../src/world/boss.js'), /FX_HEART\[name\] \|\| 0\) \* intScale\(sc\)/);
});

test('바람 칼날 Lv3+ 적중 2차는 흰 구름(poof)이 아니다', () => {
  assert.notEqual(SKILL_LOOK.wind_blade.hitBoom, 'poof');
});

test('상태 글자: 같은 글자가 근처에 이미 떠 있으면 쌓지 않는다 · 숫자 판정 정규식', () => {
  const src = read('../src/world/dmgtext.js');
  assert.match(src, /\/\^\[\+-\]\?\\d\//);
  const fn = new Function('return ' + src.match(/export function labelDup[\s\S]*?\n\}/)[0].replace('export ', ''))();
  const R = [{ text: '기절', x: 100, y: 50, y0: 50 }];
  assert.equal(fn(R, '기절', 120, 52), true);
  assert.equal(fn(R, '빙결', 120, 52), false);
  assert.equal(fn(R, '기절', 120, 92), true); // 세로 14px 간격 몹 셋(배율 3 = 42px)
  assert.equal(fn(R, '기절', 160, 52), true); // r4: 낙뢰 Lv1·Lv5 두 대상 '기절' 2개
  assert.equal(fn(R, '기절', 320, 52), false);
});

test('식은 불(붉은 단계)은 정수 도트로 작게 그린다', () => {
  assert.match(read('../src/vendor/pixelfx/core/sim.js'), /const cool = idx >= n - 4/);
});
