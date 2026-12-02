// 데이터 주도 보스 패턴 러너 (Phaser 없음 — node 테스트 가능)
// Phase = { hpBelow, cycle: Move[] }, Move = { telegraph, action, recover }
// step(dt, hpRatio) → telegraph 시작 시 {type:'telegraph', of, dur}, telegraph 종료 시 action 반환

export function createPatternRunner(boss, rng = Math.random) {
  const phases = boss.phases;
  let move = 0, st = 'tele', started = false, t = 0;
  const runner = {
    phaseIndex: 0,
    rng,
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
