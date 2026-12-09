// P6·P2 측정 보고: 골드·재료 흐름 + 해금 간격 표를 마크다운으로 출력. 수치 변경 없음(측정 전용).
//   node tools/econ-report.mjs            → 표준 출력
//   node tools/econ-report.mjs --write    → docs/balance/economy-report.md 에도 저장
// 결정론: 시드 고정(MC.seed)이라 같은 데이터면 같은 출력 → 커밋 간 diff로 영향 확인 가능.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RT, A, MC, timeline, economyTable, gearTable, upgradeTable, materialTable, forgetTable, unlockTimeline, tierTable } from '../src/sim/economy.js';
import { TIER_REQ, TIER_NAME } from '../src/sim/skillTier.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ver = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const f1 = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toString() : '∞');
const kv = (o) => Object.entries(o).map(([k, v]) => `${k} ${f1(v)}`).join(', ') || '-';
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const tl = timeline(), eco = economyTable(), gear = gearTable(), ups = upgradeTable(), mat = materialTable(), fg = forgetTable(), un = unlockTimeline();
const L = [];
L.push(`# 재화·재료·해금 측정 보고 (P6·P2)`, '');
L.push(`- 생성: \`node tools/econ-report.mjs --write\` · 게임 v${ver} · 모형 \`src/sim/economy.js\` (balance.js 시간축 재사용)`);
L.push(`- **측정 전용**: 수치·가격·드롭률 변경 없음. 목표 구간은 전부 **TBD**(미승인). 아래 값은 모형 추정치다.`);
L.push(`- 시간축 끝 ${f1(tl.end)}분 (balance.totalHours ${tl.hours}h = ${f1(tl.hours * 60)}분, 차이는 반올림)`);
L.push(`- Monte Carlo: seed ${MC.seed}(+행 번호), 표본 ${MC.samples}회/행`, '');

L.push('## 0. 가정 (ASSUMPTION — 실측 아님)', '');
L.push(table(['이름', '값', '의미'], [
  ['SELL_SHARE', A.SELL_SHARE, '지역에서 새로 들어온 잉여 재료 중 판매 비율 (0%·100%는 순 골드 범위 열)'],
  ['SELL_OLD_GEAR', A.SELL_OLD_GEAR, '장비 교체 시 이전 장비 판매'],
  ['GEAR_SOURCE', A.GEAR_SOURCE.join(' > '), '장비 획득 경로 우선순위'],
  ['POTIONS_PER_BOSS', kv(A.POTIONS_PER_BOSS), `보스 도전 1회당 구매 물약 × 재도전 ${RT.bossRetry}`],
  ['POTIONS_PER_HUNT_HOUR', kv(A.POTIONS_PER_HUNT_HOUR), '사냥 중 물약(미측정)'],
  ['INVEST', A.INVEST, '마을 복구 투자를 열린 지역에서 바로 함'],
  ['CATALYST_PER_BOSS', A.CATALYST_PER_BOSS, `온실 뒤 보스 도전 1회당 솥 촉매 구매 × 재도전 ${RT.bossRetry}`],
  ['GATHER_VISITS', A.GATHER_VISITS, '채집 지점 맵당 채집 횟수'],
  ['CHESTS_OPENED', A.CHESTS_OPENED, '보물상자 개봉 비율'],
  ['KILL_WEIGHT', A.KILL_WEIGHT, '몹 종류 비율 = 스폰 지점 cap ÷ 종류 수'],
  ['ELITE', A.ELITE, '엘리트 비율(스포너 45초 쿨다운·첫 마리 한정 미반영 → 과대 추정 쪽)'],
  ['PUZZLE_AT_BOSS', A.PUZZLE_AT_BOSS, '던전 퍼즐 해결 = 그 층 보스 직전'],
  ['처치 수', 'REGIONS.killsPerHour × 밴드 분', 'progression.js 어림값(보스 소환몹 제외)'],
]), '');
L.push(`런타임 사본(Phaser 모듈 인라인 → 테스트가 원본 소스와 대조): 판매가 ÷${RT.sellDiv}, 상자 골드 ${RT.chestGold.join('~')}×맵 배수, 상자 아이템 ${RT.chestItems.join('~')}개, 보스 골드 기본 ${RT.bossGoldBase}+${RT.bossGoldStep}×번호, 사망 손실 ${RT.deathLoss * 100}%, 대장간 강화 = story.stage ≥ ${RT.smithyStage}.`, '');

L.push('## 1. 지역별 골드 흐름', '');
L.push(table(['지역', '분', '처치', '시작', '몹', '상자', '필드보스', '보스', '퀘스트', '구장비 판매', `재료 판매(${A.SELL_SHARE * 100}%)`, '유입 계', '장비 구매', '강화', '물약', '재료 구매', '마을 투자', '촉매', '티어 승급', '소비 계', '순', '누적', '순(판매0%~100%)', '골드/분', '1회 사망 손실', '체력물약 회복/최대HP'],
  eco.rows.map((r) => [r.region, f1(r.minutes), r.kills, r.goldIn.start, r.goldIn.mob, r.goldIn.chest, r.goldIn.mini, r.goldIn.boss, r.goldIn.quest, r.goldIn.oldGear, r.goldIn.sell, r.goldInTotal,
    r.sinks.gear, r.sinks.upgrade, r.sinks.potion, r.sinks.matBuy, r.sinks.invest, r.sinks.catalyst, r.sinks.tier, r.sinkTotal, r.net, r.cum, `${r.netNoSell} ~ ${r.netSellAll}`, r.goldPerMin, r.deathLoss, `${(r.hpPotionPct * 100).toFixed(1)}% (Lv${r.refLv})`])), '');

