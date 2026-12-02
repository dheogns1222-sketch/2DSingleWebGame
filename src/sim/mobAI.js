// 몹 AI 상태기계 (순수 로직) — idle(배회) → notice(인지) → chase(추격) → return(귀환)
export const AI_DEFAULTS = {
  aggro: 150,     // 인지 반경(px)
  leash: 240,     // 지점에서 이만큼 벗어나면 추격 포기
  noticeT: 0.35,  // 느낌표 후 멈춰 있는 시간
  loseT: 4,       // 시야 상실 누적 한계(s)
  healRate: 0.02, // 귀환 중 초당 최대HP 비율
  homeEps: 10,    // 귀환 완료 판정 거리
  wanderSpd: 0.45 // 배회 속도 배율
};

export const newAI = () => ({ state: 'idle', t: 0, lost: 0 });

// inp: { dist(플레이어까지), canSee, homeDist(지점까지), aggro, leash }
// 반환: 새 상태 객체 + event('notice'이면 느낌표 표시)
export function nextMobState(ai, inp, dt, cfg = AI_DEFAULTS) {
  const o = { state: ai.state, t: ai.t, lost: ai.lost, event: null };
  const aggro = inp.aggro ?? cfg.aggro, leash = inp.leash ?? cfg.leash;
  switch (ai.state) {
    case 'idle':
      if (inp.canSee && inp.dist < aggro) { o.state = 'notice'; o.t = cfg.noticeT; o.event = 'notice'; }
      break;
    case 'notice':
      o.t -= dt;
      if (!inp.canSee || inp.dist > aggro * 1.5) { o.state = 'idle'; o.t = 0; }
      else if (o.t <= 0) { o.state = 'chase'; o.lost = 0; }
      break;
    case 'chase':
      o.lost = inp.canSee ? 0 : ai.lost + dt;
      if (inp.homeDist > leash || o.lost >= cfg.loseT) { o.state = 'return'; o.lost = 0; }
      break;
    case 'return':
      // 귀환 중엔 재인지하지 않는다(핑퐁 방지)
      if (inp.homeDist <= cfg.homeEps) { o.state = 'idle'; o.t = 0; }
      break;
  }
  return o;
}

// 배회: w={tx,ty,pause} 를 직접 갱신. 이동 목표를 돌려주고 정지 중이면 null. rnd 주입으로 테스트 가능
export function wanderStep(w, pos, home, radius, dt, rnd = Math.random) {
  if (w.pause > 0) { w.pause -= dt; return null; }
  if (w.tx == null || Math.hypot(w.tx - pos.x, w.ty - pos.y) < 3) {
    if (w.tx != null) { w.tx = null; w.pause = 1 + rnd() * 2; return null; } // 도착 → 1~3s 정지
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * radius;
    w.tx = home.x + Math.cos(a) * r; w.ty = home.y + Math.sin(a) * r;
  }
  return { x: w.tx, y: w.ty };
}

// 끼임 감지: tr={x,y,t,ret}. 이동 의도가 있는 동안 1.5s에 4px 미만 이동이면 'stuck',
// 귀환이 6s 넘으면 'timeout'. 이동 의도가 없으면 호출 쪽에서 resetStuck
export const STUCK = { moveMin: 4, window: 1.5, returnMax: 6 };
export const newStuck = (pos) => ({ x: pos.x, y: pos.y, t: 0, ret: 0 });
export function trackStuck(tr, pos, dt, returning) {
  tr.ret = returning ? tr.ret + dt : 0;
  tr.t += dt;
  if (Math.hypot(pos.x - tr.x, pos.y - tr.y) >= STUCK.moveMin) { tr.x = pos.x; tr.y = pos.y; tr.t = 0; }
  else if (tr.t >= STUCK.window) { tr.x = pos.x; tr.y = pos.y; tr.t = 0; return 'stuck'; }
  if (tr.ret > STUCK.returnMax) { tr.ret = 0; return 'timeout'; }
  return null;
}

// 피격 어그로: idle/notice 면 즉시 추격(시야 상실 초기화). 귀환·추격 중엔 그대로
export function aggroOnHit(ai) {
  return ai.state === 'idle' || ai.state === 'notice' ? { state: 'chase', t: 0, lost: 0, event: null } : ai;
}
