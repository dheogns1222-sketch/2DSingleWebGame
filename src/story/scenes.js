// 시네마틱 컷(B안). ui.cinematic 샷 형식 + 일러스트 전 폴백:
//   img: 'cine_<장면>_<n>' (EMBED 키, Task 9에서 생성) · pan: Ken Burns [x%, y%, 배율]
//   bgTile: 일러스트가 없을 때 깔 타일 번호 · sprites[].key: 텍스처 키 (월드가 src로 바꿔 넣는다)
// 줄은 짧게. 설명 대신 장면.

export const INTRO = [
  { img: 'cine_intro_1', pan: { from: [50, 40, 1.15], to: [50, 55, 1] }, dur: 5200, bgTile: 12,
    lines: ['백 년 전, 대연금술사 에버렌.', '그 솥은 마계의 독을 걸러 냈다.'],
    sprites: [{ key: 'npc_elder', x: 40, y: 60, s: 5 }, { key: 'cauldron', x: 58, y: 62, s: 6, anim: 'float' }] },
  { img: 'cine_intro_2', pan: { from: [50, 50, 1], to: [55, 45, 1.2] }, fx: 'red', dur: 5000, bgTile: 6,
    lines: ['어느 밤, 제자가 솥 앞에 섰다.', '걸러 낸 것을 마시려고.'],
    sprites: [{ key: 'cauldron', x: 50, y: 62, s: 8, anim: 'shadow' }] },
  { img: 'cine_intro_3', pan: { from: [50, 60, 1.25], to: [50, 40, 1] }, fx: 'red', dur: 5400, bgTile: 10,
    lines: ['솥이 갈라지고, 셋이 달아났다.', '에버렌은 솥을 재우고 사라졌다.'],
    sprites: [
      { key: 'boss1', x: 26, y: 62, s: 3.2, anim: 'shadow', delay: 0.2 },
      { key: 'boss2', x: 50, y: 64, s: 3.6, anim: 'shadow', delay: 0.8 },
      { key: 'portal', x: 74, y: 60, s: 6, anim: 'shadow', delay: 1.4 }, // 셋째는 형체 없는 연기 (정체는 TRUTH까지 숨김)
    ] },
  { img: 'cine_intro_4', pan: { from: [30, 50, 1.1], to: [70, 50, 1.1] }, fx: 'gray', dur: 5000, bgTile: 0,
    lines: ['백 년 뒤, 변방 마을 에버브루.', '연금술은 금지된 지 오래다.', '결계는 얇아지고, 숲은 썩어 간다.'],
    sprites: [{ key: 'npc_elder', x: 30, y: 62, s: 4 }, { key: 'npc_girl', x: 62, y: 64, s: 4, anim: 'bob' }] },
  { img: 'cine_intro_5', pan: { from: [50, 50, 1], to: [50, 58, 1.15] }, dur: 4800, bgTile: 0,
    lines: ['스승이 남긴 건 낡은 솥 하나.', '그리고 마지막 견습생, 리나.'],
    sprites: [{ key: 'pl_down0', x: 42, y: 62, s: 5, anim: 'bob' }, { key: 'cauldron', x: 58, y: 62, s: 6 }] },
  { img: 'cine_intro_6', pan: { from: [58, 55, 1.2], to: [58, 55, 1.35] }, who: '???', dur: 5200, bgTile: 0,
    lines: ['……어이. 거기 너.', '그래, 너. 솥 말하는 거 처음 봐?', '배고파. 뭐라도 좀 넣어 줘.'],
    sprites: [{ key: 'cauldron', x: 52, y: 60, s: 9, anim: 'float' }] },
];

export const MEMORY_1 = [
  { img: 'cine_memory1_1', pan: { from: [50, 50, 1.3], to: [50, 40, 1.1] }, fx: 'flash', dur: 4400, bgTile: 12,
    lines: ['김 너머로 얼굴 하나.', '희끗한 수염, 그을린 소맷자락.', '김 끝이 잠깐, 검게 흐렸다.'], // 복선 A1 검은 김
    sprites: [{ key: 'npc_elder', x: 50, y: 58, s: 6, anim: 'float' }] },
  { img: 'cine_memory1_2', pan: { from: [45, 45, 1.1], to: [55, 50, 1.2] }, who: '에버렌', dur: 4600, bgTile: 12,
    lines: ['오늘도 잘 걸렀구나, 뭉치야.', '넌 참 착한 그릇이야.'],
    sprites: [{ key: 'npc_elder', x: 40, y: 60, s: 5 }, { key: 'cauldron', x: 60, y: 62, s: 6, anim: 'bob' }] },
  { img: 'cine_memory1_3', pan: { from: [50, 55, 1.2], to: [50, 55, 1] }, who: '뭉치', dur: 4200, bgTile: 0,
    lines: ['……에버렌.', '내 이름, 그 사람이 지어 줬어.'],
    sprites: [{ key: 'cauldron', x: 50, y: 60, s: 8 }] },
];

