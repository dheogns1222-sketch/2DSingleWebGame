// 플레이 로그 쿼리(순수 함수, Phaser 무관) — 단일 출처.
// 이름표 docs/balance/log-queries.md · 분석서 tools/calibrate.mjs · 개발 명령 q(src/dev/devtools.js)가 모두 이 함수를 부른다.
// 입력: 이벤트 배열(src/devhook.js devLog 형식 { t(ms), kind, ... }, 묶음 이벤트는 t1·n 포함). 순서 무관(내부에서 시각순 정렬).
// 출력: { name, title, unit, cols, rows(배열의 배열), sum(요약 객체) }
// 옵션 o: { from, to } 시각 창(ms) · fight(보스전 번호, fights() 순서) · sim(id → 시뮬 TTK 초, Q_TTK)

const r1 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 10) / 10);
const r0 = (x) => (x == null || !isFinite(x) ? null : Math.round(x));
const pct = (a, b) => (b > 0 ? r1((a / b) * 100) : null);
const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const end = (e) => e.t1 ?? e.t;
const sortT = (E) => [...(E || [])].sort((a, b) => a.t - b.t);

/** 보스전 목록: boss_start → 같은 보스의 boss_end(처치) 또는 death(사망). 끝이 없으면 open */
export function fights(events) {
  const E = sortT(events), out = [];
  let cur = null;
  for (const e of E) {
    if (e.kind === 'boss_start') { if (cur) out.push({ ...cur, t1: e.t, end: 'open' }); cur = { boss: e.boss, lv: e.lv, t0: e.t }; }
    else if (cur && e.kind === 'boss_end' && e.boss === cur.boss) { out.push({ ...cur, t1: e.t, end: 'kill', sec: e.sec }); cur = null; }
    else if (cur && e.kind === 'death') { out.push({ ...cur, t1: e.t, end: 'death' }); cur = null; }
  }
  if (cur) out.push({ ...cur, t1: E.length ? end(E[E.length - 1]) : cur.t0, end: 'open' });
  for (const f of out) f.sec ??= (f.t1 - f.t0) / 1000;
  return out;
}

/** 창 적용: o.fight(번호) > o.from/o.to > 전체 */
function scope(events, o = {}) {
  let E = sortT(events);
  let from = o.from, to = o.to;
  if (o.fight != null) { const f = fights(E)[o.fight]; if (f) { from = f.t0; to = f.t1; } }
  if (from != null) E = E.filter((e) => end(e) >= from);
  if (to != null) E = E.filter((e) => e.t <= to);
  return { E, from, to };
}
/** 전투 시간(초): 창이 있으면 창 길이, 없으면 첫~마지막 전투 기록(cast·dmg·hit) */
export function combatSec(events, o = {}) {
  const { E, from, to } = scope(events, o);
  if (from != null && to != null) return Math.max(0.001, (to - from) / 1000);
  const c = E.filter((e) => e.kind === 'cast' || e.kind === 'dmg' || e.kind === 'hit');
  if (!c.length) return 0;
  return Math.max(1, (Math.max(...c.map(end)) - Math.min(...c.map((e) => e.t))) / 1000);
}
const group = (E, keyOf) => { const m = new Map(); for (const e of E) { const k = keyOf(e); if (!m.has(k)) m.set(k, []); m.get(k).push(e); } return m; };
const sum = (a, f) => a.reduce((s, e) => s + (+f(e) || 0), 0);
const res = (name, title, unit, cols, rows, s = {}) => ({ name, title, unit, cols, rows, sum: s });

export function Q_SKILL_CASTS(events, o) {
  const { E } = scope(events, o), C = E.filter((e) => e.kind === 'cast');
  const rows = [...group(C, (e) => e.sk)].map(([k, a]) => [k, a.length, r1(sum(a, (e) => e.lv) / a.length), Math.max(...a.map((e) => e.tier || 0)), r0(sum(a, (e) => e.mp)), r1(sum(a, (e) => e.n) / a.length)])
    .sort((x, y) => y[1] - x[1]);
  return res('Q_SKILL_CASTS', '스킬 시전', '회·Lv·마력·명', ['스킬', '시전', '강화 Lv', '티어', '마력 합', '평균 대상'], rows, { casts: C.length });
}

