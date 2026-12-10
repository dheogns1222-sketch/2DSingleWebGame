// 개발 빌드 전용 기록 통로. 출시 빌드(__DEV__ = false)에서는 빈 함수로 접혀 코드가 남지 않는다.
// 이벤트 스키마·쿼리 이름표: docs/balance/log-queries.md · 쿼리 함수: src/sim/logQueries.js
/* global __DEV__ */
export const DEV = typeof __DEV__ !== 'undefined' && __DEV__;
const LOG = [];
const CAP = 20000;      // 링버퍼 상한(이벤트 수). 잦은 기록(dmg·heal·mana·status·shield abs)은 1초 묶음이라 1시간 플레이도 수천 건
const WIN = 1000;       // 묶음 창(ms): 같은 키의 기록은 첫 기록부터 이 시간 안이면 합산(n = 횟수)
const ACC = new Map();  // 묶는 중인 이벤트(키 → 이벤트)
const CNT = { hp: 0, mp: 0 };          // 표본 사이에 기록된 체력·마력 변화(잔차 = 자연 회복·휴식 추정용)
const BUF = {};                         // 켜져 있는 버프: 이름 → { t0, src }
let SH = 0;                             // 마지막으로 본 보호막 양
let W = null;                           // 감시 표본(devWatch)

const push = (ev) => { LOG.push(ev); if (LOG.length > CAP) LOG.splice(0, LOG.length - CAP); };
function flush(now, all) { for (const [k, ev] of ACC) if (all || now - ev.t >= WIN) { push(ev); ACC.delete(k); } }
const r2 = (x) => Math.round(x * 100) / 100;

/** 판정·전투 기록. data가 함수면 개발 빌드에서만 호출(출시 빌드에서 인자 계산 생략) */
export function devLog(kind, data) {
  if (!DEV) return;
  const now = Date.now();
  if (typeof data === 'function') data = data();
  flush(now);
  if (kind === 'hit' || kind === 'hpcost') CNT.hp -= data.amt || 0;
  if (kind === 'cast') CNT.mp -= data.mp || 0;
  push({ t: now, kind, ...data });
}
/** 묶음 기록: key가 같은 기록을 WIN 안에서 합산(sums의 각 필드 더함, n++) */
function acc(kind, key, data, sums) {
  const now = Date.now(), k = kind + '|' + key;
  flush(now);
  let ev = ACC.get(k);
  if (!ev) { ev = { t: now, kind, ...data, n: 0 }; for (const f in sums) ev[f] = 0; ACC.set(k, ev); }
  ev.n++; ev.t1 = now;
  for (const f in sums) ev[f] = r2(ev[f] + sums[f]);
}

