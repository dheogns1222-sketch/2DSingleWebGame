// 5원소 이펙트 가족(설계안 4·5.1절, 8.1 3·4·7단계, 8.2 테스트 고정): 신규 스크립트 모듈 규칙 · 전용 모듈 사용 · 원소 색 체계 · 가림 상한
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FX_NAMES, FX_LOOP } from '../src/fxlayer.js';
import { FX_R, FLASHY, CALM_LIFE, AWAKEN_FX, flashFor, fxPalette, fxScaleFor, intScale } from '../src/sim/skillFx.js';
import { ELEMENTS, ASPECTS, BASE_ELEMENTS } from '../src/data/elements.js';
import { SKILL_LOOK } from '../src/data/skills.js';
import { BRANCHES } from '../src/data/skillTree.js';
import { resolveSkill } from '../src/sim/skillLevels.js';
import { createFrame, clearFrame, createFx, composite } from '../src/vendor/pixelfx/core/index.js';
import * as windBurst from '../src/fxmods/wind-burst.js';
import * as whirlFloor from '../src/fxmods/whirl-floor.js';
import * as gustFade from '../src/fxmods/gust-fade.js';
import * as arcCast from '../src/fxmods/arc-cast.js';
import * as arcFork from '../src/fxmods/arc-fork.js';
import * as iceSpikes from '../src/fxmods/ice-spikes.js';
import * as boltStrike from '../src/fxmods/bolt-strike.js';
import * as frostMote from '../src/fxmods/frost-mote.js';
import * as leafFall from '../src/fxmods/leaf-fall.js';
import * as staticFloor from '../src/fxmods/static-floor.js';
import * as sparkFade from '../src/fxmods/spark-fade.js';
import * as ashFade from '../src/fxmods/ash-fade.js';
import * as clodHit from '../src/fxmods/clod-hit.js';
import * as earthBurst from '../src/fxmods/earth-burst.js';
import * as manaShatter from '../src/fxmods/mana-shatter.js';

const MODS = { windBurst, whirlFloor, gustFade, arcCast, arcFork, iceSpikes, boltStrike, frostMote, leafFall, staticFloor, sparkFade, ashFade, clodHit, earthBurst, manaShatter };
const BURSTS = ['windBurst', 'whirlFloor', 'arcFork', 'iceSpikes', 'boltStrike', 'earthBurst', 'manaShatter', 'frostMote', 'leafFall', 'staticFloor'];
/** 모듈 → 대표 스킬(그 원소 팔레트로 검사) */
const OWNER = { arcCast: 'arc_bolt', arcFork: 'arc_bolt', boltStrike: 'arc_bolt', staticFloor: 'thunder', sparkFade: 'shock_trap', iceSpikes: 'ice_prison', frostMote: 'frost', leafFall: 'thorn_snare', clodHit: 'thorn_snare', earthBurst: 'thorn_snare', ashFade: 'lava', manaShatter: 'mana_shield' };
const ownerOf = (n) => OWNER[n] || 'whirl'; // 폭발·적중 2차·장판(배율로 키우는 것)
const PALETTE = new Set(JSON.parse(readFileSync(new URL('../tools/palette.json', import.meta.url), 'utf8')).colors);
const hex = (v) => '#' + [v & 255, (v >> 8) & 255, (v >> 16) & 255].map((c) => c.toString(16).padStart(2, '0')).join('');

/** 모듈이 찍는 1px 점을 모두 모은다(painter 흉내): 정수 좌표·색·중심 거리 */
function dots(mod, o = {}) {
  const f = mod.create({ ...mod.meta.options, seed: 5, ...o }), out = [];
  const p = { px(x, y, c) { out.push([x, y, c]); }, glow() {} };
  for (let i = 0; i < Math.ceil(mod.meta.duration * 60) + 4; i++) { f.update(1 / 60); f.draw(p); }
  return out;
}

test('신규 모듈 15종: fxlayer 등록 · loop 금지 · 0.3~0.9초 · 8색 palette 인자', () => {
  for (const [n, m] of Object.entries(MODS)) {
    assert.ok(FX_NAMES.includes(n), n);
    assert.ok(!FX_LOOP.includes(n) && m.meta.loop === false, `${n}: loop 금지`);
    assert.ok(m.meta.duration >= 0.3 && m.meta.duration <= 0.9, `${n}: ${m.meta.duration}초`);
    assert.equal(m.meta.options.palette.length, 8, n);
    for (const c of m.meta.options.palette) assert.ok(PALETTE.has(c), `${n}: 기본 팔레트 밖 ${c}`);
  }
});