L.push('## 1-1. 스킬 티어(연금 승급): 레벨 마일스톤 지급 → 기대 티어 단계 → 결정 제작·승급 골드', '');
L.push(`가정: balance.tierSkills = 받은 결정 원석을 딜 순위 스킬에 넓게(Ⅰ 먼저) 쓴다. 승급 골드 Ⅰ ${TIER_REQ[1].gold} · Ⅱ ${TIER_REQ[2].gold} · Ⅲ ${TIER_REQ[3].gold}, 원석 1·2·3개/단계. 설계: docs/superpowers/specs/2026-12-07-skill-tier-design.md`, '');
L.push(table(['지역', 'Lv 구간', '마일스톤', '지급', '새 단계 Ⅰ/Ⅱ/Ⅲ', '결정 재료', '승급 골드', '구간 끝 기대 티어'],
  tierTable().map((t) => [t.region, `${t.lo}~${t.hi}`, t.milestones.join('·') || '-', kv(t.give), t.steps.slice(1).join('/'), kv(t.mats), t.gold, Object.entries(t.tiers).map(([id, k]) => id + (k ? ' ' + TIER_NAME[k] : ' -')).join(', ')])), '');

L.push('## 2. 재료 수지 (기대값, 누적 재고는 판매 후)', '');
L.push(table(['지역', '재료', '유입', '소비', '누적 재고', '부족'], eco.mats.map((m) => [m.region, m.item, m.in, m.out, m.stock, m.short ? '**부족**' : ''])), '');

L.push('## 3. 장비 경로: 모형(balance GEAR) 장착 시점 vs 획득 가능 시점', '');
L.push(table(['GEAR Lv', '장비', '경로', '골드', '재료', '모형 장착(분)', '경로 획득 가능(분)', '늦음', '모든 경로(경로@분)'],
  gear.map((g) => [g.lv, g.item, g.src + (g.from ? ':' + g.from : ''), g.gold, kv(g.mats), f1(g.assumedMin), f1(g.availMin), g.late ? '**늦음**' : '', g.alt])), '');

L.push('## 4. 강화: 모형 강화 단계 vs 대장간 강화 개방', '');
L.push(table(['GEAR Lv', '지역', '목표 +', '장비 수', '골드', '재료', '모형 시점(분)', '대장간 개방(분)', '개방 전'],
  ups.map((u) => [u.lv, u.region, '+' + u.up, u.items, u.gold, kv(u.mats), f1(u.assumedMin), f1(u.smithyOpenMin), u.blocked ? '**개방 전**' : ''])), '');

const topP90 = [...mat].sort((a, b) => b.p90Min - a.p90Min).slice(0, 3).map((x) => x.key);
L.push('## 5. 확률 재료: 모으는 데 드는 처치 수 (닫힌 식 = 정확 DP · MC 교차 확인)', '');
L.push('★ = P90 사냥 시간 상위 3 (기준선 아님, 목표 TBD). "밴드 대비" = P90 처치 ÷ 그 맵 밴드 전체 처치 수.', '');
L.push(table(['', '목적', '재료', '개수', '맵', '1킬 기대', '중앙', 'P90', '평균', 'MC 중앙', 'MC P90', 'MC seed', 'P90 사냥(분)', '밴드 대비', 'P90/중앙'],
  mat.map((x) => [topP90.includes(x.key) ? '★' : '', x.why, x.item, x.n, x.map, x.perKill, x.median, x.p90, x.mean, x.mcMedian, x.mcP90, x.mcSeed, x.p90Min, x.p90Band, x.p90Ratio])), '');
L.push('망각 재료(스킬 초기화 열쇠, 상자 확률):', '');
L.push(table(['지역', '재료', '지역 상자 수', '상자당 확률', '상자 전부 열어도 못 얻을 확률', '낚시 확률', '낚시 90% 도달 횟수'],
  fg.map((x) => [x.region, x.item, x.chests, x.pChest, x.missAll, x.fishP, x.fishFor90])), '');

L.push('## 6. 해금 시점과 간격 (P2)', '');
L.push('★ = 직전 해금과의 간격 상위 3 (목표 TBD). 연금 계열(조합 수 조건)은 레시피 발견 모형이 없어 제외.', '');
L.push(table(['', '분', 'Lv', '해금', '간격(분)'], un.map((e) => [e.flag ? '★' : '', f1(e.minute), e.lv, e.what, f1(e.gap)])), '');

const out = L.join('\n') + '\n';
process.stdout.write(out);
if (process.argv.includes('--write')) {
  const p = join(ROOT, 'docs', 'balance', 'economy-report.md');
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, out);
  console.error('저장: ' + p);
}
