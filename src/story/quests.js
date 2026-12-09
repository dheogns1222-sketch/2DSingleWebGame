// 퀘스트(B안 "봉인의 그릇"). 엔진 계약은 src/sim/quests.js 참고.
// 엔진 밖 필드(월드가 읽음):
//   step.say    = [화자, ...대사] — 그 단계를 마쳤을 때 띄울 대화
//   step.hint   = hidden 단계가 아직 안 드러났을 때 추적기에 '??? — hint'로 보일 귀띔
//   step.scene  = SCENES 키 — 그 단계를 마쳤을 때 재생할 컷 (say보다 먼저)
//   quest.stage = 완료 시 story.stage 값 (마을 변화)
//   quest.giver = 의뢰인 키(talk 대상 또는 표지판 'map:idx'), quest.after = 이 퀘스트를 끝내야 의뢰 가능
//   quest.trigger = {type,target} 이 이벤트(예: 던전 첫 진입)가 오면 giver 대사와 함께 자동 의뢰
//   quest.offer = 의뢰 수락 대사, quest.doneSay = 완료 대사
//   reward      = { gold?, exp?, items?: {id: n}, skill?, points?(표시용), hints?: [레시피 id] }
// 좌표 메모(마을): 솥 [26,18]·장로 [11,10]·브론 [46,11]·피오나 [37,10]·어부 [38,30]·미아 [21,27]·서문 [0,18]·동문 [51,17]·남문 [26,35]
// 지역 필드: 숲 d1 입구 [3,29]·호숫가 [57,13] / 화산 d2 입구 [75,10] / 성당 지구 d3 입구 [40,53]
const POT = { map: 'town', tile: [26, 18] };

