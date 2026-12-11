// 스킬 외형 데이터(SKILL_LOOK) — 4단계 연출 필드 · 실존 텍스처/이펙트 · 예전 하드코딩과의 대응(회귀)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SKILLS, SKILL_LOOK } from '../src/data/skills.js';
import { resolveSkill } from '../src/sim/skillLevels.js';
import { FX_NAMES, FX_LOOP } from '../src/fxlayer.js';
import { intScale, FX_CAP, awakenLook } from '../src/sim/skillFx.js';

const ART = readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
const TEX = new Set([
  ...[...ART.matchAll(/(?:dotTex|canvasTex|addMap)\(scene, '(\w+)'/g)].map((m) => m[1]),
  ...readdirSync(new URL('../assets/sprites/', import.meta.url)).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)),
]);
const ACTIVE = Object.keys(SKILLS).filter((id) => SKILLS[id].type !== 'passive' && SKILLS[id].src !== 'system');
const PALETTE = new Set(JSON.parse(readFileSync(new URL('../tools/palette.json', import.meta.url), 'utf8')).colors);

test('모든 스킬에 외형 항목이 있고, 외형 표에 모르는 스킬이 없다', () => {
  for (const id of Object.keys(SKILLS)) assert.ok(SKILL_LOOK[id], `${id} 외형 항목 없음`);
  for (const id of Object.keys(SKILL_LOOK)) assert.ok(SKILLS[id], `${id}는 SKILLS에 없음`);
});

test('외형 필드는 resolveSkill 결과에 그대로 실리고, 레벨 fx가 기본 fx보다 우선', () => {
  assert.equal(resolveSkill('ember', 1).tex, 'p_fire');
  assert.equal(resolveSkill('ice_lance', 5).shape, 'dir');
  assert.equal(resolveSkill('frost', 3).fx, 'frostNova');
  assert.equal(resolveSkill('meteor', 1).fx, 'bigBoom');
});

test('투사체·설치·매설 스킬은 실존 텍스처를 쓴다(방향 탄은 _d, 깜박 탄은 1 프레임까지)', () => {
  for (const id of ACTIVE) {
    const sk = SKILLS[id], L = SKILL_LOOK[id];
    const needs = (sk.type === 'auto' && !sk.levels[0].strike && !sk.levels.some((l) => l.chain)) || sk.type === 'install' || sk.type === 'mine';
    if (needs) assert.ok(L.tex, `${id}: tex 필요`);
    if (!L.tex) continue;
    assert.ok(TEX.has(L.tex), `${id}: 텍스처 ${L.tex} 없음`);
    if (L.shape === 'dir') assert.ok(TEX.has(L.tex + '_d'), `${id}: ${L.tex}_d 없음`);
    if (L.shape === 'flick') assert.ok(TEX.has(L.tex + '1'), `${id}: ${L.tex}1 없음`);
    if (L.turretTex) assert.ok(TEX.has(L.turretTex), `${id}: ${L.turretTex} 없음`);
    if (L.shape) assert.ok(['orb', 'flick', 'dir'].includes(L.shape), `${id}: shape ${L.shape}`);
  }
  for (const k of ['p_shard', 'ice_cover', 'aura_ring']) assert.ok(TEX.has(k), k);
});

test('모든 외형 이펙트 이름이 fxlayer MODS에 있다(오타는 조용히 무시되므로 여기서 잡는다)', () => {
  for (const id of ACTIVE) {
    const L = SKILL_LOOK[id];
    for (const f of ['castFx', 'hitFx', 'hitBoom', 'fx', 'endFx']) if (L[f]) assert.ok(FX_NAMES.includes(L[f]), `${id}.${f}: ${L[f]}`);
    for (const lv of SKILLS[id].levels) if (lv.fx) assert.ok(FX_NAMES.includes(lv.fx), `${id} 레벨 fx ${lv.fx}`);
    if (L.sustainFx) assert.ok(L.sustainFx === 'aura' || FX_NAMES.includes(L.sustainFx), `${id}.sustainFx: ${L.sustainFx}`);
    if (L.sustainFx && FX_LOOP.includes(L.sustainFx)) assert.ok(SKILLS[id].type === 'install', `${id}: 반복 유지 이펙트는 수명(dur)이 있는 설치형만`);
    for (const k of ['castKind', 'sustainKind']) if (L[k]) assert.ok(['star', 'ring', 'rise'].includes(L[k]), `${id}.${k}`);
    // 시전 단계는 모든 액티브 스킬에 있다
    assert.ok(L.castFx, `${id}: 시전 이펙트 없음`);
  }
  assert.ok(FX_NAMES.includes('castGlint') && FX_NAMES.includes('iceShatter'));
});

