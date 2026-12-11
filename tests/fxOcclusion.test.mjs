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
    if (n === 'smallBoom') assert.equal(calmFor(n, CALM_LV - 1), undefined); // r5: bigBoom은 모든 단계 calm
    assert.equal(calmFor(n, CALM_LV), 1);
    if (n === 'smallBoom') assert.equal(calmLifeFor(n, 2), 0);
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

// r5: 용암 기둥(flamePillar)·독꽃(sporeBurst)도 calm·어두운 팔레트·반투명·수명 상한 — 흰-주황 빛 덩어리·흰 돔 가림(재감사4 S1·S2)
test('r5: 분출형 이펙트 calm·수명·흰 픽셀', async () => {
  const { boomLook, PULSE_FX, CALM_LIFE } = await import('../src/sim/skillFx.js');
  const lava = { slv: 1, color: '#ff5733', vis: { palette: ['#ff5733', '#ffc300'] } };
  for (const n of PULSE_FX) for (const slv of [1, 3, 5]) {
    assert.equal(calmFor(n, slv), 1, n + ' Lv' + slv);
    const L = calmLifeFor(n, slv);
    assert.ok(L > 0 && L <= 0.8, n + ' 수명 ' + L);
    const B = boomLook({ ...lava, slv }, n);
    assert.ok(B && B.alpha <= 0.6 && !B.palette.some((c) => c.toLowerCase() === '#ffffff'), n + ' 팔레트·투명도');
  }
  assert.ok(CALM_LIFE.flamePillar <= 0.5);
  // bigBoom(화염 고리 Lv1): Lv1~2도 calm·수명 상한
  assert.equal(calmFor('bigBoom', 1), 1);
  assert.ok(calmLifeFor('bigBoom', 1) > 0 && calmLifeFor('bigBoom', 1) <= 0.6);
  // 화면 실측 대신 프레임 실측: calm이면 흰 빛(R>225,G>215,B>170) 픽셀이 크게 줄어든다
  const white = async (path, o) => {
    const mod = await import(path);
    const f = createFrame(220, 180); f.ox = -110; f.oy = -150;
    const fx = createFx(mod, { x: 0, y: 0, seed: 3, ...o });
    let max = 0;
    for (let k = 0; k < 40; k++) {
      fx.update(1 / 30); clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front');
      const out = new Uint8ClampedArray(220 * 180 * 4); composite(f, out, null);
      let n = 0; for (let i = 0; i < out.length; i += 4) if (out[i + 3] > 0 && out[i] > 225 && out[i + 1] > 215 && out[i + 2] > 170) n++;
      max = Math.max(max, n);
    }
    return max;
  };
  const pal = boomLook(lava, 'flamePillar').palette;
  const fp = '../src/vendor/pixelfx/fx/fire/flame-pillar.js', sp = '../src/vendor/pixelfx/fx/nature/spore-burst.js';
  const a0 = await white(fp, {}), a1 = await white(fp, { calm: 1, palette: pal });
  assert.ok(a1 * 4 <= a0, `flamePillar 흰 픽셀 ${a0} → ${a1}`);
  const ppal = boomLook({ slv: 1, color: '#c39bd3', vis: { palette: ['#c39bd3', '#58d68d'] } }, 'sporeBurst').palette;
  const b0 = await white(sp, {}), b1 = await white(sp, { calm: 1, palette: ppal });
  assert.ok(b1 <= b0, `sporeBurst 흰 픽셀 ${b0} → ${b1}`);
});

test('r5: 성당 어둠 광원 도트 크기 한 가지·사본은 앞선 플레이어를 가리지 않음', async () => {
  const { darkGlowRings, darkCopyHidden, DARK_GLOW_DOT } = await import('../src/sim/pixelMotion.js');
  assert.equal(darkGlowRings(1)[0][0], 32);
  assert.equal(darkGlowRings(0.5)[0][0], 16);
  assert.ok(darkGlowRings(0.5).every(([r]) => r >= DARK_GLOW_DOT));
  const src = readFileSync(new URL('../src/world/maploader.js', import.meta.url), 'utf8');
  assert.ok(!/dark_glow'\)[^\n]*setScale\(sc\)/.test(src), '광원 배율 setScale 금지(도트 크기 혼재)');
  const box = { x0: 100, x1: 116, y0: 80, y1: 112, base: 112 };
  assert.equal(darkCopyHidden(box, { x: 108, y: 120 }), true);   // 촛대 앞(아래)에서 겹침 → 숨김
  assert.equal(darkCopyHidden(box, { x: 108, y: 100 }), false);  // 촛대 뒤 → 사본 유지
  assert.equal(darkCopyHidden(box, { x: 160, y: 120 }), false);  // 안 겹침
});

test('r5: 처치 연기(poof)에 흰색 없음', async () => {
  const { DEATH_POOF } = await import('../src/sim/skillFx.js');
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return Math.max(n >> 16, (n >> 8) & 255, n & 255); };
  assert.ok([...DEATH_POOF.palette, ...DEATH_POOF.stars].every((c) => lum(c) < 235));
  const src = readFileSync(new URL('../src/world/enemies.js', import.meta.url), 'utf8');
  assert.match(src, /spawn\('poof', e\.x, e\.y \+ 4, DEATH_POOF\)/);
});

