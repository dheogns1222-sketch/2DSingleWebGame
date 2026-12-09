---
name: diagram-design-guide
description: 에디토리얼 스타일 구조도를 HTML+인라인 SVG 한 파일로 만드는 외부 스킬 diagram-design(cathrynlavery, MIT)의 설치·사용 안내. 코드는 이 폴더에 없다. "구조도 그려줘", "아키텍처 그림", "흐름도", "시스템 다이어그램", "다이어그램 예쁘게" 요청에 사용. Use for app/system architecture and flow diagrams as single-file SVG; install only by the owner's own command.
---

# diagram-design 안내 (우리 안내문 — 외부 코드 미포함)

- 원저작자: cathrynlavery(diagram-design). MIT(+Tabler Icons MIT, Simple Icons CC0). 큐레이션·편집: 오대훈(racoonboy). 확인일 2026-12-08.
- 재배포: 가능(MIT, 서드파티 라이선스 표기 유지). 우리는 번들하지 않는다.

## 하는 일
54종 다이어그램 유형 중 골라 단일 HTML+SVG로 산출. 사이트에서 브랜드 색·글꼴 추출, draw.io·Mermaid·Excalidraw·PlantUML 재작성, SVG·PNG·PDF 내보내기, 겹침·잘림 검사.

## 언제 쓰나 / 쓰지 말 때
| 맞음 | 안 맞음 |
|---|---|
| 앱 구조도·아키텍처·데이터 흐름·시퀀스 한 장 | 수치 차트 → `dataviz` |
| 기존 Mermaid·draw.io를 보기 좋게 | 화면 UI 설계 → `hq-genui-patterns` |

## 설치 (사용자가 직접 실행 — AI 자동 실행 금지)
```
npx skills add cathrynlavery/diagram-design
```
또는 `/plugin marketplace add cathrynlavery/diagram-design`. Claude Code·Codex 모두 명시 지원.
- Python 3.9+, PNG·PDF 내보내기는 Playwright+Chromium(**창 없이** 실행). 프로젝트 오너 승인 후 설치.

## 보안 주의
- 기본값이 Google Fonts 로드 → **시스템 글꼴을 고르면 네트워크 0**. 오프라인 원칙이면 시스템 글꼴.
- 브랜드 추출은 지정한 URL에 접속한다. PRIVACY.md는 확인하지 못했으니 설치 전 직접 읽는다. 설치 전 소스 점검.

## 운영 메모
마스터북 core 11번째 후보지만 Chromium 의존 때문에 보류(웹앱·문서팩 배치).

## 사내 연결
`hq-genui-patterns` · `dataviz` · `hq-doc-toolchain` · `hq-ui-slop-audit`
