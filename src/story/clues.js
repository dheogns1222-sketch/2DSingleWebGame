// 단서(B안). from = 이 단서를 주는 이벤트 목록 {type, target, after?}
// after: 그 퀘스트를 끝낸 뒤에만 지급 (같은 표지판·NPC가 시점에 따라 다른 단서를 줄 때)
// from이 없는 단서는 조합(COMBOS)으로만 생긴다
export const CLUES = {
  forest_stone: {
    title: '이끼 비석의 글', desc: '늑대 길 끝, 이끼 아래 동굴.',
    from: [{ type: 'read', target: 'field:0' }],
  },
  smith_journal: {
    title: '대장장이의 일지', desc: '광산 불은 석 달 전 밤에 번졌다.',
    from: [{ type: 'talk', target: 's', after: 'm2' }],
  },
  lava_map: {
    title: '용암 틈의 지도', desc: '레아가 그린 샛길. 용암 틈을 지난다.',
    from: [
      { type: 'talk', target: 'rd1', after: 'm2' },
      { type: 'read', target: 'field:0', after: 'm2' }, // 레아를 못 구했어도 비석에서 길을 읽는다
    ],
  },
  mine_route: { title: '잿불 광산 가는 길', desc: '들판 동쪽 끝. 봉인이 풀린 입구.' },
  thor_testimony: {
    title: '토르의 증언', desc: '검은 옷자락이 성당 쪽으로 갔다.',
    from: [
      { type: 'rescue', target: 'd2' },
      { type: 'talk', target: 'rd2' },
    ],
  },
  bell_record: {
    title: '성당 종의 기록', desc: '종은 백 년 전 그날 밤에 멎었다.',
    from: [{ type: 'read', target: 'field:4', after: 'm3' }],
  },
  cathedral_way: { title: '그림자 성당 가는 길', desc: '들판 남쪽, 멎은 종 아래 입구.' },
};