/** 적에게 준 피해(enemies.js damageEnemy, e.hp를 깎은 직후). amt = 깎은 양, 실제 피해 = 넘친 양(처치 초과분) 제외 */
export function devDmg(e, amt, sk, elem) {
  if (!DEV) return;
  const eff = amt + Math.min(0, e.hp);
  const src = sk ? sk.id : elem === 'poison' ? 'poison:' + (e._psrc || '?') : 'basic';
  const tgt = e.isBoss ? e.bossId || 'boss' : e.type || '?';
  acc('dmg', `${src}|${elem}|${tgt}`, { src, elem, tgt, boss: !!e.isBoss }, { amt: eff, raw: amt, kill: e.hp <= 0 ? 1 : 0 });
}
/** 체력 회복(적용 직전 호출): cur = 지금 체력, max = 최대, add = 회복 시도량. 기록 = 실제 회복(넘친 양 제외) */
export function devHeal(src, cur, max, add) {
  if (!DEV) return;
  const eff = Math.max(0, Math.min(add, max - cur));
  CNT.hp += eff;
  acc('heal', src, { src }, { amt: eff, raw: add });
}
/** 마력 회복(적용 직전 호출). 소비는 cast 이벤트의 mp */
export function devMana(src, cur, max, add) {
  if (!DEV) return;
  const eff = Math.max(0, Math.min(add, max - cur));
  CNT.mp += eff;
  acc('mana', src, { src }, { amt: eff, raw: add });
}
/** 보호막 생성(값을 바꾼 직후 호출, s = 상태). 늘어난 양을 기록하고, 보호막 버프 시작도 이 출처로 */
export function devShield(src, s) {
  if (!DEV) return;
  const v = s.shieldHp || 0, gen = v - SH;
  SH = v;
  if (gen > 0) acc('shield', 'gen|' + src, { op: 'gen', src }, { amt: gen });
  if (s.buffs && s.buffs.shield > 0) devBuff('shield', src, s.buffs.shield);
  SH_SRC = src;
}
let SH_SRC = '?';
/** 보호막 흡수(enemies.js hurtPlayer) */
export function devShieldAbs(ab) {
  if (!DEV || !(ab > 0)) return;
  SH -= ab;
  acc('shield', 'abs|' + SH_SRC, { op: 'abs', src: SH_SRC }, { amt: ab });
}
/** 버프 시작(이미 켜져 있으면 갱신 — 유지 시간은 첫 시작부터) */
export function devBuff(name, src, dur) {
  if (!DEV) return;
  const now = Date.now(), b = BUF[name];
  if (b) { b.src = src; devLog('buff', { op: 'refresh', name, src, dur: r2(dur) }); return; }
  BUF[name] = { t0: now, src };
  devLog('buff', { op: 'start', name, src, dur: r2(dur) });
}
function buffEnd(name) {
  const b = BUF[name]; delete BUF[name];
  devLog('buff', { op: 'end', name, src: b.src, sec: r2((Date.now() - b.t0) / 1000) });
}
/** 상태이상 부여(skills.js applyStatus). 종류별 [kind, 지속초] */
export function devStatus(e, sk) {
  if (!DEV || !e || !sk) return;
  const tgt = e.isBoss ? e.bossId || 'boss' : 'mob';
  const list = [];
  if (sk.slow) list.push(['slow', sk.slow]);
  if (sk.status === 'slow') list.push(['slow', 3]);
  if (sk.status === 'poison') { list.push(['poison', 4]); e._psrc = sk.id; }
  if (sk.status === 'stun') list.push(['stun', 1.2]);
  for (const [kind, dur] of list) acc('status', `${sk.id}|${kind}|${tgt}`, { src: sk.id, st: kind, tgt }, { dur });
}
/** 상태이상 여러 대상 한 번에(시간 정지 등): n명에게 dur초 */
export function devStatusN(src, kind, n, dur, tgt = 'mob') {
  if (!DEV || !n) return;
  for (let i = 0; i < n; i++) acc('status', `${src}|${kind}|${tgt}`, { src, st: kind, tgt }, { dur });
}

/** 감시(개발 도구가 0.1초마다): 버프 끝·출처 없는 버프·자연 회복(잔차)·최대치 표본 */
export function devWatch(s, st) {
  if (!DEV || !s) return;
  if (!W || W.s !== s) { W = { s, hp: s.hp, mp: s.mp, mx: 0, mm: 0, lv: 0 }; CNT.hp = CNT.mp = 0; SH = s.shieldHp || 0; }
  if (st && (st.hp !== W.mx || st.mp !== W.mm || s.lv !== W.lv)) { W.mx = st.hp; W.mm = st.mp; W.lv = s.lv; devLog('snap', { hpMax: st.hp, mpMax: st.mp, lv: s.lv }); }
  const rh = s.hp - W.hp - CNT.hp, rm = s.mp - W.mp - CNT.mp;
  if (rh > 0.01) acc('heal', 'rest', { src: 'rest' }, { amt: rh, raw: rh });       // 기록 안 된 체력 증가 = 휴식·마을 회복·부활
  if (rm > 0.01) acc('mana', 'regen', { src: 'regen' }, { amt: rm, raw: rm });     // 기록 안 된 마력 증가 = 자연 재생(장비·버프 포함)
  W.hp = s.hp; W.mp = s.mp; CNT.hp = CNT.mp = 0;
  const sh = s.shieldHp || 0;
  if (sh > SH + 0.01) { acc('shield', 'gen|?', { op: 'gen', src: '?' }, { amt: sh - SH }); SH_SRC = '?'; }
  SH = sh;
  for (const [k, v] of Object.entries(s.buffs || {})) {
    if (v > 0 && !BUF[k]) devBuff(k, '?', v);
    else if (!(v > 0) && BUF[k]) buffEnd(k);
  }
}

/** 전체 기록(묶는 중인 것까지 내보냄). peek = 묶음을 끊지 않고 지금까지 확정된 것만(오버레이용) */
export const devLogs = (peek) => { if (!peek) flush(0, true); return LOG; };
/** 로그 비우기(logclear). 묶는 중인 것도 버리고, 다음 감시 때 최대치 표본(snap)을 다시 남긴다 */
export function devClear() { LOG.length = 0; ACC.clear(); if (W) W.lv = -1; }
