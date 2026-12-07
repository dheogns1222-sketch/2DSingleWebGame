// P6·P2 측정 모형 무결성 (밸런스 목표 아님 — 목표는 TBD). 참조 아이템 존재·NaN 없음·시간 순서·누적 합·MC 재현성·런타임 사본 일치.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEMS } from '../src/data.js';
import { QUESTS } from '../src/story/quests.js';
import { RT, A, MC, timeline, economyTable, gearTable, upgradeTable, materialTable, matTargets, forgetTable, unlockTimeline, killsToCollect, mcKills, killDist, mobWeights, questMinute, minuteAtLv } from '../src/sim/economy.js';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const numbers = (o, path = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? numbers(v, path + k + '.') : typeof v === 'number' ? [[path + k, v]] : []));
const finiteAll = (rows, name) => rows.forEach((r, i) => numbers(r).forEach(([k, v]) => assert.ok(Number.isFinite(v), `${name}[${i}].${k} = ${v}`)));

test('참조 아이템이 모두 ITEMS에 있다', () => {
  const ids = [...RT.chestExtraPool, ...Object.values(RT.rescue).map((x) => x[0]), ...Object.keys(A.POTIONS_PER_BOSS), ...Object.keys(A.POTIONS_PER_HUNT_HOUR)];
  for (const g of gearTable()) ids.push(g.item, ...Object.keys(g.mats));
  for (const u of upgradeTable()) ids.push(...Object.keys(u.mats));
  for (const t of matTargets()) ids.push(t.item);
  for (const m of economyTable().mats) ids.push(m.item);
  for (const f of forgetTable()) ids.push(f.item);
  for (const id of ids) assert.ok(ITEMS[id], `없는 아이템: ${id}`);
});

test('표에 NaN·Infinity 없음, 모든 퀘스트 완료 분이 유한', () => {
  const e = economyTable();
  finiteAll(e.rows, 'economy'); finiteAll(e.mats, 'mats'); finiteAll(gearTable(), 'gear'); finiteAll(upgradeTable(), 'upgrade');
  finiteAll(materialTable({ samples: 300 }), 'material'); finiteAll(forgetTable(), 'forget'); finiteAll(unlockTimeline(), 'unlock');
  for (const q of Object.keys(QUESTS)) assert.ok(Number.isFinite(questMinute(q)), `퀘스트 ${q} 완료 분 = ∞`);
});

test('시간축: 구간 연속·단조, 끝 = balance.totalHours(반올림 허용 3분), 레벨→분 단조', () => {
  const { segs, end, hours } = timeline();
  segs.forEach((s, i) => { assert.ok(s.t1 >= s.t0); if (i) assert.ok(Math.abs(s.t0 - segs[i - 1].t1) < 1e-9, `구간 ${i} 끊김`); });
  assert.ok(Math.abs(end - hours * 60) < 3, `끝 ${end} vs ${hours * 60}`);
  for (let lv = 2; lv <= 80; lv++) assert.ok(minuteAtLv(lv) >= minuteAtLv(lv - 1), `Lv${lv}`);
});

test('누적 골드 = 지역 순 골드의 누적 합, 유입·소비 = 항목 합', () => {
  let c = 0;
  for (const r of economyTable().rows) {
    c += r.net;
    assert.ok(Math.abs(r.cum - c) <= 2, `${r.region} 누적 ${r.cum} vs ${c}`);
    assert.ok(Math.abs(Object.values(r.goldIn).reduce((a, b) => a + b, 0) - r.goldInTotal) <= 8, `${r.region} 유입 합`);
    assert.ok(Math.abs(Object.values(r.sinks).reduce((a, b) => a + b, 0) - r.sinkTotal) <= 4, `${r.region} 소비 합`);
    assert.ok(r.netNoSell <= r.net && r.net <= r.netSellAll, `${r.region} 판매 범위`);
  }
});

test('해금 타임라인: 시간 순, 간격 ≥ 0, 큰 간격 표시 존재', () => {
  const ev = unlockTimeline();
  ev.forEach((e, i) => { assert.ok(e.gap >= 0); if (i) assert.ok(e.minute >= ev[i - 1].minute); });
  assert.ok(ev.some((e) => e.flag));
});