export const MEMORY_2 = [
  { img: 'cine_memory2_1', pan: { from: [50, 50, 1], to: [50, 50, 1.2] }, fx: 'dark', dur: 4600, bgTile: 12,
    lines: ['밤. 공방엔 등불 하나뿐.', '누군가 솥 앞에 서 있다.', '그 위로 검은 김이 고인다.'], // 복선 A5 검은 김
    sprites: [{ key: 'pl_up0', x: 46, y: 60, s: 5, anim: 'shadow' }, { key: 'cauldron', x: 62, y: 64, s: 6 }] },
  { img: 'cine_memory2_2', pan: { from: [40, 45, 1.2], to: [50, 45, 1.3] }, who: '그림자', fx: 'dark', dur: 4800, bgTile: 12,
    lines: ['선생님은 왜 버리기만 하세요?', '이 힘이면, 아무도 안 죽어요.'],
    sprites: [{ key: 'pl_castup0', x: 50, y: 58, s: 6, anim: 'shadow' }] },
  { img: 'cine_memory2_3', pan: { from: [50, 60, 1.3], to: [50, 50, 1] }, who: '뭉치', fx: 'red', dur: 4400, bgTile: 6,
    lines: ['뜨거워. 안에서 뭐가 깨져.', '걔 손, 따뜻했어. 그래서……', '……몰라. 기억 안 나.'],
    sprites: [{ key: 'cauldron', x: 50, y: 60, s: 8, anim: 'shadow' }] },
];

export const TRUTH = [
  { img: 'cine_truth_1', pan: { from: [50, 40, 1.2], to: [50, 50, 1] }, who: '그림자 사제', fx: 'dark', dur: 5000, bgTile: 10,
    lines: ['그 솥 냄새…… 아직 살아 있었나.', '선생님은 끝내 안 오셨지.'],
    sprites: [{ key: 'boss3', x: 50, y: 58, s: 4 }] },
  { img: 'cine_truth_2', pan: { from: [50, 45, 1], to: [50, 42, 1.35] }, fx: 'gray', dur: 4800, bgTile: 10,
    lines: ['깨진 가면 아래, 앳된 얼굴.', '백 년을 늙지 못한 얼굴.'],
    sprites: [{ key: 'boss3', x: 50, y: 60, s: 4, anim: 'shadow' }] },
  { img: 'cine_truth_3', pan: { from: [50, 55, 1.1], to: [50, 55, 1.3] }, who: '뭉치', dur: 6000, bgTile: 0,
    lines: ['걔가 울면서 부탁했어. 열어 달라고.', '그래서 열어 줬어. 셋이 거기로 나갔어.', '군주들을 풀어 준 건…… 나야.'],
    sprites: [{ key: 'cauldron', x: 50, y: 60, s: 8 }] },
];

// 최종 보스 2페이즈 전환(가열 → 응축) 공명 컷(C) — boss.js fbResonance가 저장당 1회 재생. [scenario-writer 검수 대상]
// 증류체 = 뭉치가 걸러 낸 것의 찌꺼기 → 같은 소리·같은 빛. '원인은 나' 고백은 TRUTH에 남긴다(형태만 공개)
export const RESONANCE = [
  { img: 'cine_resonance_1', pan: { from: [50, 50, 1.25], to: [50, 45, 1.05] }, who: '검은 증류체', fx: 'dark', dur: 3600, bgTile: 10,
    lines: ['……그릇. 돌아와.', '네가 걸러 낸 것. 너와 같은 것.'],
    sprites: [{ key: 'boss_distill_final', x: 62, y: 58, s: 4 }, { key: 'cauldron', x: 34, y: 64, s: 5, anim: 'shadow' }] },
  { img: 'cine_resonance_2', pan: { from: [50, 55, 1], to: [50, 55, 1.3] }, who: '뭉치', fx: 'flash', dur: 4000, bgTile: 10,
    lines: ['저 소리, 내가 끓는 소리야.', '……안 가. 리나 옆에 있을 거야.'],
    sprites: [{ key: 'cauldron', x: 50, y: 60, s: 8, anim: 'bob' }] },
];

