# Phase 1 — 기반 정비 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 게임 동작을 바꾸지 않고(보스전 상시 소환 제거 제외) World.js를 기능별 모듈로 나누고, 보스 패턴·맵·팝업·폰트를 이후 6단계가 올라탈 수 있는 데이터 주도 구조로 바꾼다.

**Architecture:** 기존 `installExtras` 방식(메서드 객체를 `World.prototype`에 섞음)을 그대로 확장해 World.js를 7개 믹스인으로 쪼갠다. 판정 로직(보스 패턴 진행, 토스트 큐)은 Phaser 없는 순수 모듈로 빼서 `node:test`로 검증한다. 맵은 지역별 파일로 나누고 들판은 worldgen 결과를 정적 그리드로 굽는다.

**Tech Stack:** Phaser 3.90, esbuild, Node 24 `node:test`(신규 의존성 없음), npm 패키지 `galmuri`·`pretendard`(폰트 파일만 사용, devDependency).

**Spec:** `docs/superpowers/specs/2026-12-02-polish-expansion-design.md` (§3 제약, §4 1안, §7 보스, §10 UI, §14 1단계)

**후속 계획:** Phase 2~7은 각 단계 시작 시 이 단계 결과 위에서 별도 계획 파일로 작성한다(`2026-12-0X-phase2-story.md` …).

## Global Constraints
- 브랜치 `dev`에만 커밋. main 병합·배포 금지(전 단계 완료 후 일괄, v2.0.0).
- 산출물: 단일 `index.html`(base64 임베드). 목표 ≤ 15MB.
- `index.html`은 빌드 산출물 — 이 단계 커밋에는 마지막 Task에서만 재빌드본 포함.
- 코드 주석은 한국어.
- 새 런타임 의존성 금지. 폰트 패키지는 devDependency, 빌드 시 woff2만 읽어 임베드.
- 회귀 금지: 연금술 조합·낚시·상점·저장/불러오기·팀원 HUD(경험치 바·빈사 화면·데미지 숫자·근접 팝업·미션 화살표).

## Review Focus
1. 기존 세이브(localStorage)로 "이어하기" → 분리 후에도 같은 맵·위치·인벤토리로 열려야 한다. (Task 2 스모크)
2. 들판 정적화 후 표지판 순서·미션 좌표(`MISSIONS`, `SIGN_HINTS`, `chest_field_11_60`)가 그대로 맞아야 한다. (Task 4 테스트)
3. 보스 HP 50% 경계에서 패턴 교체가 한 번만 일어나야 한다(프레임마다 재발동 금지). (Task 3 테스트)
4. 대화창이 열린 동안 토스트·다른 창이 대화를 덮지 않아야 한다. (Task 5 테스트)
5. 폰트 로드 실패(구형 브라우저) 시 시스템 폰트로 폴백되어 글자가 사라지지 않아야 한다. (Task 6 확인)

---

### Task 1: 테스트 러너

**Files:**
- Modify: `package.json` (scripts)
- Create: `tests/smoke.test.mjs`

**Interfaces:**
- Produces: `npm test` = `node --test tests/ && node tools/check-maps.mjs`

- [ ] **Step 1:** `tests/smoke.test.mjs` 작성 — `import { expToNext } from '../src/data.js'`; `assert.equal(expToNext(1), 18)`.
- [ ] **Step 2:** `package.json`에 `"test": "node --test tests/ && node tools/check-maps.mjs"` 추가.
- [ ] **Step 3:** `npm test` → PASS, 맵 5개 OK. (data.js가 Phaser를 import하면 실패 → 그 경우 테스트 대상은 Phaser 없는 모듈만으로 한정하고 이 테스트는 `src/maps.js` 검사로 교체)
- [ ] **Step 4:** Commit `chore: node:test 러너 추가`

### Task 2: World.js 믹스인 분리 (동작 불변)

