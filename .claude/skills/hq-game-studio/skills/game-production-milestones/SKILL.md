---
name: game-production-milestones
description: 게임 제작 마일스톤(프로토→버티컬슬라이스→알파→콘텐츠락→베타→골드)의 정의와 통과 조건, 스코프 컷 순서.
domain: hq-game-studio
subdomain: production
tags: [마일스톤, 버티컬슬라이스, 알파, 베타, 골드, 콘텐츠락, 스코프컷, 프로듀싱]
version: '1.0'
author: ai-company-hq
license: internal
---

# Skill: 게임 제작 마일스톤 (Production Milestones)

## 역할
게임 제작 특유의 단계와 **락(lock)** 을 정의한다. 🔴 락이 없으면 모든 것이 마지막 날까지 흔들린다.
일반 경영 판단(범위·추정·킬·회고)은 기존 정본 `hq-management` 가 원장이다 — 여기서는 게임 축만.

## 🔴 앱 어디서 하나
```
pipelines.yaml    game 기본 템플릿은 5단계(기획·아트·개발·QA·배포)다.
                  🔴 MAX_CUSTOM_STAGES=20 이므로 아래 8단계 커스텀 파이프라인이 유효하다
                  flow: sequential | parallel | conditional (app/pipeline.py STAGE_FLOWS)
결재함             plan_approval(착수) · completion_approval(완료) + 심사 게이트 5종
                  (alignment_review · compliance_review · env_readiness · platform_review · prd_review)
org.yaml          기획본부 › 게임·스토리팀 lead taeyeop-library(게임 프로듀서 EP) = 마일스톤 소유자
기존 정본          hq-management: scope-appetite · estimation-reference-class · kill-criteria-pivot ·
                  capacity-wip-flow · dependency-handoff-gate · evidence-and-verification
```

---

## 🟦 12B 판정형 — 마일스톤 6단계와 통과 조건

| # | 마일스톤 | 한 줄 정의 | 🔴 통과 조건 (증거) |
|---|---|---|---|
| M1 | **프로토타입** | 재미 가설 검증 | 그레이박스 10분 플레이 기록 (→ game-core-loop-design P1) |
| M2 | **버티컬 슬라이스** | 최종 품질 5분 | 외부인 1인이 설명 없이 완주 · 아트/사운드 최종 품질 |
| M3 | **알파** | 🔴 모든 기능이 존재 | 기능 목록 전건 동작(품질 미달 허용) · 플레이스루 가능 |
| M4 | **콘텐츠 락** | 새 콘텐츠 추가 중단 | 콘텐츠 목록 동결 · 이후 추가는 변경 요청 절차 |
| M5 | **베타** | 🔴 모든 콘텐츠가 존재 | 완주 가능 · P0 0건 · LQA 착수 가능 |
| M6 | **골드** | 제출 가능 | 릴리즈 체크리스트 전항 통과(→ game-build-release) |

```
🔴 M3 와 M5 의 차이: 알파는 「기능」, 베타는 「콘텐츠」다. 둘을 뭉치면 항상 알파에서 멈춘다.
🔴 M4 콘텐츠 락이 없는 프로젝트는 출시일을 예측할 수 없다 — 락이 곧 예측 가능성이다.
```

## 🟦 12B 판정형 — 락 3종과 이후 변경 절차

```
① script lock     스크립트 확정 → 아트 발주·번역·보이스 착수 가능
② content lock    콘텐츠 목록 확정 → QA 테스트 패스 확정 가능
③ code freeze     릴리즈 직전. 🔴 P0 수정만 허용
락 이후 변경 요청 1건은 반드시 4칸을 같이 낸다:
  · 무엇을 바꾸나  · 영향 에셋/문자열/테스트 수  · 추가 소요  · 🔴 무엇을 대신 뺄 것인가
🔴 「대신 뺄 것」 칸이 비면 그건 변경이 아니라 일정 연장 요청이다. 사장 결재로 올린다.
```

## 🟦 12B 판정형 — 스코프 컷 사다리 (일정이 밀렸을 때 순서대로)

```
1  선택적 콘텐츠 삭제(사이드 퀘스트·수집 요소)
2  스테이지 수 N 축소            → level-content-design 볼륨 예산 재계산
3  기믹 종류 축소 · 재사용률 상승
4  언어 축소(출시 1언어 + 사후 추가)  → game-localization-pipeline 사후 추가 5조건 확보 조건부
5  플랫폼 축소(1플랫폼 선출시)
6  아트 품질 하향                 🔴 리뷰 점수 직격 — 늦게 건드린다
7  출시일 연기                    🔴 마케팅 일정과 묶여 있으면 비용이 크다
🔴 절대 금지: 코어 루프 변경 · QA 패스 축소 · 세이브 안전 규약 생략
```

## 📄 산출물 템플릿 — 커스텀 파이프라인 (pipelines.yaml 형태)

