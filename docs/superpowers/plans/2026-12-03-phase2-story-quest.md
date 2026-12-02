# Phase 2 — 스토리·시네마틱·퀘스트/단서/네비게이션 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** B안 "봉인의 그릇" 스토리를 현재 콘텐츠(마을·들판·d1~d3·보스 3) 위에 메인/서브 퀘스트 체인으로 엮고, 단서 조합 → 퀘스트 갱신 → 네비게이션 점등 흐름, 조합 힌트 배너, 대사·시네마틱 모듈 강화, 엔딩 분기를 구현한다.

**Architecture:** 판정 로직(퀘스트 진행·단서 조합·레시피 힌트·세이브 마이그레이션·맵 경로)은 Phaser 없는 순수 모듈(`src/sim/`)로 두고 `node:test`로 검증한다. 콘텐츠(퀘스트·단서·대사·컷)는 데이터 파일(`src/story/`)로 분리해 Phase 3/5가 지역·보스를 추가할 때 데이터만 늘리면 되게 한다. 게임 쪽은 이벤트 발생 지점에서 `this.questEvent(evt)` 한 줄만 호출하고, 반환된 변경 목록을 UI가 표시한다.

**Tech Stack:** Phaser 3.90, DOM UI, Node 24 node:test. 신규 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-12-02-polish-expansion-design.md` (§5 스토리, §10 조합 힌트 알림, §10-1 퀘스트·안내, §11 컷신 모듈, §15 엔딩 후)

**Phase 1 결과(사용 가능):** World 믹스인 `src/world/*.js`, 보스 러너, 지역별 맵 `src/maps/*.js`, 토스트 큐(`ui.toast(text,color,channel)`), 폰트 변수 `--font-ui`/`--font-body`.

## Global Constraints
- dev에만 커밋, 배포 금지. index.html은 마지막 Task에서만 커밋. 코드 주석·게임 텍스트 한국어.
- 세이브 키 `cauldron_apprentice_save_v1` 유지, 상태에 `ver: 2` 추가 + v1 마이그레이션(크래시 금지, 진행 보존).
- 지역 확장(화산·성당 지구·증류소·보스 10종)은 Phase 3/5 — 이번 퀘스트 데이터는 현재 맵 id(`town`,`field`,`d1`,`d2`,`d3`)와 보스 id(`boss1~3`)만 사용. 데이터 구조는 지역 추가에 열려 있어야 한다.
- 최종 보스·검은 증류소가 생기기 전까지 엔딩 선택은 boss3 처치 후 "진실" 컷 뒤에 실행(Ruling, Phase 5가 이동).
- 마을 외형 단계(`story.stage` 0~3)는 이번엔 상태·대사만, 시각 변화는 Phase 3.
- 반목표: 다음 할 일이 화면에 안 보이는 순간이 없어야 한다(§10-1 안내 원칙). 대화 중 배너·토스트가 대사를 가리지 않는다.

## Review Focus
1. v1 세이브(보스1 처치·구출 1명·레시피 힌트 몇 개 상태)로 이어하기 → 퀘스트 로그가 그 진행에 맞는 단계로 복원되어야 한다(처음부터 다시 시작 금지). (Task 1·3 테스트)
2. 단서를 순서와 무관하게 모아도 조합은 한 번만 발동, 이미 지난 단계의 이벤트는 무시. (Task 2 테스트)
3. 목표가 다른 맵에 있을 때 화살표는 그 맵으로 가는 출구를 가리킨다(잠긴 링크 제외). (Task 2 테스트)
4. 대화 도중 퀘스트 갱신 배너가 생기면 대화가 끝난 뒤 표시. (Task 4 확인)
5. 엔딩 선택 후 저장·새로고침 → 엔딩 재생 없이 마을 탐험 상태, 선택값 유지. (Task 8 확인)

---

### Task 1: 세이브 버전·마이그레이션

**Files:** Modify `src/state.js`; Create `tests/save.test.mjs`

**Interfaces:**
- Produces: `newState()`에 추가 필드 — `ver: 2`, `quests: { active: {}, done: [] }`(quest id → `{ step: number, n: number }`), `clues: []`, `story: { stage: 0, memories: [], ending: null }`, `brewed: {}`, `seenHints: {}`.
- `migrate(raw: object) → state` (export): `ver` 없으면 v1. 규칙: `recipes[id]===2` → `brewed[id]=true`, `recipes[id]=ingredientsCount(id)`(전부 공개); `recipes[id]===1` 유지; `flags`·`inv`·`equip`은 기본값과 **깊은 병합**; `kills` 기본 0. 퀘스트 복원은 Task 3의 `rebuildQuests`가 담당(여기선 빈 값).
- `load()`가 `migrate` 경유.

- [ ] Step 1: 실패 테스트 — v1 샘플(`recipes:{hp_potion:2, frost_potion:1}`, `flags:{boss1:true}`) → `ver===2`, `brewed.hp_potion===true`, `recipes.hp_potion===2`(hp_potion 재료 2개 가정 → 실제 RECIPES에서 길이 사용), `recipes.frost_potion===1`, `flags.boss1===true`, `quests.active` 존재. 새 상태 `migrate(newState())` 멱등.
- [ ] Step 2: FAIL → Step 3: 구현 → Step 4: PASS → Step 5: Commit `feat(save): 세이브 v2 마이그레이션`

### Task 2: 퀘스트·단서·네비 엔진 (순수)

**Files:** Create `src/sim/quests.js`, `src/sim/mapPath.js`, `tests/quests.test.mjs`, `tests/mapPath.test.mjs`

**Interfaces:**
- 데이터 타입(Task 5가 채움):
  - `Quest = { id, kind: 'main'|'sub', title, desc, recLv?: [min,max], giver?: string, steps: Step[], reward?: { exp?, gold?, items?: [[id,n]], skill? , points? } , next?: questId /*main 체인*/ }`
  - `Step = { text, goal: Goal, nav?: Nav, hidden?: boolean /*단서 전엔 '?' 표시·네비 꺼짐*/ }`
  - `Goal = { type: 'talk'|'enter'|'kill'|'killBoss'|'collect'|'brew'|'solve'|'rescue'|'read'|'clue'|'flag', target: string, count?: number }`
  - `Nav = { map: string, tile?: [x,y], find?: string /*오브젝트 kind*/ }`
  - `Clue = { id, title, text }` ; `Combo = { need: clueId[], reveal?: { quest, step }, start?: questId, clue?: clueId /*합쳐진 새 단서*/ }`
  - `Event = { type: Goal['type'], target: string, n?: number }`
- 엔진 API:
  - `startQuest(s, id, QUESTS) → Change[]`
  - `questEvent(s, evt: Event, DATA: {QUESTS, COMBOS}) → Change[]` — 활성 퀘스트의 **현재 단계만** 진행. 카운트 누적, 완료 시 다음 단계, 마지막 단계면 완료·보상 Change·`next` 자동 시작.
  - `addClue(s, id, DATA) → Change[]` — 중복 무시. 추가 후 모든 Combo 검사, `need` 전부 보유 + 미발동이면 1회 발동(`s.flags['combo_'+i]`).
  - `Change = { kind: 'start'|'step'|'complete'|'clue'|'combo'|'reveal'|'reward', quest?, step?, clue?, reward?, text }`
  - `navTarget(s, DATA) → Nav|null` — 추적 퀘스트(`s.quests.tracked` 또는 첫 main)의 현재 단계 nav, `hidden`이고 reveal 안 됐으면 null.
  - `trackedLine(s, DATA) → { title, text, progress?: '3/5', hidden: boolean }`
  - `rebuildQuests(s, DATA) → void` — v1 세이브: 메인 체인을 flags로 앞으로 감기(각 Step goal이 flags로 이미 충족됐는지 `satisfiedByFlags(goal, s)`로 판정: killBoss→flags[target], rescue→flags['rescued_'+target], brew→brewed[target] 또는 flags.firstBrew, solve→flags['puzzle_'+target], enter→방문 기록 없으면 미충족).
- `mapPath.js`: `nextHop(fromMap, toMap, MAPS, flags) → { link: string /*그리드 문자*/, to: string } | null` — `links` 그래프 BFS, `need` 미충족 링크 제외.

- [ ] Step 1: 실패 테스트(quests): 단계 진행·카운트, 지난 단계 이벤트 무시, 완료 → next 시작, 단서 역순 수집 후 combo 1회, hidden 단계 navTarget null → reveal 후 Nav, rebuildQuests가 boss1 처치 세이브를 M2 완료 이후로 감음.
- [ ] Step 2: 실패 테스트(mapPath): town→d2 경로가 field 경유 링크 반환, boss1 미처치면 d2 null.
- [ ] Step 3: FAIL → Step 4: 구현 → Step 5: PASS → Commit `feat(quest): 퀘스트·단서·네비 엔진`

### Task 3: 레시피 힌트 단계·배너 규칙 (순수)

**Files:** Create `src/sim/recipeHints.js`, `tests/recipeHints.test.mjs`; Modify `src/state.js` (`hint` 위임)

**Interfaces:**
- `recipes[id]` = 공개된 재료 수(0~n). `n = RECIPES[id].in.length`이면 "조합법 해금".
- `giveHint(s, id, amount=1) → { changed: boolean, level: number, unlocked: boolean, shown: string /* "약초 + ?" */ }`
- 기존 `hint(s,id,level)` 호출부 호환: `hint(s,id,1)`은 `giveHint(s,id,1)`로 위임(레벨을 '덮어쓰기' 아닌 '+1').
- 양조 성공 시 `brewed[id]=true`, `recipes[id]=n`.

- [ ] Step 1: 실패 테스트 — 재료 3개 레시피: 힌트 3번 → unlocked 1회만 true, shown 문자열 점진 공개, 이미 해금이면 changed false.
- [ ] Step 2: FAIL → Step 3: 구현(+ economy.js brew·ui.js tab_codex·cauldronView가 새 의미 사용: 아는 조합 = unlocked 또는 brewed) → Step 4: PASS → Commit `feat(codex): 단계형 조합 힌트`

### Task 4: 대사·배너·시네마틱 모듈 강화

**Files:** Modify `src/ui.js`, `src/style.css`, `src/index.template.html`

**Interfaces:**
- `ui.dialog(speaker, lines, onDone)` 하위호환. `lines` 원소는 문자열 또는 `{ who?, text, face?: 'idle'|'hurt'|'happy'|'sad'|'angry', choices?: [{ label, value }] }`. 선택지 있으면 `onDone(value)`. 타자기 효과(30자/초, Space 1회 = 즉시 완성, 2회 = 다음). 초상화 슬롯 `#dlg-face`(`ui.setPortraitSource(fn(who, face) → dataURL|null)`; null이면 이름 이니셜 원형 배지).
- `ui.banner(title, sub, kind: 'quest'|'clue'|'recipe'|'unlock')` — 화면 중앙 상단 2.4초, 큐잉, 대화 중 대기(Phase 1 toast 큐의 pauseWhile 재사용).
- `ui.cinematic(shots, onDone)` 하위호환 + shot 확장 필드: `img?: string /*EMBED 키*/`, `pan?: { from: [x%,y%,scale], to: [x%,y%,scale] }`(Ken Burns, shot dur 동안), `who?: string`(자막 화자), `fx?: 'red'|'gray'|'flash'|'dark'`. `img` 없으면 기존 bg/sprites 방식.
- 퀘스트 로그 창: `ui.open('quests')` → `tab_quests` (메인/서브 탭, 권장 레벨, 단계 체크, 숨김 단계는 "???", 단서 목록). 단축키 J(World.onKey).
- HUD 추적기: `#objective` → 제목 1줄 + 단계 1줄 + 진행도. `ui.setTracker({title, text, progress, hidden})`.

