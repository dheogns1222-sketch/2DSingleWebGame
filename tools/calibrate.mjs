// 플레이 로그 → 시뮬레이터 보정 리포트 (검토 보고서 P12)
// 개발 빌드(테스트 exe)에서 ` → log 로 내보낸 playlog_*.json을 읽어 실측과 시뮬레이터 추정을 나란히 놓는다.
// 사용: node tools/calibrate.mjs <playlog.json> [더 많은 로그...] [--out docs/balance/calibration.md] [--fight n] [--brief]
// 기본 출력 = 분석서(요약 + 쿼리 이름별 섹션, 이름표 docs/balance/log-queries.md) + 아래 보정 리포트. --brief = 보정 리포트만
// 수치를 바꾸지 않는다. 보정값은 "제안"으로만 출력하고, 반영은 사람이 결정한다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { applyLevelDesign } from '../src/sim/tuning.js';
import { bossTTK, BOSS_LV, ACC, mapTable } from '../src/sim/balance.js';
import { QUERIES, QUERY_NAMES, runQuery, toMd, fights } from '../src/sim/logQueries.js';

const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r1 = (x) => (x == null ? '-' : Math.round(x * 10) / 10);

export function report(logs) {
  applyLevelDesign();
  const ev = logs.flatMap((l) => l.events || []);
  const L = [`# 플레이 로그 보정 리포트`, '', `로그 ${logs.length}개 · 이벤트 ${ev.length}건 · 버전 ${[...new Set(logs.map((l) => l.version))].join(', ')} · 시드 ${logs.map((l) => l.seed).join(', ')}`, ''];

  // 1) 보스 TTK: 실측(전투 시작~처치) vs 시뮬레이터(권장 레벨 기준)
  const fights = {};
  for (const e of ev) if (e.kind === 'boss_end' && e.sec) (fights[e.boss] ||= []).push(e);
  L.push('## 보스 처치 시간 (실측 vs 시뮬)', '', '| 보스 | 표본 | 실측 중앙(초) | 실측 레벨 | 권장 레벨 | 시뮬(초) | 실측/시뮬 |', '|---|---|---|---|---|---|---|');
  const ratios = [];
  for (const [id, f] of Object.entries(fights)) {
    const m = med(f.map((x) => x.sec)), sim = BOSS_LV[id] ? bossTTK(id) : null;
    const lv = med(f.map((x) => x.lv));
    if (sim && m && Math.abs(lv - BOSS_LV[id]) <= 2) ratios.push(m / sim); // 권장 레벨 ±2 안의 전투만 보정에 사용
    L.push(`| ${id} | ${f.length} | ${r1(m)} | ${r1(lv)} | ${BOSS_LV[id] ?? '-'} | ${r1(sim)} | ${sim && m ? r1(m / sim) : '-'} |`);
  }
  if (!Object.keys(fights).length) L.push('| (보스 처치 기록 없음) | | | | | | |');
  const rr = med(ratios);
  L.push('', rr ? `보정 제안(미반영): 권장 레벨 ±2 전투 ${ratios.length}건의 실측/시뮬 중앙값 ${r1(rr)} → 보스전 유효 명중 계수 ACC ${ACC} → 약 ${r1(ACC / rr)}. 표본이 적으면 판단 보류.` : '보정 제안: 권장 레벨 ±2 안의 보스 처치 기록이 없어 보류.', '');

  // 2) 피격 원인 분포
  const hits = ev.filter((e) => e.kind === 'hit'), by = {};
  for (const h of hits) { const k = h.src || '?'; (by[k] ||= { n: 0, pct: 0, max: 0 }); by[k].n++; by[k].pct += h.hpPct || 0; by[k].max = Math.max(by[k].max, h.hpPct || 0); }
  L.push('## 피격 원인', '', '| 원인 | 횟수 | 누적 체력 비율 | 최대 한 방 |', '|---|---|---|---|');
  for (const [k, v] of Object.entries(by).sort((a, b) => b[1].pct - a[1].pct)) L.push(`| ${k} | ${v.n} | ${r1(v.pct * 100)}% | ${r1(v.max * 100)}% |`);
  if (!hits.length) L.push('| (피격 기록 없음) | | | |');

  // 3) 사망
  const deaths = ev.filter((e) => e.kind === 'death');
  L.push('', '## 사망', '', deaths.length ? deaths.map((d) => `- ${d.map} (${d.x},${d.y}) Lv${d.lv} · 원인 ${d.by}`).join('\n') : '- 없음');

  // 4) 레벨업 간격: 실측 분 vs 시뮬 맵별 minPerLv
  const ups = ev.filter((e) => e.kind === 'lvup');
  const simMin = Object.fromEntries(mapTable().map((m) => [m.map, m.minPerLv]));
  L.push('', '## 레벨업 간격', '', '| 맵 | 표본 | 실측 중앙(분/레벨) | 시뮬(분/레벨) |', '|---|---|---|---|');
  const gaps = {};
  for (let i = 1; i < ups.length; i++) if (ups[i].lv === ups[i - 1].lv + 1) (gaps[ups[i].map] ||= []).push((ups[i].t - ups[i - 1].t) / 60000);
  for (const [m, g] of Object.entries(gaps)) L.push(`| ${m} | ${g.length} | ${r1(med(g))} | ${simMin[m] ?? '-'} |`);
  if (!Object.keys(gaps).length) L.push('| (연속 레벨업 기록 없음) | | | |');
  L.push('', '주의: 개발 명령(lv·god·go·boss)을 쓴 구간은 실측을 왜곡한다. 보정용 로그는 명령 없이 플레이한 구간으로 모은다.');
  return L.join('\n');
}

