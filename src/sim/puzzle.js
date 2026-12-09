// 던전 퍼즐 순수 규칙·힌트 데이터 (Phaser 없음 → tests/puzzle.test.mjs)
// 원칙(docs/review/2026-12-07_기획논의안.md §2): 서사 힌트 → 상징 오브젝트 → 해석. 숫자 배열·"N번째" 문구 금지.
// 난이도(사용자 결정 2): 아직 어렵지 않게 — 힌트 단어와 상징이 1:1, 힌트만 읽으면 순서가 바로 떠오르는 수준.
// [scenario-writer 검수 대상] 아래 sign·hint·symbols(name·word·desc) 문구는 전부 자리표시
//
// 맵 'X' 칸은 왼→오(같은 줄) 순서로 slots[i] 상징이 놓인다. order 는 상징 id 순서(정답).
// fx: 맞았을 때 이펙트(기본 bloom = 피어나는 풀꽃). tex: 기존 텍스처 키. size<1 이면 World가 원본을 정수 픽셀로 줄인 파생 텍스처를 만든다(sealdevice.js symbolTex).

export const SEQ_PUZZLES = {
  d1: {
    noun: '꽃',
    sign: { idx: 0, title: '이끼 낀 비석', lines: ['"꽃은 하루를 따라 핀다."', '"새벽엔 붉게, 한낮엔 노랗게, 밤엔 푸르게."'] },
    hint: '새벽, 한낮, 밤. 하루가 흐르는 대로 꽃을 피우자.',
    symbols: {
      dawn: { name: '붉은 꽃', word: '새벽', tex: 'flower0', desc: '새벽하늘처럼 붉다. 이슬이 아직 맺혀 있다.', bloom: ['#7b241c', '#e74c3c', '#fdebd0'] },
      noon: { name: '노란 꽃', word: '한낮', tex: 'flower1', desc: '한낮 볕을 머금은 듯 샛노랗다.', bloom: ['#7d6608', '#f7dc6f', '#fffde7'] },
      night: { name: '푸른 꽃', word: '밤', tex: 'flower2', desc: '밤하늘 빛이다. 달 없는 밤에만 핀다던가.', bloom: ['#1b2631', '#5dade2', '#eaf2f8'] },
    },
    slots: ['noon', 'night', 'dawn'],
    order: ['dawn', 'noon', 'night'],
  },
  d1b: {
    noun: '버섯',
    sign: { idx: 0, title: '포자 버섯 비문', lines: ['"가장 작은 것이 먼저 숨 쉰다."', '"작은 숨, 중간 숨, 큰 숨. 숨이 차오르는 대로."'] },
    hint: '작은 숨에서 큰 숨으로. 작은 버섯부터 숨을 틔우자.',
    symbols: {
      small: { name: '작은 포자 버섯', word: '작은 숨', tex: 'pf_glowmush', size: 0.5, desc: '손톱만 하다. 숨이 가늘고 빠르다.', bloom: ['#1b4f72', '#5dade2', '#d6eaf8'] },
      mid: { name: '중간 포자 버섯', word: '중간 숨', tex: 'pf_glowmush', size: 0.75, desc: '주먹만 하다. 숨 쉴 때마다 포자가 조금 샌다.', bloom: ['#1b4f72', '#5dade2', '#d6eaf8'] },
      large: { name: '큰 포자 버섯', word: '큰 숨', tex: 'pf_glowmush', size: 1, desc: '무릎까지 온다. 큰 숨을 느리게 쉰다.', bloom: ['#1b4f72', '#5dade2', '#d6eaf8'] },
    },
    slots: ['large', 'small', 'mid'],
    order: ['small', 'mid', 'large'],
  },
  d3b: {
    noun: '종',
    fx: 'collect', // 꽃이 피는 bloom 대신 반짝임
    sign: { idx: 0, title: '종지기의 성가', lines: ['"종은 몸집대로 운다. 클수록 낮게."', '"가장 낮게, 낮게, 높게, 가장 높이 오르는 노래."'] },
    hint: '큰 종이 낮게 운다. 가장 큰 종부터 작아지는 대로.',
    symbols: {
      xl: { name: '가장 큰 종', word: '가장 낮게', tex: 'pc_bell', size: 1, desc: '몸집이 제일 크다. 가장 낮게 웅웅 울 것 같다.', bloom: ['#5d6d7e', '#d6eaf8', '#ffffff'] },
      l: { name: '큰 종', word: '낮게', tex: 'pc_bell', size: 0.8, desc: '제법 크다. 낮고 묵직하게 울겠다.', bloom: ['#5d6d7e', '#d6eaf8', '#ffffff'] },
      m: { name: '작은 종', word: '높게', tex: 'pc_bell', size: 0.65, desc: '작다. 높고 맑게 울 것 같다.', bloom: ['#5d6d7e', '#d6eaf8', '#ffffff'] },
      s: { name: '가장 작은 종', word: '가장 높이', tex: 'pc_bell', size: 0.5, desc: '손바닥만 하다. 가장 높이 짤랑일 것 같다.', bloom: ['#5d6d7e', '#d6eaf8', '#ffffff'] },
    },
    slots: ['m', 'xl', 's', 'l'],
    order: ['xl', 'l', 'm', 's'],
  },
  distillery: {
    noun: '그릇',
    fx: 'collect',
    sign: { idx: 0, title: '에버렌의 마지막 메모', lines: ['"숨, 심장, 눈. 그리고 그릇."', '"그릇은 비워 두어야 담을 수 있다."'] },
    hint: '숨, 심장, 눈, 그리고 그릇. 에버렌이 적은 그대로.',
    symbols: {
      breath: { name: '포자 핵 단지', word: '숨', tex: 'icon_spore_core', desc: '포자 군주의 숨이 갇혀 있다. 부풀었다 꺼진다.', bloom: ['#4a235a', '#bb8fce', '#f5eef8'] },
      heart: { name: '용암 심장 도가니', word: '심장', tex: 'icon_lava_heart', desc: '용암 골렘의 심장. 쿵, 쿵 뛰는 소리가 난다.', bloom: ['#6e2c00', '#f39c12', '#fdebd0'] },
      eye: { name: '그림자 수정', word: '눈', tex: 'icon_shadow_gem', desc: '그림자 사제의 눈. 들여다보면 마주 본다.', bloom: ['#1b2631', '#8e44ad', '#ebdef0'] },
      vessel: { name: '빈 솥', word: '그릇', tex: 'cauldron', desc: '텅 빈 그릇. 뭉치가 괜히 헛기침을 한다.', bloom: ['#0e6251', '#2ad4c0', '#e8f8f5'] },
    },
    slots: ['eye', 'vessel', 'breath', 'heart'],
    order: ['breath', 'heart', 'eye', 'vessel'],
  },
};

