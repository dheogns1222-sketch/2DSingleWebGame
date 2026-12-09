/* 제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자
 * 매칭 규칙 이식: app/library_viewer.py(query_terms·_score_fields·find_skills·find_patterns), app/game_atlas.py(_atlas_terms·_scene_hits·score_cards·ask).
 * 상수표({"CONCEPTS":[["입체","3d","삼차원","voxel","복셀","스태킹","stacking","슬라이스","턴테이블","회전","돌려"],["도트","픽셀","pixel","sprite","스프라이트","8bit","16bit"],["문서","docx","워드","word","보고서","리포트","report"],["피피티","ppt","pptx","슬라이드","발표","프레젠테이션","deck"],["엑셀","xlsx","스프레드시트","spreadsheet","표계산"],["pdf","피디에프","변환"],["디자인","ui","ux","화면","레이아웃","인터페이스","프런트","frontend"],["슬롭","slop","ai티","기계적","획일","템플릿같","밋밋"],["글쓰기","문장","번역체","윤문","교정","다듬","한국어","humanizer","휴머나이저","자연스럽"],["소리","사운드","오디오","audio","bgm","효과음","음악","믹스","라우드니스"],["영상","video","동영상","모션","애니메이션","렌더","자막","캡션"],["게임","game","godot","고도","unity","유니티","전투","밸런스","레벨"],["이미지","그림","일러스트","comfyui","컴피","생성","스타일","화풍","프롬프트","stable"],["마스코트","캐릭터","로고","심볼","아이콘","ip","mascot"],["라이선스","license","저작권","법무","약관","개인정보","컴플라이언스"],["검수","qa","테스트","검증","리뷰","review","점검"],["인수인계","핸드오프","handoff","이어받","넘겨"],["토큰","token","압축","절약","간결","caveman","카브맨"],["캐묻","grill","그릴","인터뷰","질문","가정","압박"],["조사","리서치","research","논문","검색","찾아봐","search"],["모델링","블렌더","blender","glb","obj","stl","소품","forma"],["코드","코딩","리팩토링","버그","디버그","debug","개발"],["피드","랭킹","정렬","노출","feed","순서"],["가드레일","안전","위험","승인","신뢰","guardrail","에스컬레이션"],["사실","팩트","fact","출처","근거","확인"],["협업","스쿼드","에이전트","agent","위임","병렬"],["차트","그래프","시각화","dataviz","대시보드","플롯"],["보안","취약점","침투","security","해킹","사이버"],["크롤링","스크래핑","크롤러","수집","crawl","긁어"],["회의","결정","협상","설득","조율","이견"],["개인정보","약관","pipa","처리방침","프라이버시"],["기획","개요","뼈대","아이디어","발상"]],"STOP":["a","and","can","do","for","how","i","is","it","make","me","my","of","the","to","want","with","같은","관련","그거","기능","대한","만들","만들고","만들어","만들어줘","방법","수있","스킬","싶다","싶어","싶어요","싶은","알려","알려줘","어떻게","에서","원해","위한","으로","이거","있는","저거","좀","필요","하고","하고싶","하는","하려","해주","해주세요","해줘"],"JOSA":["으로","에서","에게","까지","부터","처럼","이랑","하고","을","를","이","가","은","는","로","에","의","과","와","도","만","랑"],"ATLAS_CONCEPTS":[["묵직","타격감","손맛","무겁","타격","때릴","때리","공격","적중"],["번쩍","하얗게","깜빡","플래시","섬광"],["흔들","흔들림","진동","쉐이크","shake"],["죽어요","순삭","연속","무적","연타","순식간"],["점프","뛰","씹히","씹힘","입력","선입력"],["밋밋","빨라","잔상","속도감"],["보상","코인","동전","재화","먹을","획득","줍"],["레벨업","레벨","성장","허전"],["상자","열 때","두근","보물","뽑기"],["숫자","튀어","데미지","피해","뜨는"],["방패","막았","막힌","막기","방어","가드"],["체력","hp","게이지","체력바"],["맞을","맞으면","맞는","맞았","맞아","맞고","아프","얻어맞","피격","타격"],["죽는","죽을","죽으면","죽음","죽어","쓰러","처치","사망","사라지"],["불이나","불에","독에","독이","걸린","중독","화상","상태이상","얼어","빙결"],["딱딱","뻣뻣","경직","부드럽","탄력","쫀득","유연","움직임","애니메이션","관성","가감속","예비동작"],["걸을","걸어","걷는","걷기","발걸음","살아 있"],["화려","심심","밋밋","허전","약해","약한","임팩트","박력"],["정신없","과해","과하","너무 많","어지럽","복잡"],["번져","깨져","흐릿","뭉개","화질","해상도"]],"ATLAS_STOP":["건지","게임","느낌","만들","만들고","모르겠다는","모르겠대요","뭐라고","보여요","보이고","보이려면","부르죠","비슷해","싶어요","안나요","않아요","어떻게","없어요","연출","이랑","있게","캐릭터","피드백","하고","하죠","효과"],"SCENE_NOISE":["때","만들기","에셋","제작","할"],"SUCCESSOR_MARGIN":0.5})는 빌드 때 Python 모듈에서 그대로 뽑아 넣는다(이중 관리 금지). */
