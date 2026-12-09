// 퀘스트 엔진 변화(Change) → 화면 연출 계획 (순수: Phaser/DOM 없음)
// beat 형식: { say: [화자, ...줄] } | { scene: SCENES 키 } | { fn: () => void }

const isDone = (s, id) => s.quests.done.includes(id);
const afterOk = (s, after) => !after || isDone(s, after);

/** 이 이벤트로 새로 얻을 단서 id 목록 (CLUES[id].from 매칭, after 퀘스트 완료 조건) */
export function cluesFor(s, evt, CLUES) {
  return Object.keys(CLUES).filter((id) => !s.clues.includes(id)
    && (CLUES[id].from || []).some((f) => f.type === evt.type && f.target === evt.target && afterOk(s, f.after)));
}

/** 이 이벤트로 의뢰할 퀘스트 id 목록.
 *  trigger 퀘스트: 이벤트가 맞으면 (시작 전이면) 의뢰 — startQuest가 중복을 막으므로 1회만.
 *  giver 퀘스트(서브, trigger 없음): talk/read 대상이 giver면 조건 맞는 첫 것 하나만. */
export function offersFor(s, evt, QUESTS) {
  const fresh = (id) => !s.quests.active[id] && !isDone(s, id) && afterOk(s, QUESTS[id].after);
  const out = Object.keys(QUESTS).filter((id) => QUESTS[id].trigger
    && QUESTS[id].trigger.type === evt.type && QUESTS[id].trigger.target === evt.target && fresh(id));
  if (evt.type === 'talk' || evt.type === 'read') {
    const g = Object.keys(QUESTS).find((id) => QUESTS[id].kind === 'sub' && !QUESTS[id].trigger && QUESTS[id].giver === evt.target && fresh(id));
    if (g) out.push(g);
  }
  return out;
}

/** Change 목록 → { beats, banners:[[title, sub, kind]], rewards:[{quest, reward}], stage }
 *  step.say/scene 은 '그 단계를 마쳤을 때' 재생: step 변화(k) = k-1 완료, complete = 마지막 단계 완료 */
export function planStory(changes, DATA) {
  const { QUESTS, CLUES = {} } = DATA;
  const beats = [], banners = [], rewards = [];
  let stage = null;
  const finished = (st, q) => {
    if (!st) return;
    if (st.scene) beats.push({ scene: st.scene });
    if (st.say) beats.push({ say: st.say });
    if (st.hints) beats.push({ hints: st.hints, src: q?.title || '' }); // 단계 보상 레시피 힌트(대사 뒤)
  };
  for (const c of changes) {
    const q = QUESTS[c.quest];
    if (c.kind === 'start') {
      if (q.kind === 'sub' && q.offer) beats.push({ say: q.offer });
      banners.push([q.kind === 'main' ? '새 이야기' : '새 의뢰', q.title, 'quest']);
    } else if (c.kind === 'step') {
      if (c.step > 0) finished(q.steps[c.step - 1], q);
    } else if (c.kind === 'complete') {
      finished(q.steps[q.steps.length - 1], q);
      if (q.doneSay) beats.push({ say: q.doneSay });
      banners.push(['퀘스트 완료', q.title, 'quest']);
      if (q.stage != null) stage = Math.max(stage ?? 0, q.stage);
    } else if (c.kind === 'reward') rewards.push({ quest: c.quest, reward: c.reward });
    else if (c.kind === 'clue') {
      banners.push(['단서 발견', c.text, 'clue']);
      if (CLUES[c.clue]?.say) beats.push({ say: CLUES[c.clue].say });
    } else if (c.kind === 'reveal') banners.push(['길이 드러났다', q.steps[c.step]?.text ?? q.title, 'unlock']);
  }
  return { beats, banners, rewards, stage };
}