**Files:**
- Create: `src/world/maploader.js` (clearMap, enterMap, placeObject, bob, makePlayer, checkStep)
- Create: `src/world/combat.js` (movePlayer, nearestEnemy, aimDir, faceToward, basicAttack, shoot, updateBullets, killBullet, bulletHit, sealedHit, ring, blast, aoe, morph, shake, floatText)
- Create: `src/world/skills.js` (castSlot, castSkill, castChain, applyStatus, startRecall, updateRecall, updateTraps, syncLevelSkills, grantSkill, assignSlot)
- Create: `src/world/enemies.js` (spawnEnemy, spawnLoop, updateEnemies, enemyShot, damageEnemy, killEnemy, giveExp, dropItem, updateDrops, pickup, hurtPlayer, die)
- Create: `src/world/boss.js` (spawnBoss, floodArena, inArena, unsealBoss, bossIntro, updateBoss, poisonPuddle, updateZones, killBoss)
- Create: `src/world/interact.js` (nearby, isHighlightable, showHighlight, hideHighlight, openChest, interact, puzzle, solvePuzzle, takeMission, clearMission, missionTarget, updateMission)
- Create: `src/world/economy.js` (useItem, equip, unequip, brew, buy, sell)
- Modify: `src/scenes/World.js` — 남는 것: constructor, preload, create, showTitle, toTitle, startGame, introShots, startTutorial, updateTutorial, saveInfo, loadGame, quitGame, objective, refreshObjective, onKey, openMap, onUiClosed, setPauseDim, update, setSetting, saveNow + 모듈 설치
- Move: `src/scenes/extras.js` → `src/world/extras.js`

**Interfaces:**
- 각 모듈: `export const <name>Methods = { ...메서드 }` ; World.js 끝에서 `Object.assign(World.prototype, maploaderMethods, combatMethods, …)`. 모듈 상수(`SOLID`, `MISSIONS`, `OBJ`, `pad`)는 `src/world/constants.js`로 이동해 필요한 모듈이 import.
- 메서드 이름·시그니처는 한 글자도 바꾸지 않는다(후속 단계가 같은 이름을 사용).

- [ ] **Step 1:** constants.js로 상수 이동 → `npm run build` 성공.
- [ ] **Step 2:** 모듈 하나씩 잘라 옮기고 매번 `npm run build` 성공 확인(7회). 잘라낸 코드 본문은 수정 금지(import만 보정).
- [ ] **Step 3:** World.js ≤ 450줄 확인: `wc -l src/scenes/World.js`.
- [ ] **Step 4:** 스모크(브라우저, `npm run dev`): 새로 시작 → 인트로 스킵 → 마을 이동·대화 → 솥 조합 1회 → 들판 이동·전투·스킬 A/S/D → 저장 → 새로고침 → 이어하기가 같은 위치. 콘솔 에러 0.
- [ ] **Step 5:** `npm test` PASS. Commit `refactor: World.js 기능별 믹스인 분리 (동작 불변)`

### Task 3: 데이터 주도 보스 패턴

**Files:**
- Create: `src/sim/bossPattern.js` (Phaser 없음)
- Create: `tests/bossPattern.test.mjs`
- Modify: `src/data.js` (`BOSSES[id].phases` 추가), `src/world/boss.js` (updateBoss가 러너 사용)

**Interfaces:**
- Produces:
  - `createPatternRunner(boss: {phases: Phase[]}, rng?: () => number) → { step(dt: number, hpRatio: number) → Action[] , phaseIndex: number }`
  - `Phase = { hpBelow: number /*이 비율 미만에서 활성, 첫 단계는 1*/, cycle: Move[] }`
  - `Move = { telegraph: number /*초*/, action: Action, recover: number /*초*/ }`
  - `Action = { type: 'summon'|'ring'|'charge'|'teleport'|'puddle'|'shockwave', ...params }` — step은 telegraph 시작 시 `{type:'telegraph', of: action.type, dur}`를, telegraph 종료 시 action을 반환.
  - 소환 상한: `summon` 실행 시 boss.js가 현재 소환수 ≥ `MINION_CAP = 4`면 건너뜀.
- Consumes: Task 2의 `boss.js`.

