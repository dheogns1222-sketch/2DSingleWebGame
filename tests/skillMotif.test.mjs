// 스킬 모티프 회귀: 회복·방어 6종이 서로 다른 모티프, 하위 5종 디테일, 정수 도트, 장판 막·배율 규칙
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SKILL_LOOK } from '../src/data/skills.js';
import { MOTIF_LEN, create } from '../src/fxmods/skill-motif.js';
import { pixelSquash, pulseSteps, growScale } from '../src/sim/pixelMotion.js';

const WARD = ['heal_mist', 'mana_shield', 'mana_cycle', 'frost_armor', 'earth_ward', 'rewind'];
test('회복·방어 6종은 서로 다른 모티프(공용 heal 원판 금지)', () => {
  const m = WARD.map((id) => SKILL_LOOK[id].motif);
  assert.equal(new Set(m).size, 6);
  for (const id of WARD) { assert.equal(SKILL_LOOK[id].castFx, 'skillMotif', id); assert.ok(MOTIF_LEN[SKILL_LOOK[id].motif], id); }
});
test('하위 5종 디테일 필드', () => {
  assert.ok(MOTIF_LEN[SKILL_LOOK.essence.motif]);
  assert.equal(SKILL_LOOK.heat_veil.auraMotif, 'heat');
  assert.equal(SKILL_LOOK.thorn_snare.hitMotif, 'thorns');
  assert.equal(SKILL_LOOK.time_stop.freezeMotif, 'clock');
  assert.equal(SKILL_LOOK.wind_blade.hitMotif, 'slash');
  assert.ok(SKILL_LOOK.wind_blade.alwaysTrail);
});
test('모티프는 정수 좌표 도트만 찍는다', () => {
  for (const kind of Object.keys(MOTIF_LEN)) for (const lv of [1, 3, 5]) {
    const f = create({ kind, lv, palette: ['#000000', '#336699', '#ffffff'], seed: 2, dir: 0.7, r: 6 });
    const p = { px(x, y) { assert.ok(Number.isInteger(x) && Number.isInteger(y), `${kind} ${x},${y}`); }, glow() {} };
    for (let i = 0; i < 60; i++) { f.update(1 / 60); f.draw(p); }
  }
});
test('장판 겹침 막·생명의 숲 반구 방지', () => {
  for (const id of ['frost', 'ice_prison', 'life_grove']) assert.equal(SKILL_LOOK[id].areaFill, 0, id);
  assert.equal(SKILL_LOOK.life_grove.fxScale, 1);
});
test('정수 픽셀 스쿼시·펄스, 비정수 배율 트윈 제거', () => {
  const o = { width: 16, height: 16, setScale(a, b) { this.sx = a; this.sy = b ?? a; } };
  pixelSquash(o, 1, 0.25); assert.ok(Number.isInteger(o.sx * 16) && Number.isInteger(o.sy * 16));
  for (const [, px] of pulseSteps(160)) { const [a, b] = growScale(13, 17, 1, 1, px); assert.ok(Number.isInteger(Math.round(a * 13 * 1e6) / 1e6) && Number.isInteger(Math.round(b * 17 * 1e6) / 1e6)); }
  const read = (p) => fs.readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
  assert.doesNotMatch(read('world/interact.js'), /scaleX: (sx \* )?1\.(15|2)/);
  assert.doesNotMatch(read('world/combat.js'), /scaleX: b \* sx/);
  assert.doesNotMatch(read('world/skills.js'), /g\.setScale\(0\.4\)/);
  assert.match(read('world/boss.js'), /BOSS_RIM = \{[^}]*lt3/);
});