// TRUTH 직후 선택지 (Task 7: ui.dialog 선택)
export const ENDING_CHOICE = {
  lead: ['방법은 둘이야.', '날 다시 재우든가.', '남은 찌꺼기를 네가 나눠 지든가.'],
  q: '뭉치를 어떻게 할까?',
  options: [
    { id: 'reseal', label: '다시 재운다 (재봉인)' },
    { id: 'purify', label: '함께 짊어진다 (정화)' },
  ],
};

export const ENDING_RESEAL = [
  { img: 'cine_reseal_1', pan: { from: [50, 50, 1.3], to: [50, 50, 1.05] }, who: '뭉치', fx: 'dark', dur: 5000, bgTile: 0,
    lines: ['졸려. 이번엔 좀 오래 잘게.', '……깨우면 배고프다고 할 거야.'],
    sprites: [{ key: 'cauldron', x: 50, y: 60, s: 8 }] },
  { img: 'cine_reseal_2', pan: { from: [30, 50, 1.1], to: [60, 50, 1.1] }, dur: 4800, bgTile: 0,
    lines: ['에버브루에 봄이 왔다.', '성당 종이 백 년 만에 울렸다.', '광장 한가운데, 식은 솥 하나.'],
    sprites: [{ key: 'npc_girl', x: 36, y: 64, s: 4, anim: 'bob' }, { key: 'cauldron', x: 56, y: 62, s: 6 }] },
  { img: 'cine_reseal_3', pan: { from: [50, 55, 1], to: [50, 55, 1.2] }, dur: 5200, bgTile: 0,
    lines: ['리나는 매일 아침 솥을 닦는다.', '뚜껑은 늘, 조금 열어 둔다.'],
    sprites: [{ key: 'pl_down0', x: 44, y: 62, s: 5 }, { key: 'cauldron', x: 58, y: 62, s: 6 }] },
];

export const ENDING_PURIFY = [
  { img: 'cine_purify_1', pan: { from: [50, 50, 1], to: [50, 55, 1.3] }, fx: 'dark', dur: 5000, bgTile: 12,
    lines: ['리나의 손이 솥 안으로 들어간다.', '검은 것이 손끝을 타고 오른다.'],
    sprites: [{ key: 'pl_castdown0', x: 44, y: 62, s: 5 }, { key: 'cauldron', x: 58, y: 62, s: 6, anim: 'shadow' }] },
  { img: 'cine_purify_2', pan: { from: [55, 50, 1.2], to: [50, 50, 1] }, who: '뭉치', fx: 'flash', dur: 4800, bgTile: 0,
    lines: ['야, 손! 손 시커메졌잖아!', '……고마워. 진짜로.'],
    sprites: [{ key: 'cauldron', x: 50, y: 60, s: 8, anim: 'bob' }] },
  { img: 'cine_purify_3', pan: { from: [30, 50, 1.1], to: [60, 50, 1.1] }, dur: 5200, bgTile: 0,
    lines: ['성당 종이 다시 울렸다.', '리나는 장갑을 벗지 않는다.', '솥은 여전히 시끄럽다.'],
    sprites: [{ key: 'pl_down0', x: 44, y: 62, s: 5 }, { key: 'cauldron', x: 58, y: 62, s: 6, anim: 'float' }] },
];

// 마을 복구 투자 분기: 성당 종을 이미 고쳤으면(flags.invest_3) 엔딩의 종 줄을 바꾼다. [컷 번호, 줄 번호, 대체 줄]
export const SCENE_VARIANTS = {
  invest_3: { ENDING_RESEAL: [1, 1, '성당 종이 날마다 정오를 친다.'], ENDING_PURIFY: [2, 0, '종소리에 고개 드는 사람은 이제 없다.'] },
};
/** 플래그에 맞춘 컷 목록(원본은 그대로 두고 복사본을 돌려준다) */
export function sceneFor(id, shots, flags = {}) {
  let out = shots;
  for (const [flag, map] of Object.entries(SCENE_VARIANTS)) {
    const v = flags[flag] && map[id];
    if (!v) continue;
    const [si, li, line] = v;
    out = out.map((sh, i) => (i === si ? { ...sh, lines: sh.lines.map((l, j) => (j === li ? line : l)) } : sh));
  }
  return out;
}