test('4단계 점검: 빈 단계는 "해당 없음"만 남는다', () => {
  // 유지(sustain): 버프·방패·재생·설치·장판(linger)이 있는 스킬은 유지 외형이 있어야 한다
  for (const id of ACTIVE) {
    const sk = SKILLS[id], L = SKILL_LOOK[id], lv = Object.assign({}, ...sk.levels);
    const lasting = sk.type === 'install' || lv.buff || lv.regen || lv.absorb || lv.linger;
    if (lasting) assert.ok(L.sustainFx, `${id}: 유지 단계 비어 있음`);
    // 소멸(end): 설치·매설(수명)·버프는 endFx
    if (sk.type === 'install' || sk.type === 'mine' || lv.buff || lv.regen) assert.ok(L.endFx, `${id}: 소멸 단계 비어 있음`);
    // 타격(hit): 피해를 주는 스킬은 hitFx 키가 있다(null = 의도적으로 없음)
    if (lv.mult > 0 && !(lv.buff && !lv.veilBlast && !lv.radius)) assert.ok('hitFx' in L, `${id}: 타격 단계 미정`);
  }
});

test('회귀: 예전 id 하드코딩과 같은 외형·판정', () => {
  // 투사체 판정: 예전 'bolt' 1.4×0.8 배율은 ice_shard·wind_blade만, 신규 회오리 포탄은 큰 판정 2.5×2.5(설계안 1.3), 나머지는 1×1
  for (const id of ACTIVE) {
    const box = SKILL_LOOK[id].box;
    if (id === 'ice_shard' || id === 'wind_blade') assert.deepEqual(box, [1.4, 0.8]);
    else if (id === 'tornado') assert.deepEqual(box, [2.5, 2.5]);
    else assert.equal(box, undefined, `${id}: 판정 배율 변경 금지`);
  }
  // 설치물: 화로 brazier · 용암 totem (그대로) · 숲/독꽃은 새 도트(예전엔 rune 텍스처가 없어 불 토템으로 나옴)
  assert.equal(SKILL_LOOK.brazier.tex, 'brazier');
  assert.equal(SKILL_LOOK.lava.tex, 'totem');
  assert.equal(SKILL_LOOK.life_grove.tex, 'grove_tree');
  assert.equal(SKILL_LOOK.poison_bloom.tex, 'bloom_flower');
  // 낙하: 유성 bigBoom · 낙뢰 boltStrike(설계안 4.3 — 하늘→땅 줄기) + 화면 번쩍임(예전 값 그대로)
  assert.equal(resolveSkill('meteor', 1).fx, 'bigBoom');
  assert.equal(resolveSkill('thunder', 1).fx, 'boltStrike');
  assert.deepEqual(SKILL_LOOK.thunder.flash.slice(0, 4), [90, 255, 250, 200]); // 5번째 = 최대 진하기(화면 과밝음 완화)
  assert.ok(SKILL_LOOK.thunder.flash[4] <= 0.4);
  assert.equal(SKILL_LOOK.meteor.flash, undefined);
  // 연쇄 적중: 그림자 사슬 darkBoom(그대로) · 시간 정지 색 그대로 · 마력 방패 파괴 bigBoom(그대로)
  assert.equal(SKILL_LOOK.chain.hitFx, 'darkBoom');
  assert.equal(SKILL_LOOK.time_stop.freezeTint, '#a569bd');
  assert.equal(SKILL_LOOK.mana_shield.fx, 'manaShatter'); // 예전 bigBoom → collect → 육각 파편 manaShatter(설계안 4.3, 의도한 변경)
  // 지뢰 폭발: 포자 sporeBurst · 연금 bigBoom(그대로), 번개는 smallBoom → zapHit(의도한 변경)
  assert.equal(SKILL_LOOK.spore.fx, 'sporeBurst');
  assert.equal(SKILL_LOOK.alch_bomb.fx, 'bigBoom');
  assert.equal(SKILL_LOOK.shock_trap.fx, 'zapHit');
  // 탄 폭발: 예전 smallBoom 고정 → 폭발 탄(radius>0)인 스킬은 smallBoom 유지
  for (const id of ['ember', 'brazier']) assert.equal(SKILL_LOOK[id].fx, 'smallBoom');
  assert.equal(SKILL_LOOK.spark.fx, 'zapHit'); // 전격 구슬 폭발: 주황 smallBoom → 전기(의도한 변경)
  // 외형 표에는 수치 필드가 없다(서리 갑옷 chillOnHit만 예외)
  const NUM = ['mp', 'cd', 'mult', 'shots', 'speed', 'radius', 'range', 'dur', 'heal', 'absorb', 'chain', 'slow', 'drain'];
  for (const L of Object.values(SKILL_LOOK)) for (const k of NUM) assert.ok(!(k in L), `외형 표에 수치 ${k}`);
});