- [ ] Step 1: 구현 + 기존 호출부(문자열 대사) 무변경 동작 확인(`npm run build`).
- [ ] Step 2: 수동 확인 항목을 보고서에 기록(컨트롤러가 브라우저 확인): 타자기, 선택지, 배너 대화 후 표시, J 창, 시네마틱 pan.
- [ ] Step 3: Commit `feat(ui): 대사 초상·선택지·타자기, 배너, 퀘스트 창, 시네마틱 pan`

### Task 5: 스토리 데이터 (B안 집필)

**Files:** Create `src/story/quests.js`(QUESTS, COMBOS), `src/story/clues.js`(CLUES), `src/story/scenes.js`(컷: INTRO, MEMORY_1~3, TRUTH, ENDING_RESEAL, ENDING_PURIFY), `src/story/lines.js`(NPC·뭉치·상인·표지판 대사, `stage`별 변형); Create `tests/story.test.mjs`

**Content (spec §5 그대로, 이름 고정: 에버렌(대연금술사), 뭉치(솥), 리나(주인공), 장로 오르반, 꼬마 미아, 대장장이 브론, 어부 할아범, 피오나(상인), 레아·토르·엘린(구출)):**
- 메인 체인(현재 콘텐츠 기준):
  - M1 "말하는 솥": 뭉치와 대화 → 회복 물약 양조 → 장로와 대화(연금술사에 대한 경계, 숲 조사 허락).
  - M2 "숲의 숨": 들판 진입 → 숲의 비석 읽기(단서) → 이끼 동굴 진입(단서 전 hidden) → 퍼즐 → 포자 군주 → 마을 귀환 뭉치 대화 → MEMORY_1(에버렌의 얼굴), `stage=1`.
  - M3 "잿불의 심장": 시작은 M2 완료. 단서 "대장장이의 일지"(브론 대화) + "용암 틈의 지도"(구출된 레아 대화 또는 d1 이후 표지판) → combo로 단계 reveal + 네비 점등 → 잿불 광산 → 퍼즐 → 용암 골렘 → 귀환 → MEMORY_2(폭주한 제자의 실루엣), `stage=2`.
  - M4 "그림자의 눈": 단서 "토르의 증언"(구출) + "성당 종의 기록"(표지판) → reveal → 그림자 성당 → 퍼즐 → 그림자 사제 → TRUTH(사제=제자, 뭉치의 고백) → 엔딩 선택 → `stage=3`, ENDING 컷 → 엔딩 패널.
