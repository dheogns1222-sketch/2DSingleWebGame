# Phase 3 — 마을·지역 필드·몹 AI·맵/미니맵·초상화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox syntax.

**Goal:** 단일 들판을 스펙 §6 구조(마을 허브 + 포자 숲 / 잿불 화산 / 그림자 성당 지구 3개 지역 필드, 각 지역 → 기존 던전 d1/d2/d3)로 재구성하고, 마을을 대형 솥 광장·건물 스프라이트·구역으로 리뉴얼, 몹 스폰·AI를 재작성, 지역별 타일셋·애니메이션 타일, 미니맵/전체 지도 리뉴얼, HUD 초상화를 넣는다.

**Architecture:** 판정(스포너·AI 상태 전이·분리 조향·안개 기록)은 `src/sim/` 순수 모듈 + node:test. 타일은 테마별 아틀라스(`tiles_<theme>.png`)로 분리하고 애니메이션 타일은 프레임 교체. 맵은 손배치 ASCII(Phase 1 형식) — 지역 필드 3개를 새로 그린다(worldgen 폐기). 에셋은 VARCO(컨트롤러) → slice/tiles 도구 → PixelOE 필요 시.

**Spec:** `docs/superpowers/specs/2026-12-02-polish-expansion-design.md` §6, §8, §10(초상화·미니맵·맵 디자인), §12.