// 엔딩 화면 문구 (ui.ending). last = 엔딩 컷의 마지막 줄 (단일 출처)
const lastLine = (shots) => shots.at(-1).lines.at(-1);
export const ENDINGS = {
  reseal: { title: '엔딩 · 재봉인', sub: '뭉치는 다시 잠들었다', last: lastLine(ENDING_RESEAL), scene: 'ENDING_RESEAL' },
  purify: { title: '엔딩 · 정화', sub: '찌꺼기를 함께 짊어졌다', last: lastLine(ENDING_PURIFY), scene: 'ENDING_PURIFY' },
};

export const SCENES = { INTRO, MEMORY_1, MEMORY_2, TRUTH, RESONANCE, ENDING_RESEAL, ENDING_PURIFY };

// Task 9 VARCO 프롬프트 조각 (공통 화풍 문구는 컨트롤러가 붙인다)
export const CINE_PROMPTS = {
  cine_intro_1: 'old bearded alchemist in a stone workshop, large bronze cauldron glowing teal, purple mist being drawn into it, candlelight',
  cine_intro_2: 'young apprentice silhouette leaning over a cracked cauldron at night, black smoke rising, red glow from inside, forbidden ritual',
  cine_intro_3: 'cauldron splitting open, three dark shapes escaping: a giant mushroom lord, a lava golem, and a shapeless mass of black smoke, red sky',
  cine_intro_4: 'small fantasy village at dusk a century later, wooden fence, faded protective barrier shimmering, rotting forest beyond',
  cine_intro_5: 'young girl apprentice alchemist with satchel standing beside an old dented cauldron in a village square, morning light',
  cine_intro_6: 'close-up of an old cauldron with two faint glowing eyes in the steam, girl leaning in surprised, playful mood',
  cine_memory1_1: 'kind old alchemist face seen through warm steam, white beard, soot-stained sleeves, soft golden memory haze',
  cine_memory1_2: 'old alchemist patting a glowing cauldron fondly in a cozy workshop, shelves of bottles, warm lamplight',
  cine_memory1_3: 'old cauldron alone in a moonlit village square, faint teal glow, quiet nostalgic mood',
  cine_memory2_1: 'dark workshop at night, single oil lamp, slim young apprentice seen from behind before a cauldron, plain work clothes, long shadow on the wall',
  cine_memory2_2: 'silhouette of a young apprentice in tears pressing both hands on a cauldron, face hidden in shadow, no mask, no robe, red rim light',
  cine_memory2_3: 'cauldron lid opening from inside, cracks of red light spreading, three streams of black smoke pouring out, small warm handprint on the rim',
  cine_truth_1: 'shadow priest in a ruined dark cathedral kneeling, cracked mask, stopped church bell above, cold purple light',
  cine_truth_2: 'broken mask on the floor, young gaunt face of the priest revealed, tired eyes, dust in a beam of light',
  cine_truth_3: 'girl apprentice kneeling beside the old cauldron in the village square at night, cauldron dim and sorrowful',
  cine_resonance_1: 'black distilled mass shaped like a flask with a cauldron lid and ear handles, teal glow in its core, pulling a small old cauldron toward it with a teal thread, dark distillery',
  cine_resonance_2: 'small old cauldron and a huge black flask-shaped creature glowing the same teal light in resonance, girl apprentice holding the cauldron back, steam',
  cine_reseal_1: 'cauldron lid slowly closing, steam fading, teal glow dimming, girl hand resting on the lid',
  cine_reseal_2: 'village square in spring, blossoms, distant cathedral bell swinging, a cold quiet cauldron in the center',
  cine_reseal_3: 'girl polishing the old cauldron at dawn, lid left slightly open, gentle hopeful mood',
  cine_purify_1: 'girl plunging her hand into a glowing cauldron, black ink-like corruption crawling up her fingers, teal light',
  cine_purify_2: 'cauldron bursting with bright teal light, girl wincing with blackened hand, cauldron looking alarmed and grateful',
  cine_purify_3: 'reopened alchemy shop in the village, distant cathedral bell ringing, girl wearing a glove at the counter, lively cauldron steaming beside her',
};