- 서브: S1 장로의 부탁(구출 3명, 기존 보상 유지), S2 어부의 낚싯대(낚싯대 받기 → 물고기 3마리), S3 피오나의 주문(물약 3종 제작), S4 현상수배(필드 보스 4종, 마을 게시판), S5 미아의 꽃(꽃 채집 5) — 각 지역 진입 직후 2~3개 노출되도록 giver·시작 조건 배치.
- 모든 메인 단계에 nav 지정(맵 오브젝트 kind 또는 tile). 권장 레벨: M2 1~5, M3 5~9, M4 9~12(현 밸런스 기준, Phase 7에서 재조정).
- 기존 `SIGN_HINTS`/`MERCHANT_HINTS`/`PUZZLE_HINTS`/`BOSS_HINTS`는 유지하되 대사 문구를 B안 톤으로 교체.
- 컷 대사: INTRO 6컷(과거 에버렌·검은 증류·탈출한 군주·현재 에버브루·리나와 뭉치·첫 대화), MEMORY 각 2~3컷, TRUTH 3컷, 엔딩 각 3컷. 컷의 `img` 키는 `cine_<scene>_<n>`(Task 9에서 이미지 생성; 없으면 기존 스타일 폴백).
- 톤: 짧은 문장, 한 줄 30자 안팎, 설명보다 장면. 뭉치는 반말·장난스러움 → 기억이 돌아올수록 진지.

