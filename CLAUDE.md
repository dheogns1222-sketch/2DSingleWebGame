# 2D Web Game — 작업 규칙

## 응답
- 토큰 절약: `caveman` 스킬(lite) 상시 적용.

## Git 두 저장소 동시 관리
| 저장소 | 로컬 경로 | 올리는 것 |
|---|---|---|
| 2DSingleWebGame (게임 본체) | `D:\개인 프로젝트\2D Web game` | index.html, assets, 기획/레퍼런스 문서, 스킬 |
| NC-AI_NewDeal (작업 히스토리) | `D:\K_뉴딜_NC AI 교육\작업 히스토리` | 브리핑·PROGRESS·이슈 등 기록 (그 폴더 CLAUDE.md 규칙 따름) |

- 작업 단위가 끝나면 양쪽 모두 커밋·푸시. 히스토리 쪽은 이번 작업이 만든 파일만 스테이징(기존 미커밋 변경은 건드리지 않음).
- 릴리스 순서: CHANGELOG → package.json 버전 → 빌드 → 커밋 → 태그 vX.Y.Z → push → gh release → Render Manual Deploy → `npm run build:launcher` → GitHub Desktop 클론 `D:개인 프로젝트ghostDSingleWebGame`에서 `git pull --ff-only`.
- 배포: 2DSingleWebGame → Render Static Site (Build 비움, Publish `.`).

## 링크
- VARCO 플로우: https://3d.varco.ai/flow/200ae46b-19c4-48ed-9e4f-9b79a8dd0341 (사용자 Chrome에 로그인됨 — 빌트인 브라우저는 미로그인)
- 레퍼런스 요약: REFERENCES.md
