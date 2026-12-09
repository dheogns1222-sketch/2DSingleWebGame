// 데이터 주도 보스 패턴 러너 (Phaser 없음 — node 테스트 가능)
// Phase = { hpBelow, cycle: Move[] }, Move = { telegraph, action, recover }
// step(dt, hpRatio) → telegraph 시작 시 {type:'telegraph', of, dur}, telegraph 종료 시 action 반환

export function createPatternRunner(boss, rng = Math.random) {
  const phases = boss.phases;
  let move = 0, st = 'tele', started = false, t = 0;
  const runner = {
    phaseIndex: 0,
    rng,
    /** 현재 단계 주기를 처음부터 다시(컷 뒤 예고 없이 행동이 나가지 않게 — 최종 보스 공명 컷) */
    restart() { move = 0; st = 'tele'; started = false; t = 0; },
    step(dt, hpRatio) {
      // 단계는 앞으로만 진행: hpBelow 가 hpRatio 이하로 내려간 가장 뒤 단계
      let pi = runner.phaseIndex;
      while (pi + 1 < phases.length && hpRatio < phases[pi + 1].hpBelow) pi++;
      if (pi !== runner.phaseIndex) { runner.phaseIndex = pi; move = 0; st = 'tele'; started = false; t = 0; }
      const cycle = phases[pi].cycle, out = [];
      t += dt;
      for (let guard = 0; guard < 64; guard++) {
        const m = cycle[move];
        if (st === 'tele') {
          runner.current = m; // 예고 시점에 action 세부(장판 모양용)를 볼 수 있게
          if (!started) { started = true; if (m.telegraph > 0) out.push({ type: 'telegraph', of: m.action.type, dur: m.telegraph }); }
          if (t < m.telegraph) break;
          t -= m.telegraph; out.push(m.action); st = 'rec';
        }
        if (t < m.recover) break;
        t -= m.recover; move = (move + 1) % cycle.length; st = 'tele'; started = false;
      }
      return out;
    },
  };
  return runner;
}

// ───────── 요청 6: 시야 제한(blind) 규칙 — 그림자 사제 전용 ─────────
// 예고(telegraph) ≥ minWarn 초, 지속 dur ≤ maxDur 초, recover ≥ dur (어둠 동안 보스의 새 행동 없음 = 반드시 회피 가능)
export const BLIND_RULE = { minWarn: 1.0, maxDur: 5, owners: ['boss3'] };
/** 보스 정의의 blind 동작이 규칙을 지키는지. 반환 = 문제 문자열 목록(빈 배열이면 통과) */
export function checkBlind(id, def, rule = BLIND_RULE) {
  const out = [];
  (def.phases || []).forEach((ph, pi) => ph.cycle.forEach((m, mi) => {
    if (m.action.type !== 'blind') return;
    const at = `${id} 단계${pi} #${mi}`;
    if (!rule.owners.includes(id)) out.push(`${at}: blind는 ${rule.owners.join('·')} 전용`);
    if (!(m.telegraph >= rule.minWarn)) out.push(`${at}: 예고 ${m.telegraph}s < ${rule.minWarn}s`);
    if (!(m.action.dur > 0 && m.action.dur <= rule.maxDur)) out.push(`${at}: 지속 ${m.action.dur}s (0~${rule.maxDur}s)`);
    if (!(m.recover >= m.action.dur)) out.push(`${at}: recover ${m.recover}s < 지속 ${m.action.dur}s (어둠 중 공격)`);
  }));
  return out;
}