export const seqOf = (mapId) => SEQ_PUZZLES[mapId] || null;

/** slot i 에 놓일 상징 객체(id 포함) */
export const slotSymbol = (def, i) => (def && def.slots[i] ? { id: def.slots[i], ...def.symbols[def.slots[i]] } : null);

/** 정답 순서를 slot 인덱스 배열로 (내부 판정용 — 화면에는 절대 노출하지 않는다) */
export const orderSlots = (def) => def.order.map((id) => def.slots.indexOf(id));

/** 퍼즐 표지판 덮어쓰기: [title, ...lines] 또는 null */
export function puzzleSign(mapId, idx) {
  const d = seqOf(mapId);
  return d && d.sign && d.sign.idx === idx ? [d.sign.title, ...d.sign.lines] : null;
}

/** 봉인문·2번째 실패 안내. 서사 힌트가 있으면 그것을, 없으면 맵 puzzle.hint */
export const puzzleHint = (mapId, M) => seqOf(mapId)?.hint || M?.puzzle?.hint || '봉인문이 굳게 닫혀 있다.';

/**
 * 순서 퍼즐 한 번 누르기. seq = 지금까지 맞힌 slot 배열(불변으로 다룬다)
 * → { seq, result: 'already'|'right'|'done'|'wrong', n, total, sym }
 */
export function stepSeq(seq, def, slot) {
  const ord = orderSlots(def), total = ord.length, sym = slotSymbol(def, slot);
  if (seq.includes(slot)) return { seq, result: 'already', n: seq.length, total, sym };
  if (ord[seq.length] === slot) {
    const next = [...seq, slot];
    return { seq: next, result: next.length === total ? 'done' : 'right', n: next.length, total, sym };
  }
  return { seq: [], result: 'wrong', n: 0, total, sym };
}

/** 3번째 실패 이후 뭉치 귀띔: 첫 상징을 힌트 단어로 짚는다(위치·숫자 대신) */
export function nudgeLines(def) {
  const first = def.symbols[def.order[0]];
  return ['잠깐잠깐, 비문 다시 봐.', `시작은 '${first.word}'. ${first.name}부터 해 봐.`];
}

// ── 봉인 문장 장치(연동 장치 A + 마지막 단계 카메라 B) 상태 ──
/** 퍼즐 종류별 장치 칸 수. X 파츠 수 / rock 1 / 그 외(torches 등 보스문 없음) 0 = 장치 없음 */
export function sealTotal(pz, parts) {
  if (!pz) return 0;
  if (pz.type === 'flowers' || pz.type === 'crystals') return parts;
  if (pz.type === 'rock') return 1;
  return 0;
}

export const sealInit = (total, solved = false) => ({ total, lit: solved ? total : 0, done: !!solved });

/**
 * 진행 이벤트 → 장치 상태. ev: { type: 'progress', n } | { type: 'reset' } | { type: 'solve' }
 * 반환 fx: 'light'(한 칸 점등) | 'off'(문장 꺼짐) | 'final'(마지막 칸 → 카메라·해금) | null
 */
export function sealReduce(st, ev) {
  if (st.done) return { st, fx: null };
  if (ev.type === 'reset') return { st: { ...st, lit: 0 }, fx: st.lit > 0 ? 'off' : null };
  const lit = ev.type === 'solve' ? st.total : Math.min(st.total, Math.max(0, ev.n | 0));
  if (lit >= st.total) return { st: { ...st, lit: st.total, done: true }, fx: 'final' };
  if (lit === st.lit) return { st, fx: null };
  return { st: { ...st, lit }, fx: lit > st.lit ? 'light' : 'off' };
}

/** 장치 칸 점등 배열(그리기용) */
export const sealCells = (st) => Array.from({ length: st.total }, (_, i) => i < st.lit);

/** 마지막 단계 카메라 연출 타이밍(ms). pan = 보스방 문으로 0.8초 → show 뒤 문 해금 → hold 뒤 복귀(back) */
export const SEAL_CAM = { pan: 800, show: 450, hold: 1250, back: 600 };