/** 상세 분석서: 요약 + 쿼리 이름별 섹션(src/sim/logQueries.js — 이름표 docs/balance/log-queries.md) + 기존 보정 리포트.
 *  o = 쿼리 옵션(fight 보스전 번호 · from/to ms) */
export function analysis(logs, o = {}) {
  applyLevelDesign();
  const ev = logs.flatMap((l) => l.events || []);
  const q = { ...o, sim: (id) => (BOSS_LV[id] ? bossTTK(id) : null) };
  const R = Object.fromEntries(QUERY_NAMES.map((n) => [n, runQuery(n, ev, q)]));
  const F = fights(ev), dmg = R.Q_SKILL_DMG, net = R.Q_NET_DMG.sum, gap = R.Q_HIT_GAP.sum, mana = R.Q_MANA.sum;
  const top = dmg.rows.slice(0, 3).map((r) => `${r[0]} ${r[2]}%`).join(' · ') || '-';
  const ttk = R.Q_TTK.rows.map((r) => `${r[0]} ${r[1]} ${r[3]}초(시뮬 ${r[4] ?? '-'}초, ×${r[5] ?? '-'})`).join(' · ') || '보스전 없음';
  const L = ['# 플레이 로그 분석서', '',
    `로그 ${logs.length}개 · 이벤트 ${ev.length}건 · 버전 ${[...new Set(logs.map((l) => l.version))].join(', ')} · 창 ${o.fight != null ? '보스전 #' + o.fight : '전체'} · 전투 시간 ${dmg.sum.sec ?? '-'}초`, '',
    '쿼리 정의·이벤트 스키마: [log-queries.md](log-queries.md) · 계산: `src/sim/logQueries.js` (게임 안 개발 명령 `q <이름>`과 같은 함수)', '',
    '## 요약', '', '| 항목 | 값 |', '|---|---|',
    `| 보스 처치 시간 | ${ttk} |`,
    `| 총 피해 · DPS | ${dmg.sum.total} · ${dmg.sum.dps}/초 |`,
    `| 순피해 (최대 체력 배수) | ${net.net ?? '-'} (×${net.netX ?? '-'}, 최대 체력 ${net.hpMax ?? '-'}) · 받은 피해 ×${net.takenX ?? '-'} |`,
    `| 피격 간격 평균 · 중앙 · 분당 | ${gap.mean ?? '-'}초 · ${gap.median ?? '-'}초 · ${gap.perMin ?? '-'}회 |`,
    `| 상위 스킬(피해 점유율) | ${top} |`,
    `| 마력 소비 · 회복 · 초당 소비 | ${mana.spend} · ${mana.gain} · ${mana.spendPerSec}/초 |`,
    `| 보스전 | ${F.map((f, i) => `#${i} ${f.boss} ${f.end} ${Math.round(f.sec)}초`).join(' · ') || '없음'} |`, ''];
  for (const n of QUERY_NAMES) {
    const r = R[n];
    L.push(`## ${n}`, '', `${r.title} — ${QUERIES[n].def} (단위: ${r.unit})`, '', toMd(r), '', '요약: `' + JSON.stringify(r.sum) + '`', '');
  }
  L.push('---', '', report(logs).replace(/^# /m, '## '));
  return L.join('\n');
}

const isMain = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/calibrate.mjs');
if (isMain) {
  const args = process.argv.slice(2), take = (k) => { const j = args.indexOf(k); return j >= 0 ? args.splice(j, 2)[1] : null; };
  const out = take('--out'), fight = take('--fight'), brief = args.includes('--brief');
  if (brief) args.splice(args.indexOf('--brief'), 1);
  if (!args.length) { console.error('사용: node tools/calibrate.mjs <playlog.json> [...] [--out 파일.md] [--fight 보스전번호] [--brief(보정 리포트만)]'); process.exit(1); }
  const logs = args.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const md = brief ? report(logs) : analysis(logs, { fight: fight != null ? +fight : undefined });
  if (out) { mkdirSync(out.replace(/[\\/][^\\/]+$/, ''), { recursive: true }); writeFileSync(out, md + '\n'); console.log('→ ' + out); } else console.log(md);
}