export function Q_SKILL_DMG(events, o) {
  const { E } = scope(events, o), D = E.filter((e) => e.kind === 'dmg'), sec = combatSec(events, o), tot = sum(D, (e) => e.amt);
  const rows = [...group(D, (e) => e.src)].map(([k, a]) => { const v = sum(a, (e) => e.amt); return [k, r0(v), pct(v, tot), r1(v / (sec || 1)), sum(a, (e) => e.n), r0(sum(a, (e) => e.raw) - v), sum(a, (e) => e.kill)]; })
    .sort((x, y) => y[1] - x[1]);
  return res('Q_SKILL_DMG', '스킬별 피해', '피해·%·피해/초', ['출처', '총 피해', '점유율%', 'DPS', '타수', '넘친 피해', '처치'], rows, { total: r0(tot), sec: r1(sec), dps: r1(tot / (sec || 1)), top: rows[0]?.[0] ?? null });
}

export function Q_ELEM_DMG(events, o) {
  const { E } = scope(events, o), D = E.filter((e) => e.kind === 'dmg'), tot = sum(D, (e) => e.amt), sec = combatSec(events, o);
  const rows = [...group(D, (e) => e.elem || '?')].map(([k, a]) => { const v = sum(a, (e) => e.amt); return [k, r0(v), pct(v, tot), r1(v / (sec || 1)), sum(a, (e) => e.n)]; }).sort((x, y) => y[1] - x[1]);
  return res('Q_ELEM_DMG', '원소별 피해', '피해·%', ['원소', '총 피해', '점유율%', 'DPS', '타수'], rows, { total: r0(tot) });
}

/** 'rest'(휴식·마을·부활 = 기록 안 된 체력 증가)는 전투 회복이 아니라 따로 표시하고 합계에서 뺀다 */
export function Q_HEAL_BY_SRC(events, o) {
  const { E } = scope(events, o), H = E.filter((e) => e.kind === 'heal');
  const rows = [...group(H, (e) => e.src)].map(([k, a]) => { const v = sum(a, (e) => e.amt), raw = sum(a, (e) => e.raw); return [k === 'rest' ? 'rest(휴식·제외)' : k, r0(v), r0(raw - v), pct(raw - v, raw), sum(a, (e) => e.n)]; })
    .sort((x, y) => y[1] - x[1]);
  const fight = H.filter((e) => e.src !== 'rest');
  return res('Q_HEAL_BY_SRC', '회복 출처', '체력', ['출처', '실제 회복', '넘친 양', '넘침%', '횟수'], rows, { heal: r0(sum(fight, (e) => e.amt)), over: r0(sum(fight, (e) => e.raw - e.amt)) });
}

export function Q_SHIELD(events, o) {
  const { E } = scope(events, o), S = E.filter((e) => e.kind === 'shield');
  const rows = [...group(S, (e) => e.src)].map(([k, a]) => { const g = sum(a.filter((e) => e.op === 'gen'), (e) => e.amt), b = sum(a.filter((e) => e.op === 'abs'), (e) => e.amt); return [k, r0(g), r0(b), pct(b, g), a.filter((e) => e.op === 'gen').reduce((s, e) => s + e.n, 0)]; })
    .sort((x, y) => y[2] - x[2]);
  return res('Q_SHIELD', '보호막', '체력', ['출처', '생성', '흡수', '흡수율%', '생성 횟수'], rows, { gen: r0(sum(S.filter((e) => e.op === 'gen'), (e) => e.amt)), abs: r0(sum(S.filter((e) => e.op === 'abs'), (e) => e.amt)) });
}