/** 컷 id → 기억 번호 (MEMORY_n), 아니면 0 */
export const memoryNo = (id) => +(/^MEMORY_(\d+)$/.exec(id)?.[1] || 0);
/** 엔딩 선택이 남았나: 최종 보스(boss4) 처치했고 엔딩 미정 (새로고침 후 재개용) */
export const pendingEnding = (s) => !!s.flags.boss4 && !s.story.ending;
/** 구 세이브(m4 완료·엔딩 미정)는 m5(검은 증류소)를 이어 받는다 */
export const needsFinale = (s) => s.quests.done.includes('m4') && !s.quests.active.m5 && !s.quests.done.includes('m5') && !s.story.ending;
/** 엔딩 id → 컷 키 */
export const endingScene = (id) => ({ reseal: 'ENDING_RESEAL', purify: 'ENDING_PURIFY' }[id] || null);
/** 한 번만 보는 컷의 기록 키: MEMORY_n → n, TRUTH → 'truth', 그 외 null */
export const onceKey = (id) => memoryNo(id) || (id === 'TRUTH' ? 'truth' : null);
/** 퀘스트는 끝났는데 못 본 기억 컷 (새로고침으로 끊긴 경우) */
export const missedMemories = (s) => [['m2', 1], ['m3', 2]]
  .filter(([q, n]) => s.quests.done.includes(q) && !s.story.memories.includes(n)).map(([, n]) => 'MEMORY_' + n);

/** 큐 앞에서 한 덩어리 꺼내기: 이어진 say 들은 화자별 줄로 합쳐 대화 하나로 ({ lines:[{who,text}] }) */
export function nextChunk(q) {
  const b = q.shift();
  if (!b || !b.say) return b || null;
  const lines = [];
  for (let x = b; ; x = q.shift()) {
    const [who, ...ls] = x.say;
    for (const text of ls) lines.push({ who, text });
    if (!q[0]?.say) break;
  }
  return { lines };
}

// ───────── 그림자 성당: 어둠·횃불 (요청 6) ─────────
// 횃불 기믹 완료 = flags.puzzle_cathedral (퀘스트 solve 목표·satisfiedByFlags와 같은 키)
export const CATH_LIT = 'puzzle_cathedral';
export const LIGHT_QUEST = 's11';
export const cathedralLit = (s) => !!s.flags[CATH_LIT];
/** 맵이 지금 어두운가: dark=true 항상, darkUntil=플래그 키 → 그 플래그 전까지만 */
export const isDarkMap = (M, flags = {}) => !!M && (M.dark === true || (!!M.darkUntil && !flags[M.darkUntil]));
/** 링크 봉인(seal): 퀘스트 플래그 전까지 통과 불가. 보스 need와 달리 네비 경로(nextHop)는 막지 않는다 */
export const linkSealed = (link, flags = {}) => !!link?.seal && !flags[link.seal];
/** 이미 성당 안쪽(d3 이후)을 밟은 세이브인가 */
export function pastCathedralGate(s) {
  const f = s.flags, q = s.quests;
  return !!(f.visit_d3 || f.visit_d3b || f.lt3 || f.boss3 || f.rescued_d3 || f.puzzle_d3 || f.puzzle_d3b || f.intro_lt3 || f.intro_boss3
    || s.map === 'd3' || s.map === 'd3b' || q.done.includes('m4') || (q.active.m4?.step || 0) > 0);
}
/** 구 세이브 이관(멱등): d3 이후 진행 세이브는 횃불 완료로 간주, 횃불 퀘스트(s11)는 조용히 완료. 반환 = 바뀌었나 */
export function migrateCathedral(s) {
  let changed = false;
  if (!s.flags[CATH_LIT] && pastCathedralGate(s)) { s.flags[CATH_LIT] = true; changed = true; }
  if (s.flags[CATH_LIT] && !s.quests.done.includes(LIGHT_QUEST)) {
    delete s.quests.active[LIGHT_QUEST];
    s.quests.done.push(LIGHT_QUEST);
    changed = true;
  }
  return changed;
}