test('신규 모듈: 정수 좌표 1px 점만, 색은 넘겨준 팔레트 안, 반지름 ≤ 18 또는 FX_R 등록', () => {
  for (const [n, m] of Object.entries(MODS)) for (const lv of [1, 3, 5]) {
    const pal = fxPalette(resolveSkill(ownerOf(n), lv));
    const P = new Set(pal);
    const D = dots(m, { palette: pal, dir: 0.6 });
    assert.ok(D.length > 10, `${n}: 점이 거의 없음`);
    for (const [x, y, c] of D) {
      assert.ok(Number.isInteger(x) && Number.isInteger(y), `${n} ${x},${y}`);
      assert.ok(P.has(hex(c)), `${n} Lv${lv}: 팔레트 밖 ${hex(c)}`);
    }
    const r = Math.max(...D.map(([x, y]) => Math.hypot(x, y)));
    assert.ok(r <= 18.5 || FX_R[n], `${n}: 반지름 ${r.toFixed(1)} (18 초과면 FX_R 등록)`);
  }
  for (const n of ['windBurst', 'whirlFloor', 'iceSpikes', 'earthBurst', 'manaShatter']) assert.equal(FX_R[n], 18, n);
});

test('가림 상한 연결(5.1절): 폭발형은 CALM_LIFE, 섬광 있는 전격은 FLASHY, 배율은 0.5·1·2 · 각성 windBurst 전용', () => {
  for (const n of BURSTS) assert.ok(CALM_LIFE[n] > 0 && CALM_LIFE[n] <= 0.6, `${n} CALM_LIFE`);
  for (const n of ['arcCast', 'arcFork', 'boltStrike']) { assert.ok(FLASHY.includes(n), n); assert.ok(flashFor(n, 3) < flashFor(n, 1)); }
  assert.equal(flashFor('windBurst', 5), undefined); // 바람: 섬광 없음
  for (const n of BURSTS) assert.ok([0.5, 1, 2].includes(intScale(fxScaleFor(n, 99))), n);
  assert.equal(AWAKEN_FX.windBurst, 'windBurst'); // snowflake 임시 대체 끝
  assert.equal(BRANCHES.wind.awaken, 'windBurst');
});

test('신규 6스킬 + 같은 원소 구분: 임시 재사용 대신 전용 모듈·도트', () => {
  assert.equal(SKILL_LOOK.arc_bolt.castFx, 'arcCast');
  assert.equal(SKILL_LOOK.arc_bolt.hitBoom, 'arcFork');
  assert.equal(SKILL_LOOK.whirl.fx, 'whirlFloor');
  assert.equal(SKILL_LOOK.whirl.tex, 'p_tornado');
  assert.equal(SKILL_LOOK.gust.fx, 'windBurst');
  assert.equal(SKILL_LOOK.gust.sustainFx, 'whirlFloor');
  assert.equal(SKILL_LOOK.tornado.tex, 'p_twister'); // r6: 용오름 전용 14×14 깔때기(회오리 설치는 p_tornado 그대로)
  assert.equal(SKILL_LOOK.tornado.shape, 'flick');
  assert.equal(SKILL_LOOK.wind_blade.hitBoom, 'windBurst');
  for (const id of ['whirl', 'tailwind']) assert.equal(resolveSkill(id, 1).endFx, 'gustFade', id);
  assert.equal(SKILL_LOOK.chain_stun.tex, 'mine_chain');               // 번개 덫 mine_shock과 구분(4.4)
  assert.notEqual(SKILL_LOOK.chain_stun.tex, SKILL_LOOK.shock_trap.tex);
  assert.equal(resolveSkill('ice_prison', 1).fx, 'iceSpikes');          // 서리 고리 frostNova와 구분(4.4)
  assert.equal(resolveSkill('frost', 1).fx, 'frostNova');
  assert.equal(resolveSkill('thunder', 1).fx, 'boltStrike');
  // 신규 6스킬에 임시 재사용 표식(바람 시전 외 castGlint 2차) 없음
  for (const id of ['arc_bolt', 'whirl', 'gust', 'tornado', 'tailwind', 'wind_blade']) {
    const sk = resolveSkill(id, 5);
    assert.notEqual(sk.hitBoom, 'castGlint', id);
    assert.notEqual(sk.endFx, 'castGlint', id);
  }
  const art = readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
  for (const k of ['p_tornado', 'p_tornado1', 'p_twister', 'p_twister1', 'mine_chain']) assert.match(art, new RegExp(`dotTex\\(scene, '${k}'`));
});