/** 버프 구간: end 이벤트 [t - sec, t], 끝나지 않은 start는 [t, min(t + dur, 창 끝)]. 같은 버프 구간은 합집합 */
export function buffIntervals(events, o = {}) {
  const { E, to } = scope(events, o), B = E.filter((e) => e.kind === 'buff'), out = {};
  const last = to ?? (E.length ? end(E[E.length - 1]) : 0);
  for (const [name, a] of group(B, (e) => e.name)) {
    const iv = [], src = new Set();
    let open = null;
    for (const e of a) {
      src.add(e.src);
      if (e.op === 'start') open = open || e;
      else if (e.op === 'end') { iv.push([e.t - e.sec * 1000, e.t]); open = null; }
    }
    if (open) iv.push([open.t, Math.min(last, open.t + (open.dur || 0) * 1000)]);
    iv.sort((x, y) => x[0] - y[0]);
    const u = [];
    for (const [s, t] of iv) { if (u.length && s <= u[u.length - 1][1]) u[u.length - 1][1] = Math.max(u[u.length - 1][1], t); else u.push([s, t]); }
    out[name] = { iv: u, starts: a.filter((e) => e.op === 'start').length, refresh: a.filter((e) => e.op === 'refresh').length, src: [...src] };
  }
  return out;
}
export function Q_BUFF_UPTIME(events, o = {}) {
  const { E, from, to } = scope(events, o);
  const t0 = from ?? (E.length ? E[0].t : 0), t1 = to ?? (E.length ? end(E[E.length - 1]) : 0), span = Math.max(0.001, (t1 - t0) / 1000);
  const rows = Object.entries(buffIntervals(events, o)).map(([k, b]) => {
    const secs = b.iv.reduce((s, [a, c]) => s + (Math.min(c, t1) - Math.max(a, t0)) / 1000, 0);
    return [k, b.starts, b.refresh, r1(secs), pct(secs, span), b.src.join(',')];
  }).sort((x, y) => y[3] - x[3]);
  return res('Q_BUFF_UPTIME', '버프 유지율', '초·%', ['버프', '시작', '갱신', '총 지속(초)', '유지율%', '출처'], rows, { span: r1(span) });
}

export function Q_STATUS(events, o) {
  const { E } = scope(events, o), S = E.filter((e) => e.kind === 'status');
  const rows = [...group(S, (e) => `${e.src}|${e.st}|${e.tgt}`)].map(([, a]) => [a[0].src, a[0].st, a[0].tgt, sum(a, (e) => e.n), r1(sum(a, (e) => e.dur))]).sort((x, y) => y[4] - x[4]);
  return res('Q_STATUS', '상태이상 부여', '회·초(명목, 겹침 포함)', ['출처', '종류', '대상', '부여', '총 지속(초)'], rows, { n: sum(S, (e) => e.n) });
}

export function Q_MANA(events, o) {
  const { E } = scope(events, o), C = E.filter((e) => e.kind === 'cast'), M = E.filter((e) => e.kind === 'mana'), sec = combatSec(events, o);
  const rows = [
    ...[...group(C, (e) => e.sk)].map(([k, a]) => ['소비', k, -r0(sum(a, (e) => e.mp)), a.length]),
    ...[...group(M, (e) => e.src)].map(([k, a]) => ['회복', k, r0(sum(a, (e) => e.amt)), sum(a, (e) => e.n)]),
  ].sort((x, y) => Math.abs(y[2]) - Math.abs(x[2]));
  const spend = sum(C, (e) => e.mp), gain = sum(M, (e) => e.amt);
  return res('Q_MANA', '마력 흐름', '마력', ['구분', '출처', '양', '횟수'], rows, { spend: r0(spend), gain: r0(gain), net: r0(gain - spend), spendPerSec: r1(spend / (sec || 1)) });
}

export function Q_HIT_SRC(events, o) {
  const { E } = scope(events, o), H = E.filter((e) => e.kind === 'hit'), tot = sum(H, (e) => e.amt);
  const rows = [...group(H, (e) => e.src || '?')].map(([k, a]) => [k, a.length, r0(sum(a, (e) => e.amt)), pct(sum(a, (e) => e.amt), tot), r1(sum(a, (e) => e.hpPct) * 100), r1(Math.max(...a.map((e) => e.hpPct || 0)) * 100)])
    .sort((x, y) => y[2] - x[2]);
  return res('Q_HIT_SRC', '피격 원인', '회·체력·%', ['원인', '횟수', '피해', '점유율%', '누적 체력%', '최대 한 방%'], rows, { hits: H.length, taken: r0(tot) });
}

