// 퀘스트·단서·네비 엔진 (순수: Phaser/DOM 없음). 상태: s.quests.active[id]={step,n}, s.quests.done[], s.clues[]
const cur = (s, id, QUESTS) => QUESTS[id].steps[s.quests.active[id].step];
const revKey = (q, i) => `reveal_${q}_${i}`;
const isRevealed = (s, q, i) => !!s.flags[revKey(q, i)];

export function startQuest(s, id, QUESTS) {
  if (!QUESTS[id] || s.quests.active[id] || s.quests.done.includes(id)) return [];
  s.quests.active[id] = { step: 0, n: 0 };
  return [{ kind: 'start', quest: id, text: QUESTS[id].title }];
}

function finish(s, id, DATA, out) {
  const q = DATA.QUESTS[id];
  delete s.quests.active[id];
  s.quests.done.push(id);
  out.push({ kind: 'complete', quest: id, text: q.title });
  if (q.reward) out.push({ kind: 'reward', quest: id, reward: q.reward, text: q.title });
  if (q.next) out.push(...startQuest(s, q.next, DATA.QUESTS));
}

export function questEvent(s, evt, DATA) {
  const out = [];
  for (const id of Object.keys(s.quests.active)) {
    const a = s.quests.active[id], step = cur(s, id, DATA.QUESTS), g = step.goal;
    if (g.type !== evt.type || g.target !== evt.target) continue;
    a.n += evt.n || 1;
    if (a.n < (g.count || 1)) continue;
    a.step++; a.n = 0;
    if (a.step >= DATA.QUESTS[id].steps.length) finish(s, id, DATA, out);
    else out.push({ kind: 'step', quest: id, step: a.step, text: DATA.QUESTS[id].steps[a.step].text });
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
  if (t && s.quests.active[t]) return t;
  return Object.keys(s.quests.active).find((id) => DATA.QUESTS[id].kind === 'main') || null;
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
  const r = { title: DATA.QUESTS[id].title, text: hidden ? '?' : step.text, hidden };
  if (!hidden && c > 1) r.progress = `${a.n}/${c}`;
  return r;
}

export function satisfiedByFlags(goal, s) {
  const f = s.flags;
  switch (goal.type) {
    case 'killBoss': return !!f[goal.target];
    case 'rescue': return !!f['rescued_' + goal.target];
    case 'brew': return !!(s.brewed?.[goal.target] || f.firstBrew);
    case 'solve': return !!f['puzzle_' + goal.target];
    default: return false; // enter 등 방문 기록 없음 → 미충족
  }
}

// v1 세이브: 메인 체인을 flags로 앞으로 감기 (퀘스트 상태가 비어 있을 때만)
export function rebuildQuests(s, DATA) {
  const { QUESTS } = DATA;
  if (s.quests.done.length || Object.keys(s.quests.active).length) return;
  const nexts = new Set(Object.values(QUESTS).map((q) => q.next).filter(Boolean));
  let id = Object.keys(QUESTS).find((k) => QUESTS[k].kind === 'main' && !nexts.has(k));
  while (id && QUESTS[id]) {
    const steps = QUESTS[id].steps;
    let i = 0;
    while (i < steps.length && satisfiedByFlags(steps[i].goal, s)) i++;
    if (i < steps.length) { s.quests.active[id] = { step: i, n: 0 }; return; }
    s.quests.done.push(id);
    id = QUESTS[id].next;
  }
}
