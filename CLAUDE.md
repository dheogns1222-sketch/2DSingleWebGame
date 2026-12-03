# 2D Web Game — 작업 규칙

## 응답
- 토큰 절약: `caveman` 스킬(lite) 상시 적용.

## Git 두 저장소 동시 관리
| 저장소 | 로컬 경로 | 올리는 것 |
|---|---|---|
| 2DSingleWebGame (게임 본체) | `D:\개인 프로젝트\2D Web game` | index.html, assets, 기획/레퍼런스 문서, 스킬 |
| NC-AI_NewDeal (작업 히스토리) | `D:\K_뉴딜_NC AI 교육\작업 히스토리` | 브리핑·PROGRESS·이슈 등 기록 (그 폴더 CLAUDE.md 규칙 따름) |

- 작업 단위가 끝나면 양쪽 모두 커밋·푸시. 히스토리 쪽은 이번 작업이 만든 파일만 스테이징(기존 미커밋 변경은 건드리지 않음).
- 릴리스 순서: CHANGELOG → package.json 버전 → 빌드 → 커밋 → 태그 vX.Y.Z → push → gh release → Render Manual Deploy → `npm run build:launcher` → GitHub Desktop 클론 `D:\개인 프로젝트\ghost\2DSingleWebGame`에서 `git pull --ff-only`.
- 버전 `a.b.c`: a = Render 배포 때 +1(b·c 0) · b = 대규모 기능 추가 +1(c 0) · c = 커밋된 기능 코드 반영 +1. 다음 배포 = 1.0.0.
- 배포: 2DSingleWebGame → Render Static Site (Build 비움, Publish `.`).
- **테스트 빌드(필수, 요청 없이)**: 이슈 수정·기능 개선·추가가 끝나 dev에 커밋하면 곧바로 `powershell -ExecutionPolicy Bypass -File toolsuild-launcher-test.ps1` 실행 → 바탕화면 `솥의 견습생 vX.Y.Z (테스트).exe` 갱신(이전 테스트 exe 삭제). 작업 기록은 docs/HISTORY_v2.md·CHANGELOG에 이슈/개선/버전 구분.

## 링크
- VARCO 플로우: https://3d.varco.ai/flow/200ae46b-19c4-48ed-9e4f-9b79a8dd0341 (사용자 Chrome·앱 내장 브라우저 모두 로그인됨)
- 레퍼런스 요약: REFERENCES.md

## 팀 협업 (2026-12-02~)
- 협업자: wnsxod0997-artS, zkfks4545 (쓰기 권한). 각자 `feature/아이디-작업명` 브랜치 → **dev로 PR** (기본 브랜치 = dev).
- 흐름: feature → dev(검수) → main(배포).
  1. 팀원 PR 도착 → dev 기준으로 체크아웃·빌드·`npm run check`·실플레이로 버그/이슈 확인.
  2. FX·연출·밸런스 등 다듬을 부분은 Claude가 dev에 추가 커밋.
  3. 작업물별로 사용자에게 기능 하나씩 브리핑 → 사용자 확인.
  4. 사용자 **최종 승인** 후에만 dev → main 병합 → 릴리스 순서(CHANGELOG~Render 배포~exe~Desktop pull).
- 승인 없이 main 병합·배포 금지.
- 팀원 PR에 `index.html`(빌드 산출물) 포함 금지 — 병합 후 주인 환경에서 빌드. (2026-12-02 공지)
- main·dev 보호: PR 필수·강제 푸시/삭제 금지(main은 승인 1명·대화 해결 필수). 관리자(저장소 주인)는 예외.
