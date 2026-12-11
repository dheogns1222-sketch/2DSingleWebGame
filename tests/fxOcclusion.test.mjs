// S1 회귀: Lv3+ 폭발이 대상을 가리지 않게 하는 상한(외형만 — 판정·데미지 수치와 무관)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  intScale, fxScaleFor, FX_MAX_SCALE, FX_CAP, calmFor, calmLifeFor, CALM_LV, blastFills, RING_FILL_MAX, RING_FILL_R,
  zoneFillFor, skillFlashFor, FLASH_HIGH, statusTextGate, STATUS_TEXT_GAP, FX_R, rampOf,
} from '../src/sim/skillFx.js';
import { resolveSkill } from '../src/sim/skillLevels.js';
import { SKILLS } from '../src/data.js';
import { createFrame, clearFrame, createFx, composite } from '../src/vendor/pixelfx/core/index.js';
import * as bigBoom from '../src/vendor/pixelfx/fx/explosions/big-explosion.js';
import * as smallBoom from '../src/vendor/pixelfx/fx/explosions/small-explosion.js';

test('bigBoom은 어느 단계에서도 1배 이하로 그린다(2배 = 720×600, 화면보다 큼)', () => {
  assert.equal(FX_MAX_SCALE.bigBoom, 1);
  for (const id of ['meteor', 'fire_ring', 'alch_bomb']) for (let lv = 1; lv <= 5; lv++) {
    const sk = resolveSkill(id, lv);
    if (!sk.radius) continue;
    const want = Math.max(sk.vis.scale || 1, sk.radius / FX_R.bigBoom); // skBlast가 요청하는 배율
    assert.ok(intScale(fxScaleFor('bigBoom', want)) <= 1, `${id} Lv${lv}`);
  }
  // 다른 이펙트는 기존 상한(FX_CAP) 그대로
  assert.equal(fxScaleFor('smallBoom', 3), FX_CAP.scale);
  assert.equal(fxScaleFor('hitSpark', 1.25), 1.25);
});

test('판정 반경은 그대로(외형만 바꿈): 유성 60/80, 화염 고리 96/130, 낙뢰 56/72', () => {
  assert.equal(resolveSkill('meteor', 3).radius, 60);
  assert.equal(resolveSkill('meteor', 5).radius, 80);
  assert.equal(resolveSkill('fire_ring', 5).radius, 130);
  assert.equal(resolveSkill('thunder', 5).radius, 72);
});

test('calm: Lv3+ 폭발만 잔류 줄임, 수명 1초 이하', () => {
  for (const n of ['smallBoom', 'bigBoom']) {
    assert.equal(calmFor(n, CALM_LV - 1), undefined);
    assert.equal(calmFor(n, CALM_LV), 1);
    assert.equal(calmLifeFor(n, 2), 0);
    const L = calmLifeFor(n, 5);
    assert.ok(L >= 0.3 && L <= 1, `${n} 수명 ${L}`); // 60ms 섬광·불덩이는 남기고, 1초 안에 걷힌다
  }
  assert.equal(calmFor('zapHit', 5), undefined);
  assert.equal(calmLifeFor('zapHit', 5), 0);
});

test('판정 고리 면: Lv3+ 안쪽 고리 면 없음, 넓은 고리는 넓이만큼 옅게(겹쳐도 막이 안 됨)', () => {
  assert.deepEqual(blastFills(0.18, 96, 2), { outer: RING_FILL_MAX, inner: RING_FILL_MAX }); // Lv1~2 그대로
  for (const r of [22, 60, 80, 96, 130]) {
    const f = blastFills(0.18, r, 3);
    assert.equal(f.inner, 0);
    assert.ok(f.outer <= RING_FILL_MAX);
    assert.ok(f.outer * r <= RING_FILL_MAX * RING_FILL_R + 1e-6, `r=${r}`); // 면 세기 × 반경 상한
  }
  assert.equal(blastFills(0, 130, 5).outer, 0); // areaFill 0(점선만) 유지
});

test('장판: 같은 스킬 장판과 겹치면 면 없이 점선만', () => {
  assert.equal(zoneFillFor(0.08, 0), 0.08);
  assert.equal(zoneFillFor(0.08, 1), 0);
  assert.equal(zoneFillFor(0.08, 2), 0);
});

test('화면 번쩍임: Lv3+는 첫 줄기만, 진하기 상한', () => {
  const fl = SKILLS.thunder.flash;
  assert.ok(Array.isArray(fl));
  assert.ok(skillFlashFor(fl, 1, 0)[4] <= 0.15); // r4: Lv1~2 화면 막 0.15 상한
  const a = skillFlashFor(fl, 5, 0);
  assert.equal(a[0], fl[0]);
  assert.ok(a[4] <= 0.12 && a[4] > 0, `진하기 ${a[4]}`); // 60ms 짧은 번쩍임은 남김
  assert.ok(FLASH_HIGH < 0.5);
  assert.equal(skillFlashFor(fl, 5, 1), null);
  assert.equal(skillFlashFor(fl, 5, 2), null);
  assert.equal(skillFlashFor(undefined, 5, 0), null);
});

