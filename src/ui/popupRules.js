// 토스트 큐 규칙 — 순수 로직(DOM/Phaser 없음). 렌더는 ui.js가 담당.
const PRIO = { loot: 0, combat: 1, system: 2 };
const MERGE_WINDOW = 1; // 초: 같은 text+channel 합치기 창

export function createToastQueue({ max = 4, ttl = 2.6 } = {}) {
  let list = [];
  let now = 0; // 일시정지 중에는 흐르지 않는 내부 시계
  let paused = false;
  let seq = 0;

  const view = () => list.map((t) => ({ id: t.id, text: t.text, channel: t.channel, color: t.color, count: t.count, label: t.count > 1 ? `${t.text} ×${t.count}` : t.text }));

  return {
    push(text, channel = 'system', color) {
      if (!(channel in PRIO)) channel = 'system';
      const same = list.find((t) => t.text === text && t.channel === channel && now - t.last <= MERGE_WINDOW);
      if (same) { same.count++; same.last = now; same.born = now; return; }
      list.push({ id: ++seq, text, channel, color, count: 1, born: now, last: now });
      if (list.length > max) {
        // 우선순위 낮은 것 → 오래된 것(id 작은 것) 순으로 제거
        let v = list[0];
        for (const t of list) if (PRIO[t.channel] < PRIO[v.channel] || (PRIO[t.channel] === PRIO[v.channel] && t.id < v.id)) v = t;
        list = list.filter((t) => t !== v);
      }
    },
    tick(dt) {
      if (paused) return []; // 대화 중 숨김, 시간 정지
      now += dt;
      list = list.filter((t) => now - t.born < ttl);
      return view();
    },
    pauseWhile(blocked) { paused = !!blocked; },
  };
}