test('r5: 분출형 그림 1배·설치 분출 고리 면 없음(판정 반경은 그대로)', () => {
  for (const n of ['flamePillar', 'sporeBurst']) assert.ok(intScale(fxScaleFor(n, 1.8)) <= 1, n);
  const src = readFileSync(new URL('../src/world/skills.js', import.meta.url), 'utf8');
  assert.match(src, /const fa = sk\.mode === 'pulse' \? 0 :/);
  assert.equal(resolveSkill('lava', 5).radius, 52);
  assert.equal(resolveSkill('poison_bloom', 1).radius, 50);
});
test('r5: 화염 고리 Lv1 bigBoom 반투명 0.55 이하', async () => {
  const { boomLook } = await import('../src/sim/skillFx.js');
  assert.ok(boomLook({ slv: 1, color: '#ff6f3c' }, 'bigBoom').alpha <= 0.55);
});

test('5원소 신규 모듈(설계안 5.1): 폭발형은 CALM_LIFE 수명 상한, 섬광 있는 전격은 FLASHY(Lv3+ 0.4) — 상세는 elementFx.test.mjs', async () => {
  const { CALM_LIFE, FLASHY } = await import('../src/sim/skillFx.js');
  for (const n of ['windBurst', 'whirlFloor', 'arcFork', 'iceSpikes', 'boltStrike']) assert.ok(CALM_LIFE[n] > 0 && CALM_LIFE[n] <= 0.6, n);
  for (const n of ['arcCast', 'arcFork', 'boltStrike']) assert.ok(FLASHY.includes(n), n);
});

test('r6: 흰 핵·흰 구름·가림 상한(재감사5 우선순위 1~4)', async () => {
  const S = await import('../src/sim/skillFx.js');
  const { readFileSync } = await import('node:fs');
  const hot = (h) => [1, 3, 5].every((i) => parseInt(h.slice(i, i + 2), 16) >= 0xe8);
  // 섬광형(critHit·arcFork·arcCast·zapHit·boltStrike) 팔레트에 흰 끝이 남지 않는다
  for (const pal of [['#161325', '#35373e', '#786f45', '#e5b34b', '#a3c9ed', '#c5c8cd', '#fae47c', '#f9fbff'], ['#000000', '#111111', '#222222', '#333333', '#444444', '#555555', '#ffffff', '#ffffff']])
    assert.ok(!S.capWhite(pal).some(hot), pal.join());
  for (const n of ['critHit', 'arcFork', 'arcCast', 'zapHit', 'boltStrike']) assert.ok(S.WHITE_CAP.includes(n), n);
  // 피격 실루엣은 순백이 아니고 밝은 픽셀 기준(R>225·G>215·B>170) 아래
  const r = S.HIT_FILL >> 16, g = (S.HIT_FILL >> 8) & 255, b = S.HIT_FILL & 255;
  assert.ok(!(r > 225 && g > 215 && b > 170));
  const en = readFileSync(new URL('../src/world/enemies.js', import.meta.url), 'utf8'), sk = readFileSync(new URL('../src/world/skills.js', import.meta.url), 'utf8');
  assert.doesNotMatch(en, /setTintFill\(0xffffff\)/);
  assert.doesNotMatch(sk, /setTintFill\(0xffffff\)/);
  assert.match(sk, /'critHit', x, y, \{ scale: 1, alpha: 0\.6 \}/);
  // 연기·기둥 상한, 유성 Lv5 각성 조용히, 보스 대상 2차 폭발 간격
  assert.ok(S.BOOM_ALPHA.high <= 0.45 && S.BOOM_ALPHA.pulse <= 0.42);
  assert.ok(S.CALM_LIFE.bigBoom <= 0.45 && S.CALM_LIFE.flamePillar <= 0.35);
  assert.ok(S.awakenLook(5, 'meteor').alpha <= 0.3 && S.awakenLook(5, 'meteor').scale <= 0.5);
  assert.ok(S.BOSS_BOOM.gap >= 400 && S.BOSS_BOOM.alpha <= 0.5);
  assert.ok(sk.includes('CALM_FX.includes(name) && this.enemies.getChildren().some((e) => e.active && e.isBoss'), '보스 위 폭발 간격·반투명');
  // 증류체 화구·응축 방울 예고: 채운 원 대신 점선 고리
  const boss = readFileSync(new URL('../src/world/boss.js', import.meta.url), 'utf8');
  const zones = boss.slice(boss.indexOf('  fbZones(b, a) {'), boss.indexOf('  fbZones(b, a) {') + 1200);
  assert.doesNotMatch(zones, /fillCircle/);
  assert.match(zones, /dotRing\(z\.r/);
});

test('r6: 번개(zapHit) 약화 섬광에 순백 없음 · 연쇄 빔은 1px 점선', async () => {
  const { readFileSync } = await import('node:fs');
  const z = readFileSync(new URL('../src/vendor/pixelfx/fx/lightning/zap-hit.js', import.meta.url), 'utf8');
  assert.equal((z.match(/\bWHITE\b/g) || []).length, 2, 'import + HOT 정의만');
  assert.ok(z.includes('if (FL < 1) p.lightK = lk0 * 0.15') && z.includes('p.lightK = lk0;'), '약화 섬광 빛 가산 0.15배(순백 핵 포화 방지)');
  const c = readFileSync(new URL('../src/vendor/pixelfx/fx/impacts/crit-hit.js', import.meta.url), 'utf8');
  assert.match(c, /W0 = fl < 1 \? C\[6\] : WHITE/);
  assert.ok(c.includes('if (FL < 1) p.lightK = lk0 * 0.3') && c.includes('p.lightK = lk0;'), 'critHit 약화 섬광 빛 가산 0.3배');
  const sk = readFileSync(new URL('../src/world/skills.js', import.meta.url), 'utf8');
  const ch = sk.slice(sk.indexOf('castChain(t, sk'), sk.indexOf('castChain(t, sk') + 2500);
  assert.doesNotMatch(ch, /lineBetween/);
});