- [ ] **Step 1: 실패 테스트**
  ```js
  test('telegraph 후 action', () => { const r = createPatternRunner({phases:[{hpBelow:1, cycle:[{telegraph:0.5, action:{type:'ring', n:12}, recover:1}]}]});
    assert.deepEqual(r.step(0.01,1), [{type:'telegraph', of:'ring', dur:0.5}]);
    assert.deepEqual(r.step(0.5,1), [{type:'ring', n:12}]); });
  test('HP 경계 단계 전환은 한 번', () => { /* phases [1, 0.5] */ r.step(0.1,0.49); assert.equal(r.phaseIndex,1); r.step(0.1,0.48); assert.equal(r.phaseIndex,1); });
  test('recover 동안 action 없음', ...);
  test('cycle 순환', ...);
  ```
- [ ] **Step 2:** `node --test tests/bossPattern.test.mjs` → FAIL(모듈 없음).
- [ ] **Step 3:** 러너 구현.
- [ ] **Step 4:** 테스트 PASS.
- [ ] **Step 5:** `data.js`에 boss1~3 phases를 현재 수치 그대로 이식 — boss1: 4초마다 summon(n:3, 교대 shroom/slime)+puddle(2, 5초), <0.5에서 주기 ÷1.35; boss2: chase 2.6 → telegraph 0.6 → charge(speed 260, 0.7초) → shockwave(10발, dmg 12) → recover 1.6; boss3: 2.2초마다 ring(12, dmg 14), <0.5에서 18발, 6초마다 teleport+summon(ghost 2).
- [ ] **Step 6:** boss.js의 updateBoss를 러너 기반으로 교체, **8초마다 4마리 상시 소환 제거**(spec §7), MINION_CAP 4 적용. telegraph는 일단 기존 틴트/ring 표시로.
- [ ] **Step 7:** 스모크: d1~d3 보스를 디버그 진입(콘솔 `game.scene.keys.World.enterMap('d1')` 등)으로 각 1회 처치, 잡몹 동시 ≤ 4, 콘솔 에러 0.
- [ ] **Step 8:** `npm test` PASS. Commit `feat(boss): 데이터 주도 패턴 러너, 상시 잡몹 소환 제거`

### Task 4: 지역별 맵 파일 + 들판 정적화

**Files:**
- Create: `src/maps/town.js`, `src/maps/field.js`, `src/maps/d1.js`, `src/maps/d2.js`, `src/maps/d3.js`, `src/maps/index.js`
- Create: `tools/bake-field.mjs`
- Modify: `src/maps.js` → `export { MAPS, THEMES } from './maps/index.js'`만 남김(기존 import 경로 유지), `tools/check-maps.mjs`
- Create: `tests/maps.test.mjs`

**Interfaces:**
- 맵 객체 스키마(기존 필드 유지 + 추가): `{ name, theme, grid: string[], links, signs?, safe?, world?, cap?, spawnEvery?, pack?, elite?, spawns?: {x:number, y:number, type?:string, cap:number, respawn:number}[], bgm?: string, ambience?: string }` — `spawns`·`bgm`·`ambience`는 이번 단계에선 선택 필드로만 정의(Phase 3·6이 사용).
- `bake-field.mjs`: `genWorld()` 결과를 `src/maps/field.js`의 `grid` 리터럴로 기록. 실행 후 field.js는 worldgen을 import하지 않는다.

- [ ] **Step 1: 실패 테스트** `tests/maps.test.mjs`: 들판 grid가 `genWorld()`와 행 단위로 동일; 모든 맵 grid 행 길이 일정; 표지판 개수 = grid의 'N' 개수; `MISSIONS` 좌표 칸이 벽(`#`,`h`,`~`)이 아님.
- [ ] **Step 2:** FAIL 확인.
- [ ] **Step 3:** 맵 파일 분리 + bake 실행.
- [ ] **Step 4:** PASS + `npm run check` 5맵 OK.
- [ ] **Step 5:** 스모크: 들판 표지판 3개 읽기 내용 동일, 미션 화살표 정상. Commit `refactor(maps): 지역별 파일, 들판 정적 그리드`

### Task 5: 팝업·토스트 규칙

**Files:**
- Create: `src/ui/popupRules.js`, `tests/popupRules.test.mjs`
- Modify: `src/ui.js` (toast, dialog, open, close, openCauldron, openShop 경유)

