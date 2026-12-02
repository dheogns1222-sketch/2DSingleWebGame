---
name: output-quality-rubrics
description: Prefer a real-browser measurement gate over a source-string gate or a hardcoded arithmetic model, because arithmetic constants go stale silently when layout changes and regressions slip through. Use when writing an automated gate/test that must catch a visual or end-to-end regression, not just confirm code exists.
---

# Output Quality Rubrics — 게이트 3세대 진화 + 실렌더 검증 규약

이 저장소가 실제로 겪은 게이트 3세대의 진화(`tests/test_v3_91_propagation_dod_gates.py` → `test_v3_94_layout_quality_gates.py` → `test_v3_96_playwright_layout_gates.py`)와 `docs/작업원칙_카드.md` §1의 실렌더 규약.

## 3세대 — 왜 매번 교체됐는가

```
1세대(v3.91)  소스 문자열/선택자 대조         "종착역 이름이 코드에 있는가"만 확인, 실제 도달은 못 봄
2세대(v3.94)  하드코딩 산수 모델              FIXED_CHROME_PX=135 같은 상수로 근사(신규 의존성 금지 시절)
3세대(v3.96)  Playwright 실브라우저 측정      getBoundingClientRect()/getComputedStyle()로 진짜 픽셀을 잰다
```

2세대의 문제: **레이아웃이 바뀌면 상수가 조용히 거짓말을 시작한다.** 패딩·보더·행 높이가 바뀌어도 상수는 그대로라 게이트가 계속 초록불을 켜고 회귀를 놓친다. 신규 개발 의존성 허용(사장 승인) 이후 3세대로 전환해 상수를 전부 제거했다 — 매 실행마다 실제 DOM에서 다시 계산한다.

## 종착역 존재 게이트 (1세대, 여전히 유효한 축)

`test_no_status_enters_the_machine_without_a_way_out` — 어떤 status도 "빠져나갈 길" 없이 상태 머신에 들어오면 안 된다는 걸 소스에서 검증한다. 화이트페이퍼 주장 문자열이 실제로 구현체에 남아 있는지(`test_implemented_whitepaper_claims_have_real_evidence`), 미구현 주장은 미구현이라고 정직하게 라벨돼 있는지(`test_not_implemented_claims_are_labelled_honestly_and_stay_unbuilt`)도 같은 파일이 검증한다.

## 실렌더 검증 규약 (작업원칙_카드 §1)

```
사용자가 누르는 버튼은 그 버튼을 실제로 눌러본 결과로만 완료 판정한다.
```

⚠️ v4.3·v4.4·v4.5가 **3배치 연속** 실렌더를 빠뜨렸다 — pytest 통과를 화면 확인의 대체물로 썼다. 보고는 반드시 두 칸으로 나눈다:

```
화면에서 확인함:      실제로 눈으로 본 것만
화면에서 확인 못 함:  코드·테스트로만 확인한 것
```

"테스트 통과"를 "동작함"으로 보고하지 않는다.

## 적용 방법

새 품질 게이트를 만들 때:
1. 이 게이트가 확인하려는 게 "코드가 있다"인가 "실제로 그 상태가 된다"인가 — 후자를 목표로 잡는다.
2. 산수 근사 상수를 쓸 수밖에 없다면, 그 상수가 레이아웃 변경에 조용히 무효화된다는 걸 주석에 남긴다(2세대의 교훈).
3. 가능하면 실브라우저/실행 결과를 직접 측정하는 3세대 방식으로 간다.
4. 시각적 변경이 걸린 작업은 pytest 결과와 별개로 실제 화면 확인 결과를 두 칸으로 나눠 보고한다.

## 근거 출처

- `tests/test_v3_91_propagation_dod_gates.py` (1세대 — 종착역/화이트페이퍼 증거 게이트)
- `tests/test_v3_94_layout_quality_gates.py` (2세대 독스트링 — 산수 모델과 그 한계)
- `tests/test_v3_96_playwright_layout_gates.py` (3세대 독스트링 — 실브라우저 전환 사유)
- `docs/작업원칙_카드.md` §1
