# 출처 원장

원칙 — 외부 원전은 **개념만 우리 말로 재구성**했다. 본문 전재 0.
사내 근거는 전부 실제로 연 파일·경로를 적었고, 확인 못 한 것은 「미확인」으로 남긴다(§2).

## 1. 외부 개념 (귀속)

| 개념 | 귀속 |
|---|---|
| 반복 프로토타이핑 · 그레이박스 우선 | 게임 개발 실무 관용(특정 저자 귀속 없음) |
| 버티컬 슬라이스 / 알파 · 베타 · 골드 마일스톤 | 게임 산업 프로덕션 관용 |
| string of pearls(끈 구조) 분기 | 인터랙티브 내러티브 실무 관용 |
| faucet / sink 재화 흐름 | 게임 경제 설계 실무 관용 |
| 애니메이션 예비동작(anticipation) | 애니메이션 12원칙 계열 개념 |
| 히트스톱 · 게임필 | 액션 게임 실무 관용(game feel 논의 계열) |
| appetite · betting table · cool-down | Ryan Singer, *Shape Up* — 🔴 원장은 `hq-management/scope-appetite` |
| 참조 클래스 예측 | Kahneman·Tversky / Flyvbjerg — 🔴 원장은 `hq-management/estimation-reference-class` |
| 킬 크라이테리아 · 매몰비용 | Annie Duke — 🔴 원장은 `hq-management/kill-criteria-pivot` |
| 리텐션 D1/D7 · 퍼널 · 허영 지표 | 그로스 실무 관용 — 🔴 원장은 `hq-product-growth` |

🔴 위 4개 항목은 **이 팩이 저작한 것이 아니다.** 기존 사내 정본을 가리키기만 한다.
중복 저작 금지(§5 — 새로 만들기 전에 선례를 찾아라).

## 2. 사내 근거 (직접 열람 · 2026-08-10)

```
app/pipeline.py            DOMAIN_TEMPLATES["game"] 5단계 · REVIEW_GATE_TYPES 5종 ·
                           STAGE_FLOWS 3종 · MAX_CUSTOM_STAGES=20
app/paths.py               assets_yaml = root_state_root/"assets.yaml" (쓰기 대상)
assets.yaml                departments 블록 · skill_masters 84 · skill_instances · identity_assets
data/org.yaml              meta(grade_order 10단 · reporting_policy · legal_governance) ·
                           divisions 7 · dept 22 · employees(게임 관련 8명 실측)
data/squads.yaml           taeyeop-library 9명 · game-translate-overlay · goodnight-little-one
data/inventory.yaml        game-dev-studio = "게임개발부" owner · status active
data/skill_packs/          32 디렉터리. 형식 원본으로 hq-management(_manifest.json ·
                           knowledge 13 · skills 16) · hq-design-reference(루트 SKILL.md 형) 열람
두뇌 위키                   topics/법령_게임개발_퍼블리싱.md · topics/법령_게임등급_GRAC.md ·
                           projects/프로젝트_게임번역_오버레이.md · people/인물_게임EP.md 외 2
game-dev-studio 플러그인    agents 18 (1,201행) · commands 3
```

## 3. 🔴 확인하지 않은 것 (지어내지 않았다)

- 두뇌 법령 문서 2건은 **존재만 확인**했고 본문은 열지 않았다. 각 스킬북은
  "여기서 확인하라"고 가리킬 뿐 구체 조문을 쓰지 않았다.
- 스토어별 기술 요건(Steam/모바일/콘솔)의 구체 수치는 쓰지 않았다 —
  버전에 따라 바뀌고 원문 확인이 필요하다. 체크리스트는 "확인해야 하는 축"만 나열한다.
- 연령 등급 절차의 법적 판정은 이 팩의 범위가 아니다.
  `org.yaml meta.legal_governance` — veto_holder = `legal-counsel-lead`, override_by = `owner`.
- 리텐션·완주율의 "장르 기준선" 구체 수치는 출처 없는 통념이라 범위로만 적고 근거를 달지 않았다.