- [ ] Step 1: 실패 테스트 — 모든 Step의 nav.map이 MAPS에 존재, goal.target 유효(보스 id·맵 id·NPC 키·레시피 id), 모든 Combo.need가 CLUES에 존재, 각 메인 단계에 nav 존재, 퀘스트 id 중복 없음, 대사 한 줄 ≤ 40자.
- [ ] Step 2: FAIL → Step 3: 데이터 작성 → Step 4: PASS → Commit `feat(story): B안 퀘스트·단서·대사·컷 데이터`

### Task 6: 월드 연결 (이벤트·네비·배너)

**Files:** Create `src/world/questing.js` (`questingMethods`); Modify `src/scenes/World.js`(설치, objective→tracker, J키), `src/world/maploader.js`, `enemies.js`, `boss.js`, `interact.js`, `extras.js`, `economy.js`

**Interfaces:**
- `questEvent(evt)` 메서드: 엔진 호출 → Change별 UI(`banner`, 토스트, 사운드 `sfx('level')`), `refreshTracker()`, 저장.
- `giveHint(id, source)` 메서드: 모든 기존 hint 호출부를 이걸로 교체 → 배너 "새 조합 단서: 약초 + ?" / 해금 시 "조합법 해금: ○○" + 솥 하이라이트.
- 이벤트 호출 지점(Phase 1 조사 결과): enterMap(enter), killEnemy(kill, target=type), killBoss(killBoss), npcTalk/상인(talk, target=NPC 키), freeCage(rescue, target=mapId), brew 성공(brew, target=recipe), solvePuzzle(solve, target=mapId), 표지판(read, target='map:idx'), pickup·채집·낚시(collect, target=item).
- 네비: 기존 미션 화살표(MISSIONS)를 `navTarget` 기반으로 교체. 다른 맵이면 `nextHop`의 링크 오브젝트를 가리킴. 미니맵 ★ 핀(`mapMarks`에 `[x,y,'#ffd166',3]`), 전체 지도 범례에 "목표" 추가. 첫 방문 맵은 목표 방향 빛 발자국(바닥 파티클 3개, 2초 간격).
- `MISSIONS` 제거(표지판 단서·퀘스트 nav가 대체). `objective()` → `trackedLine`.
- 뭉치 힌트: 30초간 퀘스트 진행·맵 이동 없으면 뭉치 1줄 힌트 토스트(현재 단계 `text` 기반), 설정 `hints` 끄기.
- 새 게임: INTRO 컷 → M1 시작. 이어하기: `rebuildQuests` 후 추적.

