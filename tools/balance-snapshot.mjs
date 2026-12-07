// 밸런스 스냅샷·변경 전후 비교 (검토 보고서 P11)
// 시뮬레이터 표(맵·지역·보스·총 시간)를 JSON으로 남기고, 커밋 사이에 무엇이 얼마나 바뀌었는지 보여 준다.
// 사용:
//   node tools/balance-snapshot.mjs            → docs/balance/snapshot.json 갱신
//   node tools/balance-snapshot.mjs --diff     → 저장된 스냅샷 vs 지금 계산 비교
//   node tools/balance-snapshot.mjs --diff <git ref>  → 그 커밋의 스냅샷 vs 지금 계산 비교 (예: HEAD~1, v3.0.0)
// 밸런스 수치를 바꾼 커밋에는 스냅샷도 함께 갱신해 커밋한다(다음 비교의 기준).
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { applyLevelDesign } from '../src/sim/tuning.js';
import { mapTable, regionTable, bossTable, totalHours, cpAt } from '../src/sim/balance.js';
import { BOSSES, ENEMIES } from '../src/data.js';

const FILE = 'docs/balance/snapshot.json';

export function snapshot() {
  applyLevelDesign();
  const keyed = (rows, k) => Object.fromEntries(rows.map((r) => [r[k], r]));
  return { maps: keyed(mapTable(), 'map'), regions: keyed(regionTable(), 'region'), bosses: keyed(bossTable().map((b) => ({ ...b, hp: (BOSSES[b.id] || ENEMIES[b.id]).hp, cp: cpAt(b.lv) })), 'id'), totalHours: totalHours() };
}

/** 두 스냅샷의 숫자 필드 차이 목록 */
export function diff(a, b) {
  const out = [];
  for (const sec of ['maps', 'regions', 'bosses']) {
    const ids = new Set([...Object.keys(a[sec] || {}), ...Object.keys(b[sec] || {})]);
    for (const id of ids) {
      const x = (a[sec] || {})[id], y = (b[sec] || {})[id];
      if (!x || !y) { out.push({ sec, id, field: '(행)', from: x ? '있음' : '없음', to: y ? '있음' : '없음' }); continue; }
      for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) {
        if (JSON.stringify(x[f]) === JSON.stringify(y[f])) continue;
        const d = typeof x[f] === 'number' && typeof y[f] === 'number' ? y[f] - x[f] : null;
        out.push({ sec, id, field: f, from: x[f], to: y[f], delta: d, pct: d !== null && x[f] ? d / x[f] : null });
      }
    }
  }
  if (a.totalHours !== b.totalHours) out.push({ sec: 'total', id: '-', field: 'totalHours', from: a.totalHours, to: b.totalHours, delta: +(b.totalHours - a.totalHours).toFixed(2) });
  return out;
}

function fmt(rows) {
  if (!rows.length) return '변경 없음';
  const L = ['| 구역 | 대상 | 항목 | 이전 | 지금 | 변화 |', '|---|---|---|---|---|---|'];
  for (const r of rows) L.push(`| ${r.sec} | ${r.id} | ${r.field} | ${r.from} | ${r.to} | ${r.delta == null ? '' : (r.delta > 0 ? '+' : '') + +r.delta.toFixed(3) + (r.pct != null ? ` (${(r.pct * 100).toFixed(1)}%)` : '')} |`);
  return L.join('\n');
}

const isMain = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/balance-snapshot.mjs');
if (isMain) {
  const now = snapshot();
  const i = process.argv.indexOf('--diff');
  if (i >= 0) {
    const ref = process.argv[i + 1];
    let base;
    if (ref) {
      try { base = JSON.parse(execSync(`git show ${ref}:${FILE}`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] })); }
      catch { console.error(`${ref}에 ${FILE}이 없습니다(스냅샷 도입 전 커밋).`); process.exit(1); }
    } else {
      if (!existsSync(FILE)) { console.error('저장된 스냅샷이 없습니다. 먼저 node tools/balance-snapshot.mjs'); process.exit(1); }
      base = JSON.parse(readFileSync(FILE, 'utf8'));
    }
    console.log(`# 밸런스 비교 (${ref || '저장된 스냅샷'} → 지금)\n\n` + fmt(diff(base, now)));
  } else {
    mkdirSync('docs/balance', { recursive: true });
    writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n');
    console.log(`${FILE} 갱신 · 맵 ${Object.keys(now.maps).length} · 보스 ${Object.keys(now.bosses).length} · 총 ${now.totalHours}h`);
  }
}