test('상태 글자(기절)는 같은 대상 위 0.6초에 한 번', () => {
  const e = {};
  assert.equal(statusTextGate(e, 1000), true);
  assert.equal(statusTextGate(e, 1140), false);
  assert.equal(statusTextGate(e, 1000 + STATUS_TEXT_GAP - 1), false);
  assert.equal(statusTextGate(e, 1000 + STATUS_TEXT_GAP), true);
  assert.equal(statusTextGate({}, 1140), true); // 다른 대상은 따로
});

// pixelfx 실제 그림(노드에서 합성): 덮은 픽셀 수·밝은 픽셀 수
function sample(mod, o, ts) {
  const [w, h] = mod.meta.size, f = createFrame(w, h), img = new Uint8ClampedArray(w * h * 4);
  const fx = createFx(mod, { x: 0, y: 0, seed: 5, palette: rampOf(['#1b2631', '#e74c3c', '#f5b041']), ...o });
  let t = 0;
  return ts.map((T) => {
    while (t < T - 1e-9) { fx.update(1 / 60); t += 1 / 60; }
    f.ox = -mod.meta.origin[0]; f.oy = -mod.meta.origin[1];
    clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); composite(f, img, null);
    let cov = 0, bright = 0;
    for (let i = 0; i < w * h; i++) {
      if (img[i * 4 + 3] > 60) cov++;
      if (img[i * 4] > 220 && img[i * 4 + 1] > 180 && img[i * 4 + 3] > 200) bright++;
    }
    return { cov, bright };
  });
}

test('calm 폭발: 첫 섬광은 남고, 0.6초·1.2초 잔류 면적은 크게 줄어든다', () => {
  const ts = [0.03, 0.6, 1.2];
  for (const [mod, n] of [[bigBoom, 'bigBoom'], [smallBoom, 'smallBoom']]) {
    const A = sample(mod, { flash: 0.4 }, ts), B = sample(mod, { flash: 0.4, calm: 1 }, ts);
    assert.ok(B[0].bright > 0, `${n}: 첫 섬광 밝은 픽셀 0`);
    assert.ok(B[1].cov <= A[1].cov * 0.6, `${n} 0.6s: ${B[1].cov} vs ${A[1].cov}`);
    assert.ok(B[2].cov <= A[2].cov * 0.35, `${n} 1.2s: ${B[2].cov} vs ${A[2].cov}`);
  }
});

test('vendor 수정 줄에는 [게임 수정] 주석', () => {
  const read = (p) => readFileSync(new URL('../src/vendor/pixelfx/fx/' + p, import.meta.url), 'utf8');
  for (const p of ['explosions/big-explosion.js', 'explosions/small-explosion.js']) assert.match(read(p), /\[게임 수정\] o\.calm/);
  assert.match(read('lightning/zap-hit.js'), /40 \* FL \*/);
  assert.match(read('impacts/crit-hit.js'), /6 \* fl/);
});

test('r4: 폭발 연기 흰색 없음·반투명, 짧은 수명', async () => {
  const { boomLook, CALM_LIFE, BOOM_ALPHA } = await import('../src/sim/skillFx.js');
  for (const slv of [1, 3, 5]) {
    const L = boomLook({ slv, color: '#ff6f3c', vis: slv >= 3 ? { palette: ['#ff6f3c', '#ffffff'] } : {} }, 'smallBoom');
    assert.ok(!L.palette.some((c) => c.toLowerCase() === '#ffffff'), 'Lv' + slv + ' 흰 끝색');
    assert.ok(L.alpha <= 0.75);
  }
  assert.ok(BOOM_ALPHA.high <= 0.6);
  assert.equal(boomLook({ slv: 3, color: '#fff' }, 'hitSpark'), null);
  assert.ok(CALM_LIFE.smallBoom <= 0.3 && CALM_LIFE.bigBoom <= 0.6);
});
test('r4: 같은 대상 연속 피격 흰 실루엣 간격', async () => {
  const { hitFlashGate, HIT_FLASH_GAP } = await import('../src/sim/skillFx.js');
  const e = {};
  assert.equal(hitFlashGate(e, 0), true);
  assert.equal(hitFlashGate(e, 60), false);
  assert.equal(hitFlashGate(e, HIT_FLASH_GAP), true);
});
test('r4: 유성 예고는 도트 점선 고리(원판·strokeCircle 금지)', () => {
  const s = readFileSync(new URL('../src/world/skills.js', import.meta.url), 'utf8');
  const m = s.slice(s.indexOf('  meteorAt('), s.indexOf('  camFlash(['));
  assert.match(m, /dotRing\(/);
  assert.doesNotMatch(m, /fillCircle|strokeCircle/);
});
