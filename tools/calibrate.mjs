// 플레이 로그 → 시뮬레이터 보정 리포트 (검토 보고서 P12)
// 개발 빌드(테스트 exe)에서 ` → log 로 내보낸 playlog_*.json을 읽어 실측과 시뮬레이터 추정을 나란히 놓는다.
// 사용: node tools/calibrate.mjs <playlog.json> [더 많은 로그...] [--out docs/balance/calibration.md]
// 수치를 바꾸지 않는다. 보정값은 "제안"으로만 출력하고, 반영은 사람이 결정한다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { applyLevelDesign } from '../src/sim/tuning.js';
import { bossTTK, BOSS_LV, ACC, mapTable } from '../src/sim/balance.js';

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

const isMain = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/calibrate.mjs');
if (isMain) {
  const args = process.argv.slice(2), oi = args.indexOf('--out');
  const out = oi >= 0 ? args.splice(oi, 2)[1] : null;
  if (!args.length) { console.error('사용: node tools/calibrate.mjs <playlog.json> [...] [--out 파일]'); process.exit(1); }
  const md = report(args.map((f) => JSON.parse(readFileSync(f, 'utf8'))));
  if (out) { mkdirSync(out.replace(/[\\/][^\\/]+$/, ''), { recursive: true }); writeFileSync(out, md + '\n'); console.log('→ ' + out); } else console.log(md);
}