test('서리 갑옷: 설명대로 때린 적을 서리로 굼뜨게(둔화) 하되 영향은 작게', () => {
  assert.match(SKILLS.frost_armor.desc, /서리|굼떠/);
  const c = SKILL_LOOK.frost_armor.chillOnHit;
  assert.ok(c > 0 && c <= 2, '둔화 2초 이하');
});

test('얼음 감옥은 빙결 외형(얼음 덮개)', () => {
  assert.equal(SKILL_LOOK.ice_prison.statusLook, 'ice');
  assert.equal(resolveSkill('ice_prison', 1).status, 'stun');
});

test('이펙트 배율은 0.5·1·2만(비정수 확대 금지)', () => {
  for (let s = 0.3; s <= FX_CAP.scale + 0.01; s += 0.05) assert.ok([0.5, 1, 2].includes(intScale(s)), `${s} → ${intScale(s)}`);
  assert.equal(intScale(1), 1);
  assert.equal(intScale(1.45), 1);
  assert.equal(intScale(FX_CAP.scale), 2);
  for (let t = 1; t <= 5; t++) assert.ok(intScale(awakenLook(t).scale) <= 1, '각성 이펙트는 1배 이하');
});

test('스킬 도트는 공용 팔레트 52색 안(외곽선 포함)', () => {
  const block = ART.slice(ART.indexOf('const SP = {'), ART.indexOf('function dotTex'));
  const cols = [...block.matchAll(/'(#[0-9a-f]{6})'/gi)].map((m) => m[1].toLowerCase());
  assert.ok(cols.length > 20);
  for (const c of cols) assert.ok(PALETTE.has(c), `팔레트 밖 색 ${c}`);
});

test('불꽃·연기 폭발(smallBoom·bigBoom)은 불·용암·연금 스킬만 — 얼음·전격·독에 주황 폭발 금지', () => {
  const FIRE = new Set(['ember', 'brazier', 'fire_ring', 'meteor', 'heat_veil', 'lava', 'alch_bomb']);
  for (const id of ACTIVE) {
    if (FIRE.has(id)) continue;
    const L = SKILL_LOOK[id], lv = SKILLS[id].levels.map((l) => l.fx).filter(Boolean);
    for (const n of [L.hitBoom, L.fx, L.hitFx, L.castFx, L.endFx, ...lv]) assert.ok(n !== 'smallBoom' && n !== 'bigBoom', `${id}: ${n}`);
    const hits = SKILLS[id].levels.some((l) => l.mult > 0);
    assert.ok('hitBoom' in L || !hits, `${id}: Lv3+ 적중 폭발 미정(기본 smallBoom이 나감)`);
  }
});

test('사람 모양(actor)을 그리는 이펙트는 시전자 자리에서만 — 설치·지뢰·적 자리에 회색 인형이 나오지 않게', () => {
  const ACTOR = ['heal', 'blinkOut', 'frostNova', 'halo', 'levelUp']; // pixelfx meta.actor 모듈
  for (const id of ACTIVE) {
    const sk = SKILLS[id], L = SKILL_LOOK[id];
    const atOther = [L.hitFx, L.hitBoom, L.endFx, ...(sk.type === 'install' || sk.type === 'mine' || sk.type === 'auto' ? [L.fx, ...sk.levels.map((l) => l.fx)] : [])];
    for (const n of atOther) assert.ok(!ACTOR.includes(n), id + ': ' + n);
  }
});

test('같은 원소 안 (castFx, blastFx, hitBoom, tex) 묶음이 겹치는 쌍 0 (설계안 4.4·8.2)', () => {
  const by = {};
  for (const id of ACTIVE) {
    const sk = resolveSkill(id, 1), cast = sk.castFx + ':' + (sk.castFx === 'skillMotif' ? sk.motif : sk.castKind || '');
    const blast = [...new Set(SKILLS[id].levels.map((l) => l.fx).concat(sk.fx))].filter(Boolean).join('+');
    const key = [cast, blast, sk.hitBoom ?? '', sk.tex ?? ''].join('|');
    ((by[sk.element] ||= {})[key] ||= []).push(id);
  }
  const dup = Object.values(by).flatMap((m) => Object.values(m).filter((ids) => ids.length > 1));
  assert.deepEqual(dup, []);
});
