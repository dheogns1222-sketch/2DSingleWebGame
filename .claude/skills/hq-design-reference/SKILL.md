---
name: hq-design-reference
description: "디자인 레퍼런스 원장 — 색상 팔레트 64색(HEX·RGB·CMYK·무드·재질)·아이콘 소스와 규칙(24그리드·1.7스트로크·🔴 Flaticon 무료플랜 화면별 귀속 의무)·레퍼런스 사이트·AI 이미지 생성 프롬프트 8슬롯·창설 위저드 유형별 입력값. 웹·디자인 프로젝트를 창설하면서 색을 한 번도 묻지 않던 공백을 채운다(수행 범위)"
---

# hq-design-reference — 디자이너 레퍼런스 뷰 · 색상 원장 · 프롬프트 템플릿

사장 제공 사진 39장(2026-08-05, `06_ASSETS\참고자료\사진 모음집\추가 자료 2`)을 전수 판독해
만든 **사내 디자인 지식 원장**이다. 웹·디자인 신규 프로젝트를 창설할 때 시각 방향을 고르는
근거이자, AI 이미지 생성·프롬프트 작성의 토큰 사전이다.

## 무엇에 쓰나

| 상황 | 볼 파일 |
|---|---|
| 신규 프로젝트 창설 위저드에서 색을 고른다 | `references/colors.md` |
| AI 이미지 생성 프롬프트에 색·재질 토큰을 넣는다 | `references/colors.md` §재질 어휘 |
| 에이전트에게 줄 지시문을 설계한다 | `references/prompt-templates.md` |
| "이 사이트 스타일로" 지시할 레퍼런스를 찾는다 | `references/reference-sites.md` |
| 창설 위저드가 무엇을 묻고 무엇을 묻지 말아야 하나 | `references/project-intake.md` |
| 🔴 아이콘을 새로 가져온다 — 어디서 받고 라이선스가 뭔가 | `references/icon-sources.md` |
| 🔴 아이콘 굵기·크기·라벨을 어떻게 맞추나 | `references/icon-rules.md` |

## 목차

- [색상 원장](references/colors.md) — 64색. HEX·RGB·CMYK·무드·재질·용도 필드
- [프롬프트 템플릿](references/prompt-templates.md) — 8슬롯 구조 · 12B 판정형 / 클로드 심화형
- [레퍼런스 사이트](references/reference-sites.md) — 5종(+1 미확보) · 오프라인 차단 규칙
- [입력값 설계 원장](references/project-intake.md) — 묻는 것이 판단으로 이어지게
- [아이콘 소스 원장](references/icon-sources.md) — ③웹참조 5종 · ②비교표 · 🔴 라이선스·귀속 의무
- [아이콘 선택·일관성 규칙](references/icon-rules.md) — ①정본 6규칙 + 🔴 이 앱 실측(2026-08-05)

## 🔴 지키는 계약

1. **출처 표기.** 모든 색·구조는 원저작자 계정을 병기한다
   (designbyritika_ · uxintace · dyslove.design · suraj.dsgn · reels_mon01 · remaincareer).
2. **이미지 재배포 금지.** 원본 사진은 이 팩에 넣지 않는다. HEX 값·개념·구조는 사실이라 무방.
3. **없는 사실 금지.** 원본이 애매하거나 자기모순인 값은 "표기 불일치"로 남기고 고쳐 짓지 않는다
   (`references/colors.md` §원본 표기 오류 참조).
4. **온라인 게이트.** 레퍼런스 사이트 열기는 web_reference 이상에서만. 오프라인에서는 정직하게 막는다.
   🔴 판정식 정본은 `online_allowed(paths)['effectiveMode'] != 'offline'` —
   `['allowed']`는 완전 온라인 3조건이라 웹 참조 모드가 탈락한다.
5. 🔴 **아이콘 귀속 의무.** MIT/CC0 세트(Phosphor·Griddy)만 쓴다. **Flaticon 무료 플랜은 아이콘이
   보이는 모든 화면에 출처 표기를 요구**하므로 이 앱에서는 쓰지 않는다(`references/icon-sources.md` §3).