export const QUESTS = {
  // ───────── 메인 ─────────
  // 숨은 단계(hidden)는 단서 조합 전까지 '???' + hint만 보인다. 단서는 길 밖(표지판·마을 사람)에서 찾는다.
  m1: {
    id: 'm1', kind: 'main', title: '말하는 솥', recLv: [1, 2], giver: 'cauldron', next: 'm2',
    desc: '스승이 남긴 솥이 말을 걸어 왔다.',
    reward: { exp: 20 },
    steps: [
      { text: '광장의 솥에게 말을 걸자', goal: { type: 'talk', target: 'cauldron' }, nav: POT,
        say: ['뭉치', '드디어 말 거네. 난 뭉치.', '이름만 기억나. 나머진 하얘.', '들풀이랑 물, 나한테 넣어 봐.'] },
      { text: '체력 물약을 끓이자', goal: { type: 'brew', target: 'hp_potion' }, nav: POT,
        say: ['뭉치', '오, 된다! 맛은 별로지만.', '장로 할배한테 보여 줘. 놀랄걸.'] },
      { text: '장로 오르반을 찾아가자', goal: { type: 'talk', target: 'e' }, nav: { map: 'town', tile: [11, 10] },
        say: ['장로 오르반', '……그 솥, 아직 남아 있었나.', '연금술은 이 마을에서 금지다.', '허나 숲이 썩어 가는 건 사실이지.', '숲 어딘가 비석이 있다. 거기까지만 봐라.'] },
    ],
  },
  m2: {
    id: 'm2', kind: 'main', title: '숲의 숨', recLv: [1, 5], next: 'm3', stage: 1,
    desc: '숲이 숨을 못 쉰다. 뭉치도 그렇다.',
    reward: { exp: 60, gold: 50 },
    steps: [
      { text: '서문으로 나가 포자 숲에 가자', goal: { type: 'enter', target: 'forest' }, nav: { map: 'town', tile: [0, 18] } },
      { text: '이끼 동굴로 들어가자', hidden: true, hint: '숲의 비석이 길을 안다던데. (숲 북서쪽 오솔길)',
        goal: { type: 'enter', target: 'd1' }, nav: { map: 'forest', tile: [3, 29] },
        say: ['뭉치', '공기가 끈적해. 숨 참아.', '안에 있는 거, 원래 내 거야.', '다시 담아야 해. 그래야 숨이 돌아와.'] },
      { text: '갇힌 약초꾼을 구하자', goal: { type: 'rescue', target: 'd1' }, nav: { map: 'd1', tile: [41, 14] } },
      { text: '꽃 세 송이에 불을 밝히자', goal: { type: 'solve', target: 'd1' }, nav: { map: 'd1', find: 'puzzle' } },
      { text: '킹 슬라임을 쓰러뜨리자', goal: { type: 'killBoss', target: 'lt1' }, nav: { map: 'd1', tile: [66, 10] } },
      { text: '2층에서 포자 군주를 쓰러뜨리자', goal: { type: 'killBoss', target: 'boss1' }, nav: { map: 'd1b', tile: [69, 12] } },
      { text: '마을로 돌아가 뭉치를 보자', goal: { type: 'talk', target: 'cauldron' }, nav: POT, scene: 'MEMORY_1',
        say: ['뭉치', '조각 하나 찾았어. 숨.', '근데 바람에 쇠 타는 냄새가 섞였어.', '광산 쪽이야. 브론한테 물어봐.'] },
    ],
  },
  m3: {
    id: 'm3', kind: 'main', title: '잿불의 심장', recLv: [5, 9], next: 'm4', stage: 2,
    desc: '광산 불이 석 달째 꺼지지 않는다.',
    reward: { exp: 150, gold: 100 },
    steps: [
      { text: '대장장이 브론을 찾아가자', goal: { type: 'talk', target: 's' }, nav: { map: 'town', tile: [46, 11] },
        say: ['대장장이 브론', '광산? 내 일지에 적어 뒀다.', '불이 번진 날부터 갱도가 막혔지.', '샛길은 레아가 안다. 약초 캐러 다녔거든.'] },
      { text: '잿불 광산으로 들어가자', hidden: true, hint: '레아가 광산 샛길을 안다고 했다. (마을)',
        goal: { type: 'enter', target: 'd2' }, nav: { map: 'volcano', tile: [75, 10] },
        say: ['뭉치', '뜨거워. 근데 낯설지가 않아.', '여기 있는 놈도 내 안에 있던 거야.'] },
      { text: '갇힌 광부를 구하자', goal: { type: 'rescue', target: 'd2' }, nav: { map: 'd2', tile: [41, 14] } },
      { text: '달궈진 바위를 얼려 깨자', goal: { type: 'solve', target: 'd2' }, nav: { map: 'd2', find: 'rock' } },
      { text: '용암 도마뱀 기사를 쓰러뜨리자', goal: { type: 'killBoss', target: 'lt2' }, nav: { map: 'd2', tile: [66, 10] } },
      { text: '2층에서 용암 골렘을 쓰러뜨리자', goal: { type: 'killBoss', target: 'boss2' }, nav: { map: 'd2b', tile: [69, 12] } },
      { text: '마을로 돌아가 뭉치를 보자', goal: { type: 'talk', target: 'cauldron' }, nav: POT, scene: 'MEMORY_2',
        say: ['뭉치', '심장이 돌아왔는데, 무거워.', '토르가 뭘 봤다고 했지? 검은 옷자락.', '……이번엔 무서워, 리나.'] },
    ],
  },
  m4: {
    id: 'm4', kind: 'main', title: '그림자의 눈', recLv: [9, 12], next: 'm5', stage: 3,
    desc: '성당 종은 백 년째 울리지 않는다.',
    reward: { exp: 300 },
    steps: [
      { text: '그림자 성당으로 들어가자', hidden: true, hint: '토르의 기억, 그리고 종지기의 쪽지. (성당 지구 서쪽)',
        goal: { type: 'enter', target: 'd3' }, nav: { map: 'cathedral', tile: [40, 53] },
        say: ['뭉치', '여긴 들어오기 싫어.', '……그래도 가. 내가 같이 있잖아.'] },
      { text: '수도사 엘린을 구하자', goal: { type: 'rescue', target: 'd3' }, nav: { map: 'd3', tile: [41, 14] } },
      { text: '빛 결정 넷을 깨우자', goal: { type: 'solve', target: 'd3' }, nav: { map: 'd3', find: 'puzzle' } },
      { text: '종지기 망령을 잠재우자', goal: { type: 'killBoss', target: 'lt3' }, nav: { map: 'd3', tile: [66, 10] } },
      { text: '2층에서 그림자 사제와 마주하자', goal: { type: 'killBoss', target: 'boss3' }, nav: { map: 'd3b', tile: [69, 12] },
        say: ['뭉치', '……눈을 떴어. 다 보여.', '북쪽이야, 리나. 검은 증류소.', '거기서 다 시작됐어.'] },
    ],
  },

  // 최종: 마을 북쪽 봉인문 → 검은 증류소. 처치 후 TRUTH → 엔딩 선택(questing.startEnding)
  m5: {
    id: 'm5', kind: 'main', title: '검은 증류소', recLv: [12, 15],
    desc: '모든 것이 시작된 곳.',
    reward: { exp: 400 },
    steps: [
      { text: '마을 북쪽 봉인문으로 가자', goal: { type: 'enter', target: 'distillery' }, nav: { map: 'town', tile: [26, 1] },
        say: ['뭉치', '이 냄새…… 기억나.', '리나, 끝까지 같이 가.'] },
      { text: '증류기 넷을 깨우자', goal: { type: 'solve', target: 'distillery' }, nav: { map: 'distillery', find: 'puzzle' } },
      { text: '검은 증류체를 정화하자', goal: { type: 'killBoss', target: 'boss4' }, nav: { map: 'distillery', tile: [69, 12] }, scene: 'TRUTH' },
    ],
  },

  // ───────── 서브 ─────────
  // 노출: 마을(s5·s1·s3) → 지역 필드(s2 숲 낚시·s4 현상수배·s5 숲 채집) → 이끼 동굴(s6·s1) → 잿불 광산(s7·s8·s1) → 그림자 성당(s9·s10·s1)
  s1: {
    id: 's1', kind: 'sub', title: '장로의 부탁', recLv: [1, 12], giver: 'e', after: 'm1',
    desc: '돌아오지 못한 이웃 셋.',
    offer: ['장로 오르반', '레아, 토르, 엘린. 셋이 안 돌아왔다.', '연금술사든 뭐든, 데려오면 그만이다.'],
    doneSay: ['장로 오르반', '셋 다 왔구나.', '옛 연금술사가 두고 간 부적이다.', '……네가 갖는 게 맞겠지.'],
    reward: { gold: 240, items: { lava_charm: 1 }, points: 1 }, // 포인트는 퀘스트 완료(s1)로 파생 계산
    steps: [
      { text: '약초꾼 레아 구출 (이끼 동굴)', goal: { type: 'rescue', target: 'd1' }, nav: { map: 'd1', tile: [41, 14] } },
      { text: '광부 토르 구출 (잿불 광산)', goal: { type: 'rescue', target: 'd2' }, nav: { map: 'd2', tile: [41, 14] } },
      { text: '수도사 엘린 구출 (그림자 성당)', goal: { type: 'rescue', target: 'd3' }, nav: { map: 'd3', tile: [41, 14] } },
      { text: '장로에게 알리자', goal: { type: 'talk', target: 'e' }, nav: { map: 'town', tile: [11, 10] } },
    ],
  },
  s2: {
    id: 's2', kind: 'sub', title: '어부의 낚싯대', recLv: [2, 6], giver: 'f', after: 'm1',
    desc: '할아범이 낡은 낚싯대를 내밀었다.',
    offer: ['어부 할아범', '낚시 해 봤나? 이거 들고 가.', '물가에서 Space. 찌가 초록 칸이면 한 번 더.', '붕어 세 마리면 수프 끓이는 법 알려 주지.'],
    doneSay: ['어부 할아범', '허, 제법 낚는구먼.', '붕어에 풀하고 물. 그게 다야.'],
    reward: { gold: 40, hints: ['fish_soup', 'fish_soup', 'fish_soup'] },
    steps: [
      { text: '붕어를 낚자', goal: { type: 'collect', target: 'fish_carp', count: 3 }, nav: { map: 'forest', tile: [57, 13] } },
      { text: '어부에게 보여 주자', goal: { type: 'talk', target: 'f' }, nav: { map: 'town', tile: [38, 30] } },
    ],
  },
  // 안내(guide) 서브: 메인보다 먼저 추적돼 화살표가 서브 색으로 마을 시설을 차례로 안내한다
  t1: {
    id: 't1', kind: 'sub', guide: true, title: '마을 한 바퀴', recLv: [1, 3], giver: 'cauldron', after: 'm1', trigger: { type: 'talk', target: 'e' },
    desc: '뭉치가 마을 시설을 알려 준다. 물약은 피오나, 장비는 브론.',
    offer: ['뭉치', '숲 가기 전에 마을부터 돌자.', '물약은 피오나 가게, 장비는 브론 대장간.', '청록 화살표 따라가. 금색은 큰일, 청록은 잔심부름.'],
    doneSay: ['뭉치', '이제 마을은 다 안다. 숲으로 가자.', '부족하면 피오나한테 사고, 단단해지려면 브론한테.'],
    reward: { gold: 50, exp: 15, items: { mp_potion: 1 } },
    steps: [
      { text: '피오나의 물약 가게에 들르자', goal: { type: 'talk', target: 'merchant' }, nav: { map: 'town', tile: [37, 10] },
        say: ['피오나', '어서 와, 견습생. 물약은 여기서 사고팔 수 있어.', '재료가 남으면 팔아서 골드로 바꿔.'] },
      { text: '브론의 대장간에 들르자', goal: { type: 'talk', target: 's' }, nav: { map: 'town', tile: [46, 11] },
        say: ['브론', '장비는 내가 만든다. 재료 가져오면 강화도 해 주지.', '가방(I)에서 장비를 끼우는 것도 잊지 말고.'] },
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
      { text: '피오나에게 건네자', goal: { type: 'talk', target: 'merchant' }, nav: { map: 'town', tile: [37, 10] } },
    ],
  },
  s4: {
    id: 's4', kind: 'sub', title: '현상수배', recLv: [4, 10], giver: 'town:1',
    desc: '게시판에 붙은 누런 종이 넉 장.',
    offer: ['마을 게시판', '"현상수배: 숲·화산·성당 지구의 큰 놈 넷."', '"잡으면 장로에게. 보상 두둑."'],
    doneSay: ['장로 오르반', '넷 다? 혼자서?', '……게시판 종이는 내가 떼마.'],
    reward: { gold: 300, exp: 120 },
    steps: [
      { text: '흉터 늑대왕 처치', goal: { type: 'kill', target: 'alpha_wolf' }, nav: { map: 'forest', tile: [21, 47] } },
      { text: '저주받은 갑옷 처치', goal: { type: 'kill', target: 'knight' }, nav: { map: 'cathedral', tile: [58, 30] } },
      { text: '미믹 처치', goal: { type: 'kill', target: 'mimic' }, nav: { map: 'volcano', tile: [55, 9] } },
      { text: '킹 슬라임 처치', goal: { type: 'kill', target: 'king_slime' }, nav: { map: 'forest', tile: [60, 47] } },
      { text: '장로에게 보고하자', goal: { type: 'talk', target: 'e' }, nav: { map: 'town', tile: [11, 10] } },
    ],
  },
  s5: {
    id: 's5', kind: 'sub', title: '미아의 꽃', recLv: [1, 4], giver: 'g',
    desc: '꽃 핀 들풀로 꽃다발을 만들고 싶대.',
    offer: ['꼬마 미아', '언니, 들풀 다섯 개만 따 줘.', '꽃 핀 걸로! 엄마 줄 거야.'],
    doneSay: ['꼬마 미아', '예쁘다! 하나는 언니 거.', '솥한테도 하나 줄까?'],
    reward: { gold: 20, items: { hp_potion: 2 } },
    steps: [
      { text: '들풀 모으기', goal: { type: 'collect', target: 'herb', count: 5 }, nav: { map: 'forest', find: 'gather' } },
      { text: '미아에게 건네자', goal: { type: 'talk', target: 'g' }, nav: { map: 'town', tile: [21, 27] } },
    ],
  },
  s6: {
    id: 's6', kind: 'sub', title: '포자 걷어 내기', recLv: [2, 5], giver: 'cauldron', trigger: { type: 'enter', target: 'd1' },
    desc: '독버섯이 포자를 뿜어 댄다.',
    offer: ['뭉치', '저 버섯들, 포자 뿜는 거 보여?', '여섯만 꺾어 줘. 숨 좀 쉬게.'],
    doneSay: ['뭉치', '훨씬 낫다. 빛버섯은 챙겼지?'],
    reward: { exp: 40, items: { glowshroom: 2 } },
    steps: [
      { text: '독버섯 처치', goal: { type: 'kill', target: 'shroom', count: 6 }, nav: { map: 'd1', find: 'puzzle' } },
    ],
  },
  s7: {
    id: 's7', kind: 'sub', title: '불꽃 임프 사냥', recLv: [5, 9], giver: 'cauldron', trigger: { type: 'enter', target: 'd2' },
    desc: '임프들이 갱도 불씨를 퍼뜨린다.',
    offer: ['뭉치', '저 꼬마 불덩이들이 불을 옮기고 다녀.', '여덟 마리. 불씨 가루는 덤이고.'],
    doneSay: ['뭉치', '불길이 좀 잦아들었어.'],
    reward: { exp: 90, items: { ember_dust: 3 } },
    steps: [
      { text: '불꽃 임프 처치', goal: { type: 'kill', target: 'imp', count: 8 }, nav: { map: 'd2', tile: [20, 10] } },
    ],
  },
  s8: {
    id: 's8', kind: 'sub', title: '브론의 껍질', recLv: [5, 9], giver: 's', after: 'm2',
    desc: '쇳돌 대신 쓸 단단한 껍질이 필요하다.',
    offer: ['대장장이 브론', '쇳돌이 없으면 껍질이라도 써야지.', '광산 딱정벌레 껍질, 다섯 장.'],
    doneSay: ['대장장이 브론', '좋아, 단단하군.', '이걸로 네 로브부터 덧대 주마.'],
    reward: { gold: 80, items: { shell_robe: 1 } },
    steps: [
      { text: '단단한 껍질 모으기', goal: { type: 'collect', target: 'hard_shell', count: 5 }, nav: { map: 'd2', tile: [20, 10] } },
      { text: '브론에게 가져가자', goal: { type: 'talk', target: 's' }, nav: { map: 'town', tile: [46, 11] } },
    ],
  },
  s9: {
    id: 's9', kind: 'sub', title: '떠도는 유령', recLv: [9, 12], giver: 'cauldron', trigger: { type: 'enter', target: 'd3' },
    desc: '성당을 맴도는 유령들.',
    offer: ['뭉치', '저 유령들…… 다 여기 살던 사람들이야.', '보내 주자. 여섯.'],
    doneSay: ['뭉치', '조용해졌다.', '……고맙다고 하는 것 같았어.'],
    reward: { exp: 160, items: { ghost_ess: 2 } },
    steps: [
      { text: '성당 유령 보내기', goal: { type: 'kill', target: 'ghost', count: 6 }, nav: { map: 'd3', tile: [20, 10] } },
    ],
  },
  s10: {
    id: 's10', kind: 'sub', title: '피오나의 정수', recLv: [9, 12], giver: 'merchant', after: 'm3',
    desc: '피오나가 유령 정수를 찾는다.',
    offer: ['피오나', '유령 정수, 세 병만 구해 줄래?', '왜냐고? 장사 비밀.'],
    doneSay: ['피오나', '속삭이네. 좋은 물건이야.', '반지 하나 덤으로 줄게.'],
    reward: { gold: 120, items: { ghost_ring: 1 } },
    steps: [
      { text: '유령 정수 모으기', goal: { type: 'collect', target: 'ghost_ess', count: 3 }, nav: { map: 'd3', tile: [20, 10] } },
      { text: '피오나에게 건네자', goal: { type: 'talk', target: 'merchant' }, nav: { map: 'town', tile: [37, 10] } },
    ],
  },
  // 요청 6 그림자 성당 어둠 흐름 — m4 '그림자의 눈' 앞단(성당 정문 봉인 seal: puzzle_cathedral).
  // 어둠(성당 지구) → 마을 조사(장로·피오나) → 빛의 물약 연성 → 정문 서쪽 예배실 화로 셋 → 정문 횃불·던전 조명 → d3 진입.
  // guide: 메인(m4)보다 먼저 추적돼 화살표가 이 흐름을 안내. 구 세이브(d3 이후)는 storyFlow.migrateCathedral이 완료 처리.
  // step.hints = 그 단계를 마쳤을 때 레시피 힌트(storyFlow.planStory → questing.pumpStory)
  // [scenario-writer 검수 대상] offer·say·doneSay·text 문구는 자리표시
  s11: {
    id: 's11', kind: 'sub', guide: true, title: '꺼진 횃불', recLv: [9, 12], giver: 'cauldron', trigger: { type: 'enter', target: 'cathedral' },
    desc: '성당 지구는 한 치 앞도 안 보인다.',
    offer: ['뭉치', '……리나, 거기 있지?', '발밑도 안 보여. 문은 어림도 없고.', '마을로 가자. 장로 할배는 뭔가 알 거야.'],
    doneSay: ['뭉치', '붙었다. 성당 안까지 환해.', '이젠 물약 없이도 돼. ……이 불빛, 낯익어.'],
    reward: { hints: ['light_potion'] },
    steps: [
      { text: '장로에게 꺼진 횃불을 묻자', goal: { type: 'talk', target: 'e' }, nav: { map: 'town', tile: [11, 10] }, hints: ['light_potion'],
        say: ['장로 오르반', '그 녀석 나간 밤에 성당 불도 다 꺼졌다.', '정문 서쪽 그늘에 횃불지기 예배실이 있지.', '물약은 피오나한테 물어라. 난 모르는 일이다.'] },
      { text: '피오나에게 빛의 물약 조합법을 묻자', goal: { type: 'talk', target: 'merchant' }, nav: { map: 'town', tile: [37, 10] }, hints: ['light_potion', 'light_potion'],
        say: ['피오나', '빛 물약? 그 할아버지가 곧잘 끓였지.', '빛버섯에 불씨 가루, 물 한 컵이래.', '꺼진 화로엔 그게 약이래. 난 안 해 봤어.'] },
      { text: '솥에서 빛의 물약을 끓이자', goal: { type: 'brew', target: 'light_potion' }, nav: POT,
        say: ['뭉치', '반짝반짝. 이제 좀 보인다.', '오래는 안 가. 마시면 예배실까지 곧장 가자.'] },
      { text: '정문 서쪽 예배실 화로 셋에 불을 붙이자', goal: { type: 'solve', target: 'cathedral' }, nav: { map: 'cathedral', tile: [27, 52] } },
    ],
  },
};

// 단서 조합 → 숨은 단계 드러내기(네비 점등) + 합쳐진 단서
export const COMBOS = [
  { need: ['forest_stone'], reveal: { quest: 'm2', step: 1 } },
  { need: ['smith_journal', 'lava_map'], reveal: { quest: 'm3', step: 1 }, clue: 'mine_route' },
  { need: ['thor_testimony', 'bell_record'], reveal: { quest: 'm4', step: 0 }, clue: 'cathedral_way' },
];
