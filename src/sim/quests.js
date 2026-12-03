// 퀘스트·단서·네비 엔진 (순수: Phaser/DOM 없음). 상태: s.quests.active[id]={step,n}, s.quests.done[], s.clues[]
const revKey = (q, i) => `reveal_${q}_${i}`;
const isRevealed = (s, q, i) => !!s.flags[revKey(q, i)];
// 저장된 퀘스트가 데이터에 없거나 단계 범위를 벗어나면 null (크래시 방지)
const cur = (s, id, QUESTS) => (s.quests.active[id] && QUESTS[id]?.steps[s.quests.active[id].step]) || null;

// 현재 단계가 이미 flags로 충족돼 있으면 계속 앞으로 (소프트락 방지). 마지막 단계 넘으면 완료.
function settle(s, id, QUESTS, out) {
  const q = QUESTS[id];
  for (;;) {
    const a = s.quests.active[id];
    if (a.step >= q.steps.length) {
      delete s.quests.active[id];
      s.quests.done.push(id);
      out.push({ kind: 'complete', quest: id, text: q.title });
      if (q.reward) out.push({ kind: 'reward', quest: id, reward: q.reward, text: q.title });
      if (q.next) out.push(...startQuest(s, q.next, QUESTS));
      return;
    }
    if (a.step > 0 || a.advanced) out.push({ kind: 'step', quest: id, step: a.step, text: q.steps[a.step].text });
    if (!satisfiedByFlags(q.steps[a.step].goal, s)) return;
    a.step++; a.n = 0; a.advanced = true;
  }
}

// s.quests.rebuilt: 퀘스트를 한 번이라도 시작했거나 v1 복원을 마쳤다는 표식
export function startQuest(s, id, QUESTS) {
  if (!QUESTS[id] || s.quests.active[id] || s.quests.done.includes(id)) return [];
  s.quests.rebuilt = true;
  s.quests.active[id] = { step: 0, n: 0 };
  const out = [{ kind: 'start', quest: id, text: QUESTS[id].title }];
  settle(s, id, QUESTS, out);
  return out;
}

export function questEvent(s, evt, DATA) {
  const out = [];
  for (const id of Object.keys(s.quests.active)) {
    const step = cur(s, id, DATA.QUESTS);
    if (!step) continue;
    const a = s.quests.active[id], g = step.goal;
    if (g.type !== evt.type || g.target !== evt.target) continue;
    a.n += evt.n || 1;
    if (a.n < (g.count || 1)) continue;
    a.step++; a.n = 0; a.advanced = true;
    settle(s, id, DATA.QUESTS, out);
  }
  return out;
}

export function addClue(s, id, DATA) {
  if (s.clues.includes(id)) return [];
  s.clues.push(id);
  const out = [{ kind: 'clue', clue: id, text: DATA.CLUES?.[id]?.title || id }];
  (DATA.COMBOS || []).forEach((c, i) => {
    const key = 'combo_' + i;
    if (s.flags[key] || !c.need.every((n) => s.clues.includes(n))) return;
    s.flags[key] = 1;
    out.push({ kind: 'combo', text: key });
    if (c.reveal) { s.flags[revKey(c.reveal.quest, c.reveal.step)] = 1; out.push({ kind: 'reveal', quest: c.reveal.quest, step: c.reveal.step, text: key }); }
    if (c.start) out.push(...startQuest(s, c.start, DATA.QUESTS));
    if (c.clue) out.push(...addClue(s, c.clue, DATA));
  });
  return out;
}

// 추적 퀘스트: s.quests.tracked(활성일 때) → 없으면 첫 활성 main
function tracked(s, DATA) {
  const t = s.quests.tracked;
  if (t && cur(s, t, DATA.QUESTS)) return t;
  const ids = Object.keys(s.quests.active).filter((id) => cur(s, id, DATA.QUESTS));
  return ids.find((id) => DATA.QUESTS[id].guide) || ids.find((id) => DATA.QUESTS[id].kind === 'main') || ids[0] || null; // 안내 서브 → main → sub
}

