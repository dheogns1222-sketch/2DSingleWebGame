// 퀘스트(B안 "봉인의 그릇"). 엔진 계약은 src/sim/quests.js 참고.
// 엔진 밖 필드(월드가 읽음):
//   step.say    = [화자, ...대사] — 그 단계를 마쳤을 때 띄울 대화
//   step.scene  = SCENES 키 — 그 단계를 마쳤을 때 재생할 컷 (say보다 먼저)
//   quest.stage = 완료 시 story.stage 값 (마을 변화)
//   quest.giver = 의뢰인 키(talk 대상 또는 표지판 'map:idx'), quest.after = 이 퀘스트를 끝내야 의뢰 가능
//   quest.offer = 의뢰 수락 대사, quest.doneSay = 완료 대사
//   reward      = { gold?, exp?, items?: {id: n}, skill?, hints?: [레시피 id] }
// 좌표 메모: 마을 솥 [16,8]·장로 [6,9]·브론 [3,5]·피오나 [23,4]·어부 [30,14]·미아 [22,16]·레아 [13,17]·토르 [20,17]
const POT = { map: 'town', tile: [16, 8] };

export const QUESTS = {
  // ───────── 메인 ─────────
  m1: {
    id: 'm1', kind: 'main', title: '말하는 솥', recLv: [1, 2], giver: 'cauldron', next: 'm2',
    desc: '스승이 남긴 솥이 말을 걸어 왔다.',
    reward: { exp: 20 },
    steps: [
      { text: '광장의 솥에게 말을 걸자', goal: { type: 'talk', target: 'cauldron' }, nav: POT,
        say: ['뭉치', '드디어 말 거네. 난 뭉치.', '이름만 기억나. 나머진 하얘.', '들풀이랑 물, 나한테 넣어 봐.'] },
      { text: '체력 물약을 끓이자', goal: { type: 'brew', target: 'hp_potion' }, nav: POT,
        say: ['뭉치', '오, 된다! 맛은 별로지만.', '장로 할배한테 보여 줘. 놀랄걸.'] },
      { text: '장로 오르반을 찾아가자', goal: { type: 'talk', target: 'e' }, nav: { map: 'town', tile: [6, 9] },
        say: ['장로 오르반', '……그 솥, 아직 남아 있었나.', '연금술은 이 마을에서 금지다.', '허나 숲이 썩어 가는 건 사실이지.', '숲의 비석까지만 보고 와라.'] },
    ],
  },
  m2: {
    id: 'm2', kind: 'main', title: '숲의 숨', recLv: [1, 5], next: 'm3', stage: 1,
    desc: '숲이 숨을 못 쉰다. 뭉치도 그렇다.',
    reward: { exp: 60, gold: 50 },
    steps: [
      { text: '남쪽 길로 들판에 나가자', goal: { type: 'enter', target: 'field' }, nav: { map: 'town', tile: [17, 20] } },
      { text: '숲의 비석을 읽자', goal: { type: 'read', target: 'field:0' }, nav: { map: 'field', tile: [42, 9] },
        say: ['뭉치', '이끼 동굴…… 아는 냄새야.', '싫은 쪽으로.'] },
      { text: '이끼 동굴로 들어가자', hidden: true, goal: { type: 'enter', target: 'd1' }, nav: { map: 'field', tile: [12, 12] },
        say: ['뭉치', '공기가 끈적해. 숨 참아.', '안쪽에서 철창 소리 들려.'] },
      { text: '갇힌 약초꾼을 구하자', goal: { type: 'rescue', target: 'd1' }, nav: { map: 'd1', tile: [2, 16] } },
      { text: '꽃 세 송이에 불을 밝히자', goal: { type: 'solve', target: 'd1' }, nav: { map: 'd1', find: 'puzzle' } },
      { text: '포자 군주를 쓰러뜨리자', goal: { type: 'killBoss', target: 'boss1' }, nav: { map: 'd1', tile: [35, 17] } },
      { text: '마을로 돌아가 뭉치를 보자', goal: { type: 'talk', target: 'cauldron' }, nav: POT, scene: 'MEMORY_1',
        say: ['뭉치', '에버렌. 내 주인 이름이야.', '조각 하나 찾았어. 숨.', '나머지도 그놈들 안에 있어.'] },
    ],
  },
  m3: {
    id: 'm3', kind: 'main', title: '잿불의 심장', recLv: [5, 9], next: 'm4', stage: 2,
    desc: '광산의 불이 멎지 않는다. 뭉치의 심장도.',
    reward: { exp: 150, gold: 100 },
    steps: [
      { text: '대장장이 브론을 찾아가자', goal: { type: 'talk', target: 's' }, nav: { map: 'town', tile: [3, 5] },
        say: ['대장장이 브론', '광산? 내 일지에 적어 뒀다.', '불이 번진 날, 쇠가 다 녹았지.', '길은 레아가 안다. 약초 캐러 다녔거든.'] },
      { text: '약초꾼 레아에게 길을 묻자', goal: { type: 'talk', target: 'rd1' }, nav: { map: 'town', tile: [13, 17] },
        say: ['약초꾼 레아', '광산 뒤쪽에 용암 틈이 있어요.', '거기로 돌면 안 막혀요. 그려 드릴게요.'] },
      { text: '잿불 광산으로 들어가자', hidden: true, goal: { type: 'enter', target: 'd2' }, nav: { map: 'field', tile: [104, 40] },
        say: ['뭉치', '뜨거워. 근데 낯설지가 않아.'] },
      { text: '갇힌 광부를 구하자', goal: { type: 'rescue', target: 'd2' }, nav: { map: 'd2', tile: [22, 14] } },
      { text: '달궈진 바위를 얼려 깨자', goal: { type: 'solve', target: 'd2' }, nav: { map: 'd2', find: 'rock' } },
      { text: '용암 골렘을 쓰러뜨리자', goal: { type: 'killBoss', target: 'boss2' }, nav: { map: 'd2', tile: [44, 6] } },
      { text: '마을로 돌아가 뭉치를 보자', goal: { type: 'talk', target: 'cauldron' }, nav: POT, scene: 'MEMORY_2',
        say: ['뭉치', '심장이 돌아왔는데, 무거워.', '그 그림자가 날 만졌어.', '……이번엔 무서워, 리나.'] },
    ],
  },
  m4: {
    id: 'm4', kind: 'main', title: '그림자의 눈', recLv: [9, 12], stage: 3,
    desc: '성당 종은 백 년째 울리지 않는다.',
    reward: { exp: 300 },
    steps: [
      { text: '광부 토르의 이야기를 듣자', goal: { type: 'talk', target: 'rd2' }, nav: { map: 'town', tile: [20, 17] },
        say: ['광부 토르', '갇혀 있을 때 봤소. 검은 옷자락.', '성당 쪽으로 가더이다.', '그런데 종은 안 울렸소. 이상하지.'] },
      { text: '종지기의 쪽지를 찾아 읽자', goal: { type: 'read', target: 'field:4' }, nav: { map: 'field', tile: [92, 57] } },
      { text: '그림자 성당으로 들어가자', hidden: true, goal: { type: 'enter', target: 'd3' }, nav: { map: 'field', tile: [30, 66] },
        say: ['뭉치', '여긴 들어오기 싫어.', '……그래도 가. 내가 같이 있잖아.'] },
      { text: '수도사 엘린을 구하자', goal: { type: 'rescue', target: 'd3' }, nav: { map: 'd3', tile: [10, 10] } },
      { text: '빛 결정 넷을 깨우자', goal: { type: 'solve', target: 'd3' }, nav: { map: 'd3', find: 'puzzle' } },
      { text: '그림자 사제와 마주하자', goal: { type: 'killBoss', target: 'boss3' }, nav: { map: 'd3', tile: [24, 1] }, scene: 'TRUTH' },
    ],
  },

  // ───────── 서브 (마을 2~3개 → 들판 진입 즈음 2개) ─────────
  s1: {
    id: 's1', kind: 'sub', title: '장로의 부탁', recLv: [1, 12], giver: 'e', after: 'm1',
    desc: '돌아오지 못한 이웃 셋.',
    offer: ['장로 오르반', '레아, 토르, 엘린. 셋이 안 돌아왔다.', '연금술사든 뭐든, 데려오면 그만이다.'],
    doneSay: ['장로 오르반', '셋 다 왔구나.', '옛 연금술사가 두고 간 부적이다.', '……네가 갖는 게 맞겠지.'],
    reward: { gold: 240, items: { lava_charm: 1 }, skill: 'blessing' },
    steps: [
      { text: '약초꾼 레아 구출 (이끼 동굴)', goal: { type: 'rescue', target: 'd1' }, nav: { map: 'd1', tile: [2, 16] } },
      { text: '광부 토르 구출 (잿불 광산)', goal: { type: 'rescue', target: 'd2' }, nav: { map: 'd2', tile: [22, 14] } },
      { text: '수도사 엘린 구출 (그림자 성당)', goal: { type: 'rescue', target: 'd3' }, nav: { map: 'd3', tile: [10, 10] } },
      { text: '장로에게 알리자', goal: { type: 'talk', target: 'e' }, nav: { map: 'town', tile: [6, 9] } },
    ],
  },
  s2: {
    id: 's2', kind: 'sub', title: '어부의 낚싯대', recLv: [2, 6], giver: 'f', after: 'm1',
    desc: '할아범이 낡은 낚싯대를 내밀었다.',
    offer: ['어부 할아범', '낚시 해 봤나? 이거 들고 가.', '물가에서 Space. 찌가 초록 칸이면 한 번 더.', '붕어 세 마리면 수프 끓이는 법 알려 주지.'],
    doneSay: ['어부 할아범', '허, 제법 낚는구먼.', '붕어에 풀하고 물. 그게 다야.'],
    reward: { gold: 40, hints: ['fish_soup', 'fish_soup', 'fish_soup'] },
    steps: [
      { text: '붕어를 낚자', goal: { type: 'collect', target: 'fish_carp', count: 3 }, nav: { map: 'field', tile: [66, 12] } },
      { text: '어부에게 보여 주자', goal: { type: 'talk', target: 'f' }, nav: { map: 'town', tile: [30, 14] } },
    ],
  },
  s3: {
    id: 's3', kind: 'sub', title: '피오나의 주문', recLv: [3, 8], giver: 'merchant', after: 'm1',
    desc: '가게 뒷문으로 들어온 몰래 주문.',
    offer: ['피오나', '주문 하나 받아 줄래? 조용히.', '마력, 고급 체력, 분노. 한 병씩.', '값은 후하게 쳐 줄게.'],
    doneSay: ['피오나', '빛깔 좋네. 진짜 견습생 맞구나.', '다음 주문도 너한테 줄게.'],
    reward: { gold: 150 },
    steps: [
      { text: '마력 물약 끓이기', goal: { type: 'brew', target: 'mp_potion' }, nav: POT },
      { text: '고급 체력 물약 끓이기', goal: { type: 'brew', target: 'hp_potion2' }, nav: POT },
      { text: '분노 물약 끓이기', goal: { type: 'brew', target: 'rage_potion' }, nav: POT },
      { text: '피오나에게 건네자', goal: { type: 'talk', target: 'merchant' }, nav: { map: 'town', tile: [23, 4] } },
    ],
  },
  s4: {
    id: 's4', kind: 'sub', title: '현상수배', recLv: [4, 10], giver: 'town:0', after: 'm2',
    desc: '게시판에 붙은 누런 종이 넉 장.',
    offer: ['마을 게시판', '"현상수배: 들판의 큰 놈 넷."', '"잡으면 장로에게. 보상 두둑."'],
    doneSay: ['장로 오르반', '넷 다? 혼자서?', '……게시판 종이는 내가 떼마.'],
    reward: { gold: 300, exp: 120 },
    steps: [
      { text: '흉터 늑대왕 처치', goal: { type: 'kill', target: 'alpha_wolf' }, nav: { map: 'field', tile: [30, 18] } },
      { text: '저주받은 갑옷 처치', goal: { type: 'kill', target: 'knight' }, nav: { map: 'field', tile: [24, 44] } },
      { text: '미믹 처치', goal: { type: 'kill', target: 'mimic' }, nav: { map: 'field', tile: [66, 66] } },
      { text: '킹 슬라임 처치', goal: { type: 'kill', target: 'king_slime' }, nav: { map: 'field', tile: [98, 66] } },
      { text: '장로에게 보고하자', goal: { type: 'talk', target: 'e' }, nav: { map: 'town', tile: [6, 9] } },
    ],
  },
  s5: {
    id: 's5', kind: 'sub', title: '미아의 꽃', recLv: [1, 4], giver: 'g',
    desc: '꽃 핀 들풀로 꽃다발을 만들고 싶대.',
    offer: ['꼬마 미아', '언니, 들풀 다섯 개만 따 줘.', '꽃 핀 걸로! 엄마 줄 거야.'],
    doneSay: ['꼬마 미아', '예쁘다! 하나는 언니 거.', '솥한테도 하나 줄까?'],
    reward: { gold: 20, items: { hp_potion: 2 } },
    steps: [
      { text: '들풀 모으기', goal: { type: 'collect', target: 'herb', count: 5 }, nav: { map: 'field', find: 'gather' } },
      { text: '미아에게 건네자', goal: { type: 'talk', target: 'g' }, nav: { map: 'town', tile: [22, 16] } },
    ],
  },
};

// 단서 조합 → 숨은 단계 드러내기(네비 점등) + 합쳐진 단서
export const COMBOS = [
  { need: ['forest_stone'], reveal: { quest: 'm2', step: 2 } },
  { need: ['smith_journal', 'lava_map'], reveal: { quest: 'm3', step: 2 }, clue: 'mine_route' },
  { need: ['thor_testimony', 'bell_record'], reveal: { quest: 'm4', step: 2 }, clue: 'cathedral_way' },
];
