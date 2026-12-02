# Phase 4 — 마법 스탯·Shift 대시·스킬 정리·장비 강화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development.

**Goal:** 스펙 §9 성장 시스템 — 최대 Lv30, 레벨업당 마법 포인트, 스킬 Lv1~5(형태 변화·각성), 스킬 24→13~14종 정리, Shift 연금 순간이동 + 장화 슬롯, 대장간 장비 강화(+1~+5).

**Architecture:** 스킬 정의를 레벨 테이블 데이터(`src/data/skills.js`)로, 레벨별 파라미터 해석·포인트 계산은 순수 모듈(`src/sim/skillLevels.js`)로. 시전 엔진은 해석된 파라미터만 사용. 레벨별 외형은 파라미터(크기·발사 수·팔레트·흔들림·히트스톱·Lv5 각성 플래그)로 표현하고, Phase 6에서 Pixelbolt 시트로 Lv5 각성 전용 FX를 교체한다.

**Spec:** §9 성장(외형 단계 표 포함), §15 장비 강화·장화 슬롯.

## Global Constraints
- dev만, 배포 금지, index.html 마감 Task만, 한국어, 신규 의존성 금지.
- 세이브 호환: 기존 스킬 id·슬롯·장비를 새 체계로 이전(사라진 스킬은 대체 스킬 Lv1 또는 포인트 환급), 알 수 없는 id로 UI 크래시 금지.
- 가시성 규칙(스펙 §9): Lv5 이펙트도 적 탄·장판보다 아래 레이어, 알파 ≤ 0.85, 적 공격 예고를 가리지 않음.
- 포인트 총량으로 약 6개 스킬만 만렙 가능(선택이 의미).
- Shift 대시: 바라보는 방향 ~80px, 무적 0.2s, 쿨 3s, 연기 잔상, 슬롯·포인트 불필요.

## Review Focus
1. 구버전 세이브(skills에 wind/sprint/brazier 등) 이어하기 → 크래시 없이 새 스킬 체계로 변환, 포인트 합계 일관.
2. 포인트 투자 후 저장·새로고침 → 레벨 유지, 슬롯 유지.
3. 대시로 벽 통과 불가(충돌 유지), 대시 중 피격 무시.
4. 강화 +5 상한, 골드·재료 부족 시 차감 없음.
5. Lv5 스킬 사용 시 적 탄 시인성 유지.

---

### Task 1: 스킬 데이터 모델·레벨 해석·포인트 (opus)
**Files:** Create `src/data/skills.js`(SKILLS 대체, data.js는 re-export), `src/sim/skillLevels.js`, tests; Modify `src/state.js`(newState `skillLv:{}`, `points:0`, migrate), `src/data.js`.
- 13~14종 확정(역할 중복 제거: 속성 투사체/광역/설치/함정/버프/회복/궁극). 기존 '바람 걸음'은 새 공격 스킬로 교체(대시가 역할 흡수). 미니보스 스킬(sprint·slime_mine·spirit·gold_bomb)은 장화·부적 장비 보상으로 전환(Task 3), 비밀·퀘스트 스킬(rune_circle·blessing)은 정리 대상에 포함하거나 포인트 보상으로 전환 — 구현자 결정, 보고서에 표로.
- 스킬별 `levels[1..5]`: mp, cd, mult, 형태 파라미터(shots/pierce/radius/dur/chain/max…), `vis:{scale, palette, trail, shake, hitstop, awaken}`. Lv2·Lv4는 형태 변화, Lv3 수치, Lv5 awaken:true.
- `resolveSkill(id, lv) → params`, `canInvest(s,id)`, `invest(s,id)`, `pointsEarned(lv, flags)`, `refundAll(s)`, `migrateSkills(s)`.
- 해금 시 Lv1 무료, 투자 1포인트/레벨. 레벨업 +1, 메인 퀘스트 완료 보너스 +1(4회). 최대 Lv30.
- tests: 해석, 투자 상한, 포인트 합계, 마이그레이션(구 세이브 샘플).

### Task 2: 시전 엔진 레벨 적용·외형 단계
**Files:** `src/world/skills.js`, `src/world/combat.js`, `src/fxlayer.js`(scale/tint 옵션 추가 — 캔버스 합성 시 확대·틴트).
- castSkill이 resolveSkill 결과 사용. 외형: Lv별 scale, 투사체 수, 잔상 꼬리(Lv2+), 2색 팔레트(Lv3+), 2차 효과(Lv4 연쇄·장판·파편), Lv5 각성: 시전 마법진(바닥 링 회전), 적중 히트스톱(40~60ms)·플래시, 전용 사운드 훅(`sfx('awaken')` 없으면 기존 강음), 아이콘 금테(UI는 Task 5).
- 레이어: 플레이어 이펙트 depth < 적 탄 depth, 알파 ≤ 0.85.

### Task 3: Shift 대시·장화 슬롯·미니보스 보상
**Files:** `src/scenes/World.js`(Shift), `src/world/combat.js`, `src/data.js`(ITEMS boots 3종), `src/state.js`(equip.boots), `src/world/economy.js`, `src/world/enemies.js`(MINI 보상), ui 프로필 슬롯.
- 대시: 방향 = 입력 방향 또는 바라보는 방향, 거리 80px를 0.12s에 이동(물리 충돌 유지 — 벽에서 멈춤), 무적 0.2s, 쿨 3s(HUD 쿨 표시), 출발·도착 연기(blinkOut/poof), 잔상 3개.
- 장화: 바람 장화(충전 2회), 불꽃 장화(도착 지점 폭발 소형), 그림자 장화(거리 +40%). 미니보스 4종 중 3종 처치 보상으로 지급, 1종은 부적.

### Task 4: 대장간 장비 강화
**Files:** `src/world/economy.js`, `src/state.js`(equipLv:{itemId:n} 또는 장비 인스턴스), ui 대장간 창, data(재료 비용).
- +1~+5, 단계당 기본 스탯 +15%, 비용 골드(단계별 증가)+지역 재료(숲 1–2, 화산 3–4, 성당 5). 실패 없음. 대장간은 boss2 처치(마을 stage≥2) 후 강화 메뉴 개방(브론 대사 연결).

### Task 5: 스킬 창·HUD
**Files:** `src/ui.js`, `src/style.css`.
- 스킬 창(K): 보유 스킬 카드에 Lv 점(●●●○○)·다음 레벨 효과 미리보기(수치 변화·형태 변화 문구)·[투자] 버튼·남은 포인트, Lv5 금테. 잠긴 스킬은 해금 조건. 초기화 아이템(상점 '망각의 물약')으로 전체 환급.
- HUD 슬롯 아이콘 Lv5 금테, 레벨업 시 "마법 포인트 +1" 배너, 미사용 포인트 있으면 K 아이콘에 점.

### Task 6: 레벨 곡선
**Files:** `src/data.js`(expToNext, LEVEL_GAIN, MAX_LV=30), enemies giveExp 상한.
- 초반 빠르고 후반 가파른 곡선(2~3시간 목표, Phase 7 시뮬레이션으로 확정), Lv30에서 exp 정지. 슬롯 해금 레벨 재배치(1,1,3,6,10,15).

### Task 7: 통합·최종 리뷰·마감
- 브라우저: 구 세이브 변환, 투자·대시·강화·Lv5 시전 스크린샷. 최종 리뷰 → 수정 → CHANGELOG → 빌드·푸시 → 브리핑.