export function Q_HIT_GAP(events, o) {
  const { E } = scope(events, o), H = E.filter((e) => e.kind === 'hit'), sec = combatSec(events, o);
  const g = []; for (let i = 1; i < H.length; i++) g.push((H[i].t - H[i - 1].t) / 1000);
  const mean = g.length ? g.reduce((a, b) => a + b, 0) / g.length : null;
  const rows = [['피격', H.length], ['간격 평균(초)', r1(mean)], ['간격 중앙(초)', r1(med(g))], ['간격 최소(초)', r1(g.length ? Math.min(...g) : null)], ['분당 피격', r1(H.length / ((sec || 1) / 60))]];
  return res('Q_HIT_GAP', '피격 간격', '초·회/분', ['항목', '값'], rows, { n: H.length, mean: r1(mean), median: r1(med(g)), perMin: r1(H.length / ((sec || 1) / 60)) });
}

/** 최대 체력: 창 안 마지막 snap.hpMax, 없으면 hit의 amt/hpPct 중앙값 */
export function hpMaxOf(events, o) {
  const { E } = scope(events, o);
  const s = E.filter((e) => e.kind === 'snap' && e.hpMax).pop() || sortT(events).filter((e) => e.kind === 'snap' && e.hpMax).pop();
  if (s) return s.hpMax;
  return med(E.filter((e) => e.kind === 'hit' && e.hpPct > 0).map((e) => e.amt / e.hpPct));
}
export function Q_NET_DMG(events, o) {
  const { E } = scope(events, o), mx = hpMaxOf(events, o);
  const taken = sum(E.filter((e) => e.kind === 'hit'), (e) => e.amt), cost = sum(E.filter((e) => e.kind === 'hpcost'), (e) => e.amt);
  const heal = sum(E.filter((e) => e.kind === 'heal' && e.src !== 'rest'), (e) => e.amt), abs = sum(E.filter((e) => e.kind === 'shield' && e.op === 'abs'), (e) => e.amt);
  const net = taken + cost - heal, x = (v) => (mx ? r1(v / mx) : null);
  const rows = [['받은 피해', r0(taken), x(taken)], ['스킬 체력 소모', r0(cost), x(cost)], ['회복(휴식 제외)', r0(heal), x(heal)], ['보호막 흡수(참고)', r0(abs), x(abs)], ['순피해', r0(net), x(net)]];
  return res('Q_NET_DMG', '순피해', '체력·최대 체력 배수', ['항목', '양', '×최대 체력'], rows, { hpMax: r0(mx), net: r0(net), netX: x(net), takenX: x(taken) });
}

export function Q_TTK(events, o = {}) {
  const F = fights(events);
  const rows = F.map((f) => { const sim = o.sim ? o.sim(f.boss) : null; return [f.boss, f.end, f.lv, r1(f.sec), r1(sim), sim && f.end === 'kill' ? Math.round((f.sec / sim) * 100) / 100 : null]; });
  const kills = F.filter((f) => f.end === 'kill');
  return res('Q_TTK', '보스 처치 시간', '초', ['보스', '결과', '레벨', '실측(초)', '시뮬(초)', '실측/시뮬'], rows, { fights: F.length, kills: kills.length, median: r1(med(kills.map((f) => f.sec))) });
}

/** 페이즈 시간: 보스전마다 phase 이벤트(sec = 전투 시작부터 초)로 구간을 나눈다. 마지막 구간 끝 = 처치·사망 시각 */
export function Q_PHASE(events, o) {
  const E = sortT(events), rows = [];
  fights(E).forEach((f, i) => {
    const P = E.filter((e) => e.kind === 'phase' && e.boss === f.boss && e.t >= f.t0 && e.t <= f.t1);
    let at = 0, ph = 0, hp = 1;
    for (const p of P) { const s = p.sec ?? (p.t - f.t0) / 1000; rows.push([i, f.boss, ph, r1(at), r1(s - at), r1(hp * 100)]); at = s; ph = p.to; hp = p.hpPct; }
    rows.push([i, f.boss, ph, r1(at), r1(f.sec - at), r1(hp * 100)]);
  });
  return res('Q_PHASE', '페이즈별 시간', '초·%', ['전투', '보스', '페이즈', '시작(초)', '길이(초)', '진입 체력%'], rows, { phases: rows.length });
}