**Interfaces:**
- Produces:
  - `createToastQueue({ max: 4, ttl: 2.6 }) → { push(text, channel: 'combat'|'loot'|'system', color?), tick(dt) → Toast[] /*표시 목록*/, pauseWhile(blocked: boolean) }`
  - 우선순위 system > combat > loot. 가득 차면 가장 낮은 우선순위·가장 오래된 것부터 제거. 같은 text+channel이 1초 내 재푸시되면 `×N` 합치기.
  - `pauseWhile(true)` 동안 tick은 시간을 흘리지 않고 빈 배열(대화 중 숨김), 해제 시 재개.
  - 창 규칙(ui.js): `open*` 호출 시 이미 다른 창이면 먼저 `close()`; 대화 중(`mode==='dialog'`)이면 창 열기 무시; Esc는 대화 외 모든 창 닫기.
- `ui.toast(text, color)` 기존 시그니처 유지, 채널 기본값 'system'. 호출부 중 획득류(`pickup`, 드롭)는 'loot', 전투류(레벨업 제외 데미지·상태)는 'combat'로 지정.

- [ ] **Step 1: 실패 테스트** — 우선순위 제거, ×N 합치기, pauseWhile 동안 만료 안 됨, ttl 후 제거.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS.
- [ ] **Step 5:** ui.js 연결, 스모크: 대화 중 아이템 줍기 → 대화 끝난 뒤 토스트 표시; 가방 연 상태에서 K → 가방 닫히고 스킬창.
- [ ] **Step 6:** Commit `feat(ui): 팝업 단일화·토스트 우선순위 규칙`

### Task 6: 폰트 내장

**Files:**
- Modify: `package.json` (devDependencies `galmuri`, `pretendard`), `tools/build.mjs`, `src/style.css`, `src/index.template.html`
- Create: `tests/build.test.mjs`

**Interfaces:**
- build.mjs가 `node_modules/galmuri/dist/Galmuri11.woff2`, `node_modules/galmuri/dist/Galmuri11-Bold.woff2`, `node_modules/pretendard/dist/web/static/woff2-subset/Pretendard-Regular.subset.woff2`, `…-SemiBold.subset.woff2`를 읽어(실제 경로는 설치 후 `ls`로 확인해 맞춤) `@font-face`를 base64로 인라인(`/*__FONTS__*/` 자리표시).
- CSS 변수: `--font-ui: "Galmuri11", "Pretendard", "Malgun Gothic", system-ui;` (HUD·제목·숫자·버튼) / `--font-body: "Pretendard", "Malgun Gothic", system-ui;` (대화·설명). `font-display: swap`.
- 데미지 숫자(Phaser text)는 `fontFamily: 'Galmuri11'` — `document.fonts.ready` 이후 씬 시작.

- [ ] **Step 1: 실패 테스트** `tests/build.test.mjs`: `npm run build` 후 index.html에 `@font-face` 4개, `Galmuri11` 포함, 파일 크기 < 15MB.
- [ ] **Step 2:** FAIL → **Step 3:** `npm i -D galmuri pretendard`, 구현 → **Step 4:** PASS.
- [ ] **Step 5:** 스모크: 타이틀·HUD·대화창 폰트 적용 스크린샷, devtools에서 폰트 차단 시 맑은 고딕으로 표시.
- [ ] **Step 6:** Commit `feat(ui): Galmuri·Pretendard 폰트 내장`

### Task 7: 단계 마감

- [ ] **Step 1:** `npm test` PASS, `npm run build`.
- [ ] **Step 2:** 전체 스모크(Task 2 Step 4 시나리오 + 보스 1회) 스크린샷 3장.
- [ ] **Step 3:** CHANGELOG `[Unreleased]`에 Phase 1 항목 추가(버전 미변경 — 배포 시 일괄).
- [ ] **Step 4:** Commit `chore: Phase 1 빌드` (index.html 포함), `git push origin dev`.
- [ ] **Step 5:** 작업 히스토리 저장소에 `02_브리핑/2026_12/2026-12-0X_요일_2D웹게임_Phase1_기반정비.md`만 추가·커밋·푸시(다른 미커밋 파일 손대지 않음).
