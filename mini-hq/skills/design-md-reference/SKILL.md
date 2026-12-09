---
name: design-md-reference
description: 유명 서비스 사이트의 디자인 시스템을 DESIGN.md로 정리한 모음(VoltAgent/awesome-design-md, MIT)의 참고 안내 — 사용법과 "복제 금지·구조만 차용" 규칙. 문서 모음이라 이 폴더에는 원문이 없다. "OO 같은 느낌으로 UI", "DESIGN.md", "디자인 시스템 참고", "토스 같은 느낌", "노션 스타일" 요청에 사용. Use as a reference for token/typography structure only; never to clone a brand.
---

# DESIGN.md 참고 안내 (우리 안내문 — 원문 미포함)

- 원저작자: VoltAgent(awesome-design-md). 저장소 MIT. 큐레이션·편집: 오대훈(racoonboy). 확인일 2026-12-08.
- 재배포: 저장소는 MIT이나 **각 사이트의 상표·시각 정체성은 별개**. 우리는 원문을 담지 않고 안내만 한다.

## 하는 일
134개(확인일 기준 배지) 사이트의 색·타이포·컴포넌트·레이아웃·반응형 규칙을 DESIGN.md 한 장씩으로 정리해 둔 모음. 폴더마다 라이트·다크 미리보기 HTML. 사용법: 고른 DESIGN.md를 프로젝트 루트에 두고 에이전트에게 따르라고 지시.

## 사용 규칙 (핵심)
1. **영감·토큰 구조 참고용.** 브랜드 로고·상표·고유 일러스트를 쓰거나, 특정 브랜드와 똑같이 보이는 UI를 배포하지 않는다. MIT와 무관하게 상표·트레이드 드레스 분쟁 소지가 있다.
2. 가져올 것은 구조(색 역할 분리, 타이포 스케일, 간격 규칙, 컴포넌트 상태 표)뿐. 값은 우리 브랜드로 다시 정한다.
3. 쓴 뒤 `hq-ui-slop-audit`·`kill-ai-slop`로 감사해 "남의 얼굴"이 남지 않았는지 본다.

## 쓰지 말 때
- 브랜드 로고·상표를 그대로 쓰라는 요청. 사내 분석 도구는 `hq-taste-extract`(분석표 방식)를 먼저.

## 얻는 법·보안
- 저장소를 열람해 필요한 문서만 사용자가 직접 복사한다. 실행 코드·네트워크·로그인 없음. 설치 명령 없음(문서 복사), AI가 대신 clone 하지 않는다.

## 사내 연결
`hq-genui-patterns` · `hq-taste-extract` · `hq-ui-slop-audit` · `kill-ai-slop` · `frontend-design`