```yaml
domain: game
stages:
  - {key: planning,   name: 기획·프로토,     dept: 기획본부,        flow: sequential}
  - {key: preprod,    name: 버티컬슬라이스,  dept: 기획본부,        flow: sequential}
  - {key: art,        name: 아트 양산,       dept: 콘텐츠·아트본부, flow: parallel}
  - {key: audio,      name: 사운드,          dept: 콘텐츠·아트본부, flow: parallel}
  - {key: dev,        name: 개발(알파),      dept: 개발본부,        flow: sequential}
  - {key: content,    name: 콘텐츠 락~베타,  dept: 기획본부,        flow: sequential}
  - {key: qa,         name: QA·LQA,          dept: 품질본부,        flow: sequential}
  - {key: release,    name: 골드·배포,       dept: 그로스·창설본부, flow: sequential}
```
```markdown
## 마일스톤 기록표 (docs/milestones.md)
| 마일스톤 | 목표일 | 실제일 | 통과 증거 | 미달 항목 | 다음 마일스톤 영향 |
🔴 「실제일」이 목표일을 넘었으면 다음 마일스톤 목표일을 그 자리에서 재계산한다.
   재계산하지 않고 넘어가면 지연이 골드에 몰려 품질로 지불된다.
```

## ✅ 품질 기준

```
통과
  [ ] 각 마일스톤에 통과 증거가 문서/기록으로 있다(→ hq-management/evidence-and-verification)
  [ ] 락 3종의 날짜가 일정에 명시돼 있다
  [ ] 지연 발생 시 후속 마일스톤이 재계산된 기록이 있다
  [ ] 🔴 킬 조건이 착수 승인서에 있다(→ hq-management/kill-criteria-pivot)
반려
  ❌ 알파/베타를 「대충 다 됐음」으로 선언
  ❌ 콘텐츠 락 없이 QA 일정을 잡는다
  ❌ 🔴 지연을 인지하고도 출시일만 유지한다(품질로 지불하겠다는 뜻)
  ❌ 변경 요청에 「대신 뺄 것」이 없다
```

## 🟧 심화 — 버티컬 슬라이스가 왜 별도 마일스톤인가

```
프로토(재미) 와 알파(기능) 사이에 「최종 품질이 어느 정도인지」를 아무도 모르는 구간이 생긴다.
버티컬 슬라이스는 그 5분을 최종 품질로 만들어 세 가지를 동시에 확정한다:
  1 아트·사운드 품질 기준선 (이후 전 에셋의 판정 기준)
  2 🔴 1분당 실제 제작 비용 (콘텐츠 볼륨 예산의 C 값 — level-content-design)
  3 마케팅 소재 (스크린샷·트레일러가 여기서 나온다 → game-launch-liveops)
🔴 슬라이스를 건너뛴 프로젝트는 1·2·3 을 전부 출시 직전에 급조하게 된다.
```

## 🟧 심화 — 인디 규모에서의 현실 배분

```
흔한 실패:  기획 10% · 개발 70% · QA/폴리시 20%   → 폴리시 시간이 없어 체감 품질이 낮다
권장 기준선: 프리프로(M1~M2) 25% · 양산(M3~M5) 45% · 폴리시·QA·출시(M6) 30%
🔴 폴리시 30% 는 사치가 아니라 리뷰 점수의 대부분이다(게임필·연출·버그 없음 = 폴리시 영역).
용량·동시 진행 상한은 기존 정본 hq-management/capacity-wip-flow 를 따른다.
```

## §8-C 파생본 3항목
```
① 부모 정본     (신규 저작) · 상위 참조: hq-management(범위·추정·킬·용량·증거 원장 — 재저작 금지)
                · 사내: app/pipeline.py DOMAIN_TEMPLATES["game"] · STAGE_FLOWS ·
                MAX_CUSTOM_STAGES=20 · REVIEW_GATE_TYPES 5종 · org.yaml 게임 프로듀서(EP)
② 추가된 것     마일스톤 6단계 정의와 통과 증거표 · 알파(기능)/베타(콘텐츠) 분리 판정 ·
                락 3종과 변경 요청 4칸(「대신 뺄 것」 강제) · 스코프 컷 7단 사다리와 금지 3종 ·
                게임 8단계 커스텀 파이프라인 YAML · 인디 배분 기준선(25/45/30)
🔴 ③ 수행 범위  이 스킬을 낀 에이전트는
                - 게임 프로젝트의 마일스톤과 통과 조건을 설계하고 증거를 요구할 수 있다
                - 락 3종의 시점을 정하고 락 이후 변경 요청을 4칸 기준으로 반려할 수 있다
                - 일정 지연 시 스코프 컷 순서를 제시하고 후속 마일스톤을 재계산할 수 있다
                - 게임용 커스텀 파이프라인(8단계)을 창설 탭 입력 형태로 작성할 수 있다
                - 🔴 할 수 없는 것: 출시일 확정·연기 결정(사장 결재) · 프로젝트 중단 승인 ·
                  인력 배치 확정(인사총괄 hr-lead)
```