(function (root) {
  "use strict";
  var C = {"CONCEPTS":[["입체","3d","삼차원","voxel","복셀","스태킹","stacking","슬라이스","턴테이블","회전","돌려"],["도트","픽셀","pixel","sprite","스프라이트","8bit","16bit"],["문서","docx","워드","word","보고서","리포트","report"],["피피티","ppt","pptx","슬라이드","발표","프레젠테이션","deck"],["엑셀","xlsx","스프레드시트","spreadsheet","표계산"],["pdf","피디에프","변환"],["디자인","ui","ux","화면","레이아웃","인터페이스","프런트","frontend"],["슬롭","slop","ai티","기계적","획일","템플릿같","밋밋"],["글쓰기","문장","번역체","윤문","교정","다듬","한국어","humanizer","휴머나이저","자연스럽"],["소리","사운드","오디오","audio","bgm","효과음","음악","믹스","라우드니스"],["영상","video","동영상","모션","애니메이션","렌더","자막","캡션"],["게임","game","godot","고도","unity","유니티","전투","밸런스","레벨"],["이미지","그림","일러스트","comfyui","컴피","생성","스타일","화풍","프롬프트","stable"],["마스코트","캐릭터","로고","심볼","아이콘","ip","mascot"],["라이선스","license","저작권","법무","약관","개인정보","컴플라이언스"],["검수","qa","테스트","검증","리뷰","review","점검"],["인수인계","핸드오프","handoff","이어받","넘겨"],["토큰","token","압축","절약","간결","caveman","카브맨"],["캐묻","grill","그릴","인터뷰","질문","가정","압박"],["조사","리서치","research","논문","검색","찾아봐","search"],["모델링","블렌더","blender","glb","obj","stl","소품","forma"],["코드","코딩","리팩토링","버그","디버그","debug","개발"],["피드","랭킹","정렬","노출","feed","순서"],["가드레일","안전","위험","승인","신뢰","guardrail","에스컬레이션"],["사실","팩트","fact","출처","근거","확인"],["협업","스쿼드","에이전트","agent","위임","병렬"],["차트","그래프","시각화","dataviz","대시보드","플롯"],["보안","취약점","침투","security","해킹","사이버"],["크롤링","스크래핑","크롤러","수집","crawl","긁어"],["회의","결정","협상","설득","조율","이견"],["개인정보","약관","pipa","처리방침","프라이버시"],["기획","개요","뼈대","아이디어","발상"]],"STOP":["a","and","can","do","for","how","i","is","it","make","me","my","of","the","to","want","with","같은","관련","그거","기능","대한","만들","만들고","만들어","만들어줘","방법","수있","스킬","싶다","싶어","싶어요","싶은","알려","알려줘","어떻게","에서","원해","위한","으로","이거","있는","저거","좀","필요","하고","하고싶","하는","하려","해주","해주세요","해줘"],"JOSA":["으로","에서","에게","까지","부터","처럼","이랑","하고","을","를","이","가","은","는","로","에","의","과","와","도","만","랑"],"ATLAS_CONCEPTS":[["묵직","타격감","손맛","무겁","타격","때릴","때리","공격","적중"],["번쩍","하얗게","깜빡","플래시","섬광"],["흔들","흔들림","진동","쉐이크","shake"],["죽어요","순삭","연속","무적","연타","순식간"],["점프","뛰","씹히","씹힘","입력","선입력"],["밋밋","빨라","잔상","속도감"],["보상","코인","동전","재화","먹을","획득","줍"],["레벨업","레벨","성장","허전"],["상자","열 때","두근","보물","뽑기"],["숫자","튀어","데미지","피해","뜨는"],["방패","막았","막힌","막기","방어","가드"],["체력","hp","게이지","체력바"],["맞을","맞으면","맞는","맞았","맞아","맞고","아프","얻어맞","피격","타격"],["죽는","죽을","죽으면","죽음","죽어","쓰러","처치","사망","사라지"],["불이나","불에","독에","독이","걸린","중독","화상","상태이상","얼어","빙결"],["딱딱","뻣뻣","경직","부드럽","탄력","쫀득","유연","움직임","애니메이션","관성","가감속","예비동작"],["걸을","걸어","걷는","걷기","발걸음","살아 있"],["화려","심심","밋밋","허전","약해","약한","임팩트","박력"],["정신없","과해","과하","너무 많","어지럽","복잡"],["번져","깨져","흐릿","뭉개","화질","해상도"]],"ATLAS_STOP":["건지","게임","느낌","만들","만들고","모르겠다는","모르겠대요","뭐라고","보여요","보이고","보이려면","부르죠","비슷해","싶어요","안나요","않아요","어떻게","없어요","연출","이랑","있게","캐릭터","피드백","하고","하죠","효과"],"SCENE_NOISE":["때","만들기","에셋","제작","할"],"SUCCESSOR_MARGIN":0.5};
  var STOP = new Set(C.STOP), JOSA = C.JOSA, ASTOP = new Set(C.ATLAS_STOP), SNOISE = new Set(C.SCENE_NOISE);
  var WORD_RE = /[0-9A-Za-z가-힣_]+/g, HANGUL = /[가-힣]/, WS = /\s+/g;
  var MARGIN = C.SUCCESSOR_MARGIN;

  function round2(x) { return Number(x.toFixed(2)); }       // Python round(x, 2)와 같은 자리 맞춤
  function s_(v) { return String(v || "").trim(); }          // game_atlas._s
  function list_(v) { return Array.isArray(v) ? v.map(function (x) { return String(x).trim(); }).filter(Boolean) : []; }

  function stripJosa(w) {
    if (!HANGUL.test(w) || w.length < 3) return w;
    for (var i = 0; i < JOSA.length; i++) { var j = JOSA[i]; if (w.endsWith(j) && w.length - j.length >= 2) return w.slice(0, -j.length); }
    return w;
  }
  function words(q) { return (String(q || "").toLowerCase().match(WORD_RE)) || []; }

  /* 질문 → [[검색어, 가중치]] (삽입 순서 유지) */
  function queryTerms(q) {
    var base = [];
    words(q).forEach(function (w) { w = stripJosa(w); if (w.length >= 2 && !STOP.has(w)) base.push(w); });
    var terms = new Map();
    base.forEach(function (w) { terms.set(w, 1.0); });
    base.forEach(function (w) {
      C.CONCEPTS.forEach(function (grp) {
        var hit = grp.some(function (g) { return w === g || (w.length >= 2 && (g.indexOf(w) >= 0 || w.indexOf(g) >= 0) && g.length >= 2); });
        if (hit) grp.forEach(function (g) { g = g.toLowerCase(); if (!terms.has(g)) terms.set(g, 0.7); });
      });
    });
    return Array.from(terms.entries());
  }

  function bigrams(w) { var s = new Set(); if (w.length >= 3) for (var i = 0; i < w.length - 1; i++) s.add(w.substr(i, 2)); return s; }

  /* fields = [[라벨, 소문자 본문, 가중치]] → [점수, 맞은 곳 라벨들] */
  function scoreFields(terms, fields) {
    var score = 0, where = [];
    fields.forEach(function (f) {
      var label = f[0], text = f[1], wgt = f[2];
      if (!text) return;
      var hit = 0;
      terms.forEach(function (tt) {
        var t = tt[0], tw = tt[1];
        if (text.indexOf(t) >= 0) hit += tw;
        else {
          var bg = bigrams(t);
          if (bg.size) { var n = 0; bg.forEach(function (b) { if (text.indexOf(b) >= 0) n++; }); if (n / bg.size >= 0.75) hit += tw * 0.4; }
        }
      });
      if (hit > 0) { score += wgt * Math.min(hit, 3.0); if (where.indexOf(label) < 0) where.push(label); }
    });
    return [score, where];
  }

  /* ---------------- 아틀라스 ---------------- */
  function atlasTerms(q) {
    var qc = String(q || "");
    C.ATLAS_STOP.slice().sort(function (a, b) { return b.length - a.length || (a < b ? -1 : a > b ? 1 : 0); }).forEach(function (w) { qc = qc.split(w).join(" "); });
    var terms = new Map();
    queryTerms(qc).forEach(function (p) { if (!ASTOP.has(p[0])) terms.set(p[0], p[1]); });
    var qn = String(q || "").toLowerCase().replace(WS, "");
    C.ATLAS_CONCEPTS.forEach(function (grp) {
      if (grp.some(function (g) { return qn.indexOf(g.split(" ").join("")) >= 0; }))
        grp.forEach(function (g) { var k = g.toLowerCase().split(" ").join(""); if (!terms.has(k)) terms.set(k, 0.5); });
    });
    return Array.from(terms.entries());
  }
  function sceneTokens(name) { return name.split(/[·\s]+/).filter(function (t) { return t.length >= 2 && !SNOISE.has(t); }); }

  function sceneHits(atlas, q, termKeys) {
    var qn = String(q || "").toLowerCase().replace(WS, ""), hit = {};
    (atlas.scenes || []).forEach(function (sc) {
      var name = s_(sc.name), frac = 0;
      var names = [name].concat(list_(sc.aliases));
      if (names.some(function (n) { return n && n.toLowerCase().replace(WS, "") && qn.indexOf(n.toLowerCase().replace(WS, "")) >= 0; })) frac = 1.0;
      else {
        var toks = sceneTokens(name);
        if (toks.length) frac = toks.filter(function (t) { return qn.indexOf(t) >= 0 || termKeys.has(t); }).length / toks.length;
      }
      if (frac > 0) list_(sc.cardIds).forEach(function (cid) { if (!(cid in hit) || hit[cid][1] < frac) hit[cid] = [name, frac]; });
    });
    return hit;
  }

  function cardFields(c) {
    if (c.__f) return c.__f;
    var variants = (c.variants || []).map(function (v) { return s_(v && typeof v === "object" ? v.name : v); }).join(" ");
    return (c.__f = [
      ["이름", [s_(c.id), s_(c.nameKo), s_(c.nameEn)].join(" ").toLowerCase(), 6.0],
      ["별칭", list_(c.aliases).join(" ").toLowerCase(), 6.0],
      ["변형", variants.toLowerCase(), 3.0],
      ["한 줄 설명", s_(c.oneLine).toLowerCase(), 3.5],
      ["장면", list_(c.scenes).join(" ").toLowerCase(), 4.0],
      ["언제 쓰나", s_(c.whenToUse).toLowerCase(), 2.5],
      ["설명", s_(c.what).toLowerCase(), 1.5],
      ["팁", (s_(c.beginnerTip) + " " + s_(c.pitfalls)).toLowerCase(), 1.0],
      ["분류", (s_(c.category) + " " + list_(c.tags).join(" ")).toLowerCase(), 1.5]
    ]);
  }

  function scoreCards(atlas, q) {
    var terms = atlasTerms(q);
    if (!terms.length) return [];
    var keys = new Set(terms.map(function (t) { return t[0]; }));
    var scene = sceneHits(atlas, q, keys), out = [];
    (atlas.cards || []).forEach(function (c) {
      if (!c || !c.id) return;
      var r = scoreFields(terms, cardFields(c)), s = r[0], where = r[1].slice();
      if (c.id in scene) { s += 5.0 * scene[c.id][1]; if (where.indexOf("장면") < 0) where.push("장면"); }
      if (s <= 0) return;
      out.push({ id: c.id, score: round2(s), matchedOn: where, scene: (scene[c.id] || ["", 0])[0] });
    });
    out.sort(function (a, b) { return b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return out;
  }

  /* 질문 도우미: 상위 3개 중 1위×0.45 이상만 */
  function ask(atlas, q) {
    q = String(q || "").trim();
    if (!q) return { q: q, found: false, picks: [] };
    var ranked = scoreCards(atlas, q);
    if (!ranked.length) return { q: q, found: false, picks: [] };
    var top = ranked[0].score;
    return { q: q, found: true, picks: ranked.slice(0, 3).filter(function (r) { return r.score >= top * 0.45; }) };
  }

  /* ---------------- 스킬 ---------------- */
  /* catalog v2 항목 → 점수 계산용 카드. capabilities는 문자열 또는 {name,desc} 모두 받는다. */
  function adaptEntry(e) {
    var caps = (e.capabilities || []).map(function (x) { return typeof x === "string" ? { name: x, desc: "" } : { name: s_(x.name), desc: s_(x.desc) }; });
    return {
      id: e.id, name: s_(e.name), nameKo: s_(e.nameKo), aliases: list_(e.aliases), capabilities: caps,
      capabilitiesSource: caps.length ? "ledger" : "none",
      purpose: s_(e.summary), tags: list_(e.tags), whenToUse: list_(e.triggers), description: s_(e.description),
      succeededBy: list_(e.succeededBy), origin: e.origin || "", entry: e
    };
  }
  function applySuccession(out, cards) {
    var by = {}; out.forEach(function (r) { by[r.id] = r; });
    var succ = {}; cards.forEach(function (c) { if (c.succeededBy && c.succeededBy.length) succ[c.id] = c.succeededBy; });
    for (var k = 0; k < 3; k++) {
      var moved = false;
      Object.keys(succ).forEach(function (oid) {
        var o = by[oid]; if (!o) return;
        succ[oid].forEach(function (sid) {
          var s = by[sid];
          if (s && s.score < o.score + MARGIN) { s.score = round2(o.score + MARGIN); if (s.matchedOn.indexOf("후계") < 0) s.matchedOn.push("후계"); moved = true; }
        });
      });
      if (!moved) break;
    }
  }
  function skillFields(c) {
    if (c.__f) return c.__f;
    var capNames = c.capabilitiesSource !== "skillmd" ? c.capabilities.map(function (x) { return x.name; }).join(" ").toLowerCase() : "";
    return (c.__f = [
      ["이름", [c.id, c.name, c.nameKo].join(" ").toLowerCase(), 6.0],
      ["별칭", c.aliases.join(" ").toLowerCase(), 6.0],
      ["기능 이름", capNames, 4.0],
      ["한줄 요약", c.purpose.toLowerCase(), 3.0],
      ["태그", c.tags.join(" ").toLowerCase(), 3.0],
      ["이럴 때", c.whenToUse.join(" ").toLowerCase(), 2.5],
      ["설명", c.description.toLowerCase(), 1.5]
    ]);
  }
  function findSkills(cards, q, limit) {
    limit = limit || 8;
    var terms = queryTerms(q);
    if (!terms.length) return [];
    var qWords = new Set(terms.filter(function (t) { return t[1] >= 1.0; }).map(function (t) { return t[0]; }));
    var out = [];
    cards.forEach(function (c) {
      var r = scoreFields(terms, skillFields(c)), s = r[0], where = r[1].slice();
      if (s <= 0) return;
      for (var i = 0; i < c.aliases.length; i++) {
        var aw = words(c.aliases[i]).map(stripJosa).filter(function (w) { return w.length >= 2 && !STOP.has(w); });
        if (aw.length >= 2 && aw.every(function (w) { return qWords.has(w); })) {
          s += Math.min(8.0 * aw.length, 24.0);
          if (where.indexOf("별칭") < 0) where.push("별칭");
          break;
        }
      }
      var feature = "";
      if (c.capabilitiesSource === "ledger" || c.capabilitiesSource === "pack") {
        var best = 0;
        c.capabilities.forEach(function (cap) {
          var cs = scoreFields(terms, [["n", cap.name.toLowerCase(), 3.0], ["d", cap.desc.toLowerCase(), 1.0]])[0];
          if (cs > best) { best = cs; feature = cap.name; }
        });
      }
      out.push({ id: c.id, score: round2(s), matchedOn: where, feature: feature, card: c });
    });
    applySuccession(out, cards);
    out.sort(function (a, b) { return b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return out.slice(0, limit);
  }

  /* ---------------- UI 패턴 ---------------- */
  function findPatterns(patterns, groups, q, limit) {
    limit = limit || 8;
    var terms = queryTerms(q);
    if (!terms.length) return [];
    var gname = {}; (groups || []).forEach(function (g) { gname[g.key] = g.name || ""; });
    var out = [];
    patterns.forEach(function (p) {
      var fields = [
        ["이름", [String(p.id || ""), String(p.name || ""), String(p.nameKo || "")].join(" ").toLowerCase(), 6.0],
        ["별칭", (p.aliases || []).join(" ").toLowerCase(), 6.0],
        ["한줄 설명", String(p.summary || "").toLowerCase(), 3.0],
        ["이럴 때", (p.whenToUse || []).join(" ").toLowerCase(), 2.0],
        ["분류", String(gname[p.group] || "").toLowerCase(), 1.0]
      ];
      var r = scoreFields(terms, fields);
      if (r[0] <= 0) return;
      out.push({ id: p.id, score: round2(r[0]), matchedOn: r[1] });
    });
    out.sort(function (a, b) { return b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return out.slice(0, limit);
  }

  var api = { queryTerms: queryTerms, atlasTerms: atlasTerms, scoreFields: scoreFields, scoreCards: scoreCards, ask: ask,
              adaptEntry: adaptEntry, findSkills: findSkills, findPatterns: findPatterns, sceneHits: sceneHits };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.HQMatch = api;
})(typeof window !== "undefined" ? window : globalThis);