- [ ] Step 1: 구현 → `npm run build`, `npm test`.
- [ ] Step 2: Commit `feat(quest): 월드 이벤트 연결·네비·힌트 배너`

### Task 7: 보스 처치 → 기억·마을 단계·엔딩

**Files:** Modify `src/world/boss.js`, `src/scenes/World.js`, `src/ui.js`(ending 2종)

**Interfaces:**
- killBoss 후: 대사(B안) → 보상 → `questEvent({type:'killBoss'})`. 마을 귀환 후 뭉치 대화 단계에서 `MEMORY_n` 컷 재생, `story.memories.push(n)`, `story.stage=n`.
- boss3: TRUTH 컷 → `ui.dialog` 선택지(재봉인/정화) → `story.ending` 저장 → 해당 ENDING 컷 → `ui.ending(s, onContinue, endingId)`(엔딩명·통계) → 계속 탐험(마을, stage 3).
- 저장 후 새로고침 시 엔딩·컷 재생 안 함(`story.memories`·`story.ending`으로 판정).

- [ ] Step 1: 구현 → build/test → Step 2: Commit `feat(story): 기억 컷·마을 단계·엔딩 분기`

### Task 8: 컨트롤러 통합 점검 (브라우저)

- [ ] 새 게임: 인트로 → M1 → 양조 배너 → 장로 → M2 화살표(마을 출구→들판→비석→동굴) → 퍼즐 → 보스1 → 귀환 → MEMORY_1. (디버그로 HP 고정·보스 즉사 허용)
- [ ] 단서 combo: 브론 대화 + 레아 단서 → reveal 배너 → 네비 점등.
- [ ] v1 세이브 주입(localStorage에 Phase 1 형식 상태) → 이어하기 → 퀘스트 위치 복원.
- [ ] 엔딩: boss3 → TRUTH → 선택 → 엔딩 → 새로고침 → 마을.
- [ ] 문제는 해당 Task 구현자에게 수정 라운드로 돌림.

### Task 9: VARCO 일러스트 컷 (컨트롤러 + Chrome)

**Files:** Create `assets/varco_raw/cine/*.png`(원본), `assets/sprites/cine_*.png`(가공), `tools/cine.mjs`

- [ ] 툴킷 설치 확인: `python -m pip install pixeloe`.
- [ ] VARCO 플로우(200ae46b…)에서 컷별 16:9 일러스트 생성 — 공통 스타일 문구(픽셀아트, 어두운 판타지 동화, 청록·보라·주황 포인트, 같은 리나·뭉치 디자인) 반복. 컷 목록 = Task 5 `scenes.js`의 img 키.
- [ ] `tools/cine.mjs`: 원본 → 480×270 리사이즈 → PixelOE(패치 4, 32색) 호출(파이썬 CLI) → `assets/sprites/cine_*.png`. 컷 1장당 ≤ 150KB.
- [ ] `npm run build` 크기 확인(≤ 15MB), 컷 재생 확인 스크린샷.
- [ ] Commit `feat(art): 시네마틱 일러스트 컷`

### Task 10: 마감

- [ ] `npm test`, `npm run build`, 전체 스모크 스크린샷.
- [ ] CHANGELOG `[Unreleased]`에 Phase 2 추가. Commit `chore: Phase 2 빌드`(index.html 포함), `git push origin dev`.
- [ ] 히스토리 저장소에 Phase 2 브리핑 1개만 추가·커밋·푸시.