test('닫힌 식: 분포 합 1, 중앙 ≤ P90, 개수가 늘면 처치 수 단조 증가', () => {
  for (const t of matTargets()) { const d = killDist(t.map, t.item); assert.ok(Math.abs(d[0] + d[1] + d[2] - 1) < 1e-9); }
  for (const m of ['forest', 'd1', 'volcano', 'distillery']) assert.ok(Math.abs(Object.values(mobWeights(m)).reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const d = [0.7, 0.25, 0.05];
  let prev = { median: 0, p90: 0 };
  for (let n = 1; n <= 12; n++) { const r = killsToCollect(d, n); assert.ok(r.median <= r.p90); assert.ok(r.median >= prev.median && r.p90 >= prev.p90); prev = r; }
  // 단일 베르누이 p: 중앙 = ceil(ln0.5/ln(1-p))
  assert.equal(killsToCollect([0.8, 0.2, 0], 1).median, Math.ceil(Math.log(0.5) / Math.log(0.8)));
});

test('Monte Carlo: 같은 seed = 같은 결과, 닫힌 식과 근사 일치', () => {
  const a = mcKills('d3', 'ghost_ess', 3, { seed: 42, samples: 2000 }), b = mcKills('d3', 'ghost_ess', 3, { seed: 42, samples: 2000 });
  assert.deepEqual(a, b);
  const t1 = materialTable({ samples: 500 }), t2 = materialTable({ samples: 500 });
  assert.deepEqual(t1, t2);
  for (const r of materialTable({ samples: MC.samples })) {
    assert.ok(Math.abs(r.mcMedian - r.median) <= Math.max(2, r.median * 0.1), `${r.key} 중앙 MC ${r.mcMedian} vs ${r.median}`);
    assert.ok(Math.abs(r.mcP90 - r.p90) <= Math.max(2, r.p90 * 0.1), `${r.key} P90 MC ${r.mcP90} vs ${r.p90}`);
  }
});

test('런타임 사본(RT)이 원본 소스와 같다', () => {
  const ia = src('src/world/interact.js');
  assert.match(ia, new RegExp(`Between\\(${RT.chestGold[0]}, ${RT.chestGold[1]}\\) \\* \\(\\{ ${Object.entries(RT.chestMapMul).map(([k, v]) => `${k}: ${v}`).join(', ')} \\}`), '상자 골드·맵 배수');
  assert.match(ia, new RegExp(`const n = Phaser\\.Math\\.Between\\(${RT.chestItems[0]}, ${RT.chestItems[1]}\\)`), '상자 아이템 수');
  assert.match(ia, new RegExp(`concat\\(\\[${RT.chestExtraPool.map((x) => `'${x}'`).join(', ')}\\]\\)`), '상자 추가 풀');
  assert.match(ia, new RegExp(`rand\\(\\) < ${RT.chestPotionP}\\) this\\.dropItem\\(o\\.x, o\\.y \\+ 6, 'hp_potion'\\)`), '상자 물약');
  assert.match(ia, new RegExp(`const n = Phaser\\.Math\\.Between\\(${RT.gatherPerNode[0]}, ${RT.gatherPerNode[1]}\\);\\s*addItem\\(s, o\\.item, n\\)`), '채집 수');
  assert.match(src('src/world/economy.js'), new RegExp(`Math\\.floor\\(ITEMS\\[id\\]\\.price / ${RT.sellDiv}\\)`), '판매가');
  assert.match(src('src/world/boss.js'), new RegExp(`def\\.gold \\?\\? ${RT.bossGoldBase} \\+ ${RT.bossGoldStep} \\* Number`), '보스 골드');
  const en = src('src/world/enemies.js');
  assert.match(en, new RegExp(`s\\.gold \\* ${RT.deathLoss}`), '사망 손실');
  assert.match(en, new RegExp(`k < ${RT.miniExtraDrops}; k\\+\\+\\) this\\.dropItem`), '필드 보스 추가 드롭');
  const ex = src('src/world/extras.js');
  for (const [m, [it, n]] of Object.entries(RT.rescue)) assert.match(ex, new RegExp(`${m}: \\{[^}]*reward: \\['${it}', ${n}\\]`), `구출 보상 ${m}`);
  assert.match(src('src/ui.js'), new RegExp(`story\\?\\.stage \\|\\| 0\\) >= ${RT.smithyStage}`), '대장간 강화 개방 단계');
  assert.match(src('src/sim/balance.js'), new RegExp(`\\* ${RT.bossRetry} / 3600`), '보스 재도전 배수');
  assert.match(src('src/sim/balance.js'), new RegExp(`overheadPerRegion = ${RT.overheadMin / 60}\\b`), '지역 오버헤드');
});
