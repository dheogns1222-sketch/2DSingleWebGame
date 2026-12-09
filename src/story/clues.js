// 단서(B안). from = 이 단서를 주는 이벤트 목록 {type, target, after?}
// after: 그 퀘스트를 끝낸 뒤에만 지급 (같은 표지판·NPC가 시점에 따라 다른 단서를 줄 때)
// say: 단서를 얻을 때 띄울 대화 [화자, ...줄] (표지판 단서는 표지판 글이 대신한다)
// from이 없는 단서는 조합(COMBOS)으로만 생긴다
// 조합마다 단서 하나 이상은 메인 길 밖(표지판·마을 사람)에 둔다 → 모으기 전엔 다음 단계가 '???'
export const CLUES = {
  forest_stone: {
    title: '이끼 비석의 글', desc: '늑대 길 끝, 이끼 아래 동굴.',
    from: [{ type: 'read', target: 'forest:0' }],
    say: ['뭉치', '이끼 동굴…… 아는 냄새야.', '싫은 쪽으로.'],
  },
  smith_journal: {
    title: '대장장이의 일지', desc: '광산 불은 석 달 전 밤에 번졌다.',
    from: [{ type: 'talk', target: 's', after: 'm2' }],
  },
  lava_map: {
    title: '용암 틈의 지도', desc: '레아가 그린 샛길. 용암 틈을 지난다.',
    from: [
      { type: 'talk', target: 'rd1', after: 'm2' },
      { type: 'read', target: 'forest:0', after: 'm2' }, // 레아를 지나쳤어도 비석에서 길을 읽는다
    ],
    say: ['약초꾼 레아', '광산요? 뒤쪽에 용암 틈이 있어요.', '거기로 돌면 안 막혀요. 그려 드릴게요.'],
  },
  mine_route: { title: '잿불 광산 가는 길', desc: '잿불 화산 동쪽 끝. 용암 강 건너 광산 입구.' },
  thor_testimony: {
    title: '토르의 증언', desc: '검은 옷자락이 성당 쪽으로 갔다.',
    from: [{ type: 'talk', target: 'rd2', after: 'm3' }],
    say: ['광부 토르', '갇혀 있을 때 봤소. 검은 옷자락.', '성당 쪽으로 가더이다.', '그런데 종은 안 울렸소. 이상하지.'],
  },
  bell_record: {
    title: '성당 종의 기록', desc: '종은 백 년 전 그날 밤에 멎었다.',
    from: [{ type: 'read', target: 'cathedral:0', after: 'm3' }],
  },
  // 요청 6 [scenario-writer 검수 대상] 성당 어둠 단서(자리표시 문구)
  torch_chapel: {
    title: '횃불지기의 예배실', desc: '정문 서쪽 그늘. 화로 셋이 붙으면 정문 횃불도 붙는다.',
    from: [{ type: 'read', target: 'cathedral:2' }],
  },
  cathedral_way: { title: '그림자 성당 가는 길', desc: '성당 지구 남쪽 끝, 멎은 종 아래 정문.' },
};