## Global Constraints
- dev만, 배포 금지, index.html은 마감 Task에서만 커밋, 한국어 주석, 신규 런타임 의존성 금지.
- 스토리 데이터(src/story/*)의 맵 id·nav 좌표·표지판 인덱스('map:idx')·RESCUE 자리·퍼즐·MINI 보스 위치는 새 맵에 맞게 **함께** 갱신하고 tests/story.test.mjs 전체 체인 시뮬레이션이 통과해야 한다.
- 세이브 호환: 없어진 맵 id('field')에 있던 세이브는 마을 'P'로 이동(마이그레이션), 상자/균열/미니보스 플래그는 새 좌표 키로 무효화돼도 크래시 없음.
- 반목표: 지형이 직선 벽·사각 덩어리로 보이는 것, 몹이 한 덩어리로 몰려다니는 것, 보스방 외 맵에서 동시 적 수가 화면을 덮는 것.
- 성능: 맵당 동시 활성 적 ≤ 24, update 루프에서 경로 탐색 금지(조향만).

## Review Focus
1. v2 세이브가 map:'field'일 때 이어하기 → 마을에서 정상 시작. (Task 4)
2. 모든 메인 퀘스트 nav가 새 맵에서 도달 가능(check-maps + story 체인). (Task 4)
3. 몹이 플레이어를 놓치면 스폰 지점으로 귀환하고 지점별 상한을 넘지 않는다. (Task 2)
4. 미니맵 안개가 재방문·재로드 후에도 유지. (Task 6)
5. 애니메이션 타일/조향 추가 후 프레임 저하 없음(적 24마리에서 60fps 근접). (Task 2, 3 확인)

---

### Task 1: 에셋 생성 (컨트롤러, VARCO)
- [ ] 이 게임 플로우에 "Phase3" 노드 묶음 생성: 기존 스프라이트 시트 스타일(16-bit SNES, 마젠타 #FF00FF 배경, 4×4 그리드).
  - tiles_forest / tiles_volcano / tiles_cathedral / tiles_town: 각 4×4 = 16타일(바닥 3변형, 길 2, 벽/절벽 3, 물·용암 등 위험지형 2프레임, 다리, 울타리, 장식 바닥 등). 이음매 없는 정사각 타일.
  - buildings: 마을 건물 5종(약초상·대장간·장로의 집·여관·리나의 연구실, 지붕·문·창, 3/4 탑다운) 각 셀 1개 + 우물·게시판·가로등.
  - cauldron_big: 광장 대형 솥 4프레임(거품·증기) + 결계 빛기둥 단계 3종.
  - portraits: 리나 반신 48px 4표정(기본·피격·빈사·기쁨) + 뭉치 2표정, 같은 시트.
  - props_forest/volcano/cathedral: 지역별 장식 소품 16종(나무 2종, 바위, 덤불, 버섯, 용암 바위, 묘비, 부서진 기둥 등).
- [ ] 다운로드 → `assets/varco_raw/*.png`, tools/slice.mjs LAYOUT·tools/tiles.mjs 정의는 Task 3/5가 추가.

### Task 2: 몹 AI·스포너 (순수 + 월드)
**Files:** Create `src/sim/mobAI.js`, `src/sim/spawner.js`, tests; Modify `src/world/enemies.js`, `src/data.js`(ENEMIES에 `aggro`, `leash`, `wander` 기본값).
- 스포너: 맵 `spawns: [{x,y,types?,cap,respawn,radius}]`(없으면 'E' 문자에서 기본값 cap 3, respawn 12s, radius 48). 지점별 생존 수·재생성 타이머, 플레이어 화면 밖 + 160px 이상일 때만 생성, 지점 반경 안 무작위 분산(최소 간격 18px). 맵 총 상한 M.cap.
- AI 상태: idle(배회: 지점 반경 안 랜덤 목표, 1~3s 정지) → notice(aggro 반경 진입 시 0.35s 정지 + 머리 위 '!' 표시) → chase → return(leash 거리 초과 또는 4s 시야 상실 → 지점 복귀, 복귀 중 HP 서서히 회복). ranged는 기존 거리 유지 로직 유지.
- 분리 조향: 반경 14px 내 이웃끼리 밀어내기 벡터(공간 해시 32px 버킷, O(n)).
- 정예(elite)는 지점당 확률, 지점별 쿨다운.
- tests: 상태 전이, 상한·재생성, 분리 벡터 대칭, 공간 해시 이웃 검색.

### Task 3: 테마 타일셋·애니메이션 타일
**Files:** Modify `tools/tiles.mjs`(테마별 원본 → `tiles_<theme>.png`, 16타일 고정 인덱스 규약), `src/art.js`, `src/world/maploader.js`(테마 텍스처 선택, 애니메이션 타일: 위험지형 2프레임 500ms 교대 — tilemap putTile 교체를 타이머로, 보이는 영역만), `src/maps/index.js` THEMES(town/forest/volcano/cathedral/cave/mine/church).
- 타일 인덱스 규약(모든 테마 공통 0~15): 0 바닥 1 바닥변형A 2 바닥변형B 3 길 4 길변형 5 벽 6 벽윗면 7 벽변형 8 위험A 9 위험B(애니) 10 다리 11 울타리 12 장식바닥 13 절벽가장자리 14 풀숲 15 예비.
- 경계 자연화: 벽 아래 칸이 바닥이면 '벽윗면'(6), 무작위 변형 시드는 맵 id 해시(길이 아님).
- 기존 cave/mine/church 테마는 기존 tiles.png를 새 규약으로 매핑해 유지.

### Task 4: 월드 재구성 (지역 필드 3 + 마을 + 스토리 갱신)
**Files:** Create `src/maps/forest.js`, `src/maps/volcano.js`, `src/maps/cathedral.js`; rewrite `src/maps/town.js`; delete `src/maps/field.js`·worldgen 의존(regionAt 등은 지역명 테이블로 대체); Modify `src/maps/index.js`, `src/story/*.js`, `src/data.js`(SIGN_HINTS 등 키), `src/world/extras.js`(MINI_AT, 지역 적), `src/state.js`(map 'field' 마이그레이션), tests(maps/story/mapPath), `tools/check-maps.mjs`. Remove `tools/bake-field.mjs`.
- 마을 52×36: 중앙 광장(대형 솥 'C' 3×3 발판), 4방향 출구(북=검은 증류소 자리, 막힌 문 'G' — Phase 5), 서=포자 숲, 동=잿불 화산, 남=그림자 성당 지구. 구역: 상점가(피오나·대장간), 장로의 집, 우물 광장, 리나의 연구실(침대 B), 여관, 구출 NPC 자리 4/5/6. 건물은 새 오브젝트 문자 'H1'~ 대신 한 글자 'U'(건물 앵커, 종류는 맵 `buildings:[{x,y,key}]`)로 배치 — Task 5가 그림.
- 지역 필드 각 80×56: 마을 출구 → 길을 따라 난이도 점증 → 지역 랜드마크(숲: 거대 고목·버섯 고리 / 화산: 용암 강·광산 입구 / 성당 지구: 묘지·무너진 회랑) → 던전 입구(d1/d2/d3 링크, 기존 need 게이트 유지: 화산 진입 need boss1, 성당 지구 need boss2 — 지역 필드 진입 자체를 잠금). 각 필드: 표지판 2~3, 채집지, 상자, 숨은 장소 1, 필드 보스 1(기존 4종 재배치: 숲 alpha_wolf·king_slime 중 1 + …, MINI 보스 위치는 맵 데이터 `minis:[{x,y,type}]`), spawns 6~9개, 낚시터 1(숲).
- 스토리: m2/m3/m4·서브 퀘스트 nav·target을 새 맵 id/좌표/표지판 인덱스로 갱신(단서 출처 표지판 포함). story 체인 시뮬레이션 테스트 통과.
- 마이그레이션: s.map==='field' → 'town','P'.

### Task 5: 마을 오브젝트·건물·대형 솥·NPC 이름표
**Files:** tools/slice.mjs LAYOUT(buildings, cauldron_big, props_*), `src/world/maploader.js`/`extras.js`.
- 건물: 스프라이트 하단 2줄 영역만 충돌, 문 앞 1칸 상호작용(NPC 집이면 해당 NPC 대사), y-정렬.
- 대형 솥: 4프레임 애니(Phaser anims), 증기 파티클, 결계 빛기둥 = story.stage(0~3) 단계별 알파·높이.
- NPC 이름표: 48px 이내 접근 시 페이드 인(Galmuri 8px), 그 외 숨김.
- 지역 장식 소품 배치('b' → 테마별 props 무작위, 나무는 2프레임 흔들림 tween 위상 랜덤).
- 포탈 소용돌이(회전 tween), 횃불·캠프파이어 유지.

### Task 6: 미니맵·전체 지도 리뉴얼 + 안개
**Files:** Create `src/sim/fog.js`(+test); Modify `src/ui.js`, `src/style.css`, `src/state.js`(`explored: {mapId: base64 bitset}`).
- 테마 팔레트(타일 문자→테마별 색), 둥근 프레임, 플레이어 방향 화살표, 아이콘(★목표·NPC·상점·솥·포탈·해골=보스방·휴식처), 미방문 칸 어둡게(반경 6칸 탐색 기록), 저장.
- 전체 지도(M): 같은 스타일 + 지역명·핀 범례, 마을→지역 연결도(작은 월드 다이어그램 상단).

### Task 7: HUD 초상화
**Files:** `src/ui.js`, `src/style.css`, `src/index.template.html`, World 상태 연결.
- `.portrait` = 리나 초상 스프라이트(표정: HP≤25% 빈사, 피격 0.4s, 레벨업/퀘스트 완료 1.5s 기쁨, 기본), 금속 프레임, 레벨 배지. 대화 초상 `setPortraitSource`도 같은 시트 사용(리나·뭉치).

### Task 8: 지역 분위기
- AMBIENT를 맵별(숲 반딧불·잎, 화산 불씨·재, 성당 지구 먼지·유령불, 마을 꽃잎), 지역명 타이틀카드(첫 방문 크게, 재방문 작게).

### Task 9: 통합 점검·마감
- [ ] 브라우저: 새 게임 → 마을 → 숲 → d1 → 보스1 → 화산 → … 네비·스폰·AI·미니맵·초상화 확인, 스크린샷.
- [ ] 최종 리뷰(opus) → 수정 웨이브 → CHANGELOG Phase 3 → 빌드 커밋·푸시 → 히스토리 브리핑.