/** 쿼리 이름표(메타). 문서 docs/balance/log-queries.md와 이름·정의를 맞춘다 */
export const QUERIES = {
  Q_SKILL_CASTS: { fn: Q_SKILL_CASTS, kinds: ['cast'], def: '스킬별 시전 횟수·평균 강화 Lv·최대 티어·마력 합·시전 순간 사거리 안 적 수 평균' },
  Q_SKILL_DMG: { fn: Q_SKILL_DMG, kinds: ['dmg'], def: '출처(스킬 id·basic·poison:스킬)별 실제 피해 합·점유율·DPS(= 합 ÷ 전투 시간)·넘친 피해·처치' },
  Q_ELEM_DMG: { fn: Q_ELEM_DMG, kinds: ['dmg'], def: '원소(계열 키·basic·poison)별 피해 합·점유율·DPS' },
  Q_HEAL_BY_SRC: { fn: Q_HEAL_BY_SRC, kinds: ['heal'], def: '회복 출처별 실제 회복(넘친 양 제외)·넘친 양. rest(휴식·마을·부활)는 별도 행, 합계 제외' },
  Q_SHIELD: { fn: Q_SHIELD, kinds: ['shield'], def: '보호막 출처별 생성량·흡수량·흡수율' },
  Q_BUFF_UPTIME: { fn: Q_BUFF_UPTIME, kinds: ['buff'], def: '버프별 시작·갱신 횟수, 총 지속(구간 합집합), 유지율 = 총 지속 ÷ 창 길이' },
  Q_STATUS: { fn: Q_STATUS, kinds: ['status'], def: '상태이상(slow·stun·poison·freeze) 출처·대상별 부여 횟수·명목 지속 합' },
  Q_MANA: { fn: Q_MANA, kinds: ['cast', 'mana'], def: '마력 소비(시전)·회복(출처별, regen = 자연 재생 잔차)·순변화' },
  Q_HIT_SRC: { fn: Q_HIT_SRC, kinds: ['hit'], def: '피격 원인별 횟수·피해·누적 체력 비율·최대 한 방' },
  Q_HIT_GAP: { fn: Q_HIT_GAP, kinds: ['hit'], def: '연속 피격 간격 평균·중앙·최소, 분당 피격' },
  Q_NET_DMG: { fn: Q_NET_DMG, kinds: ['hit', 'hpcost', 'heal', 'shield', 'snap'], def: '순피해 = 받은 피해 + 스킬 체력 소모 − 회복(rest 제외), 최대 체력 배수' },
  Q_TTK: { fn: Q_TTK, kinds: ['boss_start', 'boss_end', 'death'], def: '보스전별 처치 시간 실측 vs 시뮬(balance.bossTTK)' },
  Q_PHASE: { fn: Q_PHASE, kinds: ['phase', 'boss_start', 'boss_end', 'death'], def: '보스전별 페이즈 구간 길이·진입 체력' },
};
export const QUERY_NAMES = Object.keys(QUERIES);
export const runQuery = (name, events, o) => (QUERIES[name] ? QUERIES[name].fn(events, o) : null);

const cell = (v) => (v == null ? '-' : String(v));
/** 마크다운 표 */
export function toMd(r) {
  return [`| ${r.cols.join(' | ')} |`, `|${r.cols.map(() => '---').join('|')}|`, ...(r.rows.length ? r.rows.map((x) => `| ${x.map(cell).join(' | ')} |`) : [`| (기록 없음)${' |'.repeat(r.cols.length)}`])].join('\n');
}
/** 명령 창용 고정폭 표(한글 2칸) */
export function toText(r, max = 14) {
  const w = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 2 : 1), 0);
  const all = [r.cols, ...r.rows].map((x) => x.map(cell));
  const W = r.cols.map((_, i) => Math.max(...all.map((x) => w(x[i] || ''))));
  const line = (x) => x.map((c, i) => c + ' '.repeat(Math.max(0, W[i] - w(c)))).join('  ');
  const body = all.slice(1, max + 1).map(line);
  const more = all.length - 1 > max ? [`… ${all.length - 1 - max}행 더`] : [];
  return [`${r.name} · ${r.title} (${r.unit})`, line(all[0]), ...(body.length ? body : ['(기록 없음)']), ...more, '요약 ' + JSON.stringify(r.sum)].join('\n');
}
