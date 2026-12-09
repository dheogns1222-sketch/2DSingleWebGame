import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSSES } from '../src/data.js';
import { BOSS_INTRO, MOTIONS, HIDES, BEATS, DECAL_FX, introOf, fxPoints, stepOf } from '../src/sim/bossIntro.js';
import { BOSS_ENV, ENV_PULSE_MAX } from '../src/sim/bossEnv.js';
import { FX_NAMES, FX_LOOP } from '../src/fxlayer.js';
import { FX_CAP } from '../src/sim/skillFx.js';

const each = (fn) => { for (const [id, e] of Object.entries(BOSS_INTRO)) for (const k of ['full', 'short']) fn(id, k, e[k]); };

test('모든 던전 보스 id에 등장 연출(full·short)이 있다', () => {
  for (const id of Object.keys(BOSSES)) {
    assert.ok(BOSS_INTRO[id], `${id} 연출 없음`);
    assert.ok(BOSS_INTRO[id].full && BOSS_INTRO[id].short, `${id} full/short`);
    assert.ok(BOSS_ENV[id], `${id} 환경 프리셋 없음`);
  }
  for (const id of Object.keys(BOSS_INTRO)) assert.ok(BOSSES[id], `${id}는 BOSSES에 없음`);
});

test('fx 이름이 fxlayer MODS에 있고, 반복 이펙트는 life가 있으며 배율은 FX_CAP 이하', () => {
  each((id, k, seq) => {
    for (const bt of seq.beats) for (const f of bt.fx || []) {
      assert.ok(FX_NAMES.includes(f.name), `${id}.${k}: 없는 fx ${f.name}`);
      if (FX_LOOP.includes(f.name)) assert.ok(f.life > 0 && f.life <= 3, `${id}.${k}: 반복 fx ${f.name}에 life 필요`);
      assert.ok((f.scale || 1) <= FX_CAP.scale, `${id}.${k}: ${f.name} 배율 과다`);
      assert.ok(!f.alpha || (f.alpha > 0 && f.alpha <= 1));
      assert.ok(['boss', 'feet', 'ring', 'side'].includes(f.at), `${id}.${k}: at ${f.at}`);
      for (const [x, y] of fxPoints(f)) assert.ok(Number.isInteger(x) && Number.isInteger(y), '정수 위치');
      if (f.palette) assert.ok(f.palette.length >= 6 && f.palette.every((c) => /^#[0-9a-f]{6}$/i.test(c)), `${id} 팔레트`);
    }
  });
});

test('박자 순서·길이: full 3.5~5초(문지기 ≤3초) · short 1~2초 · 카드는 full에 한 번', () => {
  each((id, k, seq) => {
    const ats = seq.beats.map((b) => b.at);
    assert.deepEqual(ats, [...ats].sort((a, b) => a - b), `${id}.${k} 시간 순서`);
    assert.ok(ats.every((t) => t >= 0 && t < seq.end), `${id}.${k} 박자는 end 전`);
    for (const b of seq.beats) assert.ok(BEATS.includes(b.beat), `${id}.${k} beat ${b.beat}`);
    if (k === 'short') {
      assert.ok(seq.end >= 1000 && seq.end <= 2000, `${id}.short 길이 ${seq.end}`);
      assert.ok(seq.beats.every((b) => !b.cam && !b.card), `${id}.short는 카메라·카드 없음`);
      assert.ok(seq.beats.some((b) => b.toast), `${id}.short 등장 알림`);
    } else {
      const lt = id.startsWith('lt');
      assert.ok(lt ? seq.end <= 3000 : seq.end >= 3500 && seq.end <= 5000, `${id}.full 길이 ${seq.end}`);
      assert.equal(seq.beats.filter((b) => b.card).length, 1, `${id}.full 이름 카드 1회`);
      assert.equal(seq.beats.at(-1).cam?.to, 'player', `${id}.full 마지막에 카메라 복귀`);
      const zooms = seq.beats.filter((b) => b.cam).map((b) => b.cam.zoom);
      assert.ok(zooms.every(Number.isInteger), `${id} 카메라 줌은 정수배`);
      if (lt) assert.ok(!seq.beats.some((b) => b.beat === 'omen'), `${id} 문지기는 2박자(전조 없음)`);
      else assert.deepEqual([...new Set(seq.beats.map((b) => b.beat))], BEATS, `${id} 4박자`);
    }
  });
});

test('모션·시작 자세·환경 맥동 값이 상한 안에 있다', () => {
  each((id, k, seq) => {
    if (seq.hide) assert.ok(HIDES.includes(seq.hide), `${id}.${k} hide ${seq.hide}`);
    for (const b of seq.beats) {
      if (b.motion) {
        assert.ok(b.motion.kind in MOTIONS, `${id}.${k} motion ${b.motion.kind}`);
        const need = MOTIONS[b.motion.kind];
        if (need) assert.equal(seq.hide, need, `${id}.${k} ${b.motion.kind}는 시작 자세 ${need}`);
        assert.ok(b.motion.ms > 0 && b.at + b.motion.ms <= seq.end, `${id}.${k} 모션이 연출 안에 끝남`);
      }
      if (b.env?.pulse) {
        const [c, peak] = b.env.pulse;
        assert.match(c, /^#[0-9a-f]{6}$/i);
        assert.ok(peak > 0 && peak <= ENV_PULSE_MAX, `${id}.${k} 맥동 세기`);
      }
      if (b.env?.start) assert.ok(b.env.fadeIn > 0);
      if (b.shake) assert.ok(b.shake[1] <= 0.015, `${id}.${k} 흔들림 세기`);
    }
    if (seq.hide) assert.ok(seq.beats.some((b) => b.motion && MOTIONS[b.motion.kind] === seq.hide), `${id}.${k} 숨긴 보스를 드러내는 모션`);
    assert.ok(seq.beats.some((b) => b.env?.start), `${id}.${k} 환경 시작`);
  });
});

test('보스 가시성: 정체 각인 박자엔 몸 위 이펙트 없음 · 몸을 덮는 큰 이펙트는 몸 폭 밖에서만', () => {
  const BIG = ['darkBoom', 'bigBoom', 'sporeBurst', 'flamePillar'];
  each((id, k, seq) => {
    for (const b of seq.beats) for (const f of b.fx || []) {
      if (BIG.includes(f.name)) assert.ok(['ring', 'side'].includes(f.at) && f.r >= 40, `${id}.${k}: ${f.name}는 몸 폭 밖(r≥40)`);
      if (b.beat === 'brand' || b.beat === 'fight') {
        assert.notEqual(f.at, 'boss', `${id}.${k}: 각인 박자 몸 중심 fx ${f.name}`);
        if (f.at === 'feet') assert.ok(DECAL_FX.includes(f.name), `${id}.${k}: 각인 박자 발밑은 바닥 무늬만(${f.name})`);
      }
    }
  });
});

test('introOf·stepOf', () => {
  assert.equal(introOf('boss1', true), BOSS_INTRO.boss1.full);
  assert.equal(introOf('boss1', false), BOSS_INTRO.boss1.short);
  assert.equal(introOf('king_slime', true), null);
  assert.equal(stepOf(0, 6), 0); assert.equal(stepOf(0.999, 6), 5); assert.equal(stepOf(1, 6), 5); assert.equal(stepOf(-1, 4), 0);
  assert.deepEqual(fxPoints({ at: 'side', r: 10 }), [[-10, 0], [10, 0]]);
  assert.equal(fxPoints({ at: 'ring', n: 4, r: 40 }).length, 4);
});