test('원소 색 체계(8.1 4단계): 피해 숫자 = element(비전은 aspect), 트리 계열색 = 원소 숫자색, 회복 숫자 녹색 유지', async () => {
  globalThis.document ??= undefined;
  const { elemOf, ELEM_COLOR } = await import('../src/world/dmgtext.js');
  assert.equal(elemOf(resolveSkill('spore', 1)), 'earth');      // 포자(대지+독) = 대지 숫자
  assert.equal(elemOf(resolveSkill('thorn_snare', 1)), 'earth');
  assert.equal(elemOf(resolveSkill('lava', 1)), 'fire');
  assert.equal(elemOf(resolveSkill('alch_bomb', 1)), 'fire');
  assert.equal(elemOf(resolveSkill('chain', 1)), 'shadow');
  assert.equal(elemOf(resolveSkill('time_stop', 1)), 'time');
  assert.equal(elemOf(null, '#c39bd3'), 'poison');                // 중독 틱
  assert.equal(elemOf(null), 'basic');
  for (const k of BASE_ELEMENTS) { assert.equal(ELEM_COLOR[k], ELEMENTS[k].num); assert.equal(BRANCHES[k].color, ELEMENTS[k].num, k); }
  assert.equal(ELEM_COLOR.earth, '#deb28c');
  for (const [b, a] of [['shadow', 'shadow'], ['alchemy', 'mana'], ['time', 'time']]) assert.equal(BRANCHES[b].color, ASPECTS[a].num, b);
  for (const c of Object.values(ELEM_COLOR)) if (c !== '#f4f6f7') assert.ok(PALETTE.has(c), c);
  const sk = readFileSync(new URL('../src/world/skills.js', import.meta.url), 'utf8');
  assert.ok(sk.includes("Math.round(st2.hp * sk.heal), '#7bd389')"));                // 회복 숫자 녹색(원소 색 아님)
});

test('Lv5 밝은 픽셀 상한: 신규 모듈 한 개가 1배에서 흰빛 픽셀 ≤ 24', () => {
  for (const [n, m] of Object.entries(MODS)) {
    const id = ownerOf(n);
    const [w, h] = m.meta.size, f = createFrame(w, h), img = new Uint8ClampedArray(w * h * 4);
    const fx = createFx(m, { x: 0, y: 0, seed: 5, palette: fxPalette(resolveSkill(id, 5)), flash: flashFor(n, 5) });
    let worst = 0;
    for (let i = 0; i < m.meta.duration * 60; i++) {
      fx.update(1 / 60);
      f.ox = -m.meta.origin[0]; f.oy = -m.meta.origin[1];
      clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); composite(f, img, null);
      let b = 0;
      for (let k = 0; k < w * h; k++) if (img[k * 4] > 225 && img[k * 4 + 1] > 215 && img[k * 4 + 2] > 170 && img[k * 4 + 3] > 200) b++;
      worst = Math.max(worst, b);
    }
    assert.ok(worst <= 24, `${n}: 흰빛 ${worst}px`);
  }
});

test('2차 모듈 연결(8.1 7단계): 임시 재사용(castGlint rise·poof·sporeBurst·collect) → 원소 전용', () => {
  for (const id of ['frost', 'ice_prison']) assert.equal(resolveSkill(id, 1).sustainFx, 'frostMote', id);
  assert.equal(resolveSkill('ice_lance', 1).hitBoom, 'frostMote');          // 얼음 화살과 구분(4.4)
  assert.equal(resolveSkill('ice_lance', 1).castKind, 'ring');
  assert.equal(resolveSkill('thunder', 1).sustainFx, 'staticFloor');
  for (const id of ['shock_trap', 'chain_stun']) assert.equal(resolveSkill(id, 1).endFx, 'sparkFade', id);
  for (const id of ['brazier', 'lava']) assert.equal(resolveSkill(id, 1).endFx, 'ashFade', id);
  const ts = resolveSkill('thorn_snare', 1);
  assert.deepEqual([ts.fx, ts.hitBoom, ts.hitFx, ts.sustainFx], ['earthBurst', 'earthBurst', 'clodHit', 'leafFall']); // 독 포자 sporeBurst와 구분
  assert.equal(resolveSkill('heal_mist', 1).hitFx, 'clodHit');                // 대지 기본 적중
  assert.equal(resolveSkill('spore', 1).fx, 'sporeBurst');                   // 독은 그대로(의도된 같은 가족)
  assert.equal(resolveSkill('mana_shield', 1).fx, 'manaShatter');
});