export function navTarget(s, DATA) {
  const id = tracked(s, DATA);
  if (!id) return null;
  const st = s.quests.active[id].step, step = cur(s, id, DATA.QUESTS);
  if (step.hidden && !isRevealed(s, id, st)) return null;
  return step.nav || null;
}

export function trackedLine(s, DATA) {
  const id = tracked(s, DATA);
  if (!id) return null;
  const a = s.quests.active[id], step = cur(s, id, DATA.QUESTS);
  const hidden = !!step.hidden && !isRevealed(s, id, a.step);
  const c = step.goal.count || 1;
  const r = { quest: id, title: DATA.QUESTS[id].title, text: hidden ? '?' : step.text, hidden };
  if (!hidden && c > 1) r.progress = `${a.n}/${c}`;
  return r;
}

export function satisfiedByFlags(goal, s) {
  const f = s.flags;
  switch (goal.type) {
    case 'killBoss': return !!f[goal.target];
    case 'rescue': return !!f['rescued_' + goal.target];
    case 'brew': return !!(s.brewed?.[goal.target] || (goal.target === 'hp_potion' && f.firstBrew)); // firstBrew = v1 첫 연성(체력 물약)
    case 'solve': return !!f['puzzle_' + goal.target];
    default: return false; // enter 등 방문 기록 없음 → 미충족
  }
}

// v1 세이브: 메인 체인을 flags로 앞으로 감기. s.quests.rebuilt 가 없을 때 1회만.
// flags로 충족된 가장 뒤 단계(체인 전체 기준)까지는 모두 완료로 본다 (talk/enter 등 판정 불가 단계 포함).
// 반환: 복원 중 완료된 퀘스트의 보상 Change[] (호출자가 1회 지급 — rebuilt 표식으로 멱등)
export function rebuildQuests(s, DATA) {
  const { QUESTS } = DATA;
  if (s.quests.rebuilt) return [];
  s.quests.rebuilt = true;
  const nexts = new Set(Object.values(QUESTS).map((q) => q.next).filter(Boolean));
  let id = Object.keys(QUESTS).find((k) => QUESTS[k].kind === 'main' && !nexts.has(k));
  const chain = [];
  for (; id && QUESTS[id] && !chain.includes(id); id = QUESTS[id].next) chain.push(id);
  let qi = 0, si = 0; // 시작 위치 = 마지막으로 충족된 단계의 다음
  chain.forEach((q, i) => QUESTS[q].steps.forEach((st, j) => {
    if (satisfiedByFlags(st.goal, s)) { qi = i; si = j + 1; }
  }));
  for (let i = 0; i < qi; i++) s.quests.done.push(chain[i]);
  if (!chain.length) return [];
  s.quests.active[chain[qi]] = { step: si, n: 0, advanced: true };
  const out = [];
  settle(s, chain[qi], QUESTS, out);
  return out.filter((c) => c.kind === 'reward');
}

// 불러오기 시 진행 중 퀘스트 전부 재정산: 단계가 삽입돼 인덱스가 밀린 세이브(v2)도 flags 충족 단계는 앞으로 감는다.
// talk/enter 단계는 flags로 판정 불가라 그대로 남는다. 단계가 안 움직인 퀘스트는 'step' 알림을 내지 않는다.
export function resettle(s, QUESTS) {
  const out = [];
  for (const id of Object.keys(s.quests.active)) {
    if (!QUESTS[id] || !s.quests.active[id]) continue;
    const before = s.quests.active[id].step, tmp = [];
    settle(s, id, QUESTS, tmp);
    const moved = !s.quests.active[id] || s.quests.active[id].step !== before;
    out.push(...tmp.filter((c) => moved || c.kind !== 'step'));
  }
  return out;
}
